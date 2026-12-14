/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 家庭组游戏库本地缓存
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";
  const api = root.STStore = root.STStore || {}, model = root.STFamilyLibrary;
  /** 详情卡片传入已核验的账号，原有页面读取仍按当前文档绑定 */
  async function record(owner = model.documentAccount(root.document)) {
    model.accountId(owner);
    return model.record(await root.chrome.storage.local.get([model.PREFIX + owner, model.LEGACY_CACHE, model.LEGACY_STATE]), owner);
  }

  /** 浏览器只跳过明确未登录的页面，配置损坏仍按原契约报错 */
  function pageDetailAccount() {
    const user = model.documentUser(root.document);
    return user?.logged_in === false ? null : { owner: model.userSession(user).accountSteamId };
  }

  /** 客户端游客页可显示原生账号的缓存，已明确登录其他账号的页面不能混用 */
  function checkDetailPage(binding, { passive = false } = {}) {
    const user = model.documentUser(root.document, !!binding.identityKey);
    if (binding.identityKey && (user === undefined || user?.logged_in === false)) return true;
    if (passive && user?.logged_in === false) return false;
    if (model.userSession(user).accountSteamId !== binding.owner)
      throw Object.assign(new Error("Steam 商店账号与家庭库账号不一致，请确认登录后刷新页面"), { code: "ACCOUNT_CHANGED" });
    return true;
  }

  /** 即使原生账号为空也保留信号键，用于复核查询期间到达的握手或切号通知 */
  async function nativeDetailAccount() {
    const response = await root.STMessageBus.send({ type: model.ROUTE, action: "detail-account" }, { logFailures: false });
    if (response?.success !== true)
      throw Object.assign(new Error(response?.error || "无法核对家庭库账号"), { code: response?.errorCode });
    const { steamAccountId, identityKey, awaitingConnection } = response.value;
    if (typeof identityKey !== "string" || !identityKey) throw new TypeError("家庭库账号变更信号无效");
    return { owner: steamAccountId === null ? null : model.accountId(steamAccountId), identityKey, awaitingConnection };
  }
  /** 已有配置按原契约校验。只有已确认缺少配置节点的两种 SSR 页面读取对应文档的 UserConfig。 */
  async function badgePageAccount(client) {
    if (root.document.getElementById("application_config") || !/^\/(?:wishlist(?:\/|$)|cart\/?$)/.test(root.location.pathname))
      return client ? null : pageDetailAccount();
    const response = await root.STMessageBus.send({ type: model.ROUTE, action: "badge-page-account" }, { logFailures: false });
    if (response?.success !== true)
      throw Object.assign(new Error(response?.error || "无法核对商店角标账号"), { code: response?.errorCode });
    const { steamAccountId, signalKey } = response.value;
    if (typeof signalKey !== "string" || !signalKey) throw new TypeError("商店账号变更信号无效");
    return { owner: steamAccountId === null ? null : model.accountId(steamAccountId), ssr: true, signalKey };
  }

  // 页面只读当前账号缓存；网络刷新与写入统一由后台负责，保留旧页面使用的缓存读取契约
  api.familyLibraryCache = Object.freeze({ STORAGE_KEY: model.LEGACY_CACHE, REFRESH_STATE_KEY: model.LEGACY_STATE,
    record, pageDetailAccount, nativeDetailAccount, checkDetailPage, badgePageAccount,
    SCHEMA_VERSION: 1, TTL_SECONDS: 86400, nowSeconds: () => Math.floor(Date.now() / 1000), normalizeCache: model.normalizeCache,
    async read() { const value = await record(); return value.unavailable ? null : value.cache; },
    appEntry(cache, id) { return cache?.appsById?.[String(Number(id))] || null; },
    cacheAgeMs(cache) { return cache ? Math.max(0, Date.now() - cache.updatedAt * 1000) : 0; },
    isStale(cache) { return !cache || Date.now() >= cache.expiresAt * 1000; },
  });
})(globalThis);
