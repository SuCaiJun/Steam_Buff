/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 扩展内容脚本入口
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const authSession = globalThis.STAuthSession;
  if (!authSession) {
    throw new Error("shared/auth-session.js must load before extension/content.js");
  }
  const userNamesStore = globalThis.STUserNamesSnapshot;
  if (!userNamesStore) {
    throw new Error("shared/user-names-snapshot.js must load before extension/content.js");
  }
  const authApi = globalThis.STAuthClient;
  if (!authApi?.createClient) {
    throw new Error("shared/auth-client.js must load before extension/content.js");
  }
  const { cleanAuth } = authSession;

  const RUN_MARK = "steamBuffContentStarted";
  const RUN_VERSION = "steam-buff-runtime-v88";
  const RUN_PENDING = `${RUN_VERSION}:pending`;
  const EXCLUDED_STEAM_CLEANUP_SCRIPT = "steam/runtime/cleanup-stale.js";
  const SETTINGS_RAIL_LOAD_MARK = "__steamBuffSettingsRailChunk";
  const SETTINGS_RAIL_LOAD_PENDING = `${SETTINGS_RAIL_LOAD_MARK}:pending`;
  const storeLoadState = { chunks: new Set(), files: new Set(), pending: null, notice: null };
  const CONTENT_BUNDLES = Object.freeze({
    steamContentDeps: "steam-content-deps",
    settingsRail: "settings-rail",
    storeRuntime: "store-runtime",
    communityTitleName: "community-title-name",
    helpTitleName: "help-title-name",
    pageTitleEditor: "page-title-editor",
  });
  const STEAM_TITLE_WAIT_MS = 100;
  const STEAM_TITLE_WAIT_MAX = 80;
  const STEAM_TITLE_WAIT_TRIES = "__steamBuffTitleWaitTries";
  const STEAM_SCOPE_WAIT_TRIES = "__steamBuffScopeWaitTries";
  const STEAM_SCOPE_WAIT_MAX = 80;
  const STEAM_CONTENT_DEPS_LOAD_MARK = "__steamBuffSteamContentDepsLoad";
  const STEAM_CONTENT_DEPS_PENDING = `${STEAM_CONTENT_DEPS_LOAD_MARK}:pending`;

  function shouldInject() {
    return globalThis.STPageContext?.shouldInject?.() === true;
  }

  function shouldLightBoot() {
    return globalThis.STPageContext?.shouldLightBoot?.() === true;
  }

  function shouldCleanupExcludedSteamRuntime() {
    return globalThis.STPageContext?.isSteamCleanupTarget?.() === true;
  }

  async function cleanupExcludedSteamRuntime() {
    if (!shouldCleanupExcludedSteamRuntime()) {
      return;
    }
    try {
      await globalThis.STInject.inject([EXCLUDED_STEAM_CLEANUP_SCRIPT]);
    } catch (error) {
      // 排除页不能再注入界面，失败状态留给当前运行时诊断
      return globalThis.STErrorBoundary.capture(error, {
        domain: "extension", feature: "content", event: "excluded-steam-cleanup-failed",
        phase: "cleanup", message: "已排除的 Steam 窗口未能清理旧运行时",
      });
    }
  }

  const LOG_EVENT = "STEAM_BUFF_LOG_EVENT";
  const NEWS_TRANSLATE_CONFIG_REQ = "STEAM_BUFF_NEWS_TRANSLATE_CONFIG_REQUEST";
  const NEWS_TRANSLATE_CONFIG_RES = "STEAM_BUFF_NEWS_TRANSLATE_CONFIG_RESPONSE";
  const NEWS_TRANSLATE_TEXT_REQ = "STEAM_BUFF_NEWS_TRANSLATE_TEXT_REQUEST";
  const NEWS_TRANSLATE_TEXT_RES = "STEAM_BUFF_NEWS_TRANSLATE_TEXT_RESPONSE";
  const NEWS_TRANSLATE_BRIDGE_MARK = "__steamBuffNewsTranslateBridge";
  const NEWS_TRANSLATE_BRIDGE_HANDLER_MARK = "__steamBuffNewsTranslateBridgeHandler";
  const NEWS_TRANSLATE_BRIDGE_HANDLER_REF = "__steamBuffNewsTranslateBridgeHandlerRef";
  const SETTINGS_ATTR = "steamBuffSettings";
  const RUNTIME_SESSION_ATTR = "steamBuffRuntimeSessionId";
  const RUNTIME_OPERATION_ATTR = "steamBuffRuntimeOperationId";
  const RUNTIME_READY_ATTR = "steamBuffRuntimeReady";
  const RUNTIME_READY_OPERATION_ATTR = "steamBuffRuntimeReadyOperationId";
  const STEAM_FEATURES_DISABLED_MESSAGE = "__steam_buff_features_disabled";
  const NEWS_TRANSLATE_ATTR = "steamBuffNewsTranslate";
  const LOCALE_ATTR = "steamBuffUiLocale";
  const SORT_TITLE_ID = "library-sort-title";
  const NAME_ID = "library-custom-name";
  const INDEPENDENT_NAME_ID = "library-independent-name";
  const DLC_NAME_ID = "library-dlc-names";
  const FRIENDS_NAME_ID = "friends-list-custom-name";
  const NATIVE_CUSTOM_SORT_EVENTS_ID = "native-custom-sort-events";
  const NEWS_TRANSLATE_ID = "steam-news-translate";
  const ORIGINAL_NAME_SEARCH_ID = "library-sort-title-original-search";
  const CHROMIUM_WINDOW_OPEN = "CHROMIUM_WINDOW_OPEN";
  const SETTINGS_CENTER_PAGE = "settings/center.html";
  const CFG = globalThis.STConfig;
  const MATCH = CFG.matchers;
  const AUTH_REFRESH = CFG.loginAuth("/auth/refresh");
  const API_GET = "cloud";
  const NAME_REQ_ATTR = "data-steam-buff-name-request";
  const NAME_RES_ATTR = "data-steam-buff-name-response";
  const PLAYER_STATS_ID = "player-stats";
  const STEAM_PLAYER_STATS_ID = "steam-player-stats";
  const STEAM_GAME_LINKS_ID = "steam-game-links";
  const SOUNDTRACK_STORE_ID = "steam-soundtrack-store";
  const THIRD_PARTY_SERVICES_ID = "third-party-services";
  const PLAYER_STATS_REQ_ATTRS = Object.freeze({
    gmcharts: "data-steam-buff-player-stats-request-gmcharts",
    "steam-current": "data-steam-buff-player-stats-request-steam-current",
    "augmented-peak": "data-steam-buff-player-stats-request-augmented-peak",
  });
  const PLAYER_STATS_RES_ATTRS = Object.freeze({
    gmcharts: "data-steam-buff-player-stats-response-gmcharts",
    "steam-current": "data-steam-buff-player-stats-response-steam-current",
    "augmented-peak": "data-steam-buff-player-stats-response-augmented-peak",
  });
  const SETTINGS_PREFIX = "st.settings.";
  const SETTINGS_SUFFIX = ".enabled";
  const TRANS_PREFIX = `${SETTINGS_PREFIX}translate.`;
  const AI_PREFIX = `${SETTINGS_PREFIX}ai.`;
  const UI_LOCALE_KEY = "SETTING_UI_LOCALE";
  const AUTH_KEY = "steam_buff_auth";
  const MEMBERSHIP_KEY = "steam_buff_membership";
  // 值按 userId 分槽，退出登录不删除
  const USER_NAMES_KEY = "st.userNames.snapshot";
  const USER_NAMES_COMMIT = "USER_NAMES_COMMIT";
  const USER_NAMES_ATTR = "steamBuffUserNames";
  const USER_NAMES_SEARCH_ATTR = "steamBuffUserNameSearch";
  const USER_NAMES_HOLD_ATTR = "data-steam-buff-user-names-sync-hold";
  const USER_NAMES_ACCESS_ATTR = "data-steam-buff-user-names-access-revision";
  const USER_NAMES_REQ_ATTR = "data-steam-buff-user-names-request";
  const USER_NAMES_EDIT_ATTR = "data-steam-buff-user-names-edit";
  const USER_NAMES_RES_ATTR = "data-steam-buff-user-names-response";
  const USER_NAMES_PROGRESS_ATTR = "data-steam-buff-user-names-reference-progress";
  const USER_NAMES_SYNC_STATUS_EVENT = "steam-buff-user-name-sync-status";
  const API_NAME_REFERENCE = "store";
  const API_FREE_NAME_REFERENCE = "community";
  const AI_SERVICE = "steam-buff.ai";
  const NEWS_AI_MODE = "steam-news-popup";
  const NEWS_AI_CHUNK_CHARS = 1600;
  const NEWS_AI_HARD_CHUNK_CHARS = 1800;
  const NEWS_AI_TIMEOUT_MS = 120_000;
  const NAME_MODE_ID = CFG.libraryNameMode.key;
  const DOWNLOAD_ENHANCEMENT = "download-manager-enhancement";
  const DOWNLOAD_SHUTDOWN = "download-auto-shutdown";
  const STEAM_CHAT_SETTINGS = ["ai-chat-main", "ai-chat-friends"];
  const STEAM_SETTING_DEFAULTS = Object.freeze({
    [SORT_TITLE_ID]: true,
    [ORIGINAL_NAME_SEARCH_ID]: false,
    "library-group-labels": true,
    "library-group-labels-grouped-mode": false,
    "library-group-labels-hide-collection-tags": true,
    [DOWNLOAD_SHUTDOWN]: true,
    "download-batch-actions": true,
    [DOWNLOAD_ENHANCEMENT]: true,
    [NEWS_TRANSLATE_ID]: true,
    "steam-achievement-translate": true,
    "message-center-navigation": false,
    "ai-chat-main": true,
    "ai-chat-friends": true,
    [STEAM_PLAYER_STATS_ID]: true,
    [STEAM_GAME_LINKS_ID]: true,
    [SOUNDTRACK_STORE_ID]: true,
    [THIRD_PARTY_SERVICES_ID]: false,
    [NAME_MODE_ID]: CFG.libraryNameMode.values.STEAM_SORT,
  });
  const STEAM_SETTING_IDS = Object.freeze([
    SORT_TITLE_ID,
    ORIGINAL_NAME_SEARCH_ID,
    "library-group-labels",
    "library-group-labels-grouped-mode",
    "library-group-labels-hide-collection-tags",
    DOWNLOAD_SHUTDOWN,
    "download-batch-actions",
    DOWNLOAD_ENHANCEMENT,
    NEWS_TRANSLATE_ID,
    STEAM_PLAYER_STATS_ID,
    "steam-achievement-translate",
    "message-center-navigation",
    ...STEAM_CHAT_SETTINGS,
    STEAM_GAME_LINKS_ID,
    SOUNDTRACK_STORE_ID,
    THIRD_PARTY_SERVICES_ID,
    NAME_MODE_ID,
  ]);
  const STEAM_FEATURE_IDS = Object.freeze([
    SORT_TITLE_ID,
    NAME_ID,
    NATIVE_CUSTOM_SORT_EVENTS_ID,
    INDEPENDENT_NAME_ID,
    DLC_NAME_ID,
    FRIENDS_NAME_ID,
    DOWNLOAD_SHUTDOWN,
    "download-batch-actions",
    DOWNLOAD_ENHANCEMENT,
    NEWS_TRANSLATE_ID,
    PLAYER_STATS_ID,
    "steam-achievement-translate",
    "game-links",
    SOUNDTRACK_STORE_ID,
    ...STEAM_CHAT_SETTINGS,
  ]);
  const STEAM_FEATURE_SETTING_IDS = Object.freeze({
    [SORT_TITLE_ID]: SORT_TITLE_ID,
    [NAME_ID]: SORT_TITLE_ID,
    [NATIVE_CUSTOM_SORT_EVENTS_ID]: SORT_TITLE_ID,
    [DOWNLOAD_SHUTDOWN]: DOWNLOAD_SHUTDOWN,
    "download-batch-actions": "download-batch-actions",
    [DOWNLOAD_ENHANCEMENT]: DOWNLOAD_ENHANCEMENT,
    [NEWS_TRANSLATE_ID]: NEWS_TRANSLATE_ID,
    "steam-achievement-translate": "steam-achievement-translate",
    [PLAYER_STATS_ID]: STEAM_PLAYER_STATS_ID,
    "game-links": STEAM_GAME_LINKS_ID,
    [SOUNDTRACK_STORE_ID]: SOUNDTRACK_STORE_ID,
    "ai-chat-main": "ai-chat-main",
    "ai-chat-friends": "ai-chat-friends",
  });
  const SEEN_NAME_MAX = 200;
  const BOOT_MS = 250;
  const BOOT_MAX = 480;
  // 依赖未就绪可等待较久；完整资源包注入失败只做少量、低频重试，避免反复全量注入
  const RUNTIME_INJECT_RETRY_DELAYS = Object.freeze([1000, 3000]);
  const RUNTIME_INJECT_MAX_ATTEMPTS = RUNTIME_INJECT_RETRY_DELAYS.length + 1;
  const TRANSLATE_DEFAULTS = Object.freeze({
    page: false,
    selection: true,
    selectionTrigger: "direct",
    selectionAction: "click",
    selectionClose: "auto",
    selectionService: "follow",
    newsPopup: true,
    newsPopupService: "follow",
    local: "chinese_simplified",
    to: "chinese_simplified",
    service: "client.edge",
    aiPerformance: true,
    aiTarget: "target",
    force: false,
    select: false,
    style: "dashedLine",
    hover: true,
  });
  let settingsCache = null;
  let settingsRead = 0;
  let steamSettingsSnapshot = null;
  let watchSettings = false;
  let watchNames = false;
  let watchUserNames = false;
  let userNamesSyncTask = null;
  let watchLogs = false;
  let watchNewsTranslate = false;
  let bootTries = 0;
  const seenNameReqs = new Map();
  const seenLogs = new Set();
  let steamRuntimeOperationId = "";
  let steamRuntimeInjectStartedAt = 0;
  let steamRuntimeInjectAttempt = 0;
  let steamRuntimeInjectRetryTimer = 0;
  let steamRuntimeLastInjectFailurePhase = "";

  function log(entry) {
    globalThis.STLogger?.append?.(entry);
  }

  function pageMeta(extra = {}) {
    const ctx = globalThis.STPageContext?.snapshot?.() || {};
    return {
      host: ctx.host || location.hostname,
      path: ctx.path || location.pathname,
      topFrame: ctx.topFrame ?? (window.top === window),
      page: ctx.page || "",
      pageType: ctx.pageType || "",
      ...extra,
    };
  }

  function steamRuntimeLogTarget() {
    const ctx = globalThis.STPageContext?.snapshot?.() || {};
    if (ctx.domain !== "steam") {
      return isSteamContentTarget();
    }
    if (ctx.title === "SharedJSContext" || ctx.title === "Steam") {
      return true;
    }
    return ctx.steam?.aboutMain === true ||
      String(ctx.href || "").includes("IN_STEAMUI_SHARED_CONTEXT=true");
  }

  function steamRuntimeLogOnce(key, entry) {
    if (!steamRuntimeLogTarget()) {
      return;
    }
    logOnce(key, entry);
  }

  function logOnce(key, entry) {
    if (seenLogs.has(key)) {
      return;
    }
    seenLogs.add(key);
    log(entry);
  }

  function beginSteamRuntimeInjection() {
    if (steamRuntimeInjectRetryTimer) {
      window.clearTimeout(steamRuntimeInjectRetryTimer);
      steamRuntimeInjectRetryTimer = 0;
    }
    if (steamRuntimeInjectAttempt === 0) {
      steamRuntimeOperationId = globalThis.STLoggerFactory.createOperationId();
      steamRuntimeInjectStartedAt = Date.now();
    }
    steamRuntimeInjectAttempt += 1;
    const el = root();
    if (el) {
      clearPageRuntimeReady();
      el.dataset[RUNTIME_SESSION_ATTR] = globalThis.STLogger.sessionId;
      el.dataset[RUNTIME_OPERATION_ATTR] = steamRuntimeOperationId;
    }
    return {
      operationId: steamRuntimeOperationId,
      attempt: steamRuntimeInjectAttempt,
    };
  }

  function scheduleRuntimeInjectionRetry(attempt) {
    const delay = RUNTIME_INJECT_RETRY_DELAYS[attempt - 1];
    if (!Number.isFinite(delay) || steamRuntimeInjectRetryTimer) {
      return null;
    }
    steamRuntimeInjectRetryTimer = window.setTimeout(() => {
      steamRuntimeInjectRetryTimer = 0;
      run();
    }, delay);
    return delay;
  }

  function runtimeInjectionRetryMeta(attempt) {
    return attempt > 1
      ? { retry: { attempt, maxAttempts: RUNTIME_INJECT_MAX_ATTEMPTS } }
      : {};
  }

  function steamRuntimeInjectionMeta(extra = {}) {
    return pageMeta({
      loadStrategy: "sequential-web-accessible-scripts",
      resourceGroup: "steamloopback-host-runtime",
      runtimeVersion: RUN_VERSION,
      ...extra,
    });
  }

  function root() {
    return document.documentElement || document.head;
  }

  function pageRuntimeReady(operationId = "") {
    const el = root();
    const data = el?.dataset;
    if (data?.[RUNTIME_READY_ATTR] !== RUN_VERSION) {
      return false;
    }
    return !operationId || data[RUNTIME_READY_OPERATION_ATTR] === operationId;
  }

  function clearPageRuntimeReady(operationId = "") {
    const el = root();
    const data = el?.dataset;
    if (!data || (operationId && data[RUNTIME_READY_OPERATION_ATTR] !== operationId)) {
      return;
    }
    data[RUNTIME_READY_ATTR] = "";
    data[RUNTIME_READY_OPERATION_ATTR] = "";
  }

  function isSteamContentTarget() {
    const ctx = globalThis.STPageContext?.snapshot?.() || {};
    if (ctx.domain === "steam") {
      return true;
    }
    if (MATCH?.isSteamLoopbackHost?.(location.hostname) === true) {
      return true;
    }
    const currentTitle = String(document.title || "");
    return currentTitle === "Steam" ||
      currentTitle === "SharedJSContext" ||
      String(location.href || "").includes("IN_STEAMUI_SHARED_CONTEXT=true");
  }

  function steamContentDepsReady() {
    return !!globalThis.STGuard?.ready &&
      typeof globalThis.STGuard.ok === "function" &&
      typeof globalThis.STGuard.lock === "function" &&
      typeof globalThis.STInject?.inject === "function" &&
      !!globalThis.STLogger?.ready &&
      typeof globalThis.STLoggerFactory?.createLogger === "function" &&
      typeof globalThis.STErrorBoundary?.capture === "function" &&
      !!globalThis.STI18n &&
      typeof globalThis.STPageContext?.snapshot === "function" &&
      !!globalThis.STMessageBus?.ready &&
      typeof globalThis.STMessageBus?.request === "function" &&
      typeof globalThis.STSettingsBus?.loadSettingsSnapshot === "function" &&
      (document.title !== "SharedJSContext" || (typeof globalThis.STAutomationBridge?.start === "function" &&
        typeof globalThis.STReviewRegex?.createSession === "function"));
  }

  function readySteamDeps() {
    return steamContentDepsReady();
  }



  function injectContentBundle(bundle, meta = {}, options = {}) {
    const id = String(bundle || "").trim();
    if (!id) {
      return Promise.resolve({ success: true });
    }
    if (globalThis.STMessageBus?.ready && globalThis.STMessageBus?.request) {
      return globalThis.STMessageBus.request({
        type: "CONTENT_FILES_INJECT",
        bundle: id,
        meta,
      }, {
        timeoutMs: 12_000,
        dedupeKey: `CONTENT_FILES_INJECT:${id}:${JSON.stringify(meta || {})}`,
        expectSuccess: options.expectSuccess !== false,
      });
    }
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage({
          type: "CONTENT_FILES_INJECT",
          bundle: id,
          meta,
        }, (response) => {
          const err = chrome.runtime.lastError;
          if (err) {
            reject(new Error(err.message || "内容脚本按需注入请求失败"));
            return;
          }
          if (!response?.success && options.expectSuccess !== false) {
            reject(new Error(response?.error || "内容脚本按需注入失败"));
            return;
          }
          resolve(response);
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  function ensureSteamContentDeps() {
    if (steamContentDepsReady()) {
      globalThis[STEAM_CONTENT_DEPS_LOAD_MARK] = "ready";
      return Promise.resolve(true);
    }
    if (globalThis[STEAM_CONTENT_DEPS_LOAD_MARK] === STEAM_CONTENT_DEPS_PENDING) {
      return Promise.resolve(false);
    }
    globalThis[STEAM_CONTENT_DEPS_LOAD_MARK] = STEAM_CONTENT_DEPS_PENDING;
    return injectContentBundle(CONTENT_BUNDLES.steamContentDeps)
      .then(() => {
        const ready = steamContentDepsReady();
        globalThis[STEAM_CONTENT_DEPS_LOAD_MARK] = ready ? "ready" : "";
        return ready;
      })
      .catch((error) => {
        globalThis[STEAM_CONTENT_DEPS_LOAD_MARK] = "";
        log({
          level: "error",
          domain: "steam",
          feature: "steam-runtime",
          event: "steam-content-deps-recover-failed",
          message: "Steam 内容脚本依赖补注入失败",
          error,
          meta: pageMeta({ bootTries }),
        });
        return false;
      });
  }

  function waitSteamContentDeps() {
    globalThis[RUN_MARK] = RUN_PENDING;
    steamRuntimeLogOnce("steam-content-deps-recover-start", {
      level: "info",
      domain: "steam",
      feature: "steam-runtime",
      event: "steam-content-deps-recover-start",
      message: "Steam 内容脚本依赖缺失，开始补注入",
      meta: pageMeta({ bootTries }),
    });
    ensureSteamContentDeps()
      .then((ready) => {
        if (!ready) {
          if (!retryRun()) {
            globalThis[RUN_MARK] = "";
          }
          return;
        }
        globalThis[RUN_MARK] = "";
        run();
      })
      .catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "wait-steam-content-deps-failed", message: "加载客户端依赖失败", level: "error", phase: "waitSteamContentDeps" });
        if (!retryRun()) {
          globalThis[RUN_MARK] = "";
        }
      });
  }

  function activateLightRuntime(domain, meta) {
    const rt = globalThis.STRuntime.get({ id: "steam-buff-page-runtime" });
    rt.registerAdapter({
      id: domain,
      domain,
      publicApi: domain === "settings" ? "window.STSettings" : "window.STStore",
      registry: "extension/content.js",
      loadStrategy: meta.loadStrategy,
      meta: { entry: "extension/content.js", ...meta },
    });
    if (domain === "settings") {
      const page = globalThis.STPageContext;
      page.setUserActions([...page.getUserActions(), "settings-open"]);
    }
  }

  async function loadSettingsRail(reason = "light-boot") {
    if (globalThis[SETTINGS_RAIL_LOAD_MARK] === "ready") {
      return true;
    }
    if (globalThis[SETTINGS_RAIL_LOAD_MARK] === SETTINGS_RAIL_LOAD_PENDING) {
      return false;
    }
    if (globalThis.STPageContext?.settingsPage?.() !== "settings-web") {
      return false;
    }
    globalThis[SETTINGS_RAIL_LOAD_MARK] = SETTINGS_RAIL_LOAD_PENDING;
    try {
      await injectContentBundle(CONTENT_BUNDLES.settingsRail);
      globalThis.STAIChatLauncher.watchWeb(globalThis.STRuntime.get({ id: "steam-buff-page-runtime" }));
      activateLightRuntime("settings", {
        reason,
        loadStrategy: "content-script-floating-rail",
      });
      globalThis[SETTINGS_RAIL_LOAD_MARK] = "ready";
      return true;
    } catch (error) {
      globalThis[SETTINGS_RAIL_LOAD_MARK] = "";
      log({
        level: "error",
        domain: "settings",
        feature: "floating-rail",
        event: "settings-rail-inject-failed",
        message: "设置中心轻量悬浮入口加载失败",
        error,
        meta: pageMeta({ reason }),
      });
      throw error;
    }
  }

  function runLightBoot() {
    if (!shouldLightBoot()) {
      return;
    }
    watchPageLog();
    void loadSettingsRail("light-boot").catch(error => {
      showLoadFailure(error, globalThis.STI18n.text("settings.center.openFailed", "无法打开设置中心。"), "SETTINGS_RAIL_LOAD_FAILED");
    });
    const domain = globalThis.STPageContext?.snapshot?.().domain;
    if (window === window.top && (MATCH.isSteamStoreHost(location.hostname) || MATCH.isSteamCommunityHost(location.hostname))) {
      watchNewsArticles(domain);
    }
    if (domain === "store") {
      const store = globalThis.STStore = globalThis.STStore || {};
      // 大屏愿望单没有 client 类。仅申请大屏分包，实际挂载由两侧共用的客户端识别判断
      if (window === window.top && document.documentElement?.classList?.contains("GamepadMode"))
        store.gamepadAction = crypto.randomUUID();
      store.loadChunk = loadStoreRuntime;
      store.showLoadFailure = showStoreLoadFailure;
      store.clearLoadFailure = clearStoreLoadFailure;
      loadStoreRuntime().catch(showStoreLoadFailure);
    } else if (domain === "community") {
      const page = MATCH.communityTitlePage(location.href);
      if (page && (page.section !== "guide-detail" || globalThis.STPageContext.communityGuideTitle())) {
        void loadPageTitleName(CONTENT_BUNDLES.communityTitleName, () => globalThis.STCommunityTitleName, "community", "title-custom-name");
      }
    } else if (MATCH.helpWizardPage(location.href) && document.getElementById("wizard_contents")) {
      void loadPageTitleName(CONTENT_BUNDLES.helpTitleName, () => globalThis.STHelpTitleName, "web", "help-title-custom-name");
    }
  }

  async function loadPageTitleName(bundle, getFeature, domain, feature) {
    try {
      await injectContentBundle(bundle);
      getFeature().start(nameAuthClient, loadPageTitleEditor);
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, {
        domain, feature, event: `${bundle}-start-failed`,
        message: "网页游戏自定义名称启动失败", level: "error", phase: "start",
      });
    }
  }

  async function loadPageTitleEditor() {
    if (!globalThis.STGameInfoEditor) await injectContentBundle(CONTENT_BUNDLES.pageTitleEditor);
    return globalThis.STGameInfoEditor;
  }

  function storePageType() {
    const type = globalThis.STPageContext?.storePageType?.() || "other";
    // 专区沿用普通商店页的功能，名称分包单独记账，避免站内跳转漏载
    return type === "other" && globalThis.STConfig.matchers.storeDlcAppId(location.pathname) ? "dlc" : type;
  }

  function showStoreLoadFailure(error) {
    const title = globalThis.STI18n.text("store.runtime.startFailed", "Steam Buff 商店功能加载失败");
    storeLoadState.notice = showLoadFailure(error, title, "STORE_RUNTIME_START_FAILED", storeLoadState.notice);
  }

  function showLoadFailure(error, title, failureCode, notice) {
    const code = error?.code || failureCode;
    if (!notice) {
      notice = document.createElement("details");
      const summary = document.createElement("summary");
      const message = document.createElement("p");
      summary.textContent = title;
      message.setAttribute("role", "alert");
      message.style.whiteSpace = "pre-line";
      notice.open = true;
      notice.append(summary, message);
      document.body.prepend(notice);
    }
    notice.dataset.code = code;
    const detail = globalThis.STLoggerSchema.redactText(error?.message ?? error);
    const text = `${detail} (${code})`;
    if (notice.lastElementChild.textContent !== text) notice.lastElementChild.textContent = text;
    return notice;
  }

  function clearStoreLoadFailure(code) {
    if (!storeLoadState.notice || (code && storeLoadState.notice.dataset.code !== code)) return;
    storeLoadState.notice.remove();
    storeLoadState.notice = null;
  }

  function loadStoreRuntime() {
    const ctx = globalThis.STPageContext?.snapshot?.() || {};
    if (ctx.domain !== "store") {
      return Promise.resolve(false);
    }
    if (storeLoadState.pending) return storeLoadState.pending;
    // 成功文件逐个确认；等待中的导航完成后继续补最新页面，不重放基础模块。
    storeLoadState.pending = (async () => {
      let type;
      do {
        type = storePageType();
        if (storeLoadState.chunks.has(type)) break;
        const response = await injectContentBundle(CONTENT_BUNDLES.storeRuntime, {
          pageType: type, incremental: true, loadedFiles: Array.from(storeLoadState.files),
          ...(globalThis.STStore.gamepadAction && { gamepad: globalThis.STStore.gamepadAction }),
        }, { expectSuccess: false });
        if (!Array.isArray(response?.files)) throw new TypeError("商店分包注入响应缺少 files");
        for (const file of response.files) storeLoadState.files.add(file);
        if (response.success !== true) throw new Error(response.error || "商店分包注入失败");
        storeLoadState.chunks.add(type);
      } while (type !== storePageType());
      activateLightRuntime("store", { pageType: type, loadStrategy: "runtime-page-chunk" });
      clearStoreLoadFailure("STORE_CHUNK_LOAD_FAILED");
      return true;
    })().catch(error => {
      error.code = "STORE_CHUNK_LOAD_FAILED";
      globalThis.STLoggerFactory.reportError(error, {
        domain: "store", feature: "store-loader", event: "store-runtime-inject-failed",
        message: "商店页运行时按需加载失败", level: "error",
        meta: pageMeta({ pageType: storePageType() }),
      });
      showStoreLoadFailure(error);
      throw error;
    }).finally(() => {
      storeLoadState.pending = null;
    });
    return storeLoadState.pending;
  }

  // Steam CEF 常先进入 about:blank 或脚本半就绪状态；依赖未齐时必须继续排队重试，不能直接终止注入链路
  function retryRun() {
    if (bootTries >= BOOT_MAX) {
      return false;
    }
    bootTries += 1;
    window.setTimeout(run, BOOT_MS);
    return true;
  }

  function settingKey(id) {
    if (id === THIRD_PARTY_SERVICES_ID) {
      return `${SETTINGS_PREFIX}thirdPartyServices.enabled`;
    }
    if (id === NAME_MODE_ID) {
      return `${SETTINGS_PREFIX}${id}.value`;
    }
    return `${SETTINGS_PREFIX}${id}${SETTINGS_SUFFIX}`;
  }

  function decodeSteamSetting(id, value) {
    const def = STEAM_SETTING_DEFAULTS[id];
    if (id === NAME_MODE_ID) return CFG.libraryNameMode.read(value, def);
    return CFG.settingSwitch(id, value, def);
  }

  function customNamesAllowedFrom(membership) {
    if (typeof membership?.permissions?.customNames === "boolean") return membership.permissions.customNames;
    return globalThis.STConfig.customNamesAllowed(membership);
  }

  function transKey(id) {
    return `${TRANS_PREFIX}${id}`;
  }

  function aiKey(id) {
    return `${AI_PREFIX}${id}`;
  }

  function storageGet(keys) {
    if (globalThis.STSettingsBus?.rawGet) {
      return globalThis.STSettingsBus.rawGet(keys, {
        owner: "extension:content",
        reason: "content-read",
        strict: true,
      });
    }
    return new Promise((resolve, reject) => {
      chrome.storage.local.get(keys, (rt) => {
        if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
        else if (!rt || typeof rt !== "object" || Array.isArray(rt)) reject(new TypeError("本地设置读取结果无效"));
        else resolve(rt);
      });
    });
  }

  function storageSet(data, diagnostics = {}) {
    if (globalThis.STSettingsBus?.rawSet) {
      return globalThis.STSettingsBus.rawSet(data, {
        operationId: String(diagnostics?.operationId || ""),
        owner: "extension:content",
        reason: "content-write",
      });
    }
    return new Promise((resolve) => {
      try {
        chrome.storage.local.set(data, () => {
          resolve(!chrome.runtime.lastError);
        });
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "storage-set-failed", message: "扩展后台或桥接处理失败", level: "error", phase: "storageSet" });
        resolve(false);
      }
    });
  }

  function storageRemove(keys, diagnostics = {}) {
    if (globalThis.STSettingsBus?.rawRemove) {
      return globalThis.STSettingsBus.rawRemove(keys, {
        operationId: String(diagnostics?.operationId || ""),
        owner: "extension:content",
        reason: "content-remove",
      });
    }
    return new Promise((resolve) => {
      try {
        chrome.storage.local.remove(keys, () => {
          resolve(!chrome.runtime.lastError);
        });
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "storage-remove-failed", message: "扩展后台或桥接处理失败", level: "warn", phase: "storageRemove" });
        resolve(false);
      }
    });
  }

  async function loadSettings(force = false) {
    if (settingsCache && !force) {
      return settingsCache;
    }

    const read = ++settingsRead;
    let out = { ...STEAM_SETTING_DEFAULTS };
    if (globalThis.STSettingsBus?.loadSettingsSnapshot) {
      out = await globalThis.STSettingsBus.loadSettingsSnapshot({
        owner: "extension:content",
        ids: STEAM_SETTING_IDS,
        defaults: out,
        keyBuilder: settingKey,
        force,
        ttlMs: 30_000,
        reason: "content-settings-load",
      });
    } else {
      const rt = await storageGet(STEAM_SETTING_IDS.map(settingKey));
      for (const id of STEAM_SETTING_IDS) {
        out[id] = decodeSteamSetting(id, rt[settingKey(id)]);
      }
    }
    if (read === settingsRead) settingsCache = out;
    return out;
  }

  async function loadMembership() {
    const rt = await storageGet([MEMBERSHIP_KEY]);
    const raw = rt[MEMBERSHIP_KEY];
    return raw && typeof raw === "object" ? raw : {};
  }

  async function enabled(id) {
    const settings = await loadSettings();
    return settings[id] !== false;
  }

  async function nameAllowed() {
    const [on, membership] = await Promise.all([enabled(SORT_TITLE_ID), loadMembership()]);
    return { enabled: on, allowed: namePermissions(membership)?.cloudNameFetch };
  }

  function aiConcurrency(value) {
    const num = Number.parseInt(value, 10);
    if (!Number.isFinite(num)) {
      return 10;
    }
    return Math.min(10, Math.max(1, num));
  }

  async function loadTranslateConfig() {
    const transIds = Object.keys(TRANSLATE_DEFAULTS);
    const rt = await storageGet([
      settingKey("translate"), settingKey(NEWS_TRANSLATE_ID), ...transIds.map(transKey), aiKey("enabled"), aiKey("aiConcurrency"), transKey("aiConcurrency"),
    ]);
    const out = {
      enabled: CFG.settingSwitch("translate", rt[settingKey("translate")], false),
      newsFeature: decodeSteamSetting(NEWS_TRANSLATE_ID, rt[settingKey(NEWS_TRANSLATE_ID)]),
      ai: {
        enabled: CFG.settingSwitch(aiKey("enabled"), rt[aiKey("enabled")], false),
        aiConcurrency: aiConcurrency(rt[aiKey("aiConcurrency")] ?? rt[transKey("aiConcurrency")]),
      },
    };

    for (const id of transIds) {
      const def = TRANSLATE_DEFAULTS[id];
      const value = rt[transKey(id)];
      if (typeof def === "boolean") {
        out[id] = CFG.settingSwitch(transKey(id), value, def);
      } else if (typeof def === "number") {
        const num = Number(value);
        out[id] = Number.isFinite(num) ? num : def;
      } else {
        out[id] = typeof value === "string" && (id !== "local" || value.trim())
          ? value
          : def;
      }
    }

    if (out.service === AI_SERVICE) {
      out.select = false;
    }

    return out;
  }

  function newsTranslateOn(featureOn, conf) {
    return featureOn !== false && conf?.enabled === true && conf.newsPopup !== false;
  }

  function resolvedNewsService(conf = {}) {
    const service = String(conf.newsPopupService || "follow");
    return service === "follow" ? String(conf.service || "client.edge") : service;
  }

  function safeRid(value) {
    return String(value || "").slice(0, 80);
  }

  function postNews(type, data = {}) {
    try {
      window.postMessage({
        type,
        source: "steam-buff-content",
        ...data,
      }, window.location.origin);
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "post-news-failed", message: "发送新闻消息失败", level: "warn", phase: "postNews" });
    }
  }

  function newsTranslatePublicConfig(featureOn, conf) {
    const enabledNow = newsTranslateOn(featureOn, conf);
    return {
      enabled: enabledNow,
      featureEnabled: featureOn !== false,
      translateEnabled: conf?.enabled === true,
      newsPopup: conf?.newsPopup !== false,
      selection: conf?.selection !== false,
      selectionTrigger: String(conf?.selectionTrigger || "direct"),
      selectionAction: String(conf?.selectionAction || "click"),
      selectionClose: String(conf?.selectionClose || "auto"),
      service: String(conf?.newsPopupService || "follow"),
      resolvedService: resolvedNewsService(conf),
      aiConcurrency: aiConcurrency(conf?.ai?.aiConcurrency),
      to: String(conf?.to || "chinese_simplified"),
    };
  }

  function writeNewsTranslateDataset(config) {
    const el = root();
    if (!el?.dataset) {
      return;
    }
    try {
      el.dataset[NEWS_TRANSLATE_ATTR] = JSON.stringify(config || { enabled: false });
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "write-news-translate-dataset-failed", message: "传递新闻翻译配置失败", level: "error", phase: "writeNewsTranslateDataset" });
      el.dataset[NEWS_TRANSLATE_ATTR] = "{\"enabled\":false}";
    }
  }

  function readNewsTranslateDataset() {
    try {
      const data = JSON.parse(String(root()?.dataset?.[NEWS_TRANSLATE_ATTR] || ""));
      return data && typeof data === "object" ? data : null;
    } catch {
      return null;
    }
  }

  async function writeNewsTranslateSettings(featureOn = null) {
    if (globalThis.STPageContext?.snapshot?.().domain !== "steam") {
      return null;
    }
    watchNewsTranslateBridge();
    const enabledFeature = featureOn == null ? await enabled(NEWS_TRANSLATE_ID) : featureOn;
    const conf = await loadTranslateConfig();
    const config = newsTranslatePublicConfig(enabledFeature, conf);
    writeNewsTranslateDataset(config);
    return config;
  }

  async function postNewsConfig(rid = "") {
    let config = null;
    try {
      config = await writeNewsTranslateSettings();
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "post-news-config-failed", message: "发送新闻配置失败", level: "warn", phase: "postNewsConfig" });
      config = readNewsTranslateDataset();
    }
    postNews(NEWS_TRANSLATE_CONFIG_RES, {
      rid: safeRid(rid),
      config: config || { enabled: false },
    });
  }

  function injectTranslate(conf) {
    return new Promise((resolve) => {
      try {
        if (globalThis.STMessageBus?.ready && globalThis.STMessageBus?.send) {
          globalThis.STMessageBus.send({
            type: "TRANSLATE_INJECT",
            cfg: conf,
          }, {
            timeoutMs: 12_000,
          }).then((response) => {
            resolve(response || { success: false, error: "翻译注入请求失败" });
          }).catch((error) => {
            globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "inject-translate-failed", message: "扩展后台或桥接处理失败", level: "error", phase: "injectTranslate" });
            resolve({ success: false, error: error?.message || "翻译注入请求失败" });
          });
          return;
        }
        chrome.runtime.sendMessage({
          type: "TRANSLATE_INJECT",
          cfg: conf,
        }, (response) => {
          const err = chrome.runtime.lastError;
          if (err) {
            resolve({ success: false, error: err.message || "翻译注入请求失败" });
            return;
          }
          resolve(response || { success: false, error: "翻译注入无响应" });
        });
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "inject-translate-failed", message: "扩展后台或桥接处理失败", level: "error", phase: "injectTranslate" });
        resolve({ success: false, error: error?.message || String(error) });
      }
    });
  }

  async function ensureNewsTranslator(conf, web = false) {
    const service = String(conf.newsPopupService || "follow");
    const resolved = resolvedNewsService(conf);
    const modes = resolved === "steam-buff.ai"
      ? ["manual", "aiConfig"]
      : ["manual"];
    const rtConf = {
      ...conf,
      page: false,
      selection: false,
      manual: true,
      modes,
      selectionService: service,
      newsPopupService: service,
    };
    // 网页复用手动入口准备依赖，不覆盖正在使用的整页翻译、划词和自动翻译配置
    if (!web) globalThis.STEAM_BUFF_TRANSLATE_CONFIG = rtConf;
    const injected = web
      ? await globalThis.STMessageBus.request({ type: "TRANSLATE_INJECT", action: "manual-page" },
        { timeoutMs: 12_000, expectSuccess: true })
      : await injectTranslate(rtConf);
    if (!injected?.success) {
      throw new Error(injected?.error || "翻译运行时注入失败");
    }
    if (!globalThis.translate || !globalThis.STTranslateText?.translateText) {
      throw new Error("翻译文本 helper 未就绪");
    }
    return rtConf;
  }

  // 新入口在隔离环境内直接调用同一翻译服务，网页不能通过 postMessage 提交任意正文
  async function translateArticle(payload, conf, signal) {
    const texts = newsRequestTexts(payload);
    const result = await translateNewsText(conf, Array.isArray(payload.texts) ? texts : texts[0], {
      to: conf.to, service: conf.newsPopupService, meta: newsRequestMeta(payload), signal,
    });
    return { ...result, ok: true };
  }

  // 网页弹层是 body 下临时创建的 Portal。通过原生焦点识别打开动作，不观察整个网页
  function watchNewsArticles(domain) {
    const native = domain === "steam";
    const owner = `${domain}:${NEWS_TRANSLATE_ID}`;
    const runtime = globalThis.STRuntime.get({ id: "steam-buff-page-runtime" });
    const feature = { id: NEWS_TRANSLATE_ID, domain };
    runtime.registerFeature({ ...feature, settingsKey: NEWS_TRANSLATE_ID, loadStrategy: "on-demand",
      modes: ["ui"], pageScope: native ? ["gamepad-news"] : ["news-modal", "announcement-detail"],
      dependencies: ["TRANSLATE_INJECT"], cost: "observer", dispose: true });
    const panel = native ? "#PartnerEventOverlayContainer .zy6ksfLj-E0-" : ".FullModalOverlay .ModalOverlayContent.active .CmGdbGDNSV4- > .LwJMhK0HNVM-";
    const detail = ".EventDetail > .HWbJ1A3y1Vk- > .EventDetailsBody";
    const detailPage = !native && (/^\/news\//.test(location.pathname) || location.pathname.includes("/announcements/detail/"));
    const events = new AbortController();
    const options = { capture: true, signal: events.signal };
    let current, view, loading, generation = 0;
    function close() {
      generation++;
      view?.dispose();
      view = null;
      current = null;
    }
    async function open(root, standalone, id) {
      current = root;
      const conf = await loadTranslateConfig();
      if (generation !== id) return;
      const config = newsTranslatePublicConfig(conf.newsFeature, conf);
      if (!config.enabled) {
        runtime.markFeature({ ...feature, status: "disabled", reason: "settings" });
        return;
      }
      loading ??= injectContentBundle("news-article");
      await loading;
      if (generation !== id || document.hidden || !root.isConnected) return;
      view = globalThis.STNewsSurface.open({
        root, native, standalone, config, close: refresh,
        prepare: () => ensureNewsTranslator(conf, !native),
        translate: translateArticle,
        bindGamepad: meta => injectContentBundle("news-gamepad-action", meta),
      });
      runtime.markFeature({ ...feature, status: "started" });
    }
    function refresh() {
      const popup = !document.hidden && document.querySelector(panel);
      const root = popup || (detailPage && !document.hidden && document.querySelector(detail));
      if (current === root && root?.isConnected) return;
      close();
      if (!root) return;
      const id = generation;
      open(root, !popup, id).catch(error => {
        if (generation !== id) return;
        close();
        loading = null;
        runtime.markFeature({ ...feature, status: "failed", reason: "article-start" });
        globalThis.STLoggerFactory.reportError(error, { domain, feature: NEWS_TRANSLATE_ID,
          event: "news-article-start-failed", message: "新闻翻译入口加载失败", level: "error" });
        showLoadFailure(error, globalThis.STI18n.text("steam.newsTranslate.failed", "翻译失败"), "NEWS_ARTICLE_LOAD_FAILED");
      });
    }
    const focusRoot = native ? document.getElementById("GamepadUI_Full_Root") : document;
    focusRoot.addEventListener("focusin", event => {
      if (current?.isConnected && current.contains(event.target)) return;
      // 大屏商店可直接将焦点移至公告正文的链接，面板本身不会收到独立的 focusin
      if (native ? event.target.closest("#PartnerEventOverlayContainer") :
        event.target.matches(".LwJMhK0HNVM-") || (domain === "store" && document.documentElement.classList.contains("GamepadMode")
          && event.target.closest(".LwJMhK0HNVM-"))) refresh();
    }, options);
    // 独立文章异步渲染且不移动焦点，只在正文宿主第一次排版时通知入口
    let signalStyle;
    if (detailPage) {
      signalStyle = document.createElement("style");
      signalStyle.textContent = `@keyframes st-news-ready { from {} to {} }
        ${detail}::after { content: ""; animation: st-news-ready 1ms; }`;
      document.head.appendChild(signalStyle);
      document.addEventListener("animationstart", event => {
        if (event.animationName === "st-news-ready" && event.target.matches(detail)) refresh();
      }, options);
    }
    document.addEventListener("visibilitychange", refresh, options);
    const settings = globalThis.STSettingsBus.subscribe(() => {
      if (current) { close(); refresh(); }
    }, { owner, key: "article-settings", keys: [settingKey(NEWS_TRANSLATE_ID), aiKey("enabled"), aiKey("aiConcurrency"), UI_LOCALE_KEY],
      prefixes: [TRANS_PREFIX] });
    runtime.registerResource({ owner, key: "article-host", type: "listener", dispose() {
      events.abort();
      settings.dispose();
      signalStyle?.remove();
      close();
    } });
    refresh();
  }

  function splitLongNewsPart(text, limit) {
    const out = [];
    let rest = String(text || "");
    while (rest.length > limit) {
      let cut = limit;
      const start = Math.max(0, limit - 360);
      const probe = rest.slice(start, limit);
      const soft = Math.max(
        probe.lastIndexOf("\n"),
        probe.lastIndexOf(". "),
        probe.lastIndexOf("! "),
        probe.lastIndexOf("? "),
        probe.lastIndexOf("。"),
        probe.lastIndexOf("！"),
        probe.lastIndexOf("？"),
        probe.lastIndexOf("；"),
        probe.lastIndexOf("; ")
      );
      if (soft > 80) {
        cut = start + soft + 1;
      }
      if (/[\uD800-\uDBFF]/.test(rest[cut - 1])) cut--;
      out.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    if (rest) {
      out.push(rest);
    }
    return out;
  }

  function newsTextChunks(text) {
    const out = [];
    let cur = "";
    const push = () => {
      if (cur) {
        out.push(cur);
        cur = "";
      }
    };
    for (const part of String(text || "").split(/(\n+)/)) {
      if (!part) {
        continue;
      }
      if (part.length > NEWS_AI_HARD_CHUNK_CHARS) {
        push();
        out.push(...splitLongNewsPart(part, NEWS_AI_HARD_CHUNK_CHARS));
        continue;
      }
      if (cur && cur.length + part.length > NEWS_AI_CHUNK_CHARS) {
        push();
      }
      cur += part;
    }
    push();
    return out.length ? out : [String(text || "")];
  }

  function newsRequestTexts(data = {}) {
    if (Array.isArray(data.texts)) {
      return data.texts.map((text) => String(text || "").replace(/\s+\n/g, "\n").trim());
    }
    return [String(data.text || "").replace(/\s+\n/g, "\n").trim()];
  }

  function newsRequestMeta(data = {}) {
    const raw = data?.meta;
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  }

  async function translateNewsAiTexts(rtConf, texts, options = {}) {
    const to = options.to || rtConf.to || "chinese_simplified";
    const fn = globalThis.STTranslateAI?.translate;
    if (typeof fn !== "function") {
      throw new Error("AI 翻译模块未加载");
    }
    const response = await fn(rtConf, {
      from: "auto",
      to,
      mode: NEWS_AI_MODE,
      meta: options.meta || {},
      text: encodeURIComponent(JSON.stringify(texts)),
    }, {
      timeoutMs: NEWS_AI_TIMEOUT_MS, displayLocale: options.meta?.displayLocale, signal: options.signal,
    });
    const out = Array.isArray(response?.text) ? response.text.map((text) => String(text || "")) : [];
    if (out.length !== texts.length) {
      throw new Error("AI 新闻分块翻译结果数量不一致");
    }
    return {
      text: out.join("\n"),
      texts: out,
      meta: {
        service: AI_SERVICE,
        length: texts.reduce((sum, text) => sum + text.length, 0),
        textCount: texts.length,
        chunkCount: 1,
        maxChunkLength: texts.reduce((max, text) => Math.max(max, text.length), 0),
        timeoutMs: NEWS_AI_TIMEOUT_MS,
      },
    };
  }

  async function translateNewsText(rtConf, text, options = {}) {
    const service = String(options.service || rtConf.newsPopupService || "follow");
    const to = options.to || rtConf.to || "chinese_simplified";
    const resolved = globalThis.STTranslateText.serviceFor?.(globalThis.translate, rtConf, service) || service;
    const isAi = resolved === AI_SERVICE;
    if (Array.isArray(text)) {
      if (isAi && text.every(item => item.length <= NEWS_AI_HARD_CHUNK_CHARS)) {
        return translateNewsAiTexts(rtConf, text, options);
      }
      if (!isAi && text.length > 1) {
        const texts = await globalThis.STTranslateText.translateBatch(globalThis.translate, resolved, text, "auto", to, options.signal);
        return {
          text: texts.join("\n"), texts,
          meta: { service: resolved, textCount: texts.length, chunkCount: 1 },
        };
      }
      const translatedItems = [];
      const metas = [];
      for (const item of text) {
        const result = await translateNewsText(rtConf, item, options);
        translatedItems.push(String(result.text || ""));
        metas.push(result.meta || null);
      }
      return {
        text: translatedItems.join("\n"),
        texts: translatedItems,
        meta: {
          service: resolved,
          length: text.reduce((sum, item) => sum + item.length, 0),
          textCount: text.length,
          chunkCount: metas.reduce((sum, meta) => sum + (meta?.chunkCount || 1), 0),
          items: metas,
        },
      };
    }
    const chunks = newsTextChunks(text);
    const translated = [];
    for (const chunk of chunks) {
      if (!chunk.trim()) {
        translated.push(chunk);
        continue;
      }
      const result = await globalThis.STTranslateText.translateText(globalThis.translate, rtConf, chunk, {
        from: "auto",
        to,
        service,
        surface: "news",
        signal: options.signal,
        ...(isAi ? { mode: NEWS_AI_MODE, meta: options.meta || {} } : {}),
        ...(isAi ? { timeoutMs: NEWS_AI_TIMEOUT_MS, displayLocale: options.meta?.displayLocale } : {}),
      });
      if (typeof result !== "string" || !result.trim()) throw new Error("新闻翻译分块结果为空");
      translated.push(result);
    }
    return {
      text: translated.join(""),
      texts: [translated.join("")],
      meta: {
        service: resolved,
        length: text.length,
        chunkCount: chunks.length,
        maxChunkLength: chunks.reduce((max, chunk) => Math.max(max, chunk.length), 0),
        timeoutMs: isAi ? NEWS_AI_TIMEOUT_MS : 0,
      },
    };
  }

  async function handleNewsTextRequest(data) {
    const rid = safeRid(data?.rid);
    const startedAt = Date.now();
    const texts = newsRequestTexts(data);
    const meta = newsRequestMeta(data);
    const text = texts.join("\n");
    if (!texts.length || !texts.some(Boolean)) {
      postNews(NEWS_TRANSLATE_TEXT_RES, { rid, ok: false, error: "没有可翻译内容" });
      return;
    }

    const featureOn = await enabled(NEWS_TRANSLATE_ID);
    const conf = await loadTranslateConfig();
    if (!newsTranslateOn(featureOn, conf)) {
      postNews(NEWS_TRANSLATE_TEXT_RES, { rid, ok: false, error: "Steam 新闻与公告翻译未启用" });
      return;
    }

    try {
      const rtConf = await ensureNewsTranslator(conf);
      const service = String(conf.newsPopupService || "follow");
      const input = Array.isArray(data?.texts) ? texts : text;
      const result = await translateNewsText(rtConf, input, {
        to: conf.to || "chinese_simplified",
        service,
        meta,
      });
      postNews(NEWS_TRANSLATE_TEXT_RES, {
        rid,
        ok: true,
        text: String(result.text || ""),
        texts: Array.isArray(result.texts) ? result.texts : [String(result.text || "")],
        meta: {
          ...result.meta,
          durationMs: Date.now() - startedAt,
        },
      });
    } catch (error) {
      log({
        level: "error",
        domain: "steam",
        feature: NEWS_TRANSLATE_ID,
        event: "steam-news-translate-failed",
        message: "Steam 新闻翻译请求失败",
        requestId: rid,
        error,
        meta: pageMeta({
          durationMs: Date.now() - startedAt,
          textCount: texts.length,
          textLength: text.length,
        }),
      });
      postNews(NEWS_TRANSLATE_TEXT_RES, {
        rid,
        ok: false,
        error: error?.message || String(error || "翻译失败"),
      });
    }
  }

  /* Steam 新闻翻译桥接 */
  function watchNewsTranslateBridge() {
    if (!isSteamContentTarget()) {
      return;
    }
    if (
      globalThis[NEWS_TRANSLATE_BRIDGE_HANDLER_MARK] === RUN_VERSION &&
      typeof globalThis[NEWS_TRANSLATE_BRIDGE_HANDLER_REF] === "function"
    ) {
      globalThis[NEWS_TRANSLATE_BRIDGE_MARK] = RUN_VERSION;
      watchNewsTranslate = true;
      return;
    }
    if (typeof globalThis[NEWS_TRANSLATE_BRIDGE_HANDLER_REF] === "function") {
      window.removeEventListener("message", globalThis[NEWS_TRANSLATE_BRIDGE_HANDLER_REF]);
    }
    watchNewsTranslate = true;
    globalThis[NEWS_TRANSLATE_BRIDGE_MARK] = RUN_VERSION;
    globalThis[NEWS_TRANSLATE_BRIDGE_HANDLER_MARK] = RUN_VERSION;
    const bridgeHandler = (event) => {
      if (event.source !== window || event.origin !== window.location.origin) {
        return;
      }
      const data = event.data || {};
      if (data.source !== "steam-buff-page") {
        return;
      }
      if (data.type === NEWS_TRANSLATE_CONFIG_REQ) {
        postNewsConfig(data.rid).catch((error) => {
          log({
            level: "warn",
            domain: "steam",
            feature: NEWS_TRANSLATE_ID,
            event: "steam-news-translate-config-failed",
            message: "Steam 新闻翻译配置读取失败，已返回关闭状态",
            requestId: safeRid(data.rid),
            error,
            meta: pageMeta(),
          });
          postNews(NEWS_TRANSLATE_CONFIG_RES, {
            rid: safeRid(data.rid),
            config: readNewsTranslateDataset() || { enabled: false },
          });
        });
        return;
      }
      if (data.type === NEWS_TRANSLATE_TEXT_REQ) {
        handleNewsTextRequest(data).catch((error) => {
          log({
            level: "error",
            domain: "steam",
            feature: NEWS_TRANSLATE_ID,
            event: "steam-news-translate-failed",
            message: "Steam 新闻翻译请求处理异常",
            requestId: safeRid(data.rid),
            error,
            meta: pageMeta(),
          });
          postNews(NEWS_TRANSLATE_TEXT_RES, {
            rid: safeRid(data.rid),
            ok: false,
            error: error?.message || String(error || "翻译失败"),
          });
        });
      }
    };
    globalThis[NEWS_TRANSLATE_BRIDGE_HANDLER_REF] = bridgeHandler;
    window.addEventListener("message", bridgeHandler);
  }

  function isSteamNewsTranslateBridgeTarget() {
    const ctx = globalThis.STPageContext?.snapshot?.() || {};
    if (ctx.domain !== "steam") {
      return false;
    }
    if (ctx.title === "Steam" || ctx.steam?.aboutMain === true) {
      return true;
    }
    try {
      return String(location.href || "").startsWith("about:blank") &&
        /(?:[?&])browserType=4(?:&|$)/u.test(String(location.href || ""));
    } catch {
      return false;
    }
  }

  function ensureSteamNewsTranslateBridge() {
    if (isSteamNewsTranslateBridgeTarget()) {
      watchNewsTranslateBridge();
    }
  }

  // 主窗口保留编辑操作；SharedJSContext 只允许按实际成就 ID 查询，不向页面传递 AI 配置
  function ensureAchievementTranslateBridge() {
    const ctx = globalThis.STPageContext?.snapshot?.() || {};
    const main = isSteamNewsTranslateBridgeTarget();
    if ((!main && !(ctx.domain === "steam" && ctx.title === "SharedJSContext")) || globalThis.__stAchievementBridge) return;
    globalThis.__stAchievementBridge = true;
    const translations = new Map();
    window.addEventListener("message", async event => {
      const data = event.data;
      if (event.source !== window || event.origin !== window.location.origin || data?.source !== "steam-buff-achievement-translations-v1" || data.side !== "page" || typeof data.rid !== "string" || !data.rid || data.rid.length > 80) return;
      if (main && data.action === "cancel-translate") {
        translations.get(data.rid)?.abort();
        return;
      }
      if (!(main ? ["load", "save", "translate", "lookup"] : ["lookup"]).includes(data.action)) return;
      const reply = value => window.postMessage({ source: data.source, side: "content", rid: data.rid, ...value }, window.location.origin);
      const controller = data.action === "translate" ? new AbortController() : null;
      const onPageHide = () => controller.abort();
      if (controller) {
        if (translations.has(data.rid)) return;
        translations.set(data.rid, controller);
        window.addEventListener("pagehide", onPageHide, { once: true });
      }
      try {
        if (controller && data.provider === "index" && data.authorize) await authorizeIndex(controller.signal, data.operationId);
        const response = await globalThis.STMessageBus.send({ type: "ACHIEVEMENT_TRANSLATIONS", action: data.action, kind: data.kind, appId: data.appId, language: data.language, entries: data.entries, items: data.items, gameName: data.gameName, provider: data.provider, operationId: data.operationId, requestId: data.rid }, { timeoutMs: 90000, logFailures: false, signal: controller?.signal });
        reply(response);
      } catch (error) {
        if (controller?.signal.aborted && error.name === "AbortError") return;
        if (error.code === "INDEX_PERMISSION_DENIED") {
          reply({ success: false, code: error.code, error: error.message, reported: true });
          return;
        }
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "steam-achievement-translate", event: "achievement-bridge-failed", message: "成就翻译后台通信失败", level: "error", phase: data.action, operationId: data.operationId, requestId: data.rid });
        reply({ success: false, error: data.provider === "index" ? error.message : "成就翻译后台通信失败，请重试", reported: true });
      } finally {
        if (controller) {
          translations.delete(data.rid);
          window.removeEventListener("pagehide", onPageHide);
        }
      }
    });
  }

  let achievementTargetRead = 0, lastAchievementTarget;
  const pendingAchievementTargets = new Set();
  function achievementTranslateSettingsChanged(keys) {
    if (!globalThis.__stAchievementBridge) return;
    const mode = transKey("aiTarget"), target = transKey("to");
    const storageKeys = [mode, target, UI_LOCALE_KEY];
    if (!storageKeys.some(key => keys.includes(key)) || !isSteamNewsTranslateBridgeTarget()) return;
    for (const key of storageKeys) if (keys.includes(key)) pendingAchievementTargets.add(key);
    const read = ++achievementTargetRead;
    const settings = globalThis.STSettingsBus?.rawGet
      ? globalThis.STSettingsBus.rawGet(storageKeys, { owner: "extension:content", reason: "achievement-translation-target", strict: true })
      : chrome.storage.local.get(storageKeys);
    return settings.then(saved => {
      if (read !== achievementTargetRead) return;
      const follow = saved[mode] === "display";
      const affected = pendingAchievementTargets.has(mode) || pendingAchievementTargets.has(follow ? UI_LOCALE_KEY : target);
      pendingAchievementTargets.clear();
      const language = follow ? globalThis.STI18n.translationLanguage(saved[UI_LOCALE_KEY]) : saved[target] || TRANSLATE_DEFAULTS.to;
      if (affected && language !== lastAchievementTarget)
        window.postMessage({ source: "steam-buff-achievement-translations-v1", side: "content", action: "invalidated", language }, window.location.origin);
      lastAchievementTarget = language;
    });
  }

  function trustedNamePage() {
    const ctx = globalThis.STPageContext?.snapshot?.() || {};
    return ctx.domain === "steam" || ctx.domain === "store";
  }

  function postName(data) {
    try {
      root()?.setAttribute(NAME_RES_ATTR, JSON.stringify({
        script: NAME_ID,
        side: "content",
        ...data,
        time: Date.now(),
      }));
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "post-name-failed", message: "发送库名称回复失败", level: "warn", phase: "postName" });
    }
  }

  async function openNameAccountCenter(data) {
    const response = await globalThis.STMessageBus.request({
      type: CHROMIUM_WINDOW_OPEN,
      url: chrome.runtime.getURL(SETTINGS_CENTER_PAGE) + "?category=account",
      requestId: safeRid(data.rid),
    }, {
      timeoutMs: 10_000,
      expectSuccess: true,
    });
    if (response?.opened !== true) {
      throw new Error("用户中心打开失败");
    }
    postName({
      type: "open-account-result",
      rid: data.rid || "",
      ok: true,
      data: { opened: true },
    });
  }

  // 页面主上下文无法直接调用 chrome API，标题/库自定义名统一走 DOM 属性桥接到内容脚本
  async function getAuth() {
    const rt = await storageGet([AUTH_KEY]);
    const value = rt[AUTH_KEY];
    return value && typeof value === "object" ? value : null;
  }

  // 一次读出令牌和会员 userId，绑定刷新写回时不能拆成两次读取
  async function getAuthIdentity() {
    const rt = await storageGet([AUTH_KEY, MEMBERSHIP_KEY]);
    const auth = rt[AUTH_KEY] && typeof rt[AUTH_KEY] === "object" ? rt[AUTH_KEY] : null;
    const membership = rt[MEMBERSHIP_KEY] && typeof rt[MEMBERSHIP_KEY] === "object" ? rt[MEMBERSHIP_KEY] : null;
    return {
      auth: authSession.businessAuth(membership, auth),
      userId: userNamesStore.userIdOf(membership),
    };
  }

  async function saveAuth(auth, diagnostics = {}) {
    const next = cleanAuth(auth);
    if (!next) {
      await clearAuthOrThrow(diagnostics);
      return null;
    }
    const saved = await storageSet({ [AUTH_KEY]: next }, diagnostics);
    if (saved !== true) {
      const error = new Error("登录状态保存失败");
      error.code = "AUTH_STORAGE_WRITE_FAILED";
      throw error;
    }
    return next;
  }

  async function clearAuth(diagnostics = {}) {
    return (await storageRemove([AUTH_KEY], diagnostics)) === true;
  }

  async function clearAuthOrThrow(diagnostics = {}) {
    if (await clearAuth(diagnostics)) {
      return true;
    }
    const error = new Error("本地登录状态清理失败");
    error.code = "AUTH_STORAGE_REMOVE_FAILED";
    throw error;
  }

  function authError(message) {
    const error = new Error(message);
    error.code = 401;
    return error;
  }

  function ownerChangedError() {
    const error = new Error("账号已切换");
    error.code = "owner-changed";
    return error;
  }

  let nameAuth = null;

  // 内容脚本只提供存储适配，令牌刷新和写回约束走公共认证客户端
  // 未带 ownerId 的请求也交给公共客户端，只改 last_used_at
  function nameAuthClient() {
    if (!nameAuth) {
      nameAuth = authApi.createClient({
        storage: {
          getAuth,
          getAuthIdentity,
          setAuth: saveAuth,
          clearAuth: clearAuthOrThrow,
        },
        refreshUrl: AUTH_REFRESH,
      });
    }
    return nameAuth;
  }

  function mapAuthFailure(error) {
    if (Number(error?.status) === 401 && !error.requestId) {
      throw Object.assign(authError(error.message || "请先在设置中登录"), { cause: error });
    }
    throw error;
  }

  async function authedBridge(source, options, diagnostics = {}) {
    const client = nameAuthClient();
    try {
      const store = source === API_NAME_REFERENCE;
      const sources = source === API_GET ? "mine,community,ai" : "community";
      if (options.ownerId?.startsWith("V2:")) {
        const api = globalThis.STBuff;
        const bound = await api.scope();
        if (bound.version !== "V2" || bound.ownerId !== options.ownerId) throw api.ownerChanged();
        const result = await api.invoke(bound, store ? "names/store" : "names/resolve", {
          body: options.body, sources,
          operationId: diagnostics.operationId,
        });
        // Steam 主上下文的名称桥接协议与网络响应独立
        return { body: { data: result.list, processing: result.processing }, code: 200 };
      }
      const url = CFG.steamBuff(store ? "/store/names" : "/names/resolve") + "?sources=" + encodeURIComponent(sources);
      return await client.authedRequest(url, {
        method: options.method,
        body: options.body,
        operationId: diagnostics.operationId || "",
        requestId: diagnostics.requestId || "",
        ownerId: String(options.ownerId || ""),
        throwOnMissingAuth: true,
        logFailures: false,
        lenientJson: true,
        touchAuth: options.touchAuth === true,
      });
    } catch (error) {
      mapAuthFailure(error);
    }
  }

  async function bridgeOwnerId() {
    const snap = await getAuthIdentity();
    if (!authSession.authKey(snap.auth)) {
      return "";
    }
    return String(snap?.userId || "").trim();
  }

  function queryBody(appids) {
    const ids = Array.isArray(appids) ? appids : [appids];
    const list = ids
      .map(id => Number(id))
      .filter(id => Number.isFinite(id) && id > 0)
      .filter((id, idx, arr) => arr.indexOf(id) === idx);
    if (!list.length) {
      return null;
    }
    return list.length === 1 ? { appid: list[0] } : { appids: list };
  }

  function bridgeNameMeta(data, extra = {}) {
    const ids = new Set();
    const addId = (value) => {
      const id = Number(value);
      if (Number.isFinite(id) && id > 0) {
        ids.add(id);
      }
    };
    if (Array.isArray(data?.appids)) {
      data.appids.forEach(addId);
    } else {
      addId(data?.appid);
    }
    if (Array.isArray(data?.items)) {
      data.items.forEach(item => addId(item?.appid));
    }
    const meta = {
      ...pageMeta(),
      appidCount: ids.size,
      ...extra,
    };
    if (ids.size === 1) {
      meta.appid = Array.from(ids)[0];
    }
    if (Array.isArray(data?.items)) {
      meta.itemCount = data.items.length;
    }
    return meta;
  }

  async function queryNames(data) {
    const rid = data?.rid || "";
    const diagnostics = { requestId: rid };
    const payload = queryBody(data?.appids || data?.appid);
    if (!payload) {
      postName({ type: "query-result", rid, ok: false, error: "无效的 AppID" });
      return;
    }

    const status = await nameAllowed();
    if (!status.enabled) {
      postName({ type: "query-result", rid, ok: false, error: "功能已关闭" });
      return;
    }

    if (typeof status.allowed !== "boolean" || !status.allowed) {
      postName({
        type: "query-result", rid, ok: false,
        code: typeof status.allowed === "boolean" ? 403 : 503,
        error: typeof status.allowed === "boolean"
          ? "当前权益不包含获取云端名称"
          : "获取云端名称权限尚未同步，请更新后端并刷新用户中心",
      });
      return;
    }

    try {
      const ownerId = await bridgeOwnerId();
      const result = await authedBridge(API_GET, {
        method: "POST",
        body: payload,
        ownerId,
        touchAuth: true,
      }, diagnostics);
      const body = result.body || {};
      const code = result.code;
      if (code < 200 || code >= 300) {
        postName({
          type: "query-result",
          rid,
          ok: false,
          code,
          error: `[${code}] ${body?.message || "查询失败"}`,
        });
        log({
          level: "warn",
          domain: "extension",
          feature: NAME_ID,
          event: "library-custom-name-bridge-query-failed",
          message: "库自定义名称桥接查询失败",
          meta: bridgeNameMeta(data, { code, status: result.response?.status || 0 }),
        });
        return;
      }
      postName({ type: "query-result", rid, ok: true, data: body });
    } catch (error) {
      postName({
        type: "query-result",
        rid,
        ok: false,
        code: Number(error?.status ?? error?.code) || 0,
        ...(error?.requestId && { requestId: error.requestId, errorCode: error.code }),
        error: error?.message || String(error),
      });
      log({
        level: "error",
        domain: "extension",
        feature: NAME_ID,
        event: "library-custom-name-bridge-query-failed",
        message: "库自定义名称桥接查询异常",
        error,
        meta: bridgeNameMeta(data, { code: Number(error?.status ?? error?.code) || 0,
          requestId: error?.requestId ?? diagnostics.requestId, errorCode: error?.code }),
      });
    }
  }

  /* 主上下文日志桥接 */
  function watchPageLog() {
    if (watchLogs) {
      return;
    }
    watchLogs = true;
    window.addEventListener("message", (event) => {
      if (event.source !== window || event.data?.type !== LOG_EVENT) {
        return;
      }
      if (!globalThis.STLogger.getDebugState().enabled) return;
      const validation = globalThis.STLoggerSchema?.validateEntry?.(event.data.entry);
      if (validation?.ok !== true) {
        return;
      }
      globalThis.STLogger?.append?.(event.data.entry, {
        forcePersist: event.data.forcePersist === true,
      });
    });
  }

  function seenName(data) {
    const rid = String(data?.rid || "");
    if (!rid) {
      return false;
    }
    const key = `${data.type}:${rid}`;
    if (seenNameReqs.has(key)) {
      return true;
    }
    // MutationObserver 可能重复读到同一个 rid，短缓存只用于去重，不影响后续新的页面请求
    while (seenNameReqs.size >= SEEN_NAME_MAX) {
      const old = seenNameReqs.keys().next().value;
      window.clearTimeout(seenNameReqs.get(old));
      seenNameReqs.delete(old);
    }
    const timer = window.setTimeout(() => {
      seenNameReqs.delete(key);
    }, 30000);
    seenNameReqs.set(key, timer);
    return false;
  }

  async function recoverNameBackend(data) {
    try {
      const result = await globalThis.STMessageBus.request({
        type: "STEAM_NAME_BACKEND_RECOVER",
        featureId: data.featureId,
        appids: data.appids,
        requestId: safeRid(data.rid),
      }, { timeoutMs: 7000, expectSuccess: true });
      postName({ type: "recover-backend-result", rid: data.rid, ok: true, data: result });
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, {
        domain: "extension", feature: NAME_ID, event: "name-backend-recovery-request-failed",
        message: "名称后台恢复请求失败", requestId: safeRid(data.rid),
      });
      postName({ type: "recover-backend-result", rid: data.rid, ok: false, error: error.message });
    }
  }

  function handleName(data) {
    if (!trustedNamePage()) {
      return;
    }
    if (data.script !== NAME_ID || data.side !== "page"
        || !["query", "community", "open-account", "recover-backend", "table-settings-get", "table-settings-save", "ai-generate", "microsoft-translate", "cancel-microsoft-translate", "index-translate", "cancel-index-translate"].includes(data.type)) {
      return;
    }
    if (seenName(data)) {
      return;
    }
    if (data.type === "community") {
      if (globalThis.STPageContext?.snapshot?.().domain !== "steam") return;
      return (async () => {
        try {
          const rows = await queryNameReferences(data.appids, { requestId: data.rid }, () => false, nativeCommunityOwner, API_FREE_NAME_REFERENCE);
          // 共用查询已验证仅 community/none；空名称对应 none，桥接为原表格使用的行结构。
          postName({ type: "community-result", rid: data.rid, ok: true, data: { data: rows.map(row => ({ ...row, source: row.name ? "community" : "none" })) } });
        } catch (error) {
          globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: NAME_ID, event: "native-name-community-failed", message: "免费版批量获取社区名称失败", requestId: data.rid });
          const detail = error.message;
          postName({ type: "community-result", rid: data.rid, ok: false, code: Number(error.code) || 0, error: detail });
        }
      })();
    }
    if (isNameTranslation(data.type)) {
      if (globalThis.STPageContext?.snapshot?.().domain !== "steam") return;
      return handleNameTranslation(data, nativeNameOwner, postName);
    }
    if (data.type === "ai-generate") {
      if (globalThis.STPageContext?.snapshot?.().domain !== "steam") return;
      return (async () => {
        try {
          const name = await generateGameName(data.appid, data.name, { requestId: data.rid, operationId: data.operationId }, nativeNameOwner, data.accessRevision);
          postName({ type: "ai-generate-result", rid: data.rid, ok: true, data: { name } });
        } catch (error) {
          if (data.accessRevision === undefined) globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: NAME_ID, event: "native-name-ai-failed", message: "Steam 排序名称 AI 请求失败", requestId: data.rid, operationId: data.operationId });
          const detail = error.message;
          postName({ type: "ai-generate-result", rid: data.rid, ok: false, code: Number(error.code) || 0, error: detail,
            ...(data.accessRevision !== undefined && error.code === "AI_GAME_NAME_INVALID" ? { invalidName: true } : {}) });
        }
      })();
    }
    if (data.type === "table-settings-get" || data.type === "table-settings-save") {
      return (async () => {
        try {
          const value = await tableSettings(data, globalThis.STNameTable.steam);
          postName({ type: data.type + "-result", rid: data.rid, ok: true, data: { value } });
        } catch (error) {
          const detail = error.message;
          globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: NAME_ID, event: "name-table-settings-failed", message: "Steam 名称表格本地配置操作失败", level: "error", requestId: data.rid, operationId: data.operationId, operation: data.type });
          postName({ type: data.type + "-result", rid: data.rid, ok: false, error: detail });
        }
      })();
    }
    if (data.type === "recover-backend") {
      if (globalThis.STPageContext?.snapshot?.().domain !== "steam") return;
      void recoverNameBackend(data);
      return;
    }
    if (data.type === "open-account") {
      openNameAccountCenter(data).catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "handle-name-failed", message: "扩展后台或桥接处理失败", level: "error", phase: "handleName" });
        postName({
          type: "open-account-result",
          rid: data.rid || "",
          ok: false,
          error: error?.message || String(error),
        });
      });
      return;
    }
    // 当前仍在使用的 2.2.9 属性桥依赖 query；新版批量入口使用限定来源的 community。
    queryNames(data).catch((error) => {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "handle-name-failed", message: "扩展后台或桥接处理失败", level: "error", phase: "handleName" });
      postName({
        type: "query-result",
        rid: data.rid || "",
        ok: false,
        code: Number(error?.status ?? error?.code) || 0,
        ...(error?.requestId && { requestId: error.requestId, errorCode: error.code }),
        error: error?.message || String(error),
      });
    });
  }

  function readNameReq() {
    try {
      return JSON.parse(root()?.getAttribute(NAME_REQ_ATTR) || "{}");
    } catch {
      return {};
    }
  }

  function watchNameReq() {
    if (watchNames) {
      return;
    }
    const el = root();
    if (!el) {
      return;
    }
    watchNames = true;
    try {
      const obs = new MutationObserver((items) => {
        for (const item of items) {
          if (item.attributeName === NAME_REQ_ATTR) {
            handleName(readNameReq());
          }
        }
      });
    // 只监听 documentElement 上的请求属性，用于隔离上下文桥接，不观察 DOM 子树
      obs.observe(el, {
        attributes: true,
        attributeFilter: [NAME_REQ_ATTR],
      });
      handleName(readNameReq());
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "watch-name-req-failed", message: "监听库名称请求失败", level: "warn", phase: "watchNameReq" });
      watchNames = false;
    }
  }

  function namePermissions(membership) {
    if (membership?.version !== "V2") return membership?.permissions;
    return membership.validUntil > Date.now() ? membership.current?.permissions : null;
  }

  function steamSettingsFrom(all = {}, membership = {}) {
    const settings = {};
    for (const id of STEAM_SETTING_IDS) {
      settings[id] = decodeSteamSetting(id, all[id]);
    }
    // 仅向客户端传递玩家统计的有效状态，依赖关闭不改写用户保存的开关
    settings[STEAM_PLAYER_STATS_ID] = settings[STEAM_PLAYER_STATS_ID] === true &&
      settings[THIRD_PARTY_SERVICES_ID] === true;
    settings.customNamesAllowed = customNamesAllowedFrom(membership);
    const permissions = namePermissions(membership);
    // 与商品页一致，主权限有效时可以查看已保存名称，独立额度只控制 DLC 编辑
    settings.dlcNamesReadable = membership.version === "V2" && settings.customNamesAllowed;
    if (typeof permissions?.cloudNameFetch === "boolean") {
      settings.cloudNameFetchAllowed = permissions.cloudNameFetch;
    }
    return settings;
  }

  // 展示类设置只更新对应功能，不触发无关的云名称同步
  function steamSettingsNeedNameSync(keys) {
    return keys.includes(MEMBERSHIP_KEY) || STEAM_SETTING_IDS.some(id =>
      id !== STEAM_PLAYER_STATS_ID && id !== STEAM_GAME_LINKS_ID && id !== SOUNDTRACK_STORE_ID &&
      id !== "steam-achievement-translate" && id !== "message-center-navigation" && id !== THIRD_PARTY_SERVICES_ID && id !== DOWNLOAD_ENHANCEMENT && id !== DOWNLOAD_SHUTDOWN && id !== "download-batch-actions" && !STEAM_CHAT_SETTINGS.includes(id) && keys.includes(settingKey(id)));
  }

  const downloadToolOn = (settings, id) => settings[DOWNLOAD_ENHANCEMENT] !== false && settings[id] !== false;

  function disabledSteamFeatureIds(prev = {}, next = {}) {
    return STEAM_FEATURE_IDS.filter((featureId) => {
      const settingId = STEAM_FEATURE_SETTING_IDS[featureId];
      if (featureId === DOWNLOAD_SHUTDOWN || featureId === "download-batch-actions") {
        return downloadToolOn(prev, featureId) && !downloadToolOn(next, featureId);
      }
      if (featureId === SORT_TITLE_ID) {
        const wasActive = prev[SORT_TITLE_ID] !== false || prev["library-group-labels"] !== false;
        const isActive = next[SORT_TITLE_ID] !== false || next["library-group-labels"] !== false;
        return wasActive && !isActive;
      }
      // 独立版与 Steam 云版互斥；方案值是字符串，不能用布尔 false 判断热停
      if (featureId === INDEPENDENT_NAME_ID) {
        return independentModeOn(prev) && !independentModeOn(next);
      }
      if (featureId === DLC_NAME_ID) {
        return prev.dlcNamesReadable && independentModeOn(prev) && (!next.dlcNamesReadable || !independentModeOn(next));
      }
      if (featureId === FRIENDS_NAME_ID) {
        return !!CFG.friendsListNameMode(prev) && !CFG.friendsListNameMode(next);
      }
      if (featureId === NAME_ID) {
        const wasOn = prev[SORT_TITLE_ID] !== false && !independentModeOn(prev);
        const isOn = next[SORT_TITLE_ID] !== false && !independentModeOn(next);
        return wasOn && !isOn;
      }
      if (featureId === NATIVE_CUSTOM_SORT_EVENTS_ID) {
        const wasOn = prev[SORT_TITLE_ID] !== false && !independentModeOn(prev);
        const isOn = next[SORT_TITLE_ID] !== false && !independentModeOn(next);
        return wasOn && !isOn;
      }
      return prev[settingId] !== false && next[settingId] === false;
    });
  }

  function enabledSteamFeatureIds(prev = {}, next = {}) {
    const out = [];
    const wasSortActive = prev[SORT_TITLE_ID] !== false || prev["library-group-labels"] !== false;
    const isSortActive = next[SORT_TITLE_ID] !== false || next["library-group-labels"] !== false;
    if (!wasSortActive && isSortActive) {
      out.push(SORT_TITLE_ID);
    }
    const wasIndependent = independentModeOn(prev);
    const isIndependent = independentModeOn(next);
    if (!wasIndependent && isIndependent) {
      out.push(INDEPENDENT_NAME_ID);
    }
    if (next.dlcNamesReadable && isIndependent && (!prev.dlcNamesReadable || !wasIndependent)) {
      out.push(DLC_NAME_ID);
    }
    if (!CFG.friendsListNameMode(prev) && CFG.friendsListNameMode(next)) {
      out.push(FRIENDS_NAME_ID);
    }
    const wasSteamName = prev[SORT_TITLE_ID] !== false && !wasIndependent;
    const isSteamName = next[SORT_TITLE_ID] !== false && !isIndependent;
    if (!wasSteamName && isSteamName) {
      out.push(NATIVE_CUSTOM_SORT_EVENTS_ID);
      out.push(NAME_ID);
    }
    if (prev[STEAM_PLAYER_STATS_ID] !== true && next[STEAM_PLAYER_STATS_ID] === true) {
      out.push(PLAYER_STATS_ID);
    }
    if (prev[STEAM_GAME_LINKS_ID] !== true && next[STEAM_GAME_LINKS_ID] === true) out.push("game-links");
    if (prev[SOUNDTRACK_STORE_ID] !== true && next[SOUNDTRACK_STORE_ID] === true) out.push(SOUNDTRACK_STORE_ID);
    if (prev["steam-achievement-translate"] !== true && next["steam-achievement-translate"] === true) out.push("steam-achievement-translate");
    for (const id of STEAM_CHAT_SETTINGS) {
      if (prev[id] !== true && next[id] === true) out.push(id);
    }
    if (prev[DOWNLOAD_ENHANCEMENT] === false && next[DOWNLOAD_ENHANCEMENT] === true) out.push(DOWNLOAD_ENHANCEMENT);
    for (const id of [DOWNLOAD_SHUTDOWN, "download-batch-actions"]) {
      if (!downloadToolOn(prev, id) && downloadToolOn(next, id)) out.push(id);
    }
    return out;
  }

  function playerStatsRequest(attribute) {
    try {
      return JSON.parse(root()?.getAttribute(attribute) || "{}");
    } catch {
      return {};
    }
  }

  function takePlayerStatsRequest(attribute) {
    const data = playerStatsRequest(attribute);
    try {
      root()?.removeAttribute(attribute);
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "take-player-stats-request-failed", message: "消费在线人数请求失败", level: "warn", phase: "takePlayerStatsRequest" });
    }
    return data;
  }

  function postPlayerStats(data) {
    try {
      const attribute = PLAYER_STATS_RES_ATTRS[String(data?.part || "")];
      if (!attribute) return;
      root()?.setAttribute(attribute, JSON.stringify({
        script: PLAYER_STATS_ID,
        side: "content",
        ...data,
      }));
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "post-player-stats-failed", message: "发送在线人数回复失败", level: "warn", phase: "postPlayerStats" });
    }
  }

  function requestPlayerStats(part, appId, route) {
    return globalThis.STMessageBus.request({
      type: "PLAYER_STATS_FETCH", part, appid: String(appId), route, timeoutMs: 12_000,
    }, { timeoutMs: 12_000, dedupeKey: `player-stats:${part}:${appId}`, expectSuccess: false });
  }

  async function handlePlayerStats(data) {
    const appId = Number.parseInt(String(data?.appid || ""), 10);
    const part = String(data?.part || "");
    const route = String(data?.route || "");
    const routeMatch = route.match(/^\/library\/app\/(\d+)$/);
    if (data?.script !== PLAYER_STATS_ID || data?.side !== "page" || data?.type !== "fetch"
        || (part !== "gmcharts" && part !== "steam-current" && part !== "augmented-peak") || !String(data?.rid || "") || !Number.isInteger(appId) || appId <= 0
        || !routeMatch || Number.parseInt(routeMatch[1], 10) !== appId) {
      return;
    }
    try {
      const response = await requestPlayerStats(part, appId, route);
      postPlayerStats({ part, rid: data.rid, ...response });
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "handle-player-stats-failed", message: "扩展后台或桥接处理失败", level: "error", phase: "handlePlayerStats" });
      postPlayerStats({ part, rid: data.rid, success: false, error: error?.message || String(error) });
    }
  }

  function isSteamPlayerStatsBridgeTarget() {
    const ctx = globalThis.STPageContext?.snapshot?.() || {};
    return ctx.domain === "steam" && (ctx.title === "Steam" || ctx.steam?.aboutMain === true);
  }

  let gameLinksDataLoad = null, gameLinksWatching = false;
  function watchGameLinks() {
    if (gameLinksWatching || !isSteamPlayerStatsBridgeTarget()) return;
    gameLinksWatching = true;
    const protocol = CFG.gameLinks;
    function post(data) { window.postMessage({ source: protocol.bridge, side: "content", ...data }, "*"); }
    async function dataReady(appId, route) {
      if (!gameLinksDataLoad) gameLinksDataLoad = globalThis.STMessageBus.request({
        type: "CONTENT_FILES_INJECT", bundle: "game-links-library", meta: { appId, route },
      }, { timeoutMs: 12000, expectSuccess: true, logFailures: false }).catch(error => { gameLinksDataLoad = null; throw error; });
      await gameLinksDataLoad;
    }
    async function handle(data) {
      try {
        if (!await enabled(STEAM_GAME_LINKS_ID)) { post({ action: data.action, rid: data.rid, appId: data.appId, success: false, reported: true }); return; }
        await dataReady(data.appId, data.route);
        const value = await globalThis.STSettings.storage.getGameLinks();
        post({ action: data.action, rid: data.rid, appId: data.appId, success: true, value });
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "game-links", event: "library-data-failed", message: "读取库相关链接数据失败", level: "error" });
        post({ action: data.action, rid: data.rid, appId: data.appId, success: false, reported: true });
      }
    }
    window.addEventListener("message", event => {
      const data = event.data;
      if (event.source !== window || data?.source !== protocol.bridge || data.side !== "page"
          || data.action !== "config" || typeof data.rid !== "string"
          || !Number.isSafeInteger(data.appId) || data.appId <= 0 || data.route !== `/library/app/${data.appId}`) return;
      void handle(data);
    });
    globalThis.STSettingsBus.subscribe(event => {
      const changedKeys = event.changedKeys.filter(key => key === protocol.key);
      if (changedKeys.length) post({ action: "changed", changedKeys });
    }, { owner: "extension:game-links", key: "library-config", keys: [protocol.key] });
  }

  function watchPlayerStatsReq() {
    if (!isSteamPlayerStatsBridgeTarget()) {
      return;
    }
    const el = root();
    if (!el || el.dataset.steamBuffPlayerStatsBridge === "1") return;
    el.dataset.steamBuffPlayerStatsBridge = "1";
    try {
      const observer = new MutationObserver((items) => {
        const attributes = new Set(items.map((item) => item.attributeName).filter((attribute) => Object.values(PLAYER_STATS_REQ_ATTRS).includes(attribute)));
        for (const attribute of attributes) {
          void handlePlayerStats(takePlayerStatsRequest(attribute));
        }
      });
      // 每一路请求使用独立属性，避免并行请求在同一 MutationObserver 批次内互相覆盖。
      const requestAttributes = Object.values(PLAYER_STATS_REQ_ATTRS);
      observer.observe(el, { attributes: true, attributeFilter: requestAttributes });
      for (const attribute of requestAttributes) {
        void handlePlayerStats(takePlayerStatsRequest(attribute));
      }
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "watch-player-stats-req-failed", message: "扩展后台或桥接处理失败", level: "warn", phase: "watchPlayerStatsReq" });
      delete el.dataset.steamBuffPlayerStatsBridge;
    }
  }

  function notifySteamFeaturesChanged(disabled, enabled) {
    const keys = Array.isArray(disabled) ? disabled : [];
    const startKeys = Array.isArray(enabled) ? enabled : [];
    if (!keys.length && !startKeys.length) {
      return;
    }
    try {
      window.postMessage({
        type: STEAM_FEATURES_DISABLED_MESSAGE,
        keys,
        startKeys,
      }, "*");
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "notify-steam-features-changed-failed", message: "扩展后台或桥接处理失败", level: "warn", phase: "notifySteamFeaturesChanged" });
    }
  }

  function readSteamSettingsSnapshot() {
    if (steamSettingsSnapshot && typeof steamSettingsSnapshot === "object") {
      return steamSettingsSnapshot;
    }
    try {
      const raw = root()?.dataset?.[SETTINGS_ATTR] || "";
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }

  function independentModeOn(settings = {}) {
    return globalThis.STConfig.effectiveLibraryNameMode(settings)
      === globalThis.STConfig.libraryNameMode.values.INDEPENDENT;
  }

  function displayUserNames(snapshot) {
    return userNamesStore.displayMap(snapshot);
  }

  function writeUserNamesDataset(snapshot) {
    // 大屏只订阅当前可见游戏的名称，不向大屏页面发布全库名称和搜索索引
    if (document.getElementById("GamepadUI_Full_Root")) return;
    const el = root();
    if (!el) {
      return;
    }
    const previous = el.dataset[USER_NAMES_ATTR];
    try {
      el.dataset[USER_NAMES_ATTR] = JSON.stringify(displayUserNames(snapshot));
      el.dataset[USER_NAMES_SEARCH_ATTR] = JSON.stringify(userNamesStore.searchMap(snapshot));
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "write-user-names-dataset-failed", message: "传递名称快照失败", level: "error", phase: "writeUserNamesDataset" });
      el.dataset[USER_NAMES_ATTR] = "{}";
      el.dataset[USER_NAMES_SEARCH_ATTR] = "{}";
    }
    if (previous !== el.dataset[USER_NAMES_ATTR]) {
      document.dispatchEvent(new Event(CFG.libraryNameMode.snapshotChangedEvent));
    }
  }

  function writeUserNamesHold(snapshot) {
    if (document.getElementById("GamepadUI_Full_Root")) return;
    const el = root();
    const stage = snapshot?.syncHold === "read-pending" ? "" : snapshot?.syncHold;
    const hold = stage ? `${snapshot.userId}:${stage}` : "";
    if (el && el.getAttribute(USER_NAMES_HOLD_ATTR) !== hold) el.setAttribute(USER_NAMES_HOLD_ATTR, hold);
  }

  // 编辑弹窗只需要正在查看的 AppID 的同步状态，显示名称未变化时也要通知
  function notifyNameEditorSync(snapshot, access) {
    const modal = document.getElementById("__RickyLibraryIndependentNameModal");
    if (!modal || modal.hidden) return;
    const appid = Number(modal.dataset.linSyncAppid);
    if (!Number.isSafeInteger(appid) || appid <= 0) return;
    modal.dispatchEvent(new CustomEvent(USER_NAMES_SYNC_STATUS_EVENT, {
      detail: {
        appid,
        access,
        revision: snapshot.revision,
        pending: !!snapshot.pending[appid],
        rejection: snapshot.syncErrors[appid]?.message,
        rejectionCode: snapshot.syncErrors[appid]?.code,
        quota: snapshot.quota,
        waitingCatalog: snapshot.syncErrors[appid]?.waitingCatalog,
        conflict: snapshot.syncErrors[appid]?.conflict,
        saved: !!snapshot.items[appid],
      },
    }));
  }

  function postUserNames(data) {
    // 本地读回的账号槽包含上传请求和任务号，页面桥接只传展示用快照
    if (data.data?.submission) {
      data = { ...data, data: { ...data.data } };
      delete data.data.submission;
    }
    try {
      const table = data.type === "table-settings-get-result" || data.type === "table-settings-save-result";
      const attribute = table ? globalThis.STNameTable.RESPONSE
        : data.type === "reference-many-progress" ? USER_NAMES_PROGRESS_ATTR : USER_NAMES_RES_ATTR;
      root()?.setAttribute(attribute, JSON.stringify({
        script: "library-independent-name",
        side: "content",
        ...data,
        time: Date.now(),
      }));
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "post-user-names-failed", message: "发送名称快照失败", level: "warn", phase: "postUserNames" });
    }
  }

  // 只核对这次操作的登录身份，不读取、不整理名称名册
  async function readSignedOwner() {
    const rt = await storageGet([MEMBERSHIP_KEY, AUTH_KEY]);
    return userNamesStore.signedInUserId(rt[MEMBERSHIP_KEY], rt[AUTH_KEY]);
  }

  // 展示和同步只整理当前账号这一份快照
  async function readNameState() {
    const rt = await storageGet([USER_NAMES_KEY, MEMBERSHIP_KEY, AUTH_KEY]);
    const ownerId = userNamesStore.signedInUserId(rt[MEMBERSHIP_KEY], rt[AUTH_KEY]);
    return {
      ownerId,
      auth: authSession.businessAuth(rt[MEMBERSHIP_KEY], rt[AUTH_KEY]),
      snapshot: userNamesStore.readUser(rt[USER_NAMES_KEY], ownerId),
    };
  }

  async function showSignedInNames(access) {
    const state = await readNameState();
    if (root().getAttribute(USER_NAMES_ACCESS_ATTR) !== access) return null;
    writeUserNamesDataset(state.snapshot);
    writeUserNamesHold(state.snapshot);
    return state;
  }

  async function namesOwnerStill(ownerId) {
    return userNamesStore.sameUser(await readSignedOwner(), ownerId);
  }

  async function commitNameSnapshot(ownerId, op, diagnostics = {}, options = {}) {
    const { boundAuth, timeoutMs, accessRevision = root().getAttribute(USER_NAMES_ACCESS_ATTR) } = options;
    const response = await globalThis.STMessageBus.request({
      type: USER_NAMES_COMMIT,
      ownerId,
      op,
      session: boundAuth ? await authSession.fingerprint(boundAuth) : undefined,
      operationId: diagnostics.operationId || "",
      requestId: diagnostics.requestId || "",
    }, { timeoutMs });
    if (response?.reason === "owner-changed") {
      return null;
    }
    if (response?.success === true && response.snapshot) {
      // 核对冲突时，后续重读或重绘失败不能再次提交已经确认的选择
      if (op.op === "resolve") options.confirmResolution();
      const current = boundAuth ? await readNameState() : null;
      // 后台已校验写入权限，页面只需防止账号或名称权益变更后回填旧回执
      if (accessRevision !== root().getAttribute(USER_NAMES_ACCESS_ATTR) ||
        (current && !userNamesStore.sameUser(current.ownerId, ownerId))) {
        return null;
      }
      const snapshot = current?.snapshot || response.snapshot;
      writeUserNamesDataset(snapshot);
      if (current) writeUserNamesHold(snapshot);
      return snapshot;
    }
    const error = new Error(response?.error || "名称本地保存失败");
    error.code = response?.code || "write-failed";
    error.requestId = response?.requestId;
    error.status = response?.status;
    if (error.code === "write-failed" || response == null) {
      log({
        level: "error",
        domain: "extension",
        feature: "library-independent-name",
        event: "user-names-local-save-failed",
        message: "独立名称本地保存失败",
        error,
        operationId: diagnostics.operationId || "",
        requestId: error.requestId || diagnostics.requestId || "",
      });
    }
    throw error;
  }

  function stopForOwner(ownerId, current, diagnostics, reason) {
    log({
      level: "warn",
      domain: "extension",
      feature: "library-independent-name",
      event: "user-names-owner-changed",
      message: "独立名称同步时账号已切换，已停止写回",
      operationId: diagnostics?.operationId || "",
      requestId: diagnostics?.requestId || "",
      meta: {
        ownerId: String(ownerId || ""),
        currentUserId: current.ownerId,
        reason: String(reason || ""),
      },
    });
    return { ok: false, reason: "owner-changed" };
  }

  async function syncUserNamesSnapshot(options = {}) {
    const access = root().getAttribute(USER_NAMES_ACCESS_ATTR);
    if (userNamesSyncTask?.access === access) return userNamesSyncTask.promise;
    const task = { access, promise: pullUserNamesSnapshot({ ...options, access }) };
    userNamesSyncTask = task;
    try { return await task.promise; }
    finally { if (userNamesSyncTask === task) userNamesSyncTask = null; }
  }

  async function pullUserNamesSnapshot(options) {
    const settings = options.settings || steamSettingsFrom(await loadSettings(), await loadMembership());
    const { access } = options;
    if (root().getAttribute(USER_NAMES_ACCESS_ATTR) !== access) return { skipped: true, reason: "access-changed" };
    if (!independentModeOn(settings)) {
      writeUserNamesDataset({ items: {} });
      writeUserNamesHold(null);
      return { skipped: true, reason: "independent-off" };
    }
    const diagnostics = {
      operationId: options.operationId || "",
      requestId: options.requestId || "",
    };
    const state = await showSignedInNames(access);
    if (!state) return { skipped: true, reason: "access-changed" };
    const { ownerId, snapshot: local } = state;
    if (!ownerId) return { skipped: true, reason: "signed-out" };
    const reopen = options.reason === "page-open" && ownerId.startsWith("V2:") && !local.synced && local.syncHold === "read";
    if (local.syncHold && !reopen) return local;
    try {
      const saved = await commitNameSnapshot(ownerId, { op: "pull", reopen }, diagnostics, {
        boundAuth: state.auth,
        accessRevision: access,
        timeoutMs: 50_000,
      });
      if (!saved) throw ownerChangedError();
      return saved;
    } catch (error) {
      // 仅在原会话和名称模式仍有效时回读本地快照，保留已保存的名称及同步状态
      if (root().getAttribute(USER_NAMES_ACCESS_ATTR) !== access) return { skipped: true, reason: "access-changed" };
      const current = await showSignedInNames(access);
      if (!current) return { skipped: true, reason: "access-changed" };
      if (error?.code === "owner-changed" || !userNamesStore.sameUser(current.ownerId, ownerId)) {
        return stopForOwner(ownerId, current, diagnostics, options.reason || "");
      }
      log({
        level: "warn",
        domain: "extension",
        feature: "library-independent-name",
        event: "user-names-snapshot-failed",
        message: "独立版名称快照同步失败",
        error,
        requestId: error.requestId,
        meta: { reason: options.reason || "" },
      });
      return { ok: false, error };
    }
  }

  // 两版共用同一账号和设置快照，各入口继续使用自己的模式门槛。
  async function nameContext() {
    const ownerId = await readSignedOwner();
    if (!ownerId) {
      const error = new Error("请先在设置中登录");
      error.code = 401;
      throw error;
    }
    const settings = steamSettingsFrom(await loadSettings(true), await loadMembership());
    if (!(await namesOwnerStill(ownerId))) {
      throw ownerChangedError();
    }
    return { ownerId, settings };
  }

  async function independentNameOwner() {
    const { ownerId, settings } = await nameContext();
    if (!independentModeOn(settings)) {
      const error = new Error("当前权益不包含自定义名称");
      error.code = 403;
      throw error;
    }
    return ownerId;
  }

  async function nativeNameOwner() {
    const { ownerId, settings } = await nameContext();
    if (CFG.effectiveLibraryNameMode(settings) !== CFG.libraryNameMode.values.STEAM_SORT || settings[SORT_TITLE_ID] === false) {
      const error = new Error("请启用免费版自定义名称后重试");
      error.code = 403;
      throw error;
    }
    return ownerId;
  }

  async function nativeCommunityOwner() {
    const status = await nameAllowed();
    if (!status.enabled) throw Object.assign(new Error("功能已关闭"), { code: 403 });
    if (status.allowed !== true) {
      throw Object.assign(new Error(typeof status.allowed === "boolean" ? "当前权益不包含获取社区名称" : "获取社区名称权限尚未同步，请刷新用户中心"), { code: typeof status.allowed === "boolean" ? 403 : 503 });
    }
    return nativeNameOwner();
  }

  async function commitIndependentEdit(op, diagnostics, expectedOwner, expectedAccess, confirmResolution) {
    const accessRevision = root().getAttribute(USER_NAMES_ACCESS_ATTR);
    if (expectedAccess !== undefined && expectedAccess !== accessRevision) throw ownerChangedError();
    const ownerId = await independentNameOwner();
    const rt = await storageGet([MEMBERSHIP_KEY, AUTH_KEY]);
    const boundAuth = authSession.businessAuth(rt[MEMBERSHIP_KEY], rt[AUTH_KEY]);
    if ((expectedOwner !== undefined && expectedOwner !== ownerId) || accessRevision !== root().getAttribute(USER_NAMES_ACCESS_ATTR)
      || !userNamesStore.sameUser(userNamesStore.signedInUserId(rt[MEMBERSHIP_KEY], boundAuth), ownerId)) throw ownerChangedError();
    const saved = await commitNameSnapshot(ownerId, op, diagnostics, { boundAuth, accessRevision, confirmResolution });
    if (!saved) throw ownerChangedError();
    return saved;
  }

  async function saveIndependentName(item, diagnostics = {}, expectedOwner, expectedAccess, base) {
    const saved = await commitIndependentEdit({ op: "apply", item, base, offline: navigator.onLine === false }, diagnostics, expectedOwner, expectedAccess);
    log({
      level: "info",
      domain: "extension",
      feature: "library-independent-name",
      event: "user-names-local-saved",
      message: saved.pending[item.appid] ? "独立名称已写入本地，等待上传" : "独立名称已同步",
      operationId: diagnostics.operationId || "",
      meta: { appid: Number(item?.appid) || 0 },
    });
    return saved;
  }

  async function saveIndependentNames(items, diagnostics = {}, expectedOwner, expectedAccess) {
    if (!Array.isArray(items) || !items.length) {
      throw new TypeError("批量保存需要非空名称列表");
    }
    const saved = await commitIndependentEdit({ op: "apply-many", items }, diagnostics, expectedOwner, expectedAccess);
    log({
      level: "info", domain: "extension", feature: "library-independent-name",
      event: "user-names-local-batch-saved", message: "独立名称批量已写入本地，等待上传",
      operationId: diagnostics.operationId || "", requestId: diagnostics.requestId || "",
      meta: { count: items.length },
    });
    return saved;
  }

  function readUserNamesReq(attribute = USER_NAMES_REQ_ATTR) {
    try {
      return JSON.parse(root()?.getAttribute(attribute) || "{}");
    } catch {
      return {};
    }
  }

  const referenceRuns = new Map();
  const translationRuns = new Map();

  // 权限窗口复用扩展的一次性会话，只有实际点击翻译才会请求固定站点
  async function authorizeIndex(signal, operationId) {
    const requestId = globalThis.STLoggerFactory.createRequestId();
    const send = async action => {
      const result = await globalThis.STMessageBus.send({
        type: "AI_GATEWAY_PERMISSION_" + action, purpose: "index-translate",
        host: CFG.urls.indexTranslate, requestId, operationId,
      });
      if (result?.success !== true) throw Object.assign(new Error(result?.error || "Index-Translate 授权失败"), { code: result?.code });
      return result;
    };
    const check = await send("CHECK");
    signal.throwIfAborted();
    if (check.granted === true) return;
    const wait = AbortSignal.any([signal, AbortSignal.timeout(300000)]);
    let settle, opened = false;
    const pending = new Promise(resolve => { settle = resolve; });
    const stop = () => settle(null);
    const subscription = globalThis.STMessageBus.listen("AI_GATEWAY_PERMISSION_RESULT", (message, _sender, respond) => {
      if (message.requestId !== requestId || message.origin !== check.origin) return false;
      respond({ success: true, received: true });
      settle(message);
      return false;
    }, { owner: "extension:name-translation", key: requestId });
    if (!subscription) throw new Error("无法接收 Index-Translate 授权结果");
    try {
      wait.addEventListener("abort", stop, { once: true });
      opened = (await send("OPEN")).opened === true;
      if (!opened) throw new Error("无法打开 Index-Translate 授权页面");
      const result = await pending;
      signal.throwIfAborted();
      if (!result) throw new Error("Index-Translate 授权超时，请重新操作");
      if (result.code === "AI_HOST_PERMISSION_DENIED" || result.code === "AI_HOST_PERMISSION_PAGE_CLOSED") {
        throw Object.assign(new Error("未获得 Index-Translate 访问权限"), { code: "INDEX_PERMISSION_DENIED" });
      }
      if (result.granted !== true) {
        const reason = result.code === "AI_HOST_PERMISSION_ORIGIN_FAILED"
          ? globalThis.STI18n.text("aiPermissionOriginSaveFailed", result.error) : result.error;
        throw Object.assign(new Error(reason || "Index-Translate 授权检查失败"), { code: result.code });
      }
    } finally {
      wait.removeEventListener("abort", stop);
      subscription.dispose();
      if (opened && wait.aborted) await send("CANCEL");
    }
  }


  async function nameRequestGuard(readOwner, accessRevision) {
    const ownerId = await readOwner();
    return async () => {
      if (!(await namesOwnerStill(ownerId)) || (accessRevision !== undefined && root().getAttribute(USER_NAMES_ACCESS_ATTR) !== accessRevision)) {
        throw ownerChangedError();
      }
    };
  }

  // 两版只发送当前原名称，readOwner 由各自入口提供；密钥留在扩展侧，返回前再次核对账号。
  async function generateGameName(appid, name, diagnostics = {}, readOwner = independentNameOwner, accessRevision) {
    if (!Number.isSafeInteger(appid) || appid <= 0 || typeof name !== "string" || !name.trim()) {
      throw new TypeError("AI 名称生成需要有效的 AppID 和 Steam 原名称");
    }
    const checkOwner = await nameRequestGuard(readOwner, accessRevision);
    await checkOwner();
    const response = await globalThis.STMessageBus.request({
      type: "AI_CHAT_COMPLETIONS",
      promptTask: "game-name",
      promptContext: { game: { appid, official: name.trim(), original_name: name.trim() } },
      timeoutMs: 20000,
      operationId: diagnostics.operationId,
      requestId: diagnostics.requestId,
    }, { timeoutMs: 25000, logFailures: false, signal: diagnostics.signal });
    await checkOwner();
    if (response?.success !== true) {
      throw new Error(response?.error || "AI 请求失败，请检查 AI 配置和网络后重试");
    }
    if (typeof response.text !== "string" || !response.text.trim() || response.text.trim().length > 200 || /[\r\n]/.test(response.text.trim())) {
      throw Object.assign(new TypeError("AI 未返回有效的单个游戏名称，请重试"), { code: "AI_GAME_NAME_INVALID" });
    }
    return response.text.trim();
  }

  function isNameTranslation(type) {
    return ["microsoft-translate", "cancel-microsoft-translate", "index-translate", "cancel-index-translate"].includes(type);
  }

  // 桌面批次与大屏单项共用同一组授权、账号和响应校验
  async function translateNames({ names, to, operationId, rid, accessRevision }, readOwner, index, signal) {
    if (!Array.isArray(names) || !names.length || names.some(value => typeof value !== "string" || !value.trim())) {
      throw new TypeError("翻译需要有效的 Steam 原名称");
    }
    const checkOwner = await nameRequestGuard(readOwner, accessRevision);
    await checkOwner();
    // 同一批首次选择服务时申请一次。后续逐款在后台重新核对授权，撤销后停止
    if (index && to === undefined) {
      await authorizeIndex(signal, operationId);
      await checkOwner();
      signal.throwIfAborted();
    }
    const response = await globalThis.STMessageBus.send({ type: index ? "INDEX_NAME_TRANSLATIONS" : "MICROSOFT_NAME_TRANSLATIONS", texts: names,
      to, requestId: rid, operationId }, { signal, logFailures: false });
    await checkOwner();
    signal.throwIfAborted();
    if (response?.success !== true) {
      throw Object.assign(new Error(response?.error || "翻译未返回有效结果"), {
        code: response?.code, status: response?.status, reported: response?.success === false,
      });
    }
    if (!Array.isArray(response.texts) || response.texts.length !== names.length || typeof response.to !== "string") {
      throw new TypeError("翻译响应格式无效");
    }
    return { names: response.texts, to: response.to };
  }

  async function handleNameTranslation(data, readOwner, post) {
    const { rid, operationId } = data;
    const index = data.type === "index-translate" || data.type === "cancel-index-translate";
    const action = index ? "index-translate" : "microsoft-translate";
    const key = data.script + ":" + action + ":" + rid;
    if (data.type === "cancel-" + action) {
      translationRuns.get(key)?.abort();
      return;
    }
    if (translationRuns.has(key)) return;
    const controller = new AbortController(), { signal } = controller;
    const abort = () => controller.abort();
    translationRuns.set(key, controller);
    window.addEventListener("pagehide", abort, { once: true });
    try {
      const translated = await translateNames(data, readOwner, index, signal);
      post({ type: action + "-result", rid, ok: true, data: translated });
    } catch (error) {
      if (signal.aborted) return;
      if (!error.reported && error.code !== "INDEX_PERMISSION_DENIED") globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "translate",
        event: index ? "index-name-bridge-failed" : "microsoft-name-bridge-failed", message: "游戏名称翻译未完成", requestId: rid, operationId });
      const detail = error.message;
      post({ type: action + "-result", rid, ok: false, error: detail, code: error.code });
    } finally {
      translationRuns.delete(key);
      window.removeEventListener("pagehide", abort);
    }
  }

  // 单条与批量共用社区查询校验；一次批量始终绑定同一账号，取消后不再发下一批
  async function queryNameReferences(appids, diagnostics = {}, cancelled = () => false, readOwner = independentNameOwner, endpoint = API_NAME_REFERENCE, onProgress) {
    if (!Array.isArray(appids) || !appids.length || appids.some(appid => !Number.isSafeInteger(appid) || appid <= 0) || new Set(appids).size !== appids.length) {
      const error = new Error("无效的 AppID");
      error.code = 400;
      throw error;
    }
    const ownerId = await readOwner();
    const out = [];
    for (let index = 0; index < appids.length; index += 100) {
      if (cancelled()) throw Object.assign(new Error("社区名称获取已取消"), { code: "cancelled" });
      if (index > 0 && !(await namesOwnerStill(ownerId))) throw ownerChangedError();
      const ids = appids.slice(index, index + 100);
      const result = await authedBridge(endpoint, {
        method: "POST", body: { appids: ids }, ownerId, touchAuth: true,
      }, diagnostics);
      if (!(await namesOwnerStill(ownerId))) throw ownerChangedError();
      if (cancelled()) throw Object.assign(new Error("社区名称获取已取消"), { code: "cancelled" });
      if (result.code < 200 || result.code >= 300) {
        const error = new Error(result.body?.message || "社区参考名称读取失败");
        error.code = result.code;
        throw error;
      }
      const rows = result.body?.data;
      const expected = new Set(ids);
      if (!Array.isArray(rows) || rows.length !== ids.length) throw new TypeError("社区参考名称响应格式错误");
      for (const row of rows) {
        if (!row || !expected.delete(row.appid) || typeof row.name !== "string"
          || !["community", "none"].includes(row.source)
          || (row.source === "none" && row.name !== "")
          || (row.source === "community" && !row.name.trim())) throw new TypeError("社区参考名称响应格式错误");
        out.push({ appid: row.appid, name: row.name.trim() });
      }
      onProgress?.(out.length);
    }
    return out;
  }

  async function queryNameReference(appid, diagnostics = {}) {
    return (await queryNameReferences([appid], diagnostics))[0].name;
  }

  // 两种表格共用校验与本地存储流程；传入的模型决定各自独立的配置键。
  async function tableSettings(data, model) {
    if (!model) throw new Error("表格配置模块未加载");
    if (data.type === "table-settings-get") {
      const stored = await new Promise((resolve, reject) => chrome.storage.local.get([model.KEY], result => {
        const error = chrome.runtime.lastError;
        if (error) reject(new Error(error.message)); else resolve(result);
      }));
      return model.parse(stored[model.KEY]);
    }
    const value = model.parse(data.value);
    await new Promise((resolve, reject) => chrome.storage.local.set({ [model.KEY]: value }, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message)); else resolve();
    }));
    return value;
  }

  // 仅允许修改库名称方案这一项。设置总线沿用现有定点启停与账号隔离，页面不能指定存储键
  async function switchNameMode(data, diagnostics) {
    const mode = CFG.libraryNameMode;
    const target = mode.read(data.target);
    const current = steamSettingsFrom(await loadSettings(true), await loadMembership());
    if (!target || data.accessRevision !== root().getAttribute(USER_NAMES_ACCESS_ATTR)
        || data.previous !== CFG.effectiveLibraryNameMode(current) || target === data.previous) throw ownerChangedError();
    if (!current[SORT_TITLE_ID] || CFG.effectiveLibraryNameMode({ ...current, [mode.key]: target }) !== target) {
      throw new Error("请启用自定义名称并核对当前账号权益");
    }
    const ok = await globalThis.STSettingsBus.rawSet({ [settingKey(mode.key)]: target }, {
      owner: "extension:content", reason: "library-name-mode", operationId: diagnostics.operationId, strict: true,
    });
    if (ok !== true) throw new Error("库名称方案未保存");
    postUserNames({ type: "switch-name-mode-result", rid: data.rid, ok: true, target });
  }

  // 单游戏编辑统一读取最新快照，沿用账号归属、首轮同步及离线编辑规则
  async function editorNameSnapshot(diagnostics) {
    const access = root().getAttribute(USER_NAMES_ACCESS_ATTR);
    const snapshot = await syncUserNamesSnapshot({
      reason: "page-open",
      ...diagnostics,
    });
    if (snapshot.skipped || snapshot.reason === "owner-changed") throw ownerChangedError();
    const local = snapshot.ok === false ? (await readNameState()).snapshot : snapshot;
    const ownerId = await independentNameOwner();
    if (root().getAttribute(USER_NAMES_ACCESS_ATTR) !== access || (local.userId && local.userId !== ownerId)) throw ownerChangedError();
    // 首次加载失败不能把空白表单当作已确认记录。已有完整快照可离线编辑并明确显示读取失败
    const device = ownerId.startsWith("V2:");
    if (device && !local.synced) {
      if (snapshot.ok === false) throw snapshot.error;
      throw new Error(globalThis.STI18n.text("buff_nameSyncFailed", "名称读取未完成，请重新打开"));
    }
    const view = { ...local, userId: ownerId, allowed: true };
    if (device && snapshot.ok === false) {
      view.readError = globalThis.STI18n.text("buff_nameCached", "正在使用本地快照") + " · " + snapshot.error.message;
    }
    return view;
  }

  async function checkDlcAccess(ownerId) {
    const owner = await independentNameOwner();
    const member = await loadMembership();
    if (owner !== ownerId || owner !== userNamesStore.signedInUserId(member)) throw ownerChangedError();
    if (member.version !== "V2" || namePermissions(member)?.dlcNames !== true)
      throw new Error(globalThis.STI18n.text("steam.dlcNames.disabled", "当前权益未开放 DLC 名称"));
  }

  async function handleUserNames(data) {
    if (!trustedNamePage()) {
      return;
    }
    if (data.script !== "library-independent-name" || data.side !== "page") {
      return;
    }
    const rid = data.rid || "";
    const diagnostics = { requestId: rid, operationId: data.operationId || "" };
    let resolutionConfirmed = false;
    try {
      if (data.type === "table-settings-get" || data.type === "table-settings-save") {
        const value = await tableSettings(data, globalThis.STNameTable);
        postUserNames({ type: data.type + "-result", rid, ok: true, value });
        return;
      }
      const steamSort = data.mode !== undefined && data.mode === CFG.libraryNameMode.values.STEAM_SORT;
      if ((data.type === "switch-name-mode" || steamSort || isNameTranslation(data.type))
          && globalThis.STPageContext.snapshot().domain !== "steam") return;
      if (data.type === "switch-name-mode") {
        await switchNameMode(data, diagnostics);
        return;
      }
      if (data.type === "ai-generate") {
        const name = await generateGameName(data.appid, data.name, diagnostics, steamSort ? nativeNameOwner : independentNameOwner, data.accessRevision);
        postUserNames({ type: "ai-generate-result", rid, ok: true, name });
        return;
      }
      if (isNameTranslation(data.type)) {
        await handleNameTranslation(data, steamSort ? nativeNameOwner : independentNameOwner, postUserNames);
        return;
      }
      if (data.type === "cancel-reference") {
        const run = referenceRuns.get(rid);
        if (run) run.cancelled = true;
        return;
      }
      if (data.type === "reference-many") {
        if (referenceRuns.has(rid)) return;
        const run = { cancelled: false };
        referenceRuns.set(rid, run);
        try {
          const rows = await queryNameReferences(data.appids, diagnostics, () => run.cancelled, independentNameOwner, API_NAME_REFERENCE, completed => {
            if (completed < data.appids.length) postUserNames({ type: "reference-many-progress", rid, completed });
          });
          postUserNames({ type: "reference-many-result", rid, ok: true, rows });
        } finally {
          referenceRuns.delete(rid);
        }
        return;
      }
      if (data.type === "reference") {
        const name = steamSort
          ? (await queryNameReferences([data.appid], diagnostics, () => false, nativeCommunityOwner, API_FREE_NAME_REFERENCE))[0].name
          : await queryNameReference(data.appid, diagnostics);
        postUserNames({ type: "reference-result", rid, ok: true, name });
        return;
      }
      // 同值转换没有新提交回执，须主动读云端。等待新提交期间只读取本机同步结果，避免刷新触发循环
      if (data.type === "conversion-status") {
        const owner = await independentNameOwner();
        if (data.ownerId !== owner || data.accessRevision !== root().getAttribute(USER_NAMES_ACCESS_ATTR)) throw ownerChangedError();
        if (data.verifyCloud === true) {
          const result = await syncUserNamesSnapshot({ ...diagnostics, reason: "conversion" });
          if (result.skipped || result.reason === "owner-changed") throw ownerChangedError();
          if (result.ok === false) throw result.error;
          if (result.syncHold) throw new Error(globalThis.STI18n.text("buff_nameSyncFailed", "名称读取未完成，请重新打开"));
        }
        const { ownerId, snapshot } = await readNameState();
        if (owner !== ownerId || (snapshot.userId && snapshot.userId !== owner) ||
          data.accessRevision !== root().getAttribute(USER_NAMES_ACCESS_ATTR)) throw ownerChangedError();
        postUserNames({ type: "conversion-status-result", rid, ok: true, data: { ...snapshot, userId: ownerId, allowed: true } });
        return;
      }
      if (data.type === "dlc-access") {
        // 只在打开 DLC 编辑器时复核本地权益，不发送本体或库内清单
        await checkDlcAccess(data.ownerId);
        postUserNames({ type: "dlc-access-result", rid, ok: true });
        return;
      }
      if (data.type === "snapshot") {
        const view = await editorNameSnapshot(diagnostics);
        postUserNames({ type: "snapshot-result", rid, ok: true, data: view });
        return;
      }
      if (data.type === "compare-name" || data.type === "resolve-name") {
        const { ownerId, auth, snapshot } = await readNameState();
        const { appid, accessRevision, choice } = data;
        if (ownerId !== data.ownerId || auth?.version !== "V2" || !Number.isSafeInteger(appid)
          || accessRevision !== root().getAttribute(USER_NAMES_ACCESS_ATTR)) throw ownerChangedError();
        const pending = snapshot.pending[appid];
        if (!pending || !snapshot.syncErrors[appid]?.conflict) throw new Error(globalThis.STI18n.text("buff_recovered", "请刷新核对云端名称"));
        const fingerprint = userNamesStore.payloadFingerprint(pending);
        if (data.type === "compare-name") {
          const reply = await globalThis.STBuff.invoke(auth, "names/get", { body: { appid }, operationId: diagnostics.operationId });
          if (!await namesOwnerStill(ownerId) || accessRevision !== root().getAttribute(USER_NAMES_ACCESS_ATTR)) throw ownerChangedError();
          postUserNames({ type: "compare-name-result", rid, ok: true, pending: { ...reply, ...globalThis.STBuff.namePatch(pending, undefined, pending.fields) },
            cloud: reply, fingerprint, remote: userNamesStore.payloadFingerprint(reply) });
        } else {
          if (fingerprint !== data.fingerprint) throw new Error(globalThis.STI18n.text("buff_recovered", "请刷新核对云端名称"));
          const saved = await commitIndependentEdit({ op: "resolve", item: pending, choice, fingerprint, remote: data.remote },
            diagnostics, ownerId, accessRevision, () => { resolutionConfirmed = true; });
          postUserNames({ type: "resolve-name-result", rid, ok: true, data: saved });
        }
        return;
      }
      if (data.type === "retry-sync") {
        const { ownerId, auth } = await readNameState();
        if (!userNamesStore.sameUser(ownerId, data.ownerId)) throw ownerChangedError();
        const saved = await commitNameSnapshot(ownerId, { op: "retry" }, diagnostics, {
          boundAuth: auth,
          timeoutMs: 120_000,
        });
        if (!saved) throw ownerChangedError();
        postUserNames({ type: "retry-sync-result", rid, ok: true, data: saved });
        return;
      }
      if (data.type === "save") {
        const saved = await saveIndependentName(data.item, diagnostics, data.ownerId, data.accessRevision, data.base);
        postUserNames({ type: "save-result", rid, ok: true, data: saved });
        return;
      }
      if (data.type === "save-all") {
        const saved = await saveIndependentNames(data.items, diagnostics, data.ownerId, data.accessRevision);
        postUserNames({ type: "save-all-result", rid, ok: true, data: saved });
        return;
      }
    } catch (error) {
      const detail = error?.message || String(error);
      if (data.type === "table-settings-get" || data.type === "table-settings-save") {
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "library-independent-name", event: "name-table-settings-failed", message: "名称表格本地配置操作失败", level: "error", requestId: rid, operation: data.type });
      }
      if (error?.code === "owner-changed") {
        log({
          level: "warn",
          domain: "extension",
          feature: "library-independent-name",
          event: "user-names-owner-changed",
          message: "独立名称操作时账号已切换，已停止",
          operationId: diagnostics.operationId || "",
          requestId: diagnostics.requestId || "",
          error,
        });
      }
      postUserNames({
        type: `${String(data.type || "snapshot")}-result`,
        rid,
        ok: false,
        error: detail,
        code: Number(error?.status ?? error?.code) || 0,
        ...(error?.requestId && { requestId: error.requestId, errorCode: error.code }),
        ...(resolutionConfirmed && error?.code !== "owner-changed" && { resolutionConfirmed: true }),
        ...(data.type === "ai-generate" && data.accessRevision !== undefined && error?.code === "AI_GAME_NAME_INVALID" ? { invalidName: true } : {}),
      });
    }
  }

  function watchUserNamesReq() {
    if (watchUserNames) {
      return;
    }
    const el = root();
    if (!el) {
      return;
    }
    watchUserNames = true;
    async function updateEdit() {
      const value = el.getAttribute(USER_NAMES_EDIT_ATTR);
      if (!value) return;
      const change = JSON.parse(value);
      if (typeof change.editing !== "boolean" || !change.owner || change.owner !== await readSignedOwner()) return;
      if (value !== el.getAttribute(USER_NAMES_EDIT_ATTR)) return;
      const draft = authSession.editDraft(change.owner, "library-names");
      if (change.editing) draft.mark();
      else draft.clear();
    }
    try {
      const obs = new MutationObserver((items) => {
        for (const item of items) {
          if (item.attributeName === USER_NAMES_EDIT_ATTR) {
            void updateEdit().catch(error => {
              globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content",
                event: "name-draft-notice-failed", message: "读取独立名称编辑状态失败" });
            });
          } else if (item.attributeName === USER_NAMES_REQ_ATTR) {
            handleUserNames(readUserNamesReq());
          } else if (globalThis.STNameTable && item.attributeName === globalThis.STNameTable.REQUEST) {
            handleUserNames(readUserNamesReq(globalThis.STNameTable.REQUEST));
          }
        }
      });
      obs.observe(el, {
        attributes: true,
        attributeFilter: [USER_NAMES_REQ_ATTR, USER_NAMES_EDIT_ATTR, ...(globalThis.STNameTable ? [globalThis.STNameTable.REQUEST] : [])],
      });
      handleUserNames(readUserNamesReq());
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "watch-user-names-req-failed", message: "监听名称请求失败", level: "warn", phase: "watchUserNamesReq" });
      watchUserNames = false;
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        return;
      }
      syncUserNamesSnapshot({ reason: "visible" }).catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "watch-user-names-req-failed", message: "监听名称请求失败", level: "error", phase: "watchUserNamesReq" });});
    });
    watchUserNamesStorage();
  }

  function watchUserNamesStorage() {
    if (watchUserNamesStorage.bound || !chrome.storage?.onChanged) {
      return;
    }
    watchUserNamesStorage.bound = true;
    let namesChangeSequence = 0;
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !(USER_NAMES_KEY in changes || AUTH_KEY in changes || MEMBERSHIP_KEY in changes)) {
        return;
      }
      if (globalThis.STPageContext?.snapshot?.().domain !== "steam") {
        return;
      }
      // 只通知真实的登录或名称权限切换，续签 access token、额度和资料刷新不作废编辑窗口。
      const auth = changes[AUTH_KEY], member = changes[MEMBERSHIP_KEY];
      if ((auth && authSession.authKey(auth.oldValue) !== authSession.authKey(auth.newValue))
        || (member && (userNamesStore.userIdOf(member.oldValue) !== userNamesStore.userIdOf(member.newValue)
          || customNamesAllowedFrom(member.oldValue) !== customNamesAllowedFrom(member.newValue)))) {
        root().setAttribute(USER_NAMES_ACCESS_ATTR, crypto.randomUUID());
      }
      if (!(USER_NAMES_KEY in changes)) return;
      const next = changes[USER_NAMES_KEY]?.newValue;
      const sequence = ++namesChangeSequence;
      const access = root().getAttribute(USER_NAMES_ACCESS_ATTR);
      Promise.all([
        loadSettings(),
        storageGet([MEMBERSHIP_KEY, AUTH_KEY]),
      ]).then(([settings, rt]) => {
        // 慢回调不得把旧快照重新发布到页面或弹窗
        if (sequence !== namesChangeSequence || access !== root().getAttribute(USER_NAMES_ACCESS_ATTR)) return;
        const membership = rt[MEMBERSHIP_KEY];
        if (!independentModeOn(steamSettingsFrom(settings, membership))) {
          return;
        }
        const ownerId = userNamesStore.signedInUserId(membership, rt[AUTH_KEY]);
        const snapshot = userNamesStore.readUser(next, ownerId);
        writeUserNamesDataset(snapshot);
        writeUserNamesHold(snapshot);
        if (ownerId) notifyNameEditorSync(snapshot, access);
      }).catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "watch-user-names-storage-failed", message: "扩展后台或桥接处理失败", level: "error", phase: "watchUserNamesStorage" });});
    });
  }

  let steamChatNicknameRead = 0;
  async function writeSteamChatNickname(change) {
    const context = globalThis.STPageContext.snapshot();
    const el = root();
    if (!el || context.domain !== "steam" || !(context.title === "Steam" || context.steam.aboutMain)) return;
    const { storageKey, steamAttribute, steamChangedEvent, normalize } = CFG.aiChatNickname;
    const read = ++steamChatNicknameRead;
    try {
      // 备用存储监听已携带新值，避免较早发起的读取覆盖它
      const value = change ? change.newValue : (await globalThis.STSettingsBus.rawGet([storageKey], {
        owner: "extension:content", reason: "steam-chat-nickname", strict: true,
      }))[storageKey];
      if (read !== steamChatNicknameRead) return;
      const name = normalize(value);
      if (el.getAttribute(steamAttribute) === name) return;
      el.setAttribute(steamAttribute, name);
      document.dispatchEvent(new Event(steamChangedEvent));
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "ai-chat", event: "chat-nickname-read-failed",
        message: "读取 Steam AI 对话昵称失败", level: "warn", phase: "settings" });
    }
  }

  let steamSettingsWrite;
  async function writeSteamSettings(options = {}) {
    // 新读取接管未开始的名称同步。首次注入若被设置事件抢先，须等最新快照写完
    const update = { syncNames: options.syncUserNames !== false || steamSettingsWrite?.syncNames === true };
    steamSettingsWrite = update;
    update.task = publishSteamSettings(update, options).finally(() => { update.syncNames = false; });
    return update.task;
  }

  async function publishSteamSettings(update, options) {
    const el = root();
    if (!el) {
      return;
    }

    // Steam 主上下文脚本通过 dataset 读取开关快照，避免每次按钮点击都等待内容脚本往返
    const onPhase = typeof options.onPhase === "function" ? options.onPhase : () => {};
    const prev = readSteamSettingsSnapshot();
    onPhase("settings-load");
    let loaded, membership;
    try {
      [loaded, membership] = await Promise.all([loadSettings(), loadMembership()]);
    } catch (error) {
      // 被替代的旧读取已经不再决定启动结果，沿用新任务的成功或失败回执
      if (update !== steamSettingsWrite) return steamSettingsWrite.task;
      throw error;
    }
    if (update !== steamSettingsWrite) return steamSettingsWrite.task;
    const settings = steamSettingsFrom(loaded, membership);

    // 写入失败时由安装或设置订阅入口报告，保留客户端上一份已确认设置
    el.dataset[SETTINGS_ATTR] = JSON.stringify(settings);
    steamSettingsSnapshot = settings;
    // 切换名称模式后原同步与编辑窗口失去归属，迟到的本地或云端读取不能再把独立名称写回
    if (prev && prev[NAME_MODE_ID] !== settings[NAME_MODE_ID]) {
      el.setAttribute(USER_NAMES_ACCESS_ATTR, crypto.randomUUID());
    }
    if (options.notifyDisabled !== false && prev) {
      const disabled = disabledSteamFeatureIds(prev, settings);
      const enabled = enabledSteamFeatureIds(prev, settings);
      notifySteamFeaturesChanged(disabled, enabled);
      if (CFG.friendsListNameMode(prev) !== CFG.friendsListNameMode(settings)) {
        document.dispatchEvent(new Event(CFG.libraryNameMode.snapshotChangedEvent));
      }
    }
    onPhase("locale-load");
    await writeUiLocale();
    if (update !== steamSettingsWrite) return steamSettingsWrite.task;
    if (update.syncNames) {
      update.syncNames = false;
      onPhase("user-names-sync");
      await syncUserNamesSnapshot({
        settings,
        reason: options.reason || "settings-ready",
      });
    }
    onPhase("settings-ready");
  }

  async function writeUiLocale() {
    const el = root();
    if (!el) {
      return;
    }
    let locale = globalThis.STI18n?.locale?.();
    if (!locale) {
      const rt = await storageGet([UI_LOCALE_KEY]);
      locale = rt[UI_LOCALE_KEY];
    }
    el.dataset[LOCALE_ATTR] = globalThis.STI18n.normalizeLocale(locale);
  }

  function watchSettingsChanges() {
    if (watchSettings) {
      return;
    }
    watchSettings = true;

    try {
      if (globalThis.STSettingsBus?.subscribe) {
        globalThis.STSettingsBus.subscribe((event) => {
          const keys = event.changedKeys || [];
          if (keys.includes(CFG.aiChatNickname.storageKey)) void writeSteamChatNickname();
          const achievementUpdate = achievementTranslateSettingsChanged(keys);
          const localeHit = keys.includes(UI_LOCALE_KEY);
          const membershipHit = keys.includes(MEMBERSHIP_KEY);
          const hit = STEAM_SETTING_IDS.some(id => keys.includes(settingKey(id)));
          if (hit || membershipHit) {
            settingsRead += 1;
            settingsCache = null;
            if (globalThis.STPageContext?.snapshot?.().domain === "steam") {
              writeSteamSettings({ syncUserNames: steamSettingsNeedNameSync(keys) }).catch((error) => {
                globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "watch-settings-changes-failed", message: "监听设置更新失败", level: "error", phase: "watchSettingsChanges" });});
            }
          }
          if (localeHit) {
            writeUiLocale().catch((error) => {
              globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "watch-settings-changes-failed", message: "监听设置更新失败", level: "error", phase: "watchSettingsChanges" });});
          }
          return achievementUpdate;
        }, {
          owner: "extension:content",
          key: "settings-watch",
          prefixes: [SETTINGS_PREFIX, TRANS_PREFIX, AI_PREFIX],
          keys: [UI_LOCALE_KEY, MEMBERSHIP_KEY],
        });
        return;
      }
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") {
          return;
        }
        if (Object.hasOwn(changes, CFG.aiChatNickname.storageKey))
          void writeSteamChatNickname(changes[CFG.aiChatNickname.storageKey]);
        achievementTranslateSettingsChanged(Object.keys(changes))?.catch(error => {
          globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "steam-achievement-translate", event: "achievement-target-read-failed", message: "读取成就翻译目标语言失败", level: "error", phase: "settings" });
        });
        const localeHit = Object.hasOwn(changes || {}, UI_LOCALE_KEY);
        const membershipHit = Object.hasOwn(changes || {}, MEMBERSHIP_KEY);
        const hit = STEAM_SETTING_IDS.some(id => Object.hasOwn(changes, settingKey(id)));
        if (hit || membershipHit) {
          settingsRead += 1;
          settingsCache = null;
          if (globalThis.STPageContext?.snapshot?.().domain === "steam") {
            writeSteamSettings({ syncUserNames: steamSettingsNeedNameSync(Object.keys(changes)) }).catch((error) => {
              globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "watch-settings-changes-failed", message: "监听设置更新失败", level: "error", phase: "watchSettingsChanges" });});
          }
        }
        if (localeHit) {
          writeUiLocale().catch((error) => {
            globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "watch-settings-changes-failed", message: "监听设置更新失败", level: "error", phase: "watchSettingsChanges" });});
        }
      });
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "watch-settings-changes-failed", message: "监听设置更新失败", level: "error", phase: "watchSettingsChanges" });
    }
  }

  function run() {
    if (window.STPerformanceMonitor) {
      STPerformanceMonitor.start();
    }
    watchPageLog();
    watchSettingsChanges();
    ensureSteamNewsTranslateBridge();
    ensureAchievementTranslateBridge();
    if (document.title === "SharedJSContext") globalThis.STAutomationBridge.start();
    if (isSteamNewsTranslateBridgeTarget()) globalThis.STMessageCenterBridge.start();
    logOnce("content-script-start", {
      level: "info",
      domain: "extension",
      feature: "content-script",
      event: "content-script-start",
      message: "内容脚本已启动",
      meta: pageMeta(),
    });
    const inj = globalThis.STInject;

    // ⚠️ 历史问题：Steam CEF 复用旧窗口时可能只拿到半套内容脚本，必须先补齐共享依赖再启动页面运行时
    if (isSteamContentTarget() && !readySteamDeps()) {
      steamRuntimeLogOnce("steam-runtime-deps-waiting", {
        level: "info",
        domain: "steam",
        feature: "steam-runtime",
        event: "runtime-deps-waiting",
        message: "Steam 运行时等待注入依赖就绪",
        meta: pageMeta({ bootTries }),
      });
      waitSteamContentDeps();
      return;
    }

    const gd = globalThis.STGuard;
    if (isSteamContentTarget()) {
      globalThis[RUN_MARK] = RUN_PENDING;
    }
    // guard.ok() 失败通常表示页面仍是 about:blank 或非目标 frame，继续 retry 才能覆盖后续 ready 的 Steam CEF
    if (!gd?.ok()) {
      steamRuntimeLogOnce("steam-runtime-inject-skipped-guard", {
        level: "info",
        domain: "steam",
        feature: "steam-runtime",
        event: "steam-runtime-inject-skipped",
        message: "Steam 运行时等待目标页面就绪",
        meta: pageMeta({ reason: "guard-not-ready", bootTries }),
      });
    }
    if (!gd?.ok()) {
      retryRun();
      return;
    }
    watchNameReq();
    watchUserNamesReq();
    watchPlayerStatsReq();
    watchGameLinks();

    if (!gd.lock()) {
      if (pageRuntimeReady()) {
        globalThis[RUN_MARK] = RUN_VERSION;
        return;
      }
      steamRuntimeLogOnce("steam-runtime-inject-skipped-lock", {
        level: "info",
        domain: "steam",
        feature: "steam-runtime",
        event: "steam-runtime-inject-skipped",
        message: "Steam 运行时已注入，跳过重复注入",
        meta: pageMeta({ reason: "already-locked" }),
      });
      return;
    }

    const injection = beginSteamRuntimeInjection();
    const operationId = injection.operationId;
    const attempt = injection.attempt;
    let injectPhase = "settings-load";
    if (attempt === 1) {
      steamRuntimeLogOnce(`runtime-inject-start:${operationId}`, {
        level: "info",
        domain: "steam",
        feature: "steam-runtime",
        event: "runtime-inject-start",
        message: "开始注入 Steam 运行时",
        operationId,
        meta: steamRuntimeInjectionMeta({ phase: injectPhase }),
      });
    }

    void writeSteamChatNickname();
    writeSteamSettings({
      notifyDisabled: false,
      onPhase: (phase) => {
        injectPhase = phase;
      },
    })
      .then(() => {
        injectPhase = "resource-load";
        return inj.inject([
          "shared/logger-schema.js",
          "extension/runtime/logger.js",
          "shared/logger-factory.js",
          "shared/client-environment.js",
          "shared/config.js",
          "shared/error-boundary.js",
          "shared/i18n.js",
          "shared/styles/theme.js",
          "shared/utils/dom.js",
          "shared/styles/components.js",
          "shared/ui-feedback.js",
          "shared/performance-monitor.js",
          "shared/scheduler.js",
          "shared/observer-utils.js",
          "shared/data-index.js",
          "shared/batch-queue.js",
          "shared/virtual-list.js",
          "shared/user-names-table.js",
          "shared/achievement-translations.js",
          "shared/message-center.js",
          "steam/features/steam-achievement-translate/display.js",
          "shared/dialog-lifecycle.js",
          "shared/utils/player-stats.js",
          "shared/utils/player-stats-ui.js",
          "shared/game-links.js",
          "shared/utils/game-links-ui.js",
          "shared/utils/steam-app-names.js",
          "vendor/qrcode-generator/qrcode-generator.js",
          "extension/runtime/qrcode.js",
          "shared/page-context.js",
          "shared/runtime/kernel.js",
          "shared/runtime/surface-manager.js",
          "steam/shared/constants.js",
          "steam/runtime/paths.js",
          "steam/runtime/steam-context.js",
          "steam/runtime/context-router.js",
          "steam/shared/library-detail-cards.js",
          "steam/runtime/surface-hosts.js",
          "steam/runtime/styles.js",
          "steam/shared/native-window.js",
          "shared/workflow-fields.js",
          "steam/shared/name-batch.js",
          "shared/family-library.js",
          "steam/shared/name-filter-metadata.js",
          "steam/shared/app-overview-events.js",
          "steam/shared/download-state.js",
          "steam/runtime/download-toolbar.js",
          "steam/runtime/feature-registry.js",
          "steam/features/features.js",
          "steam/main.js",
        ]);
      })
      .then(() => {
        injectPhase = "runtime-ready";
        if (!pageRuntimeReady(operationId)) {
          const error = new Error("Steam 页面运行时未回写 ready 回执");
          error.name = "SteamRuntimeReadyError";
          throw error;
        }
        globalThis[RUN_MARK] = RUN_VERSION;
        steamRuntimeLogOnce(`runtime-inject-success:${operationId}`, {
          level: attempt > 1 ? "warn" : "info",
          domain: "steam",
          feature: "steam-runtime",
          event: "runtime-inject-success",
          message: "Steam 运行时注入完成",
          operationId,
          durationMs: Date.now() - steamRuntimeInjectStartedAt,
          ...runtimeInjectionRetryMeta(attempt),
          meta: steamRuntimeInjectionMeta({
            phase: "runtime-ready",
            ...(attempt > 1 ? { recovered: true } : {}),
            ...(steamRuntimeLastInjectFailurePhase
              ? { previousFailurePhase: steamRuntimeLastInjectFailurePhase }
              : {}),
          }),
        });
        steamRuntimeInjectAttempt = 0;
        steamRuntimeLastInjectFailurePhase = "";
      })
      .catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "content", event: "run-failed", message: "扩展后台或桥接处理失败", level: "error", phase: "run", operationId });
        globalThis[RUN_MARK] = "";
        clearPageRuntimeReady(operationId);
        gd.fail();
        steamRuntimeLastInjectFailurePhase = injectPhase;
        const retryDelay = scheduleRuntimeInjectionRetry(attempt);
        if (retryDelay !== null) {
          steamRuntimeLogOnce(`runtime-inject-retry:${operationId}:${attempt}`, {
            level: "warn",
            domain: "steam",
            feature: "steam-runtime",
            event: "runtime-inject-retry",
            message: "Steam 运行时注入失败，等待有限重试",
            operationId,
            durationMs: Date.now() - steamRuntimeInjectStartedAt,
            error,
            retry: {
              attempt,
              maxAttempts: RUNTIME_INJECT_MAX_ATTEMPTS,
              delayMs: retryDelay,
            },
            meta: steamRuntimeInjectionMeta({ phase: injectPhase }),
          });
          return;
        }
        steamRuntimeLogOnce(`runtime-inject-failed:${operationId}`, {
          level: "error",
          domain: "steam",
          feature: "steam-runtime",
          event: "runtime-inject-failed",
          message: "注入 Steam 运行时失败",
          operationId,
          durationMs: Date.now() - steamRuntimeInjectStartedAt,
          error,
          retry: { attempt, maxAttempts: RUNTIME_INJECT_MAX_ATTEMPTS },
          meta: steamRuntimeInjectionMeta({ phase: injectPhase }),
        });
        steamRuntimeInjectAttempt = 0;
        steamRuntimeLastInjectFailurePhase = "";
      });
  }

  function shouldWaitSteamTitle() {
    return globalThis.STPageContext?.shouldWaitSteamTitle?.() === true;
  }

  function shouldWaitSteamRuntimeScope() {
    return globalThis.STPageContext?.shouldWaitSteamRuntimeScope?.() === true;
  }

  // 大屏保留轻量入口。页面主上下文只接触游戏与焦点，账号及写入操作留在隔离域
  function watchGamepadLibrary() {
    const runtime = globalThis.STRuntime.get({ id: "steam-buff-page-runtime" });
    const feature = { id: "gamepad-library", domain: "steam" };
    const owner = "steam:gamepad-library";
    const keys = [SORT_TITLE_ID, NAME_MODE_ID, "steam-achievement-translate", "library-group-labels",
      STEAM_GAME_LINKS_ID, STEAM_PLAYER_STATS_ID, THIRD_PARTY_SERVICES_ID,
      DOWNLOAD_ENHANCEMENT, DOWNLOAD_SHUTDOWN, "download-batch-actions"].map(settingKey);
    runtime.registerFeature({ ...feature, settingsKey: SORT_TITLE_ID, loadStrategy: "on-demand",
      modes: ["ui"], pageScope: ["gamepad-library"], dependencies: ["BroadcastChannel", "CONTENT_FILES_INJECT"],
      cost: "lazy-visible-list", dispose: true });
    let generation = 0, host, activeKey, activeAccount;
    async function refresh() {
      const version = ++generation;
      try {
        const [all, state] = await Promise.all([loadSettings(true),
          storageGet([MEMBERSHIP_KEY, AUTH_KEY, UI_LOCALE_KEY, CFG.account.stateKey, CFG.account.versionKey])]);
        if (version !== generation) return;
        const settings = steamSettingsFrom(all, state[MEMBERSHIP_KEY]);
        const mode = CFG.effectiveLibraryNameMode(settings);
        const display = settings[SORT_TITLE_ID] !== false;
        const independent = display && mode === CFG.libraryNameMode.values.INDEPENDENT;
        const achievements = settings["steam-achievement-translate"] !== false;
        const groups = settings["library-group-labels"];
        const links = settings[STEAM_GAME_LINKS_ID];
        const stats = settings[STEAM_PLAYER_STATS_ID];
        const downloads = settings[DOWNLOAD_ENHANCEMENT] && {
          batch: settings["download-batch-actions"], shutdown: settings[DOWNLOAD_SHUTDOWN],
        };
        const canFetch = independent || settings.cloudNameFetchAllowed === true;
        const member = state[MEMBERSHIP_KEY];
        const account = userNamesStore.signedInUserId(member, state[AUTH_KEY]);
        // 社区查询会更新令牌使用时间。账号和有效设置没变时保留焦点、候选与草稿
        const dlc = independent && member?.version === "V2" && namePermissions(member)?.dlcNames === true;
        const accountKey = JSON.stringify([account, state[CFG.account.versionKey], state[CFG.account.stateKey]?.epoch,
          member?.localOwner, member?.current?.owner, member?.current?.archive]);
        const key = JSON.stringify([accountKey,
          independent, display, achievements, canFetch, dlc, groups, links, stats, downloads, state[UI_LOCALE_KEY]]);
        if (activeKey === key) return;
        const resume = activeAccount === accountKey && host?.quickTarget();
        activeAccount = accountKey;
        activeKey = null;
        host?.dispose();
        host = null;
        if (!display && !achievements && !links && !stats && !groups && !downloads) {
          runtime.markFeature({ ...feature, status: "disabled", reason: "settings" });
          return;
        }
        await Promise.all([globalThis.STI18n.ready(), injectContentBundle("gamepad-library")]);
        if (version !== generation) return;
        host = globalThis.STGamepadLibrary.mount({
          display, independent, achievements, inject: injectContentBundle, groups, links, stats, downloads, resume,
          playerStats: (part, id) => requestPlayerStats(part, id, "/library/app/" + id),
          canFetch,
          editorNameSnapshot, saveIndependentName, dlc, checkDlcAccess, saveIndependentNames,
          async dlcCandidates(provider, rows, operationId, signal, to) {
            const requestId = crypto.randomUUID();
            if (provider === "reference") {
              const result = await queryNameReferences(rows.map(row => row.appid), { operationId, requestId }, () => signal.aborted);
              const names = new Map(result.map(row => [row.appid, row.name]));
              return { names: rows.map(row => names.get(row.appid)) };
            }
            return translateNames({ names: rows.map(row => row.official), to, operationId, rid: requestId },
              independentNameOwner, provider === "index", signal);
          },
          async candidate(provider, appid, official, operationId, signal) {
            const diagnostics = { operationId, requestId: operationId };
            const readOwner = independent ? independentNameOwner : nativeNameOwner;
            if (provider === "reference") {
              const rows = await queryNameReferences([appid], diagnostics, () => signal.aborted,
                independent ? independentNameOwner : nativeCommunityOwner, independent ? API_NAME_REFERENCE : API_FREE_NAME_REFERENCE);
              return rows[0].name;
            }
            if (provider === "ai") return generateGameName(appid, official, { ...diagnostics, signal }, readOwner);
            const result = await translateNames({ names: [official], operationId, rid: operationId }, readOwner, provider === "index", signal);
            const name = result.names[0];
            if (typeof name !== "string" || !name.trim() || /[\r\n]/.test(name.trim())) {
              throw new TypeError(globalThis.STI18n.t("steam.nameBatch.invalidName"));
            }
            return name.trim();
          },
        });
        await injectContentBundle("gamepad-navigation");
        if (version !== generation) return;
        host.start();
        activeKey = key;
        runtime.markFeature({ ...feature, status: "started" });
      } catch (error) {
        if (version !== generation) return;
        host?.dispose();
        host = null;
        activeKey = null;
        runtime.markFeature({ ...feature, status: "failed", reason: "gamepad-library-start" });
        globalThis.STLoggerFactory.reportError(error, { ...feature, feature: feature.id,
          event: "gamepad-library-start-failed", message: "大屏游戏库入口加载失败", level: "error" });
      }
    }
    const settings = globalThis.STSettingsBus.subscribe(refresh, { owner, key: "library-settings",
      keys: [...keys, MEMBERSHIP_KEY, AUTH_KEY, CFG.account.stateKey, CFG.account.versionKey, UI_LOCALE_KEY] });
    runtime.registerResource({ owner, key: "library-host", type: "listener", dispose() {
      generation++;
      settings.dispose();
      host?.dispose();
    } });
    void refresh();
  }

  function boot() {
    if (globalThis[RUN_MARK] === RUN_VERSION || globalThis[RUN_MARK] === RUN_PENDING) {
      return;
    }

    if (MATCH.isSteamLoopbackHost(location.hostname) && document.getElementById("GamepadUI_Full_Root")) {
      globalThis[RUN_MARK] = RUN_VERSION;
      watchNewsArticles("steam");
      watchGamepadLibrary();
      return;
    }
    if (shouldWaitSteamTitle()) {
      const tries = Number(globalThis[STEAM_TITLE_WAIT_TRIES]) || 0;
      if (tries < STEAM_TITLE_WAIT_MAX) {
        globalThis[RUN_MARK] = RUN_PENDING;
        globalThis[STEAM_TITLE_WAIT_TRIES] = tries + 1;
        window.setTimeout(() => {
          if (globalThis[RUN_MARK] === RUN_PENDING) {
            globalThis[RUN_MARK] = "";
          }
          boot();
        }, STEAM_TITLE_WAIT_MS);
        return;
      }
    }

    if (!shouldInject()) {
      if (shouldWaitSteamRuntimeScope()) {
        const tries = Number(globalThis[STEAM_SCOPE_WAIT_TRIES]) || 0;
        if (tries < STEAM_SCOPE_WAIT_MAX) {
          globalThis[RUN_MARK] = RUN_PENDING;
          globalThis[STEAM_SCOPE_WAIT_TRIES] = tries + 1;
          window.setTimeout(() => {
            if (globalThis[RUN_MARK] === RUN_PENDING) {
              globalThis[RUN_MARK] = "";
            }
            boot();
          }, STEAM_TITLE_WAIT_MS);
          return;
        }
      }
      // 被排除页面也标记为已处理，避免后台补注入反复命中 Steam CEF 菜单页
      globalThis[RUN_MARK] = RUN_VERSION;
      runLightBoot();
      void cleanupExcludedSteamRuntime();
      return;
    }

    globalThis[RUN_MARK] = "";
    if (isSteamContentTarget() && !steamContentDepsReady()) {
      waitSteamContentDeps();
      return;
    }

    globalThis[RUN_MARK] = isSteamContentTarget() ? RUN_PENDING : RUN_VERSION;
    if (globalThis.STPageContext?.snapshot?.().domain !== "steam") {
      runLightBoot();
      return;
    }

    run();
  }

  boot();
})();
