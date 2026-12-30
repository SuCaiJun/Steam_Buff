/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 家庭库后台刷新与账号消息生产
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";
  const model = root.STFamilyLibrary, codec = root.STFamilyProtobuf;
  const { familyManagement, familyBrowser } = root.STConfig.vendors.steamStore;
  const log = root.STLoggerFactory.createLogger("background", "family-library");
  const manualRefreshes = new Map();
  const errorMessage = error => error.name === "SyntaxError"
    ? "Steam 响应格式异常，请稍后重试。" : error.message;
  function operationError(error) {
    if (error.code === "STEAM_NETWORK_FAILED") error.familyResult = "FAMILY_NETWORK_FAILED";
    else if (error.name === "TimeoutError") error.familyResult = "FAMILY_REQUEST_TIMEOUT";
    else if (error.name === "SyntaxError") error.familyResult = "FAMILY_RESPONSE_INVALID";
    else if (Number.isInteger(error.status)) error.familyResult = "FAMILY_HTTP_FAILED";
    else if (["FAMILY_NETWORK_FAILED", "FAMILY_GROUP_MISSING", "FAMILY_LOGIN_REQUIRED", "FAMILY_RESPONSE_INVALID",
      "FAMILY_STORE_PAGE_UNAVAILABLE", "FAMILY_STORE_PAGE_REQUIRED", "FAMILY_SERVICE_FAILED", "STEAM_OFFLINE", "STEAM_NATIVE_DISCONNECTED",
      "STEAM_NATIVE_TIMEOUT", "STEAM_CLIENT_REQUIRED", "STEAM_LOGIN_REQUIRED", "STEAM_DATA_UNAVAILABLE"].includes(error.code))
      error.familyResult = error.code;
    error.familyRetryable = error.familyResult === "FAMILY_NETWORK_FAILED" || error.name === "TimeoutError" ||
      error.status === 429 || (Number.isInteger(error.status) && error.status >= 500);
    return error;
  }
  function decode(parse, bytes, owner) {
    try { return parse(bytes, owner); }
    catch (error) {
      if (error.code || error.name !== "TypeError") throw error;
      throw Object.assign(new TypeError("Steam 家庭库返回的二进制报文无效", { cause: error }), { code: "FAMILY_RESPONSE_INVALID" });
    }
  }
  async function record(owner) {
    return model.record(await chrome.storage.local.get([model.PREFIX + owner, model.LEGACY_CACHE, model.LEGACY_STATE]), owner);
  }
  async function save(owner, value) {
    try { await chrome.storage.local.set({ [model.PREFIX + owner]: value }); }
    catch (error) { throw Object.assign(new Error("家庭库结果保存失败", { cause: error }), { familyResult: "FAMILY_SAVE_FAILED" }); }
  }
  /** 只执行一次读取与账号缓存保存；首尾会话核验后交由 commit(write, owner) 最终校验，调用方负责重试与反馈 */
  function refresh({ expectedOwner = null, requestTimeoutSeconds = null, commit = null, signal = null, source = null,
    storeRequest = null, nativeRequest = null } = {}) {
    if (expectedOwner !== null) model.accountId(expectedOwner);
    if (requestTimeoutSeconds !== null && (!Number.isSafeInteger(requestTimeoutSeconds) || requestTimeoutSeconds < 1 || requestTimeoutSeconds > 3600))
      throw new TypeError("家庭库请求超时无效");
    if (commit !== null && typeof commit !== "function") throw new TypeError("家庭库提交校验无效");
    const timeoutMs = requestTimeoutSeconds === null ? 12000 : requestTimeoutSeconds * 1000;
    const loginTimeout = requestTimeoutSeconds === null ? 6000 : timeoutMs;
    // 两种宿主共用首尾核验、protobuf 解析和账号缓存，客户端不需要商店文档
    const load = async request => {
      const readSession = async () => {
        try {
          if (nativeRequest) return await root.STNetworkRequest.run(loginTimeout, active => nativeRequest.session(active, loginTimeout), signal);
          return await request(familyManagement(), null, loginTimeout, signal);
        }
        catch (error) {
          operationError(error);
          if (error.familyResult && error.code !== "ACCOUNT_CHANGED") error.familyUnconfirmed = true;
          throw error;
        }
      };
      const api = async (method, input) => {
        try {
          if (nativeRequest) return await root.STNetworkRequest.run(timeoutMs, active => nativeRequest.request(method, input, active, timeoutMs), signal);
          return await request(familyBrowser[method], btoa(String.fromCharCode(...input)), timeoutMs, signal);
        }
        catch (error) { throw operationError(error); }
      };
      const login = await readSession();
      if (expectedOwner && expectedOwner !== login.accountSteamId)
        throw Object.assign(new Error("Steam 账号已变化，请重新刷新"), { code: "ACCOUNT_CHANGED" });
      const owner = login.accountSteamId;
      const writeCache = async patch => {
        const previous = await record(owner);
        const latest = await readSession();
        if (latest.accountSteamId !== owner)
          throw Object.assign(new Error("Steam 账号已变化，未保存家庭库"), { code: "ACCOUNT_CHANGED" });
        // 异步读取先完成；调用方最终校验后直接提交，不再跨越缓存读取的等待窗口
        const write = () => {
          if (signal?.aborted) throw signal.reason;
          return save(owner, { ...previous, ...patch });
        };
        return commit === null ? write() : commit(write, owner);
      };
      let group;
      try { group = decode(codec.groupResponse, await api("group", codec.groupRequest(owner)), owner); }
      catch (error) {
        if (error.code === "FAMILY_GROUP_MISSING") await writeCache({ unavailable: true });
        throw operationError(error);
      }
      const apps = decode(codec.appsResponse, await api("apps", codec.appsRequest(group.id)), owner);
      const ids = [...new Set([...group.members.map(member => member.steamid), ...apps.flatMap(app => app.owner_steamids)])];
      let names = {};
      try { if (ids.length) names = decode(codec.namesResponse, await api("names", codec.namesRequest(ids)), ids); }
      catch (error) {
        if (!error.familyRetryable && error.familyResult !== "FAMILY_HTTP_FAILED") throw error;
        log.warn("family-member-names-failed", "成员昵称获取失败，保留已有的成员序号展示方式", { error, memberCount: ids.length });
      }
      const cache = model.build(owner, group, apps, names, 86400, Math.floor(Date.now() / 1000));
      await writeCache({ cache, unavailable: false });
      return cache;
    };
    const result = nativeRequest || storeRequest ? load(storeRequest) :
      root.STBackgroundFamilyStore.withPage(source, timeoutMs, signal, load, undefined, familyManagement());
    return result.catch(error => { throw operationError(error); });
  }
  function manualRefresh(expectedOwner, source) {
    if (manualRefreshes.has(expectedOwner)) return manualRefreshes.get(expectedOwner);
    const task = refresh({ expectedOwner, source }).finally(() => {
      if (manualRefreshes.get(expectedOwner) === task) manualRefreshes.delete(expectedOwner);
    });
    manualRefreshes.set(expectedOwner, task);
    return task;
  }
  /** 为客户端家庭库卡片和角标核验宿主身份。变更信号只通知重新核验，不承载账号或授权 */
  async function detailAccount(source) {
    if (!source?.tab || source.tab.incognito || !root.STClientEnvironment.isSteamClientRuntime())
      throw new Error("当前页面不能读取 Steam 客户端账号");
    const accounts = root.STBackgroundSteamAccount;
    const binding = await accounts.identity({ host: true });
    if (!binding.native || !accounts.current(binding))
      throw Object.assign(new Error("Steam 客户端账号已变化，请重新打开游戏详情页"), { code: "ACCOUNT_CHANGED" });
    const identityKey = root.STMessageCenter.IDENTITY_KEY;
    if (binding.steamAccountId !== null)
      return { steamAccountId: model.accountId(binding.steamAccountId), identityKey };
    // 原生桥在首次连接登记时发送已有身份信号，卡片不轮询
    if (binding.accountErrorCode === "STEAM_CLIENT_REQUIRED")
      return { steamAccountId: null, identityKey, awaitingConnection: true };
    if (binding.accountErrorCode === "STEAM_LOGIN_REQUIRED") return { steamAccountId: null, identityKey };
    throw Object.assign(new Error(binding.accountError || "无法确认 Steam 客户端账号"), { code: binding.accountErrorCode });
  }
  /** 新版愿望单和购物车没有配置节点。仅在发起请求的顶层文档读取公开登录状态和账号。 */
  async function badgePageAccount(source) {
    const url = new URL(source.url);
    const origin = new URL(familyManagement()).origin;
    if (url.origin !== origin || !/^\/(?:wishlist(?:\/|$)|cart\/?$)/.test(url.pathname)
        || !source.documentId || source.frameId !== 0 || !Number.isInteger(source.tab?.id) || source.tab.incognito)
      throw new Error("无法确认家庭库角标所在的商店页面");
    // 愿望单首次进入时 Steam 原地规范化地址，sender.url 仍指向入口
    // 只认浏览器提供的当前标签地址，注入时再次核对该文档的实际路径
    let path = url.pathname;
    if (path === "/wishlist/" && source.tab.url) {
      const live = new URL(source.tab.url);
      if (live.origin === origin && /^\/wishlist\/id\/[^/]+\/$/.test(live.pathname)) path = live.pathname;
    }
    const [reply] = await chrome.scripting.executeScript({
      target: { tabId: source.tab.id, documentIds: [source.documentId] },
      world: "MAIN",
      args: [url.origin, path],
      func: (host, path) => {
        if (location.origin !== host || location.pathname !== path) return null;
        const user = window.UserConfig;
        return { logged_in: user?.logged_in, steamid: user?.steamid };
      },
    });
    if (reply?.documentId !== source.documentId || !reply.result)
      throw Object.assign(new Error("商店页面已变化，请刷新后重试"), { code: "ACCOUNT_CHANGED" });
    const user = reply.result;
    const signalKey = root.STMessageCenter.IDENTITY_KEY;
    if (user.logged_in === false) return { steamAccountId: null, signalKey };
    if (user.logged_in !== true) throw new TypeError("Steam 商店登录状态无效");
    const steamAccountId = model.userSession(user).accountSteamId;
    // 浏览器后台若已确认其他账号，旧标签的 UserConfig 不能覆盖这一事实。这里不主动请求登录会话。
    const accounts = root.STBackgroundSteamAccount;
    if (!root.STClientEnvironment.isSteamClientRuntime() && !accounts.accountCurrent(accounts.snapshot(), steamAccountId))
      throw Object.assign(new Error("商店账号已变化，请刷新页面后重试"), { code: "ACCOUNT_CHANGED" });
    return { steamAccountId, signalKey };
  }

  async function execute(request, source) {
    if (request.action === "badge-page-account") return badgePageAccount(source);
    if (request.action === "detail-account") return detailAccount(source);
    const expectedOwner = model.accountId(request.expectedSteamAccountId);
    if (request.action === "refresh") return { cache: await manualRefresh(expectedOwner, source) };
    throw new TypeError("家庭库操作无效");
  }
  /** 仅读取同账号、仍有效且带游戏名的快照。返回 null 时需要重新向 Steam 取数 */
  async function currentCache(expectedOwner, signal) {
    signal?.throwIfAborted();
    const { cache, unavailable } = await record(expectedOwner);
    signal?.throwIfAborted();
    if (!unavailable && cache && cache.expiresAt > Math.floor(Date.now() / 1000) &&
        Object.values(cache.appsById).every(app => Object.hasOwn(app, "name"))) return cache;
    return null;
  }
  async function query(expectedOwner, signal, storeRequest, client) {
    const cached = await currentCache(expectedOwner, signal);
    if (cached) return cached;
    const nativeRequest = client ? root.STBackgroundAutomation.nativeFamilyReader(expectedOwner, client) : null;
    return refresh({ expectedOwner, signal, storeRequest, nativeRequest });
  }
  root.STBackgroundFamily = Object.freeze({ refresh, execute, query, currentCache, errorMessage });
})(globalThis);
