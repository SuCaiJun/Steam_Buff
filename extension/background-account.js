/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 素材君双接口切换、设备登录与权益核验
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const config = root.STConfig;
  const { urls, account } = config;
  const { stateKey: STATE, versionKey: VERSION } = account;
  const storage = root.STSettings.storage;
  const AUTH = storage.AUTH_KEY;
  const MEMBER = root.STSettingsMembership.KEY;
  const CLOUD = storage.CLOUD_CHANNEL_KEYS;
  const { CHANNEL_KEY, META_KEY } = root.STSettingsCloud;
  const V1 = "st.account.v1";
  const V2 = "st.account.v2";
  const DEVICE = "st.account.installation";
  const PENDING = "st.account.authorization";
  const SNAPSHOT = "st.userNames.snapshot";
  const EXPIRY = "buff-account-expiry";
  const auth = root.STAuthSession;
  const client = root.STAuthClient;
  const profile = root.STAccountProfile;
  const log = root.STLoggerFactory.createLogger("extension", "buff-account");
  const flights = new Map();
  const edits = new Set();
  const meters = new Set();
  let latestMeter;
  // 仅供当前工作线程的账号页展示。休眠后以概览为准，不在每次联想时重写会员存储
  const counters = new Map();
  let noteBatch;
  let issued = 0, published = 0;

  // 仅设置页可订阅当前登录代次的用量。额度不写入会员存储，避免触发跨页面的权限重算
  function watchMeter(port) {
    meters.add(port);
    port.onDisconnect.addListener(() => meters.delete(port));
    if (latestMeter) notify(port, latestMeter);
    for (const counter of counters.values()) notify(port, counter);
  }

  function notify(port, meter) {
    if (port.name !== "buff-quota:" + meter.epoch) return;
    try {
      port.postMessage(meter);
    } catch (error) {
      // 页面可能在响应抵达后、断开事件到达前关闭，展示通道失败不能改变业务写入结果
      meters.delete(port);
      log.warn("account-quota-port-failed", "账号用量通知通道已关闭", { error });
    }
  }

  function publish(epoch, ticket, value) {
    // 并发请求按发起顺序取最近一份有效回执，迟到的概览不能盖掉后续的限流
    if (ticket < published) return;
    published = ticket;
    latestMeter = { epoch, at: Date.now(), ...value };
    for (const port of meters) notify(port, latestMeter);
  }

  async function metered(send) {
    const ticket = ++issued;
    const response = await send();
    return { ...standard(response), ticket, headers: response.headers };
  }

  function recordMeter(bound, reply) {
    const { body, headers } = reply;
    if (reply.limit) {
      publish(bound.epoch, reply.ticket, reply.limit);
      return;
    }
    if (reply.status === 403 && body.error_code === "api_disabled") {
      publish(bound.epoch, reply.ticket, { disabled: true });
      return;
    }
    if (!headers) return;
    const readCount = name => {
      const raw = headers.get("x-ratelimit-" + name);
      return raw !== null && /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : null;
    };
    const window = readCount("limit-10m"), daily = readCount("limit-daily");
    const windowLeft = readCount("remaining-10m"), dailyLeft = readCount("remaining-daily");
    const reset = readCount("reset-daily");
    // 未计量响应没有额度头。头不完整时不能用猜测值覆盖已知余额，也不能将已提交的业务误报成失败
    if ([window, daily, windowLeft, dailyLeft, reset].includes(null) || windowLeft > window || dailyLeft > daily ||
        !Number.isFinite(new Date(reset * 1000).getTime())) return;
    publish(bound.epoch, reply.ticket, { serverTime: body.timestamp, balance: {
      window, windowLeft, daily, dailyLeft, resetAt: new Date(reset * 1000).toISOString(),
      // 剩余为零可能已超出降档后的额度，只有完整查询才知道准确用量
      windowUsed: windowLeft ? window - windowLeft : null, dailyUsed: dailyLeft ? daily - dailyLeft : null,
      nextReleaseAt: null,
    } });
  }
  const claims = new Set();
  const unknownClaim = cause => failure("claim-unknown", label("buff_claim", "未能确认领取结果，请核对登录设备后重新授权"), cause);
  const unknownRenewal = cause => failure("renew-unknown", label("settings_account_renewUnknown", "续期结果待核对，请查看登录设备后重新登录"), cause);

  function watchEdit(port) {
    if (!/^buff-edit:(?:V1:[1-9]\d*|V2:[1-9]\d*:(?:new|[1-9]\d*))$/.test(port.name) || port.sender?.id !== chrome.runtime.id) return;
    edits.add(port);
    port.onDisconnect.addListener(() => edits.delete(port));
  }
  const read = keys => root.STSettingsBus.rawGet(keys, { strict: true, owner: "account" });
  async function write(patch) {
    const result = await root.STSettingsBus.rawSet(patch, { strict: true, owner: "account", reason: "account" });
    if (patch[STATE]) latestMeter = undefined;
    if (patch[STATE] || (patch[MEMBER] && !patch[MEMBER].current)) {
      counters.clear();
      root.STBuffRequests.reset();
    }
    return result;
  }
  const uuid = () => crypto.randomUUID();
  const label = (key, caption, params, suffix = "") => ({
    caption: root.STI18n.text(key, caption, params), key, params, suffix,
  });
  const failure = (code, message, cause) => {
    if (typeof message === "string") return Object.assign(new Error(message), { code });
    const { caption, ...buffLabel } = message;
    return Object.assign(new Error(caption + message.suffix, { cause }), { code, buffLabel });
  };
  const changed = () => failure("owner-changed", label("buff_switched", "账号或接口已切换"));
  const invalid = requestId => Object.assign(failure("invalid-response", label("buff_invalidReply", "素材君接口响应格式有误")), { requestId });
  const denied = new Set(["account_banned", "blocked", "app_disabled"]);
  const credential = x => typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
  const integer = x => Number.isSafeInteger(x) && x > 0;
  const state = (reason = "") => ({ epoch: uuid(), reason });
  const emptyCloud = () => Object.fromEntries(CLOUD.map(k => [k, null]));
  // 临时核验失败不改本机译文归属。尚未取得 UID 的登录按本次会话隔离，不能落入游客库
  const idle = session => ({ version: "V2", current: null, localOwner: session
    ? session.owner ? session.owner + ":" + (session.archive ?? "unlinked") : "V2:session:" + session.session_id
    : "V2:guest" });
  let transport;

  // 一次原子写入切换当前视图。旧扩展各处只知道原登录键，绝不会从该键读到应用凭据
  async function initialize(reason) {
    await client.exclusive(async () => {
      const keys = [VERSION, STATE, DEVICE, AUTH, MEMBER, storage.SETUP_KEY, SNAPSHOT, V2,
        root.STLifecyclePromptContract.installedVersionKey, ...CLOUD];
      const local = await read(keys);
      if (local[VERSION] && !["V1", "V2"].includes(local[VERSION])) throw failure("invalid-version", label("buff_badVersion", "接口版本设置无效"));
      const old = reason !== "install" || keys.slice(3).some(k => Object.hasOwn(local, k));
      const version = local[VERSION] || (old ? "V1" : "V2");
      const patch = {};
      if (!local[VERSION]) patch[VERSION] = version;
      if (!local[STATE]) patch[STATE] = state();
      if (!local[DEVICE]) patch[DEVICE] = uuid();
      if (version === "V1" && !account.legacyEnabled) {
        Object.assign(patch, archive(local), { [VERSION]: "V2", [STATE]: state("retired") });
      } else if (!local[VERSION] && version === "V2") patch[MEMBER] = idle();
      if (Object.keys(patch).length) await write(patch);
    });
  }

  function archive(local) {
    return {
      [V1]: { auth: local[AUTH] || null, userId: local[MEMBER]?.userId || "",
        cloud: Object.fromEntries(CLOUD.filter(k => Object.hasOwn(local, k)).map(k => [k, local[k]])) },
      [AUTH]: null, [MEMBER]: idle(local[V2]), ...emptyCloud(),
    };
  }

  async function current(expected, extra = []) {
    const local = await read([VERSION, STATE, AUTH, MEMBER, V2, ...extra]);
    const version = local[VERSION];
    if (!["V1", "V2"].includes(version) || !local[STATE]?.epoch) throw failure("not-initialized", label("buff_noApi", "素材君接口尚未初始化"));
    const { epoch, reason } = local[STATE];
    const session = version === "V1" ? local[AUTH] : local[V2];
    if (expected && (epoch !== expected.epoch || version !== expected.version)) throw changed();
    return { local, version, epoch, reason, session };
  }

  function view({ version, epoch, session, reason, local }) {
    // 升级前的快照可能缺少会员分组或 DLC 权益，留给正常概览刷新重新核验
    const cached = local[MEMBER]?.current;
    const card = version === "V2" && session && local[MEMBER]?.validUntil > Date.now()
      && cached?.apiQuota && Object.hasOwn(cached, "membership") && typeof cached.permissions?.dlcNames === "boolean"
      && cached.owner === session.owner ? cached : null;
    let meter;
    if (version === "V2" && session) {
      if (local[MEMBER]?.unavailable === "api_disabled") meter = { disabled: true };
      else if (latestMeter?.epoch === epoch) meter = latestMeter;
    }
    return { version, epoch, reason, logged: !!session, card, verifiedAt: card ? local[MEMBER].updatedAt : null, ...(meter && { meter }) };
  }

  // 固定业务入口由后台附加设备令牌，禁止重定向及站点 Cookie
  async function request(url, method, body, bearer, operationId, timeout = client.DEFAULT_TIMEOUT_MS, archive, idempotencyKey) {
    const headers = { Accept: "application/json" };
    if (bearer) headers.Authorization = "Bearer " + bearer;
    if (idempotencyKey !== undefined) headers["Idempotency-Key"] = idempotencyKey;
    if (archive != null) headers["X-Buff-Profile"] = archive;
    if (body !== undefined) headers["Content-Type"] = typeof body === "string"
      ? "application/x-www-form-urlencoded;charset=UTF-8" : "application/json";
    const init = { method, headers: config.client.versionedHeaders(url, headers), cache: "no-store",
      credentials: "omit", redirect: "error", body: typeof body === "string" ? body : JSON.stringify(body) };
    const { response, data } = await transport(url, init, timeout);
    const result = client.parseJson(data);
    if (!result || typeof result !== "object" || Array.isArray(result)) throw invalid();
    if (operationId) log.network("account-response-read", "素材君账号请求已读取", {
      operationId, response: { status: response.status }, request: { method, url: url.split("?")[0] },
    });
    return { status: response.status, ok: response.ok, body: result, headers: response.headers };
  }

  async function device(operation, input, operationId) {
    const reply = await request(urls.deviceAction(operation), "POST", { app_code: account.appCode, ...input }, null, operationId);
    const { data } = unpack(standard(reply));
    if (data.partial) throw invalid(reply.body.request_id);
    return data;
  }

  async function legacy(path, payload, operationId, timeout, bearer) {
    return request(config.loginAuth("/auth/" + path), "POST", payload, bearer, operationId, timeout);
  }

  function checkedV1(reply) {
    if (reply.status === 409 && reply.body.error_code === "ACCOUNT_MIGRATING")
      throw failure("ACCOUNT_MIGRATING", label("settings_account_migrating", "账号正在迁移，请在新站查看进度"));
    if (reply.status === 403 && reply.body.error_code === "ACCOUNT_MIGRATED")
      throw failure("ACCOUNT_MIGRATED", label("buff_moved", "账号已迁移，请切换至 V2接口"));
    if (!profile.okCode(reply)) throw failure("legacy-" + reply.status, label("buff_legacyError", "旧站授权失败 · ", undefined, reply.status));
    return reply.body;
  }

  function credentials(data, previous) {
    if (data.status !== "authorized" || typeof data.session_id !== "string" || !/^[1-9]\d*$/.test(data.session_id)
      || !credential(data.access_token) || !credential(data.refresh_token)
      || typeof data.expires_at !== "string" || typeof data.access_expires_at !== "string"
      || !Number.isFinite(Date.parse(data.expires_at)) || !Number.isFinite(Date.parse(data.access_expires_at))
      || (previous && (data.session_id !== previous.session_id || data.expires_at !== previous.expires_at
        || data.refresh_token === previous.refresh_token || data.access_token === previous.access_token))) throw invalid();
    return { session_id: data.session_id, access_token: data.access_token, refresh_token: data.refresh_token,
      access_expires_at: data.access_expires_at, expires_at: data.expires_at, owner: previous ? previous.owner : null,
      archive: previous ? previous.archive : null };
  }

  // 换发占用同一提交队列。排到换发之后仍有标记，才表示回执丢失或工作线程中断
  async function afterRenewal(active) {
    if (!active.session?.renewing) return active;
    const latest = await client.exclusive(() => current(active));
    if (latest.session.renewing) throw unknownRenewal();
    return latest;
  }

  // 单次换发只在工作线程中执行。先记录在途状态，断线或工作线程被回收后不重放可能已消费的刷新令牌
  async function renew(bound) {
    return client.exclusive(async () => {
      const { session } = await current(bound);
      if (!session || session.session_id !== bound.session.session_id) throw changed();
      if (session.access_token !== bound.session.access_token) return session;
      if (session.renewing) throw unknownRenewal();
      await write({ [V2]: { ...session, renewing: true } });
      try {
        const data = await device("token/refresh", { refresh_token: session.refresh_token });
        const next = credentials(data, session);
        await write({ [V2]: next });
        return next;
      } catch (cause) {
        if ((cause.status === 401 && cause.code === "invalid_credential") || (cause.status === 403 && denied.has(cause.code))) {
          await write({ [V2]: null, [STATE]: state(cause.code), [MEMBER]: idle() });
          throw cause;
        }
        // 换发结果未知时保留在途标记，避免重放。已核验的本地权益仍受原截止时间约束
        throw unknownRenewal(cause);
      }
    });
  }

  async function scheduleExpiry(card, session) {
    const end = Date.parse(session.expires_at);
    const when = card.vip && card.expires !== null ? Math.min(end, card.expires * 1000) : end;
    if (when <= Date.now()) throw failure("expired", label("buff_expiredRight", "权益已到期，请刷新账号"));
    await chrome.alarms.create(EXPIRY, { when });
    return when;
  }

  async function overview(bound, operationId, compare) {
    bound = await afterRenewal(bound);
    let session = bound.session;
    const url = new URL(urls.overview);
    if (compare) url.searchParams.set("include", "comparison");
    let settledNotes;
    const query = () => {
      // 只用概览替换发出查询前已完成的备注回执。续期后重新取样，写入和查询的发起顺序不能证明提交顺序
      settledNotes = noteBatch?.epoch === bound.epoch ? undefined : counters.get("gameNotes");
      return metered(() => request(url.href, "GET", undefined, session.access_token, operationId));
    };
    let reply = await query();
    if (reply.status === 401 && reply.body.error_code === "access_expired") {
      session = await renew(bound);
      await current(bound);
      reply = await query();
    }
    return client.exclusive(async () => {
      const active = await current(bound);
      if (active.session?.access_token !== session.access_token) throw changed();
      // 服务端轮换后旧访问凭据会失效。迟到的旧回执不能覆盖未决标记或据此注销设备
      if (active.session.renewing && (reply.ok || reply.status === 401)) throw unknownRenewal();
      if (!reply.ok) {
        const code = reply.body.error_code;
        if ((reply.status === 429 && code === "api_rate_limited") || (reply.status === 403 && code === "api_disabled")) {
          recordMeter(active, reply);
          return unpack(reply);
        }
        const expired = reply.status === 401 && code === "invalid_credential";
        const blocked = reply.status === 403 && denied.has(code);
        if (expired || blocked) {
          await write({ [V2]: null, [MEMBER]: idle(), [STATE]: state(code) });
        }
        throw Object.assign(failure(code, expired ? label("settings_account_loginExpired", "登录已过期，请重新登录")
          : reply.status === 500 ? label("settings_account_unavailable", "会员服务暂不可用") : label("buff_authFailed", "账号核验失败 · ", undefined, reply.status)),
          { status: reply.status, requestId: reply.body.request_id });
      }
      if (reply.body.data.partial) throw invalid(reply.body.request_id);
      const card = profile.overview(reply.body.data);
      if (session.owner && session.owner !== card.owner) throw changed();
      const comparison = compare && card.vip ? profile.comparison(reply.body.data, card) : null;
      const validUntil = await scheduleExpiry(card, session);
      const patch = { [MEMBER]: { version: "V2", current: card, validUntil, updatedAt: Date.now() } };
      const changedArchive = session.archive !== card.archive;
      // 首次建档不改变本地归属，已有档案发生变化时让在途视图过期
      if (session.owner && changedArchive && session.archive !== null) patch[STATE] = state();
      patch[MEMBER].epoch = patch[STATE]?.epoch ?? active.epoch;
      if (!session.owner || changedArchive) {
        session = { ...session, owner: card.owner, archive: card.archive };
        patch[V2] = session;
      }
      await write(patch);
      const old = active.local[MEMBER]?.current;
      // 同一档案、同一权益的计数回执可能比概览新，只用于显示，不写回已核验的权益
      for (const [key, item] of counters) {
        const usage = card.usage?.[key];
        if (item.epoch !== patch[MEMBER].epoch || !sameUsageScope(old, card, key) ||
            (key === "gameNotes" ? item === settledNotes || item.quota !== usage.quota :
              item.quota !== usage.dailyQuota || !newerDayCount(item.date, item.used, usage.date, usage.dailyUsed))) {
          counters.delete(key);
          continue;
        }
        if (key === "gameNotes" && item.ticket < reply.ticket && item.used !== usage.used) item.pending = true;
        item.verifiedAt = patch[MEMBER].updatedAt;
      }
      publish(patch[MEMBER].epoch, reply.ticket, { balance: card.apiQuota, serverTime: reply.body.timestamp });
      if (changedArchive || !old || old.entitlementId !== card.entitlementId || old.pricesEnabled !== card.pricesEnabled
          || old.profile !== card.profile || old.expires !== card.expires
          || JSON.stringify(old.permissions) !== JSON.stringify(card.permissions)) root.STBuffRequests.reset();
      // 首次核验补齐归属后，返回值必须与此刻再次读取同一会话得到的资料一致
      const result = view({ ...active, session, local: patch, ...patch[STATE] });
      if (comparison) result.comparison = comparison;
      return result;
    });
  }

  async function legacyCenter(bound, operationId) {
    const sessionKey = auth.authKey(bound.session);
    const ownerId = bound.local[MEMBER]?.userId || "";
    const api = client.createClient({ storage, refreshUrl: config.loginAuth("/auth/refresh") });
    const result = await api.authedRequest(config.steamBuff("/user/center"), {
      method: "GET", sessionKey, ownerId, operationId, touchAuth: false,
    });
    // 续期被拒或新令牌仍被明确拒绝时，向导需要恢复登录入口。迟到的拒绝不能清除之后的会话
    const reply = { ...result.response, body: result.body };
    if (!result.auth || profile.centerExpired(reply)) {
      if (result.auth) {
        const decision = await client.commitStored(storage, { kind: "reject", sent: result.auth, ownerId, operationId });
        if (decision.action !== "clear") throw changed();
      }
      throw failure("unauthorized", label("settings_account_loginExpired", "登录已过期，请重新登录"));
    }
    const card = profile.centerData(reply, result.auth, ownerId);
    // 旧站可能仅返回其他权限。展示用的默认关闭值不能充当名称权益已核验的证据
    const namesVerified = typeof reply.body.permissions?.customNames === "boolean" || card.usage.customNames.quota !== null;
    return client.exclusive(async () => {
      const active = await current(bound);
      if (auth.authKey(active.session) !== sessionKey) throw changed();
      const membership = profile.membershipSnapshot(card);
      if (!await storage.setMembership(membership, { sessionKey, ownerId, operationId })) throw changed();
      return { ...view(active), card, namesVerified };
    });
  }

  async function inspect(bound, operationId, compare = false) {
    if (!bound.session) return view(bound);
    const key = bound.epoch;
    // 对比包含概览。普通刷新进行中时先等待令牌轮换完成，再用同一账号的新凭据按需查对比
    const pending = flights.get(key);
    if (pending && compare === pending.compare) return pending.task;
    if (pending && !compare) {
      const plain = { ...await pending.task };
      delete plain.comparison;
      return plain;
    }
    // 立即登记排队的对比，避免普通刷新结束到读回新令牌之间又插入一笔刷新
    const task = pending ? pending.task.then(async result => {
      const active = await current(bound);
      return result.card.vip ? overview(active, operationId, true) : result;
    }) : bound.version === "V2" ? overview(bound, operationId, compare) : legacyCenter(bound, operationId);
    flights.set(key, { task, compare });
    try {
      return await task;
    } catch (error) {
      if (bound.version === "V2" && flights.get(key).task === task) await client.exclusive(async () => {
        const active = await current();
        if (active.epoch !== key || !active.session) return;
        // 刷新失败仍向调用方报错。只沿用同一登录和档案下未到期的快照，不回写或延长核验时间
        const disabled = error.status === 403 && error.code === "api_disabled";
        const deniedRight = error.status === 403 && (error.code === "entitlement_denied" || error.code === "forbidden");
        const member = active.local[MEMBER];
        if (!disabled && !deniedRight && error.code !== "expired" && view(active).card
            && member.epoch === key && member.current.archive === active.session.archive) return;
        await write({ [MEMBER]: { ...idle(active.session), unavailable: disabled ? "api_disabled" : "unverified" } });
      });
      throw error;
    } finally {
      if (flights.get(key).task === task) flights.delete(key);
    }
  }

  async function refreshLegacy(input) {
    const active = await current();
    if (active.version !== "V1" || !active.session || auth.authKey(input.sent) !== auth.authKey(active.session))
      throw changed();
    if (active.session.access_seq > input.sent.access_seq) return { action: "keep", auth: active.session };
    return client.refreshStored(storage, {
      sent: input.sent, ownerId: input.ownerId, operationId: input.operationId, requestId: input.requestId,
      refreshUrl: config.loginAuth("/auth/refresh"), timeoutMs: input.timeoutMs,
    }, sent => legacy("refresh", { refresh_token: sent.refresh_token }, input.operationId, input.timeoutMs));
  }

  async function migrated(sent) {
    await client.exclusive(async () => {
      const active = await current();
      if (active.version !== "V1" || !active.session || auth.authKey(active.session) !== auth.authKey(sent)) return;
      await write({ [AUTH]: null, [MEMBER]: null, [STATE]: state("ACCOUNT_MIGRATED"), ...emptyCloud() });
    });
  }

  async function pending() {
    return (await chrome.storage.session.get(PENDING))[PENDING];
  }

  // 长码仅保存在本次浏览器会话。页面只拿短码、可公开的确认链接及本机申请编号
  async function take(id) {
    const task = await pending();
    if (!task || (id && task.id !== id)) return null;
    await chrome.storage.session.remove(PENDING);
    return task;
  }

  async function cancelRemote(task) {
    if (task?.version !== "V2" || !task.code || task.expires <= Date.now()) return;
    const data = await device("device/cancel", { device_code: task.code });
    if (data.status === "consumed") throw failure("consumed", label("settings_account_claimed", "请到登录设备核对领取结果"));
    if (!["cancelled", "denied", "expired"].includes(data.status)) throw invalid();
  }

  function publicDevice(task, data) {
    const url = new URL(data.verify_url_complete);
    const base = new URL(data.verify_url);
    const code = data.user_code;
    const v2 = task.version === "V2";
    if (typeof code !== "string" || !code || !integer(data.expires_in) || !integer(data.interval)
      || typeof data.device_code !== "string" || !data.device_code
      || (v2 && (!credential(data.device_code) || !/^[A-F0-9]{4}(-[A-F0-9]{4}){2}$/.test(code)))
      || url.protocol !== "https:" || url.username || url.password || url.hash || url.port
      || url.searchParams.size !== 1 || url.searchParams.get("code") !== code
      || base.href !== url.origin + url.pathname
      || (v2 ? base.href !== urls.authorize : ![config.hosts.site, config.hosts.legacySite].includes(url.hostname)
        || base.pathname !== "/login-auth/device")) throw invalid();
    return { id: task.id, user_code: code, verify_url: base.href, verify_url_complete: url.href,
      interval: data.interval, expires_at: Date.now() + data.expires_in * 1000 };
  }

  async function start(input) {
    if (typeof input.id !== "string" || !input.id || typeof input.name !== "string" || !input.name
      || !["steam", "browser"].includes(input.client)) throw invalid();
    const task = await client.exclusive(async () => {
      const { session, version, epoch, local } = await current(input, [DEVICE]);
      if (session) throw changed();
      const active = await pending();
      if (active && active.expires > Date.now()) throw failure("in-progress", label("buff_inProgress", "已有登录申请，请先在原页面取消"));
      const task = { version, epoch, id: input.id, installation: local[DEVICE],
        expires: Date.now() + client.DEFAULT_TIMEOUT_MS };
      await chrome.storage.session.set({ [PENDING]: task });
      return task;
    });
    log.info("device-login-received", "已收到设备登录申请", { operationId: input.operationId });
    let data;
    try {
      data = task.version === "V2"
        ? await device("device/start", { device_id: task.installation, device_name: input.name, client_type: input.client }, input.operationId)
        : checkedV1(await legacy("device/start", { device_name: input.name }, input.operationId));
      const result = publicDevice(task, data);
      const accepted = await client.exclusive(async () => {
        if ((await pending())?.id !== task.id) return false;
        await current(task);
        await chrome.storage.session.set({ [PENDING]: { ...task, code: data.device_code, expires: result.expires_at,
          interval: result.interval, next: Date.now() + result.interval * 1000 } });
        return true;
      });
      if (!accepted) {
        await cancelRemote({ ...task, code: data.device_code, expires: result.expires_at });
        throw changed();
      }
      return result;
    } catch (error) {
      await client.exclusive(() => take(task.id));
      throw error;
    }
  }

  async function signOut(version, session) {
    if (version === "V2") {
      const data = await device("session/logout", { refresh_token: session.refresh_token });
      // 续期丢包时旧刷新令牌可能已失效，只有明确的退出回执才能证明站点设备已撤销
      if (data.status !== "logged_out") throw failure(data.status, label("buff_revoked", "请查看登录设备并确认撤销结果"));
    } else {
      checkedV1(await legacy("logout", {}, "", client.DEFAULT_TIMEOUT_MS, session.access_token));
    }
  }

  async function poll(input) {
    if (!input.id) throw invalid();
    if (claims.has(input.id)) return { status: "pending" };
    claims.add(input.id);
    try {
      return await claim(input);
    } finally {
      claims.delete(input.id);
    }
  }

  async function claim(input) {
    const task = await client.exclusive(async () => {
      await current(input);
      const saved = await pending();
      if (!saved || saved.id !== input.id || !saved.code || saved.epoch !== input.epoch) throw changed();
      if (saved.expires <= Date.now()) {
        await take(saved.id);
        throw failure("expired", label("settings_account_codeExpired", "验证码已过期"));
      }
      // 同一工作线程的并发领取已合并。剩余在途标记表示上次线程退出前没有得到可信回执
      if (saved.claiming) {
        await take(saved.id);
        throw unknownClaim();
      }
      if (saved.next > Date.now()) return null;
      await chrome.storage.session.set({ [PENDING]: { ...saved, claiming: true } });
      return saved;
    });
    if (!task) return { status: "pending" };
    let data;
    try {
      if (task.version === "V2") {
        data = await device("device/token", { device_code: task.code });
      } else {
        const reply = await legacy("device/token", { device_code: task.code });
        if (reply.status === 410 || reply.status === 400) {
          data = { status: "expired" };
        } else data = profile.okCode(reply, 202) && reply.body.status === "authorization_pending"
          ? { status: "pending" } : { ...checkedV1(reply), status: "authorized" };
      }
    } catch (cause) {
      await client.exclusive(async () => {
        if (!await take(task.id) || cause.code !== "ACCOUNT_MIGRATED") return;
        await current(task);
        await write({ [STATE]: state("ACCOUNT_MIGRATED") });
      });
      if (cause.code === "ACCOUNT_MIGRATED" || cause.code === "ACCOUNT_MIGRATING" || cause.requestId && cause.status < 500) throw cause;
      throw unknownClaim(cause);
    }
    try {
      return await finishClaim(task, data);
    } catch (cause) {
      if (data.status === "authorized") throw unknownClaim(cause);
      throw cause;
    }
  }

  async function finishClaim(task, data) {
    const result = await client.exclusive(async () => {
      const saved = await pending();
      if (saved?.id !== task.id) return null;
      if (data.status === "pending") {
        await chrome.storage.session.set({ [PENDING]: { ...task, next: Date.now() + task.interval * 1000 } });
        return { status: "pending" };
      }
      await take(task.id);
      if (data.status !== "authorized") {
        if (!denied.has(data.status) && !["expired", "denied", "cancelled", "consumed"].includes(data.status)) throw invalid();
        return { status: data.status };
      }
      const active = await current(task);
      if (active.session) throw changed();
      const next = state();
      if (task.version === "V2") {
        const session = credentials(data);
        await write({ [V2]: session, [STATE]: next, [MEMBER]: idle(session) });
      } else {
        if (!profile.deviceAuthorized({ ok: true, status: 200, body: data })) throw invalid();
        await write({ [AUTH]: auth.nextAuth(data), [MEMBER]: null, [STATE]: next });
      }
      return { status: "authorized", epoch: next.epoch, version: task.version };
    });
    if (result) return result;
    // 领取与取消交错时，撤销已签发的那台设备，不能让取消后抵达的凭据写入当前登录
    if (data.status === "authorized") await signOut(task.version, data);
    return { status: "cancelled" };
  }

  async function logout(input) {
    const { version, session } = await client.exclusive(async () => {
      const active = await current(input);
      if (!active.session) throw changed();
      const reset = active.version === "V1" ? { [AUTH]: null, [MEMBER]: null, ...emptyCloud() }
        : { [V2]: null, [MEMBER]: idle() };
      await write({ ...reset, [STATE]: state() });
      return active;
    });
    try {
      await signOut(version, session);
      return { remoteLogoutSucceeded: true };
    } catch (error) {
      log.warn("account-logout-partial", "本地登录已清除，远端退出未确认", { error });
      return { remoteLogoutSucceeded: false };
    }
  }

  function pendingNames(local, id) {
    const snapshot = id && local[SNAPSHOT]?.byUser?.[id];
    return snapshot ? root.STUserNamesSnapshot.normalize(snapshot) : null;
  }

  async function switchVersion(input) {
    const target = input.target;
    if (target !== "V2" && !(target === "V1" && account.legacyEnabled)) throw invalid();
    const result = await client.exclusive(async () => {
      const active = await current(input, [V1, SNAPSHOT, ...CLOUD]);
      if (active.version === target) return { active };
      const local = active.local;
      const next = state();
      const patch = { [VERSION]: target, [STATE]: next };
      if (target === "V2") {
        Object.assign(patch, archive(local));
        // 已发送的批次可能在切换期间收到回执。沿用名称同步的先读后写流程，不覆盖人工处理中的失败
        const id = patch[V1].userId;
        const snapshot = pendingNames(local, id);
        if (snapshot && !snapshot.syncHold && Object.keys(snapshot.pending).length) {
          const book = local[SNAPSHOT];
          patch[SNAPSHOT] = { ...book, byUser: { ...book.byUser, [id]: { ...book.byUser[id], syncHold: "read-pending" } } };
        }
      } else {
        const saved = local[V1];
        // 恢复账号时先隔离旧权益，通过本人核验后再放开旧版任务
        patch[AUTH] = saved?.auth ? { ...saved.auth, activation: next.epoch } : null;
        patch[MEMBER] = patch[AUTH] ? { userId: saved.userId, verifying: true } : null;
        if (saved) {
          Object.assign(patch, saved.cloud);
          // V2 期间仍可修改通用设置，切回时必须拿本机现值重新比较，不能复用之前的待确认决定
          const channel = saved.cloud[CHANNEL_KEY], meta = saved.cloud[META_KEY];
          if (channel?.enabled && channel.id === meta?.id) {
            patch[META_KEY] = { ...meta, dirty: true, editSeq: meta.editSeq + 1, pending: null };
          }
        }
        patch[V1] = null;
      }
      await write(patch);
      const task = await take();
      return { task, active: await current({ version: target, epoch: next.epoch }) };
    });
    let cancelFailed = false;
    try {
      await cancelRemote(result.task);
    } catch (error) {
      cancelFailed = true;
      log.warn("device-cancel-failed", "已切换接口，未确认原设备申请已取消", { error });
    }
    log.info("account-switch-success", "已切换素材君接口", { operationId: input.operationId, version: target });
    return { ...await inspect(result.active, input.operationId), cancelFailed };
  }

  async function onExpiry() {
    const active = await current();
    if (active.version === "V2" && active.session) await inspect(active);
  }

  // 浏览器重启后恢复一个到期提醒，过期快照只用于确定核验时间
  async function resume() {
    const active = await current();
    if (active.version !== "V2" || !active.session) return;
    const end = active.local[MEMBER]?.validUntil;
    if (end > Date.now()) await chrome.alarms.create(EXPIRY, { when: end });
    else await inspect(active);
  }

  async function dispatch(input) {
    if (input.action === "read") return view(await current());
    if (!input.epoch || !["V1", "V2"].includes(input.version)) throw changed();
    switch (input.action) {
      case "start": return start(input);
      case "poll": return poll(input);
      case "cancel": {
        if (!input.id) throw invalid();
        const task = await client.exclusive(() => take(input.id));
        await cancelRemote(task);
        return { status: "cancelled" };
      }
      case "overview": return inspect(await current(input), input.operationId);
      case "comparison": {
        const active = await current(input);
        // 即使权益已到期，仍可凭同一设备会话手动重试核验
        if (active.version !== "V2" || !active.session?.owner) throw changed();
        return inspect(active, input.operationId, true);
      }
      case "membership": return client.exclusive(async () => {
        const active = await current(input);
        if (active.version !== "V1" || !active.session || auth.authKey(active.session) !== input.sessionKey) throw changed();
        return storage.setMembership(input.snapshot, {
          sessionKey: input.sessionKey, ownerId: input.ownerId, operationId: input.operationId,
        });
      });
      case "logout": return logout(input);
      case "switch": return switchVersion(input);
      case "use-migrated": {
        const active = await current(input);
        if (active.version !== "V1" || active.session || active.reason !== "ACCOUNT_MIGRATED") throw changed();
        return switchVersion({ ...input, target: "V2" });
      }
      case "pending": {
        const { local, version } = await current(input, [V1, SNAPSHOT, CHANNEL_KEY, META_KEY]);
        const id = version === "V1" ? local[MEMBER]?.userId : auth.businessAuth(local[MEMBER], null)?.ownerId;
        const snapshot = pendingNames(local, id);
        const editing = Array.from(edits).some(port => port.name === "buff-edit:" + (version === "V1" ? "V1:" + id : id));
        const cloud = version === "V1" ? local : {};
        const channel = cloud?.[CHANNEL_KEY], meta = cloud?.[META_KEY];
        const pendingCloud = channel?.enabled && channel.id === meta?.id && (meta.dirty || meta.conflict || meta.pending);
        return { unsynced: editing || !!pendingCloud || !!(snapshot && (snapshot.syncHold || Object.keys(snapshot.pending).length)) };
      }
      default: throw invalid();
    }
  }

  const publicReads = new Set(["markets", "prices/current", "prices/history", "prices/offers", "prices/app-history", "festivals"]);
  const operations = new Set([
    "names/resolve", "names/store", "names/batch", "names/sync", "names/get", "names/save", "names/delete", "names/list", "notes/list", "notes/get", "notes/batch",
    "notes/save", "community/names", "community/aliases", "community/list", "community/contribute", "community/vote", "search/suggestions", "search/click",
    "monitors/batch", "monitors/list", "monitors/create", "monitors/update", "monitors/delete", "names/create-job", "names/job-result", "names/job-results",
    "notifications/claim", "notifications/ack",
  ]);
  // 先核对开放接口信封，再依据错误码换发或清理会话，避免异常响应触发账号副作用
  function standard(reply) {
    const body = reply.body;
    const http = [0, 1, 401, 429].includes(body.code) ? 200 : body.code;
    if (!config.isApiEnvelope(body) || reply.status !== http || (body.code === 1 && (!body.data || Array.isArray(body.data)))) {
      throw invalid(typeof body.request_id === "string" ? body.request_id : undefined);
    }
    // 内部状态用于授权、计量和冲突处理。网络日志仍记录传输状态
    const result = { body, ok: body.code === 1, status: body.code };
    if (body.code === 429 && body.error_code === "api_rate_limited") {
      if (!body.data) throw invalid(body.request_id);
      const { retry_at, retry_after, limit_type } = body.data;
      if (!integer(retry_after) || !["rolling_10m", "daily", "both"].includes(limit_type)
          || typeof retry_at !== "string" || !Number.isFinite(Date.parse(retry_at))) throw invalid(body.request_id);
      result.limit = { balance: profile.balance(body.data), limitType: limit_type, retryAt: retry_at, serverTime: body.timestamp, requestId: body.request_id };
    }
    return result;
  }

  function unpack(reply, action) {
    const result = reply.body;
    if (reply.ok) return result;
    if (reply.status === 429 && result.error_code === "api_rate_limited") {
      const { retry_after, limit_type } = result.data;
      const wait = { seconds: retry_after };
      const message = limit_type === "daily" ? label("buff_rateDaily", "今日的账号 API 额度已用完，请在 $seconds$ 秒后重试", wait)
        : limit_type === "both" ? label("buff_rateBoth", "近 10 分钟和今日的账号 API 额度已用完，请在 $seconds$ 秒后重试", wait)
        : label("buff_rateWindow", "近 10 分钟的账号 API 额度已用完，请在 $seconds$ 秒后重试", wait);
      throw Object.assign(failure(result.error_code, message),
        { status: 429, requestId: result.request_id, retryAfter: retry_after, limitType: limit_type });
    }
    let message = result.msg;
    switch (result.error_code) {
      case "invalid_credential": message = label("settings_account_loginExpired", "登录已过期，请重新登录"); break;
      case "api_disabled": message = label("buff_apiDisabled", "账号 API 已停用"); break;
      case "search_quota_exhausted": message = label("settings_account_device_searchFull", "今日搜索联想次数已用完"); break;
      case "quota_exhausted":
        message = action === "notes/save" ? label("settings_account_device_notesFull", "游戏备注额度已用完")
          : label("settings_account_device_namesFull", "自定义名称额度已用完");
        break;
      case "profile_changed": message = label("settings_account_device_refreshRights", "权益已变化，请在账号页刷新后重试"); break;
      case "rate_limited":
        if (action === "search/click") message = label("settings_account_device_retryLater", "操作过于频繁，请在下一整点重试");
        break;
    }
    throw Object.assign(failure(result.error_code, message), { status: result.code, requestId: result.request_id });
  }

  // 只更新当前登录代次的用量，不延长会员核验有效期，也不推进名册同步游标
  async function nameUsage(input, reply, initial) {
    if (!root.STBuff.validNameUsage(reply.data)) throw invalid(reply.request_id);
    const { used, quota, dlc_used, dlc_quota } = reply.data;
    const dlc = { used: dlc_used, quota: dlc_quota };
    await client.exclusive(async () => {
      const live = await current({ version: "V2", epoch: input.epoch }, [SNAPSHOT]);
      const card = view(live).card;
      if (!card || auth.deviceOwner(card) !== input.ownerId) throw changed();
      // 同一账号刷新档位不一定切换会话。旧写入仍按回执确认，但不能用旧额度恢复已撤销的权限
      if (live.local[MEMBER].updatedAt !== initial.updatedAt ||
          !sameUsageScope(initial.current, card, "customNames") || !sameUsageScope(initial.current, card, "dlcNames")) return;
      const updates = {};
      const member = profile.withNameUsage(live.local[MEMBER], reply.data);
      if (member !== live.local[MEMBER]) updates[MEMBER] = member;
      const book = live.local[SNAPSHOT];
      const slot = book?.byUser?.[input.ownerId];
      // 权益重新生效后，同值写回的用量也能解除此前的权益拒绝
      if (slot && (slot.used !== used || slot.quota !== quota || !slot.dlc ||
          slot.dlc.used !== dlc_used || slot.dlc.quota !== dlc_quota ||
          Object.values(slot.syncErrors).some(error => ["not_allowed", "game_disabled", "dlc_disabled", "dlc_not_configured"].includes(error.code)))) {
        const next = root.STUserNamesSnapshot.withQuota(slot, quota, used, dlc);
        updates[SNAPSHOT] = { ...book, byUser: { ...book.byUser, [input.ownerId]: next } };
      }
      if (Object.keys(updates).length) await write(updates);
    });
  }

  // 单条写入没有可重放的提交号。结果未知只回读该游戏，待入库时保留服务器返回的任务号
  const editing = new Set();
  async function single(input, send, guard, initial) {
    const { action, data, ownerId } = input;
    const { appid, locale } = data;
    if (!integer(appid) || locale !== root.STBuff.locale) throw invalid();
    const key = "st.buff.single." + ownerId + "." + appid;
    if (editing.has(key)) throw failure("pending", label("buff_saving", "这款游戏正在保存，请稍后核对"));
    editing.add(key);
    const clear = async () => {
      if (!await root.STSettingsBus.rawRemove([key], { owner: "account", reason: "name-receipt" }))
        throw failure("reconcile", label("buff_reconcile", "提交编号尚未清除，请重新核对保存结果"));
    };
    try {
      const prior = (await read([key]))[key];
      if (action === "names/get" || prior?.unknown) {
        let previous;
        if (prior?.operation_id) {
          const result = await business({ ...input, action: "names/job-result", data: { operation_id: prior.operation_id } });
          if (result.data.operation_id !== prior.operation_id || result.data.items?.length !== 1 ||
              result.data.items[0].appid !== appid) throw invalid(result.request_id);
          previous = result.data.items[0];
        }
        let reply;
        try {
          reply = await send("names/get", { appid, locale });
          if (reply.data.appid !== appid || reply.data.locale !== locale) throw invalid(reply.request_id);
        } catch (error) {
          if (error.status !== 404 || error.code !== "not_found") throw error;
          reply = { data: { appid, missing: true }, request_id: error.requestId };
        }
        await guard();
        if (prior && !["waiting_catalog", "pending"].includes(previous?.status) && previous?.index_status !== "pending") await clear();
        if (prior?.unknown && action !== "names/get") {
          throw Object.assign(failure("reconcile", label("buff_recovered", "已读取云端名称，请刷新核对后再保存")),
            { requestId: reply.request_id });
        }
        if (previous) reply.data.previous_submission = previous;
        return reply;
      }
      await write({ [key]: { unknown: true, ...(prior?.operation_id && { operation_id: prior.operation_id }) } });
      let reply;
      try {
        reply = await send(action, data);
      } catch (error) {
        // 续期未决时业务未执行，恢复原待办。业务写入本身断网或回执不明仍保留待核标记
        if (error.code === "renew-unknown" || error.status === 0 && error.requestId
            || [403, 422].includes(error.status) || root.STBuff.apiLimited(error)) {
          if (prior) await write({ [key]: prior });
          else await clear();
        }
        throw error;
      }
      await guard();
      if (reply.data.appid !== appid) throw invalid(reply.request_id);
      if (reply.data.status === "waiting_catalog") {
        if (typeof reply.data.operation_id !== "string" || !reply.data.operation_id) throw invalid(reply.request_id);
        await write({ [key]: { operation_id: reply.data.operation_id } });
      } else {
        if (reply.data.locale !== locale || (action === "names/delete" && reply.data.deleted !== true)) throw invalid(reply.request_id);
        await nameUsage(input, reply, initial);
        await clear();
      }
      return reply;
    } finally {
      editing.delete(key);
    }
  }

  /** 业务端只接受固定动作及本次归属。站点 UID、设备令牌和目标地址均从后台取得 */
  async function business(input) {
    const { action, data, epoch, ownerId, operationId } = input;
    if (!epoch || !data || typeof data !== "object" || Array.isArray(data)) throw invalid();
    const bound = await afterRenewal(await current({ version: "V2", epoch }));
    const card = view(bound).card;
    if (!card && bound.session) {
      const disabled = bound.local[MEMBER]?.unavailable === "api_disabled";
      throw disabled ? failure("api_disabled", label("buff_apiDisabled", "账号 API 已停用"))
        : failure("unverified", label("settings_account_device_unverified", "已登录，尚未核实当前权益"));
    }
    if (publicReads.has(action) && !card) {
      throw failure("login-required", label("buff_required", "请在设置 → 账号登录素材君或刷新登录状态后使用"));
    }
    if (!card || auth.deviceOwner(card) !== ownerId) throw changed();
    if (!publicReads.has(action) && !operations.has(action)) throw invalid();
    const guard = async () => {
      const live = view(await current(bound)).card;
      if (!live || auth.deviceOwner(live) !== ownerId) throw changed();
    };
    // 混合查询保留可用来源，只有私人来源时给出明确原因，不替用户改选公共来源
    let selected = data;
    if ((action === "names/resolve" || action === "search/suggestions") && !card.permissions.customNames) {
      const sources = data.sources.filter(key => key !== "user_custom" && key !== "user_alias");
      if (sources.length !== data.sources.length) {
        if (!sources.length) throw Object.assign(failure("entitlement_denied",
          label("settings_account_device_privateOnly", "所选来源需要自定义名称权益，可改选公共来源。")), { status: 403 });
        selected = { ...data, sources };
      }
    }
    if (!card.pricesEnabled && (action === "markets" || action.startsWith("prices/") ||
        action.startsWith("monitors/") || action.startsWith("notifications/"))) {
      throw failure("feature_disabled", label("settings_account_device_pausedPrice", "价格服务暂时停用"));
    }
    const send = (op, values) => root.STBuffRequests.run({ ...input, action: op, data: values }, card.archive,
      payload => op === "notes/save" ? writeNote(bound, payload, operationId)
        : deviceRequest(bound, op, payload, operationId), guard);
    if (["names/get", "names/save", "names/delete"].includes(action)) return single(input, send, guard, bound.local[MEMBER]);
    const result = await send(action, selected);
    // 复用编辑器已有的读取，不额外请求概览，也不改写缓存中的会员资料
    if (action === "notes/get") {
      const count = counters.get("gameNotes");
      if (count && count.epoch === epoch && count.verifiedAt === bound.local[MEMBER].updatedAt) {
        const localUsage = count.pending ? { pending: true } : { used: count.used, quota: count.quota };
        return { ...result, data: { ...result.data, localUsage } };
      }
    }
    if (action === "names/job-result" || action === "names/job-results") {
      const jobs = action === "names/job-results" ? result.data.list : [result.data];
      for (const job of jobs) {
        if (job.error_code === "index_failed") {
          await guard();
          await root.STBuffInbox.indexFailure(ownerId, job);
        }
      }
    }
    return result;
  }

  const monitorChannels = ["client", "lightsns", "email", "qq"];
  // 内容脚本只能提交业务动作。路径参数、请求方法和幂等键在后台一次确定，续期后仍使用同一次操作
  function resource(action, data) {
    const id = value => {
      if (!/^[1-9]\d*$/.test(String(value))) throw invalid();
      return String(value);
    };
    const route = (method, path, fields, idempotencyKey) => {
      const url = new URL(urls.resource(path));
      const query = method === "GET" || method === "DELETE";
      if (query && fields) {
        for (const [name, value] of Object.entries(fields)) {
          if (value !== undefined) url.searchParams.set(name, value);
        }
      }
      return { url: url.href, method, body: query ? undefined : fields, idempotencyKey };
    };
    switch (action) {
      case "markets": case "festivals": return route("GET", action, data);
      case "prices/current": return route("POST", "apps/prices/current", data);
      case "prices/history": {
        const { product_id, ...query } = data;
        return route("GET", "products/" + id(product_id) + "/prices/history", query);
      }
      case "prices/offers": case "prices/app-history": {
        const { appid, ...query } = data;
        const resource = action === "prices/offers" ? "offers" : "prices/history";
        return route("GET", "apps/" + id(appid) + "/" + resource, query);
      }
      case "names/store": case "names/resolve": return route("POST", "names/resolve", { ...data, purpose: action === "names/store" ? "store" : "cloud" });
      case "names/get": case "names/save": case "names/delete": {
        const { appid, ...fields } = data;
        return route(action === "names/get" ? "GET" : action === "names/save" ? "PATCH" : "DELETE",
          "me/names/" + id(appid), fields);
      }
      case "names/sync":
        return route("GET", "me/names/sync", data);
      case "names/batch": return route("POST", "me/names/batch", data);
      case "notes/get": return route("GET", "me/notes/" + id(data.appid));
      case "notes/batch": return route("POST", "me/notes/batch", data);
      case "names/list": case "notes/list": case "monitors/list": {
        const target = action === "names/list" ? "names" : action === "notes/list" ? "notes" : "price-monitors";
        return route("GET", "me/" + target, { page: data.page, limit: data.limit, keyword: data.keyword, include: action === "monitors/list" ? "channels" : undefined });
      }
      case "names/create-job": {
        const { operation_id, ...body } = data;
        return route("POST", "me/names/jobs", body, operation_id);
      }
      case "names/job-results": return route("POST", "me/names/jobs/batch", data);
      case "names/job-result":
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(data.operation_id)) throw invalid();
        return route("GET", "me/names/jobs/" + data.operation_id + "/result");
      case "notes/save": {
        const path = "me/notes/" + id(data.appid);
        if (typeof data.note !== "string") throw invalid();
        return data.note ? route("PUT", path, { note: data.note }) : route("DELETE", path);
      }
      case "community/names": case "community/aliases": {
        const { appid, ...params } = data;
        return route("GET", "apps/" + id(appid) + "/" + action, params);
      }
      case "community/list": case "community/contribute": {
        const { appid, ...params } = data;
        const path = "apps/" + id(appid) + "/community/candidates";
        return action === "community/list" ? route("GET", path, params) : route("POST", path, params, uuid());
      }
      case "community/vote":
        return route(data.support ? "PUT" : "DELETE", "community/candidates/" + id(data.candidate_id) + "/vote");
      case "search/suggestions": case "search/click": {
        const { idempotencyKey, ...body } = data;
        return route("POST", action === "search/suggestions" ? "me/search/suggestions" : "me/search/clicks", body, idempotencyKey);
      }
      case "monitors/batch":
        return route("POST", "me/price-monitors/batch", { items: data.items ?? [data], include: "channels" });
      case "monitors/create": case "monitors/update": {
        const update = action === "monitors/update";
        if (update !== Object.hasOwn(data, "monitor_id") || (!update && data.pause)) throw invalid();
        if (data.pause) return route("PATCH", "me/price-monitors/" + id(data.monitor_id),
          { enabled: false }, uuid());
        const fields = { ...data.rule };
        if (fields.target_mode === "amount") delete fields.target_discount;
        if (fields.target_mode === "discount") delete fields.target_amount;
        return update ? route("PATCH", "me/price-monitors/" + id(data.monitor_id), fields, uuid())
          : route("POST", "me/price-monitors", fields, uuid());
      }
      case "monitors/delete": return route("DELETE", "me/price-monitors/" + id(data.monitor_id));
      case "notifications/claim": return route("POST", "me/price-notifications/client/claim", data, uuid());
      case "notifications/ack": return route("POST", "me/price-notifications/client/ack", data);
      default: throw invalid();
    }
  }

  // 列表和游标保留公开字段，任务内的 items 只代表单项回执
  const numbered = new Set(["names/list", "notes/list", "monitors/list", "community/list", "community/aliases"]);
  const cursored = new Set(["names/batch", "names/sync", "notes/batch", "notifications/claim", "prices/history", "prices/offers", "prices/app-history"]);
  function present(action, result, input) {
    const { data, request_id: id } = result;
    if (Object.hasOwn(data, "list") && !Array.isArray(data.list)) throw invalid(id);
    if (numbered.has(action)) {
      if (data.page !== (input.page ?? 1) || !integer(data.limit) || !Number.isSafeInteger(data.total)
          || data.total < 0 || data.has_more !== (data.page * data.limit < data.total)) throw invalid(id);
    } else if (cursored.has(action) || action === "names/job-results") {
      if (!integer(data.limit) || typeof data.has_more !== "boolean" || (data.has_more
          ? typeof data.next_cursor !== "string" || !data.next_cursor : Object.hasOwn(data, "next_cursor"))) throw invalid(id);
    }
    const saving = action === "monitors/create" || action === "monitors/update";
    if (action === "monitors/batch" || action === "monitors/list" || saving) {
      const rules = saving ? [data] : data.list;
      if (!Array.isArray(rules)) throw invalid(id);
      for (const row of rules) {
        const selected = row?.rule?.channels;
        // 读取和保存使用相同的监控对象，缺测时不能以规则快照或已下架报价代替现价
        const quote = row?.current_price;
        if (!Array.isArray(selected) || selected.length !== new Set(selected).size || !selected.every(k => monitorChannels.includes(k))
            || typeof row.region !== "string" || !row.region || !Number.isInteger(row.amount_scale) || row.amount_scale < 0
            || typeof row.created_at !== "string" || !row.created_at
            || !(row.snapshot_regular_amount === null || root.STBuff.validRevision(row.snapshot_regular_amount))
            || (quote === null ? row.matched !== null
              : !quote || quote.currency !== row.rule.currency || quote.amount_scale !== row.amount_scale
                || !(quote.original_price === null || root.STBuff.validRevision(quote.original_price))
                || !(quote.final_price === null || root.STBuff.validRevision(quote.final_price)))) throw invalid(id);
      }
      if (saving) {
        if (!Array.isArray(data.available_channels)
            || !data.available_channels.every(k => data.rule.channels.includes(k))
            || data.delivery_available !== (data.available_channels.length > 0)) throw invalid(id);
      } else {
        if (!Array.isArray(data.channels) || data.channels.length !== monitorChannels.length) throw invalid(id);
        const seen = new Set();
        for (const row of data.channels) {
          if (!monitorChannels.includes(row?.channel) || seen.has(row.channel)
              || typeof row.enabled !== "boolean" || typeof row.bound !== "boolean"
              || row.available !== (row.enabled && row.bound)
              || row.reason !== (!row.enabled ? "disabled" : !row.bound ? "unbound" : null)) throw invalid(id);
          seen.add(row.channel);
        }
      }
    }
    return result;
  }

  // 额度回执的先后不能证明权益有更新，只撤下同一登录代次、同一次核验的快照
  function invalidateCard(bound, reason) {
    return client.exclusive(async () => {
      const active = await current();
      if (active.epoch !== bound.epoch || !active.session
          || active.local[MEMBER]?.updatedAt !== bound.local[MEMBER]?.updatedAt) return;
      await write({ [MEMBER]: { ...idle(active.session), unavailable: reason } });
    });
  }

  function sameUsageScope(old, current, key) {
    return old?.usage && current.usage && old.owner === current.owner && old.archive === current.archive &&
      old.entitlementId === current.entitlementId && old.permissions[key] === current.permissions[key];
  }

  // 检索在事务外进行，消耗日额度的顺序可能不同于请求发起顺序
  const newerDayCount = (date, used, previousDate, previousUsed) =>
    date > previousDate || date === previousDate && used > previousUsed;

  // 多个游戏同时增删，发起顺序和收包顺序都不能证明数据库提交顺序。只标记显示待核，不阻塞或重放写操作
  async function writeNote(bound, data, operationId) {
    if (!noteBatch || noteBatch.epoch !== bound.epoch) noteBatch = { epoch: bound.epoch, active: 0, overlap: false };
    const batch = noteBatch;
    if (++batch.active > 1) batch.overlap = true;
    try { return await deviceRequest(bound, "notes/save", data, operationId, batch); }
    finally { if (--batch.active === 0 && noteBatch === batch) noteBatch = undefined; }
  }

  // 每个功能独立接收同一份权益核验后的回执，其他接口的先后顺序不影响计数
  function recordUsage(bound, active, action, reply, input, batch) {
    const { card, verifiedAt } = view(active);
    if (!card?.usage) return;
    const search = action === "search/suggestions";
    const feature = search ? "searchSuggestions" : "gameNotes";
    const initial = bound.local[MEMBER];
    const refreshed = verifiedAt !== initial.updatedAt;
    if (refreshed && (!sameUsageScope(initial.current, card, feature) ||
        search && initial.current.usage.searchSuggestions.dailyQuota !== card.usage.searchSuggestions.dailyQuota)) return;
    const { data, request_id } = reply.body;
    const usage = data.usage;
    const used = search ? usage?.daily_used : usage?.used;
    const quota = search ? usage?.daily_quota : usage?.quota;
    if (!Number.isSafeInteger(used) || used < 0 || !Number.isSafeInteger(quota) || quota < -1 ||
        (search ? !/^\d{4}-\d{2}-\d{2}$/.test(usage.usage_date) : data.appid !== input.appid ||
          (input.note ? data.note !== input.note : data.deleted !== true))) {
      // 用量异常不能把已提交的备注当作失败再次写入
      log.warn("account-usage-invalid", "功能用量回执无效，保留上次读数", { requestId: request_id, feature });
      return;
    }
    const last = counters.get(feature);
    if (search) {
      const previous = card.usage.searchSuggestions;
      if (quota !== previous.dailyQuota || !newerDayCount(usage.usage_date, used,
          last ? last.date : previous.date, last ? last.used : previous.dailyUsed)) return;
    } else if (quota !== card.usage.gameNotes.quota || last && reply.ticket <= last.ticket) return;
    const counter = { epoch: active.epoch, verifiedAt, ticket: reply.ticket, feature, used, quota,
      ...(search ? { date: usage.usage_date } : { pending: batch.overlap || refreshed }) };
    counters.set(feature, counter);
    for (const port of meters) notify(port, counter);
  }

  async function deviceRequest(bound, action, data, operationId, batch) {
    let sent;
    const endpoint = resource(action, data);
    const send = async () => {
      // 分批或排队期间可能发生换发，使用发送时的凭据判断后续回执归属
      sent = await afterRenewal(await current(bound));
      const { session } = sent;
      return metered(() => request(endpoint.url, endpoint.method, endpoint.body, session.access_token, operationId,
        client.DEFAULT_TIMEOUT_MS, publicReads.has(action) ? undefined : session.archive, endpoint.idempotencyKey));
    };
    let reply = await send();
    // 只有鉴权阶段明确未进入业务的拒绝能重放一次，未知结果沿用原操作编号查账
    if (reply.status === 401 && reply.body.error_code === "access_expired") {
      await renew(sent);
      reply = await send();
    }
    const latest = await current(bound);
    const code = reply.body.error_code;
    // 同一代次刷新权益不会重置账号计量，只有停用等权限变化需要核对原快照
    recordMeter(bound, reply);
    if (reply.status === 403 && code === "api_disabled") await invalidateCard(sent, code);
    if ((reply.status === 401 && code === "invalid_credential") || (reply.status === 403 && denied.has(code))) {
      await client.exclusive(async () => {
        const active = await current(bound);
        if (active.session?.access_token !== sent.session.access_token) return;
        if (active.session.renewing && code === "invalid_credential") throw unknownRenewal();
        await write({ [V2]: null, [MEMBER]: idle(), [STATE]: state(code) });
      });
    } else if ((reply.status === 0 && code === "profile_changed" || reply.status === 403 && (code === "entitlement_denied"
        || (code === "forbidden" && (action === "notifications/claim" || action === "notifications/ack"))))
        && latest.local[MEMBER]?.updatedAt === sent.local[MEMBER]?.updatedAt) {
      // 档案冲突或本机仍显示已收回的权益时只刷新一次，不重放业务。额度用尽不触发刷新
      const permission = action === "names/resolve" ? "cloudNameFetch"
        : action.startsWith("names/") ? "customNames"
        : action.startsWith("monitors/") || action.startsWith("notifications/") ? "priceMonitor" : action.startsWith("search/") ? "searchSuggestions"
        : action === "notes/save" ? "gameNotes" : null;
      if (code === "profile_changed" || permission && view(latest).card?.permissions[permission]) {
        try { await inspect(latest, operationId); }
        catch (error) {
          // 业务已明确否定旧权益或档案，复核失败也要撤下原快照
          await invalidateCard(sent, "unverified");
          log.warn("account-rights-refresh-failed", "权益变化后未能核实账号", { error, operationId, requestId: error.requestId });
        }
      }
    }
    // 未保存的备注可以直接新建，保留请求编号并继续通过同一会话和读取版本检查
    if (action === "notes/get" && reply.status === 404 && code === "not_found")
      return { data: { appid: data.appid, missing: true }, request_id: reply.body.request_id };
    const result = present(action, unpack(reply, action), data);
    if (action === "notes/save" || action === "search/suggestions") recordUsage(bound, latest, action, reply, data, batch);
    return result;
  }

  /** 仅由后台路由接入，设备操作不接收自定义 URL、站点身份或服务密钥 */
  root.STBackgroundAccount = Object.freeze({
    bind(request) { transport = request; },
    initialize, dispatch, business, migrated, refreshLegacy, onExpiry, resume, watchEdit, watchMeter, EXPIRY,
  });
})(globalThis);
