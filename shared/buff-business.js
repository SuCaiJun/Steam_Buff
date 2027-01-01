/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 素材君业务请求、账号归属与 V2 视图转换
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const { account } = root.STConfig;
  // 与公开契约的单次请求上限一致，不能用来截断整个本地任务
  const limits = Object.freeze({
    appids: 100, notes: 80, regions: 41, pricePairs: 100, monitorTargets: 100,
    nameEdits: 100, jobIds: 50, notifications: 50, syncPage: 500,
  });
  const locale = "zh-CN"; // 原自定义名称和社区候选所属语言，切换界面语言不改业务记录
  const ownerChanged = () => Object.assign(new Error(root.STI18n.text("buff_switched", "账号或接口已切换")), { code: "owner-changed" });
  const validRevision = value => typeof value === "string" && /^(0|[1-9]\d*)$/.test(value);
  // 只有额度拦截明确发生在提交前，普通 429 仍按对应业务的回执判断
  const apiLimited = error => error.status === 429 && error.code === "api_rate_limited";
  // 请求编号只用于诊断，不能进入业务参数、持久化记录或后续写入
  const traces = new WeakMap();
  const ensure = (ok, name, response) => {
    if (!ok) throw Object.assign(new TypeError(root.STI18n.text("buff_invalid", "素材君响应格式无效 · ") + name),
      { code: "invalid-response", requestId: traces.get(response) });
  };

  /** 从一次本地读取取得公开调用身份，后台仍按登录代次和业务档案复核 */
  async function scope() {
    const key = "steam_buff_membership";
    const values = await root.STSettingsBus.rawGet([account.versionKey, account.stateKey, key], { strict: true, owner: "buff-business" });
    const version = values[account.versionKey];
    const epoch = values[account.stateKey]?.epoch;
    if (!epoch || !["V1", "V2"].includes(version)) throw new Error(root.STI18n.text("buff_noApi", "素材君接口尚未初始化"));
    const auth = root.STAuthSession.businessAuth(values[key], null);
    return { version, epoch, ownerId: auth?.ownerId };
  }

  // 原生模态层提供键盘焦点约束，正文按纯文本显示，取消不代替用户选择
  async function choose(title, lines, actions) {
    const dialog = document.createElement("dialog");
    const focus = document.activeElement;
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", title);
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = `
      :host{display:block;width:min(420px,76vw);color:var(--st-dialog-text-color);font:14px/1.6 system-ui}
      strong{font-size:16px;color:var(--st-dialog-title-color)}
      p{margin:12px 0;white-space:pre-wrap;overflow-wrap:anywhere;max-height:24vh;overflow:auto}
      footer{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:16px}
      button,a{font:inherit;text-decoration:none;cursor:pointer;padding:6px 12px;border:1px solid var(--st-dialog-border);border-radius:var(--st-dialog-control-radius);background:var(--st-dialog-secondary-bg);color:inherit}
      button:hover,a:hover{background:var(--st-dialog-secondary-bg-hover)}
      footer>:last-child{background:var(--st-dialog-primary-bg);color:var(--st-dialog-title-color)}
    `;
    const head = document.createElement("strong");
    head.textContent = title;
    shadow.append(style, head);
    for (const line of lines) {
      const p = document.createElement("p");
      p.textContent = line;
      shadow.append(p);
    }
    const footer = document.createElement("footer");
    for (const [value, label, href] of actions) {
      const node = document.createElement(href ? "a" : "button");
      node.textContent = label;
      if (href) {
        node.href = href;
        node.target = "_blank";
        node.rel = "noopener noreferrer";
      }
      node.addEventListener("click", () => dialog.close(value));
      footer.append(node);
    }
    shadow.append(footer);
    dialog.style.background = "var(--st-dialog-surface, Canvas)";
    dialog.style.color = "CanvasText";
    dialog.style.border = "1px solid var(--st-dialog-border, ButtonBorder)";
    dialog.style.borderRadius = "var(--st-dialog-radius)";
    dialog.append(host);
    document.body.append(dialog);
    try {
      const closed = new Promise(resolve => dialog.addEventListener("close", () => resolve(dialog.returnValue), { once: true }));
      dialog.showModal();
      footer.firstElementChild.focus();
      root.STStore?.gamepad?.bindForm(dialog, shadow);
      return await closed;
    } finally {
      dialog.remove();
      if (focus?.isConnected) focus.focus();
    }
  }

  async function send(input) {
    if (root.STBackgroundAccount) return root.STBackgroundAccount.business(input);
    const reply = await root.STMessageBus.request({ type: "BUFF_BUSINESS", ...input }, { expectSuccess: false, logFailures: false });
    if (!reply.success) {
      const message = root.STAuthSession.replyMessage(reply) +
        (reply.code === "entitlement_denied" ? root.STI18n.text("buff_checkRights", "，可在设置 → 账号核对权益") : "");
      throw Object.assign(new Error(message), { code: reply.code, status: reply.status, requestId: reply.requestId,
        retryAfter: reply.retryAfter, limitType: reply.limitType });
    }
    return reply.value;
  }

  /** 执行前核对触发请求的视图，提交结果未知时不重放 */
  async function call(bound, action, data, operationId, guard) {
    if (bound.version !== "V2") throw ownerChanged();
    const input = { epoch: bound.epoch, ownerId: bound.ownerId, action, data, operationId };
    if (guard) await guard();
    const reply = await send(input);
    if (reply.data.partial === true && !["names/job-result", "names/job-results", "prices/current", "prices/history", "prices/app-history", "markets", "notifications/claim", "notifications/ack"].includes(action))
      throw Object.assign(new Error(root.STI18n.text("buff_partial", "请求仅完成一部分，请重新核对")), { code: "partial", requestId: reply.request_id });
    traces.set(reply.data, reply.request_id);
    return reply.data;
  }

  function rows(value, action) {
    ensure(Array.isArray(value.list), action, value);
    return value.list;
  }

  /** V2 单条回执和每页同步均按账号返回游戏和 DLC 的跨语言用量 */
  function validNameUsage({ used, quota, dlc_used, dlc_quota }) {
    return Number.isSafeInteger(used) && used >= 0 && Number.isSafeInteger(quota) && quota >= -1
      && Number.isSafeInteger(dlc_used) && dlc_used >= 0
      && (dlc_quota === null || Number.isSafeInteger(dlc_quota) && dlc_quota >= -1);
  }

  function nameRecord(row, value) {
    ensure(Number.isSafeInteger(row.appid) && Array.isArray(row.aliases) && row.aliases.every(x => typeof x === "string")
      && ["custom_name", "mnemonic", "pinyin"].every(k => typeof row[k] === "string")
      && typeof row.mnemonic_locked === "boolean" && typeof row.pinyin_locked === "boolean"
      && (row.category === "dlc" ? Number.isSafeInteger(row.parent_appid) && row.parent_appid > 0 && row.parent_appid !== row.appid
        : ["game", "unknown", "unverified", "conflict"].includes(row.category) && row.parent_appid === null), "names", value);
    return { ...namePatch(row), appid: row.appid, category: row.category, parent_appid: row.parent_appid,
      aliases: row.aliases, steam_name: row.steam_name ?? "", updatedAt: row.updated_at };
  }

  /** 每批独立走完游标。所有批次核对通过后，才将合并结果交给本地快照 */
  async function query(bound, action, input, guard) {
    if (action === "names/sync") return pages(bound, action, input, guard);
    ensure(Array.isArray(input.appids) && input.appids.length, action);
    const size = action === "notes/batch" ? limits.notes : limits.appids;
    const ids = [...new Set(input.appids)];
    const result = { list: [], missing_appids: [] };
    for (let start = 0; start < ids.length; start += size) {
      const appids = ids.slice(start, start + size);
      const part = await pages(bound, action, { limit: size, ...input, appids }, guard);
      result.list.push(...part.list);
      result.missing_appids.push(...part.missing_appids);
    }
    return result;
  }

  async function pages(bound, action, input, guard) {
    const sync = action === "names/sync";
    const notes = action === "notes/batch";
    const page = { ...input };
    const remaining = sync ? null : new Set(input.appids);
    const items = [], missing = [], cursors = new Set(), received = new Set();
    let result, mode, revision, quota, used, dlc_quota, dlc_used;
    do {
      result = await call(bound, action, page, undefined, guard);
      if (sync) {
        ensure(validRevision(result.revision) && validNameUsage(result), action, result);
        if (page.cursor && (result.quota !== quota || result.used !== used ||
            result.dlc_quota !== dlc_quota || result.dlc_used !== dlc_used))
          throw Object.assign(new Error(root.STI18n.text("buff_quotaChanged", "名称额度已变化，请重新同步")), { code: "stale-read", requestId: traces.get(result) });
        if (page.cursor) ensure(result.revision === revision && result.mode === mode, action, result);
        ({ mode, revision, quota, used, dlc_quota, dlc_used } = result);
        ensure(input.since === undefined ? mode === "full" : mode === "unchanged"
          ? revision === input.since && !page.cursor && !result.has_more
          : mode === "incremental" && BigInt(revision) > BigInt(input.since), action, result);
      }
      const deleted = sync ? result.deleted_appids : result.missing_appids;
      ensure(Array.isArray(deleted) && (!sync || mode === "incremental" || !deleted.length), action, result);
      const accept = id => {
        ensure(Number.isSafeInteger(id) && id > 0 && (remaining ? remaining.delete(id) : !received.has(id)), action, result);
        if (sync) received.add(id);
      };
      for (const row of rows(result, action)) {
        accept(row.appid);
        if (notes) ensure(typeof row.note === "string" && typeof row.updated_at === "string", action, result);
        else ensure(row.locale === input.locale, action, result);
        items.push(notes ? row : nameRecord(row, result));
      }
      for (const id of deleted) {
        accept(id);
        missing.push(id);
      }
      if (!result.has_more) break;
      ensure(typeof result.next_cursor === "string" && result.next_cursor && !cursors.has(result.next_cursor), action, result);
      cursors.add(result.next_cursor);
      page.cursor = result.next_cursor;
    } while (true);
    if (guard) await guard();
    if (!sync) {
      ensure(!remaining.size, action, result);
      return { list: items, missing_appids: missing };
    }
    ensure(mode !== "unchanged" || !items.length, action, result);
    return { list: items, deleted_appids: missing, revision, quota, used, dlc_quota, dlc_used, mode };
  }

  /** 只读原提交编号。每个编号必须恰好对应一份回执或明确缺失，缺失不能触发自动重交 */
  async function statuses(bound, ids, operationId) {
    const results = new Map();
    const action = "names/job-results";
    for (let i = 0; i < ids.length; i += limits.jobIds) {
      const operation_ids = ids.slice(i, i + limits.jobIds);
      const remaining = new Set(operation_ids);
      const cursors = new Set();
      let cursor, value;
      do {
        value = await call(bound, action, { operation_ids, ...(cursor && { cursor }) }, operationId);
        ensure(Array.isArray(value.list) && Array.isArray(value.missing_operation_ids), action, value);
        for (const job of value.list) {
          ensure(remaining.delete(job.operation_id) && Array.isArray(job.items), action, value);
          traces.set(job, traces.get(value));
          results.set(job.operation_id, job);
        }
        for (const id of value.missing_operation_ids) {
          ensure(remaining.delete(id), action, value);
          results.set(id, null);
        }
        if (!value.has_more) break;
        ensure(typeof value.next_cursor === "string" && value.next_cursor && !cursors.has(value.next_cursor), action, value);
        cursors.add(value.next_cursor);
        cursor = value.next_cursor;
      } while (true);
      ensure(!remaining.size, action, value);
    }
    return results;
  }

  /** 输入框、设置和自动化共用别名规则。V1 的数量约束来自旧站，不丢弃超出的输入 */
  // 仅 V1 插件限制每款游戏的别名总数。V2 按 Unicode 码点校验每条原文和去重键
  function aliases(values, device) {
    const invalid = message => Object.assign(new TypeError(message), { code: "invalid-alias" });
    const names = new Map();
    for (const value of values) {
      const name = value.trim();
      if (!name) continue;
      const key = name.replace(/\p{White_Space}/gu, "").toLowerCase();
      if (Array.from(name).length > 100 || Array.from(key).length > 128 || /[<>\p{Cc}]/u.test(name))
        throw invalid(root.STI18n.text("buff_aliasInvalid", "别名最多 100 个字符，不能含尖括号或控制字符"));
      if (!names.has(key)) names.set(key, name);
    }
    if (!device && names.size > 10) throw invalid(root.STI18n.text("nameImport.limit", "每个游戏最多 10 个别名"));
    return [...names.values()];
  }

  /** 单条编辑以打开时的数据为准。未改字段不发送，主动清空的空串、空数组和 false 保留 */
  function namePatch(row, base, fields) {
    const patch = { appid: row.appid };
    for (const key of ["custom_name", "aliases", "mnemonic", "pinyin", "mnemonic_locked", "pinyin_locked"]) {
      if (!Object.hasOwn(row, key) || (fields && !fields.includes(key))) continue;
      if (base && (key === "aliases" ? JSON.stringify(row[key].slice().sort()) === JSON.stringify(base[key].slice().sort()) : row[key] === base[key])) continue;
      patch[key] = row[key];
    }
    return patch;
  }

  /** V2 业务动作直接接收调用方绑定的身份、参数及页面守卫，不从地址解析身份 */
  async function invoke(bound, action, options) {
    const body = options.body;
    const guard = options.beforeSend;
    if (guard) await guard();
    const run = (action, data) => call(bound, action, data, options.operationId);
    let result;
    if (action === "names/store" || action === "names/resolve") {
      const appids = body.appids ?? [body.appid];
      // 页面与旧站沿用 mine，只有新版名称接口使用 user_custom
      const sources = options.sources.split(",").map(source => source === "mine" ? "user_custom" : source);
      // 游戏库和商店只绘制名称，别名在社区页按需加载
      const info = await run(action, { appids, locale, sources, ...(sources.includes("community") ? { alias_limit: 0 } : {}) });
      const data = rows(info, action);
      const ids = new Set(appids);
      ensure(data.every(row => ids.delete(row.appid) && typeof row.name === "string"
        && (row.source === "none" ? row.status === "missing" : row.status === "ok" && sources.includes(row.source))) && !ids.size, action, info);
      result = { list: data.map(item => item.source === "user_custom" ? { ...item, source: "mine" } : item), processing: info.processing };
    } else if (action === "names/get") {
      const value = await run(action, { appid: body.appid, locale });
      ensure(value.appid === body.appid, action, value);
      const data = value.missing ? { appid: body.appid, custom_name: "", aliases: [] } : nameRecord(value, value);
      result = { ...data, previous_submission: value.previous_submission };
    } else if (action === "names/save" || action === "names/delete") {
      const remove = action === "names/delete";
      const value = await run(action, remove ? { appid: body.appid, locale } : { locale, ...namePatch(body) });
      ensure(value.appid === body.appid, action, value);
      if (value.status === "waiting_catalog") {
        throw Object.assign(new Error(root.STI18n.text("buff_waiting", "等待游戏资料入库，已保留提交")),
          { code: "waiting_catalog", operationId: value.operation_id, requestId: traces.get(value) });
      }
      if (remove) {
        ensure(value.deleted === true && value.locale === locale, action, value);
        result = { deleted: true, appid: value.appid, locale: value.locale };
      } else {
        result = nameRecord(value, value);
      }
    } else if (action === "notes/get") {
      const { appid } = body;
      const note = await run(action, { appid });
      ensure(note.appid === appid, action, note);
      ensure(note.missing === true || typeof note.note === "string" && typeof note.updated_at === "string", action, note);
      result = note;
    } else if (action === "notes/save") {
      const remove = options.method === "DELETE";
      const note = remove ? "" : body.note;
      ensure(remove || typeof note === "string" && note.length > 0, action);
      const saved = await run(action, { appid: body.appid, note });
      ensure(saved.appid === body.appid && (remove
        ? saved.deleted === true
        : saved.note === note && typeof saved.updated_at === "string"), action, saved);
      result = saved;
    } else if (["names/list", "notes/list", "monitors/list"].includes(action)) {
      const info = await run(action, { page: options.page, limit: 50, keyword: options.keyword });
      const items = rows(info, action);
      const channelState = action === "monitors/list" ? root.STBuffPrices.channelState(info) : null;
      const data = action === "names/list" ? items.map(row => nameRecord(row, info))
        : action === "monitors/list" ? items.map(row => ({ ...root.STBuffPrices.monitor(row), channelState })) : items;
      result = { ...info, list: data };
    } else {
      throw new Error(root.STI18n.text("buff_unsupported", "此操作未接入 V2"));
    }
    if (guard) await guard();
    return result;
  }

  root.STBuff = Object.freeze({ limits, scope, call, invoke, query, statuses, aliases, namePatch, validRevision, validNameUsage, apiLimited, ensure, rows, choose, locale, ownerChanged });
})(globalThis);
