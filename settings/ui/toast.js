/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|保存提示
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const openPanels = new WeakMap();
  const timeouts = new WeakMap();

  function text(key, fallback) {
    return globalThis.STI18n.text(key, fallback);
  }

  function capture(shadow) {
    const overlay = shadow?.querySelector(".overlay");
    if (!overlay) return;
    let scope = openPanels.get(overlay);
    if (!scope) {
      scope = new AbortController();
      openPanels.set(overlay, scope);
    }
    return scope.signal;
  }

  function dismiss(overlay) {
    openPanels.get(overlay)?.abort();
    openPanels.delete(overlay);
    for (const status of overlay.querySelectorAll("[data-settings-inline-result]")) setStatus(status);
  }

  function isCurrent(node, signal) {
    return !!node?.isConnected && !signal?.aborted && !node.closest(".overlay[hidden], .overlay:not(.open)");
  }

  function setStatus(node, message = "", tone = "", signal) {
    if (!isCurrent(node, signal)) return;
    if (timeouts.has(node)) {
      clearTimeout(timeouts.get(node));
      timeouts.delete(node);
    }
    if (node.textContent !== message) node.textContent = message;
    node.toggleAttribute("data-settings-inline-result", Boolean(message));
    if (tone) node.dataset.tone = tone;
    else node.removeAttribute("data-tone");
    if (message && node.classList.contains("is-brief")) {
      timeouts.set(node, setTimeout(() => setStatus(node), 3000));
    }
  }

  function restoreFocus(node, signal) {
    if (isCurrent(node, signal) && !node.getRootNode().activeElement) node.focus({ preventScroll: true });
  }

  function savePrompt(status, signal) {
    setStatus(status, text("common.saved", "设置已保存。"), "success", signal);
  }

  const api = Object.freeze({ capture, dismiss, isCurrent, restoreFocus, savePrompt, setStatus });
  globalThis.STSettingsToast = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
