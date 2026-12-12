/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : Steam 会话读取与当前账号快照
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";
  const log = root.STLoggerFactory.createLogger("background", "steam-account");
  const runtime = crypto.randomUUID();
  const changed = () => Object.assign(new Error("Steam 账号已切换，请重新发起查询"), { code: "ACCOUNT_CHANGED" });
  // 商店和客户端各自合并在途核验。暂时读不到商店会话不能清空原生身份，实际切号则同时撤销旧快照
  const channel = () => ({ owner: null, epoch: 0, pending: null, latestCheck: 0 });
  const store = channel(), native = channel();
  let latest = store, accountOwner = null, accountEpoch = 0;
  let nextCheck = 0, latestConfirmed = 0, lastConflictingCheck = 0;
  async function request(url, authenticated, timeoutMs, parentSignal) {
    return root.STNetworkRequest.run(timeoutMs, async signal => {
      let response;
      try { response = await fetch(url, { credentials: authenticated ? "include" : "omit", cache: "no-cache", signal }); }
      catch (error) {
        if (error.name !== "TypeError") throw error;
        throw Object.assign(new Error("Steam 请求未能连接", { cause: error }), { code: "STEAM_NETWORK_FAILED" });
      }
      const final = new URL(response.url || url), expected = new URL(url);
      if (authenticated && (response.status === 401 || final.origin === expected.origin && /^\/login(?:\/|$)/.test(final.pathname)))
        throw Object.assign(new Error("请在 Steam 商店网页登录后重试"), { code: "FAMILY_LOGIN_REQUIRED" });
      if (!response.ok) throw Object.assign(new Error("Steam HTTP " + response.status), { status: response.status });
      if (final.origin !== expected.origin || authenticated && final.pathname !== expected.pathname)
        throw Object.assign(new Error("Steam 返回了意外的页面"), { code: "FAMILY_RESPONSE_INVALID" });
      return response.text();
    }, parentSignal);
  }
  /** 每次独立读取。业务也在后台取数时可固定后台会话，避免混用商店页 */
  async function readSession(timeoutMs, signal, { backgroundOnly = false } = {}) {
    try {
      try { return root.STFamilyLibrary.session(await request(root.STConfig.vendors.steamStore.familyManagement(), true, timeoutMs, signal)); }
      catch (error) {
        if (backgroundOnly || error.code !== "FAMILY_LOGIN_REQUIRED" || !root.STClientEnvironment.isSteamClientRuntime()) throw error;
        // Steam 可能只在原生商店视图中持有会话；身份核验只复用已打开的页面。
        const session = await root.STBackgroundFamilyStore.readOpenSession(timeoutMs, signal);
        if (session) return session;
        throw error;
      }
    } catch (error) {
      if (["STEAM_NETWORK_FAILED", "FAMILY_LOGIN_REQUIRED", "FAMILY_RESPONSE_INVALID"].includes(error.code) ||
        ["TimeoutError", "SyntaxError"].includes(error.name) || Number.isInteger(error.status)) error.accountUnavailable = true;
      throw error;
    }
  }
  /** 通知已挂载的消息入口重读账号，不在信号中携带账号或授予权限 */
  async function signalIdentityChange() {
    try { await chrome.storage.local.set({ [root.STMessageCenter.IDENTITY_KEY]: crypto.randomUUID() }); }
    catch (error) { log.warn("steam-identity-signal-failed", "账号状态同步失败，保留已核验的会话结果", { error }); }
  }
  async function observe(next, source) {
    if (next !== null && next !== accountOwner) {
      if (accountOwner !== null) accountEpoch++;
      accountOwner = next;
      const other = source === native ? store : native;
      if (other.owner !== null) {
        other.owner = null;
        other.epoch++;
      }
    }
    if (source.owner === next) return snapshot(source);
    source.owner = next; source.epoch++;
    latest = source;
    const binding = snapshot(source);
    await signalIdentityChange();
    return binding;
  }
  async function verifyAccount(checkId, timeoutMs, signal, read, source = store) {
    const { accountSteamId } = await read(timeoutMs, signal);
    signal?.throwIfAborted();
    // 同账号的较新核验也能拦住乱序返回的旧账号
    const superseded = checkId < source.latestCheck;
    if (superseded || checkId < latestConfirmed && accountSteamId !== accountOwner) {
      // 迟到的异号会话证明期间发生过切号，只使此前的工具授权失效
      if (accountOwner !== null && accountOwner !== accountSteamId)
        lastConflictingCheck = Math.max(lastConflictingCheck, checkId);
      // 只有另一来源有更新的证据时，不能把本来源上一次的账号当成这一次核验成功
      if (!superseded) {
        source.latestCheck = checkId;
        await observe(null, source);
        throw changed();
      }
      if (source.owner !== accountSteamId) throw changed();
      return snapshot(source);
    }
    source.latestCheck = checkId;
    latestConfirmed = Math.max(latestConfirmed, checkId);
    const binding = await observe(accountSteamId, source);
    signal?.throwIfAborted();
    if (!current(binding)) throw changed();
    return binding;
  }

  /** 核对当前会话并取得账号代次，已绑定的操作继续使用其原有快照 */
  async function bindAccount(timeoutMs, signal, read = readSession) {
    const accountCheck = ++nextCheck;
    const binding = await verifyAccount(accountCheck, timeoutMs, signal, read);
    signal?.throwIfAborted();
    if (accountCheck <= lastConflictingCheck || !current(binding)) throw changed();
    return { ...binding, accountCheck };
  }

  /** 账号消息只信任当前宿主的会话。商店请求和其他指令仍单独核实网页身份 */
  function identity({ message = false } = {}) {
    const source = message && root.STClientEnvironment.isSteamClientRuntime() ? native : store;
    if (source.pending) return source.pending;
    const checkId = ++nextCheck;
    source.pending = (async () => {
      try {
        const read = source === native ? root.STBackgroundAutomation.readNativeMessageSession : readSession;
        return await verifyAccount(checkId, 6000, undefined, read, source);
      }
      catch (error) {
        if (error.code === "ACCOUNT_CHANGED" && source === store) return snapshot(store);
        if (!error.accountUnavailable) throw error;
        // 已由更新的会话核验确认身份时，过期的失败结果不能清空当前账号
        if (checkId < source.latestCheck) return snapshot(source);
        source.latestCheck = checkId;
        const binding = await observe(null, source);
        if (!current(binding)) return snapshot(source);
        log.warn("steam-identity-unavailable", "无法确认当前 Steam 账号，账号消息暂不可用", { error });
        return { ...binding,
          accountError: error.name === "SyntaxError" ? "Steam 响应格式异常，请稍后重试。" : error.message };
      }
    })().finally(() => { source.pending = null; });
    return source.pending;
  }
  function current(binding) {
    const source = binding.native ? native : store;
    return binding.epoch === source.epoch && binding.steamAccountId === source.owner && binding.accountEpoch === accountEpoch;
  }
  function snapshot(source = latest) {
    return { steamAccountId: source.owner, epoch: source.epoch, accountEpoch, runtime, ...(source === native && { native: true }) };
  }
  /** 仅校验期间是否实际观察到切号；操作归属必须经过本次首尾会话核验 */
  function accountCurrent(binding, actualOwner) {
    root.STFamilyLibrary.accountId(actualOwner);
    return binding.accountEpoch === accountEpoch && (accountOwner === null || accountOwner === actualOwner) &&
      (binding.accountCheck === undefined || binding.accountCheck > lastConflictingCheck);
  }
  root.STBackgroundSteamAccount = Object.freeze({ request, readSession, bindAccount, identity, snapshot, current, accountCurrent, signalIdentityChange });
})(globalThis);
