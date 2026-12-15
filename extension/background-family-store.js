/*
 * @Project       : Steam Buff
 * @Description   : Steam 商店同源请求与临时页面生命周期
 */
((root) => {
  "use strict";
  const { origin, familyBrowser, familyManagement, accountLicenses } = root.STConfig.vendors.steamStore;
  const log = root.STLoggerFactory.createLogger("background", "family-store");
  const temporaryTabs = new Set();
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
  const canReuseStoreTab = tab => isStore(tab) && tab.status === "complete" &&
    tab.url !== familyBrowser.document && !temporaryTabs.has(tab.id);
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

  async function inStorePage({ expectedOrigin, expectedDocument, endpoint, accountRequest, storeContext, licenses, input, timeoutMs, requestId }) {
    const url = new URL(endpoint);
    if (location.origin !== expectedOrigin || url.origin !== expectedOrigin ||
        expectedDocument && location.href !== expectedDocument) return { kind: "changed" };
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

  function documentRequest(initial, expectedDocument = null) {
    let target = initial;
    return (endpoint, input, timeoutMs, signal, storeContext = false) => root.STNetworkRequest.run(timeoutMs, async (active, check) => {
      const requestId = root.crypto.randomUUID();
      const [reply] = await wait(chrome.scripting.executeScript({
        target, world: "ISOLATED", func: inStorePage,
        args: [{ expectedOrigin: origin, expectedDocument, endpoint, accountRequest: input === null, storeContext,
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

  function waitForTab(id, signal, matches, unavailable) {
    return new Promise((resolve, reject) => {
      function finish(error) {
        chrome.tabs.onUpdated.removeListener(updated);
        chrome.tabs.onRemoved.removeListener(removed);
        signal.removeEventListener("abort", abort);
        if (error) reject(error);
        else resolve();
      }
      function updated(tabId, _, tab) {
        if (tabId === id && tab.status === "complete") finish(matches(tab.url) && !tab.pendingUrl ? null : unavailable());
      }
      const removed = tabId => { if (tabId === id) finish(unavailable()); };
      const abort = () => finish(signal.reason);
      chrome.tabs.onUpdated.addListener(updated);
      chrome.tabs.onRemoved.addListener(removed);
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) abort();
      else chrome.tabs.get(id).then(tab => updated(id, null, tab), finish);
    });
  }

  /** 复用当前会话的商店文档，在没有可用页面时创建并负责关闭临时页 */
  async function withPage(source, timeoutMs, signal, consume, sessionTab, preferredUrl, { existingOnly = false, preferTarget = false, preparing } = {}) {
    const find = others => findStore(source, signal, sessionTab, undefined, preferredUrl, preferTarget, others);
    const target = await find();
    if (target) return useOpenPage(target, find, signal, preparing, selected => consume(documentRequest(selected)));
    if (existingOnly) throw failure("FAMILY_STORE_PAGE_REQUIRED", "请打开对应的 Steam 商店页面，确认登录后重试", { aiToolFailure: true });
    const url = familyBrowser.document;
    return withTemporaryPage(url, candidate => candidate === url, changed, timeoutMs, signal,
      target => consume(documentRequest(target, url)), sessionTab);
  }

  async function withTemporaryPage(url, matches, unavailable, timeoutMs, signal, consume, sessionTab) {
    const windows = await chrome.windows.getAll({ windowTypes: ["normal"] });
    signal?.throwIfAborted();
    const profile = windows.filter(item => Boolean(item.incognito) === Boolean(sessionTab?.incognito));
    const window = profile.find(item => item.id === sessionTab?.windowId) ?? profile[0];
    if (!window && sessionTab?.incognito) throw changed();
    const owned = window ? null : await chrome.windows.create({ url, focused: false, state: "minimized" });
    let tab;
    let removed = false;
    let retained = false;
    const onRemoved = id => { if (id === tab?.id) removed = true; };
    try {
      tab = owned ? owned.tabs?.[0] ?? (await chrome.tabs.query({ windowId: owned.id }))[0]
        : await chrome.tabs.create({ windowId: window.id, url, active: false });
      if (!Number.isInteger(tab?.id)) throw failure("FAMILY_STORE_PAGE_UNAVAILABLE", "无法打开 Steam 商店查询页");
      temporaryTabs.add(tab.id);
      chrome.tabs.onRemoved.addListener(onRemoved);
      await root.STNetworkRequest.run(timeoutMs, active => waitForTab(tab.id, active, matches, unavailable), signal);
      return await consume({ tabId: tab.id }, () => { retained = true; });
    } finally {
      if (Number.isInteger(tab?.id) && !removed && !retained) {
        try {
          const current = await chrome.tabs.get(tab.id);
          if (matches(current.pendingUrl ?? current.url)) await chrome.tabs.remove(tab.id);
        } catch (error) {
          if (!removed) log.warn("family-store-close-failed", "Steam 商店临时页关闭失败", { error });
        }
      }
      chrome.tabs.onRemoved.removeListener(onRemoved);
      if (tab) temporaryTabs.delete(tab.id);
    }
  }

  /** 复用当前会话的游戏页，缺页时按指定 AppID 准备一次。 */
  async function withAppPage(appId, timeoutMs, signal, consume, sessionTab, { exact = false, existingOnly, preferTarget, preparing } = {}) {
    const gamePage = url => typeof url === "string" && url.startsWith(origin + "/") &&
      /^\/app\/\d+(?:\/|$)/.test(new URL(url).pathname);
    const matches = candidate => gamePage(candidate) && new URL(candidate).pathname.split("/")[2] === String(appId);
    const find = others => findStore(null, signal, sessionTab, tab => (exact || preferTarget ? matches : gamePage)(tab.url), undefined, false, others);
    const target = await find();
    if (target) return useOpenPage(target, find, signal, preparing, consume);
    const url = root.STConfig.vendors.steamStore.app(appId);
    const unavailable = () => failure("FAMILY_STORE_PAGE_UNAVAILABLE", "Steam 商店未打开指定游戏页");
    if (existingOnly) throw unavailable();
    return withTemporaryPage(url, matches, unavailable, timeoutMs, signal, consume, sessionTab);
  }

  async function withPreparedStorePage({ url, matches, code, message, requireWindow, excludeTabId, existingOnly, preparing }, timeoutMs, signal, consume, sessionTab) {
    const unavailable = cause => failure(code, message, { cause });
    let ready = false;
    try {
      const find = others => findStore(null, signal, sessionTab, tab => tab.id !== excludeTabId && matches(tab.url) &&
        (!requireWindow || Number.isInteger(tab.windowId) && tab.windowId >= 0), undefined, false, others);
      const target = await find();
      if (target) {
        ready = true;
        return await useOpenPage(target, find, signal, preparing, consume);
      }
      if (existingOnly) throw unavailable();
      return await withTemporaryPage(url, matches, unavailable, timeoutMs, signal, (target, retainPage) => {
        ready = true;
        return consume(target, retainPage);
      }, sessionTab);
    } catch (cause) {
      signal?.throwIfAborted();
      throw ready || cause.code === code ? cause : unavailable(cause);
    }
  }

  function withCartPage(timeoutMs, signal, consume, sessionTab, { requireWindow = false, existingOnly, preparing } = {}) {
    return withPreparedStorePage({
      url: root.STConfig.vendors.steamStore.cartPage, requireWindow, existingOnly, preparing,
      matches: candidate => typeof candidate === "string" && candidate.startsWith(origin + "/") &&
        /^\/cart\/?$/.test(new URL(candidate).pathname),
      code: "STEAM_CART_PAGE_REQUIRED", message: "无法打开当前 Steam 会话的官方购物车，请打开后重试",
    }, timeoutMs, signal, consume, sessionTab);
  }

  function withWalletPage(timeoutMs, signal, consume, sessionTab, excludeTabId, { existingOnly, preparing } = {}) {
    return withPreparedStorePage({
      url: root.STConfig.vendors.steamStore.walletRedeemPage, excludeTabId, existingOnly, preparing,
      matches: candidate => typeof candidate === "string" && candidate.startsWith(origin + "/") &&
        /^\/account\/redeemwalletcode\/?$/.test(new URL(candidate).pathname),
      code: "STEAM_WALLET_PAGE_REQUIRED", message: "无法打开当前 Steam 会话的官方兑换页",
    }, timeoutMs, signal, consume, sessionTab);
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
