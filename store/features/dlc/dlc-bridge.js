/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : DLC 页面通信桥接
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const api = window.STStore;
  if (!api) return;

  const REFRESH_TIMEOUT_MS = 12 * 1000;
  const CART_EVT = 'STStoreDLCCartDone';
  const CART_TIMEOUT_MS = 10 * 1000;
  const USERDATA_BASE = window.STConfig.vendors.steamStore.dynamicStoreUserdataBase;
  const log = window.STLoggerFactory.createLogger("store", "dlc-bridge");

  function logInjectFailed(scriptPath, reason, meta = {}) {
    log.error("dlc-page-script-inject-failed", "DLC 页面脚本注入失败", {
      scriptPath,
      reason,
      path: location.pathname,
      ...meta,
    });
  }

  // 进度事件只更新界面；页面脚本交回本批结果后，领取操作才结束。
  function claimBatch(freeDLCs, onProgress) {
    return new Promise((resolve, reject) => {
      const scriptPath = 'store/page/dlc-freelicense-inject.js';
      const script = document.createElement('script');
      const batchId = crypto.randomUUID();
      function cleanup() {
        document.removeEventListener('STStoreFreeDLCClaim', onEvent);
        script.remove();
      }
      function onEvent(event) {
        const detail = event.detail;
        if (detail?.batchId !== batchId) return;
        if (detail.type === 'done' || detail.type === 'error') {
          cleanup();
          resolve(detail);
        } else {
          onProgress(detail);
        }
      }
      document.addEventListener('STStoreFreeDLCClaim', onEvent);
      try {
        script.src = chrome.runtime.getURL(scriptPath);
        script.dataset.batchId = batchId;
        script.dataset.items = JSON.stringify(freeDLCs);
        script.dataset.userdataBase = USERDATA_BASE;
        script.onerror = () => {
          cleanup();
          reject(new Error('DLC 领取脚本加载失败'));
        };
        (document.head || document.documentElement).appendChild(script);
      } catch (error) {
        cleanup();
        reject(error);
      }
    });
  }

  function addToCart(subids, operationId = "") {
    return new Promise((resolve, reject) => {
      const scriptPath = 'store/page/dlc-cart-inject.js';
      const script = document.createElement('script');
      const id = `dlc_cart_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      let done = false;

      const finish = (error) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        window.removeEventListener(CART_EVT, onDone);
        script.remove();
        if (error) {
          reject(error);
        } else {
          resolve(true);
        }
      };

      const onDone = (event) => {
        const detail = event.detail || {};
        if (detail.id !== id) return;
        if (detail.ok === true) {
          finish(null);
          return;
        }
        const pageError = new Error(detail.error?.message || "Steam 购物车接口执行失败");
        if (detail.error?.name) pageError.name = String(detail.error.name);
        if (detail.error?.stack) pageError.stack = String(detail.error.stack);
        finish(pageError);
      };

      const timer = setTimeout(() => {
        finish(new Error("Steam 购物车接口响应超时"));
      }, CART_TIMEOUT_MS);

      window.addEventListener(CART_EVT, onDone);
      script.src = chrome.runtime.getURL(scriptPath);
      script.dataset.subids = JSON.stringify(subids);
      script.dataset.event = CART_EVT;
      script.dataset.id = id;
      script.onerror = () => {
        const error = new Error('DLC 购物车页面脚本加载失败');
        logInjectFailed(scriptPath, "load-error", {
          operationId,
          count: Array.isArray(subids) ? subids.length : 0,
          error,
        });
        finish(error);
      };
      try {
        (document.head || document.documentElement).appendChild(script);
      } catch (error) {
        logInjectFailed(scriptPath, "append-exception", {
          operationId,
          count: Array.isArray(subids) ? subids.length : 0,
          error,
        });
        finish(error);
      }
    });
  }

  // 回执只监听本次 script 节点，脚本加载完成不代表 Steam 已完成操作
  function runRefreshScript(scriptPath, signal) {
    return new Promise((resolve, reject) => {
      signal.throwIfAborted();
      const script = document.createElement('script');
      script.src = chrome.runtime.getURL(scriptPath);
      script.dataset.event = 'STStoreDLCRefresh';
      script.dataset.userdataBase = USERDATA_BASE;
      const timer = setTimeout(() => finish(new Error('Steam DLC 刷新超时')), REFRESH_TIMEOUT_MS);
      const cancel = () => finish(signal.reason);
      function finish(error) {
        clearTimeout(timer);
        signal.removeEventListener('abort', cancel);
        script.removeEventListener(script.dataset.event, onDone);
        script.onerror = null;
        if (error) script.dispatchEvent(new Event('STStoreDLCAbort'));
        script.remove();
        if (error) reject(error);
        else resolve(true);
      }
      function onDone({ detail }) {
        if (detail?.ok === true) return finish();
        const error = new Error(detail?.error?.message || 'Steam DLC 刷新未返回有效结果');
        if (detail?.error?.name) error.name = detail.error.name;
        if (detail?.error?.stack) error.stack = detail.error.stack;
        finish(error);
      }
      signal.addEventListener('abort', cancel);
      script.addEventListener(script.dataset.event, onDone);
      script.onerror = () => finish(new Error('DLC 刷新脚本加载失败'));
      try {
        (document.head || document.documentElement).appendChild(script);
      } catch (error) {
        finish(error);
      }
    });
  }

  function invalidateStore(signal) {
    return runRefreshScript('store/page/dlc-cache-invalidate.js', signal);
  }

  function decorateDLC(signal) {
    return runRefreshScript('store/page/dlc-dynamicstore-decorate.js', signal);
  }

  api.features.dlcBridge = Object.freeze({ claimBatch, addToCart, invalidateStore, decorateDLC });
})();
