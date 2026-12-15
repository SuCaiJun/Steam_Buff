/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 系统工具的账号、备份与诊断操作
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const values = root.STBackgroundSettingsValues;
  const { plan, patch, localFile, recheck, publishResult } = root.STBackgroundSettingsResources;
  const { invalid, locked, label } = values;
  const tr = (...args) => root.STI18n.text(...args);
  const storage = () => root.STSettings.storage;
  const cloud = () => root.STSettingsCloud;
  const jobs = new Map();

  function authIdentity() {
    return storage().getAuthIdentity({ strict: true, withSettingsCloud: true });
  }

  async function accountIdentity() {
    const { userId, auth } = await authIdentity();
    return { userId, session: await root.STAuthSession.fingerprint(auth) };
  }

  async function accountState() {
    const { userId, session } = await accountIdentity();
    const membership = await storage().getMembership({ strict: true });
    return { loggedIn: Boolean(session), userId,
      membership: { active: membership.active, identity: membership.identity, features: membership.features } };
  }

  function openAccount(action, expectedAccount, signal) {
    signal.throwIfAborted();
    const id = crypto.randomUUID();
    const url = new URL(root.chrome.runtime.getURL("settings/center.html"));
    url.searchParams.set("category", "account");
    url.searchParams.set("systemAccount", id);
    return new Promise((resolve, reject) => {
      let tabId, sender;
      let assigned;
      const opened = new Promise(resolve => { assigned = resolve; });
      const dispose = () => {
        assigned();
        jobs.delete(id);
        root.chrome.tabs.onRemoved.removeListener(onRemoved);
        root.chrome.tabs.onUpdated.removeListener(onNavigated);
        signal.removeEventListener("abort", onAbort);
      };
      const fail = error => { dispose(); reject(error); };
      const onAbort = () => fail(signal.reason);
      const onRemoved = removed => {
        if (tabId === removed) fail(new Error("账号操作未完成，设置页已关闭"));
      };
      const onNavigated = (tab, change) => {
        if (tab === tabId && sender && change.status === "loading") fail(new Error("账号操作未完成，设置页已重新打开"));
      };
      jobs.set(id, {
        async read(from) {
          await opened;
          signal.throwIfAborted();
          if (!jobs.has(id) || !Number.isInteger(tabId) || from.tab?.id !== tabId ||
              typeof from.documentId !== "string" || sender && from.documentId !== sender) return null;
          try {
            if (!await root.STSystemTools.enabled(root.STSystemTools.SETTINGS_ID))
              throw locked("「设置中心管理」已暂停");
            if (!values.same(expectedAccount, await accountIdentity())) throw accountChanged();
            signal.throwIfAborted();
            sender = from.documentId;
            return { action, expectedAccount };
          } catch (error) {
            fail(error);
            throw error;
          }
        },
        async done(from, result) {
          if (from.tab?.id !== tabId || from.documentId !== sender) throw locked("账号操作页面已变化");
          if (result === "session-changed") { fail(accountChanged()); return; }
          if (result === "error") { fail(new Error("账号操作失败，请查看设置页面")); return; }
          try {
            const state = await accountState();
            if (action === "logout" && state.loggedIn || action === "login" && result !== "opened")
              throw new Error("账号操作结果未确认");
            dispose();
            resolve({ status: action === "login" ? "waiting" : action === "profile" ? "opened"
              : result === "local-only" ? "partial" : "completed", value: state,
              ...(result === "local-only" && { reason: tr("settings.account.localLogoutOnly", "已退出本机登录，但远端退出失败。") }) });
          } catch (error) { fail(error); }
        },
      });
      signal.addEventListener("abort", onAbort, { once: true });
      root.chrome.tabs.onRemoved.addListener(onRemoved);
      root.chrome.tabs.onUpdated.addListener(onNavigated);
      root.chrome.tabs.create({ url: url.href, active: true }).then(tab => {
        if (!Number.isInteger(tab?.id)) { fail(new Error("账号操作页面未能打开")); return; }
        tabId = tab.id;
        assigned();
      }, fail);
    });
  }

  function accountChanged() {
    return Object.assign(new Error("登录账号已变化，请重新确认账号操作"), { code: "SETTINGS_ACCOUNT_CHANGED" });
  }

  const account = {
    get: accountState,
    async prepare(change, { signal }) {
      const expected = await accountIdentity();
      const before = { loggedIn: Boolean(expected.session), userId: expected.userId };
      return plan(change, before, change.action, async (_local, diagnostics) => {
        await diagnostics.beforeCloudWrite();
        if (!values.same(expected, await accountIdentity())) throw accountChanged();
        if (change.action === "login" && before.loggedIn || change.action === "logout" && !before.loggedIn)
          return { status: "unchanged" };
        return openAccount(change.action, expected, signal);
      }, { confirm: true });
    },
  };

  const cloudState = async () => {
    const [{ channel, meta }, { auth, userId }] = await Promise.all([
      cloud().readChannel({ includePasswordLength: true }), authIdentity(),
    ]);
    const session = auth && await root.STAuthSession.fingerprint(auth);
    const current = channel?.userId === userId && channel?.session === session ? channel : null;
    return { current, session, meta: current ? meta : cloud().emptyMeta() };
  };

  function publicCloud({ current, meta }) {
    return { provider: current?.provider ?? null, enabled: current?.enabled === true,
      ...(current?.dav && { directory: current.dav.directory, username: current.dav.username,
        passwordConfigured: current.dav.passwordLength > 0 }),
      dirty: meta.dirty === true, conflict: meta.conflict };
  }

  function syncPending(action) {
    if (action === "conflict") return { nextActions: ["use-cloud", "use-local"] };
    if (action === "upgrade" || action === "remote-deleted") return {};
    return undefined;
  }

  async function cloudAction(action, scoped, details, context, diagnostics) {
    await diagnostics.beforeCloudWrite();
    if (!scoped.session && action !== "restore-archive") throw locked("请先在设置中心登录账号");
    const result = await root.STBackgroundSettingsSync.run({ action, reason: "manual", operationId: diagnostics.operationId,
      channelId: scoped.current?.id ?? null, ...(scoped.session && { expectedSession: scoped.session }),
      beforeSystemWrite: diagnostics.beforeCloudWrite, ...details });
    if (result.success !== true) throw Object.assign(new Error(result.error || result.message || "设置云同步操作失败"),
      { code: result.code, cloudCleared: result.cloudCleared });
    for (const [key, prefix] of [["pair", "steam-buff-device-pair"], ["recovery", "steam-buff-recovery"], ["archive", "steam-buff-backup"]])
      if (result[key]) context.deliverFile({ filename: prefix + ".json", data: JSON.stringify(result[key], null, 2) });
    const actualAction = result.action ?? action;
    const pending = syncPending(actualAction);
    return { action: actualAction, ...(pending && { pending }), ...(result.deviceState && { deviceState: result.deviceState }),
      ...(result.skipped && { skipped: true, reason: result.reason }),
      ...(result.pendingRecoveryId && { pendingRecoveryId: result.pendingRecoveryId }),
      ...(result.pairingApproved && { pairingApproved: true }) };
  }

  function parseLocal(input, maxBytes) {
    if (!input || new TextEncoder().encode(input).length > maxBytes) throw invalid("请选择有效的备份或授权文件");
    return cloud().parseJson(input);
  }

  const cloudAdapter = {
    async get({ target, entry }, context) {
      const current = await cloudState();
      if (target === undefined) return publicCloud(current);
      if (target !== "devices") throw invalid("云同步查询目标无效");
      if (!current.session) throw locked("请先在设置中心登录账号");
      if (context.mode === "ask") {
        const decision = await context.requestApproval({ operations: [], parameters: {}, items: [],
          settings: [{ label: label(entry), target: current.current?.provider, after: tr("settings.cloud.deviceManage", "查询设备管理状态") }] });
        if (!decision || decision.approved === false) return { status: "skipped", declined: true };
      }
      return cloudAction("device-status", current, {}, context, { beforeCloudWrite: async () => {
        context.signal.throwIfAborted();
        if (!await root.STSystemTools.enabled(root.STSystemTools.SETTINGS_ID)) throw locked("「设置中心管理」已暂停");
      },
        operationId: root.STLoggerFactory.createOperationId() });
    },
    async prepare(change, context) {
      const { action, value, credential } = change;
      const before = await cloudState();
      if (!before.session && action !== "restore-archive") throw locked("请先在设置中心登录账号");
      const resolveConflict = ["use-cloud", "use-local"].includes(action);
      if (resolveConflict && !before.meta.pending?.ticket) throw invalid("当前没有等待处理的云同步冲突");
      const actionsWithFiles = {
        "approve-device": [localFile(change, "pair", tr("settings.cloud.pairCode", "设备配对请求"))],
        "recover-device": [localFile(change, "recovery", tr("settings.cloud.recoveryFile", "恢复文件"))],
        "restore-remote": [localFile(change, "recovery", tr("settings.cloud.recoveryFile", "恢复文件"))],
        "restore-archive": [localFile(change, "archive", tr("settings.cloud.archiveFile", "加密备份文件")),
          ...(change.recoveryAttachment === undefined ? [] : [localFile(change, "recovery", tr("settings.cloud.recoveryFile", "恢复文件"), change.recoveryAttachment)])],
      };
      const configure = action === "update" || action === "test-webdav";
      const fields = configure && value !== undefined
        ? patch(value, action === "update" ? ["provider", "enabled", "directory", "username"] : ["directory", "username"]) : {};
      if (action === "update" && !Object.keys(fields).length && !credential) throw invalid("请指定要修改的云同步设置");
      if (fields.provider !== undefined && !cloud().PROVIDERS.includes(fields.provider) ||
          fields.enabled !== undefined && typeof fields.enabled !== "boolean") throw invalid("同步提供商或开关无效");
      const webdav = action === "test-webdav" || fields.directory !== undefined || fields.username !== undefined || credential === "replace";
      if (credential === "clear") throw invalid("清除 WebDAV 凭据请使用删除远端备份或切换备份通道的现有流程");
      if (webdav && fields.provider && fields.provider !== "webdav") throw invalid("WebDAV 凭据只能用于 WebDAV 备份位置");
      const directory = webdav ? cloud().webdavDirectory(fields.directory ?? before.current?.dav?.directory).href : undefined;
      const username = fields.username ?? before.current?.dav?.username;
      if (webdav && (!username || typeof username !== "string")) throw invalid("请填写 WebDAV 用户名");
      const replace = webdav && (credential === "replace" || directory !== before.current?.dav?.directory
        || username !== before.current?.dav?.username);
      const inputs = replace ? [values.credentialInput(change, "password", { directory, username }, "password",
        tr("settings.cloud.webdavPassword", "密码或应用密码"))] : actionsWithFiles[action];
      const provider = fields.provider ?? (webdav ? "webdav" : undefined);
      const switchProvider = action === "update" && provider && provider !== before.current?.provider;
      // 切换通道会先关闭同步，当前 WebDAV 的密码变更也会使已启用的同步关闭
      const changesSync = action === "update" && replace && (switchProvider || before.current?.enabled);
      const after = !configure ? action : { ...fields, ...(webdav && { provider, directory, username }),
        ...(replace && { password: values.credentialSource(change) }) };
      const approvalAction = fields.enabled === true ? "enable"
        : ["reset", "restore-remote", "restore-archive"].includes(action) ? action : null;
      let note = approvalAction && cloud().approvalText(approvalAction, provider ?? before.current?.provider);
      if (changesSync) {
        const impact = tr("ai_systemTool_davSyncChange", "切换到 WebDAV 或更改连接信息会关闭本机云同步。");
        note = note ? impact + "\n" + note : impact;
      }
      return plan(change, publicCloud(before), after, async (local, diagnostics) => {
        let state = await cloudState();
        recheck([before.session, before.current], [state.session, state.current]);
        if (resolveConflict) recheck(before.meta.pending, state.meta.pending);
        if (configure) {
          const dav = webdav ? { directory, username, password: replace ? local.password : "",
            ...(!replace && { useSavedPassword: true }) } : null;
          if (action === "test-webdav") return { status: "completed",
            value: await cloudAction("test-webdav", state, { dav }, context, diagnostics) };
          let saved = false;
          let activation;
          try {
            if (switchProvider) {
              await cloudAction("select-provider", state, { provider }, context, diagnostics);
              saved = true;
              state = await cloudState();
            }
            if (webdav) {
              await cloudAction("test-webdav", state, { dav }, context, diagnostics);
              await cloudAction("configure-webdav", state, { dav }, context, diagnostics);
              saved = true;
              state = await cloudState();
            }
            if (fields.enabled !== undefined && fields.enabled !== (state.current?.enabled === true))
              activation = await cloudAction(fields.enabled ? "enable" : "disable", state, { consent: true }, context, diagnostics);
          } catch (error) {
            const current = await cloudState();
            if (!saved && values.same(state.current, current.current)) throw error;
            return { status: "partial", code: error.code, reason: error.message, value: publicCloud(current) };
          }
          const value = publicCloud(await cloudState());
          return activation?.pending ? { status: "waiting", value: { ...value, activation } } : publishResult(value);
        }
        const { ARCHIVE_FILE_LIMIT } = cloud();
        const details = {
          ...(local.pair && { pair: parseLocal(local.pair, 8192) }),
          ...(local.archive && { archive: parseLocal(local.archive, ARCHIVE_FILE_LIMIT) }),
          ...(local.recovery && { recovery: parseLocal(local.recovery, 8192) }),
          ...(change.target && ["recovery-saved", "new-recovery"].includes(action) && { recoveryId: change.target }),
          ...(resolveConflict && { ticket: before.meta.pending.ticket }),
        };
        try {
          const result = await cloudAction(action, state, details, context, diagnostics);
          return { status: result.skipped ? "skipped" : result.pending ? "waiting" : "completed", value: result };
        } catch (error) {
          if (!error.cloudCleared && !["restore-settings-partial", "restore-achievements-interrupted"].includes(error.code))
            throw error;
          return { status: "partial", code: error.code, reason: error.message, ...(error.cloudCleared && { value: { remoteDeleted: true } }) };
        }
      }, { confirm: change.secret === undefined || Object.keys(fields).length > 0 || changesSync, inputs, note,
        permission: directory ? root.STAI.hostPermissionPattern(directory) : null });
    },
  };

  const backup = {
    get() { return { sections: root.STSettings.backup.SECTIONS }; },
    async prepare(change, context) {
      const { action } = change, backup = root.STSettings.backup;
      return plan(change, undefined, action === "export"
        ? tr("about.backup.exportConfirmMessage", "导出的设置文件包含 API 密钥，请在本机保管。")
        : tr("about.backup.confirmImport", "导入设置会覆盖相应配置"),
      async (local, diagnostics) => {
        await diagnostics.beforeCloudWrite();
        if (action === "export") {
          const result = await backup.exportPackage();
          context.deliverFile({ filename: result.filename, data: result.data });
          return { status: "completed" };
        }
        const preview = backup.inspectPackage(local.backup);
        const decision = await context.requestApproval({ operations: [], parameters: {}, items: [],
          settings: [{ label: label(change.entry), action: "import", after: preview.stats }] });
        if (!decision || decision.approved === false) return { status: "skipped" };
        await diagnostics.beforeCloudWrite();
        try {
          const applied = await backup.importPackage(preview.package, diagnostics);
          return publishResult({ sections: applied.sections, stats: applied.stats });
        } catch (error) {
          if (!error.savedSections?.length) throw error;
          return { status: "partial", value: { savedSections: error.savedSections, failedSections: error.failedSections }, reason: error.message };
        }
      }, { confirm: true, inputs: action === "import" ? [localFile(change, "backup", tr("about.card.backup.title", "设置备份"))] : [] });
    },
  };

  const diagnosticsAdapter = {
    async get() { return root.STBackgroundLogger.stats(); },
    async prepare(change, context) {
      return plan(change, undefined, change.action, async (_local, diagnostics) => {
        await diagnostics.beforeCloudWrite();
        if (change.action === "clear") return publishResult(await root.STBackgroundLogger.clear());
        const output = await root.STBackgroundLogger.exportLogs();
        context.deliverFile({ filename: "steam-buff-diagnostics.json", data: JSON.stringify(output, null, 2) });
        return { status: "completed" };
      }, { confirm: true });
    },
  };

  const about = {
    get() { return { version: root.chrome.runtime.getManifest().version }; },
    async prepare(change, context) {
      return plan(change, undefined, change.action, async () => ({ status: "completed", value: await context.checkUpdates() }));
    },
  };

  async function accountMessage(request, sender) {
    const job = jobs.get(request.id);
    if (!job) throw locked("账号操作已失效");
    if (request.action === "read") {
      const action = await job.read(sender);
      if (!action) throw locked("账号操作页面无效");
      return action;
    }
    if (request.action !== "done" || !["ok", "error", "opened", "local-only", "session-changed"].includes(request.result))
      throw invalid("账号操作状态无效");
    await job.done(sender, request.result);
    return true;
  }

  root.STBackgroundSettingsManagement = Object.freeze({
    adapters: { account, cloud: cloudAdapter, backup, diagnostics: diagnosticsAdapter, about }, accountMessage,
  });
})(globalThis);
