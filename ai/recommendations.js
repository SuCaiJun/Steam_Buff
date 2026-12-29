/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 三端 AI 推荐字段与列表交互
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const surfaces = new Set(["settings-center", "steam-web", "steam-client"]);
  const placements = new Set(["hover", "welcome"]);
  const visibleCount = 5;
  const supports = (surface, placement) => surfaces.has(surface) && placements.has(placement);

  /** 校验公开推荐的固定动作，返回仅包含对应业务字段的对象。 */
  function item(value) {
    if (!value || typeof value.id !== "string" || !value.id || typeof value.label !== "string" || !value.label.trim()) {
      throw new TypeError("推荐条目的 ID 或标题无效");
    }
    const { id, label, action } = value;
    if (action === "open_url") {
      const url = new URL(value.url);
      const prefix = root.STConfig.urls.recommendationGo;
      const path = url.href.slice(prefix.length);
      if (!url.href.startsWith(prefix) || !path || /[/?#]/.test(path)) {
        throw new TypeError("推荐网页地址无效");
      }
      const target = new URL(decodeURIComponent(path));
      if (target.protocol !== "https:" || target.username || target.password || target.href.startsWith(prefix)) {
        throw new TypeError("推荐网页地址无效");
      }
      return { id, label, action, url: url.href };
    }
    if (!["send", "fill"].includes(action) || typeof value.text !== "string" || !value.text.trim()) {
      throw new TypeError("推荐动作或聊天正文无效");
    }
    return { id, label, action, text: value.text };
  }

  /** 拉取指定入口、位置及语言的发布版本。 */
  async function load(surface, locale, placement = "hover") {
    const reply = await root.chrome.runtime.sendMessage({ type: "AI_RECOMMENDATIONS_GET", surface, locale, placement });
    if (reply?.success !== true) throw Object.assign(new Error(reply?.error || "未能读取聊天推荐"), {
      code: reply?.code, status: reply?.status, requestId: reply?.requestId,
    });
    if (!Number.isFinite(reply.expires) || !Array.isArray(reply.items)) {
      throw new TypeError("推荐内容格式无效");
    }
    return { items: reply.items.map(item), expires: reply.expires };
  }

  function sample(items) {
    if (items.length <= visibleCount) return items;
    const pool = [...items];
    for (let index = 0; index < visibleCount; index++) {
      const pick = index + Math.floor(Math.random() * (pool.length - index));
      [pool[index], pool[pick]] = [pool[pick], pool[index]];
    }
    return pool.slice(0, visibleCount);
  }

  /** 悬浮卡在发布条目未变化期间固定选中的条目，显示顺序跟随发布列表。 */
  function fixedSample() {
    const choices = new Map();
    return (items, locale) => {
      if (items.length <= visibleCount) {
        choices.delete(locale);
        return items;
      }
      const ids = new Set(items.map(entry => entry.id));
      let choice = choices.get(locale);
      if (!choice || choice.ids.size !== ids.size || items.some(entry => !choice.ids.has(entry.id))) {
        choice = { ids, selected: new Set(sample(items).map(entry => entry.id)) };
        choices.set(locale, choice);
      }
      return items.filter(entry => choice.selected.has(entry.id));
    };
  }

  function unavailable(error) {
    const title = root.STI18n.text("ai_chat_recommendation_unavailable", "推荐暂不可用");
    const detail = root.STLoggerSchema.redactText(error.message);
    return detail ? title + " · " + detail : title;
  }

  /** 真实点击触发固定行为。网址交给共有导航，文字使用纯文本 DOM。 */
  function render(container, items, select, dismiss) {
    const doc = container.ownerDocument;
    const rows = items.map(entry => {
      const isLink = entry.action === "open_url";
      const row = doc.createElement(isLink ? "a" : "button");
      row.className = "recommendation-question";
      if (isLink) root.STConfig.externalNavigation.applyToLink(row, entry.url);
      else row.type = "button";
      const caption = doc.createElement("span");
      caption.className = "recommendation-label";
      caption.textContent = entry.label;
      row.append(caption);
      if (entry.action === "send" && entry.text !== entry.label) {
        const preview = doc.createElement("small");
        preview.className = "recommendation-preview";
        preview.textContent = entry.text;
        row.append(preview);
      }
      row.addEventListener("click", event => {
        if (!event.isTrusted) {
          event.preventDefault();
          return;
        }
        if (isLink) queueMicrotask(() => dismiss?.());
        else select(entry, row);
      });
      return row;
    });
    container.replaceChildren(...rows);
  }

  root.STAIRecommendations = Object.freeze({ supports, item, load, sample, fixedSample, unavailable, render });
})(globalThis);
