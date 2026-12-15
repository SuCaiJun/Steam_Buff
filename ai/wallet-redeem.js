/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Project       : Steam Buff
 * @Description   : Steam 钱包充值码兑换确认页面
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const review = byId("review-code");
  const status = byId("wallet-status"), confirm = byId("wallet-confirm");
  const voucher = byId("voucher-code"), nickname = byId("wallet-nickname");
  const { button, compose } = STComponents.css;
  STComponents.ensureStyle("steam-wallet-redeem-controls", compose(
    button(".actions > *", { variant: "secondary" }),
    button(".actions > .danger", { variant: "danger" }),
  ));
  const text = (key, fallback) => STI18n.text(key, fallback);
  let port, submitted = false, finished = false;

  function showNickname(name) {
    nickname.textContent = name ?? text("common_unavailable", "暂不可用");
    nickname.removeAttribute("aria-busy");
  }

  function finish(key, fallback, links, balance) {
    if (finished) return;
    finished = true;
    if (nickname.hasAttribute("aria-busy")) showNickname(null);
    review.hidden = true;
    voucher.textContent = "";
    status.textContent = text(key, fallback);
    // 未提交时保留原余额，兑换后无法确认新金额时明确显示不可用
    if (balance !== undefined) {
      byId("wallet-before").hidden = false;
      byId("wallet-balance").textContent = balance ?? text("common_unavailable", "暂不可用");
    }
    byId("wallet-external").hidden = !links;
    port?.disconnect();
    status.focus();
  }

  function showResult(result, balance) {
    switch (result) {
      case "redeemed": finish("ai_chat_wallet_redeemed", "Steam 已确认兑换", false, balance); break;
      case "native_required": finish("ai_chat_wallet_native_required", "请在 Steam 完成地址或验证码核验", true); break;
      case "currency_unverified": finish("ai_chat_wallet_currency_unverified", "未能核对当前 Steam 账号的钱包币种", true); break;
      case "login_required": finish("ai_chat_steam_store_login_required", "请在当前 Steam 商店登录后重试。", true); break;
      case "form_unavailable": finish("ai_chat_wallet_form_unavailable", "Steam 官方兑换页未显示充值码兑换表单。", true); break;
      case "unavailable": finish("ai_chat_wallet_unavailable", "请在 Steam 官方兑换页核对当前钱包后继续", true); break;
      case "refused": finish("ai_chat_wallet_refused", "Steam 拒绝了这次兑换，请核对账号和充值码", true); break;
      case "rate_limited": finish("ai_chat_wallet_rate_limited", "Steam 限制了请求频率", true); break;
      default: finish("ai_chat_wallet_uncertain", "兑换结果待核实，请查看 Steam 账户记录", true, null);
    }
  }

  function cancel() {
    if (submitted || finished) return;
    try { port.postMessage({ type: "cancel" }); }
    finally { finish("ai_chat_wallet_cancelled", "已取消兑换", false); }
  }

  confirm.addEventListener("click", event => {
    if (!event.isTrusted || submitted || finished || review.hidden) return;
    submitted = true;
    confirm.disabled = true;
    review.hidden = true;
    voucher.textContent = "";
    status.textContent = text("ai_chat_wallet_submitting", "Steam 正在处理兑换…");
    status.focus();
    try { port.postMessage({ type: "confirm" }); }
    catch (error) {
      STLoggerFactory.createLogger("extension", "wallet-redeem").warn("wallet-port-lost", "Steam 兑换连接中断",
        { error: new Error("充值码提交连接中断", { cause: error.name }) });
      showResult("uncertain");
    }
  });
  for (const button of document.querySelectorAll("[data-cancel]")) button.addEventListener("click", cancel);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !review.hidden) {
      event.preventDefault();
      cancel();
    }
  });

  async function start() {
    await STI18n.ready();
    document.documentElement.lang = STI18n.intlLocale();
    for (const node of document.querySelectorAll("[data-text]")) node.textContent = text(node.dataset.text, node.textContent);
    document.title = byId("title").textContent;
    STConfig.externalNavigation.applyToLink(byId("wallet-native"), STConfig.vendors.steamStore.walletRedeemPage);
    STConfig.externalNavigation.applyToLink(byId("wallet-history"), STConfig.vendors.steamStore.purchaseHistory);
    port = chrome.runtime.connect({ name: "st-ai-wallet-redeem-v1" });
    port.onMessage.addListener(message => {
      if (message.type === "ready" && !finished) {
        byId("steam-id").textContent = message.steamId;
        byId("wallet-country").textContent = message.country;
        byId("wallet-currency").textContent = message.currency;
        if (message.balance) {
          byId("wallet-before").hidden = false;
          byId("wallet-balance").textContent = message.balance;
        }
        status.textContent = "";
        byId("wallet-account").hidden = false;
        voucher.textContent = message.walletCode;
        review.hidden = false;
        byId("review-title").focus();
      } else if (message.type === "nickname" && !finished) {
        showNickname(message.name);
      } else if (message.type === "cancelled") {
        finish("ai_chat_wallet_cancelled", "已取消兑换", false);
      } else if (message.type === "result") {
        showResult(message.result, message.balance);
      } else if (message.type === "error") {
        if (message.code === "STEAM_COMMERCE_CHANGED")
          finish("ai_chat_wallet_account_changed", "Steam 账号、地区、钱包币种或兑换页已变化，请重新核对。", true);
        else if (message.code === "STEAM_WALLET_READ_FAILED")
          finish("ai_chat_steam_wallet_read_failed", "Steam 钱包未返回可核对的数据。", true);
        else finish("ai_chat_wallet_expired", "兑换连接已失效，请重新打开兑换工具", true);
      }
    });
    port.onDisconnect.addListener(() => {
      if (submitted) showResult("uncertain");
      else finish("ai_chat_wallet_expired", "兑换连接已失效，请重新打开兑换工具", true);
    });
    port.postMessage({ type: "open" });
  }

  void start().catch(error => {
    STLoggerFactory.createLogger("extension", "wallet-redeem").error("wallet-window-failed", "未能打开 Steam 钱包兑换界面", { error });
    finish("ai_chat_wallet_expired", "兑换连接已失效，请重新打开兑换工具", false);
  });
})();
