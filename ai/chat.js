/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 扩展隔离页的 AI 对话界面
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const text = (key, fallback, params) => STI18n.text(key, fallback, params);
  const service = byId("service"), input = byId("message"), composer = byId("composer");
  let history = byId("history"), historySlot;
  const transcript = byId("transcript"), status = byId("status"), stop = byId("stop");
  const checks = byId("tool-options"), toolsMenu = byId("tools");
  const toolsTrigger = toolsMenu.querySelector("summary"), toolNotice = byId("tool-save-status");
  const send = byId("send"), settings = byId("settings"), create = byId("new");
  const chatNickname = STConfig.aiChatNickname;
  const sendShortcutKey = STConfig.aiChatSendShortcutKey;
  const STREAM_PREVIEW_MS = 100;
  const markdown = window.markdownit({ html: false, linkify: false });
  const markdownTags = new Set([
    "p", "a", "strong", "em", "s", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
    "blockquote", "ol", "ul", "li", "table", "thead", "tbody", "tr", "th", "td",
  ]);
  const log = STLoggerFactory.createLogger("settings", "ai-chat");
  const params = new URL(location.href).searchParams;
  let requestedThread = params.get("thread");
  const desktop = params.get("layout") === "desktop";
  const web = params.get("layout") === "web";
  const pane = desktop || web;
  const welcome = byId("welcome");
  const suggestions = byId("suggestions"), suggestionFailures = byId("suggestion-failures");
  const welcomeStatus = byId("welcome-status");
  const recommendationSurface = welcomeSurface();
  const settingsPanel = recommendationSurface === "settings-center" && window.parent.location.pathname === "/settings/center.html";
  const retainsDrafts = desktop || settingsPanel;
  const historySwitchStatus = settingsPanel ? byId("history-switch-status") : null;
  const heading = document.querySelector("header > h1"), welcomeTitle = welcome.querySelector("h2");
  const drafts = new Map();
  let name = STConfig.aiChatName;
  let nicknameChanged = false;
  let userAvatar, avatarPort;
  let suggestionPort, suggestionListener;
  let guidance;
  document.documentElement.classList.toggle("desktop-chat", desktop);
  document.documentElement.classList.toggle("web-chat", web);
  const rawApp = Number(params.get("appId"));
  const appId = Number.isSafeInteger(rawApp) && rawApp > 0 && rawApp <= 0xffffffff ? rawApp : undefined;
  let port, pending, thread, sequence = 0;
  let conversationLoad, canReloadConversation = false;
  let toolSyncVersion = 0, savingTool = false;
  let toolOptions = [];
  let sendShortcutChanged = false, sendWithCtrl = true;
  let needsSettings = false;
  let records = [], services = [];
  let servicesChanged = false;
  let servicesReadFailed = false;
  let modelSelection;
  let searchSettings = { provider: "", invalid: false }, searchSettingsChanged = false;
  let failedTurn, resumeButton;
  let composerView, composerBusy = true;
  const preferenceSaves = new Map();
  let liveUsage, compressing = false;

  function option(id, label) {
    return new Option(label, id);
  }

  function setUserAvatar(img) {
    img.hidden = !userAvatar;
    if (userAvatar) img.src = userAvatar;
    else img.removeAttribute("src");
  }

  function receiveAvatar(event) {
    const prefix = STConfig.origin(web ? STConfig.hosts.steamWebAvatarCdn : STConfig.hosts.steamAvatarCdn);
    const path = web ? /^\/[0-9a-f]{40}\.jpg$/i : /^\/[0-9a-f]{40}_medium\.jpg$/i;
    const value = event.data;
    const valid = typeof value === "string" && value.startsWith(prefix) &&
      path.test(value.slice(prefix.length));
    const avatar = valid ? value : undefined;
    if (avatar === userAvatar) return;
    userAvatar = avatar;
    transcript.querySelectorAll(".message-user .message-avatar img").forEach(setUserAvatar);
  }

  function connectAvatar() {
    if (window.parent === window) return;
    const hosts = STConfig.hosts;
    const origin = desktop ? STConfig.origin(hosts.steamLoopback) : params.get("parentOrigin");
    if (web && origin !== STConfig.origin(hosts.steamStore) && origin !== STConfig.origin(hosts.steamCommunity)) return;
    const channel = new MessageChannel();
    avatarPort = channel.port1;
    avatarPort.onmessage = receiveAvatar;
    window.parent.postMessage({ type: "st-ai-chat-avatar-request" }, origin, [channel.port2]);
  }

  function avatar(assistant) {
    const badge = document.createElement("span");
    badge.className = "message-avatar";
    badge.setAttribute("aria-hidden", "true");
    const img = document.createElement("img");
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    if (assistant) img.src = "../images/ai/avatar.png";
    else {
      badge.textContent = text("ai_chat_you", "你");
      img.addEventListener("error", () => { img.hidden = true; });
      setUserAvatar(img);
    }
    badge.append(img);
    return badge;
  }

  let toolApproval;
  const approvalLabels = {
    "steam-read": ["ai_chat_approval_steam_read", "读取 Steam 数据"],
    write: ["ai_chat_approval_steam_write", "Steam 修改"],
    network: ["workflow_ui_network", "网络"],
    script: ["workflow_ui_run_javascript", "运行 JavaScript"],
    settings: ["ai_systemTool_approval", "管理扩展设置"],
  };
  const commerceActions = {
    add: ["ai_chat_approval_cart_add", "确认加购"],
    remove: ["ai_chat_approval_cart_remove", "确认移除"],
    clear: ["ai_chat_approval_cart_clear", "确认清空购物车"],
    claim: ["ai_chat_approval_free_claim", "确认免费领取"],
    checkout: ["ai_chat_approval_checkout_open", "前往 Steam 购物车"],
  };
  let followTranscript = true, readingPointer = null, scrollScheduled = false;
  const pendingSelection = new Map();
  function reading(node) {
    if (readingPointer && node.contains(readingPointer.target)) return true;
    const selection = document.getSelection();
    return selection && !selection.isCollapsed && selection.rangeCount && selection.getRangeAt(0).intersectsNode(node);
  }
  function afterSelection(node, update, protectedNode = node) {
    if (reading(protectedNode)) pendingSelection.set(node, { update, protectedNode });
    else { pendingSelection.delete(node); update(); }
  }
  function resumeSelectionUpdates() {
    for (const [node, { update, protectedNode }] of pendingSelection) {
      if (!node.isConnected) pendingSelection.delete(node);
      else if (!reading(protectedNode)) { pendingSelection.delete(node); update(); }
    }
  }
  function followLatest() {
    if (!followTranscript || scrollScheduled) return;
    scrollScheduled = true;
    queueMicrotask(() => {
      scrollScheduled = false;
      if (followTranscript && !reading(transcript)) transcript.scrollTop = transcript.scrollHeight;
    });
  }
  // 用户开始回看时立即让出滚动权，手动回到底部才重新跟随
  transcript.addEventListener("wheel", event => { if (event.deltaY < 0) followTranscript = false; }, { passive: true });
  transcript.addEventListener("scroll", () => {
    followTranscript = transcript.scrollHeight - transcript.clientHeight - transcript.scrollTop <= 1;
  }, { passive: true });
  transcript.addEventListener("pointerdown", event => {
    if (event.isPrimary && event.button === 0) readingPointer = { id: event.pointerId, target: event.target };
  });
  function pointerEnded(event) {
    if (readingPointer?.id !== event.pointerId) return;
    readingPointer = null;
    resumeSelectionUpdates();
  }
  window.addEventListener("pointerup", pointerEnded, true);
  window.addEventListener("pointercancel", pointerEnded, true);
  window.addEventListener("blur", () => { readingPointer = null; resumeSelectionUpdates(); });
  document.addEventListener("selectionchange", resumeSelectionUpdates);

  function clearApproval() {
    if (!toolApproval) return;
    send.before(stop);
    toolApproval.card.remove();
    toolApproval = null;
    composer.hidden = false;
    composerView?.syncSize();
    followLatest();
  }
  function mountApproval(card, decide, afterMount) {
    toolApproval = { card, decide };
    composer.hidden = true;
    composer.after(card);
    afterMount?.();
    card.focus({ preventScroll: true });
    followLatest();
  }
  function approvalRows(message, category) {
    const rows = [];
    const { appIds, term, nickname, searchProvider, steamId, steamAccountId, country, estimatedSubtotal, walletBalance, query,
      tutorialPostId, tutorialPage, toolInputs } = message.parameters;
    if (searchProvider) rows.push([text("settings.ai.provider", "供应商"), searchProviderName(searchProvider)]);
    if (appIds?.length && !message.items.length) rows.push([text("ai_chat_approval_app_id", "当前查询 AppID"), appIds.join(", ")]);
    if (term) rows.push([text("ai_chat_approval_keyword", "搜索词"), term]);
    if (tutorialPostId) rows.push([text("ai_chat_tutorial_post_id", "文章 ID"), String(tutorialPostId)]);
    if (tutorialPage) rows.push([text("ai_chat_tutorial_page", "页码"), String(tutorialPage)]);
    if (nickname) rows.push([text("ai_chat_approval_friend_nickname", "好友昵称"), nickname]);
    if (steamId) rows.push(["SteamID64", steamId]);
    if (steamAccountId && steamAccountId !== steamId)
      rows.push([text("ai_chat_approval_steam_account_id", "当前 SteamID64"), steamAccountId]);
    if (country) rows.push([text("ai_chat_approval_store_region", "商店地区"), country]);
    if (estimatedSubtotal) rows.push([text("ai_chat_approval_checkout_estimate", "预计小计"), estimatedSubtotal]);
    if (walletBalance) rows.push([text("ai_chat_wallet_balance", "Steam 钱包余额"), walletBalance]);
    const queryLabels = {
      start: ["workflow_approval_page_start", "分页起点"], limit: ["workflow_query_limit", "数量"],
      cardPage: ["workflow_approval_card_page", "卡牌页码"], sortBy: ["workflow_approval_sort_by", "排序"],
      language: ["workflow_approval_language", "语言"], reviewType: ["workflow_approval_review_type", "评测类型"],
      cursor: ["workflow_approval_cursor", "游标"],
    };
    for (const [key, value] of Object.entries(query ?? {}))
      if (Object.hasOwn(queryLabels, key)) rows.push([text(...queryLabels[key]), String(value)]);
    for (const [key, value] of Object.entries(toolInputs ?? {}))
      rows.push([key, typeof value === "string" ? value : JSON.stringify(value)]);
    for (const operation of message.operations) {
      const title = operation.kind === category ? "" : text(...approvalLabels[operation.kind]);
      const detail = operation.kind === "network" ? operation.method + " " + operation.origin
        : operation.kind === "script" ? operation.owner
        : operation.commerceRead === "cart" ? text("ai_chat_approval_cart_read", "读取当前账号的购物车和暂存信息")
        : operation.commerceRead === "license" ? text("ai_chat_approval_free_read", "核对当前账号对指定游戏与套餐的所有权")
        : operation.commerceRead === "checkout" ? text("ai_chat_approval_checkout_read", "读取当前购物车和 Steam 钱包余额")
        : operation.commerceRead === "wallet" ? text("ai_chat_approval_wallet_read", "核对收款账号和 Steam 钱包")
        : operation.commerceRead === "checkoutHandoff" ? text("ai_chat_approval_checkout_handoff", "打开原购物车，在 Steam 核对实际结账商品、最终金额和支付方式")
        : operation.steamData ? toolName(STAI.PROVIDER_TOOL_IDS[operation.steamData])
          : operation.wishlistMembership ? text("ai_chat_approval_wishlist_membership", "核对所列游戏的愿望单状态")
            : operation.wishlist ? text("ai_chat_approval_wishlist", "读取当前 Steam 账号的愿望单并查询价格")
              : operation.account ? text("ai_chat_approval_account", "本次调用可读取当前 Steam 账号的数据")
                : text("ai_chat_approval_public", "本次调用可读取 Steam 相关公开数据");
      rows.push([title, detail, operation.code]);
    }
    return rows;
  }
  function approvalWriteRow(item) {
    if (item.commerceAction) {
      const id = text(item.kind === "bundle" ? "ai_chat_approval_bundle_id" : "ai_chat_approval_package_id",
        item.kind === "bundle" ? "捆绑包 ID" : "套餐 ID") + " " + item.itemId;
      const priced = item.price?.formatted ? [item.price.formatted, item.price.currency].filter(Boolean).join(" ")
        : text("ai_chat_approval_price_unavailable", "当前价格未能核实");
      const detail = [item.name && id, item.appId && "AppID " + item.appId,
        item.lineId && text("ai_chat_approval_cart_line", "购物车行") + " " + item.lineId,
        item.gift && text("ai_chat_approval_cart_gift", "礼物"),
        item.privatePurchase && text("ai_chat_approval_cart_private", "私密购买"),
        item.coupon && text("ai_chat_approval_cart_coupon", "已用优惠券"),
        item.licenseType === "free_dlc" && text("ai_chat_approval_free_dlc", "免费 DLC 许可证"),
        priced].filter(Boolean).join(" · ");
      return [item.name || id, detail];
    }
    if (item.wishlistAction) return ["AppID " + item.appId, item.wishlistAction === "add"
      ? text("ai_chat_approval_wishlist_add", "添加到愿望单") : text("ai_chat_approval_wishlist_remove", "移出愿望单")];
    let detail;
    const after = item.customName ?? item.sortName;
    if (after !== undefined) {
      if (item.previousName !== undefined) {
        const values = { before: item.previousName || text("ai_chat_tool_approval_name_unset", "未设置"), after };
        detail = item.customName !== undefined
          ? text("ai_chat_tool_approval_custom_change", "自定义名称  $before$ → $after$", values)
          : text("ai_chat_tool_approval_sort_change", "排序名称  $before$ → $after$", values);
      } else {
        const label = item.customName !== undefined ? text("workflow.output.steam-custom-name", "自定义名称")
          : text("workflow.output.steam-sort-name", "排序名称");
        detail = label + " → " + after;
      }
    } else if (item.collection || item.collectionIds) {
      detail = text("ai_chat_approval_collections", "加入收藏分组") + " · " + (item.collection ?? item.collectionIds.join(", "));
    } else {
      detail = text("ai_chat_tool_approval_achievements", "保存 $count$ 条成就译文", { count: item.count }) + " · " + item.language;
    }
    return ["AppID " + item.appId, detail, undefined, item.translations];
  }
  function approvalList(rows) {
    const list = document.createElement("ul");
    for (const [label, detail, code, translations] of rows) {
      const row = document.createElement("li");
      for (const [tag, content] of [["strong", label], ["span", detail], ["code", code]]) {
        if (!content) continue;
        const element = document.createElement(tag);
        element.textContent = content;
        row.append(element);
      }
      if (translations?.length) {
        const disclosure = document.createElement("details"), summary = document.createElement("summary");
        summary.textContent = text("ai_chat_approval_write_details", "查看写入明细");
        disclosure.className = "chat-approval-translations";
        const source = text("achievementManager_source", "原文"), translated = text("achievementManager_translation", "译文");
        const empty = text("workflow_ui_empty_text", "空文本");
        disclosure.append(summary, approvalList(translations.map(entry => [
          entry.id + " · " + text("ai_chat_approval_revision", "修订号") + " " + entry.revision,
          [source, entry.title || empty, entry.description || empty, "", translated, entry.translatedTitle || empty,
            entry.translatedDescription || empty].join("\n"),
        ])));
        row.append(disclosure);
      }
      list.append(row);
    }
    return list;
  }
  function showApproval(notice, message, sendDecision, localFiles) {
    clearApproval();
    if (message.storeLogin) return showSteamStoreLogin(notice, message, sendDecision);
    const card = document.createElement("article"), title = document.createElement("h2");
    const name = message.toolName ?? toolName(message.toolId);
    const kinds = new Set(message.operations.map(operation => operation.kind));
    if (message.items.length && message.checkoutAction !== "openCart") kinds.add("write");
    if (message.settings?.length) kinds.add("settings");
    const kind = kinds.size === 1 ? kinds.values().next().value : "mixed";
    const header = document.createElement("header"), category = document.createElement("span");
    const body = document.createElement("div"), actions = document.createElement("footer");
    card.className = "chat-tool-approval";
    card.dataset.kind = kind;
    card.tabIndex = -1;
    category.className = "chat-approval-category";
    category.textContent = kind === "mixed" ? text("ai_chat_approval_title", "工具授权") : text(...approvalLabels[kind]);
    title.id = "chat-tool-approval-title";
    title.textContent = text("ai_chat_approval_question", "允许「$tool$」执行以下操作？", { tool: name });
    card.setAttribute("aria-labelledby", title.id);
    body.className = "chat-approval-body";
    body.setAttribute("role", "group");
    body.setAttribute("aria-labelledby", title.id);
    const rows = approvalRows(message, kind), writes = message.items.map(approvalWriteRow);
    if (rows.length) body.append(approvalList(rows));
    if (writes.length > 4) {
      const details = document.createElement("details"), summary = document.createElement("summary");
      details.open = message.items.some(item => item.wishlistAction || item.commerceAction);
      const label = message.checkoutAction === "openCart" ? text("ai_chat_approval_checkout_items", "查看购物车商品")
        : text("ai_chat_approval_write_details", "查看写入明细");
      summary.textContent = label + " (" + writes.length + ")";
      details.append(summary, approvalList(writes));
      body.append(details);
      details.addEventListener("toggle", updateBodyFocus);
    } else if (writes.length) {
      body.append(approvalList(writes));
    }
    if (message.settings?.length) {
      const format = value => typeof value === "string" ? value : JSON.stringify(value, null, 2);
      const settingActions = {
        create: ["common_create", "新建"], update: ["common_edit", "修改"], delete: ["common_delete", "删除"],
        clear: ["common_clear", "清空"], import: ["common_import", "导入"], export: ["common_export", "导出"],
        reset: ["workflow_ui_restore_defaults", "恢复初始化"], test: ["common_testConnection", "测试连接"],
        configure: ["common_edit", "修改"], copy: ["common_copy", "复制"], login: ["settings.account.login", "登录"],
        logout: ["settings.account.logout", "退出登录"],
      };
      body.append(approvalList(message.settings.map(({ label, target, action, before, after, note }) => [
        target ? label + " · " + target : label,
        [action && action !== "set" ? text(...(settingActions[action] ?? [undefined, action])) : undefined,
          before !== undefined && text("ai_systemTool_previousValue", "当前值") + "  " + format(before),
          after !== undefined && text("ai_systemTool_nextValue", "目标值") + "  " + format(after), note]
          .filter(line => line !== false && line !== undefined && line !== "").join("\n"),
      ])));
    }
    const files = message.settingFiles ?? [];
    if (files.length) body.append(approvalList(files.map(({ label, ref }) => [label, "#" + ref + " " + localFiles[ref - 1].name])));
    if (message.settingOrigins?.length)
      body.append(approvalList(message.settingOrigins.map(origin => [text("workflow_site_permissions", "域名授权"), origin])));
    const inputError = document.createElement("p");
    inputError.setAttribute("role", "alert");
    inputError.hidden = true;
    if (files.length || message.settingOrigins?.length) body.append(inputError);
    function updateBodyFocus() {
      if (body.scrollHeight > body.clientHeight) body.tabIndex = 0;
      else body.removeAttribute("tabindex");
    }
    let confirming = false;
    async function decide(approved) {
      if (toolApproval?.card !== card) return;
      if (approved && (files.length || message.settingOrigins?.length)) {
        if (confirming) return;
        confirming = true;
        const allow = actions.querySelector(".chat-approval-allow");
        allow.disabled = true;
        allow.setAttribute("aria-busy", "true");
        try {
          if (message.settingOrigins?.length) approved = await chrome.permissions.request({ origins: message.settingOrigins });
          if (toolApproval?.card !== card) return;
          let contents;
          if (approved && files.length) {
            // 本轮文件只在用户授权后读取；多个字段可以引用同一个本机配置
            const refs = new Set(files.map(file => file.ref));
            contents = Object.fromEntries(await Promise.all([...refs].map(async ref => [ref, await localFiles[ref - 1].text()])));
            if (toolApproval?.card !== card) return;
          }
          sendDecision(approved, contents);
        } catch (error) {
          inputError.hidden = false;
          failed(error, inputError);
          return;
        } finally {
          confirming = false;
          allow.disabled = false;
          allow.removeAttribute("aria-busy");
        }
      } else sendDecision(approved);
      clearApproval();
      notice.dataset.phase = "active";
      notice.textContent = approved ? text("ai_chat_approval_executing", "正在执行…") : text("ai_chat_approval_declined", "已拒绝本次操作");
      stop.focus({ preventScroll: true });
    }
    for (const [approved, label, shortcut] of [
      [false, text("ai_chat_approval_reject", "拒绝"), "Esc"],
      [true, message.checkoutAction === "openWallet" ? text("ai_chat_open_wallet_review", "打开兑换确认窗")
        : text(...(commerceActions[message.items[0]?.commerceAction] ?? ["ai_chat_approval_once", "允许一次"])), "↵"],
    ]) {
      const button = document.createElement("button"), key = document.createElement("kbd");
      button.type = "button";
      button.className = approved ? "chat-approval-allow" : "";
      if (!approved) button.setAttribute("aria-keyshortcuts", "Escape");
      key.textContent = shortcut;
      key.setAttribute("aria-hidden", "true");
      button.append(label, key);
      button.addEventListener("click", () => { void decide(approved); });
      actions.append(button);
    }
    header.append(category, stop);
    card.append(header, title, body, actions);
    notice.dataset.phase = "tool";
    notice.textContent = text("ai_chat_approval_waiting", "等待授权");
    mountApproval(card, decide, updateBodyFocus);
  }

  function showSteamStoreLogin(notice, message, sendDecision) {
    const { accountLicenses, familyManagement, wishlistPage, app, cartPage, walletRedeemPage } = STConfig.vendors.steamStore;
    const { page, appId, cardPage } = message.storeLogin, steamId = message.parameters?.steamAccountId;
    const community = page === "cards", transaction = ["cart", "wallet", "app"].includes(page);
    const targets = { licenses: accountLicenses, family_library: familyManagement(), wishlist: wishlistPage,
      cart: cartPage, wallet: walletRedeemPage };
    if (page === "app" && STAI.isToolAppId(appId)) targets.app = app(appId);
    if (community && /^\d{17}$/.test(steamId) && Number.isSafeInteger(cardPage) && cardPage > 0)
      targets.cards = STConfig.vendors.steamCommunity.badges(steamId, cardPage);
    if (!Object.hasOwn(targets, page)) { sendDecision(false); return; }
    const url = targets[page];
    const card = document.createElement("article"), header = document.createElement("header");
    const title = document.createElement("h2"), body = document.createElement("div"), description = document.createElement("div");
    const actions = document.createElement("footer"), decline = document.createElement("button"), resume = document.createElement("button");
    const pageNames = { app: text("ai_chat_login_app", "打开商品页"), cart: text("ai_chat_login_cart", "打开购物车"),
      wallet: text("ai_chat_login_wallet", "打开钱包兑换页"), cards: text("ai_chat_login_cards", "打开徽章页") };
    const visit = Object.assign(document.createElement("a"), {
      href: "steam://openurl/" + url, textContent: pageNames[page] ?? text("ai_chat_store_login_visit", "手动访问"),
    });
    const waiting = community ? text("ai_chat_login_community", "核对 Steam 社区登录")
      : text("ai_chat_store_login_waiting", "等待 Steam 商店登录");
    let visited = message.storeLogin.resumed === true;
    card.className = "chat-tool-approval";
    card.dataset.kind = "steam-read";
    card.tabIndex = -1;
    title.id = "chat-tool-approval-title";
    card.setAttribute("aria-labelledby", title.id);
    body.className = "chat-approval-body";
    description.setAttribute("role", "status");
    const rows = approvalRows(message, "steam-read");
    body.append(description);
    if (rows.length) body.append(approvalList(rows));
    decline.type = resume.type = "button";
    decline.textContent = text("ai_chat_approval_reject", "拒绝");
    decline.setAttribute("aria-keyshortcuts", "Escape");
    resume.textContent = transaction ? text("ai_chat_login_verify", "继续核验") : text("ai_chat_store_login_continue", "继续查询");
    resume.className = "chat-approval-allow";
    visit.className = "chat-approval-visit";
    function renderState(retry = false) {
      title.textContent = visited || community ? waiting : text("ai_chat_store_login_title", "允许打开 Steam 商店？");
      description.textContent = community ? text("ai_chat_login_cards_help", "请在 Steam 社区徽章页登录当前客户端账号，再继续查询卡牌进度。")
        : transaction ? text("ai_chat_login_prepare", "请在官方页面确认当前账号登录后继续核验。涉及变更时仍需单独确认。")
        : retry ? text("ai_chat_store_login_unconfirmed", "还未确认 Steam 商店登录。请在 Steam 完成登录后再继续查询。")
        : visited ? text("ai_chat_store_login_return", "在 Steam 确认已登录后，返回这里继续查询。")
          : text("ai_chat_store_login_description", "「$tool$」需要确认 Steam 商店网页登录。将在 Steam 客户端内打开对应页面。",
            { tool: message.toolName ?? toolName(message.toolId) });
      resume.hidden = !visited;
      visit.classList.toggle("chat-approval-allow", !visited);
      notice.dataset.phase = "tool";
      notice.textContent = visited ? waiting : text("ai_chat_approval_waiting", "等待授权");
    }
    function decide(approved) {
      if (toolApproval?.card !== card || approved && !visited) return;
      clearApproval();
      notice.dataset.phase = "active";
      notice.textContent = approved ? text("ai_chat_approval_executing", "正在执行…") : text("ai_chat_approval_declined", "已拒绝本次操作");
      stop.focus({ preventScroll: true });
      sendDecision(approved);
    }
    visit.addEventListener("click", event => {
      if (toolApproval?.card !== card) { event.preventDefault(); return; }
      if (visited) return;
      visited = true;
      renderState();
      resume.focus({ preventScroll: true });
    });
    decline.addEventListener("click", () => decide(false));
    resume.addEventListener("click", () => decide(true));
    header.append(title, stop);
    actions.append(decline, visit, resume);
    card.append(header, body, actions);
    renderState(visited);
    mountApproval(card, decide);
  }

  function connect() {
    if (port) return port;
    const opened = chrome.runtime.connect({ name: "st-ai-chat-v1" });
    port = opened;
    opened.onMessage.addListener(message => {
      if (message.type === "thread-title") { updateThreadTitle(message.id, message.title); return; }
      if (message.type === "composer-saved") {
        const saved = preferenceSaves.get(message.sequence);
        if (saved && !message.ok && thread?.id === saved.id) showComposerSaveFailure(saved.search);
        preferenceSaves.delete(message.sequence);
        return;
      }
      // 连接保活消息不带请求序号，也不更新审批卡。
      if (!pending || message.sequence !== pending.sequence) return;
      const { progress, resolve, reject } = pending;
      if (message.type === "settings-file") {
        const { filename, data } = message.file ?? {};
        if (typeof filename !== "string" || !/^[a-zA-Z0-9._-]+\.json$/.test(filename) || typeof data !== "string") return;
        const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }
      if (message.type === "tool-approval") return progress?.(message, (approved, settingFiles) => {
        if (port === opened && pending?.sequence === message.sequence) opened.postMessage({
          action: "decide-tool", sequence: message.sequence, id: message.id, approved,
          ...(settingFiles && { settingFiles }),
        });
      });
      if (["delta", "tools", "thinking", "reasoning", "usage", "compaction"].includes(message.type)) return progress?.(message);
      clearApproval();
      pending = null;
      if (message.type === "done") resolve(message.result);
      else reject(Object.assign(new Error("AI chat operation failed"), {
        code: message.code, parameter: message.parameter, detail: message.detail, familyUrl: message.familyUrl, licenseUrl: message.licenseUrl,
      }));
    });
    opened.onDisconnect.addListener(() => {
      const reason = chrome.runtime.lastError;
      if (port !== opened) return;
      clearApproval();
      port = null;
      for (const saved of preferenceSaves.values())
        if (saved.id === thread?.id) showComposerSaveFailure(saved.search);
      preferenceSaves.clear();
      pending?.reject(Object.assign(new Error("AI chat connection ended", { cause: reason }), { code: "CHAT_CONNECTION_LOST" }));
      pending = null;
    });
    return opened;
  }

  function call(action, payload = {}, progress) {
    if (pending) return Promise.reject(new Error("AI chat operation already in progress"));
    const channel = connect();
    return new Promise((resolve, reject) => {
      pending = { sequence: ++sequence, resolve, reject, progress };
      try { channel.postMessage({ action, sequence, ...payload, turnProgress: true }); }
      catch (error) { pending = null; reject(error); }
    });
  }

  async function readToolDetail(id, detailId) {
    const channel = chrome.runtime.connect({ name: "st-ai-chat-v1" });
    try {
      return await new Promise((resolve, reject) => {
        channel.onMessage.addListener(message => {
          if (message.sequence !== 1) return;
          if (message.type === "done") resolve(message.result);
          else reject(Object.assign(new Error("AI tool details could not be loaded"), {
            code: message.code, parameter: message.parameter, detail: message.detail,
          }));
        });
        channel.onDisconnect.addListener(() => reject(Object.assign(new Error("AI chat connection ended", {
          cause: chrome.runtime.lastError,
        }), { code: "CHAT_CONNECTION_LOST" })));
        channel.postMessage({ action: "tool-detail", sequence: 1, id, detailId });
      });
    } finally {
      channel.disconnect();
    }
  }

  function showComposerSaveFailure(search) {
    status.textContent = search ? text("ai_chat_search_preference_failed", "未能保存本会话的联网搜索设置")
      : text("ai_chat_model_preference_failed", "未能保存本会话的模型和思考档位");
  }

  function saveConversationPreference(patch) {
    if (!thread.revision) return;
    const channel = connect();
    const data = { id: thread.id, sequence: ++sequence };
    const search = Object.hasOwn(patch, "searchEnabled");
    preferenceSaves.set(data.sequence, { id: data.id, search });
    try {
      channel.postMessage({ action: "set-composer", ...data, ...patch });
    } catch (error) {
      preferenceSaves.delete(data.sequence);
      log.error("chat-composer-save-request-failed", "提交会话偏好失败", { error });
      showComposerSaveFailure(search);
    }
  }

  function saveModelPreference(composer, changedLevels = {}) {
    thread.composer = composer;
    saveConversationPreference({ composer: { ...composer, lastEnabled: changedLevels } });
  }

  function saveSearchPreference(enabled) {
    thread.searchEnabled = enabled;
    saveConversationPreference({ searchEnabled: enabled });
    syncSearch();
  }

  function markdownLink(value) {
    let url;
    try { url = new URL(value); }
    catch (error) {
      if (!(error instanceof TypeError)) throw error;
      return null;
    }
    return (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username && !url.password ? url.href : null;
  }

  function tutorialImage(entry) {
    if (!entry) return null;
    const href = markdownLink(entry.url);
    if (!href) return null;
    const { origin, pathname } = new URL(href);
    if (![STConfig.urls.siteOrigin, STConfig.urls.siteMediaOrigin].includes(origin) ||
        !/\.(?:png|jpe?g|webp|gif|avif)$/i.test(pathname)) return null;
    return { ...entry, href };
  }

  function showTutorialImage(figure, entry, description) {
    if (figure.dataset.imageId === entry.id && figure.firstElementChild?.getAttribute("src") === entry.href) return;
    const image = document.createElement("img");
    const note = document.createElement("span");
    note.className = "tutorial-image-error";
    note.hidden = true;
    note.textContent = text("ai_chat_tutorial_image_failed", "教程截图加载失败。");
    image.alt = entry.alt || description || entry.caption || text("ai_chat_tutorial_image", "教程截图");
    image.loading = "lazy";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => {
      image.classList.add("tutorial-image-unavailable");
      note.hidden = false;
    }, { once: true });
    figure.className = "tutorial-image";
    figure.dataset.imageId = entry.id;
    figure.setAttribute("role", "figure");
    figure.replaceChildren(image, note);
    if (entry.caption) {
      const caption = document.createElement("span");
      caption.className = "tutorial-image-caption";
      caption.textContent = entry.caption;
      figure.append(caption);
    }
    image.src = entry.href;
  }

  /** 根据解析 token 更新允许的节点，只有当前回复真实引用的教程图片可加载 */
  function renderMarkdown(root, tokens, images = [], { first = root.firstChild, protect, trackBlock } = {}) {
    let parent = root;
    let next = first;
    const media = images.length ? new Map(images.map(item => [item.id, item])) : null;

    function place(tag) {
      const current = next;
      next = current?.nextSibling ?? null;
      if (current && (tag ? current.localName === tag : current.nodeType === Node.TEXT_NODE)) return current;
      const node = tag ? document.createElement(tag) : document.createTextNode("");
      if (current) current.replaceWith(node);
      else parent.append(node);
      return node;
    }

    function trimChildren() {
      while (next) {
        const child = next;
        next = child.nextSibling;
        if (parent !== root || !protect?.(child)) child.remove();
      }
    }

    function render(list) {
      for (let i = 0; i < list.length; i++) {
        const token = list[i];
        if (token.hidden) continue;
        if (parent === root && token.level === 0 && token.map) {
          trackBlock?.(token.map[0], next ? next.previousSibling : root.lastChild);
          // 先保留用户正在选择的块，后面的段落仍在原顺序追加。
          if (next && protect?.(next)) {
            next = next.nextSibling;
            if (token.nesting === 1) {
              do { i++; } while (i + 1 < list.length && list[i].level > 0);
            }
            continue;
          }
        }
        if (token.type === "inline") {
          render(token.children);
        } else if (["text", "text_special", "image"].includes(token.type)) {
          if (token.type === "image" && media) {
            const reference = /^tutorial-image:([1-9]\d*-[1-9]\d*)$/.exec(token.attrGet("src"))?.[1];
            const entry = tutorialImage(media.get(reference));
            if (entry) {
              showTutorialImage(place("span"), entry, token.content);
              continue;
            }
          }
          const node = place();
          if (node.data !== token.content) {
            if (token.content.startsWith(node.data)) node.appendData(token.content.slice(node.length));
            else node.data = token.content;
          }
        } else if (token.type === "softbreak" || token.type === "hardbreak") {
          place("br");
        } else if (token.type === "code_inline") {
          const code = place("code");
          updateCode(code, token.content);
        } else if (token.type === "fence" || token.type === "code_block") {
          const pre = place("pre");
          const code = pre.firstElementChild ?? pre.appendChild(document.createElement("code"));
          updateCode(code, token.content);
        } else if (markdownTags.has(token.tag)) {
          if (token.nesting === -1) {
            trimChildren();
            next = parent.nextSibling;
            parent = parent.parentNode;
            continue;
          }
          const href = token.tag === "a" ? markdownLink(token.attrGet("href")) : null;
          const node = place(token.tag === "a" && !href ? "span" : token.tag);
          if (href && node.getAttribute("href") !== STConfig.externalNavigation.resolve(href).href)
            STConfig.externalNavigation.applyToLink(node, href);
          if (token.tag === "ol") {
            const start = token.attrGet("start");
            if (start === null) node.removeAttribute("start");
            else if (node.start !== Number(start)) node.start = Number(start);
          }
          if (token.nesting === 1) {
            parent = node;
            next = node.firstChild;
          }
        }
      }
    }
    render(tokens);
    trimChildren();
  }

  function updateCode(code, value) {
    const node = code.firstChild;
    if (node && value.startsWith(node.data)) {
      if (value.length > node.length) node.appendData(value.slice(node.length));
    } else code.textContent = value;
  }

  function messageFrame(role) {
    const row = document.createElement("article");
    row.className = "message message-" + role;
    const assistant = role === "assistant";
    const body = pane ? document.createElement("div") : row;
    if (pane) {
      body.className = "message-body";
      row.append(avatar(assistant), body);
    }
    const who = document.createElement("strong");
    who.className = "message-author";
    who.textContent = assistant ? name : text("ai_chat_you", "你");
    if (assistant) who.title = name;
    const content = document.createElement(assistant ? "div" : "p");
    content.className = assistant ? "message-text reply-card" : "message-text";
    body.append(who, content);
    transcript.append(row);
    return { row, content };
  }

  const localeTime = value => {
    const date = new Date(value);
    return value != null && Number.isFinite(date.getTime()) ? date.toLocaleString(STI18n.intlLocale()) : "";
  };

  function replyText(parent, value, before = null, images) {
    const prose = document.createElement("div");
    prose.className = "message-markdown";
    renderMarkdown(prose, markdown.parse(value, {}), images);
    parent.insertBefore(prose, before);
  }

  function previewTokens(source, env = {}) {
    const tokens = markdown.parse(source, env);
    const index = tokens.findLastIndex(token => token.type === "inline");
    if (index < 0 || tokens.slice(index + 1).some(token => token.nesting >= 0) || /\n[ \t]*\n[ \t]*$/.test(source))
      return tokens;

    const tail = tokens[index];
    if (tokens[index - 1]?.type === "paragraph_open") {
      const lines = tail.content.split("\n");
      const last = lines.at(-1).trim();
      const hasPendingDivider = lines.at(-2)?.includes("|") && /^[|:\s-]+$/.test(last);
      // 表头在分隔线到达前会被解析为普通段落。只暂缓还可能属于表格的末尾行。
      if (hasPendingDivider || last.startsWith("|") || (last.indexOf("|") > 0 && last.endsWith("|"))) {
        const ready = lines.slice(0, hasPendingDivider ? -2 : -1).join("\n");
        if (!ready) {
          tokens.splice(index - 1, 3);
          return tokens;
        }
        tail.content = ready;
        tail.children = markdown.parseInline(ready, env)[0].children;
        return tokens;
      }
    }

    const last = tail.children.at(-1);
    if (last?.type === "text" || last?.type === "em_close") {
      const emphasis = /(?<![\\`*])(\*{1,3})(?=\S|$)([^*\n]*?)(\*{0,2})$/.exec(tail.content);
      if (emphasis && emphasis[3].length < emphasis[1].length && (last.type === "text" || emphasis[3])) {
        const prefix = tail.content.slice(0, emphasis.index);
        const atBoundary = !/[\p{L}\p{N}\p{M}]$/u.test(prefix);
        const boldAfterHan = emphasis[1].length > 1 && /\p{Script=Han}$/u.test(prefix);
        if (atBoundary || boldAfterHan) {
          tail.children = markdown.parseInline(prefix + emphasis[2], env)[0].children;
          return tokens;
        }
      }
    }
    const link = last?.type === "text" && /(?<!\\)\[([^\[\]\n]*)\]\([^\n)]*$/.exec(tail.content);
    if (link) {
      const ready = tail.content.slice(0, link.index) + link[1];
      tail.children = markdown.parseInline(ready, env)[0].children;
    }
    return tokens;
  }

  function sourceLink(source, label) {
    const href = markdownLink(source.url);
    if (!href) return null;
    const url = new URL(href);
    if (source.kind === "tutorial") {
      if (url.origin !== STConfig.urls.siteOrigin) return null;
    } else if (source.kind !== "web-search" && (url.protocol !== "https:" || !["store.steampowered.com", "isthereanydeal.com"].includes(url.hostname)))
      return null;
    const link = document.createElement("a");
    STConfig.externalNavigation.applyToLink(link, href);
    link.textContent = label;
    return link;
  }

  function referenceLink(source, index) {
    return sourceLink(source, "[" + (source.reference ?? index + 1) + "] " + source.name + " ↗");
  }

  function appendSources(reply, sources = [], legacy = false) {
    const footer = document.createElement("div");
    footer.className = "sources";
    const label = document.createElement("span");
    label.textContent = text("ai_chat_references", "参考资料");
    footer.append(label);
    for (const [index, source] of sources.entries()) {
      const link = referenceLink(source, index);
      if (link) {
        if (legacy) {
          const timestamp = localeTime(source.checkedAt);
          if (timestamp) link.append(" · ", timestamp);
        }
        footer.append(link);
      }
    }
    if (footer.childElementCount > 1) reply.append(footer);
  }

  function formatPrice(price) {
    return price ? new Intl.NumberFormat(STI18n.intlLocale(), { style: "currency", currency: price.currency }).format(price.amount) :
      text("common_none", "暂无");
  }

  function searchProviderName(id) {
    return id === "bocha" ? text("settings_ai_search_bocha", "博查 Web Search") : STAI.searchProvider(id)?.name;
  }

  function openSteamLink(url, label) {
    return desktop || STClientEnvironment.isSteamClientPage()
      ? Object.assign(document.createElement("a"), { href: "steam://openurl/" + url, textContent: label })
      : sourceLink({ url }, label);
  }

  function toolRecoveryLink({ errorCode: code, errorParameter, source, facts }) {
    if (code === "STEAM_LOGIN_REQUIRED" && errorParameter === "client") return null;
    const { origin, cartPage, app, familyManagement, walletRedeemPage, accountLicenses, wishlistPage } = STConfig.vendors.steamStore;
    let product;
    const productRequired = code === "STEAM_WISHLIST_STORE_REQUIRED" || code === "STEAM_WISHLIST_SESSION_REQUIRED" ||
      facts?.license && (facts.license.nativeRequired || ["STEAM_LICENSE_PAGE_REQUIRED", "STEAM_LOGIN_REQUIRED", "STEAM_LICENSE_READ_FAILED"].includes(code));
    if (productRequired && URL.canParse(source?.url)) {
      const url = new URL(source.url);
      const appId = url.pathname.match(/^\/app\/([1-9]\d*)(?:\/|$)/)?.[1];
      if (url.origin === origin && appId) product = app(appId);
    }
    const cart = code === "STEAM_CART_PAGE_REQUIRED" || source?.url === cartPage &&
      ["STEAM_LOGIN_REQUIRED", "STEAM_CART_READ_PAGE_UNAVAILABLE", "STEAM_CART_UNCONFIRMED"].includes(code);
    const family = ["STEAM_LOGIN_REQUIRED", "FAMILY_GROUP_MISSING", "FAMILY_STORE_PAGE_UNAVAILABLE", "FAMILY_STORE_PAGE_REQUIRED"].includes(code) && source?.url === familyManagement();
    const wishlist = ["FAMILY_STORE_PAGE_REQUIRED", "STEAM_WISHLIST_SESSION_REQUIRED"].includes(code) && source?.url === wishlistPage;
    const wallet = facts?.walletOutcome === "native_required" && source?.url === walletRedeemPage;
    const licenses = Boolean(code) && source?.url === accountLicenses;
    if (!product && !cart && !family && !wishlist && !wallet && !licenses && !["STEAM_CART_STORE_PAGE_REQUIRED", "STEAM_LOGIN_REQUIRED"].includes(code)) return null;
    const url = product ?? (cart ? cartPage : family || wishlist || wallet || licenses ? source.url : origin + "/");
    const label = licenses ? text("ai_chat_open_account_licenses", "打开账户许可证页")
      : wallet ? text("ai_chat_wallet_open_steam", "打开 Steam 兑换页")
      : family ? text("workflow_ui_family_library", "家庭库") : cart ? text("ai_chat_approval_checkout_open", "前往 Steam 购物车")
      : text("ai_chat_steam_open_store", "打开 Steam 商店");
    return openSteamLink(url, label);
  }

  function toolFailure(step) {
    return (step.facts?.wishlist ?? step.facts?.commerce)?.reason ||
      (step.errorCode === "CHAT_TOOL_INVALID" && step.errorDetail) ||
      failureText(step.errorCode, step.errorParameter, step.errorDetail);
  }

  function toolFacts(step, sources) {
    const facts = document.createElement("dl");
    const field = (label, value) => {
      if (value == null || value === "") return;
      const name = document.createElement("dt");
      const detail = document.createElement("dd");
      name.textContent = label;
      detail.append(value instanceof Node ? value : String(value));
      facts.append(name, detail);
    };
    field("AppID", step.appId);
    field(text("ai_chat_tool_started", "开始时间"), localeTime(step.startedAt));
    for (const item of step.facts?.settings ?? []) {
      const status = { saved: "已保存", "restart-required": "已保存，待重启", completed: "已完成", unchanged: "已是目标值",
        stopped: "已停止", skipped: "已取消", failed: "失败", partial: "部分完成", opened: "已打开",
        waiting: text("ai_systemTool_pending", "待处理") }[item.status] ?? item.status;
      field(item.target ? item.label + " · " + item.target : item.label,
        [status, item.reason, typeof item.warning === "string" && item.warning].filter(Boolean).join(" · "));
    }
    if (step.search) {
      field(text("settings.ai.provider", "供应商"), searchProviderName(step.search.provider));
      field(text("ai_chat_approval_keyword", "搜索词"), step.search.query);
    }
    const change = step.facts?.wishlist ?? step.facts?.commerce;
    if (change) field(text("ai_chat_tool_changed", "已修改"), change.saved.toLocaleString(STI18n.intlLocale()));
    if (step.facts?.configurationIssue)
      field(text("workflow_ui_editor", "编辑器"), failureText(step.facts.configurationIssue));
    const { source, facts: data } = step;
    // 可编辑工具编号和指令编号不相同，旧会话未记录指令时保留原来的显示方式
    const provider = step.provider ?? step.id;
    const lookup = [STAI.PROVIDER_TOOL_IDS.game_batch, STAI.PROVIDER_TOOL_IDS.wishlist_game].includes(provider) && Number.isInteger(data?.count);
    const accountTool = Object.values(STAI.ACCOUNT_TOOLS).some(tool => tool.id === provider);
    if (lookup) {
      field(text("ai_chat_batch_found", "查到"), data.matched);
      if (data.notFound) field(text("ai_chat_batch_not_found", "未找到"), data.notFound);
      if (data.failed) field(text("common_failed", "失败"), data.failed);
      if (data.skipped) field(text("ai_chat_batch_skipped", "未请求"), data.skipped);
    } else if (accountTool && (step.state === "done" || data?.failed > 0)) {
      field(step.state === "done" ? text("ai_chat_tool_result", "结果") : text("ai_chat_search_result_count", "结果数"), data.count);
      field(text("ai_chat_tool_changed", "已修改"), data.changed);
      field(text("common_failed", "失败"), data.failed);
    }
    if (step.state !== "done") {
      if (step.errorCode) field(text("ai_chat_tool_result", "结果"), toolFailure(step));
      field(text("ai_chat_tool_continue", "下一步"), toolRecoveryLink(step));
      return facts;
    }
    if (data?.familyUpdatedAt) field(text("ai_chat_tool_data_at", "数据时间"), localeTime(data.familyUpdatedAt));
    if (step.search) {
      const { count, references } = step.search;
      if (count === 0) field(text("ai_chat_tool_result", "结果"), text("ai_chat_search_no_results", "没有找到相关网页"));
      else if (Number.isInteger(count)) field(text("ai_chat_search_result_count", "结果数"), count.toLocaleString(STI18n.intlLocale()));
      const links = document.createDocumentFragment();
      for (const item of sources) {
        if (item.kind !== "web-search" || !references?.includes(item.reference)) continue;
        const link = referenceLink(item);
        if (link) links.append(link, document.createElement("br"));
      }
      if (links.childNodes.length) field(text("ai_chat_references", "参考资料"), links);
      else if (count > 0 && STAI.searchProvider(step.search.provider)?.transientSources)
        field(text("ai_chat_references", "参考资料"), text("ai_chat_search_transient_sources", "Brave 来源仅在本次回复中展示。"));
    }
    if (provider === STAI.PROVIDER_TOOL_IDS.game && typeof data.found === "boolean")
      field(text("ai_chat_tool_result", "结果"), data.found ? data.name : text("common_none", "暂无"));
    if (provider === STAI.PROVIDER_TOOL_IDS.players)
      field(text("ai_chat_tool_players", "Steam 在线人数"), data.players.toLocaleString(STI18n.intlLocale()));
    if (provider === STAI.STORE_SEARCH_TOOL_ID) {
      field(text("ai_chat_tool_result", "结果"),
        text("ai_chat_tool_search_result", "本页 $matched$ 项，Steam 候选共 $total$ 项", {
          matched: data.matched.toLocaleString(STI18n.intlLocale()),
          total: data.candidateTotal.toLocaleString(STI18n.intlLocale()),
        }));
    }
    if (provider === STAI.PROVIDER_TOOL_IDS.prices) {
      field(text("ai_chat_tool_region", "地区"), data.country);
      field(text("ai_chat_tool_current_price", "当前价格"), formatPrice(data.current));
      field(text("ai_chat_tool_low", "历史最低价"), formatPrice(data.low));
      if (data.low) field(text("ai_chat_tool_low_at", "史低记录时间"), localeTime(data.lowAt));
    }
    if (!lookup && STAI.storeTool(provider)) field(text("ai_chat_search_result_count", "结果数"), change?.count ?? data?.count);
    if (data?.walletIssue)
      field(text("ai_chat_wallet_balance", "钱包余额"), failureText(data.walletIssue.code, data.walletIssue.httpStatus));
    if (accountTool && !lookup) {
      if (Number.isInteger(data.matched) && data.matched !== data.count)
        field(text("ai_chat_search_result_count", "结果数"), data.matched);
      if (data.unavailable > 0) field(text("ai_chat_query_unavailable", "未能核实的条目"), data.unavailable);
      if (typeof data.found === "boolean") field(text("ai_chat_tool_result", "结果"), data.found ? data.name : text("common_none", "暂无"));
    }
    if (source) {
      if (!data?.familyUpdatedAt) field(text("ai_chat_tool_data_at", "数据时间"), localeTime(source.checkedAt));
      const index = sources.findIndex(item => !item.kind && item.url === source.url);
      if (index >= 0) field(text("ai_chat_references", "参考资料"), referenceLink(sources[index], index));
    }
    return facts;
  }

  const toolStates = {
    running: ["ai_chat_tool_running", "查询中"],
    waiting: ["ai_chat_approval_waiting", "等待授权"],
    done: ["ai_chat_tool_done", "已完成"],
    blocked: ["ai_chat_tool_blocked", "未执行"],
    failed: ["common_failed", "失败"],
    stopped: ["ai_chat_tool_stopped", "已停止"],
  };
  const walletStates = {
    native_checkout: ["ai_chat_wallet_native_checkout", "已打开 Steam 购物车"],
    native_required: ["ai_chat_wallet_follow_steam", "需在 Steam 继续"],
    uncertain: ["ai_chat_wallet_result_pending", "结果待核实"],
    redeemed: ["ai_chat_wallet_redeemed", "Steam 已确认兑换"],
    empty_cart: ["ai_chat_wallet_empty_cart", "购物车为空"],
  };
  const walletFollowups = ["native_checkout", "native_required", "uncertain", "empty_cart"];
  const walletRecoveryReasons = {
    page_required: ["ai_chat_wallet_page_required", "未能打开 Steam 官方兑换页，请手动打开后回到聊天重试。"],
    login_required: ["ai_chat_steam_store_login_required", "请在当前 Steam 商店登录后重试。"],
    form_unavailable: ["ai_chat_wallet_form_unavailable", "Steam 官方兑换页未显示充值码兑换表单。"],
    currency_unverified: ["ai_chat_wallet_currency_unverified", "未能核对当前 Steam 账号的钱包币种"],
    native_required: ["ai_chat_wallet_native_required", "请在 Steam 完成地址或验证码核验"],
    unavailable: ["ai_chat_wallet_unavailable", "请在 Steam 官方兑换页核对当前钱包后继续"],
    refused: ["ai_chat_wallet_refused", "Steam 拒绝了这次兑换，请核对账号和充值码"],
    rate_limited: ["ai_chat_wallet_rate_limited", "Steam 限制了请求频率"],
  };

  function toolName(id) {
    if (id === STAI.WEB_SEARCH_TOOL_ID) return text("ai_chat_web_search", "联网搜索");
    const system = globalThis.STSystemTools?.find(id);
    if (system) return globalThis.STSystemTools.name(system);
    const definition = STAI.steamProvider(id);
    return definition ? text(definition.label, definition.name) : text("ai_chat_tool_call", "工具调用");
  }

  function showToolIssue(step) {
    return step.errorCode === "CHAT_TOOL_UNCONFIRMED" ||
      (step.state === "failed" || step.state === "blocked" && step.errorCode !== "CHAT_TOOL_DECLINED") && step.errorCode ||
      step.facts?.walletIssue || step.facts?.configurationIssue || step.facts?.license?.nativeRequired ||
      (step.facts?.wishlist ?? step.facts?.commerce)?.partial ||
      walletFollowups.includes(step.facts?.walletOutcome) || Object.hasOwn(walletRecoveryReasons, step.facts?.walletResult);
  }

  function toolDetails(step, message, threadId) {
    const details = document.createElement("details");
    details.className = "reply-tool-details";
    const summary = document.createElement("summary");
    summary.textContent = text("ai_chat_tool_detail_show", "查看详情");
    const body = document.createElement("div");
    body.className = "reply-tool-detail-body";
    const status = document.createElement("span");
    status.className = "reply-tool-detail-status";
    status.setAttribute("role", "status");
    details.append(summary, body);
    body.append(status);

    let loading = false, loaded = false;
    details.addEventListener("toggle", async () => {
      if (!details.open || loading || loaded) return;
      loading = true;
      status.textContent = text("common_loading", "加载中…");
      try {
        const saved = step.detailEntry ?? (step.detailId ? await readToolDetail(threadId, step.detailId) : null);
        const previousError = step.errorDetail ?? (message?.steps?.at(-1) === step && message.interrupted === step.errorCode
          ? message.interruptedDetail : undefined);
        const entry = saved ?? {
          execution: { toolId: step.id, state: step.state, startedAt: step.startedAt },
          ...(step.errorCode && { error: { code: step.errorCode, message: previousError, parameter: step.errorParameter } }),
        };
        const copy = document.createElement("button");
        copy.type = "button";
        copy.className = "reply-tool-copy";
        copy.textContent = text("ai_chat_tool_detail_copy", "复制 JSON");
        copy.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(JSON.stringify(entry, null, 2));
            status.textContent = text("ai_chat_tool_detail_copied", "已复制");
          } catch (error) {
            log.warn("chat-tool-detail-copy-failed", "复制工具调用详情失败", { error });
            status.textContent = text("common_copyFailedManual", "复制失败，请手动复制");
          }
        });
        const actions = document.createElement("div");
        actions.className = "reply-tool-detail-actions";
        status.textContent = "";
        actions.append(copy, status);
        body.append(actions);
        const field = (key, label, value, missing) => {
          const section = document.createElement("section");
          section.dataset.field = key;
          const title = document.createElement("div");
          title.className = "reply-tool-detail-label";
          title.textContent = label;
          section.append(title);
          if (key === "effective") {
            const modes = [...new Set(value?.steamRequests?.map(request => request.query?.category3).filter(Boolean))];
            if (modes.length) {
              const applied = document.createElement("code");
              applied.className = "reply-tool-detail-filter";
              applied.textContent = "Steam · " + modes.map(mode => "category3=" + mode).join(" · ");
              section.append(applied);
            }
          }
          const block = document.createElement(value !== undefined ? "pre" : "p");
          if (value !== undefined) {
            block.textContent = typeof value === "string" ? value : JSON.stringify(value, null, 2);
            block.tabIndex = 0;
            block.setAttribute("aria-label", label);
          } else block.textContent = missing ?? text("ai_chat_tool_detail_unrecorded", "未记录");
          section.append(block);
          body.append(section);
        };
        if (entry.unavailable === "transient-search") {
          const note = document.createElement("p");
          note.textContent = text("ai_chat_tool_detail_transient", "相关搜索资料仅供本轮回复使用，明细只保存执行信息。");
          body.append(note);
        } else {
          field("input", text("ai_chat_tool_detail_input", "传入参数"), entry.input);
          field("effective", text("ai_chat_tool_detail_effective", "实际使用的值"), entry.effective);
          field("output", text("ai_chat_tool_detail_output", "工具返回"), entry.output, saved?.error
            ? text("ai_chat_tool_detail_no_output", "未产生返回") : undefined);
          if (entry.error) field("error", text("ai_chat_tool_detail_error", "具体报错"), entry.error);
          if (entry.modelOutput !== undefined) field("model-output", text("ai_chat_tool_detail_model", "发给模型"), entry.modelOutput);
        }
        field("execution", text("ai_chat_tool_detail_execution", "执行信息"), entry.execution);
        loaded = true;
      } catch (error) {
        failed(error, status);
      } finally {
        loading = false;
      }
    });
    return details;
  }

  function toolStateText(step) {
    const outcome = step.facts?.walletOutcome;
    const label = step.errorCode === "CHAT_TOOL_UNCONFIRMED" ? walletStates.uncertain
      : step.state === "done" && Object.hasOwn(walletStates, outcome) ? walletStates[outcome] : toolStates[step.state];
    return (step.facts?.wishlist ?? step.facts?.commerce)?.partial || step.facts?.partial && step.errorCode !== "CHAT_TOOL_UNCONFIRMED"
      ? text("ai_chat_tool_partial", "部分完成") : text(...label);
  }

  function toolRow(container, step) {
    const name = document.createElement("span");
    const state = document.createElement("span");
    name.textContent = step.name || toolName(step.id);
    state.className = "reply-tool-state";
    state.textContent = toolStateText(step);
    container.append(name, state);
  }

  function replyToolActivity(step, activity) {
    if (activity) {
      const state = activity.lastChild, label = toolStateText(step);
      if (state.textContent !== label || pendingSelection.has(state))
        afterSelection(state, () => { state.textContent = label; });
    } else {
      activity = document.createElement("div");
      activity.className = "reply-tool-activity";
      toolRow(activity, step);
    }
    activity.dataset.state = step.state;
    return activity;
  }

  function replyTool(step, sources, message) {
    const tool = document.createElement("details");
    const summary = document.createElement("summary");
    tool.className = "reply-tool";
    tool.dataset.state = step.state;
    tool.open = Boolean(showToolIssue(step));
    toolRow(summary, step);
    tool.append(summary, toolFacts(step, sources), toolDetails(step, message, thread.id));
    return tool;
  }

  function replyProcess(content, before, elapsedMs, open = false) {
    const details = document.createElement("details");
    details.className = "reply-process";
    details.open = open;
    const summary = document.createElement("summary");
    const label = text("ai_chat_view_process", "查看过程");
    summary.textContent = Number.isFinite(elapsedMs)
      ? text("common_elapsedSeconds", "用时 $seconds$ 秒", { seconds: Math.max(1, Math.ceil(elapsedMs / 1000)).toLocaleString(STI18n.intlLocale()) })
      : label;
    if (Number.isFinite(elapsedMs)) summary.setAttribute("aria-label", label + " · " + summary.textContent);
    const body = document.createElement("div");
    body.className = "reply-process-body";
    let animation;
    let closing = false;

    function settle(nextOpen) {
      details.open = nextOpen;
      animation?.cancel();
      animation = null;
      closing = false;
      body.inert = false;
    }

    function setOpen(nextOpen) {
      if (!animation && nextOpen === details.open) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        settle(nextOpen);
        return;
      }
      const start = details.getBoundingClientRect();
      settle(nextOpen);
      const end = details.getBoundingClientRect();
      // 保留详情到收起结束，让内容随边框逐步裁切。
      details.open = true;
      closing = !nextOpen;
      body.inert = closing;
      const box = ({ width, height }) => ({ width: `${width}px`, height: `${height}px`, overflow: "clip" });
      const transition = details.animate([box(start), box(end)], {
        id: "reply-process-resize", duration: 200, easing: "ease-out", fill: "both",
      });
      animation = transition;
      transition.onfinish = () => {
        if (animation === transition) settle(nextOpen);
      };
    }
    summary.addEventListener("click", event => {
      event.preventDefault();
      setOpen(closing || !details.open);
    });
    details.append(summary, body);
    content.insertBefore(details, before);
    return { summary, body };
  }

  function replyReasoning(parent, content = "") {
    const section = document.createElement("div");
    section.className = "reply-reasoning";
    const copy = document.createElement("div");
    copy.className = "reply-reasoning-text";
    const value = copy.appendChild(document.createTextNode(content));
    section.append(copy);
    parent.append(section);
    return value;
  }

  function compactionActivity(phase) {
    const row = document.createElement("div");
    row.className = "reply-compaction";
    row.textContent = compactionText(phase, true);
    return row;
  }

  function appendContinue(content, message) {
    if (!message?.resumable) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "reply-continue";
    button.textContent = text("ai_chat_continue", "继续");
    button.addEventListener("click", event => { void submit(event, true); });
    resumeButton = button;
    content.append(button);
  }

  function appendReceipts(content, message) {
    if (message?.receiptSummary)
      replyText(content, text("ai_chat_confirmed_receipts", "写入回执") + "\n\n" + message.receiptSummary);
  }

  function appendToolIssues(content, steps, interruption) {
    for (const step of steps) {
      if (!showToolIssue(step)) continue;
      const { walletIssue, configurationIssue, walletOutcome, walletResult, license } = step.facts ?? {};
      const walletReason = Object.hasOwn(walletRecoveryReasons, walletResult) ? text(...walletRecoveryReasons[walletResult]) : null;
      const change = step.facts?.wishlist ?? step.facts?.commerce;
      const reason = [
        step.state !== "done" && step.errorCode && step.errorCode !== interruption ? toolFailure(step)
          : change?.partial && !step.errorCode ? change.reason || toolStateText(step) : "",
        step.state === "done" && license?.nativeRequired && license.reason,
        walletIssue && failureText(walletIssue.code, walletIssue.httpStatus),
        configurationIssue && failureText(configurationIssue),
        walletOutcome === "native_checkout"
          ? text("ai_chat_checkout_next", "已打开 Steam 购物车。请在 Steam 核对最终金额和支付方式后确认付款。")
          : walletReason ?? (walletFollowups.includes(walletOutcome) && toolStateText(step)),
      ].filter(Boolean).join(" · ");
      const link = toolRecoveryLink(step);
      if (!reason && !link) continue;
      const row = document.createElement("div");
      row.className = "reply-tool-issue";
      if (walletOutcome) row.dataset.outcome = walletOutcome;
      row.append((step.name || toolName(step.id)) + (reason ? " · " + reason : ""));
      if (link) row.append(link);
      content.append(row);
    }
  }

  function appendSavedSteps(body, message, live = false) {
    const steps = message.steps ?? [];
    const reasoningSteps = message.reasoningSteps ?? [];
    let reasoningIndex = 0;
    for (const [index, step] of steps.entries()) {
      while (reasoningSteps[reasoningIndex]?.beforeStep === index)
        replyReasoning(body, reasoningSteps[reasoningIndex++].content);
      if (step.type === "text") replyText(body, step.content);
      else if (step.type === "compaction") body.append(compactionActivity(step.status));
      else body.append(live ? replyToolActivity(step) : replyTool(step, message.sources ?? [], message));
    }
    for (; reasoningIndex < reasoningSteps.length; reasoningIndex++)
      replyReasoning(body, reasoningSteps[reasoningIndex].content);
  }

  function addMessage(message) {
    const { row, content } = messageFrame(message.role);
    if (message.role === "user") {
      const attachments = message.imageCount && text("ai_chat_sent_images", "$count$ 张图片", { count: message.imageCount });
      const local = message.fileCount && text("ai_chat_sent_local_files", "$count$ 个本机附件", { count: message.fileCount });
      content.textContent = [message.content, attachments, local].filter(Boolean).join("\n");
    }
    else {
      const hasProcess = Boolean(message.steps?.length || message.reasoningSteps?.length);
      if (hasProcess) {
        const { body } = replyProcess(content, null, message.elapsedMs, Boolean(message.interrupted));
        appendSavedSteps(body, message);
      }
      if (message.content?.trim()) replyText(content, message.content, null, message.tutorialImages);
      if (!message.interrupted) appendReceipts(content, message);
      appendToolIssues(content, message.steps ?? [], message.interrupted);
      if (message.interrupted) {
        const notice = document.createElement("p");
        notice.className = "reply-status";
        failed({ code: message.interrupted, parameter: message.interruptedParameter, detail: message.interruptedDetail }, notice);
        content.append(notice);
      }
      appendSources(content, message.sources, !hasProcess);
      appendContinue(content, message);
    }
    return row;
  }

  function renderHistory() {
    const titles = new Map(records.map(record => [record.id, record.title]));
    if (retainsDrafts) {
      const untitled = text("ai_chat_untitled", "新会话");
      for (const [id, draft] of drafts) {
        if (!titles.has(id) && draft.unsaved)
          titles.set(id, draft.text.trim().split("\n", 1)[0].slice(0, 80) || untitled);
      }
      if (!titles.has(thread.id)) titles.set(thread.id, thread.title || untitled);
    }
    const current = text("ai_chat_current", "当前会话");
    const id = titles.has(thread.id) ? thread.id : "";
    if (!historySlot) {
      history.replaceChildren(option("", current), ...Array.from(titles, ([id, title]) => option(id, title)));
      history.value = id;
      return;
    }
    const focused = document.activeElement === history;
    const label = text("ai_chat_switch_session", "切换会话");
    const html = STSearchCombo.searchComboHtml(Array.from(titles, ([value, label]) => ({ value, label, search: label })), {
      id: "history", label, value: id, text: titles.get(id) ?? current, expandLabel: label,
      placeholder: text("ai_chat_search_history", "搜索会话标题"),
      emptyLabel: text("ai_chat_history_no_matches", "没有匹配的会话"), modal: true, restoreOnClose: true,
    });
    STSearchCombo.closeSearchCombo(historySlot);
    STDomUtils.setTrustedHTML(historySlot, STDomUtils.trustedHTML(html, "ai-chat-search-combo"));
    history = historySlot.querySelector("#history");
    if (focused) history.focus({ preventScroll: true });
  }

  function updateThreadTitle(id, title) {
    const record = records.find(item => item.id === id);
    if (!record) return;
    record.title = title;
    if (thread?.id === id) thread.title = title;
    if (historySlot) STSearchCombo.updateSearchComboLabel(history, id, title);
    else renderHistory();
  }

  function firstAvailableModel(models) {
    return models.find(model => model.isDefault) ?? models[0];
  }

  function renderServices() {
    // 同一会话的刷新沿用当前可用选择，打开其他会话时重新读取其偏好
    const currentId = modelSelection?.threadId === thread.id ? service.value || modelSelection.serviceId : undefined;
    const preferred = currentId ?? thread.composer?.serviceId ?? thread.serviceId;
    const selected = services.find(item => item.id === preferred) ?? firstAvailableModel(services);
    service.replaceChildren(...services.map(item => option(item.id, item.name + " · " + (item.modelName || item.model))));
    service.value = selected?.id ?? "";
    modelSelection = { threadId: thread.id, serviceId: selected?.id ?? currentId };
    composerView?.setServices(services, thread.composer);
    syncSearch();
    syncUsage();
    updateSettingsLink();
    const empty = text("ai_chat_no_available_models", "没有可用模型。请在「扩展设置 → AI 服务」配置或启用模型。");
    const failure = failureText("CHAT_MODEL_LIST_READ_FAILED");
    if (servicesReadFailed) status.textContent = failure;
    else if (!services.length) status.textContent = empty;
    else if (status.textContent === empty || status.textContent === failure) status.textContent = "";
  }

  function applyThreadUpdate(next) {
    const savedModel = next.composer?.serviceId;
    if (savedModel && savedModel !== thread.composer?.serviceId && savedModel !== service.value) modelSelection = undefined;
    thread = next;
  }

  function renderControls() {
    const draft = drafts.get(thread.id);
    renderHistory();
    renderServices();
    composerView?.setDraft(thread.id, draft?.files);
    busy(false);
    syncUsage();
    syncSuggestionFailures();
  }

  function render() {
    pendingSelection.clear();
    followTranscript = true;
    failedTurn = null;
    resumeButton = null;
    liveUsage = undefined;
    if (pane) {
      welcome.hidden = thread.messages.length > 0;
      transcript.replaceChildren(welcome);
    } else transcript.replaceChildren();
    for (const message of thread.messages) addMessage(message);
    transcript.scrollTop = transcript.scrollHeight;
    renderControls();
    if (pane) void refreshGuidance();
  }

  function updateSettingsLink() {
    settings.hidden = desktop || (!web && services.length > 0 && !needsSettings);
  }

  function busy(value, generating = false) {
    composerBusy = value;
    create.disabled = history.disabled = service.disabled = value;
    if (historySlot) {
      const toggle = historySlot.querySelector("[data-st-combo-toggle]");
      if (toggle) toggle.disabled = value;
      if (value) STSearchCombo.closeSearchCombo(historySlot);
    }
    input.disabled = value;
    syncToolControls();
    composerView?.setBusy(value);
    syncComposer();
    if (pane) send.hidden = generating;
    stop.hidden = !generating;
    stop.disabled = !generating;
    stop.removeAttribute("aria-busy");
    if (pane) for (const button of suggestions.children) if (button.tagName === "BUTTON") button.disabled = value;
    if (!value) void refreshServices();
  }

  function syncComposer() {
    if (!composerBusy && !pending && !savingTool && historySwitchStatus?.textContent) historySwitchStatus.textContent = "";
    input.required = !composerView?.imageCount();
    send.disabled = !canSend();
    resumeButton?.setAttribute("aria-disabled", String(!canRequest()));
    composerView?.syncSize();
  }

  const selectedService = () => services.find(item => item.id === service.value);

  const canRequest = () => !composerBusy && !pending && !savingTool && !servicesChanged && !servicesReadFailed && Boolean(selectedService());

  function enabledSearchProvider() {
    const selected = selectedService();
    return pane && thread?.searchEnabled === true && selected && selected.supportsTools !== false ? searchSettings.provider : "";
  }

  function syncSearch() {
    composerView?.setSearchPreference(searchSettings, thread?.searchEnabled === true);
    const model = selectedService();
    composerView?.setToolsEnabled(Boolean(model && model.supportsTools !== false));
  }

  function canSend() {
    const selected = selectedService(), typed = Boolean(input.value.trim()), images = composerView?.imageCount() ?? 0;
    return canRequest() && Boolean(typed || images) &&
      (!typed || selected.inputs?.text !== false) && (composerView?.imagesSendable() ?? true);
  }

  function syncUsage() {
    if (!thread || !composerView) return;
    const selected = selectedService();
    const matches = record => selected && record?.serviceId === selected.id && record.serviceRevision === selected.revision;
    const actual = liveUsage ?? thread.usage;
    const report = matches(actual) ? actual : undefined;
    const compression = matches(thread.compaction) ? thread.compaction : undefined;
    const awaiting = !liveUsage?.completed && thread.awaitingUsage;
    const last = liveUsage && !liveUsage.completed && matches(thread.usage) ? thread.usage.last : report?.last;
    const waitingForSelected = matches(awaiting);
    const phase = compressing ? "running" : !liveUsage && compression?.atRevision === thread.revision && compression.awaitingUsage !== false ? compression.status
      : waitingForSelected ? "done" : undefined;
    composerView.setUsage({
      used: awaiting ? undefined : last?.total,
      total: selected?.contextWindow,
      awaiting: Boolean(awaiting && (waitingForSelected || report)),
      usage: report,
      status: phase,
      compression: compression?.usage,
      available: Boolean(selected?.inputs?.text !== false && selected && thread.canCompact),
    });
  }

  function compactionText(phase, inTurn = false) {
    if (phase === "done" && inTurn) return text("ai_chat_turn_compacted", "已压缩较早的对话");
    const message = {
      running: ["ai_chat_compaction_running", "正在压缩上下文…"],
      done: ["ai_chat_compaction_done", "已压缩，等待新用量"],
      failed: ["ai_chat_compaction_failed", "压缩未完成，已保留原上下文。"],
      incomplete: ["ai_chat_compaction_failed", "压缩未完成，已保留原上下文。"],
      stopped: ["ai_chat_compaction_stopped", "已停止压缩，已保留原上下文。"],
    }[phase];
    return message ? text(...message) : "";
  }

  function beginCompaction() {
    compressing = true;
    status.textContent = compactionText("running");
    syncUsage();
  }

  function finishCompaction() {
    if (!compressing) return;
    compressing = false;
    const record = thread.compaction;
    status.textContent = compactionText(record?.atRevision === thread.revision ? record.status : "failed");
    syncUsage();
  }

  async function compactContext() {
    const selected = selectedService();
    if (composerBusy || pending || !thread?.canCompact || !selected || selected.inputs?.text === false) return;
    busy(true, true);
    beginCompaction();
    try {
      applyThreadUpdate(await call("compact", {
        id: thread.id, revision: thread.revision, serviceId: selected.id, serviceRevision: selected.revision,
      }));
      finishCompaction();
      renderServices();
    } catch (error) {
      compressing = false;
      if (error.code !== "CHAT_STOPPED") log.error("chat-compaction-request-failed", "压缩操作未完成", { error });
      failed(error);
    } finally {
      busy(false);
      syncUsage();
      input.focus();
    }
  }

  function newThread() {
    return { id: crypto.randomUUID(), revision: 0, serviceId: firstAvailableModel(services)?.id, messages: [] };
  }

  function stashDraft() {
    if (!retainsDrafts) return;
    const files = composerView?.draftFiles() ?? [];
    if (!input.value && !files.length && thread.revision !== 0) {
      drafts.delete(thread.id);
      return;
    }
    drafts.set(thread.id, {
      text: input.value,
      files,
      unsaved: thread.revision === 0 ? thread : null,
    });
  }

  function syncToolControls() {
    for (const box of checks.querySelectorAll("input")) box.disabled = composerBusy || savingTool;
  }

  function renderTools(items) {
    const sameRows = items.length === toolOptions.length && items.every((tool, index) =>
      tool.id === toolOptions[index].id && tool.name === toolOptions[index].name);
    toolOptions = items;
    syncSearch();
    if (!sameRows) {
      const focused = checks.contains(document.activeElement) ? document.activeElement.value : null;
      checks.replaceChildren(...items.map(tool => {
        const label = document.createElement("label");
        const box = document.createElement("input");
        box.type = "checkbox";
        box.value = tool.id;
        label.append(box, document.createTextNode(tool.name));
        return label;
      }));
      if (focused) ([...checks.querySelectorAll("input")].find(box => box.value === focused) || toolsTrigger).focus();
    }
    for (const [index, box] of [...checks.querySelectorAll("input")].entries()) box.checked = items[index].enabled;
    byId("tool-empty").hidden = items.length > 0;
    syncToolControls();
  }

  function applySendShortcut(value) {
    sendWithCtrl = value !== "enter";
    send.setAttribute("aria-keyshortcuts", sendWithCtrl ? "Control+Enter" : "Enter");
  }

  async function refreshServices(retry = false) {
    if ((!servicesChanged && !retry) || !thread || composerBusy || pending || savingTool) return;
    servicesChanged = false;
    const result = call("services");
    syncComposer();
    try {
      const updated = await result.catch(error => {
        log.error("chat-services-refresh-failed", "刷新聊天服务信息失败", { error });
        return null;
      });
      if (servicesChanged) return;
      servicesReadFailed = updated === null;
      services = updated ?? [];
      renderServices();
    } finally {
      syncComposer();
      if (servicesChanged) void refreshServices();
    }
  }

  function applyNickname(value) {
    name = chatNickname.normalize(value);
    document.title = name;
    heading.textContent = heading.title = name;
    welcomeTitle.textContent = welcomeTitle.title = name;
    for (const author of transcript.querySelectorAll(".message-assistant .message-author"))
      author.textContent = author.title = name;
  }

  function onPreferenceChanged(changes, area) {
    if (area !== "local") return;
    if (Object.hasOwn(changes, chatNickname.storageKey)) {
      nicknameChanged = true;
      applyNickname(changes[chatNickname.storageKey].newValue);
    }
    if (Object.hasOwn(changes, sendShortcutKey)) {
      sendShortcutChanged = true;
      applySendShortcut(changes[sendShortcutKey].newValue);
    }
    if (Object.hasOwn(changes, STConfig.aiSearchKey)) {
      searchSettingsChanged = true;
      searchSettings = STAI.searchSettingsState(changes[STConfig.aiSearchKey].newValue);
      syncSearch();
    }
    const change = changes[STConfig.automationConfigKey];
    if (change) {
      toolSyncVersion += 1;
      renderTools(STAI.chatToolsFromWorkflow(change.newValue));
    }
    if (Object.hasOwn(changes, STAI.SERVICES_KEY) || Object.hasOwn(changes, STAI.storageKey("enabled"))) {
      servicesChanged = true;
      void refreshServices();
    }
  }

  async function setToolEnabled(event) {
    const box = event.target;
    const current = toolOptions.find(tool => tool.id === box.value);
    if (!current) return;
    const enabled = box.checked;
    if (pending || savingTool || enabled === current.enabled) {
      box.checked = current.enabled;
      return;
    }
    const version = toolSyncVersion;
    savingTool = true;
    toolNotice.hidden = true;
    checks.setAttribute("aria-busy", "true");
    syncToolControls();
    syncComposer();
    try {
      const items = await call("set-tool-enabled", { id: current.id, enabled });
      if (version === toolSyncVersion) renderTools(items);
    } catch (error) {
      log.error("chat-tool-toggle-failed", "保存 AI 工具启用状态失败", { error });
      renderTools(toolOptions);
      toolNotice.textContent = text("common_saveFailed", "保存失败");
      toolNotice.hidden = false;
    } finally {
      savingTool = false;
      checks.removeAttribute("aria-busy");
      syncToolControls();
      syncComposer();
      if (toolsMenu.open && document.activeElement === document.body)
        (box.isConnected && !box.disabled ? box : toolsTrigger).focus({ preventScroll: true });
      void refreshServices();
    }
  }

  async function switchSession(id) {
    if (pending || !thread || id === thread.id || (desktop && !id)) {
      return;
    }
    const focused = document.activeElement === history;
    stashDraft();
    busy(true);
    try {
      const draft = drafts.get(id);
      const next = draft?.unsaved || (id ? await call("read", { id }) : newThread());
      if (!next) throw new Error("AI chat history record unavailable");
      thread = next;
      const record = records.find(item => item.id === id);
      if (record && next.title) record.title = next.title;
      if (settingsPanel && !record && next.revision > 0) {
        records.unshift({ id: next.id, title: next.title, serviceId: next.serviceId });
      }
      input.value = draft?.text || "";
      status.textContent = "";
    } catch (error) {
      renderHistory();
      busy(false);
      failed(error);
      return false;
    }
    render();
    if (focused) history.focus({ preventScroll: true });
    return true;
  }

  function iconControl(control, label) {
    control.setAttribute("aria-label", label);
    control.title = label;
    control.textContent = "";
  }

  function mountPane() {
    const header = document.querySelector("main > header");
    const historyLabel = history.closest("label");
    header.querySelector("h1").hidden = true;
    historyLabel.classList.add("chat-history");
    historyLabel.querySelector("span").textContent = text("ai_chat_switch_session", "切换会话");
    historySlot = document.createElement("div");
    history.replaceWith(historySlot);
    STComponents.ensureStyle("st-ai-chat-search-combo", STComponents.searchComboCss);
    const scope = header.closest("main");
    STSearchCombo.bindSearchCombos(scope, undefined, (control, id) => {
      if (control === history) void switchSession(id);
      else if (control.id === "composer-model-search") composerView.selectModel(id);
    }, scope, {
      onDismiss: control => { if (control.id === "composer-model-search") composerView.closeModelPicker(); },
    });
    const session = document.createElement("div");
    session.className = "chat-session";
    session.append(historyLabel, create);
    header.prepend(session);
    iconControl(create, text("ai_chat_new_session", "新建会话"));
    document.querySelector(".selectors").hidden = true;
    input.placeholder = text("ai_chat_composer_placeholder", "尽管问…");
    composerView = STChatComposer.mount(composer, {
      service, text, locale: STI18n.intlLocale(), appId, onDraftChange: syncComposer, onModelPreference: saveModelPreference,
      onSearchPreference: saveSearchPreference,
    });
    composerView.setBusy(composerBusy);
    syncComposer();
    if (desktop) {
      transcript.tabIndex = 0;
      const { titleHeight, brandWidth, controlsWidth, toolSlotWidth, minDragWidth, sessionWidth } = STConfig.aiChatWindowLayout;
      header.style.setProperty("--chat-title-height", titleHeight + "px");
      session.style.setProperty("--chat-session-width", sessionWidth + "px");
      if (params.get("titlebar") === "hosted" && window.parent !== window) {
        header.style.setProperty("--chat-title-start", brandWidth + "px");
        header.style.setProperty("--chat-title-end", `calc(${controlsWidth + toolSlotWidth / 2}px - var(--chat-control-size) / 2)`);
        session.style.setProperty("--chat-session-width", `min(${sessionWidth}px, calc(100dvw - ${brandWidth + minDragWidth + toolSlotWidth + controlsWidth}px))`);
      }
    }
  }

  function mountWeb() {
    const actions = byId("web-actions");
    const close = byId("web-close");
    actions.prepend(toolsMenu, settings);
    actions.hidden = settings.hidden = false;
    for (const control of [settings, close]) iconControl(control, control.textContent);
    close.addEventListener("click", requestClose);
    if (window.parent !== window) window.parent.postMessage({ type: "st-ai-chat-ready" }, "*");
  }

  function welcomeSurface() {
    const origin = location.ancestorOrigins?.[0];
    const { steamLoopback, steamStore } = STConfig.hosts;
    if (desktop && params.get("titlebar") === "hosted" && origin === STConfig.origin(steamLoopback)) return "steam-client";
    if (!web || !origin || origin !== params.get("parentOrigin")) return;
    if (origin === location.origin) return "settings-center";
    if (origin === STConfig.origin(steamStore)) return STClientEnvironment.isSteamClientPage() ? "steam-client" : "steam-web";
  }

  async function refreshGuidance() {
    const locale = STI18n.locale();
    const key = recommendationSurface && thread && !welcome.hidden ? `${thread.id}:${locale}` : "";
    if (guidance?.key === key) return;
    const request = guidance = { key };
    suggestions.replaceChildren();
    suggestions.hidden = welcomeStatus.hidden = true;
    if (!key) return;
    try {
      const result = await STAIRecommendations.load(recommendationSurface, locale, "welcome");
      if (guidance !== request || welcome.hidden) return;
      const visible = STAIRecommendations.sample(result.items);
      STAIRecommendations.render(suggestions, visible, receiveSuggestion);
      for (const button of suggestions.children) if (button.tagName === "BUTTON") button.disabled = composerBusy;
      suggestions.hidden = visible.length === 0;
    } catch (error) {
      if (guidance !== request || welcome.hidden) return;
      log.error("chat-welcome-recommendations-failed", "读取欢迎区推荐失败", { error });
      welcomeStatus.textContent = STAIRecommendations.unavailable(error);
      welcomeStatus.hidden = false;
    }
  }

  function syncSuggestionFailures() {
    let visible = false;
    for (const row of suggestionFailures.children) {
      if (!row.dataset.thread && thread) row.dataset.thread = thread.id;
      row.hidden = row.dataset.thread !== (thread?.id ?? "");
      visible ||= !row.hidden;
    }
    suggestionFailures.hidden = !visible;
  }

  function showSuggestionFailure(question, reason, existing) {
    const row = existing ?? document.createElement("div");
    const caption = document.createElement("span");
    caption.textContent = `${question} · ${reason}`;
    row.replaceChildren(caption);
    if (thread || canReloadConversation) {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = text("common_retry", "重试");
      retry.addEventListener("click", async event => {
        if (!event.isTrusted) return;
        retry.disabled = true;
        try {
          if (!thread) await loadConversation();
          else if (servicesReadFailed) await refreshServices(true);
        } catch (error) {
          log.error("chat-suggestion-reload-failed", "重试推荐问题时读取聊天状态失败", { error });
          showSuggestionFailure(question, suggestionFailureText(error), row);
          return;
        }
        await sendSuggestion(question, row);
      });
      row.append(retry);
    }
    if (!existing) {
      row.dataset.thread = thread?.id ?? "";
      suggestionFailures.append(row);
    }
    syncSuggestionFailures();
  }

  function suggestionFailureText(error) {
    return failureText(error.code, error.parameter, error.detail ?? STLoggerSchema.redactText(error.message));
  }

  async function sendSuggestion(question, row) {
    const model = selectedService();
    const unavailable = !thread || servicesReadFailed || !model;
    if (unavailable || model.inputs?.text === false || !canRequest()) {
      const reason = unavailable
        ? (servicesReadFailed ? failureText("CHAT_MODEL_LIST_READ_FAILED") :
          status.textContent || text("ai_chat_no_available_models", "没有可用模型。请在「扩展设置 → AI 服务」配置或启用模型。"))
        : model.inputs?.text === false
          ? failureText("CHAT_INPUT_TYPE_UNAVAILABLE")
          : text("ai_chat_suggestion_busy", "对话正在处理其他操作，请稍后重试。");
      showSuggestionFailure(question, reason, row);
      return;
    }
    row?.remove();
    if (row) syncSuggestionFailures();
    try {
      const failure = await submit(null, false, question);
      if (failure) showSuggestionFailure(question, suggestionFailureText(failure));
    } catch (error) {
      log.error("chat-suggestion-failed", "推荐问题发送失败", { error });
      showSuggestionFailure(question, suggestionFailureText(error));
    }
  }

  function receiveSuggestion(suggestion) {
    if (suggestion?.action !== "send" && suggestion?.action !== "fill") return false;
    const item = STAIRecommendations.item(suggestion);
    if (item.action === "fill") {
      input.value = input.value ? input.value + "\n\n" + item.text : item.text;
      syncComposer();
      input.focus();
    } else void sendSuggestion(item.text);
    return true;
  }

  async function receiveNativeRecommendation(reference) {
    const reply = await chrome.runtime.sendMessage({ type: "AI_RECOMMENDATION_TAKE", reference });
    if (reply?.success !== true || !receiveSuggestion(reply.item)) {
      throw new Error(reply?.error || "聊天未接收推荐选择");
    }
  }

  function connectSuggestions() {
    if (window.parent === window) return;
    const { steamLoopback, steamStore } = STConfig.hosts;
    const ready = { type: "st-ai-chat-suggestions-ready" };
    if (desktop && params.get("titlebar") === "hosted") {
      // Steam 宿主只转交引用，正文由扩展后台验证并一次性交付。
      const channel = new MessageChannel();
      suggestionPort = channel.port1;
      suggestionPort.onmessage = event => {
        if (!event.isTrusted || typeof event.data?.reference !== "string") return;
        void receiveNativeRecommendation(event.data.reference).catch(error => {
          log.error("chat-recommendation-take-failed", "接收 Steam 推荐失败", { error });
          failed(error);
        });
      };
      window.parent.postMessage(ready, STConfig.origin(steamLoopback), [channel.port2]);
      return;
    }
    const store = STConfig.origin(steamStore);
    const parentOrigin = params.get("parentOrigin");
    const settingsHost = parentOrigin === location.origin;
    if (!web || (!settingsHost && parentOrigin !== store)) return;
    // 同 URL 的其他聊天文档也会收到运行时消息，只让发出这次 ready 的文档消费
    const instance = crypto.randomUUID();
    suggestionListener = (message, sender, respond) => {
      if (message?.type !== "st-ai-chat-suggestion" || message.instance !== instance ||
          sender.id !== chrome.runtime.id || sender.origin !== parentOrigin ||
          (settingsHost && sender.url?.split("?")[0] !== chrome.runtime.getURL("settings/center.html"))) return;
      try { respond(receiveSuggestion(message.suggestion)); }
      catch (error) {
        log.error("chat-recommendation-invalid", "聊天推荐参数无效", { error });
        respond(false);
      }
    };
    chrome.runtime.onMessage.addListener(suggestionListener);
    window.parent.postMessage({ ...ready, instance }, parentOrigin);
  }

  function failureText(code, parameter, detail) {
    if (code === "STEAM_LOGIN_REQUIRED" && parameter === "client")
      return text("ai_chat_login_client", "请在 Steam 客户端登录后重试。");
    if (code === "STEAM_LOGIN_REQUIRED" && parameter === "client-store")
      return text("ai_chat_client_store_login", "Steam 客户端已登录，请在客户端内打开账户页面，完成商店网页登录后重试。");
    const captions = {
      CHAT_STOPPED: ["ai_chat_stopped", "已停止生成"],
      CHAT_TOOL_TIMEOUT: ["ai_chat_tool_timeout", "单个工具执行超时。"],
      CHAT_TIMEOUT: ["ai_chat_timeout", "请求超时。可以重新发送。"],
      CHAT_CONNECTION_LOST: ["ai_chat_disconnected", "对话连接已断开。可以重新发送。"],
      CHAT_CONTEXT_LIMIT: ["ai_chat_context_too_large", "对话请求过长。可压缩上下文或新建对话。"],
      CHAT_CONTEXT_ACTIVE_TOO_LARGE: ["ai_chat_active_context_too_large", "当前消息和本轮工具结果已超过长度上限。请把任务拆成多个问题。"],
      CHAT_PROMPT_UNAVAILABLE: ["ai_chat_prompt_unavailable", "关联提示词不可用，请在「AI 服务 → 对话入口」重新选择。"],
      CHAT_PROMPT_DISABLED: ["ai_chat_prompt_disabled", "关联提示词已停用，请启用或重新选择。"],
      CHAT_PROMPT_MESSAGE_MISSING: ["ai_chat_prompt_message_missing", "所选提示词的用户消息缺少「聊天消息」占位符。请在「自动化 → 提示词」中修改。"],
      PROMPT_HISTORY_INVALID: ["ai_chat_prompt_history_invalid", "请在高级提示词的最后一条用户消息前放置一次「对话历史」占位符。"],
      CHAT_PROMPT_USER_INVALID: ["ai_chat_prompt_user_invalid", "高级提示词的最后一条消息必须是用户消息。请在「自动化 → 提示词」中修改。"],
      PROMPT_VALUE_UNAVAILABLE: ["ai_chat_prompt_value_unavailable", "所选提示词缺少「$parameter$」的数据。请修改提示词或重新选择。"],
      PROMPT_JSON_INVALID: ["ai_chat_prompt_json_invalid", "高级提示词的 JSON 格式无效，请在「自动化 → 提示词」中修改。"],
      PROMPT_INVALID: ["ai_chat_prompt_invalid", "所选提示词的请求格式无效，请在「自动化 → 提示词」中修改。"],
      CHAT_BUSY: ["ai_chat_busy", "此对话正在另一个窗口生成。"],
      CHAT_CHANGED: ["ai_chat_changed", "此对话已更新，请查看最新记录后重新发送。"],
      CHAT_HISTORY_GONE: ["ai_chat_history_gone", "这条会话已清理或删除。"],
      CHAT_HISTORY_LIMIT: ["ai_chat_history_limit", "此会话已达到存储上限，请新建会话。"],
      CHAT_SERVICE_CHANGED: ["ai_chat_service_changed", "AI 模型设置已更新，请重新选择后再试。"],
      CHAT_MODEL_LIST_READ_FAILED: ["ai_chat_model_list_read_failed", "读取模型列表失败。"],
      CHAT_TUTORIAL_NOT_FOUND: ["ai_chat_tutorial_not_found", "找不到可公开读取的素材君教程。"],
      CHAT_TUTORIAL_UNAVAILABLE: ["ai_chat_tutorial_unavailable", "素材君教程服务暂不可用。"],
      CHAT_TUTORIAL_RESPONSE_INVALID: ["ai_chat_tutorial_response_invalid", "素材君教程接口返回格式异常。"],
      CHAT_TUTORIAL_PAGE_INVALID: ["ai_chat_tutorial_page_invalid", "教程页码无效。"],
      CHAT_TUTORIAL_PAGE_OUT_OF_RANGE: ["ai_chat_tutorial_page_out_of_range", "教程没有这一页。"],
      CHAT_TUTORIAL_SUPPORT_UNAVAILABLE: ["ai_chat_tutorial_support_unavailable", "站点的 QQ Bot 支持库尚未就绪。"],
      CHAT_TUTORIAL_CATEGORIES_UNAVAILABLE: ["ai_chat_tutorial_categories_unavailable", "站点尚未配置公开的教程分类。"],
      CHAT_TUTORIAL_SEARCH_UNAVAILABLE: ["ai_chat_tutorial_search_unavailable", "站点的 Meilisearch 教程搜索暂不可用。"],
      CHAT_COMPACTION_UNAVAILABLE: ["ai_chat_compaction_unavailable", "当前没有可压缩的完整旧对话。"],
      CHAT_COMPACTION_TOO_LARGE: ["ai_chat_compaction_too_large", "旧对话超出单次摘要请求的长度限制。原记录已保留。"],
      CHAT_IMAGE_INVALID: ["ai_chat_image_invalid", "无法发送图片，请检查文件类型和大小。"],
      CHAT_INPUT_TYPE_UNAVAILABLE: ["ai_chat_inputs_unavailable", "当前模型不支持此输入类型。"],
      CHAT_REASONING_INVALID: ["ai_chat_effort_invalid", "推理设置已失效，请检查 AI 服务和当前模型的推理档位。"],
      CHAT_REASONING_RESPONSE_INVALID: ["ai_chat_effort_response_invalid", "模型返回的推理续答数据无效。"],
      CHAT_SEARCH_CONFIG: ["ai_chat_search_config", "请在「AI 服务 → 搜索服务」设置提供商和 API 密钥。"],
      CHAT_SEARCH_MODEL: ["ai_chat_search_model", "当前模型不支持工具调用"],
      CHAT_SEARCH_CHANGED: ["ai_chat_search_changed", "搜索服务配置已更改，请重新发送。"],
      CHAT_SEARCH_PREFERENCE_CHANGED: ["ai_chat_search_preference_changed", "此会话的联网搜索已关闭，请确认开关后重新发送。"],
      CHAT_SEARCH_PERMISSION: ["ai_chat_search_permission", "请在「AI 服务 → 搜索服务」重新保存设置以授权此域名。"],
      CHAT_SEARCH_ACCESS: ["ai_chat_search_access", "搜索服务拒绝访问，请检查 API 密钥、权限或余额。"],
      CHAT_SEARCH_QUOTA: ["ai_chat_search_quota", "搜索服务余额或配额不足。"],
      CHAT_SEARCH_RATE: ["ai_chat_search_rate", "搜索服务达到请求频率或配额限制。"],
      CHAT_SEARCH_TIMEOUT: ["ai_chat_search_timeout", "搜索服务响应超时，请稍后重试。"],
      CHAT_SEARCH_NETWORK: ["ai_chat_search_network", "无法连接搜索服务，请检查网络。"],
      CHAT_SEARCH_HTTP: ["ai_chat_search_http", "搜索服务请求失败，请稍后重试。"],
      CHAT_SEARCH_RESPONSE: ["ai_chat_search_response", "搜索服务返回了无效响应。"],
      CHAT_SEARCH_TOO_LARGE: ["ai_chat_search_large", "搜索响应超过 512 KiB，请缩小搜索范围后重试。"],
      CHAT_SEARCH_SENSITIVE_QUERY: ["ai_chat_search_sensitive_query", "搜索词含有访问密钥，本轮已停止。"],
      AI_HOST_PERMISSION_REQUIRED: ["ai_chat_permission", "请在「AI 服务」中编辑并保存当前服务，以授权 AI 网关。"],
      AI_CONFIG_UNAVAILABLE: desktop ? ["ai_chat_setup_service", "请前往「扩展设置 → AI 服务」配置可用的服务。"] :
        ["ai_chat_config", "当前 AI 服务不可用，请检查设置。"],
      PROVIDER_CONFIG_MISSING: ["ai_chat_itad_key", "请先在第三方服务中配置 ITAD API Key。"],
      PROVIDER_DISABLED: ["ai_chat_itad_key", "请先在第三方服务中配置 ITAD API Key。"],
      CHAT_TOOL_NOT_ALLOWED: ["ai_chat_tool_not_allowed", "蒸汽机请求了未启用的工具。"],
      CHAT_TOOL_INVALID: ["ai_chat_tool_invalid", "工具请求参数无效。"],
      CHAT_WALLET_CODE_BINDING: ["ai_wallet_code_binding", "请启用兑换工具，并核对兑换指令中绑定的充值码参数。"],
      CHAT_WALLET_RESULT_MISSING: ["ai_wallet_result_missing", "工具流程未完成兑换指令，请在编辑器核对执行路径。"],
      CHAT_WALLET_RESULT_MISMATCH: ["ai_wallet_result_mismatch", "配置的返回值与 Steam 兑换结果不一致，请核对「返回工具结果」的绑定。"],
      CHAT_TOOL_PROTOCOL_INVALID: ["ai_chat_deepseek_tool_response_invalid", "DeepSeek 返回了无效的工具调用响应，本轮已停止。"],
      CHAT_RESUME_CHANGED: ["ai_chat_resume_changed", "原对话的模型、提示词或工具设置已变化，无法继续。"],
      CHAT_INCOMPLETE: ["ai_chat_response_incomplete", "AI 响应未完整结束，本轮已停止。"],
      CHAT_RESPONSE_TOO_LONG: ["ai_chat_response_too_long", "AI 响应超过长度上限，本轮已停止。"],
      CHAT_STREAM_EVENT_TOO_LARGE: ["ai_chat_response_too_long", "AI 响应超过长度上限，本轮已停止。"],
      AI_STREAM_EVENT_INVALID: ["ai_chat_stream_invalid", "AI 服务返回了无效的流式响应。"],
      AI_STREAM_TEXT_EMPTY: ["ai_chat_stream_empty", "AI 服务没有返回正文或工具调用。"],
      NETWORK_REQUEST_FAILED: ["ai_chat_service_network", "无法连接 AI 服务，请检查网络后重试。"],
      CHAT_TOOL_ALREADY_HANDLED: ["ai_chat_tool_already_handled", "该操作已有执行记录，已跳过重复请求。"],
      CHAT_TOOL_UNCONFIRMED: ["ai_chat_tool_unconfirmed", "工具执行中断，结果待核实。"],
      ...(Number.isInteger(parameter) && { HTTP_STATUS_ERROR: ["ai_chat_service_http_failed", "AI 服务请求失败（HTTP $parameter$）。"] }),
      CHAT_TOOL_DECLINED: ["ai_chat_approval_declined", "已拒绝本次操作"],
      CHAT_APPROVAL_STALE: ["ai_chat_approval_stale", "操作范围已变化，本次授权已失效。请重新发送。"],
      CHAT_APPROVAL_SCOPE: ["ai_chat_approval_scope", "操作超出本次工具的授权范围。请先确认目标，再发起新的工具调用。"],
      CHAT_APPROVAL_TIMEOUT: ["ai_chat_approval_timeout", "等待授权超时。请重新发送。"],
      CHAT_APPROVAL_REOPEN: ["ai_chat_approval_reopen", "请重新打开聊天，以处理工具审批。"],
      AUTOMATION_RESET: ["ai_chat_automation_reset", "自动化正在恢复出厂设置，请稍后重试。"],
      STEAM_CLIENT_REQUIRED: ["ai_chat_steam_connection_unavailable", "Steam 数据入口未就绪。请打开 Steam 游戏库后重试。"],
      STEAM_NATIVE_DISCONNECTED: ["ai_chat_steam_connection_unavailable", "Steam 数据入口未就绪。请打开 Steam 游戏库后重试。"],
      STEAM_NATIVE_TIMEOUT: ["ai_chat_steam_connection_timeout", "Steam 数据入口响应超时，请重试。"],
      STEAM_CART_STORE_PAGE_REQUIRED: ["ai_chat_steam_store_page_required", "请打开一个已登录的 Steam 商店页面后重试。"],
      STEAM_CART_PAGE_REQUIRED: ["ai_chat_steam_cart_page_required", "请打开当前账号已登录的 Steam 购物车。"],
      STEAM_LOGIN_REQUIRED: ["ai_chat_steam_store_login_required", "请在当前 Steam 商店登录后重试。"],
      ACCOUNT_CHANGED: ["ai_chat_steam_store_changed", "Steam 页面、账号、地区或已确认的商品已变化，请重新核对。"],
      STEAM_COMMERCE_CHANGED: ["ai_chat_steam_store_changed", "Steam 页面、账号、地区或已确认的商品已变化，请重新核对。"],
      STEAM_COMMERCE_BUSY: ["ai_chat_steam_cart_busy", "当前账号还有购物车操作在进行，请稍后重试。"],
      STEAM_RATE_LIMITED: ["ai_chat_steam_store_rate_limited", "Steam 暂时限制了请求频率，请稍后重试。"],
      STEAM_CART_READ_FAILED: ["ai_chat_steam_cart_read_failed", "Steam 未返回可核对的购物车数据。"],
      STEAM_CART_READ_TIMEOUT: ["ai_chat_steam_cart_read_timeout", "读取 Steam 购物车超时，请稍后重试。"],
      STEAM_CART_READ_NETWORK: ["ai_chat_steam_cart_read_network", "无法连接 Steam 商店，请检查网络后重试。"],
      STEAM_CART_READ_HTTP: ["ai_chat_steam_cart_read_http", "Steam 购物车请求失败（HTTP $parameter$）。"],
      STEAM_CART_READ_RESULT: ["ai_chat_steam_cart_read_result", "Steam 购物车请求失败（EResult $parameter$）。"],
      STEAM_CART_READ_PAGE_UNAVAILABLE: ["ai_chat_steam_cart_read_page_unavailable", "扩展无法访问选中的 Steam 商店页面。请刷新页面并检查扩展的站点访问权限。"],
      STEAM_CART_PRECHECK_EXPIRED: ["ai_chat_steam_store_precheck_expired", "Steam 操作核对已过期，请重新确认。"],
      STEAM_CART_PRICE_CHANGED: ["ai_chat_steam_cart_price_changed", "Steam 购物车的价格已变动，请重新核对。"],
      STEAM_CART_UNCONFIRMED: ["ai_chat_steam_store_unconfirmed", "Steam 写入结果暂未核实，请在商店核对后再操作。"],
      STEAM_WISHLIST_STORE_REQUIRED: ["ai_chat_steam_game_page_required", "请打开一个已登录的 Steam 商店游戏页面后重试。"],
      STEAM_WISHLIST_SESSION_REQUIRED: ["ai_chat_steam_store_login_required", "请在当前 Steam 商店登录后重试。"],
      STEAM_WISHLIST_READ_FAILED: ["ai_chat_steam_wishlist_read_failed", "Steam 未返回可核对的愿望单状态。"],
      STEAM_WISHLIST_WRITE_FAILED: ["ai_chat_steam_wishlist_write_failed", "Steam 拒绝了本次愿望单变更。"],
      STEAM_WISHLIST_UNCONFIRMED: ["ai_chat_steam_store_unconfirmed", "Steam 写入结果暂未核实，请在商店核对后再操作。"],
      STEAM_WISHLIST_PRECHECK_EXPIRED: ["ai_chat_steam_store_precheck_expired", "Steam 操作核对已过期，请重新确认。"],
      STEAM_WISHLIST_CONFIRMATION_REQUIRED: ["ai_chat_approval_scope", "操作超出本次工具的授权范围。请先确认目标，再发起新的工具调用。"],
      STEAM_LICENSE_PAGE_REQUIRED: ["ai_chat_steam_game_page_required", "请打开一个已登录的 Steam 商店游戏页面后重试。"],
      STEAM_LICENSE_READ_FAILED: ["ai_chat_steam_license_read_failed", "Steam 未返回可核对的免费领取资格。"],
      STEAM_LICENSE_WRITE_FAILED: ["ai_chat_steam_license_write_failed", "Steam 拒绝了本次免费领取。"],
      STEAM_LICENSE_UNCONFIRMED: ["ai_chat_steam_store_unconfirmed", "Steam 写入结果暂未核实，请在商店核对后再操作。"],
      STEAM_WALLET_READ_FAILED: ["ai_chat_steam_wallet_read_failed", "Steam 钱包未返回可核对的数据。"],
      STEAM_WALLET_READ_TIMEOUT: ["ai_chat_steam_wallet_read_timeout", "读取 Steam 钱包超时，请稍后重试。"],
      STEAM_WALLET_READ_NETWORK: ["ai_chat_steam_wallet_read_network", "无法连接 Steam 钱包，请检查网络后重试。"],
      STEAM_WALLET_READ_HTTP: ["ai_chat_steam_wallet_read_http", "Steam 钱包请求失败（HTTP $parameter$）。"],
      WORKFLOW_QUERY_RECONFIGURE: ["workflow_query_reconfigure", "这条查询的输入已更新，请重新配置。"],
      WORKFLOW_TOOL_UNAVAILABLE: ["ai_chat_approval_stale", "操作范围已变化，本次授权已失效。请重新发送。"],
      WORKFLOW_LIBRARY_UNAVAILABLE: ["ai_chat_approval_stale", "操作范围已变化，本次授权已失效。请重新发送。"],
      CHAT_HISTORY_WRITE_FAILED: ["ai_chat_save_failed", "保存对话失败，请检查扩展存储空间。"],
    };
    if (Object.hasOwn(captions, code)) return text(...captions[code], { parameter });
    const message = detail || text("ai_chat_failed", "请求失败。可以再次发送或检查 AI 服务设置。");
    return code && code !== "CHAT_FAILED" ? message + " (" + code + ")" : message;
  }

  function failed(error, notice = status) {
    notice.textContent = failureText(error.code, error.parameter, error.detail ?? STLoggerSchema.redactText(error.message));
    const storeUrl = error.familyUrl ?? error.licenseUrl;
    const recovery = storeUrl && toolRecoveryLink({ errorCode: error.code, source: { url: storeUrl } });
    if (recovery) notice.append(" ", recovery);
    if (["AI_HOST_PERMISSION_REQUIRED", "AI_CONFIG_UNAVAILABLE", "PROVIDER_CONFIG_MISSING", "PROVIDER_DISABLED", "CHAT_REASONING_INVALID",
      "CHAT_SEARCH_CONFIG", "CHAT_SEARCH_ACCESS", "CHAT_SEARCH_PERMISSION"].includes(error.code))
      needsSettings = true;
    if (!error.code) log.error("chat-ui-failed", "AI 对话界面操作失败", { error });
    if (notice === status && error.code !== "CHAT_STOPPED") {
      void STFeedback.show(document.body, { message: status.textContent, focus: input }).catch(failure => {
        log.error("chat-feedback-failed", "AI 对话提示失败", { error: failure });
      });
    }
  }

  function startReply(previous) {
    const { row, content } = messageFrame("assistant");
    const earlier = document.createElement("div");
    if (previous) {
      earlier.className = "reply-live";
      appendSavedSteps(earlier, previous, true);
      appendReceipts(earlier, previous);
      if (earlier.childElementCount) content.append(earlier);
    }
    const timeline = document.createElement("div");
    timeline.className = "reply-live";
    const notice = document.createElement("p");
    notice.className = "reply-status";
    notice.setAttribute("role", "status");
    content.append(timeline, notice);
    const waiting = text("ai_chat_waiting", "正在生成…");
    notice.textContent = waiting;
    notice.dataset.phase = "active";
    const updates = [];
    const tools = new Map();
    const sources = [];
    let reasoning, compaction;
    let previewTimer = 0;
    let liveText;
    let liveSource = "";
    let previewSource = "";
    let stableOffset = 0, stableNode = null;
    let plainTail = null, openFence = null, selectionReplay = null;
    let prefixRefs = Object.create(null), pendingRefs = Object.create(null);

    function renderText() {
      if (liveSource === previewSource) return;
      if (!liveText) {
        liveText = document.createElement("div");
        liveText.className = "message-markdown reply-stream";
        notice.before(liveText);
      }
      // 普通长段落只追加字符。可能改变结构的字符仍交给同一个 Markdown 解析器
      const added = liveSource.slice(previewSource.length);
      if (openFence && !added.includes(openFence.marker) && !/[\r\0]/.test(added)) {
        openFence.node.appendData(added);
        previewSource = liveSource;
        return;
      }
      if (plainTail && /^[\p{L}\p{M}\p{N}。，、！？；： ]+$/u.test(added)) {
        plainTail.appendData(added);
        previewSource = liveSource;
        return;
      }
      let tail = liveSource.slice(stableOffset);
      let env = { references: Object.create(prefixRefs) };
      let tokens = previewTokens(tail, env);
      const referencesChanged = Object.keys(pendingRefs).some(key => !Object.hasOwn(env.references, key)) ||
        Object.entries(env.references).some(([key, ref]) => ref.href !== pendingRefs[key]?.href || ref.title !== pendingRefs[key]?.title);
      // 后到或尚在编辑的定义可以改写前文链接；已稳定的定义供后续各批直接查用。
      if (referencesChanged && stableOffset) {
        stableOffset = 0; stableNode = null; tail = liveSource;
        prefixRefs = Object.create(null);
        env = { references: Object.create(prefixRefs) };
        if (selectionReplay) selectionReplay = { offset: 0, before: null, refs: prefixRefs };
        tokens = previewTokens(tail, env);
      }
      let skipped = false;
      const protect = reading(liveText) ? node => {
        if (!reading(node)) return false;
        skipped = true;
        return true;
      } : undefined;
      const lines = /\r\n?|\n/g, lastBreak = Math.max(tail.lastIndexOf("\n"), tail.lastIndexOf("\r"));
      let line = 0, blockStart = 0, settledOffset = 0, settledNode = stableNode, afterBlank = false;
      renderMarkdown(liveText, tokens, [], {
        first: stableNode ? stableNode.nextSibling : liveText.firstChild, protect,
        trackBlock(start, before) {
          for (; line < start; line++) {
            const newline = lines.exec(tail);
            afterBlank = /^[ \t]*$/.test(tail.slice(blockStart, newline.index));
            blockStart = lines.lastIndex;
          }
          // 无空行的列表续行、引用及暂时成形的表格保留上下文，直到确定下一段的边界。
          if (afterBlank && blockStart <= lastBreak) { settledOffset = blockStart; settledNode = before; }
        },
      });
      if (skipped && (!selectionReplay || stableOffset < selectionReplay.offset))
        selectionReplay = { offset: stableOffset, before: stableNode, refs: prefixRefs };
      const newRefs = Object.keys(env.references);
      if (settledOffset && newRefs.length) {
        const committed = Object.create(prefixRefs);
        markdown.parse(tail.slice(0, settledOffset), { references: committed });
        if (Object.keys(committed).length) prefixRefs = Object.assign(Object.create(null), prefixRefs, committed);
      }
      pendingRefs = Object.create(null);
      for (const key of newRefs) if (!Object.hasOwn(prefixRefs, key)) pendingRefs[key] = env.references[key];
      stableOffset += settledOffset;
      stableNode = settledNode;
      const last = liveText.lastChild;
      const lastToken = tokens.at(-1), activeSource = tail.slice(blockStart);
      const code = lastToken?.type === "fence" && last?.localName === "pre" && last.firstChild?.firstChild;
      const newline = code ? activeSource.indexOf("\n") : -1;
      openFence = code && newline >= 0 && activeSource.startsWith(lastToken.markup) &&
        activeSource.slice(newline + 1) === code.data ? { node: code, marker: lastToken.markup[0] } : null;
      plainTail = last?.localName === "p" && last.childNodes.length === 1 &&
        last.firstChild.nodeType === Node.TEXT_NODE && last.firstChild.data === activeSource &&
        /^[\p{L}\p{M}\p{N}。，、！？；： ]+$/u.test(last.firstChild.data) ? last.firstChild : null;
      previewSource = liveSource;
      if (skipped) afterSelection(liveText, () => {
        stableOffset = selectionReplay.offset;
        stableNode = selectionReplay.before;
        prefixRefs = selectionReplay.refs;
        pendingRefs = Object.create(null);
        selectionReplay = plainTail = openFence = null;
        previewSource = "";
        renderText();
      });
    }

    function finishText(value = liveSource, parent = content, images) {
      const prose = liveText;
      const reuse = !selectionReplay && value === liveSource && !images?.length && stableNode && !liveSource.slice(stableOffset).includes("]:");
      const before = reuse ? stableNode : null, source = reuse ? value.slice(stableOffset) : value;
      const env = { references: Object.create(reuse ? prefixRefs : null) };
      liveText = null;
      liveSource = previewSource = "";
      stableOffset = 0; stableNode = plainTail = openFence = null;
      selectionReplay = null;
      prefixRefs = Object.create(null); pendingRefs = Object.create(null);
      if (prose) pendingSelection.delete(prose);
      if (!value?.trim()) {
        if (prose) afterSelection(prose, () => prose.remove());
      } else if (prose) {
        const place = parent !== content ? document.createComment("") : null;
        if (place) parent.append(place);
        afterSelection(prose, () => {
          renderMarkdown(prose, markdown.parse(source, env), images, { first: before ? before.nextSibling : prose.firstChild });
          prose.classList.remove("reply-stream");
          place?.replaceWith(prose);
        });
      } else {
        replyText(parent, value, parent === content ? notice : null, images);
      }
    }

    function flush() {
      previewTimer = 0;
      const additions = new Map();
      for (const update of updates) {
        if (update.type === "thinking") {
          notice.dataset.phase = "active";
          notice.textContent = text("ai_chat_thinking", "正在思考…");
          continue;
        }
        if (update.type === "reasoning") {
          if (reasoning?.round !== update.round) {
            reasoning = { round: update.round, node: replyReasoning(timeline) };
          }
          additions.set(reasoning.node, (additions.get(reasoning.node) ?? "") + update.text);
          continue;
        }
        if (update.type === "delta") {
          liveSource += update.text;
          if (notice.textContent) notice.textContent = "";
          continue;
        }
        if (update.type === "compaction") {
          if (update.status === "running") {
            finishText(undefined, timeline);
            compaction = compactionActivity(update.status);
            timeline.append(compaction);
          } else compaction.textContent = compactionText(update.status, true);
          notice.dataset.phase = "tool";
          notice.textContent = compaction.textContent;
          continue;
        }
        const { index, step } = update;
        if (!step) {
          notice.dataset.phase = "active";
          notice.textContent = text(...toolStates.running);
          continue;
        }
        if (step.source?.url && !sources.some(source => source.kind === step.source.kind && source.url === step.source.url)) sources.push(step.source);
        for (const source of update.webSources ?? [])
          if (!sources.some(item => item.kind === "web-search" && item.reference === source.reference)) sources.push(source);
        const existing = tools.get(index)?.activity;
        const activity = replyToolActivity(step, existing);
        if (!existing) {
          finishText(undefined, timeline);
          timeline.append(activity);
        }
        tools.set(index, { step, activity });
        notice.dataset.phase = "tool";
        notice.textContent = activity.firstChild.textContent + " · " + activity.lastChild.textContent;
      }
      for (const [node, value] of additions) node.appendData(value);
      updates.length = 0;
      renderText();
      followLatest();
    }

    return {
      row,
      progress(update, decide, localFiles) {
        if (update.type === "tool-approval") {
          if (stop.hasAttribute("aria-busy")) return;
          if (previewTimer) { clearTimeout(previewTimer); flush(); }
          showApproval(notice, update, decide, localFiles);
          return;
        }
        updates.push(update);
        if (!previewTimer) previewTimer = setTimeout(flush, STREAM_PREVIEW_MS);
      },
      finish(answer, error) {
        if (previewTimer) clearTimeout(previewTimer);
        flush();
        const focused = timeline.contains(document.activeElement) ? document.activeElement : null;
        const focusedEarlier = earlier.contains(document.activeElement);
        const interruption = error?.code ?? answer?.interrupted;
        const interrupted = Boolean(answer?.interrupted || error);
        notice.removeAttribute("data-phase");
        if (interrupted) {
          finishText(undefined, timeline.childElementCount ? timeline : content);
          if (answer?.content?.trim()) replyText(content, answer.content, notice, answer.tutorialImages);
        } else finishText(answer?.content, content, answer?.tutorialImages);
        const references = answer ? [...(answer.sources ?? []), ...sources.filter(source => source.transient)] : sources;
        if (references.some(source => source.transient)) references.sort((a, b) => a.reference - b.reference);
        const resumed = error ? undefined : previous;
        const toolSteps = [...(resumed?.steps ?? [])];
        const completed = [];
        const earlierSteps = resumed?.steps ?? [];
        const restored = new Set(earlierSteps.map(step => step.detailId));
        const unshown = new Map((answer?.steps ?? []).filter(step => step.detailId && !restored.has(step.detailId))
          .map(step => [step.detailId, step]));
        for (const { step, activity } of tools.values()) {
          const saved = unshown.get(step.detailId);
          const final = interrupted && ["running", "waiting"].includes(step.state)
            ? saved ?? { ...step, state: interruption === "CHAT_STOPPED" ? "stopped" : "failed", errorCode: interruption }
            : step;
          unshown.delete(step.detailId);
          toolSteps.push(final);
          completed.push([activity, final]);
        }
        for (const step of unshown.values()) {
          toolSteps.push(step);
          completed.push([null, step]);
        }
        // 完成时保留正在选取的过程、工具行或正文，回执与失败信息仍立即可见
        afterSelection(row, () => {
          earlier.remove();
          for (const [activity, step] of completed) {
            const tool = replyTool(step, references, answer);
            if (activity) activity.replaceWith(tool);
            else timeline.append(tool);
          }
          if (timeline.childElementCount || earlierSteps.length || resumed?.reasoningSteps?.length) {
            const process = replyProcess(content, timeline, answer?.elapsedMs, interrupted || !followTranscript);
            if (resumed) appendSavedSteps(process.body, resumed);
            process.body.append(...timeline.childNodes);
            if (focused || focusedEarlier) (interrupted && focused?.isConnected ? focused : process.summary).focus({ preventScroll: true });
          }
          timeline.remove();
          followLatest();
        });
        if (interrupted)
          failed(error ?? { code: answer.interrupted, parameter: answer.interruptedParameter, detail: answer.interruptedDetail }, notice);
        else notice.remove();
        if (!answer?.interrupted) appendReceipts(content, answer);
        appendToolIssues(content, toolSteps, interruption);
        appendSources(content, references);
        appendContinue(content, answer);
        followLatest();
      },
    };
  }

  async function submit(event, continuing = false, suggestion) {
    event?.preventDefault();
    const direct = suggestion !== undefined;
    if (!direct && (continuing ? !canRequest() || !thread.messages.at(-1)?.resumable : !canSend())) return;
    const previous = continuing ? thread.messages.at(-1) : undefined;
    const pausedRow = continuing ? resumeButton.closest(".message-assistant") : undefined;
    const draft = input.value;
    const message = suggestion ?? draft.trim();
    const serviceId = service.value;
    const approvalMode = composerView?.getApprovalMode() ?? "ask";
    const reasoning = composerView?.getReasoning();
    const preference = thread.composer && { ...thread.composer, serviceId, reasoning };
    const previousComposer = thread.composer?.serviceId;
    const model = selectedService();
    // 旧默认编号解析到真实默认时仍表示同一个选择
    const replacedComposer = thread.revision && previousComposer && previousComposer !== serviceId &&
      !(previousComposer === STAI.DEFAULT_SERVICE_ID && model.isDefault) ? previousComposer : undefined;
    const searchEnabled = thread.searchEnabled === true;
    const provider = enabledSearchProvider();
    const serviceRevision = model.revision;
    stashDraft();
    const localFiles = !direct && !continuing && composerView ? composerView.localFiles() : [];
    let images = [];
    if (!direct && !continuing && composerView?.imageCount()) {
      busy(true);
      try { images = await composerView.readImages(); }
      catch (error) {
        log.error("chat-attachment-read-failed", "读取对话附件失败", { error });
        busy(false);
        failed(error);
        return;
      }
    }
    busy(true, true);
    failedTurn?.forEach(row => row.remove());
    failedTurn = null;
    if (pane) welcome.hidden = true;
    toolsMenu.open = false;
    status.textContent = "";
    const question = continuing ? undefined : addMessage({ role: "user", content: message, imageCount: images.length, fileCount: localFiles.length });
    const reply = startReply(previous);
    if (pausedRow) {
      const focused = pausedRow.contains(document.activeElement);
      pausedRow.remove();
      if (focused) stop.focus({ preventScroll: true });
    }
    if (!direct && !continuing) input.value = "";
    syncComposer();
    followTranscript = true;
    followLatest();
    let failure, refreshed = false;
    liveUsage = undefined;
    const request = { id: thread.id, revision: thread.revision, serviceId, serviceRevision, approvalMode,
      ...(!continuing && { text: message, appId }),
      approvalVersion: STAI.CHAT_APPROVAL_VERSION, supportsWishlistApproval: true, supportsCommerceApproval: true, supportsCheckoutApproval: true, supportsSettingsApproval: true,
      supportsSteamStoreLoginRecovery: true,
      reasoningProgress: true, searchEnabled, ...(provider && { searchProvider: provider }),
      ...(reasoning !== undefined && { reasoning }), ...(!thread.revision && preference && { composer: preference }),
      ...(replacedComposer !== undefined && { previousComposerServiceId: replacedComposer }),
      ...(images.length && { images }), ...(localFiles.length && { fileCount: localFiles.length }) };
    try {
      applyThreadUpdate(await call(continuing ? "resume" : "send", request, (update, decide) => {
        if (update.type === "usage") { liveUsage = update.usage; syncUsage(); }
        else if (update.type === "compaction" && update.scope !== "turn") beginCompaction();
        else reply.progress(update, decide, localFiles);
      }));
      liveUsage = undefined;
      if (!direct && !continuing) composerView?.clearAttachments();
      finishCompaction();
      records = [thread, ...records.filter(item => item.id !== thread.id)];
      if (retainsDrafts && !continuing && !direct) drafts.delete(thread.id);
      needsSettings = false;
      resumeButton?.remove();
      resumeButton = null;
    } catch (error) {
      if (compressing) finishCompaction();
      if (!direct) input.value = draft;
      failure = error;
      if (error.code === "CHAT_CHANGED" || error.code === "CHAT_SEARCH_PREFERENCE_CHANGED") {
        try {
          const latest = await call("read", { id: thread.id });
          if (!latest) throw new Error("AI chat history record unavailable");
          thread = latest;
          modelSelection = undefined;
          render();
          refreshed = true;
          if (question) transcript.append(question);
          transcript.append(reply.row);
        }
        catch (readError) {
          log.error("chat-thread-reload-failed", "会话变化后重新读取失败", { error: readError });
          failure = readError;
        }
      }
    } finally {
      if (pausedRow && failure && !refreshed) reply.row.before(pausedRow);
      if (failure) failedTurn = question ? [question, reply.row] : [reply.row];
      reply.finish(failure ? null : thread.messages.at(-1), failure);
      renderControls();
      if (followTranscript && !reading(transcript) && !document.activeElement?.closest(".reply-card")) input.focus({ preventScroll: true });
    }
    return failure;
  }

  function loadConversation() {
    conversationLoad ??= (async () => {
      const version = toolSyncVersion;
      const [prefs, state] = await Promise.all([
        STSettingsBus.rawGet([sendShortcutKey, chatNickname.storageKey], {
          owner: "settings:ai-chat", reason: "chat-preferences", strict: true,
        }),
        call("state"),
      ]);
      if (version === toolSyncVersion) renderTools(state.tools);
      if (!nicknameChanged) applyNickname(prefs[chatNickname.storageKey]);
      if (!sendShortcutChanged) applySendShortcut(prefs[sendShortcutKey]);
      if (!searchSettingsChanged && state.search) searchSettings = state.search;
      ({ threads: records, services } = state);
      servicesReadFailed = state.servicesError === "CHAT_MODEL_LIST_READ_FAILED";
      const target = requestedThread;
      requestedThread = null;
      const chosen = target ? records.find(item => item.id === target) : records[0];
      let saved;
      try {
        if (chosen) saved = await call("read", { id: chosen.id });
      } catch (error) {
        if (!settingsPanel || !target || error.code !== "CHAT_HISTORY_GONE") throw error;
      }
      thread = saved || newThread();
      render();
      if (target && !saved) failed({ code: "CHAT_HISTORY_GONE" });
    })().finally(() => { conversationLoad = null; });
    return conversationLoad;
  }

  async function init() {
    await STI18n.ready();
    document.documentElement.lang = STI18n.intlLocale();
    for (const node of document.querySelectorAll("[data-text]")) node.textContent = text(node.dataset.text, node.textContent);
    iconControl(toolsTrigger, toolsTrigger.textContent);
    if (pane) {
      mountPane();
      window.addEventListener(STI18n.CHANGE_EVENT, refreshGuidance);
    } else stop.title = stop.textContent;
    if (web) mountWeb();
    chrome.storage.onChanged.addListener(onPreferenceChanged);
    canReloadConversation = true;
    await loadConversation();
    if (web && document.hasFocus() && document.activeElement === document.body) history.focus();
  }

  function requestClose(event) {
    window.parent.postMessage({ type: "st-ai-chat-close", escapeAt: performance.timeOrigin + event.timeStamp }, "*");
  }

  create.addEventListener("click", () => {
    if (pending || !thread) return;
    stashDraft();
    thread = newThread();
    input.value = status.textContent = "";
    render();
    input.focus();
  });
  if (!pane) history.addEventListener("change", () => { void switchSession(history.value); });
  checks.addEventListener("change", event => { void setToolEnabled(event); });
  service.addEventListener("change", () => {
    if (!composerView && thread && service.value) saveModelPreference({ serviceId: service.value, lastEnabled: {} });
    if (thread?.compaction && status.textContent === compactionText(thread.compaction.status)) status.textContent = "";
    syncSearch();
    syncComposer();
    syncUsage();
  });
  byId("composer-usage-compact").addEventListener("click", () => { void compactContext(); });
  input.addEventListener("input", syncComposer);
  composer.addEventListener("submit", submit);
  input.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
        event.shiftKey || event.altKey || event.metaKey || event.ctrlKey !== sendWithCtrl) return;
    event.preventDefault();
    if (!event.repeat && !send.disabled) composer.requestSubmit(send);
  });
  stop.addEventListener("click", () => {
    stop.disabled = true;
    stop.setAttribute("aria-busy", "true");
    clearApproval();
    port?.postMessage({ action: "cancel" });
  });
  window.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    if (toolApproval) {
      event.preventDefault();
      event.stopPropagation();
      toolApproval.decide(false);
      return;
    }
    if (composerView?.dismiss()) {
      event.preventDefault();
      return;
    }
    if (toolsMenu.open) {
      toolsMenu.open = false;
      toolsTrigger.focus();
    } else if (window.parent !== window) requestClose(event);
  });
  window.addEventListener("pagehide", () => {
    clearApproval();
    composerView?.dispose();
    guidance = undefined;
    window.removeEventListener(STI18n.CHANGE_EVENT, refreshGuidance);
    chrome.storage.onChanged.removeListener(onPreferenceChanged);
    avatarPort?.close();
    suggestionPort?.close();
    if (suggestionListener) chrome.runtime.onMessage.removeListener(suggestionListener);
    port?.disconnect();
  }, { once: true });
  if (pane) connectAvatar();
  busy(true);
  const initialized = init().catch(error => { failed(error); settings.hidden = desktop; });
  // 设置中心和聊天框同源，沿用当前聊天连接读取所选记录。
  if (settingsPanel) window.STSettingsChat = Object.freeze({
    async openThread(id) {
      await initialized;
      if (!thread) return false;
      if (id === thread.id) return true;
      if (composerBusy || pending || savingTool) {
        historySwitchStatus.textContent = text("ai_chat_suggestion_busy", "对话正在处理其他操作，请稍后重试。");
        return false;
      }
      return switchSession(id);
    },
  });
  void initialized.then(connectSuggestions).catch(error => {
    log.error("chat-suggestion-bridge-failed", "推荐问题接入对话失败", { error });
    failed(error);
  });
})();
