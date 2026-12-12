/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email          : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 已确认的 Steam 愿望单变更
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";
  const { steamStore } = root.STConfig.vendors;
  const log = () => root.STLoggerFactory.createLogger("background", "steam-wishlist");
  const reasons = Object.freeze({
    STEAM_WISHLIST_STORE_REQUIRED: "请先打开一个已登录的 Steam 商店游戏页面",
    STEAM_WISHLIST_SESSION_REQUIRED: "请在当前 Steam 商店会话中登录后重试",
    STEAM_WISHLIST_CONFIRMATION_REQUIRED: "请在 AI 对话中确认具体的愿望单变更",
    STEAM_WISHLIST_PRECHECK_EXPIRED: "愿望单预检已过期，请重新确认操作",
    STEAM_WISHLIST_READ_FAILED: "Steam 未返回可核对的当前账号愿望单",
    STEAM_WISHLIST_WRITE_FAILED: "Steam 拒绝了愿望单变更",
    STEAM_WISHLIST_UNCONFIRMED: "Steam 未确认本次变更，请在愿望单中核对",
    ACCOUNT_CHANGED: "Steam 账号或商店页面已变化，请重新发起愿望单操作",
    CHAT_TOOL_DECLINED: "用户拒绝了本次工具操作",
  });
  const failure = (code, extra) => Object.assign(new Error(reasons[code]), { code, aiToolFailure: true, ...extra });
  const storeErrors = Object.freeze({ FAMILY_LOGIN_REQUIRED: "STEAM_WISHLIST_SESSION_REQUIRED", ACCOUNT_CHANGED: "ACCOUNT_CHANGED",
    FAMILY_RESPONSE_INVALID: "STEAM_WISHLIST_READ_FAILED", FAMILY_SERVICE_FAILED: "STEAM_WISHLIST_READ_FAILED",
    FAMILY_HTTP_FAILED: "STEAM_WISHLIST_READ_FAILED", FAMILY_STORE_PAGE_UNAVAILABLE: "STEAM_WISHLIST_READ_FAILED",
    STEAM_NETWORK_FAILED: "STEAM_WISHLIST_READ_FAILED" });
  const timeout = 12_000;
  const pageSize = 100;
  let writeTail = Promise.resolve();

  function wishlistInput({ accountSteamId, language, country }, start) {
    const { fixed64Field, bytesField, numberField } = root.STSteamProtobuf;
    const utf8 = new TextEncoder();
    const context = [...bytesField(1, utf8.encode(language)), ...bytesField(3, utf8.encode(country))];
    // 商店愿望单使用 fixed64。报价仍由现有地区设置决定，这里只请求基础游戏资料。
    return [...fixed64Field(1, accountSteamId), ...bytesField(2, context),
      ...bytesField(3, numberField(19, 0)), ...bytesField(5, []), ...numberField(6, start), ...numberField(7, pageSize)];
  }

  function wishlistRows(bytes) {
    const { fields } = root.STSteamProtobuf;
    const decoder = new TextDecoder("utf-8", { fatal: true });
    const one = (list, tag, wire) => {
      const matches = list.filter(field => field.tag === tag);
      if (matches.length > 1 || matches.length && matches[0].wire !== wire) throw new TypeError("愿望单字段格式无效");
      return matches[0]?.value;
    };
    const uint32 = (list, tag) => {
      const value = one(list, tag, 0) ?? 0n;
      if (value > 0xffffffffn) throw new RangeError("愿望单数值超出范围");
      return Number(value);
    };
    try {
      const payload = fields(bytes), entries = payload.filter(field => field.tag === 1), seen = new Set();
      if (payload.length && !entries.length) throw new TypeError("愿望单响应缺少条目字段");
      return entries.map(({ value, wire }) => {
        if (wire !== 2) throw new TypeError("愿望单条目格式无效");
        const entry = fields(value);
        const appId = uint32(entry, 1), priority = uint32(entry, 2), added = uint32(entry, 3);
        if (!appId || seen.has(appId)) throw new TypeError("愿望单 AppID 缺失或重复");
        seen.add(appId);
        const storeItem = one(entry, 4, 2);
        let name = null;
        if (storeItem) {
          const item = fields(storeItem), title = one(item, 6, 2);
          if (title) {
            if (uint32(item, 2) !== appId) throw new TypeError("愿望单游戏资料与条目不一致");
            name = decoder.decode(title).trim() || null;
          }
        }
        return { appId, priority, addedAt: added ? new Date(added * 1000).toISOString() : null, name };
      });
    } catch (cause) {
      if (!(cause instanceof TypeError || cause instanceof RangeError)) throw cause;
      throw failure("STEAM_WISHLIST_READ_FAILED", { cause });
    }
  }

  function checkContext({ language, country }) {
    if (typeof language !== "string" || !/^[a-z0-9_-]+$/i.test(language) ||
        typeof country !== "string" || !/^[A-Z]{2}$/.test(country))
      throw failure("STEAM_WISHLIST_READ_FAILED", { message: "Steam 未返回愿望单所需的语言或地区" });
  }

  async function withAccount(signal, options, consume) {
    try {
      return await root.STBackgroundFamilyStore.withPage(null, timeout, signal, async requestPage => {
        const request = async (...args) => {
          try { return await requestPage(...args); }
          catch (cause) {
            if (!Object.hasOwn(storeErrors, cause.code)) throw cause;
            throw failure(storeErrors[cause.code], { cause, status: cause.status, steamResult: cause.steamResult,
              ...(cause.code === "FAMILY_LOGIN_REQUIRED" && { wishlistUrl: steamStore.wishlistPage }) });
          }
        };
        const readAccount = async (expected, active = signal) => {
          const account = await request(steamStore.familyManagement(), null, timeout, active, true);
          if (expected && account.accountSteamId !== expected) throw failure("ACCOUNT_CHANGED");
          checkContext(account);
          return account;
        };
        const account = await readAccount(options.expectedSteamId);
        const checkOwner = async active => {
          const current = await readAccount(account.accountSteamId, active);
          if (current.language !== account.language || current.country !== account.country) throw failure("ACCOUNT_CHANGED");
        };
        return consume(account, checkOwner, request);
      }, options.sourceTab, options.existingOnly ? steamStore.wishlistPage : undefined,
      { existingOnly: options.existingOnly, preferTarget: options.preferTarget });
    } catch (cause) {
      if (cause.code === "FAMILY_STORE_PAGE_REQUIRED") cause.wishlistUrl = steamStore.wishlistPage;
      if (cause.code !== "FAMILY_STORE_PAGE_UNAVAILABLE") throw cause;
      throw failure("STEAM_WISHLIST_READ_FAILED", { cause, wishlistUrl: steamStore.wishlistPage });
    }
  }

  /** 审批前只核对当前商店账号。愿望单条目在用户同意后读取。 */
  const captureAccount = (signal, sourceTab, expectedSteamId, { existingOnly, preferTarget } = {}) =>
    withAccount(signal, { sourceTab, expectedSteamId, existingOnly, preferTarget },
    ({ accountSteamId }) => accountSteamId);

  /** 批量详情在本次获准的调用范围内复用一个商店文档或原生连接。两端共用分页协议和解码器。 */
  async function withSession(signal, options, consume) {
    if (options.sourceTab?.incognito || !root.STClientEnvironment.isSteamClientRuntime()) {
      if (options.nativeApproval) throw failure("ACCOUNT_CHANGED");
      return withAccount(signal, options, (account, checkOwner, request) => consume({
        account, checkOwner, requestPage: (input, active) => request(steamStore.wishlistQuery, btoa(String.fromCharCode(...input)), timeout, active),
      }));
    }
    const { captureNativeAccount, nativeWishlistQuery } = root.STBackgroundAutomation;
    const binding = await captureNativeAccount(signal, options.expectedSteamId, options.nativeApproval);
    const request = (input, active) => root.STNetworkRequest.run(timeout, bounded => nativeWishlistQuery(binding, input, bounded, timeout), active);
    const language = await request(null, signal);
    const { isthereanydeal } = await root.STSettings.storage.getThirdPartyServices({ strict: true });
    const account = { accountSteamId: binding.steamId, language, country: isthereanydeal.country };
    checkContext(account);
    const checkOwner = active => captureNativeAccount(active, binding.steamId, binding);
    const requestPage = async (input, active) => {
      const reply = await request(input, active);
      if (Number.isInteger(reply?.steamResult)) throw failure("STEAM_WISHLIST_READ_FAILED", {
        message: "Steam 愿望单请求失败（EResult " + reply.steamResult + "）", steamResult: reply.steamResult,
      });
      if (typeof reply?.data !== "string") throw failure("STEAM_WISHLIST_READ_FAILED");
      return Uint8Array.from(atob(reply.data), char => char.charCodeAt(0));
    };
    return consume({ account, checkOwner, requestPage, binding });
  }

  /** 只给本次需要的资料补页，快照限当前对话轮次或工作流。 */
  async function withQuery(signal, options, consume) {
    const execute = async ({ account, checkOwner, requestPage, binding }) => {
      const { wishlist: snapshot, bindStoreOwner, expectedSteamId, wishlistSession } = options;
      const { accountSteamId, country, language } = account;
      const verify = () => checkOwner(signal);
      if (expectedSteamId && expectedSteamId !== accountSteamId) throw failure("ACCOUNT_CHANGED");
      if (wishlistSession) await verify();
      if (snapshot?.steamId && (snapshot.steamId !== accountSteamId || snapshot.country !== country ||
          snapshot.language !== language || !!binding !== !!snapshot.binding))
        throw failure("ACCOUNT_CHANGED");
      if (binding) {
        if (snapshot?.binding) await root.STBackgroundAutomation.captureNativeAccount(signal, accountSteamId, snapshot.binding);
        options.bindNativeOwner?.(accountSteamId);
      } else bindStoreOwner?.(accountSteamId, false, false, true);
      const read = async start => wishlistRows(await requestPage(wishlistInput(account, start), signal));
      const first = snapshot?.items ? [] : await read(0);
      const items = snapshot?.items ?? new Map(first.map(({ name, ...item }) => [item.appId, item]));
      const byIndex = snapshot?.byIndex ?? [...items.values()];
      const indexes = snapshot?.indexes ?? new Map(byIndex.map((item, index) => [item.appId, index]));
      let names = snapshot?.names ?? new Map(first.filter(row => row.name !== null).map(({ appId, name }) => [appId, name]));
      let pages = snapshot?.pages ?? new Set([0]);
      const queryNames = async appIds => {
        const needed = new Set(appIds.filter(id => indexes.has(id) && !names.has(id))
          .map(id => Math.floor(indexes.get(id) / pageSize) * pageSize));
        for (const start of needed) {
          if (pages.has(start)) continue;
          await verify();
          const rows = await read(start);
          if (rows.length !== byIndex.length || rows.some((row, index) => {
            const before = byIndex[index];
            return row.appId !== before.appId || row.priority !== before.priority || row.addedAt !== before.addedAt;
          })) throw failure("STEAM_WISHLIST_READ_FAILED", { message: "Steam 愿望单在查询期间发生变化，请重新查询" });
          if (names === snapshot?.names) names = new Map(names);
          if (pages === snapshot?.pages) pages = new Set(pages);
          for (const row of rows) if (row.name !== null) names.set(row.appId, row.name);
          pages.add(start);
        }
        return appIds.map(appId => ({ appId, name: names.get(appId) ?? null }));
      };
      const result = await consume(items, queryNames, verify);
      await verify();
      if (snapshot) Object.assign(snapshot, { steamId: accountSteamId, country, language, items, byIndex, indexes, names, pages, binding });
      return result;
    };
    return options.wishlistSession ? execute(options.wishlistSession) : withSession(signal, options, execute);
  }

  // 下列函数仅在已绑定的 Steam 商店游戏页运行，会话凭据只用于同源请求
  async function inStorePage({ origin, familyUrl, userdataUrl, changeUrl, expected, appIds, desired, proofId }) {
    const account = window.g_AccountID, sessionid = window.g_sessionID;
    const current = () => location.origin === origin && /^\/app\/\d+(?:\/|$)/.test(location.pathname) &&
      Number.isSafeInteger(account) && account > 0 && account <= 0xffffffff && window.g_AccountID === account &&
      typeof sessionid === "string" && !!sessionid && window.g_sessionID === sessionid;
    if (!current()) return { code: appIds && expected ? "ACCOUNT_CHANGED" : "STEAM_WISHLIST_SESSION_REQUIRED", sent: false };
    // Steam 商店 AccountID 是公开域个人账号 SteamID 的低 32 位
    const steamId = String(0x0110000100000000n + BigInt(account));
    if (expected && steamId !== expected) return { code: "ACCOUNT_CHANGED", sent: false };
    const proofKey = Symbol.for("SteamBuff.wishlist-preflight");
    let init = { credentials: "same-origin", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000) };
    let sent = false;
    const rejected = (code, status) => Object.assign(new Error(code), { code, status, wishlistFailure: true });

    async function verifiedAccount() {
      if (!current()) throw rejected("ACCOUNT_CHANGED");
      const page = await fetch(familyUrl, { ...init, mode: "same-origin", redirect: "follow" });
      if (page.status === 401 || page.redirected && /^\/login(?:\/|$)/.test(new URL(page.url).pathname))
        throw rejected("STEAM_WISHLIST_SESSION_REQUIRED", page.status);
      if (!page.ok || page.redirected || !page.headers.get("Content-Type")?.startsWith("text/html"))
        throw rejected("STEAM_WISHLIST_READ_FAILED", page.status);
      const config = new DOMParser().parseFromString(await page.text(), "text/html").getElementById("application_config");
      const user = JSON.parse(config?.getAttribute("data-userinfo") ?? "{}");
      if (user?.logged_in === false) throw rejected("STEAM_WISHLIST_SESSION_REQUIRED");
      if (!user?.steamid) throw rejected("STEAM_WISHLIST_READ_FAILED");
      if (user.steamid !== steamId || !current()) throw rejected("ACCOUNT_CHANGED");
    }

    async function readMembership() {
      const config = document.getElementById("application_config")?.getAttribute("data-config");
      const country = JSON.parse(config ?? "{}").COUNTRY;
      if (typeof country !== "string" || !/^[A-Z]{2}$/.test(country)) throw rejected("STEAM_WISHLIST_READ_FAILED");
      const url = new URL(userdataUrl);
      url.searchParams.set("id", account);
      url.searchParams.set("cc", country);
      const response = await fetch(url.href, init);
      if (!response.ok) throw rejected("STEAM_WISHLIST_READ_FAILED", response.status);
      const { rgWishlist } = await response.json();
      if (!Array.isArray(rgWishlist) || rgWishlist.some(appId => !Number.isSafeInteger(appId) || appId <= 0))
        throw rejected("STEAM_WISHLIST_READ_FAILED");
      const wanted = new Set(appIds);
      return rgWishlist.filter(appId => wanted.has(appId));
    }

    try {
      if (!appIds) {
        await verifiedAccount();
        return { steamId };
      }
      if (!changeUrl) {
        await verifiedAccount();
        const present = await readMembership();
        await verifiedAccount();
        const [appId] = appIds;
        if (proofId && present.includes(appId) !== desired) {
          // 一次性证明只在商店文档内短期有效，并以闭包保留本次核验的会话
          const ttl = 5000, expiresAt = Date.now() + ttl;
          const proof = { proofId, appId, desired, expiresAt, current };
          Object.defineProperty(window, proofKey, { configurable: true, value: proof });
          AbortSignal.timeout(ttl).addEventListener("abort", () => {
            if (window[proofKey] === proof) delete window[proofKey];
          }, { once: true });
        }
        return { steamId, present };
      }
      const [appId] = appIds;
      const submit = new URL(changeUrl);
      if (submit.origin !== origin || !["/api/addtowishlist", "/api/removefromwishlist"].includes(submit.pathname))
        throw new RangeError("Steam 愿望单提交地址无效");
      if (!expected || !current()) throw rejected("ACCOUNT_CHANGED");
      const proof = window[proofKey];
      if (!proof || proof.proofId !== proofId || proof.appId !== appId || proof.desired !== desired || Date.now() >= proof.expiresAt)
        throw rejected("STEAM_WISHLIST_PRECHECK_EXPIRED");
      delete window[proofKey];
      if (!proof.current()) throw rejected("ACCOUNT_CHANGED");
      // 预检已在上一条注入完成，本条注入同步核对页面身份后立即发出请求
      const body = new URLSearchParams({ sessionid, appid: appId });
      sent = true;
      let response;
      try { response = await fetch(submit.href, { ...init, method: "POST", body }); }
      catch (error) {
        if (error.name !== "TypeError" && error !== init.signal.reason) throw error;
        // 请求回执丢失时只在同一文档和账号内用独立截止时间回读一次
        init = { ...init, signal: AbortSignal.timeout(5000) };
        await verifiedAccount();
      }
      const present = await readMembership();
      await verifiedAccount();
      const inWishlist = present.includes(appId);
      if (inWishlist === desired) return { steamId, inWishlist, ...(!response && { recovered: true }) };
      return { code: response && !response.ok && response.status < 500 ? "STEAM_WISHLIST_WRITE_FAILED" : "STEAM_WISHLIST_UNCONFIRMED",
        sent: true, httpStatus: response?.status };
    } catch (error) {
      if (error.wishlistFailure) return { code: error.code, sent, httpStatus: error.status };
      if (init.signal.aborted || error.name === "TypeError" || error.name === "SyntaxError")
        return { code: sent ? "STEAM_WISHLIST_UNCONFIRMED" : "STEAM_WISHLIST_READ_FAILED", sent };
      throw error;
    }
  }

  async function request(target, appIds, signal, { action, submit = false, expected, proofId } = {}) {
    signal.throwIfAborted();
    const [injection] = await chrome.scripting.executeScript({ target, world: "MAIN", func: inStorePage,
      args: [{ origin: steamStore.origin, familyUrl: steamStore.familyManagement(), userdataUrl: steamStore.dynamicStoreUserdataBase,
        appIds, expected, proofId, ...(action && { desired: action === "add" }),
        ...(submit && { changeUrl: steamStore.wishlistChange[action] }) }] });
    if (!injection?.documentId || !injection.result)
      throw failure(submit ? "STEAM_WISHLIST_UNCONFIRMED" : "STEAM_WISHLIST_READ_FAILED");
    return { ...injection.result, documentId: injection.documentId };
  }

  /** 审批绑定商店文档、当前账号和实际 AppID。批量筛出已符合目标状态的游戏，逐项复核并提交其余变更 */
  async function execute({ appIds, operation }, signal, approval) {
    if (!approval) throw failure("STEAM_WISHLIST_CONFIRMATION_REQUIRED");
    signal.throwIfAborted();
    const ids = [...new Set(appIds)];
    const prepare = (enter, options) => prepareChange(ids[0], signal, approval, enter, options);
    const consume = (source, before) => writeOnPage(source, before, ids, operation, signal, approval);
    return approval.prepareStore ? approval.prepareStore("app", prepare, consume, ids[0]) : prepare(consume);
  }

  async function prepareChange(appId, signal, approval, enter, options) {
    try {
      return await root.STBackgroundFamilyStore.withAppPage(appId, timeout, signal, async target => {
        const before = await request(target, null, signal, { expected: approval.expectedSteamId });
        signal.throwIfAborted();
        if (before.code) {
          const error = failure(before.code, { status: before.httpStatus,
            ...(before.code === "STEAM_WISHLIST_SESSION_REQUIRED" && { wishlistUrl: steamStore.app(appId) }) });
          log().warn("steam-wishlist-read-failed", error.message, { error });
          throw error;
        }
        return enter(target, before);
      }, approval.sourceTab, options);
    } catch (cause) {
      if (cause.code !== "FAMILY_STORE_PAGE_UNAVAILABLE") throw cause;
      throw failure("STEAM_WISHLIST_STORE_REQUIRED", { cause, wishlistUrl: steamStore.app(appId) });
    }
  }

  async function writeOnPage(source, before, ids, operation, signal, approval) {
    approval.bindStoreOwner?.(before.steamId, false, false, true);
    const desired = operation === "add";
    const items = ids.map(appId => ({ appId, wishlistAction: operation, status: "proposed" }));
    if (!await approval.requestApproval({
      parameters: { steamAccountId: before.steamId }, operations: [{ kind: "steam-read", wishlistMembership: true }],
      items: items.map(({ appId, wishlistAction }) => ({ appId, wishlistAction })),
    })) throw failure("CHAT_TOOL_DECLINED");

    const target = { tabId: source.tabId, documentIds: [before.documentId] }, batchId = root.crypto.randomUUID();
    const publish = () => approval.receipt?.(items.map(item => ({ ...item })), { batchId });
    const checkMembership = async (appIds, session) => {
      await approval.checkDefinition();
      const result = await request(target, appIds, signal, session);
      signal.throwIfAborted();
      await approval.checkDefinition();
      signal.throwIfAborted();
      return result;
    };
    const reportIncomplete = (item, result) => {
      item.status = result.sent && result.code !== "STEAM_WISHLIST_WRITE_FAILED" ? "uncertain" : "failed";
      item.code = result.code;
      item.reason = item.status === "uncertain" ? reasons.STEAM_WISHLIST_UNCONFIRMED : reasons[result.code];
      log().warn("steam-wishlist-write-incomplete", item.reason,
        { error: failure(result.code, { status: result.httpStatus }), appId: item.appId, phase: operation });
      publish();
    };
    const write = writeTail.then(async () => {
      let pending = items;
      if (items.length > 1) {
        const initial = await checkMembership(ids, { expected: before.steamId });
        if (initial.code) {
          reportIncomplete(items[0], initial);
          return { operation, status: "failed", items, code: initial.code, reason: items[0].reason };
        }
        const present = new Set(initial.present);
        pending = [];
        for (const item of items) {
          if (present.has(item.appId) === desired) Object.assign(item, { status: "skipped", inWishlist: desired });
          else pending.push(item);
        }
        if (pending.length < items.length) publish();
      }
      for (const item of pending) {
        const itemSession = { action: operation, expected: before.steamId, proofId: root.crypto.randomUUID() };
        let result = await checkMembership([item.appId], itemSession);
        if (result.code) {
          reportIncomplete(item, result);
          break;
        }
        if (result.present.includes(item.appId) === desired) {
          Object.assign(item, { status: "skipped", inWishlist: desired });
          publish();
          continue;
        }
        approval.invalidateWishlist();
        item.status = "uncertain";
        publish();
        try { result = await request(target, [item.appId], signal, { ...itemSession, submit: true }); }
        catch (error) {
          if (signal.aborted) throw error;
          item.reason = reasons.STEAM_WISHLIST_UNCONFIRMED;
          log().warn("steam-wishlist-write-unconfirmed", item.reason, { error, appId: item.appId, phase: operation });
          publish();
          throw error;
        }
        if (result.code) {
          reportIncomplete(item, result);
          break;
        }
        Object.assign(item, { status: "saved", inWishlist: result.inWishlist });
        if (result.recovered) log().warn("steam-wishlist-readback-confirmed", "Steam 愿望单回执中断后已核实目标状态",
          { appId: item.appId, phase: operation });
        publish();
      }
      signal.throwIfAborted();
      const issue = items.find(row => row.status === "failed" || row.status === "uncertain");
      const status = !issue ? "ok" : items.some(row => row.status === "saved") ? "partial" : "failed";
      return { operation, status, items, ...(issue && { code: issue.code, reason: issue.reason }) };
    });
    // 保留当前调用的失败结果，同时释放串行队列供下一次已确认的操作使用
    writeTail = write.then(() => undefined, () => undefined);
    return write;
  }

  root.STBackgroundSteamWishlist = Object.freeze({ execute, captureAccount, withQuery, withSession });
})(globalThis);
