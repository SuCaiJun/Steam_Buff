/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Project       : Steam Buff
 * @Description   : Steam 钱包只读核对与一次性充值码兑换
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";
  const store = root.STConfig.vendors.steamStore;
  const page = chrome.runtime.getURL("ai/wallet-redeem.html");
  const channel = "st-ai-wallet-redeem-v1";
  const pageTimeoutMs = 12000;
  const pending = new Map();
  const activeAccounts = new Set();
  const log = () => root.STLoggerFactory.createLogger("background", "steam-wallet");
  const fault = (code, message, extra) => Object.assign(new Error(message), { code, aiToolFailure: true, ...extra });
  const changed = () => fault("STEAM_COMMERCE_CHANGED", "Steam 商店登录会话或地区已变化，请重新核对");

  // 在商店页，钱包请求和充值码只进入扩展的 ISOLATED world
  async function inStorePage({ origin, redeemPage, fundsPage, redeemSubmit, operation, binding, expected, proofId, code, storeRead }) {
    const path = location.pathname;
    const onWallet = /^\/account\/redeemwalletcode\/?$/.test(path);
    const cartRead = (operation === "bind" || operation === "read") && (storeRead === true || /^\/cart\/?$/.test(path));
    if (location.origin !== origin || !onWallet && !cartRead && operation !== "source")
      return { changed: true, sent: false };
    const key = Symbol.for("SteamBuff.wallet-session");
    const proofKey = Symbol.for("SteamBuff.wallet-redemption");
    const cookie = () => document.cookie.match(/(?:^|;\s*)sessionid=([^;]+)/)?.[1];
    const parse = value => {
      try { return JSON.parse(value ?? "{}"); }
      catch (error) {
        if (error.name !== "SyntaxError") throw error;
        throw new TypeError("Steam 钱包页面的账户配置不是有效 JSON", { cause: error });
      }
    };
    function account(data, user = parse(data?.userinfo)) {
      return user?.logged_in === true ? { steamId: user.steamid, country: parse(data?.config)?.COUNTRY } : null;
    }
    const identify = doc => account(doc.getElementById("application_config")?.dataset);
    const validAccount = identity => /^\d{17}$/.test(identity?.steamId) && /^[A-Z]{2}$/.test(identity?.country);
    const originalCookie = cookie();
    const request = { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(12000) };
    const samePage = () => location.origin === origin && location.pathname === path;
    const sameDocument = () => samePage() && cookie() === originalCookie;
    async function loadDocument(url) {
      const response = await fetch(url, { ...request, redirect: "manual" });
      if (response.status === 401) return { status: "login_required", httpStatus: response.status };
      if (!response.ok || !response.headers.get("content-type")?.startsWith("text/html"))
        return { status: "unavailable", httpStatus: response.status };
      return { doc: new DOMParser().parseFromString(await response.text(), "text/html") };
    }
    let principal = expected;
    if (operation === "source" || operation === "capture") {
      const displayed = identify(document);
      const observedOwner = operation === "source" && /^\d{17}$/.test(displayed?.steamId) ? displayed.steamId : undefined;
      if (!originalCookie) return { status: "login_required", observedOwner };
      const page = await loadDocument(redeemPage);
      if (!samePage()) return { changed: true, sent: false };
      if (!page.doc) return { ...page, observedOwner };
      principal = identify(page.doc);
      if (!principal) return { status: "login_required", observedOwner };
      if (!sameDocument()) return { changed: true, sent: false };
      if (!validAccount(principal)) return { status: "unavailable" };
      if (expected?.steamId && expected.steamId !== principal.steamId || expected?.country && expected.country !== principal.country ||
          displayed && (displayed.steamId !== principal.steamId || displayed.country && displayed.country !== principal.country))
        return { changed: true, sent: false };
      if (operation === "source") return { status: "identified", ...principal };
    }
    if (!originalCookie || !validAccount(principal)) return { changed: true, sent: false };
    const sameAccount = record => record?.steamId === principal.steamId && record.country === principal.country;
    function current() {
      if (!sameDocument()) return false;
      if (!onWallet) return true;
      const data = document.getElementById("application_config")?.dataset;
      const user = parse(data?.userinfo);
      if (user?.logged_in === false) return false;
      const displayed = account(data, user);
      return !displayed || displayed.steamId === principal.steamId && (!displayed.country || displayed.country === principal.country);
    }
    if (operation === "bind" || operation === "capture") {
      if (!current()) return { changed: true, sent: false };
      if (!sameAccount(window[key]) || !window[key].current()) Object.defineProperty(window, key, {
        configurable: true, value: { ...principal, id: crypto.randomUUID(), current },
      });
      return { ...principal, binding: window[key].id };
    }
    const bound = window[key];
    const matches = () => window[key] === bound && bound?.id === binding && sameAccount(bound) && bound.current() && current();
    if (!matches()) return { changed: true, sent: false };

    function money(value) {
      const text = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
      if (!text || text.length > 80 || !/\d/.test(text)) return null;
      return text;
    }
    if (operation === "submit") {
      const proof = window[proofKey];
      if (!proof || proof.id !== proofId || Date.now() >= proof.expiresAt || !proof.matches() || !originalCookie)
        return { changed: true, sent: false };
      delete window[proofKey];
      const response = await fetch(redeemSubmit, {
        ...request, method: "POST", redirect: "manual",
        headers: { "X-Requested-With": "XMLHttpRequest" },
        body: new URLSearchParams({ wallet_code: code, sessionid: originalCookie }),
      });
      if (!matches()) return { status: "uncertain", sent: true };
      if (response.status === 429) return { status: "rate_limited", sent: true };
      if (!response.ok || response.type === "opaqueredirect") return { status: "uncertain", sent: true };
      const result = parse(await response.text());
      if (!matches()) return { status: "uncertain", sent: true };
      const resultCode = value => typeof value === "number" && Number.isSafeInteger(value) ? value
        : typeof value === "string" && /^\d{1,10}$/.test(value) ? Number(value) : null;
      const success = resultCode(result?.success), detail = resultCode(result?.detail);
      if (success === 1 && detail === 0) {
        const { formattednewwalletbalance } = result;
        const text = typeof formattednewwalletbalance === "string"
          ? new DOMParser().parseFromString(formattednewwalletbalance, "text/html").body.textContent : null;
        const balance = money(text);
        const normalize = value => value.normalize("NFKC").toUpperCase().replace(/[^\p{L}\p{N}]/gu, "");
        const token = normalize(code);
        const safe = balance && token && !normalize(balance).includes(token) && !balance.toUpperCase().includes(code.toUpperCase());
        return { status: "redeemed", sent: true, balance: safe ? balance : null };
      }
      if (success === 11 && detail === 48 || success === 101)
        return { status: "native_required", sent: true };
      if ([9, 15, 44].includes(detail)) return { status: "refused", sent: true };
      return { status: "uncertain", sent: true };
    }

    let redemption;
    try {
      redemption = await loadDocument(redeemPage);
    } catch (error) {
      if (!storeRead || !["TimeoutError", "TypeError"].includes(error.name)) throw error;
      if (!matches()) return { changed: true, sent: false };
      return { status: "unavailable", balance: null, currency: null,
        code: error.name === "TimeoutError" ? "STEAM_WALLET_READ_TIMEOUT" : "STEAM_WALLET_READ_NETWORK" };
    }
    if (!matches()) return { changed: true, sent: false };
    if (!redemption.doc) return { status: "unavailable", ...redemption, balance: null, currency: null };
    const { doc } = redemption;
    let user;
    try { user = identify(doc); }
    catch (error) {
      if (!storeRead || error.name !== "TypeError") throw error;
      return { status: "unavailable", balance: null, currency: null, code: "STEAM_WALLET_READ_FAILED" };
    }
    if (user && !sameAccount(user)) return { changed: true, sent: false };
    if (!user) return { status: storeRead ? "unavailable" : "login_required", balance: null, currency: null };
    const balance = money(doc.getElementById("wallet_current_balance")?.textContent);
    const explicit = new Set(Array.from(balance?.matchAll(/(?:^|\s)([A-Z]{3})(?=\s|$)/g) ?? [], match => match[1]));
    let currency = explicit.size === 1 ? explicit.values().next().value : null;
    const hasForm = !!(doc.getElementById("wallet_code_form") && doc.getElementById("wallet_code") && doc.getElementById("validate_btn"));
    if (!hasForm) return { status: storeRead ? "unavailable" : "form_unavailable", balance, currency };
    if (!storeRead && balance && explicit.size === 0) {
      // 匿名加款页也有币种档位。只有同一登录账号及地区的真实档位可用于兑换核验。
      const funds = await loadDocument(fundsPage);
      if (!matches()) return { changed: true, sent: false };
      const fundsOwner = funds.doc && identify(funds.doc);
      if (fundsOwner && !sameAccount(fundsOwner)) return { changed: true, sent: false };
      if (fundsOwner && funds.doc.getElementById("form_addfunds")) {
        const currencies = Array.from(funds.doc.querySelectorAll(".addfunds_area_purchase_game [data-currency]"),
          option => option.getAttribute("data-currency"));
        if (currencies.length && currencies.every(value => /^[A-Z]{3}$/.test(value) && value === currencies[0])) currency = currencies[0];
      }
    }
    if (operation === "prepare" && currency) {
      const ttl = 5000;
      const proof = { id: proofId, expiresAt: Date.now() + ttl, matches };
      Object.defineProperty(window, proofKey, { configurable: true, value: proof });
      AbortSignal.timeout(ttl).addEventListener("abort", () => {
        if (window[proofKey] === proof) delete window[proofKey];
      }, { once: true });
      return { status: "ready", balance, currency };
    }
    return { status: "ok", balance, currency };
  }

  function walletArgs(args) {
    return { origin: store.origin, redeemPage: store.walletRedeemPage, fundsPage: store.walletAddFundsPage,
      redeemSubmit: store.walletRedeemSubmit, ...args };
  }

  async function call(execScript, target, args, signal) {
    signal.throwIfAborted();
    const [injection] = await execScript({ target, world: "ISOLATED", args: [walletArgs(args)], func: inStorePage }).catch(cause => {
      signal.throwIfAborted();
      throw fault("STEAM_WALLET_READ_FAILED", "无法访问选中的 Steam 钱包页面", { cause });
    });
    signal.throwIfAborted();
    if (!injection?.documentId || target.documentIds && !target.documentIds.includes(injection.documentId) || !injection.result)
      throw fault("STEAM_WALLET_READ_FAILED", "Steam 钱包页面未返回可核对的结果");
    return { ...injection.result, documentId: injection.documentId };
  }

  async function withRedemptionPage(approval, signal, execScript, consume) {
    const prepare = (enter, options) => prepareRedemption(approval, signal, execScript, enter, options);
    return approval.prepareStore ? approval.prepareStore("wallet", prepare, consume) : prepare(consume);
  }

  async function prepareRedemption({ expectedSteamId, sourceTab }, signal, execScript, consume, options) {
    let expected = { steamId: expectedSteamId };
    let excludeTabId;
    if (!options?.preferTarget && Number.isInteger(sourceTab?.id) && URL.canParse(sourceTab.url) && new URL(sourceTab.url).origin === store.origin) {
      const source = await call(execScript, { tabId: sourceTab.id }, { operation: "source", expected }, signal);
      if (source.changed) throw changed();
      if (source.status === "identified") expected = { steamId: source.steamId, country: source.country };
      else if (source.status === "login_required" && source.observedOwner && root.STClientEnvironment.isSteamClientRuntime()) {
        // 内置商店的页面身份可约束接收账号，实际登录态仍由准备好的官方兑换页重新核验。
        if (expectedSteamId && source.observedOwner !== expectedSteamId) throw changed();
        expected = { steamId: source.observedOwner };
        excludeTabId = sourceTab.id;
      } else if (!options?.existingOnly || source.status !== "login_required") return resultFor(null, source);
    }
    try {
      return await root.STBackgroundFamilyStore.withWalletPage(pageTimeoutMs, signal, async ({ tabId }) => {
        const bound = await call(execScript, { tabId }, { operation: "capture", expected }, signal);
        if (bound.changed) throw changed();
        const { binding, documentId, steamId, country } = bound;
        if (options?.existingOnly && bound.status === "login_required")
          throw fault("STEAM_LOGIN_REQUIRED", "请在 Steam 官方钱包兑换页登录当前账号后重试");
        if (!binding) return resultFor(null, bound);
        return consume({ binding, steamId, country, target: { tabId, documentIds: [documentId] } });
      }, sourceTab, excludeTabId, options);
    } catch (error) {
      signal.throwIfAborted();
      if (error.code !== "STEAM_WALLET_PAGE_REQUIRED" || options?.existingOnly) throw error;
      log().warn("wallet-page-unavailable", "无法准备 Steam 官方兑换页", { error });
      return resultFor(null, { status: "page_required" });
    }
  }

  async function bind(session, signal, execScript) {
    const { steamId, country, target, storeRead } = session;
    const result = await call(execScript, target, { operation: "bind", expected: { steamId, country }, storeRead }, signal);
    if (result.changed) throw changed();
    return { steamId, country, target, binding: result.binding, storeRead };
  }

  async function read(session, signal, execScript, proofId) {
    const result = await call(execScript, session.target, {
      operation: proofId ? "prepare" : "read", expected: { steamId: session.steamId, country: session.country },
      binding: session.binding, proofId, storeRead: session.storeRead,
    }, signal);
    if (result.changed) throw changed();
    return result;
  }

  function resultFor(session, reply) {
    const result = {
      ...(session && { steamAccountId: session.steamId, country: session.country }), source: "Steam 钱包兑换", url: store.walletRedeemPage,
      checkedAt: new Date().toISOString(), result: reply.status,
    };
    if (reply.status === "redeemed") return { ...result, status: "ok", walletBalance: reply.balance ?? null };
    if (reply.status === "native_required")
      return { ...result, status: "native_required", reason: "请在 Steam 兑换页面继续核对账号、地址或验证码" };
    const nextSteps = {
      page_required: "无法准备 Steam 官方兑换页，请打开后在原聊天重试",
      login_required: "请在当前 Steam 商店登录后回到原聊天重试",
      form_unavailable: "Steam 官方兑换页未显示可用的充值码兑换表单",
      currency_unverified: "未能核对当前 Steam 账号的钱包币种，请在官网确认",
      unavailable: "暂时无法读取 Steam 钱包，请打开官方兑换页后重试",
    };
    if (Object.hasOwn(nextSteps, reply.status)) return { ...result, status: "native_required", reason: nextSteps[reply.status] };
    if (reply.status === "refused") return { ...result, status: "failed", reason: "Steam 拒绝了此兑换，请在 Steam 核对充值码和账号" };
    if (reply.status === "rate_limited") return { ...result, status: "failed", reason: "Steam 限制了兑换请求频率" };
    return { ...result, status: "uncertain", purchaseHistory: store.purchaseHistory,
      reason: "兑换结果待核实，请查看 Steam 账户记录或官方兑换结果" };
  }

  function validateCode(value) {
    const code = typeof value === "string" ? value.trim() : "";
    if (!code || code.length > 256 || /[\r\n]/.test(code)) throw fault("CHAT_TOOL_INVALID", "请输入一个 Steam 钱包充值码");
    return code;
  }

  async function submit(entry, value, signal) {
    const code = validateCode(value);
    const { session, approval, execScript } = entry;
    signal.throwIfAborted();
    await approval.checkDefinition();
    const proofId = root.crypto.randomUUID();
    const verified = await read(session, signal, execScript, proofId);
    if (verified.status !== "ready") return resultFor(session, verified.status === "ok" ? { status: "currency_unverified" } : verified);
    if (entry.details.currency !== verified.currency) throw changed();
    await approval.checkDefinition();
    signal.throwIfAborted();
    const receipt = status => approval.receipt?.([{ commerceAction: "redeem", status }], { batchId: entry.id });
    const commit = {
      operation: "submit", expected: { steamId: session.steamId, country: session.country },
      binding: session.binding, proofId, code,
    };
    entry.dispatching = true;
    receipt("uncertain");
    let reply;
    try {
      // 付款或兑换一经提交即单独等待本次回执。关闭输入界面不产生第二次请求。
      const [injection] = await execScript({ target: session.target, world: "ISOLATED", args: [walletArgs(commit)], func: inStorePage });
      if (session.target.documentIds.includes(injection?.documentId)) reply = injection.result;
    } catch (error) {
      // 浏览器注入错误可能含有参数内容，只记录错误类型。
      log().warn("wallet-redeem-interrupted", "Steam 兑换结果未确认", { error: new Error("充值码兑换请求中断", { cause: error.name }) });
    }
    if (reply?.changed && reply.sent === false) {
      receipt("failed");
      throw changed();
    }
    const outcome = resultFor(session, reply ?? { status: "uncertain" });
    switch (outcome.result) {
      case "redeemed": receipt("saved"); break;
      case "native_required": receipt("skipped"); break;
      case "refused":
      case "rate_limited": receipt("failed"); break;
    }
    return outcome;
  }

  function connect(port) {
    if (port.name !== channel) return;
    const sender = port.sender;
    const prefix = page + "#";
    const id = sender?.url?.startsWith(prefix) && sender.url.slice(prefix.length);
    const entry = pending.get(id);
    if (!entry || sender.id !== chrome.runtime.id || sender.frameId !== 0 || !sender.tab?.id || entry.connected) {
      port.disconnect();
      return;
    }
    const closed = new AbortController();
    const signal = AbortSignal.any([closed.signal, entry.signal]);
    let ready = false, handled = false, disconnected = false;
    const disconnect = () => {
      if (disconnected) return;
      disconnected = true;
      closed.abort(new DOMException("兑换界面已关闭", "AbortError"));
      if (!entry.dispatching && entry.connected === port) entry.reject(closed.signal.reason);
    };
    function post(value) {
      if (disconnected) return;
      try { port.postMessage(value); }
      catch (error) {
        disconnect();
        log().warn("wallet-window-notify-failed", "Steam 兑换界面连接中断", { error });
      }
    }
    // 昵称只作辅助核对，读取失败不改变收款账号，也不阻塞确认和取消
    async function showNickname() {
      const { target, steamId } = entry.session;
      try {
        const name = await root.STBackgroundFamilyStore.playerName(target, steamId, pageTimeoutMs, signal);
        if (!signal.aborted && !handled) post({ type: "nickname", name });
      } catch (error) {
        if (signal.aborted || handled) return;
        log().warn("wallet-nickname-failed", "未能读取 Steam 收款账号昵称", { error });
        post({ type: "nickname", name: null });
      }
    }
    port.onDisconnect.addListener(disconnect);
    port.onMessage.addListener(message => {
      void (async () => {
        signal.throwIfAborted();
        const tab = await entry.tab;
        if (closed.signal.aborted) return;
        signal.throwIfAborted();
        if (tab.id !== sender.tab.id || entry.connected && entry.connected !== port) {
          port.disconnect();
          return;
        }
        entry.connected = port;
        entry.cancelLocal = () => post({ type: "cancelled" });
        if (!handled && (!["open", "cancel", "confirm"].includes(message?.type) || Object.keys(message).length !== 1)) {
          handled = true;
          throw fault("CHAT_TOOL_INVALID", "兑换确认窗口只接受核对、确认或取消操作");
        }
        if (message?.type === "open" && !ready) {
          // 只有绑定的本机确认窗就绪后才暂停工具计时，重复连接不会重置等待时间
          entry.resume = entry.approval.waitForWallet?.();
          ready = true;
          post({ type: "ready", steamId: entry.session.steamId, country: entry.session.country,
            balance: entry.details.balance, currency: entry.details.currency, walletCode: entry.code });
          await showNickname();
        } else if (message?.type === "cancel" && ready && !handled) {
          handled = true;
          entry.reject(fault("CHAT_TOOL_DECLINED", "已取消 Steam 充值码兑换"));
          post({ type: "cancelled" });
        } else if (message?.type === "confirm" && ready && !handled) {
          handled = true;
          entry.resume?.();
          entry.resume = undefined;
          signal.throwIfAborted();
          const value = entry.code;
          entry.code = undefined;
          const result = await submit(entry, value, signal);
          entry.resolve(result);
          post({ type: "result", result: result.result, balance: result.walletBalance });
        }
      })().catch(error => {
        // 失败通知只发送状态码，不回传充值码
        entry.reject(error);
        post({ type: "error", code: error.code || "STEAM_WALLET_READ_FAILED" });
      });
    });
  }

  async function openConfirmation(id) {
    const window = await chrome.windows.create({ url: page + "#" + id, type: "popup", focused: true, width: 500, height: 540 });
    if (!Number.isInteger(window?.id)) throw fault("STEAM_WALLET_READ_FAILED", "无法打开 Steam 兑换确认窗口");
    const tab = window.tabs?.[0] ?? (await chrome.tabs.query({ windowId: window.id }))[0];
    if (!Number.isInteger(tab?.id)) throw fault("STEAM_WALLET_READ_FAILED", "无法确认 Steam 兑换窗口的页面");
    return tab;
  }

  async function redeem(session, signal, approval, execScript, code) {
    code = validateCode(code);
    const details = await read(session, signal, execScript);
    if (details.status !== "ok") return resultFor(session, details);
    if (!details.currency) return resultFor(session, { status: "currency_unverified" });
    if (activeAccounts.has(session.steamId)) throw fault("STEAM_COMMERCE_BUSY", "当前 Steam 账号有正在进行的兑换");
    activeAccounts.add(session.steamId);
    const id = root.crypto.randomUUID();
    let resolve, reject;
    const result = new Promise((yes, no) => { resolve = yes; reject = no; });
    const local = new AbortController();
    const entry = { id, session, signal: AbortSignal.any([signal, local.signal]), approval, execScript, details, code, resolve, reject };
    const abort = () => {
      if (!entry.dispatching) {
        reject(entry.signal.reason);
        entry.cancelLocal?.();
      }
    };
    const onTabRemoved = tabId => {
      void entry.tab.then(tab => {
        if (tab.id === tabId) local.abort(new DOMException("兑换界面已关闭", "AbortError"));
      }, reject);
    };
    entry.signal.addEventListener("abort", abort, { once: true });
    pending.set(id, entry);
    try {
      entry.tab = openConfirmation(id);
      chrome.tabs.onRemoved.addListener(onTabRemoved);
      if (entry.signal.aborted) abort();
      const [, outcome] = await Promise.all([entry.tab, result]);
      return outcome;
    } finally {
      entry.resume?.();
      entry.code = undefined;
      chrome.tabs.onRemoved.removeListener(onTabRemoved);
      entry.signal.removeEventListener("abort", abort);
      // 兑换结束时窗口可能仍在展示回执，及时停止尚未返回的昵称请求
      local.abort();
      pending.delete(id);
      activeAccounts.delete(session.steamId);
    }
  }

  root.STBackgroundSteamWallet = Object.freeze({ withRedemptionPage, bind, read, redeem, connect, validateCode });
})(globalThis);
