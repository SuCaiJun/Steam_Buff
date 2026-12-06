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

  const FALLBACKS = Object.freeze({
    "settings-center": {
      ai_chat_suggest_settings_names: "怎么设置游戏的自定义名称？",
      ai_chat_suggest_settings_ai: "怎么配置 AI 服务？",
      ai_chat_suggest_settings_backup: "怎么备份设置？",
    },
    "steam-web": root.STConfig.aiChatSuggestions,
    "steam-client": {
      ai_chat_suggest_client_family: "怎么查看家庭库的游戏副本？",
      ai_chat_suggest_client_achievements: "怎么查看游戏的成就进度？",
      ai_chat_suggest_client_collections: "怎么把游戏加入收藏分组？",
    },
  });
  const t = (key, fallback) => root.STI18n.text(key, fallback);
  const supports = surface => Object.hasOwn(FALLBACKS, surface);

  /** 校验公开推荐的固定动作，返回仅包含对应业务字段的对象。 */
  function item(value) {
    if (!value || typeof value.id !== "string" || !value.id || typeof value.label !== "string" || !value.label.trim()) {
      throw new TypeError("推荐条目的 ID 或标题无效");
    }
    const { id, label, action } = value;
    if (action === "open_url") {
      const url = new URL(value.url);
      if (url.protocol !== "https:" || url.origin !== new URL(root.STConfig.site("/")).origin || url.username || url.password) {
        throw new TypeError("推荐网页地址无效");
      }
      return { id, label, action, url: url.href };
    }
    if (!["send", "fill"].includes(action) || typeof value.text !== "string" || !value.text.trim()) {
      throw new TypeError("推荐动作或聊天正文无效");
    }
    return { id, label, action, text: value.text };
  }

  function localItems(surface, locale) {
    const translate = root.STI18n.forLocale(locale);
    return Object.entries(FALLBACKS[surface]).map(([id, fallback]) => {
      const label = translate(id, fallback);
      return { id, action: "send", label, text: label };
    });
  }

  /** 拉取当前入口语言的发布版本。仅在服务明确不可用时使用该入口的本地文案。 */
  async function load(surface, locale) {
    const reply = await root.chrome.runtime.sendMessage({ type: "AI_RECOMMENDATIONS_GET", surface, locale });
    if (reply?.success !== true) throw new Error(reply?.error || "未能读取聊天推荐");
    if (!Number.isFinite(reply.expires) || (reply.local !== true && !Array.isArray(reply.items))) {
      throw new TypeError("推荐内容格式无效");
    }
    const items = reply.local === true ? localItems(surface, locale) : reply.items.map(item);
    return { items, expires: reply.expires };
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
      const hint = doc.createElement("small");
      hint.className = "recommendation-action";
      hint.textContent = entry.action === "fill" ? t("ai_chat_recommendation_fill", "填入输入框")
        : isLink ? t("ai_chat_recommendation_open", "打开网页")
          : t("ai_chat_recommendation_send", "直接发送");
      hint.setAttribute("aria-hidden", "true");
      row.title = hint.textContent;
      row.append(hint);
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

  root.STAIRecommendations = Object.freeze({ supports, item, load, render });
})(globalThis);
