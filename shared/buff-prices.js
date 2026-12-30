/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : Steam Buff 价格单位、监控规则编辑与回执
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const { ensure, validRevision } = root.STBuff;
  const channels = [["client", () => root.STI18n.text("buff_client", "客户端")], ["lightsns", () => root.STI18n.text("buff_site", "站内信")], ["email", () => root.STI18n.text("buff_email", "邮件")], ["qq", () => "QQ"]];

  // 金额是最小单位的十进制整数字符串，展示和提交均不经过浮点计算
  function decimal(units, scale) {
    ensure(validRevision(units) && Number.isInteger(scale) && scale >= 0, "price");
    if (!scale) return units;
    const digits = units.padStart(scale + 1, "0");
    return digits.slice(0, -scale) + "." + digits.slice(-scale);
  }

  function units(text, scale) {
    const [whole, fraction = ""] = text.split(".");
    if (!/^\d+(?:\.\d+)?$/.test(text) || fraction.length > scale)
      throw new TypeError(root.STI18n.text("buff_precision", "请输入非负金额，最多 $digits$ 位小数", { digits: scale }));
    return BigInt(whole + fraction.padEnd(scale, "0")).toString();
  }

  // 列表保留用户选中的全部渠道，包括暂不可用或尚未绑定的渠道
  function channelLabels(selected) {
    return channels.filter(([key]) => selected.includes(key)).map(([, label]) => label());
  }

  function channelState(reply) {
    return Object.fromEntries(reply.channels.map(row => [row.channel, row]));
  }

  function monitor(row) {
    const rule = row.rule;
    ensure(validRevision(row.monitor_id) && validRevision(rule.product_id)
      && Number.isInteger(rule.market_id) && typeof row.region === "string"
      && typeof rule.notify_before_expiry === "boolean" && typeof rule.enabled === "boolean" && typeof rule.timezone === "string" && typeof rule.notify_time === "string"
      && ["amount", "discount"].includes(rule.target_mode) && Array.isArray(rule.channels), "monitors");
    return { ...row, ...rule,
      regular_amount: row.current_price === null || row.current_price.original_price === null ? null : decimal(row.current_price.original_price, row.amount_scale),
      snapshot_regular_amount: row.snapshot_regular_amount === null ? null : decimal(row.snapshot_regular_amount, row.amount_scale),
      target_amount: rule.target_mode === "amount" ? decimal(rule.target_amount, row.amount_scale) : null };
  }

  function editor(form, row, signal) {
    function field(title, type, value) {
      const label = document.createElement("label");
      const caption = document.createElement("span");
      caption.textContent = title;
      const input = document.createElement(type === "select" ? "select" : "input");
      if (type !== "select") input.type = type;
      if (type === "checkbox") input.checked = value;
      else {
        input.className = "settings-control";
        if (type !== "select") input.value = value;
      }
      label.append(caption, input);
      form.append(label);
      return input;
    }
    const fresh = !row.monitor_id;
    const mode = field(root.STI18n.text("buff_condition", "监控条件"), "select");
    mode.append(new Option(root.STI18n.text("buff_atMost", "价格不高于"), "amount"), new Option(root.STI18n.text("buff_atLeast", "降价幅度至少"), "discount"));
    mode.value = fresh ? "amount" : row.target_mode;
    const amount = field(root.STI18n.text("buff_target", "目标价 · ") + row.currency, "text", row.target_amount ?? "");
    const discount = field(root.STI18n.text("buff_discount", "降价幅度 (%)"), "text", row.target_discount ?? "");
    mode.name = "target_mode";
    amount.name = "target_amount";
    discount.name = "target_discount";
    amount.inputMode = "decimal";
    discount.inputMode = "numeric";
    const change = () => {
      amount.parentElement.hidden = mode.value !== "amount";
      discount.parentElement.hidden = mode.value !== "discount";
    };
    mode.addEventListener("change", change, { signal });
    change();
    const enabled = field(root.STI18n.text("buff_enable", "启用监控"), "checkbox", fresh || row.enabled);
    const state = row.channelState;
    const controls = channels.map(([key, title]) => {
      const label = title();
      const channel = state[key];
      const reason = key === "qq" ? root.STI18n.text("buff_soon", "暂缓开放") : channel.reason === "disabled" ? root.STI18n.text("buff_paused", "暂停投递")
        : channel.reason === "unbound" ? root.STI18n.text("buff_unlinked", "未绑定邮箱") : "";
      const control = field(reason ? label + " · " + reason : label, "checkbox", fresh ? key === "client" : row.rule.channels.includes(key));
      control.disabled = key === "qq";
      return [key, control];
    });
    const time = field(root.STI18n.text("buff_time", "提醒时间"), "time", fresh ? "" : row.notify_time);
    time.step = "1";
    const timezone = field(root.STI18n.text("buff_zone", "时区"), "text", fresh ? Intl.DateTimeFormat().resolvedOptions().timeZone : row.timezone);
    const early = field(root.STI18n.text("buff_early", "优惠会在提醒前结束时提前通知"), "checkbox", fresh || row.notify_before_expiry);
    if (!state.email.bound) {
      const bind = document.createElement("a");
      bind.href = root.STConfig.urls.buffAccount;
      bind.target = "_blank";
      bind.rel = "noopener noreferrer";
      bind.textContent = root.STI18n.text("buff_bind", "前往素材君绑定邮箱");
      form.append(bind);
    }
    const tip = document.createElement("small");
    tip.textContent = root.STI18n.text("buff_timing", "生效时已达标会立即排队，之后按所选时区提醒。客户端上线后接收。");
    form.append(tip);
    return () => {
      const selected = controls.filter(([, input]) => input.checked).map(([key]) => key);
      if (!selected.length) throw new TypeError(root.STI18n.text("buff_selectChannel", "请选择提醒渠道"));
      if (!time.value || !timezone.value.trim()) throw new TypeError(root.STI18n.text("buff_setTime", "请设置提醒时间和时区"));
      const byPrice = mode.value === "amount";
      const pct = discount.value.trim();
      if (!byPrice && (!/^\d+$/.test(pct) || Number(pct) > 100)) throw new TypeError(root.STI18n.text("buff_percent", "请输入 0 至 100 的整数降幅"));
      return {
        item_type: row.item_type, item_id: row.item_id, product_id: row.product_id, market_id: row.market_id,
        target_mode: mode.value, target_amount: byPrice ? units(amount.value.trim(), row.amount_scale) : null,
        target_discount: byPrice ? null : Number(pct), enabled: enabled.checked, channels: selected,
        notify_before_expiry: early.checked,
        notify_time: time.value.length === 5 ? time.value + ":00" : time.value, timezone: timezone.value.trim(),
      };
    };
  }

  async function lookup(bound, row) {
    const data = { product_id: row.product_id, market_id: row.market_id };
    const reply = await root.STBuff.call(bound, "monitors/batch", data);
    const entries = root.STBuff.rows(reply, "monitors/batch").map(monitor);
    ensure(entries.every(item => item.product_id === row.product_id && item.market_id === row.market_id), "monitors/batch");
    return { entries, channels: channelState(reply) };
  }

  const sameChannels = (a, b) => a.length === b.length && a.every(channel => b.includes(channel));

  // 金额与模式、通知渠道各自组成一个编辑单元。比较服务端原始最小单位，不能拿展示小数做差异判断
  function changes(previous, rule) {
    const patch = {};
    for (const key of ["enabled", "notify_before_expiry", "notify_time", "timezone"]) {
      if (rule[key] !== previous[key]) patch[key] = rule[key];
    }
    if (!sameChannels(previous.channels, rule.channels)) patch.channels = rule.channels;
    const amount = rule.target_mode === "amount";
    const target = amount ? "target_amount" : "target_discount";
    if (rule.target_mode !== previous.target_mode || rule[target] !== previous[target]) {
      if (rule.target_mode !== previous.target_mode) patch.target_mode = rule.target_mode;
      patch[target] = rule[target];
    }
    return patch;
  }

  /** 页面中断后只恢复改过的控件，其他控件沿用重新打开时的云端值 */
  function draft(fields) {
    const value = field => field.type === "checkbox" ? field.checked : field.value;
    const original = fields.map(value);
    const mode = fields.findIndex(field => field.name === "target_mode");
    return {
      capture() {
        const values = fields.map(value);
        const changes = values.map((entry, i) => entry !== original[i] ? entry : null);
        // 改过的目标值必须随条件一起恢复，否则另一台设备切换条件后会隐藏草稿
        const target = fields.findIndex(field => field.name === "target_" + values[mode]);
        if (changes[target] !== null) changes[mode] = values[mode];
        return changes;
      },
      restore(values) {
        fields.forEach((field, i) => {
          if (field.disabled || values[i] === null) return;
          if (field.type === "checkbox") field.checked = values[i];
          else field.value = values[i];
          if (field.tagName === "SELECT") field.dispatchEvent(new Event("change"));
        });
      },
    };
  }

  /** 更新仅发送实际改动，暂停和删除按监控编号执行，未改动时不写入 */
  async function save(bound, row, rule, guard) {
    if (bound.version !== "V2") throw root.STBuff.ownerChanged();
    const id = row.monitor_id ? { monitor_id: row.monitor_id } : {};
    if (guard) await guard();
    const updating = row.monitor_id && rule && !rule.pause;
    if (updating) {
      rule = changes(row.rule, rule);
      if (!Object.keys(rule).length) return { unchanged: true };
    }
    const fields = updating && Object.hasOwn(rule, "target_amount")
      ? { ...rule, amount_market_id: row.market_id } : rule;
    const action = !rule ? "monitors/delete" : row.monitor_id ? "monitors/update" : "monitors/create";
    let result;
    try {
      result = await root.STBuff.call(bound, action,
        rule?.pause ? { ...id, pause: true } : rule ? { ...id, rule: fields } : id);
    } catch (error) {
      // 重复创建或原规则被删除时由用户决定是否重新加载，不重放，也不提前多查一次
      const changed = row.monitor_id ? ["not_found", "monitor_market_changed"].includes(error.code) : error.code === "monitor_already_exists";
      if (!changed) throw error;
      if (guard) await guard();
      const choice = await root.STBuff.choose(root.STI18n.text("buff_changed", "监控规则已变化"), [
        root.STI18n.text("buff_reloadNotice", "本次更改未提交。重新加载会放弃当前编辑，显示云端的最新规则。"),
      ], [["cancel", root.STI18n.text("buff_keep", "保留编辑")], ["reload", root.STI18n.text("buff_reload", "重新加载")]]);
      if (guard) await guard();
      if (choice !== "reload") throw Object.assign(new Error(root.STI18n.text("buff_unsaved", "保留当前编辑，尚未保存")), { code: "cancelled" });
      return { useRemote: true };
    }
    // 暂停只提交规则编号和停用状态，其他设备可能已经改过商品或市场
    if (!rule) ensure(result.monitor_id === row.monitor_id && result.deleted === true, "monitors/delete", result);
    else if (rule.pause) ensure(result.monitor_id === row.monitor_id && result.rule?.enabled === false, action, result);
    else ensure(validRevision(result.monitor_id) && (updating
      ? result.monitor_id === row.monitor_id && (!Object.hasOwn(rule, "target_amount") || result.rule.market_id === row.market_id)
        && Object.entries(rule).every(([key, value]) => key === "channels" ? sameChannels(result.rule.channels, value) : result.rule[key] === value)
      : result.rule.product_id === rule.product_id && result.rule.market_id === rule.market_id), action, result);
    return result;
  }

  /** 仅在保存后反馈实际可用性，不改动用户选定的渠道 */
  function savedNotice(result) {
    if (result.unchanged) return root.STI18n.text("buff_unchanged", "没有需要提交的修改");
    if (result.useRemote) return root.STI18n.text("buff_reloaded", "已重新读取云端规则");
    if (result.deleted) return root.STI18n.text("buff_deleted", "监控已删除");
    if (result.rule.enabled && !result.delivery_available)
      return root.STI18n.text("buff_noDelivery", "监控已保存，所选渠道暂时无法发送提醒");
    return root.STI18n.text("buff_saved", "监控已保存");
  }

  root.STBuffPrices = Object.freeze({ monitor, channelState, channelLabels, lookup, editor, draft, save, savedNotice, decimal, units });
})(globalThis);
