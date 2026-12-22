/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 用户中心|设备码登录
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const log = root.STLoggerFactory.createLogger("settings", "account");

  function create(options = {}) {
    const rt = options.state;
    const api = options.api || root.STSettingsAccountApi;
    const auth = options.auth;
    const getCenter = typeof options.getCenter === "function" ? options.getCenter : () => null;
    const t = root.STI18n.text;

    function result(shadow, message) {
      rt.msg = "";
      void root.STSettingsDialogs.notice(shadow, { message });
    }

    function refresh(ctx) {
      ctx.refresh("account");
    }

    const session = root.STAccountSession;
    let flow;

    function stopPoll() {
      if (!flow) return;
      const current = flow;
      flow = null;
      current.controller.abort();
      window.clearTimeout(current.timer);
      current.stopClock?.();
      rt.device = null;
      rt.busy = false;
    }

    async function cancel() {
      if (!flow) return;
      const task = flow.task;
      stopPoll();
      await task.cancel();
    }

    function clearCopyTimer() {
      if (rt.copyTimer) {
        window.clearTimeout(rt.copyTimer);
        rt.copyTimer = 0;
      }
    }

    function schedule(current, shadow, ctx) {
      const delay = Math.min(current.device.interval * 1000, current.device.expires_at - Date.now());
      current.timer = window.setTimeout(async () => {
        if (flow !== current) return;
        try {
          if (Date.now() >= current.device.expires_at) throw new Error(session.reason("expired"));
          const value = await current.task.poll();
          if (flow !== current) return;
          if (!value) {
            schedule(current, shadow, ctx);
            return;
          }
          stopPoll();
          await auth.load(ctx);
          if (rt.scope.epoch !== value.epoch) throw new Error(session.reason("owner-changed"));
          log.info("device-login-success", "设备登录已保存", { operationId: current.operationId, version: value.version });
          rt.msg = "";
          refresh(ctx);
          await getCenter().syncCenter(shadow, ctx, { operationId: current.operationId });
        } catch (error) {
          if (flow && flow !== current) return;
          stopPoll();
          refresh(ctx);
          if (error.code === "ACCOUNT_MIGRATED") return;
          log.error("device-login-failed", "设备授权未完成", { error, operationId: current.operationId });
          result(shadow, session.reason(error.code) || error.message);
        }
      }, delay);
    }

    function showCode(current, body, open) {
      const device = current.device;
      const image = root.STQRCode.image(device.verify_url_complete, {
        size: 156, margin: 16, alt: t("settings.account.scan", "扫码授权登录"),
      });
      const status = document.createElement("strong");
      const note = document.createElement("span");
      note.setAttribute("role", "status");
      const field = (label, shown, value) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "uc-btn login-copy-field";
        button.title = label;
        button.textContent = shown;
        button.addEventListener("click", async () => {
          note.textContent = await copyText(value) ? t("settings.account.copied", "已复制")
            : t("common.copyFailedManual", "复制失败，请手动复制");
        }, { signal: current.controller.signal });
        return button;
      };
      body.replaceChildren(image, status,
        field(t("settings.account.copyAuthorizationCode", "点击复制授权码"), device.user_code, device.user_code),
        field(t("settings.account.copyAuthorizationPage", "点击复制完整授权页"), device.verify_url, device.verify_url_complete), note);
      current.stopClock = session.countdown(device, time => {
        status.textContent = t("settings.account.scan", "扫码授权登录") + " · " + time;
      });
      open.disabled = false;
    }

    async function start(shadow, ctx) {
      if (rt.busy || flow || rt.scope.logged) return;
      const operationId = root.STLoggerFactory.createOperationId();
      const current = { operationId, controller: new AbortController(),
        task: session.attempt(rt.scope, ctx.deviceName(), operationId) };
      flow = current;
      rt.busy = true;
      rt.loadError = "";
      let body, open;
      const closed = ctx.dialog(shadow, {
        native: true, signal: current.controller.signal, className: "account-device-login",
        title: t("settings.account.loginBind", "登录素材君") + " · " + session.label(rt.scope.version),
        message: t("settings.account.fetchingCode", "正在获取验证码"),
        render(element) { body = element; },
        renderFooter(footer) {
          open = footer.querySelector('[data-dialog-action="open"]');
          open.disabled = true;
        },
        actions: [{ id: "cancel", label: t("common.cancel", "取消") },
          { id: "open", label: t("settings.account.openAuthorizationPage", "打开授权页"), primary: true }],
        onAction(action) {
          if (action !== "open") return true;
          api.externalNavigation.open(current.device.verify_url_complete);
          return false;
        },
      });
      closed.then(async () => {
        if (flow !== current) return;
        await cancel();
        refresh(ctx);
      }).catch(error => {
        log.warn("device-cancel-failed", "设备申请取消未确认", { error, operationId });
        result(shadow, error.message);
      });
      log.info("device-login-start", "开始设备登录", { operationId });
      try {
        const device = await current.task.start();
        if (flow !== current) return;
        current.device = rt.device = device;
        showCode(current, body, open);
        schedule(current, shadow, ctx);
      } catch (error) {
        if (flow !== current) return;
        stopPoll();
        refresh(ctx);
        log.error("device-login-failed", "设备登录启动失败", { operationId, error });
        if (error.code === "ACCOUNT_MIGRATED") rt.loadError = session.reason(error.code);
        result(shadow, session.reason(error.code) || error.message);
      }
    }

    async function copyText(text) {
      const value = String(text || "");
      if (!value) {
        return false;
      }

      try {
        await navigator.clipboard.writeText(value);
        return true;
      } catch (error) {
        root.STLoggerFactory.reportError(error, { domain: "settings", feature: "account", event: "clipboard-copy-fallback", message: "登录代码复制降级", level: "warn" });
        const input = document.createElement("textarea");
        input.value = value;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        let ok = true;
        try {
          ok = document.execCommand("copy");
        } catch (error) {
          root.STLoggerFactory.reportError(error, { domain: "settings", feature: "account", event: "clipboard-copy-failed", message: "登录代码复制失败" });
          ok = false;
        }
        input.remove();
        return ok;
      }
    }

    function setCopyMsg(shadow, message) {
      clearCopyTimer();
      rt.copyMsg = "";
      if (message) void root.STSettingsDialogs.notice(shadow, { message });
      const note = shadow.querySelector("[data-auth-note]");
      if (note) {
        note.textContent = "";
        note.hidden = true;
      }

    }

    return Object.freeze({ start, stopPoll, cancel, clearCopyTimer, copyText, setCopyMsg });
  }

  const api = Object.freeze({ create });
  root.STSettingsAccountDeviceLogin = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
