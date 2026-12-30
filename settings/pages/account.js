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

  const session = root.STAccountSession;
  const tr = root.STI18n.text;

  function versionHtml(esc) {
    if (!root.STConfig.account.legacyEnabled) return "";
    const current = rt.scope?.version;
    const items = root.STSettings.catalog.accountVersions.map(version => {
      const selected = version === current;
      return `<label class="setting-mode-option${selected ? " selected" : ""}">
        <input type="radio" name="account-api" data-account-version value="${version}"
          ${selected ? "checked" : ""} ${!current || rt.switching ? "disabled" : ""}>
        <span>${esc(session.label(version))}</span></label>`;
    });
    return `<section class="section-card settings-card account-api-card">
      <h2 class="section-header title">${esc(tr("settings.account.api", "素材君 API"))}</h2>
      <div class="settings-row form-row">
        <span class="settings-label label" id="account-api-label">${esc(tr("settings.account.version", "接口版本"))}</span>
        <div class="setting-mode" role="radiogroup" aria-labelledby="account-api-label">${items.join("")}</div>
      </div>
      <div role="status" class="settings-action-status" data-account-status>${esc(rt.loadError || "")}</div>
    </section>`;
  }

  function syncChoice(shadow) {
    for (const input of shadow.querySelectorAll("[data-account-version]")) {
      input.checked = input.value === rt.scope?.version;
      input.disabled = rt.switching || !rt.scope;
      input.parentElement.classList.toggle("selected", input.checked);
    }
    const status = shadow.querySelector("[data-account-status]");
    if (status) status.textContent = rt.switching ? tr("settings.account.switching", "正在切换接口…") : rt.loadError;
  }

  async function switchVersion(shadow, ctx, target) {
    if (rt.switching || target === rt.scope.version) return;
    const bound = rt.scope;
    rt.switching = true;
    rt.loadError = "";
    syncChoice(shadow);
    try {
      const { unsynced } = await session.call("pending", bound);
      if (unsynced || root.STSettingsFields.hasEdits(shadow.querySelector(".body"))) {
        const answer = await ctx.dialog(shadow, {
          native: true, title: tr("settings.account.unsynced", "有尚未同步的更改"),
          message: tr("settings.account.switchWarning", "切换后暂停原账号任务，切回原接口后再核对。更改不会转交其他账号。"),
          actions: [{ id: "cancel", label: tr("common.cancel", "取消") },
            { id: "switch", label: tr("settings.account.continueSwitch", "继续切换"), primary: true }],
        });
        if (answer !== "switch") return;
      }
      const result = await session.call("switch", bound, { target, operationId: root.STLoggerFactory.createOperationId() });
      await auth.load(ctx);
      if (rt.scope.epoch !== result.epoch) return;
      if (result.cancelFailed) rt.loadError = tr("settings.account.cancelPending", "原授权取消未确认，请检查登录设备");
      ctx.refresh("account");
    } catch (error) {
      log.error("account-version-failed", "接口切换或重新核验失败", { error });
      const message = session.reason(error.code) || error.message;
      rt.loadError = message;
      void root.STSettingsDialogs.notice(shadow, { message });
    } finally {
      rt.switching = false;
      syncChoice(shadow);
    }
  }

  async function showMigrated(shadow, ctx) {
    const bound = rt.scope;
    const result = await ctx.dialog(shadow, {
      native: true, title: session.reason("ACCOUNT_MIGRATED"),
      message: tr("settings.account.migrationDone", "旧版登录已停用，请使用新站账号登录。"),
      actions: [{ id: "close", label: tr("common.close", "关闭") },
        { id: "switch", primary: true, label: tr("settings.account.switchV2", "切换至 V2接口") }],
    });
    if (result === "switch" && rt.scope.epoch === bound.epoch) await switchVersion(shadow, ctx, "V2");
  }

  // 使用设置中心已有的 storage 监听，只清理原账号视图，不重启客户端
  function changed(shadow, ctx, changes, active) {
    const { stateKey, versionKey } = root.STConfig.account;
    const incoming = changes[stateKey]?.newValue;
    const authChange = changes[ctx.storage.AUTH_KEY];
    const changedLogin = authChange && root.STAuthSession.authKey(authChange.oldValue) !== root.STAuthSession.authKey(authChange.newValue);
    const member = changes[root.STSettingsMembership.KEY];
    if (!incoming && !changedLogin && !changes[versionKey] && member?.newValue?.version !== "V2") return;
    if (changes[versionKey]) deviceLogin.stopPoll();
    // 发生换号时，旧账号专属确认框和弹层不能继续消费新的会话
    if (active === "account" && rt.scope?.logged && (incoming || changedLogin)) root.STSettingsDialogs.cancel();
    if (incoming || changedLogin) {
      actions.dispose();
      rt.center = null;
      rt.centerBusy = false;
      rt.entitlementsOpen = false;
      center.clearCenterCache();
    }
    const sequence = ++changeSequence;
    session.call("read").then(async scope => {
      if (sequence !== changeSequence) return;
      rt.scope = scope;
      if (scope.version === "V2") {
        rt.auth = null;
        rt.center = scope.card;
        rt.onDeviceCard?.(scope.card);
      } else if (changedLogin || changes[versionKey]) {
        rt.auth = root.STAuthSession.cleanAuth(authChange?.newValue);
      }
      if (incoming || changedLogin) rt.centerError = rt.loadError = "";
      syncChoice(shadow);
      if (active === "account") ctx.refresh("account");
      if (incoming?.reason === "ACCOUNT_MIGRATED" && scope.epoch === incoming.epoch) await showMigrated(shadow, ctx);
    }).catch(error => {
      log.error("account-reload-failed", "读取切换后的账号失败", { error });
      rt.loadError = error.message;
      syncChoice(shadow);
    });
  }

  let changeSequence = 0;
  function dispose() {
    actions.dispose();
    deviceLogin.cancel().catch(error => log.warn("device-cancel-failed", "离开页面时取消设备授权未确认", { error }));
  }

  async function syncCloudCard() {
    if (rt.scope.version === "V2") return;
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
    const current = await ctx.storage.accountIdentity();
    if (expectedAccount.userId !== current.userId || expectedAccount.session !== current.session ||
        expectedAccount.version !== current.version || rt.scope.version !== current.version) {
      await request("done", "session-changed");
      return;
    }
    if (action === "profile") {
      await root.chrome.tabs.create({ url: current.version === "V2" ? root.STConfig.urls.buffAccount : api.urls.account, active: true });
      await request("done", "ok");
      return;
    }
    if (action === "logout") {
      const result = await auth.logout(shadow, ctx, { stopPoll: deviceLogin.stopPoll, clearCopyTimer: deviceLogin.clearCopyTimer,
        expectedAccount, refresh: () => ctx.refresh("account") });
      const after = await ctx.storage.accountIdentity();
      await request("done", after.session || result === false ? "error"
        : result?.remoteLogoutSucceeded === false ? "local-only" : "ok");
      return;
    }
    if (action !== "login") throw new TypeError("账号操作无效");
    await deviceLogin.start(shadow, ctx);
    // 验证码留给账号页原有的登录生命周期。对话只确认授权步骤已打开。
    await request("done", rt.device ? "opened" : "error");
  }

  async function onOpen(shadow, ctx) {
    const before = rt.scope?.epoch;
    const previousAuth = root.STAuthSession.authKey(rt.auth);
    await auth.load(ctx);
    await syncCloudCard();
    if (rt.scope.epoch !== before || rt.scope.version === "V2" || previousAuth !== root.STAuthSession.authKey(rt.auth)) {
      ctx.refresh("account");
    }
    if (rt.scope.reason === "ACCOUNT_MIGRATED") await showMigrated(shadow, ctx);
    if (rt.scope.logged) {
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
    load, changed, dispose, versionHtml, switchVersion,
    prepare(body, esc) {
      if (rt.scope?.version === "V2" && rt.scope.logged) return root.STDeviceBenefits.prepare(body, rt);
      return root.STSettingsAccountBenefits.prepare(body, esc);
    },
    html: (ctx) => view.html(ctx),
    handle: (event, shadow, ctx) => actions.handle(event, shadow, ctx),
    onOpen,
    style: root.STSettingsAccountStyle.css(),
  });
})();
