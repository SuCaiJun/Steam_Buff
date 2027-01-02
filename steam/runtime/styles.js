/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : Steam 客户端样式工具
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  'use strict';

  const api = root.SteamBuff = root.SteamBuff || {};
  const components = root.STComponents;

  const LIBRARY_CUSTOM_NAME_MODAL = "__RickyLibraryCustomNameModal";
  const LIBRARY_INDEPENDENT_NAME_BATCH_MODAL = "__RickyLibraryIndependentNameBatchModal";
  const NAME_BATCH_SELECTOR = `:is(#${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL}, #${LIBRARY_CUSTOM_NAME_MODAL})`;
  const LIBRARY_INDEPENDENT_NAME_MODAL = "__RickyLibraryIndependentNameModal";
  const NAME_EDITOR_SELECTOR = `:is(#${LIBRARY_INDEPENDENT_NAME_MODAL}, ${NAME_BATCH_SELECTOR})`;
  const SWITCH = `#${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-switch`;
  const nameComparisonCss = `
    :is(#${LIBRARY_INDEPENDENT_NAME_MODAL}, #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL}) {
      & [data-lin-compare][hidden], & [data-lin-comparison][hidden] { display: none; }
      & [data-lin-comparison] {
        flex: 0 0 auto;
        max-height: 36vh;
        overflow: auto;
        padding: 12px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 8px;
        overflow-wrap: anywhere;
      }
      & [data-lin-comparison] > div {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr));
        gap: 12px;
        margin: 8px 0;
      }
      & [data-lin-comparison] footer { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
    }
  `;
  const nameBatchCss = `
      ${nameComparisonCss}
      ${NAME_EDITOR_SELECTOR} {
        --st-name-edited: color-mix(in srgb, var(--st-color-warning) 82%, var(--st-color-text-secondary-alt));
      }
      /* 原名称末端的图标与本列排序按钮同轴，表头和列宽使用原布局 */
      ${NAME_BATCH_SELECTOR} .st-name-original {
        display: flex; align-items: center; gap: 4px; min-width: 0;
      }
      ${NAME_BATCH_SELECTOR} .st-name-original > span { flex: 1 1 auto; min-width: 0; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-name-original > .st-name-status { flex-basis: 24px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} td.st-lin-official .st-lin-slot { padding-right: 4px; }
      ${NAME_EDITOR_SELECTOR} .st-name-status {
        display: grid; place-items: center; flex: 0 0 20px; height: 28px; padding: 0;
        color: var(--st-color-text-secondary-alt); cursor: help; background: transparent;
        border: 0; border-radius: 4px;
      }
      ${NAME_EDITOR_SELECTOR} .st-name-status svg { width: 17px; height: 17px; pointer-events: none; }
      ${NAME_EDITOR_SELECTOR} .st-name-status[data-name-status=""] { visibility: hidden; }
      ${NAME_EDITOR_SELECTOR} .st-name-status[data-name-status="saved"] { color: var(--st-color-steam-blue); }
      ${NAME_EDITOR_SELECTOR} .st-name-status[data-name-status="warning"] { color: var(--st-color-warning); }
      ${NAME_EDITOR_SELECTOR} .st-name-status[data-name-status="error"] { color: var(--st-color-danger-soft-text); }
      ${NAME_EDITOR_SELECTOR} .st-name-status[aria-expanded="true"],
      ${NAME_EDITOR_SELECTOR} .st-name-status-panel button:hover { background: var(--st-color-white-alpha-10); }
      ${NAME_EDITOR_SELECTOR} .st-name-status-panel {
        box-sizing: border-box; position: fixed; inset: auto; margin: 0; padding: 16px;
        width: min(320px, 100vw - 16px); max-height: calc(100vh - 16px); overflow: auto;
        overscroll-behavior: contain; border: 1px solid var(--st-color-border-normal); border-radius: 6px;
        box-shadow: var(--st-shadow-panel-large); background: var(--st-color-steam-property-window);
        color: var(--st-color-text-primary); font: 13px/1.55 var(--st-name-batch-font);
        text-align: left; user-select: text; white-space: normal; overflow-wrap: anywhere;
      }
      ${NAME_EDITOR_SELECTOR} .st-name-status-panel * { user-select: text; }
      ${NAME_EDITOR_SELECTOR} .st-name-status-panel strong { font-size: 14px; }
      ${NAME_EDITOR_SELECTOR} .st-name-status-panel dl {
        display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
        gap: 6px 12px; margin: 12px 0 0;
      }
      ${NAME_EDITOR_SELECTOR} .st-name-status-panel dt { color: var(--st-color-text-secondary-alt); }
      ${NAME_EDITOR_SELECTOR} .st-name-status-panel dd { margin: 0; }
      ${NAME_EDITOR_SELECTOR} .st-name-status-panel p {
        margin: 8px 0 0; white-space: pre-wrap; overflow-wrap: anywhere;
      }
      ${NAME_EDITOR_SELECTOR} .st-name-status-panel dl + p {
        margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--st-color-border-normal);
      }
      ${NAME_EDITOR_SELECTOR} .st-name-status-panel footer {
        display: flex; flex-wrap: wrap; justify-content: end; gap: 8px; margin-top: 12px;
      }
      ${NAME_BATCH_SELECTOR} :is(.st-lcn-bulk-row, .st-lin-bulk-row)[data-changed="true"] input,
      ${NAME_EDITOR_SELECTOR} input[type="text"][data-name-change="dirty"],
      ${NAME_BATCH_SELECTOR} td[data-name-change="dirty"] :is(input, .st-lin-alias-summary) {
        border-color: var(--st-name-edited);
        background: color-mix(in srgb, var(--st-name-edited) 7%, var(--st-color-bg-input));
      }
      ${NAME_BATCH_SELECTOR} :is(.st-lcn-bulk, .st-lin-bulk-dialog) input[aria-invalid="true"],
      ${NAME_EDITOR_SELECTOR} input[type="text"][data-name-change="error"],
      ${NAME_BATCH_SELECTOR} td[data-name-change="error"] input[type],
      ${NAME_BATCH_SELECTOR} td[data-name-change="error"] input.st-lcn-input {
        border-color: var(--st-color-danger-soft-text);
      }
      ${NAME_EDITOR_SELECTOR} input[data-name-change]:focus-visible,
      ${NAME_BATCH_SELECTOR} td[data-name-change] :is(input, .st-lin-alias-summary):focus-visible,
      ${NAME_EDITOR_SELECTOR} .st-name-status:focus-visible,
      ${NAME_EDITOR_SELECTOR} .st-name-status-panel :focus-visible {
        outline: 2px solid var(--st-color-steam-blue); outline-offset: 1px;
      }
      @media (prefers-reduced-motion: no-preference) {
        ${NAME_EDITOR_SELECTOR} input[data-name-change],
        ${NAME_BATCH_SELECTOR} td[data-name-change] :is(input, .st-lin-alias-summary, .st-name-status) {
          transition: border-color 120ms, background-color 120ms, color 120ms;
        }
      }
      ${NAME_BATCH_SELECTOR} [data-lin-colgroup] > col:first-child { width: 40px; }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-shell, ${NAME_BATCH_SELECTOR} .st-lin-toolbar { font-family: var(--st-name-batch-font); }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-shell { font-size: 14px; }
      ${NAME_BATCH_SELECTOR} .st-lin-top {
        display: grid;
        gap: 12px;
        min-width: 0;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-shell {
        position: relative;
        display: grid;
        gap: 8px;
        min-width: 0;
        padding: 8px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 8px;
        background: var(--st-color-surface-subtle);
        box-shadow: inset 0 1px 0 var(--st-color-white-alpha-06);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-bar,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-chips,
      ${NAME_BATCH_SELECTOR} .st-lin-file-tools {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        min-width: 0;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-bar {
        min-height: 24px;
        font-size: 14px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-icon-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 24px;
        width: 24px;
        height: 24px;
        padding: 0;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 6px;
        color: var(--st-color-text-secondary-alt);
        background: var(--st-color-bg-input);
        cursor: pointer;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-icon-button:hover,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-icon-button:focus-visible {
        border-color: var(--st-color-steam-blue-alpha-72);
        color: var(--st-color-steam-blue);
        background: var(--st-color-steam-blue-alpha-12);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-icon {
        display: block;
        width: 14px;
        height: 14px;
        object-fit: contain;
        filter: var(--st-filter-icon-steam-blue);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-icon-button:hover .st-lin-filter-icon,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-icon-button:focus-visible .st-lin-filter-icon {
        filter: var(--st-filter-icon-steam-blue-hover);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-bar .st-lin-filter-add,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-bar .st-lin-filter-clear {
        height: 24px;
        padding-inline: 8px;
        font: inherit;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-stats {
        margin: 0;
        min-height: 18px;
        padding-inline: 12px;
        color: var(--st-color-text-secondary-alt);
        line-height: 1.5;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-selection-bar {
        flex-wrap: wrap;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-file-tools {
        margin-left: auto;
        flex: 0 1 400px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-file-tools input[type="search"] {
        width: 160px;
        min-width: 120px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-btn:disabled {
        cursor: default;
        opacity: .45;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-btn.st-lin-link {
        border-color: transparent;
        background: transparent;
        color: var(--st-color-steam-blue);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-chip {
        display: inline-flex;
        align-items: center;
        max-width: 100%;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 6px;
        background: var(--st-color-bg-input);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-chip button {
        min-height: 30px;
        padding: 4px 8px;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: inherit;
        font: inherit;
        cursor: pointer;
        text-align: left;
        overflow-wrap: anywhere;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-chip > button:first-child:hover,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-chip > button:first-child:focus-visible {
        background: var(--st-color-white-alpha-08);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-chip-remove {
        display: inline-flex;
        flex: 0 0 30px;
        align-items: center;
        justify-content: center;
        width: 30px;
        padding: 0 !important;
        color: var(--st-color-danger-soft);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-chip-remove:hover,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-chip-remove:focus-visible {
        background: var(--st-color-danger-alpha-12) !important;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-editor {
        position: absolute;
        top: calc(100% + 8px);
        left: 0;
        z-index: 3;
        box-sizing: border-box;
        width: min(700px, 100%);
        max-height: min(520px, calc(100vh - 160px));
        display: block;
        padding: 0;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 12px;
        background: var(--st-color-steam-property-window);
        color-scheme: dark;
        font-size: 14px;
        box-shadow: var(--st-shadow-panel-large);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-editor::before,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-editor::after,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker::before,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker::after,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-option-menu::before,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-option-menu::after {
        content: "";
        position: absolute;
        top: -7px;
        left: 14px;
        z-index: 1;
        width: 0;
        height: 0;
        border-style: solid;
        pointer-events: none;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-editor::before,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker::before,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-option-menu::before {
        border-width: 0 7px 7px;
        border-color: transparent transparent var(--st-color-border-normal);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-editor::after,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker::after,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-option-menu::after {
        top: -6px;
        left: 15px;
        border-width: 0 6px 6px;
        border-color: transparent transparent var(--st-color-steam-property-window);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-editor[data-lin-filter-placement="above"]::before,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker[data-lin-filter-placement="above"]::before,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-option-menu[data-lin-filter-placement="above"]::before {
        top: auto;
        bottom: -7px;
        border-width: 7px 7px 0;
        border-color: var(--st-color-border-normal) transparent transparent;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-editor[data-lin-filter-placement="above"]::after,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker[data-lin-filter-placement="above"]::after,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-option-menu[data-lin-filter-placement="above"]::after {
        top: auto;
        bottom: -6px;
        border-width: 6px 6px 0;
        border-color: var(--st-color-steam-property-window) transparent transparent;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-editor-scroll {
        box-sizing: border-box;
        display: grid;
        gap: 8px;
        max-height: min(520px, calc(100vh - 160px));
        overflow-y: auto;
        padding: 12px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-shell [hidden],
      ${NAME_BATCH_SELECTOR} .st-lin-filter-editor[hidden],
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker[hidden],
      ${NAME_BATCH_SELECTOR} .st-lin-filter-option-menu[hidden] {
        display: none;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row {
        display: grid;
        grid-template-columns: minmax(0, 2fr) minmax(88px, 1fr) minmax(0, 2.75fr) 32px;
        align-items: start;
        gap: 8px;
        margin-bottom: 8px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-field {
        position: relative;
      }
      ${NAME_BATCH_SELECTOR} [data-lin-filter-field] {
        width: 100%;
        text-align: left;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-field-button {
        display: flex;
        align-items: center;
        justify-content: space-between;
        overflow: hidden;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-field-button span {
        margin-inline-start: 8px;
        color: var(--st-color-text-secondary-alt);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker {
        position: fixed;
        inset: auto;
        margin: 0;
        z-index: 4;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
        width: min(344px, calc(100vw - 16px));
        max-width: calc(100vw - 16px);
        max-height: min(440px, calc(100vh - 32px));
        padding: 0;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 12px;
        background: var(--st-color-steam-property-window);
        box-shadow: var(--st-shadow-panel-large);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker-scroll {
        box-sizing: border-box;
        display: grid;
        gap: 12px;
        max-height: min(440px, calc(100vh - 32px));
        overflow-y: auto;
        padding: 12px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker .st-lin-btn {
        box-sizing: border-box;
        width: 100%;
        height: 28px;
        min-height: 28px;
        padding: 4px 6px;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        border-radius: 5px;
        font-size: 12px;
        line-height: 18px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker-option[aria-current="true"] {
        border-color: var(--st-color-steam-blue-alpha-72);
        background: var(--st-color-steam-blue-alpha-12);
        color: var(--st-color-steam-blue);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker .st-lin-btn:disabled {
        opacity: .5;
        cursor: default;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-unavailable {
        margin: 0;
        color: var(--st-color-text-secondary-alt);
        font-size: 12px;
        line-height: 1.4;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker-group {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
        min-width: 0;
        padding: 0;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-picker-group strong {
        grid-column: 1 / -1;
        padding: 0 0 2px;
        color: var(--st-color-text-secondary-alt);
        font-size: 11px;
        font-weight: 600;
        line-height: 16px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row .st-lin-filter-field-button,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row .st-lin-filter-operator-button,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row .st-lin-filter-delete,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row .st-lin-filter-value-button,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row select,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row input[type="text"],
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row input[type="number"],
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row input[type="date"] {
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
        height: 32px;
        min-height: 32px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 6px;
        background: var(--st-color-bg-input);
        color: inherit;
        padding: 0 8px;
        font: inherit;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row input:focus-visible,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row select:focus-visible,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row .st-lin-btn:focus-visible {
        outline: 2px solid var(--st-color-steam-blue);
        outline-offset: 2px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-operator { min-width: 0; }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-operator-button {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-operator-menu {
        position: fixed;
        inset: auto;
        margin: 0;
        box-sizing: border-box;
        min-width: 144px;
        padding: 4px 0;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 8px;
        background: var(--st-color-steam-property-window);
        color: var(--st-color-text-primary);
        box-shadow: var(--st-shadow-panel-large);
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-operator-menu[hidden] { display: none; }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-operator-option {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        box-sizing: border-box;
        width: 100%;
        height: 32px;
        padding: 0 12px;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-operator-option[aria-selected="true"] {
        background: var(--st-color-bg-input);
        color: var(--st-color-steam-blue);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-operator-option:hover,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-operator-option:focus-visible {
        background: var(--st-color-surface-control-hover);
        outline: 1px solid var(--st-color-border-normal);
        outline-offset: -1px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-value,
      ${NAME_BATCH_SELECTOR} .st-lin-filter-value-select {
        min-width: 0;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-value-button {
        display: flex;
        align-items: center;
        gap: 8px;
        box-sizing: border-box;
        width: 100%;
        overflow: hidden;
        text-align: left;
        cursor: text;
        appearance: none;
        -webkit-appearance: none;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-types {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
        min-width: 0;
        padding: 2px 0;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-option-menu {
        position: fixed;
        inset: auto;
        z-index: 4;
        box-sizing: border-box;
        display: grid;
        gap: 8px;
        min-width: 0;
        max-height: min(300px, calc(100vh - 32px));
        overflow: visible;
        margin: 0;
        padding: 8px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 8px;
        background: var(--st-color-steam-property-window);
        box-shadow: var(--st-shadow-panel-large);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-option-menu .st-lin-filter-types {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 4px;
        max-height: 220px;
        overflow-y: auto;
        align-content: start;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-date {
        display: grid;
        gap: 8px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-types label {
        display: flex;
        align-items: center;
        min-width: 0;
        min-height: 34px;
        box-sizing: border-box;
        gap: 6px;
        padding: 0 8px;
        overflow: hidden;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 6px;
        background: var(--st-color-bg-input);
        cursor: pointer;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-types label:has(input:checked) {
        border-color: var(--st-color-steam-blue-alpha-72);
        background: var(--st-color-steam-blue-alpha-12);
        color: var(--st-color-steam-blue);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-types label span {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-range {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-date-bound {
        display: grid;
        gap: 8px;
        min-width: 0;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-date-bound > span {
        color: var(--st-color-text-secondary-alt);
        font-size: 12px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-date-bound input::-webkit-calendar-picker-indicator {
        width: 16px;
        height: 16px;
        margin: 0;
        padding: 0;
        cursor: pointer;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-types input,
      ${NAME_BATCH_SELECTOR} input[data-lin-select],
      ${NAME_BATCH_SELECTOR} input[data-lin-select-all] {
        accent-color: var(--st-color-steam-blue);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-row .st-lin-filter-delete {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        padding: 0;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-delete-icon {
        display: block;
        width: 16px;
        height: 16px;
        object-fit: contain;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-chip-remove .st-lin-filter-delete-icon {
        width: 14px;
        height: 14px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 4px;
        padding: 0;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-filter-actions .st-lin-btn {
        width: auto;
        min-width: 76px;
        min-height: 32px;
        padding: 5px 14px;
      }
      ${NAME_BATCH_SELECTOR} [data-lin-filter-row-add] {
        justify-self: start;
        width: auto;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-reference-dialog {
        box-sizing: border-box;
        width: min(560px, 100%);
        padding: 24px;
        display: grid;
        gap: 16px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 8px;
        background: var(--st-color-steam-property-window);
        box-shadow: var(--st-shadow-panel-large);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-reference-dialog :where(h3, p) {
        margin: 0;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-row-select {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0 8px;
        min-width: 0;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-table input[data-lin-select],
      ${NAME_BATCH_SELECTOR} .st-lin-table input[data-lin-select-all] {
        color-scheme: dark;
        width: 14px;
        height: 14px;
        flex: 0 0 14px;
        margin: 0;
      }
      @media (max-width: 720px) {
        ${NAME_BATCH_SELECTOR} .st-lin-file-tools {
          flex-basis: 100%;
        }
        ${NAME_BATCH_SELECTOR} .st-lin-filter-row {
          grid-template-columns: minmax(0, 1fr) 96px 32px;
        }
        ${NAME_BATCH_SELECTOR} .st-lin-filter-value {
          grid-column: 1 / 3;
          grid-row: 2;
        }
        ${NAME_BATCH_SELECTOR} .st-lin-filter-picker {
          grid-template-columns: minmax(0, 1fr);
        }
        ${NAME_BATCH_SELECTOR} .st-lin-filter-types {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      ${NAME_BATCH_SELECTOR} .st-lin-toolbar input[type="search"] {
        flex: 1;
        min-height: 32px;
        padding: 0 8px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 4px;
        background: var(--st-color-bg-input, #0e1621);
        color: inherit;
      }

      ${NAME_BATCH_SELECTOR} .st-lin-actions-menu {
        position: fixed;
        inset: auto;
        margin: 0;
        box-sizing: border-box;
        width: min(344px, calc(100vw - 24px));
        max-height: calc(100vh - 24px);
        overflow: visible;
        padding: 0;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 8px;
        background: var(--st-color-steam-property-window);
        color: var(--st-color-text-primary);
        box-shadow: var(--st-shadow-panel-large);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-menu[hidden] { display: none; }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-menu::before,
      ${NAME_BATCH_SELECTOR} .st-lin-actions-menu::after {
        content: "";
        position: absolute;
        top: -7px;
        left: var(--st-lin-actions-arrow-x);
        width: 0;
        height: 0;
        transform: translateX(-50%);
        border-style: solid;
        pointer-events: none;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-menu::before {
        border-width: 0 7px 7px;
        border-color: transparent transparent var(--st-color-border-normal);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-menu::after {
        top: -6px;
        border-width: 0 6px 6px;
        border-color: transparent transparent var(--st-color-steam-property-window);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-menu[data-lin-filter-placement="above"]::before {
        top: auto;
        bottom: -7px;
        border-width: 7px 7px 0;
        border-color: var(--st-color-border-normal) transparent transparent;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-menu[data-lin-filter-placement="above"]::after {
        top: auto;
        bottom: -6px;
        border-width: 6px 6px 0;
        border-color: var(--st-color-steam-property-window) transparent transparent;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-scroll {
        box-sizing: border-box;
        max-height: calc(100vh - 26px);
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 12px;
        border-radius: inherit;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-group + .st-lin-actions-group { margin-top: 12px; }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-group strong {
        display: block;
        margin-bottom: 6px;
        color: var(--st-color-text-secondary-alt);
        font-size: 12px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-group > div {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-group:is([data-lin-actions-group="add"], [data-lin-actions-group="generate"], [data-lin-actions-group="clear"], [data-lin-actions-group="other"]) > div { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-group > div:has(> :nth-child(2):last-child) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      ${NAME_BATCH_SELECTOR} .st-lin-actions-group .st-lin-btn {
        min-width: 0;
        padding-inline: 4px;
        white-space: normal;
      }

      ${NAME_BATCH_SELECTOR} .st-lin-toolbar {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
      }

      ${NAME_BATCH_SELECTOR} .st-lin-btn {
        box-sizing: border-box;
        font: inherit;
        height: 28px;
        min-height: 0;
        max-width: 100%;
        padding: 0 8px;
        border: 1px solid var(--st-color-border-primary, var(--st-color-steam-blue-alpha-38));
        border-radius: 4px;
        color: inherit;
        background: var(--st-color-surface-subtle, var(--st-color-white-alpha-08));
        cursor: pointer;
      }

      ${NAME_BATCH_SELECTOR} .st-lin-primary {
        border-color: var(--st-color-border-primary, var(--st-color-steam-blue-alpha-38));
        background: var(--st-color-steam-blue-alpha-38, rgba(102,192,244,0.28));
      }

      ${NAME_BATCH_SELECTOR} .st-lin-msg {
        margin: 0;
        color: var(--st-color-text-secondary-alt);
        font-size: 12px;
      }

      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-sync-hold]:not([hidden]) {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }

        ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 12px;
        width: min(1160px, 100%);
        min-width: 0;
        max-height: calc(100vh - 48px);
        padding: 16px;
        overflow-y: auto;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 8px;
        background: var(--st-color-steam-property-window);
        color: var(--st-color-text-primary);
        box-shadow: var(--st-shadow-panel-large);
      }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog h3 { flex: 1; margin: 0; font-size: 16px; }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog .st-lin-head { display:flex; align-items:center; gap:8px; }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog p { margin: 0; font-size: 12px; color: var(--st-color-text-secondary-alt); }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog p:empty { display: none; }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-options { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; }
      ${NAME_BATCH_SELECTOR} [data-lin-io-options][hidden] { display: none; }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-options label,
      ${NAME_BATCH_SELECTOR} [data-lin-io-sheet-box] label { display: grid; min-width: 0; gap: 6px; font-size: 12px; }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-options label:has(input[type="checkbox"]) { display: flex; align-items: center; height: 32px; }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog :where(input[type="text"], textarea, select) {
        box-sizing: border-box;
        height: 32px;
        min-width: 0;
        width: 100%;
        padding: 0 8px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 4px;
        background: var(--st-color-bg-input);
        color: inherit;
        font: inherit;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog select { min-width: 140px; }
      ${NAME_BATCH_SELECTOR} [data-lin-io-preview] { display: flex; flex-direction: column; gap: 12px; min-height: 0; }
      ${NAME_BATCH_SELECTOR} [data-lin-io-preview][hidden] { display: none; }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-scroll { height: 368px; min-height: 112px; overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable; }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-columns,
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-row {
        display: grid;
        grid-template-columns: var(--st-name-transfer-columns);
        min-width: calc(100px + var(--st-name-transfer-field-count, 4) * 188px);
        gap: 8px;
        box-sizing: border-box;
        padding: 8px;
        font-size: 12px;
      }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-columns { position: sticky; top: 0; z-index: 1; height: 32px; background: var(--st-color-steam-property-window); }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-row { height: 112px; grid-template-rows: 62px 26px; box-shadow: inset 0 -1px 0 var(--st-color-white-alpha-06); }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-row label { display:block; min-width: 0; }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-row small { display: block; margin-top: 8px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: var(--st-color-text-secondary-alt); }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-mobile-label { display: none; }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-row textarea { display:block; height:40px; padding:1px 8px; line-height:17px; resize:none; }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-row[data-changed="true"] :is(input, textarea) { border-color: var(--st-color-steam-blue); }
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-row .st-lin-transfer-row-status { grid-column: 1 / -1; color: var(--st-color-danger-soft-text); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
      @media (max-width: 600px) {
        ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog { padding: 12px; gap: 8px; }
        ${NAME_BATCH_SELECTOR} .st-lin-transfer-options { gap: 8px; }
        ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog .st-lin-filter-actions { flex-wrap: wrap; }
      }
      ${NAME_BATCH_SELECTOR} dialog.st-lin-transfer-layer[open] {position:fixed;inset:0;display:grid;place-items:center;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:24px;box-sizing:border-box;background:transparent;color:var(--st-color-text-primary);overscroll-behavior:contain;}
      ${NAME_BATCH_SELECTOR} dialog.st-lin-transfer-layer:not([open]) {display:none;}
      ${NAME_BATCH_SELECTOR} dialog.st-lin-transfer-layer::backdrop {background:var(--st-color-black-alpha-55);overflow:hidden;overscroll-behavior:contain;}
      ${NAME_BATCH_SELECTOR} [data-lin-transfer] [hidden] {display:none !important;}
      ${NAME_BATCH_SELECTOR} [data-lin-transfer] .st-lin-head {-webkit-app-region:no-drag;}
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog .st-lin-btn {font:inherit;color:var(--st-color-text-primary);border:1px solid var(--st-color-steam-toolbar-button-border);border-radius:4px;background:var(--st-color-steam-property-button);padding:6px 12px;cursor:pointer;}
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog .st-lin-btn:hover {background:var(--st-color-steam-toolbar-button-bg-hover);}
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog .st-lin-btn:disabled {opacity:.5;cursor:default;}
      ${NAME_BATCH_SELECTOR} .st-lin-transfer-dialog .st-lin-filter-actions {display:flex;justify-content:flex-end;gap:8px;}
`;

  const LIBRARY_CUSTOM_NAME_ONE = "__RickyLibraryCustomNameOne";
  const LIBRARY_CUSTOM_NAME_PROGRESS = "__RickyLibraryCustomNameProgress";
  const DOWNLOAD_SURFACE_ROOT = "__RickyDownloadSurfaceHost";
  const DOWNLOAD_SURFACE_TOAST = "__RickyDownloadSurfaceToast";
  const DOWNLOAD_SHUTDOWN_STATUS = "__RickyDownloadAutoShutdownStatus";
  const DOWNLOAD_TOOLBAR_ROOT = "__RickyDownloadToolbar";
  const DOWNLOAD_TOOLBAR_MENU = "__RickyDownloadToolbarMenu";
  const NEWS_TRANSLATE_BUTTON_CLASS = "steam-buff-news-translate-button";
  const NEWS_TRANSLATE_ICON_CLASS = "steam-buff-news-translate-icon";
  const NEWS_TRANSLATE_DONE_CLASS = "steam-buff-news-translated";
  const NEWS_TRANSLATE_BODY_CLASS = "steam-buff-news-translated-body";

  function cssVar(name) {
    return `var(${name})`;
  }

  function libraryCustomNameVars() {
    const theme = root.STTheme || {};
    const typography = theme.typography || {};
    return {
      "--st-lcn-font": typography.fontFamily,
      "--st-lcn-property-window": cssVar("--st-color-steam-property-window"),
      "--st-lcn-success-border": cssVar("--st-color-success-bright-alpha-55"),
      "--st-lcn-success-bg": cssVar("--st-color-success-bright-alpha-50"),
      "--st-lcn-success-bg-hover": cssVar("--st-color-success"),
      "--st-lcn-spinner-border": cssVar("--st-color-white-alpha-35"),
      "--st-lcn-progress-bg": cssVar("--st-color-black-alpha-35"),
      "--st-lcn-tip-border": cssVar("--st-color-steam-blue-alpha-72"),
      "--st-lcn-tip-border-hover": cssVar("--st-color-steam-blue-alpha-72"),
      "--st-lcn-tip-bg": cssVar("--st-color-steam-blue-alpha-12"),
      "--st-lcn-tip-bg-hover": cssVar("--st-color-steam-blue-alpha-28"),
      "--st-lcn-popover-shadow": cssVar("--st-shadow-panel-menu"),
      "--st-lcn-empty-border": cssVar("--st-color-white-alpha-12"),
    };
  }

  const libraryCustomNameSharedCss = components.css.compose(
    components.css.variables(`#${LIBRARY_CUSTOM_NAME_ONE}`, root.STTheme.flatDialogVariables),
    components.css.dialog({
      variant: "standard",
      layerSelectors: `#${LIBRARY_CUSTOM_NAME_ONE}`,
      openLayerSelectors: `#${LIBRARY_CUSTOM_NAME_ONE}:not([hidden])`,
      surfaceSelectors: `#${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-one-panel`,
      openSurfaceSelectors: `#${LIBRARY_CUSTOM_NAME_ONE}:not([hidden]) .st-lcn-one-panel`,
      headerSelectors: `#${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-one-head`,
      titleSelectors: `#${LIBRARY_CUSTOM_NAME_ONE} h3`,
      bodySelectors: `#${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-one-body`,
      footerSelectors: `#${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-one-actions`,
      layerAlign: "center",
      layerPadding: "24px",
      layerZIndex: "var(--st-z-index-max)",
      width: "min(380px, calc(100vw - 48px))",
      maxHeight: "calc(100vh - 48px)",
    }),
    components.css.dialog({
      variant: "progress",
      layerSelectors: `#${LIBRARY_CUSTOM_NAME_PROGRESS}`,
      openLayerSelectors: `#${LIBRARY_CUSTOM_NAME_PROGRESS}:not([hidden])`,
      surfaceSelectors: `#${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-progress-panel`,
      openSurfaceSelectors: `#${LIBRARY_CUSTOM_NAME_PROGRESS}:not([hidden]) .st-lcn-progress-panel`,
      headerSelectors: `#${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-progress-head`,
      titleSelectors: `#${LIBRARY_CUSTOM_NAME_PROGRESS} h3`,
      bodySelectors: `#${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-progress-body`,
      layerZIndex: "var(--st-z-index-max)",
    }),
    components.css.button([
      `#${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-btn`,
      `#${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-btn`,
      `#${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-btn`,
      `#${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-inline-btn`,
    ], {
      variant: "secondary",
      density: "compact",
    }),
    components.css.button([
      `#${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-btn.primary`,
      `#${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-btn.primary`,
      `#${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-btn.primary`,
    ], {
      variant: "primary",
      density: "compact",
    }),
    components.css.button([
      `#${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-btn.danger`,
      `#${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-btn.danger`,
    ], {
      variant: "danger",
      density: "compact",
    }),
    components.css.field([
      `#${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-input`,
    ], {
      density: "compact",
    })
  );

  function downloadSurfaceVars() {
    const theme = root.STTheme || {};
    const spacing = theme.spacing || {};
    const typography = theme.typography || {};
    return {
      "--st-sdas-font": typography.fontFamily,
      "--st-sdas-text": cssVar("--st-color-text-primary"),
      "--st-sdas-primary": cssVar("--st-color-primary"),
      "--st-sdas-border": cssVar("--st-color-border-normal"),
      "--st-sdas-border-hover": cssVar("--st-color-steam-blue-alpha-72"),
      "--st-sdas-bg": cssVar("--st-color-surface-control-strong"),
      "--st-sdas-bg-hover": cssVar("--st-color-bg-card"),
      "--st-sdas-toast-border": cssVar("--st-color-steam-blue-alpha-45"),
      "--st-sdas-toast-bg": cssVar("--st-color-surface-control-strong"),
      "--st-sdas-shadow": cssVar("--st-shadow-control"),
      "--st-sdas-toast-shadow": cssVar("--st-shadow-panel"),
      "--st-sdas-warning": cssVar("--st-color-warning"),
      "--st-sdas-danger": cssVar("--st-color-danger"),
      "--st-download-action-danger-bg": cssVar("--st-color-danger-alpha-12"),
      // Steam CEF 顶部原生图标按钮的实测尺寸/颜色；菜单容器使用实体背景避免透出下载页内容。
      "--st-download-toolbar-button-bg": "rgb(61, 68, 80)",
      "--st-download-toolbar-button-bg-hover": "rgb(82, 89, 101)",
      "--st-download-toolbar-button-border": "transparent",
      "--st-download-toolbar-button-border-hover": "transparent",
      "--st-download-toolbar-button-color": "rgb(220, 222, 223)",
      "--st-download-toolbar-menu-bg": cssVar("--st-color-bg-body"),
      "--st-download-toolbar-menu-border": cssVar("--st-color-border-normal"),
      "--st-download-toolbar-menu-shadow": cssVar("--st-shadow-panel-menu"),
      "--st-sdas-gap": spacing.sm,
      "--st-sdas-toggle-pad-x": `calc(${spacing.sm} + ${spacing.xxs})`,
      "--st-sdas-toast-pad-y": `calc(${spacing.sm} + ${spacing.xxs})`,
      "--st-sdas-toast-pad-x": spacing.md,
      "--st-sdas-font-size": typography.bodySmall?.fontSize,
      "--st-sdas-line-height": typography.body?.lineHeight,
    };
  }

  function steamNewsTranslateVars() {
    const theme = root.STTheme || {};
    const spacing = theme.spacing || {};
    const radius = theme.radius || {};
    const transitions = theme.transitions || {};
    return {
      "--st-news-button-border": cssVar("--st-color-steam-toolbar-button-border"),
      "--st-news-button-border-hover": cssVar("--st-color-steam-toolbar-button-border-hover"),
      "--st-news-button-color": cssVar("--st-color-steam-toolbar-button-text"),
      "--st-news-button-bg": cssVar("--st-color-steam-toolbar-button-bg"),
      "--st-news-button-bg-hover": cssVar("--st-color-steam-toolbar-button-bg-hover"),
      "--st-news-button-loading-bg": cssVar("--st-color-steam-blue-alpha-28"),
      "--st-news-button-loading-shadow": `0 0 0 1px ${cssVar("--st-color-steam-blue-alpha-55")} inset, 0 0 12px ${cssVar("--st-color-steam-blue-alpha-28")}`,
      "--st-news-button-shadow": cssVar("--st-shadow-steam-toolbar-button"),
      "--st-news-button-padding": spacing.sm,
      "--st-news-button-margin-bottom": spacing.sm,
      "--st-news-button-radius": radius.sm,
      "--st-news-button-transition": transitions.fast,
      "--st-news-icon-filter": cssVar("--st-filter-icon-steam-blue"),
      "--st-news-icon-filter-hover": cssVar("--st-filter-icon-steam-blue-hover"),
      "--st-news-button-progress": cssVar("--st-color-white-alpha-18"),
      "--st-news-button-progress-head": cssVar("--st-color-steam-blue-alpha-72"),
      "--st-news-button-progress-tail": cssVar("--st-color-steam-blue-alpha-55"),
      "--st-news-error-border": cssVar("--st-color-danger-soft"),
      "--st-news-error-bg": cssVar("--st-color-danger-strong"),
    };
  }

  const featureStyles = Object.freeze({
    "library-custom-name": {
      id: "__RickyLibraryCustomNameStyle",
      css: `
      ${libraryCustomNameSharedCss}
      #${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-btn.success {
        border-color: var(--st-lcn-success-border);
        background: var(--st-lcn-success-bg);
      }
      #${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-btn.success:hover:not(:disabled) {
        background: var(--st-lcn-success-bg-hover);
      }
      #${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-spinner {
        display: inline-block;
        width: 14px;
        height: 14px;
        border: 2px solid var(--st-lcn-spinner-border);
        border-top-color: var(--st-color-white);
        border-radius: 50%;
        animation: st-lcn-spin .75s linear infinite;
        vertical-align: -2px;
      }
      @keyframes st-lcn-spin {
        to {
          transform: rotate(360deg);
        }
      }
      #${LIBRARY_CUSTOM_NAME_ONE},
      #${LIBRARY_CUSTOM_NAME_PROGRESS} {
        font-family: var(--st-lcn-font);
      }
      #${LIBRARY_CUSTOM_NAME_ONE},
      #${LIBRARY_CUSTOM_NAME_PROGRESS},
      #${LIBRARY_CUSTOM_NAME_ONE} *,
      #${LIBRARY_CUSTOM_NAME_PROGRESS} * {
        -webkit-app-region: no-drag !important;
      }
      #${LIBRARY_CUSTOM_NAME_ONE}[hidden],
      #${LIBRARY_CUSTOM_NAME_PROGRESS}[hidden] {
        display: none;
      }
      #${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-one-body {
        font-size: 13px;
        line-height: 1.6;
        overflow-wrap: anywhere;
        word-break: break-word;
      }
      #${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-one-message {
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        word-break: break-word;
      }
      #${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-one-note {
        margin-top: 8px;
      }
      #${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-one-note.danger {
        color: var(--st-color-danger-text);
      }
      #${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-one-actions,
      #${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-progress-actions {
        display: flex;
        gap: 8px;
      }
      #${LIBRARY_CUSTOM_NAME_ONE} .st-lcn-one-actions,
      #${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-progress-actions {
        justify-content: flex-end;
      }
      #${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-progress-msg {
        margin-bottom: 12px;
        color: var(--st-dialog-muted-color);
        font-size: 12px;
      }
      #${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-progress-bar {
        height: 8px;
        overflow: hidden;
        background: var(--st-lcn-progress-bg);
        border: 1px solid var(--st-dialog-divider);
      }
      #${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-progress-fill {
        height: 100%;
        width: var(--st-lcn-progress, 0%);
        background: var(--st-dialog-primary-bg);
      }
      #${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-progress-line {
        margin-top: 10px;
        color: var(--st-color-text-secondary);
        font-size: 12px;
      }
      #${LIBRARY_CUSTOM_NAME_PROGRESS} .st-lcn-progress-actions {
        margin-top: 14px;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 3px;
        cursor: help;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip-mark {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 14px;
        height: 14px;
        border: 1px solid var(--st-lcn-tip-border);
        border-radius: 50%;
        color: var(--st-color-steam-blue);
        background: var(--st-lcn-tip-bg);
        font-size: 10px;
        font-weight: 700;
        line-height: 1;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip-text {
        cursor: help;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip:hover .st-lcn-tip-mark,
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip:focus .st-lcn-tip-mark,
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip:focus-within .st-lcn-tip-mark,
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip.is-open .st-lcn-tip-mark {
        color: var(--st-color-white);
        border-color: var(--st-lcn-tip-border-hover);
        background: var(--st-lcn-tip-bg-hover);
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip-popover {
        position: absolute;
        left: 50%;
        bottom: calc(100% + 8px);
        z-index: 2;
        width: 250px;
        max-width: min(280px, calc(100vw - 32px));
        box-sizing: border-box;
        padding: 8px 10px;
        border: 1px solid var(--st-dialog-border);
        border-radius: var(--st-radius-sm);
        color: var(--st-color-text-primary);
        background: var(--st-dialog-surface-inset);
        box-shadow: var(--st-lcn-popover-shadow);
        font-size: 12px;
        line-height: 1.5;
        text-align: left;
        white-space: pre-line;
        overflow-wrap: anywhere;
        word-break: break-word;
        transform: translateX(-50%) translateY(4px);
        opacity: 0;
        pointer-events: none;
        transition: opacity .12s ease, transform .12s ease;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip:hover .st-lcn-tip-popover,
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip:focus .st-lcn-tip-popover,
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip:focus-within .st-lcn-tip-popover,
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-tip.is-open .st-lcn-tip-popover {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} {
        --st-dialog-text-color: var(--st-color-text-primary);
        --st-dialog-muted-color: var(--st-color-text-secondary-alt);
        --st-dialog-border: var(--st-color-border-normal);
        --st-dialog-border-hover: var(--st-color-border-hover);
        --st-dialog-surface-inset: var(--st-color-steam-property-button);
        position: relative; display: flex; width: 100%; height: 100%; min-width: 0;
        color: var(--st-color-text-primary); background: var(--st-lcn-property-window);
        font-family: var(--st-lcn-font); font-size: 12px; box-sizing: border-box;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL}[hidden] { display: none !important; }

      #${LIBRARY_CUSTOM_NAME_MODAL} [data-lcn-content] { display: flex; width: 100%; height: 100%; min-width: 0; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-panel {
        display: flex; flex-direction: column; gap: 16px; width: 100%; height: 100%;
        box-sizing: border-box; padding: 16px; min-height: 0; min-width: 0;
        border: 1px solid var(--st-color-border-normal); border-radius: 8px;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-head {
        display: flex; flex: 0 0 32px; align-items: center; justify-content: space-between;
        gap: 16px; -webkit-app-region: drag;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-head h2 { margin: 0; font-size: 16px; font-weight: 700; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-window-actions { display: flex; align-items: center; gap: 8px; -webkit-app-region: no-drag; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-views {
        display: inline-flex; padding: 2px; gap: 2px; border-radius: 5px;
        background: var(--st-color-bg-input); white-space: nowrap;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} :is(.st-lcn-views, .st-lcn-reading-options) button {
        padding: 6px 12px; border: 0; border-radius: 3px; cursor: pointer;
        background: transparent; color: var(--st-color-text-secondary-alt); font: inherit; font-size: 13px;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} :is(.st-lcn-views, .st-lcn-reading-options) button[aria-pressed="true"] {
        background: var(--st-color-steam-blue-alpha-38); color: var(--st-color-text-primary); cursor: default;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} :is(.st-lcn-views, .st-lcn-reading-options, .st-lcn-field) button:not([aria-pressed="true"]):enabled:is(:hover,:focus-visible) {
        background: var(--st-color-steam-toolbar-button-bg-hover); color: var(--st-color-text-primary);
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} :is(.st-lcn-views, .st-lcn-field) button:disabled { opacity: .45; cursor: default; }
      @media (prefers-reduced-motion: no-preference) {
        #${LIBRARY_CUSTOM_NAME_MODAL} :is(.st-lcn-views, .st-lcn-reading-options, .st-lcn-field) button { transition: background-color 120ms, color 120ms; }
      }
      @media (max-width: 640px) {
        #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-head { flex-wrap: wrap; flex-basis: auto; gap: 4px; }
        #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-window-actions { margin-left: auto; gap: 4px; }
        #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-views button { padding-inline: 6px; }
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-close {
        display: inline-flex; align-items: center; justify-content: center; flex: 0 0 32px;
        width: 32px; height: 32px; padding: 0; border: 0; border-radius: 4px;
        color: var(--st-color-text-secondary); background: transparent; cursor: pointer;
        -webkit-app-region: no-drag;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-close:hover { color: var(--st-color-text-primary); background: var(--st-color-white-alpha-10); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-close svg { display: block; width: 20px; height: 20px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} [data-lcn-close] svg { width: 16px; height: 16px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} button:focus-visible {
        outline: 2px solid var(--st-color-steam-blue); outline-offset: 2px;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-body { display: flex; flex: 1; flex-direction: column; min-height: 0; min-width: 0; gap: 16px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} label { display: inline-flex; align-items: center; gap: 8px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} select, #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk input:not([type=checkbox]) {
        box-sizing: border-box; min-width: 0; height: 28px; padding: 0 8px;
        border: 1px solid var(--st-color-border-normal); border-radius: 4px;
        background: var(--st-color-bg-input); color: inherit; font: inherit;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} input[type=checkbox] { width: 14px; height: 14px; margin: 0; accent-color: var(--st-color-steam-blue); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-type-summary, #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-msg { color: var(--st-color-text-secondary-alt); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-msg { min-height: 16px; font-variant-numeric: tabular-nums; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-status-note { margin-top: 8px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-table-notice { margin: 0; color: var(--st-color-danger-soft-text); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-table-notice[hidden] { display: none; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lin-cols { flex: 0 0 32px; overflow: hidden; }
      #${LIBRARY_CUSTOM_NAME_MODAL} table {
        width: max(100%, var(--st-lin-total, 1024px)); min-width: var(--st-lin-total, 1024px);
        table-layout: fixed; border-collapse: separate; border-spacing: 0; font-size: 12px;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} th, #${LIBRARY_CUSTOM_NAME_MODAL} td {
        position: relative; box-sizing: border-box; padding: 8px; text-align: left; vertical-align: middle;
        border-bottom: 1px solid var(--st-color-white-alpha-06); overflow: hidden;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} th { height: 32px; padding-block: 0; font-weight: 700; }
      #${LIBRARY_CUSTOM_NAME_MODAL} th:first-child, #${LIBRARY_CUSTOM_NAME_MODAL} td:first-child { text-align: center; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lin-column-header { display: flex; align-items: center; gap: 8px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} [data-lin-col-sort] {
        display: flex; align-items: center; flex: 1; min-width: 0; height: 32px; padding: 0;
        border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: grab;
        touch-action: none;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} [data-lin-col-sort] span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
      #${LIBRARY_CUSTOM_NAME_MODAL} [data-lin-sort-toggle] {
        display: flex; align-items: center; justify-content: center; width: 24px; height: 24px; padding: 0;
        border: 0; border-radius: 4px; color: var(--st-color-text-secondary); background: transparent; cursor: pointer;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} [data-lin-sort-toggle] svg { display: block; width: 12px; height: 20px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} [aria-sort=ascending] [data-lin-sort-indicator=asc],
      #${LIBRARY_CUSTOM_NAME_MODAL} [aria-sort=descending] [data-lin-sort-indicator=desc] { color: var(--st-color-steam-blue); }
      #${LIBRARY_CUSTOM_NAME_MODAL} [data-lin-col-resize] { position: absolute; top: 0; right: 0; width: 8px; height: 100%; cursor: col-resize; touch-action: none; }
      #${LIBRARY_CUSTOM_NAME_MODAL} [data-lin-col-resize]:hover { background: var(--st-color-white-alpha-10); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-table-wrap { flex: 1; min-height: 0; overflow: auto; scrollbar-gutter: stable; overscroll-behavior: contain; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-data-row { height: 44px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-data-row td { padding-block: 4px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-data-row:hover td { background: var(--st-color-white-alpha-06); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-cell-text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-input { width: 100%; box-sizing: border-box; background: var(--st-color-bg-input); border-radius: 4px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-field { display: flex; gap: 4px; align-items: center; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-field input { flex: 1; min-width: 0; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-input[aria-invalid="true"] { border-color: var(--st-color-danger-soft-text); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-cell-action {
        display: grid; place-items: center; flex: 0 0 26px; height: 28px; border-radius: 4px;
        cursor: pointer; padding: 0; border: 0; background: transparent; color: var(--st-color-text-secondary);
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-cell-action svg { width: 16px; height: 16px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-cell-action[hidden] { display: none; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-readings {
        position: fixed; width: min(300px, calc(100vw - 16px)); max-height: calc(100vh - 16px);
        box-sizing: border-box; margin: 0; padding: 12px; border: 1px solid var(--st-color-border-normal);
        border-radius: 6px; background: var(--st-color-steam-property-window); color: var(--st-color-text-primary);
        font: inherit; overflow: auto; overflow-wrap: anywhere; overscroll-behavior: contain;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-readings[open] { display: grid; gap: 10px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-readings::backdrop { background: var(--st-color-black-alpha-30); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-readings output { color: var(--st-color-text-secondary); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-reading-options { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-reading-options strong { min-width: 24px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-readings footer { display: flex; gap: 8px; justify-content: end; flex-wrap: wrap; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-row-error { display: block; color: var(--st-color-danger-soft-text); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-empty { padding: 24px; text-align: center; color: var(--st-color-text-secondary-alt); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-virtual-spacer, #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-virtual-spacer td {
        height: var(--st-lcn-virtual-size, 0); min-height: 0; padding: 0; border: 0; line-height: 0;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk [hidden] { display: none; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk {
        width: min(880px, calc(100vw - 48px)); max-height: calc(100vh - 48px); box-sizing: border-box; margin: auto; padding: 16px;
        border: 1px solid var(--st-color-border-normal); border-radius: 8px;
        background: var(--st-color-steam-property-window); color: var(--st-color-text-primary); font: inherit;
      }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk[open] { display: flex; flex-direction: column; gap: 16px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk::backdrop { background: var(--st-color-black-alpha-55); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk header, #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk h3 { font-size: 16px; margin: 0; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk-tabs { display: flex; gap: 8px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} [aria-selected=true] { border-color: var(--st-color-steam-blue); }
      #${LIBRARY_CUSTOM_NAME_MODAL} [data-lcn-bulk-panel] { display: flex; flex-direction: column; min-height: 0; gap: 16px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk-params { display: flex; flex-wrap: wrap; gap: 16px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk-params label { flex-direction: column; align-items: flex-start; min-width: 128px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk-params input { width: 176px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk-columns, #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk-row { display: grid; grid-template-columns: minmax(160px, 1fr) minmax(160px, 1fr) minmax(160px, 1fr); gap: 16px; padding: 8px; box-sizing: border-box; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk-scroll { height: 320px; min-height: 80px; overflow: auto; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk-row { height: 80px; border-bottom: 1px solid var(--st-color-white-alpha-06); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk-row > span { min-width: 0; overflow: hidden; overflow-wrap: anywhere; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk-row small { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk-row input { width: 100%; }
      #${LIBRARY_CUSTOM_NAME_MODAL} [data-lcn-bulk-status] { margin: 0; min-height: 16px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lcn-bulk footer { justify-content: flex-end; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lin-column-preview { position: fixed; z-index: 10; pointer-events: none; background: var(--st-color-steam-property-button); box-shadow: var(--st-shadow-panel-menu); }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lin-column-copy { position: absolute; left: 0; width: 100%; box-sizing: border-box; padding: 8px; overflow: hidden; }
      #${LIBRARY_CUSTOM_NAME_MODAL} .st-lin-column-placeholder { opacity: .2; }
      #${LIBRARY_CUSTOM_NAME_MODAL}.st-lin-dragging, #${LIBRARY_CUSTOM_NAME_MODAL}.st-lin-resizing { user-select: none; }
      #${LIBRARY_CUSTOM_NAME_MODAL} ::-webkit-scrollbar { width: 8px; height: 8px; }
      #${LIBRARY_CUSTOM_NAME_MODAL} ::-webkit-scrollbar-thumb { background: var(--st-color-text-disabled); border-radius: 8px; }
`,
      vars: libraryCustomNameVars,
      staleText: "data-lcn-bulk-panel",
    },
    "download-surface": {
      id: "__RickyDownloadSurfaceStyle",
      css: `
      #${DOWNLOAD_SURFACE_ROOT} {
        position: fixed;
        top: 99px;
        right: 57px;
        z-index: 999999;
        height: auto;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4px;
        font-family: var(--st-sdas-font);
        color: var(--st-sdas-text);
        pointer-events: auto;
      }
      #${DOWNLOAD_SURFACE_ROOT}[hidden] {
        display: none !important;
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_ROOT} {
        position: relative;
        display: inline-flex;
        align-items: center;
        width: 28px;
        height: 28px;
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_ROOT} .st-download-toolbar-button {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        appearance: none;
        -webkit-appearance: none;
        width: 28px;
        height: 28px;
        min-width: 28px;
        padding: 6px;
        border: 0;
        border-radius: 2px;
        background: var(--st-download-toolbar-button-bg);
        color: var(--st-download-toolbar-button-color);
        box-shadow: none;
        font: inherit;
        line-height: 1;
        cursor: pointer;
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_ROOT} .st-download-toolbar-button:hover {
        border-color: var(--st-download-toolbar-button-border-hover);
        background: var(--st-download-toolbar-button-bg-hover);
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_ROOT} .st-download-toolbar-button:focus-visible {
        outline: 1px solid var(--st-download-toolbar-button-border-hover);
        outline-offset: 1px;
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_ROOT} .st-download-toolbar-icon {
        display: block;
        width: 16px;
        height: 16px;
        pointer-events: none;
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_MENU} {
        position: absolute;
        top: 32px;
        right: 0;
        z-index: 1;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 4px;
        min-width: 230px;
        max-height: calc(100vh - 99px - 32px - 8px);
        overflow: auto;
        padding: 6px;
        border: 1px solid var(--st-download-toolbar-menu-border);
        border-radius: 4px;
        background: var(--st-download-toolbar-menu-bg);
        box-shadow: var(--st-download-toolbar-menu-shadow);
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_MENU}[hidden] {
        display: none !important;
      }
      #${DOWNLOAD_TOOLBAR_MENU} > [hidden],
      #${DOWNLOAD_SHUTDOWN_STATUS}[hidden],
      #${DOWNLOAD_SHUTDOWN_STATUS} > [hidden],
      #${DOWNLOAD_TOOLBAR_MENU} .st-download-shutdown-feedback:empty {
        display: none !important;
      }
      #${DOWNLOAD_TOOLBAR_MENU} .st-download-plan {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 5px 7px;
      }
      #${DOWNLOAD_TOOLBAR_MENU} .st-download-plan:focus-within {
        outline: 1px solid var(--st-sdas-border-hover);
        outline-offset: 1px;
      }
      #${DOWNLOAD_TOOLBAR_MENU} .st-download-shutdown-feedback {
        display: block;
        padding: 5px 7px;
        font-size: var(--st-sdas-font-size);
      }
      #${DOWNLOAD_SHUTDOWN_STATUS} {
        position: fixed;
        top: 96px;
        left: 24px;
        z-index: 999998;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 4px 10px;
        max-width: min(360px, calc(100vw - 150px));
        padding: 7px 9px;
        border: 1px solid var(--st-sdas-border);
        border-radius: 4px;
        background: var(--st-sdas-toast-bg);
        color: var(--st-sdas-text);
        font: inherit;
        font-family: var(--st-sdas-font);
        font-size: var(--st-sdas-font-size);
        box-shadow: var(--st-sdas-toast-shadow);
      }
      #${DOWNLOAD_SHUTDOWN_STATUS} small {
        grid-column: 1 / -1;
        font: inherit;
      }
      #${DOWNLOAD_SHUTDOWN_STATUS} .st-download-shutdown-cancel {
        grid-column: 1 / -1;
        justify-self: start;
        padding: 3px 8px;
        border: 1px solid var(--st-sdas-border-hover);
        border-radius: 3px;
        background: var(--st-sdas-bg);
        color: var(--st-sdas-text);
        font: inherit;
        cursor: pointer;
      }
      #${DOWNLOAD_SHUTDOWN_STATUS} .st-download-shutdown-cancel:hover:not(:disabled) {
        background: var(--st-sdas-bg-hover);
      }
      #${DOWNLOAD_SHUTDOWN_STATUS} .st-download-shutdown-cancel:focus-visible {
        outline: 1px solid var(--st-sdas-border-hover);
        outline-offset: 2px;
      }
      #${DOWNLOAD_SHUTDOWN_STATUS} .st-download-shutdown-cancel:disabled {
        cursor: default;
        opacity: .65;
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_MENU} .st-download-batch-actions {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        width: 100%;
        gap: 4px;
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_MENU} .st-download-batch-actions [role="status"] {
        flex-basis: 100%;
        white-space: normal;
        overflow-wrap: anywhere;
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_MENU} .st-download-action {
        box-sizing: border-box;
        flex: 1 1 0;
        height: 28px;
        min-width: 68px;
        padding: 0 10px;
        border: 1px solid var(--st-sdas-border);
        background: var(--st-sdas-bg);
        color: var(--st-sdas-text);
        box-shadow: var(--st-sdas-shadow);
        font: inherit;
        font-size: var(--st-sdas-font-size);
        line-height: 1;
        letter-spacing: 0;
        white-space: nowrap;
        cursor: pointer;
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_MENU} .st-download-action:hover:not(:disabled) {
        border-color: var(--st-sdas-border-hover);
        background: var(--st-sdas-bg-hover);
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_MENU} .st-download-action:focus-visible {
        outline: 1px solid var(--st-sdas-border-hover);
        outline-offset: 1px;
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_MENU} .st-download-action:disabled {
        cursor: default;
        opacity: 0.5;
      }
      #${DOWNLOAD_SURFACE_ROOT} #${DOWNLOAD_TOOLBAR_MENU} .st-download-action[data-action="remove-all"]:hover:not(:disabled) {
        border-color: var(--st-sdas-danger);
        background: var(--st-download-action-danger-bg);
      }
      #${DOWNLOAD_SURFACE_TOAST} {
        position: fixed;
        top: 164px;
        right: 54px;
        z-index: 1000000;
        max-width: 360px;
        padding: var(--st-sdas-toast-pad-y) var(--st-sdas-toast-pad-x);
        border: 1px solid var(--st-sdas-toast-border);
        background: var(--st-sdas-toast-bg);
        color: var(--st-sdas-text);
        box-shadow: var(--st-sdas-toast-shadow);
        font-family: var(--st-sdas-font);
        font-size: var(--st-sdas-font-size);
        line-height: var(--st-sdas-line-height);
        opacity: 0;
        transform: translateY(-4px);
        transition: opacity 160ms ease, transform 160ms ease;
        pointer-events: none;
      }
      #${DOWNLOAD_SURFACE_TOAST}.st-download-toast-show {
        opacity: 1;
        transform: translateY(0);
      }
      #${DOWNLOAD_SURFACE_TOAST}[data-kind="warn"] {
        border-color: var(--st-sdas-warning);
      }
      #${DOWNLOAD_SURFACE_TOAST}[data-kind="error"] {
        border-color: var(--st-sdas-danger);
      }
      @media (max-width: 1250px) {
        #${DOWNLOAD_SURFACE_ROOT} {
          top: 99px;
          right: 57px;
        }
        #${DOWNLOAD_SURFACE_TOAST} {
          top: 172px;
          right: 24px;
        }
      }`,
      vars: downloadSurfaceVars,
    },
    "steam-news-translate": {
      id: "steam-buff-news-translate-style",
      css: `
      .${NEWS_TRANSLATE_BUTTON_CLASS} {
        box-sizing: border-box !important;
        width: 50px !important;
        height: 50px !important;
        min-width: 50px !important;
        min-height: 50px !important;
        appearance: none !important;
        -webkit-appearance: none !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        font: inherit !important;
        line-height: 1 !important;
        border: 1px solid var(--st-news-button-border) !important;
        border-radius: var(--st-news-button-radius) !important;
        color: var(--st-news-button-color) !important;
        background: var(--st-news-button-bg) !important;
        box-shadow: var(--st-news-button-shadow) !important;
        cursor: pointer !important;
        position: relative !important;
        isolation: isolate !important;
        text-indent: 0 !important;
        overflow: hidden !important;
        opacity: 1 !important;
        visibility: visible !important;
        pointer-events: auto !important;
        padding: var(--st-news-button-padding) !important;
        margin: 0 0 var(--st-news-button-margin-bottom) !important;
        transition: border-color var(--st-news-button-transition), background var(--st-news-button-transition), opacity var(--st-news-button-transition);
      }

      .${NEWS_TRANSLATE_BUTTON_CLASS}::before {
        content: "" !important;
        position: absolute !important;
        top: -1px !important;
        bottom: -1px !important;
        left: -72% !important;
        width: 58% !important;
        border-radius: inherit !important;
        background: linear-gradient(90deg, transparent 0%, var(--st-news-button-progress) 18%, var(--st-news-button-progress-tail) 42%, var(--st-news-button-progress-head) 50%, var(--st-news-button-progress-tail) 58%, var(--st-news-button-progress) 82%, transparent 100%) !important;
        box-shadow: 0 0 12px var(--st-news-button-progress-tail) !important;
        opacity: 0 !important;
        pointer-events: none !important;
        transform: translate3d(0, 0, 0) skewX(-16deg) !important;
        will-change: transform !important;
        z-index: 1 !important;
      }

      .${NEWS_TRANSLATE_ICON_CLASS} {
        position: relative !important;
        z-index: 2 !important;
        display: block !important;
        box-sizing: border-box !important;
        width: 32px !important;
        height: 32px !important;
        margin: 0 !important;
        padding: 0 !important;
        object-fit: contain !important;
        opacity: 0.86 !important;
        filter: var(--st-news-icon-filter) !important;
        pointer-events: none !important;
      }

      .${NEWS_TRANSLATE_BUTTON_CLASS}:hover:not(:disabled) {
        border-color: var(--st-news-button-border-hover) !important;
        background: var(--st-news-button-bg-hover) !important;
      }

      .${NEWS_TRANSLATE_BUTTON_CLASS}:hover:not(:disabled) .${NEWS_TRANSLATE_ICON_CLASS} {
        opacity: 1 !important;
        filter: var(--st-news-icon-filter-hover) !important;
      }

      .${NEWS_TRANSLATE_BUTTON_CLASS}[data-state="loading"] {
        cursor: wait !important;
        opacity: 1 !important;
        border-color: var(--st-news-button-border-hover) !important;
        transition: border-color var(--st-news-button-transition), opacity var(--st-news-button-transition), box-shadow var(--st-news-button-transition) !important;
        background-color: var(--st-news-button-loading-bg) !important;
        background-image:
          linear-gradient(90deg, transparent 0%, var(--st-news-button-progress) 34%, var(--st-news-button-progress-tail) 44%, var(--st-news-button-progress-head) 50%, var(--st-news-button-progress-tail) 56%, var(--st-news-button-progress) 66%, transparent 100%),
          linear-gradient(0deg, var(--st-news-button-loading-bg), var(--st-news-button-loading-bg)) !important;
        background-size: 220% 100%, 100% 100% !important;
        background-position: var(--st-news-button-sweep-x, 160%) 0, 0 0 !important;
        background-repeat: no-repeat !important;
        box-shadow: var(--st-news-button-loading-shadow) !important;
      }

      .${NEWS_TRANSLATE_BUTTON_CLASS}:disabled {
        cursor: wait !important;
        opacity: 1 !important;
      }

      .${NEWS_TRANSLATE_BUTTON_CLASS}[data-state="unavailable"] {
        cursor: not-allowed !important;
        opacity: 0.55 !important;
      }

      .${NEWS_TRANSLATE_BUTTON_CLASS}[data-state="loading"]::before {
        opacity: 0 !important;
        animation: none !important;
      }

      .${NEWS_TRANSLATE_BUTTON_CLASS}[data-state="loading"] .${NEWS_TRANSLATE_ICON_CLASS} {
        opacity: 0.82 !important;
      }

      .${NEWS_TRANSLATE_BUTTON_CLASS}[data-state="done"] {
        border-color: var(--st-news-button-border) !important;
        background: var(--st-news-button-bg) !important;
      }

      .${NEWS_TRANSLATE_BUTTON_CLASS}[data-state="error"] {
        border-color: var(--st-news-error-border) !important;
        background: var(--st-news-error-bg) !important;
        opacity: 1 !important;
      }

      .${NEWS_TRANSLATE_DONE_CLASS} {
        white-space: normal;
      }

      .${NEWS_TRANSLATE_BODY_CLASS} {
        white-space: pre-wrap;
      }

      .steam-buff-news-selection-action,
      .steam-buff-news-selection-tip {
        position: fixed;
        inset: auto;
        margin: 0;
        z-index: var(--st-z-index-max);
        -webkit-app-region: no-drag !important;
        box-sizing: border-box;
        pointer-events: auto;
        isolation: isolate;
      }

      .steam-buff-news-selection-action {
        width: 24px;
        height: 24px;
        padding: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid var(--st-color-border-hover, rgba(255,255,255,0.16));
        border-radius: 50%;
        color: var(--st-color-white, #fff);
        background: var(--st-color-surface-control-strong, rgba(13,20,29,0.82));
        background-color: var(--st-color-surface-control-strong, rgba(13,20,29,0.82));
        box-shadow: var(--st-shadow-panel-menu, 0 12px 30px rgba(0,0,0,0.38));
        cursor: pointer;
      }

      .steam-buff-news-selection-action:popover-open {
        display: flex;
      }

      .steam-buff-news-selection-action .${NEWS_TRANSLATE_ICON_CLASS} {
        width: 16px !important;
        height: 16px !important;
        opacity: 0.92 !important;
      }

      .steam-buff-news-selection-action[hidden] {
        display: none !important;
      }

      .steam-buff-news-selection-tip {
        max-width: min(420px, calc(100vw - 32px));
        max-height: min(260px, calc(100vh - 32px));
        overflow: auto;
        padding: 8px 10px;
        border: 1px solid var(--st-color-steam-blue-alpha-45, rgba(102,192,244,0.45));
        border-radius: 4px;
        color: var(--st-color-text-bright, #dfe8f2);
        background: var(--st-color-surface-control-strong, rgba(13,20,29,0.82));
        background-color: var(--st-color-surface-control-strong, rgba(13,20,29,0.82));
        box-shadow: var(--st-shadow-tooltip, 0 0 10px rgba(0,0,0,0.5));
        font: 12px/1.55 Arial, Helvetica, sans-serif;
        text-align: left;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        word-break: break-word;
      }

      .steam-buff-news-selection-tip:popover-open {
        display: block;
      }

      .steam-buff-news-selection-tip[hidden] {
        display: none !important;
      }

      .steam-buff-news-selection-tip[data-state="loading"] {
        color: var(--st-color-primary-soft-text, #9dd7ff);
      }

      .steam-buff-news-selection-tip[data-state="error"] {
        color: var(--st-color-danger-soft-text, #ffb8b8);
        border-color: var(--st-color-danger-soft-alpha-72, rgba(217,79,79,0.72));
      }`,
      vars: steamNewsTranslateVars,
    },
    "library-independent-name": {
      id: "__RickyLibraryIndependentNameStyle",
      css: `
      #${LIBRARY_INDEPENDENT_NAME_MODAL} {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        display: grid;
        place-items: center;
        background: var(--st-color-black-alpha-36, rgba(0,0,0,0.45));
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL}[hidden],
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL}[hidden] {
        display: none;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-dialog,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-dialog {
        position: relative;
        display: grid;
        padding: 16px;
        gap: 16px;
        border: 1px solid var(--st-color-border-normal, var(--st-color-white-alpha-08));
        border-radius: 8px;
        background: var(--st-color-steam-property-window, #171d25);
        color: var(--st-color-text-primary);
        box-shadow: 0 16px 36px var(--st-color-black-alpha-55, rgba(0,0,0,0.55));
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-dialog {
        width: min(640px, calc(100vw - 48px));
        box-sizing: border-box;
        max-height: calc(100vh - 48px);
        overflow-y: auto;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-dialog[hidden], #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc [hidden] { display: none; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-status, #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-open, #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-search, #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-tools, #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-confirm,
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc label, #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row > div {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-status { justify-content: space-between; flex-wrap: wrap; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-status .st-lin-msg { flex: 1; margin: 0; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-status .st-dlc-open { margin-left: auto; color: var(--st-color-steam-blue); }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-open small { color: var(--st-color-text-secondary-alt); font-size: 12px; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-dialog.st-lin-dlc {
        width: min(840px, calc(100vw - 32px));
        height: min(650px, calc(100vh - 32px));
        display: flex;
        flex-direction: column;
        gap: 12px;
        font-size: 13px;
        animation: st-dlc-enter var(--st-lin-motion);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc .st-lin-head h2 { flex: none; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-parent, #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row small {
        flex: 1; min-width: 0; color: var(--st-color-text-secondary-alt);
        white-space: nowrap; text-overflow: ellipsis; overflow: hidden;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-search, #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-tools, #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-confirm, #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc .st-lin-single-footer { flex-wrap: wrap; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-search > div { display: flex; gap: 4px; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc :is(input[type="text"],input[type="search"],select) {
        box-sizing: border-box; min-width: 0; height: 32px; padding: 0 8px; font: inherit;
        background: var(--st-color-bg-input); color: var(--st-color-text-primary);
        border-radius: 4px; border: 1px solid var(--st-color-border-normal);
        transition: border-color var(--st-lin-motion);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-search input { flex: 1 1 190px; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc :is(select,input):focus-visible { outline: 2px solid var(--st-color-steam-blue); }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc :is([aria-pressed="true"],[data-dlc-action="save"],[data-dlc-action="replace"]) {
        background: var(--st-color-steam-blue-alpha-38); color: var(--st-color-text-primary);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc input[type="checkbox"] { width: 15px; height: 15px; flex: none; margin: 0; accent-color: var(--st-color-steam-blue); }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc label, #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc select { cursor: pointer; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-tools { font-size: 12px; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-source { display: flex; align-items: center; gap: 8px; margin-left: auto; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-tools select { height: 28px; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-tools [data-dlc-selected], #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-count { color: var(--st-color-text-secondary-alt); }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-confirm { justify-content: end; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-viewport {
        --dlc-height: 68px;
        flex: 1 1 auto; min-height: 92px; overflow: auto; overscroll-behavior: contain; overflow-anchor: none;
        background: var(--st-color-black-alpha-12); border-radius: 4px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row {
        box-sizing: border-box; height: var(--dlc-height); display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
        align-items: center; gap: 16px; padding: 6px 12px; border-bottom: 1px solid var(--st-color-white-alpha-06);
        transition: background var(--st-lin-motion);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row:is(:hover,:focus-within) { background: var(--st-color-white-alpha-06); }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row[data-edited="true"] input[type="text"] { border-color: var(--st-color-steam-blue); }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row label span { min-width: 0; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row strong {
        display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
        overflow-wrap: anywhere; line-height: 17px; font-weight: 500;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row small { display: block; font-size: 11px; margin-top: 2px; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row em { font-style: normal; margin-left: 6px; color: var(--st-color-steam-blue); }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row > div { position: relative; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row input[type="text"] { width: 100%; padding-right: 32px; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row .st-lin-btn { position: absolute; right: 4px; border: 0; background: transparent; padding: 2px 5px; font-size: 16px; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row:has([data-dlc-repair]:not([hidden])) input[type=text] { padding-right: 90px; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row input[aria-invalid="true"] { border-color: var(--st-color-danger-border); }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc [data-lin-comparison] { max-height: 45%; overflow: auto; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-empty { display: grid; justify-items: center; gap: 12px; padding: 32px 0; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc .st-lin-single-actions { margin-left: auto; }
      @keyframes st-dlc-enter { from { opacity: 0; transform: translateX(6px); } }
      @media (max-width: 620px) {
        #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-dialog.st-lin-dlc { padding: 12px; gap: 8px; }
        #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-viewport { --dlc-height: 100px; }
        #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row { grid-template-columns: minmax(0, 1fr); gap: 2px; padding: 4px 8px; }
        #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row > div { margin-left: 23px; }
      }
      @media (prefers-reduced-motion: reduce) {
        #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-dialog.st-lin-dlc { animation: none; }
        #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-dlc-row, #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-dlc input[type="text"] { transition: none; }
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-dialog {
        isolation: isolate;
        grid-template-rows: auto auto auto minmax(0, 1fr);
        box-sizing: border-box;
        width: 100%;
        height: 100%;
        border: 0; border-radius: 0; box-shadow: none;
        gap: 12px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-head,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-head {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-head h2,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-head h2 {
        margin: 0;
        flex: 1;
        font-size: 16px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-close,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-head .st-lin-close {
        width: 32px;
        height: 32px;
        border: 0;
        border-radius: 4px;
        color: inherit;
        background: transparent;
        cursor: pointer;
        font-size: 20px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-close:hover,
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-close:focus-visible,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-head .st-lin-close:not(:disabled):hover,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-head .st-lin-close:focus-visible {
        background: var(--st-color-surface-subtle, var(--st-color-white-alpha-08));
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-head .st-lin-close {
        display: inline-flex; align-items: center; justify-content: center; flex: none; padding: 0;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-head .st-lin-close svg { display: block; width: 20px; height: 20px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-head [data-lin-close] svg { width: 16px; height: 16px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-head .st-lin-close:disabled { opacity: .5; cursor: not-allowed; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} {
        --st-lin-motion: 140ms ease-out;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-modes {
        display: inline-flex;
        gap: 2px;
        padding: 2px;
        border-radius: 5px;
        background: var(--st-color-bg-input);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} :is(.st-lin-modes, .st-lin-sources) button {
        color: var(--st-color-text-secondary-alt);
        background: transparent;
        font: inherit;
        font-size: 13px;
        cursor: pointer;
        border: 0;
        border-radius: 3px;
        padding: 6px 12px;
        transition: background var(--st-lin-motion), color var(--st-lin-motion);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-modes button[aria-pressed="true"] {
        background: var(--st-color-steam-blue-alpha-38);
        color: var(--st-color-text-primary);
        cursor: default;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} :is(.st-lin-modes, .st-lin-sources) button:enabled:is(:hover,:focus-visible),
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-btn:enabled:hover {
        background: var(--st-color-steam-toolbar-button-bg-hover);
        color: var(--st-color-text-primary);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-generate::after {
        content: "";
        display: inline-block;
        margin-inline-start: 6px;
        border: 4px solid transparent;
        border-top-color: currentColor;
        transform: translateY(2px);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-sources:not([hidden]) {
        position: absolute;
        z-index: 1;
        display: grid;
        padding: 4px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 6px;
        background: var(--st-color-steam-property-window);
        box-shadow: var(--st-shadow-panel-large);
        max-height: min(180px, 50vh);
        overflow: auto;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-sources button {
        text-align: start;
        padding: 8px 12px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-sources.st-lin-edit-menu:popover-open {
        position: fixed; inset: auto; margin: 0; width: max-content; max-width: calc(100vw - 8px);
        max-height: calc(100vh - 8px); min-width: min(220px, 90vw); color: var(--st-dialog-text-color);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-edit-menu:not(:popover-open) { display: none; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-edit-menu button {
        display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 6px 12px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-edit-menu button:disabled { opacity: .45; cursor: default; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-edit-menu kbd { font: inherit; color: var(--st-dialog-muted-color); }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-edit-menu hr { margin: 4px; border: 0; border-top: 1px solid var(--st-dialog-divider); }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-code-row {
        display: grid;
        align-items: center;
        grid-template-columns: minmax(0,1fr) auto;
        gap: 8px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-heading {
        display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-heading h2 { flex: 0 1 auto; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-heading .st-name-status svg { width: 16px; height: 16px; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-heading [data-name-status=""] { display: none; }
      ${components.css.dialog({
        variant: "standard",
        surfaceSelectors: SWITCH,
        openSurfaceSelectors: SWITCH,
        headerSelectors: `${SWITCH} header`,
        titleSelectors: `${SWITCH} h3`,
        closeSelectors: `${SWITCH} .st-lin-switch-close`,
        bodySelectors: `${SWITCH} .st-lin-switch-body`,
        footerSelectors: `${SWITCH} footer`,
      })}
      ${components.css.button(`${SWITCH} footer button`, { variant: "secondary" })}
      ${components.css.button(`${SWITCH} [data-choice="discard"]`, { variant: "danger" })}
      ${components.css.button(`${SWITCH} [data-choice="continue"]`, { variant: "primary" })}
      ${SWITCH} {
        display: flex; flex-direction: column; max-width: 100%; min-width: 0;
        box-sizing: border-box; max-height: calc(100vh - 48px);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} dialog.st-lin-switch { margin: auto; width: min(400px, 90vw); }
      ${SWITCH} h3 { font-size: 16px; font-weight: 700; }
      ${SWITCH} .st-lin-switch-body {
        display: grid; gap: 8px; overflow: auto; overflow-wrap: anywhere;
        padding: 16px; font-size: var(--st-font-size-body); line-height: 1.55;
      }
      ${SWITCH} strong { font-size: inherit; font-weight: 700; color: var(--st-color-danger); }
      ${SWITCH} footer { padding: 12px 16px; }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} [data-lin-single-sort-status]:empty,
      #${LIBRARY_INDEPENDENT_NAME_MODAL} [data-lin-single-msg]:empty { display: none; }
      @keyframes st-lin-reveal {
        from { opacity: 0; transform: translateY(-3px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @media (prefers-reduced-motion: no-preference) {
        #${LIBRARY_INDEPENDENT_NAME_MODAL} :is(.st-lin-sources, .st-lin-switch) { animation: st-lin-reveal var(--st-lin-motion); }
      }
      @media (prefers-reduced-motion: reduce) {
        #${LIBRARY_INDEPENDENT_NAME_MODAL} { --st-lin-motion: 0s; }
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-form {
        display: grid;
        grid-template-columns: 128px minmax(0, 1fr);
        align-items: center;
        gap: 16px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-form > :is(label, .st-lin-label, output),
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-official > span,
      #${LIBRARY_INDEPENDENT_NAME_MODAL} [data-lin-single-sort-status] {
        user-select: text;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-form label,
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-label {
        color: var(--st-color-text-secondary-alt);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-form output {
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-official {
        min-width: 0;
        line-height: 32px;
        overflow-wrap: anywhere;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-official-label {
        align-self: start;
        padding-top: 6px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-official-tail {
        display: inline-block;
        white-space: nowrap;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-official .st-lin-single-generate {
        display: inline-block;
        margin-inline-start: 8px;
        vertical-align: baseline;
        white-space: nowrap;
        font: inherit;
        line-height: normal;
        user-select: none;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-btn:disabled {
        cursor: default;
        opacity: .45;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-code-row > input,
      ${SWITCH} input,
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-form > input,
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-name-field > input,
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-sort-field > input,
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-aliases input {
        box-sizing: border-box;
        width: 100%;
        min-height: 32px;
        padding: 0 8px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 4px;
        background: var(--st-color-bg-input, #0e1621);
        color: inherit;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-name-field {
        min-width: 0;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-sort-field {
        display: grid;
        gap: 8px;
        min-width: 0;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-sort-field small {
        color: var(--st-color-text-muted);
        line-height: 1.5;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-sort-field button {
        justify-self: start;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} label[for="st-lin-single-name"],
      #${LIBRARY_INDEPENDENT_NAME_MODAL} label[for="st-lin-single-sort"] {
        align-self: start;
        padding-top: 6px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-reference {
        margin-top: 6px;
        font-size: 12px;
        line-height: 1.5;
        color: var(--st-color-text-secondary-alt);
        overflow-wrap: anywhere;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-reference button {
        padding: 2px 4px;
        border: 0;
        border-radius: 3px;
        background: transparent;
        color: var(--st-color-steam-blue);
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-reference button:hover {
        text-decoration: underline;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-reference button:disabled {
        opacity: .5;
        cursor: default;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-readings {
        grid-column: 2;
        min-width: 0;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-readings:empty {
        display: none;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-layer {
        position: absolute;
        inset: 0;
        z-index: 1;
        display: grid;
        place-items: center;
        box-sizing: border-box;
        padding: 24px;
        background: var(--st-color-overlay);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-layer[hidden] {
        display: none;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-dialog {
        box-sizing: border-box;
        display: grid;
        gap: 16px;
        width: min(520px, 100%);
        max-height: calc(100vh - 48px);
        min-width: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 16px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 8px;
        background: var(--st-color-steam-property-window);
        color: var(--st-color-text-primary);
        box-shadow: var(--st-shadow-panel-large);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-dialog h3 {
        flex: 1;
        margin: 0;
        font-size: 16px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-name {
        margin: 0;
        overflow-wrap: anywhere;
        color: var(--st-color-text-secondary-alt);
        font-size: 12px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-dialog .st-lin-reading-preview {
        margin-top: 0;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 8px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-groups,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-reading-groups {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 16px;
        max-height: 160px;
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-group,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-reading-group {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 8px;
        max-width: 100%;
        font-size: 12px;
        font-weight: 400;
        line-height: 1.5;
        color: var(--st-color-text-secondary-alt);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-option,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-reading-option {
        padding: 0;
        min-height: 28px;
        border: 0;
        border-radius: 0;
        appearance: none;
        font: inherit;
        color: inherit;
        background: none;
        text-decoration-line: none;
        text-decoration-thickness: 1px;
        text-underline-offset: 4px;
        cursor: pointer;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-option:hover,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-reading-option:hover {
        color: var(--st-color-primary-hover-text);
        text-decoration-line: underline;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-option[aria-pressed="true"],
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-reading-option[aria-pressed="true"] {
        color: var(--st-color-steam-blue);
        text-decoration-line: underline;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-option:focus-visible,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-reading-option:focus-visible {
        outline: 2px solid var(--st-color-steam-blue);
        outline-offset: 2px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-preview,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-reading-preview {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
        margin-top: 16px;
        font-size: 12px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-preview[hidden],
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-reading-preview[hidden] {
        display: none;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-reading-preview output,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-reading-preview output {
        padding: 8px;
        max-height: 80px;
        overflow-y: auto;
        overflow-wrap: anywhere;
        white-space: normal;
        text-overflow: clip;
        background: var(--st-color-bg-input);
        color: var(--st-color-text-primary);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-convert] { grid-column: 1 / -1; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-cell-edit { display: flex; align-items: center; min-width: 0; gap: 2px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-cell-edit input[type="text"] { flex: 1 1 auto; min-width: 0; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-cell-action {
        display: grid; place-items: center; box-sizing: border-box; width: 24px; height: 28px; flex: 0 0 24px;
        padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--st-color-text-secondary); cursor: pointer;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-cell-action svg { width: 16px; height: 16px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-cell-action:enabled:hover, #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-cell-action:focus-visible {
        color: var(--st-color-steam-blue); background: var(--st-color-surface-subtle);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-cell-action:disabled { opacity: .4; cursor: default; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-batch-readings:empty { display: none; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-pronunciation {
        position: fixed; inset: auto; margin: 0; box-sizing: border-box; width: min(300px, calc(100vw - 16px));
        max-height: min(320px, 55vh); padding: 12px; overflow: auto; overscroll-behavior: contain;
        border: 1px solid var(--st-color-border-normal); border-radius: 8px; color: var(--st-color-text-primary);
        background: var(--st-color-steam-property-window); box-shadow: var(--st-shadow-panel-large); white-space: normal;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-pronunciation .st-lin-reading-groups { gap: 4px 12px; max-height: none; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-pronunciation .st-lin-reading-option { min-height: 24px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-table .st-lin-clip,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-appid .st-lin-slot {
        line-height: 28px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-aliases {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-aliases input {
        flex: 1 1 160px;
        width: auto;
      }
      ${nameComparisonCss}
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-footer,
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-footer {
        justify-content: space-between;
        padding-top: 8px;
        border-top: 1px solid var(--st-color-white-alpha-06);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-primary {
        border-color: var(--st-color-border-primary, var(--st-color-steam-blue-alpha-38));
        background: var(--st-color-steam-blue-alpha-38, rgba(102,192,244,0.28));
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} :where(button, input):focus-visible,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} :where(button, input):focus-visible {
        outline: 2px solid var(--st-color-border-primary, var(--st-color-steam-blue-alpha-38));
        outline-offset: 2px;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-cols,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-scroll {
        scrollbar-gutter: stable;
        overflow-x: hidden;
        overflow-y: auto;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-scroll {
        min-height: 0;
        min-width: 0;
        overflow-x: auto;
        overscroll-behavior: contain;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-table {
        width: var(--st-lin-total, 1296px);
        table-layout: fixed;
        border-collapse: collapse;
        font-size: 12px;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-cols { min-width: 0; overflow: hidden; scrollbar-gutter: auto; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-scroll::-webkit-scrollbar,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-cols::-webkit-scrollbar { width: 12px; height: 12px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-scroll::-webkit-scrollbar-track { background: var(--st-color-steam-property-window); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-scroll::-webkit-scrollbar-thumb {
        min-width: 24px; min-height: 24px; border: 2px solid var(--st-color-steam-property-window);
        border-radius: 8px; background: var(--st-color-text-secondary-alt);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-scroll::-webkit-scrollbar-corner { background: var(--st-color-steam-property-window); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-table th[data-lin-col] { position: relative; padding: 0; overflow: visible; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-column-header { display: flex; align-items: center; min-height: 36px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-col-sort] {
        display: flex; align-items: center; flex: 1 1 auto; min-width: 0;
        min-height: 36px; padding: 8px; border: 0; background: none; color: inherit;
        text-align: left; font: inherit; font-weight: 600; cursor: pointer; touch-action: none;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-col-sort] > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-sort-mark] { display: flex; flex: 0 0 20px; margin-inline-end: 4px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-sort-toggle] {
        display: flex; align-items: center; justify-content: center; width: 20px; height: 28px;
        padding: 4px 5px; border: 0; border-radius: 2px; background: none;
        color: var(--st-color-text-secondary-alt); cursor: pointer;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-sort-toggle] svg { display: block; width: 10px; height: 18px; flex: none; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} th[aria-sort="ascending"] [data-lin-sort-indicator="asc"],
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} th[aria-sort="descending"] [data-lin-sort-indicator="desc"] { color: var(--st-color-primary); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-sort-toggle]:hover { background: var(--st-color-primary-surface-hover); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-sort-toggle]:focus-visible { outline: 1px solid var(--st-color-border-primary); outline-offset: 1px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-col-resize] {
        position: absolute; right: -4px; top: 0; bottom: 0; width: 8px; z-index: 3;
        cursor: col-resize; touch-action: none;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} th[data-lin-col]:last-child [data-lin-col-resize] { right: 0; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-col-resize]::after {
        content: ""; position: absolute; top: 8px; bottom: 8px; left: 3px;
        width: 1px; background: var(--st-color-border-normal);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-col-resize]:hover::after,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-col-resize]:focus-visible::after { background: var(--st-color-border-primary); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-check {
        position: sticky; left: 0; z-index: 2; background: var(--st-color-steam-property-window);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-check .st-lin-slot { align-items: center; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL}.st-lin-dragging,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL}.st-lin-resizing { user-select: none; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-column-moving { transition: transform 160ms cubic-bezier(.2,.8,.2,1); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-column-placeholder { opacity: .3; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-column-preview {
        position: fixed; z-index: 4; pointer-events: none; overflow: hidden;
        color: var(--st-color-text-primary); background: var(--st-color-steam-property-window);
        border: 1px solid var(--st-color-border-primary); box-sizing: border-box; font-size: 12px;
        box-shadow: var(--st-shadow-panel-menu); will-change: transform;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-column-copy { position: absolute; left: 0; width: 100%; box-sizing: border-box; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-column-copy:first-child { display: flex; align-items: center; padding: 8px; font-weight: 600; }
      @media (prefers-reduced-motion: reduce) {
        #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-column-moving { transition: none; }
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-table th,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-table td {
        box-sizing: border-box;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-table th {
        padding: 8px;
        border-bottom: 1px solid var(--st-color-white-alpha-06);
        text-align: left;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-table td {
        padding: 0;
        border: 0;
        vertical-align: top;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-slot {
        box-sizing: border-box;
        height: 44px;
        padding: 4px 8px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: center;
        box-shadow: inset 0 -1px 0 var(--st-color-white-alpha-06);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-slot > * {
        min-height: 0;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-clip {
        display: block;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-table input {
        width: 100%;
        height: 28px;
        min-height: 0;
        flex: 0 0 28px;
        box-sizing: border-box;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 4px;
        background: var(--st-color-bg-input, #0e1621);
        color: inherit;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-summary {
        box-sizing: border-box;
        display: flex;
        width: 100%;
        height: 28px;
        flex: 0 0 28px;
        align-items: center;
        gap: 8px;
        min-width: 0;
        padding: 0 8px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 4px;
        background: var(--st-color-bg-input);
        color: inherit;
        cursor: pointer;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-summary:hover {
        border-color: var(--st-color-border-primary);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-text {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        text-align: left;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-count {
        flex: 0 0 auto;
        color: var(--st-color-text-secondary-alt);
        font-variant-numeric: tabular-nums;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-layer {
        position: absolute;
        inset: 0;
        z-index: 1;
        box-sizing: border-box;
        display: grid;
        place-items: center;
        padding: 24px;
        background: var(--st-color-overlay);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-layer[hidden] {
        display: none;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-dialog {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
        width: min(960px, 100%);
        max-height: calc(100vh - 48px);
        padding: 16px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 8px;
        background: var(--st-color-steam-property-window);
        color: var(--st-color-text-primary);
        box-shadow: var(--st-shadow-panel-large);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-dialog h3 { flex: 1; margin: 0; font-size: 16px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-tabs {
        display: flex;
        flex: 0 0 auto;
        gap: 8px;
        overflow-x: auto;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-tabs button { white-space: nowrap; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-tabs [aria-selected="true"] {
        color: var(--st-color-steam-blue);
        border-color: var(--st-color-steam-blue);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} #st-lin-bulk-panel {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-height: 0;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-params {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
        gap: 12px;
        flex: 0 0 auto;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-params:empty { display: none; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-params label { display: grid; gap: 6px; min-width: 0; font-size: 12px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-dialog :where(input[type="text"], input[type="number"], select) {
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
        height: 32px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 4px;
        padding: 0 8px;
        background: var(--st-color-bg-input);
        color: inherit;
        font: inherit;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-dialog select:focus-visible {
        outline: 2px solid var(--st-color-steam-blue);
        outline-offset: 2px;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-original { display: flex; align-items: center; gap: 8px; font-size: 12px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-columns,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1.4fr);
        gap: 12px;
        font-size: 12px;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-columns { padding: 8px; background: var(--st-color-surface-subtle); scrollbar-gutter: stable; overflow-y: auto; flex: 0 0 auto; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-scroll {
        height: 320px;
        min-height: 80px;
        overflow-y: auto;
        scrollbar-gutter: stable;
        overscroll-behavior: contain;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-row {
        height: 80px;
        box-sizing: border-box;
        padding: 8px;
        box-shadow: inset 0 -1px 0 var(--st-color-white-alpha-06);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-row > span { min-width: 0; overflow: hidden; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-row :where(small, b, span > span) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-row small { margin-top: 6px; color: var(--st-color-text-secondary-alt); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-row[data-changed="true"] > span:last-child { color: var(--st-color-steam-blue); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-row small.st-lin-bulk-error:not(:empty) { color: var(--st-color-text-primary); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-dialog .st-lin-msg { flex: 0 0 auto; margin: 0; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-bulk-dialog .st-lin-msg:empty { display: none; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} [data-lin-conversion] { padding: 12px; font-size: 13px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-dialog {
        width: min(1300px, 100%); max-height: calc(100vh - 24px); min-height: 0; overflow: auto;
        overscroll-behavior: contain; gap: 12px;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-dialog .st-lin-head { gap: 8px; flex-wrap: wrap; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-dialog [data-convert-search] { width: min(232px, 45%); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-dialog :is(button,div,small)[hidden] { display: none; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-bar, #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-bar > :is(div:not([hidden]), label) {
        display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-bar { flex: none; justify-content: space-between; gap: 8px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-bar [data-convert-mode] { width: auto; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-dialog :is([aria-pressed="true"].st-lin-btn, [data-convert-action="confirm"]) {
        background: var(--st-color-steam-blue-alpha-38); border-color: var(--st-color-border-primary);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-dialog [role="status"] { flex: 1 1 200px; color: var(--st-color-text-secondary); overflow-wrap: anywhere; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-scroll {
        min-height: 120px; height: 412px; overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable;
        border-block: 1px solid var(--st-color-border-normal);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid {
        display: grid; grid-template-columns: 20px 1fr 1.32fr 1.4fr 1fr 1fr 1.24fr 1fr;
        align-items: start; gap: 10px; min-width: 958px; box-sizing: border-box; height: 76px; padding: 10px 6px;
        border-bottom: 1px solid var(--st-color-white-alpha-06);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid:hover { background: var(--st-color-white-alpha-06); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid > div { min-width: 0; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid[data-state="empty"] { color: var(--st-color-text-secondary-alt); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid [data-convert-pending="true"] { color: var(--st-color-danger-soft); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid:not(.st-lin-convert-head) { padding-block: 12px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-scroll::-webkit-scrollbar { width: 10px; height: 10px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-scroll::-webkit-scrollbar-thumb { background: var(--st-color-text-secondary-alt); border: 2px solid var(--st-color-steam-property-window); border-radius: 6px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid > input { margin: 7px 2px; align-self: start; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid input[type="text"] { height: 28px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid :is(b, small, [data-convert-status]), #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-head span {
        display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-weight: 400;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid b { line-height: 28px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid small { color: var(--st-color-text-secondary-alt); margin-top: 5px; font-size: 12px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid [data-convert-target], #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid[data-state="done"] [data-convert-status] { color: var(--st-color-steam-blue); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid [data-convert-status] { line-height: 22px; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid:is([data-state="invalid"], [data-state="failed"], [data-state="cleanFail"]) [data-convert-status] { color: var(--st-color-danger); }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid [data-convert-action] { height: 24px; font-size: 12px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-grid.st-lin-convert-head {
        position: sticky; z-index: 1; top: 0; align-items: center; padding-block: 0; height: 36px;
        background: var(--st-color-steam-property-window); box-shadow: inset 0 -1px 0 var(--st-color-border-normal);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-convert-head > input { align-self: center; }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-dialog {
        box-sizing: border-box;
        color-scheme: dark;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto auto minmax(64px, 1fr) auto auto auto auto;
        gap: 16px;
        min-width: 0;
        width: min(560px, 100%);
        max-height: calc(100vh - 48px);
        overflow-y: auto;
        padding: 16px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 8px;
        background: var(--st-color-steam-property-window);
        box-shadow: var(--st-shadow-panel-large);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-dialog h3 {
        flex: 1;
        margin: 0;
        font-size: 16px;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-dialog .st-lin-close {
        width: 32px;
        height: 32px;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        cursor: pointer;
        font-size: 20px;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-game,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-hint {
        margin: 0;
        overflow-wrap: anywhere;
        color: var(--st-color-text-secondary-alt);
        font-size: 12px;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-game span {
        display: block;
        margin-top: 8px;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-tags {
        display: flex;
        flex-wrap: wrap;
        align-content: start;
        align-items: start;
        gap: 8px;
        min-height: 32px;
        max-height: min(240px, 30vh);
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-tag {
        display: flex;
        align-items: stretch;
        max-width: 100%;
        border: 1px solid var(--st-color-border-primary);
        border-radius: 4px;
        background: var(--st-color-surface-subtle);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-tag button {
        min-width: 0;
        padding: 8px;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        cursor: pointer;
        overflow-wrap: anywhere;
        text-align: left;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-tag button[aria-pressed="true"],
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-tag button:hover {
        background: var(--st-color-surface-inset-hover);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-entry,
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-entry input {
        box-sizing: border-box;
        flex: 1;
        min-width: 0;
        height: 32px;
        padding: 0 8px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 4px;
        background: var(--st-color-bg-input);
        color: inherit;
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-entry input:disabled {
        color: var(--st-color-text-secondary-alt);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-actions {
        justify-content: flex-end;
        padding-top: 16px;
        border-top: 1px solid var(--st-color-white-alpha-06);
      }
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-alias-actions .st-lin-primary {
        border-color: var(--st-color-border-primary);
        background: var(--st-color-steam-blue-alpha-38);
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-chip,
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-btn {
        box-sizing: border-box;
        height: 28px;
        min-height: 0;
        max-width: 100%;
        padding: 0 8px;
        border: 1px solid var(--st-color-border-primary, var(--st-color-steam-blue-alpha-38));
        border-radius: 4px;
        color: inherit;
        background: var(--st-color-surface-subtle, var(--st-color-white-alpha-08));
        cursor: pointer;
      }
      @media (max-width: 540px) {
        #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-head { flex-wrap: wrap; }
        #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-modes { order: 1; flex-basis: 100%; }
        #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-modes button { flex: 1; }
        #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-form { grid-template-columns: min(104px, 34%) minmax(0,1fr); gap: 12px; }
        #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-single-footer { flex-wrap: wrap; }
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-chip {
        flex: 0 0 auto;
        max-width: 120px;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      #${LIBRARY_INDEPENDENT_NAME_MODAL} .st-lin-msg {
        margin: 0;
        color: var(--st-color-text-secondary-alt);
        font-size: 12px;
      }

      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} {position:relative;inset:auto;display:block;width:100%;height:100%;background:var(--st-color-steam-property-window);}
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} > .st-lin-dialog > .st-lin-head {-webkit-app-region:drag;}
      #${LIBRARY_INDEPENDENT_NAME_BATCH_MODAL} .st-lin-head button {-webkit-app-region:no-drag;}
      `,
    },
  });

  function ensureStyle(id, cssText = '', target = null) {
    return components.ensureStyle(id, cssText, target);
  }

  function removeStyle(id) {
    const style = id ? root.document?.getElementById?.(id) : null;
    if (!style) {
      return false;
    }
    style.remove();
    return true;
  }

  function featureStyleId(key) {
    return featureStyles[key]?.id || '';
  }

  function ensureFeatureStyle(key, options = {}) {
    const entry = featureStyles[key];
    if (!entry) {
      return null;
    }
    const doc = options.target?.ownerDocument || root.document;
    if (typeof entry.vars === 'function') {
      components.applyStyles(doc?.documentElement, entry.vars());
    }
    if (key === "library-custom-name" || key === "library-independent-name") {
      components.applyStyles(doc.documentElement, { "--st-name-batch-font": root.STTheme.typography.fontFamily });
      ensureStyle("__RickyNameBatchStyle", nameBatchCss, options.target || null);
    }
    const current = doc?.getElementById?.(entry.id);
    if (entry.staleText && current && !current.textContent?.includes(entry.staleText)) {
      current.remove();
    }
    return ensureStyle(entry.id, entry.css, options.target || null);
  }

  function removeFeatureStyle(key) {
    const id = featureStyleId(key);
    return id ? removeStyle(id) : false;
  }

  api.styles = Object.freeze({
    applyStyles: components.applyStyles,
    appendContent: components.appendContent,
    createStyledElement: components.createStyledElement,
    css: components.css,
    ensureStyle,
    ensureFeatureStyle,
    featureStyleId,
    removeFeatureStyle,
    removeStyle,
    templates: components.templates,
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
