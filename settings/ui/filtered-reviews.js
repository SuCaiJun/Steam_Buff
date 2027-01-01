/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 网页内已过滤评论列表
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";
  const uiText = (key, label, args) => root.STI18n.text(key, label, args);
  const css = root.STComponents.css;
  const styles = css.button(".filtered-review-close", { variant: "secondary" }) + `
        dialog.filtered-review-dialog {
          width: min(680px, calc(100% - 32px));
          max-height: min(640px, calc(100% - 40px));
          flex-direction: column;
          margin: auto;
          padding: 0;
          overflow: hidden;
          color: var(--st-dialog-text-color);
          background: var(--st-dialog-surface);
          border: 1px solid var(--st-dialog-border);
          border-radius: var(--st-dialog-radius);
          box-shadow: var(--st-dialog-panel-shadow);
        }
        dialog.filtered-review-dialog[open] { display: flex; pointer-events: auto; }
        dialog.filtered-review-dialog::backdrop { background: var(--st-color-overlay-soft); }
        .filtered-review-title { margin: 0; font-size: 16px; color: var(--st-dialog-title-color); }
        .filtered-review-list { flex: 1; min-height: 0; overscroll-behavior: contain; }
        .filtered-review-more:focus-visible { outline: 2px solid var(--st-color-steam-blue); }

        .filtered-review-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          border-bottom: 1px solid var(--st-color-white-alpha-05);
          padding: 16px 18px;
          background: var(--st-color-white-alpha-015);
        }

        .filtered-review-subtitle {
          margin-top: 4px;
          color: var(--st-color-text-muted);
          font-size: 12px;
          line-height: 1.4;
        }

        .filtered-review-list {
          min-height: 120px;
          overflow: auto;
          scrollbar-color: var(--st-color-white-alpha-12) transparent;
        }

        .filtered-review-row {
          border-bottom: 1px solid var(--st-color-white-alpha-035);
          padding: 14px 18px;
          background: var(--st-color-white-alpha-01);
        }

        .filtered-review-row:last-child {
          border-bottom: none;
        }

        .filtered-review-main {
          min-width: 0;
        }

        .filtered-review-meta {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 7px;
        }

        .filtered-review-user {
          color: var(--st-color-text-primary);
          font-size: 13px;
          font-weight: 600;
          line-height: 1.35;
        }

        .filtered-review-reason,
        .filtered-review-time {
          min-height: 18px;
          border-radius: 3px;
          padding: 1px 6px;
          display: inline-flex;
          align-items: center;
          color: var(--st-color-steam-blue);
          background: var(--st-color-primary-alpha-10);
          font-size: 10px;
          line-height: 1.4;
        }

        .filtered-review-time {
          color: var(--st-color-text-muted-alt);
          background: var(--st-color-white-alpha-06);
        }

        .filtered-review-text {
          margin: 0;
          color: var(--st-color-text-secondary);
          font: inherit;
          font-size: 12px;
          line-height: 1.5;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .filtered-review-row.collapsed .filtered-review-text {
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
          overflow: hidden;
        }

        .filtered-review-row.collapsed .filtered-review-main {
          position: relative;
          padding-bottom: 2px;
        }

        .filtered-review-more {
          position: absolute;
          right: 0;
          bottom: 0;
          border: 0;
          margin: 0;
          padding: 0 0 0 18px;
          color: var(--st-color-steam-blue);
          background: linear-gradient(90deg, var(--st-color-bg-input-focus-transparent), var(--st-color-bg-input-focus-alt) 34%);
          font-size: 12px;
          line-height: 1.5;
          cursor: pointer;
        }

        .filtered-review-row.expanded .filtered-review-main {
          position: relative;
          padding-bottom: 22px;
        }

        .filtered-review-row.expanded .filtered-review-more {
          padding-left: 0;
          background: transparent;
        }

        .filtered-review-more:hover {
          color: var(--st-color-primary-muted-text);
        }

        .filtered-review-empty {
          padding: 34px 18px;
          color: var(--st-color-text-muted);
          font-size: 13px;
          text-align: center;
        }
  `;

  function reviewReasonBadge(item) {
    const value = item.value == null ? "" : ` ${item.value}`;
    return `${item.reasonText || uiText("settings.reviewFilter.rule.matched", "规则命中")}${value}`;
  }

  function reviewPreview(text, fallbackText) {
    const value = String(text || "").trim();
    return value || fallbackText || uiText("settings.reviewFilter.noReviewContent", "无评论内容");
  }

  function reviewPreviewParts(text, fallbackText) {
    const full = reviewPreview(text, fallbackText);
    const lines = full.replace(/\r\n?/g, "\n").split("\n");
    const linePreview = lines.length > 2 ? lines.slice(0, 2).join("\n") : full;
    return {
      full,
      text: linePreview,
      more: lines.length > 2 || full.length > 96,
    };
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function row(item) {
    const body = reviewPreviewParts(item.reviewText, item.authorText);
    const article = el("article", "filtered-review-row" + (body.more ? " collapsed" : ""));
    const main = el("div", "filtered-review-main");
    const meta = el("div", "filtered-review-meta");
    meta.append(
      el("span", "filtered-review-user", item.nickname || uiText("common.unknownUser", "未知用户")),
      el("span", "filtered-review-reason", reviewReasonBadge(item)),
      el("span", "filtered-review-time", item.playtimeText || ""),
    );
    const text = el("pre", "filtered-review-text", body.text);
    main.append(meta, text);
    if (body.more) {
      const more = el("button", "filtered-review-more", uiText("common.more", "更多"));
      more.type = "button";
      more.setAttribute("aria-expanded", "false");
      more.addEventListener("click", () => {
        const expanded = article.classList.toggle("expanded");
        article.classList.toggle("collapsed", !expanded);
        text.textContent = expanded ? body.full : body.text;
        more.textContent = expanded ? uiText("common.collapse", "收起") : uiText("common.more", "更多");
        more.setAttribute("aria-expanded", String(expanded));
      });
      main.append(more);
    }
    article.append(main);
    return article;
  }

  /** 使用商店当前文档的过滤快照，在该文档内显示完整列表 */
  function create(shadow) {
    let layer;
    let count;
    let list;

    function update(items) {
      if (!layer?.open) return;
      count.textContent = String(items.length);
      const fragment = document.createDocumentFragment();
      if (items.length) for (const item of items) fragment.append(row(item));
      else fragment.append(el("div", "filtered-review-empty", uiText("settings.reviewFilter.filtered.empty", "当前页面暂无被过滤的评论")));
      list.replaceChildren(fragment);
    }

    function open(items, trigger) {
      if (layer?.open) return;
      layer = el("dialog", "filtered-review-dialog");
      const style = el("style", "", styles);
      const heading = el("div", "filtered-review-head");
      const copy = el("div", "");
      const title = el("h2", "filtered-review-title", uiText("settings.reviewFilter.filtered.title", "已过滤评论"));
      title.id = "st-filtered-review-title";
      layer.setAttribute("aria-labelledby", title.id);
      const note = el("div", "filtered-review-subtitle");
      count = el("span", "filtered-review-count");
      note.append(uiText("settings.reviewFilter.filtered.hiddenPrefix", "当前页面已隐藏") + " ", count,
        " " + uiText("settings.reviewFilter.filtered.countSuffix", "条评论"));
      copy.append(title, note);
      const close = el("button", "filtered-review-close", uiText("common.close", "关闭"));
      close.type = "button";
      close.autofocus = true;
      close.addEventListener("click", () => layer.close());
      list = el("div", "filtered-review-list");
      heading.append(copy, close);
      layer.append(style, heading, list);
      shadow.append(layer);
      layer.addEventListener("close", () => {
        dispose();
        if (trigger.isConnected && !trigger.hidden) trigger.focus({ preventScroll: true });
      }, { once: true });
      try {
        layer.showModal();
        update(items);
        root.STStore?.gamepad?.bindForm(layer, layer, list);
      } catch (error) {
        dispose();
        throw error;
      }
    }

    function dispose() {
      layer?.remove();
      layer = count = list = undefined;
    }

    return { open, update, dispose };
  }

  root.STFilteredReviews = Object.freeze({ create, reviewPreviewParts });
})(globalThis);
