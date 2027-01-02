/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : 新版成就页的单一入口与手动、AI 翻译管理
 * @File          : 精准挂载、已保存译文展示和可取消的批量操作
 * @Read me       : 感谢使用 Steam Buff，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";
  const api = window.SteamBuff, model = window.STAchievementTranslations;
  const ID = model.FEATURE;
  const BETA_PANEL = "div.zzZHPq5ySQ8-";
  const PANEL = `div._2FqpD91Xarb7f0uIOuXFOR, ${BETA_PANEL}`;
  const STABLE_LAYOUT = {
    list: "div._1BnbXfdEvRubouJucJRU7z",
    actions: "div._1-yfCTWkj4tOFfb3EKXx6N div.Rrxq_LH_m0cYEls4MuNtG > div._1SxQuUnaM-MXeF5UfssWve",
    schemaKey: "schema",
  };
  const BETA_LAYOUT = {
    list: "div.mO--At6y9Bk-",
    actions: "div.MeE0fNNPy-8- > div.yIGUGD6-xG0- > div.h31r9FtdgH0-.AwByPYmuf2E-",
    schemaKey: "schema_v2",
  };
  const ROW = "[data-tableindex]", TITLE = "h1._12ldq1_X5RuLWAAs_ODwt7, h1.CYJ1C2fZ7fQ-", DESCRIPTION = "span.f6hU22EA7Z8peFWZVBJU, span.oDEFTUumdv8-";
  const GROUP = "div._22S4Af9ZUjd6IavgboVcEC, div._7ohU-JDDS-M-";
  const GROUP_TITLE = "span.mGlMCg85s0ULA8kYCZzMB.f6hU22EA7Z8peFWZVBJU, span.RIS7imY3rYQ-.oDEFTUumdv8-";
  const log = window.STLoggerFactory.createLogger("steam", ID);
  const uiText = (key, fallback, params) => window.STI18n.text(key, fallback, params);
  const bindLabel = window.STComponents.bindLabel;
  const tr = (key, fallback, params) => uiText("achievementTools." + key, fallback, params);
  function targetName(language) {
    return language ? uiText(`settings_field_translate_to_option_${language}`, language) : "";
  }
  function element(tag, className, text) {
    const dynamic = typeof text === "function";
    const node = api.styles.createStyledElement(tag, {}, dynamic ? undefined : text);
    if (dynamic) bindLabel(node, "textContent", text);
    if (className) node.className = className;
    return node;
  }
  function button(label, action, primary = false) {
    const node = element("button", primary ? "st-ach-button st-ach-primary" : "st-ach-button", label);
    node.type = "button"; node.dataset.action = action; return node;
  }
  function abortError() { return new DOMException(uiText("achievementManager.stoppedError", "成就翻译操作已停止"), "AbortError"); }
  // 两种新版布局共享列表与顶部操作区；AppID 来自页面组件，与封面是否存在无关
  function surface(context) {
    for (const target of context.targets || []) {
      const panel = target.querySelector(PANEL);
      if (!panel) continue;
      const layout = panel.matches(BETA_PANEL) ? BETA_LAYOUT : STABLE_LAYOUT;
      const list = panel.querySelector(layout.list), actions = panel.querySelector(layout.actions);
      const appId = api.ctx.achievementAppId(panel);
      if (list && actions) return { panel, list, actions, appId, schemaKey: layout.schemaKey };
    }
    return null;
  }
  function prepareStyle() {
    const css = api.styles.css;
    api.styles.ensureStyle("st-achievement-translation-style", css.compose(
      css.dialog({ variant: "data", closeSelectors: ".st-ach-close", layerSelectors: ".st-ach-layer", openLayerSelectors: ".st-ach-layer", surfaceSelectors: ".st-ach-dialog", openSurfaceSelectors: ".st-ach-dialog", headerSelectors: ".st-ach-head", titleSelectors: ".st-ach-head h2", width: "min(1120px, 100%)", maxHeight: "calc(100vh - 112px)", surfacePadding: "0", layerPadding: "56px 24px", layerAlign: "center" }),
      css.dialog({ variant:"data", surfaceSelectors:".st-ach-file", openSurfaceSelectors:".st-ach-file[open]", headerSelectors:".st-ach-file header", titleSelectors:".st-ach-file h2", bodySelectors:".st-ach-file-body", footerSelectors:".st-ach-file footer", surfacePadding:"0" }),
      css.button(".st-ach-button", { density: "compact" }),
      css.button(".st-ach-primary", { density: "compact", variant: "primary" }),
      css.dialog({ variant: "progress", surfaceSelectors: ".st-ach-progress", openSurfaceSelectors: ".st-ach-progress[open]", headerSelectors: ".st-ach-progress header", titleSelectors: ".st-ach-progress h2", bodySelectors: ".st-ach-progress-body", footerSelectors: ".st-ach-progress footer", surfacePadding: "0" }),
      css.button([".st-ach-actions [data-action^='clear-']:not([data-action='clear-selection'])", ".st-ach-actions [data-action='revert']"], { density:"compact", variant:"danger" }),
      css.button(".st-ach-progress-action"),
      css.button(".st-ach-progress-action[data-running]", { variant: "danger" }),
      css.progress({ trackSelectors: ".st-ach-progress-meter", fillSelectors: ".st-ach-progress-meter::-webkit-progress-value", marginTop: "0" }),
      css.field([".st-ach-layer input[type='search']", ".st-ach-layer input[type='text']", ".st-ach-layer textarea", ".st-ach-layer select"]),
      `
      .st-ach-entry { display: flex; flex: 0 0 auto; }
      .st-ach-entry .st-ach-button { height: auto; border: 0; padding: 0; border-radius: 0; color: var(--st-color-steam-blue); background: transparent; box-shadow: none; font: inherit; line-height: inherit; }
      .st-ach-entry .st-ach-button:hover:not(:disabled) { color: var(--st-color-text-primary); background: transparent; }
      .st-ach-entry .st-ach-button:focus-visible { outline: 2px solid var(--st-color-primary); outline-offset: 4px; box-shadow: none; }
      .st-ach-layer { font: var(--st-font-size-body-small)/var(--st-line-height-body) var(--st-font-family); -webkit-app-region: no-drag; overscroll-behavior: contain; }
      .st-ach-layer *, .st-ach-entry * { box-sizing: border-box; }
      .st-ach-layer [hidden] { display: none !important; }
      .st-ach-progress { max-width: calc(100% - var(--st-spacing-xl)); margin: auto; font: inherit; overscroll-behavior: contain; overflow-y: auto; }
      .st-ach-progress::backdrop { background: var(--st-color-black-alpha-55); overflow: hidden; overscroll-behavior: contain; }
      .st-ach-progress-body, .st-ach-progress-feedback { display: grid; gap: var(--st-spacing-md); overflow-wrap: anywhere; }
      .st-ach-progress-feedback { gap: var(--st-spacing-sm); }
      .st-ach-progress-body p { margin: 0; }
      .st-ach-progress-meter { appearance: none; border: 0; }
      .st-ach-progress-meter::-webkit-progress-bar { background: transparent; }
      .st-ach-progress-meter::-webkit-progress-value { transition: width var(--st-motion-fast); }
      .st-ach-progress-note { display: flex; align-items: center; gap: var(--st-spacing-sm); color: var(--st-dialog-muted-color); }
      .st-ach-progress-note[data-waiting]::before { content: ""; flex: none; width: 1em; height: 1em; box-sizing: border-box; border: 2px solid var(--st-dialog-border); border-top-color: var(--st-color-primary); border-radius: 50%; }
      .st-ach-progress-note[data-error] { color: var(--st-color-danger-text); }
      @media (prefers-reduced-motion: no-preference) {
        .st-ach-progress-note[data-waiting]::before { animation: st-ach-progress-spin 1s linear infinite; }
        @keyframes st-ach-progress-spin { to { transform: rotate(1turn); } }
      }
      @media (prefers-reduced-motion: reduce) { .st-ach-progress-meter::-webkit-progress-value { transition: none; } }
      .st-ach-dialog { display:flex; flex-direction:column; min-height:0; overflow-y:auto; overscroll-behavior:contain; color:var(--st-dialog-text-color); background:var(--st-color-steam-property-window); }
      .st-ach-head { flex:0 0 auto; gap:8px; padding:12px 16px; background:transparent; border:0; }
      .st-ach-head > div { min-width:0; margin-right:auto; }
      .st-ach-head small { display:block; color:var(--st-dialog-muted-color); overflow-wrap:anywhere; }
      .st-ach-head .st-ach-refresh { padding:4px; background:transparent; border-color:transparent; }
      .st-ach-refresh::after { content:""; width:16px; height:16px; background:currentColor; mask:url("${api.path.url("images/tabler/refresh.svg")}") center/contain no-repeat; }
      .st-ach-tools, .st-ach-selection, .st-ach-footer, .st-ach-chips, .st-ach-file-options { display:flex; align-items:center; flex-wrap:wrap; gap:8px; flex:0 0 auto; }
      .st-ach-tools { margin:0 16px; padding:6px 8px; background:var(--st-dialog-surface-raised); border-radius:var(--st-dialog-radius); border:1px solid var(--st-dialog-border); }
      .st-ach-tools::before { content:""; width:18px; height:18px; background:var(--st-color-steam-blue); mask:url("${api.path.url("images/ui/filter.svg")}") center/contain no-repeat; }
      .st-ach-tools .st-ach-button { background:transparent; color:var(--st-color-steam-blue); box-shadow:none; border:0; }
      .st-ach-chips { max-width:100%; }
      .st-ach-chips:empty { display:none; }
      .st-ach-chip { display:flex; max-width:100%; background:var(--st-dialog-surface-inset); border-radius:var(--st-control-radius); }
      .st-ach-chip .st-ach-button:first-child { max-width:min(290px,50vw); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:block; }
      .st-ach-summary { margin:10px 18px; font-size:var(--st-font-size-caption); }
      .st-ach-layer label { display:flex; align-items:center; gap:8px; }
      .st-ach-layer input[type='checkbox'] { accent-color:var(--st-color-steam-blue); margin:0; }
      .st-ach-selection, .st-ach-footer { padding:0 16px 10px; }
      .st-ach-selection input[type='search'] { min-width:0; width:min(32%,320px); }
      .st-ach-selection > [data-action='menu'] { margin-left:auto; }
      .st-ach-footer:has(.st-ach-status:empty):has([data-action='discard'][hidden]) { display:none; }
      .st-ach-pop {
        position:fixed; inset:auto; margin:0; max-height:calc(100vh - 16px); overflow:auto; width:min(344px,calc(100vw - 16px)); padding:12px;
        border:1px solid var(--st-dialog-border); border-radius:var(--st-dialog-radius); box-shadow:var(--st-dialog-panel-shadow);
        background:var(--st-color-steam-property-window); color:var(--st-dialog-text-color); font:inherit;
      }
      .st-ach-pop:popover-open, .st-ach-choices { display:grid; gap:8px; }
      .st-ach-pop strong { font-size:var(--st-font-size-caption); }
      .st-ach-actions > div { display:grid; gap:6px; grid-template-columns:repeat(2,minmax(0,1fr)); }
      .st-ach-actions > div:nth-of-type(3) { grid-template-columns:repeat(3,minmax(0,1fr)); }
      .st-ach-actions > div:first-of-type button:last-child { grid-column:1/-1; }
      .st-ach-actions button { white-space:normal; min-width:0; height:auto; min-height:var(--st-control-height-compact); }
      .st-ach-choices { max-height:32vh; overflow:auto; overflow-wrap:anywhere; }
      .st-ach-choices label { cursor:pointer; padding:4px; }
      .st-ach-choices label:hover { background:var(--st-dialog-surface-raised); }
      .st-ach-file { margin:auto; max-height:calc(100vh - 48px); color:var(--st-dialog-text-color); font:inherit; }
      .st-ach-file[open] { display:flex; flex-direction:column; }
      .st-ach-file-body { display:grid; gap:12px; min-height:0; overflow:auto; }
      .st-ach-file-options { gap:12px 16px; }
      .st-ach-file-options select { max-width:100%; width:auto; }
      .st-ach-file footer { display:flex; justify-content:end; gap:8px; }
      .st-ach-file .st-ach-file-error { color:var(--st-color-danger-text); }
      .st-ach-file .st-ach-file-warn { color:var(--st-color-warning); }
      .st-ach-file-preview { overflow:auto; max-height:44vh; }
      .st-ach-file-preview > div { display:grid; grid-template-columns:24px minmax(100px,1fr) minmax(100px,1fr) minmax(160px,1.5fr); gap:8px; border-top:1px solid var(--st-dialog-divider); padding:8px 0; overflow-wrap:anywhere; white-space:pre-wrap; }
      .st-ach-file-preview textarea { width:100%; resize:vertical; }
      .st-ach-file-preview input[type=checkbox] { align-self:start; justify-self:center; margin-top:4px; }
      .st-ach-file-preview .st-ach-file-columns { position:sticky; top:0; background:var(--st-dialog-surface); color:var(--st-dialog-muted-color); border-top:0; }
      .st-ach-file-preview small { color:var(--st-dialog-muted-color); }
      .st-ach-file-body { font-size:var(--st-font-size-body-small); grid-template-columns:minmax(0,1fr); }
      .st-ach-file-options { min-width:0; }
      .st-ach-file-options label { flex-wrap:wrap; min-width:0; }
      .st-ach-file-options label:first-child { max-width:100%; }
      .st-ach-file-options select { min-width:0; }
      .st-ach-file-name { flex:1; overflow-wrap:anywhere; color:var(--st-dialog-muted-color); }
      .st-ach-file-preview > div > div { min-width:0; }
      .st-ach-file-preview textarea { min-height:var(--st-control-height-regular); }
      @media(max-width:620px) {
        .st-ach-file-preview > div { grid-template-columns:20px minmax(0,1fr); }
        .st-ach-file-preview > div > div { grid-column:2; }
        .st-ach-file-preview .st-ach-file-columns { display:none; }
      }
      @media (prefers-reduced-motion:no-preference) {
        .st-ach-pop:popover-open { animation:st-ach-enter var(--st-motion-fast); }
        @keyframes st-ach-enter { from { opacity:0; transform:translateY(-4px); } }
      }
      .st-ach-count, .st-ach-meta { color: var(--st-color-text-muted); font-size: var(--st-font-size-caption); }
      .st-ach-workspace { display: flex; flex-direction: column; min-height: 100px; height: min(580px, 60vh); }
      .st-ach-list { overflow-y: auto; overflow-x: hidden; min-height: 0; flex: 1; overscroll-behavior: contain; overflow-anchor: none; padding: 0 16px; scrollbar-gutter: stable; }
      .st-ach-columns { position:sticky; top:0; z-index:var(--st-z-index-sticky); background:var(--st-color-steam-property-window); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; padding: 6px 0 6px 32px; color: var(--st-color-text-muted); font-size: var(--st-font-size-caption); }
      .st-ach-columns input { position:absolute; left:4px; top:50%; transform:translateY(-50%); }
      .st-ach-canvas { position: relative; width: 100%; }
      .st-ach-virtual-row { position: absolute; left: 0; right: 0; top: 0; }
      .st-ach-group { background: var(--st-color-primary-surface); border-radius: 4px; }
      .st-ach-group-toggle { display: flex; justify-content: space-between; align-items: center; flex: 1; min-width: 0; text-align: left; padding: 4px 0; border: 0; color: var(--st-color-text-primary); background: transparent; font: inherit; cursor: pointer; overflow-wrap: anywhere; }
      .st-ach-group-toggle::after { content: "▾"; }
      .st-ach-group-toggle[aria-expanded='false']::after { content: "▸"; }
      .st-ach-item { --st-ach-description-height: max(38px, 2lh); --st-ach-fields-height: calc(34px + var(--st-ach-description-height)); display: grid; grid-template-columns: 20px minmax(0, 1fr); gap: 12px; padding: 6px 0; border-bottom: 1px solid var(--st-color-border-normal); }
      .st-ach-check { align-self: start; justify-content: center; height: 30px; }
      .st-ach-fields { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: minmax(30px, auto) minmax(var(--st-ach-description-height), auto); gap: 4px 16px; min-width: 0; min-height: var(--st-ach-fields-height); }
      .st-ach-group-fields { grid-template-rows: minmax(30px, auto); min-height: 30px; }
      .st-ach-source { display: grid; grid-column: 1; grid-row: 1 / span 2; grid-template-columns: 54px minmax(0, 1fr); grid-template-rows: subgrid; column-gap: 12px; min-width: 0; }
      .st-ach-source > .st-ach-original-title { grid-column: 2; }
      .st-ach-icon { grid-column: 1; grid-row: 1 / span 2; align-self: center; width: 54px; height: 54px; object-fit: contain; background: var(--st-color-primary-surface); }
      .st-ach-original-title { display: flex; align-items: center; gap: 8px; min-width: 0; }
      .st-ach-original-title > p { flex: 1; min-width: 0; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: var(--st-font-weight-medium); }
      .st-ach-original-title .st-ach-meta { flex: 0 0 auto; }
      .st-ach-source-description { grid-column: 2; margin: 0; align-self: start; max-height: 2lh; overflow: clip; overflow-wrap: anywhere; white-space: pre-wrap; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
      .st-ach-fields [data-edit="title"] { grid-column: 2; grid-row: 1; width: 100%; min-height: 30px; height: 30px; max-height: 240px; resize: vertical; padding: 4px 8px; }
      .st-ach-fields [data-edit="description"] { grid-column: 2; grid-row: 2; width: 100%; min-height: var(--st-ach-description-height); height: var(--st-ach-description-height); max-height: 240px; resize: vertical; padding: 4px 8px; line-height: var(--st-line-height-body); }
      .st-ach-hidden { display: grid; grid-template-columns: 54px minmax(0, 1fr); align-items: center; gap: 12px; width: 100%; min-width: 0; min-height: var(--st-ach-fields-height); padding: 0; text-align: left; border: 0; background: transparent; color: var(--st-color-text-primary); font: inherit; cursor: pointer; }
      .st-ach-hidden-icon { display: grid; place-items: center; width: 54px; height: 54px; background: var(--st-color-primary-surface); font-size: 28px; color: var(--st-color-text-secondary-alt); }
      .st-ach-hidden-copy { position: relative; display: grid; align-content: center; min-width: 0; min-height: 54px; padding: 4px 8px; }
      .st-ach-hidden-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .st-ach-hidden-description { display: block; margin: 4px 0 0; color: var(--st-color-text-muted); }
      .st-ach-hidden-prompt { position: absolute; inset: 0; display: none; align-items: center; padding: 4px 8px; }
      .st-ach-hidden:not(:disabled):is(:hover, :focus-visible) .st-ach-hidden-copy { background: var(--st-color-primary-surface); }
      .st-ach-hidden:not(:disabled):is(:hover, :focus-visible) .st-ach-hidden-default { visibility: hidden; }
      .st-ach-hidden:not(:disabled):is(:hover, :focus-visible) .st-ach-hidden-prompt { display: flex; }
      .st-ach-hidden:disabled { cursor: default; opacity: .6; }
      .st-ach-footer { padding-top:10px; border-bottom: 0; border-top: 1px solid var(--st-color-border-normal); }
      .st-ach-status { flex: 1; min-width: 180px; color: var(--st-color-text-secondary-alt); margin: 0; white-space: pre-wrap; }
      .st-ach-status[data-error='true'] { color: var(--st-color-danger-soft-text); }
      .st-ach-empty { padding: 24px 16px; color: var(--st-color-text-muted); }
      @media (max-width: 680px) {
        .st-ach-layer { padding: 56px 8px; }
        .st-ach-head, .st-ach-tools, .st-ach-selection, .st-ach-footer { padding-left: 16px; padding-right: 16px; }
        .st-ach-list { padding-left: 16px; padding-right: 16px; }
        .st-ach-selection input[type='search'] { min-width: 0; width: 100%; flex-basis: 100%; }
        .st-ach-status { min-width: 0; flex-basis: 100%; }
      }
      @media (max-width: 560px) {
        .st-ach-item { --st-ach-fields-height: calc(72px + var(--st-ach-description-height) + var(--st-ach-description-height)); }
        .st-ach-fields { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(calc(34px + var(--st-ach-description-height)), auto) minmax(30px, auto) minmax(var(--st-ach-description-height), auto); }
        .st-ach-source { grid-row: 1; grid-template-rows: minmax(30px, auto) minmax(var(--st-ach-description-height), auto); row-gap: 4px; }
        .st-ach-fields [data-edit="title"] { grid-column: 1; grid-row: 2; }
        .st-ach-fields [data-edit="description"] { grid-column: 1; grid-row: 3; }
        .st-ach-group-fields { grid-template-rows: minmax(30px, auto) minmax(30px, auto); min-height: 64px; }
        .st-ach-columns { display:flex; } .st-ach-columns span:last-child { display:none; }
        .st-ach-hidden-title { flex-wrap: wrap; }
      }
      `
    ));
  }
  function start(api, _feature, _context, scope) {
    if (!api.ctx.isMainUi()) return { started: false, reason: "not-main-ui" };
    prepareStyle();
    const client = window.STAchievementDisplay.createClient();
    const display = window.STAchievementDisplay.library(api, client, log);
    const pending = new Map(), channel = new BroadcastChannel(model.CHANNEL);
    let stopped = false, mounted = null, dialog = null, host = null, sequence = 0, frame = 0;
    const dirtyRows = new Set();
    function finish(rid, response) {
      const entry = pending.get(rid); if (!entry) return;
      if (response.success) entry.resolve(response);
      else {
        const error = new Error(response.error || uiText("achievementManager.failed", "成就翻译请求失败")); error.reported = response.reported === true;
        if (response.errorName === "AchievementContextError") error.name = response.errorName;
        entry.reject(error);
      }
    }
    async function request(action, data = {}, native = false, signal) {
      if (stopped) throw abortError();
      if (!native) return client.request(action, data, signal);
      signal?.throwIfAborted();
      const rid = crypto.randomUUID(), payload = { type: action, rid, ...data };
      let timer, cancel;
      try {
        return await new Promise((resolve, reject) => {
          cancel = () => reject(signal.reason);
          timer = setTimeout(() => finish(rid, { success: false, error: uiText("achievementManager.timeout", "成就翻译请求超时，请重试") }), 20000);
          pending.set(rid, { resolve, reject, payload });
          signal?.addEventListener("abort", cancel, { once: true });
          channel.postMessage(payload);
        });
      } finally {
        signal?.removeEventListener("abort", cancel);
        clearTimeout(timer); pending.delete(rid);
      }
    }
    channel.onmessage = event => {
      const data = event.data;
      if (data?.type === "ready") {
        for (const entry of pending.values()) channel.postMessage(entry.payload);
      } else {
        const entry = pending.get(data?.rid);
        if (entry && entry.payload.appId === data.appId &&
          data.type === (entry.payload.type === "check" ? "checked" : "loaded")) finish(data.rid, data);
      }
    };
    function reportFailure(error, phase, current = mounted) {
      if (error.name === "AbortError") return;
      if (error.name === "AchievementContextError" && mounted === current && current) {
        current.ready = false; current.error = error;
        if (dialog?.current === current) renderList();
      }
      if (!error.reported) log.error("achievement-operation-failed", "成就翻译操作失败", { error, phase, appid: current?.appId });
      if (phase !== "translation-batch" && dialog?.current === current) status(error.message, true);
    }
    function assertCurrent(current) {
      if (stopped || mounted !== current || !current.panel.isConnected || !current.list.isConnected ||
        !current.appId || api.ctx.achievementAppId(current.panel) !== current.appId) {
        const error = new Error(uiText("achievementManager.unknownGame", "无法确认当前成就页面的游戏归属，请刷新或重新打开成就页面"));
        error.name = "AchievementContextError"; throw error;
      }
    }
    // 跨上下文校验期间页面仍可能切换，回复后再次检查组件身份；不以主库路由代替弹窗归属
    async function ensureContext(current, operationId, signal) {
      try {
        assertCurrent(current);
        await request("check", { appId: current.appId, operationId }, true, signal);
        assertCurrent(current);
      } catch (error) {
        if (error.name === "AchievementContextError" && mounted === current) { current.ready = false; current.error = error; }
        throw error;
      }
    }
    function writeText(node, value) {
      if (node.textContent === value) return;
      if (node.childNodes.length === 1 && node.firstChild.nodeType === 3) node.firstChild.nodeValue = value;
      else node.textContent = value;
    }
    function clearBindingMetadata(binding) {
      if (binding.title.getAttribute("title") === binding.tooltip) {
        if (binding.previousTooltip === null) binding.title.removeAttribute("title");
        else binding.title.setAttribute("title", binding.previousTooltip);
      }
      binding.row.removeAttribute("data-st-achievement-id");
      binding.row.removeAttribute("data-st-achievement-group");
    }
    function restore(binding) {
      if (binding.nameNode) {
        if (binding.nameNode.nodeValue === binding.appliedTitle) binding.nameNode.nodeValue = binding.original;
        clearBindingMetadata(binding); return;
      }
      if (binding.title.textContent === binding.appliedTitle) writeText(binding.title, binding.item.title);
      if (binding.description.textContent === binding.appliedDescription) writeText(binding.description, binding.item.description);
      clearBindingMetadata(binding);
    }
    function applyRow(current, row) {
      if (!row.isConnected || !current.list.contains(row)) return;
      const title = row.querySelector(TITLE), description = row.querySelector(DESCRIPTION);
      if (!title || !description) return;
      let binding = current.bindings.get(row);
      const isOwnText = binding && binding.title === title && binding.description === description && title.textContent === binding.appliedTitle && description.textContent === binding.appliedDescription;
      if (!isOwnText) {
        if (binding) clearBindingMetadata(binding);
        const matches = current.bySource.get(model.sourceKey({ title: title.textContent, description: description.textContent }));
        // 文本仅用来把原生可见行关联到完整列表里的唯一 ID，绝不作为持久化主键。
        // 同名同说明无法唯一关联时保持原文，管理弹窗仍可按真实 ID 编辑。
        if (!matches || matches.length !== 1) { current.bindings.delete(row); return; }
        binding = { row, title, description, item: matches[0], previousTooltip: title.getAttribute("title") };
        current.bindings.set(row, binding);
      }
      const record = current.records.get(binding.item.key);
      const translated = model.current(record, binding.item);
      binding.appliedTitle = translated ? record.translatedTitle : binding.item.title;
      binding.appliedDescription = translated ? record.translatedDescription : binding.item.description;
      binding.tooltip = `${binding.item.title}\n${binding.item.description}`;
      writeText(title, binding.appliedTitle); writeText(description, binding.appliedDescription);
      row.dataset.stAchievementId = binding.item.id;
      if (translated) title.setAttribute("title", binding.tooltip);
      else if (title.getAttribute("title") === binding.tooltip) {
        if (binding.previousTooltip === null) title.removeAttribute("title"); else title.setAttribute("title", binding.previousTooltip);
      }
    }
    function applyGroup(current, row) {
      const group = api.ctx.achievementGroup(row), title = row.querySelector(GROUP_TITLE);
      const item = group && current.entities.get(`g:${group.id}`);
      if (!item || !title) return;
      let binding = current.bindings.get(row);
      if (!binding || binding.title !== title || !title.contains(binding.nameNode) || binding.nameNode.nodeValue !== binding.appliedTitle) {
        if (binding) clearBindingMetadata(binding);
        const matches = [...title.childNodes].filter(node => node.nodeType === 3 && node.nodeValue === group.name);
        if (matches.length !== 1) { current.bindings.delete(row); return; }
        binding = { row, title, nameNode: matches[0], original: group.name, previousTooltip: title.getAttribute("title") };
        current.bindings.set(row, binding);
      }
      const record = current.records.get(item.key), translated = model.current(record, item);
      binding.appliedTitle = translated ? record.translatedTitle : binding.original; binding.tooltip = binding.original;
      if (binding.nameNode.nodeValue !== binding.appliedTitle) binding.nameNode.nodeValue = binding.appliedTitle;
      row.dataset.stAchievementGroup = item.id;
      if (translated) title.setAttribute("title", binding.tooltip);
      else if (title.getAttribute("title") === binding.tooltip) {
        if (binding.previousTooltip === null) title.removeAttribute("title"); else title.setAttribute("title", binding.previousTooltip);
      }
    }
    function applyRows() {
      frame = 0;
      const current = mounted;
      if (!current || !current.ready || document.hidden || api.ctx.achievementAppId(current.panel) !== current.appId) { dirtyRows.clear(); return; }
      for (const row of dirtyRows) if (row.matches(GROUP)) applyGroup(current, row); else applyRow(current, row);
      dirtyRows.clear();
      for (const row of current.bindings.keys()) if (!row.isConnected || !current.list.contains(row)) current.bindings.delete(row);
    }
    function enqueue(row) {
      if (!row) return;
      dirtyRows.add(row);
      if (!frame) frame = requestAnimationFrame(applyRows);
    }
    function applyVisible(current) { for (const row of current.list.querySelectorAll(`${ROW},${GROUP}`)) enqueue(row); }
    function mutations(records) {
      if (!mounted || document.hidden) return;
      for (const record of records) {
        const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
        if (!target || !mounted.list.contains(target)) continue;
        enqueue(target.closest(`${ROW},${GROUP}`));
        for (const node of record.addedNodes || []) if (node.nodeType === 1) {
          if (node.matches(`${ROW},${GROUP}`)) enqueue(node);
          else for (const row of node.querySelectorAll(`${ROW},${GROUP}`)) enqueue(row);
        }
      }
    }
    async function load(current, rebaseDrafts = false) {
      if (current.loading) return current.loading;
      current.ready = false; current.error = null;
      if (dialog?.current === current) { updateControls(); status(() => uiText("achievementManager.loading", "正在读取完整成就列表…")); }
      current.loading = (async () => {
        assertCurrent(current);
        const [native, response] = await Promise.all([request("load", { appId: current.appId }, true), request("load", { appId: current.appId })]);
        if (mounted !== current || stopped) return;
        await ensureContext(current);
        const nextLanguage = response.data.language, languageChanged = nextLanguage !== current.language, d = dialog?.current === current ? dialog : null;
        if (rebaseDrafts && d && languageChanged) {
          if (d.dirty.size) {
            const accepted = await window.STFeedback.confirm(d.root, {
              message: uiText("achievementManager.switchLanguage", "成就翻译目标语言已从 $old$ 切换到 $next$。继续刷新将丢弃 $count$ 项未保存修改，是否继续？", { old: targetName(current.language), next: targetName(nextLanguage), count: d.dirty.size }),
              confirmLabel: uiText("common_continue", "继续"),
              danger: true,
            });
            if (dialog !== d || mounted !== current || stopped) return;
            assertCurrent(current);
            if (!accepted) {
              current.ready = true;
              renderManager(true);
              status(() => uiText("achievementManager.cancelLanguage", "已取消语言切换，当前语言和未保存修改均已保留。"));
              return;
            }
          }
          discardDrafts(d);
        }
        const grouped = model.grouped(native.items, api.ctx.achievementSchema(current.list, current.appId, current.schemaKey), current.appId);
        current.items = grouped.items.map(item => ({ ...item, kind: "achievement", key: `a:${item.id}` })); current.groups = grouped.groups; current.gameName = native.gameName;
        current.itemById = new Map(current.items.map(item => [item.id, item]));
        current.pendingLanguage = null;
        current.language = nextLanguage; current.aiReady = response.data.aiReady;
        current.aiReadyByKind = response.data.aiReadyByKind;
        current.aiErrors = response.data.aiErrors;
        current.aiErrorCodes = response.data.aiErrorCodes;
        current.records = new Map(response.data.records.map(record => [`a:${record.id}`, record]));
        for (const record of response.data.groupRecords) current.records.set(`g:${record.id}`, record);
        current.entities = new Map(current.items.map(item => [item.key, item]));
        const showGroups = current.groups.length > 1 || (current.groups[0]?.id ?? 0) !== 0;
        for (const group of current.groups) {
          if (showGroups) {
            const item = { key: `g:${group.id}`, id: String(group.id), title: group.name, description: "", kind: "group", groupId: group.id };
            current.entities.set(item.key, item);
          }
        }
        current.bySource.clear(); current.itemsByGroup.clear();
        for (const item of current.items) {
          const key = model.sourceKey(item), rows = current.bySource.get(key) || [];
          rows.push(item); current.bySource.set(key, rows);
          const group = current.itemsByGroup.get(item.groupId) || [];
          group.push(item); current.itemsByGroup.set(item.groupId, group);
        }
        current.searchIndex = new Map();
        for (const item of current.entities.values()) indexSearch(current, item);
        current.error = null; current.ready = true;
        applyVisible(current);
        if (dialog?.current === current) {
          if (languageChanged) for (const [key, node] of dialog.nodes) removeNode(dialog, key, node);
          if (rebaseDrafts) for (const [key, draft] of dialog.drafts) {
            const item = current.entities.get(key), record = current.records.get(key);
            if (!item) continue;
            draft.revision = record?.revision || 0;
            draft.baseTitle = model.current(record, item) ? record.translatedTitle : "";
            draft.baseDescription = model.current(record, item) ? record.translatedDescription : "";
            draft.baseCleared = record?.cleared === true; syncDirty(key);
          }
          rebuildSelectionCounts(); renderManager(true);
        }
      })().catch(error => {
        if (mounted !== current || stopped) return;
        current.error = error;
        if (dialog?.current === current) renderList();
        reportFailure(error, "load", current);
      }).finally(() => { current.loading = null; });
      return current.loading;
    }
    function detach() {
      if (!mounted) return;
      const current = mounted; mounted = null;
      closeManager(true);
      current.observer.disconnect(); current.entry.remove();
      for (const binding of current.bindings.values()) restore(binding);
      current.bindings.clear(); dirtyRows.clear();
      if (frame) cancelAnimationFrame(frame); frame = 0;
    }
    function onSurfaceChange(active, context) {
      if (stopped) return;
      if (document.hidden) {
        if (mounted) { mounted.observer.disconnect(); mounted.paused = true; }
        host?.setTarget(null); return;
      }
      if (!active) { detach(); return; }
      const sameSurface = mounted?.panel.isConnected && mounted.list.isConnected && mounted.actions.isConnected && (context.targets || []).some(target => target.contains(mounted.panel));
      const appId = sameSurface ? api.ctx.achievementAppId(mounted.panel) : 0;
      if (sameSurface && !appId && mounted.appId) {
        // 暂时无法确认身份时保留管理器和草稿，只在首次失效时暂停并恢复属于本模块的文字
        if (!mounted.identityUnavailable) {
          mounted.identityUnavailable = true;
          for (const binding of mounted.bindings.values()) restore(binding);
          mounted.bindings.clear();
          const error = new Error(uiText("achievementManager.unknownGame", "无法确认当前成就页面的游戏归属，请刷新或重新打开成就页面"));
          error.name = "AchievementContextError";
          reportFailure(error, "identity", mounted);
        }
        return;
      }
      if (sameSurface && appId === mounted.appId) {
        if (mounted.entry.parentElement !== mounted.actions) mounted.actions.prepend(mounted.entry);
        if (mounted.identityUnavailable) { mounted.identityUnavailable = false; load(mounted); }
        if (mounted.paused) {
          mounted.paused = false;
          mounted.observer.observe(mounted.list, { characterData: true, subtree: true });
          host?.setTarget(mounted.panel); applyVisible(mounted);
          if (dialog?.current === mounted) scheduleViewport();
        }
        mutations(context.records || []); return;
      }
      detach();
      const found = surface(context);
      if (!found) { host?.setTarget(null); return; }
      const current = { ...found, generation: ++sequence, ready: false, items: [], groups: [], itemsByGroup: new Map(), entities: new Map(), searchIndex: new Map(), itemById: new Map(), records: new Map(), bySource: new Map(), bindings: new Map(), error: null, loading: null };
      const entry = element("div", "st-ach-entry");
      entry.append(button(() => uiText("settings_feature_steam_achievement_translate_name", "成就翻译"), "open"));
      entry.addEventListener("click", () => openManager(current));
      current.entry = entry; current.actions.prepend(entry);
      current.observer = new MutationObserver(mutations);
      // 原生列表会原地更新文字；childList 生命周期复用 Surface Host，这里只补文字变更。
      current.observer.observe(current.list, { characterData: true, subtree: true });
      mounted = current; host?.setTarget(current.panel);
      load(current);
    }
    function status(message, error = false, result = false) {
      if (!dialog) return;
      const resolved = typeof message === "function" ? message() : message;
      if (!error && !result && typeof message === "function") bindLabel(dialog.status, "textContent", message);
      else dialog.status.textContent = error || result ? "" : resolved;
      dialog.status.dataset.error = "false";
      if (error || result) void window.STFeedback.show(dialog.status.ownerDocument.body, { message: resolved });
    }
    function indexSearch(current, item) {
      const record = current.records.get(item.key), valid = model.current(record, item);
      current.searchIndex.set(item.key, [item.id, item.title, item.description, valid ? record.translatedTitle : "", valid ? record.translatedDescription : ""].join("\n").toLocaleLowerCase());
    }
    function detailsVisible(item) { return item.kind === "group" || !item.hidden || dialog.revealed.has(item.key); }
    function draftFor(item) {
      const d = dialog;
      if (!d.drafts.has(item.key)) {
        const record = d.current.records.get(item.key), valid = model.current(record, item);
        const title = valid ? record.translatedTitle : "", description = valid ? record.translatedDescription : "";
        d.drafts.set(item.key, { title, description, baseTitle: title, baseDescription: description, baseCleared: record?.cleared === true, clear: false, origin: valid ? record.origin : "manual", provider: valid ? model.providerOf(record) : undefined, revision: record?.revision || 0, pendingTranslation: false });
      }
      return d.drafts.get(item.key);
    }
    function discardDrafts(d) {
      for (const key of d.autoSelected) d.selected.delete(key);
      d.drafts.clear(); d.dirty.clear(); d.autoSelected.clear(); d.selectedDirty = 0;
    }
    // 编辑和选择只维护增量计数，不随每次按键扫描全部草稿或整个分组。
    function syncDirty(key, d = dialog) {
      const draft = d.drafts.get(key), before = d.dirty.has(key);
      const changed = !!draft && (draft.pendingTranslation || draft.title !== draft.baseTitle || draft.description !== draft.baseDescription || (draft.clear && !draft.baseCleared && !!draft.revision));
      if (changed) d.dirty.add(key); else d.dirty.delete(key);
      if (d.selected.has(key) && changed !== before) d.selectedDirty += changed ? 1 : -1;
    }
    function setSelected(key, selected, automatic = false) {
      const d = dialog, before = d.selected.has(key);
      // 手动选择拥有优先权，即使全选没有改变勾选值，也不能再被“恢复原值”撤销。
      if (!automatic || !selected) d.autoSelected.delete(key);
      if (before === selected) return;
      const delta = selected ? 1 : -1;
      if (d.filteredKeys.has(key)) {
        const groupId = d.current.entities.get(key).groupId;
        d.filteredSelected += delta;
        d.selectionCounts.set(groupId, (d.selectionCounts.get(groupId) || 0) + delta);
      }
      if (selected) { d.selected.add(key); if (automatic) d.autoSelected.add(key); } else d.selected.delete(key);
      if (d.dirty.has(key)) d.selectedDirty += delta;
    }
    function rebuildSelectionCounts() {
      if (!dialog) return;
      const d = dialog; d.selectionCounts.clear(); d.selectedDirty = 0;
      for (const key of d.selected) {
        const item = d.current.entities.get(key);
        if (!item) { d.selected.delete(key); d.autoSelected.delete(key); continue; }
        if (d.dirty.has(key)) d.selectedDirty++;
      }
    }
    function closeManager(force = false) {
      if (!dialog) return;
      if (!force && dialog.dirty.size) {
        dialog.discard.hidden = false; status(() => uiText("achievementManager.unsaved", "有译文修改尚未保存。请先保存，或选择“放弃修改并关闭”。"), true); return;
      }
      const d = dialog; dialog = null;
      if (d.job) cancelTranslation(d.job);
      if (d.transfer) d.transfer.close();
      closeProgress(d);
      window.STFeedback.dismiss(d.root);
      if (d.scrollFrame) cancelAnimationFrame(d.scrollFrame);
      if (d.filterFrame) cancelAnimationFrame(d.filterFrame);
      d.resize.disconnect(); d.viewportResize.disconnect(); d.lifecycle.close(); d.root.remove();
    }
    // 离散字段同一组多选取并集，条件之间取交集。正则仅在应用时编译
    function filters(d) {
      const all = new Map(), bar = element("div", "st-ach-tools"), chips = element("div", "st-ach-chips");
      const add = button(() => tr("addFilter","＋ 添加筛选"), "add-filter");
      const form = element("form", "st-ach-pop st-ach-filter");
      const field = element("select"), operator = element("select"), value = element("input"), choices = element("div", "st-ach-choices");
      value.type = "text";
      for (const [node, name] of [[field,tr("field","筛选字段")],[operator,tr("operator","匹配方式")],[value,uiText("steam_independentName_filterValue","筛选值")]]) node.setAttribute("aria-label", name);
      const apply = button(() => tr("applyFilter","应用筛选"), "apply-filter", true);
      apply.type = "submit";
      const title = element("strong","", () => uiText("steam_independentName_filter","筛选"));
      form.append(title, field, operator, value, choices, apply);
      popover(add, form);
      bar.append(chips, add, form);
      const options = () => ({
        status: [uiText("achievementManager_status","翻译状态"), { missing:uiText("achievementManager_untranslated","未翻译"), translated:uiText("steam_gamepad_translated","已翻译"), changed:uiText("achievementManager_changed","原文已变化") }],
        save: [tr("saveState","保存状态"), { dirty:uiText("achievementManager_draft","待保存"), saved:tr("clean","无待保存修改") }],
        source: [tr("source","翻译来源"), { manual:tr("manual","手动翻译"), ai:tr("ai","AI 翻译"), microsoft:uiText("translate_microsoft","微软翻译"), index:"Index-Translate" }],
        unlock: [tr("unlock","解锁状态"), { yes:tr("unlocked","已解锁"), no:tr("locked","未解锁") }],
        hidden: [tr("visibility","隐藏状态"), { yes:uiText("achievementManager_hidden","隐藏成就"), no:tr("visible","非隐藏成就") }],
        ...(hasGroups(d) && { group: [uiText("achievementManager_groups","成就分组"), Object.fromEntries(d.current.groups.map(g => [g.id,displayGroup(g)]))] }),
        selected: [tr("selection","勾选状态"), { yes:tr("checked","已勾选"), no:tr("unchecked","未勾选") }],
        kind: [tr("kind","条目类型"), { achievement:uiText("achievementManager_item","成就"), group:tr("group","分组名称") }],
        title: [tr("originalName","原文名称")], description: [tr("originalDesc","原文说明")],
        translatedTitle: [uiText("achievementManager_name","译文名称")], translatedDescription: [uiText("achievementManager_description","译文说明")],
        id: [tr("id","成就 ID")],
      });
      const operators = () => ({ contains:uiText("common_included","包含"), excludes:uiText("common_notIncluded","不包含"), equals:uiText("steam_independentName_filterOpEquals","等于"),
        prefix:uiText("steam_independentName_filterOpStartsWith","以…开头"), regex:tr("regex","正则"), empty:uiText("steam_independentName_filterOpEmpty","为空"), filled:uiText("steam_independentName_filterOpNotEmpty","不为空") });
      function edit() {
        const [,items] = options()[field.value], rule = all.get(field.value);
        choices.hidden = !items; operator.hidden = !!items; choices.replaceChildren(); operator.replaceChildren();
        if (items) {
          for (const [id, label] of Object.entries(items)) {
            const row = element("label"), check = element("input");
            check.type = "checkbox"; check.value = id; check.checked = !!rule?.values.has(id);
            row.append(check, element("span", "", label)); choices.append(row);
          }
        } else {
          for (const [op,label] of Object.entries(operators())) operator.add(new Option(label, op));
          operator.value = rule?.op || "contains";
        }
        value.value = rule?.text || ""; value.setCustomValidity(""); mode();
      }
      function mode() {
        value.hidden = operator.hidden || ["empty","filled"].includes(operator.value);
        value.required = !value.hidden;
        value.setCustomValidity("");
        apply.disabled = !choices.hidden && !choices.querySelector(":checked");
      }
      function refresh() {
        const fields = options(), ops = operators();
        if (form.matches(":popover-open")) form.hidePopover();
        field.replaceChildren();
        for (const [id,[label]] of Object.entries(fields)) field.add(new Option(label,id));
        chips.replaceChildren();
        for (const [id,rule] of all) {
          if (!fields[id]) { all.delete(id); continue; }
          const [label,items] = fields[id];
          const detail = items ? Array.from(rule.values, key => items[key] ?? key).join(" / ") : ops[rule.op] + " " + rule.text;
          const chip = element("span", "st-ach-chip");
          const change = button(label + " · " + detail, "edit-filter"), remove = button("×", "remove-filter");
          change.title = change.textContent;
          remove.title = uiText("steam_independentName_removeFilter","移除筛选") + " · " + label; remove.setAttribute("aria-label", remove.title);
          change.onclick = () => { field.value = id; add.click(); };
          remove.onclick = () => { all.delete(id); changed(); };
          chip.append(change, remove); chips.append(chip);
        }
      }
      function changed() { refresh(); d.list.scrollTop = 0; renderList(); add.focus(); }
      form.addEventListener("beforetoggle", e => { if (e.newState === "open") edit(); });
      field.onchange = edit; operator.onchange = mode; choices.onchange = mode;
      value.oninput = () => value.setCustomValidity("");
      form.onsubmit = e => {
        e.preventDefault();
        const op = operator.value, text = value.hidden ? "" : value.value;
        const values = new Set(Array.from(choices.querySelectorAll(":checked"), n => n.value));
        let regex;
        if (op === "regex") {
          try { regex = new RegExp(text, "iu"); }
          catch (error) {
            if (!(error instanceof SyntaxError)) throw error;
            value.setCustomValidity(tr("badRegex","正则表达式无效")); value.reportValidity(); return;
          }
        }
        all.set(field.value, { op, text, values, regex, term:text.toLocaleLowerCase() });
        changed();
      };
      function matches(item, record, draft, valid) {
        const dirty = d.dirty.has(item.key);
        for (const [id,rule] of all) {
          const yes = v => v ? "yes" : "no";
          let actual;
          switch (id) {
            case "status": actual = valid ? "translated" : record && !record.cleared ? "changed" : "missing"; break;
            case "save": actual = dirty ? "dirty" : "saved"; break;
            case "source": {
              const entry = dirty ? draft : valid ? record : null;
              if (!entry || entry.clear) return false;
              actual = model.providerOf(entry) ?? entry.origin; break;
            }
            case "unlock": if (item.kind === "group") return false; actual = yes(item.unlocked); break;
            case "hidden": if (item.kind === "group") return false; actual = yes(item.hidden); break;
            case "selected": actual = yes(d.selected.has(item.key)); break;
            case "group": actual = String(item.groupId); break;
            case "kind": actual = item.kind; break;
            default: {
              if (id === "id" ? item.kind === "group" : !detailsVisible(item)) return false;
              const raw = id === "translatedTitle" ? (draft ? draft.title : valid ? record.translatedTitle : "")
                : id === "translatedDescription" ? (draft ? draft.description : valid ? record.translatedDescription : "") : item[id];
              const s = raw.toLocaleLowerCase(), { op, term } = rule;
              if (!(op === "contains" ? s.includes(term) : op === "excludes" ? !s.includes(term) : op === "prefix" ? s.startsWith(term)
                : op === "regex" ? rule.regex.test(raw) : op === "empty" ? !s : op === "filled" ? !!s : s === term)) return false;
              continue;
            }
          }
          if (!rule.values.has(actual)) return false;
        }
        return true;
      }
      return { bar, add, refresh, matches, all };
    }
    function hasGroups(d) { return d.current.groups.length > 1 || (d.current.groups.length === 1 && d.current.groups[0].id !== 0); }

    // 浮层随弹窗销毁；关闭菜单优先于关闭编辑器
    function popover(trigger, panel) {
      panel.popover = "auto"; trigger.setAttribute("aria-expanded","false");
      panel.addEventListener("toggle", () => trigger.setAttribute("aria-expanded", String(panel.matches(":popover-open"))));
      trigger.popoverTargetElement = panel;
      function position() {
        const rect = trigger.getBoundingClientRect(), left = panel.tagName === "FORM" ? rect.left : rect.right - panel.offsetWidth;
        panel.style.left = Math.max(8, Math.min(left, innerWidth - panel.offsetWidth - 8)) + "px";
        panel.style.top = Math.max(8, Math.min(rect.bottom + 6, innerHeight - panel.offsetHeight - 8)) + "px";
      }
      panel.addEventListener("change", event => { if (event.target.tagName === "SELECT") position(); });
      trigger.onclick = event => {
        event.preventDefault();
        if (panel.matches(":popover-open")) { panel.hidePopover(); return; }
        panel.showPopover();
        position();
        panel.querySelector("select,button:enabled")?.focus({ preventScroll:true });
      };
    }

    function openManager(current) {
      if (stopped || mounted !== current) return;
      if (dialog) { dialog.lifecycle.focusInitial(); return; }
      if (current.pendingLanguage) { current.language = current.pendingLanguage; current.pendingLanguage = null; }
      const root = element("div", "st-ach-layer"), box = element("section", "st-ach-dialog");
      window.STTheme.applyCssVariables(root, window.STTheme.flatDialogVariables);
      root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-labelledby", "st-ach-title"); root.tabIndex = -1;
      const head = element("header", "st-ach-head"), heading = element("div"), title = element("h2", "", () => uiText("achievementManager.title", "Steam Buff · 成就翻译")); title.id = "st-ach-title";
      const subtitle = element("small", "st-ach-meta"); heading.append(title, subtitle);
      const refresh = button("", "refresh"), close = button("", "close");
      for (const [node, label] of [[refresh, () => uiText("common_refresh","刷新")],[close, () => uiText("settings_shell_close","关闭")]]) {
        bindLabel(node,"title",label); bindLabel(node,"aria-label",label);
      }
      refresh.className = "st-ach-button st-ach-refresh"; close.className = "st-ach-close";
      head.append(heading, refresh, close);
      const search = element("input"); search.type = "search";
      bindLabel(search, "placeholder", () => uiText("achievementManager.searchHint", "搜索原文、译文或成就 ID"));
      bindLabel(search, "aria-label", () => uiText("achievementManager.search", "搜索成就"));
      const selection = element("div", "st-ach-selection"), toggle = button(() => uiText("steam_independentName_bulk_menu","批量操作") + " ▾", "menu");
      const menu = element("div","st-ach-pop st-ach-actions");
      popover(toggle, menu);
      const select = button(() => uiText("common_selectAll", "全选"), "select"), invert = button(() => uiText("common_invertSelection", "反选"), "invert"), clearSelection = button(() => uiText("achievementManager.deselect", "取消勾选"), "clear-selection");
      bindLabel(select, "title", () => uiText("achievementManager.selectHint", "勾选全部筛选结果，包含隐藏成就与分组名称"));
      const ai = button(() => uiText("achievementManager.aiTranslate", "AI翻译"), "ai");
      const microsoft = button(() => uiText("translate.microsoft", "微软翻译"), "microsoft");
      const save = button(() => uiText("achievementManager.saveSelected", "保存选中"), "save", true);
      const index = button("Index-Translate","index"), clear = button(() => tr("clearTranslations","清空译文"),"clear-translations");
      const revert = button(() => tr("revert","放弃选中修改"),"revert");
      const clearGroups = button(() => tr("clearGroups","清空分组译名"),"clear-groups");
      const clearItems = button(() => tr("clearItems","清空成就译文"),"clear-items");
      const read = button(() => uiText("common.import","导入"),"import"), write = button(() => uiText("common.export","导出"),"export");
      function section(label, ...buttons) {
        const group = element("div"); group.append(...buttons); menu.append(element("strong","",label),group);
      }
      section(() => uiText("translateRunner_translate","翻译"),ai,microsoft,index);
      section(() => uiText("common_clear","清空"),clear,revert,clearItems,clearGroups);
      section(() => uiText("common_select","选择"),select,invert,clearSelection);
      section(() => uiText("steam_libraryCustomName_typeOther","其他"),read,write);
      const count = element("span","st-ach-count"), summary = element("div","st-ach-summary");
      selection.append(save, count, toggle, menu, search);
      const workspace = element("div", "st-ach-workspace"), list = element("div", "st-ach-list"), content = element("div", "st-ach-canvas");
      const columns = element("div", "st-ach-columns"); const checkAll = element("input"); checkAll.type = "checkbox";
      bindLabel(checkAll,"aria-label", () => uiText("steam_dlcNames_select","全选筛选结果")); columns.append(checkAll); columns.append(element("span", "", () => uiText("achievementManager.source", "原文")), element("span", "", () => uiText("achievementManager.translation", "译文")));
      bindLabel(list, "aria-label", () => uiText("achievementManager.list", "成就翻译列表")); list.setAttribute("role", "list"); list.append(columns, content); workspace.append(list);
      const footer = element("footer", "st-ach-footer"), message = element("p", "st-ach-status"); message.setAttribute("role", "status"); message.setAttribute("aria-live", "polite");
      const discard = button(() => uiText("achievementManager.discard", "放弃修改并关闭"), "discard"); discard.hidden = true;
      footer.append(message, discard); box.append(head, summary, selection, workspace, footer); root.append(box); document.body.append(root);
      const d = dialog = { root, current, subtitle, search, refresh, ai, microsoft, index, toggle, menu, clear, revert, clearGroups, clearItems, read, write, summary, checkAll, save, select, invert, clearSelection, progress: null, count, status: message, discard, list, columns, content,
        drafts: new Map(), dirty: new Set(), selected: new Set(), autoSelected: new Set(), selectionCounts: new Map(), selectedDirty: 0, revealed: new Set(), collapsed: new Set(), nodes: new Map(), views: new Map(),
        entries: [], filtered: [], window: window.STVirtualList.createMeasuredWindow(), scrollFrame: 0, filterFrame: 0, focusAfterReveal: null, width: list.clientWidth, job: null, saving: false };
      d.filters = filters(d); summary.before(d.filters.bar);
      // 正在输入时不移走当前行，完成编辑后刷新受草稿影响的筛选
      list.addEventListener("change", event => {
        if (event.target.dataset.edit && (d.filters.all.size || search.value)) renderList();
      });
      checkAll.onchange = () => {
        for (const key of d.filtered) setSelected(key, checkAll.checked);
        selectionChanged(d);
      };
      d.lifecycle = window.STDialogLifecycle.open({ root, trap: box, initial: search, isActive: () => !d.progress && !d.transfer && !root.querySelector(":popover-open, dialog[open]"), onEscape: () => closeManager(), restore: current.entry.querySelector("button") });
      d.resize = new ResizeObserver(entries => {
        if (dialog !== d || document.hidden) return;
        let changed = false;
        // 先完成测量，再在下一帧统一写位置，不交错读写布局。
        for (const entry of entries) if (d.window.measure(entry.target.dataset.key, entry.target.getBoundingClientRect().height)) changed = true;
        if (changed) scheduleViewport();
      });
      d.viewportResize = new ResizeObserver(() => {
        if (dialog !== d || document.hidden) return;
        const width = list.clientWidth;
        if (Math.abs(width - d.width) > 1) { d.width = width; renderList(true); }
        else scheduleViewport();
      });
      d.viewportResize.observe(list);
      root.addEventListener("click", clickManager);
      list.addEventListener("scroll", scheduleViewport, { passive: true }); root.addEventListener("focusout", scheduleViewport);
      search.addEventListener("input", () => {
        if (d.filterFrame) cancelAnimationFrame(d.filterFrame);
        d.filterFrame = requestAnimationFrame(() => { d.filterFrame = 0; if (dialog === d) { list.scrollTop = 0; renderList(); } });
      });
      root.addEventListener("change", event => {
        const input = event.target;
        if (!input.matches("input[data-check]")) return;
        const item = current.entities.get(input.dataset.check);
        const keys = item?.kind === "group" ? d.keysByGroup.get(item.groupId) : [input.dataset.check];
        for (const key of keys || []) setSelected(key, input.checked);
        selectionChanged(d);
      });
      root.addEventListener("input", event => {
        const input = event.target, key = input.closest("[data-key]")?.dataset.key;
        if (!key || !["title", "description"].includes(input.dataset.edit)) return;
        const item = current.entities.get(key); if (!item || !detailsVisible(item)) return;
        const draft = draftFor(item); draft[input.dataset.edit] = input.value; draft.origin = "manual"; draft.provider = undefined; draft.pendingTranslation = false; draft.clear = false;
        syncDirty(key);
        // 只自动选择当前草稿；分组名称不能借此勾选整个分组，输入节点也不重建。
        if (d.dirty.has(key)) setSelected(key, true, true);
        else if (d.autoSelected.has(key)) setSelected(key, false, true);
        updateControls();
      });
      renderManager(true); d.lifecycle.focusInitial();
      if (current.error) { status(current.error.message, true); load(current); }
    }
    function recordStatus(item) {
      const d = dialog, draft = d.drafts.get(item.key), record = d.current.records.get(item.key);
      if (d.dirty.has(item.key)) {
        if (draft.clear) return uiText("achievementManager.cleared", "待清除 · 尚未保存");
        if (draft.provider === "index") return tr("indexDraft","Index-Translate · 尚未保存");
        if (draft.provider === "microsoft") return uiText("achievementManager.microsoftDraft", "微软译文 · 尚未保存");
        return draft.origin === "ai" ? uiText("achievementManager.aiDraft", "AI 草稿 · 尚未保存") : uiText("achievementManager.manualDraft", "手动修改 · 尚未保存");
      }
      if (!record || record.cleared) return uiText("achievementManager.untranslated", "未翻译");
      if (!model.current(record, item)) return uiText("achievementManager.changed", "原文已变化");
      const provider = model.providerOf(record);
      if (provider === "index") return "Index-Translate";
      if (provider === "microsoft") return uiText("achievementManager.microsoft", "微软译文");
      return record.origin === "ai" ? uiText("achievementManager.ai", "AI 译文") : uiText("achievementManager.manual", "手动译文");
    }
    function displayGroup(group) {
      const item = dialog.current.entities.get(`g:${group.id}`), record = dialog.current.records.get(item?.key);
      return item && model.current(record, item) ? record.translatedTitle : group.defaultName ? uiText("achievementManager.baseGame", "基础游戏") : group.name;
    }
    function matches(item, query) {
      const d = dialog, draft = d.drafts.get(item.key), record = d.current.records.get(item.key), valid = model.current(record, item);
      if (!d.filters.matches(item, record, draft, valid)) return false;
      if (!query) return true;
      if (!detailsVisible(item)) return `${item.id}\n${uiText("achievementManager.hidden", "隐藏成就")}`.toLocaleLowerCase().includes(query);
      return d.current.searchIndex.get(item.key).includes(query) || !!draft && `${draft.title}\n${draft.description}`.toLocaleLowerCase().includes(query);
    }
    function renderList(clearMeasurements = false) {
      if (!dialog) return;
      const d = dialog, query = d.search.value.trim().toLocaleLowerCase();
      d.entries = []; d.filtered = []; d.keysByGroup = new Map(); d.selectionCounts.clear(); d.filteredSelected = 0;
      for (const group of d.current.groups) {
        const groupItem = d.current.entities.get(`g:${group.id}`), rows = [];
        for (const item of d.current.itemsByGroup.get(group.id) || []) if (matches(item, query)) rows.push(item.key);
        const groupMatches = !!groupItem && matches(groupItem, query);
        if (!rows.length && !groupMatches) continue;
        if (groupItem) d.entries.push(groupItem.key);
        if (!d.collapsed.has(group.id)) d.entries.push(...rows);
        // 标题行可为筛选命中的子项保留上下文，分组勾选与半选只计算命中项
        if (groupMatches) rows.unshift(groupItem.key);
        d.keysByGroup.set(group.id, rows);
        let count = 0;
        for (const key of rows) {
          d.filtered.push(key);
          if (d.selected.has(key)) count++;
        }
        d.selectionCounts.set(group.id, count); d.filteredSelected += count;
      }
      d.filteredKeys = new Set(d.filtered);
      d.summary.textContent = tr("stats","总 $total$ 项 · 筛选后 $filtered$ 项 · 已翻译 $translated$ 项", {
        total:d.current.entities.size, filtered:d.filtered.length, translated:d.translated,
      });
      const narrow = window.innerWidth <= 560;
      d.window.reset(d.entries, key => d.current.entities.get(key).kind === "group" ? (narrow ? 78 : 44) : (narrow ? 162 : 90), clearMeasurements);
      for (const [key, node] of d.nodes) if (d.window.indexOf(key) === undefined) removeNode(d, key, node);
      renderViewport(); updateControls();
    }
    function removeNode(d, key, node) { d.resize.unobserve(node); node.remove(); d.nodes.delete(key); d.views.delete(key); }
    function scheduleViewport() {
      if (!dialog || dialog.scrollFrame) return;
      const d = dialog; d.scrollFrame = requestAnimationFrame(() => { d.scrollFrame = 0; if (dialog === d) renderViewport(); });
    }
    function renderViewport() {
      if (!dialog || document.hidden) return;
      // 紧凑行缩短像素预留，只挂载视口附近表单；列标题占用的高度不参与行索引。
      const d = dialog, range = d.window.range(Math.max(0, d.list.scrollTop - d.columns.clientHeight), d.list.clientHeight, 400), indices = [];
      for (let i = range.start; i < range.end; i++) indices.push(i);
      const focused = document.activeElement?.closest(".st-ach-virtual-row")?.dataset.key, pinned = focused && d.window.indexOf(focused);
      // 滚走的焦点行仅额外保留一条，不扩成从焦点到视口的整段 DOM。
      if (Number.isInteger(pinned) && !indices.includes(pinned)) indices.push(pinned);
      indices.sort((a, b) => a - b);
      const wanted = new Set(indices.map(i => d.entries[i]));
      for (const [key, node] of d.nodes) if (!wanted.has(key)) removeNode(d, key, node);
      d.content.style.height = `${range.totalHeight}px`;
      for (const i of indices) {
        const key = d.entries[i]; let node = d.nodes.get(key);
        if (!node) {
          node = renderItem(d.current.entities.get(key)); node.classList.add("st-ach-virtual-row"); node.dataset.key = key;
          node.setAttribute("role", "listitem"); node.setAttribute("aria-posinset", String(i + 1)); node.setAttribute("aria-setsize", String(d.entries.length));
          const next = indices.slice(indices.indexOf(i) + 1).map(j => d.nodes.get(d.entries[j])).find(Boolean);
          d.content.insertBefore(node, next || null); d.nodes.set(key, node); d.resize.observe(node);
        }
        node.style.transform = `translateY(${d.window.offset(i)}px)`; updateView(key);
      }
      if (!d.entries.length) {
        d.empty = d.empty || element("div", "st-ach-empty"); bindLabel(d.empty, "textContent", () => d.current.error?.message || (d.current.ready ? uiText("achievementManager.none", "没有符合筛选条件的成就") : uiText("achievementManager.loading", "正在读取完整成就列表…")));
        if (!d.empty.isConnected) d.content.append(d.empty);
      } else d.empty?.remove();
      if (d.focusAfterReveal) {
        d.views.get(d.focusAfterReveal)?.name?.focus({ preventScroll: true }); d.focusAfterReveal = null;
      }
    }
    function invalidate(keys) {
      const d = dialog; if (!d) return;
      for (const key of keys) { const node = d.nodes.get(key); if (node) removeNode(d, key, node); }
      scheduleViewport();
    }
    function renderItem(item) {
      const d = dialog, row = element("article", item.kind === "group" ? "st-ach-item st-ach-group" : "st-ach-item"); row.dataset.id = item.id; bindLabel(row, "aria-label", () => `${item.kind === "group" ? uiText("achievementManager.group", "分组") : uiText("achievementManager.item", "成就")} ${item.id}`);
      const label = element("label", "st-ach-check"), check = element("input"); check.type = "checkbox"; check.dataset.check = item.key;
      bindLabel(check, "aria-label", () => uiText("achievementManager.selectItem", "勾选$item$", { item: row.getAttribute("aria-label") }));
      label.append(check); row.append(label);
      const meta = element("small", "st-ach-meta");
      const view = { item, check, meta }; d.views.set(item.key, view);
      if (!detailsVisible(item)) {
        // 遮罩与两列编辑区共用最小高度，不把剧透原文或译文写入隐藏节点。
        const reveal = button("", "reveal"); reveal.className = "st-ach-hidden"; reveal.dataset.key = item.key;
        bindLabel(reveal, "aria-label", () => uiText("achievementManager.spoiler", "点击以显示剧透"));
        const icon = element("span", "st-ach-hidden-icon", "?"); icon.setAttribute("aria-hidden", "true");
        const copy = element("span", "st-ach-hidden-copy"), placeholder = element("span", "st-ach-hidden-default"), titleLine = element("span", "st-ach-hidden-title");
        titleLine.append(element("strong", "", () => uiText("achievementManager.hiddenOne", "隐藏的成就")), meta); placeholder.append(titleLine, element("span", "st-ach-hidden-description", () => uiText("achievementManager.hiddenHint", "此成就的详情将在您将其解锁后显示")));
        copy.append(placeholder, element("span", "st-ach-hidden-prompt", () => uiText("achievementManager.spoiler", "点击以显示剧透"))); reveal.append(icon, copy);
        view.reveal = reveal; row.append(reveal); return row;
      }
      const draft = draftFor(item), fields = element("div", item.kind === "group" ? "st-ach-fields st-ach-group-fields" : "st-ach-fields"), original = element("div", "st-ach-original-title");
      if (item.kind === "group") {
        const toggle = button(() => uiText("achievementManager.groupCount", "$name$ · $count$ 项", { name: item.id === "0" && d.current.groups.find(group => group.id === 0)?.defaultName ? uiText("achievementManager.baseGame", "基础游戏") : item.title, count: d.current.itemsByGroup.get(item.groupId).length }), "group");
        toggle.className = "st-ach-group-toggle"; toggle.dataset.key = item.key; toggle.setAttribute("aria-expanded", String(!d.collapsed.has(item.groupId))); original.append(toggle); view.toggle = toggle;
      } else { const title = element("p", "", item.title); title.title = item.title; original.append(title); }
      original.append(meta);
      const name = element("textarea"); name.rows = 1; name.dataset.edit = "title"; name.value = draft.title; name.maxLength = 2000;
      bindLabel(name, "aria-label", () => item.kind === "group" ? uiText("achievementManager.groupName", "翻译分组名称") : uiText("achievementManager.name", "译文名称")); bindLabel(name, "placeholder", () => item.kind === "group" ? uiText("achievementManager.enterGroup", "输入分组译文") : uiText("achievementManager.enterName", "输入译文名称"));
      view.name = name;
      if (item.kind !== "group") {
        const sourceBlock = element("div", "st-ach-source"), icon = element("img", "st-ach-icon");
        icon.width = 54; icon.height = 54; icon.alt = ""; icon.loading = "lazy"; icon.decoding = "async"; icon.src = item.iconUrl;
        const description = element("textarea"); description.dataset.edit = "description"; description.value = draft.description; description.maxLength = 24000;
        description.rows = 1; bindLabel(description, "aria-label", () => uiText("achievementManager.description", "译文说明")); bindLabel(description, "placeholder", () => uiText("achievementManager.enterDescription", "输入译文说明"));
        const source = element("p", "st-ach-source-description", item.description || (() => uiText("achievementManager.noDescription", "（无介绍）"))); source.title = item.description;
        sourceBlock.append(icon, original, source); fields.append(sourceBlock, name, description); view.description = description;
      } else fields.append(original, name);
      row.append(fields); return row;
    }
    function updateView(key) {
      const d = dialog, view = d.views.get(key); if (!view) return;
      const { item } = view, busy = !!d.job || d.saving, unavailable = busy || !d.current.ready;
      const total = d.keysByGroup.get(item.groupId).length, selected = d.selectionCounts.get(item.groupId) || 0;
      view.check.checked = item.kind === "group" ? total > 0 && selected === total : d.selected.has(key);
      view.check.indeterminate = item.kind === "group" && selected > 0 && selected < total; view.check.disabled = unavailable;
      view.meta.textContent = recordStatus(item);
      for (const input of [view.name, view.description, view.reveal]) if (input) input.disabled = unavailable;
    }
    function selectionChanged(d) {
      if (d.filters.all.has("selected")) renderList(); else updateControls();
    }
    function updateControls() {
      if (!dialog) return;
      const d = dialog, busy = !!d.job || d.saving, unavailable = busy || !d.current.ready;
      d.ai.disabled = unavailable || !d.current.aiReady || !d.selected.size;
      d.microsoft.disabled = d.index.disabled = d.clear.disabled = unavailable || !d.selected.size;
      d.revert.disabled = unavailable || !d.selectedDirty;
      d.clearGroups.hidden = d.clearItems.hidden = !hasGroups(d);
      d.clearGroups.disabled = d.clearItems.disabled = d.clear.disabled;
      d.checkAll.disabled = unavailable || !d.filtered.length;
      d.checkAll.checked = !!d.filtered.length && d.filteredSelected === d.filtered.length;
      d.checkAll.indeterminate = d.filteredSelected > 0 && !d.checkAll.checked;
      d.toggle.disabled = d.write.disabled = d.read.disabled = unavailable;
      d.save.disabled = unavailable || !d.selectedDirty;
      for (const node of [d.select, d.invert, d.clearSelection]) node.disabled = unavailable;
      d.refresh.disabled = busy; d.filters.bar.inert = busy; d.search.disabled = busy;
      d.count.textContent = uiText("achievementManager.count", "已勾选 $selected$ 项 · 待保存 $dirty$ 项", { selected: d.selected.size, dirty: d.dirty.size });
      for (const key of d.views.keys()) updateView(key);
    }
    function aiError(current, kind) {
      const code = current.aiErrorCodes?.[kind], message = current.aiErrors[kind];
      return code ? uiText(`achievementManager.${code}`, message) : message;
    }
    function refreshHeading(d) {
      d.subtitle.textContent = uiText("achievementManager.summary", "$game$ · $count$ 项成就 · $language$", { game: d.current.gameName || `AppID ${d.current.appId}`, count: d.current.items.length, language: targetName(d.current.language) });
      if (d.current.pendingLanguage) d.subtitle.textContent += " · " + uiText("achievementManager.refreshTarget", "翻译目标已改为 $language$。请点击刷新以切换目标语言。", { language: targetName(d.current.pendingLanguage) });
    }
    function showGuide(d) {
      if (d.current.aiReady) status("");
      else status(() => [...new Set(Object.keys(d.current.aiErrors).map(kind => aiError(d.current, kind)))].join(" "));
    }
    function renderManager(reset = false) {
      if (!dialog) return;
      const d = dialog;
      if (reset) {
        d.filters.refresh(); d.translated = 0;
        for (const item of d.current.entities.values()) if (model.current(d.current.records.get(item.key), item)) d.translated++;
      }
      refreshHeading(d);
      renderList();
      if (!d.current.ready) status(() => uiText("achievementManager.loading", "正在读取完整成就列表…"));
      else if (!d.job && !d.saving) showGuide(d);
    }
    async function saveTranslations(keys) {
      const d = dialog; if (!d || !d.current.ready || d.saving || d.job) return;
      const entries = keys.filter(key => d.dirty.has(key)).map(key => {
        const item = d.current.entities.get(key), draft = d.drafts.get(key);
        if (!item) throw new Error(uiText("achievementManager.changedBeforeSave", "待保存成就已变化，请刷新核对"));
        return { ...item, translatedTitle: draft.title, translatedDescription: draft.description, expectedRevision: draft.revision, origin: draft.origin, provider: draft.provider, clear: draft.clear };
      });
      if (!entries.length) { status(() => uiText("achievementManager.nothingToSave", "选中项没有待保存修改。"), false, true); return; }
      const operationId = crypto.randomUUID(); d.saving = true; updateControls(); let saved = 0, cleared = 0, conflicts = 0, displaySaved = false;
      try {
        for (const kind of ["achievement", "group"]) for (const batch of model.batches(entries.filter(item => item.kind === kind))) {
          if (dialog !== d || mounted !== d.current) throw abortError();
          model.saveEntries(batch); await ensureContext(d.current, operationId);
          if (dialog !== d || mounted !== d.current) throw abortError();
          const response = await request("save", { kind, appId: d.current.appId, language: d.current.language, entries: batch, operationId });
          if (kind === "achievement" && response.data.saved.length) displaySaved = true;
          for (const record of response.data.saved) {
            const key = `${kind === "group" ? "g" : "a"}:${record.id}`;
            d.current.records.set(key, record); d.drafts.delete(key); syncDirty(key, d); d.autoSelected.delete(key); indexSearch(d.current, d.current.entities.get(key));
            const view = d.views.get(key); if (view?.name) view.name.value = record.cleared ? "" : record.translatedTitle; if (view?.description) view.description.value = record.cleared ? "" : record.translatedDescription;
            if (record.cleared) cleared++; else saved++;
          }
          conflicts += response.data.conflicts.length; if (mounted === d.current) applyVisible(d.current);
        }
        log[conflicts ? "warn" : "info"]("achievement-translations-saved", "用户保存成就与分组译文", { operationId, appid: d.current.appId, savedCount: saved, clearedCount: cleared, conflictCount: conflicts });
        if (dialog === d) { renderManager(true); status(conflicts ? uiText("achievementManager.conflict", "已保存 $count$ 项；$conflicts$ 项有更新冲突，草稿保留，请刷新核对后保存", { count: saved + cleared, conflicts }) : uiText("achievementManager.saved", "已保存 $count$ 项", { count: saved + cleared }), conflicts > 0, true); }
      } catch (error) {
        log.warn("achievement-save-partial", "译文保存失败或部分完成", { operationId, appid: d.current.appId, savedCount: saved, clearedCount: cleared, error });
        if (dialog === d && (saved || cleared)) renderManager(true);
        if (dialog === d) status(() => uiText("achievementManager.partial", "已保存 $saved$ 项；剩余未保存：$error$", { saved: saved + cleared, error: error.message }), true);
      } finally {
        if (displaySaved) client.changed(d.current.appId);
        d.saving = false; if (dialog === d) updateControls();
      }
    }
    function cancelTranslation(job) {
      job.queue.cancel();
      job.controller.abort(abortError());
    }
    function closeProgress(d, focusTarget) {
      if (!d.progress) return;
      d.progress.close();
      d.progress.remove();
      d.progress = null;
      if (focusTarget) (focusTarget.disabled ? d.search : focusTarget).focus({ preventScroll: true });
    }
    function openProgress(d, job) {
      const popup = element("dialog", "st-ach-progress"), header = element("header"), body = element("div", "st-ach-progress-body"), footer = element("footer");
      const running = () => d.job === job;
      const title = element("h2", "", () => {
        if (running()) return uiText("achievementManager.progressTitle", "正在翻译 $total$ 项", { total: job.total });
        return job.controller.signal.aborted ? uiText("achievementManager.stopped", "已终止") : uiText("achievementManager.progressIssue", "翻译未全部完成");
      });
      title.id = "st-ach-progress-title";
      popup.setAttribute("aria-labelledby", title.id);
      const meter = element("progress", "st-ach-progress-meter");
      meter.setAttribute("aria-labelledby", title.id); meter.max = job.total;
      const counts = element("p", "", () => {
        const { total, generated, failed } = job;
        const processed = generated + failed;
        if (!running()) return uiText("achievementManager.progressOutcome", "已生成 $generated$ 项草稿 · 失败 $failed$ 项 · 未处理 $remaining$ 项", { generated, failed, remaining: total - processed });
        const text = uiText("achievementManager.generating", "已处理 $processed$ / $total$ · 已生成 $generated$ 项草稿", { processed, total, generated });
        return failed ? text + " · " + uiText("achievementManager.failedCount", "失败 $failed$ 项", { failed }) : text;
      });
      const note = element("p", "st-ach-progress-note", () => {
        if (!running()) return job.error?.message || "";
        return job.waiting ? uiText("achievementManager.progressWaiting", "正在等待第 $batch$ 批译文", { batch: job.batch }) : uiText("achievementManager.progressPreparing", "正在准备翻译…");
      });
      const feedback = element("div", "st-ach-progress-feedback");
      feedback.setAttribute("role", "status"); feedback.append(counts, note);
      const action = element("button", "st-ach-progress-action", () => running() ? uiText("achievementManager.stop", "终止翻译") : uiText("achievementManager.backToList", "返回列表"));
      action.type = "button"; action.autofocus = true;
      function activate() {
        if (running()) cancelTranslation(job);
        else closeProgress(d, d.save.disabled ? job.opener : d.save);
      }
      action.addEventListener("click", activate);
      popup.addEventListener("keydown", event => {
        window.STDialogLifecycle.trapTab(popup, event);
        event.stopPropagation();
      });
      popup.addEventListener("cancel", event => { event.preventDefault(); activate(); });
      header.append(title); body.append(meter, feedback); footer.append(action); popup.append(header, body, footer);
      d.root.append(popup); d.progress = popup;
      function render() {
        meter.value = job.generated + job.failed;
        action.toggleAttribute("data-running", running());
        note.toggleAttribute("data-waiting", running());
        note.toggleAttribute("data-error", !running() && !!job.error);
        note.hidden = !running() && !job.error;
        window.STComponents.refreshLabels(popup);
      }
      render(); popup.showModal();
      return render;
    }
    async function translate(keys, provider) {
      const d = dialog, external = provider !== undefined;
      if (!d || !d.current.ready || d.saving || d.progress || d.job || (!external && !d.current.aiReady)) return;
      const items = keys.map(key => d.current.entities.get(key));
      if (!items.length) { status(() => uiText("achievementManager.selectFirst", "请先勾选需要翻译的成就或分组。"), false, true); return; }
      if (items.some(item => !item)) { status(() => uiText("achievementManager.selectionChanged", "勾选内容已变化，请刷新后重新勾选。"), true); return; }
      const unavailable = !external && items.find(item => !d.current.aiReadyByKind[item.kind]);
      if (unavailable) {
        status(aiError(d.current, unavailable.kind), true);
        return;
      }
      const revisions = new Map(items.map(item => [item.key, d.current.records.get(item.key)?.revision || 0]));
      const conceal = [];
      for (const item of items) if (item.hidden && d.revealed.delete(item.key)) conceal.push(item.key);
      const job = { operationId: crypto.randomUUID(), controller: new AbortController(), total: items.length, batch: 0, generated: 0, failed: 0, waiting: false, error: null, opener: d.toggle };
      const { signal } = job.controller;
      job.queue = window.STBatchQueue.createQueue({ batchSize: 1, worker: async ({ kind, items: batch }) => {
        job.batch++;
        await ensureContext(d.current, job.operationId, signal);
        signal.throwIfAborted();
        job.waiting = true; renderProgress();
        const response = await client.request("translate", { kind, appId: d.current.appId, language: d.current.language, gameName: d.current.gameName, items: batch, provider, authorize: provider === "index" && job.batch === 1, operationId: job.operationId }, signal);
        await ensureContext(d.current, job.operationId, signal);
        // 只接收已完成并再次确认归属的整批结果，取消后的旧回复不能覆盖草稿
        signal.throwIfAborted();
        for (const row of response.data.items) {
          const key = `${kind === "group" ? "g" : "a"}:${row.id}`, item = d.current.entities.get(key), draft = draftFor(item);
          Object.assign(draft, { title: row.translatedTitle, description: row.translatedDescription, origin: "ai", provider, revision: revisions.get(key), pendingTranslation: true, clear: false }); syncDirty(key);
          const view = d.views.get(key); if (view?.name) view.name.value = draft.title; if (view?.description) view.description.value = draft.description;
        }
        job.generated += batch.length;
        job.waiting = false; renderProgress();
      }, onError(error, batch) {
        if (signal.aborted) return;
        job.failed += batch.items.length; job.waiting = false;
        if (external || error.name === "AchievementContextError") job.queue.cancel();
        if (!job.error || error.name === "AchievementContextError") job.error = error;
        reportFailure(error, "translation-batch", d.current);
        renderProgress();
      } });
      d.job = job;
      let renderProgress;
      const onPageHide = () => cancelTranslation(job);
      window.addEventListener("pagehide", onPageHide, { once: true });
      try {
        renderProgress = openProgress(d, job);
        invalidate(conceal); updateControls();
        if (!signal.aborted) {
          for (const kind of ["achievement", "group"]) {
            const rows = items.filter(item => item.kind === kind);
            const batches = provider === "index" ? rows.map(item => [item]) : model.batches(rows);
            job.queue.enqueue(batches.map(batch => ({ kind, items: batch })));
          }
          await job.queue.run();
        }
        if (!job.queue.snapshot().cancelled) log[job.failed ? "warn" : "info"]("achievement-drafts-generated", "成就译文草稿生成完成，等待用户保存", { operationId: job.operationId, appid: d.current.appId, generatedCount: job.generated, failedCount: job.failed, selectedCount: keys.length });
      } finally {
        window.removeEventListener("pagehide", onPageHide);
        d.job = null;
        if (dialog === d) {
          renderList(); updateControls();
          if (renderProgress && (signal.aborted || job.failed)) renderProgress();
          else closeProgress(d, d.save.disabled ? job.opener : d.save);
        }
      }
      if (dialog === d && !signal.aborted && !job.failed) {
        const generated = job.generated;
        status(() => uiText("achievementManager.jobResult", "$result$：已生成 $generated$ 项草稿，失败 $failed$ 项，未处理 $remaining$ 项；点击保存后才生效。", { result: uiText("achievementManager.finished", "翻译完成"), generated, failed: 0, remaining: 0 }));
      }
    }
    async function changeDrafts(d, action) {
      const revert = action === "revert";
      const keys = [...d.selected].filter(key => {
        if (revert) return d.dirty.has(key);
        const item = d.current.entities.get(key);
        if (action === "clear-groups" && item.kind !== "group" || action === "clear-items" && item.kind !== "achievement") return false;
        const record = d.current.records.get(key);
        return !d.drafts.get(key)?.clear && (d.dirty.has(key) || record && !record.cleared);
      });
      if (!keys.length) return status(tr("nothing","选中项没有可清空的译文"), false, true);
      const accepted = await window.STFeedback.confirm(d.root, {
        message: revert ? tr("undoPrompt","放弃所选 $n$ 项未保存修改？无法撤销。",{ n:keys.length })
          : tr("clearPrompt","清空所选 $n$ 项译文？这将替换未保存草稿，保存后恢复显示原文。",{ n:keys.length }),
        confirmLabel:revert ? tr("revert","放弃选中修改") : uiText("common_clear","清空"), danger:true,
      });
      if (!accepted || dialog !== d) return;
      assertCurrent(d.current);
      for (const key of keys) {
        const record = d.current.records.get(key);
        if (revert || !record || record.cleared) d.drafts.delete(key);
        else Object.assign(draftFor(d.current.entities.get(key)), { title:"", description:"", origin:"manual", provider:undefined, clear:true, pendingTranslation:false });
        syncDirty(key);
        if (!d.dirty.has(key) && d.autoSelected.has(key)) setSelected(key,false,true);
      }
      invalidate(keys); renderList();
      log.info("achievement-drafts-updated","更新选中译文草稿",{ action, count:keys.length, appid:d.current.appId });
      status(revert ? tr("reverted","已放弃 $n$ 项修改",{n:keys.length}) : tr("cleared","已更新 $n$ 项草稿，保存选中后生效",{n:keys.length}));
    }

    async function openTransfer(d, action) {
      const popup = element("dialog","st-ach-file");
      const header = element("header"), body = element("div","st-ach-file-body"), footer = element("footer");
      const title = element("h2","",action === "export" ? tr("export","导出成就翻译") : tr("import","导入成就翻译"));
      title.id = "st-ach-file-title"; popup.setAttribute("aria-labelledby", title.id);
      const cancel = button(() => uiText("common.cancel","取消"),"cancel-file");
      cancel.onclick = () => popup.close();
      header.append(title); body.textContent = tr("loading","加载中…"); footer.append(cancel);
      popup.append(header,body,footer); d.transfer = popup; d.root.append(popup); popup.showModal();
      const operationId = crypto.randomUUID(), { current } = d;
      const valid = () => dialog === d && popup.open && current.ready && !current.pendingLanguage;
      popup.onclose = () => {
        d.transfer = null; popup.remove();
        if (dialog === d) d.toggle.focus({preventScroll:true});
      };
      try {
        await api.reg.loadScript("steam/features/steam-achievement-translate/transfer.js");
        if (!popup.open) return;
        api.achievementTransfer({ action, popup, body, footer, element, button, tr, uiText, current, selected:d.selected,
          filtered:d.filtered, drafts:d.drafts, dirty:d.dirty, visible:detailsVisible, operationId, valid,
          async commit(changes) {
            await ensureContext(current, operationId);
            if (!valid()) throw abortError();
            for (const { key, title, description } of changes) {
              Object.assign(draftFor(current.entities.get(key)), { title, description, origin:"manual", provider:undefined, pendingTranslation:false, clear:false });
              syncDirty(key); setSelected(key,true,true);
            }
            invalidate(changes.map(row => row.key)); renderList();
            status(tr("imported","已导入 $n$ 项草稿，保存选中后生效",{ n:changes.length }));
          },
        });
      } catch (error) {
        popup.close(); throw error;
      }
    }

    function clickManager(event) {
      const target = event.target.closest("button[data-action]"); if (!target || target.disabled || !dialog) return;
      const d = dialog, action = target.dataset.action, item = d.current.entities.get(target.dataset.key);
      if (d.menu.contains(target)) { d.menu.hidePopover(); d.toggle.focus({ preventScroll:true }); }
      if (action === "close") closeManager();
      else if (action === "discard") closeManager(true);
      else if (action === "group") { if (d.collapsed.has(item.groupId)) d.collapsed.delete(item.groupId); else d.collapsed.add(item.groupId); renderList(); const view = d.views.get(item.key); view?.toggle?.setAttribute("aria-expanded", String(!d.collapsed.has(item.groupId))); }
      else if (action === "reveal") {
        d.revealed.add(item.key); d.focusAfterReveal = item.key; invalidate([item.key]);
      } else if (action === "select" || action === "invert") { for (const key of d.filtered) setSelected(key, action === "select" || !d.selected.has(key)); selectionChanged(d); }
      else if (action === "clear-selection") { d.selected.clear(); d.autoSelected.clear(); d.selectionCounts.clear(); d.selectedDirty = 0; d.filteredSelected = 0; selectionChanged(d); }
      else if (action === "save") saveTranslations([...d.selected]).catch(error => reportFailure(error, "save", d.current));
      else if (action === "ai") translate([...d.selected]).catch(error => reportFailure(error, "translate", d.current));
      else if (action === "microsoft" || action === "index") translate([...d.selected], action).catch(error => reportFailure(error, "translate", d.current));
      else if (["clear-translations","clear-items","clear-groups","revert"].includes(action)) changeDrafts(d, action).catch(error => reportFailure(error, action, d.current));
      else if (action === "import" || action === "export") openTransfer(d, action).catch(error => reportFailure(error, action, d.current));
      else if (action === "refresh") { load(d.current, true); }
    }
    // 草稿和进行中的操作保留原请求语言，由用户刷新时确认切换。
    const unsubscribeTarget = client.subscribeTarget(language => {
      const current = mounted;
      if (!current) return;
      const update = () => {
        if (current !== mounted || stopped || !current.ready) return;
        const d = dialog?.current === current ? dialog : null;
        if (language !== current.language && d && (d.dirty.size || d.job || d.saving || d.transfer)) current.pendingLanguage = language;
        else { current.pendingLanguage = null; current.language = language; }
        if (d) { refreshHeading(d); updateControls(); }
      };
      if (current.loading) current.loading.then(update);
      else update();
    });
    function onLocaleChange() {
      window.STComponents.refreshLabels(mounted?.entry);
      if (!dialog) return;
      window.STComponents.refreshLabels(dialog.root);
      dialog.filters.refresh(); renderList();
      refreshHeading(dialog);
    }
    function stop() {
      if (stopped) return;
      unsubscribeTarget();
      if (window.STI18n?.CHANGE_EVENT) window.removeEventListener(window.STI18n.CHANGE_EVENT, onLocaleChange);
      stopped = true; detach(); host?.dispose(); display.stop(); client.stop();
      channel.onmessage = null; channel.close();
      for (const entry of pending.values()) entry.reject(abortError());
      pending.clear(); api.styles.removeStyle("st-achievement-translation-style");
    }
    if (window.STI18n?.CHANGE_EVENT) window.addEventListener(window.STI18n.CHANGE_EVENT, onLocaleChange);
    host = api.surfaces.mainPopup.register({ id: ID, order: 20, onSurfaceChange, onDispose: detach });
    if (mounted) host.setTarget(mounted.panel);
    scope?.resource({ key: "achievement-translations", dispose: stop });
    const state = { started: true, stop }; api.state = api.state || {}; api.state[ID] = state;
    return state;
  }
  api.reg.addEntry(ID, "ui.js", start);
})();
