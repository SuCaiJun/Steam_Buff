/*
 * @Project       : Steam Buff
 * @Description   : Steam 家庭库商店同源请求与临时页面生命周期
 */
((root) => {
  "use strict";
  const { origin, familyBrowser, familyManagement } = root.STConfig.vendors.steamStore;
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
  async function findStore(source, signal) {
    signal?.throwIfAborted();
    if (source) {
      if (!isStore({ ...source.tab, url: source.url || source.tab?.url })) throw changed();
      return { tabId: source.tab.id, ...(source.documentId && { documentIds: [source.documentId] }) };
    }
    const usable = tab => isStore(tab) && !tab.incognito && tab.status === "complete" &&
      tab.url !== familyBrowser.document && !temporaryTabs.has(tab.id);
    const tabs = (await chrome.tabs.query({ url: origin + "/*" })).filter(usable);
    signal?.throwIfAborted();
    let tab = tabs.find(item => item.active) ?? tabs[0];
    // Steam CEF 的原生商店视图可能不在 tabs.query 列表中，沿用购物车使用的真实 tabId。
    if (!tab && root.STClientEnvironment.isSteamClientRuntime() && typeof chrome.debugger?.getTargets === "function") {
      const targets = await chrome.debugger.getTargets();
      const ids = new Set(targets.filter(item => item.type === "page" && item.url?.startsWith(origin + "/")
        && Number.isInteger(item.tabId) && item.tabId >= 0).map(item => item.tabId));
      const checked = await Promise.allSettled([...ids].map(id => chrome.tabs.get(id)));
      tab = checked.find(item => item.status === "fulfilled" && usable(item.value))?.value;
      const failed = !tab && checked.find(item => item.status === "rejected");
      if (failed) throw failure("FAMILY_STORE_PAGE_UNAVAILABLE", "无法确认 Steam 商店页面", { cause: failed.reason });
    }
    signal?.throwIfAborted();
    return tab ? { tabId: tab.id } : null;
  }

  async function inStorePage({ expectedOrigin, expectedDocument, endpoint, accountRequest, input, timeoutMs, requestId }) {
    const url = new URL(endpoint);
    if (location.origin !== expectedOrigin || url.origin !== expectedOrigin ||
        expectedDocument && location.href !== expectedDocument) return { kind: "changed" };
    if (!accountRequest) url.searchParams.set("input_protobuf_encoded", input);
    const controller = new AbortController();
    const requests = (globalThis[Symbol.for("SteamBuff.familyStoreRequests")] ??= new Map());
    requests.set(requestId, controller);
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(timeoutMs)]);
    try {
      const response = await fetch(url.href, { credentials: "same-origin", redirect: "manual", cache: "no-store", signal });
      if (response.type === "opaqueredirect" || response.status === 401) return { kind: "login" };
      if (!response.ok) return { kind: "http", status: response.status };
      const type = response.headers.get("content-type")?.split(";")[0]?.trim();
      if (accountRequest) {
        if (type !== "text/html") return { kind: "invalid" };
        const config = new DOMParser().parseFromString(await response.text(), "text/html").getElementById("application_config");
        const raw = config?.getAttribute("data-userinfo");
        if (!raw) return { kind: "login" };
        const user = JSON.parse(raw);
        return { kind: "account", account: { steamid: user?.steamid, logged_in: user?.logged_in } };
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
    return (endpoint, input, timeoutMs, signal) => root.STNetworkRequest.run(timeoutMs, async (active, check) => {
      const requestId = root.crypto.randomUUID();
      const [reply] = await wait(chrome.scripting.executeScript({
        target, world: "ISOLATED", func: inStorePage,
        args: [{ expectedOrigin: origin, expectedDocument, endpoint, accountRequest: input === null, input, timeoutMs, requestId }],
      }), active, () => {
        void chrome.scripting.executeScript({ target, world: "ISOLATED", func: cancelInStorePage, args: [requestId] })
          .catch(error => log.warn("family-store-cancel-failed", "商店请求取消通知未送达，请求仍受原超时限制", { error }));
      });
      check();
      if (!reply?.documentId || !reply.result) throw changed();
      target = { tabId: target.tabId, documentIds: [reply.documentId] };
      const { kind, status, result, account, data } = reply.result;
      switch (kind) {
        case "account": return root.STFamilyLibrary.userSession(account);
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

  function waitForTab(id, signal) {
    return new Promise((resolve, reject) => {
      function finish(error) {
        chrome.tabs.onUpdated.removeListener(updated);
        chrome.tabs.onRemoved.removeListener(removed);
        signal.removeEventListener("abort", abort);
        if (error) reject(error);
        else resolve();
      }
      function updated(tabId, _, tab) {
        if (tabId === id && tab.status === "complete") finish(tab.url === familyBrowser.document && !tab.pendingUrl ? null : changed());
      }
      const removed = tabId => { if (tabId === id) finish(changed()); };
      const abort = () => finish(signal.reason);
      chrome.tabs.onUpdated.addListener(updated);
      chrome.tabs.onRemoved.addListener(removed);
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) abort();
      else chrome.tabs.get(id).then(tab => updated(id, null, tab), finish);
    });
  }

  /** 优先复用商店文档；无商店页时一次性打开轻量同源文档，操作结束仅关闭自己创建的页面。 */
  async function withPage(source, timeoutMs, signal, consume) {
    const target = await findStore(source, signal);
    if (target) return consume(documentRequest(target));
    const windows = await chrome.windows.getAll({ windowTypes: ["normal"] });
    signal?.throwIfAborted();
    const window = windows.find(item => !item.incognito);
    const owned = window ? null : await chrome.windows.create({ url: familyBrowser.document, focused: false, state: "minimized" });
    let tab;
    let removed = false;
    const onRemoved = id => { if (id === tab?.id) removed = true; };
    try {
      tab = owned ? owned.tabs?.[0] ?? (await chrome.tabs.query({ windowId: owned.id }))[0]
        : await chrome.tabs.create({ windowId: window.id, url: familyBrowser.document, active: false });
      if (!Number.isInteger(tab?.id)) throw failure("FAMILY_STORE_PAGE_UNAVAILABLE", "无法打开 Steam 商店查询页");
      temporaryTabs.add(tab.id);
      chrome.tabs.onRemoved.addListener(onRemoved);
      await root.STNetworkRequest.run(timeoutMs, active => waitForTab(tab.id, active), signal);
      return await consume(documentRequest({ tabId: tab.id }, familyBrowser.document));
    } finally {
      if (Number.isInteger(tab?.id) && !removed) {
        try {
          const current = await chrome.tabs.get(tab.id);
          if ((current.pendingUrl ?? current.url) === familyBrowser.document) await chrome.tabs.remove(tab.id);
        } catch (error) {
          if (!removed) log.warn("family-store-close-failed", "家庭库临时查询页关闭失败", { error });
        }
      }
      chrome.tabs.onRemoved.removeListener(onRemoved);
      if (tab) temporaryTabs.delete(tab.id);
    }
  }

  async function readOpenSession(timeoutMs, signal) {
    const target = await findStore(null, signal);
    return target ? documentRequest(target)(familyManagement(), null, timeoutMs, signal) : null;
  }

  root.STBackgroundFamilyStore = Object.freeze({ withPage, readOpenSession });
})(globalThis);
