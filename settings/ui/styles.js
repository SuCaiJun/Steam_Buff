/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|样式表
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const sharedCss = globalThis.STComponents?.css;
  if (!sharedCss?.dialog || !sharedCss?.button) {
    throw new Error("[Steam Buff] 设置样式依赖 STComponents 未加载");
  }

  const SHARED_DIALOG_CSS = sharedCss.compose(
    sharedCss.dialog({
      variant: "standard",
      layerPosition: "absolute",
      layerZIndex: "var(--st-z-index-dropdown)",
      layerSelectors: ".settings-dialog-layer",
      openLayerSelectors: ".settings-dialog-layer.show",
      surfaceSelectors: ".settings-dialog",
      openSurfaceSelectors: ".settings-dialog-layer.show .settings-dialog",
      titleSelectors: ".settings-dialog-title",
      headerSelectors: ".settings-native-layer .settings-dialog-header",
      closeSelectors: ".settings-dialog-close",
      width: "min(420px, calc(100% - 24px))",
      surfacePadding: "var(--st-dialog-body-padding)",
    }),
    sharedCss.button(".dialog-btn", {
      variant: "secondary",
      minWidth: "76px",
      padding: "0 14px",
    }),
    sharedCss.button(".dialog-btn.primary", {
      variant: "primary",
      minWidth: "76px",
      padding: "0 14px",
    }),
    sharedCss.button(".dialog-btn.danger", {
      variant: "danger",
      minWidth: "76px",
      padding: "0 14px",
    }),
    sharedCss.button(".setup-skip", { variant: "ghost" }),
    sharedCss.button(".ai-service-icon-button", {
      variant: "ghost",
      density: "compact",
    })
  );

  const BASE_CSS = `
        * {
          box-sizing: border-box;
        }

        button,
        a {
          font-family: inherit;
        }

        .settings-dialog-title {
          margin: 0 0 8px;
          letter-spacing: 0;
        }

        .settings-dialog-message {
          min-height: 24px;
          color: var(--st-dialog-muted-color, var(--st-color-text-muted));
          font-size: var(--st-font-size-body-small, 13px);
          line-height: 1.55;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        dialog.settings-native-layer {
          position: fixed;
          width: 100%;
          height: 100%;
          max-width: none;
          max-height: none;
          margin: 0;
          padding: 16px;
          border: 0;
          background: transparent;
          align-items: center;
          overflow: hidden;
          overscroll-behavior: contain;
        }

        dialog.settings-native-layer:not([open]) { display: none; }
        dialog.settings-native-layer::backdrop {
          background: var(--st-color-overlay-soft);
          overflow: hidden;
          overscroll-behavior: contain;
        }

        .settings-native-layer .settings-dialog {
          display: flex;
          flex-direction: column;
          max-height: 100%;
          padding: 0;
          background: var(--st-dialog-surface);
        }

        .settings-native-layer .settings-dialog-header {
          flex: none;
        }
        .settings-native-layer .settings-dialog-title { margin: 0; }
        .settings-dialog-heading { flex: 1; min-width: 0; }
        .settings-dialog-subtitle {
          margin: 6px 0 0;
          color: var(--st-dialog-muted-color);
          font-size: var(--st-font-size-body-small);
          font-weight: var(--st-font-weight-regular);
          line-height: 1.5;
        }
        .settings-dialog-title-icon {
          flex: none;
          width: 24px;
          height: 24px;
          background: var(--st-color-text-secondary);
          mask: var(--settings-dialog-icon) center / contain no-repeat;
        }
        .settings-dialog-header:has(.settings-dialog-subtitle) {
          height: auto;
          min-height: 80px;
          gap: 16px;
          padding: 16px 20px;
        }
        .settings-dialog-header:has(.settings-dialog-subtitle) .settings-dialog-close { align-self: flex-start; }
        .settings-native-layer .settings-dialog-message {
          flex: 1 1 auto;
          min-height: 0;
          max-height: none;
          padding: 16px;
          overflow: auto;
          overscroll-behavior: contain;
          scrollbar-width: thin;
          scrollbar-color: var(--st-color-border-hover) transparent;
          white-space: normal;
        }
        .settings-native-layer .settings-dialog-actions {
          flex: none;
          margin: 0;
          padding: 12px 16px;
          border-top: 1px solid var(--st-dialog-divider);
          flex-wrap: wrap;
        }
        .settings-native-layer .settings-form-dialog { width: min(640px, 100%); }
        .settings-native-layer .wf-editor-dialog { width: min(840px, 100%); }
        .ai-service-editor { position: relative; }
        .ai-service-editor .settings-row { padding-inline: 0; }
        .ai-service-editor .settings-value { flex: 0 1 280px; }
        .ai-service-editor .settings-control { width: 100%; min-width: 0; box-sizing: border-box; }
        ${globalThis.STComponents.aiServiceEditorCss}
        .ai-service-editor .ai-permission-wait { inset: 0; }
        .ai-service-editor .ai-service-feedback { padding: 12px 0 0; }

        .settings-dialog-note {
          display: block;
          margin-top: 4px;
          color: var(--st-dialog-muted-color);
          font-size: 12px;
        }

        .settings-name-switch .settings-dialog-title { font-size: 16px; font-weight: 700; }
        .settings-name-switch .settings-dialog-message {
          color: var(--st-dialog-text-color);
          font-size: var(--st-font-size-body);
        }
        .settings-name-switch .settings-dialog-note {
          margin-top: 8px;
          font-size: inherit;
          font-weight: 700;
          color: var(--st-color-danger);
        }

        .settings-dialog-emphasis {
          font-weight: 700;
          color: var(--st-color-danger);
        }

        .settings-dialog-danger {
          color: var(--st-color-danger);
        }


        .settings-dialog-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 16px;
        }

        .title img {
          width: 24px;
          height: 24px;
          border-radius: 50%;
        }

        .nav {
          display: flex;
          flex-direction: column;
          gap: 0;
        }

        .side::-webkit-scrollbar,
        .body::-webkit-scrollbar {
          width: 6px;
        }

        .side::-webkit-scrollbar-track,
        .body::-webkit-scrollbar-track {
          background: transparent;
        }

        .side::-webkit-scrollbar-thumb:hover,
        .body::-webkit-scrollbar-thumb:hover {
          background: var(--st-color-steam-blue-alpha-50);
        }

        .source-tip {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 16px;
          width: 16px;
          height: 16px;
          margin: 1px 0 0;
          vertical-align: top;
        }

        .source-tip:focus-visible {
          outline: 2px solid var(--st-color-steam-blue);
          outline-offset: 2px;
        }

        .source-tip-icon {
          width: 16px;
          height: 16px;
          display: block;
          flex: 0 0 16px;
          object-fit: contain;
          filter: var(--st-filter-icon-steam-blue);
          opacity: .72;
          user-select: none;
          transition: filter .16s ease, opacity .16s ease;
        }

        .source-tip:hover .source-tip-icon,
        .source-tip:focus .source-tip-icon {
          filter: var(--st-filter-icon-steam-blue-hover);
          opacity: 1;
        }

        .source-tip-popover {
          position: absolute;
          left: -10px;
          bottom: calc(100% + 8px);
          z-index: 20;
          width: 280px;
          max-width: min(280px, calc(100vw - 48px));
          padding: 8px 10px;
          border: 1px solid var(--st-dialog-border);
          border-radius: var(--st-radius-lg);
          background: var(--st-dialog-surface-raised);
          box-shadow: var(--st-shadow-tooltip);
          color: var(--st-dialog-text-color);
          font-size: 12px;
          line-height: 1.5;
          white-space: normal;
          visibility: hidden;
          opacity: 0;
          pointer-events: none;
          transform: translateY(4px);
          transition: opacity .16s ease, transform .16s ease, visibility .16s;
        }

        .source-tip-popover::before,
        .source-tip-popover::after {
          content: "";
          position: absolute;
          top: 100%;
          width: 0;
          height: 0;
          border-style: solid;
          pointer-events: none;
        }

        .source-tip-popover::before {
          left: 11px;
          border-width: 6px 6px 0;
          border-color: var(--st-dialog-border) transparent transparent;
        }

        .source-tip-popover::after {
          left: 12px;
          top: calc(100% - 1px);
          border-width: 5px 5px 0;
          border-color: var(--st-dialog-surface-raised) transparent transparent;
        }

        .source-tip:hover .source-tip-popover,
        .source-tip:focus .source-tip-popover {
          visibility: visible;
          opacity: 1;
          transform: translateY(0);
        }

        @media (prefers-reduced-motion: reduce) {
          .source-tip-popover { transition: none; }
        }

        .translate-main {
          margin-bottom: 12px;
        }

        .translate-form,
        .settings-form {
          margin: 0;
        }

        .translate-card legend,
        .settings-card legend {
          padding: 0 8px;
          color: var(--st-color-text-secondary-alt);
          font-size: 13px;
          font-weight: 500;
          line-height: 1.3;
          letter-spacing: 0;
        }

        .translate-save,
        .settings-save {
          border: 1px solid var(--st-color-border-primary-solid);
        }

        .translate-save:disabled,
        .settings-save:disabled {
          opacity: .62;
          cursor: default;
        }

        .page-title,
        h2 {
          margin: 0 0 4px;
          color: var(--st-color-white);
          font-size: 18px;
          font-weight: 600;
          line-height: 1.35;
          letter-spacing: 0;
        }

        .page-subtitle,
        .desc {
          margin: 0 0 24px;
          color: var(--st-color-text-muted);
          font-size: 12px;
          font-weight: 400;
          line-height: 1.5;
          letter-spacing: 0;
        }

        .page-title {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }

        .page-title > span {
          min-width: 0;
        }

        .feature-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .feature-list + .settings-form {
          margin-top: 12px;
        }

        .feature,
        .toggle-row {
          position: relative;
          min-height: 0;
          border: 1px solid var(--st-color-white-alpha-04);
          border-radius: 8px;
          padding: 16px 22px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          color: var(--st-color-text-primary);
          background: var(--st-color-bg-card);
          cursor: default;
          transition: background-color .2s ease, border-color .2s ease;
        }

        .feature:hover,
        .toggle-row:hover {
          border-color: var(--st-color-white-alpha-08);
          background: var(--st-color-bg-card-hover);
        }

        .feature.disabled {
          border-color: var(--st-color-gold-alpha-22);
          background: var(--st-color-surface-warning);
          filter: none;
          opacity: .62;
        }

        .feature.disabled:hover {
          border-color: var(--st-color-gold-alpha-36);
          background: var(--st-color-surface-warning-hover);
        }

        .feature-main,
        .row-info {
          flex: 1;
          min-width: 0;
        }

        .feature-title,
        .row-name {
          min-width: 0;
          margin: 0 0 4px;
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          color: var(--st-color-text-primary);
          font-size: 14px;
          font-weight: 500;
          line-height: 1.35;
          letter-spacing: 0;
        }

        .setting-mode {
          display: grid;
          grid-template-columns: repeat(2, minmax(72px, 1fr));
          width: min(280px, 48%);
          min-width: 200px;
          padding: 3px;
          border: 1px solid var(--st-color-border-normal, var(--st-color-white-alpha-06));
          border-radius: 6px;
          background: var(--st-color-surface-subtle, var(--st-color-white-alpha-08));
          gap: 3px;
          flex: 0 0 auto;
        }

        .setting-mode-option {
          position: relative;
          display: grid;
          place-items: center;
          min-height: 32px;
          padding: 0 10px;
          border-radius: 4px;
          color: var(--st-color-text-muted);
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          user-select: none;
        }

        .setting-mode-option input {
          position: absolute;
          width: 1px;
          height: 1px;
          opacity: 0;
          pointer-events: none;
        }

        .setting-mode-option:hover {
          color: var(--st-color-text-primary);
          background: var(--st-color-bg-card-hover);
        }

        .setting-mode-option.selected {
          color: var(--st-dialog-primary-color);
          background: var(--st-color-steam-blue);
        }

        .setting-mode-option.disabled,
        .setting-mode[aria-disabled="true"] .setting-mode-option {
          cursor: not-allowed;
          opacity: 0.48;
        }

        .setting-order {
          display: grid;
          gap: 8px;
          margin: 0;
          padding: 0;
          min-width: 220px;
          max-width: 280px;
          list-style: none;
          flex: 0 0 auto;
        }

        .setting-order-item {
          display: flex;
          align-items: center;
          gap: 8px;
          min-height: 36px;
          padding: 8px 12px;
          border: 1px solid var(--st-color-border-normal, var(--st-color-white-alpha-06));
          border-radius: 6px;
          background: var(--st-color-surface-subtle, var(--st-color-white-alpha-08));
          color: var(--st-color-text-secondary-alt);
          font-size: 12px;
          font-weight: 600;
          cursor: grab;
        }

        .setting-order-item.dragging {
          opacity: 0.55;
        }

        .setting-order[aria-disabled="true"] .setting-order-item {
          cursor: not-allowed;
          opacity: 0.48;
        }

        .setting-order-handle {
          width: 8px;
          height: 14px;
          flex: 0 0 auto;
          background:
            radial-gradient(circle, var(--st-color-text-muted) 1.1px, transparent 1.2px) 0 0 / 8px 6px repeat-y,
            radial-gradient(circle, var(--st-color-text-muted) 1.1px, transparent 1.2px) 4px 0 / 8px 6px repeat-y;
        }

        .setting-order-label {
          min-width: 0;
          flex: 1 1 auto;
        }

        .setting-order-move {
          flex: 0 0 auto;
          min-height: 24px;
          padding: 0 8px;
          border: 1px solid var(--st-color-border-normal, var(--st-color-white-alpha-06));
          border-radius: 4px;
          background: var(--st-color-surface-subtle, var(--st-color-white-alpha-08));
          color: var(--st-color-text-secondary-alt);
          font-size: 12px;
          cursor: pointer;
        }

        .setting-order-move:disabled {
          cursor: not-allowed;
          opacity: 0.48;
        }

        .feature-desc,
        .row-desc {
          margin: 0;
          display: block;
          color: var(--st-color-text-muted);
          font-size: 12px;
          font-weight: 400;
          line-height: 1.5;
          letter-spacing: 0;
          /* 模板缩进不能制造来源图标前的换行，显式换行由正文节点单独保留。 */
          white-space: normal;
        }

        .feature-desc .source-tip,
        .row-desc .source-tip {
          margin: 1px 5px 0 0;
        }

        .feature-desc.row-desc > span:not(.source-tip),
        .row-desc > span:not(.source-tip) {
          display: inline;
          white-space: pre-line;
        }

        .feature-lock {
          display: inline-flex;
          align-items: center;
          height: 18px;
          border: 1px solid var(--st-color-gold-alpha-40);
          border-radius: 3px;
          padding: 0 6px;
          color: var(--st-color-gold);
          background: var(--st-color-gold-alpha-08);
          font-size: 10px;
          font-weight: 400;
          letter-spacing: .3px;
          animation: none;
        }

        /* 注: 用户中心卡片标签是绝对定位，设置行必须保持 static，避免赞助者标签被吸到开关上方 */
        .feature-badge {
          position: static;
          display: inline-flex;
          align-items: center;
          flex: 0 0 auto;
          height: 18px;
          border: 1px solid var(--st-color-primary-alpha-38);
          border-radius: 3px;
          padding: 0 6px;
          color: var(--st-color-steam-blue);
          background: var(--st-color-primary-alpha-08);
          font-size: 10px;
          font-weight: 400;
          letter-spacing: .3px;
        }

        .feature-badge.member {
          border-color: var(--st-color-gold-alpha-40);
          color: var(--st-color-gold);
          background: var(--st-color-gold-alpha-08);
        }

        .feature-tutorial {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          align-self: center;
          flex: 0 0 18px;
          width: 18px;
          height: 18px;
          margin-left: -4px;
          border: 0;
          border-radius: 50%;
          background: transparent;
          text-decoration: none;
          outline: none;
          cursor: pointer;
          line-height: 0;
          vertical-align: middle;
          transition: background-color .16s ease;
        }

        .feature-tutorial-icon {
          display: block;
          width: 17px;
          height: 17px;
          flex: 0 0 17px;
          object-fit: contain;
          filter: var(--st-filter-icon-steam-blue);
          opacity: .88;
          pointer-events: none;
          transition: filter .16s ease, opacity .16s ease;
        }

        .feature-tutorial:hover,
        .feature-tutorial:focus-visible {
          background: var(--st-color-primary-alpha-12);
        }

        .feature-tutorial:hover .feature-tutorial-icon,
        .feature-tutorial:focus-visible .feature-tutorial-icon {
          filter: var(--st-filter-icon-steam-blue-hover);
          opacity: 1;
        }

        .feature-tutorial:focus-visible {
          outline: 2px solid var(--st-color-primary-alpha-45);
          outline-offset: 1px;
        }

        .switch {
          position: relative;
          display: inline-block;
          inline-size: 40px;
          block-size: 36px;
          flex: none;
          margin: 0;
          padding: 0;
          border: 0;
          border-radius: var(--st-radius-pill);
          background: transparent;
          cursor: pointer;
        }

        .switch::before {
          content: "";
          position: absolute;
          inset: 9px 4px;
          border-radius: var(--st-radius-pill);
          background: var(--st-settings-switch-off);
          pointer-events: none;
          transition: background-color var(--st-motion-fast);
        }

        .switch .knob {
          position: absolute;
          inset: 11px auto auto 6px;
          inline-size: 14px;
          block-size: 14px;
          border-radius: 50%;
          background: var(--st-settings-switch-knob);
          pointer-events: none;
          transition: transform var(--st-motion-switch);
        }

        .switch:is(button[aria-checked="true"], :has(> .switch-input:checked))::before {
          background: var(--st-color-primary);
        }

        .switch:is(button[aria-checked="true"], :has(> .switch-input:checked)) .knob {
          transform: translateX(14px);
        }

        .switch:disabled,
        .form-switch:has(> .switch-input:disabled) {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .form-switch > .switch-input {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          margin: 0;
          opacity: 0;
          cursor: inherit;
        }

        .master-toggle,
        .settings-master {
          min-height: 76px;
          margin: 0 0 16px;
          border: 1px solid var(--st-color-white-alpha-04);
          border-radius: 8px;
          padding: 18px 22px;
          display: flex;
          align-items: center;
          gap: 16px;
          color: var(--st-color-text-primary);
          background: var(--st-color-bg-card);
          transition: background-color var(--st-motion-normal, .2s ease), border-color var(--st-motion-normal, .2s ease);
        }

        .master-toggle:hover,
        .settings-master:hover {
          border-color: var(--st-color-white-alpha-08);
          background: var(--st-color-bg-card-hover);
        }

        .master-toggle .icon-pad,
        .settings-master .icon-pad {
          width: 38px;
          height: 38px;
          border: 1px solid var(--st-color-primary-alpha-25);
          border-radius: 9px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--st-color-primary-light);
          background: var(--st-color-primary-alpha-12);
          flex: 0 0 auto;
        }

        .master-toggle .icon-pad svg,
        .settings-master .icon-pad svg {
          width: 18px;
          height: 18px;
        }

        .master-toggle .icon-pad .feature-icon-img,
        .settings-master .icon-pad .feature-icon-img {
          width: 18px;
          height: 18px;
          display: block;
          object-fit: contain;
          filter: var(--st-filter-icon-steam-blue);
          pointer-events: none;
        }

        .section-card,
        .translate-card,
        .settings-card {
          width: 100%;
          min-width: 0;
          margin: 0 0 16px;
          border: 1px solid var(--st-color-white-alpha-04);
          border-radius: 8px;
          padding: 0;
          background: var(--st-color-bg-card);
          overflow: hidden;
        }

        .ai-settings-card {
          position: relative;
          display: grid;
          gap: 12px;
          margin-block-end: 12px;
        }
        .ai-settings-card > .section-card { margin: 0; }
        .ai-service-section { justify-content: space-between; }
        .ai-service-section.section-header, .ai-entry-card .section-header { padding: 8px 14px; }
        .ai-service-section h3, .ai-entry-card h3 { margin: 0; }
        .ai-settings-card .settings-row { min-height: 44px; padding: 6px 14px; }
        .ai-settings-card > .section-card > .form-footer { padding: 8px 14px; }
        .ai-settings-card .ai-service-row { padding: 8px 14px; }
        .ai-settings-card .ai-service-copy { gap: 2px; }
        .ai-settings-card input[type="number"] { width: 88px; }
        .content-swap[data-active="ai-services"] > .page-subtitle { display: none; }
        .ai-entry-card > .form-footer { padding-block: 8px; }
        .ai-entry-card .ai-chat-entry-fields { border: 0; margin: 0; padding: 0; min-inline-size: 0; }
        .ai-entry-card[data-ai-search-form] { position: relative; }
        .ai-entry-card[data-ai-search-form] .ai-permission-wait { inset: 0; }
        .ai-chat-entry-description { display: block; color: var(--st-dialog-muted-color); margin-block-start: 2px; }
        .ai-entry-card [data-ai-chat-status], .ai-entry-card [data-ai-search-status] {
          margin-inline-end: auto;
          color: var(--st-dialog-muted-color);
        }
        .classifier-settings-card > .feature {
          margin: 12px 16px;
        }

        summary.settings-fold-title { cursor: pointer; list-style: none; }
        summary.settings-fold-title::-webkit-details-marker { display: none; }
        summary.settings-fold-title::after {
          content: "";
          flex: none;
          width: 6px;
          height: 6px;
          border: solid var(--st-color-text-secondary);
          border-width: 0 1px 1px 0;
          transform: rotate(45deg);
          transition: transform var(--st-motion-fast);
        }
        details[open] > summary.settings-fold-title::after { transform: rotate(225deg); }
        summary.settings-fold-title:focus-visible {
          outline: 2px solid var(--st-color-steam-blue);
          outline-offset: -2px;
        }
        @media (prefers-reduced-motion: reduce) {
          summary.settings-fold-title::after { transition: none; }
        }

        .ai-service-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 8px 12px;
          padding: 10px 16px;
          border-top: 1px solid var(--st-dialog-divider);
        }

        .ai-service-copy {
          display: grid;
          gap: 3px;
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .ai-service-copy small,
        .ai-service-empty {
          color: var(--st-color-text-secondary);
        }

        .ai-service-actions {
          display: flex;
          gap: 4px;
          flex-wrap: wrap;
        }

        .ai-service-icon-button[aria-pressed="true"] { color: var(--st-color-success); }
        .ai-service-icon-button[data-ai-action="delete"]:hover {
          color: var(--st-color-danger-text);
          background: var(--st-color-danger-surface);
        }

        .ai-service-feedback,
        .ai-service-empty {
          margin: 0;
          padding: 10px 16px;
        }

        .ai-service-feedback:empty,
        [data-ai-binding][hidden],
        [data-translate-ai-choice][hidden],
        [data-translate-inherited][hidden],
        [data-ai-field][hidden] {
          display: none;
        }

        .ai-permission-wait {
          position: absolute;
          inset: 48px 0 61px;
          z-index: 2;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--st-color-overlay-soft);
          cursor: wait;
        }

        .ai-permission-wait[hidden] {
          display: none;
        }

        .ai-permission-spinner {
          width: 28px;
          height: 28px;
          border: 3px solid var(--st-color-white-alpha-18);
          border-top-color: var(--st-color-primary);
          border-radius: 50%;
          animation: ai-permission-spin .8s linear infinite;
        }

        @keyframes ai-permission-spin {
          to {
            transform: rotate(360deg);
          }
        }

        .settings-card-note {
          border-top: 1px solid var(--st-color-white-alpha-04);
          padding: 11px 22px 13px;
          color: var(--st-color-text-muted);
          background: var(--st-color-black-alpha-08);
          font-size: 12px;
          line-height: 1.5;
        }

        .settings-action-status {
          min-width: 0;
          color: var(--st-color-text-secondary-alt);
          font-size: 12px;
          line-height: 1.5;
          white-space: pre-line;
          overflow-wrap: anywhere;
        }

        .settings-action-status:empty { position: absolute; }
        .settings-action-status[data-tone="success"] { color: var(--st-color-success-text); }
        .settings-action-status[data-tone="warning"] { color: var(--st-color-warning); }
        .settings-action-status[data-tone="error"] { color: var(--st-color-danger-text); }
        .settings-apply-error {
          grid-column: 1 / -1;
          flex-basis: 100%;
          text-align: end;
        }
        .form-row:has(> .settings-apply-error) { flex-wrap: wrap; row-gap: 4px; }
        .third-party-services-actions { flex-wrap: wrap; }
        .third-party-services-actions [data-itad-test-status] { flex-basis: 100%; text-align: end; }
        .ai-service-dialog .settings-dialog-actions { flex-wrap: wrap; }
        .ai-editor-test-status { flex-basis: 100%; }

        .section-header {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 13px 22px;
          border-bottom: 1px solid var(--st-color-white-alpha-04);
          background: var(--st-color-white-alpha-015);
        }

        .section-header .dot {
          width: 3px;
          height: 14px;
          border-radius: 2px;
          background: var(--st-color-primary);
        }

        .section-header .title {
          color: var(--st-color-text-primary);
          font-size: 13px;
          font-weight: 600;
          letter-spacing: .2px;
        }

        .section-header .hint {
          margin-left: auto;
          color: var(--st-color-text-faint);
          font-size: 12px;
        }

        .translate-grid,
        .settings-grid {
          display: flex;
          flex-direction: column;
          gap: 0;
        }

        .form-row,
        .translate-row,
        .settings-row {
          min-height: 60px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          border-bottom: 1px solid var(--st-color-white-alpha-03);
          padding: 13px 22px;
          color: var(--st-color-text-secondary);
          transition: background-color var(--st-motion-normal, .2s ease), border-color var(--st-motion-normal, .2s ease);
        }

        .form-row:hover,
        .translate-row:hover,
        .settings-row:hover {
          background: var(--st-color-white-alpha-04);
        }

        .form-row:last-child,
        .translate-row:last-child,
        .settings-row:last-child {
          border-bottom: none;
        }

        .feature[hidden],
        .translate-row[hidden],
        .settings-row[hidden] {
          display: none;
        }

        .label,
        .translate-label,
        .settings-label {
          width: 150px;
          min-width: 0;
          flex: 0 0 auto;
          color: var(--st-color-text-secondary);
          font-size: 13px;
          font-weight: 400;
          line-height: 1.4;
          overflow: visible;
          text-overflow: clip;
          white-space: normal;
        }

        .settings-cloud-card .settings-label {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          width: auto;
        }

        .settings-cloud-card [hidden] { display: none; }
        .cloud-dav-feedback:empty { padding: 0; border: 0; }

        .control,
        .translate-value,
        .settings-value {
          flex: 1;
          min-width: 0;
          display: flex;
          align-items: center;
          justify-content: flex-end;
        }

        [data-steam-key-frame-host] iframe {
          display: block;
          width: 100%;
          border: 0;
        }
        .steam-key-actions { flex-wrap: wrap; }
        [data-steam-key-status] {
          flex: 1 1 auto;
          margin-inline-end: auto;
          color: var(--st-color-text-secondary);
          font-size: 13px;
        }

        .translate-control,
        .settings-control {
          width: min(280px, 100%);
          height: 34px;
          border: 1px solid var(--st-color-white-alpha-08);
          border-radius: var(--st-radius-md, 5px);
          padding: 0 12px;
          color: var(--st-color-text-primary);
          background: var(--st-color-bg-input);
          outline: none;
          font-size: 13px;
          font-family: inherit;
          transition: border-color .2s ease, box-shadow .2s ease, background-color .2s ease;
        }

        .ai-binding-control {
          flex-direction: column;
          align-items: flex-end;
          gap: 4px;
        }

        .ai-binding-note {
          display: block;
          width: min(280px, 100%);
          color: var(--st-color-text-secondary);
          font-size: var(--st-font-size-body-small);
          overflow-wrap: anywhere;
        }

        .ai-binding-note[hidden] {
          display: none;
        }

        textarea.settings-control,
        .textarea-control {
          width: min(420px, 100%);
          min-height: 84px;
          height: auto;
          padding: 9px 12px;
          line-height: 1.45;
          resize: vertical;
        }

        .review-rule-card {
          overflow: visible;
        }

        .review-rule-add {
          display: grid;
          grid-template-columns: 118px minmax(0, 1fr) auto;
          gap: 10px;
          padding: 16px 22px;
          border-bottom: 1px solid var(--st-color-white-alpha-04);
        }

        .review-rule-type-select {
          width: 100%;
        }

        .review-rule-input {
          width: 100%;
          min-height: 74px;
          max-height: 180px;
        }

        .review-rule-add-btn {
          align-self: start;
          min-width: 74px;
        }

        .review-rule-toolbar {
          padding: 12px 22px;
          border-bottom: 1px solid var(--st-color-white-alpha-04);
          background: var(--st-color-black-alpha-08);
        }

        .review-rule-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .review-rule-tab {
          height: 28px;
          border: 1px solid var(--st-color-white-alpha-08);
          border-radius: 5px;
          padding: 0 12px;
          color: var(--st-color-text-secondary);
          background: var(--st-color-white-alpha-04);
          font-size: 12px;
          cursor: pointer;
        }

        .review-rule-tab:hover {
          border-color: var(--st-color-white-alpha-16);
          background: var(--st-color-white-alpha-08);
        }

        .review-rule-tab.active {
          border-color: var(--st-color-primary-alpha-45);
          color: var(--st-color-white);
          background: var(--st-color-primary-alpha-18);
        }

        .review-rule-list {
          overflow: hidden;
          scrollbar-color: var(--st-color-white-alpha-12) transparent;
        }

        .review-rule-row {
          min-height: 74px;
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          gap: 16px;
          padding: 14px 22px;
          border-bottom: 1px solid var(--st-color-white-alpha-035);
          background: var(--st-color-white-alpha-01);
        }

        .review-rule-row:last-child {
          border-bottom: none;
        }

        .review-rule-row.disabled {
          opacity: .58;
        }

        .review-rule-main {
          min-width: 0;
        }

        .review-rule-meta {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 6px;
        }

        .review-rule-type,
        .review-rule-state {
          height: 18px;
          border-radius: 3px;
          padding: 0 6px;
          display: inline-flex;
          align-items: center;
          color: var(--st-color-steam-blue);
          background: var(--st-color-primary-alpha-10);
          font-size: 10px;
          line-height: 18px;
        }

        .review-rule-state {
          color: var(--st-color-text-secondary);
          background: var(--st-color-white-alpha-06);
        }

        .review-rule-preview {
          max-height: 54px;
          margin: 0;
          color: var(--st-color-text-primary);
          font: inherit;
          font-size: 13px;
          line-height: 1.45;
          white-space: pre-wrap;
          overflow: hidden;
          overflow-wrap: anywhere;
        }

        .review-rule-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .review-rule-actions .btn {
          height: 28px;
          padding: 0 10px;
          font-size: 12px;
        }

        .review-rule-empty {
          padding: 24px 22px;
          color: var(--st-color-text-muted);
          font-size: 13px;
          text-align: center;
        }

        .review-rule-more {
          border-top: 1px solid var(--st-color-white-alpha-04);
          padding: 12px 22px 14px;
          display: flex;
          justify-content: center;
          background: var(--st-color-black-alpha-08);
        }

        .review-rule-full-dialog {
          width: min(760px, calc(100% - 24px));
          max-height: min(680px, calc(100vh - 48px));
          display: flex;
          flex-direction: column;
        }

        .review-rule-full-list {
          min-height: 160px;
          max-height: min(520px, calc(100vh - 190px));
          margin-top: 14px;
          border: 1px solid var(--st-color-white-alpha-06);
          border-radius: 5px;
          overflow: auto;
          background: var(--st-color-black-alpha-10);
          scrollbar-color: var(--st-color-white-alpha-12) transparent;
        }

        .review-rule-dialog {
          width: min(640px, calc(100% - 24px));
        }

        .review-rule-dialog-body {
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-top: 12px;
        }

        .review-rule-dialog-label {
          display: flex;
          flex-direction: column;
          gap: 6px;
          color: var(--st-color-text-secondary);
          font-size: 12px;
        }

        .review-rule-dialog-label .settings-control {
          width: 100%;
        }

        .review-rule-dialog-value {
          min-height: 220px;
          resize: vertical;
        }

        .review-rule-dialog-error {
          border: 1px solid var(--st-color-gold-alpha-34);
          border-radius: 5px;
          padding: 8px 10px;
          color: var(--st-color-gold);
          background: var(--st-color-gold-alpha-08);
          font-size: 12px;
          line-height: 1.45;
        }

        select.translate-control,
        select.settings-control {
          padding-right: 32px;
          appearance: none;
          -webkit-appearance: none;
          cursor: pointer;
          background-color: var(--st-color-bg-input);
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath fill='none' stroke='%238f98a0' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round' d='M1 1l4 4 4-4'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 12px center;
        }

        .translate-control:hover,
        .settings-control:hover {
          border-color: var(--st-color-white-alpha-16);
        }

        .translate-control:focus,
        .settings-control:focus {
          border-color: var(--st-color-primary);
          background-color: var(--st-color-bg-input-focus);
          box-shadow: 0 0 0 3px var(--st-color-primary-alpha-12);
        }

        .translate-check,
        .settings-check:not(.switch-input) {
          position: relative;
          width: 18px;
          height: 18px;
          border: 1px solid var(--st-color-white-alpha-18);
          border-radius: 3px;
          margin: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: var(--st-color-bg-input);
          appearance: none;
          -webkit-appearance: none;
          accent-color: var(--st-color-primary);
          cursor: pointer;
        }

        .translate-check:hover,
        .settings-check:hover {
          border-color: var(--st-color-primary-alpha-50);
        }

        .translate-check:checked,
        .settings-check:not(.switch-input):checked {
          border-color: transparent;
          background-color: var(--st-color-primary);
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' d='M3 6.2 5.1 8.3 9 3.7'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: center;
        }

        .form-footer,
        .translate-actions,
        .settings-actions {
          margin: 0;
          border-top: 1px solid var(--st-color-border-light);
          padding: 14px 22px;
          display: flex;
          justify-content: flex-end;
          gap: 10px;
        }

        .btn,
        .translate-save,
        .settings-save,
        .about-btn {
          min-width: 0;
          height: var(--st-control-height-regular, 32px);
          border-radius: var(--st-control-radius, var(--st-radius-md));
          padding: 0 18px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          font-size: var(--st-font-size-body-small, 13px);
          font-weight: var(--st-font-weight-medium, 500);
          font-family: inherit;
          line-height: 30px;
          cursor: pointer;
          transition: filter var(--st-motion-fast, .15s ease), background-color var(--st-motion-fast, .15s ease), border-color var(--st-motion-fast, .15s ease);
        }

        .btn-secondary {
          border: 1px solid var(--st-dialog-border, var(--st-color-border-normal));
          color: var(--st-dialog-text-color, var(--st-color-text-primary));
          background: var(--st-dialog-secondary-bg, var(--st-color-surface-subtle));
        }

        .btn-secondary:hover {
          border-color: var(--st-dialog-border-hover, var(--st-color-border-hover));
          background: var(--st-dialog-secondary-bg-hover, var(--st-color-surface-subtle-hover));
        }

        .settings-key-field {
          position: relative;
          display: block;
          width: min(280px, 100%);
        }

        .settings-key-field > .settings-control { display: block; width: 100%; }
        .settings-key-field:has(> [data-credential-clear]:not([hidden])) > .settings-control {
          padding-inline-end: 5em;
        }

        .settings-key-field > [data-credential-clear] {
          position: absolute;
          inset-block: 4px;
          inset-inline-end: 4px;
          height: auto;
          padding-inline: 8px;
          line-height: 1;
        }

        .settings-key-field > [data-credential-clear][hidden] { display: none; }

        .settings-key-field > [data-credential-clear]:disabled,
        .third-party-services-test:disabled,
        .third-party-services-save:disabled,
        .steam-key-actions > .btn:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .btn-blue,
        .translate-save,
        .settings-save {
          border-color: transparent;
          color: var(--st-dialog-primary-color);
          background: var(--st-dialog-primary-bg, var(--st-gradient-primary-vertical));
          box-shadow: var(--st-dialog-primary-shadow, var(--st-shadow-button-primary));
        }

        .btn-blue:hover,
        .translate-save:hover,
        .settings-save:hover {
          filter: brightness(1.1);
          background: var(--st-dialog-primary-bg, var(--st-gradient-primary-vertical));
        }

        .store-price-chart-panel {
          display: grid;
          gap: var(--st-spacing-md);
        }

        .store-price-chart-section {
          min-width: 0;
        }

        .store-price-chart-section + .store-price-chart-section {
          border-block-start: 1px solid var(--st-color-border-light);
          padding-block-start: var(--st-spacing-md);
        }

        .store-price-chart-section h4 {
          margin: 0 0 12px;
          color: var(--st-color-text-primary);
          font-size: var(--st-font-size-body);
          letter-spacing: 0;
        }

        .store-price-chart-field strong {
          color: var(--st-color-text-secondary);
          font-weight: var(--st-font-weight-medium);
        }

        .store-price-chart-source-link {
          width: fit-content;
          color: var(--st-color-steam-blue);
          font-weight: var(--st-font-weight-medium);
          text-decoration: none;
          transition: color var(--st-motion-fast, .15s ease);
        }

        .store-price-chart-source-link:hover,
        .store-price-chart-source-link:focus-visible {
          color: var(--st-color-text-primary);
          text-decoration: underline;
          outline: none;
        }

        .store-price-chart-field {
          display: grid;
          grid-template-columns: minmax(110px, 0.6fr) minmax(0, 1.4fr);
          align-items: center;
          gap: 10px;
          min-height: 38px;
          color: var(--st-color-text-muted);
          font-size: var(--st-font-size-body-small);
        }

        .store-price-chart-field.is-disabled {
          color: var(--st-color-text-disabled, var(--st-color-text-muted));
        }

        .store-price-chart-list {
          margin-top: 10px;
          border-top: 1px solid var(--st-color-border-light);
        }

        .store-price-chart-entry {
          display: grid;
          grid-template-columns: 12px minmax(0, 1fr) 34px 48px;
          align-items: center;
          gap: 8px;
          min-height: 42px;
          border-bottom: 1px solid var(--st-color-border-light);
        }

        .store-price-chart-entry__name {
          min-width: 0;
          overflow: hidden;
          color: var(--st-color-text-secondary);
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .store-price-chart-swatch {
          width: 10px;
          height: 10px;
          border: 1px solid var(--st-color-white-alpha-18);
          border-radius: 50%;
          box-sizing: border-box;
        }

        .store-price-chart-color {
          width: 32px;
          height: 28px;
          border: 0;
          background: transparent;
          padding: 0;
          cursor: pointer;
        }

        .store-price-chart-entry__fixed {
          color: var(--st-color-text-muted);
          font-size: var(--st-font-size-caption);
          text-align: center;
        }

        .store-price-chart-icon {
          width: 30px;
          height: 30px;
          border: 1px solid transparent;
          border-radius: var(--st-radius-sm);
          background: transparent;
          color: var(--st-color-text-muted);
          font-size: 20px;
          line-height: 1;
          cursor: pointer;
        }

        .store-price-chart-icon:hover,
        .store-price-chart-icon:focus-visible {
          border-color: var(--st-color-danger-border);
          color: var(--st-color-danger-text);
          outline: none;
        }

        .store-price-chart-add {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          gap: 8px;
          margin-top: 12px;
        }

        .store-price-chart-segment {
          display: grid;
          grid-auto-flow: column;
          grid-auto-columns: minmax(0, 1fr);
          min-width: 0;
          border: 1px solid var(--st-color-border-normal);
          border-radius: var(--st-radius-sm);
          overflow: hidden;
        }

        .store-price-chart-segment__item {
          min-width: 0;
          background: var(--st-color-surface-control);
          color: var(--st-color-text-muted);
          text-align: center;
          cursor: pointer;
        }

        .store-price-chart-segment__item + .store-price-chart-segment__item {
          border-left: 1px solid var(--st-color-border-normal);
        }

        .store-price-chart-segment__item input {
          position: absolute;
          opacity: 0;
          pointer-events: none;
        }

        .store-price-chart-segment__item span {
          display: block;
          min-width: 0;
          padding: 7px 8px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .store-price-chart-segment__item.is-active {
          background: var(--st-color-primary-surface-hover);
          color: var(--st-color-steam-blue);
        }

        .store-price-chart-segment__item:focus-within {
          box-shadow: inset 0 0 0 1px var(--st-color-primary);
        }

        .store-price-chart-segment.is-disabled {
          opacity: .5;
        }

        .store-price-chart-segment.is-disabled .store-price-chart-segment__item {
          cursor: not-allowed;
        }

        .store-price-chart-segment.is-disabled .store-price-chart-segment__item:focus-within {
          box-shadow: none;
        }

        .store-price-chart-actions {
          display: flex;
          justify-content: flex-end;
        }

        @media (max-width: 720px) {
          .form-row,
          .translate-row,
          .settings-row {
            align-items: flex-start;
            flex-direction: column;
            gap: 8px;
          }

          .label,
          .translate-label,
          .settings-label {
            width: auto;
          }

          .control,
          .translate-value,
          .settings-value {
            width: 100%;
            justify-content: flex-start;
          }

          .translate-control,
          .settings-control {
            width: 100%;
          }

          .ai-service-editor .settings-value { flex-basis: auto; }

          .ai-binding-note {
            width: 100%;
          }

          .review-rule-add,
          .review-rule-row {
            grid-template-columns: 1fr;
          }

          .review-rule-actions {
            justify-content: flex-start;
            flex-wrap: wrap;
          }

          .feature,
          .toggle-row,
          .master-toggle,
          .settings-master {
            align-items: flex-start;
          }

          .setting-mode,
          .setting-order {
            width: 100%;
            min-width: 0;
            max-width: none;
          }

          .store-price-chart-field {
            grid-template-columns: 1fr;
          }

          .store-price-chart-segment {
            grid-auto-flow: row;
          }

          .store-price-chart-segment__item + .store-price-chart-segment__item {
            border-top: 1px solid var(--st-color-border-normal);
            border-left: 0;
          }

          .store-price-chart-add {
            grid-template-columns: 1fr;
          }
        }

`;

  const GAME_LINKS_CSS = `
    .game-links-form [hidden],.game-links-dialog [hidden]{display:none}
    .game-links-list{display:grid;gap:8px}
    .game-links-row{display:grid;grid-template-columns:24px minmax(0,1fr) auto;align-items:center;gap:16px;box-sizing:border-box;min-height:64px;padding:8px 16px;border:1px solid var(--st-color-border-light);border-radius:var(--st-radius-md);background:var(--st-color-surface-subtle);cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none;transition:background-color var(--st-motion-fast),border-color var(--st-motion-fast)}
    .game-links-row:hover{background:var(--st-color-surface-subtle-hover);border-color:var(--st-color-border-hover)}
    .game-links-list.is-sorting .game-links-row{transition:transform 160ms cubic-bezier(.2,.8,.2,1)}
    .game-links-list.is-sorting .game-links-row.dragging{transition:none}
    .game-links-list.is-settling .game-links-row{transition:none}
    .game-links-row.dragging{border-style:dashed;border-color:var(--st-color-steam-blue);background:var(--st-color-primary-surface);cursor:grabbing}
    .game-links-list.is-sorting .game-links-row.dragging>*{opacity:0;pointer-events:none}
    .game-links-row.game-links-drag-preview{position:fixed;z-index:10;margin:0;pointer-events:none;opacity:1;background:var(--st-dialog-surface-raised);border-color:var(--st-color-steam-blue);box-shadow:var(--st-shadow-dialog);cursor:grabbing;transition:none}
    @media(prefers-reduced-motion:reduce){.game-links-list.is-sorting .game-links-row{transition:none}}
    .game-links-copy{min-width:0;overflow-wrap:anywhere}
    .game-links-copy strong{font-weight:var(--st-font-weight-medium)}
    .game-links-row[data-enabled="false"] .game-links-copy{opacity:.55}
    .game-links-meta{display:block;margin-top:4px;color:var(--st-color-text-muted);font-size:12px;font-weight:400}
    .game-links-row-actions{display:flex;align-items:center;gap:8px}
    .game-links-icon-button,.game-links-drag-handle{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:32px;height:32px;flex-shrink:0;padding:8px;border:0;border-radius:var(--st-radius-sm);background:transparent;color:var(--st-color-text-secondary);cursor:pointer}
    .game-links-drag-handle{width:24px;padding:4px;cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none;color:var(--st-color-text-muted)}
    .game-links-icon{display:block;width:16px;height:16px;background:currentColor;mask-repeat:no-repeat;mask-position:center;mask-size:contain;pointer-events:none}
    .game-links-icon-button:hover,.game-links-drag-handle:hover{background:var(--st-color-surface-subtle-hover);color:var(--st-color-text-primary)}
    .game-links-icon-button[aria-pressed="true"]{color:var(--st-color-success)}
    .game-links-icon-button[data-game-links-action="delete"]:hover{color:var(--st-color-danger-text);background:var(--st-color-danger-surface)}
    .game-links-icon-button:focus-visible,.game-links-drag-handle:focus-visible{outline:2px solid var(--st-color-steam-blue);outline-offset:2px}
    .game-links-icon-button:disabled,.game-links-drag-handle:disabled{opacity:.5;cursor:wait}
    .game-links-form[aria-busy="true"] .game-links-row{cursor:wait}
    .game-links-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}
    .game-links-footer{padding-top:8px}
    .game-links-layout{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-inline-start:auto;font-size:12px;color:var(--st-color-text-muted)}
    .game-links-layout .setting-mode{width:auto;min-width:0}
    .game-links-layout .setting-mode-option:focus-within{outline:2px solid var(--st-color-steam-blue);outline-offset:2px}
    .game-links-layout .setting-mode-option:has(input:disabled){opacity:.5;cursor:wait}
    .game-links-form[data-order-saving] .game-links-icon-button:disabled,.game-links-form[data-order-saving] .game-links-layout .setting-mode-option:has(input:disabled){opacity:1}
    .settings-dialog.game-links-dialog{width:min(560px,calc(100vw - 32px));max-height:calc(100vh - 64px);overflow:auto}
    .game-links-dialog .settings-dialog-message{white-space:normal}
    .game-links-dialog .settings-dialog-title{margin-bottom:16px}
    .game-links-field{display:flex;flex-direction:column;gap:8px;margin-bottom:16px;min-width:0}
    .game-links-field input,.game-links-field select{box-sizing:border-box;width:100%;min-width:0}
    .game-links-selects{display:grid;grid-template-columns:1fr 1fr;gap:16px}
    .game-links-preview{overflow-wrap:anywhere;font-size:12px;color:var(--st-color-text-muted)}
    .game-links-preview a{color:var(--st-color-steam-blue);text-decoration:none}
    .game-links-preview a:hover,.game-links-preview a:focus-visible{text-decoration:underline}
    .game-links-status{font-size:12px;color:var(--st-color-danger-text)}
    .game-links-editor [data-game-links-message]{color:var(--st-color-text-muted)}
    @media(max-width:560px){.game-links-selects{grid-template-columns:1fr}.game-links-row{gap:8px;padding:8px}.game-links-row-actions{gap:0}}
    @media(max-width:400px){
      .game-links-row{grid-template-columns:16px minmax(0,1fr)}
      .game-links-drag-handle{width:16px;padding:0}
      .game-links-row-actions{grid-column:1/-1;justify-self:end}
      .game-links-icon-button{width:24px;height:24px;padding:4px}
    }
  `;

  const CENTER_CSS = `
    :host {
      display: block;
      block-size: 100%;
      font-family: var(--st-font-family-base);
      color: var(--st-color-text-primary);
    }
    :host [hidden] { display: none !important; }
    .settings-workspace {
      position: relative;
      display: grid;
      grid-template-columns: clamp(210px, 21vw, 248px) minmax(0, 1fr);
      height: 100%;
      min-height: 0;
      background: var(--st-color-bg-body);
    }
    .side {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      padding: 26px 14px 16px;
      border-inline-end: 1px solid var(--st-color-border-light);
      background: var(--st-settings-sidebar);
    }
    .side-header { padding-inline: 4px; }
    .center-title { margin: 0 0 16px 6px; font-size: 20px; font-weight: 700; }
    .nav { margin-block-start: 14px; overflow: auto; padding: 4px; scrollbar-width: thin; }
    .nav-group + .nav-group { margin-block-start: 18px; }
    .nav-group-title {
      margin: 0 0 5px 9px;
      color: var(--st-color-text-muted);
      font-size: 12px;
      font-weight: 500;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 9px;
      inline-size: 100%;
      min-block-size: 34px;
      padding: 6px 9px;
      border: 0;
      border-radius: var(--st-radius-md);
      background: transparent;
      color: var(--st-color-text-secondary);
      font-size: 13px;
      text-align: start;
      cursor: pointer;
      transition: box-shadow var(--st-motion-fast);
    }
    .nav-item:hover { background: var(--st-color-surface-subtle-hover); color: var(--st-color-text-primary); }
    .nav-item[aria-current] { color: var(--st-color-text-primary); background: var(--st-settings-selected); font-weight: 600; }
    .nav-icon {
      flex: none;
      inline-size: 16px;
      block-size: 16px;
      background: currentColor;
      mask: var(--nav-icon) center / contain no-repeat;
    }
    .center-main { display: flex; flex-direction: column; min-block-size: 0; min-inline-size: 0; }
    .side[hidden] + .center-main { grid-column: 1 / -1; }
    .side[hidden] + .center-main .center-back { display: none; }
    .center-back {
      display: none;
      appearance: none;
      flex: none;
      align-self: start;
      border: 0;
      border-radius: var(--st-control-radius);
      margin: 12px 16px 0;
      padding: 8px 10px;
      color: var(--st-color-steam-blue);
      background: transparent;
      cursor: pointer;
    }
    .body { --settings-content-top: 34px; flex: 1; min-block-size: 0; padding: var(--settings-content-top) clamp(16px, 5vw, 64px) 56px; overflow: auto; scrollbar-width: thin; }
    .body > .content-swap { max-inline-size: 852px; margin-inline: auto; }
    .body > .page-title, .body > .page-title + p { margin-block-end: 14px; }
    .body .page-title { margin: 0 0 22px; font-size: clamp(22px, 3vw, 28px); color: var(--st-color-text-primary); }
    .setup-pending {
      min-block-size: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: var(--st-spacing-sm);
      animation: setup-enter var(--st-motion-entrance);
    }
    .setup-pending:lang(ko) { word-break: keep-all; }
    .setup-pending img { inline-size: 72px; block-size: 72px; margin-block-end: var(--st-spacing-md); }
    .setup-pending .page-title { margin: 0; text-wrap: balance; }
    .setup-pending p {
      margin: 0 0 var(--st-spacing-xl);
      color: var(--st-color-text-muted);
      font-size: var(--st-font-size-body);
      line-height: var(--st-line-height-caption);
      text-wrap: balance;
    }
    .setup-pending a { text-decoration: none; }
    .setup-pending .setup-skip:focus-visible { border-color: transparent; box-shadow: none; }
    .setup-pending .btn-blue {
      min-inline-size: 180px;
      padding-inline: var(--st-spacing-xl);
      block-size: 42px;
      border-radius: var(--st-radius-lg);
      font-size: var(--st-font-size-body);
      font-weight: var(--st-font-weight-semibold);
    }
    .setup-pending .btn-blue::after {
      content: "";
      inline-size: var(--st-spacing-lg);
      block-size: var(--st-spacing-lg);
      background: currentColor;
      mask: url("../images/tabler/arrow-up-right.svg") center / contain no-repeat;
    }
    .setup-pending a:active { filter: brightness(.95); }
    @keyframes setup-enter {
      from { opacity: 0; transform: translateY(var(--st-spacing-sm)); }
      to { opacity: 1; transform: translateY(0); }
    }
    .body .section-card { border-color: var(--st-color-border-light); margin-block-end: 18px; border-radius: var(--st-radius-lg); }
    .settings-feature-block .feature, .translate-card > .feature {
      border: 0; border-radius: 0;
      padding: 12px 16px;
    }
    .settings-workspace :is(.feature, .settings-control) {
      transition-property: box-shadow;
    }
    .settings-feature-block > .feature + .feature, .translate-card > .feature + .translate-grid {
      border-block-start: 1px solid var(--st-color-border-light);
    }
    .settings-feature-block > .settings-form, .settings-feature-block > [data-store-price-chart-panel] {
      padding: 12px 16px 16px;
      border-block-start: 1px solid var(--st-color-border-light);
    }
    .settings-feature-block .feature.disabled {
      background: var(--st-color-bg-card); opacity: 1;
    }
    .settings-feature-block .feature.disabled .feature-lock { color: var(--st-color-text-muted); }
    .setting-jump {
      background: transparent;
      border: 0;
      color: var(--st-color-steam-blue);
      cursor: pointer;
      font: inherit;
      font-size: 12px;
      margin-block: 3px;
      padding: 4px 0;
      text-align: start;
    }
    .setting-jump:hover { text-decoration: underline; }
    .feature-desc .setting-jump {
      font: inherit;
      margin: 0;
      padding: 0;
    }
    .feature-desc .setting-jump:focus-visible {
      outline: 2px solid var(--st-color-steam-blue);
      outline-offset: 2px;
    }
    .settings-feature-block .feature.disabled .switch { opacity: .6; }
    .body .section-header .dot { display: none; }
    .body .section-header { margin: 0; background: var(--st-color-bg-card); color: var(--st-color-text-primary); }
    .body .section-header.title { padding: 12px 16px; font-size: 14px; font-weight: 650; }
    .theme-options { display: flex; gap: 3px; padding: 3px; border-radius: var(--st-control-radius); background: var(--st-color-surface-subtle); }
    .theme-choice {
      min-height: 28px;
      padding: 3px 12px;
      border: 1px solid transparent;
      border-radius: var(--st-radius-sm);
      color: var(--st-color-text-secondary);
      background: transparent;
      cursor: pointer;
    }
    .theme-choice[aria-pressed="true"] {
      border-color: var(--st-color-border-normal);
      color: var(--st-color-text-primary);
      background: var(--st-dialog-surface);
    }
    .content-swap[data-active="sync-backup"] .settings-actions {
      flex-wrap: wrap;
      padding-block: 8px;
    }
    .settings-workspace .setting-mode-option.selected { background: var(--st-color-primary); }
    .settings-workspace :is(button, a, input, select, textarea, [tabindex]):focus-visible,
    .settings-workspace .form-switch:has(> .switch-input:focus-visible) {
      outline: 2px solid var(--st-color-steam-blue);
      outline-offset: 2px;
    }
    .settings-search { position: relative; color: var(--st-color-text-muted); }
    .settings-search::before {
      content: ""; position: absolute; inset-inline-start: 10px; inset-block-start: 9px;
      inline-size: 16px; block-size: 16px; z-index: 1; pointer-events: none;
      background: currentColor; mask: var(--st-settings-search-icon) center / contain no-repeat;
    }
    .settings-search .st-search-combo__control input[data-st-combo-input] {
      inline-size: 100%;
      min-inline-size: 0;
      padding-inline: 32px 10px;
      border-radius: var(--st-radius-md);
      background: var(--st-dialog-surface);
    }
    .settings-search .st-search-combo__options { inset-inline: 0; max-block-size: min(370px, 60vh); overscroll-behavior: contain; }
    .settings-search .st-search-combo__option:not([hidden]) { display: grid; gap: 3px; }
    .settings-search-result-name, .settings-search-result-path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .settings-search-result-path { color: var(--st-color-text-muted); font-size: var(--st-font-size-caption); }
    .settings-workspace [data-settings-search-hit],
    .settings-workspace [data-settings-search-hit]:focus-visible {
      outline: 2px solid var(--st-color-steam-blue);
      outline-offset: -4px;
    }
    .center-warning { color: var(--st-color-warning); font-size: 13px; }
    @container settings-center (max-width: 700px) {
      .settings-workspace { grid-template-columns: minmax(0, 1fr); }
      .settings-workspace[data-view="content"] .side, .settings-workspace[data-view="navigation"] .center-main { display: none; }
      .side { border: 0; padding: 20px 12px 12px; }
      .center-back { display: block; }
      .body { --settings-content-top: 12px; }
      .section-card .feature .setting-mode { min-width: 0; max-width: 100%; }
    }
    @container settings-center (max-width: 420px) {
      .settings-feature-block .feature:has(.setting-mode) { align-items: start; flex-direction: column; gap: 8px; }
      .settings-feature-block .feature .setting-mode { width: min(100%, 240px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .setup-pending { animation: none; }
      .setup-pending a,
      .settings-workspace .nav-item,
      .settings-workspace .switch::before,
      .settings-workspace .switch .knob { transition: none; }
    }
  `;

  function css(extra = "") {
    return `${SHARED_DIALOG_CSS}\n${BASE_CSS}\n${GAME_LINKS_CSS}\n${globalThis.STComponents.searchComboCss}\n${CENTER_CSS}\n${String(extra || "")}`;
  }

  const api = Object.freeze({ css });
  globalThis.STSettingsStyles = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
