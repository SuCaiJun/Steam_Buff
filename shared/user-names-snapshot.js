/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 独立名称本地快照、待上传与云端合并
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

// 本地 items 是库列表显示源。pending 只保留尚未被云端快照确认的提交。
// confirmed 只来自云端有名记录，用来判断待上传算不算新增占额，本地 items 已经混入 pending，不能拿它当云端原值
// V2 仅在完整同步轮次结束时推进账号版本。单条回执更新该游戏，待办保留开始编辑时的基线
// V1 按旧站 UID 存储，V2 按新站 UID 与迁移档案分槽，退出登录不删除
// 没有 byUser 的旧扁平快照没有主人，不能挂到当前账号，也不能上传
// writeUser 不接受 null、undefined 或非对象。键不存在时由调用方传入 emptyIndex()，避免读失败覆盖其他账号
((root) => {
  "use strict";

  if (root.STUserNamesSnapshot?.ready) {
    return;
  }

  const BATCH_MAX = 2000;
  const QUOTA_EXHAUSTED = "自定义名称额度已用完";
  const QUOTA_DENIED = "当前权益不包含自定义名称";
  const SYNC_HOLDS = new Set(["upload", "read", "read-pending"]);

  function syncHoldOf(value) {
    return SYNC_HOLDS.has(value) ? value : "";
  }

  function emptySnapshot() {
    return {
      userId: "",
      revision: 0,
      updatedAt: "",
      count: 0,
      quota: -1,
      allowed: false,
      syncHold: "",
      items: {},
      pending: {},
      syncErrors: {},
      confirmed: {},
      confirmedRevision: 0,
    };
  }

  // 只保留 byUser，存储里残留的写入标记不参与读取，下次写回时去掉
  function emptyIndex() {
    return { byUser: {} };
  }

  function userIdOf(value) {
    if (value?.version === "V2") return root.STAuthSession.businessAuth(value, null)?.ownerId ?? "";
    if (!value || typeof value !== "object") {
      return String(value ?? "").trim();
    }
    return String(value.userId || value.user?.id || "").trim();
  }

  // V2 仅消费后台发布的有效会员视图，旧站仍须检查活动令牌
  function signedInUserId(membership, auth) {
    if (membership?.verifying) return "";
    if (membership?.version === "V2") return userIdOf(membership);
    const record = auth && typeof auth === "object" ? auth : null;
    if (!String(record?.access_token || "") && !String(record?.refresh_token || "")) {
      return "";
    }
    return userIdOf(membership);
  }

  function sameUser(left, right) {
    const a = userIdOf(left);
    const b = userIdOf(right);
    return a !== "" && a === b;
  }

  function text(value) {
    return String(value || "").trim();
  }

  // 按服务端规则忽略大小写和空白。快照必须保留已有全部别名，新增数量只由对应编辑入口控制
  function aliasKey(value) {
    return text(value).replace(/\p{White_Space}/gu, "").toLowerCase();
  }

  function aliasesOf(value) {
    if (!Array.isArray(value)) {
      return [];
    }
    const out = [];
    const seen = new Set();
    for (const item of value) {
      const name = text(item);
      const key = aliasKey(name);
      if (!key || seen.has(key)) {
        continue;
      }
      seen.add(key);
      out.push(name);
    }
    return out;
  }

  // 类别只用于本地展示和预检。旧站及升级前的快照没有服务端归属，不根据名称猜测
  function classification(row) {
    if (row.category === undefined) return {};
    if (row.category === "dlc" ? !Number.isSafeInteger(row.parent_appid) || row.parent_appid < 1
      : !["game", "unknown", "unverified", "conflict"].includes(row.category) || row.parent_appid !== null)
      throw new TypeError("个人名称归属无效");
    return { category: row.category, parent_appid: row.parent_appid };
  }

  function rowFrom(raw) {
    const source = raw && typeof raw === "object" ? raw : { custom_name: raw };
    return {
      custom_name: text(source.custom_name),
      aliases: aliasesOf(source.aliases),
      mnemonic: String(source.mnemonic || ""),
      pinyin: String(source.pinyin || ""),
      mnemonic_locked: source.mnemonic_locked === true,
      pinyin_locked: source.pinyin_locked === true,
      steam_name: text(source.steam_name),
      ...classification(source),
    };
  }

  // 去重使用规范化键，保存确认和冲突预览必须保留大小写、内部空格等实际显示差异
  function sameAliases(left, right) {
    const a = aliasesOf(left).sort();
    const b = aliasesOf(right).sort();
    if (a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) {
        return false;
      }
    }
    return true;
  }

  function payloadFingerprint(payload) {
    const row = rowFrom(payload);
    // 相同显示值也可能来自局部编辑或整条导入，旧回执只能确认原提交范围
    return JSON.stringify({
      ...(payload?.fields && { fields: payload.fields.slice().sort() }),
      custom_name: row.custom_name,
      aliases: row.aliases.slice().sort(),
      mnemonic: row.mnemonic,
      pinyin: row.pinyin,
      mnemonic_locked: row.mnemonic_locked === true,
      pinyin_locked: row.pinyin_locked === true,
      steam_name: row.steam_name,
    });
  }

  function hasNameData(row) {
    return !!row.custom_name || row.aliases.length > 0 || !!row.mnemonic || !!row.pinyin;
  }

  function syncErrorsOf(raw, pending = null) {
    const source = raw?.syncErrors && typeof raw.syncErrors === "object" ? raw.syncErrors : {};
    const out = {};
    for (const [id, value] of Object.entries(source)) {
      const appid = Number(id) || 0;
      const message = text(value?.message);
      const fingerprint = text(value?.fingerprint);
      if (!appid || !message || !fingerprint) {
        continue;
      }
      out[String(appid)] = { message, fingerprint, ...(value.code && { code: value.code }), ...(value.waitingCatalog === true && { waitingCatalog: true }), ...(value.conflict === true && { conflict: true }) };
    }
    // 没有对应待上传，或指纹已经不是这份内容时，旧拒绝不再有效
    if (pending) {
      for (const id of Object.keys(out)) {
        const payload = pending[id];
        if (!payload || out[id].fingerprint !== payloadFingerprint(payload)) {
          delete out[id];
        }
      }
    }
    return out;
  }

  function confirmedOf(raw) {
    const source = raw?.confirmed && typeof raw.confirmed === "object" && !Array.isArray(raw.confirmed)
      ? raw.confirmed
      : null;
    const out = {};
    if (!source) {
      return out;
    }
    for (const id of Object.keys(source)) {
      const appid = Number(id) || 0;
      if (appid) {
        out[String(appid)] = true;
      }
    }
    return out;
  }

  // Rust 修订号是十进制 u64，不经过 Number
  const revisionOf = raw => typeof raw === "string" && /^(0|[1-9]\d*)$/.test(raw) ? raw : Number(raw) || 0;

  function confirmedRevisionOf(raw) {
    if (typeof raw?.confirmedRevision === "string") return revisionOf(raw.confirmedRevision);
    const revision = Number(raw?.confirmedRevision);
    return Number.isInteger(revision) && revision > 0 ? revision : 0;
  }

  function quotaError(current, error) {
    if (current.userId.startsWith("V2:")) return ["quota_exhausted", "dlc_quota_exhausted", "not_allowed",
      "game_disabled", "dlc_disabled", "dlc_not_configured", "quota_local"].includes(error.code);
    return error.message === QUOTA_EXHAUSTED || error.message === QUOTA_DENIED;
  }

  function normalize(raw) {
    const base = emptySnapshot();
    if (!raw || typeof raw !== "object") {
      return base;
    }
    const items = {};
    const source = raw.items && typeof raw.items === "object" ? raw.items : {};
    for (const [id, row] of Object.entries(source)) {
      const appid = Number(id) || 0;
      const next = rowFrom(row);
      if (!appid || !hasNameData(next)) {
        continue;
      }
      items[String(appid)] = next;
    }
    const account = userIdOf(raw.userId);
    const pending = {};
    const pendingSource = raw.pending && typeof raw.pending === "object" ? raw.pending : {};
    for (const [id, row] of Object.entries(pendingSource)) {
      const appid = Number(row?.appid || id) || 0;
      if (!appid) {
        continue;
      }
      const values = rowFrom(row);
      const entry = { ...values, appid, type: "Game" };
      pending[String(appid)] = entry;
      if (account.startsWith("V2:")) {
        const base = row.baseRevision;
        if (typeof base !== "string" || !/^(0|[1-9]\d*)$/.test(base)) throw new TypeError("离线名称同步起点无效");
        entry.baseRevision = base;
        if (row.fields !== undefined) {
          if (!Array.isArray(row.fields) || !row.fields.length || !row.fields.every(k =>
            typeof k === "string" && !["steam_name", "category", "parent_appid"].includes(k) && Object.hasOwn(values, k)))
            throw new TypeError("离线名称修改字段无效");
          entry.fields = row.fields;
        }
      }
    }
    const quota = Number(raw.quota);
    if (raw.dlc !== undefined && (!Number.isSafeInteger(raw.dlc.used) || raw.dlc.used < 0 ||
        raw.dlc.quota !== null && (!Number.isSafeInteger(raw.dlc.quota) || raw.dlc.quota < -1)))
      throw new TypeError("DLC 名称用量无效");
    const syncHold = syncHoldOf(raw.syncHold);
    // 待读回的账号保留恢复预算，后台重启不能重置；旧快照可没有这个字段
    const attempts = raw.readRecoveryAttempts;
    const readRecoveryAttempts = syncHold === "read-pending" && Number.isSafeInteger(attempts) && attempts > 0
      ? attempts : undefined;
    return {
      userId: account,
      revision: revisionOf(raw.revision),
      ...(Number.isSafeInteger(raw.used) && raw.used >= 0 && { used: raw.used }),
      ...(raw.dlc !== undefined && { dlc: { used: raw.dlc.used, quota: raw.dlc.quota } }),
      ...(raw.synced === true && { synced: true }),
      ...(raw.submission && { submission: raw.submission }),
      updatedAt: String(raw.updatedAt || ""),
      count: Object.values(items).filter((row) => !!row.custom_name).length,
      quota: Number.isInteger(quota) ? quota : -1,
      allowed: raw.allowed !== false,
      syncHold,
      ...(readRecoveryAttempts && { readRecoveryAttempts }),
      items,
      pending,
      syncErrors: syncErrorsOf(raw, pending),
      confirmed: confirmedOf(raw),
      confirmedRevision: confirmedRevisionOf(raw),
    };
  }

  function normalizeIndex(raw) {
    const index = emptyIndex();
    const source = raw?.byUser && typeof raw.byUser === "object" && !Array.isArray(raw.byUser)
      ? raw.byUser
      : null;
    if (!source) {
      return index;
    }
    for (const [id, snapshot] of Object.entries(source)) {
      const userId = userIdOf(id);
      if (!userId) {
        continue;
      }
      const next = normalize(snapshot);
      if (next.userId && next.userId !== userId) {
        continue;
      }
      next.userId = userId;
      index.byUser[userId] = next;
    }
    return index;
  }

  function readUser(index, userId) {
    const id = userIdOf(userId);
    if (!id) {
      return emptySnapshot();
    }
    const source = index?.byUser && typeof index.byUser === "object" ? index.byUser : null;
    if (!source || !Object.hasOwn(source, id)) {
      return emptySnapshot();
    }
    const next = normalize(source[id]);
    if (next.userId && next.userId !== id) {
      return emptySnapshot();
    }
    next.userId = id;
    return next;
  }

  // 注: null、undefined 和非对象不能当成空名册。读失败若传进来，会写成只剩当前账号的新索引
  function writeUser(index, userId, snapshot) {
    const id = userIdOf(userId);
    if (!id) {
      const error = new Error("缺少账号身份");
      error.code = 401;
      throw error;
    }
    if (!index || typeof index !== "object" || Array.isArray(index)) {
      const error = new Error("名称快照索引无效");
      error.code = "invalid-index";
      throw error;
    }
    const stored = normalize(snapshot);
    if (stored.userId && stored.userId !== id) {
      const error = new Error("名称快照账号不一致");
      error.code = "owner-changed";
      throw error;
    }
    const next = normalizeIndex(index);
    stored.userId = id;
    next.byUser[id] = stored;
    return next;
  }

  function compactCloud(body = {}, rows = body.data) {
    const items = {};
    for (const row of Array.isArray(rows) ? rows : []) {
      const appid = Number(row?.appid) || 0;
      const next = rowFrom(row);
      if (!appid || !hasNameData(next)) {
        continue;
      }
      items[String(appid)] = next;
    }
    const quota = Number(body.quota);
    return {
      revision: revisionOf(body.revision),
      ...(body.used !== undefined && { used: body.used }),
      ...(body.dlc_used !== undefined && { dlc: { used: body.dlc_used, quota: body.dlc_quota } }),
      updatedAt: String(body.updatedAt || ""),
      count: Object.values(items).filter((row) => !!row.custom_name).length,
      quota: Number.isInteger(quota) ? quota : -1,
      allowed: true,
      items,
      pending: {},
    };
  }

  function displayMap(snapshot) {
    const out = {};
    const items = snapshot?.items && typeof snapshot.items === "object" ? snapshot.items : {};
    for (const [id, row] of Object.entries(items)) {
      const name = typeof row === "string" ? text(row) : text(row?.custom_name);
      if (name) {
        out[id] = name;
      }
    }
    return out;
  }

  // 库搜索只发布当前账号的五个名称字段，显示层仍使用 displayMap 的字符串快照。
  function searchMap(snapshot) {
    const out = {};
    const items = snapshot?.items && typeof snapshot.items === "object" ? snapshot.items : {};
    for (const [id, value] of Object.entries(items)) {
      const appid = Number(id) || 0;
      const row = rowFrom(value);
      if (!appid || !row.custom_name) {
        continue;
      }
      out[String(appid)] = {
        steam_name: row.steam_name,
        custom_name: row.custom_name,
        aliases: row.aliases,
        mnemonic: row.mnemonic,
        pinyin: row.pinyin,
      };
    }
    return out;
  }

  // 与 normalize 的 pending 字段顺序一致，避免同值快照因键顺序触发写回
  function payloadOf(item) {
    const appid = Number(item?.appid) || 0;
    const row = rowFrom(item);
    return {
      ...row,
      appid,
      type: "Game",
    };
  }

  function applyInto(current, item, changes) {
    const appid = Number(item?.appid) || 0;
    if (!appid) {
      const error = new Error("无效的 AppID");
      error.code = 400;
      throw error;
    }
    const key = String(appid);
    // 不在待上传里的名称只来自已合并的云端有名记录，写入 pending 后 items 不再是云端原值，要先记下
    if (current.items[key]?.custom_name && !current.pending[key]) {
      current.confirmed[key] = true;
    }
    const previous = current.pending[key] || current.items[key] || {};
    const payload = payloadOf({
      ...previous,
      ...item,
      appid,
      steam_name: text(item?.steam_name) || previous.steam_name,
      aliases: Object.hasOwn(item || {}, "aliases") ? item.aliases : previous.aliases,
      mnemonic: Object.hasOwn(item || {}, "mnemonic") ? item.mnemonic : previous.mnemonic,
      pinyin: Object.hasOwn(item || {}, "pinyin") ? item.pinyin : previous.pinyin,
      mnemonic_locked: Object.hasOwn(item || {}, "mnemonic_locked") ? item.mnemonic_locked === true : previous.mnemonic_locked === true,
      pinyin_locked: Object.hasOwn(item || {}, "pinyin_locked") ? item.pinyin_locked === true : previous.pinyin_locked === true,
    });
    if (hasNameData(payload)) {
      current.items[key] = rowFrom(payload);
    } else {
      delete current.items[key];
    }
    if (current.userId.startsWith("V2:")) {
      const base = current.pending[key]?.baseRevision ?? item.baseRevision ?? String(current.revision);
      if (typeof base !== "string" || !/^(0|[1-9]\d*)$/.test(base) || BigInt(base) > BigInt(current.revision))
        throw new TypeError("名称编辑起点无效");
      payload.baseRevision = base;
      // 局部编辑合并原待办的改动范围，已有完整导入则保留整条意图
      const prior = current.pending[key];
      if (changes && (!prior || prior.fields)) {
        payload.fields = [...new Set([...(prior?.fields ?? []), ...changes])];
      }
    }
    current.pending[key] = payload;
    // 内容和上次被拒绝的提交一样时保留拒绝。只有内容变了才去掉，避免原样再存把旧错误清掉后又上传
    const kept = current.syncErrors[key];
    if (!kept || kept.fingerprint !== payloadFingerprint(payload) || resubmittingVerified(item, kept)) {
      delete current.syncErrors[key];
    }
    current.allowed = true;
    return current;
  }

  // 重新核实目标后由用户再次保存才能释放原核验拒绝。云端合并、定时同步都不能自行重交
  function resubmittingVerified(item, error) {
    if (item.category !== "game" && item.category !== "dlc") return false;
    if (error.code === "verification_required" || error.code === "classification_conflict") return true;
    // 原类别被更正后，不用旧类别的额度拒绝阻塞用户明确提交的新归属
    return item.category === "dlc" ? error.code === "quota_exhausted"
      : ["dlc_quota_exhausted", "dlc_disabled", "dlc_not_configured"].includes(error.code);
  }

  function resumeVerified(current, item) {
    const error = current.syncErrors[item.appid];
    const pending = current.pending[item.appid];
    if (!error || !pending || !resubmittingVerified(item, error) ||
        error.fingerprint !== payloadFingerprint({ ...item, fields: pending.fields })) return;
    Object.assign(pending, classification(item));
    if (current.items[item.appid]) Object.assign(current.items[item.appid], classification(item));
    delete current.syncErrors[item.appid];
  }

  function finishApply(current) {
    current.count = Object.values(current.items).filter((row) => !!row.custom_name).length;
    return current;
  }

  function applyLocal(snapshot, item, patch) {
    const current = normalize(snapshot);
    if (patch && Object.keys(patch).length === 1) {
      resumeVerified(current, item);
    } else if (patch) {
      const change = { ...patch, ...classification(item), steam_name: item.steam_name, baseRevision: item.baseRevision };
      applyInto(current, change, Object.keys(patch).filter(k => k !== "appid"));
    } else {
      applyInto(current, item);
    }
    return finishApply(current);
  }

  // 一批导入只规范化一次，再逐条改同一份快照，避免每条都复制全部名称
  function applyLocalMany(snapshot, items) {
    const current = normalize(snapshot);
    for (const item of items) {
      // 独立编辑以打开时的记录为基准。完整导入没有 base，保留整条替换语义
      if (current.userId.startsWith("V2:") && item.base) {
        const patch = root.STBuff.namePatch(item, item.base);
        const fields = Object.keys(patch).filter(k => k !== "appid");
        if (fields.length) applyInto(current, { ...patch, ...classification(item), steam_name: item.steam_name, baseRevision: item.baseRevision }, fields);
        else resumeVerified(current, item);
      } else {
        applyInto(current, item);
      }
    }
    return finishApply(current);
  }

  function cloudHasPending(payload, cloudItems) {
    const cloud = cloudItems[String(payload.appid)];
    if (payload.fields) {
      const loaded = cloud ?? rowFrom("");
      return payload.fields.every(k => k === "aliases" ? sameAliases(loaded.aliases, payload.aliases) : loaded[k] === payload[k]);
    }
    if (!hasNameData(payload)) {
      return !cloud;
    }
    if (!cloud || !hasNameData(cloud)) {
      return false;
    }
    return cloud.custom_name === payload.custom_name
      && cloud.mnemonic === payload.mnemonic
      && cloud.pinyin === payload.pinyin
      && cloud.mnemonic_locked === payload.mnemonic_locked
      && cloud.pinyin_locked === payload.pinyin_locked
      && sameAliases(cloud.aliases, payload.aliases);
  }

  // 部分同步只更新出现过的游戏。完整同步额外检查本地已有和待删除的记录
  function mergeCloud(local, cloud, deleted = null) {
    const current = normalize(local);
    const remote = normalize(cloud);
    if (BigInt(remote.revision) < BigInt(current.confirmedRevision)) return current;
    const ids = new Set(Object.keys(remote.items));
    if (deleted === null) {
      for (const id of Object.keys(current.items)) ids.add(id);
      for (const id of Object.keys(current.pending)) ids.add(id);
      current.confirmed = {};
    } else {
      for (const id of deleted) ids.add(String(id));
    }
    for (const id of ids) {
      const row = remote.items[id];
      if (row?.custom_name) current.confirmed[id] = true;
      else delete current.confirmed[id];
      const pending = current.pending[id];
      if (pending && !cloudHasPending(pending, remote.items)) {
        if (row && current.userId.startsWith("V2:")) {
          Object.assign(pending, classification(row));
          if (current.items[id]) Object.assign(current.items[id], classification(row));
        }
        continue;
      }
      delete current.pending[id];
      delete current.syncErrors[id];
      if (row) current.items[id] = row;
      else delete current.items[id];
    }
    current.revision = remote.revision;
    current.confirmedRevision = remote.revision;
    const usageChanged = current.quota !== remote.quota || current.used !== remote.used;
    const dlcChanged = updateDlcUsage(current, remote.dlc);
    current.quota = remote.quota;
    if (remote.used !== undefined) current.used = remote.used;
    current.allowed = true;
    current.updatedAt = remote.updatedAt;
    if (current.userId.startsWith("V2:") && deleted === null) current.synced = true;
    return applyQuotaHold(current, { usageChanged, verified: true, dlcChanged });
  }

  /** 单条云端写入已有回执。全量同步游标保留，防止漏掉同一批 revision 中的其他变更 */
  function confirmCloudItem(snapshot, item, revision, previousPending) {
    const current = normalize(snapshot);
    if (revision !== null && BigInt(revision) < BigInt(current.confirmedRevision)) return current;
    const key = String(item.appid);
    const row = rowFrom(item);
    const pending = current.pending[key];
    const exists = hasNameData(row);
    if (!pending || payloadFingerprint(pending) === previousPending || cloudHasPending(pending, exists ? { [key]: row } : {})) {
      delete current.pending[key];
      delete current.syncErrors[key];
      if (exists) current.items[key] = row;
      else delete current.items[key];
    }
    if (row.custom_name) current.confirmed[key] = true;
    else delete current.confirmed[key];
    if (revision !== null) current.confirmedRevision = revision;
    return applyQuotaHold(finishApply(current));
  }

  // 失败请求的指纹必须仍等于当前待上传。飞行期间又保存过的新内容不能带上旧错误
  function blockPending(snapshot, payloads, message) {
    return blockPendingBatch(snapshot, payloads.map(payload => ({ payload, message })));
  }

  // 整批回执只整理一次名册，逐行核对上传时和当前待办的指纹
  function blockPendingBatch(snapshot, failures) {
    const current = normalize(snapshot);
    for (const { payload, message, code, waitingCatalog, conflict } of failures) {
      const reason = text(message) || "云端没有收下这项名称";
      const appid = Number(payload?.appid) || 0;
      const key = String(appid);
      const pending = current.pending[key];
      if (!appid || !pending) {
        continue;
      }
      const failed = payloadFingerprint(payload);
      const fingerprint = payloadFingerprint(pending);
      if (failed !== fingerprint) {
        continue;
      }
      const prev = current.syncErrors[key];
      if (prev && prev.fingerprint === fingerprint && prev.message === reason && prev.code === code && !!prev.conflict === !!conflict) {
        continue;
      }
      current.syncErrors[key] = { message: reason, fingerprint, ...(code && { code }), ...(waitingCatalog && { waitingCatalog }), ...(conflict && { conflict }) };
    }
    return current;
  }

  // 还没进 pending 的名称也是云端确认过的，补进确认集后占额只数这份集合，不数本地改过的 items
  function rememberConfirmed(current) {
    for (const id of Object.keys(current.items)) {
      if (!current.pending[id] && current.items[id]?.custom_name) {
        current.confirmed[id] = true;
      }
    }
  }

  // 与提交过滤一致：额度小于 0 不限制；等于 0 时修改和清空都不收；大于 0 时只拒绝超出的新名称
  function quotaHolds(current, uploading) {
    const held = new Map();
    const device = current.userId.startsWith("V2:");
    const games = { quota: current.quota, used: device ? current.used : Object.keys(current.confirmed).length };
    const dlc = current.dlc && { ...current.dlc };
    for (const payload of Object.values(current.pending)) {
      const key = String(payload.appid);
      const error = current.syncErrors[key];
      if (device && error && !quotaError(current, error)) continue;
      if (current.quota === 0) {
        held.set(key, QUOTA_DENIED);
        continue;
      }
      const denied = device && error && error.code !== "quota_local" && error.code !== "not_allowed";
      const child = denied ? error.code.startsWith("dlc_") : device && payload.category === "dlc";
      // 旧待办缺少类别，不能据此占用游戏额度。交给已有的服务端逐条核验
      if (device && dlc && !denied && !["game", "dlc"].includes(payload.category)) continue;
      const pool = child ? dlc : games;
      if (!pool || pool.quota === -1) continue;
      // 目录变化不推进个人版本。上传前仅放行可能被旧分类误拦的未提交项，回执拒绝和排队占用不放行
      if (uploading && device && dlc && (!error || error.code === "quota_local")) {
        const cached = child ? current.dlc : current;
        const other = child ? current : current.dlc;
        const blocked = cached.quota > 0 && cached.used >= cached.quota;
        if (blocked && (other.quota === -1 || other.quota > 0 &&
            (current.confirmed[key] || !payload.custom_name || other.used < other.quota))) continue;
      }
      if (pool.quota === null || pool.quota === 0) {
        held.set(key, child ? (pool.quota === null ? "DLC 名称额度尚未配置" : "当前权益未开放 DLC 名称") : QUOTA_DENIED);
        continue;
      }
      if (!payload.custom_name || current.confirmed[key]) {
        continue;
      }
      if (pool.used === undefined) continue;
      if (pool.used >= pool.quota) {
        held.set(key, child ? "DLC 自定义名称额度已用完" : QUOTA_EXHAUSTED);
        continue;
      }
      pool.used += 1;
    }
    return held;
  }

  function applyQuotaHold(snapshot, { usageChanged = false, verified = false, dlcChanged = false, uploading = false } = {}) {
    const current = normalize(snapshot);
    if (!current.userId.startsWith("V2:")) rememberConfirmed(current);
    const held = quotaHolds(current, uploading);
    // 本地排队占用可以随待办撤销而释放，不能和服务器已拒绝的条目共用恢复条件
    const code = current.userId.startsWith("V2:") ? "quota_local" : undefined;
    for (const [key, error] of Object.entries(current.syncErrors)) {
      if (!quotaError(current, error)) {
        continue;
      }
      const reason = held.get(key);
      const pending = current.pending[key];
      // 权益恢复时额度数值可能和停用前相同。只有重新核实可用权益，才能解除任务拒绝
      if (pending && current.userId.startsWith("V2:") && error.code !== "quota_local") {
        const child = error.code === "not_allowed" ? pending.category === "dlc" : error.code.startsWith("dlc_");
        const usage = child ? current.dlc : current;
        if (!usage || usage.used === undefined) continue;
        const full = error.code === "quota_exhausted" || error.code === "dlc_quota_exhausted";
        if (full ? !(child ? dlcChanged : usageChanged) : !verified || !usage.quota) continue;
      }
      if (!reason || !pending) {
        delete current.syncErrors[key];
        held.delete(key);
        continue;
      }
      const fingerprint = payloadFingerprint(pending);
      if (error.message !== reason || error.fingerprint !== fingerprint) {
        current.syncErrors[key] = { message: reason, fingerprint, code: error.code };
      }
      held.delete(key);
    }
    for (const [key, reason] of held) {
      const pending = current.pending[key];
      if (!pending || current.syncErrors[key]) {
        continue;
      }
      current.syncErrors[key] = {
        message: reason, ...(code && { code }),
        fingerprint: payloadFingerprint(pending),
      };
    }
    return current;
  }

  function updateDlcUsage(current, dlc) {
    if (dlc === undefined) return false;
    const changed = !current.dlc || current.dlc.used !== dlc.used || current.dlc.quota !== dlc.quota;
    current.dlc = { used: dlc.used, quota: dlc.quota };
    return changed;
  }

  function withQuota(snapshot, quota, used, dlc) {
    const current = normalize(snapshot);
    const changed = current.quota !== quota || (used !== undefined && current.used !== used);
    current.quota = quota;
    if (used !== undefined) current.used = used;
    const dlcChanged = updateDlcUsage(current, dlc);
    return applyQuotaHold(current, { usageChanged: changed, verified: used !== undefined, dlcChanged });
  }

  function quotaBlocked(snapshot) {
    const current = normalize(snapshot);
    return Object.values(current.pending).some((payload) => {
      const blocked = current.syncErrors[String(payload.appid)];
      return !!blocked
        && quotaError(current, blocked)
        && blocked.fingerprint === payloadFingerprint(payload);
    });
  }

  function pendingBatch(snapshot, limit = BATCH_MAX) {
    const size = Math.max(1, Math.min(BATCH_MAX, Number(limit) || BATCH_MAX));
    const current = normalize(snapshot);
    return Object.values(current.pending).filter((payload) => {
      const blocked = current.syncErrors[String(payload.appid)];
      return !blocked || blocked.fingerprint !== payloadFingerprint(payload);
    }).slice(0, size).map(item => {
      const payload = payloadOf(item);
      if (current.userId.startsWith("V2:")) payload.baseRevision = item.baseRevision;
      if (item.fields) payload.fields = item.fields;
      return payload;
    });
  }

  root.STUserNamesSnapshot = Object.freeze({
    ready: true,
    BATCH_MAX,
    aliasKey,
    emptySnapshot,
    emptyIndex,
    normalize,
    syncHoldOf,
    normalizeIndex,
    readUser,
    writeUser,
    userIdOf,
    signedInUserId,
    sameUser,
    compactCloud,
    displayMap,
    searchMap,
    applyLocal,
    applyLocalMany,
    finishApply,
    mergeCloud,
    confirmCloudItem,
    blockPending,
    blockPendingBatch,
    applyQuotaHold,
    withQuota,
    quotaBlocked,
    payloadFingerprint,
    pendingBatch,
  });
})(typeof globalThis !== "undefined" ? globalThis : self);
