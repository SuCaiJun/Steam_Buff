/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 结算页购物车选择处理
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const t = (key, fallback, params) => globalThis.STI18n?.text?.(key, fallback, params) ?? fallback;

  const cart = globalThis.STCartRestore;
  const ENABLE_KEY = "st.settings.cart-select.enabled";
  const SCHEDULER_TASK = "cart-select-checkout-restore";
  const RESTORE_RETRY_MS = 2500;
  const RESTORE_MAX_TRIES = 12;
  const MATCH = globalThis.STConfig?.matchers;
  const log = window.STLoggerFactory.createLogger("store", "cart-select-checkout");
  const seenLogs = new Set();

  function logOnce(key, level, event, message, meta = {}) {
    if (seenLogs.has(key)) return;
    seenLogs.add(key);
    const method = log[level] || log.info;
    method(event, message, meta);
  }

  function visible(el) {
    return !!(el?.offsetWidth || el?.offsetHeight || el?.getClientRects?.().length);
  }

  function returnButton() {
    for (const el of document.querySelectorAll("a, button")) {
      if (/返回商店|继续购物|Return to Store|Continue Shopping/i.test(el.textContent) && visible(el)) return el;
    }
  }

  // 收据路径不读正文。原地结算的成功和失败页共用返回入口，找到它后才检查已有的结果文案
  function resultPage() {
    if (/receipt|thank|complete/i.test(location.pathname)) return true;
    const text = document.body.innerText;
    return /您的购物收据|确认代码|Your\s+receipt|Confirmation\s+code/i.test(text)
      || (/安装您的新内容/.test(text) && /库中找到新内容/.test(text))
      || (/Install\s+your\s+new\s+content/i.test(text) && /library/i.test(text))
      || /购买尚未完成|请稍候几分钟，然后重试|反复遇到此错误|purchase\s+has\s+not\s+been\s+completed|try\s+again\s+in\s+a\s+few\s+minutes/i.test(text);
  }

  // 只有同一账号确有待恢复批次、页面尚未就绪时才返回账号，其他情况终止检查
  async function check(previous) {
    const settings = await chrome.storage.local.get([ENABLE_KEY]);
    if (settings[ENABLE_KEY] === false) {
      logOnce("disabled", "info", "checkout-cart-restore-skipped", "结算页购物车恢复因设置关闭而跳过", { reason: "disabled" });
      return;
    }
    if (settings[ENABLE_KEY] !== undefined && settings[ENABLE_KEY] !== true) throw new TypeError(ENABLE_KEY);
    const account = cart.pageAccount(document);
    if (!account || (previous && previous !== account)) return;
    const stored = await chrome.storage.local.get(cart.KEY);
    if (cart.pageAccount(document) !== account) return;
    if (!cart.records(stored[cart.KEY]).some(batch => batch.accountSteamId === account)) {
      logOnce("empty", "info", "checkout-cart-restore-skipped", "结算页没有暂存购物车数据", { reason: "empty" });
      return;
    }
    const back = returnButton();
    if (!back || !resultPage()) {
      logOnce("not-result-page", "info", "checkout-cart-restore-skipped", "结算页未进入支付结果页，暂不显示恢复入口", { reason: "not-result-page" });
      return account;
    }
    window.STStore.styles.ensureFeatureStyle("cart-select-checkout");
    const btn = document.createElement("a");
    btn.href = new URL("/cart/", globalThis.STConfig.vendors.steamStore.origin).href;
    btn.id = "st_cart_restore_checkout";
    btn.className = "btnv6_blue_hoverfade btn_medium";
    const label = document.createElement("span");
    label.textContent = t("store_cartCheckout_restoreButton", "返回购物车恢复");
    btn.appendChild(label);
    back.insertAdjacentElement("afterend", btn);
  }

  function failed(error) {
    globalThis.STErrorBoundary.capture(error, { domain: "store", feature: "cart", event: "checkout-cart-restore-failed",
      message: "检查结算页购物车恢复入口失败", phase: "checkout" });
    return window.STFeedback.show(document.body, {
      title: t("common.failed", "操作失败"),
      message: t("store_cartCheckout_checkFailed", "无法检查暂存数据，请返回购物车确认。"),
    });
  }

  async function start() {
    if (!MATCH.isSteamCheckoutHost(location.hostname)) return;
    const account = await check();
    if (!account) return;
    let tries = 0;
    let busy = false;
    // 按调度次数计算原有等待窗口，存储读取未完成时不并发投递
    globalThis.STScheduler.register(SCHEDULER_TASK, () => {
      if (++tries >= RESTORE_MAX_TRIES) globalThis.STScheduler.unregister(SCHEDULER_TASK);
      if (busy) return;
      busy = true;
      check(account).then(waiting => {
        busy = false;
        if (!waiting && tries < RESTORE_MAX_TRIES) globalThis.STScheduler.unregister(SCHEDULER_TASK);
      }, error => {
        if (tries < RESTORE_MAX_TRIES) globalThis.STScheduler.unregister(SCHEDULER_TASK);
        return failed(error);
      });
    }, null, { intervalMs: RESTORE_RETRY_MS });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => start().catch(failed), { once: true });
  } else {
    start().catch(failed);
  }
})();
