/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置云同步扩展设置卡片与设置页弹窗
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const settings = root.STSettings = root.STSettings || {};
  if (settings.cloudUi?.ready) return;

  const cloud = settings.cloud;
  const bus = root.STSettingsBus;
  const log = root.STLoggerFactory.createLogger("settings", "settings-cloud");
  const view = bus.createSnapshotStore({ owner: "settings:cloud", key: "card" });
  const prompt = root.STSettingsCloudPrompt;
  const privatePage = root.location?.protocol === "chrome-extension:";
  const embeddedPage = privatePage && root.location.pathname === "/settings/cloud-card.html";
  const steamCard = embeddedPage && root.STClientEnvironment.isSteamClientRuntime();
  const frameMessage = "steam-buff-cloud-card";
  const searchFields = Object.freeze([
    ["provider", "settings.cloud.provider", "备份位置", ["WebDAV", "Steam Buff 云端"], "[data-cloud-provider]"],
    ["enabled", "settings.cloud.enable", "启用云同步", [], "[data-cloud-enabled]"],
    ["directory", "settings.cloud.webdavDirectory", "HTTPS 文件夹地址", ["WebDAV URL"], "#st-cloud-dav-directory"],
    ["username", "settings.cloud.webdavUser", "用户名", ["WebDAV 用户名"], "#st-cloud-dav-user"],
    ["password", "settings.cloud.webdavPassword", "密码或应用密码", ["WebDAV 密码"], "#st-cloud-dav-password"],
    ["test", "settings.cloud.webdavTest", "测试连接", [], "[data-cloud-dav-test]"],
    ["save", "settings.cloud.webdavSave", "保存配置", [], "[data-cloud-dav-save]"],
    ["restore", "settings.cloud.restoreBackup", "恢复备份", [], "[data-cloud-offline]"],
    ["devices", "settings.cloud.devices", "设备管理", [], "[data-cloud-devices]"],
    ["sync", "settings.cloud.syncNow", "立即同步", [], "[data-cloud-sync]"],
    ["reset", "settings.cloud.reset", "删除远端备份", [], "[data-cloud-reset]"],
    ["resolve", "settings.cloud.resolveConflict", "处理冲突", [], "[data-cloud-resolve]"],
  ]);
  const searchTargets = new Map([["card", "#st-cloud-title"], ...searchFields.map(([id, , , , selector]) => [id, selector])]);
  let panelShadow = null;
  let cardFrame;
  let locateTicket = 0;
  let reportFrameDraft;
  let confirmationRead = false;
  let lifecycleOpen = false;
  let releases = [];
  let busy = false;
  let prompting = false;
  let openRev = 0;
  let testedDavForm = null;

  function tr(key, fallback, params) {
    return root.STI18n.text(key, fallback, params);
  }

  function request(action, payload = {}, operationId = root.STLoggerFactory.createOperationId()) {
    return new Promise((resolve, reject) => {
      root.chrome.runtime.sendMessage({ type: "SETTINGS_CLOUD_SYNC", action, reason: "manual", operationId, ...payload }, result => {
        const error = root.chrome.runtime.lastError;
        if (error) {
          const message = prompt.resultText({ success: false, code: "cloud-card-connection" });
          reject(Object.assign(new Error(message, { cause: new Error(error.message) }), { code: "cloud-card-connection" }));
        } else if (!result || typeof result.success !== "boolean") {
          const message = prompt.resultText({ success: false, code: "cloud-card-response" });
          reject(cloud.error("cloud-card-response", message));
        } else resolve(result);
      });
    });
  }

  function dialogs() {
    return root.STSettingsDialogs;
  }

  function dialog(shadow, options) {
    return dialogs().dialog(shadow, { ...options, trustedActions: steamCard });
  }

  function resultText(result) {
    return prompt.resultText(result, steamCard);
  }

  function active(shadow, stamp = openRev) {
    const overlay = shadow?.querySelector(".overlay");
    return shadow === panelShadow && stamp === openRev && overlay?.isConnected
      && !overlay.hidden && overlay.classList.contains("open");
  }

  function status(state) {
    if (state.failed) return tr("settings.cloud.readFailed", "无法读取云同步设置，请重新打开设置重试。");
    if (state.logged === false) return tr("settings.cloud.needLogin", "请先登录 Steam Buff 账号。");
    if (state.logged !== true) return "";
    if (!state.allowed) return tr("settings.cloud.needPermission", "当前权益不包含设置云同步。");
    if (state.channel?.provider === "webdav" && !state.channel.dav) {
      return tr("settings.cloud.webdavMissing", "请先测试并保存 WebDAV 连接。");
    }
    if (!state.channel?.enabled) return "";
    if (state.meta.lastError) return resultText({ success: false, ...state.meta.lastError });
    if (state.meta.conflict === "upgrade") {
      return tr("settings.cloud.upgradePending", "远端备份来自更高版本，请先升级 Steam Buff。");
    }
    if (state.meta.conflict === "remote-deleted") return prompt.resultText({ action: "remote-deleted" });
    if (state.meta.conflict) {
      return privatePage && state.channel.provider === "official"
        ? tr("settings.cloud.conflictPending", "本机与远端设置不同，点击「立即同步」选择要保留的版本。")
        : tr("settings.cloud.conflictNotice", "本机与远端备份的设置不同。");
    }
    if (state.meta.dirty) return tr("settings.cloud.dirty", "本机有未上传的设置。");
    if (!state.meta.lastSyncedAt) return "";
    const time = new Date(state.meta.lastSyncedAt).toLocaleString(root.STI18n.intlLocale());
    return tr("settings.cloud.lastSynced", "上次同步：$time$", { time });
  }

  function htmlSync() {
    const t = (key, fallback) => root.STSettingsHtml.esc(tr(key, fallback));
    if (!privatePage) return `<div class="settings-cloud-frame" data-cloud-frame>
      <section class="settings-card section-card" data-cloud-frame-note aria-labelledby="st-cloud-frame-title">
        <div class="section-header"><div class="dot"></div><div class="title" id="st-cloud-frame-title">${t("settings.cloud.title", "设置云同步")}</div></div>
        <div class="settings-card-note" role="status" data-cloud-frame-status>${t("settings.cloud.frameLoading", "正在加载云同步设置…")}</div>
        <div class="settings-actions" data-cloud-frame-fallback hidden>
          <button class="dialog-btn" type="button" data-cloud-open>${t("settings.cloud.openSettings", "打开云同步设置")}</button>
        </div>
      </section></div>`;
    return `
      <section class="settings-card section-card settings-cloud-card" aria-labelledby="st-cloud-title">
        <div class="section-header"><div class="dot"></div><div class="title" id="st-cloud-title">${t("settings.cloud.title", "设置云同步")}</div></div>
        <div class="settings-grid">
          <div class="settings-row form-row">
            <label for="st-cloud-source" class="settings-label label">${t("settings.cloud.provider", "备份位置")}</label>
            <span class="settings-value control">
              <select class="settings-control" id="st-cloud-source" data-cloud-provider disabled>
                <option value="official">${t("settings.cloud.official", "Steam Buff 云端")}</option>
                <option value="webdav">WebDAV</option>
              </select>
            </span>
          </div>
          <div class="settings-row form-row">
            <span class="settings-label label"><span id="st-cloud-enable">${t("settings.cloud.enable", "启用云同步")}</span>
              <span class="feature-badge member">${t("settings.account.sponsor", "赞助者")}</span>
            </span>
            <span class="settings-value control">
              <button class="switch" type="button" role="switch" aria-checked="false" aria-labelledby="st-cloud-enable" data-cloud-enabled disabled><span class="knob"></span></button>
            </span>
          </div>
          <form id="st-cloud-dav-form" class="cloud-dav-form" data-cloud-dav-form method="post" novalidate hidden aria-label="${t("settings.cloud.webdavTitle", "WebDAV 连接")}">
            <div class="settings-row form-row">
              <label for="st-cloud-dav-directory" class="settings-label label">${t("settings.cloud.webdavDirectory", "HTTPS 文件夹地址")}</label>
              <span class="settings-value control"><input class="settings-control" id="st-cloud-dav-directory" name="directory" type="url"
                autocomplete="url" autocapitalize="none" spellcheck="false" required></span>
            </div>
            <div class="settings-row form-row">
              <label for="st-cloud-dav-user" class="settings-label label">${t("settings.cloud.webdavUser", "用户名")}</label>
              <span class="settings-value control"><input class="settings-control" id="st-cloud-dav-user" name="username" type="text"
                autocomplete="username" autocapitalize="none" spellcheck="false" required></span>
            </div>
            <div class="settings-row form-row">
              <label for="st-cloud-dav-password" class="settings-label label">${t("settings.cloud.webdavPassword", "密码或应用密码")}</label>
              <span class="settings-value control"><input class="settings-control" id="st-cloud-dav-password" name="password" type="password"
                autocomplete="current-password" required></span>
            </div>
          </form>
        </div>
        <div class="settings-actions">
          <button class="dialog-btn primary" type="button" data-cloud-login hidden>${t("settings.cloud.login", "去登录")}</button>
          <button class="dialog-btn" type="button" data-cloud-offline>${t("settings.cloud.restoreBackup", "恢复备份")}</button>
          <button class="dialog-btn" type="button" data-cloud-devices hidden disabled>${t("settings.cloud.devices", "设备管理")}</button>
          <button class="dialog-btn danger" type="button" data-cloud-reset hidden disabled>${t("settings.cloud.reset", "删除远端备份")}</button>
          <button class="dialog-btn" type="button" data-cloud-resolve hidden disabled>${t("settings.cloud.resolveConflict", "处理冲突")}</button>
          <button class="dialog-btn" type="submit" form="st-cloud-dav-form" data-cloud-dav-test hidden disabled>${t("settings.cloud.webdavTest", "测试连接")}</button>
          <button class="dialog-btn primary" type="button" data-cloud-sync disabled>${t("settings.cloud.syncNow", "立即同步")}</button>
          <button class="dialog-btn primary" type="submit" form="st-cloud-dav-form" data-cloud-dav-save hidden disabled>${t("settings.cloud.webdavSave", "保存配置")}</button>
        </div>
        <div class="settings-card-note" data-cloud-status role="status" hidden></div>
        <div class="settings-action-status cloud-sync-feedback" data-cloud-sync-feedback role="status"></div>
        <div class="settings-card-note cloud-dav-feedback" id="st-cloud-dav-feedback" data-cloud-dav-feedback role="status"></div>
      </section>`;
  }

  function unmountCardFrame() {
    if (!cardFrame) return;
    cardFrame.location?.finish(null);
    root.clearTimeout(cardFrame.timeout);
    root.removeEventListener("message", cardFrame.receive);
    cardFrame.frame.remove();
    cardFrame = null;
  }

  function mountCardFrame(shadow) {
    const host = active(shadow) && shadow.querySelector("[data-cloud-frame]");
    if (host && cardFrame?.host === host) return;
    unmountCardFrame();
    if (!host) return;

    const frame = document.createElement("iframe");
    const address = new URL(root.chrome.runtime.getURL("settings/cloud-card.html"));
    const origin = "chrome-extension://" + address.hostname;
    address.hash = new URLSearchParams({ parent: root.location.origin }).toString();
    frame.title = tr("settings.cloud.title", "设置云同步");
    frame.referrerPolicy = "no-referrer";
    const note = host.querySelector("[data-cloud-frame-note]");
    const message = host.querySelector("[data-cloud-frame-status]");
    const fallback = host.querySelector("[data-cloud-frame-fallback]");
    note.hidden = false;
    fallback.hidden = true;
    message.textContent = tr("settings.cloud.frameLoading", "正在加载云同步设置…");
    frame.height = "0";
    const fail = () => {
      cardFrame.location?.finish({ target: note });
      unmountCardFrame();
      note.hidden = false;
      message.textContent = tr("settings.cloud.frameFailed", "无法在此加载云同步设置。");
      fallback.hidden = false;
    };
    const receive = event => {
      if (!host.isConnected || !active(shadow) || event.source !== frame.contentWindow
        || event.origin !== origin || event.data?.type !== frameMessage) return;
      if (event.data.action === "layout" && Number.isSafeInteger(event.data.height) && event.data.height > 0) {
        root.clearTimeout(cardFrame.timeout);
        frame.height = String(Math.min(1400, event.data.height));
        note.hidden = true;
        if (!cardFrame.ready) {
          cardFrame.ready = true;
          cardFrame.location?.send();
        }
      } else if (event.data.action === "located") {
        const { ticket, top, height } = event.data;
        const location = cardFrame.location;
        if (!location || location.ticket !== ticket) return;
        if (!Number.isFinite(top) || !Number.isFinite(height) || top < 0 || height <= 0 || top > Number(frame.height)) {
          location.finish(null, new Error("云同步卡片未返回有效的设置位置"));
        } else {
          location.finish({ frame, top, height: Math.min(height, Number(frame.height)) });
        }
      } else if (event.data.action === "draft" && typeof event.data.pending === "boolean") {
        cardFrame.pending = event.data.pending;
      } else if (event.data.action === "account") {
        root.STSettingsMenu?.openCat("account");
      } else if (event.data.action === "close") {
        root.STSettingsMenu?.close();
      } else if (event.data.action === "failed") {
        fail();
      }
    };
    cardFrame = { host, frame, receive, origin, timeout: root.setTimeout(() => {
      log.warn("settings-cloud-frame-timeout", "等待内嵌云同步设置超时");
      fail();
    }, 10000) };
    root.addEventListener("message", receive);
    frame.src = address.href;
    host.append(frame);
  }

  /** 隐藏的模式专属表单定位到备份位置，切换备份方式仍由用户操作 */
  function searchTarget(shadow, id) {
    const selector = searchTargets.get(id);
    if (!selector) return null;
    const card = shadow.querySelector(".settings-cloud-card");
    const item = card?.querySelector(selector);
    const node = item?.closest("[hidden]") ? card.querySelector("[data-cloud-provider]") : item;
    return node?.closest(".settings-row") || node;
  }

  /** 同源设置直接返回目标，网页内嵌卡片仅交换允许的定位标识和布局坐标 */
  async function locateSearch(shadow, id, signal) {
    if (!searchTargets.has(id)) throw new TypeError("未知的云同步设置");
    if (privatePage) {
      const target = searchTarget(shadow, id);
      if (!target) throw new Error("找不到云同步设置项");
      return { target };
    }
    if (!cardFrame) {
      const target = shadow.querySelector("[data-cloud-frame-note]");
      if (target && !target.hidden) return { target };
      throw new Error("云同步卡片未挂载");
    }
    if (signal.aborted) return null;
    const state = cardFrame;
    const ticket = ++locateTicket;
    state.location?.finish(null);
    return new Promise((resolve, reject) => {
      const finish = (result, error) => {
        if (state.location?.ticket !== ticket) return;
        state.location = null;
        root.clearTimeout(timeout);
        signal.removeEventListener("abort", cancel);
        if (error) reject(error);
        else resolve(result);
      };
      const cancel = () => finish(null);
      const send = () => state.frame.contentWindow.postMessage({ type: frameMessage, action: "locate", id, ticket }, state.origin);
      const timeout = root.setTimeout(() => finish(null, new Error("等待云同步设置定位超时")), 10000);
      state.location = { ticket, send, finish };
      signal.addEventListener("abort", cancel, { once: true });
      if (state.ready) send();
    });
  }

  function paint(shadow) {
    const card = shadow?.querySelector(".settings-cloud-card");
    if (!card) return;
    const state = view.getSnapshot() || {};
    const provider = state.channel?.provider || "official";
    const webdav = provider === "webdav";
    const available = state.logged && state.allowed && !state.failed;
    card.setAttribute("aria-busy", String(busy));
    card.querySelector("[data-cloud-login]").hidden = state.logged !== false;
    const enabled = state.channel?.enabled === true;
    const configured = provider === "official" || !!state.channel?.dav;
    const select = card.querySelector("[data-cloud-provider]");
    const toggle = card.querySelector("[data-cloud-enabled]");
    const sync = card.querySelector("[data-cloud-sync]");
    const reset = card.querySelector("[data-cloud-reset]");
    const devices = card.querySelector("[data-cloud-devices]");
    const resolve = card.querySelector("[data-cloud-resolve]");
    const form = card.querySelector("[data-cloud-dav-form]");
    const test = card.querySelector("[data-cloud-dav-test]");
    const save = card.querySelector("[data-cloud-dav-save]");
    if (!busy) select.value = provider;
    select.disabled = !available || busy;
    form.hidden = !webdav;
    const formChannel = available && !form.hidden ? state.channel : null;
    const formChannelId = formChannel?.id ?? "";
    if (form.dataset.channelId !== formChannelId) {
      form.dataset.channelId = formChannelId;
      fillWebdav(form, formChannel?.dav);
    }
    for (const control of form.elements) control.disabled = busy || !formChannel;
    test.hidden = save.hidden = !webdav;
    test.disabled = busy || !formChannel;
    save.disabled = test.disabled || testedDavForm !== form;
    paintStatus(card, state);
    toggle.setAttribute("aria-checked", String(enabled));
    toggle.disabled = busy || (!enabled && (!available || !configured));
    toggle.title = !available || !configured ? status(state) : "";
    sync.hidden = webdav || state.logged === false;
    sync.disabled = !available || !enabled || busy;
    devices.hidden = webdav || !available;
    devices.disabled = !configured || busy;
    card.querySelector("[data-cloud-offline]").disabled = busy || (steamCard && state.logged === undefined && !state.failed);
    reset.hidden = !state.channel || !configured || state.logged === false;
    reset.disabled = !available || busy;
    resolve.hidden = !webdav || !configured || !enabled || state.meta?.conflict !== "data";
    resolve.disabled = !available || busy;
    reportFrameDraft?.(busy || root.STSettingsFields.hasEdits(form));
  }

  // 登录回执传入的令牌只影响登录显示；远端选择始终按同一次存储读取确认账号
  async function snapshot(auth, override, source = {}) {
    const ticket = view.beginUpdate();
    try {
      const [local, identity] = await Promise.all([
        cloud.readChannel({ includePasswordLength: true }), settings.storage.getAuthIdentity({ strict: true, withSettingsCloud: true }),
      ]);
      const actual = root.STAuthSession.authKey(identity.auth);
      const logged = !!root.STAuthSession.authKey(override ? auth : identity.auth);
      const sameSession = !override || root.STAuthSession.authKey(auth) === actual;
      const session = logged && sameSession ? await root.STAuthSession.fingerprint(identity.auth) : "";
      const channel = session && local.channel?.userId === identity.userId && local.channel.session === session ? local.channel : null;
      view.commitUpdate(ticket, { channel, session, logged, allowed: logged && sameSession && identity.settingsCloud,
        meta: channel ? local.meta : cloud.emptyMeta(), failed: false }, source);
    } catch (error) {
      view.commitUpdate(ticket, { failed: true, allowed: false }, source);
      log.warn("settings-cloud-card-failed", "读取云同步设置失败", { error, operationId: source.operationId });
    }
    return view.getSnapshot();
  }

  function preload(...args) {
    return privatePage ? snapshot(args[0], args.length > 0, args[1]) : Promise.resolve();
  }

  async function refresh(shadow, source) {
    if (!privatePage) {
      if (shadow === panelShadow) mountCardFrame(shadow);
      return;
    }
    await snapshot(undefined, false, source);
    if (shadow === panelShadow) paint(shadow);
  }

  async function html() {
    await preload();
    return htmlSync();
  }

  async function showPrompt(shadow, payload, stamp = openRev, submit) {
    if (!active(shadow, stamp) || prompting) return;
    const target = { channelId: payload.channelId, expectedSession: view.getSnapshot()?.session };
    prompting = true;
    try {
      const result = await prompt.present(payload, options => dialog(shadow, { ...options, native: true }),
        () => active(shadow, stamp), submit);
      if (!result) return;
      await refresh(shadow);
      if (!active(shadow, stamp)) return;
      const message = resultText(result);
      if (message) void dialogs().notice(shadow, { message });
      else if (!result.skipped) showSyncResult(shadow, target);
    } finally {
      prompting = false;
    }
  }

  function showSyncResult(shadow, target) {
    const card = shadow?.querySelector(".settings-cloud-card");
    const feedback = card?.querySelector("[data-cloud-sync-feedback]");
    if (!feedback) return;
    if (!target) {
      feedback.textContent = "";
      return;
    }
    const state = view.getSnapshot();
    if (!state?.allowed || !state.channel?.enabled || state.channel.id !== target.channelId || state.session !== target.expectedSession
      || state.failed || state.meta?.lastError || state.meta?.conflict) return;
    const pending = state.meta?.dirty === true;
    feedback.dataset.channelId = state.channel.id;
    feedback.dataset.tone = pending ? "warning" : "success";
    feedback.textContent = pending ? tr("settings.cloud.dirty", "本机有未上传的设置。")
      : tr("settings.cloud.syncDoneBody", "设置云同步已完成。");
    paintStatus(card, state);
  }

  function confirm(shadow, title, message, label, danger = false) {
    return dialog(shadow, { native: true, title, message, actions: [
      { id: "cancel", label: tr("common.cancel", "取消") },
      { id: "ok", label, primary: true, danger },
    ] });
  }

  function cloudTarget() {
    return view.getSnapshot()?.channel ?? null;
  }

  async function applyAction(shadow, input, stamp, state = view.getSnapshot(), fromDevices = false) {
    const channel = state?.channel;
    const target = deviceTarget(state);
    const { action, ...values } = input;
    const { expectedSession } = target;
    let confirmation;
    let operationId;
    if (input.action === "enable") {
      const consent = channel?.provider === "webdav"
        ? tr("settings.cloud.consentDav", "API 密钥、设置和成就译文会在本机加密后上传至 WebDAV。可用已授权的设备或恢复文件解密。")
        : tr("settings.cloud.consentOfficial", "API 密钥、设置和成就译文会在本机加密后上传至 Steam Buff。可用已授权的设备或恢复文件解密。");
      if (await confirm(shadow, tr("settings.cloud.enable", "启用云同步"), consent,
        tr("settings.cloud.enableConfirm", "确认开启")) !== "ok" || !active(shadow, stamp)) return;
    }
    if (action === "reset") {
      if (!channel) return dialogs().notice(shadow, { message: resultText({ success: false, code: "channel-changed" }) });
      const warning = channel?.provider === "webdav"
        ? tr("settings.cloud.resetMessageDav", "这将删除 WebDAV 上的当前备份并关闭本机同步。已下载的备份和本机数据会保留。")
        : tr("settings.cloud.resetMessage", "这将删除当前云同步备份并关闭本机同步。本机数据会保留。");
      if (steamCard) {
        operationId = root.STLoggerFactory.createOperationId();
        const prepared = await prepareCardOperation(action, target, operationId);
        if (!active(shadow, stamp)) return;
        if (!prepared.success) return dialogs().notice(shadow, { message: prompt.resultText(prepared) });
        const confirmationCode = await confirmCardReset(shadow, warning, channel.provider, prepared.confirmationCode);
        if (!confirmationCode || !active(shadow, stamp)) return;
        confirmation = { confirmationId: prepared.confirmationId, confirmationCode };
      } else if (await confirm(shadow, tr("settings.cloud.resetTitle", "删除远端备份？"),
        warning,
        tr("settings.cloud.reset", "删除远端备份"), true) !== "ok" || !active(shadow, stamp)) return;
    }
    const result = await request(action, { ...values, ...target, ...confirmation, ...(action === "enable" && { consent: true }) }, operationId);
    if (result.recovery && active(shadow, stamp)) saveRecovery(result.recovery);
    await refresh(shadow);
    if (!active(shadow, stamp)) return;
    if (embeddedPage && result.pendingRecoveryId) {
      const recoveryTarget = { channelId: result.channelId, expectedSession };
      return steamCard && fromDevices
        ? savePendingRecovery(shadow, stamp, recoveryTarget, result.pendingRecoveryId)
        : openCloudConfirmation(shadow, stamp, "recovery", recoveryTarget, result.pendingRecoveryId);
    }
    if (result.prompt) {
      if (embeddedPage && result.prompt.kind === "conflict") {
        const conflictTarget = { channelId: result.prompt.channelId, expectedSession };
        if (steamCard && fromDevices) {
          return showPrompt(shadow, result.prompt, stamp,
            ({ action, ticket }) => deviceRequest(shadow, stamp, action, conflictTarget, { ticket }));
        }
        return openCloudConfirmation(shadow, stamp, "conflict", conflictTarget);
      }
      await showPrompt(shadow, result.prompt, stamp);
      return;
    }
    const message = resultText(result);
    if (message) void dialogs().notice(shadow, { message });
    else if (result.recovery) await recoveryFollowup(shadow, stamp, result.recovery, { channelId: result.channelId, expectedSession });
    else if (action === "reset") void dialogs().notice(shadow, { message: tr("settings.cloud.resetDoneBody", "远端备份已删除。") });
    else if (action === "sync" && !result.skipped) showSyncResult(shadow, target);
  }

  function downloadJson(value, name) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(value)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name + ".json";
    link.click();
    root.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function saveRecovery(file) {
    downloadJson(file, "steam-buff-recovery-" + file.kid.slice(0, 12));
  }

  function recoveryNotice() {
    return tr("settings.cloud.recoveryNotice", "请单独保存恢复文件。新生成的恢复文件可打开从现在起下载的备份，旧备份要用原来的恢复文件。");
  }

  function deviceTarget(state) {
    return { channelId: state?.channel?.id ?? null, expectedSession: state?.session };
  }

  async function prepareCardOperation(operation, target, operationId) {
    const result = await request("prepare-card-operation", { operation, ...target }, operationId);
    if (result.success && (typeof result.confirmationId !== "string" || !result.confirmationId
      || (operation === "reset" && !/^\d{6}$/.test(result.confirmationCode)))) {
      throw cloud.error("cloud-card-response", prompt.resultText({ success: false, code: "cloud-card-response" }));
    }
    return result;
  }

  async function deviceRequest(shadow, stamp, action, target, values = {}) {
    if (!steamCard) return request(action, { ...values, ...target });
    const operationId = root.STLoggerFactory.createOperationId();
    const prepared = await prepareCardOperation(action, target, operationId);
    if (!active(shadow, stamp)) return { success: false, code: "stale-prompt" };
    if (!prepared.success) return prepared;
    return request(action, { ...values, ...target, confirmationId: prepared.confirmationId }, operationId);
  }

  async function confirmCardReset(shadow, warning, provider, code) {
    let input, status;
    const title = tr("settings.cloud.resetTitle", "删除远端备份？");
    const providerName = provider === "webdav" ? "WebDAV" : tr("settings.cloud.official", "Steam Buff 云端");
    const choice = await dialog(shadow, {
      form: true, className: "cloud-vault-dialog", title, message: warning,
      render(box) {
        const location = document.createElement("div");
        location.textContent = tr("settings.cloud.resetTarget", "备份位置：$provider$", { provider: providerName });
        box.prepend(location);
        input = vaultField(box, tr("settings.cloud.resetCode", "输入确认码 $code$", { code }), document.createElement("input"));
        input.inputMode = "numeric";
        input.maxLength = 6;
        input.autocomplete = "off";
        input.spellcheck = false;
        status = vaultStatus(box);
      },
      initial: box => box.parentElement.querySelector('.settings-dialog-actions [data-dialog-action="cancel"]'),
      actions: [
        { id: "cancel", label: tr("common.cancel", "取消") },
        { id: "reset", label: tr("settings.cloud.reset", "删除远端备份"), primary: true, danger: true },
      ],
      onAction(action) {
        if (action !== "reset" || input.value === code) return true;
        status.textContent = prompt.resultText({ success: false, code: "cloud-card-confirmation-code" });
        input.focus();
        return false;
      },
    });
    return choice === "reset" ? input.value : null;
  }

  async function openCloudConfirmation(shadow, stamp, intent, target, recoveryId) {
    const result = await request("open-private-settings", { intent, ...target, ...(recoveryId && { recoveryId }) });
    if (!result.success && active(shadow, stamp)) void dialogs().notice(shadow, { message: prompt.resultText(result) });
  }

  async function recoveryFollowup(shadow, stamp, file, target) {
    if (target.channelId !== null && (typeof target.channelId !== "string" || !target.channelId)) {
      throw new TypeError("恢复文件缺少对应的备份位置");
    }
    const choice = await dialog(shadow, {
      native: true, title: tr("settings.cloud.recoveryFile", "恢复文件"), message: recoveryNotice(),
      actions: [
        { id: "saved", label: tr("settings.cloud.recoverySaved", "已保存恢复文件") },
        { id: "archive", label: tr("settings.cloud.downloadArchive", "下载加密备份"), primary: true },
      ],
    });
    if (!active(shadow, stamp)) return;
    if (choice === "archive") return downloadArchive(shadow, stamp, target);
    if (choice === "saved") {
      const reply = await deviceRequest(shadow, stamp, "recovery-saved", target, { recoveryId: file.kid });
      const message = resultText(reply);
      if (message && active(shadow, stamp)) void dialogs().notice(shadow, { message });
    }
  }

  async function savePendingRecovery(shadow, stamp, target, recoveryId) {
    const label = tr("settings.cloud.downloadRecovery", "保存恢复文件");
    if (await confirm(shadow, label, recoveryNotice(), label) !== "ok" || !active(shadow, stamp)) return;
    const result = await deviceRequest(shadow, stamp, "new-recovery", target, { recoveryId });
    if (!active(shadow, stamp)) return;
    const failure = resultText(result);
    if (failure) return dialogs().notice(shadow, { message: failure });
    saveRecovery(result.recovery);
    return recoveryFollowup(shadow, stamp, result.recovery, { ...target, channelId: result.channelId });
  }

  async function downloadArchive(shadow, stamp, target) {
    const result = await deviceRequest(shadow, stamp, "export-archive", target);
    if (!active(shadow, stamp)) return;
    const message = resultText(result);
    if (message) return dialogs().notice(shadow, { message });
    downloadJson(result.archive, "steam-buff-backup-" + new Date().toISOString().slice(0, 10));
  }

  function vaultField(box, label, input) {
    const row = document.createElement("label");
    row.className = "cloud-dav-field";
    const caption = document.createElement("span");
    caption.textContent = label;
    input.className = "settings-control";
    row.append(caption, input);
    box.append(row);
    return input;
  }

  function vaultStatus(box) {
    const status = document.createElement("p");
    status.className = "cloud-dav-status";
    status.setAttribute("role", "status");
    box.append(status);
    return status;
  }

  async function parseVaultFile(input, maxBytes) {
    const file = input.files?.[0];
    if (!file || file.size > maxBytes) return null;
    try {
      return cloud.parseJson(await file.text());
    } catch (error) {
      // 保留浏览器读取异常。JSON 错误仅提示文件格式，避免解析器将文件内容带入日志
      if (!(error.cause instanceof SyntaxError)) throw error;
      return null;
    }
  }

  function showPairRequest(shadow, pair) {
    let field, status;
    return dialog(shadow, {
      form: true, className: "cloud-vault-dialog", title: tr("settings.cloud.pairRequest", "配对此浏览器"),
      message: tr("settings.cloud.pairInstructions", "把这段配对请求复制到一台已授权的设备，在「授权新设备」中粘贴。请求 15 分钟内有效，请勿公开分享。"),
      render(box) {
        field = vaultField(box, tr("settings.cloud.pairCode", "配对请求"), document.createElement("textarea"));
        field.readOnly = true;
        field.rows = 4;
        field.value = JSON.stringify(pair);
        status = vaultStatus(box);
      },
      actions: [
        { id: "cancel", label: tr("common.close", "关闭") },
        { id: "copy", label: tr("settings.cloud.pairCopy", "复制请求"), primary: true },
      ],
      async onAction(action) {
        if (action !== "copy") return true;
        if (navigator.clipboard?.writeText) {
          try {
            await navigator.clipboard.writeText(field.value);
            status.textContent = tr("settings.cloud.pairCopied", "配对请求已复制。");
            return false;
          } catch (error) {
            if (error.name !== "NotAllowedError") throw error;
          }
        }
        field.focus();
        field.select();
        status.textContent = tr("settings.cloud.pairSelect", "已选中配对请求，请手动复制。");
        return false;
      },
    });
  }

  async function approvePair(shadow, stamp, target) {
    let field, status;
    const result = await dialog(shadow, {
      form: true, className: "cloud-vault-dialog", title: tr("settings.cloud.approveDevice", "授权新设备"),
      message: tr("settings.cloud.approveInstructions", "仅粘贴从你自己的新浏览器取得的请求。授权后，它可以解密此备份。"),
      render(box) {
        field = vaultField(box, tr("settings.cloud.pairCode", "配对请求"), document.createElement("textarea"));
        field.rows = 4;
        field.maxLength = 8192;
        field.autocomplete = "off";
        field.spellcheck = false;
        status = vaultStatus(box);
      },
      actions: [
        { id: "cancel", label: tr("common.cancel", "取消") },
        { id: "approve", label: tr("settings.cloud.approveDevice", "授权新设备"), primary: true },
      ],
      async onAction(action) {
        if (action !== "approve") return true;
        let pair;
        try {
          pair = cloud.parseJson(field.value);
        } catch (error) {
          if (!(error.cause instanceof SyntaxError)) throw error;
          status.textContent = prompt.resultText({ success: false, code: "vault-pair" });
          return false;
        }
        const reply = await deviceRequest(shadow, stamp, "approve-device", target, { pair });
        status.textContent = resultText(reply);
        return reply.action === "approve-device";
      },
    });
    if (result === "approve" && active(shadow, stamp)) {
      void dialogs().notice(shadow, { message: tr("settings.cloud.approved", "授权成功。请在新设备的「设备管理」中点「完成配对」。") });
    }
  }

  async function chooseRestore(shadow, stamp, state = view.getSnapshot() ?? {}) {
    const davTools = state.session && state.allowed && !state.failed && state.channel?.provider === "webdav" && state.channel.dav;
    const action = await dialog(shadow, {
      native: true, className: "cloud-restore-choice", title: tr("settings.cloud.restoreBackup", "恢复备份"),
      actions: [
        { id: "restore-remote", label: tr("settings.cloud.restoreRemote", "从云端恢复") },
        { id: "restore-archive", label: tr("settings.cloud.restoreArchive", "从电脑恢复") },
        ...(davTools ? [{ id: "backup-files", label: tr("settings.cloud.backupFiles", "备份文件") }] : []),
      ],
    });
    if (!active(shadow, stamp)) return;
    if (action === "backup-files") {
      return manageDevices(shadow, stamp, shadow.querySelector("[data-cloud-offline]"), {
        state, title: tr("settings.cloud.backupFiles", "备份文件"),
      });
    }
    if (action !== "restore-remote" && action !== "restore-archive") return;
    if (action === "restore-remote" && (!state.session || !state.allowed || state.failed
      || (state.channel?.provider === "webdav" && !state.channel.dav))) {
      const message = status(state) || tr("settings.cloud.readFailed", "无法读取云同步设置，请重新打开设置重试。");
      return dialogs().notice(shadow, { message });
    }
    return useRecovery(shadow, stamp, action, state);
  }

  async function useRecovery(shadow, stamp, action, state) {
    let keyInput, archiveInput, status;
    let focusRecovery = false;
    const offline = action === "restore-archive";
    const online = action === "restore-remote";
    const restoring = offline || online;
    const label = offline ? tr("settings.cloud.restoreArchive", "从电脑恢复")
      : online ? tr("settings.cloud.restoreRemote", "从云端恢复")
        : tr("settings.cloud.recoverDevice", "用恢复文件授权");
    const result = await dialog(shadow, {
      form: true, className: "cloud-vault-dialog", title: label,
      message: restoring ? tr("settings.cloud.restoreArchiveMessage", "将用备份覆盖本机设置和同一条目的成就译文，并暂停本机云同步。") : "",
      render(box) {
        if (offline) {
          archiveInput = vaultField(box, tr("settings.cloud.archiveFile", "加密备份文件"), document.createElement("input"));
          archiveInput.type = "file";
          archiveInput.accept = ".json,application/json";
          archiveInput.addEventListener("change", () => {
            keyInput.value = "";
            keyInput.parentElement.hidden = true;
            status.textContent = "";
          });
        }
        keyInput = vaultField(box, tr("settings.cloud.recoveryFile", "恢复文件"), document.createElement("input"));
        keyInput.type = "file";
        keyInput.accept = ".json,application/json";
        keyInput.parentElement.hidden = offline;
        status = vaultStatus(box);
      },
      actions: [
        { id: "cancel", label: tr("common.cancel", "取消") },
        { id: "restore", label, primary: true, danger: restoring },
      ],
      async onAction(choice) {
        if (choice !== "restore") return true;
        const needsRecovery = !keyInput.parentElement.hidden;
        const recovery = needsRecovery ? await parseVaultFile(keyInput, 8192) : undefined;
        const archive = offline ? await parseVaultFile(archiveInput, cloud.ARCHIVE_FILE_LIMIT) : undefined;
        if (!active(shadow, stamp)) return true;
        if ((needsRecovery && !recovery) || (offline && !archive)) {
          status.textContent = prompt.resultText({ success: false, code: "vault-file" });
          return false;
        }
        status.textContent = tr("settings.cloud.restoreWorking", "正在验证并处理备份…");
        const target = offline && !steamCard ? { expectedSession: state.session } : deviceTarget(state);
        const files = offline ? { archive, ...(needsRecovery && { recovery }) } : { recovery };
        const reply = await deviceRequest(shadow, stamp, action, target, files);
        if (offline && reply.code === "vault-recovery-required") {
          keyInput.parentElement.hidden = false;
          status.textContent = tr("settings.cloud.restoreNeedsKey", "请再选择与这份备份对应的恢复文件。");
          focusRecovery = true;
          return false;
        }
        if (online && reply.code === "vault-rollback") {
          status.textContent = tr("settings.cloud.restoreRollback", "所选云备份早于本机已验证的版本，无法恢复。");
          return false;
        }
        status.textContent = resultText(reply);
        return reply.action === action;
      },
      onActionSettled() {
        if (!focusRecovery) return;
        focusRecovery = false;
        keyInput.focus();
      },
    });
    if (result !== "restore" || !active(shadow, stamp)) return;
    await refresh(shadow);
    if (active(shadow, stamp)) void dialogs().notice(shadow, { message: offline
      ? tr("settings.cloud.archiveRestored", "已从加密备份恢复本机数据。")
      : online ? tr("settings.cloud.remoteRestored", "已从云端备份恢复本机数据。")
        : tr("settings.cloud.deviceRecovered", "本机已获得授权。可以开启或立即执行云同步。") });
  }

  function deviceButton(parent, action, label, className = "dialog-btn") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.dataset.dialogAction = action;
    button.textContent = label;
    parent.append(button);
  }

  async function manageDevices(shadow, stamp, trigger, { state = view.getSnapshot(), title = tr("settings.cloud.devices", "设备管理") } = {}) {
    const target = deviceTarget(state);
    const label = trigger.textContent;
    trigger.textContent = tr("settings.cloud.deviceChecking", "正在检查设备…");
    let reply;
    try {
      reply = await deviceRequest(shadow, stamp, "device-status", target);
    } finally {
      trigger.textContent = label;
    }
    if (!active(shadow, stamp) || !trigger.isConnected) return;
    const { deviceState, pendingRecoveryId } = reply;
    const hasPending = typeof pendingRecoveryId === "string" && cloud.HASH.test(pendingRecoveryId);
    if (reply.success && (reply.action !== "device-status"
      || !["empty", "unpaired", "approved", "authorized"].includes(deviceState)
      || (pendingRecoveryId !== null && !hasPending))) throw new TypeError("设备管理状态响应无效");
    const enabled = state?.channel?.enabled === true;
    const finishAction = enabled ? "sync" : "enable";
    const finish = tr("settings.cloud.finishPairing", "完成配对");
    const approved = tr("settings.cloud.pairApproved", "旧设备已确认配对。");
    const missing = reply.success && deviceState === "empty";
    const message = !reply.success ? resultText(reply) : missing && enabled
      ? tr("settings.cloud.deviceBackupMissing", "所选位置没有备份。关闭后重新开启云同步可创建备份。")
      : missing ? tr("settings.cloud.backupMissing", "所选位置没有可用的加密备份。")
        : deviceState === "approved" ? approved : "";
    const action = await dialog(shadow, {
      native: true, className: "cloud-device-dialog", title,
      initial: box => box.querySelector("button"),
      render(box) {
        if (message) {
          const note = document.createElement("p");
          note.className = "cloud-device-note";
          note.textContent = message;
          box.append(note);
        }
        const save = tr("settings.cloud.downloadRecovery", "保存恢复文件");
        if (reply.success && deviceState === "authorized") {
          deviceButton(box, "approve-device", tr("settings.cloud.approveDevice", "授权新设备"), "dialog-btn primary");
          const details = document.createElement("details");
          const summary = document.createElement("summary");
          const downloads = document.createElement("div");
          summary.textContent = tr("settings.cloud.backupFiles", "备份文件");
          downloads.className = "cloud-vault-menu cloud-device-downloads";
          deviceButton(downloads, "export-archive", tr("settings.cloud.downloadArchive", "下载加密备份"));
          deviceButton(downloads, "new-recovery", save);
          details.append(summary, downloads);
          box.append(details);
        } else if (reply.success && deviceState === "unpaired") {
          deviceButton(box, "pair-request", tr("settings.cloud.pairRequest", "配对此浏览器"), "dialog-btn primary");
          deviceButton(box, "recover-device", tr("settings.cloud.recoverDevice", "用恢复文件授权"), "dialog-btn cloud-device-link");
        } else if (reply.success && deviceState === "approved") {
          deviceButton(box, finishAction, finish, "dialog-btn primary");
        } else {
          if (missing && !enabled) deviceButton(box, "enable", tr("settings.cloud.enable", "启用云同步"), "dialog-btn primary");
          if (hasPending) deviceButton(box, "new-recovery", save, "dialog-btn cloud-device-link");
        }
      },
      actions: [],
    });
    if (!active(shadow, stamp)) return;
    if (action === "enable" || action === "sync") return applyAction(shadow, { action }, stamp, state, true);
    if (action === "approve-device") return approvePair(shadow, stamp, target);
    if (action === "recover-device") return useRecovery(shadow, stamp, action, state);
    if (action === "export-archive") return downloadArchive(shadow, stamp, target);
    if (action !== "pair-request" && action !== "new-recovery") return;
    const values = action === "new-recovery" && hasPending ? { recoveryId: pendingRecoveryId } : {};
    const result = await deviceRequest(shadow, stamp, action, target, values);
    if (!active(shadow, stamp)) return;
    const failure = resultText(result);
    if (failure) return dialogs().notice(shadow, { message: failure });
    if (result.pairingApproved === true) {
      if (await confirm(shadow, title, approved, finish) === "ok" && active(shadow, stamp)) {
        return applyAction(shadow, { action: finishAction }, stamp, state, true);
      }
      return;
    }
    if (result.pair) return showPairRequest(shadow, result.pair);
    if (result.recovery) {
      saveRecovery(result.recovery);
      await refresh(shadow);
      if (active(shadow, stamp)) {
        return recoveryFollowup(shadow, stamp, result.recovery, { ...target, channelId: result.channelId });
      }
    }
  }

  async function performFrom(shadow, trigger, action) {
    await perform(shadow, action);
    if (active(shadow) && trigger.isConnected && !trigger.disabled) trigger.focus();
  }

  function paintStatus(card, state) {
    const note = card.querySelector("[data-cloud-status]");
    const syncFeedback = card.querySelector("[data-cloud-sync-feedback]");
    const feedback = card.querySelector("[data-cloud-dav-feedback]");
    if (syncFeedback?.textContent && (!state.allowed || !state.channel?.enabled || state.failed || state.meta?.lastError || state.meta?.conflict
      || syncFeedback.dataset.channelId !== state.channel.id || Boolean(state.meta?.dirty) !== (syncFeedback.dataset.tone === "warning"))) {
      syncFeedback.textContent = "";
    }
    note.textContent = status(state);
    note.hidden = !note.textContent || note.textContent === syncFeedback?.textContent
      || (Boolean(feedback.textContent) && !state.meta?.lastError && !state.meta?.conflict);
  }

  function webdavFeedback(form, message, tone = "") {
    const card = form.closest(".settings-cloud-card");
    const feedback = card.querySelector("[data-cloud-dav-feedback]");
    feedback.dataset.tone = tone;
    feedback.textContent = message;
    paintStatus(card, view.getSnapshot() ?? {});
  }

  function fillWebdav(form, dav) {
    testedDavForm = null;
    const { directory, username, password } = form.elements;
    directory.value = dav?.directory ?? "";
    username.value = dav?.username ?? "";
    password.value = "";
    root.STSettingsFields.showCredentialMask(password, dav?.passwordLength);
    for (const input of [directory, username, password]) {
      root.STSettingsFields.acceptEdit(input);
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
    webdavFeedback(form, "");
  }

  async function submitWebdav(shadow, form, saving) {
    const current = cloudTarget();
    const expectedSession = view.getSnapshot()?.session;
    if (form.hidden || !current || form.dataset.channelId !== current.id || (saving && testedDavForm !== form)) return;
    const stamp = openRev;
    const { directory, username, password } = form.elements;
    const visible = () => active(shadow, stamp) && shadow.contains(form) && !form.hidden && view.getSnapshot()?.session === expectedSession;
    const pending = () => visible() && form.dataset.channelId === current.id;
    let invalid;
    await perform(shadow, async () => {
      if (!saving) testedDavForm = null;
      let dav;
      try {
        const address = cloud.webdavDirectory(directory.value).href;
        const values = { directory: address, username: username.value, password: password.value };
        const useSavedPassword = !values.password && password.hasAttribute("data-masked-credential")
          && address === current.dav?.directory && values.username === current.dav.username;
        dav = useSavedPassword ? { ...values, useSavedPassword: true } : cloud.webdavConfig(values);
      } catch (error) {
        if (!["webdav-url", "webdav-credentials"].includes(error.code)) throw error;
        testedDavForm = null;
        invalid = error.code === "webdav-url" ? directory : username;
        if (invalid === username && username.value.trim() && !password.value) invalid = password;
        invalid.setAttribute("aria-invalid", "true");
        invalid.setAttribute("aria-describedby", "st-cloud-dav-feedback");
        webdavFeedback(form, prompt.resultText({ success: false, code: error.code }), "error");
        return;
      }
      const id = root.STLoggerFactory.createOperationId();
      webdavFeedback(form, "");
      if (!saving) {
        // 原生提交的用户手势在这里传给后台，授予站点权限后才提交凭据进行测试
        const permission = await request("authorize-webdav", { directory: dav.directory }, id);
        if (!pending()) return;
        if (!permission.success) {
          webdavFeedback(form, prompt.resultText(permission), "error");
          return;
        }
        webdavFeedback(form, tr("settings.cloud.webdavTesting", "正在测试 WebDAV 连接…"));
      }
      const action = saving ? "configure-webdav" : "test-webdav";
      const result = await request(action, { dav, channelId: current.id, expectedSession }, id);
      if (!result.success) {
        if (result.code === "webdav-test-required") testedDavForm = null;
        if (pending()) webdavFeedback(form, prompt.resultText(result), "error");
        return;
      }
      if (!saving) {
        if (pending()) {
          testedDavForm = form;
          webdavFeedback(form, tr("settings.cloud.webdavTestPassed", "连接测试通过。"), "success");
        }
        return;
      }
      testedDavForm = null;
      await refresh(shadow, { reason: "configure-webdav", operationId: id });
      const state = view.getSnapshot();
      if (visible() && state.channel?.id === result.channelId && !state.failed) {
        fillWebdav(form, state.channel.dav);
        webdavFeedback(form, tr("settings.cloud.webdavSaved", "WebDAV 配置已保存。"), "success");
      }
    }, message => {
      if (pending()) webdavFeedback(form, message, "error");
    });
    if (invalid && pending()) invalid.focus();
  }

  async function perform(shadow, fn, onFailure) {
    if (!active(shadow) || busy) return;
    showSyncResult(shadow);
    busy = true;
    paint(shadow);
    const stamp = openRev;
    try {
      await fn(stamp);
    } catch (error) {
      log.error("settings-cloud-ui-operation-failed", "设置云同步操作失败", { error });
      if (active(shadow, stamp)) {
        const message = resultText({ success: false, code: error?.code });
        if (onFailure) onFailure(message);
        else void dialogs().notice(shadow, { message });
      }
    } finally {
      busy = false;
      paint(shadow);
    }
  }

  function dispose(shadow) {
    if (shadow && shadow !== panelShadow) return;
    unmountCardFrame();
    for (const release of releases.splice(0)) release();
    panelShadow = null;
    reportFrameDraft = undefined;
    testedDavForm = null;
    openRev += 1;
  }

  function bind(shadow, onDraft) {
    if (shadow === panelShadow) return;
    dispose();
    panelShadow = shadow;
    if (privatePage) {
      reportFrameDraft = onDraft;
      const recordEdit = event => {
        const input = event.target;
        if (!event.isTrusted || !input.matches("[data-cloud-dav-form] input")) return;
        const form = input.form;
        root.STSettingsFields.recordEdit(input);
        if (input.name === "password") root.STSettingsFields.showCredentialMask(input, 0);
        testedDavForm = null;
        form.closest(".settings-cloud-card").querySelector("[data-cloud-dav-save]").disabled = true;
        for (const input of form.querySelectorAll("[aria-invalid]")) {
          input.removeAttribute("aria-invalid");
          input.removeAttribute("aria-describedby");
        }
        webdavFeedback(form, "");
        reportFrameDraft?.(true);
      };
      shadow.addEventListener("input", recordEdit);
      shadow.addEventListener("change", recordEdit);
      releases.push(() => {
        shadow.removeEventListener("input", recordEdit);
        shadow.removeEventListener("change", recordEdit);
      });
    }
    if (!embeddedPage) releases.push(root.STMessageBus.listen("SETTINGS_CLOUD_PROMPT", payload => showPrompt(shadow, payload),
      { owner: "settings:cloud", key: "prompt" }).dispose);
    if (privatePage) releases.push(
      view.subscribe(["channel", "logged", "allowed", "meta", "failed"], () => paint(shadow), { key: "render" }).dispose,
      bus.subscribe(event => refresh(shadow, event), {
        owner: "settings:cloud", key: "state", keys: [
          "steam_buff_auth", "steam_buff_membership", cloud.CHANNEL_KEY, cloud.META_KEY,
        ],
      }).dispose,
    );
    const onChange = event => {
      if (!event.target.matches("[data-cloud-provider]") || (embeddedPage && !event.isTrusted)) return;
      const provider = event.target.value;
      void perform(shadow, stamp => applyAction(shadow, { action: "select-provider", provider }, stamp));
    };
    if (privatePage) {
      const onSubmit = event => {
        if (!event.target.matches("[data-cloud-dav-form]")) return;
        event.preventDefault();
        if (embeddedPage && !event.isTrusted) return;
        void submitWebdav(shadow, event.target, event.submitter?.hasAttribute("data-cloud-dav-save") === true);
      };
      shadow.addEventListener("change", onChange);
      shadow.addEventListener("submit", onSubmit);
      releases.push(() => {
        shadow.removeEventListener("change", onChange);
        shadow.removeEventListener("submit", onSubmit);
      });
    }
    root.STRuntime?.current?.()?.registerResource({
      owner: "settings:cloud", key: "ui-bindings", type: "settings-ui", dispose: () => dispose(shadow),
    });
    paint(shadow);
  }

  function handleClick(event, shadow, ctx) {
    const target = event.target.closest("[data-cloud-login],[data-cloud-open],[data-cloud-enabled],[data-cloud-sync],[data-cloud-reset],[data-cloud-devices],[data-cloud-offline],[data-cloud-resolve]");
    if (!target || target.disabled) return false;
    if (embeddedPage && !event.isTrusted) return true;
    if (target.hasAttribute("data-cloud-login")) {
      ctx?.openCat?.("account") || root.STSettingsMenu?.openCat?.("account");
    } else if (!privatePage) {
      if (event.isTrusted && target.hasAttribute("data-cloud-open")) void perform(shadow, async stamp => {
        const result = await prompt.openSettings();
        if (!result.success && active(shadow, stamp)) void dialogs().notice(shadow, { message: prompt.resultText(result) });
      });
    } else if (embeddedPage && !steamCard && target.matches("[data-cloud-devices],[data-cloud-offline],[data-cloud-reset]")) {
      const intent = target.hasAttribute("data-cloud-devices") ? "devices" : target.hasAttribute("data-cloud-offline") ? "restore" : "reset";
      void perform(shadow, stamp => openCloudConfirmation(shadow, stamp, intent, deviceTarget(view.getSnapshot())));
    } else if (target.hasAttribute("data-cloud-devices")) {
      void performFrom(shadow, target, stamp => manageDevices(shadow, stamp, target));
    } else if (target.hasAttribute("data-cloud-offline")) {
      void performFrom(shadow, target, stamp => chooseRestore(shadow, stamp));
    } else {
      const action = target.hasAttribute("data-cloud-enabled")
        ? (target.getAttribute("aria-checked") === "true" ? "disable" : "enable")
        : (target.hasAttribute("data-cloud-reset") ? "reset" : "sync");
      void perform(shadow, stamp => applyAction(shadow, { action }, stamp));
    }
    return true;
  }

  async function handleCloudConfirmation(shadow, stamp, reply) {
    if (!active(shadow, stamp)) return;
    if (!reply.success) return dialogs().notice(shadow, { message: prompt.resultText(reply) });
    const { intent, channelId, expectedSession, recoveryId } = reply.confirmation;
    await refresh(shadow);
    if (!active(shadow, stamp)) return;
    const state = view.getSnapshot();
    const target = deviceTarget(state);
    if (target.channelId !== channelId || target.expectedSession !== expectedSession) {
      return dialogs().notice(shadow, { message: prompt.resultText({ success: false, code: "channel-changed" }) });
    }
    if (intent === "devices") {
      const trigger = shadow.querySelector("[data-cloud-devices]");
      if (!trigger || trigger.disabled || trigger.hidden) return dialogs().notice(shadow, { message: status(state) });
      return performFrom(shadow, trigger, current => manageDevices(shadow, current, trigger));
    }
    if (intent === "restore") return perform(shadow, current => chooseRestore(shadow, current, state));
    if (intent === "reset") return perform(shadow, current => applyAction(shadow, { action: "reset" }, current, state));
    if (intent === "conflict") return perform(shadow, current => applyAction(shadow, { action: "sync" }, current, state));
    if (intent !== "recovery") throw new Error("云同步确认操作无效");
    return perform(shadow, current => savePendingRecovery(shadow, current, target, recoveryId));
  }

  async function notifyOpen() {
    const shadow = panelShadow, stamp = ++openRev;
    if (!privatePage) mountCardFrame(shadow);
    try {
      if (privatePage && !embeddedPage && !confirmationRead) {
        confirmationRead = true;
        const requestId = new URL(root.location.href).searchParams.get("cloudRequest");
        if (requestId) {
          const confirmation = await request("take-private-confirmation", { requestId });
          await handleCloudConfirmation(shadow, stamp, confirmation);
          return;
        }
      }
      lifecycleOpen = true;
      const result = await request("sync", { reason: "open-settings" });
      if (result.prompt) await showPrompt(shadow, result.prompt, stamp);
    } catch (error) {
      log.warn("settings-cloud-open-failed", "打开设置时检查云同步失败", { error });
    }
  }

  async function notifyClose() {
    openRev += 1;
    showSyncResult(panelShadow);
    unmountCardFrame();
    const form = panelShadow?.querySelector("[data-cloud-dav-form]");
    if (form) {
      const current = cloudTarget();
      fillWebdav(form, form.dataset.channelId === current?.id ? current?.dav : null);
    }
    if (!lifecycleOpen) return;
    lifecycleOpen = false;
    try {
      await request("sync", { reason: "debounce", settingsClosed: true });
    } catch (error) {
      log.warn("settings-cloud-close-failed", "关闭设置时同步失败", { error });
    }
  }

  const api = Object.freeze({ ready: true, html, htmlSync, preload, refresh, bind, dispose, handleClick, showPrompt, notifyOpen, notifyClose,
    hasFrameDraft: () => cardFrame?.pending === true, searchFields, searchTarget, locateSearch });
  settings.cloudUi = api;
  root.STSettingsCloudUi = api;
})(globalThis);
