/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : Steam 网页悬浮栏样式
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";
  root.STSettingsRailStyles = `
    :host {
      all: initial;
      position: fixed;
      inset: 0;
      z-index: var(--st-z-index-overlay);
      pointer-events: none;
      font-family: var(--st-font-family-base);
    }
    * { box-sizing: border-box; }
    button { font-family: inherit; }

    /* 悬浮栏宿主允许点击穿透，提示框需要显式接收点击。 */
    .st-feedback-dialog[open] { pointer-events: auto; }

        .rail {
          position: fixed;
          right: 0;
          top: 50%;
          display: flex;
          flex-direction: column;
          gap: 8px;
          align-items: flex-end;
          pointer-events: auto;
          touch-action: none;
          user-select: none;
        }

        .rail.left {
          align-items: flex-start;
        }

        .rail.dragging {
          cursor: grabbing;
        }

        .rail.dragging .item {
          justify-content: center;
          width: 36px;
        }

        .item {
          position: relative;
          display: flex;
        }

        .round {
          width: 42px;
          height: 36px;
          border: 1px solid var(--st-color-border-hover, var(--st-color-white-alpha-10));
          border-right: 0;
          border-radius: 18px 0 0 18px;
          padding: 0 8px 0 6px;
          display: flex;
          align-items: center;
          justify-content: flex-start;
          background: var(--st-color-surface-control, var(--st-color-surface-control));
          box-shadow: var(--st-shadow-control, 0 4px 14px var(--st-color-black-alpha-32));
          opacity: .7;
          cursor: pointer;
          pointer-events: auto;
          transition: background-color var(--st-motion-fast, .16s ease), border-color var(--st-motion-fast, .16s ease), opacity var(--st-motion-fast, .16s ease);
        }

        .rail.left .round {
          border-right: 1px solid var(--st-color-border-hover, var(--st-color-white-alpha-10));
          border-left: 0;
          border-radius: 0 18px 18px 0;
          padding: 0 6px 0 8px;
          justify-content: flex-end;
        }

        .rail.dragging .round,
        .rail.left.dragging .round {
          width: 36px;
          height: 36px;
          border: 1px solid var(--st-color-border-hover, var(--st-color-white-alpha-10));
          border-radius: 18px;
          padding: 0;
          justify-content: center;
        }

        .top,
        .page-translate,
        .comment-filter {
          width: 28px;
          height: 28px;
          margin-right: 8px;
          border: 1px solid var(--st-color-border-hover, var(--st-color-white-alpha-14));
          border-radius: 50%;
          padding: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--st-color-surface-control-strong, var(--st-color-surface-control-strong));
          box-shadow: var(--st-shadow-control, 0 4px 14px var(--st-color-black-alpha-32));
          cursor: pointer;
          pointer-events: auto;
          transition: background-color var(--st-motion-fast, .16s ease), border-color var(--st-motion-fast, .16s ease), transform var(--st-motion-fast, .16s ease);
        }

        .comment-filter {
          position: relative;
        }

        .rail.left .top,
        .rail.left .page-translate,
        .rail.left .comment-filter {
          margin-right: 0;
          margin-left: 8px;
        }

        .rail.dragging .top,
        .rail.dragging .page-translate,
        .rail.dragging .comment-filter {
          margin-right: 0;
          margin-left: 0;
        }

        .top[hidden],
        .page-translate-slot[hidden],
        .comment-filter[hidden] {
          display: none;
        }

        .content {
          position: relative;
          display: block;
          width: 30px;
          height: 30px;
        }

        .top .content,
        .page-translate .content {
          width: 24px;
          height: 24px;
        }

        .comment-filter .content {
          width: 18px;
          height: 18px;
        }

        .round:hover,
        .round[aria-expanded="true"] {
          opacity: 1;
          background: var(--st-color-surface-control-hover, var(--st-color-surface-control-hover));
          border-color: var(--st-color-border-primary-strong, var(--st-color-steam-blue-alpha-55));
        }

        .top:hover,
        .page-translate:hover,
        .comment-filter:hover {
          background: var(--st-color-surface-control-hover, var(--st-color-surface-control-hover));
          border-color: var(--st-color-border-primary-strong, var(--st-color-steam-blue-alpha-55));
          transform: translateX(-1px);
        }

        .round:focus-visible,
        .page-translate:focus-visible,
        .comment-filter:focus-visible,
        .top:focus-visible,
        .switch:focus-visible,
        .setting-mode-option:focus-within,
        .dialog-btn:focus-visible {
          outline: 2px solid var(--st-color-steam-blue, var(--st-color-steam-blue));
          outline-offset: 2px;
        }

        .round img {
          width: 30px;
          height: 30px;
          display: block;
          object-fit: contain;
          border-radius: 50%;
          transform: translateX(-2px);
          pointer-events: none;
        }

        .rail.dragging .round img {
          transform: none;
        }

        .top img,
        .page-translate img {
          width: 24px;
          height: 24px;
          display: block;
          object-fit: contain;
          border-radius: 50%;
          pointer-events: none;
        }

        .page-translate:disabled {
          cursor: progress;
          opacity: .55;
        }

        .page-translate-status {
          position: absolute;
          right: 44px;
          top: 0;
          width: max-content;
          max-width: min(320px, calc(100vw - 64px));
          padding: 8px 16px;
          border: 1px solid var(--st-color-border-hover);
          border-radius: 8px;
          color: var(--st-color-text-bright);
          background: var(--st-color-surface-control-strong);
          box-shadow: var(--st-shadow-tooltip);
          font: 12px/1.5 Arial, sans-serif;
          overflow-wrap: anywhere;
          pointer-events: none;
        }

        .page-translate-status[hidden] { display: none; }
        .page-translate-status[data-state="error"] { color: var(--st-color-danger-soft-text); }
        .rail.left .page-translate-status { left: 44px; right: auto; }

        .comment-filter img {
          width: 18px;
          height: 18px;
          display: block;
          object-fit: contain;
          pointer-events: none;
          filter: invert(84%) sepia(18%) saturate(758%) hue-rotate(170deg) brightness(105%) contrast(91%);
        }

        .comment-filter-count {
          position: absolute;
          top: -7px;
          right: -7px;
          min-width: 16px;
          height: 16px;
          border: 1px solid var(--st-color-border-primary, var(--st-color-steam-blue-alpha-38));
          border-radius: 8px;
          padding: 0 4px;
          color: var(--st-color-badge-blue-text, var(--st-color-badge-blue-text));
          background: var(--st-color-badge-blue-bg, var(--st-color-badge-blue-bg));
          box-shadow: var(--st-shadow-control-badge, 0 2px 8px var(--st-color-black-alpha-34));
          font-size: var(--st-font-size-tiny, 10px);
          font-weight: var(--st-font-weight-semibold, 600);
          line-height: 14px;
          text-align: center;
        }

        .comment-filter-count[hidden] {
          display: none;
        }


  `;
})(globalThis);
