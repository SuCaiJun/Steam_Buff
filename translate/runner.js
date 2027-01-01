/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 页面翻译调度入口
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const MARK = "steamBuffTranslateRunner";
  const GLOBAL_MARK = "steamBuffTranslateRunnerLoaded";
  const API_MARK = "STTranslateRunner";
  const MATCH = globalThis.STConfig?.matchers;
  const DELAYS = Object.freeze([500, 2000]);
  const MODE_SELECTION = "selection";
  const MODE_MANUAL = "manual";
  const MODE_AUTO_PAGE = "autoPage";
  const MODE_AI_CONFIG = "aiConfig";
  const OWNER = "translate:runner";
  const STYLE_ID = "steam-buff-translate-style";
  const PROGRESS_TEXT_STYLE_ID = "translatejs-text-element-hidden";
  const PROGRESS_MASK_STYLE_ID = "translatejs-mask-layer-animation";
  const PENDING_CLASS = "steam-buff-translate-pending";
  const PENDING_LIMIT = 180;
  const AI_SERVICE = "steam-buff.ai";
  const EDGE_SERVICE = "client.edge";
  const PUBLIC_SERVICE = "translate.service";
  const SELECTION_FOLLOW = "follow";
  const SELECTION_SERVICES = Object.freeze(new Set([
    SELECTION_FOLLOW,
    EDGE_SERVICE,
    PUBLIC_SERVICE,
    AI_SERVICE,
  ]));
  const VIEW_ROOT_MARGIN = "900px 0px";
  const VIEW_BATCH = 40;
  const BACKGROUND_BATCH = 28;
  const VIEWPORT_SCAN_LIMIT = 160;
  const INITIAL_VIEWPORT_SCAN_LIMIT = 220;
  const OBSERVED_ELEMENT_LIMIT = 240;
  const VIEW_DELAY = 120;
  const BACKGROUND_DELAY = 420;
  const AUTO_PAGE_OBSERVER_DEBOUNCE_MS = 1000;
  const MANUAL_SCAN_BUDGET_MS = 6;
  const MANUAL_SCAN_LIMIT = 240;
  const MANUAL_BATCH_TIMEOUT_MS = 120000;
  const MANUAL_SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "PRE", "CODE", "SVG", "CANVAS"]);
  const MANUAL_UI_SELECTOR = "[translate='no'], .notranslate, #st-settings-root, #st-title-custom-name, #st-title-custom-name-modal, #st-title-custom-name-toast, .st-title-custom-name-wishlist";
  const VISIBILITY_ATTRS = Object.freeze(["style", "class", "hidden", "aria-hidden"]);
  const TIP_CLASS = "steam-buff-translate-tooltip";
  const SEL_TIP_ID = "steam-buff-translate-selection-tip";
  const SEL_ACTION_ID = "steam-buff-translate-selection-action";
  const SEL_ACTION_CLASS = "steam-buff-translate-selection-action";
  const SEL_BODY_CLASS = "steam-buff-translate-selection-body";
  const SEL_CLOSE_CLASS = "steam-buff-translate-selection-close";
  const SEL_ICON = "images/translate/selection-translate.svg";
  const SEL_CLOSE_ICON = "images/translate/selection-close.svg";
  const SELECT_HOST_ID = "steam-buff-translate-select";
  const SELECT_HOST_CLASS = "steam-buff-translate-select-host";
  const SELECT_ID = `${SELECT_HOST_ID}SelectLanguage`;
  const STYLE_ATTR = "data-steam-buff-translation-style";
  const HOVER_ATTR = "data-steam-buff-translate-hover";
  const STYLES = Object.freeze(new Set([
    "none",
    "blockquote",
    "weakened",
    "dashedLine",
    "wavyLine",
    "border",
    "background",
  ]));
  const SKIP_TAGS = Object.freeze(new Set([
    "HTML",
    "HEAD",
    "BODY",
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "META",
    "LINK",
    "TITLE",
  ]));
  const STEAM_TITLE_IGNORE_CLASSES = Object.freeze([
    "game_title_area",
    "apphub_AppName",
    "breadcrumbs",
  ]);
  const STEAM_TITLE_IGNORE_IDS = Object.freeze([
    "appHubAppName",
  ]);
  const RUNTIME_IGNORE_CLASSES = Object.freeze([
    "translateSelectLanguage",
    "steam-buff-news-translate-button",
    "steam-buff-news-translated",
    "steam-buff-news-translated-body",
    SEL_ACTION_CLASS,
    SELECT_HOST_CLASS,
  ]);
  const RUNTIME_IGNORE_IDS = Object.freeze([
    "translateTooltip",
    SEL_TIP_ID,
    SEL_ACTION_ID,
    SELECT_HOST_ID,
    SELECT_ID,
  ]);
  const SUBSCRIPTION_IGNORE_SELECTOR = ".es_subscription_info, .st_subscription_badges, .st_subscription_badge";
  const SEL_TRIGGERS = Object.freeze(new Set([
    "direct",
    "icon",
    "dot",
  ]));
  const SEL_ACTIONS = Object.freeze(new Set(["click", "hover"]));
  const SEL_CLOSE_AUTO = "auto";
  const SEL_CLOSE_MANUAL = "manual";
  const SEL_CLOSE_MODES = Object.freeze(new Set([SEL_CLOSE_AUTO, SEL_CLOSE_MANUAL]));
  // 注: 社区页和评论弹层不加载 STTheme，划词框必须自带与 theme.js 一致的颜色兜底
  const THEME_FALLBACKS = Object.freeze({
    "--st-color-steam-blue": "#66c0f4",
    "--st-color-text-muted": "#8f98a0",
    "--st-color-text-bright": "#dfe8f2",
    "--st-color-white": "#fff",
    "--st-color-surface-control-strong": "rgba(13,20,29,0.82)",
    "--st-color-surface-control-hover": "rgba(38,86,108,0.82)",
    "--st-color-border-hover": "rgba(255,255,255,0.16)",
    "--st-color-steam-blue-alpha-72": "rgba(102,192,244,0.72)",
    "--st-color-steam-blue-alpha-45": "rgba(102,192,244,0.45)",
    "--st-color-steam-blue-alpha-15": "rgba(102,192,244,0.15)",
    "--st-color-steam-blue-alpha-14": "rgba(102,192,244,0.14)",
    "--st-color-steam-blue-alpha-05": "rgba(102,192,244,0.05)",
    "--st-color-primary-soft-text": "#9dd7ff",
    "--st-color-danger-soft-text": "#ffb8b8",
    "--st-color-danger-soft": "#d94f4f",
    "--st-color-danger-soft-alpha-72": "rgba(217,79,79,0.72)",
    "--st-shadow-tooltip": "0 0 10px rgba(0,0,0,0.5)",
    "--st-shadow-panel-menu": "0 12px 30px rgba(0,0,0,0.38)",
    "--st-shadow-card-hover": "0 4px 16px rgba(0,0,0,0.25)",
    "--st-gradient-settings-skeleton": "linear-gradient(90deg, rgba(255,255,255,0.06), rgba(255,255,255,0.14), rgba(255,255,255,0.06))",
  });

  function themeVar(name) {
    return `var(${name}, ${THEME_FALLBACKS[name]})`;
  }

  function overlayApi(el) {
    return typeof el?.showPopover === "function";
  }

  function enableOverlay(el) {
    if (el && overlayApi(el) && el.getAttribute("popover") !== "manual") {
      el.setAttribute("popover", "manual");
    }
  }

  function openOverlay(el) {
    if (!el) {
      return;
    }
    el.hidden = false;
    if (!overlayApi(el)) {
      return;
    }
    try {
      if (!el.matches(":popover-open")) {
        el.showPopover();
      }
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "translate", feature: "runner", event: "open-overlay-failed", message: "翻译功能处理失败", level: "warn", phase: "openOverlay" });
    }
  }

  function closeOverlay(el) {
    if (!el) {
      return;
    }
    if (overlayApi(el)) {
      try {
        if (el.matches(":popover-open")) {
          el.hidePopover();
        }
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "translate", feature: "runner", event: "close-overlay-failed", message: "翻译功能处理失败", level: "warn", phase: "closeOverlay" });
      }
    }
    el.hidden = true;
  }

  function pageScrollEvent(event) {
    const target = event?.target;
    return target === document
      || target === document.documentElement
      || target === document.body
      || target === document.scrollingElement
      || target === window;
  }

  let tip = null;
  let selTip = null;
  let selTipLabel = null;
  let selAction = null;
  let tipReady = false;
  let selReady = false;
  let tipWheelReady = false;
  let selTipWheelReady = false;
  let pinned = false;
  let selController = null;
  let selCtx = null;
  let selUpTimer = 0;
  let hoverFrame = 0;
  let hoverEvent = null;
  const pending = new Map();
  const originals = new WeakMap();
  const selCache = new Map();
  const selPending = new Map();
  const loggerCache = new Map();
  let manualJob = null;
  const state = {
    started: false,
    modes: [],
    autoPage: null,
    autoPageMode: "",
  };

  function cfg() {
    const conf = globalThis.STEAM_BUFF_TRANSLATE_CONFIG;
    return conf && typeof conf === "object" ? conf : {};
  }

  function uiText(key, fallback) {
    return globalThis.STI18n?.text("translateRunner." + key, fallback) ?? fallback;
  }

  function selectionError(key, fallback, status) {
    const localizedMessage = () => uiText(key, fallback) + (status ? " (" + status + ")" : "");
    return Object.assign(new Error(localizedMessage()), { localizedMessage });
  }

  function rt() {
    return globalThis.translate && typeof globalThis.translate === "object"
      ? globalThis.translate
      : null;
  }

  function modesFrom(conf = {}) {
    if (conf.enabled === false) {
      return [];
    }
    const raw = Array.isArray(conf.modes)
      ? conf.modes
      : typeof conf.mode === "string"
        ? [conf.mode]
        : [];
    const out = new Set(raw.filter(Boolean).map(String));
    if (conf.selection === true) {
      out.add(MODE_SELECTION);
    }
    if (conf.page === true) {
      out.add(MODE_AUTO_PAGE);
    }
    if (conf.manual === true) {
      out.add(MODE_MANUAL);
    }
    if (usesAi(conf)) {
      out.add(MODE_AI_CONFIG);
    }
    return Array.from(out);
  }

  function usesAi(conf = {}) {
    return conf.service === AI_SERVICE ||
      conf.selectionService === AI_SERVICE ||
      conf.newsPopupService === AI_SERVICE;
  }

  function hasMode(conf, mode) {
    return modesFrom(conf).includes(mode);
  }

  function runtime() {
    return globalThis.STRuntime?.get?.({ id: "steam-buff-page-runtime" }) || null;
  }

  function registerResource(key, type, dispose, meta = {}) {
    try {
      return runtime()?.registerResource?.({
        owner: OWNER,
        key,
        type,
        meta,
        dispose,
      });
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "translate", feature: "runner", event: "register-resource-failed", message: "翻译功能处理失败", level: "warn", phase: "registerResource" });
      return null;
    }
  }

  function topFrame() {
    try {
      return window.top === window;
    } catch {
      return false;
    }
  }

  function loggerFor(feature) {
    const name = String(feature || "translate-runtime");
    if (loggerCache.has(name)) {
      return loggerCache.get(name);
    }
    const logger = globalThis.STLoggerFactory?.createLogger?.("translate", name) || null;
    loggerCache.set(name, logger);
    return logger;
  }

  function errorText(error, fallback = "") {
    return error?.message || String(error || fallback || "");
  }

  function logRuntime(level, event, message, meta = {}) {
    const feature = meta.feature || "translate-runtime";
    if (level === "error") {
      runtime()?.markError?.(event, meta.error || message, {
        feature,
        ...meta,
      });
    }
    if (level === "info" && !topFrame()) {
      return;
    }
    loggerFor(feature)?.[level](event, message, meta);
  }

  function call(fn, event = "runner-call-failed") {
    try {
      fn();
      return true;
    } catch (error) {
      logRuntime("error", event, "翻译运行失败", {
        error,
      });
      return false;
    }
  }

  function logSel(level, event, message, meta = {}) {
    loggerFor("translate-selection")?.[level](event, message, meta);
  }

  function ensureStyle(id, text) {
    let style = document.getElementById(id);
    if (!style) {
      style = document.createElement("style");
      style.id = id;
      (document.head || document.documentElement).appendChild(style);
    }
    if (style.textContent !== text) {
      style.textContent = text;
    }
    return style;
  }

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once: true });
      return;
    }
    fn();
  }

  function styleName(value) {
    return STYLES.has(value) ? value : "dashedLine";
  }

  function clean(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function nonPrimaryMouseEvent(event) {
    return typeof event?.button === "number" && event.button !== 0;
  }

  function hoverTarget(event) {
    return target(event?.target)?.closest?.(`[${HOVER_ATTR}="1"]`) || null;
  }

  function sameText(left, right) {
    const a = clean(left).normalize("NFKC").toLowerCase();
    const b = clean(right).normalize("NFKC").toLowerCase();
    return a === b;
  }

  function installCss() {
    ensureStyle(STYLE_ID, `
      [${STYLE_ATTR}] {
        -webkit-box-decoration-break: clone;
        box-decoration-break: clone;
      }

      [${HOVER_ATTR}="1"] {
        cursor: help;
      }

      [${STYLE_ATTR}="blockquote"] {
        border-left: 3px solid ${themeVar("--st-color-steam-blue")};
        padding-left: 7px;
      }

      [${STYLE_ATTR}="weakened"],
      [${STYLE_ATTR}="weakened"] * {
        color: ${themeVar("--st-color-text-muted")} !important;
      }

      [${STYLE_ATTR}="weakened"] {
        opacity: .82;
      }

      [${STYLE_ATTR}="dashedLine"] {
        text-decoration: underline dashed ${themeVar("--st-color-steam-blue")} !important;
        text-decoration-thickness: 1px !important;
        text-underline-offset: 2px !important;
        text-decoration-skip-ink: auto;
      }

      [${STYLE_ATTR}="wavyLine"] {
        text-decoration: underline wavy ${themeVar("--st-color-steam-blue")} !important;
        text-decoration-thickness: 1px !important;
        text-underline-offset: 2px !important;
        text-decoration-skip-ink: auto;
      }

      [${STYLE_ATTR}="border"] {
        border: 1px solid ${themeVar("--st-color-steam-blue-alpha-72")};
        border-radius: 4px;
        padding: 1px 4px;
      }

      [${STYLE_ATTR}="background"] {
        background-color: ${themeVar("--st-color-steam-blue-alpha-15")};
        border-radius: 4px;
        padding: 1px 4px;
      }

      .${TIP_CLASS} {
        position: fixed;
        inset: auto;
        margin: 0;
        z-index: 2147483647;
        max-width: min(420px, calc(100vw - 32px));
        max-height: min(260px, calc(100vh - 32px));
        overflow: auto;
        overflow-x: hidden;
        overflow-y: auto;
        padding: 8px 10px;
        border: 1px solid ${themeVar("--st-color-steam-blue-alpha-45")};
        border-radius: 4px;
        color: ${themeVar("--st-color-text-bright")};
        background: ${themeVar("--st-color-surface-control-strong")};
        background-color: ${themeVar("--st-color-surface-control-strong")};
        box-shadow: ${themeVar("--st-shadow-tooltip")};
        font: 12px/1.55 Arial, Helvetica, sans-serif;
        text-align: left;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        word-break: break-word;
        overscroll-behavior: contain;
        box-sizing: border-box;
        pointer-events: none;
        isolation: isolate;
      }

      .${TIP_CLASS}:popover-open {
        display: block;
      }

      .${TIP_CLASS}[hidden] {
        display: none !important;
      }

      .${TIP_CLASS}[data-pinned="1"] {
        pointer-events: auto;
        border-color: ${themeVar("--st-color-steam-blue-alpha-72")};
      }

      .${TIP_CLASS}[data-interactive="1"] {
        pointer-events: auto;
        padding: 0;
        overflow: visible;
        cursor: default;
      }

      .${SEL_BODY_CLASS} {
        max-height: min(260px, calc(100vh - 32px));
        overflow: auto;
        overflow-x: hidden;
        overflow-y: auto;
        padding: 8px 10px;
        border-radius: inherit;
        color: inherit;
        background: ${themeVar("--st-color-surface-control-strong")};
        background-color: ${themeVar("--st-color-surface-control-strong")};
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        word-break: break-word;
        overscroll-behavior: contain;
        box-sizing: border-box;
        user-select: text;
        -webkit-user-select: text;
        cursor: text;
      }

      .${TIP_CLASS}[data-close-mode="${SEL_CLOSE_MANUAL}"] .${SEL_BODY_CLASS} {
        padding-right: 30px;
      }

      .${SEL_CLOSE_CLASS} {
        position: absolute;
        top: -7px;
        right: -7px;
        z-index: 1;
        width: 21px;
        height: 21px;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        cursor: pointer;
        pointer-events: auto;
      }

      .${SEL_CLOSE_CLASS}[hidden] {
        display: none !important;
      }

      .${SEL_CLOSE_CLASS} img {
        display: block;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }

      .${SEL_CLOSE_CLASS}:hover {
        filter: brightness(1.12);
      }

      .${TIP_CLASS}[data-state="loading"] {
        color: ${themeVar("--st-color-primary-soft-text")};
      }

      .${TIP_CLASS}[data-state="error"] {
        color: ${themeVar("--st-color-danger-soft-text")};
        border-color: ${themeVar("--st-color-danger-soft-alpha-72")};
      }

      .${SEL_ACTION_CLASS} {
        position: fixed;
        inset: auto;
        margin: 0;
        z-index: 2147483647;
        width: 24px;
        height: 24px;
        border: 1px solid ${themeVar("--st-color-border-hover")};
        border-radius: 50%;
        padding: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        color: ${themeVar("--st-color-white")};
        background: ${themeVar("--st-color-surface-control-strong")};
        background-color: ${themeVar("--st-color-surface-control-strong")};
        box-shadow: ${themeVar("--st-shadow-panel-menu")};
        cursor: pointer;
        pointer-events: auto;
        box-sizing: border-box;
      }

      .${SEL_ACTION_CLASS}:popover-open {
        display: flex;
      }

      .${SEL_ACTION_CLASS}[hidden] {
        display: none !important;
      }

      .${SEL_ACTION_CLASS}:hover {
        border-color: ${themeVar("--st-color-steam-blue-alpha-72")};
        background: ${themeVar("--st-color-surface-control-hover")};
        background-color: ${themeVar("--st-color-surface-control-hover")};
      }

      .${SEL_ACTION_CLASS}[data-kind="icon"] img {
        width: 18px;
        height: 18px;
        display: block;
        pointer-events: none;
      }

      .${SEL_ACTION_CLASS}[data-kind="dot"] {
        width: 13px;
        height: 13px;
        border: 2px solid ${themeVar("--st-color-white")};
        background: ${themeVar("--st-color-danger-soft")};
        background-color: ${themeVar("--st-color-danger-soft")};
        box-shadow: ${themeVar("--st-shadow-card-hover")};
      }

      .${SELECT_HOST_CLASS} {
        position: fixed !important;
        top: 64px !important;
        left: 8px !important;
        z-index: 2147483646 !important;
        width: auto !important;
        height: auto !important;
        margin: 0 !important;
        padding: 0 !important;
        line-height: 1 !important;
        background: transparent !important;
        pointer-events: auto !important;
      }

      .${SELECT_HOST_CLASS} select {
        max-width: min(180px, calc(100vw - 16px));
      }
    `);
  }

  const PROGRESS_STYLE = `
    .${PROGRESS_TEXT_STYLE_ID},
    .${PROGRESS_TEXT_STYLE_ID}[type="text"]::placeholder {
      color: inherit !important;
      -webkit-text-fill-color: currentColor !important;
      text-shadow: inherit !important;
      opacity: .92 !important;
    }

    .translate_api_in_progress,
    .${PENDING_CLASS} {
      position: relative !important;
      overflow: hidden !important;
      isolation: isolate;
      border-radius: 4px;
      animation: steam-buff-progress-pulse 3s ease-in-out infinite alternate;
    }

    .translate_api_in_progress::before,
    .${PENDING_CLASS}::before {
      content: none !important;
    }

    .translate_api_in_progress::after,
    .${PENDING_CLASS}::after {
      content: "";
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      width: clamp(56px, 44%, 180px);
      pointer-events: none;
      z-index: 1;
      background: ${themeVar("--st-gradient-settings-skeleton")};
      transform: translate3d(-170%, 0, 0);
      will-change: transform, opacity;
      animation: steam-buff-progress-shimmer 1.9s linear infinite;
    }

    @keyframes steam-buff-progress-pulse {
      from { background-color: ${themeVar("--st-color-steam-blue-alpha-05")}; }
      to { background-color: ${themeVar("--st-color-steam-blue-alpha-14")}; }
    }

    @keyframes steam-buff-progress-shimmer {
      0% {
        opacity: .25;
        transform: translate3d(-170%, 0, 0);
      }
      12% {
        opacity: 1;
      }
      88% {
        opacity: 1;
      }
      100% {
        opacity: .25;
        transform: translate3d(260%, 0, 0);
      }
    }
  `;

  function installPendingProgress(trans) {
    if (trans.steamBuffPendingProgressHook === true) {
      return;
    }
    trans.steamBuffPendingProgressHook = true;

    trans.lifecycle?.execute?.trigger?.push?.((data) => {
      const elements = markPending(data?.docs);
      if (elements.size && data?.uuid) {
        pending.set(data.uuid, elements);
      }
      prunePending();
    });
    trans.lifecycle?.execute?.translateNetworkBefore?.push?.((data) => {
      clearPendingNodes(data?.nodes);
    });
    trans.lifecycle?.execute?.translateNetworkAfter?.push?.((data) => {
      clearPendingNodes(data?.nodes);
    });
    trans.lifecycle?.execute?.renderFinish?.push?.((uuid) => {
      clearPendingUuid(uuid);
    });
    trans.lifecycle?.execute?.finally?.push?.((data) => {
      if (data?.state === 4 || data?.state === 25) {
        return;
      }
      clearPendingUuid(data?.uuid);
    });
  }

  function installProgressStyle() {
    // 官方 startUITip 默认隐藏原文字，这里预置同名样式保留文字可见。
    ensureStyle(PROGRESS_TEXT_STYLE_ID, PROGRESS_STYLE);
    ensureStyle(PROGRESS_MASK_STYLE_ID, PROGRESS_STYLE);
  }

  function applyProgress(trans) {
    installProgressStyle();
    if (trans.progress && typeof trans.progress === "object") {
      trans.progress.style = PROGRESS_STYLE;
    }
    trans.progress?.api?.setUITip?.(true);
    if (trans.progress?.api?.use !== true) {
      trans.progress?.api?.startUITip?.({ maskLayerMinWidth: 8 });
    }
    installPendingProgress(trans);
    installProgressStyle();
  }

  function markPending(docs) {
    const elements = pendingElements(docs);
    for (const el of elements) {
      el.classList?.add(PENDING_CLASS);
    }
    return elements;
  }

  function pendingElements(docs) {
    const elements = new Set();
    if (!docs) {
      return elements;
    }
    const list = typeof docs.length === "number" ? Array.from(docs) : [docs];
    for (const node of list) {
      collectPending(node, elements);
      if (elements.size >= PENDING_LIMIT) {
        break;
      }
    }
    return elements;
  }

  function collectPending(node, elements) {
    if (!node || elements.size >= PENDING_LIMIT) {
      return;
    }
    if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.ATTRIBUTE_NODE) {
      if (clean(node.nodeValue)) {
        addPendingElement(target(node), elements);
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) {
      return;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (node === document.body || node === document.documentElement || !visible(node)) {
        return;
      }
    }
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
      acceptNode(textNode) {
        const el = target(textNode);
        return clean(textNode.nodeValue) && visible(el)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });
    let textNode = walker.nextNode();
    while (textNode && elements.size < PENDING_LIMIT) {
      addPendingElement(target(textNode), elements);
      textNode = walker.nextNode();
    }
  }

  function addPendingElement(el, elements) {
    if (!visible(el) || el === document.body || el === document.documentElement) {
      return;
    }
    elements.add(el);
  }

  function clearPendingNodes(nodes) {
    clearPendingElements(pendingElements(nodes));
  }

  function clearPendingUuid(uuid) {
    if (!uuid || !pending.has(uuid)) {
      return;
    }
    clearPendingElements(pending.get(uuid));
    pending.delete(uuid);
  }

  function clearPendingElements(elements) {
    for (const el of elements || []) {
      el.classList?.remove(PENDING_CLASS);
    }
  }

  function prunePending() {
    for (const [uuid, elements] of pending) {
      const alive = Array.from(elements).some((el) => el.isConnected);
      if (!alive || pending.size > 80) {
        pending.delete(uuid);
      }
      if (pending.size <= 80) {
        break;
      }
    }
  }

  function ensureTip(trans) {
    if (tipReady) {
      return;
    }
    tipReady = true;

    ignoreRuntimeUi(trans);

    const handleHoverMove = () => {
      const event = hoverEvent;
      hoverFrame = 0;
      hoverEvent = null;
      if (!event) {
        return;
      }
      if (pinned) {
        return;
      }
      const text = originalAt(event);
      if (text) {
        showTip(text, event);
        if (event.ctrlKey) {
          pinTip();
        }
      } else {
        hideTip();
      }
    };

    document.addEventListener("mousemove", (event) => {
      if (pinned) {
        return;
      }
      if (!hoverTarget(event)) {
        hideTip();
        hoverEvent = null;
        if (hoverFrame) {
          window.cancelAnimationFrame(hoverFrame);
          hoverFrame = 0;
        }
        return;
      }
      hoverEvent = event;
      if (!hoverFrame) {
        hoverFrame = window.requestAnimationFrame(handleHoverMove);
      }
    }, true);

    document.addEventListener("mouseout", () => {
      hideTip();
    }, true);
    window.addEventListener("scroll", hideTip, true);
    window.addEventListener("blur", hideTip, true);

    document.addEventListener("keydown", (event) => {
      if (event.key === "Control") {
        pinTip();
      } else if (event.key === "Escape") {
        hideTip(true);
      }
    }, true);

    document.addEventListener("mousedown", (event) => {
      if (nonPrimaryMouseEvent(event)) {
        return;
      }
      if (pinned && tip && !insideTip(event)) {
        hideTip(true);
      }
    }, true);
  }

  function steamTitlePage() {
    if (MATCH?.isSteamStoreHost?.(location.hostname)) {
      return /^\/app\/\d+(?:\/|$)/.test(location.pathname);
    }
    if (!MATCH?.isSteamCommunityHost?.(location.hostname)) {
      return false;
    }
    return /^\/(?:app|workshop)\/\d+(?:\/|$)/.test(location.pathname)
      || /^\/sharedfiles\/filedetails\/?(?:$|\?)/.test(location.pathname);
  }

  function addIgnoreClass(trans, className, fn) {
    const store = trans.ignore?.class?.data;
    if (Array.isArray(store) && store.includes(className)) {
      return;
    }
    trans.ignore?.class?.push?.(className, fn);
  }

  function addIgnoreId(trans, id) {
    const store = trans.ignore?.id;
    if (!Array.isArray(store) || store.includes(id)) {
      return;
    }
    store.push(id);
  }

  function ignoreSteamTitle(trans) {
    if (!steamTitlePage()) {
      return;
    }
    for (const className of STEAM_TITLE_IGNORE_CLASSES) {
      addIgnoreClass(trans, className, () => true);
    }
    for (const id of STEAM_TITLE_IGNORE_IDS) {
      addIgnoreId(trans, id);
    }
  }

  function ignoreRuntimeUi(trans) {
    addIgnoreClass(trans, TIP_CLASS, () => true);
    for (const className of RUNTIME_IGNORE_CLASSES) {
      addIgnoreClass(trans, className, () => true);
    }
    for (const id of RUNTIME_IGNORE_IDS) {
      addIgnoreId(trans, id);
    }
  }

  function removeSelectHost() {
    const host = document.getElementById(SELECT_HOST_ID);
    if (host) {
      host.remove();
    }
  }

  function ensureSelectHost() {
    let host = document.getElementById(SELECT_HOST_ID);
    if (!host) {
      host = document.createElement("div");
      host.id = SELECT_HOST_ID;
      host.className = SELECT_HOST_CLASS;
      host.dataset.steamBuffTranslateUi = "1";
      (document.body || document.documentElement).appendChild(host);
    } else {
      host.classList.add(SELECT_HOST_CLASS);
      host.hidden = false;
    }
    return host;
  }

  function showTip(text, event) {
    if (!tip) {
      tip = document.createElement("div");
      tip.className = TIP_CLASS;
      tip.hidden = true;
      enableOverlay(tip);
      (document.body || document.documentElement).appendChild(tip);
    }
    installTipWheel();
    tip.textContent = text;
    openOverlay(tip);
    moveTip(event);
  }

  /* 划词结果弹窗 */
  function ensureSelTip() {
    if (!selTip) {
      selTip = document.createElement("div");
      selTip.id = SEL_TIP_ID;
      selTip.className = TIP_CLASS;
      selTip.dataset.interactive = "1";
      selTip.hidden = true;
      enableOverlay(selTip);
      const body = document.createElement("div");
      body.className = SEL_BODY_CLASS;
      selTip.appendChild(body);
      selTip.addEventListener("mousedown", (event) => {
        if (event.target.closest?.(`.${SEL_CLOSE_CLASS}`)) {
          event.preventDefault();
        }
        event.stopPropagation();
      }, true);
      selTip.addEventListener("click", (event) => {
        const btn = event.target.closest?.(`.${SEL_CLOSE_CLASS}`);
        if (!btn || !selTip.contains(btn)) {
          event.stopPropagation();
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        hideSelTip();
      }, true);
      (document.body || document.documentElement).appendChild(selTip);
    }
    installSelTipWheel();
    return selTip;
  }

  function assetUrl(path) {
    try {
      return chrome.runtime.getURL(path);
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "translate", feature: "runner", event: "asset-url-failed", message: "翻译功能处理失败", level: "error", phase: "assetUrl" });
      return path;
    }
  }

  function ensureSelBody(el) {
    let body = el?.querySelector?.(`.${SEL_BODY_CLASS}`);
    if (!body) {
      body = document.createElement("div");
      body.className = SEL_BODY_CLASS;
      const close = el?.querySelector?.(`.${SEL_CLOSE_CLASS}`);
      if (close && el?.insertBefore) {
        el.insertBefore(body, close);
      } else {
        el?.appendChild?.(body);
      }
    }
    return body;
  }

  function ensureSelClose(el) {
    let btn = el?.querySelector?.(`.${SEL_CLOSE_CLASS}`);
    if (!btn) {
      btn = document.createElement("button");
      btn.className = SEL_CLOSE_CLASS;
      btn.type = "button";

      const img = document.createElement("img");
      img.alt = "";
      img.src = assetUrl(SEL_CLOSE_ICON);
      btn.appendChild(img);
      el?.appendChild?.(btn);
    }
    btn.title = uiText("close", "关闭");
    btn.setAttribute("aria-label", uiText("closeSelection", "关闭划词翻译"));
    return btn;
  }

  function selCloseMode(conf) {
    const mode = String(conf?.selectionClose || SEL_CLOSE_AUTO);
    return SEL_CLOSE_MODES.has(mode) ? mode : SEL_CLOSE_AUTO;
  }

  function applySelClose(el, conf) {
    const mode = selCloseMode(conf);
    el.dataset.closeMode = mode;
    const btn = mode === SEL_CLOSE_MANUAL ? ensureSelClose(el) : el.querySelector?.(`.${SEL_CLOSE_CLASS}`);
    if (btn) {
      btn.hidden = mode !== SEL_CLOSE_MANUAL;
    }
  }

  function autoHideSelTip() {
    if (selCloseMode(cfg()) === SEL_CLOSE_AUTO) {
      hideSelTip();
    }
  }

  function ensureSelAction() {
    if (!selAction) {
      selAction = document.createElement("button");
      selAction.id = SEL_ACTION_ID;
      selAction.className = SEL_ACTION_CLASS;
      selAction.type = "button";

      selAction.hidden = true;
      enableOverlay(selAction);
      selAction.addEventListener("mousedown", (event) => {
        event.preventDefault();
        event.stopPropagation();
      }, true);
      selAction.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        startSelContext();
      });
      selAction.addEventListener("mouseenter", () => {
        if (selCtx?.action === "hover") {
          startSelContext();
        }
      });
      (document.body || document.documentElement).appendChild(selAction);
    }
    selAction.title = uiText("translate", "翻译");
    selAction.setAttribute("aria-label", uiText("translateSelected", "翻译选中文字"));
    return selAction;
  }

  function showSelAction(ctx) {
    const el = ensureSelAction();
    el.dataset.kind = ctx.trigger;
    el.replaceChildren();
    if (ctx.trigger === "icon") {
      const img = document.createElement("img");
      img.alt = "";
      img.src = assetUrl(SEL_ICON);
      img.addEventListener("error", () => {
        if (el.dataset.kind === "icon") {
          el.textContent = "译";
        }
      }, { once: true });
      el.appendChild(img);
    }
    selCtx = ctx;
    openOverlay(el);
    placeAction(el, ctx.point);
  }

  function showSelTip(text, point, state = "", conf = cfg()) {
    const el = ensureSelTip();
    const body = ensureSelBody(el);
    selTipLabel = typeof text === "function" ? text : null;
    body.textContent = selTipLabel ? selTipLabel() : text;
    body.scrollTop = 0;
    body.scrollLeft = 0;
    applySelClose(el, conf);
    if (state) {
      el.dataset.state = state;
    } else {
      delete el.dataset.state;
    }
    el.hidden = false;
    openOverlay(el);
    placeTip(el, point);
  }

  function hideSelAction() {
    selCtx = null;
    if (selAction) {
      closeOverlay(selAction);
    }
  }

  function installTipWheel() {
    if (tipWheelReady) {
      return;
    }
    tipWheelReady = true;
    // 固定原文框后，Ctrl+滚轮必须优先滚动悬浮框，避免页面缩放或页面滚动抢走事件。
    document.addEventListener("wheel", (event) => {
      if (!pinned || !tip || tip.hidden) {
        return;
      }
      if (!event.ctrlKey && !insideTip(event)) {
        return;
      }
      scrollTip(event);
    }, { capture: true, passive: false });
  }

  function installSelTipWheel() {
    if (selTipWheelReady) {
      return;
    }
    selTipWheelReady = true;
    // 划词结果框需要独立吃掉滚轮，否则 Steam 页面会抢走滚动和点击。
    document.addEventListener("wheel", (event) => {
      if (!selTip || selTip.hidden || !insideBox(selTip, event)) {
        return;
      }
      scrollBox(selTip, event);
    }, { capture: true, passive: false });
  }

  function insideTip(event) {
    return insideBox(tip, event);
  }

  function insideBox(el, event) {
    if (!el || el.hidden) {
      return false;
    }
    if (el.contains(event.target)) {
      return true;
    }
    const rect = el.getBoundingClientRect();
    return event.clientX >= rect.left
      && event.clientX <= rect.right
      && event.clientY >= rect.top
      && event.clientY <= rect.bottom;
  }

  function scrollTip(event) {
    scrollBox(tip, event);
  }

  function scrollBox(el, event) {
    if (!el) {
      return;
    }
    const box = scrollTarget(el);
    const shiftHorizontal = event.shiftKey && !event.deltaX;
    box.scrollTop += shiftHorizontal ? 0 : event.deltaY;
    box.scrollLeft += event.deltaX || (shiftHorizontal ? event.deltaY : 0);
    event.preventDefault();
    event.stopPropagation();
  }

  function scrollTarget(el) {
    return el?.dataset?.interactive === "1"
      ? (el.querySelector?.(`.${SEL_BODY_CLASS}`) || el)
      : el;
  }

  function textNodeFromPoint(x, y) {
    if (document.caretRangeFromPoint) {
      const range = document.caretRangeFromPoint(x, y);
      return range?.startContainer?.nodeType === Node.TEXT_NODE
        ? range.startContainer
        : null;
    }
    if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(x, y);
      return pos?.offsetNode?.nodeType === Node.TEXT_NODE
        ? pos.offsetNode
        : null;
    }
    return null;
  }

  function originalAt(event) {
    const hoverEl = hoverTarget(event);
    if (!hoverEl || runtimeUi(hoverEl)) {
      return "";
    }
    const node = textNodeFromPoint(event.clientX, event.clientY);
    if (!node) {
      return "";
    }
    const text = originals.get(node);
    if (!text) {
      return "";
    }
    const el = node.parentElement;
    if (!el || runtimeUi(el) || !hoverEl.contains(el)) {
      return "";
    }
    return text;
  }

  function pinTip() {
    if (!tip || tip.hidden || pinned) {
      return;
    }
    pinned = true;
    tip.dataset.pinned = "1";
  }

  function hideTip(force = false) {
    if (pinned && !force) {
      return;
    }
    pinned = false;
    if (tip) {
      closeOverlay(tip);
      delete tip.dataset.pinned;
    }
  }

  function hideSelTip() {
    if (selController) {
      window.removeEventListener("pagehide", hideSelTip);
      selController.abort();
      selController = null;
    }
    selTipLabel = null;
    if (selTip) {
      closeOverlay(selTip);
      delete selTip.dataset.state;
      const body = ensureSelBody(selTip);
      body.scrollTop = 0;
      body.scrollLeft = 0;
      selTip.scrollTop = 0;
      selTip.scrollLeft = 0;
    }
  }

  function placeTip(el, point) {
    if (!el || !point) {
      return;
    }
    const gap = 14;
    const rect = el.getBoundingClientRect();
    let left = point.clientX + gap;
    let top = point.clientY + gap;
    if (left + rect.width > window.innerWidth - 8) {
      left = Math.max(8, point.clientX - rect.width - gap);
    }
    if (top + rect.height > window.innerHeight - 8) {
      top = Math.max(8, point.clientY - rect.height - gap);
    }
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }

  function placeAction(el, point) {
    if (!el || !point) {
      return;
    }
    const gap = 8;
    const rect = el.getBoundingClientRect();
    let left = point.clientX + gap;
    let top = point.clientY - Math.max(6, Math.round(rect.height / 2));
    if (left + rect.width > window.innerWidth - 6) {
      left = Math.max(6, point.clientX - rect.width - gap);
    }
    if (top + rect.height > window.innerHeight - 6) {
      top = Math.max(6, window.innerHeight - rect.height - 6);
    }
    if (top < 6) {
      top = 6;
    }
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }

  function moveTip(event) {
    if (!tip) {
      return;
    }
    placeTip(tip, event);
  }

  function target(node) {
    if (!node) {
      return null;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      return node.parentElement;
    }
    if (node.nodeType === Node.ATTRIBUTE_NODE) {
      return node.ownerElement;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      return node;
    }
    return null;
  }

  function runtimeUi(el) {
    // 会员检查是扩展注入的第三方订阅状态，保留原始服务名和状态文案。
    return !!el?.closest?.(`.${TIP_CLASS}, .${SEL_ACTION_CLASS}, #translateTooltip, #${SELECT_HOST_ID}`)
      || !!el?.closest?.(SUBSCRIPTION_IGNORE_SELECTOR);
  }

  function visible(el) {
    return el
      && el.isConnected
      && !SKIP_TAGS.has(el.tagName)
      && !runtimeUi(el);
  }

  function clearMark(el) {
    el.classList.remove("steam-buff-translated-content");
    el.removeAttribute(STYLE_ATTR);
    el.removeAttribute(HOVER_ATTR);
  }

  function clearable(el, node) {
    if (node.nodeType !== Node.TEXT_NODE) {
      return true;
    }
    const texts = Array.from(el.childNodes || [])
      .filter((item) => item.nodeType === Node.TEXT_NODE && clean(item.nodeValue));
    return texts.length <= 1;
  }

  function markNode(node, info, conf) {
    const el = target(node);
    if (runtimeUi(el)) {
      originals.delete(node);
      clearMark(el);
      return;
    }
    if (!visible(el)) {
      return;
    }

    const original = clean(info?.originalText);
    const result = clean(info?.resultText);
    if (!original || !result || sameText(original, result)) {
      if (clearable(el, node)) {
        clearMark(el);
      }
      return;
    }

    el.classList.add("steam-buff-translated-content");
    el.setAttribute(STYLE_ATTR, styleName(conf.style));
    if (conf.hover === false) {
      el.removeAttribute(HOVER_ATTR);
    } else if (node.nodeType === Node.TEXT_NODE) {
      el.setAttribute(HOVER_ATTR, "1");
      originals.set(node, original);
    }
  }

  function recordOriginals(trans, data) {
    if (!data || !Array.isArray(data.nodes)) {
      return;
    }
    for (const node of data.nodes) {
      if (!node || node.nodeType !== Node.TEXT_NODE) {
        continue;
      }
      const original = clean(trans.node?.get?.(node)?.originalText || node.nodeValue);
      if (original) {
        originals.set(node, original);
      }
    }
  }

  function mark(trans, conf) {
    installCss();
    if (conf.hover !== false) {
      ensureTip(trans);
    }
    const data = trans.node?.data;
    if (!data || typeof data.entries !== "function") {
      return;
    }
    for (const [node, info] of data.entries()) {
      markNode(node, info, conf);
    }
  }

  function installMarkHook(trans) {
    if (trans.steamBuffTranslateMarkHook === true) {
      return;
    }
    trans.steamBuffTranslateMarkHook = true;
    trans.lifecycle?.execute?.translateNetworkBefore?.push?.((data) => {
      call(() => recordOriginals(trans, data));
    });
    trans.lifecycle?.execute?.renderFinish?.push?.(() => {
      if (manualJob) return;
      window.setTimeout(() => {
        if (manualJob) return;
        call(() => mark(trans, cfg()));
      }, 0);
    });
  }

  function aiPerformance(conf) {
    return conf.service === AI_SERVICE && conf.aiPerformance !== false;
  }

  function steamTranslateSurface() {
    const host = location.hostname;
    return MATCH?.isSteamStoreHost?.(host)
      || MATCH?.isSteamCommunityHost?.(host)
      || MATCH?.isSteamTranslateHost?.(host);
  }

  function useViewportScheduler(conf) {
    return steamTranslateSurface() || conf.service !== AI_SERVICE || aiPerformance(conf);
  }

  function stopViewportScheduler() {
    const view = state.autoPage;
    if (!view) {
      return;
    }
    const highCount = view.high?.size || 0;
    const lowCount = view.low?.size || 0;
    if (view.timer) {
      window.clearTimeout(view.timer);
      view.timer = 0;
    }
    if (view.scrollTimer) {
      window.clearTimeout(view.scrollTimer);
      view.scrollTimer = 0;
    }
    view.io?.disconnect?.();
    view.mo?.disconnect?.();
    if (view.promote) {
      window.removeEventListener("scroll", view.promote, view.scrollOptions);
      window.removeEventListener("resize", view.promote, view.resizeOptions);
    }
    view.trans.steamBuffViewportScheduler = false;
    view.active = false;
    view.high?.clear?.();
    view.low?.clear?.();
    state.autoPage = null;
    if (state.autoPageMode === "viewport") {
      state.autoPageMode = "";
    }
    logRuntime("info", "auto-page-viewport-scheduler-stop", "翻译视口调度器已停止", {
      mode: MODE_AUTO_PAGE,
      highCount,
      lowCount,
    });
  }

  function area(el) {
    const rect = el.getBoundingClientRect?.();
    return Math.max(0, rect?.width || 0) * Math.max(0, rect?.height || 0);
  }

  function mutationRoot(body) {
    const selectors = [
      "main",
      "article",
      "[role='main']",
      "#app",
      "#root",
      "#content",
      "#main",
      "#page",
      "#container",
      "#responsive_page_template_content",
      "#StoreTemplate",
      ".page_content",
      ".content",
      ".main",
    ];
    const preferred = selectors
      .map(selector => document.querySelector(selector))
      .find(el => el && body.contains(el) && visible(el));
    if (preferred) {
      return preferred;
    }

    return Array.from(body.children || [])
      .filter(el => visible(el) && !runtimeUi(el))
      .sort((left, right) => area(right) - area(left))[0] || null;
  }

  function installViewportScheduler(trans) {
    if (state.autoPage || trans.steamBuffViewportScheduler === true) {
      return;
    }
    trans.steamBuffViewportScheduler = true;

    const view = {
      trans,
      high: new Set(),
      low: new Set(),
      sent: new WeakSet(),
      observed: new WeakSet(),
      active: false,
      timer: 0,
      scrollTimer: 0,
      io: null,
      mo: null,
      promote: null,
      root: null,
      scrollOptions: { passive: true, capture: true },
      resizeOptions: { passive: true },
    };
    state.autoPage = view;
    registerResource("viewport-scheduler", "custom", stopViewportScheduler, {
      mode: MODE_AUTO_PAGE,
    });

    const done = (data) => {
      if (state.autoPage !== view) {
        return;
      }
      if (data?.state === 4 || data?.state === 25) {
        return;
      }
      view.active = false;
      scheduleViewport(view, hasHigh(view) ? VIEW_DELAY : BACKGROUND_DELAY);
    };

    trans.lifecycle?.execute?.renderFinish?.push?.(() => done());
    trans.lifecycle?.execute?.finally?.push?.((data) => done(data));

    ready(() => {
      const body = document.body;
      if (!body || state.autoPage !== view) {
        return;
      }

      if ("IntersectionObserver" in window) {
        view.io = new IntersectionObserver((entries) => {
          if (state.autoPage !== view) {
            return;
          }
          for (const entry of entries) {
            if (entry.isIntersecting) {
              queueViewportTree(view, entry.target, VIEWPORT_SCAN_LIMIT);
            }
          }
          scheduleViewport(view, VIEW_DELAY);
        }, { root: null, rootMargin: VIEW_ROOT_MARGIN, threshold: 0 });
      }

      const observeRoot = mutationRoot(body);
      view.root = observeRoot || body;
      const onMutation = (items) => {
        if (state.autoPage === view) {
          handleMutations(view, items);
        }
      };
      if (observeRoot) {
        const utils = window.STObserverUtils;
        if (!utils?.createDebouncedObserver || !utils?.createVisibilityGatedObserver) {
          logRuntime("warn", "auto-page-observer-utils-missing", "翻译整页监听工具未就绪，跳过 DOM 监听", {
            mode: MODE_AUTO_PAGE,
            observeRoot: observeRoot?.id || observeRoot?.className || observeRoot?.tagName || "",
          });
        } else {
          const rawObserver = utils.createDebouncedObserver(onMutation, AUTO_PAGE_OBSERVER_DEBOUNCE_MS);
          // 持续监听只挂在页面语义主容器或 body 下最大的内容根节点，隐藏页先断开。
          view.mo = utils.createVisibilityGatedObserver(rawObserver, observeRoot, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: VISIBILITY_ATTRS,
          });
        }
      }

      const initialCount = queueViewportTree(view, view.root, INITIAL_VIEWPORT_SCAN_LIMIT);
      const observedCount = observeCandidateRoots(view, view.root);
      view.promote = () => scheduleViewportPromote(view);
      window.addEventListener("scroll", view.promote, view.scrollOptions);
      window.addEventListener("resize", view.promote, view.resizeOptions);
      scheduleViewport(view, 0);
      logRuntime("info", "auto-page-viewport-scheduler-start", "翻译视口调度器已启动", {
        mode: MODE_AUTO_PAGE,
        observeRoot: observeRoot?.id || observeRoot?.className || observeRoot?.tagName || "",
        highCount: view.high.size,
        lowCount: view.low.size,
        initialCount,
        observedCount,
        hasIntersectionObserver: !!view.io,
      });
    });
  }

  function handleMutations(state, items) {
    let changed = false;
    for (const item of items) {
      if (item.type === "attributes") {
        if (queueVisibleTarget(state, item.target)) {
          changed = true;
        }
        continue;
      }
      if (item.type === "characterData") {
        const node = item.target;
        if (state.trans.listener?.nodeValueChangeNeedTranslate?.(node) === false) {
          continue;
        }
        state.trans.node?.delete?.(node);
        state.sent.delete(node);
        state.high.delete(node);
        state.low.delete(node);
        queueText(state, node, nearViewport(node));
        changed = true;
        continue;
      }
      for (const node of item.addedNodes || []) {
        const queued = queueViewportTree(state, node, VIEWPORT_SCAN_LIMIT);
        if (queued > 0) {
          changed = true;
        } else {
          observeNodeForViewport(state, node);
        }
      }
      for (const node of item.removedNodes || []) {
        state.trans.node?.delete?.(node);
      }
    }
    if (changed) {
      scheduleViewport(state, VIEW_DELAY);
    }
  }

  function queueViewportTree(state, root, limit = VIEWPORT_SCAN_LIMIT) {
    const scan = {
      count: 0,
      limit,
    };
    scanViewportNode(state, root, scan);
    return scan.count;
  }

  function scanViewportNode(state, node, scan) {
    if (!node || scan.count >= scan.limit) {
      return;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      queueViewportText(state, node, scan);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE && node !== document) {
      return;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (runtimeUi(node) || !visible(node) || !rendered(node)) {
        return;
      }
      observeElement(state, node);
      if (!nearViewport(node)) {
        return;
      }
    }
    for (const child of Array.from(node.childNodes || [])) {
      scanViewportNode(state, child, scan);
      if (scan.count >= scan.limit) {
        return;
      }
    }
  }

  function queueViewportText(state, node, scan) {
    if (!nearViewport(node)) {
      observeNodeForViewport(state, node);
      return;
    }
    const highCount = state.high.size;
    const lowCount = state.low.size;
    queueText(state, node, true);
    if (state.high.size !== highCount || state.low.size !== lowCount) {
      scan.count += 1;
    }
  }

  function observeCandidateRoots(state, root, limit = OBSERVED_ELEMENT_LIMIT) {
    if (!state.io || !root) {
      return 0;
    }
    const queue = Array.from(root.children || []);
    let count = 0;
    while (queue.length && count < limit) {
      const el = queue.shift();
      if (!el || runtimeUi(el) || !visible(el) || !rendered(el)) {
        continue;
      }
      observeElement(state, el);
      count += 1;
      if (nearViewport(el) || area(el) > window.innerWidth * window.innerHeight) {
        queue.push(...Array.from(el.children || []).slice(0, 24));
      }
    }
    return count;
  }

  function observeNodeForViewport(state, node) {
    const el = target(node);
    if (el) {
      observeElement(state, el);
    }
  }

  function queueVisibleTarget(state, node) {
    const el = target(node);
    if (!el || runtimeUi(el) || !visible(el) || !rendered(el) || !nearViewport(el)) {
      return false;
    }
    // 折叠区、弹窗和分页内容常通过 class/style 切换可见性，需要重新扫描现有文本节点。
    return queueViewportTree(state, el, VIEWPORT_SCAN_LIMIT) > 0;
  }

  function queueText(state, node, high) {
    if (!translatableText(node) || state.sent.has(node) || translatedNode(state, node)) {
      return;
    }
    observeText(state, node);
    if (high) {
      state.low.delete(node);
      state.high.add(node);
      return;
    }
    if (!state.high.has(node)) {
      state.low.add(node);
    }
  }

  function translatedNode(state, node) {
    return originals.has(node) || !!state.trans.node?.get?.(node)?.resultText;
  }

  function translatableText(node) {
    return node?.nodeType === Node.TEXT_NODE
      && clean(node.nodeValue)
      && visible(target(node));
  }

  function observeText(state, node) {
    const el = target(node);
    observeElement(state, el);
  }

  function observeElement(state, el) {
    if (!state.io || !el || state.observed.has(el) || runtimeUi(el) || !visible(el)) {
      return;
    }
    state.observed.add(el);
    state.io.observe(el);
  }

  function nearViewport(node) {
    const el = target(node);
    if (!el || runtimeUi(el)) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    const margin = Number.parseInt(VIEW_ROOT_MARGIN, 10) || 0;
    return rect.bottom >= -margin
      && rect.top <= window.innerHeight + margin
      && rect.right >= 0
      && rect.left <= window.innerWidth;
  }

  function rendered(el) {
    const rects = el.getClientRects?.();
    return !!rects?.length;
  }

  function hasHigh(state) {
    return state.high.size > 0;
  }

  function scheduleViewport(view, delay) {
    if (state.autoPage !== view) {
      return;
    }
    if (view.timer) {
      return;
    }
    view.timer = window.setTimeout(() => {
      view.timer = 0;
      runViewportBatch(view);
    }, delay);
  }

  function scheduleViewportPromote(view) {
    if (state.autoPage !== view) {
      return;
    }
    if (view.scrollTimer) {
      return;
    }
    view.scrollTimer = window.setTimeout(() => {
      view.scrollTimer = 0;
      promoteVisible(view);
    }, VIEW_DELAY);
  }

  function promoteVisible(state) {
    let moved = 0;
    for (const node of Array.from(state.low)) {
      if (!translatableText(node) || state.sent.has(node)) {
        state.low.delete(node);
        continue;
      }
      if (nearViewport(node)) {
        state.low.delete(node);
        state.high.add(node);
        moved += 1;
      }
      if (moved >= VIEW_BATCH) {
        break;
      }
    }
    if (moved < VIEW_BATCH) {
      moved += queueViewportTree(state, state.root || document.body, VIEWPORT_SCAN_LIMIT - moved);
    }
    if (moved) {
      scheduleViewport(state, VIEW_DELAY);
    }
  }

  function runViewportBatch(state) {
    if (state.active) {
      return;
    }
    if (state.trans.state !== 0) {
      scheduleViewport(state, BACKGROUND_DELAY);
      return;
    }

    const high = takeBatch(state, state.high, VIEW_BATCH);
    const batch = high.length ? high : takeBatch(state, state.low, BACKGROUND_BATCH);
    if (!batch.length) {
      return;
    }

    for (const node of batch) {
      state.sent.add(node);
    }
    state.active = true;
    const conf = cfg();
    if (conf.service === AI_SERVICE && conf.aiTarget === "display")
      state.trans.to = globalThis.STI18n.translationLanguage(globalThis.STI18n.locale());
    if (!call(() => state.trans.execute(batch))) {
      state.active = false;
      scheduleViewport(state, VIEW_DELAY);
      return;
    }

    window.setTimeout(() => {
      if (state.active && state.trans.state === 0) {
        state.active = false;
        scheduleViewport(state, hasHigh(state) ? VIEW_DELAY : BACKGROUND_DELAY);
      }
    }, 80);
  }

  function takeBatch(state, queue, limit) {
    const out = [];
    while (queue.size && out.length < limit) {
      const node = queue.values().next().value;
      queue.delete(node);
      if (!translatableText(node) || state.sent.has(node)) {
        continue;
      }
      out.push(node);
    }
    return out;
  }

  function normSel(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function selectionText() {
    const selection = window.getSelection?.();
    if (!selection || selection.isCollapsed) {
      return "";
    }
    return normSel(selection.toString());
  }

  function rangeTextNodes(range) {
    const out = [];
    if (!range) {
      return out;
    }
    const root = range.commonAncestorContainer;
    if (root?.nodeType === Node.TEXT_NODE) {
      out.push(root);
      return out;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return range.intersectsNode?.(node)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });
    let node = walker.nextNode();
    while (node) {
      out.push(node);
      node = walker.nextNode();
    }
    return out;
  }

  function selectionOriginal(trans) {
    const selection = window.getSelection?.();
    if (!selection || selection.isCollapsed) {
      return "";
    }

    const list = [];
    const seen = new Set();
    for (let i = 0; i < selection.rangeCount; i += 1) {
      for (const node of rangeTextNodes(selection.getRangeAt(i))) {
        const original = normSel(originals.get(node) || trans.node?.get?.(node)?.originalText || "");
        if (original && !seen.has(original)) {
          seen.add(original);
          list.push(original);
        }
      }
    }
    return list.join("\n");
  }

  function selInfo(trans) {
    const selected = selectionText();
    if (!selected) {
      return null;
    }
    const original = selectionOriginal(trans);
    return {
      text: original || selected,
      selected,
      original,
    };
  }

  function langTo(trans, conf) {
    if (conf.service === AI_SERVICE && conf.aiTarget === "display") return conf.to;
    return trans.to
      || trans.language?.getCurrent?.()
      || conf.to
      || "chinese_simplified";
  }

  function rememberSel(key, value) {
    selCache.set(key, value);
    if (selCache.size > 120) {
      selCache.delete(selCache.keys().next().value);
    }
  }

  function selService(conf) {
    const service = String(conf?.selectionService || SELECTION_FOLLOW);
    return SELECTION_SERVICES.has(service) ? service : SELECTION_FOLLOW;
  }

  function effectiveSelService(trans, conf) {
    return createTextTranslator(trans, conf).serviceFor(selService(conf));
  }

  function selData(text, from, to, options = {}) {
    return {
      from,
      to,
      ...(options.mode ? { mode: options.mode } : {}),
      ...(options.meta && typeof options.meta === "object" ? { meta: options.meta } : {}),
      text: encodeURIComponent(JSON.stringify([text])),
    };
  }

  function selCacheContext(options = {}) {
    const meta = options.meta && typeof options.meta === "object" ? options.meta : {};
    return JSON.stringify({
      surface: options.surface,
      mode: options.mode || "",
      gameName: meta.gameName || "",
      appid: meta.appid || "",
      title: meta.title || "",
      contentType: meta.contentType || "",
    });
  }

  function edgeFrom(from) {
    return String(from || "") === "auto" ? "" : from;
  }

  function edgeCode(trans, lang) {
    if (!lang) {
      return "";
    }
    if (lang === "romance") {
      return "fr";
    }
    const map = trans.service?.edge?.language?.getMap?.();
    return map?.[lang] || lang;
  }

  function edgeUrl(trans, from, to) {
    const api = trans.service?.edge?.api?.translate;
    if (!api) {
      throw selectionError("microsoftMissing", "微软翻译接口未配置");
    }
    const src = edgeFrom(from);
    const target = edgeCode(trans, to);
    if (!target) {
      throw selectionError("microsoftLanguage", "微软翻译目标语言无效");
    }
    return api
      .replace("{from}", encodeURIComponent(src ? edgeCode(trans, src) : ""))
      .replace("{to}", encodeURIComponent(target));
  }

  function edgeText(data) {
    if (!Array.isArray(data)) {
      throw selectionError("microsoftResponse", "微软翻译响应格式异常");
    }
    return String(data[0]?.translations?.[0]?.text || "");
  }

  function resultText(data) {
    if (data?.result !== 1) {
      throw data?.info ? new Error(data.info) : selectionError("failed", "划词翻译失败");
    }
    return String(data.text?.[0] || "");
  }

  // 随包 translate.js 的公共服务 post 不返回句柄，实际 XHR 由 send 创建
  // 仅在同步提交期间收集带原文标记的翻译请求，不接管共享节点测速与初始化
  function trackVendorRequests(request, transports, start) {
    const send = request.send;
    request.send = function(url, data, input, ...args) {
      const xhr = send.call(this, url, data, input, ...args);
      if (typeof input?.text === "string") transports.push(xhr);
      return xhr;
    };
    try {
      return start();
    } finally {
      request.send = send;
    }
  }

  function abortVendorRequests(transports) {
    for (const xhr of transports) {
      if (xhr.readyState === 4) continue;
      xhr.onreadystatechange = null;
      xhr.abort();
    }
  }

  let publicTransport;

  function rememberPublicTransport(request) {
    // AI 会覆盖公共地址。测速异步回调会写回当前网页队列，独立请求只读取 vendor 的节点顺序
    publicTransport ??= {
      api: { ...request.api, connectTest: "" },
      speedDetectionControl: { ...request.speedDetectionControl },
    };
  }

  // vendor 的 translateText 按原文和目标语言共用整页缓存，无法区分服务。
  // 公告复用其表单 post，仅在同步提交期间使用公共通道，避免命中其他服务的旧译文
  function postPublicNews(trans, texts, from, to, resolve, fail) {
    const { request, service } = trans;
    rememberPublicTransport(request);
    const name = service.name;
    const { api, speedDetectionControl } = request;
    try {
      service.name = PUBLIC_SERVICE;
      Object.assign(request, publicTransport);
      request.post(request.api.translate, { from, to, text: encodeURIComponent(JSON.stringify(texts)) }, resolve, fail);
    } finally {
      service.name = name;
      Object.assign(request, { api, speedDetectionControl });
    }
  }

  function nativeRequest(trans, texts, from, to, signal, news = false) {
    const fn = trans.request?.translateText;
    if (!news && typeof fn !== "function") throw selectionError("vendorMissing", "translate.js 翻译接口未加载");
    if (!news && !trans.request.api?.translate) throw selectionError("serviceMissing", "翻译接口未配置");

    let cancel;
    return new Promise((resolve, reject) => {
      const fail = request => reject(selectionError("requestFailed", "划词翻译请求失败", request.status));
      const start = () => news
        ? postPublicNews(trans, texts, from, to, resolve, fail)
        : fn.call(trans.request, { from, to, texts }, resolve, fail);
      if (!signal) return start();
      signal.throwIfAborted();
      const transports = [];
      trackVendorRequests(trans.request, transports, start);
      if (transports.length) {
        cancel = () => {
          abortVendorRequests(transports);
          reject(signal.reason);
        };
        signal.addEventListener("abort", cancel, { once: true });
      }
    }).finally(() => {
      if (cancel) signal.removeEventListener("abort", cancel);
    });
  }

  function nativeSel(trans, text, from, to, signal) {
    return nativeRequest(trans, [text], from, to, signal).then(resultText);
  }

  function edgeRequest(trans, texts, from, to, signal) {
    const startedAt = Date.now();
    const requestId = globalThis.STLoggerFactory?.createRequestId?.();
    let cancel;
    return new Promise((resolve, reject) => {
      signal?.throwIfAborted();
      const url = edgeUrl(trans, from, to);
      const xhr = new XMLHttpRequest();
      let settled = false;
      const fail = (error, phase) => {
        if (settled) return;
        settled = true;
        loggerFor("api-request")?.error("translate-api-request-failed", "翻译接口请求失败", {
          requestId, phase, durationMs: Date.now() - startedAt,
          request: { method: "POST", endpointKey: "translate-edge", url, hasBody: true, mediaType: "application/json", params: { inputCount: texts.length } },
          response: { status: xhr.status, mediaType: xhr.getResponseHeader("content-type"), bodyLength: xhr.responseText.length }, error,
        });
        reject(error);
      };
      xhr.open("POST", url, true);
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.onreadystatechange = () => {
        if (settled || xhr.readyState !== 4) {
          return;
        }
        if (xhr.status !== 200) {
          fail(selectionError("requestFailed", "划词翻译请求失败", xhr.status), xhr.status ? "http" : "xhr-completion");
          return;
        }
        try {
          const result = JSON.parse(xhr.responseText);
          loggerFor("api-request")?.debug("translate-api-response-details", "翻译接口响应摘要", {
            requestId,
            request: { method: "POST", endpointKey: "translate-edge", url, hasBody: true, params: { inputCount: texts.length } },
            response: { status: xhr.status, bodyLength: xhr.responseText.length, ...globalThis.STLoggerSchema.resultFacts(result) },
          });
          resolve(result);
          settled = true;
        } catch (error) {
          globalThis.STLoggerSchema?.markJsonError?.(error);
          fail(error, "parse");
        }
      };
      xhr.onerror = () => fail(selectionError("requestFailed", "划词翻译请求失败"), "network");
      cancel = () => {
        if (settled) return;
        // abort 会同步触发 readyState 变化；先标记结束，避免把主动取消记录成网络错误
        settled = true;
        xhr.abort();
        reject(signal.reason);
      };
      signal?.addEventListener("abort", cancel, { once: true });
      xhr.send(JSON.stringify(texts));
    }).finally(() => {
      if (cancel) signal?.removeEventListener("abort", cancel);
    });
  }

  function edgeSel(trans, text, from, to, signal) {
    return edgeRequest(trans, [text], from, to, signal).then(edgeText);
  }

  function aiSel(text, from, to, conf, options = {}) {
    const fn = globalThis.STTranslateAI?.translate;
    if (typeof fn !== "function") {
      return Promise.reject(selectionError("aiMissing", "AI 翻译模块未加载"));
    }
    return fn(conf, selData(text, from, to, options), options).then(resultText);
  }

  function reqText(trans, text, from, to, conf, service, options = {}) {
    // Edge 的自动识别协议不同，划词请求直连 JSON 端点以避免 from=auto 触发 400。
    if (service === EDGE_SERVICE) {
      return edgeSel(trans, text, from, to, options.signal);
    }
    if (service === AI_SERVICE) {
      return aiSel(text, from, to, conf, options);
    }
    if (options.surface === "news") {
      return nativeRequest(trans, [text], from, to, options.signal, true).then(resultText);
    }
    return nativeSel(trans, text, from, to, options.signal);
  }

  function createTextTranslator(trans, conf) {
    const defaultService = selService(conf);
    const defaultTo = langTo(trans, conf);

    function serviceFor(preferred) {
      const service = String(preferred || defaultService || SELECTION_FOLLOW);
      if (service !== SELECTION_FOLLOW && SELECTION_SERVICES.has(service)) {
        return service;
      }
      const follow = String(conf?.service || trans?.service?.name || EDGE_SERVICE);
      return SELECTION_SERVICES.has(follow) && follow !== SELECTION_FOLLOW
        ? follow
        : EDGE_SERVICE;
    }

    async function translateText(text, options = {}) {
      const from = String(options.from || "auto");
      const to = String(options.to || defaultTo || "chinese_simplified");
      const service = serviceFor(options.service);
      let bindingKey = "";
      if (service === AI_SERVICE) {
        const surface = options.surface || (
          options.mode === globalThis.STTranslateAIPrompts.STEAM_NEWS_MODE ? "news" : "selection"
        );
        const binding = await globalThis.STTranslateAI.resolveBinding(surface, options);
        bindingKey = JSON.stringify([binding.serviceId, binding.serviceRevision, binding.promptId, binding.promptRevision]);
        options = { ...options, surface, binding };
      }
      const key = `${service}\n${from}\n${to}\n${selCacheContext(options)}\n${bindingKey}\n${text}`;
      options.signal?.throwIfAborted();
      if (selCache.has(key)) {
        return Promise.resolve(selCache.get(key));
      }
      // 不同取消信号的消费者不能共享底层任务，否则旧窗口关闭会取消新任务
      const pending = selPending.get(key);
      if (pending && pending.signal === options.signal) return pending.task;

      const req = reqText(trans, text, from, to, conf, service, options);
      const task = req.then((value) => {
        options.signal?.throwIfAborted();
        rememberSel(key, value);
        return value;
      }).finally(() => {
        if (selPending.get(key)?.task === task) selPending.delete(key);
      });
      selPending.set(key, { task, signal: options.signal });
      return task;
    }

    return Object.freeze({
      serviceFor,
      translateText,
    });
  }

  function textTranslator(trans, conf) {
    return createTextTranslator(trans, conf);
  }

  globalThis.STTranslateText = Object.freeze({
    createTextTranslator,
    serviceFor(trans, conf, preferred) {
      return createTextTranslator(trans, conf).serviceFor(preferred);
    },
    /** 新闻的非 AI 文本批次。合并重复项后按输入顺序展开，取消信号随原请求传递 */
    async translateBatch(trans, service, texts, from, to, signal) {
      const positions = new Map();
      for (const text of texts) if (!positions.has(text)) positions.set(text, positions.size);
      const unique = [...positions.keys()];
      let values;
      if (service === EDGE_SERVICE) {
        const rows = await edgeRequest(trans, unique, from, to, signal);
        values = rows.map(item => edgeText([item]));
      } else if (service === PUBLIC_SERVICE) {
        const response = await nativeRequest(trans, unique, from, to, signal, true);
        if (response.result !== 1) throw new Error(response.info || uiText("network", "翻译服务请求失败，请检查网络或翻译服务设置"));
        values = response.text;
      } else {
        throw selectionError("serviceMissing", "翻译接口未配置");
      }
      if (!Array.isArray(values) || values.length !== unique.length ||
          values.some(value => typeof value !== "string" || !value.trim())) {
        throw new Error(uiText("incomplete", "翻译服务返回了不完整的结果"));
      }
      return texts.map(text => values[positions.get(text)]);
    },
    translateText(trans, conf, text, options = {}) {
      return createTextTranslator(trans, conf).translateText(text, options);
    },
  });

  function transSel(trans, text, conf, signal) {
    return textTranslator(trans, conf).translateText(text, { signal });
  }

  function selTrigger(conf) {
    const value = conf?.selectionTrigger;
    if (!value) {
      return "direct";
    }
    const trigger = String(value);
    // 旧版本可能保存已移除的修饰键触发值，回落到图标模式避免误发请求。
    return SEL_TRIGGERS.has(trigger) ? trigger : "icon";
  }

  function selActionMode(conf) {
    const action = String(conf?.selectionAction || "click");
    return SEL_ACTIONS.has(action) ? action : "click";
  }

  function pointFrom(event) {
    return {
      clientX: event.clientX,
      clientY: event.clientY,
    };
  }

  function validPoint(point) {
    return Number.isFinite(point?.clientX)
      && Number.isFinite(point?.clientY)
      && point.clientX >= -16
      && point.clientY >= -16
      && point.clientX <= window.innerWidth + 16
      && point.clientY <= window.innerHeight + 16;
  }

  function rangePoint(range) {
    if (!range) {
      return null;
    }
    const rects = Array.from(range.getClientRects?.() || []);
    const rect = rects.length ? rects[rects.length - 1] : range.getBoundingClientRect?.();
    if (!rect || (!rect.width && !rect.height && !rect.left && !rect.top)) {
      return null;
    }
    return {
      clientX: rect.right || rect.left,
      clientY: rect.bottom || rect.top,
    };
  }

  function focusPoint() {
    const selection = window.getSelection?.();
    if (!selection || selection.isCollapsed || selection.rangeCount < 1) {
      return null;
    }
    try {
      if (selection.focusNode) {
        const range = document.createRange();
        range.setStart(selection.focusNode, selection.focusOffset);
        range.collapse(true);
        const point = rangePoint(range);
        range.detach?.();
        if (validPoint(point)) {
          return point;
        }
      }
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "translate", feature: "runner", event: "focus-point-failed", message: "翻译功能处理失败", level: "warn", phase: "focusPoint" });
      // 部分页选区焦点节点不可建 Range，回退到最后一个选区矩形。
    }
    return rangePoint(selection.getRangeAt(selection.rangeCount - 1));
  }

  function actionPoint(point) {
    const focus = focusPoint();
    if (validPoint(focus)) {
      return focus;
    }
    if (validPoint(point)) {
      return point;
    }
    return {
      clientX: Math.max(12, window.innerWidth - 48),
      clientY: 48,
    };
  }

  function startSel(ctx) {
    if (!ctx?.text) {
      return;
    }
    selController?.abort();
    const controller = new AbortController();
    selController = controller;
    const from = "auto";
    const to = langTo(ctx.trans, ctx.conf);
    const service = effectiveSelService(ctx.trans, ctx.conf);
    const startedAt = Date.now();
    const operationId = window.STLoggerFactory?.createOperationId?.() || "";
    hideSelAction();
    showSelTip(() => uiText("loading", "正在翻译..."), ctx.point, "loading", ctx.conf);
    logSel("info", "selection-request-start", "划词翻译开始", {
      operationId,
      service,
      from,
      to,
      trigger: ctx.trigger,
      action: ctx.action,
      textLength: ctx.text.length,
      selectedLength: ctx.selected?.length || 0,
      hasOriginal: !!ctx.original,
    });
    window.addEventListener("pagehide", hideSelTip);
    transSel(ctx.trans, ctx.text, ctx.conf, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          showSelTip(value || (() => uiText("empty", "无翻译结果")), ctx.point, "", ctx.conf);
          logSel("info", "selection-request-success", "划词翻译完成", {
            operationId,
            service,
            from,
            to,
            durationMs: Date.now() - startedAt,
            resultLength: String(value || "").length,
          });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          showSelTip(error?.localizedMessage || error?.message || (() => uiText("failed", "划词翻译失败")), ctx.point, "error", ctx.conf);
          logSel("error", "selection-request-failed", "划词翻译失败", {
            operationId,
            service,
            from,
            to,
            durationMs: Date.now() - startedAt,
            reason: errorText(error),
            error,
          });
        }
      }).finally(() => {
        if (selController === controller) {
          window.removeEventListener("pagehide", hideSelTip);
          selController = null;
        }
      });
  }

  function startSelContext() {
    if (selCtx) {
      startSel(selCtx);
    }
  }

  function buildSelContext(trans, point, conf, trigger) {
    const info = selInfo(trans);
    if (!info?.text) {
      return null;
    }
    return {
      trans,
      conf,
      trigger,
      action: selActionMode(conf),
      text: info.text,
      selected: info.selected,
      original: info.original,
      point: actionPoint(point),
    };
  }

  function handleSelEnd(trans, point, conf, trigger) {
    const ctx = buildSelContext(trans, point, conf, trigger);
    if (!ctx) {
      return;
    }
    if (trigger === "icon" || trigger === "dot") {
      showSelAction(ctx);
      return;
    }
    startSel(ctx);
  }

  function scheduleSelEnd(trans, point, conf, trigger) {
    if (selUpTimer) {
      window.clearTimeout(selUpTimer);
    }
    selUpTimer = window.setTimeout(() => {
      selUpTimer = 0;
      handleSelEnd(trans, point, conf, trigger);
    }, 35);
  }

  function cancelSelEnd() {
    if (selUpTimer) {
      window.clearTimeout(selUpTimer);
      selUpTimer = 0;
    }
  }

  function installSelection(trans) {
    if (selReady) {
      return;
    }
    selReady = true;
    installCss();
    ignoreRuntimeUi(trans);
    if (globalThis.STI18n?.CHANGE_EVENT) window.addEventListener(globalThis.STI18n.CHANGE_EVENT, () => {
      if (selAction && !selAction.hidden) ensureSelAction();
      if (!selTip || selTip.hidden) return;
      applySelClose(selTip, cfg());
      if (selTipLabel) ensureSelBody(selTip).textContent = selTipLabel();
    });

    document.addEventListener("mousedown", (event) => {
      if (nonPrimaryMouseEvent(event)) {
        cancelSelEnd();
        return;
      }
      if (runtimeUi(event.target)) {
        return;
      }
      cancelSelEnd();
      hideSelAction();
      autoHideSelTip();
    }, true);

    const finishSelection = (event) => {
      if (nonPrimaryMouseEvent(event)) {
        cancelSelEnd();
        return;
      }
      if (runtimeUi(event.target)) {
        return;
      }
      const conf = cfg();
      const trigger = selTrigger(conf);
      const point = pointFrom(event);
      // Steam 部分页面会在 mouseup 后才最终写入选区，延后一帧再读取。
      scheduleSelEnd(trans, point, conf, trigger);
    };

    document.addEventListener("mouseup", finishSelection, true);
    document.addEventListener("pointerup", finishSelection, true);

    window.addEventListener("scroll", (event) => {
      // 注: 评论区/新闻弹层内部滚动会在 capture 阶段到达 window，不能据此取消待显示的划词按钮
      if (!pageScrollEvent(event)) {
        return;
      }
      cancelSelEnd();
      hideSelAction();
      autoHideSelTip();
    }, true);
    window.addEventListener("blur", () => {
      cancelSelEnd();
      hideSelAction();
      autoHideSelTip();
    }, true);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        cancelSelEnd();
        hideSelTip();
        hideSelAction();
      }
    }, true);
  }

  function disableVendorInit(trans) {
    if (trans?.request?.api && typeof trans.request.api === "object") {
      // 第三方库保持上游原版，版本探测请求在 Steam Buff 接入层统一关闭。
      trans.request.api.init = "";
    }
  }

  function apply(trans, conf, manual = false) {
    globalThis.STTranslateVendor?.configure?.(conf);
    disableVendorInit(trans);
    if (trans.selectLanguageTag && typeof trans.selectLanguageTag === "object") {
      trans.selectLanguageTag.show = conf.select === true && conf.service !== AI_SERVICE && topFrame();
      trans.selectLanguageTag.documentId = SELECT_HOST_ID;
      if (trans.selectLanguageTag.show === true) {
        installCss();
        ensureSelectHost();
      } else {
        removeSelectHost();
      }
    }
    if (conf.local) {
      trans.language?.setLocal?.(conf.local);
    }
    const to = conf.service === AI_SERVICE && conf.aiTarget === "display"
      ? globalThis.STI18n.translationLanguage(conf.displayLocale || globalThis.STI18n.locale()) : conf.to;
    if (to) {
      if (manual) {
        // 手动任务使用设置中的目标语言，不能被 vendor 的网页语言缓存覆盖
        trans.to = to;
      } else if (conf.service === AI_SERVICE) {
        // 原生语言框会写入 translate.js 的 to 缓存，AI 模式固定回设置里的目标语言。
        trans.storage?.set?.("to", to);
        trans.to = to;
      }
      if (!manual) trans.language?.setDefaultTo?.(to);
    }
    if (conf.service === globalThis.STTranslateAI?.SERVICE) {
      rememberPublicTransport(trans.request);
      globalThis.STTranslateAI.apply(trans, conf, {
        autoPage: hasMode(conf, MODE_AUTO_PAGE),
      });
    } else if (conf.service) {
      trans.service?.use?.(conf.service);
    }
    disableVendorInit(trans);
    applyProgress(trans);
    if (trans.language && typeof trans.language === "object") {
      trans.language.translateLocal = conf.force === true;
    }
  }

  function prepareTextMode(trans) {
    globalThis.STTranslateVendor?.prepareTextMode?.(trans);
    if (trans?.listener) {
      trans.listener.use = false;
    }
    if (trans?.request?.listener) {
      trans.request.listener.use = false;
      trans.request.listener.executetime = 0;
    }
    if (trans?.whole) {
      trans.whole.isEnableAll = false;
    }
  }

  function stopAutoPage(trans) {
    stopViewportScheduler();
    globalThis.STTranslateVendor?.stopAutoPage?.(trans);
    if (trans?.listener) {
      trans.listener.use = false;
      trans.listener.reset?.();
    }
    if (trans?.request?.listener) {
      trans.request.listener.use = false;
      trans.request.listener.executetime = 0;
    }
    if (trans?.whole) {
      trans.whole.isEnableAll = false;
    }
    state.autoPageMode = "";
    runtime()?.disposeOwner?.(OWNER);
  }

  function delayedExecute(trans) {
    for (const delay of DELAYS) {
      window.setTimeout(() => {
        if (!hasMode(cfg(), MODE_AUTO_PAGE)) {
          return;
        }
        if (call(() => trans.execute?.())) {
          call(() => mark(trans, cfg()));
        }
      }, delay);
    }
  }

  function runAutoPage(trans, conf) {
    installMarkHook(trans);
    if (useViewportScheduler(conf)) {
      globalThis.STTranslateVendor?.stopAutoPage?.(trans);
      prepareTextMode(trans);
      state.autoPageMode = "viewport";
      logRuntime("info", "auto-page-start", "整页翻译启用视口调度模式", {
        mode: MODE_AUTO_PAGE,
        service: conf.service || "",
        aiPerformance: aiPerformance(conf),
      });
      installViewportScheduler(trans);
      return;
    }

    stopViewportScheduler();
    state.autoPageMode = "vendor";
    logRuntime("info", "auto-page-start", "整页翻译启用 vendor 监听模式", {
      mode: MODE_AUTO_PAGE,
      service: conf.service || "",
      aiPerformance: false,
    });
    globalThis.STTranslateVendor?.runAutoPage?.(() => {
      call(() => trans.listener?.start?.(), "vendor-dom-listener-start-failed");
      call(() => trans.request?.listener?.start?.(), "vendor-request-listener-start-failed");
      call(() => trans.listener?.addListener?.(), "vendor-dom-listener-add-failed");
      call(() => trans.request?.listener?.addListener?.(), "vendor-request-listener-add-failed");
    });
    ready(() => {
      if (!hasMode(cfg(), MODE_AUTO_PAGE)) {
        return;
      }
      if (!call(() => trans.execute?.(), "auto-page-execute-failed")) {
        return;
      }
      call(() => mark(trans, conf), "auto-page-mark-failed");
      delayedExecute(trans);
    });
  }

  function manualActive(job) {
    return !job.cancelled && location.href === job.href && document.body === job.body;
  }

  function cancelManual(job, reason) {
    if (job.cancelled) return;
    job.cancelled = true;
    job.controller.abort(reason);
    for (const finish of [...job.requests]) finish();
  }

  function yieldManual() {
    return new Promise(resolve => window.setTimeout(resolve, 0));
  }

  // 一次用户操作只遍历当前文档一次；逐段让出主线程，不注册 DOM 观察器
  async function manualNodes(job) {
    const walker = document.createTreeWalker(job.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE && (
          MANUAL_SKIP_TAGS.has(node.tagName) || node.isContentEditable
          || node.matches(MANUAL_UI_SELECTOR) || runtimeUi(node)
          || job.trans.ignore.isIgnore(node)
        )) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    let node;
    let count = 0;
    let start = performance.now();
    while ((node = walker.nextNode())) {
      if (!manualActive(job)) throw new Error(uiText("configChanged", "页面或翻译设置已变化，本次翻译已停止"));
      if (node.nodeType === Node.TEXT_NODE && /\p{L}/u.test(node.nodeValue)) {
        nodes.push({ node, text: node.nodeValue });
      }
      if (++count >= MANUAL_SCAN_LIMIT || performance.now() - start >= MANUAL_SCAN_BUDGET_MS) {
        await yieldManual();
        count = 0;
        start = performance.now();
      }
    }
    return nodes;
  }

  function manualHook(list, fn, disposers) {
    list.push(fn);
    disposers.push(() => {
      const index = list.indexOf(fn);
      if (index >= 0) list.splice(index, 1);
    });
  }

  // 字符分类无法区分无重音的法语和英语；拉丁文本交给现有服务自动识别，仍使用 vendor 分段及渲染
  function manualRecognition(job) {
    const language = job.trans.language;
    const original = language.recognition;
    const wrapped = function(text) {
      const result = original.call(this, text);
      if (!job.executing) return result;
      const latin = [result.languageArray.english, result.languageArray.romance].filter(Boolean);
      if (!latin.length) return result;
      result.languageArray.auto = {
        number: latin.reduce((sum, part) => sum + part.number, 0),
        list: latin.flatMap(part => part.list),
      };
      delete result.languageArray.english;
      delete result.languageArray.romance;
      return result;
    };
    language.recognition = wrapped;
    return () => { if (language.recognition === wrapped) language.recognition = original; };
  }

  // vendor 的 finally 只表示 execute 已返回；真正完成以 renderFinish 为准
  function manualBatch(job, entries) {
    const trans = job.trans;
    const hooks = trans.lifecycle.execute;
    const nodes = entries.map(entry => entry.node);
    const previous = new Map();
    for (const node of nodes) {
      const info = trans.node.get(node);
      if (info && (node.nodeValue === info.originalText || node.nodeValue === info.resultText)) previous.set(node, info);
      // vendor 会跳过已有 originalText 的节点；只清除此批次，允许重试及更换目标语言
      trans.node.delete(node);
    }
    return new Promise((resolve, reject) => {
      let uuid = "";
      let failure = null;
      let settled = false;
      const disposers = [];
      const finish = () => {
        if (settled) return;
        settled = true;
        for (const dispose of disposers) dispose();
        let changed = 0;
        for (const node of nodes) {
          const info = trans.node.get(node);
          const prior = previous.get(node);
          if (info?.resultText) {
            if (prior) info.originalText = prior.originalText;
            markNode(node, info, job.conf);
            if (info.originalText !== info.resultText) changed++;
          } else if (prior) {
            trans.node.set(node, prior);
          } else {
            trans.node.delete(node);
          }
        }
        job.changed += changed;
        if (job.failure || failure) reject(job.failure || failure);
        else resolve();
      };
      manualHook(hooks.trigger, (data) => {
        if (data.docs !== nodes) return false;
        uuid = data.uuid;
      }, disposers);
      manualHook(hooks.translateNetworkAfter, (data) => {
        if (data.uuid === uuid && data.result !== 1) failure = new Error(uiText("network", "翻译服务请求失败，请检查网络或翻译服务设置"));
      }, disposers);
      manualHook(hooks.renderFinish, (id) => { if (id === uuid) finish(); }, disposers);
      manualHook(hooks.finally, (data) => {
        if (data.uuid === uuid && ![18, 25].includes(data.state)) {
          failure = new Error(uiText("taskFailed", "翻译任务未能执行，请刷新网页后重试"));
          finish();
        }
      }, disposers);
      job.executing = true;
      try { trans.execute(nodes); }
      catch (error) { failure = error; finish(); }
      finally { job.executing = false; }
    });
  }

  // AI 和 Edge 共用任务信号。公共服务通过 send 收集句柄，停止时在完成回调前中止请求
  function manualRequests(job) {
    const request = job.trans.request;
    const original = request.post;
    const wrapped = function(path, data, callback, abnormal) {
      if (!job.executing || path !== request.api.translate) return original.call(this, path, data, callback, abnormal);
      let done = false;
      let timer;
      const transports = [];
      const finish = (response, input, xhr) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        job.requests.delete(cancel);
        if (!manualActive(job) || !response) response = { result: 0, info: uiText("timedOutOrStopped", "手动翻译已停止或请求超时"), from: data.from, to: data.to, text: [] };
        if (response.result === 1 && (response.from !== data.from || response.to !== data.to
          || !Array.isArray(response.text) || response.text.length !== JSON.parse(decodeURIComponent(data.text)).length
          || response.text.some(text => typeof text !== "string" || !text.trim()))) {
          response = { result: 0, info: uiText("incomplete", "翻译服务返回了不完整的结果"), from: data.from, to: data.to, text: [] };
        }
        if (response.result !== 1 && job.conf.service === AI_SERVICE) cancelManual(job);
        callback(response, input || data, xhr);
      };
      const cancel = () => {
        abortVendorRequests(transports);
        finish(null, data);
      };
      job.requests.add(cancel);
      timer = window.setTimeout(() => {
        const error = new Error(uiText("timeout", "手动翻译请求超时"));
        error.name = "TimeoutError";
        job.failure = error;
        logRuntime("error", "manual-page-timeout", "手动翻译请求超时", { error, phase: "manualRequests" });
        cancelManual(job, error);
      }, MANUAL_BATCH_TIMEOUT_MS);
      try {
        if (job.conf.service === EDGE_SERVICE) {
          // vendor 对每个 Edge 分片单独回调并填充 null，不能以首个回调结算整批
          const signal = job.controller.signal;
          return globalThis.STMicrosoftTranslate.translateBatches(JSON.parse(decodeURIComponent(data.text)), {
            signal, parallel: true, send: texts => edgeRequest(job.trans, texts, data.from, data.to, signal),
          }).then(
            text => finish({ result: 1, from: data.from, to: data.to, text }, data),
            error => {
              if (job.cancelled) return;
              job.failure = error.code === "MICROSOFT_TRANSLATION_RESPONSE"
                ? new Error(uiText("incomplete", "翻译服务返回了不完整的结果"), { cause: error }) : error;
              cancelManual(job, job.failure);
            },
          ).catch(error => {
            job.failure = error;
            cancelManual(job, error);
            globalThis.STLoggerFactory.reportError(error, { domain: "translate", feature: "runner", event: "manual-requests-failed", message: "翻译功能处理失败", level: "error", phase: "manualRequests" });
          });
        }
        if (job.conf.service === AI_SERVICE) {
          return original.call(this, path, data, finish, () => cancel(), {
            signal: job.controller.signal, binding: job.binding,
            // pushState 不触发 popstate；每个异步边界仍按当前文档核对任务，防止下一块继续发网
            checkActive: () => { if (!manualActive(job)) cancelManual(job); },
          });
        }
        return trackVendorRequests(request, transports, () =>
          original.call(this, path, data, finish, () => finish(null, data)));
      }
      catch (error) { cancel(); throw error; }
    };
    request.post = wrapped;
    return () => { if (request.post === wrapped) request.post = original; };
  }

  function waitManualIdle(job) {
    const trans = job.trans;
    if (trans.state === 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const finish = (error) => {
        window.clearTimeout(timer);
        job.requests.delete(cancel);
        const index = trans.lifecycle.execute.renderFinish.indexOf(hook);
        if (index >= 0) trans.lifecycle.execute.renderFinish.splice(index, 1);
        if (error) reject(error);
        else resolve();
      };
      const hook = () => finish();
      const cancel = () => finish(new Error(uiText("configChanged", "页面或翻译设置已变化，本次翻译已停止")));
      const timer = window.setTimeout(() => finish(new Error(uiText("busy", "已有翻译任务尚未完成，请稍后重试"))), MANUAL_BATCH_TIMEOUT_MS);
      job.requests.add(cancel);
      trans.lifecycle.execute.renderFinish.push(hook);
    });
  }

  /**
   * 强制翻译当前文档已加载文字，返回 { scanned, changed, to } 的 Promise
   * 同一任务重入复用 Promise；失败或页面/配置变化时拒绝，允许部分文字已完成
   * 复用 vendor 分语种和 DOM 渲染，只暂时暂停自动模式，不写设置或网页语言缓存
   */
  function manualPage(conf) {
    if (manualJob) return manualJob.task;
    const trans = rt();
    if (!trans || !document.body || !conf?.to || !conf.service) return Promise.reject(new Error(uiText("targetMissing", "翻译服务或目标语言未配置")));
    if (!topFrame() || globalThis.STPageContext.translateAllowed({ scope: "steam" }).allowed !== true) return Promise.reject(new Error(uiText("unsupported", "当前页面不支持手动翻译")));
    const job = { trans, href: location.href, body: document.body, cancelled: false, controller: new AbortController(), requests: new Set(), changed: 0 };
    manualJob = job;
    const onLeave = () => cancelManual(job);
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("popstate", onLeave);
    window.addEventListener("hashchange", onLeave);
    job.task = (async () => {
      stopAutoPage(trans);
      await waitManualIdle(job);
      if (!manualActive(job)) throw new Error(uiText("configChanged", "页面或翻译设置已变化，本次翻译已停止"));
      if (conf.service === AI_SERVICE && conf.ai?.enabled === true) {
        job.binding = await globalThis.STTranslateAI.resolveBinding("page");
        if (job.binding.targetLanguage) conf = { ...conf, to: job.binding.targetLanguage, displayLocale: job.binding.displayLocale };
        if (!manualActive(job)) throw new Error(uiText("configChanged", "页面或翻译设置已变化，本次翻译已停止"));
      }
      const saved = { conf: cfg(), to: trans.to, local: trans.language.local, force: trans.language.translateLocal,
        service: trans.service.name, api: { ...trans.request.api }, params: trans.request.appendParams, headers: trans.request.appendHeaders,
        classes: trans.ignore.class.data, ids: trans.ignore.id, range: trans.language.translateLanguagesRange,
        whole: { classes: trans.whole.class, tags: trans.whole.tag, ids: trans.whole.id } };
      job.conf = { ...conf, uiText: saved.conf.uiText, enabled: true, page: false, selection: false, select: false, manual: true, force: true, modes: [MODE_MANUAL] };
      globalThis.STEAM_BUFF_TRANSLATE_CONFIG = job.conf;
      let restoreRequests = () => {};
      let restoreRecognition = () => {};
      try {
        apply(trans, job.conf, true);
        // Edge service.use 会重新启用 whole；必须在配置服务后关闭，保留混合文本中的目标语言部分
        prepareTextMode(trans);
        trans.whole.class = [];
        trans.whole.tag = [];
        trans.whole.id = [];
        if (!trans.request.api.translate) throw new Error(uiText("notReady", "翻译服务未就绪，请检查服务配置"));
        trans.ignore.class.data = saved.classes.filter(name => !STEAM_TITLE_IGNORE_CLASSES.includes(name));
        trans.ignore.id = saved.ids.filter(id => !STEAM_TITLE_IGNORE_IDS.includes(id));
        trans.language.translateLanguagesRange = [];
        restoreRequests = manualRequests(job);
        restoreRecognition = manualRecognition(job);
        installCss();
        if (conf.hover !== false) ensureTip(trans);
        const entries = await manualNodes(job);
        for (let index = 0; index < entries.length; index += VIEW_BATCH) {
          if (!manualActive(job)) throw new Error(uiText("configChanged", "页面或翻译设置已变化，本次翻译已停止"));
          const batch = entries.slice(index, index + VIEW_BATCH).filter(entry => entry.node.isConnected && entry.node.nodeValue === entry.text);
          if (batch.length) await manualBatch(job, batch);
          await yieldManual();
        }
        if (!manualActive(job)) throw new Error(uiText("configChanged", "页面或翻译设置已变化，本次翻译已停止"));
        return { scanned: entries.length, changed: job.changed, to: conf.to };
      } finally {
        restoreRequests();
        restoreRecognition();
        trans.ignore.class.data = saved.classes;
        trans.ignore.id = saved.ids;
        trans.language.translateLanguagesRange = saved.range;
        trans.whole.class = saved.whole.classes;
        trans.whole.tag = saved.whole.tags;
        trans.whole.id = saved.whole.ids;
        if (cfg() === job.conf) {
          globalThis.STEAM_BUFF_TRANSLATE_CONFIG = saved.conf;
          trans.to = saved.to;
          trans.language.local = saved.local;
          trans.language.translateLocal = saved.force;
          trans.service.use(saved.service);
          Object.assign(trans.request.api, saved.api);
          trans.request.appendParams = saved.params;
          trans.request.appendHeaders = saved.headers;
        }
      }
    })().finally(() => {
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("popstate", onLeave);
      window.removeEventListener("hashchange", onLeave);
      manualJob = null;
      if (job.resume !== false && location.href === job.href && document.body === job.body) configure(cfg());
    });
    return job.task;
  }

  function configure(conf = cfg()) {
    if (manualJob && conf !== manualJob.conf) cancelManual(manualJob);
    const startedAt = Date.now();
    const trans = rt();
    if (!trans) {
      logRuntime("warn", "runner-configure-skipped", "翻译运行时配置跳过，vendor 未加载", {
        reason: "vendor-missing",
      });
      return false;
    }
    const modes = modesFrom(conf);
    state.modes = modes;
    apply(trans, conf);
    ignoreRuntimeUi(trans);
    ignoreSteamTitle(trans);

    const autoPageOn = modes.includes(MODE_AUTO_PAGE);
    if (!autoPageOn) {
      prepareTextMode(trans);
      stopAutoPage(trans);
    }
    if (modes.includes(MODE_SELECTION)) {
      call(() => installSelection(trans));
    }
    if (!modes.includes(MODE_SELECTION)) hideSelTip();
    if (autoPageOn) {
      runAutoPage(trans, conf);
    }
    state.started = true;
    logRuntime("info", "runner-configure-success", "翻译运行时配置完成", {
      modes,
      service: conf.service || "",
      selectionService: effectiveSelService(trans, conf),
      autoPage: autoPageOn,
      selection: modes.includes(MODE_SELECTION),
      manual: modes.includes(MODE_MANUAL),
      durationMs: Date.now() - startedAt,
    });
    return true;
  }

  function configLike(value) {
    return value && typeof value === "object" && (
      Array.isArray(value.modes) ||
      typeof value.mode === "string" ||
      typeof value.enabled === "boolean" ||
      typeof value.page === "boolean" ||
      typeof value.selection === "boolean" ||
      typeof value.manual === "boolean"
    );
  }

  function start(trans, conf) {
    configure(configLike(conf) ? conf : configLike(trans) ? trans : cfg());
  }

  function run() {
    const root = document.documentElement;
    if (!root || root.dataset[MARK] === "1") {
      return;
    }
    root.dataset[MARK] = "1";

    const trans = rt();
    if (!trans) {
      logRuntime("error", "vendor-missing", "翻译库未加载");
      return;
    }

    if (!globalThis[GLOBAL_MARK]) {
      globalThis[GLOBAL_MARK] = true;
    }
    globalThis[API_MARK] = Object.freeze({
      version: "steam-buff-translate-runner-v2-viewport-auto-page",
      configure,
      manualPage,
      start(transConf, conf) {
        start(transConf, conf);
      },
      stop() {
        hideSelTip();
        if (manualJob) {
          manualJob.resume = false;
          cancelManual(manualJob);
        }
        stopAutoPage(trans);
      },
      diagnostics() {
        return {
          started: state.started,
          modes: state.modes.slice(),
          autoPage: !!state.autoPage,
          autoPageMode: state.autoPageMode,
        };
      },
    });

    configure(cfg());
    logRuntime("info", "runner-start-success", "翻译运行时已启动", {
      modes: state.modes.slice(),
      autoPage: !!state.autoPage,
      selectionReady: selReady,
    });
  }

  run();
})();
