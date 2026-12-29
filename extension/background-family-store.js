/*
 * @Project       : Steam Buff
 * @Description   : Steam 商店同源请求与已打开页面复用
 */
((root) => {
  "use strict";
  const { origin, familyBrowser, familyManagement, accountLicenses } = root.STConfig.vendors.steamStore;
  const log = root.STLoggerFactory.createLogger("background", "family-store");
  const failure = (code, message, details) => Object.assign(new Error(message), { code, ...details });
  const changed = () => failure("ACCOUNT_CHANGED", "Steam 商店页面已变化，请重新发起家庭库查询");
  const loginRequired = () => failure("FAMILY_LOGIN_REQUIRED", "请在当前 Steam 商店会话中登录后重试");

  function wait(promise, signal, onAbort) {
    return new Promise((resolve, reject) => {
      const stop = () => { onAbort(); reject(signal.reason); };
      signal.addEventListener("abort", stop, { once: true });
      if (signal.aborted) stop();
      promise.then(result => {
        signal.removeEventListener("abort", stop);
        resolve(result);
      }, error => {
        signal.removeEventListener("abort", stop);
        reject(error);
      });
    });
  }

  const isStore = tab => Number.isInteger(tab?.id) && tab.id >= 0 && tab.url?.startsWith(origin + "/") && !tab.pendingUrl;
  const canReuseStoreTab = tab => isStore(tab) && tab.status === "complete";
  async function findStore(source, signal, sessionTab, select = () => true, preferredUrl, preferTarget = false, alternatives) {
    signal?.throwIfAborted();
    if (source) {
      if (!isStore({ ...source.tab, url: source.url || source.tab?.url })) throw changed();
      return { tabId: source.tab.id, ...(source.documentId && { documentIds: [source.documentId] }) };
    }
    const usable = tab => canReuseStoreTab(tab) && Boolean(tab.incognito) === Boolean(sessionTab?.incognito) && select(tab);
    const tabs = (await chrome.tabs.query({ url: origin + "/*" })).filter(usable);
    signal?.throwIfAborted();
    const preferred = tabs.find(item => item.id === sessionTab?.id);
    const official = item => preferredUrl && item?.url === preferredUrl;
    const officialTab = tabs.find(official);
    let tab = (preferTarget ? officialTab ?? preferred : preferred ?? officialTab) ?? tabs.find(item => item.active) ?? tabs[0];
    // Steam CEF 的原生商店视图可能不在 tabs.query 列表中，沿用购物车使用的真实 tabId。
    if ((alternatives || !(preferTarget ? officialTab : preferred) && (!tab || isStore(sessionTab) || preferredUrl && !official(tab))) &&
      !sessionTab?.incognito && root.STClientEnvironment.isSteamClientRuntime() &&
      typeof chrome.debugger?.getTargets === "function") {
      const targets = await chrome.debugger.getTargets();
      const ids = new Set(targets.filter(item => item.type === "page" && item.url?.startsWith(origin + "/") &&
        Number.isInteger(item.tabId) && item.tabId >= 0 && (alternatives || !tab || item.tabId === sessionTab?.id || official(item))).map(item => item.tabId));
      const checked = await Promise.allSettled([...ids].map(id => chrome.tabs.get(id)));
      const nativeTabs = checked.filter(item => item.status === "fulfilled" && usable(item.value)).map(item => item.value);
      const nativeSource = nativeTabs.find(item => item.id === sessionTab?.id), nativeOfficial = nativeTabs.find(official);
      tab = (preferTarget ? nativeOfficial ?? nativeSource : nativeSource ?? nativeOfficial) ?? tab ?? nativeTabs[0];
      const failed = !tab && checked.find(item => item.status === "rejected");
      if (failed) throw failure("FAMILY_STORE_PAGE_UNAVAILABLE", "无法确认 Steam 商店页面", { cause: failed.reason });
      if (alternatives) tabs.push(...nativeTabs);
    }
    if (alternatives) for (const item of tabs) alternatives.add(item.id);
    signal?.throwIfAborted();
    return tab ? { tabId: tab.id } : null;
  }

  // 登录失效的旧标签可能和刚打开的页面同址。仅在预检明确未登录时检查其余候选，每个标签至多一次。
  async function useOpenPage(target, find, signal, preparing, consume) {
    const login = error => preparing?.() && ["STEAM_LOGIN_REQUIRED", "FAMILY_LOGIN_REQUIRED", "STEAM_WISHLIST_SESSION_REQUIRED"].includes(error.code);
    try { return await consume(target); }
    catch (error) {
      signal?.throwIfAborted();
      if (!login(error)) throw error;
      const alternatives = new Set();
      await find(alternatives);
      alternatives.delete(target.tabId);
      for (const tabId of alternatives) {
        signal?.throwIfAborted();
        try { return await consume({ tabId }); }
        catch (next) { if (!login(next)) throw next; }
      }
      throw error;
    }
  }

  async function inStorePage({ expectedOrigin, endpoint, accountRequest, storeContext, licenses, input, timeoutMs, requestId }) {
    const url = new URL(endpoint);
    if (location.origin !== expectedOrigin || url.origin !== expectedOrigin) return { kind: "changed" };
    if (!accountRequest) url.searchParams.set("input_protobuf_encoded", input);
    const controller = new AbortController();
    const requests = (globalThis[Symbol.for("SteamBuff.familyStoreRequests")] ??= new Map());
    requests.set(requestId, controller);
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(timeoutMs)]);
    try {
      const response = await fetch(url.href, { credentials: "same-origin", mode: "same-origin",
        redirect: accountRequest ? "follow" : "manual", cache: "no-store", signal });
      if (response.status === 401) return { kind: "login" };
      if (response.type === "opaqueredirect") return { kind: "invalid" };
      if (!response.ok) return { kind: "http", status: response.status };
      if (accountRequest && response.redirected) {
        const final = new URL(response.url);
        if (final.origin === expectedOrigin && /^\/login(?:\/|$)/.test(final.pathname)) return { kind: "login" };
        if (final.href !== endpoint) return { kind: "invalid" };
      }
      const type = response.headers.get("content-type")?.split(";")[0]?.trim();
      if (licenses) {
        if (type !== "text/html" || response.url !== endpoint) return { kind: "invalid" };
        return { kind: "licenses", html: await response.text() };
      }
      if (accountRequest) {
        if (type !== "text/html") return { kind: "invalid" };
        const config = new DOMParser().parseFromString(await response.text(), "text/html").getElementById("application_config");
        const raw = config?.getAttribute("data-userinfo");
        if (!raw) return { kind: "invalid" };
        const user = JSON.parse(raw);
        const page = storeContext ? JSON.parse(config.getAttribute("data-config")) : null;
        return { kind: "account", account: { steamid: user?.steamid, logged_in: user?.logged_in },
          ...(storeContext && { storeContext: { language: page?.LANGUAGE, country: page?.COUNTRY } }) };
      }
      const result = response.headers.get("x-eresult");
      if (result && /^\d{1,5}$/.test(result) && result !== "1") return { kind: "service", result: Number(result) };
      if (type !== "application/octet-stream" || result !== "1") return { kind: "invalid" };
      const bytes = new Uint8Array(await response.arrayBuffer());
      let body = "";
      for (let i = 0; i < bytes.length; i += 8192) body += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return { kind: "bytes", data: btoa(body) };
    } catch (error) {
      if (signal.aborted) return { kind: controller.signal.aborted ? "cancelled" : "timeout" };
      if (error.name === "SyntaxError") return { kind: "invalid" };
      if (error.name === "TypeError") return { kind: "network" };
      throw error;
    } finally {
      requests.delete(requestId);
    }
  }

  function cancelInStorePage(requestId) {
    globalThis[Symbol.for("SteamBuff.familyStoreRequests")]?.get(requestId)?.abort();
  }

  function documentRequest(initial) {
    let target = initial;
    return (endpoint, input, timeoutMs, signal, storeContext = false) => root.STNetworkRequest.run(timeoutMs, async (active, check) => {
      const requestId = root.crypto.randomUUID();
      const [reply] = await wait(chrome.scripting.executeScript({
        target, world: "ISOLATED", func: inStorePage,
        args: [{ expectedOrigin: origin, endpoint, accountRequest: input === null, storeContext,
          licenses: input === null && endpoint === accountLicenses, input, timeoutMs, requestId }],
      }), active, () => {
        void chrome.scripting.executeScript({ target, world: "ISOLATED", func: cancelInStorePage, args: [requestId] })
          .catch(error => log.warn("family-store-cancel-failed", "商店请求取消通知未送达，请求仍受原超时限制", { error }));
      }).catch(cause => {
        active.throwIfAborted();
        throw failure("FAMILY_STORE_PAGE_UNAVAILABLE", "扩展无法在选中的 Steam 商店页面完成请求", { cause });
      });
      check();
      if (!reply?.documentId || (target.documentIds && !target.documentIds.includes(reply.documentId)) || !reply.result) throw changed();
      target = { tabId: target.tabId, documentIds: [reply.documentId] };
      const { kind, status, result, account, data, html } = reply.result;
      switch (kind) {
        case "account": return { ...root.STFamilyLibrary.userSession(account), ...(storeContext && reply.result.storeContext) };
        case "licenses": return html;
        case "bytes": return Uint8Array.from(atob(data), char => char.charCodeAt(0));
        case "changed": throw changed();
        case "login": throw loginRequired();
        case "http": throw failure("FAMILY_HTTP_FAILED", "Steam HTTP " + status, { status });
        case "service": throw failure("FAMILY_SERVICE_FAILED", "Steam 家庭库请求失败（EResult " + result + "）", { steamResult: result });
        case "timeout": throw root.STNetworkRequest.timeoutError(timeoutMs);
        case "cancelled": throw new DOMException("家庭库请求已取消", "AbortError");
        case "network": throw failure("STEAM_NETWORK_FAILED", "Steam 请求未能连接");
        default: throw failure("FAMILY_RESPONSE_INVALID", "Steam 家庭库返回的数据格式无效");
      }
    }, signal);
  }

  // 后台任务和聊天只复用同一会话下已打开的文档，缺页交回调用方提示，禁止代开浏览器
  async function withPage(source, _timeoutMs, signal, consume, sessionTab, preferredUrl, { preferTarget = false, preparing } = {}) {
    const find = others => findStore(source, signal, sessionTab, undefined, preferredUrl, preferTarget, others);
    const target = await find();
    if (!target) throw failure("FAMILY_STORE_PAGE_REQUIRED", "请打开对应的 Steam 商店页面，确认登录后重试", { aiToolFailure: true });
    return useOpenPage(target, find, signal, preparing, selected => consume(documentRequest(selected)));
  }

  async function withAppPage(appId, _timeoutMs, signal, consume, sessionTab, { exact = false, preferTarget, preparing } = {}) {
    const gamePage = url => typeof url === "string" && url.startsWith(origin + "/") &&
      /^\/app\/\d+(?:\/|$)/.test(new URL(url).pathname);
    const matches = candidate => gamePage(candidate) && new URL(candidate).pathname.split("/")[2] === String(appId);
    const find = others => findStore(null, signal, sessionTab, tab => (exact || preferTarget ? matches : gamePage)(tab.url), undefined, false, others);
    const target = await find();
    if (!target) throw failure("FAMILY_STORE_PAGE_UNAVAILABLE", "请先打开对应的 Steam 游戏商店页面");
    return useOpenPage(target, find, signal, preparing, consume);
  }

  async function withPreparedStorePage({ matches, code, message, requireWindow, excludeTabId, preparing }, signal, consume, sessionTab) {
    const find = others => findStore(null, signal, sessionTab, tab => tab.id !== excludeTabId && matches(tab.url) &&
      (!requireWindow || Number.isInteger(tab.windowId) && tab.windowId >= 0), undefined, false, others);
    const target = await find();
    if (!target) throw failure(code, message);
    return useOpenPage(target, find, signal, preparing, consume);
  }

  function withCartPage(_timeoutMs, signal, consume, sessionTab, { requireWindow = false, preparing } = {}) {
    return withPreparedStorePage({
      requireWindow, preparing,
      matches: candidate => typeof candidate === "string" && candidate.startsWith(origin + "/") &&
        /^\/cart\/?$/.test(new URL(candidate).pathname),
      code: "STEAM_CART_PAGE_REQUIRED", message: "无法打开当前 Steam 会话的官方购物车，请打开后重试",
    }, signal, consume, sessionTab);
  }

  function withWalletPage(_timeoutMs, signal, consume, sessionTab, excludeTabId, { preparing } = {}) {
    return withPreparedStorePage({
      excludeTabId, preparing,
      matches: candidate => typeof candidate === "string" && candidate.startsWith(origin + "/") &&
        /^\/account\/redeemwalletcode\/?$/.test(new URL(candidate).pathname),
      code: "STEAM_WALLET_PAGE_REQUIRED", message: "无法打开当前 Steam 会话的官方兑换页",
    }, signal, consume, sessionTab);
  }

  /** 在已绑定的商店文档中查询指定 SteamID64 的公开昵称，缺少匹配结果或请求失败时拒绝 */
  async function playerName(target, steamId, timeoutMs, signal) {
    const codec = root.STFamilyProtobuf, ids = [steamId];
    const input = btoa(String.fromCharCode(...codec.namesRequest(ids)));
    const bytes = await documentRequest(target)(familyBrowser.names, input, timeoutMs, signal);
    const name = codec.namesResponse(bytes, ids)[steamId];
    if (!name?.trim()) throw failure("FAMILY_RESPONSE_INVALID", "Steam 未返回该账号的昵称");
    return name;
  }

  async function readOpenSession(timeoutMs, signal) {
    const target = await findStore(null, signal);
    return target ? documentRequest(target)(familyManagement(), null, timeoutMs, signal) : null;
  }

  root.STBackgroundFamilyStore = Object.freeze({ withPage, withAppPage, withCartPage, withWalletPage, playerName, readOpenSession, canReuseStoreTab });
})(globalThis);
