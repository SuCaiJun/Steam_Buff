/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|用户中心入口
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const root = globalThis;
  const pages = root.STSettingsPages;
  if (!pages?.register) {
    return;
  }
  if (typeof root.STLoggerFactory?.createLogger !== "function") {
    throw new Error("账号页面缺少日志依赖，请先加载 shared/logger-factory.js");
  }
  const log = root.STLoggerFactory.createLogger("settings", "account");

  const rt = root.STSettingsAccountState.create();
  const api = root.STSettingsAccountApi;
  let auth = null;
  const center = root.STSettingsAccountCenter.create({
    state: rt,
    api,
    getAuth: () => auth,
  });
  auth = root.STSettingsAccountAuth.create({ state: rt, api, center });
  center.setAuth?.(auth);
  const deviceLogin = root.STSettingsAccountDeviceLogin.create({
    state: rt,
    api,
    auth,
    getCenter: () => center,
  });
  const view = root.STSettingsAccountView.create({ state: rt, api, center, deviceLogin });
  const actions = root.STSettingsAccountActions.create({
    state: rt,
    api,
    auth,
    center,
    deviceLogin,
  });

  async function syncCloudCard() {
    if (typeof root.STSettingsCloudUi?.preload !== "function") {
      return;
    }
    try {
      await root.STSettingsCloudUi.preload(rt.auth);
    } catch (error) {
      log.warn("settings-cloud-login-preload-failed", "打开设置时预读云同步登录态失败", { error });
    }
  }

  async function load(ctx) {
    await auth.load(ctx);
    await syncCloudCard();
  }

  let systemAccountStarted = false;
  async function systemAccount(shadow, ctx) {
    const id = new URLSearchParams(root.location.search).get("systemAccount");
    if (!id || systemAccountStarted) return;
    systemAccountStarted = true;
    const request = async (action, result) => {
      const reply = await root.STMessageBus.request({ type: "SYSTEM_SETTINGS_ACCOUNT", id, action, result }, { expectSuccess: true });
      return reply.value;
    };
    const { action, expectedAccount } = await request("read");
    const { userId, auth: currentAuth } = await ctx.storage.getAuthIdentity({ strict: true });
    if (expectedAccount.userId !== userId || expectedAccount.session !== await root.STAuthSession.fingerprint(currentAuth)) {
      await request("done", "session-changed");
      return;
    }
    if (action === "profile") {
      await root.chrome.tabs.create({ url: api.urls.account, active: true });
      await request("done", "ok");
      return;
    }
    if (action === "logout") {
      const result = await auth.logout(shadow, ctx, { stopPoll: deviceLogin.stopPoll, clearCopyTimer: deviceLogin.clearCopyTimer,
        expectedAccount, refresh: () => ctx.refresh("account") });
      const current = await ctx.storage.getAuthIdentity({ strict: true });
      await request("done", root.STAuthSession.authKey(current.auth) || result === false ? "error"
        : result?.remoteLogoutSucceeded === false ? "local-only" : "ok");
      return;
    }
    if (action !== "login") throw new TypeError("账号操作无效");
    await deviceLogin.start(shadow, ctx);
    // 验证码留给账号页原有的登录生命周期。对话只确认授权步骤已打开。
    await request("done", rt.device ? "opened" : "error");
  }

  async function onOpen(shadow, ctx) {
    const before = JSON.stringify(rt.auth || null);
    await auth.load(ctx);
    await syncCloudCard();
    if (JSON.stringify(rt.auth || null) !== before) {
      ctx.refresh("account");
    }
    if (rt.auth?.access_token || rt.auth?.refresh_token) {
      center.syncCenter(shadow, ctx).catch((error) => {
        log.warn("account-center-sync-unhandled", "用户中心同步兜底失败", {
          source: "page-open",
          error,
        });
      });
    }
    await systemAccount(shadow, ctx);
  }

  pages.register({
    id: "account",
    name: "用户中心",
    desc: "账号、身份标识与功能用量。",
    order: -100,
    load,
    html: (ctx) => view.html(ctx),
    handle: (event, shadow, ctx) => actions.handle(event, shadow, ctx),
    onOpen,
    style: root.STSettingsAccountStyle.css(),
  });
})();
