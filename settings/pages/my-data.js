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

  const paths = new Map([
    ["my-names", "/user/names/list"],
    ["my-achievements", null],
    ["my-chats", null],
    ["my-notes", "/wishlist-notes/list"],
    ["my-price-monitors", "/price-monitors/list"],
  ]);
  const t = (key, fallback, params) => root.STI18n.text("settings.myData." + key, fallback, params);
  const common = (key, fallback) => root.STI18n.text("common." + key, fallback);
  const style = `
    .my-data { padding:16px; }
    .my-data [hidden] { display:none; }
    .my-data-bar,.my-data-pages,.my-data-chat-actions { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
    .my-data-bar input { flex:1 1 180px; min-width:0; }
    .my-data .btn { padding-inline:12px; text-decoration:none; }
    .my-data .btn:disabled { opacity:.55; cursor:default; }
    .my-data-status { color:var(--st-color-text-muted); margin:10px 0; min-height:1.2em; }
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
  `;

  function template(ctx) {
    return `<section class="section-card my-data">
      <p class="my-data-summary" data-retention hidden></p>
      <form class="my-data-bar">
        <button type="button" class="btn btn-secondary" data-back hidden>${ctx.esc(common("back", "返回"))}</button>
        <input class="settings-control" type="search" aria-label="${ctx.esc(t("search", "搜索记录"))}" placeholder="${ctx.esc(t("search", "搜索记录"))}">
        <button type="submit" class="btn btn-blue">${ctx.esc(common("search", "搜索"))}</button>
        <button type="button" class="btn btn-secondary" data-refresh>${ctx.esc(common("refresh", "刷新"))}</button>
      </form>
      <p class="my-data-status" role="status"></p>
      <ul class="my-data-list" role="list"></ul>
      <nav class="my-data-pages" aria-label="${ctx.esc(t("pagination", "分页"))}" hidden>
        <button type="button" class="btn btn-secondary" data-prev>${ctx.esc(t("previous", "上一页"))}</button>
        <button type="button" class="btn btn-secondary" data-next>${ctx.esc(t("next", "下一页"))}</button>
      </nav>
    </section>`;
  }

  for (const id of paths.keys()) root.STSettingsPages.register({ id, html: template, ...(id === "my-names" && { style }) });

  function node(tag, content = "", className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = content;
    return element;
  }

  function detailRow(title, fields) {
    const box = node("details");
    box.append(node("summary", title, "my-data-title"));
    const data = node("dl", "", "my-data-fields");
    for (const [label, value] of fields) {
      if (value === "" || value == null) continue;
      data.append(node("dt", label), node("dd", value));
    }
    box.append(data);
    return box;
  }

  const byAppId = appId => "AppID " + appId;

  function rowDetails(id, row, time) {
    switch (id) {
      case "my-names":
        return detailRow(row.custom_name || row.steam_name || byAppId(row.appid), [
          ["AppID", row.appid], [t("steamName", "Steam 名称"), row.steam_name],
          [t("aliases", "别名"), row.aliases.join("、")], [t("mnemonic", "助记符"), row.mnemonic],
          [t("pinyin", "拼音"), row.pinyin], [t("updated", "更新时间"), time(row.updatedAt)],
        ]);
      case "my-notes":
        return detailRow(row.steam_name || byAppId(row.appid), [
          ["AppID", row.appid], [t("note", "备注"), row.note], [t("updated", "更新时间"), time(row.updated_at)],
        ]);
      case "my-price-monitors": {
        const price = row.target_mode === "amount"
          ? new Intl.NumberFormat(root.STI18n.intlLocale(), { style: "currency", currency: row.currency }).format(row.target_amount)
          : t("discount", "降价 $value$%", { value: row.target_discount });
        const kinds = { app: t("game", "游戏"), sub: t("package", "购买包"), bundle: t("bundle", "捆绑包") };
        const channels = [row.notify_qq && "QQ", row.notify_email && t("email", "邮件")].filter(Boolean).join(" / ");
        return detailRow((row.item_name || byAppId(row.appid || row.item_id)) + " · " + price, [
          [t("item", "商品"), kinds[row.item_type] + " #" + row.item_id],
          [t("reminder", "提醒"), channels || common("none", "无")],
          [t("reminderTime", "提醒时间"), row.notify_time + " · " + row.timezone],
          [t("updated", "更新时间"), time(row.updated_at)],
        ]);
      }
      case "my-achievements":
        return detailRow(row.translatedTitle || row.sourceTitle, [
          [t("original", "成就原文"), [row.sourceTitle, row.sourceDescription].filter(Boolean).join("\n")],
          [t("translation", "已保存译文"), [row.translatedTitle, row.translatedDescription].filter(Boolean).join("\n")],
          [t("language", "目标语言"), row.language],
          [t("source", "翻译来源"), row.origin === "ai" ? "AI" : t("manual", "手动")],
          [t("updated", "更新时间"), time(row.updatedAt)],
        ]);
      default:
        throw new Error("未知数据页面");
    }
  }

  async function local(action, fields) {
    const reply = await chrome.runtime.sendMessage({ type: "SETTINGS_LOCAL_DATA", action, ...fields });
    if (reply?.success !== true) throw Object.assign(new Error(reply?.error || t("readFailed", "读取记录失败")), { code: reply?.code });
    return reply.value;
  }

  async function cloud(ctx, path, page, search, signal) {
    const config = root.STConfig;
    const identity = await ctx.storage.getAuthIdentity({ strict: true });
    const sessionKey = root.STAuthSession.authKey(identity.auth);
    if (!sessionKey) throw Object.assign(new Error(t("login", "请先登录 Steam Buff。")), { code: 401 });
    const check = async () => {
      signal.throwIfAborted();
      const current = await ctx.storage.getAuthIdentity({ strict: true });
      if (identity.userId !== current.userId || sessionKey !== root.STAuthSession.authKey(current.auth))
        throw Object.assign(new Error(t("accountChanged", "账号已切换，请重试。")), { code: "account-changed" });
    };
    const client = root.STAuthClient.createClient({ storage: ctx.storage, refreshUrl: config.loginAuth("/auth/refresh") });
    const url = new URL(config.steamBuff(path));
    url.searchParams.set("page", String(page));
    if (search) url.searchParams.set("search", search);
    const reply = await client.authedRequest(url.href, {
      method: "GET", ownerId: identity.userId, sessionKey, beforeSend: check, touchAuth: false, privateRequest: true,
    });
    await check();
    if (reply.code !== 200 || reply.body?.code !== 200)
      throw Object.assign(new Error(reply.body?.message || t("readFailed", "读取记录失败")), { code: reply.code });
    return reply.body;
  }

  function mount(shadow, id, ctx) {
    const section = shadow.querySelector(".my-data");
    const form = section.querySelector("form");
    const searchField = form.querySelector("input");
    const status = section.querySelector("[role=status]");
    const list = section.querySelector("ul");
    const nav = section.querySelector(".my-data-pages");
    const back = form.querySelector("[data-back]");
    const refresh = form.querySelector("[data-refresh]");
    const prev = nav.querySelector("[data-prev]");
    const next = nav.querySelector("[data-next]");
    const lifetime = new AbortController();
    const log = root.STLoggerFactory.createLogger("settings", "my-data");
    let request, rowEvents;
    let page = 1, search = "", game, groupPage = 1, groupSearch = "", deleting = false;
    const chats = id === "my-chats";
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

    function render(rows) {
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
        } else entry.append(rowDetails(id, row, ctx.timeText));
        return entry;
      }));
    }

    async function load() {
      if (lifetime.signal.aborted) return;
      request?.abort();
      const controller = request = new AbortController();
      const { signal } = controller;
      rowEvents?.abort();
      section.setAttribute("aria-busy", "true");
      back.hidden = !game;
      back.textContent = game ? common("back", "返回") + " · " + byAppId(game) : common("back", "返回");
      list.replaceChildren();
      nav.hidden = true;
      status.textContent = common("loading", "正在加载…");
      try {
        const path = paths.get(id);
        const result = path ? await cloud(ctx, path, page, search, signal)
          : await local(chats ? "chat-list" : "achievements", { page, search, ...(game && { appId: game }) });
        if (signal.aborted) return;
        if (!Array.isArray(result?.data) || result.page !== page ||
            !Number.isSafeInteger(result.total) || result.total < 0 || result.per_page !== 50)
          throw new TypeError(t("invalid", "列表响应格式异常。"));
        const last = Math.max(1, Math.ceil(result.total / result.per_page));
        if (page > last) { page = last; return load(); }
        render(result.data);
        status.textContent = result.total
          ? t("pageCount", "第 $page$ / $last$ 页，共 $total$ 条", { page, last, total: result.total })
          : search ? t("noMatch", "没有符合搜索条件的记录。") : t("empty", "暂无记录。");
        prev.disabled = page <= 1;
        next.disabled = page >= last;
        nav.hidden = last <= 1;
      } catch (error) {
        if (signal.aborted) return;
        log.error("my-data-list-failed", "读取我的数据失败", { error, phase: id });
        status.textContent = error.code === 401 || error.code === "ACHIEVEMENT_ACCOUNT_REQUIRED" ? t("login", "请先登录 Steam Buff。")
          : error.code === 403 ? t("forbidden", "当前账号没有读取这类数据的权限。")
          : error.message || t("readFailed", "读取记录失败");
      } finally {
        if (request === controller && !signal.aborted) section.removeAttribute("aria-busy");
      }
    }

    const options = { signal: lifetime.signal };
    form.addEventListener("submit", event => { event.preventDefault(); page = 1; search = searchField.value.trim(); void load(); }, options);
    back.addEventListener("click", () => { game = undefined; page = groupPage; searchField.value = search = groupSearch; void load(); }, options);
    refresh.addEventListener("click", () => { void load(); }, options);
    prev.addEventListener("click", () => { if (page > 1) { page--; void load(); } }, options);
    next.addEventListener("click", () => { if (!next.disabled) { page++; void load(); } }, options);
    const accountChanged = (changes, area) => {
      if (area !== "local") return;
      const auth = changes.steam_buff_auth, membership = changes[root.STSettingsMembership.KEY];
      const key = root.STAuthSession.authKey;
      if ((auth && key(auth.oldValue) !== key(auth.newValue)) ||
          (membership && membership.oldValue?.userId !== membership.newValue?.userId)) {
        game = undefined;
        page = groupPage = 1;
        searchField.value = search = groupSearch = "";
        void load();
      }
    };
    if (!chats) chrome.storage.onChanged.addListener(accountChanged);
    void load();
    return () => {
      if (!chats) chrome.storage.onChanged.removeListener(accountChanged);
      lifetime.abort();
      rowEvents?.abort();
      request?.abort();
    };
  }

  root.STSettingsMyData = Object.freeze({ has: id => paths.has(id), mount });
})(globalThis);
