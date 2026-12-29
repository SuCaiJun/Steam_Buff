/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置中心云端记录表格与编辑表单
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const t = (key, fallback, params) => root.STI18n.text("settings.myData." + key, fallback, params);
  const appidLabel = "APPID";
  const originalName = () => t("originalName", "原名称");
  const customName = () => t("customName", "自定义名称");
  const aliases = () => t("aliases", "别名");
  const note = () => t("note", "备注");
  const updated = () => t("updated", "更新时间");
  const channels = () => t("channels", "提醒方式");
  const target = () => t("target", "监控目标");
  const itemId = () => t("itemId", "商品 ID");
  const appid = value => appidLabel + " " + value;
  const productId = row => `${row.item_type} #${row.item_id} · ${row.region} · ${row.product_id}`;
  const monitorTarget = row => row.target_mode === "amount"
    ? row.target_amount + " " + row.currency : t("discount", "降价 $value$%", { value: row.target_discount });
  const monitorChannels = row => [row.notify_client && root.STI18n.text("buff_client", "客户端"), row.notify_lightsns && root.STI18n.text("buff_site", "站内信"), row.notify_qq && "QQ", row.notify_email && t("email", "邮件")].filter(Boolean).join(" / ");
  const editLabel = () => t("editColumn", "操作");

  function headers(id) {
    if (id === "my-names") return [appidLabel, originalName(), customName(), aliases(), editLabel()];
    if (id === "my-notes") return [appidLabel, originalName(), note(), updated(), editLabel()];
    return [itemId(), t("itemName", "商品名称"), target(), channels(), editLabel()];
  }

  function display(id, row, time) {
    if (id === "my-names") return [row.appid, row.steam_name, row.custom_name, row.aliases.join("、")];
    if (id === "my-notes") return [row.appid, row.steam_name, row.note, time(row.updated_at)];
    return [productId(row), row.item_name, (row.enabled === false ? root.STI18n.text("buff_prefix", "已暂停 · ") : "") + monitorTarget(row), monitorChannels(row)];
  }

  function recordTitle(id, row) {
    return id === "my-price-monitors" ? row.item_name || productId(row) : row.steam_name || row.custom_name || appid(row.appid);
  }

  function identity(id, row) {
    return id === "my-price-monitors" ? productId(row) : appid(row.appid);
  }

  function metadata(id, row, time) {
    if (id === "my-names") return [[updated(), time(row.updatedAt)]];
    if (id === "my-notes") return [[updated(), time(row.updated_at)]];
    return [
      [appidLabel, row.item_type !== "app" && row.appid ? row.appid : null],
      [t("regularPrice", "原价"), row.regular_amount ?? "—"], [t("currency", "币种"), row.currency],
      [t("created", "创建时间"), time(row.created_at)], [updated(), time(row.updated_at)],
    ];
  }

  function deletionText(id) {
    if (id === "my-names") return t("deleteNameNotice", "将删除这条云端自定义名称、别名、助记符和拼音。");
    if (id === "my-notes") return t("deleteNoteNotice", "将永久删除这条云端备注。");
    return t("deleteMonitorNotice", "将删除这条价格监控并停止相应提醒。");
  }

  function field(form, label, value, tag = "input") {
    const wrapper = document.createElement("label");
    const caption = document.createElement("span");
    const input = document.createElement(tag);
    caption.textContent = label;
    input.className = "settings-control";
    if (tag === "textarea") input.rows = 4;
    if (tag !== "select") input.value = value;
    wrapper.append(caption, input);
    form.append(wrapper);
    return { input, caption };
  }

  function nameEditor(form, row) {
    const name = field(form, customName(), row.custom_name).input;
    const aliasList = field(form, aliases(), row.aliases.join("\n"), "textarea").input;
    aliasList.placeholder = t("aliasLines", "每行一个别名");
    const mnemonic = field(form, t("mnemonic", "助记符"), row.mnemonic).input;
    const pinyin = field(form, t("pinyin", "拼音"), row.pinyin).input;
    let generatedName = row.custom_name;
    let automaticMnemonic = row.mnemonic;
    let automaticPinyin = row.pinyin;
    return async () => {
      const customName = name.value.trim();
      const mnemonicLocked = row.mnemonic_locked || mnemonic.value.trim() !== automaticMnemonic;
      const pinyinLocked = row.pinyin_locked || pinyin.value.trim() !== automaticPinyin;
      if (customName !== generatedName && (!mnemonicLocked || !pinyinLocked)) {
        let readings = { mnemonic: "", pinyin: "" };
        if (customName) {
          await Promise.all([
            import("../../vendor/pinyin-pro/index.js"),
            import("../../steam/features/library-custom-name/mnemonic.js"),
          ]);
          readings = root.SteamBuff.libraryCustomNameMnemonic.readings(customName);
        }
        if (!mnemonicLocked) mnemonic.value = automaticMnemonic = readings.mnemonic;
        if (!pinyinLocked) pinyin.value = automaticPinyin = readings.pinyin;
        generatedName = customName;
      }
      return {
        appid: row.appid,
        custom_name: customName,
        aliases: aliasList.value.split("\n").map(value => value.trim()).filter(Boolean),
        mnemonic: mnemonic.value.trim(),
        pinyin: pinyin.value.trim(),
        mnemonic_locked: mnemonicLocked,
        pinyin_locked: pinyinLocked,
      };
    };
  }

  function editor(id, row, form, signal, readOnly) {
    const read = buildEditor(id, row, form, signal);
    if (readOnly) {
      for (const control of form.querySelectorAll("input, textarea, select")) {
        if (control.matches("select, input[type=checkbox]")) control.disabled = true;
        else control.readOnly = true;
      }
    }
    return read;
  }

  function buildEditor(id, row, form, signal) {
    if (id === "my-names") return nameEditor(form, row);
    if (id === "my-price-monitors") return root.STBuffPrices.editor(form, row, signal);
    const input = field(form, note(), row.note, "textarea").input;
    return () => ({ appid: row.appid, steam_name: row.steam_name, note: input.value.trim() });
  }

  function isEmpty(id, values) {
    if (id === "my-names") return !values.custom_name && !values.aliases.length && !values.mnemonic && !values.pinyin;
    return id === "my-notes" && !values.note;
  }

  root.STSettingsMyDataRecords = Object.freeze({ headers, display, metadata, recordTitle, identity, deletionText, editor, isEmpty });
})(globalThis);
