/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 共享端点与外链配置
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  if (root.STConfig) {
    return;
  }

  const PROTOCOL = "https:";
  const HOSTS = Object.freeze({
    site: "www.sucaijun.com",
    legacySite: "old.sucaijun.com",
    siteMedia: "img.sucaijun.com",
    api: "api.sucaijun.com",
    subscriptionInfo: "aligueler.com",
    isthereanydeal: "api.isthereanydeal.com",
    frankfurter: "api.frankfurter.dev",
    steampy: "steampy.com",
    steamDb: "steamdb.info",
    augmentedSteam: "api.augmentedsteam.com",
    steamLoopback: "steamloopback.host",
    steamPowered: "steampowered.com",
    steamStore: "store.steampowered.com",
    steamCheckout: "checkout.steampowered.com",
    steamHelp: "help.steampowered.com",
    steamApi: "api.steampowered.com",
    steamCommunity: "steamcommunity.com",
    steamAvatarCdn: "avatars.steamstatic.com",
    steamWebAvatarCdn: "avatars.akamai.steamstatic.com",
    steamCommunityCdn: "community.fastly.steamstatic.com",
    steamSharedCdn: "shared.akamai.steamstatic.com",
    github: "github.com",
    keylol: "keylol.com",
    aiProxy: "steam-buff.ai.sucaijun.com",
    onboarding: "steam-buff.sucaijun.com",
    gmCharts: "gmcharts.com",
  });

  function pathOf(path = "") {
    const value = String(path || "");
    return value ? (value.startsWith("/") ? value : `/${value}`) : "";
  }

  function join(base, path = "") {
    return `${base}${pathOf(path)}`;
  }

  function protocolOf(protocol = PROTOCOL) {
    const value = String(protocol || PROTOCOL).trim().toLowerCase();
    return value === "http" || value === "http:" ? "http:" : "https:";
  }

  function origin(host, protocol = PROTOCOL) {
    return `${protocolOf(protocol)}//${host}`;
  }

  const ORIGINS = Object.freeze({
    site: origin(HOSTS.site),
    legacy: origin(HOSTS.legacySite),
    siteMedia: origin(HOSTS.siteMedia),
    api: origin(HOSTS.api),
    subscriptionInfo: origin(HOSTS.subscriptionInfo),
    isthereanydeal: origin(HOSTS.isthereanydeal),
    frankfurter: origin(HOSTS.frankfurter),
    steampy: origin(HOSTS.steampy),
    steamDb: origin(HOSTS.steamDb),
    steamStore: origin(HOSTS.steamStore),
    steamHelp: origin(HOSTS.steamHelp),
    steamApi: origin(HOSTS.steamApi),
    steamCommunity: origin(HOSTS.steamCommunity),
    steamCommunityCdn: origin(HOSTS.steamCommunityCdn),
    steamSharedCdn: origin(HOSTS.steamSharedCdn),
    github: origin(HOSTS.github),
    keylol: origin(HOSTS.keylol),
    aiProxy: origin(HOSTS.aiProxy),
    onboarding: origin(HOSTS.onboarding),
    gmCharts: origin(HOSTS.gmCharts),
  });
  const STEAM_BUFF_BASE = join(ORIGINS.site, "/wp-json/steam-buff/v1");
  const STEAM_BUFF_V2 = join(ORIGINS.api, "/steam/v1");
  const STEAM_BUFF_SETTINGS_BASE = join(ORIGINS.site, "/wp-json/steam-buff/v3/user/settings");
  const STEAM_FESTIVALS_BASE = join(ORIGINS.site, "/wp-json/steam-festivals/v1");
  // 素材君全站公开内容不随 Steam 业务接口版本切换
  const SCJ_API = join(ORIGINS.site, "/scj-api");
  const DOCS_API = join(SCJ_API, "/docs/v1");
  const CHANGELOG = join(SCJ_API, "/changelog/v1");
  const SUPPORTER_BASE = join(SCJ_API, "/supporter/v1");
  const BUFF_PAGE = join(ORIGINS.site, "/software/steam-buff");
  const LOGIN_AUTH_BASE = join(ORIGINS.site, "/wp-json/login-auth/v1");
  const CLIENT_VERSION_HEADER = "X-Steam-Buff-Version";
  const LIBRARY_NAME_MODE_KEY = "library-name-mode";
  const LIBRARY_NAME_MODES = Object.freeze({
    STEAM_SORT: "steam-sort",
    INDEPENDENT: "independent",
  });
  const OWNED_WORDPRESS_API_PATHS = Object.freeze([
    "/wp-json/steam-buff/v1",
    "/wp-json/steam-buff/v2/user/settings",
    "/wp-json/steam-buff/v3/user/settings",
    "/wp-json/steam-festivals/v1",
    "/wp-json/login-auth/v1",
  ]);

  /** 站点与 Steam API 共用的信封。业务失败可能使用 HTTP 200，调用方先解析正文 */
  function isApiEnvelope(reply) {
    if (!reply || !Number.isInteger(reply.code) || typeof reply.msg !== "string"
        || !Number.isSafeInteger(reply.timestamp) || typeof reply.request_id !== "string"
        || !reply.request_id || !Object.hasOwn(reply, "data")) return false;
    if (reply.code !== 1) {
      if (![0, 401, 403, 404, 422, 429, 500].includes(reply.code) || typeof reply.error_code !== "string" || !reply.error_code) return false;
      if (reply.error_code === "api_rate_limited")
        return reply.code === 429 && !!reply.data && typeof reply.data === "object" && !Array.isArray(reply.data);
      return reply.data === null;
    }
    return !Object.hasOwn(reply, "error_code") && (reply.data === null || typeof reply.data === "object");
  }

  /** 默认只接受完整结果。支持部分结果的调用方须明确处理 partial 和提示 */
  function contentData(reply, { allowPartial = false } = {}) {
    if (!isApiEnvelope(reply)) throw new TypeError("素材君内容接口返回格式异常");
    if (reply.code !== 1) {
      throw Object.assign(new Error(reply.msg), { name: "BusinessError", code: reply.error_code,
        status: reply.code, requestId: reply.request_id });
    }
    if (!reply.data || Array.isArray(reply.data) || (reply.data.partial && !allowPartial)) throw new TypeError("素材君内容接口返回格式异常");
    return reply.data;
  }

  /** 文档截图和捐赠头像仅加载新站上传目录或本站图床，包括从聊天历史恢复的图片 */
  function isSiteMedia(url) {
    return url.protocol === "https:" && !url.username && !url.password && (url.origin === ORIGINS.siteMedia
      || (url.origin === ORIGINS.site && url.pathname.startsWith("/uploads/")));
  }

  function nexusSearch(keyword) {
    return `${join(ORIGINS.api, "/nexus/")}?keyword=${encodeURIComponent(String(keyword || ""))}`;
  }

  function encoded(value) {
    return encodeURIComponent(String(value ?? ""));
  }

  function helpSearch(key) {
    return `${ORIGINS.site}/?s=${encoded(key)}&type=post&trem=19`;
  }

  function dynamicStoreUserdata(account, cc = "CN", version = "") {
    const params = [
      `id=${encoded(account)}`,
      `cc=${encoded(cc || "CN")}`,
    ];
    const ver = Number.parseInt(version, 10);
    if (Number.isFinite(ver) && ver > 0) {
      params.push(`v=${encoded(ver)}`);
    }
    return `${join(ORIGINS.steamStore, "/dynamicstore/userdata/")}?${params.join("&")}`;
  }

  function host(value) {
    const raw = value === undefined || value === null
      ? root.location?.hostname
      : (typeof value === "object" && value.hostname !== undefined ? value.hostname : value);
    const text = String(raw || "").trim().toLowerCase();
    if (!text) return "";
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) {
      return new URL(text).hostname.toLowerCase();
    }
    const name = text.split("/")[0];
    return name.includes(":") && !name.startsWith("[") ? name.split(":")[0] : name;
  }

  function isHost(value, target) {
    const name = host(value);
    const base = host(target);
    return !!name && !!base && name === base;
  }

  function isSubHost(value, suffix) {
    const name = host(value);
    const base = host(suffix);
    return !!name && !!base && (name === base || name.endsWith(`.${base}`));
  }

  function runtimeVersion() {
    try {
      return String(root.chrome?.runtime?.getManifest?.()?.version || "").trim();
    } catch {
      return "";
    }
  }

  function ownedWordPressApiUrl(value) {
    let url;
    try {
      url = value instanceof URL ? value : new URL(String(value || ""));
    } catch {
      return false;
    }
    if (url.protocol !== "https:" || !isHost(url.hostname, HOSTS.site)) {
      return false;
    }
    return OWNED_WORDPRESS_API_PATHS.some(path => url.pathname === path || url.pathname.startsWith(`${path}/`));
  }

  function versionedHeaders(url, headers = {}) {
    const out = {};
    for (const [name, value] of Object.entries(headers || {})) {
      if (String(name).toLowerCase() === CLIENT_VERSION_HEADER.toLowerCase()) {
        continue;
      }
      out[name] = value;
    }
    if (ownedWordPressApiUrl(url)) {
      const version = runtimeVersion();
      if (version) {
        out[CLIENT_VERSION_HEADER] = version;
      }
    }
    return out;
  }

  /** 只有未保存的功能开关沿用目录默认值，类型不符时中止本次快照更新 */
  function settingSwitch(id, value, fallback) {
    if (value === undefined) return fallback;
    if (typeof value !== "boolean") throw new TypeError("功能开关必须为布尔值：" + id);
    return value;
  }

  /** 已存排序优先，按目录补上新增项。设置页以完整选项为准，运行时按默认列表识别可用项 */
  function settingOrder(id, value, defaults, choices = defaults) {
    if (typeof value === "string") {
      try {
        value = JSON.parse(value);
      } catch (error) {
        throw root.STLoggerSchema.markJsonError(error);
      }
    }
    if (value === undefined) value = [];
    if (!Array.isArray(value)) throw new TypeError("设置排序必须为列表：" + id);
    const allowed = new Set(choices);
    return [...new Set([...value, ...defaults].filter(item => allowed.has(item)))];
  }

  /** 设置存储与 Steam 主上下文桥接共用同一枚举，不用默认模式覆盖损坏值 */
  function readLibraryNameMode(value, fallback) {
    if (value === undefined) return fallback;
    if (value !== LIBRARY_NAME_MODES.STEAM_SORT && value !== LIBRARY_NAME_MODES.INDEPENDENT) {
      throw new TypeError("Steam 库名称模式无效：" + LIBRARY_NAME_MODE_KEY);
    }
    return value;
  }

  // 库名称只有一个有效来源；素材君方案必须同时满足独立模式和 customNames 权益。
  function customNamesAllowed(value) {
    if (value?.version === "V2" && "current" in value) {
      return value.validUntil > Date.now() && value.current?.permissions.customNames === true;
    }
    const source = value && typeof value === "object" ? value : {};
    return source.customNamesAllowed === true
      || source.permissions?.customNames === true
      || source.features?.customNames === true;
  }

  function effectiveLibraryNameMode(settings = {}, membership = null) {
    const source = settings && typeof settings === "object" ? settings : {};
    const selected = source[LIBRARY_NAME_MODE_KEY];
    const allowed = Object.prototype.hasOwnProperty.call(source, "customNamesAllowed")
      ? source.customNamesAllowed === true
      : customNamesAllowed(source) || customNamesAllowed(membership);
    return selected === LIBRARY_NAME_MODES.INDEPENDENT && allowed
      ? LIBRARY_NAME_MODES.INDEPENDENT
      : LIBRARY_NAME_MODES.STEAM_SORT;
  }

  /** 好友列表的有效名称来源，空字符串表示关闭名称后缀 */
  function friendsListNameMode(settings) {
    const mode = effectiveLibraryNameMode(settings);
    return mode === LIBRARY_NAME_MODES.STEAM_SORT && settings?.["library-sort-title"] === false ? "" : mode;
  }

  const client = Object.freeze({
    versionHeader: CLIENT_VERSION_HEADER,
    version: runtimeVersion,
    isOwnedWordPressApi: ownedWordPressApiUrl,
    versionedHeaders,
  });

  const DIAGNOSTIC_HOSTS = new Set(Object.values(HOSTS));
  function diagnosticUrlPolicy(value) {
    try {
      return DIAGNOSTIC_HOSTS.has(new URL(value).hostname) ? { allowPath: true } : { originOnly: true };
    } catch {
      return undefined;
    }
  }

  const COMMUNITY_TITLE_SECTIONS = new Set([
    "", "discussions", "screenshots", "images", "broadcasts", "videos", "workshop",
    "news", "allnews", "guides", "reviews", "tradingforum", "eventcomments",
  ]);
  const COMMUNITY_FORUM_SECTIONS = new Set(["discussions", "tradingforum", "eventcomments"]);

  /** 解析社区名称的候选页面。分享详情须由内容脚本按指南面包屑确认所属游戏 */
  function communityTitlePage(value) {
    if (!URL.canParse(value)) return null;
    const url = new URL(value);
    if (url.origin !== ORIGINS.steamCommunity) return null;

    const [app, id, section = "", ...rest] = url.pathname.replace(/\/$/, "").slice(1).split("/");
    if (app === "app" && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))
      && COMMUNITY_TITLE_SECTIONS.has(section) && (!rest.length || COMMUNITY_FORUM_SECTIONS.has(section))) {
      return { appid: Number(id), section };
    }
    if ((url.pathname === "/sharedfiles/filedetails/" || url.pathname === "/sharedfiles/filedetails")
      && /^[1-9]\d*$/.test(url.searchParams.get("id") || "")) {
      return { section: "guide-detail" };
    }
    return null;
  }

  /** 客服首页和具备向导入口的页面，只有合法 AppID 才能进入游戏卡片判断 */
  function helpWizardPage(value) {
    if (!URL.canParse(value)) return null;
    const url = new URL(value);
    if (url.origin !== ORIGINS.steamHelp) return null;

    const path = /^\/(?:[a-z]{2}(?:-[a-z0-9]{2,5})?\/)?(?:wizard\/([a-zA-Z]+)\/?)?$/.exec(url.pathname);
    if (!path) return null;
    const ids = url.searchParams.getAll("appid");
    // Steam 自己生成的部分 DLC 链接会给 appid 参数带尾斜杠
    const id = ids.length === 1 ? /^([1-9]\d*)\/?$/.exec(ids[0])?.[1] : undefined;
    const appid = Number(id);
    return { section: path[1] || "", appid: Number.isSafeInteger(appid) ? appid : null };
  }

  const matchers = Object.freeze({
    host,
    isHost,
    isSubHost,
    isSteamLoopbackHost: (value) => isHost(value, HOSTS.steamLoopback),
    isSteamStoreHost: (value) => isHost(value, HOSTS.steamStore),
    isSteamCheckoutHost: (value) => isHost(value, HOSTS.steamCheckout),
    isSteamHelpHost: (value) => isHost(value, HOSTS.steamHelp),
    isSteamCommunityHost: (value) => isHost(value, HOSTS.steamCommunity),
    communityTitlePage,
    helpWizardPage,
    isSteamCommunityLikeHost: (value) => isSubHost(value, HOSTS.steamCommunity),
    isSteamPoweredLikeHost: (value) => isSubHost(value, HOSTS.steamPowered),
    isTrustedNameHost: (value) => isHost(value, HOSTS.steamLoopback) || isHost(value, HOSTS.steamStore),
    isSteamTranslateHost: (value) => isSubHost(value, HOSTS.steamCommunity) || isSubHost(value, HOSTS.steamPowered),
    logDomainForHost(value) {
      if (isHost(value, HOSTS.steamStore) || isHost(value, HOSTS.steamCheckout)) return "store";
      if (isSubHost(value, HOSTS.steamCommunity)) return "community";
      if (isHost(value, HOSTS.steamLoopback)) return "steam";
      return "web";
    },
  });

  function resolveExternalNavigation(url) {
    const target = String(url || "").trim();
    const steamClient = !!target && root.STClientEnvironment.isSteamClientPage();
    const href = steamClient ? `steam://openurl_external/${target}` : target;
    return Object.freeze({
      href,
      target: href && !steamClient ? "_blank" : "",
      rel: "noopener noreferrer",
    });
  }

  function applyExternalLink(link, url) {
    if (!link || typeof link !== "object") return false;
    const navigation = resolveExternalNavigation(url);
    if (!navigation.href) return false;
    link.href = navigation.href;
    link.rel = navigation.rel;
    if (navigation.target) {
      link.target = navigation.target;
    } else if (typeof link.removeAttribute === "function") {
      link.removeAttribute("target");
    } else {
      link.target = "";
    }
    return true;
  }

  function openExternalUrl(url) {
    const doc = root.document;
    const parent = doc?.body || doc?.documentElement;
    const link = doc?.createElement?.("a");
    if (!parent?.appendChild || !link || typeof link.click !== "function" || !applyExternalLink(link, url)) {
      return false;
    }
    link.style.display = "none";
    parent.appendChild(link);
    link.click();
    link.remove?.();
    return true;
  }

  const externalNavigation = Object.freeze({
    resolve: resolveExternalNavigation,
    applyToLink: applyExternalLink,
    open: openExternalUrl,
  });

  // 渠道依据 Manifest 的正式更新来源；未知的非空地址不归入开源版
  function distributionChannel(manifest = root.chrome?.runtime?.getManifest?.()) {
    if (!manifest || typeof manifest !== "object") return "unknown";
    const url = manifest.update_url;
    if (url === undefined || url === "") return "opensource";
    if (url === "https://clients2.google.com/service/update2/crx") return "chrome";
    if (url === "https://edge.microsoft.com/extensionwebstorebase/v1/crx") return "edge";
    return "unknown";
  }

  const distribution = Object.freeze({
    channel: distributionChannel,
    isStoreVersion() {
      return ["chrome", "edge"].includes(distributionChannel());
    },
  });

  function versionText(value) {
    const match = String(value || "").match(/v?\d+(?:\.\d+){1,3}/i);
    return match ? match[0].replace(/^v/i, "") : "";
  }

  function versionParts(value) {
    if (typeof value !== "string" || !/^\d+(?:\.\d+){0,3}$/.test(value)) throw new TypeError("扩展版本格式无效");
    const parts = value.split(".").map(Number);
    if (parts.some(n => n > 65535) || !parts.some(n => n > 0)) throw new TypeError("扩展版本数值无效");
    return Array.from({ length: 4 }, (_, index) => parts[index] ?? 0);
  }

  const versions = Object.freeze({
    text: versionText,
    parts: versionParts,
    // LightSNS 正式日志允许带 v 前缀，Manifest 与商店版本仍按原规则校验
    release(value) {
      const number = typeof value === "string" ? value.replace(/^v/i, "") : value;
      versionParts(number);
      return number;
    },
    compare(left, right) {
      const a = versionParts(left); const b = versionParts(right);
      for (let i = 0; i < 4; i += 1) if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
      return 0;
    },
  });

  const UPDATE_INTERVALS = Object.freeze([1, 3, 6, 24, 36, 72, 168, 0]);
  const updates = Object.freeze({
    cacheKey: "steam_buff_changelog_check_cache",
    settingKey: "SETTING_UPDATE_CHECK_HOURS",
    intervals: UPDATE_INTERVALS,
    defaultHours: 6,
    hours(value) {
      if (value === undefined) return 6;
      if (!UPDATE_INTERVALS.includes(value)) throw new TypeError("检查更新频率无效");
      return value;
    },
  });

  const onboardingPath = "/wizard/v2/";
  const onboardingWizard = join(ORIGINS.onboarding, onboardingPath);
  const urls = Object.freeze({
    siteOrigin: ORIGINS.site,
    siteApiBase: SCJ_API,
    apiOrigin: ORIGINS.api,
    steamStoreOrigin: ORIGINS.steamStore,
    steamCommunityOrigin: ORIGINS.steamCommunity,
    steamApiOrigin: ORIGINS.steamApi,
    steamBuffBase: STEAM_BUFF_BASE,
    tutorialSearch: join(DOCS_API, "/search"),
    tutorialRead: join(DOCS_API, "/read"),
    docs: join(ORIGINS.site, "/help/"),
    steamFestivalsBase: STEAM_FESTIVALS_BASE,
    supporterBase: SUPPORTER_BASE,
    loginAuthBase: LOGIN_AUTH_BASE,
    // V1 沿用过渡代理。V2 数据请求统一走网关，浏览器授权和个人管理仍打开主站
    deviceAction: operation => join(STEAM_BUFF_V2, "/auth/" + operation),
    overview: join(STEAM_BUFF_V2, "/me/entitlements"),
    resource: path => join(STEAM_BUFF_V2, "/" + path),
    authorize: join(ORIGINS.site, "/app-auth/authorize"),
    devices: join(ORIGINS.site, "/app-auth/devices?app=steam-buff"),
    grants: join(ORIGINS.site, "/app-auth"),
    authEvents: join(ORIGINS.site, "/app-auth/events"),
    buffAccount: join(ORIGINS.site, "/steam-buff"),
    buffUsage: join(ORIGINS.site, "/steam-buff/api-usage"),
    pendingMonitors: join(ORIGINS.site, "/steam-buff/pending-monitors"),
    migration: join(ORIGINS.site, "/migration"),
    extensionUpdate: (channel, current) => `${CHANGELOG}/check?software=steam-buff&current=${encoded(current)}&channel=${encoded(channel)}&view=summary`,
    updateLog: (version, id) => `${CHANGELOG}/detail?software=steam-buff&scope=release&version=${encoded(version)}${id === undefined ? "" : "&id=" + encoded(id)}`,
    recommendations: (surface, placement, locale) => `${SCJ_API}/steam-buff/v1/recommendations?surface=${encoded(surface)}&placement=${encoded(placement)}&locale=${encoded(locale)}`,
    recommendationGo: join(ORIGINS.site, "/go/"),
    userSettings: STEAM_BUFF_SETTINGS_BASE,
    userSettingsMeta: join(STEAM_BUFF_SETTINGS_BASE, "/meta"),
    userSettingsAccess: join(STEAM_BUFF_SETTINGS_BASE, "/access"),
    userSettingsObject: digest => join(STEAM_BUFF_SETTINGS_BASE, "/objects/" + encoded(digest)),
    steamFestivals: (anchorDate, beforeMonths = 36, afterMonths = 12) => `${join(STEAM_FESTIVALS_BASE, "/festivals")}?anchor_date=${encoded(anchorDate)}&before_months=${encoded(beforeMonths)}&after_months=${encoded(afterMonths)}`,
    homepage: BUFF_PAGE,
    updatePage: BUFF_PAGE,
    updateChangelog: join(ORIGINS.site, "/changelog/steam-buff"),
    device: join(ORIGINS.legacy, "/login-auth/device"),
    account: join(ORIGINS.legacy, "/user/data"),
    donate: join(ORIGINS.site, "/supporters"),
    feedback: join(ORIGINS.site, "/forum/468.html"),
    onboardingTutorial: join(ORIGINS.site, "/guide/steam-buff-guide"),
    vip: join(ORIGINS.legacy, "/user/vip/"),
    helpSearch,
    aiTranslateProxy: join(ORIGINS.aiProxy, "/"),
    microsoftTranslate: "https://edge.microsoft.com/translate/translatetext",
    onboardingOrigin: ORIGINS.onboarding,
    onboardingPath,
    onboardingWizard,
    onboardingFlow: onboardingWizard + "flow.json",
    onboardingPage: (page) => `${onboardingWizard}?page=${encoded(page)}`,
    subscriptionInfoGameData: join(ORIGINS.subscriptionInfo, "/SubscriptionInfo/ajax/gamedata.php"),
  });

  const vendors = Object.freeze({
    isthereanydeal: Object.freeze({
      host: HOSTS.isthereanydeal,
      origin: ORIGINS.isthereanydeal,
      apps: "https://isthereanydeal.com/apps/",
      endpoint: (path = "") => join(ORIGINS.isthereanydeal, path),
      statsMostPopular: (limit = 1, offset = 0) => `${join(ORIGINS.isthereanydeal, "/stats/most-popular/v1")}?limit=${encoded(limit)}&offset=${encoded(offset)}`,
      lookupSteam: (shopId = 61) => join(ORIGINS.isthereanydeal, `/lookup/id/shop/${encoded(shopId)}/v1`),
      prices: () => join(ORIGINS.isthereanydeal, "/games/prices/v3"),
      historyLow: () => join(ORIGINS.isthereanydeal, "/games/historylow/v1"),
      history: () => join(ORIGINS.isthereanydeal, "/games/history/v2"),
      info: () => join(ORIGINS.isthereanydeal, "/games/info/v2"),
      overview: () => join(ORIGINS.isthereanydeal, "/games/overview/v2"),
      storeLow: () => join(ORIGINS.isthereanydeal, "/games/storelow/v2"),
    }),
    frankfurter: Object.freeze({
      host: HOSTS.frankfurter,
      origin: ORIGINS.frankfurter,
      rates: (base = "CNY", quotes = [], from = "", to = "") => {
        const url = new URL(join(ORIGINS.frankfurter, "/v2/rates"));
        url.searchParams.set("base", String(base || "CNY").toUpperCase());
        url.searchParams.set("quotes", (Array.isArray(quotes) ? quotes : [quotes]).map(value => String(value || "").toUpperCase()).filter(Boolean).join(","));
        if (from) url.searchParams.set("from", String(from));
        if (to) url.searchParams.set("to", String(to));
        return url.toString();
      },
    }),
    steampy: Object.freeze({
      host: HOSTS.steampy,
      origin: ORIGINS.steampy,
      gameData: (subId, appId, type) => `${join(ORIGINS.steampy, "/xboot/common/plugIn/getGame")}?subId=${encoded(subId)}&appId=${encoded(appId)}&type=${encoded(type)}`,
      cdkDetail: (gameId) => `${join(ORIGINS.steampy, "/cdkDetail")}?name=cn&gameId=${encoded(gameId)}`,
      proxyDetail: (gameId) => `${join(ORIGINS.steampy, "/hotGameDetail")}?gameId=${encoded(gameId)}`,
    }),
    steamDb: Object.freeze({
      host: HOSTS.steamDb,
      origin: ORIGINS.steamDb,
      item: (type, id) => {
        const kind = type === "sub" || type === "bundle" ? type : "app";
        return join(ORIGINS.steamDb, `/${kind}/${encoded(id)}/`);
      },
    }),
    augmentedSteam: Object.freeze({
      host: HOSTS.augmentedSteam,
      origin: (protocol = PROTOCOL) => origin(HOSTS.augmentedSteam, protocol),
      app: (appId, protocol = PROTOCOL) => `${origin(HOSTS.augmentedSteam, protocol)}/app/${encoded(appId)}/v2`,
    }),
    steamStore: Object.freeze({
      host: HOSTS.steamStore,
      origin: ORIGINS.steamStore,
      cartPage: join(ORIGINS.steamStore, "/cart/"),
      cartMethods: Object.freeze({
        get: "/um/AccountCart/GetCart/",
        remove: "/um/AccountCart/RemoveItemFromCart/",
        add: "/um/AccountCart/AddItemsToCart/",
      }),
      app: (appId) => join(ORIGINS.steamStore, `/app/${encoded(appId)}/`),
      sub: (subId) => join(ORIGINS.steamStore, `/sub/${encoded(subId)}/`),
      bundle: (bundleId) => join(ORIGINS.steamStore, `/bundle/${encoded(bundleId)}/`),
      search: join(ORIGINS.steamStore, "/search"),
      searchResults: join(ORIGINS.steamStore, "/search/results"),
      appDetails: (appId, filters = "basic", lang = "english") => `${join(ORIGINS.steamStore, "/api/appdetails")}?appids=${encoded(appId)}&filters=${encoded(filters)}&l=${encoded(lang)}`,
      appDetailsForCountry: (appId, cc, filters = "price_overview", lang = "schinese") => `${join(ORIGINS.steamStore, "/api/appdetails")}?appids=${encoded(appId)}&filters=${encoded(filters)}&l=${encoded(lang)}&cc=${encoded(String(cc || "CN").toUpperCase())}`,
      packageDetailsForCountry: (packageId, cc, lang = "schinese") => `${join(ORIGINS.steamStore, "/api/packagedetails")}?packageids=${encoded(packageId)}&l=${encoded(lang)}&cc=${encoded(String(cc || "CN").toUpperCase())}`,
      dynamicStoreUserdata,
      dynamicStoreUserdataBase: join(ORIGINS.steamStore, "/dynamicstore/userdata/"),
      wishlistQuery: join(ORIGINS.steamStore, "/um/Wishlist/GetWishlistSortedFiltered/"),
      wishlistPage: join(ORIGINS.steamStore, "/wishlist/"),
      wishlistChange: Object.freeze({ add: join(ORIGINS.steamStore, "/api/addtowishlist"), remove: join(ORIGINS.steamStore, "/api/removefromwishlist") }),
      familyManagement: () => join(ORIGINS.steamStore, "/account/familymanagement/?tab=library"),
      familyBrowser: Object.freeze({
        group: join(ORIGINS.steamStore, "/um/FamilyGroups/GetFamilyGroupForUser/"),
        apps: join(ORIGINS.steamStore, "/um/FamilyGroups/GetSharedLibraryApps/"),
        names: join(ORIGINS.steamStore, "/um/Player/GetPlayerLinkDetails/"),
      }),
      accountLicenses: join(ORIGINS.steamStore, "/account/licenses/"),
      purchaseHistory: join(ORIGINS.steamStore, "/account/history/"),
      walletRedeemPage: join(ORIGINS.steamStore, "/account/redeemwalletcode"),
      walletAddFundsPage: join(ORIGINS.steamStore, "/steamaccount/addfunds"),
      walletRedeemSubmit: join(ORIGINS.steamStore, "/account/ajaxredeemwalletcode/"),
    }),
    gmCharts: Object.freeze({
      host: HOSTS.gmCharts,
      origin: ORIGINS.gmCharts,
      chartData: (appId) => join(ORIGINS.gmCharts, `/en/chart-data/${encoded(appId)}`),
    }),
    steamApi: Object.freeze({
      host: HOSTS.steamApi,
      origin: ORIGINS.steamApi,
      currentPlayers: (appId) => join(ORIGINS.steamApi, `/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${encoded(appId)}`),
      playerSummaries: steamIds => join(ORIGINS.steamApi, `/ISteamUser/GetPlayerSummaries/v2/?steamids=${encoded(steamIds.join(","))}`),
      friendList: steamId => join(ORIGINS.steamApi, `/ISteamUser/GetFriendList/v1/?steamid=${encoded(steamId)}&relationship=friend`),
      ownedGames: steamId => join(ORIGINS.steamApi, `/IPlayerService/GetOwnedGames/v1/?steamid=${encoded(steamId)}&include_appinfo=1&include_played_free_games=1&skip_unvetted_apps=0`),
      playerAchievements: (steamId, appId) => join(ORIGINS.steamApi, `/ISteamUserStats/GetPlayerAchievements/v1/?steamid=${encoded(steamId)}&appid=${encoded(appId)}`),
      achievementSchema: appId => join(ORIGINS.steamApi, `/ISteamUserStats/GetSchemaForGame/v2/?appid=${encoded(appId)}`),
      appReviews: input => join(ORIGINS.steamApi, `/IUserReviewsService/GetAppReviews/v1/?input_json=${encoded(JSON.stringify(input))}`),
      appNews: (appId, count) => join(ORIGINS.steamApi, `/ISteamNews/GetNewsForApp/v2/?appid=${encoded(appId)}&count=${encoded(count)}&maxlength=500`),
      playerBadges: steamId => join(ORIGINS.steamApi, `/IPlayerService/GetBadges/v1/?steamid=${encoded(steamId)}`),
      playerLevel: steamId => join(ORIGINS.steamApi, `/IPlayerService/GetSteamLevel/v1/?steamid=${encoded(steamId)}`),
    }),
    steamCommunity: Object.freeze({
      host: HOSTS.steamCommunity,
      origin: ORIGINS.steamCommunity,
      profile: steamId => join(ORIGINS.steamCommunity, `/profiles/${encoded(steamId)}/`),
      badges: (steamId, page) => join(ORIGINS.steamCommunity, `/profiles/${encoded(steamId)}/badges/?l=english&p=${encoded(page)}`),
    }),
    steamCommunityCdn: Object.freeze({
      host: HOSTS.steamCommunityCdn,
      origin: ORIGINS.steamCommunityCdn,
      economyImage: (raw, size = "64fx64f") => join(ORIGINS.steamCommunityCdn, `/economy/image/${String(raw || "").replace(/^\/+/, "")}/${encoded(size)}`),
    }),
    steamSharedCdn: Object.freeze({
      host: HOSTS.steamSharedCdn,
      origin: ORIGINS.steamSharedCdn,
      appCapsule: (appId) => join(ORIGINS.steamSharedCdn, `/store_item_assets/steam/apps/${encoded(appId)}/capsule_sm_120.jpg`),
    }),
  });

  const hosts = Object.freeze({
    ...HOSTS,
    siteApex: HOSTS.site.replace(/^www\./, ""),
    storeProxy: Object.freeze([
      HOSTS.site,
      HOSTS.api,
      HOSTS.subscriptionInfo,
    ]),
  });

  const pages = Object.freeze({
    protocols: Object.freeze({
      lightBoot: Object.freeze(["http:", "https:"]),
    }),
    allowedHosts: Object.freeze([
      HOSTS.steamLoopback,
      HOSTS.steamStore,
      HOSTS.steamCommunity,
    ]),
    excludedUrlParts: Object.freeze([
      "about:blank",
      "chrome-extension://",
      "devtools://",
      `${HOSTS.steamLoopback}/html/notificationtoasts`,
      `${HOSTS.steamLoopback}/html/friendsui`,
    ]),
    steam: Object.freeze({
      host: HOSTS.steamLoopback,
      allowedTitles: Object.freeze(["Steam", "SharedJSContext"]),
      excludedTitles: Object.freeze([
        "Profile Supernav",
        "Community Supernav",
        "Library Supernav",
        "Store Supernav",
        "Account Menu",
        "Notifications Menu",
        "Help Root Menu",
        "Games Root Menu",
        "Friends Root Menu",
        "View Root Menu",
        "Steam Root Menu",
        "Menu",
        "好友列表",
      ]),
      contexts: Object.freeze({
        backend: "SharedJSContext",
        main: "Steam",
        ui: "main-ui",
        downloads: "/library/downloads",
      }),
    }),
    store: Object.freeze({
      host: HOSTS.steamStore,
      checkoutHost: HOSTS.steamCheckout,
      pageTypes: Object.freeze({
        details: Object.freeze(["/app/:appid", "/sub/:subid", "/bundle/:bundleid"]),
        age: Object.freeze(["/agecheck/app/:appid", "/agecheck/sub/:subid", "/agecheck/bundle/:bundleid"]),
        wishlist: Object.freeze(["/wishlist"]),
        search: Object.freeze(["/search"]),
        cart: Object.freeze(["/cart"]),
        history: Object.freeze(["/account/history"]),
        other: Object.freeze(["/"]),
      }),
    }),
    community: Object.freeze({
      host: HOSTS.steamCommunity,
      targetPages: Object.freeze([
        "community-review",
      ]),
    }),
    translate: Object.freeze({
      hostPatterns: Object.freeze([HOSTS.steamCommunity, HOSTS.steamPowered]),
      steamOnly: true,
      browserType: "4",
    }),
    settings: Object.freeze({
      webProtocols: Object.freeze(["http:", "https:", "chrome-extension:"]),
      topFrameOnly: true,
    }),
    onboarding: Object.freeze({
      path: "onboarding/index.html",
      localQuery: page => `?page=${page}&local=1`,
    }),
  });

  // AI 服务表单使用的官方入口。有模型目录的预设单独声明其路径。
  const aiProviders = Object.freeze([
    { id: "deepseek", label: "DeepSeek", base: "https://api.deepseek.com", models: ["deepseek-flash", "deepseek-v4-pro"], list: "/models" },
    { id: "zhipu", label: "智谱 GLM", base: "https://open.bigmodel.cn/api/paas/v4", models: ["glm-4-flash-250414", "glm-4-flashx-250414"] },
    { id: "qwen", label: "通义千问", base: "https://dashscope.aliyuncs.com/compatible-mode/v1", models: ["qwen-flash", "qwen-plus", "qwen3.8-max"] },
    { id: "hunyuan", label: "腾讯混元", base: "https://tokenhub.tencentmaas.com/v1", models: ["hy4-flash", "hy4"], list: "/v1/models" },
    { id: "qianfan", label: "百度千帆", base: "https://qianfan.baidubce.com/v2", models: ["ernie-4.5-turbo-32k"], list: "/v2/models" },
    { id: "mimo", label: "小米 MiMo", base: "https://api.xiaomimimo.com/v1", models: ["mimo-v2.6-pro", "mimo-v2.6-pro-ultraspeed"], temperature: "1", list: "/v1/models", keyMode: "header", keyName: "api-key" },
    { id: "kimi", label: "Kimi", base: "https://api.moonshot.cn/v1", models: ["kimi-k3.1-pro", "kimi-k3"], temperature: "1", list: "/v1/models" },
    { id: "baichuan", label: "百川", base: "https://api.baichuan-ai.com/v1", models: ["Baichuan4-Turbo", "Baichuan4"] },
    { id: "minimax", label: "MiniMax", base: "https://api.minimax.cn/v1", models: ["MiniMax-M3.1-Flash", "MiniMax-M3"] },
    { id: "doubao", label: "字节豆包", base: "https://ark.cn-beijing.volces.com/api/v3", models: ["doubao-seed-2-1-pro-260915"], list: "/api/v3/models" },
    { id: "openai", label: "OpenAI", base: "https://api.openai.com/v1", models: ["gpt-4o-mini"], list: "/v1/models" },
    { id: "grok", label: "Grok", base: "https://api.x.ai/v1", models: ["grok-4.7"], list: "/v1/models" },
    { id: "gemini", label: "Gemini", base: "https://generativelanguage.googleapis.com/v1beta/openai", models: ["gemini-4-hydrogen"], list: "/v1beta/openai/models" },
    { id: "custom", label: "自定义", base: "", models: [] },
  ].map(row => Object.freeze({ ...row, models: Object.freeze(row.models) })));

  const aiSearchProviders = Object.freeze([
    { id: "deepseek", name: "DeepSeek Search", endpoint: "https://api.deepseek.com/v1/tools/search" },
    { id: "bocha", name: "Bocha Web Search", endpoint: "https://api.bochaai.com/v1/web-search" },
    { id: "tavily", name: "Tavily Search", endpoint: "https://api.tavily.com/search" },
    { id: "brave", name: "Brave LLM Context", endpoint: "https://api.search.brave.com/res/v1/llm/context", transientSources: true },
  ].map(Object.freeze));

  const DEFAULT_AI_CHAT_NAME = "蒸汽姬";
  const isAiChatNickname = value => typeof value === "string" && !/[\r\n]/u.test(value);
  // 浏览器定时器使用有符号 32 位毫秒值，超过范围会立即触发
  const aiChatToolTimeout = Object.freeze({
    id: "ai-chat-tool-timeout", default: 90, min: 1, max: Math.floor(0x7fffffff / 1000), step: 1,
    isValid(value) { return Number.isInteger(value) && value >= this.min && value <= this.max; },
    read(value) {
      if (value === undefined) return this.default;
      if (!this.isValid(value)) throw new RangeError("单个 AI 工具超时秒数无效");
      return value;
    },
  });
  const aiChatNickname = Object.freeze({
    id: "ai-chat-nickname",
    storageKey: "st.settings.ai-chat-nickname.value",
    steamAttribute: "data-steam-buff-ai-chat-nickname",
    steamChangedEvent: "st:steam-ai-chat-nickname-changed",
    isValid: isAiChatNickname,
    normalize: value => isAiChatNickname(value) && value.trim() ? value : DEFAULT_AI_CHAT_NAME,
  });

  // 网页翻译设置的语种及 translate.js Edge 服务对应的语言代码
  const translationLanguages = Object.freeze([
    ["chinese_simplified", "简体中文", "zh-CHS"],
    ["chinese_traditional", "繁体中文", "zh-CHT"],
    ["english", "英语", "en"],
    ["japanese", "日语", "ja"],
    ["korean", "韩语", "ko"],
    ["french", "法语", "fr"],
    ["italian", "意大利语", "it"],
    ["deutsch", "德语", "de"],
    ["portuguese", "葡萄牙语", "pt"],
    ["spanish", "西班牙语", "es"],
    ["russian", "俄语", "ru"],
  ].map(Object.freeze));

  root.STConfig = Object.freeze({
    settingSwitch,
    settingOrder,
    translationLanguages,
    aiProviders,
    aiSearchProviders,
    aiSearchKey: "st.settings.ai-search.v1",
    aiOpenRouterBase: "https://openrouter.ai/api/v1",
    aiChatName: DEFAULT_AI_CHAT_NAME,
    aiChatNickname, aiChatToolTimeout,
    // Steam Popup 的拖动区域与隔离页的会话控件必须共享同一组尺寸。
    aiChatWindowLayout: Object.freeze({ titleHeight: 44, brandWidth: 94, controlsWidth: 112, toolSlotWidth: 44, minDragWidth: 44, sessionWidth: 284 }),
    automationConfigKey: "st.settings.workflow.v1",
    nativeAutomation: Object.freeze({
      channel: "steam-buff-automation-v1",
      checkIntervalMs: 60000,
      matchesEvent: (trigger, event) =>
        trigger.event.type === event.type && (event.type !== "installed" || trigger.event.phase === event.phase),
    }),
    aiChatSendShortcutKey: "st.settings.ai-chat-send-shortcut.value",
    aiChatPromptKey: "st.settings.ai-chat-prompt.value",
    hosts,
    urls,
    isApiEnvelope,
    isSiteMedia,
    contentData,
    vendors,
    pages,
    matchers,
    distribution,
    versions,
    updates,
    client,
    diagnosticUrlPolicy,
    origin,
    externalNavigation,
    gameLinks: Object.freeze({
      key: "st.settings.gameLinks",
      bridge: "steam-buff-game-links",
      nameChannel: "steam-buff-game-links-name",
      icons: Object.freeze({ web: "images/ui/game-link-web.svg", qrcode: "images/ui/game-link-qrcode.svg" }),
    }),
    gameLinkTemplates: Object.freeze({
      itad: "https://isthereanydeal.com/steam/app/{APPID}/",
      steamdb: "https://steamdb.info/app/{APPID}/",
      pcgamingwiki: "https://pcgamingwiki.com/api/appid.php?appid={APPID}",
      bilibili: "https://search.bilibili.com/all?keyword={GAME_NAME}",
      baidu: "https://www.baidu.com/s?wd={GAME_NAME}",
      "steam-guides": "https://steamcommunity.com/app/{APPID}/guides/",
      protondb: "https://www.protondb.com/app/{APPID}",
      youtube: "https://www.youtube.com/results?search_query={GAME_NAME}",
    }),
    account: Object.freeze({
      versionKey: "st.account.version",
      stateKey: "st.account.state",
      legacyEnabled: true,
      appCode: "steam-buff",
    }),
    libraryNameMode: Object.freeze({
      key: LIBRARY_NAME_MODE_KEY,
      values: LIBRARY_NAME_MODES,
      read: readLibraryNameMode,
      snapshotChangedEvent: "steam-buff-user-names-changed",
    }),
    effectiveLibraryNameMode,
    friendsListNameMode,
    customNamesAllowed,
    site: (path = "") => join(ORIGINS.site, path),
    api: (path = "") => join(ORIGINS.api, path),
    steamBuff: (path = "") => join(STEAM_BUFF_BASE, path),
    supporter: (path = "") => join(SUPPORTER_BASE, path),
    loginAuth: (path = "") => join(LOGIN_AUTH_BASE, path),
    subscriptionInfo: (path = "") => join(ORIGINS.subscriptionInfo, path),
    nexusSearch,
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
