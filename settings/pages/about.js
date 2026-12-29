/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 关于页面渲染与更新检查
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const pages = globalThis.STSettingsPages;
  if (!pages?.register) {
    return;
  }

  const CFG = globalThis.STConfig;
  const externalNavigation = CFG.externalNavigation;
  const UPDATE_PAGE = CFG.urls.updatePage;
  const DONATE_URL = CFG.urls.donate;
  const FEEDBACK_URL = CFG.urls.feedback;
  const DONATION_PAGE_SIZE = 20;
  const DONATION_CACHE_MS = 5 * 60 * 1000;
  const vendorCatalog = globalThis.STVendorCatalog;
  if (!Array.isArray(vendorCatalog?.openSourceLibs)) {
    throw new Error("[Steam Buff] 关于页面依赖 STVendorCatalog 未加载");
  }
  const OPEN_SOURCE_LIBS = vendorCatalog.openSourceLibs;
  const sharedCss = globalThis.STComponents?.css;
  if (!sharedCss?.dialog || !sharedCss?.button) {
    throw new Error("[Steam Buff] 关于页面依赖 STComponents 未加载");
  }

  const SHARED_DIALOG_STYLE = sharedCss.compose(
    sharedCss.dialog({
      variant: "content",
      layerSelectors: ".about-log-layer",
      openLayerSelectors: ".about-log-layer.show",
      surfaceSelectors: ".about-log-dialog",
      openSurfaceSelectors: ".about-log-layer.show .about-log-dialog",
      headerSelectors: ".about-log-head",
      titleSelectors: ".about-log-title",
      closeSelectors: ".about-log-close",
      bodySelectors: ".about-log-content",
      layerPosition: "absolute",
      layerZIndex: "var(--st-z-index-overlay)",
      width: "min(520px, calc(100% - 24px))",
      maxHeight: "calc(100% - 40px)",
    }),
    sharedCss.dialog({
      variant: "data",
      layerSelectors: ".donation-layer",
      openLayerSelectors: ".donation-layer.show",
      surfaceSelectors: ".donation-window",
      openSurfaceSelectors: ".donation-layer.show .donation-window",
      headerSelectors: ".donation-head",
      titleSelectors: ".donation-title",
      closeSelectors: ".donation-close",
      bodySelectors: ".donation-scroll",
      footerSelectors: ".donation-footer",
      layerPosition: "absolute",
      layerZIndex: "var(--st-z-index-overlay)",
      width: "min(744px, 100%)",
      maxHeight: "100%",
    }),
    sharedCss.field(".donation-filters :is(input,select)", { density: "compact" }),
    sharedCss.button(".donation-btn", { density: "compact", variant: "secondary" }),
    sharedCss.button(".about-log-action", {
      variant: "secondary",
      minWidth: "76px",
    }),
    sharedCss.button(".about-log-action.primary", {
      variant: "primary",
      minWidth: "76px",
    })
  );
  const STYLE = `
    ${SHARED_DIALOG_STYLE}
    .about-link:focus-visible,
    .about-check:focus-visible,
    .about-log-export:focus-visible,
    .about-log-clear:focus-visible,
    .about-log-more:focus-visible,
    .about-log-close:focus-visible,
    .about-action-link:focus-visible,
    .about-update-link:focus-visible {
      outline: 2px solid var(--st-color-steam-blue);
      outline-offset: 2px;
    }

    .about-page {
      display: grid;
      gap: 24px;
    }

    .about-mono {
      font-family: "SF Mono", Consolas, monospace;
    }

    .about-log-text {
      max-width: 430px;
    }

    .about-log-block {
      width: min(430px, 100%);
      display: grid;
      gap: 6px;
    }

    .about-log-preview {
      max-height: calc(1.5em * 5);
      white-space: pre-wrap;
      overflow: hidden;
    }

    .about-log-more {
      border: 0;
      padding: 0;
      justify-self: start;
      color: var(--st-color-primary);
      background: transparent;
      cursor: pointer;
      font: inherit;
      font-size: 12px;
      line-height: 1.5;
    }

    .about-log-more:hover {
      filter: brightness(1.12);
      text-decoration: underline;
    }

    .about-note,
    .about-page .help {
      color: var(--st-color-text-muted);
      font-size: 11px;
      line-height: 1.5;
    }

    .about-status.ok {
      color: var(--st-color-success-bright);
    }

    .about-status.warn {
      color: var(--st-color-warning-soft);
    }

    .about-status.bad {
      color: var(--st-color-danger-soft);
    }

    .about-link,
    .about-check,
    .about-log-export,
    .about-log-clear,
    .about-action-link,
    .about-update-link {
      border: 0;
      padding: 0;
      color: var(--st-color-steam-blue);
      background: transparent;
      cursor: pointer;
      font: inherit;
      font-size: 12px;
      line-height: 1.5;
      text-decoration: none;
    }

    .about-link:hover,
    .about-check:hover,
    .about-log-export:hover,
    .about-log-clear:hover {
      filter: brightness(1.12);
      text-decoration: underline;
    }

    .about-check[aria-disabled="true"] {
      color: var(--st-color-text-faint);
      cursor: default;
      filter: none;
      text-decoration: none;
    }

    .about-log-clear {
      color: var(--st-color-danger-soft);
    }

    .about-hero {
      min-height: 80px;
      border: 1px solid var(--st-color-white-alpha-06);
      border-radius: 8px;
      padding: 20px 24px;
      display: flex;
      align-items: center;
      gap: 18px;
      overflow: hidden;
      background: var(--st-color-bg-card);
    }

    .about-hero-icon {
      width: 48px;
      height: 48px;
      border-radius: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--st-color-white);
      background: transparent;
      box-shadow: none;
      flex: 0 0 auto;
      overflow: visible;
    }

    .about-hero-logo {
      width: 48px;
      height: 48px;
      display: block;
      object-fit: contain;
    }

    .about-hero-icon svg,
    .about-card-icon svg,
    .about-donors-title svg {
      width: 20px;
      height: 20px;
      stroke-width: 1.7;
    }

    .about-hero-main {
      min-width: 0;
      flex: 1;
    }

    .about-hero-title {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 6px;
    }

    .about-hero-name {
      color: var(--st-color-white);
      font-size: 18px;
      font-weight: 650;
      line-height: 1.2;
    }

    .about-version-tag {
      border: 1px solid var(--st-color-steam-blue-alpha-30);
      border-radius: 999px;
      padding: 2px 8px;
      color: var(--st-color-steam-blue);
      background: var(--st-color-steam-blue-alpha-08);
      font-size: 12px;
      line-height: 1.3;
      font-family: "SF Mono", Consolas, monospace;
    }

    .about-hero-meta {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      color: var(--st-color-text-subtle);
      font-size: 12px;
      line-height: 1.5;
    }

    .about-hero-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex: 0 0 auto;
      min-width: max-content;
      justify-content: flex-end;
    }

    .about-update-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--st-color-text-subtle);
      font-size: 12px;
      white-space: nowrap;
    }

    .about-update-badge::before {
      content: "";
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: var(--st-color-text-subtle);
      box-shadow: 0 0 8px var(--st-color-text-subtle-alpha-30);
    }

    .about-update-badge.ok {
      color: var(--st-color-success-bright);
    }

    .about-update-badge.ok::before {
      background: var(--st-color-success-bright);
      box-shadow: 0 0 8px var(--st-color-success-bright-alpha-50);
    }

    .about-update-badge.warn {
      color: var(--st-color-warning-soft);
    }

    .about-update-badge.warn::before {
      background: var(--st-color-warning-soft);
      box-shadow: 0 0 8px var(--st-color-gold-soft-alpha-50);
    }

    .about-update-link {
      display: none;
      color: var(--st-color-warning-soft);
    }

    .about-update-link-slot { display: contents; }

    .about-update-badge.warn + .about-update-link-slot .about-update-link {
      display: inline-flex;
    }

    .about-check {
      min-width: 96px;
      height: 34px;
      border: 1px solid var(--st-color-steam-blue-alpha-36);
      border-radius: 6px;
      padding: 0 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      color: var(--st-color-steam-blue);
      background: var(--st-color-steam-blue-alpha-08);
      transition: all .15s ease;
      white-space: nowrap;
      box-sizing: border-box;
      flex: 0 0 auto;
    }

    .about-check svg,
    .about-check .about-spinner {
      width: 15px;
      height: 15px;
      flex: 0 0 auto;
    }

    .about-check[aria-busy="true"] > svg,
    .about-check[aria-busy="false"] > .about-spinner { display: none; }

    .about-check span {
      white-space: nowrap;
    }

    .about-check:hover {
      border-color: var(--st-color-steam-blue-alpha-58);
      background: var(--st-color-steam-blue-alpha-14);
      text-decoration: none;
    }

    .about-check .about-spinner {
      width: 13px;
      height: 13px;
      border: 2px solid var(--st-color-steam-blue-alpha-25);
      border-top-color: var(--st-color-steam-blue);
      border-radius: 999px;
      animation: about-spin .8s linear infinite;
    }

    @keyframes about-spin {
      to { transform: rotate(360deg); }
    }

    .about-quick-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      grid-auto-rows: 1fr;
      gap: 12px;
    }

    .about-action-card {
      min-height: 130px;
      border: 1px solid var(--st-color-white-alpha-05);
      border-radius: 8px;
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      position: relative;
      background: var(--st-color-about-panel-alpha-45);
      transition: transform .15s ease, background .15s ease, border-color .15s ease, box-shadow .15s ease;
    }

    .about-action-card:hover {
      border-color: var(--st-color-steam-blue-alpha-26);
      background: var(--st-color-about-panel-alpha-70);
      box-shadow: 0 4px 16px var(--st-color-black-alpha-25);
      transform: translateY(-1px);
    }

    .about-card-head {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 8px;
    }

    .about-card-label {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    [data-about-action="diag-log"] .about-card-head {
      flex-wrap: wrap;
      gap: 4px 8px;
      margin-bottom: 4px;
    }

    [data-about-action="diag-log"] .about-card-title {
      white-space: nowrap;
    }

    .about-debug-toggle {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 0 5px 5px;
      flex: 0 0 auto;
      max-width: 100%;
      border: 0;
      background: transparent;
      color: var(--st-color-text-secondary-alt);
      font: inherit;
      font-size: 11px;
      cursor: pointer;
    }
    .about-debug-toggle:focus-visible { outline: 2px solid var(--st-color-steam-blue); outline-offset: 3px; }
    .about-debug-toggle:disabled { opacity: .6; cursor: wait; }
    .about-debug-track { flex: 0 0 26px; height: 14px; border-radius: 9px; background: var(--st-color-text-subtle); padding: 2px; box-sizing: border-box; }
    .about-debug-track::after { content: ""; display: block; width: 10px; height: 10px; border-radius: 50%; background: var(--st-color-white); }
    .about-debug-toggle[aria-checked="true"] .about-debug-track { background: var(--st-color-warning-soft); }
    .about-debug-toggle[aria-checked="true"] .about-debug-track::after { transform: translateX(12px); }
    .about-debug-note { color: var(--st-color-warning-soft); font-size: 11px; line-height: 1.35; margin-top: 2px; }
    .about-debug-note-active { color: var(--st-color-danger); font-weight: 700; }

    .about-card-icon {
      width: 30px;
      height: 30px;
      border: 1px solid var(--st-color-steam-blue-alpha-20);
      border-radius: 7px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--st-color-steam-blue);
      background: var(--st-color-steam-blue-alpha-08);
      flex: 0 0 auto;
    }

    .about-card-icon.gold {
      border-color: var(--st-color-gold-soft-alpha-24);
      color: var(--st-color-warning-soft);
      background: var(--st-color-gold-soft-alpha-08);
    }

    .about-card-title {
      min-width: 0;
      color: var(--st-color-text-secondary-alt);
      font-size: 14px;
      font-weight: 650;
      line-height: 1.3;
    }

    .about-card-desc {
      color: var(--st-color-text-subtle);
      font-size: 12px;
      line-height: 1.55;
      flex: 1;
      overflow-wrap: anywhere;
    }

    .about-log-summary {
      display: flex;
      align-items: center;
      gap: 4px;
      color: var(--st-color-text-secondary-alt);
      font-size: 11px;
      line-height: 1.35;
    }

    .about-card-actions {
      margin-top: 12px;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px 14px;
    }

    .about-action-link:hover {
      color: var(--st-color-primary-hover-text);
      text-decoration: underline;
    }

    .about-action-link.danger {
      color: var(--st-color-danger-soft);
    }

    .about-action-link.gold {
      color: var(--st-color-warning-soft);
    }

    .about-action-link.divider {
      border-left: 1px solid var(--st-color-white-alpha-08);
      padding-left: 14px;
    }

    .about-log-status.source-tip {
      margin: 0;
      border-radius: 4px;
      cursor: help;
    }

    .about-log-status.source-tip:focus-visible {
      outline: 2px solid var(--st-color-steam-blue);
      outline-offset: 2px;
    }

    .about-log-status .source-tip-popover {
      width: max-content;
      max-width: min(220px, calc(100vw - 48px));
      visibility: hidden;
    }

    .about-log-status:is(:hover, :focus) .source-tip-popover {
      visibility: visible;
    }

    @media (prefers-reduced-motion: reduce) {
      .about-log-status .source-tip-popover { transition: none; }
    }

    .about-log-health {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: var(--st-color-success-bright);
      box-shadow: 0 0 7px var(--st-color-success-bright-alpha-55);
    }

    .about-log-health.warn {
      background: var(--st-color-warning-soft);
      box-shadow: 0 0 7px var(--st-color-gold-soft-alpha-55);
    }

    .about-log-health.bad {
      background: var(--st-color-danger-soft);
      box-shadow: 0 0 7px var(--st-color-danger-soft-alpha-55);
    }

    .about-settings-file {
      display: none;
    }

    .about-donors {
      border: 1px solid var(--st-color-white-alpha-05);
      border-radius: 8px;
      padding: 16px 20px;
      overflow: hidden;
      background: var(--st-color-about-panel-alpha-35);
    }

    .about-open-source {
      border: 1px solid var(--st-color-white-alpha-05);
      border-radius: 8px;
      padding: 16px 20px;
      display: grid;
      gap: 14px;
      container-type: inline-size;
      background: var(--st-color-about-panel-alpha-35);
    }

    .about-donors-head {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 12px;
    }

    .about-open-source-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .about-donors-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: var(--st-color-text-secondary-alt);
      font-size: 14px;
      font-weight: 650;
    }

    .about-open-source-title {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      color: var(--st-color-white);
      font-size: 15px;
      font-weight: 700;
      line-height: 1.35;
    }

    .about-open-source-title .about-card-icon {
      width: 30px;
      height: 30px;
    }

    .about-open-source-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }

    .about-open-source-link {
      min-height: 30px;
      border-radius: 5px;
      padding: 6px 8px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
      color: var(--st-color-steam-blue);
      background: transparent;
      font-size: 12px;
      line-height: 1.35;
      text-decoration: none;
      transition: color .15s ease, background .15s ease;
    }

    .about-open-source-link:hover {
      color: var(--st-color-primary-hover-text);
      background: var(--st-color-steam-blue-alpha-08);
      text-decoration: none;
    }

    .about-open-source-link span {
      min-width: 0;
      overflow-wrap: anywhere;
    }

    @container (max-width: 640px) {
      .about-open-source-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @container (max-width: 420px) {
      .about-open-source-grid {
        grid-template-columns: 1fr;
      }
    }

    .about-donors { container-type: inline-size; }
    .about-donors-head, .donation-actions, .donation-stats, .donation-filters, .donation-footer,
    .donation-pager, .donation-period, .donation-state {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .about-donors-head, .donation-window .donation-footer { justify-content: space-between; }
    .about-donors-title { color: var(--st-color-text-primary); font-size: 15px; }
    .donation-actions { gap: 16px; }
    .donation-stats, .donation-footer, .donation-meta, .donation-state {
      font-size: 12px;
      color: var(--st-color-text-subtle);
      font-variant-numeric: tabular-nums;
    }
    .donation-stats { gap: 16px; }
    .donation-stats b { color: var(--st-color-text-primary); margin-inline-start: 6px; }
    .donation-preview, .donation-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      min-width: 0;
    }
    .donation-preview { grid-template-columns: repeat(2,minmax(0,1fr)); column-gap: 24px; margin-top: 8px; }
    .donation-entry {
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 0;
      border-top: 1px solid var(--st-dialog-divider);
      font-size: 13px;
    }
    .donation-user {
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 10px;
      flex: 1;
      text-decoration: none;
      color: var(--st-color-text-primary);
    }
    .donation-user strong { display:block; font-weight: 600; }
    .donation-user span, .donation-user strong, .donation-meta { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    a.donation-user:hover strong, a.donation-user:focus-visible strong { color: var(--st-color-steam-blue); text-decoration: underline; }
    .donation-user:focus-visible, .donation-close:focus-visible { outline: 2px solid var(--st-color-steam-blue); outline-offset: 2px; }
    .donation-avatar {
      height: 32px; width: 32px; flex: none; display: grid; place-items: center;
      background: var(--st-color-steam-blue-alpha-15); color: var(--st-color-steam-blue); border-radius: 50%;
      font-size: 14px; font-weight: 600;
    }
    .donation-avatar img { width: 100%; height: 100%; object-fit: cover; }
    .donation-avatar.anonymous { background: var(--st-color-gold-alpha-08); color: var(--st-color-gold); }
    .donation-meta { margin-top: 3px; display: block; line-height: 1.4; }
    .donation-entry .amount { font-weight: 600; font-variant-numeric: tabular-nums; color: var(--st-color-gold); overflow-wrap: anywhere; max-width: 52%; }
    .donation-state { min-height: 80px; justify-content: center; overflow-wrap: anywhere; }
    .donation-window {
      display: flex; flex-direction: column; min-height: 0; min-width: 0;
      height: min(720px, 100%); container-type: inline-size;
    }
    .donation-window .donation-head, .donation-window .donation-footer { flex: none; }
    .donation-window .donation-footer { padding: 12px 16px; gap: 12px; flex-wrap: wrap; }
    .donation-window .donation-scroll { min-height: 0; flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 0 16px; }
    .donation-filters { padding: 12px 16px; border-bottom: 1px solid var(--st-dialog-divider); max-height: 38%; overflow: auto; }
    .donation-filters :is(select,input) { width: auto; max-width: 100%; min-width: 0; }
    .donation-filters select { flex: 1 1 auto; }
    .donation-filters input { flex: 1 1 124px; }
    .donation-filters [hidden] { display: none; }
    .donation-period { width: 100%; }
    .donation-window .donation-stats { gap: 12px; margin-left: auto; }
    .donation-list .donation-entry:first-child { border-top: none; }
    .donation-list .donation-entry { display: grid; grid-template-columns: minmax(120px, 1fr) minmax(80px, .55fr) 104px minmax(110px, .55fr); }
    .donation-list .donation-meta { margin: 0; }
    .donation-list .amount { max-width: none; text-align: right; }
    .donation-list .donation-user .donation-meta { display: none; }
    .donation-window .donation-pager span { white-space: nowrap; }
    @container (max-width: 520px) {
      .donation-preview { grid-template-columns: minmax(0, 1fr); }
      .donation-list .donation-entry { display: flex; }
      .donation-list .donation-user .donation-meta { display: block; }
      .donation-list .donation-entry > .donation-meta { display: none; }
      .donation-list .amount { max-width: 52%; }
      .donation-window .donation-footer { gap: 8px; padding: 8px 12px; }
      .donation-window .donation-pager { flex: 1; justify-content: flex-end; }
      .donation-window .donation-stats { margin-left: 0; }
    }

    .about-footer {
      padding: 4px 0 8px;
      color: var(--st-color-text-footer);
      font-size: 12px;
      line-height: 1.7;
      text-align: center;
    }

    @media (max-width: 720px) {
      .about-quick-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .about-open-source-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .about-hero {
        align-items: flex-start;
        flex-wrap: wrap;
      }

      .about-hero-actions {
        width: 100%;
        justify-content: space-between;
      }
    }

    @media (max-width: 480px) {
      .about-quick-grid {
        grid-template-columns: 1fr;
      }

      .about-open-source-grid {
        grid-template-columns: 1fr;
      }

      .about-open-source-head {
        align-items: flex-start;
        flex-direction: column;
      }

      .about-hero {
        padding: 18px;
      }

    }

    .about-log-content {
      display: grid;
      gap: var(--st-dialog-gap);
    }

    .about-log-meta {
      color: var(--st-dialog-muted-color);
      font-size: 12px;
      line-height: 1.5;
      white-space: pre-wrap;
    }

    .about-log-label {
      color: var(--st-color-text-secondary);
      font-size: 14px;
      line-height: 1.4;
    }

    .about-log-dialog-body {
      max-height: min(52vh, calc(1.6em * 15));
      border: 1px solid var(--st-dialog-border);
      border-radius: var(--st-dialog-control-radius);
      padding: 10px 12px;
      color: var(--st-color-text-secondary);
      background: var(--st-dialog-surface-inset);
      font-size: 14px;
      line-height: 1.6;
      white-space: pre-wrap;
      overflow: auto;
      overflow-wrap: anywhere;
    }

    .about-log-dialog-body h1,
    .about-log-dialog-body h2,
    .about-log-dialog-body h3,
    .about-log-dialog-body h4,
    .about-log-dialog-body h5,
    .about-log-dialog-body h6 {
      margin: 0 0 8px;
      color: var(--st-color-white);
      font-size: 15px;
      font-weight: 700;
      line-height: 1.45;
    }

    .about-log-dialog-body p {
      margin: 0 0 6px;
    }

    .about-log-dialog-body ul,
    .about-log-dialog-body ol {
      margin: 0 0 8px 20px;
      padding: 0;
    }

    .about-log-dialog-body li {
      margin: 0 0 4px;
      padding-left: 0;
    }

    .about-log-dialog-body > :last-child {
      margin-bottom: 0;
    }

    .about-log-dialog-body strong,
    .about-log-dialog-body b {
      color: var(--st-color-white);
      font-weight: 700;
    }

    .about-log-dialog-body em,
    .about-log-dialog-body i {
      color: var(--st-color-text-primary);
    }

    .about-log-dialog-body code {
      border-radius: 4px;
      padding: 1px 4px;
      color: var(--st-color-text-bright);
      background: var(--st-color-white-alpha-06);
      font-family: "SF Mono", Consolas, monospace;
      font-size: 13px;
    }

    .about-log-actions {
      margin-top: 4px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }

  `;

  let info = null;
  let busy = false;
  let logStats = null;
  let donors = null;
  let donorExpiry;
  let donorsLoading = null;
  let donorsFailure = "";
  let closeDonations = null;
  const log = globalThis.STLoggerFactory.createLogger("settings", "about");
  let debugReady = false;
  let debugReadFailed = false;
  let debugBusy = false;
  let debugBinding = null;

  function bindDebug(shadow, ctx) {
    if (debugBinding?.shadow === shadow) return;
    debugBinding?.dispose();
    const binding = { shadow, dispose: null };
    const release = globalThis.STLoggerFactory.subscribeDebug(() => ctx.refresh("about"));
    binding.dispose = () => {
      release();
      if (debugBinding === binding) { debugBinding = null; debugReady = false; debugBusy = false; }
    };
    debugBinding = binding;
    globalThis.STRuntime?.current?.()?.registerResource({ owner: "settings:about", key: "debug-state", type: "settings-ui", dispose: binding.dispose });
  }

  async function refreshDebugState(shadow, ctx) {
    bindDebug(shadow, ctx);
    const binding = debugBinding;
    try {
      const response = await sendLogMessage("LOG_DEBUG_GET");
      if (binding !== debugBinding) return;
      if (!globalThis.STLoggerFactory.applyDebugState(response.state)) throw new TypeError("日志开关状态回复格式错误");
      debugReady = true;
      debugReadFailed = false;
    } catch (error) {
      if (binding === debugBinding) debugReadFailed = true;
      globalThis.STLoggerFactory.reportError(error, { domain: "settings", feature: "about", event: "debug-state-read-failed", message: "读取日志开关状态失败" });
    }
    if (binding === debugBinding) ctx.refresh("about");
  }

  function debugWarning() {
    const message = text("about.debug.warning", "开启后将记录请求与响应摘要、耗时和错误信息，可能涉及账号状态、游戏信息和输入长度等隐私数据。\n登录令牌、Cookie、密码和密钥仍会脱敏。\n日志将持续记录，重启后仍保持开启，请在复现问题并导出日志后手动关闭。\n\n请仅将日志提供给可信人员，切勿公开分享。非必要情况下请勿开启，确定继续吗？");
    const highlights = [
      [text("about.debug.warningRecord", "记录请求与响应摘要、耗时和错误信息"), { danger: true }],
      [text("about.debug.warningAccount", "账号状态"), { danger: true }],
      [text("about.debug.warningGames", "游戏信息"), { danger: true }],
      [text("about.debug.warningInput", "输入长度"), { danger: true }],
      [text("about.debug.warningShare", "请仅将日志提供给可信人员，切勿公开分享。"), { emphasize: true }],
    ];
    const punctuation = /^[，。、,.!?;:！？；：]$/u;
    let parts = [{ text: message }];
    // 只匹配自有翻译文案；标点不进入着色段。
    for (const [phrase, style] of highlights) {
      const marked = phrase.split(/([，。、,.!?;:！？；：])/u).filter(Boolean)
        .map(value => ({ text: value, ...(punctuation.test(value) ? {} : style) }));
      parts = parts.flatMap(part => part.danger || part.emphasize ? [part] : part.text.split(phrase)
        .flatMap((value, index) => [...(index ? marked : []), ...(value ? [{ text: value }] : [])]));
    }
    return { message, messageParts: parts };
  }

  async function toggleDebug(shadow, ctx) {
    if (debugBusy || !debugReady) return;
    const binding = debugBinding;
    const enabled = !globalThis.STLoggerFactory.getDebugState().enabled;
    const operationId = globalThis.STLoggerFactory.createOperationId();
    debugBusy = true;
    ctx.refresh("about");
    try {
      if (enabled) {
        const action = await ctx.dialog(shadow, {
          title: text("about.debug.title", "开启日志"),
          ...debugWarning(),
          actions: [
            { id: "cancel", label: text("common.cancel", "取消") },
            { id: "enable", label: text("about.debug.enable", "继续"), primary: true, countdownSeconds: 5 },
          ],
        });
        if (action !== "enable" || binding !== debugBinding) return;
      }
      const response = await sendLogMessage("LOG_DEBUG_SET", { enabled, confirmed: enabled, operationId });
      if (!globalThis.STLoggerFactory.applyDebugState(response.state)) throw new TypeError("日志开关状态回复格式错误");
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "settings", feature: "about", event: "debug-state-save-failed", message: "调整日志开关失败", operationId });
      if (binding === debugBinding) await ctx.dialog(shadow, { title: text("about.debug.failed", "调整日志开关失败"), message: error.message });
    } finally {
      if (binding === debugBinding) { debugBusy = false; ctx.refresh("about"); }
    }
  }

  function text(key, fallback, params) {
    return globalThis.STI18n.text(key, fallback, params);
  }

  function verLabel(value, fallback = null) { return globalThis.STUpdateChecker.verLabel(value, fallback); }

  function currentLog() {
    const current = globalThis.STUpdateChecker.version();
    return globalThis.STUpdateChecker.cachedDetail(current, info?.currentLog)
      || info?.currentLog || { version: current, desc: text("common.loading", "正在加载") };
  }

  function request() {
    return globalThis.STUpdateChecker.check({ manual: true });
  }

  function requestStatus() {
    return globalThis.STUpdateChecker.checkStatus();
  }

  function showCurrentLog(shadow, ctx) {
    return showLogDialog(shadow, ctx, {
      title: text("about.update.currentLogTitle", "当前版本日志"),
      item: currentLog(),
    });
  }

  function sendLogMessage(type, payload = {}) {
    return new Promise((resolve, reject) => {
      try {
        if (globalThis.STMessageBus?.ready && globalThis.STMessageBus?.send) {
          globalThis.STMessageBus.send({ type, ...(payload || {}) }, {
            timeoutMs: type === "LOG_EXPORT" ? 12_000 : 8_000,
          }).then((response) => {
            if (!response?.success) {
              reject(new Error(response?.error || text("about.logs.requestFailed", "日志请求失败")));
              return;
            }
            resolve(response);
          }).catch(reject);
          return;
        }
        chrome.runtime.sendMessage({ type, ...(payload || {}) }, (response) => {
          const err = chrome.runtime.lastError;
          if (err) {
            reject(new Error(err.message || text("about.logs.backgroundFailed", "后台请求失败")));
            return;
          }
          if (!response?.success) {
            reject(new Error(response?.error || text("about.logs.requestFailed", "日志请求失败")));
            return;
          }
          resolve(response);
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  function fmtSize(bytes) {
    const size = Number(bytes) || 0;
    if (size >= 1024 * 1024) {
      return `${(size / 1024 / 1024).toFixed(2)} MB`;
    }
    if (size >= 1024) {
      return `${(size / 1024).toFixed(1)} KB`;
    }
    return `${size} B`;
  }

  function fmtTime(value) {
    if (!value) {
      return text("common.none", "暂无");
    }
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) {
      return text("common.none", "暂无");
    }
    return date.toLocaleString(globalThis.STI18n.intlLocale());
  }

  function shortTime(value) {
    if (!value) {
      return text("common.none", "暂无");
    }
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) {
      return text("common.none", "暂无");
    }
    return date.toLocaleTimeString(globalThis.STI18n.intlLocale(), { hour: "2-digit", minute: "2-digit" });
  }

  function logHealth() {
    const count = Number(logStats?.count) || 0;
    const size = Number(logStats?.sizeBytes) || 0;
    const errors = Number(logStats?.errorCount || logStats?.errors) || 0;
    if (errors > 0) {
      return {
        cls: "bad",
        title: text("about.logs.healthErrors", "最近日志包含 $count$ 条错误", { count: errors }),
      };
    }
    if (count >= 100 || size > 1024 * 1024) {
      return {
        cls: "warn",
        title: count >= 500 || size > 1024 * 1024
          ? text("about.logs.healthLarge", "日志较多，建议导出后清理")
          : text("about.logs.healthElevated", "日志状态偏高"),
      };
    }
    return {
      cls: "",
      title: text("about.logs.healthOk", "最近 1 小时 0 条错误"),
    };
  }

  function logSummary(ctx) {
    if (!logStats) {
      return ctx.esc(text("about.logs.statusLoading", "正在读取日志状态"));
    }
    const count = Number(logStats.count) || 0;
    const health = logHealth();
    const summary = count
      ? text("about.logs.summary", "$count$ 条 · $size$", { count, size: fmtSize(logStats.sizeBytes) })
      : text("about.logs.empty", "暂无日志");
    const detail = count
      ? text("about.logs.latest", "最近记录 $time$", { time: shortTime(logStats.lastTime) })
      : text("about.logs.emptySummary", "暂无日志 · 已开启脱敏导出");
    return `
      <div class="about-log-summary">
        <span class="source-tip about-log-status" tabindex="0" role="img" aria-labelledby="st-about-log-details">
          <span class="about-log-health ${health.cls}" aria-hidden="true"></span>
          <span class="source-tip-popover" id="st-about-log-details" role="tooltip">${ctx.esc(health.title)}<br>${ctx.esc(detail)}</span>
        </span>
        <span class="about-mono">${ctx.esc(summary)}</span>
      </div>
    `;
  }

  function icon(name) {
    const icons = {
      globe: '<circle cx="12" cy="12" r="10"></circle><path d="M2 12h20"></path><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>',
      feedback: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>',
      logs: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path><path d="M9 13h6"></path><path d="M9 17h4"></path>',
      pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"></path>',
      backup: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><path d="M7 10l5 5 5-5"></path><path d="M12 15V3"></path>',
      heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"></path>',
      refresh: '<path d="M23 4v6h-6"></path><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>',
      code: '<path d="m16 18 6-6-6-6"></path><path d="m8 6-6 6 6 6"></path>',
    };
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.globe}</svg>`;
  }

  function downloadBlob(filename, blob) {
    const name = filename || "steam-buff-diagnostics.zip";
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
      link.remove();
    }, 0);
  }

  function downloadText(filename, text) {
    const name = filename || "steam-buff-settings.json";
    downloadBlob(name, new Blob([String(text || "")], { type: "application/json;charset=utf-8" }));
  }

  function readFileText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error(text("about.backup.readFailed", "读取设置备份文件失败")));
      reader.readAsText(file, "utf-8");
    });
  }

  function backupApi() {
    return globalThis.STSettings?.backup || null;
  }

  function sectionText(sections) {
    const names = {
      features: text("about.backup.section.features", "功能开关"),
      uiLocale: text("about.backup.section.uiLocale", "界面语言"),
      workflow: text("workflow.ui.workflows", "工作流"),
      gameLinks: text("gameLinks.title", "相关链接"),
      updateCheck: text("settings.updateCheck.title", "扩展更新"),
      storePriceChart: text("about.backup.section.storePriceChart", "价格图表"),
      searchSuggestions: text("about.backup.section.searchSuggestions", "搜索联想"),
      reviewFilter: text("about.backup.section.reviewFilter", "评论过滤"),
      translate: text("about.backup.section.translate", "翻译参数"),
      ai: text("about.backup.section.ai", "AI 服务"),
      thirdPartyServices: text("about.backup.section.thirdPartyServices", "第三方服务"),
    };
    const list = (sections || []).map(section => names[section] || section);
    return list.length ? list.join(text("common.listSeparator", "、")) : text("about.backup.noSections", "无可识别分区");
  }

  function importSummary(preview) {
    const pkg = preview.package || {};
    const exportedAt = pkg.exportedAt ? fmtTime(pkg.exportedAt) : text("common.unknown", "未知");
    const version = pkg.extensionVersion || text("common.unknown", "未知");
    const stats = preview.stats || {};
    const lines = [
      text("about.backup.fileVersion", "文件版本：v$version$", { version }),
      text("about.backup.exportedAt", "导出时间：$time$", { time: exportedAt }),
      text("about.backup.sections", "包含分区：$sections$", { sections: sectionText(preview.sections) }),
      text("about.backup.sensitive", "敏感配置：$state$", {
        state: stats.hasSensitive ? text("common.included", "包含") : text("common.notIncluded", "不包含"),
      }),
      text("about.backup.willImport", "将导入：$count$ 项", { count: Number(stats.imported) || 0 }),
      text("about.backup.willDefault", "将恢复默认：$count$ 项", { count: Number(stats.defaulted) || 0 }),
      text("about.backup.willSkip", "将跳过：$count$ 项", { count: Number(stats.skipped) || 0 }),
      "",
      text("about.backup.overwriteWarning", "确认后将直接覆盖当前设置并导入。"),
    ];
    if (!stats.hasSensitive) {
      lines.push(text("about.backup.missingSensitiveWarning", "当前文件不含 AI 密钥等敏感配置，导入后这些字段会按默认空值处理。"));
    }
    return lines.join("\n");
  }

  function resultSummary(result) {
    const stats = result?.stats || {};
    return [
      text("about.backup.imported", "已导入：$count$ 项", { count: Number(stats.imported) || 0 }),
      text("about.backup.defaulted", "恢复默认：$count$ 项", { count: Number(stats.defaulted) || 0 }),
      text("about.backup.skipped", "已跳过：$count$ 项", { count: Number(stats.skipped) || 0 }),
      "",
      text("about.backup.importCompleteMessage", "设置导入完成，刷新页面后生效。"),
    ].join("\n");
  }

  function logSettingsBackup(level, event, message, meta = {}) {
    const method = level === "error" ? "error" : level === "warn" ? "warn" : "info";
    const details = {};
    if (meta.operationId !== undefined && meta.operationId !== null) {
      details.operationId = String(meta.operationId || "") || undefined;
    }
    for (const key of ["imported", "defaulted", "skipped", "exported"]) {
      if (meta[key] !== undefined && meta[key] !== null) details[key] = Number(meta[key]) || 0;
    }
    if (meta.hasSensitive !== undefined && meta.hasSensitive !== null) {
      details.hasSensitive = meta.hasSensitive === true;
    }
    if (meta.durationMs !== undefined && meta.durationMs !== null) {
      details.durationMs = Math.max(0, Number(meta.durationMs) || 0);
    }
    log[method](event, message, details);
  }

  async function exportSettings(shadow, ctx) {
    const backup = backupApi();
    if (!backup?.exportPackage) {
      ctx.dialog(shadow, {
        title: text("about.backup.exportFailedTitle", "导出设置失败"),
        message: text("about.backup.moduleMissing", "设置备份模块未加载。"),
      });
      return;
    }
    const confirmAction = await ctx.dialog(shadow, {
      title: text("about.backup.exportConfirmTitle", "导出设置"),
      message: text("about.backup.exportConfirmMessage", "本操作将导出所有配置数据(包含API密钥)，请勿随意外传导出文件！"),
      actions: [
        { id: "cancel", label: text("about.backup.cancelExport", "取消导出") },
        { id: "export", label: text("about.backup.confirmExport", "确认导出"), primary: true },
      ],
    });
    if (confirmAction !== "export") {
      const operationId = globalThis.STLoggerFactory.createOperationId();
      logSettingsBackup("info", "settings-export-skipped", "用户取消导出设置备份", { operationId });
      return;
    }
    const startedAt = Date.now();
    const operationId = globalThis.STLoggerFactory.createOperationId();
    logSettingsBackup("info", "settings-export-start", "开始导出设置备份", { operationId });
    try {
      const out = await backup.exportPackage();
      downloadText(out.filename, out.data);
      logSettingsBackup("info", "settings-export-success", "设置备份导出成功", {
        exported: out.stats?.exported,
        hasSensitive: out.stats?.hasSensitive,
        operationId,
        durationMs: Date.now() - startedAt,
      });
    } catch (error) {
      log.error("settings-export-failed", "设置备份导出失败", {
        error,
        operationId,
        durationMs: Date.now() - startedAt,
      });
      const message = error.readSection
        ? text("about.backup.sectionReadFailed", "无法读取$section$。请重试导出。", { section: sectionText([error.readSection]) })
        : error.message || String(error);
      ctx.dialog(shadow, { title: text("about.backup.exportFailedTitle", "导出设置失败"), message });
    }
  }

  async function importSettingsFile(shadow, ctx, file) {
    const backup = backupApi();
    if (!backup?.inspectPackage || !backup?.importPackage) {
      ctx.dialog(shadow, {
        title: text("about.backup.importFailedTitle", "导入设置失败"),
        message: text("about.backup.moduleMissing", "设置备份模块未加载。"),
      });
      return;
    }
    if (!file) {
      return;
    }
    const startedAt = Date.now();
    const operationId = globalThis.STLoggerFactory.createOperationId();
    logSettingsBackup("info", "settings-import-read-start", "开始读取设置备份文件", { operationId });
    try {
      const fileText = await readFileText(file);
      const preview = backup.inspectPackage(fileText);
      const action = await ctx.dialog(shadow, {
        title: text("about.backup.importTitle", "导入设置备份"),
        message: importSummary(preview),
        actions: [
          { id: "import", label: text("about.backup.confirmImport", "确认导入"), primary: true },
          { id: "cancel", label: text("common.cancel", "取消") },
        ],
      });
      if (action !== "import") {
        logSettingsBackup("info", "settings-import-skipped", "用户取消导入设置备份", { operationId });
        return;
      }

      logSettingsBackup("info", "settings-import-start", "开始导入设置备份", { ...preview.stats, operationId });
      const result = await backup.importPackage(preview.package);
      logSettingsBackup("info", "settings-import-success", "设置备份导入成功", {
        ...(result.stats || {}),
        operationId,
        durationMs: Date.now() - startedAt,
      });
      ctx.dialog(shadow, {
        title: text("about.backup.importCompleteTitle", "导入设置完成"),
        message: resultSummary(result),
        actions: [
          { id: "refresh", label: text("common.refreshPage", "刷新页面") },
          { id: "ok", label: text("common.confirm", "确定"), primary: true },
        ],
      }).then((next) => {
        if (next === "refresh") {
          location.reload();
        }
      });
    } catch (error) {
      log.error("settings-import-failed", "设置备份导入失败", {
        error,
        operationId,
        durationMs: Date.now() - startedAt,
      });
      const message = error.failedSections
        ? text("about.backup.partialRestore", "已恢复：$saved$。未恢复：$failed$。", {
            saved: sectionText(error.savedSections), failed: sectionText(error.failedSections),
          })
        : error.message || String(error);
      ctx.dialog(shadow, { title: text("about.backup.importFailedTitle", "导入设置失败"), message });
    }
  }

  async function refreshLogStats(ctx) {
    try {
      const response = await sendLogMessage("LOG_STATS");
      logStats = response.stats || null;
      ctx.refresh("about");
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "settings", feature: "about", event: "log-stats-read-failed", message: "读取日志统计失败", level: "warn" });
      logStats = null;
      ctx.refresh("about");
    }
  }

  function donationNode(tag, cls, label) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (label !== undefined) node.textContent = label;
    return node;
  }

  function donationButton(label, action, cls = "donation-btn") {
    const button = donationNode("button", cls, label);
    button.type = "button";
    button.onclick = action;
    return button;
  }

  function donationLink(label, url) {
    const link = donationNode("a", "about-action-link", label + " ↗");
    externalNavigation.applyToLink(link, url);
    return link;
  }

  // 公共接口不含支付身份。只允许主站相对主页，头像继续使用站点媒体白名单
  function normalizeDonation(item) {
    if (!item || typeof item.name !== "string" || !item.name.trim() || item.platform !== "afdian"
        || typeof item.platform_name !== "string" || !item.platform_name.trim() || typeof item.avatar !== "string"
        || typeof item.anonymous !== "boolean" || typeof item.created_at !== "string"
        || (item.created_at && !/^\d{4}-\d{2}-\d{2}$/.test(item.created_at))
        || item.currency !== "CNY" || item.amount_scale !== 2
        || (item.anonymous && (item.avatar || item.profile_path !== null || item.name !== "匿名支持者"))) {
      throw new TypeError("捐赠条目格式异常");
    }
    let profile = "";
    if (item.profile_path !== null) {
      const path = item.profile_path;
      if (typeof path !== "string" || !/^\/[^/\\]/.test(path) || /[\\\u0000-\u001f]/.test(path)) {
        throw new TypeError("捐赠者主页路径异常");
      }
      const url = new URL(path, DONATE_URL);
      if (url.origin !== new URL(DONATE_URL).origin) throw new TypeError("捐赠者主页来源异常");
      profile = url.href;
    }
    const image = item.avatar ? new URL(item.avatar, DONATE_URL) : null;
    return {
      name: item.name, anonymous: item.anonymous, profile,
      avatar: image && CFG.isSiteMedia(image) ? image.href : "",
      decimalAmount: item.amount === null ? null : globalThis.STBuffPrices.decimal(item.amount, item.amount_scale),
      currency: item.currency, amount_scale: item.amount_scale,
      date: item.created_at, platform: item.platform_name,
    };
  }

  function fetchDonations(params) {
    return globalThis.STSettingsApiRequest.getJson(CFG.supporter("/donations?" + params), {
      label: "捐赠名单",
      headers: { Accept: "application/json" },
      allowHttpError: false,
      service: "supporter-api",
      endpointKey: "supporter-donations",
      requestUrlPolicy: { allowPath: true, allowedQueryKeys: ["page", "limit", "sort", "platform", "start_date", "end_date"] },
      parseMessage: "捐赠名单返回解析失败",
      parseSiteContent(value) {
        if (!Array.isArray(value.list) || value.list.length > DONATION_PAGE_SIZE || typeof value.has_more !== "boolean"
            || typeof value.fetched_at !== "string" || !Number.isFinite(Date.parse(value.fetched_at))
            || (value.support_url !== null && typeof value.support_url !== "string")
            || ![value.total, value.month_count, value.filtered, value.ttl_seconds].every(v => Number.isSafeInteger(v) && v >= 0)) {
          throw new TypeError("捐赠名单数据格式异常");
        }
        return {
          items: value.list.map(normalizeDonation), total: value.total, month: value.month_count,
          filtered: value.filtered, more: value.has_more,
          expires: Date.now() + Math.min(DONATION_CACHE_MS, value.ttl_seconds * 1000),
        };
      },
    });
  }

  // getJson 已记录原始异常，页面只展示公开请求号
  function failStatus(error) {
    const message = text("about.support.failed", "捐赠名单加载失败");
    return typeof error.requestId === "string" && error.requestId
      ? message + " · " + error.requestId : message;
  }

  function donorRows(data, compact) {
    const list = donationNode("ol", compact ? "donation-preview" : "donation-list");
    const locale = globalThis.STI18n.intlLocale();
    const formats = new Map();
    for (const item of compact ? data.items.slice(0, 6) : data.items) {
      const row = donationNode("li", "donation-entry");
      const user = donationNode(item.profile ? "a" : "span", "donation-user");
      const name = item.anonymous ? text("about.support.anonymous", "匿名支持者") : item.name;
      if (item.profile) externalNavigation.applyToLink(user, item.profile);
      user.title = item.profile ? text("about.support.profile", "查看 $name$ 的主页", { name }) : name;
      const portrait = donationNode("span", item.anonymous ? "donation-avatar anonymous" : "donation-avatar");
      portrait.setAttribute("aria-hidden", "true");
      const initial = item.anonymous ? "♥" : Array.from(name.trim())[0];
      if (item.avatar) {
        const image = donationNode("img");
        image.alt = "";
        image.loading = "lazy";
        image.referrerPolicy = "no-referrer";
        image.onerror = () => { portrait.textContent = initial; };
        image.src = item.avatar;
        portrait.append(image);
      } else portrait.textContent = initial;
      const label = donationNode("span");
      const date = item.date || text("about.support.noDate", "日期未知");
      label.append(donationNode("strong", "", name), donationNode("small", "donation-meta", item.platform + " · " + date));
      user.append(portrait, label);
      row.append(user);
      if (!compact) row.append(donationNode("span", "donation-meta", item.platform), donationNode("span", "donation-meta", date));
      if (item.decimalAmount !== null) {
        const key = item.currency + item.amount_scale;
        if (!formats.has(key)) formats.set(key, new Intl.NumberFormat(locale, {
          style: "currency", currency: item.currency, minimumFractionDigits: item.amount_scale, maximumFractionDigits: item.amount_scale,
        }));
        row.append(donationNode("span", "amount", formats.get(key).format(item.decimalAmount)));
      }
      list.append(row);
    }
    return list;
  }

  function donationStats(host, data) {
    const metric = (title, count) => {
      const label = donationNode("span", "", title);
      label.append(donationNode("b", "", count.toLocaleString(globalThis.STI18n.intlLocale())));
      return label;
    };
    host.replaceChildren(metric(text("about.support.total", "累计公开"), data.total),
      metric(text("about.support.month", "本月公开"), data.month));
  }

  function donorNotice(message, retry) {
    const box = donationNode("div", "donation-state", message);
    box.setAttribute("role", retry ? "alert" : "status");
    if (retry) box.append(donationButton(text("common.retry", "重试"), retry, "donation-btn about-donors-retry"));
    return box;
  }

  function renderDonors(shadow) {
    const host = shadow.querySelector(".donation-content");
    if (!host) return;
    const view = host.closest(".about-donors");
    const stats = view.querySelector(".donation-stats");
    const refresh = view.querySelector(".donation-refresh");
    refresh.disabled = Boolean(donorsLoading);
    host.setAttribute("aria-busy", String(refresh.disabled));
    if (donors && donors.expires > Date.now()) {
      donationStats(stats, donors);
      host.replaceChildren(donors.items.length ? donorRows(donors, true) : donorNotice(text("about.support.empty", "暂无公开捐赠记录")));
    } else {
      stats.replaceChildren();
      const retry = donorsFailure ? () => refreshDonors(shadow, true) : null;
      const state = donorsLoading || !donors ? text("common.loading", "正在加载") : text("about.support.expired", "名单已过期，请刷新");
      host.replaceChildren(donorNotice(donorsFailure || state, retry));
    }
  }

  // 请求层已记录原始错误。仅把请求失败传给两处视图，渲染异常由各自页面处理
  async function donationResult(params) {
    try {
      const data = await fetchDonations(params);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error, message: failStatus(error) };
    }
  }

  function showPreview(shadow) {
    if (!shadow.host.isConnected) return;
    try {
      renderDonors(shadow);
    } catch (error) {
      log.error("donation-preview-render", "捐赠简览显示失败", { error });
      const host = shadow.querySelector(".donation-content");
      if (!host) return;
      host.closest(".about-donors").querySelector(".donation-stats").replaceChildren();
      host.replaceChildren(donorNotice(text("about.support.renderFailed", "名单显示失败"), () => refreshDonors(shadow, true)));
    }
  }

  // 首页和弹窗只共用未筛选的最新第一页。离开页面后丢弃迟到的回执
  async function refreshDonors(shadow, force = false) {
    if (donorsLoading) return donorsLoading;
    if (!force && donors && Date.now() < donors.expires) {
      showPreview(shadow);
      return { ok: true, data: donors };
    }
    clearTimeout(donorExpiry);
    donors = null;
    donorsFailure = "";
    const work = donationResult(new URLSearchParams({ page: "1", limit: DONATION_PAGE_SIZE, sort: "newest" }));
    donorsLoading = work;
    showPreview(shadow);
    const result = await work;
    if (donorsLoading !== work) return null;
    donorsLoading = null;
    if (result.ok) {
      donors = result.data;
      donorExpiry = window.setTimeout(() => {
        donors = null;
        donorsFailure = text("about.support.expired", "名单已过期，请刷新");
        showPreview(shadow);
      }, Math.max(0, donors.expires - Date.now()));
    } else donorsFailure = result.message;
    showPreview(shadow);
    return result;
  }

  // 与网站共用北京时间日历口径，订单日期是日期字符串，不作为支付时间转换
  function donationDates(period) {
    const date = new Date(Date.now() + 8 * 3600000);
    const end = date.toISOString().slice(0, 10);
    if (period === "month") date.setUTCDate(1);
    if (period === "year") date.setUTCMonth(0, 1);
    if (period === "quarter") {
      const day = date.getUTCDate();
      date.setUTCMonth(date.getUTCMonth() - 2, 0);
      date.setUTCDate(Math.min(day, date.getUTCDate()));
    }
    return [date.toISOString().slice(0, 10), end];
  }

  function openDonations(shadow, opener) {
    if (closeDonations) return;
    const layer = donationNode("div", "donation-layer");
    const dialog = donationNode("div", "donation-window");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "donation-title");
    const header = donationNode("header", "donation-head");
    const title = donationNode("div", "donation-title", text("about.support.listTitle", "捐赠名单"));
    title.id = "donation-title";
    const close = donationButton("", () => dismiss(), "donation-close");
    close.title = text("common.close", "关闭");
    close.setAttribute("aria-label", close.title);
    header.append(title, close);

    const filters = donationNode("form", "donation-filters");
    const select = (label, entries) => {
      const input = donationNode("select");
      input.setAttribute("aria-label", label);
      for (const [key, name] of entries) input.add(new Option(name, key));
      filters.append(input);
      return input;
    };
    const period = select(text("about.support.period", "捐赠日期"), [
      ["", text("about.support.any", "全部日期")], ["month", text("about.support.thisMonth", "本月")],
      ["quarter", text("about.support.quarter", "近三个月")], ["year", text("about.support.year", "今年")],
      ["custom", text("about.support.custom", "自定义日期")],
    ]);
    const sort = select(text("about.support.sort", "排序"), [
      ["newest", text("about.support.new", "最新在前")], ["oldest", text("about.support.old", "最早在前")],
    ]);
    const refresh = donationButton(text("common.refresh", "刷新"), () => read(page, true));
    const reset = donationButton(text("about.support.reset", "重置"), () => {
      filters.reset();
      range = [];
      dates.hidden = true;
      end.setCustomValidity("");
      read(1);
    });
    const stats = donationNode("div", "donation-stats");
    const dates = donationNode("div", "donation-period");
    const start = donationNode("input"), end = donationNode("input");
    start.type = end.type = "date";
    start.setAttribute("aria-label", text("about.support.start", "开始日期"));
    end.setAttribute("aria-label", text("about.support.end", "结束日期"));
    const apply = donationNode("button", "donation-btn", text("about.support.apply", "查询"));
    dates.hidden = true;
    dates.append(start, donationNode("span", "", "–"), end, apply);
    filters.append(refresh, reset, stats, dates);

    const body = donationNode("div", "donation-scroll");
    const footer = donationNode("footer", "donation-footer");
    const pager = donationNode("div", "donation-pager");
    const match = donationNode("span");
    match.setAttribute("aria-live", "polite");
    const pages = donationNode("span");
    const prev = donationButton(text("about.support.prev", "上一页"), () => read(page - 1));
    const next = donationButton(text("about.support.next", "下一页"), () => read(page + 1));
    pager.append(prev, pages, next);
    footer.append(donationLink(text("about.support.web", "网站名单"), DONATE_URL + "?tab=list"), match, pager);
    dialog.append(header, filters, body, footer);
    layer.append(dialog);
    shadow.querySelector("[data-settings-dialog-host]").append(layer);

    let page = 1, generation = 0, expiry;
    let range = [];
    const life = globalThis.STDialogLifecycle.open({ root: layer, trap: dialog, restore: opener, initial: close, onEscape: dismiss });
    function dismiss() {
      generation++;
      clearTimeout(expiry);
      layer.remove();
      life.close();
      closeDonations = null;
      if (!opener.isConnected) focusElement(shadow.querySelector(".donation-all"));
    }
    closeDonations = dismiss;
    window.requestAnimationFrame(() => {
      if (layer.isConnected) {
        layer.classList.add("show");
        life.focusInitial();
      }
    });

    function clearPage() {
      clearTimeout(expiry);
      prev.disabled = next.disabled = true;
      match.textContent = pages.textContent = "";
      stats.replaceChildren();
      body.replaceChildren();
      body.scrollTop = 0;
      body.removeAttribute("aria-busy");
    }

    // 筛选或关闭使先前的响应失效，只有对应请求可以更新分页和加载状态
    async function read(target, force = false) {
      const seq = ++generation;
      page = target;
      clearPage();
      body.setAttribute("aria-busy", "true");
      body.append(donorNotice(text("common.loading", "正在加载")));
      refresh.disabled = true;
      const params = new URLSearchParams({ page: String(page), limit: DONATION_PAGE_SIZE, sort: sort.value });
      // 日期输入仅在点击查询后生效，翻页与重试使用当前结果的范围
      const [from, to] = range;
      if (from) params.set("start_date", from);
      if (to) params.set("end_date", to);
      const home = page === 1 && !from && !to && sort.value === "newest";
      const retry = () => read(target, true);
      const result = await (home ? refreshDonors(shadow, force) : donationResult(params));
      if (seq !== generation || !layer.isConnected) return;
      refresh.disabled = false;
      body.removeAttribute("aria-busy");
      if (!result) return;
      if (!result.ok) {
        body.replaceChildren(donorNotice(result.message, retry));
        return;
      }
      const { data } = result;
      // 撤回公开可能令末页消失，只回到实际存在的更小页码
      const totalPages = Math.max(1, Math.ceil(data.filtered / DONATION_PAGE_SIZE));
      if (page > totalPages) return read(totalPages, true);
      try {
        donationStats(stats, data);
        match.textContent = text("about.support.filtered", "共 $count$ 笔", { count: data.filtered });
        pages.textContent = page + " / " + totalPages;
        prev.disabled = page === 1;
        next.disabled = !data.more;
        const state = data.total ? text("about.support.none", "没有符合条件的捐赠记录") : text("about.support.empty", "暂无公开捐赠记录");
        body.replaceChildren(data.items.length ? donorRows(data, false) : donorNotice(state));
        expiry = window.setTimeout(() => {
          clearPage();
          body.append(donorNotice(text("about.support.expired", "名单已过期，请刷新"), retry));
        }, Math.max(0, data.expires - Date.now()));
      } catch (error) {
        log.error("donation-list-render", "捐赠名单显示失败", { error });
        clearPage();
        body.append(donorNotice(text("about.support.renderFailed", "名单显示失败"), retry));
      }
    }

    dates.oninput = () => { end.setCustomValidity(""); };
    filters.onsubmit = event => {
      event.preventDefault();
      if (period.value !== "custom") return;
      end.setCustomValidity(start.value && end.value && start.value > end.value ? text("about.support.range", "结束日期不能早于开始日期") : "");
      if (!filters.reportValidity()) return;
      range = [start.value, end.value];
      read(1);
    };
    period.onchange = () => {
      dates.hidden = period.value !== "custom";
      end.setCustomValidity("");
      if (!dates.hidden) {
        start.value = range[0] || "";
        end.value = range[1] || "";
        start.focus();
        return;
      }
      range = period.value ? donationDates(period.value) : [];
      read(1);
    };
    sort.onchange = () => read(1);
    read(1);
  }

  async function exportDiagLog(shadow, ctx) {
    const startedAt = Date.now();
    const operationId = globalThis.STLoggerFactory.createOperationId();
    log.info("diag-log-export-start", "开始导出日志", { operationId });
    try {
      const response = await sendLogMessage("LOG_EXPORT", { operationId });
      if (response.summary?.debug?.containsDetailedData) {
        const action = await ctx.dialog(shadow, {
          title: text("about.debug.exportTitle", "导出包含详细诊断数据的日志"),
          message: text("about.debug.exportWarning", "日志包含详细业务数据，可能涉及隐私。关闭日志不会删除这些记录，请仅将导出文件提供给可信人员。是否继续导出？"),
          actions: [{ id: "cancel", label: text("common.cancel", "取消") }, { id: "export", label: text("common.export", "导出"), primary: true }],
        });
        if (action !== "export") return;
      }
      const pack = await globalThis.STSettingsDiagnosticsExport?.build?.(response);
      if (!pack?.blob) {
        throw new Error(text("about.logs.buildFailed", "日志生成失败"));
      }
      downloadBlob(pack.filename || response.filename, pack.blob);
      logStats = response.stats || logStats;
      log.info("diag-log-export-success", "日志导出成功", {
        count: Number(logStats?.count) || 0,
        sizeBytes: Number(logStats?.sizeBytes) || 0,
        operationId,
        durationMs: Date.now() - startedAt,
      });
      ctx.refresh("about");
    } catch (error) {
      log.error("diag-log-export-failed", "日志导出失败", {
        error,
        operationId,
        durationMs: Date.now() - startedAt,
      });
      ctx.dialog(shadow, { title: text("about.logs.exportFailedTitle", "导出日志失败"), message: error?.message || String(error) });
    }
  }

  async function clearDiagLog(shadow, ctx) {
    const action = await ctx.dialog(shadow, {
      title: text("about.logs.clearTitle", "清空诊断日志"),
      message: text("about.logs.clearWarning", "清空后将无法导出当前排查现场，确认要继续吗？"),
      actions: [
        { id: "clear", label: text("common.clear", "清空"), primary: true },
        { id: "cancel", label: text("common.cancel", "取消") },
      ],
    });
    if (action !== "clear") {
      return;
    }
    const startedAt = Date.now();
    const operationId = globalThis.STLoggerFactory.createOperationId();
    try {
      const response = await sendLogMessage("LOG_CLEAR", { operationId });
      logStats = response.stats || null;
      log.info("diag-log-clear-success", "诊断日志清空成功", {
        operationId,
        durationMs: Date.now() - startedAt,
      });
      ctx.refresh("about");
    } catch (error) {
      log.error("diag-log-clear-failed", "诊断日志清空失败", {
        error,
        operationId,
        durationMs: Date.now() - startedAt,
      });
      ctx.dialog(shadow, { title: text("about.logs.clearFailedTitle", "清空诊断日志失败"), message: error?.message || String(error) });
    }
  }

  function focusElement(element) {
    if (!element?.isConnected || typeof element.focus !== "function") {
      return false;
    }
    try {
      element.focus({ preventScroll: true });
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "settings", feature: "pages-about", event: "focus-element-failed", message: "恢复界面焦点失败", level: "warn", phase: "focusElement" });
      element.focus();
    }
    return true;
  }

  function restoreLogFocus(shadow, target) {
    if (focusElement(target)) {
      return;
    }
    focusElement(shadow.querySelector("[data-about-log='current'], .about-check, .about-update-link"));
  }

  function trapLogTab(layer, event) {
    if (event.key !== "Tab") {
      return;
    }
    const controls = Array.from(layer.querySelectorAll("button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])"))
      .filter((element) => element.getClientRects().length > 0);
    if (!controls.length) {
      event.preventDefault();
      return;
    }
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && event.target === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function showLogDialog(shadow, ctx, options = {}) {
    const panel = shadow.querySelector("[data-settings-dialog-host]");
    if (!panel) {
      return Promise.resolve("");
    }

    const restoreTarget = shadow.activeElement;
    panel.querySelector(".about-log-layer")?.remove();
    const layer = document.createElement("div");
    const box = document.createElement("div");
    const head = document.createElement("div");
    const title = document.createElement("div");
    const closeBtn = document.createElement("button");
    const content = document.createElement("div");
    const logBox = document.createElement("div");

    layer.className = "about-log-layer";
    layer.tabIndex = -1;
    box.className = "about-log-dialog";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "st-about-log-title");
    head.className = "about-log-head";
    title.className = "about-log-title";
    title.id = "st-about-log-title";
    title.textContent = String(options.title || text("about.update.logTitle", "更新日志"));
    closeBtn.className = "about-log-close";
    closeBtn.type = "button";
    closeBtn.dataset.aboutDialogAction = "close";
    closeBtn.setAttribute("aria-label", text("common.close", "关闭"));
    closeBtn.title = text("common.close", "关闭");
    closeBtn.textContent = "×";
    content.className = "about-log-content";
    logBox.className = "about-log-dialog-body";
    const checker = globalThis.STUpdateChecker;
    const item = options.item;
    const dom = globalThis.STDomUtils;
    dom.setTrustedHTML(logBox, dom.trustedHTML(checker.latestHtml(item), "about-update-log-sanitized-renderer"));

    head.append(title, closeBtn);
    if (options.meta) {
      const meta = document.createElement("div");
      meta.className = "about-log-meta";
      meta.textContent = String(options.meta);
      content.appendChild(meta);
    }
    if (options.label) {
      const label = document.createElement("div");
      label.className = "about-log-label";
      label.textContent = String(options.label);
      content.appendChild(label);
    }
    content.appendChild(logBox);

    if (options.actions?.length) {
      const actions = document.createElement("div");
      actions.className = "about-log-actions";
      for (const action of options.actions) {
        const btn = document.createElement("button");
        btn.className = `about-log-action${action.primary ? " primary" : ""}`;
        btn.type = "button";
        btn.dataset.aboutDialogAction = String(action.id || "");
        btn.textContent = String(action.label || "");
        actions.appendChild(btn);
      }
      content.appendChild(actions);
    }

    box.append(head, content);
    layer.appendChild(box);
    panel.appendChild(layer);
    checker.showDetail(logBox, item.version, item.id ? item : null);

    return new Promise((resolve) => {
      let done = false;
      const close = (value) => {
        if (done) {
          return;
        }
        done = true;
        layer.classList.remove("show");
        window.setTimeout(() => {
          layer.remove();
          restoreLogFocus(shadow, restoreTarget);
          resolve(value);
        }, 120);
      };

      layer.addEventListener("click", (event) => {
        const action = event.target.closest("[data-about-dialog-action]");
        if (action) {
          close(action.dataset.aboutDialogAction || "");
          return;
        }
        if (event.target === layer) {
          close("cancel");
        }
      });
      layer.addEventListener("keydown", (event) => {
        trapLogTab(layer, event);
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close("cancel");
        }
      });

      window.requestAnimationFrame(() => {
        layer.classList.add("show");
        closeBtn.focus();
      });
    });
  }

  async function show(shadow, ctx, next) {
    if (next.hasNew) {
      const latest = next.latest;
      const target = globalThis.STUpdateChecker.updateAction(next);
      const action = await showLogDialog(shadow, ctx, {
        title: text("updateReminder.title", "Steam Buff 发现新版本"),
        meta: `${text("updateReminder.currentVersion", "当前版本：$version$", { version: verLabel(next.current) })}\n${text("updateReminder.latestVersion", "最新版本：$version$", { version: verLabel(next.remote) })}`,
        label: text("updateReminder.releaseNotes", "新版日志"), item: latest,
        actions: [{ id: "open", label: target.label, primary: true }],
      });
      if (action === "open") globalThis.STUpdateChecker.openUpdate(next);
      return;
    }
    const state = updateStatus(next);
    if (state.cls === "ok") return;
    await ctx.dialog(shadow, {
      title: text("about.update.checkTitle", "检查更新"), message: state.text,
      actions: [{ id: "ok", label: text("common.confirm", "确认"), primary: true }],
    });
  }

  function paintUpdateCheck(shadow, ctx) {
    const button = shadow.querySelector(".about-check");
    if (!button) return;
    button.setAttribute("aria-busy", String(busy));
    button.setAttribute("aria-disabled", String(busy));
    const actions = button.parentElement;
    const badge = actions.querySelector(".about-update-badge");
    const state = status();
    badge.classList.toggle("warn", state.cls === "warn");
    badge.classList.toggle("ok", state.cls === "ok");
    if (badge.textContent !== state.text) badge.textContent = state.text;
    if (busy) return button;
    const link = actions.querySelector(".about-update-link-slot");
    globalThis.STDomUtils.setTrustedHTML(link, globalThis.STDomUtils.trustedHTML(updateLink(ctx), "settings-about-update-link"));
    return button;
  }

  async function check(shadow, ctx) {
    if (busy) return;
    const signal = globalThis.STSettingsToast.capture(shadow);
    const hadFocus = shadow.activeElement?.classList.contains("about-check");
    const finish = () => {
      busy = false;
      const button = paintUpdateCheck(shadow, ctx);
      if (hadFocus) globalThis.STSettingsToast.restoreFocus(button, signal);
      return globalThis.STSettingsToast.isCurrent(button, signal);
    };
    busy = true;
    paintUpdateCheck(shadow, ctx);
    try {
      info = await request();
      if (finish()) await show(shadow, ctx, info);
    } catch (error) {
      log.error("update-check-failed", "手动检查更新失败", { error });
      if (finish()) await ctx.dialog(shadow, { title: text("about.update.checkFailedTitle", "检查更新失败"), message: error.message });
    }
  }

  async function refreshStatus(ctx) {
    if (busy) {
      return;
    }

    busy = true;
    ctx.refresh("about");
    try {
      info = await requestStatus();
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "settings", feature: "pages-about", event: "refresh-status-failed", message: "刷新更新状态失败", level: "warn", phase: "refreshStatus" });
    } finally {
      busy = false;
      ctx.refresh("about");
    }
  }

  function home(ctx) {
    return ctx.homepage?.() || UPDATE_PAGE;
  }

  function externalAttributes(ctx, url) {
    const navigation = externalNavigation.resolve(url || "");
    const target = navigation.target ? ` target="${ctx.esc(navigation.target)}"` : "";
    return `href="${ctx.esc(navigation.href)}"${target} rel="${ctx.esc(navigation.rel)}"`;
  }

  function appIconUrl() {
    return globalThis.STSettingsAssets?.appIcon?.() || "";
  }

  function updateStatus(value) {
    if (!value) return { text: text("about.update.notChecked", "暂未检查"), cls: "" };
    if (value.status === "pending") return { text: text("about.update.storePending", "商店尚未同步目标版本"), cls: "warn" };
    if (value.status === "unconfigured") return { text: text("about.update.unconfigured", "更新发布目标尚未配置"), cls: "warn" };
    if (value.status === "unavailable") return { text: text("about.update.unavailable", "更新状态暂不可确认"), cls: "warn" };
    if (value.hasNew) return { text: text("about.update.newVersion", "发现新版本 $version$", { version: verLabel(value.remote) }), cls: "warn" };
    if (value.status === "ready" && value.checkedAt) return { text: text("about.update.latest", "已是最新"), cls: "ok" };
    return { text: text("about.update.notChecked", "暂未检查"), cls: "" };
  }

  function status() {
    return busy ? { text: text("about.update.checking", "检查中"), cls: "" } : updateStatus(info);
  }

  function updateLink(ctx) {
    if (info?.status !== "ready") return "";
    const action = globalThis.STUpdateChecker.updateAction(info);
    return action ? `<a class="about-update-link" ${externalAttributes(ctx, action.url)}>${ctx.esc(action.label)}</a>` : "";
  }

  function actionCard(ctx, item) {
    const iconClass = item.gold ? " gold" : "";
    return `
      <div class="about-action-card" data-about-action="${ctx.esc(item.action)}">
        ${item.extra || ""}
        <div class="about-card-head">
          <div class="about-card-label">
            <div class="about-card-icon${iconClass}">${icon(item.icon)}</div>
            <div class="about-card-title">${item.title}</div>
          </div>
          ${item.headAction || ""}
        </div>
        <div class="about-card-desc">${item.desc}</div>
        <div class="about-card-actions">${item.actions}</div>
      </div>
    `;
  }

  function openSourceHtml(ctx) {
    const links = OPEN_SOURCE_LIBS.map(item => `
      <a class="about-open-source-link" ${externalAttributes(ctx, item.url)}>
        <span>${ctx.esc(text(item.nameKey, item.name))}</span> ↗
      </a>
    `).join("");
    return `
      <section class="about-open-source">
        <div class="about-open-source-head">
          <div class="about-open-source-title">
            <span class="about-card-icon">${icon("code")}</span>
            <span>${ctx.esc(text("about.openSource.title", "开放源代码库"))}</span>
          </div>
        </div>
        <div class="about-open-source-grid">
          ${links}
        </div>
      </section>
    `;
  }

  function html(ctx) {
    const url = home(ctx);
    const feedbackUrl = FEEDBACK_URL || url;
    const appIcon = appIconUrl();
    const current = ctx.version() || text("about.common.unknownVersion", "未知版本");
    const state = status(ctx);
    const debugEnabled = globalThis.STLoggerFactory.getDebugState().enabled;
    const debugNote = debugReadFailed
      ? text("about.debug.unavailable", "日志开关状态暂不可用，请重新打开设置重试")
      : debugEnabled
        ? text("about.debug.active", "排障后请关闭，谨慎分享日志")
        : text("about.debug.inactive", "已关闭，不生成新日志");
    const quick = [
      actionCard(ctx, {
        action: "project-home",
        icon: "globe",
        title: text("about.card.home.title", "项目主页"),
        desc: text("about.card.home.desc", "访问官网获取最新动态"),
        actions: `<a class="about-action-link" ${externalAttributes(ctx, url)}>${ctx.esc(text("about.card.home.action", "打开官网"))} ↗</a>`,
      }),
      actionCard(ctx, {
        action: "feedback",
        icon: "feedback",
        title: text("about.card.feedback.title", "问题反馈"),
        desc: text("about.card.feedback.desc", "提交 Bug 或功能建议"),
        actions: `<a class="about-action-link" ${externalAttributes(ctx, feedbackUrl)}>${ctx.esc(text("about.card.feedback.action", "提交反馈"))} ↗</a>`,
      }),
      actionCard(ctx, {
        action: "version-log",
        icon: "logs",
        title: text("about.card.versionLog.title", "版本日志"),
        desc: text("about.card.versionLog.desc", "查看当前版本更新内容"),
        actions: `<button class="about-action-link about-log-more" type="button" data-about-log="current">${ctx.esc(text("about.card.versionLog.action", "查看日志"))} ↗</button>`,
      }),
      actionCard(ctx, {
        action: "diag-log",
        icon: "pulse",
        title: ctx.esc(text("about.card.logs.title", "日志")),
        headAction: `<button type="button" class="about-debug-toggle" role="switch" aria-checked="${debugEnabled}" ${!debugReady || debugBusy ? "disabled" : ""}><span>${ctx.esc(text("about.debug.title", "开启日志"))}</span><span class="about-debug-track" aria-hidden="true"></span></button>`,
        desc: `${logSummary(ctx)}<div class="about-debug-note${debugEnabled && !debugReadFailed ? " about-debug-note-active" : ""}">${ctx.esc(debugNote)}</div>`,
        actions: `<button class="about-action-link about-log-export" type="button">${ctx.esc(text("about.card.logs.export", "导出日志"))}</button><button class="about-action-link danger divider about-log-clear" type="button">${ctx.esc(text("about.card.logs.clear", "清空日志"))}</button>`,
      }),
      actionCard(ctx, {
        action: "support-author",
        icon: "heart",
        title: text("about.card.support.title", "支持作者"),
        desc: text("about.card.support.desc", "一杯咖啡，让更新更有动力"),
        gold: true,
        actions: `<a class="about-action-link gold" ${externalAttributes(ctx, DONATE_URL)}>${ctx.esc(text("about.support.action", "去支持"))} ↗</a>`,
      }),
    ];
    return `
      <div class="about-page">
        <section class="about-hero">
          <div class="about-hero-icon">
            <img class="about-hero-logo" src="${ctx.esc(appIcon)}" alt="" loading="lazy">
          </div>
          <div class="about-hero-main">
            <div class="about-hero-title">
              <span class="about-hero-name">Steam Buff</span>
              <span class="about-version-tag">${ctx.esc(verLabel(current))}</span>
            </div>
            <div class="about-hero-meta">
              <span>${ctx.esc(text("about.tagline", "给 Steam 客户端加个 Buff"))}</span>
            </div>
          </div>
          <div class="about-hero-actions">
            <span class="about-update-badge ${state.cls}" role="status">${ctx.esc(state.text)}</span>
            <span class="about-update-link-slot">${updateLink(ctx)}</span>
            <button class="about-check update-check" type="button" aria-disabled="${busy}" aria-busy="${busy}">
              ${icon("refresh")}<span class="about-spinner" aria-hidden="true"></span>
              <span>${ctx.esc(text("about.update.checkTitle", "检查更新"))}</span>
            </button>
          </div>
        </section>

        <section class="about-quick-grid">
          ${quick.join("")}
        </section>

        <section class="about-donors">
          <div class="about-donors-head">
            <div class="about-donors-title">
              ${icon("heart")}
              <span>${ctx.esc(text("about.support.recent", "最近捐赠"))}</span>
            </div>
            <div class="donation-actions">
              <button type="button" class="about-action-link donation-refresh">${ctx.esc(text("common.refresh", "刷新"))}</button>
              <a class="about-action-link" ${externalAttributes(ctx, DONATE_URL + "?tab=mine")}>${ctx.esc(text("about.support.mine", "我的捐赠"))} ↗</a>
              <button type="button" class="about-action-link donation-all">${ctx.esc(text("about.support.all", "查看全部"))}</button>
            </div>
          </div>
          <div class="donation-stats"></div>
          <div class="donation-content" aria-live="polite"></div>
        </section>

        ${openSourceHtml(ctx)}

        <div class="about-footer">Steam Buff · ${ctx.esc(text("about.footer.personalProject", "个人非商业项目"))} · GPL v3 · © 2026 Ricky</div>
      </div>
    `;
  }

  function handle(event, shadow, ctx) {
    const all = event.target.closest(".donation-all");
    if (all) {
      openDonations(shadow, all);
      return true;
    }
    if (event.target.closest(".donation-refresh")) {
      void refreshDonors(shadow, true);
      return true;
    }
    if (event.target.closest(".about-debug-toggle")) {
      void toggleDebug(shadow, ctx);
      return true;
    }
    const more = event.target.closest("[data-about-log]");
    if (more) {
      showCurrentLog(shadow, ctx);
      return true;
    }

    const btn = event.target.closest(".update-check");
    if (btn) {
      void check(shadow, ctx);
      return true;
    }

    if (event.target.closest(".about-log-export")) {
      exportDiagLog(shadow, ctx);
      return true;
    }

    if (event.target.closest(".about-log-clear")) {
      clearDiagLog(shadow, ctx);
      return true;
    }

    return false;
  }

  function backupHtml(ctx) {
    return `<section class="section-card settings-card" data-about-action="settings-backup">
      <h2 class="section-header title">${ctx.esc(text("about.card.backup.title", "设置备份"))}</h2>
      <div class="settings-actions form-footer">
        <input class="about-settings-file" type="file" accept="application/json,.json" hidden>
        <button class="btn btn-secondary about-settings-export" type="button">${ctx.esc(text("common.export", "导出"))}</button>
        <button class="btn btn-secondary about-settings-import" type="button">${ctx.esc(text("common.import", "导入"))}</button>
      </div>
    </section>`;
  }

  function handleBackup(event, shadow, ctx) {
    if (event.target.closest(".about-settings-export")) {
      void exportSettings(shadow, ctx);
      return true;
    }
    if (event.target.closest(".about-settings-import")) {
      const input = shadow.querySelector(".about-settings-file");
      input.value = "";
      input.onchange = () => { void importSettingsFile(shadow, ctx, input.files?.[0]); };
      input.click();
      return true;
    }
    return false;
  }

  pages.register({ id: "sync-backup", name: "同步与备份", html: backupHtml, handle: handleBackup });

  function emptyUpdateInfo(ctx) {
    const current = ctx.version() || text("about.common.unknownVersion", "未知版本");
    return {
      current,
      remote: "",
      latest: null,
      link: home(ctx),
      hasNew: false,
      checkedAt: 0,
    };
  }

  function onOpen(shadow, ctx) {
    info ||= emptyUpdateInfo(ctx);
    return Promise.all([refreshDebugState(shadow, ctx), refreshStatus(ctx), refreshLogStats(ctx), refreshDonors(shadow)]);
  }

  pages.register({
    id: "about",
    name: "关于",
    hideHeader: true,
    order: 910,
    html,
    handle,
    onOpen,
    renderDonors: showPreview,
    dispose() {
      debugBinding?.dispose();
      closeDonations?.();
      clearTimeout(donorExpiry);
      donors = donorsLoading = null;
      donorsFailure = "";
    },
    style: STYLE,
  });
})();
