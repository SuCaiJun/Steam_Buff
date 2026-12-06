/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 隔离推荐列表的加载与可信点击
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const origin = STConfig.origin(STConfig.hosts.steamLoopback);
  if (window.parent === window || location.ancestorOrigins?.[0] !== origin) return;
  const status = document.getElementById("status");
  const list = document.getElementById("items");
  const log = STLoggerFactory.createLogger("steam", "chat-recommendations");
  const pick = STAIRecommendations.fixedSample();
  let request = 0;
  let localeLoaded = "";
  let loadingLocale;
  let expires = 0;
  const post = data => window.parent.postMessage(data, origin);
  const reportSize = () => post({ type: "st-ai-recommendations-size", height: document.body.scrollHeight,
    hasItems: list.childElementCount > 0, hasStatus: !status.hidden });

  function errorMessage(error) {
    log.error("chat-recommendations-failed", "Steam 客户端推荐操作失败", { error });
    status.textContent = STAIRecommendations.unavailable(error);
    status.hidden = false;
    reportSize();
  }

  async function select(item, row) {
    row.disabled = true;
    try {
      const response = await chrome.runtime.sendMessage({ type: "AI_RECOMMENDATION_SELECT", item });
      if (response?.success !== true || typeof response.reference !== "string") {
        throw new Error(response?.error || "无法提交推荐选择");
      }
      post({ type: "st-ai-recommendations-selected", reference: response.reference });
    } catch (error) {
      errorMessage(error);
    } finally {
      row.disabled = false;
    }
  }

  async function refresh() {
    await STI18n.ready();
    const locale = STI18n.locale();
    document.documentElement.lang = STI18n.intlLocale();
    if ((localeLoaded === locale && Date.now() < expires) || loadingLocale === locale) return;
    const sequence = ++request;
    localeLoaded = "";
    loadingLocale = locale;
    status.hidden = false;
    status.textContent = STI18n.text("common_loading", "正在加载…");
    list.replaceChildren();
    reportSize();
    try {
      const result = await STAIRecommendations.load("steam-client", locale);
      if (sequence !== request) return;
      STAIRecommendations.render(list, pick(result.items, locale), select, () => post({ type: "st-ai-recommendations-dismiss" }));
      status.hidden = true;
      localeLoaded = locale;
      expires = result.expires;
      reportSize();
    } catch (error) {
      if (sequence === request) errorMessage(error);
    } finally {
      if (sequence === request) loadingLocale = undefined;
    }
  }

  STTheme.applyCssVariables(document.documentElement);
  function update() { void refresh().catch(errorMessage); }
  window.addEventListener("message", event => {
    if (event.isTrusted && event.source === window.parent && event.origin === origin &&
        event.data?.type === "st-ai-recommendations-refresh") update();
  });
  window.addEventListener(STI18n.CHANGE_EVENT, update);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !event.isComposing) {
      event.preventDefault();
      post({ type: "st-ai-recommendations-dismiss" });
    }
  });
  update();
})();
