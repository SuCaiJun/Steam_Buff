/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Project       : Steam Buff
 * @Description   : Steam 结账预览和原生结账入口
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";
  const store = root.STConfig.vendors.steamStore;
  const cart = root.STBackgroundCart;
  const wallet = root.STBackgroundSteamWallet;
  const { approve, readCart, sameCart, displayLine, cartLock } = root.STBackgroundSteamCommerce;
  const log = () => root.STLoggerFactory.createLogger("background", "steam-checkout");
  const fault = (code, message, extra) => Object.assign(new Error(message), { code, aiToolFailure: true, ...extra });

  async function approveRead(session, approval, signal, kind) {
    // 钱包读取成功后会显示本机确认窗口，即使完全访问也必须先由用户点开
    if (kind !== "wallet" && approval.mode !== "ask") return;
    await approve(session, approval, signal, {
      checkout: true, ...(kind === "wallet" && { checkoutAction: "openWallet" }), operations: [{ kind: "steam-read", commerceRead: kind }],
    });
  }

  function verifyCartTab(tab, tabId) {
    const url = tab?.url && new URL(tab.url);
    if (tab?.id !== tabId || tab.pendingUrl || !url || url.origin !== store.origin || !/^\/cart\/?$/.test(url.pathname))
      throw fault("STEAM_COMMERCE_CHANGED", "Steam 购物车标签页已变化，请重新打开购物车核对");
  }

  async function focusCart(session, signal) {
    const { tabId } = session.target;
    const unavailable = cause => fault("STEAM_CART_PAGE_REQUIRED", "未能切换到 Steam 购物车，请打开官方购物车后重试",
      { cartUrl: store.cartPage, cause });
    const getTab = () => chrome.tabs.get(tabId).catch(error => { throw unavailable(error); });
    const tab = await getTab();
    verifyCartTab(tab, tabId);
    if (!Number.isInteger(tab.windowId) || tab.windowId < 0) throw unavailable();
    await session.assertCurrent({ verifyAccount: true, checkoutView: true });
    signal.throwIfAborted();
    let focusedWindow;
    try {
      await chrome.tabs.update(tabId, { active: true });
      signal.throwIfAborted();
      focusedWindow = await chrome.windows.update(tab.windowId, { focused: true });
    } catch (error) {
      signal.throwIfAborted();
      throw unavailable(error);
    }
    const active = await getTab();
    verifyCartTab(active, tabId);
    if (active.active !== true || active.windowId !== tab.windowId || focusedWindow?.id !== tab.windowId ||
        focusedWindow.focused !== true || focusedWindow.state === "minimized") throw unavailable();
    await session.assertCurrent({ checkoutView: true });
    signal.throwIfAborted();
  }

  async function checkoutTool(session, handoff, signal, approval, execScript) {
    approval.bindStoreOwner?.(session.steamId);
    await approveRead(session, approval, signal, "checkout");
    const { snapshot, held } = await cartLock(session, async () => ({
      snapshot: await readCart(session, signal), held: await cart.holds(session.steamId),
    }));
    let details;
    try {
      const boundWallet = await wallet.bind(session, signal, execScript);
      details = await wallet.read(boundWallet, signal, execScript);
    } catch (error) {
      signal.throwIfAborted();
      if (error.code !== "STEAM_WALLET_READ_FAILED") throw error;
      log().warn("checkout-wallet-read-failed", "结账预览无法核对 Steam 钱包", { error });
      details = { balance: null, currency: null, code: error.code };
    }
    await session.assertCurrent({ verifyAccount: details.balance == null });
    const items = [...snapshot.lines.values()].map(displayLine);
    const preview = {
      status: "ok", source: "Steam 购物车", url: store.cartPage, checkedAt: new Date().toISOString(),
      steamAccountId: session.steamId, country: session.country, items, held,
      estimatedSubtotal: snapshot.subtotal ?? null, finalTotal: null, walletBalance: details.balance,
      walletCurrency: details.currency,
    };
    if (details.balance == null) {
      const { httpStatus } = details;
      preview.walletIssue = httpStatus >= 400 ? { code: "STEAM_WALLET_READ_HTTP", httpStatus }
        : { code: details.code ?? "STEAM_WALLET_READ_FAILED" };
    }
    if (!handoff) return preview;
    if (!items.length) return { ...preview, status: "skipped", reason: "Steam 购物车为空" };

    // 交回原生购物车，让页面处理所选商品、结算与支付。
    await approve(session, approval, signal, {
      checkout: true, checkoutAction: "openCart",
      parameters: { steamAccountId: session.steamId, country: session.country,
        estimatedSubtotal: preview.estimatedSubtotal?.formatted, walletBalance: preview.walletBalance },
      operations: [{ kind: "steam-read", commerceRead: "checkoutHandoff" }],
      items: items.map(item => ({ ...item, commerceAction: "checkout" })),
    });
    return cartLock(session, async () => {
      const latest = await readCart(session, signal);
      if (!sameCart(snapshot, latest))
        throw fault("STEAM_COMMERCE_CHANGED", "Steam 购物车或报价已变化，请重新核对后再结账");
      await approval.checkDefinition();
      await focusCart(session, signal);
      return { ...preview, status: "native_checkout", purchaseHistory: store.purchaseHistory,
        reason: "已打开 Steam 购物车，请在 Steam 核对结账商品、最终金额和支付方式后确认付款" };
    });
  }

  async function execute(tool, args, signal, approval, execScript) {
    if (!approval || !root.STAI.CHAT_APPROVAL_MODES.includes(approval.mode))
      throw fault("CHAT_TOOL_NOT_ALLOWED", "请在 AI 对话中直接调用 Steam 结账或钱包工具");
    root.STBackgroundSteamStoreTools.argumentsFor(tool, args);
    try {
      if (tool.kind === "wallet_redeem") {
        const value = approval.resolveWalletCode ? approval.resolveWalletCode(args.code) : args.code;
        const code = wallet.validateCode(value);
        if (approval.mode === "ask") await approveRead({ steamId: approval.expectedSteamId }, approval, signal, "wallet");
        const result = await wallet.withRedemptionPage(approval, signal, execScript, async session => {
          approval.bindStoreOwner?.(session.steamId);
          // 完全访问也要先由用户点开兑换窗，提交仍在窗口内单独确认
          if (approval.mode !== "ask") await approveRead(session, approval, signal, "wallet");
          return wallet.redeem(session, signal, approval, execScript, code);
        });
        approval.reportWalletResult?.(result);
        return result;
      }
      if (["checkout_preview", "wallet_checkout"].includes(tool.kind)) {
        const handoff = tool.kind === "wallet_checkout";
        return await cart.withToolCart(execScript, approval, signal, true,
          session => checkoutTool(session, handoff, signal, approval, execScript), { handoff });
      }
      throw new TypeError("Steam 结账或钱包工具未登记");
    } catch (error) {
      signal.throwIfAborted();
      // 直接关闭兑换窗口时，窗口连接会在外层聊天任务之前取消
      const walletClosed = tool.kind === "wallet_redeem" && error.name === "AbortError";
      if (error.code !== "CHAT_TOOL_DECLINED" && !walletClosed)
        log().warn("checkout-tool-failed", "Steam 结账或钱包工具执行失败", { error, phase: tool.kind });
      throw error;
    }
  }

  root.STBackgroundSteamCheckout = Object.freeze({ execute });
})(globalThis);
