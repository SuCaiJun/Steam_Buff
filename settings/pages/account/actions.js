/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 用户中心|页面事件
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  function create(options = {}) {
    const rt = options.state;
    const api = options.api || root.STSettingsAccountApi;
    const auth = options.auth;
    const center = options.center;
    const deviceLogin = options.deviceLogin;
    const t = root.STI18n.text;
    const log = root.STLoggerFactory?.createLogger?.("settings", "account") || {
      warn() {},
    };

    function refresh(ctx) {
      ctx.refresh("account");
    }

    function openUrl(target) {
      // 浏览器新标签会保留设置页，设备登录轮询可继续接收成功状态。
      api.externalNavigation.open(target);
    }

    function openCat(id) {
      if (id) {
        root.STSettings?.openCat?.(id);
      }
    }

    async function openBenefits(action, shadow, ctx) {
      const benefits = root.STSettingsAccountBenefits;
      const show = action === "creator" ? benefits.showCreator : benefits.showWays;
      const { center: profile, centerBusy } = rt;
      const locale = root.STI18n.locale();
      await show(shadow, ctx);
      // 设置中心会跳过弹窗期间的页面重绘，最外层关闭后只补绘有变化的账号页
      if (profile === rt.center && centerBusy === rt.centerBusy && locale === root.STI18n.locale()) return;
      if (!shadow.querySelector(".settings-dialog-layer")) refresh(ctx);
    }

    function handleCenter(action, target, shadow, ctx) {
      if (action === "open-cat") {
        openCat(target);
        return true;
      }
      if (action === "refresh-center" || action === "retry-center") {
        if (action === "refresh-center") {
          center.clearCenterCache();
        }
        rt.centerError = "";
        center.syncCenter(shadow, ctx, { force: true }).catch((error) => {
          log.warn("account-center-sync-unhandled", "用户中心同步兜底失败", {
            source: action,
            error,
          });
          void root.STSettingsDialogs.notice(shadow, { message: error.message });
        });
        return true;
      }
      if (action === "benefit-ways" || action === "creator") {
        openBenefits(action, shadow, ctx).catch(error => {
          log.warn("account-benefits-dialog-failed", "账号权益弹窗操作失败", { action, error });
          void root.STSettingsDialogs.notice(shadow, { message: error.message });
        });
        return true;
      }
      if (action === "donate") {
        openUrl(api.urls.donate);
        return true;
      }
      if (action === "vip") {
        openUrl(rt.scope.version === "V2" ? root.STConfig.urls.buffAccount : api.urls.vip);
        return true;
      }
      if (action === "profile") {
        openUrl(rt.scope.version === "V2" ? root.STConfig.urls.buffAccount : api.urls.account);
        return true;
      }
      if (action === "view-entitlements") {
        rt.entitlementsOpen = true;
        refresh(ctx);
        return true;
      }
      if (action === "close-entitlements") {
        rt.entitlementsOpen = false;
        refresh(ctx);
        return true;
      }
      if (action === "soon") {
        ctx.dialog?.(shadow, {
          title: t("settings.account.soon.title", "功能入口待接入"),
          message: t("settings.account.soon.message", "当前功能的管理页还未接入设置面板。"),
        });
        return true;
      }
      return false;
    }

    function closeMenus(shadow, keep = null) {
      shadow.querySelectorAll(".action-menu-wrap.open").forEach((wrap) => {
        if (keep && wrap === keep) {
          return;
        }
        wrap.classList.remove("open");
        wrap.querySelector("[data-center-menu]")?.setAttribute("aria-expanded", "false");
      });
    }

    let returnListener;
    function dispose() {
      returnListener?.abort();
      returnListener = null;
    }

    // 授权管理与迁移只在站点执行。返回时重新读取概览，不信任页面参数或链接提供的迁移结果
    function visitAccount(target, shadow, ctx) {
      const bound = rt.scope;
      dispose();
      if (bound.logged) {
        returnListener = new AbortController();
        window.addEventListener("focus", () => {
          if (rt.scope.epoch !== bound.epoch) return;
          void center.syncCenter(shadow, ctx, { force: true }).catch(error => {
            log.warn("account-return-failed", "返回扩展后核验账号失败", { error });
          });
        }, { once: true, signal: returnListener.signal });
      }
      openUrl(target);
    }

    function handle(event, shadow, ctx) {
      const userCopy = event.target.closest("[data-user-copy]");
      if (userCopy) {
        deviceLogin.copyText(userCopy.dataset.userCopy || "").then((ok) => {
          deviceLogin.setCopyMsg(shadow, ok
            ? t("settings.account.userIdCopied", "用户 ID 已复制")
            : t("common.copyFailedManual", "复制失败，请手动复制"));
        });
        return true;
      }

      const menu = event.target.closest("[data-center-menu]");
      if (menu) {
        const wrap = menu.closest(".action-menu-wrap");
        const open = !wrap?.classList.contains("open");
        closeMenus(shadow, wrap);
        wrap?.classList.toggle("open", open);
        menu.setAttribute("aria-expanded", open ? "true" : "false");
        return true;
      }

      const action = event.target.closest("[data-auth-action]")?.dataset?.authAction;
      if (action === "login") {
        closeMenus(shadow);
        deviceLogin.start(shadow, ctx);
        return true;
      }
      if (action === "switch-v2") {
        void root.STSettingsPages.get("account").switchVersion(shadow, ctx, "V2");
        return true;
      }
      if (action === "register") {
        openUrl(root.STConfig.urls.grants);
        return true;
      }
      if (["current-ways", "current-rights", "current-tiers", "feature-ways"].includes(action)) {
        const bound = rt.scope;
        if (bound.version !== "V2" || !rt.center) return true;
        const original = rt.center;
        const feature = event.target.closest("[data-auth-action]").dataset.benefit;
        void root.STDeviceBenefits.show(shadow, ctx, rt, action, feature).then(selected => {
          if (bound.epoch !== rt.scope.epoch) return;
          if (original !== rt.center) {
            refresh(ctx);
            const target = feature ? shadow.querySelector('[data-benefit="' + feature + '"]')
              : shadow.querySelector('[data-auth-action="' + action + '"]');
            (target || shadow.querySelector('[data-auth-action="current-ways"]'))?.focus({ preventScroll: true });
          }
          if (selected === "buffAccount" || selected === "donate") visitAccount(root.STConfig.urls[selected], shadow, ctx);
        }).catch(error => {
          log.error("account-ways-failed", "无法打开会员权益说明", { error });
          void root.STSettingsDialogs.notice(shadow, { message: error.message });
        });
        return true;
      }
      if (["devices", "authEvents", "grants", "migration", "buffAccount", "buffUsage"].includes(action)) {
        visitAccount(root.STConfig.urls[action], shadow, ctx);
        return true;
      }
      if (action === "logout") {
        closeMenus(shadow);
        rt.entitlementsOpen = false;
        auth.logout(shadow, ctx, {
          stopPoll: deviceLogin.stopPoll,
          clearCopyTimer: deviceLogin.clearCopyTimer,
          refresh,
        });
        return true;
      }

      const centerAction = event.target.closest("[data-center-action]");
      if (centerAction) {
        const actionId = centerAction.dataset.centerAction || "";
        if (actionId === "open-cat") event.preventDefault();
        closeMenus(shadow);
        return handleCenter(actionId, centerAction.dataset.target || "", shadow, ctx);
      }
      closeMenus(shadow);
      return false;
    }

    return Object.freeze({ handle, handleCenter, closeMenus, dispose });
  }

  const api = Object.freeze({ create });
  root.STSettingsAccountActions = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
