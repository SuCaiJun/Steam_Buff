/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置中心我的数据页面和分页
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const records = root.STSettingsMyDataRecords;
  const paths = new Map([
    ["my-names", "/user/names/list"],
    ["my-achievements", null],
    ["my-chats", null],
    ["my-notes", "/wishlist-notes/list"],
    ["my-price-monitors", null],
  ]);
  const deviceLists = new Map([["my-names", "names/list"], ["my-notes", "notes/list"], ["my-price-monitors", "monitors/list"]]);
  const deviceScope = account => ({ version: "V2", epoch: account.sessionKey, ownerId: account.userId });
  const t = (key, fallback, params) => root.STI18n.text("settings.myData." + key, fallback, params);
  const common = (key, fallback) => root.STI18n.text("common." + key, fallback);
  const style = `
    .my-data { padding:16px; }
    .my-data [hidden] { display:none; }
    .my-data-bar,.my-data-pages,.my-data-chat-actions { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
    .my-data-bar input { flex:1 1 180px; min-width:0; }
    .my-data .btn { padding-inline:12px; text-decoration:none; }
    .my-data .btn:disabled { opacity:.55; cursor:default; }
    .my-data-status { color:var(--st-color-text-muted); margin:10px 0; min-height:1.2em; display:flex; align-items:center; flex-wrap:wrap; gap:4px 16px; }
    .my-data-status .my-data-access { color:var(--st-color-text-secondary); margin-inline-start:auto; }
    .my-data-monitors .my-data-table { min-width:680px; }
    .my-data-monitors .my-data-table th:first-child { width:202px; }
    .my-data-monitors .my-data-table th:last-child { width:calc(var(--st-control-height-compact) * 4 + 28px); }
    .my-data-list { display:grid; margin:0; padding:0; list-style:none; }
    .my-data-list li { padding:12px 0; border-top:1px solid var(--st-dialog-border); overflow-wrap:anywhere; }
    .my-data-list summary { cursor:pointer; }
    .my-data :is(summary,.btn):focus-visible { outline:2px solid var(--st-color-primary); outline-offset:2px; }
    .my-data-title { font-weight:600; }
    .my-data-meta { margin:3px 0 0; color:var(--st-color-text-muted); font-size:0.9em; }
    .my-data-fields { display:grid; grid-template-columns:max-content minmax(0,1fr); gap:6px 14px; margin:10px 0 0; }
    .my-data-fields dd { margin:0; white-space:pre-wrap; }
    .my-data-pages { justify-content:flex-end; margin-top:12px; }
    .my-data-chat { display:flex; gap:8px 16px; flex-wrap:wrap; justify-content:space-between; align-items:center; }
    .my-data-summary { margin:0 0 10px; color:var(--st-color-text-muted); }
    .my-data-table-wrap { overflow-x:auto; }
    .my-data-table { width:100%; min-width:560px; border-collapse:collapse; table-layout:fixed; text-align:start; }
    .my-data-table th,.my-data-table td { padding:8px; text-align:start; border-bottom:1px solid var(--st-dialog-divider); }
    .my-data-table td { padding-block:var(--st-spacing-xs); }
    .my-data-table th { background:var(--st-dialog-surface-inset); color:var(--st-color-text-secondary); font-weight:600; }
    .my-data-table th:first-child { width:124px; }
    .my-data-table th:last-child { width:112px; }
    .my-data-table tbody tr:nth-child(even) { background:var(--st-color-surface-subtle); }
    .my-data-table tbody tr:is(:hover,:focus-within) { background:var(--st-color-surface-subtle-hover); }
    .my-data-table td:first-child { font-variant-numeric:tabular-nums; }
    .my-data-preview,.my-data-link { display:block; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .my-data-link { appearance:none; padding:0; border:0; background:transparent; color:var(--st-color-steam-blue); font:inherit; text-align:start; cursor:pointer; }
    .my-data-link:hover { text-decoration:underline; }
    .my-data-link:focus-visible { outline:2px solid var(--st-color-primary); outline-offset:2px; }
    ${root.STComponents.css.button(".my-data-action", { variant: "ghost", density: "compact", padding: "0" })}
    .my-data-actions { white-space:nowrap; }
    .my-data-action { inline-size:var(--st-control-height-compact); vertical-align:middle; }
    .my-data-action:disabled { cursor:not-allowed; opacity:.5; }
    .my-data-action + .my-data-action { margin-inline-start:4px; }
    .my-data-action::before { content:""; width:16px; height:16px; background:currentColor; mask:var(--my-data-action-icon) center / contain no-repeat; forced-color-adjust:none; }
    .my-data-action[data-record-action=view] { --my-data-action-icon:url(${JSON.stringify(chrome.runtime.getURL("images/tabler/eye.svg"))}); }
    .my-data-action[data-record-action=edit] { --my-data-action-icon:url(${JSON.stringify(chrome.runtime.getURL("images/tabler/pencil.svg"))}); }
    .my-data-action[data-record-action=pause] { --my-data-action-icon:url(${JSON.stringify(chrome.runtime.getURL("images/tabler/player-pause.svg"))}); }
    .my-data-action[data-record-action=resume] { --my-data-action-icon:url(${JSON.stringify(chrome.runtime.getURL("images/tabler/player-play.svg"))}); }
    .my-data-action[data-record-action=delete] {
      --my-data-action-icon:url(${JSON.stringify(chrome.runtime.getURL("images/tabler/trash.svg"))});
      color:var(--st-color-danger-text);
    }
    .my-data-dialog .settings-dialog-title,.my-data-dialog .my-data-fields dd { overflow-wrap:anywhere; }
    .my-data-form { display:grid; gap:12px; }
    .my-data-form > label { display:grid; gap:4px; }
    .my-data-form > label[hidden] { display:none; }
    .my-data-form .settings-control { width:100%; box-sizing:border-box; }
    .my-data-form textarea { min-height:84px; resize:vertical; }
    .my-data-form fieldset { display:flex; gap:16px; align-items:center; margin:0; padding:8px 12px; border:1px solid var(--st-dialog-border); border-radius:var(--st-control-radius); }
    .my-data-form fieldset label { display:inline-flex; align-items:center; gap:6px; }
    .my-data-record-error { margin:8px 0 0; color:var(--st-color-danger-text); overflow-wrap:anywhere; }
    .my-data-record-error:empty { display:none; }
  `;

  function template(ctx, id) {
    const list = deviceLists.has(id)
      ? `<div class="my-data-table-wrap"><table class="my-data-table"><thead><tr>${records.headers(id)
        .map(label => `<th scope="col">${ctx.esc(label)}</th>`).join("")}</tr></thead><tbody></tbody></table></div>`
      : '<ul class="my-data-list" role="list"></ul>';
    return `<section class="section-card my-data">
      <p class="my-data-summary" data-retention hidden></p>
      <form class="my-data-bar">
        <button type="button" class="btn btn-secondary" data-back hidden>${ctx.esc(common("back", "返回"))}</button>
        <input class="settings-control" type="search" aria-label="${ctx.esc(t("search", "搜索记录"))}" placeholder="${ctx.esc(t("search", "搜索记录"))}">
        <button type="submit" class="btn btn-blue">${ctx.esc(common("search", "搜索"))}</button>
        <button type="button" class="btn btn-secondary" data-refresh>${ctx.esc(common("refresh", "刷新"))}</button>
      </form>
      <p class="my-data-status" role="status"></p>
      ${list}
      <nav class="my-data-pages" aria-label="${ctx.esc(t("pagination", "分页"))}" hidden>
        <button type="button" class="btn btn-secondary" data-prev>${ctx.esc(t("previous", "上一页"))}</button>
        <button type="button" class="btn btn-secondary" data-next>${ctx.esc(t("next", "下一页"))}</button>
      </nav>
    </section>`;
  }

  for (const id of paths.keys()) root.STSettingsPages.register({ id, html: ctx => template(ctx, id), ...(id === "my-names" && { style }) });

  function node(tag, content = "", className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = content;
    return element;
  }

  function detailFields(fields) {
    const data = node("dl", "", "my-data-fields");
    for (const [label, value] of fields) {
      if (value === "" || value == null) continue;
      data.append(node("dt", label), node("dd", value));
    }
    return data;
  }

  const byAppId = appId => "AppID " + appId;

  function achievementDetails(row, time) {
    const box = node("details");
    const source = row.provider === "index" ? "Index-Translate"
      : row.provider === "microsoft" ? root.STI18n.text("translate.microsoft", "微软翻译")
      : row.origin === "ai" ? "AI" : t("manual", "手动");
    box.append(node("summary", row.translatedTitle || row.sourceTitle, "my-data-title"), detailFields([
      [t("original", "成就原文"), [row.sourceTitle, row.sourceDescription].filter(Boolean).join("\n")],
      [t("translation", "已保存译文"), [row.translatedTitle, row.translatedDescription].filter(Boolean).join("\n")],
      [t("language", "目标语言"), row.language],
      [t("source", "翻译来源"), source],
      [t("updated", "更新时间"), time(row.updatedAt)],
    ]));
    return box;
  }

  async function local(action, fields) {
    const reply = await chrome.runtime.sendMessage({ type: "SETTINGS_LOCAL_DATA", action, ...fields });
    if (reply?.success !== true) throw Object.assign(new Error(reply?.error || t("readFailed", "读取记录失败")), { code: reply?.code });
    return reply.value;
  }

  async function cloudAccount(ctx, id) {
    const monitors = id === "my-price-monitors";
    const { userId, auth, version, priceMonitor, pricesEnabled, permissions, unavailable, usage } =
      await ctx.storage.getAuthIdentity({ strict: true, withPriceMonitor: monitors, withEditor: true });
    if (monitors && version !== "V2") return null;
    if (unavailable) throw new Error(root.STI18n.t(unavailable === "api_disabled" ? "buff_apiDisabled" : "settings.account.device.unverified"));
    const sessionKey = root.STAuthSession.authKey(auth);
    if (!sessionKey || !userId) throw Object.assign(new Error(t("login", "请先登录 Steam Buff。")), { code: 401 });
    if (version !== "V2") return { userId, sessionKey, canEdit: true };
    if (monitors && !pricesEnabled) throw new Error(root.STI18n.t("settings.account.device.pausedPrice"));
    if (usage === null) throw new Error(root.STI18n.t("settings.account.device.pending"));
    if (id === "my-names" && !permissions.customNames)
      throw new Error(root.STI18n.t("settings.account.deniedRight"));
    return { userId, sessionKey, canEdit: monitors ? priceMonitor : id !== "my-notes" || permissions.gameNotes };
  }

  async function checkAccount(ctx, account, signal) {
    signal.throwIfAborted();
    const current = await ctx.storage.getAuthIdentity({ strict: true });
    signal.throwIfAborted();
    if (account.userId !== current.userId || account.sessionKey !== root.STAuthSession.authKey(current.auth))
      throw Object.assign(new Error(t("accountChanged", "账号已切换，请重试。")), { code: "account-changed" });
    return current.auth;
  }

  async function cloudRequest(ctx, account, path, signal, { method = "GET", body, operationId } = {}) {
    const config = root.STConfig;
    const check = () => checkAccount(ctx, account, signal);
    await check();
    const client = root.STAuthClient.createClient({ storage: ctx.storage, refreshUrl: config.loginAuth("/auth/refresh") });
    const reply = await client.authedRequest(config.steamBuff(path), {
      method, body, ownerId: account.userId, sessionKey: account.sessionKey, beforeSend: check, operationId,
      touchAuth: false, privateRequest: true,
    });
    await check();
    if (reply.code !== 200 || reply.body?.code !== 200)
      throw Object.assign(new Error(reply.body?.message || (method === "GET" ? t("readFailed", "读取记录失败")
        : t("recordWriteFailed", "记录操作失败。"))), { code: reply.code });
    return reply.body;
  }

  async function saveRecord(ctx, id, account, row, values, remove, signal) {
    const operationId = root.STLoggerFactory.createOperationId();
    const device = account.userId.startsWith("V2:");
    if (id === "my-price-monitors") {
      await checkAccount(ctx, account, signal);
      const saved = await root.STBuffPrices.save({ version: "V2", epoch: account.sessionKey, ownerId: account.userId }, row, remove ? null : values,
        () => checkAccount(ctx, account, signal));
      await checkAccount(ctx, account, signal);
      return saved;
    }
    if (id === "my-names") {
      const auth = await checkAccount(ctx, account, signal);
      const session = await root.STAuthSession.fingerprint(auth);
      await checkAccount(ctx, account, signal);
      const item = remove
        ? { appid: row.appid, custom_name: "", aliases: [], mnemonic: "", pinyin: "", mnemonic_locked: false, pinyin_locked: false }
        : values;
      // 删除整条记录时用户也确认了清空别名。有别名需显式提交空列表
      const reply = await root.STMessageBus.request({
        type: "USER_NAMES_COMMIT", ownerId: account.userId, session, operationId,
        op: { op: "cloud-edit", item, ...(device && !remove && { base: row }), remove: device && remove && !row.aliases.length },
      }, { expectSuccess: true, logFailures: false });
      await checkAccount(ctx, account, signal);
      if (reply?.success !== true || typeof reply.localSynced !== "boolean") throw new TypeError(t("invalidReceipt", "记录操作回执异常，请刷新核对。"));
      return reply.localSynced;
    }
    if (id === "my-notes") {
      const options = {
        method: remove ? "DELETE" : "POST", body: remove ? { appid: row.appid } : values, operationId,
      };
      const reply = device
        ? await root.STBuff.invoke(deviceScope(account), "notes/save", { ...options, beforeSend: () => checkAccount(ctx, account, signal) })
        : await cloudRequest(ctx, account, "/wishlist-notes", signal, options);
      if ((device || remove ? reply.appid : reply.data?.appid) !== row.appid) throw new TypeError(t("invalidReceipt", "记录操作回执异常，请刷新核对。"));
    }
    return true;
  }

  function mount(shadow, id, ctx) {
    const cloud = deviceLists.has(id);
    const monitors = id === "my-price-monitors";
    const section = shadow.querySelector(".my-data");
    const form = section.querySelector("form");
    const searchField = form.querySelector("input");
    const status = section.querySelector("[role=status]");
    const list = section.querySelector(cloud ? "tbody" : "ul");
    const nav = section.querySelector(".my-data-pages");
    const back = form.querySelector("[data-back]");
    const refresh = form.querySelector("[data-refresh]");
    const prev = nav.querySelector("[data-prev]");
    const next = nav.querySelector("[data-next]");
    const lifetime = new AbortController();
    const log = root.STLoggerFactory.createLogger("settings", "my-data");
    const tableRows = new WeakMap();
    let request, rowEvents, recordDialog, shownAccount;
    let page = 1, search = "", game, groupPage = 1, groupSearch = "", deleting = false;
    const chats = id === "my-chats";
    if (id === "my-price-monitors") {
      const pending = node("a", t("pending", "待处理监控"), "btn btn-secondary");
      root.STConfig.externalNavigation.applyToLink(pending, root.STConfig.urls.pendingMonitors);
      section.classList.add("my-data-monitors");
      form.append(pending);
    }
    if (chats) {
      const hint = section.querySelector("[data-retention]");
      hint.textContent = t("retention", "超过 7 天没有发送消息或继续生成的会话会永久清理。");
      hint.hidden = false;
    }

    function chatRow(row) {
      const wrap = node("div", "", "my-data-chat");
      const name = node("div");
      name.append(node("div", row.title, "my-data-title"));
      if (row.expiresAt) name.append(node("p", t("expires", "到期时间 $date$", { date: ctx.timeText(row.expiresAt) }), "my-data-meta"));
      const actions = node("div", "", "my-data-chat-actions");
      const open = node("button", t("openChat", "打开会话"), "btn btn-secondary");
      open.type = "button";
      open.setAttribute("aria-haspopup", "dialog");
      open.addEventListener("click", () => {
        ctx.openChatThread(row.id, () => open.isConnected ? open : searchField);
      }, { signal: rowEvents.signal });
      const remove = node("button", common("delete", "删除"), "btn btn-secondary");
      remove.type = "button";
      remove.addEventListener("click", () => { void deleteChat(row); }, { signal: rowEvents.signal });
      actions.append(open, remove);
      wrap.append(name, actions);
      return wrap;
    }

    async function deleteChat(row) {
      if (deleting) return;
      deleting = true;
      try {
        const action = await ctx.dialog(shadow, {
          native: true, signal: lifetime.signal, title: t("deleteChat", "永久删除会话"),
          message: row.title + "\n" + t("deleteNotice", "会话内容和工具明细将永久删除。"),
          actions: [
            { id: "cancel", label: common("cancel", "取消") },
            { id: "delete", label: common("delete", "删除"), danger: true },
          ],
        });
        if (action !== "delete" || lifetime.signal.aborted) return;
        await local("chat-remove", { id: row.id });
        if (!lifetime.signal.aborted) await load();
      } catch (error) {
        if (!lifetime.signal.aborted) {
          log.error("my-data-chat-delete-failed", "删除会话失败", { error });
          status.textContent = error.code === "CHAT_BUSY" ? t("busy", "会话正在生成回复，请结束后再删除。") : error.message;
        }
      } finally { deleting = false; }
    }

    function recordButton(action, label, className) {
      const button = node("button", label, className);
      button.type = "button";
      button.dataset.recordAction = action;
      button.setAttribute("aria-haspopup", "dialog");
      return button;
    }

    function iconButton(action, label) {
      const button = recordButton(action, "", "my-data-action");
      button.setAttribute("aria-label", label);
      button.title = label;
      return button;
    }

    function tableRow(row) {
      const tr = node("tr");
      tableRows.set(tr, row);
      tr.dataset.recordId = records.identity(id, row);
      records.display(id, row, ctx.timeText).forEach((value, index) => {
        const td = node("td");
        const text = value === "" || value == null ? "—" : String(value);
        const content = index === 1
          ? recordButton("view", text, "my-data-link") : node("span", text, "my-data-preview");
        if (index === 1) content.setAttribute("aria-label", t("viewRecord", "查看详情 $name$", { name: records.recordTitle(id, row) }));
        content.title = text;
        td.append(content);
        tr.append(td);
      });
      const actions = node("td", "", "my-data-actions");
      const restriction = shownAccount.canEdit ? "" : root.STI18n.t(monitors
        ? "settings.account.device.monitorsReadOnly" : "settings.account.device.notesReadOnly");
      const modify = t("modify", "修改");
      const editor = iconButton("edit", shownAccount.canEdit ? modify : modify + " · " + restriction);
      editor.disabled = !shownAccount.canEdit;
      actions.append(iconButton("view", root.STI18n.text("messageCenter.view", "查看")), editor);
      if (monitors && !shownAccount.canEdit) {
        if (row.enabled) actions.append(iconButton("pause", common("pause", "暂停")));
        else {
          const resume = iconButton("resume", root.STI18n.t("settings.account.device.resumeMonitor") + " · " + restriction);
          resume.disabled = true;
          actions.append(resume);
        }
      }
      actions.append(iconButton("delete", common("delete", "删除")));
      tr.append(actions);
      return tr;
    }

    function deleteOptions(row, signal) {
      return {
        native: true, signal, title: t("deleteRecord", "删除记录"),
        message: records.recordTitle(id, row) + " · " + records.identity(id, row) + "\n" + records.deletionText(id),
        actions: [
          { id: "cancel", label: common("cancel", "取消") },
          { id: "delete", label: common("delete", "删除"), danger: true },
        ],
      };
    }

    async function openRecord(row, action, account, focus) {
      const controller = recordDialog = new AbortController();
      const { signal } = controller;
      const title = records.recordTitle(id, row);
      const subtitle = records.identity(id, row);
      // 同一监控可以由其他终端换商品或市场，旧单位的金额不能填回新目标
      const edit = root.STAuthSession.editDraft(account.userId, monitors
        ? [id, row.monitor_id, row.product_id, row.market_id] : [id, subtitle]);
      const errorLine = node("p", "", "my-data-record-error");
      errorLine.setAttribute("role", "alert");
      let notice = "";
      async function write(values, remove) {
        errorLine.textContent = "";
        edit.mark();
        try {
          const synced = await saveRecord(ctx, id, account, row, values, remove, signal);
          if (monitors && synced.unchanged) {
            edit.clear();
            errorLine.textContent = root.STBuffPrices.savedNotice(synced);
            return false;
          }
          notice = monitors ? root.STBuffPrices.savedNotice(synced) : synced ? (remove ? t("recordDeleted", "已删除。") : t("recordSaved", "已保存。"))
            : t("savedCloudOnly", "云端记录已更新，本地名称同步失败。");
          return true;
        } catch (error) {
          if (!signal.aborted) {
            log.error("my-data-record-write-failed", "云端记录操作失败", { error, requestId: error.requestId ?? error.response?.requestId, phase: id });
            errorLine.textContent = error.message;
          }
          return false;
        }
      }

      try {
        let closed;
        if (action === "pause") {
          closed = await ctx.dialog(shadow, {
            native: true, signal, title: common("pause", "暂停"), message: title + " · " + subtitle,
            actions: [{ id: "cancel", label: common("cancel", "取消") }, { id: "pause", label: common("pause", "暂停"), primary: true }],
            render(host) { host.append(errorLine); },
            onAction: selected => selected !== "pause" || write({ pause: true }, false),
          });
        } else if (action === "delete") {
          closed = await ctx.dialog(shadow, {
            ...deleteOptions(row, signal), className: "my-data-dialog",
            render(host) { host.append(errorLine); },
            onAction: selected => selected !== "delete" || write(null, true),
          });
        } else {
          const readOnly = action === "view";
          const canPause = readOnly && monitors && row.enabled;
          let read;
          closed = await ctx.dialog(shadow, {
            form: true, signal, title, subtitle, className: "my-data-dialog",
            actions: readOnly ? [
              ...(canPause ? [{ id: "pause", label: common("pause", "暂停") }] : []),
              { id: "close", label: common("close", "关闭"), primary: true },
            ]
              : [{ id: "cancel", label: common("cancel", "取消") }, { id: "save", label: common("save", "保存"), primary: true }],
            initial: readOnly ? body => body.parentElement.querySelector('[data-dialog-action="close"]') : undefined,
            render(host) {
              const form = node("div", "", "my-data-form");
              read = records.editor(id, row, form, signal, readOnly, account.userId.startsWith("V2:"));
              host.append(form, detailFields(records.metadata(id, row, ctx.timeText)));
              host.append(errorLine);
              if (readOnly) return;
              const fields = Array.from(form.querySelectorAll("input, textarea, select"));
              const monitorDraft = monitors ? root.STBuffPrices.draft(fields) : null;
              const valueOf = input => input.type === "checkbox" ? input.checked : input.value;
              // 恢复名称草稿时只回填用户改过的控件，其他字段保留本次云端值
              const original = id === "my-names" && account.userId.startsWith("V2:") ? fields.map(valueOf) : null;
              const draft = edit.value?.fields;
              if (draft) {
                if (monitors) monitorDraft.restore(draft);
                else fields.forEach((input, index) => {
                  if (original && draft[index] === null) return;
                  if (input.type === "checkbox") input.checked = draft[index];
                  else input.value = draft[index];
                  if (input.tagName === "SELECT") input.dispatchEvent(new Event("change"));
                });
                errorLine.textContent = root.STI18n.text("settings.account.draft", "已恢复本页草稿，请核对云端记录后再保存。");
              }
              form.addEventListener("input", edit.mark, { signal });
              signal.addEventListener("abort", () => {
                if (edit.dirty) edit.keep({
                  fields: monitors ? monitorDraft.capture() : fields.map(valueOf).map((value, i) => original && original[i] === value ? null : value),
                });
              }, { once: true });
            },
            async onAction(selected) {
              if (canPause && selected === "pause") return write({ pause: true }, false);
              if (readOnly || selected !== "save") return true;
              let values;
              try { values = await read(); }
              catch (error) {
                if (!(error instanceof TypeError)) log.error("my-data-record-read-failed", "读取记录编辑内容失败", { error, requestId: error.requestId ?? error.response?.requestId, phase: id });
                errorLine.textContent = error.message;
                return false;
              }
              if (!values) return false;
              const empty = records.isEmpty(id, values);
              if (empty && await ctx.dialog(shadow, deleteOptions(row, signal)) !== "delete") return false;
              if (signal.aborted) return false;
              return write(values, empty);
            },
          });
        }
        if (!signal.aborted && action !== "view" && action !== "pause") edit.clear();
        if ((closed === "save" || closed === "delete" || closed === "pause") && !signal.aborted) {
          await load({ keepRows: true, notice });
          if (!signal.aborted) {
            const previous = list.querySelector(`tr[data-record-id="${CSS.escape(subtitle)}"] [data-record-action="${action}"]`);
            (previous || list.rows[focus]?.querySelector("[data-record-action=view]") || searchField).focus({ preventScroll: true });
          }
        }
      } catch (error) {
        if (!signal.aborted) {
          log.error("my-data-record-dialog-failed", "云端记录对话框失败", { error, requestId: error.requestId ?? error.response?.requestId, phase: id });
          status.textContent = error.message;
        }
      } finally {
        if (!edit.value || action === "delete" && !signal.aborted) edit.clear();
        if (recordDialog === controller) recordDialog = undefined;
      }
    }

    function render(rows) {
      if (cloud) {
        list.replaceChildren(...rows.map(tableRow));
        return;
      }
      rowEvents = new AbortController();
      list.replaceChildren(...rows.map(row => {
        const entry = node("li");
        if (chats) entry.append(chatRow(row));
        else if (id === "my-achievements" && !game) {
          const pick = node("button", byAppId(row.appId), "btn btn-secondary");
          pick.type = "button";
          pick.addEventListener("click", () => {
            groupPage = page;
            groupSearch = search;
            game = row.appId;
            page = 1;
            search = searchField.value = "";
            void load();
          }, { signal: rowEvents.signal });
          entry.append(pick, node("p", t("achievementCount", "$achievements$ 项成就 · $groups$ 个分组", {
            achievements: row.achievements, groups: row.groups,
          }), "my-data-meta"));
        } else entry.append(achievementDetails(row, ctx.timeText));
        return entry;
      }));
    }

    async function load({ keepRows = false, notice = "" } = {}) {
      if (lifetime.signal.aborted) return;
      request?.abort();
      const controller = request = new AbortController();
      const { signal } = controller;
      rowEvents?.abort();
      section.setAttribute("aria-busy", "true");
      back.hidden = !game;
      back.textContent = game ? common("back", "返回") + " · " + byAppId(game) : common("back", "返回");
      shownAccount = undefined;
      if (!keepRows) {
        list.replaceChildren();
        nav.hidden = true;
      }
      status.textContent = common("loading", "正在加载…");
      try {
        const account = cloud ? await cloudAccount(ctx, id) : null;
        if (signal.aborted) return;
        if (monitors && !account) {
          list.replaceChildren();
          nav.hidden = true;
          status.textContent = t("v2Required", "请切换至 V2 接口管理价格监控。");
          return;
        }
        let result;
        const device = cloud && account.userId.startsWith("V2:");
        if (!cloud) {
          result = await local(chats ? "chat-list" : "achievements", { page, search, ...(game && { appId: game }) });
        } else if (device) {
          result = await root.STBuff.invoke(deviceScope(account), deviceLists.get(id),
            { page, keyword: search, beforeSend: () => checkAccount(ctx, account, signal) });
        } else {
          const query = new URLSearchParams({ page: String(page), ...(search && { search }) });
          result = await cloudRequest(ctx, account, paths.get(id) + "?" + query, signal);
        }
        if (signal.aborted) return;
        const rows = device ? result.list : result.data;
        const limit = device ? result.limit : result.per_page;
        if (!Array.isArray(rows) || result.page !== page ||
            !Number.isSafeInteger(result.total) || result.total < 0 || limit !== 50)
          throw new TypeError(t("invalid", "列表响应格式异常。"));
        const last = Math.max(1, Math.ceil(result.total / limit));
        if (page > last) { page = last; return load({ keepRows, notice }); }
        shownAccount = account;
        render(rows);
        const summary = result.total
          ? t("pageCount", "第 $page$ / $last$ 页，共 $total$ 条", { page, last, total: result.total })
          : search ? t("noMatch", "没有符合搜索条件的记录。") : t("empty", "暂无记录。");
        const readOnly = device && !account.canEdit
          ? root.STI18n.t(monitors ? "settings.account.device.monitorsReadOnly" : "settings.account.device.notesReadOnly") : "";
        status.textContent = [notice, summary].filter(Boolean).join(" ");
        if (readOnly) status.append(node("span", readOnly, "my-data-access"));
        prev.disabled = page <= 1;
        next.disabled = page >= last;
        nav.hidden = last <= 1;
      } catch (error) {
        if (signal.aborted) return;
        if (error.code === "ACCOUNT_MIGRATING") {
          list.replaceChildren();
          nav.hidden = true;
          status.textContent = error.message;
          return;
        }
        log.error("my-data-list-failed", "读取我的数据失败", { error, requestId: error.requestId ?? error.response?.requestId, phase: id });
        if (cloud) {
          list.replaceChildren();
          nav.hidden = true;
        }
        const message = error.code === 401 || error.code === "ACHIEVEMENT_ACCOUNT_REQUIRED" ? t("login", "请先登录 Steam Buff。")
          : error.code === 403 ? t("forbidden", "当前账号没有读取这类数据的权限。")
          : error.message || t("readFailed", "读取记录失败");
        status.textContent = [notice, message].filter(Boolean).join(" ");
      } finally {
        if (request === controller && !signal.aborted) section.removeAttribute("aria-busy");
      }
    }

    const options = { signal: lifetime.signal };
    if (cloud) list.addEventListener("click", event => {
      const button = event.target.closest("[data-record-action]");
      const tr = button?.closest("tr");
      const row = tableRows.get(tr);
      if (row && !button.disabled && shownAccount && !recordDialog) void openRecord(row, button.dataset.recordAction, shownAccount, tr.sectionRowIndex);
    }, options);
    form.addEventListener("submit", event => { event.preventDefault(); page = 1; search = searchField.value.trim(); void load(); }, options);
    back.addEventListener("click", () => { game = undefined; page = groupPage; searchField.value = search = groupSearch; void load(); }, options);
    refresh.addEventListener("click", () => { void load(); }, options);
    prev.addEventListener("click", () => { if (page > 1) { page--; void load(); } }, options);
    next.addEventListener("click", () => { if (!next.disabled) { page++; void load(); } }, options);
    const accountChanged = (changes, area) => {
      if (area !== "local") return;
      const auth = changes.steam_buff_auth, membership = changes[root.STSettingsMembership.KEY];
      const key = root.STAuthSession.authKey;
      const owner = value => value?.version === "V2" ? value.current?.owner : value?.userId;
      const switched = changes[root.STConfig.account.stateKey] || (auth && key(auth.oldValue) !== key(auth.newValue))
        || membership && owner(membership.oldValue) !== owner(membership.newValue);
      const before = membership?.oldValue?.current, after = membership?.newValue?.current;
      const feature = monitors ? "priceMonitor" : id === "my-names" ? "customNames" : "gameNotes";
      if (switched || (cloud && membership && (before?.permissions[feature] !== after?.permissions[feature]
          || (monitors && before?.pricesEnabled !== after?.pricesEnabled)
          || before?.entitlementId !== after?.entitlementId || membership.oldValue?.unavailable !== membership.newValue?.unavailable))) {
        recordDialog?.abort();
        if (switched) {
          game = undefined;
          page = groupPage = 1;
          searchField.value = search = groupSearch = "";
        }
        void load();
      }
    };
    if (!chats) chrome.storage.onChanged.addListener(accountChanged);
    void load();
    return () => {
      if (!chats) chrome.storage.onChanged.removeListener(accountChanged);
      lifetime.abort();
      recordDialog?.abort();
      rowEvents?.abort();
      request?.abort();
    };
  }

  root.STSettingsMyData = Object.freeze({ has: id => paths.has(id), mount });
})(globalThis);
