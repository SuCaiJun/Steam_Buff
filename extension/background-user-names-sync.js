/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 独立名称待上传批量同步
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

// 每两分钟处理当前账号能提交的 pending、额度恢复和待读回状态
// 待上传全被额度拦住时仍拉一次云端状态，额度或确认集变化后同一轮再提交
// 同步绑定本次登录会话。403 暂停云同步，账号中心才能确认独立名称权益失效
// 独立名称或权益没开时只看登录和开关，不读名册
// 批量 /submit 入队后，要等该账号的云端快照对上才清 pending
// 入队后的临时读取失败只用已有 alarm 恢复读取，预算随账号快照写入
// 响应里的 rejected 只停止入队时已确定、且仍与当前待上传一致的项；没有该字段或快照 unchanged 都不表示已处理
// 名册只有这一条写路径，保存、合并和上传写回都排进同一条队列，读到最新槽之后才修改
((root) => {
  "use strict";

  if (root.STBackgroundUserNamesSync?.ready) {
    return;
  }

  const store = root.STUserNamesSnapshot;
  if (!store) {
    throw new Error("shared/user-names-snapshot.js must load before background-user-names-sync.js");
  }

  const CFG = root.STConfig;
  const ALARM = "steam-buff-user-names";
  const COMMIT_TYPE = "USER_NAMES_COMMIT";
  const PERIOD_MIN = 2;
  const IDLE_CHECK = "st.buff.names.idle";
  const IDLE_MS = 10 * 60_000;
  const FETCH_TIMEOUT_MS = 20_000;
  const CENTER_TIMEOUT_MS = 8_000;
  const READ_RECOVERY_MAX = 3;
  const TRANSIENT_READ_CODES = new Set([408, 429, 500, 502, 503, 504]);
  const SNAPSHOT_KEY = "st.userNames.snapshot";
  const MODE_KEY = `st.settings.${root.STConfig.libraryNameMode.key}.value`;
  const MEMBERSHIP_KEY = "steam_buff_membership";
  const AUTH_KEY = "steam_buff_auth";
  const log = root.STLoggerFactory.createLogger("background", "library-independent-name");
  let inflight = null;
  let client = null;
  const entitlementChecks = new Map();
  // 前一个写完才开始下一个，队列外先读到的旧快照不能直接写回
  let writeChain = Promise.resolve();

  function storageApi() {
    return root.STSettings?.storage || null;
  }

  function authClient() {
    if (!client) {
      client = root.STAuthClient?.createClient?.({
        storage: storageApi(),
        refreshUrl: CFG.loginAuth("/auth/refresh"),
      }) || null;
    }
    return client;
  }

  function writeLocal(data) {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.set(data, () => {
          resolve(!chrome.runtime.lastError);
        });
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "extension", feature: "background-user-names-sync", event: "write-local-failed", message: "扩展后台或桥接处理失败", level: "error", phase: "writeLocal" });
        resolve(false);
      }
    });
  }

  function loginError(message) {
    const error = new Error(message);
    error.code = 401;
    return error;
  }

  function ownerFrom(stored) {
    const membership = stored[MEMBERSHIP_KEY];
    const auth = root.STAuthSession.businessAuth(membership, stored[AUTH_KEY]);
    return {
      ownerId: store.signedInUserId(membership, auth),
      sessionKey: root.STAuthSession.authKey(auth),
      auth,
      membership,
    };
  }

  async function readOwner() {
    return ownerFrom(await readStorage([MEMBERSHIP_KEY, AUTH_KEY]));
  }

  function sameOwner(current, expected) {
    return store.sameUser(current.ownerId, expected.ownerId) && current.sessionKey === expected.sessionKey;
  }

  function checkedOwner(current, owner) {
    if (!sameOwner(current, owner)) {
      throw Object.assign(new Error("账号已切换"), { code: "owner-changed" });
    }
    return current;
  }

  async function assertOwner(owner) {
    return checkedOwner(await readOwner(), owner);
  }

  async function logOwnerChanged(ownerId, operationId, reason) {
    const current = await readOwner();
    log.warn("user-names-owner-changed", "独立名称上传时账号已切换，未写回", {
      operationId,
      ownerId,
      currentUserId: current.ownerId,
      reason,
    });
  }

  // 名称请求的刷新与 401 重发走公共认证客户端，始终绑定发起时的会话
  async function requestFor(owner, method, url, body, operationId, { retry = false, touchAuth = false, recoverRead = false, cloudEdit = false } = {}) {
    const client = authClient();
    const boundOwner = owner.ownerId;
    if (!client || !boundOwner || !owner.sessionKey) {
      throw loginError("请先在设置中登录");
    }
    let result;
    try {
      result = await client.authedRequest(url, {
        method,
        body,
        operationId,
        ownerId: boundOwner,
        sessionKey: owner.sessionKey,
        timeoutMs: touchAuth ? 12_000 : FETCH_TIMEOUT_MS,
        throwOnMissingAuth: true,
        logFailures: false,
        lenientJson: true,
        touchAuth,
        privateRequest: cloudEdit,
        async beforeSend() {
          if (retry) {
            await assertOwner(owner);
            return;
          }
          const stored = await readStorage([MEMBERSHIP_KEY, AUTH_KEY, SNAPSHOT_KEY]);
          checkedOwner(ownerFrom(stored), owner);
          const hold = store.syncHoldOf(stored[SNAPSHOT_KEY]?.byUser?.[boundOwner]?.syncHold);
          if (recoverRead ? hold !== "read-pending" : hold) {
            throw Object.assign(new Error("名称云同步已暂停"), { code: "sync-paused" });
          }
        },
      });
    } catch (error) {
      if (error?.code === "owner-changed") {
        throw error;
      }
      if (Number(error?.status) === 401) {
        throw loginError(error.message || "请先在设置中登录");
      }
      throw error;
    }
    // 单条编辑先核对云端回执，写本地时再复核账号。此处不把本地读取失败当作云端写入失败。
    if (!cloudEdit) await assertOwner(owner);
    const status = result.response?.status;
    const code = status >= 400 ? status : result.code;
    if (code < 200 || code >= 300) {
      const error = new Error(String(result.body?.message || "名称同步失败"));
      error.code = code;
      throw error;
    }
    return result.body;
  }

  function sinceRevision(local) {
    const since = local.revision;
    if (since === "0" && local.confirmedRevision === "0") return since;
    const proved = String(local.confirmedRevision) === String(since) && since > 0;
    // 额度拦住、又还没有这次 revision 的确认集时，不带 sinceRevision，才能拿到全量有名记录
    return since > 0 && (proved || !store.quotaBlocked(local)) ? since : 0;
  }

  function enqueue(task) {
    const run = writeChain.then(task, task);
    writeChain = run.then(() => undefined, () => undefined);
    return run;
  }

  // readUser 和变更函数已返回规范快照，比较时不再重建副本
  function unchanged(left, right) {
    return JSON.stringify(left) === JSON.stringify(right);
  }

  function readStorage(keys) {
    return new Promise((resolve, reject) => {
      try {
        chrome.storage.local.get(keys, (data) => {
          const failure = chrome.runtime.lastError;
          if (failure) {
            const error = new Error(failure.message || "本地存储读取失败");
            error.code = "read-failed";
            reject(error);
            return;
          }
          if (!data || typeof data !== "object" || Array.isArray(data)) {
            const error = new Error("本地存储读取失败");
            error.code = "read-failed";
            reject(error);
            return;
          }
          resolve(data);
        });
      } catch (cause) {
        const error = cause instanceof Error ? cause : new Error("本地存储读取失败");
        if (!error.code) {
          error.code = "read-failed";
        }
        reject(error);
      }
    });
  }

  // 注: 读取失败必须抛出。键不存在才是 missing，两种结果不能再合成同一个空对象
  async function readBook() {
    const data = await readStorage([SNAPSHOT_KEY]);
    if (!Object.hasOwn(data, SNAPSHOT_KEY)) {
      return { missing: true, book: null };
    }
    return { missing: false, book: data[SNAPSHOT_KEY] };
  }

  // 只处理本次已经读到的值。键不存在或值不是对象时从空索引开始，读失败不能进这里
  function indexOf(loaded) {
    const book = loaded?.missing ? null : loaded?.book;
    if (book == null || typeof book !== "object" || Array.isArray(book)) {
      return store.emptyIndex();
    }
    return book;
  }

  // 调用方只能提交变更，函数拿到的是队列里刚读到的槽，不能改成整份替换旧快照
  function mutationFor(op) {
    const kind = String(op?.op || "");
    if (kind === "apply") {
      return (snapshot) => store.applyLocal(snapshot, op.item);
    }
    if (kind === "apply-many" && Array.isArray(op.items)) {
      return snapshot => {
        if (snapshot.userId.startsWith("V2:") && !op.items.every(item => validCloudItem(item)
          && (item.base === undefined || validCloudItem({ ...item.base, appid: item.appid })))) {
          throw new TypeError("批量名称或编辑原值无效");
        }
        return store.applyLocalMany(snapshot, op.items);
      };
    }
    throw Object.assign(new TypeError("名称变更无效"), { code: "invalid" });
  }

  async function applyOwner(ownerId, mutate, { requireCustomNames = false, requireDlc = false, sessionKey = "", confirmedDenied = false, usage } = {}) {
    const id = store.userIdOf(ownerId);
    if (!id) {
      const error = new Error("缺少账号身份");
      error.code = 401;
      throw error;
    }
    if (typeof mutate !== "function") {
      throw new TypeError("名称变更无效");
    }
    let loaded;
    try {
      loaded = await readBook();
    } catch (error) {
      log.error("user-names-read-failed", "独立名称快照读取失败，已停止写入", {
        ownerId: id,
        error,
      });
      return { ok: false, reason: "read-failed" };
    }
    const currentOwner = await readOwner();
    if (!store.sameUser(currentOwner.ownerId, id) || (sessionKey && currentOwner.sessionKey !== sessionKey)) {
      return { ok: false, reason: "owner-changed" };
    }
    if (requireCustomNames) {
      const rights = root.STSettingsMembership.normalize(currentOwner.membership, currentOwner.auth).permissions;
      if (rights.customNames !== true) return { ok: false, reason: "entitlement-denied" };
      if (requireDlc && rights.dlcNames !== true) {
        return { ok: false, reason: "entitlement-denied", message: root.STI18n.text("steam.dlcNames.disabled", "当前权益未开放 DLC 名称") };
      }
    }
    // 当前账号没变化就不写回，其他账号的槽留到真正写入时再整理
    const index = indexOf(loaded);
    const current = store.readUser(index, id);
    current.userId = id;
    const next = mutate(current);
    const updates = {};
    if (!unchanged(current, next)) {
      updates[SNAPSHOT_KEY] = store.writeUser(index, id, next);
    }
    // 仅在同步页通过版本核对并实际合入后，同次更新会员用量。被更新版本取代的页不回写
    if (usage && next !== current && currentOwner.membership.updatedAt === usage.verifiedAt) {
      const member = root.STAccountProfile.withNameUsage(currentOwner.membership, usage.body);
      if (member !== currentOwner.membership) updates[MEMBERSHIP_KEY] = member;
    }
    if (confirmedDenied) {
      const membership = currentOwner.membership;
      if (membership.permissions?.customNames !== false || membership.features?.customNames !== false) {
        // 从刚核对过身份的快照仅更新这一项，保留其他权益与会话凭据
        updates[MEMBERSHIP_KEY] = {
          ...membership,
          permissions: { ...membership.permissions, customNames: false },
          features: { ...membership.features, customNames: false },
        };
      }
    }
    if (Object.keys(updates).length && !await writeLocal(updates)) {
      return { ok: false, reason: "write-failed" };
    }
    return { ok: true, snapshot: updates[SNAPSHOT_KEY]?.byUser[id] || current };
  }

  function commitOwner(ownerId, mutate, options) {
    // 与切换时的待核对标记串行，避免快照的读改写覆盖另一侧刚提交的结果
    return enqueue(() => root.STAuthClient.exclusive(() => applyOwner(ownerId, mutate, options)));
  }

  async function verifyCustomNames(owner, operationId) {
    const current = await assertOwner(owner);
    if (!current.auth?.access_token) {
      throw loginError("缺少账号中心复核凭据");
    }
    // 复核只使用当前会话已持有的 access token。复核失败不能触发刷新或清理登录态。
    const client = authClient();
    const response = await client.fetchBg({
      url: CFG.steamBuff("/user/center"),
      method: "GET",
      headers: { Accept: "application/json", Authorization: `Bearer ${current.auth.access_token}` },
      allowHttpError: true,
      timeoutMs: CENTER_TIMEOUT_MS,
      operationId,
    }, { logFailures: false });
    if (!response.ok) {
      throw Object.assign(new Error("账号中心复核请求失败"), { code: response.status });
    }
    const body = client.parseJson(response.data);
    if (body?.code !== 200
      || !store.sameUser(body?.user?.id, owner.ownerId)
      || typeof body?.permissions?.customNames !== "boolean") {
      throw new Error("账号中心未返回当前账号的明确名称权益");
    }
    if (body.permissions.customNames) return;

    const result = await commitOwner(owner.ownerId, (snapshot) => ({ ...snapshot, allowed: false }), {
      sessionKey: owner.sessionKey,
      confirmedDenied: true,
    });
    if (!result.ok) {
      throw Object.assign(new Error("独立名称权益复核未能写回"), { code: result.reason });
    }
    log.warn("user-names-entitlement-denied", "账号中心已确认独立名称权益失效", {
      operationId,
      ownerId: owner.ownerId,
    });
  }

  function recheckCustomNames(owner, operationId) {
    let check = entitlementChecks.get(owner.sessionKey);
    if (!check) {
      check = verifyCustomNames(owner, operationId).catch((error) => {
        log.warn("user-names-entitlement-check-failed", "未能复核独立名称权益，保留本地权益", {
          operationId,
          ownerId: owner.ownerId,
          error,
        });
      }).finally(() => entitlementChecks.delete(owner.sessionKey));
      entitlementChecks.set(owner.sessionKey, check);
    }
    return check;
  }

  function transientReadFailure(error) {
    return TRANSIENT_READ_CODES.has(Number(error?.status ?? error?.code))
      || error?.name === "TimeoutError"
      || (error?.name === "TypeError" && (error.phase === "network" || error.phase === "response-read"));
  }

  async function pauseSync(owner, stage, operationId, reason, { forbidden = false, retry = false, recoverRead = false, rejectedId, requestId, limited } = {}) {
    const hold = recoverRead ? "read-pending" : stage;
    let newHold = false;
    const result = await commitOwner(owner.ownerId, (snapshot) => {
      // 确认被权益或 API 额度拒绝的新提交没有服务端任务，只移除该编号，保留原内容和其他待办
      if (rejectedId && snapshot.submission) {
        const keep = snapshot.submission.filter(job => job.request.operation_id !== rejectedId);
        snapshot = { ...snapshot, submission: keep.length ? keep : undefined };
      }
      if (snapshot.syncHold && (snapshot.syncHold !== "read-pending" || hold === "read-pending")) return snapshot;
      newHold = true;
      return { ...snapshot, syncHold: hold, readRecoveryAttempts: undefined };
    }, { sessionKey: owner.sessionKey });
    if (!result.ok) return result;
    if (newHold || (forbidden && retry)) {
      log.warn("user-names-sync-paused", recoverRead ? "独立名称待读回云端结果" : "独立名称云同步已暂停", {
        operationId, requestId,
        ownerId: owner.ownerId,
        stage,
        reason,
        status: forbidden ? 403 : limited?.status,
      });
    }
    // V2 由业务请求层合并复核，旧接口仍走原来的账号中心
    if (forbidden && owner.auth.version !== "V2" && (newHold || retry)) await recheckCustomNames(owner, operationId);
    return { ok: false, reason: "sync-paused", code: forbidden ? 403 : limited?.code,
      message: limited?.message, kept: true, requestId };
  }

  function syncMode(stored) {
    return CFG.effectiveLibraryNameMode({
      [CFG.libraryNameMode.key]: stored[MODE_KEY],
      customNamesAllowed: CFG.customNamesAllowed(stored[MEMBERSHIP_KEY]),
    });
  }

  function validCloudItem(item) {
    return Number.isSafeInteger(item?.appid) && item.appid > 0
      && ["custom_name", "mnemonic", "pinyin"].every(key => typeof item[key] === "string")
      && typeof item.mnemonic_locked === "boolean" && typeof item.pinyin_locked === "boolean"
      && Array.isArray(item.aliases) && item.aliases.every(alias => typeof alias === "string");
  }

  async function editCloudItem(owner, edit, operationId) {
    const { item, remove, independent } = edit;
    const { ownerId, sessionKey } = owner;
    const options = { sessionKey, requireCustomNames: true };
    const current = await commitOwner(ownerId, snapshot => snapshot, options);
    if (!current.ok) return current;
    const previous = current.snapshot.pending[String(item.appid)];
    const previousPending = previous ? store.payloadFingerprint(previous) : null;
    // 独立名称的离线编辑沿用本地待办。已存在的离线输入须保留原基线，不能借普通保存跳过冲突
    if (owner.auth.version === "V2") {
      // 解决冲突也只覆盖已编辑字段，整条导入和明确删除保留完整意图
      const patch = root.STBuff.namePatch(item, edit.base, edit.resolve ? previous?.fields : undefined);
      if (Object.keys(patch).length === 1) {
        if (independent && previous) return commitOwner(ownerId, snapshot => store.applyLocal(snapshot, item, patch), options);
        return independent ? current : { ok: true, cloudEdited: true, localSynced: true };
      }
      if (independent && !edit.resolve && (edit.offline || current.snapshot.syncHold || previous)) {
        return commitOwner(ownerId, snapshot => store.applyLocal(snapshot, item, patch), options);
      }
      if (edit.resolve) {
        if (current.snapshot.syncErrors[item.appid]?.conflict !== true || previousPending !== edit.fingerprint)
          throw Object.assign(new Error("待核对的名称已变化，请刷新"), { code: "stale-read" });
        // 只在用户核对离线冲突时确认两侧仍是预览内容，普通保存无需事前读
        const info = await root.STBuff.invoke(owner.auth, "names/get", { body: { appid: item.appid }, operationId });
        if (store.payloadFingerprint(info) !== edit.remote) throw Object.assign(new Error("云端名称已变化，请重新核对"), { code: "stale-read" });
        if (edit.resolve === "cloud") {
          return commitOwner(ownerId, snapshot => store.confirmCloudItem(snapshot, info, null, previousPending), options);
        }
      }
      let receipt;
      try {
        receipt = await root.STBuff.invoke(owner.auth, remove ? "names/delete" : "names/save", { body: patch, operationId });
      } catch (error) {
        // 仅已受理的待入库条目转交原任务核对。其他失败保持编辑器草稿，不以批量接口重放
        if (!independent || error.code !== "waiting_catalog") throw error;
        return commitOwner(ownerId, snapshot => {
          const pending = snapshot.pending[item.appid];
          const same = (pending ? store.payloadFingerprint(pending) : null) === previousPending;
          const next = same ? store.applyLocal(snapshot, item, patch) : { ...snapshot };
          // 原任务只关联发送过的值，不能把传输中产生的批量草稿登记成旧任务的内容
          const payload = same ? next.pending[item.appid] : item;
          const entry = { request: { operation_id: error.operationId }, batch: [payload], catalog: true };
          next.submission = [...(snapshot.submission ?? []), entry];
          return store.blockPendingBatch(next, [{ payload, waitingCatalog: true, message: error.message }]);
        }, options);
      }
      const record = remove ? item : receipt;
      const saved = await commitOwner(ownerId, snapshot => {
        const next = store.confirmCloudItem(snapshot, record, null, edit.resolve ? previousPending : null);
        // 设置中心只显示云端记录，不代表用户放弃了这款游戏的本地草稿
        if (!independent && previous && next.pending[item.appid]) {
          return store.blockPendingBatch(next, [{ payload: previous, conflict: true, message: "云端名称已变化" }]);
        }
        return next;
      }, options);
      if (independent || saved.reason === "owner-changed") return saved;
      return { ok: true, cloudEdited: true, localSynced: saved.ok };
    }
    const body = await requestFor(owner, "POST", CFG.steamBuff("/user/names"), item, operationId, { retry: true, cloudEdit: true });
    const { record, revision } = body ?? {};
    if (body?.code !== 200 || !validCloudItem(record) || record.appid !== item.appid || typeof record.steam_name !== "string"
      || !Number.isSafeInteger(revision) || revision < 1) {
      throw new TypeError("云端名称操作回执异常，请刷新核对");
    }
    const saved = await commitOwner(ownerId, snapshot => store.confirmCloudItem(snapshot, record, revision, previousPending), options)
      .catch(error => ({ ok: false, reason: "cache-failed", error }));
    if (saved.reason === "owner-changed") return saved;
    if (!saved.ok) log.warn("user-names-cloud-edit-cache-failed", "云端名称已更新，本地名称同步失败", {
      operationId, failure: saved.reason, error: saved.error,
    });
    return { ok: true, cloudEdited: true, localSynced: saved.ok };
  }

  async function handleOperation(request, operationId) {
    const kind = request?.op?.op;
    if (kind === "cloud-edit") {
      const item = request.op.item;
      if (!validCloudItem(item)) throw Object.assign(new TypeError("云端名称变更无效"), { code: "invalid" });
      const owner = await readOwner();
      if (!store.sameUser(owner.ownerId, request.ownerId) || !request.session
        || request.session !== await root.STAuthSession.fingerprint(owner.auth)) {
        return { ok: false, reason: "owner-changed" };
      }
      const { appid, custom_name, mnemonic, pinyin, mnemonic_locked, pinyin_locked, aliases } = item;
      const remove = owner.auth.version === "V2" && request.op.remove === true;
      if (remove && (custom_name || mnemonic || pinyin || aliases.length || mnemonic_locked || pinyin_locked)) {
        throw Object.assign(new TypeError("清空名称不能提交其他内容"), { code: "invalid" });
      }
      const base = request.op.base;
      if (base && (!validCloudItem(base) || base.appid !== appid)) throw new TypeError("名称原值无效");
      return run("settings", owner, operationId, { base, item: { appid, custom_name, mnemonic, pinyin, mnemonic_locked, pinyin_locked, aliases }, remove });
    }
    if (kind === "resolve" || kind === "apply" && String(request.ownerId).startsWith("V2:")) {
      const stored = await readStorage([MODE_KEY, MEMBERSHIP_KEY, AUTH_KEY]);
      const owner = ownerFrom(stored);
      if (!store.sameUser(owner.ownerId, request.ownerId) || owner.auth.version !== "V2" ||
          request.session !== await root.STAuthSession.fingerprint(owner.auth) ||
          syncMode(stored) !== CFG.libraryNameMode.values.INDEPENDENT) return { ok: false, reason: "owner-changed" };
      const { item, offline, choice, fingerprint, remote } = request.op;
      if (!validCloudItem(item) || kind === "resolve" && (!["cloud", "local"].includes(choice) || store.payloadFingerprint(item) !== fingerprint))
        throw Object.assign(new TypeError("名称编辑无效"), { code: "invalid" });
      const base = request.op.base;
      if (kind === "apply" && !validCloudItem({ ...base, appid: item.appid })) throw new TypeError("名称原值无效");
      return run("editor", owner, operationId, { item, base, independent: true, offline: offline === true,
        resolve: kind === "resolve" ? choice : undefined, fingerprint, remote });
    }
    if (kind !== "pull" && kind !== "retry") {
      const mutate = mutationFor(request?.op);
      const owner = await readOwner();
      if (!store.sameUser(owner.ownerId, request.ownerId)
        || (request.session !== undefined && request.session !== await root.STAuthSession.fingerprint(owner.auth))) {
        return { ok: false, reason: "owner-changed" };
      }
      // 异步摘要先完成，队列写入时再用当前会话和权益同步核对，覆盖排队和计算期间的变更。
      const requireDlc = kind === "apply-many" && owner.auth.version === "V2"
        && request.op.items.some(item => item.category === "dlc");
      return commitOwner(owner.ownerId, mutate, { requireCustomNames: true, requireDlc, sessionKey: owner.sessionKey });
    }
    const stored = await readStorage([MODE_KEY, MEMBERSHIP_KEY, AUTH_KEY]);
    const owner = ownerFrom(stored);
    if (!store.sameUser(owner.ownerId, request.ownerId) || !request.session
      || request.session !== await root.STAuthSession.fingerprint(owner.auth)) {
      return { ok: false, reason: "owner-changed" };
    }
    if (kind === "retry") return run("manual", owner, operationId);
    if (syncMode(stored) !== CFG.libraryNameMode.values.INDEPENDENT) {
      return { ok: false, reason: "entitlement-denied" };
    }
    const local = store.readUser(indexOf(await readBook()), owner.ownerId);
    await assertOwner(owner);
    // 初次读取因权限暂停时，用户重新打开编辑器只重读一次，不重放提交或重启后台恢复
    const retry = request.op.reopen === true && owner.auth.version === "V2" && !local.synced && local.syncHold === "read";
    if (local.syncHold && !retry) return { ok: true, snapshot: local };
    const result = await takeCloud(owner, local, operationId, "page", { touchAuth: true, retry });
    return result.done ? result.result : { ok: true, snapshot: result.local };
  }

  function handleMessage(request, sendResponse) {
    const operationId = String(request?.operationId || "");
    const requestId = String(request?.requestId || "");
    handleOperation(request, operationId).then((result) => {
      if (result?.reason === "owner-changed") {
        sendResponse({
          success: false,
          reason: "owner-changed",
          error: "账号已切换",
          code: "owner-changed",
        });
        return;
      }
      if (result?.cloudEdited) {
        sendResponse({ success: true, localSynced: result.localSynced });
        return;
      }
      if (!result?.ok || !result.snapshot) {
        const reason = result?.reason || "write-failed";
        const operation = request?.op?.op;
        sendResponse({
          success: false,
          reason,
          error: result?.message ?? (reason === "entitlement-denied" ? "当前权益不包含自定义名称" :
            operation === "retry" || operation === "pull" ? root.STI18n.text("buff_nameSyncFailed", "名称读取未完成，请重新打开") : "名称本地保存失败"),
          code: result?.code || reason,
          requestId: result?.requestId,
        });
        return;
      }
      // 任务请求与操作编号只在后台存储，页面读取、保存和手动重试均只返回展示用快照
      const snapshot = { ...result.snapshot };
      delete snapshot.submission;
      sendResponse({ success: true, snapshot });
    }).catch((error) => {
      const invalid = error?.code === "invalid";
      log[invalid ? "warn" : "error"](
        invalid ? "user-names-commit-rejected" : "user-names-commit-failed",
        invalid ? "独立名称变更无法识别" : "独立名称操作失败", {
        operationId,
        requestId: error?.requestId ?? requestId,
        error,
      });
      sendResponse({
        success: false,
        error: error?.message || "名称保存失败",
        code: error?.code || "commit-failed",
        status: error?.status, requestId: error?.requestId,
      });
    });
  }

  async function run(reason = "alarm", retryOwner = null, operationId = "", edit = null) {
    if (inflight) {
      if (!edit && !inflight.edit && (!retryOwner || (inflight.owner && sameOwner(retryOwner, inflight.owner)))) return inflight.task;
      // 上一项的错只回给它自己的调用方，后面的显式保存仍应执行。
      await Promise.allSettled([inflight.task]);
      return run(reason, retryOwner, operationId, edit);
    }
    const work = edit ? editCloudItem(retryOwner, edit, operationId) : runOnce(reason, retryOwner, operationId);
    const task = work.finally(() => {
      inflight = null;
    });
    inflight = { task, owner: retryOwner, edit: Boolean(edit) };
    return task;
  }

  function rejectionMessage(value) {
    const message = typeof value === "string" ? value.trim() : "";
    return message || "云端没有收下这项名称";
  }

  // 只认本次提交里、服务端明确给出的永久拒绝，缺 rejected 或快照没变化都不能推断该项已处理
  function permanentRejections(body, batch) {
    if (!Array.isArray(body?.rejected)) {
      return [];
    }
    const byApp = new Map();
    for (const payload of batch) {
      const appid = Number(payload?.appid) || 0;
      if (appid) {
        byApp.set(appid, payload);
      }
    }
    const out = [];
    for (const row of body.rejected) {
      const appid = Number(row?.appid) || 0;
      const code = Number(row?.code) || 0;
      const payload = byApp.get(appid);
      if (!payload || code < 400) {
        continue;
      }
      out.push({ payload, message: rejectionMessage(row?.message) });
    }
    return out;
  }

  async function uploadBatch(owner, batch, operationId, reason, retry) {
    if (!batch.length) {
      return { done: false };
    }
    const { ownerId, sessionKey } = owner;
    try {
      const body = await requestFor(owner, "POST", CFG.steamBuff("/submit"), { items: batch }, operationId, { retry });
      const rejected = permanentRejections(body, batch);
      let stopped = 0;
      if (rejected.length) {
        const committed = await commitOwner(ownerId, (snapshot) => {
          let next = snapshot;
          for (const item of rejected) {
            next = store.blockPending(next, [item.payload], item.message);
          }
          return next;
        }, { sessionKey });
        if (committed.reason === "owner-changed") {
          await logOwnerChanged(ownerId, operationId, reason);
          return { done: true, result: { ok: false, reason: "owner-changed", kept: true } };
        }
        if (committed.reason === "read-failed") {
          return { done: true, result: { ok: false, reason: "read-failed", kept: true } };
        }
        if (!committed.ok) {
          log.warn("user-names-upload-failed", "独立名称永久拒绝写回本地失败", {
            operationId,
            ownerId,
            count: rejected.length,
            reason,
          });
          return { done: true, result: { ok: false } };
        }
        for (const item of rejected) {
          const mark = committed.snapshot?.syncErrors?.[String(item.payload.appid)];
          if (mark?.fingerprint === store.payloadFingerprint(item.payload) && mark.message === item.message) {
            stopped += 1;
          }
        }
        if (stopped) {
          log.warn("user-names-upload-blocked", "独立名称待上传被拒绝，已停止重复提交", {
            operationId,
            count: stopped,
            reason,
          });
        }
      }
      const queued = batch.length - rejected.length;
      if (queued > 0) {
        log.info("user-names-upload-queued", "独立名称待上传已进入云端队列", {
          operationId,
          ownerId,
          count: queued,
          reason,
        });
      }
      return { done: false, accepted: queued > 0 };
    } catch (error) {
      if (error?.code === "owner-changed") {
        await logOwnerChanged(ownerId, operationId, reason);
        return { done: true, result: { ok: false, reason: "owner-changed", kept: true } };
      }
      const code = Number(error?.code) || 0;
      if (code === 403) {
        return { done: true, result: await pauseSync(owner, "upload", operationId, reason, { forbidden: true, retry }) };
      }
      if (error?.code === "sync-paused") {
        return { done: true, result: { ok: false, reason: "sync-paused", kept: true } };
      }
      if (code === 400) {
        const blocked = await commitOwner(ownerId, (snapshot) => store.blockPending(snapshot, batch, error.message), { sessionKey });
        if (blocked.reason === "owner-changed") {
          await logOwnerChanged(ownerId, operationId, reason);
          return { done: true, result: { ok: false, reason: "owner-changed", kept: true } };
        }
        if (blocked.reason === "read-failed") {
          return { done: true, result: { ok: false, reason: "read-failed", kept: true } };
        }
        log.warn("user-names-upload-blocked", "独立名称待上传被拒绝，已停止重复提交", {
          operationId,
          error,
          count: batch.length,
          reason,
        });
        return { done: true, result: { ok: false, code, blocked: true } };
      }
      if (code !== 429) {
        log.warn("user-names-upload-failed", "独立名称待上传失败", {
          operationId,
          error,
          count: batch.length,
          reason,
        });
        return { done: true, result: { ok: false, code } };
      }
      log.warn("user-names-upload-deferred", "独立名称待上传延后", {
        operationId,
        error,
        count: batch.length,
        reason,
      });
      return retry ? { done: true, result: { ok: false, code } } : { done: false };
    }
  }

  async function takeCloud(owner, local, operationId, reason, { retry = false, touchAuth = false, postAccepted = false, recoverRead = false, confirmIds } = {}) {
    const { ownerId, sessionKey } = owner;
    try {
      const device = owner.auth.version === "V2";
      const since = device ? (local.synced ? String(local.revision) : undefined) : sinceRevision(local);
      let body;
      if (device) {
        const api = root.STBuff;
        const input = { locale: api.locale, limit: api.limits.syncPage, since };
        body = await root.STBuffRequests.snapshot(owner.auth, since,
          () => api.query(owner.auth, "names/sync", input, () => assertOwner(owner)), postAccepted || recoverRead);
        await assertOwner(owner);
      } else {
        const url = CFG.steamBuff("/user/names") + (since ? `?sinceRevision=${encodeURIComponent(String(since))}` : "");
        body = await requestFor(owner, "GET", url, undefined, operationId, { retry, touchAuth, recoverRead });
      }
      const sameRevision = device ? body.mode === "unchanged" : body?.unchanged === true;
      // 新版整轮分页已在业务层核验。旧站沿用自己的数字版本和数据字段
      if (!device && (!Number.isSafeInteger(body?.revision) || body.revision < 0
        || !Number.isSafeInteger(body.quota) || body.quota < -1
        || (sameRevision ? !since || body.revision !== since : !Array.isArray(body.data)))) {
        throw new TypeError("名称云端快照响应无效");
      }
      const cloud = sameRevision ? null : store.compactCloud(body, device ? body.list : body.data);
      // 同值提交不推进同步版本。仅核对本轮增量没有覆盖的同值条目，并沿用读回的失败出口
      let checked;
      if (device && confirmIds?.size && body.mode !== "full") {
        const covered = new Set([...body.deleted_appids, ...body.list.map(row => row.appid)]);
        const appids = [...confirmIds].filter(id => !covered.has(id));
        if (appids.length) {
          checked = await root.STBuff.query(owner.auth, "names/batch",
            { locale: root.STBuff.locale, appids }, () => assertOwner(owner));
        }
      }
      const committed = await commitOwner(ownerId, (snapshot) => {
        if (!retry && (recoverRead ? snapshot.syncHold !== "read-pending" : snapshot.syncHold)) return snapshot;
        let next = snapshot;
        // 同一会话已完整提交更高版本时，晚到的页面读取复用该结果，不能倒退或误报失败
        if (device && reason === "page" && snapshot.synced && BigInt(snapshot.revision) > BigInt(body.revision)) return snapshot;
        if (device && (BigInt(snapshot.revision) > BigInt(body.revision) || since !== undefined && BigInt(snapshot.revision) < BigInt(since)))
          throw Object.assign(new Error("名称同步位置已变化"), { code: "stale-read" });
        if (cloud) next = store.mergeCloud(snapshot, cloud, body.mode === "incremental" ? body.deleted_appids : null);
        else if (String(snapshot.revision) === String(body.revision)) next = store.withQuota(snapshot, body.quota,
          device ? body.used : undefined, device ? { used: body.dlc_used, quota: body.dlc_quota } : undefined);
        if (checked) {
          const verified = store.compactCloud(next, checked.list);
          next = store.mergeCloud(next, verified, checked.missing_appids);
        }
        return retry || recoverRead ? { ...next, syncHold: "", readRecoveryAttempts: undefined } : next;
      }, { sessionKey, requireCustomNames: true, usage: device ? { body, verifiedAt: owner.membership.updatedAt } : undefined });
      if (committed.reason === "owner-changed") {
        await logOwnerChanged(ownerId, operationId, reason);
        return { done: true, result: { ok: false, reason: "owner-changed", kept: true } };
      }
      if (!committed.ok) {
        log.warn("user-names-snapshot-failed", "独立名称云端结果写回本地失败", {
          operationId,
          reason,
          failure: committed.reason,
        });
        return { done: true, result: committed };
      }
      if (recoverRead && committed.snapshot.syncHold) {
        return { done: true, result: { ok: false, reason: "sync-paused", kept: true } };
      }
      if (device) {
        await chrome.storage.session.set({ [IDLE_CHECK]: { ownerId, epoch: owner.auth.epoch, until: Date.now() + IDLE_MS } });
      }
      return { done: false, local: committed.snapshot };
    } catch (error) {
      if (error?.code === "owner-changed") {
        await logOwnerChanged(ownerId, operationId, reason);
        return { done: true, result: { ok: false, reason: "owner-changed", kept: true } };
      }
      if (error?.code === "stale-read" || error?.code === "snapshot_changed") {
        // 写入可使请求在返回正文前失效。只接受原会话在读取期间确实完成的新快照
        if (reason === "page" && owner.auth.version === "V2") {
          const latest = await commitOwner(ownerId, snapshot => snapshot, { sessionKey, requireCustomNames: true });
          if (!latest.ok) return { done: true, result: latest };
          const now = latest.snapshot;
          if (now.synced && !now.syncHold && (!local.synced || BigInt(now.revision) > BigInt(local.revision))) {
            return { done: false, local: now };
          }
        }
        return { done: true, result: { ok: false, reason: "stale-read", kept: true, message: error.message, requestId: error.requestId } };
      }
      if (owner.auth.version === "V2" && root.STBuff.apiLimited(error)) {
        const result = postAccepted || recoverRead
          ? await pauseSync(owner, "read", operationId, reason, { limited: error, requestId: error.requestId })
          : { ok: false, reason: "pull-failed", kept: true, code: error.code, message: error.message, requestId: error.requestId };
        return { done: true, result };
      }
      if (Number(error?.status ?? error?.code) === 403) {
        return { done: true, result: await pauseSync(owner, "read", operationId, reason, { forbidden: true, retry, requestId: error.requestId }) };
      }
      if (error?.code === "sync-paused") {
        return { done: true, result: { ok: false, reason: "sync-paused", kept: true } };
      }
      log.warn("user-names-snapshot-failed", "独立名称云端快照读取失败", {
        operationId, requestId: error?.requestId,
        error,
        reason,
      });
      if (postAccepted || recoverRead) {
        const canRecover = transientReadFailure(error) && (!recoverRead || local.readRecoveryAttempts < READ_RECOVERY_MAX);
        return { done: true, result: await pauseSync(owner, "read", operationId, reason, { recoverRead: canRecover, requestId: error?.requestId }) };
      }
      return { done: true, result: { ok: false, reason: "pull-failed", kept: true, message: error.message, requestId: error.requestId } };
    }
  }

  function nameFailure(code) {
    switch (code) {
      case "quota_exhausted": return "自定义名称额度已用完";
      case "dlc_quota_exhausted": return "DLC 自定义名称额度已用完";
      case "dlc_not_configured": return "DLC 名称额度尚未配置";
      case "dlc_disabled": return "当前权益未开放 DLC 名称";
      case "game_disabled": return "当前权益未开放游戏名称";
      case "not_allowed": return "当前权益不包含自定义名称";
      case "verification_required": return "应用类型或归属待核验，已保留草稿";
      case "classification_conflict": return "应用类型或归属冲突，请核对目录";
      default: return "名称未保存，请核对云端记录后编辑";
    }
  }

  // 本地名册按 AppID 枚举，同一编辑起点可能交错。先按起点归组，每组内保留原顺序
  function uploadJobs(batch, api) {
    const groups = new Map();
    for (const item of batch) {
      if (!groups.has(item.baseRevision)) groups.set(item.baseRevision, []);
      groups.get(item.baseRevision).push(item);
    }
    const jobs = [];
    const encoder = new TextEncoder();
    for (const [revision, rows] of groups) {
      for (let start = 0; start < rows.length;) {
        const items = [];
        const request = { operation_id: crypto.randomUUID(), locale: api.locale, revision, items };
        let bytes = encoder.encode(JSON.stringify(request)).length;
        while (start + items.length < rows.length && items.length < api.limits.nameEdits) {
          const row = rows[start + items.length];
          const patch = api.namePatch(row, undefined, row.fields);
          bytes += encoder.encode(JSON.stringify(patch)).length + (items.length ? 1 : 0);
          if (bytes > 2 * 1024 * 1024) break;
          items.push(patch);
        }
        if (!items.length) throw new Error("单项超过请求容量，请在名称编辑器核对");
        jobs.push({ request, batch: rows.slice(start, start + items.length) });
        start += items.length;
      }
    }
    return jobs;
  }

  // 请求发出前保存原批次和编号。后台重启后先查任务，绝不因为缺少响应重新上传
  async function deviceSync(owner, local, operationId, reason, retry) {
    const api = root.STBuff;
    const bound = owner.auth;
    const commit = mutate => commitOwner(owner.ownerId, mutate, { sessionKey: owner.sessionKey, requireCustomNames: true });
    const list = local.submission ?? [];
    // 已保存、只待索引的提交随原同步节奏核对，不占用下一批上传位置
    const watching = entry => entry.catalog || entry.indexing;
    const batch = list.every(watching) ? store.pendingBatch(local) : [];
    if (!batch.length && !list.length && !retry && !store.quotaBlocked(local)) {
      const idle = (await chrome.storage.session.get(IDLE_CHECK))[IDLE_CHECK];
      if (idle && idle.ownerId === owner.ownerId && idle.epoch === bound.epoch && Date.now() < idle.until)
        return { skipped: true, reason: "empty" };
    }
    if (retry && local.syncHold === "read") {
      const cloud = await takeCloud(owner, local, operationId, reason, { retry });
      return cloud.done ? cloud.result : { ok: true, snapshot: cloud.local };
    }
    const jobs = [...list, ...uploadJobs(batch, api)];
    const replies = [];
    let receipts;
    let needsSnapshot = retry || !jobs.length;
    const confirmIds = new Set();
    for (const [index, entry] of jobs.entries()) {
      const id = entry.request.operation_id;
      const submit = index >= list.length;
      let result, accepted = false;
      if (submit) {
        // 只登记即将发送的一批。前一批失败时，后续待办不会留下从未发出的操作号
        // 前一批在途时批量编辑仍可写本地。登记与核对同处写队列，变化的待办留到下一轮重新分批
        let changed = false;
        const saved = await commit(snapshot => {
          changed = entry.batch.some(item => {
            const current = snapshot.pending[item.appid];
            return !current || snapshot.syncErrors[item.appid] || current.baseRevision !== item.baseRevision
              || store.payloadFingerprint(current) !== store.payloadFingerprint(item);
          });
          if (changed) return snapshot;
          return { ...snapshot, submission: [...(snapshot.submission ?? []), entry] };
        });
        if (!saved.ok) return saved;
        if (changed) return { ok: false, reason: "stale-read", kept: true };
      }
      try {
        if (submit) {
          const ack = await api.call(bound, "names/create-job", entry.request, operationId);
          api.ensure(ack.operation_id === id && ack.total === entry.batch.length && typeof ack.status === "string", "names/create-job", ack);
          // 受理回执不证明单项已落库。排队任务留到下轮查，已执行的任务读取逐项结果
          accepted = true;
          if (ack.status === "pending") {
            replies.push({ entry, result: { status: "pending", items: [] } });
            continue;
          }
          result = await api.call(bound, "names/job-result", { operation_id: id }, operationId);
        } else {
          if (!receipts) {
            receipts = await api.statuses(bound, list.map(item => item.request.operation_id), operationId);
          }
          result = receipts.get(id);
          if (result === null) throw Object.assign(new Error("原提交编号未登记，请核对后编辑"), { status: 404 });
        }
      } catch (error) {
        if (error.code === "owner-changed") return { ok: false, reason: "owner-changed" };
        if (error.code === "stale-read") return { ok: false, reason: "stale-read", kept: true };
        const rejectedId = submit && !accepted ? id : undefined;
        if (api.apiLimited(error)) return pauseSync(owner, "upload", operationId, reason, {
          limited: error, requestId: error.requestId, rejectedId,
        });
        if (error.status === 403) return pauseSync(owner, "upload", operationId, reason, {
          forbidden: true, retry, requestId: error.requestId, rejectedId,
        });
        if ((!submit && receipts?.get(id) === null) || (rejectedId && (error.status === 422 || error.status === 0 && error.requestId))) {
          // 已拒绝或未登记的任务由用户重新核对，禁止换一个编号自动重放
          const blocked = await commit(snapshot => {
            const next = store.blockPending(snapshot, entry.batch, "未确认提交，请重新核对名称版本后编辑");
            next.submission = snapshot.submission.filter(item => item.request.operation_id !== id);
            return { ...next, syncHold: "read" };
          });
          if (!blocked.ok) return blocked;
          throw error;
        }
        log.warn("user-names-status-failed", "名称任务结果待核对，已保留操作编号", { operationId, requestId: error.requestId, error });
        return pauseSync(owner, "upload", operationId, reason, { requestId: error.requestId });
      }
      api.ensure(result.operation_id === id && result.total === entry.batch.length && Array.isArray(result.items)
        && result.items.length === entry.batch.length && result.items.every((item, index) =>
          item.item_index === index && item.appid === entry.batch[index].appid), "names/job-result", result);
      replies.push({ entry, result });
      if (result.status !== "pending") {
        if (!watching(entry)) needsSnapshot = true;
        for (const item of result.items) {
          // 待入库续办同样可能没有产生增量，只补查本机仍待确认的游戏
          if (item.status === "unchanged" && local.pending[item.appid]) confirmIds.add(item.appid);
        }
      }
      if (replies.length === list.length && list.some(watching)) {
        // 待入库条目继续由原任务处理，确认只读取上个完整版本之后的差异
        const cloud = await takeCloud(owner, local, operationId, reason, { retry, postAccepted: true, confirmIds });
        if (cloud.done) return cloud.result;
        needsSnapshot = false;
        confirmIds.clear();
        // 版本变化时不能发送按旧版本准备的新批次
        if (String(cloud.local.revision) !== String(local.revision)) break;
      }
    }
    if (needsSnapshot) {
      const cloud = await takeCloud(owner, local, operationId, reason, { retry, postAccepted: jobs.length > 0, confirmIds });
      if (cloud.done) return cloud.result;
      if (!jobs.length) return { ok: true, snapshot: cloud.local };
    }
    // 仅按本次上传的指纹登记失败。并行编辑过的新值仍是独立待办
    return commit(snapshot => {
      const retained = [];
      const failures = [];
      for (const { entry, result } of replies) {
        let catalog = false;
        for (const item of result.items) {
          const payload = entry.batch[item.item_index];
          if (item.status === "waiting_catalog") {
            catalog = true;
            failures.push({ payload, waitingCatalog: true, code: item.error_code, message: item.error_code === "catalog_unavailable"
              ? "暂未获取到游戏资料，等待入库" : "等待游戏资料入库" });
          } else if (["rejected", "conflict", "failed"].includes(item.status)) {
            const message = nameFailure(item.error_code);
            failures.push({ payload, code: item.error_code, conflict: item.status === "conflict", message });
          } else if (["saved", "unchanged", "superseded"].includes(item.status)) {
            // 同步读回成功会自动移除匹配项，读回值又发生变化时须由本人核对
            if (snapshot.pending[payload.appid]) failures.push({ payload, conflict: true, message: "云端内容已变化，请核对后编辑" });
          } else if (item.status !== "pending") {
            throw new Error("名称任务返回了未知状态");
          }
        }
        const indexing = result.status === "indexing";
        if (result.status === "pending" || catalog || indexing) retained.push({ ...entry, catalog, indexing });
      }
      const next = failures.length ? store.blockPendingBatch(snapshot, failures) : snapshot;
      return { ...next, ...(retry && { syncHold: "" }), submission: retained.length ? retained : undefined };
    });
  }

  async function runOnce(reason, retryOwner, operationId) {
    operationId ||= root.STLoggerFactory.createOperationId();
    if (retryOwner) await entitlementChecks.get(retryOwner.sessionKey);
    const stored = await readStorage([MODE_KEY, MEMBERSHIP_KEY, AUTH_KEY]);
    const owner = ownerFrom(stored);
    const { ownerId, sessionKey } = owner;
    const retry = retryOwner !== null;
    if (retry && !sameOwner(owner, retryOwner)) {
      return { ok: false, reason: "owner-changed", kept: true };
    }
    if (!ownerId) {
      return { skipped: true, reason: "signed-out" };
    }
    if (syncMode(stored) !== CFG.libraryNameMode.values.INDEPENDENT) {
      return { skipped: true, reason: "independent-off" };
    }
    let exhausted = false;
    const gated = await commitOwner(ownerId, (snapshot) => {
      if (!retry && snapshot.syncHold === "read-pending") {
        const attempts = snapshot.readRecoveryAttempts ?? 0;
        exhausted = attempts >= READ_RECOVERY_MAX;
        if (exhausted) return { ...snapshot, syncHold: "read", readRecoveryAttempts: undefined };
        // 只在已有 alarm 的实际运行中占用次数，休眠不消耗预算
        return { ...snapshot, readRecoveryAttempts: attempts + 1 };
      }
      return snapshot.syncHold && !retry ? snapshot : store.applyQuotaHold(snapshot, { uploading: true });
    }, {
      sessionKey,
      requireCustomNames: true,
    });
    if (gated.reason === "owner-changed") {
      await logOwnerChanged(ownerId, operationId, reason);
      return { ok: false, reason: "owner-changed", kept: true };
    }
    if (!gated.ok) {
      return { ...gated, kept: true };
    }
    let local = gated.snapshot;
    if (exhausted) {
      log.warn("user-names-read-recovery-exhausted", "独立名称云端读取恢复已到上限", { operationId, reason });
      return { ok: false, reason: "sync-paused", kept: true };
    }
    if (!retry && local.syncHold === "read-pending") {
      log.warn("user-names-read-recovery-attempt", "独立名称正在自动重读云端结果", {
        operationId,
        reason,
        attempt: local.readRecoveryAttempts,
        maxAttempts: READ_RECOVERY_MAX,
      });
      const cloud = await takeCloud(owner, local, operationId, reason, { recoverRead: true });
      if (cloud.done) return cloud.result;
      log.warn("user-names-read-recovery-success", "独立名称云端读取已恢复", { operationId, reason });
      // 本轮只确认先前的提交，未确认的改动由下一轮正常同步处理
      return { ok: true, pending: Object.keys(cloud.local.pending).length };
    }
    if (local.syncHold && !retry) {
      return { skipped: true, reason: "sync-paused" };
    }
    if (retry && !local.syncHold) {
      return { ok: true, snapshot: local };
    }
    if (owner.auth.version === "V2") return deviceSync(owner, local, operationId, reason, retry);
    let batch = local.syncHold && local.syncHold !== "upload" ? [] : store.pendingBatch(local);
    const recover = !batch.length && store.quotaBlocked(local);
    if (!retry && !batch.length && !recover) {
      return { skipped: true, reason: "empty" };
    }
    let sent = null;
    if (batch.length) {
      sent = await uploadBatch(owner, batch, operationId, reason, retry);
      if (sent.done) {
        return sent.result;
      }
      if (retry && sent.accepted) {
        // 重新提交已入队。后续读不到快照时，下一次点击先继续读云端。
        const waiting = await commitOwner(ownerId, (snapshot) => (
          snapshot.syncHold === "upload" ? { ...snapshot, syncHold: "read-pending" } : snapshot
        ), { sessionKey });
        if (!waiting.ok) return waiting;
        local = waiting.snapshot;
      }
    }
    const cloud = await takeCloud(owner, local, operationId, reason, { retry, postAccepted: sent?.accepted });
    if (cloud.done) {
      return cloud.result;
    }
    local = cloud.local;
    if (retry) {
      return { ok: true, snapshot: local };
    }
    if (!sent) {
      batch = store.pendingBatch(local);
      if (batch.length) {
        const sent = await uploadBatch(owner, batch, operationId, reason, false);
        if (sent.done) {
          return sent.result;
        }
        const again = await takeCloud(owner, local, operationId, reason, { postAccepted: sent.accepted });
        if (again.done) {
          return again.result;
        }
        local = again.local;
      }
    }
    return { ok: true, pending: Object.keys(local.pending || {}).length };
  }

  function ensureAlarm() {
    if (!chrome.alarms?.create) {
      return;
    }
    chrome.alarms.get(ALARM, (existing) => {
      if (existing) {
        return;
      }
      chrome.alarms.create(ALARM, { periodInMinutes: PERIOD_MIN });
    });
  }

  function handleAlarm(alarm) {
    if (alarm?.name !== ALARM) {
      return;
    }
    run("alarm").catch((error) => {
      log.warn("user-names-upload-failed", "独立名称定时上传异常", { error });
    });
  }

  ensureAlarm();
  chrome.alarms?.onAlarm?.addListener(handleAlarm);

  /** 自动化首次写入先读回本人名册，避免把未加载的名称当成空值覆盖 */
  async function initialSnapshot(ownerId, sessionKey, local) {
    const owner = await readOwner();
    if (owner.ownerId !== ownerId || owner.sessionKey !== sessionKey) throw root.STBuff.ownerChanged();
    if (local.syncHold) throw Object.assign(new Error("请在独立名称页恢复同步后再写入"), { code: "sync-paused" });
    const result = await takeCloud(owner, local, root.STLoggerFactory.createOperationId(), "page");
    if (result.done) throw Object.assign(new Error(result.result.message || "未能读取云端名称，请刷新后重试"),
      { code: result.result.code || result.result.reason, requestId: result.result.requestId });
    if (!result.local.synced) throw Object.assign(new Error("未完成首次名称同步，未提交写入"), { code: "sync-paused" });
    return result.local;
  }

  root.STBackgroundUserNamesSync = Object.freeze({
    initialSnapshot,
    ready: true,
    ALARM,
    PERIOD_MIN,
    TYPE: COMMIT_TYPE,
    run,
    commitOwner,
    handleMessage,
  });
})(typeof globalThis !== "undefined" ? globalThis : self);
