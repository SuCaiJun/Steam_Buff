/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 账号资料与权益数据归一化
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  function first(...values) {
    for (const value of values) {
      if (value == null || typeof value === "object") {
        continue;
      }
      const text = String(value).trim();
      if (text) {
        return text;
      }
    }
    return "";
  }

  function num(value, fallback = 0) {
    const next = Number(value);
    return Number.isFinite(next) ? next : fallback;
  }

  function usageValue(source, key) {
    if (!source || typeof source !== "object" || !Object.hasOwn(source, key)) {
      return null;
    }
    const value = source[key];
    return typeof value === "number" && Number.isInteger(value) && value >= 0
      ? value
      : null;
  }

  function quotaValue(source, key = "quota") {
    if (!source || typeof source !== "object" || !Object.hasOwn(source, key)) {
      return null;
    }
    const value = source[key];
    return typeof value === "number" && Number.isInteger(value) && value >= -1
      ? value
      : null;
  }

  const PERMISSION_KEYS = ["customNames", "gameNotes", "priceMonitor", "searchSuggestions", "settingsCloud", "cloudNameFetch", "workflowAdvanced"];
  const DEVICE_PERMISSIONS = [...PERMISSION_KEYS, "dlcNames"];

  function explicitPermissions(source) {
    const result = {};
    if (!source || typeof source !== "object") {
      return result;
    }
    for (const key of PERMISSION_KEYS) {
      if (typeof source[key] === "boolean") {
        result[key] = source[key];
      }
    }
    return result;
  }

  function permissionsValue(source, usage) {
    const explicit = explicitPermissions(source?.permissions);
    const customNames = usage?.custom_names || {};
    const gameNotes = usage?.game_notes || {};
    const suggestions = usage?.search_suggestions || {};
    // 旧版 /user/center 已正式返回这些 usage 字段；仅在新 permissions 缺少对应项时保留这组有限兼容。
    const legacy = {
      customNames: quotaValue(customNames) !== null ? quotaValue(customNames) !== 0 : false,
      gameNotes: quotaValue(gameNotes) !== null ? quotaValue(gameNotes) !== 0 : false,
      priceMonitor: false,
      searchSuggestions: typeof suggestions.enabled === "boolean" ? suggestions.enabled : false,
      settingsCloud: false,
    };
    return Object.fromEntries(PERMISSION_KEYS.map((key) => [
      key,
      Object.hasOwn(explicit, key) ? explicit[key] : legacy[key],
    ]).filter(([, value]) => typeof value === "boolean"));
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function dateText(value) {
    if (!value) {
      return "";
    }
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) {
      return "";
    }
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}/${m}/${d}`;
  }

  function entitlementSource(value) {
    if (!value || typeof value !== "object") {
      return null;
    }
    const type = ["vip", "medal", "normal"].includes(value.type) ? value.type : "";
    const sourceKey = first(value.source_key);
    const name = first(value.name);
    if (!type || !sourceKey || !name) {
      return null;
    }
    const rawValidity = value.validity;
    const validityType = rawValidity && typeof rawValidity === "object" && rawValidity.type === "limited"
      ? "limited"
      : "permanent";
    const expiresAt = validityType === "limited" ? dateText(rawValidity.expires_at) : "";
    const remainingDays = validityType === "limited" && Number.isInteger(rawValidity.remaining_days)
      ? Math.max(0, rawValidity.remaining_days)
      : null;
    return {
      sourceKey,
      type,
      vipLevel: type === "vip" && Number.isInteger(value.vip_level)
        ? clamp(value.vip_level, 1, 2)
        : 0,
      name,
      icon: first(value.icon),
      description: first(value.description),
      category: first(value.category),
      acquiredAt: dateText(value.acquired_at),
      validity: {
        type: validityType,
        expiresAt,
        remainingDays,
      },
    };
  }

  // 账号中心和引导页共享当前 /user/center 模型；当前权益以 entitlement.active 为准，sponsor.badge 仅保留旧版 VIP 快照。
  function normalizeData(snapshot = {}, auth = {}) {
    const snap = snapshot || {};
    const user = snap.user || {};
    const sponsor = snap.sponsor || {};
    const entitlement = snap.entitlement || {};
    const usage = snap.usage || {};
    const logged = !!(auth?.refresh_token || auth?.access_token)
      && user.is_loged_in !== false
      && user.is_logged_in !== false;
    const vipLevel = Number.isInteger(sponsor.vip_level)
      ? clamp(sponsor.vip_level, 0, 2)
      : 0;
    const active = logged && sponsor.active === true && vipLevel > 0;
    const vipName = active
      ? first(sponsor.name, sponsor.level_names?.[vipLevel], `VIP${vipLevel}`)
      : "";
    const joined = num(user.joined_days, NaN);
    const customNames = usage.custom_names || {};
    const gameNotes = usage.game_notes || {};
    const suggestions = usage.search_suggestions || {};
    const permissions = permissionsValue(snap, usage);
    const expire = active ? dateText(sponsor.expire_at) : "";
    const remainingDays = active && Number.isInteger(sponsor.remaining_days)
      ? Math.max(0, sponsor.remaining_days)
      : null;
    const activeEntitlement = entitlementSource(entitlement.active);
    const entitlementOwned = Array.isArray(entitlement.owned)
      ? entitlement.owned.map(entitlementSource).filter(Boolean)
      : [];

    return {
      logged,
      user: {
        avatar: first(user.avatar),
        name: first(user.nickname, user.name),
        id: first(user.id),
        levelName: first(user.level_name),
        levelIcon: first(user.level_icon),
        joinedDays: Number.isFinite(joined) ? Math.max(0, Math.round(joined)) : null,
      },
      sponsor: {
        active,
        level: first(sponsor.level),
        vipLevel,
        name: vipName,
        badge: vipName,
        identityName: first(sponsor.identity_name),
        expire,
        remainingDays,
        expiring: active && !!expire && Number.isFinite(remainingDays) && remainingDays <= 30,
      },
      entitlement: {
        available: activeEntitlement !== null,
        active: activeEntitlement,
        owned: entitlementOwned,
      },
      permissions,
      usage: {
        customNames: {
          used: usageValue(customNames, "count"),
          quota: quotaValue(customNames),
        },
        gameNotes: {
          used: usageValue(gameNotes, "used"),
          quota: quotaValue(gameNotes),
        },
        searchSuggestions: {
          enabled: suggestions.enabled === true,
          used: usageValue(suggestions, "used"),
          quota: quotaValue(suggestions),
          dailyUsed: usageValue(suggestions, "daily_used"),
          dailyQuota: quotaValue(suggestions, "daily_quota"),
        },
      },
    };
  }

  /** 认证与用户中心均返回数字业务码，只有设备授权轮询会显式等待 202 */
  function okCode({ status, ok, body }, expected = 200) {
    return ok !== false && status === expected && body?.code === expected;
  }

  /** 新设备授权须提供完整令牌对，不能借用上次登录的刷新令牌 */
  function deviceAuthorized(response) {
    return okCode(response) && ["access_token", "refresh_token"].every(key =>
      typeof response.body[key] === "string" && response.body[key].trim());
  }

  /** 仅处理当前接口明确拒绝的登录，其他 HTTP 故障不能因正文中的代码清除凭据 */
  function centerExpired({ status, body }) {
    return status === 401 || (status === 200 && body?.code === 401);
  }

  /** 校验成功回执与发起账号后再归一化。首次登录尚无 ownerId，调用方仍须核对令牌会话 */
  function centerData({ status, ok, body }, auth, ownerId) {
    if (!okCode({ status, ok, body })) {
      const code = status === 200 ? body?.code : status;
      const message = body?.code !== 200 && typeof body?.message === "string" && body.message;
      throw Object.assign(new Error(message || root.STI18n.text("settings.account.centerLoadFailed", "获取用户中心失败")), { status, code });
    }
    const { user, permissions, usage } = body;
    const validPermissions = permissions && typeof permissions === "object" && !Array.isArray(permissions)
      && PERMISSION_KEYS.some(key => Object.hasOwn(permissions, key))
      && PERMISSION_KEYS.every(key => !Object.hasOwn(permissions, key) || typeof permissions[key] === "boolean");
    // 旧用户中心以 usage 提供实际权益，不能把缺失整份权益的异常响应写成全关
    const legacy = permissions === undefined && (quotaValue(usage?.custom_names) !== null
      || quotaValue(usage?.game_notes) !== null || typeof usage?.search_suggestions?.enabled === "boolean");
    if (!Number.isSafeInteger(user?.id) || user.id <= 0 || user.is_loged_in === false || user.is_logged_in === false
        || (ownerId && String(user.id) !== ownerId) || (!validPermissions && !legacy)) {
      throw Object.assign(new TypeError(root.STI18n.text("settings.account.centerLoadFailed", "获取用户中心失败")), {
        code: "ACCOUNT_CENTER_INVALID",
      });
    }
    return normalizeData(body, auth);
  }

  function membershipSnapshot(data = {}) {
    const src = data?.sponsor ? data : normalizeData(data);
    const activeSource = src.entitlement?.active || null;
    const entitled = src.logged === true && activeSource && activeSource.type !== "normal";
    const permissions = explicitPermissions(src.permissions || src.features);
    if (typeof src.permissions?.workflowAdvanced !== "boolean") delete permissions.workflowAdvanced;
    const normalizedPermissions = Object.fromEntries(PERMISSION_KEYS.filter((key) =>
      !["cloudNameFetch", "workflowAdvanced"].includes(key) || typeof permissions[key] === "boolean",
    ).map((key) => [
      key,
      permissions[key] === true,
    ]));
    return {
      active: !!entitled,
      level: activeSource?.type === "vip" ? String(src.sponsor?.level || "") : String(activeSource?.type || ""),
      badge: String(activeSource?.name || ""),
      identity: String(activeSource?.name || ""),
      expire: activeSource?.type === "vip" && activeSource.validity?.type === "limited"
        ? String(activeSource.validity.expiresAt || "")
        : "",
      userId: String(src.user?.id || ""),
      permissions: normalizedPermissions,
      // 兼容旧设置页读取路径；新代码统一读取 permissions。
      features: normalizedPermissions,
    };
  }

  function invalidOverview() {
    throw new TypeError("素材君账号概览格式有误");
  }

  const label = value => typeof value === "string" && !!value.trim();
  const growth = value => typeof value === "string" && /^(0|[1-9]\d*)$/.test(value);
  const instant = value => typeof value === "string" && Number.isFinite(Date.parse(value));

  function validity(kind, end) {
    if (kind === "limited" ? !instant(end) : !["permanent", "unspecified"].includes(kind) || end !== null) invalidOverview();
  }

  function tier(value) {
    if (!label(value?.name) || !growth(value.from_growth) || (value.to_growth !== null &&
        (!growth(value.to_growth) || BigInt(value.to_growth) <= BigInt(value.from_growth)))) invalidOverview();
    return { name: value.name, from: value.from_growth, to: value.to_growth };
  }

  function membership(raw, end) {
    if (raw === null && end === null) return null;
    if (!Number.isSafeInteger(raw?.group_id) || raw.group_id < 1 || !label(raw.group_name) ||
        !growth(raw.growth) || usageValue(raw, "tier_count") === null) invalidOverview();
    validity(raw.validity, end);
    const current = raw.tier === null ? null : tier(raw.tier);
    const next = raw.next_tier === null ? null : tier(raw.next_tier);
    const value = BigInt(raw.growth);
    if ((current && (value < BigInt(current.from) || (current.to !== null && value >= BigInt(current.to)))) ||
        (next && (BigInt(next.from) <= value || (current && (current.to === null || BigInt(current.to) > BigInt(next.from))))) ||
        raw.tier_count < Number(!!current) + Number(!!next)) invalidOverview();
    return { id: raw.group_id, name: raw.group_name, validity: raw.validity,
      growth: raw.growth, count: raw.tier_count, tier: current, next };
  }

  function devicePermissions(raw) {
    return Object.fromEntries(DEVICE_PERMISSIONS.map(key => {
      const value = raw?.[key.replace(/[A-Z]/g, c => "_" + c.toLowerCase())];
      if (typeof value !== "boolean") invalidOverview();
      return [key, value];
    }));
  }

  function apiLimits(raw) {
    if (usageValue(raw, "limit_10m") === null || usageValue(raw, "limit_daily") === null ||
        typeof raw.catalog_changes_enabled !== "boolean" || typeof raw.price_changes_enabled !== "boolean") invalidOverview();
    return { window: raw.limit_10m, daily: raw.limit_daily,
      catalog: raw.catalog_changes_enabled, prices: raw.price_changes_enabled };
  }

  /** 设备概览与账号限流共用余额结构，降档时已用量可超过新上限 */
  function balance(raw) {
    if (!["limit_10m", "limit_daily", "used_10m", "used_daily", "remaining_10m", "remaining_daily"]
        .every(key => Number.isSafeInteger(usageValue(raw, key)))
        || raw.remaining_10m !== Math.max(0, raw.limit_10m - raw.used_10m)
        || raw.remaining_daily !== Math.max(0, raw.limit_daily - raw.used_daily)
        || !instant(raw.reset_at) || !(raw.next_release_at === null || instant(raw.next_release_at))) invalidOverview();
    return { window: raw.limit_10m, daily: raw.limit_daily, windowUsed: raw.used_10m, dailyUsed: raw.used_daily,
      windowLeft: raw.remaining_10m, dailyLeft: raw.remaining_daily, resetAt: raw.reset_at, nextReleaseAt: raw.next_release_at };
  }

  // 未配置必须由 V2 明确返回 null，不能与禁用或缺少字段混为一谈
  function dlcLimit(value, key, permissions) {
    const limit = value[key];
    if ((limit !== null && quotaValue(value, key) === null) ||
        permissions.dlcNames !== (permissions.customNames && limit !== null && limit !== 0)) invalidOverview();
    return limit;
  }

  function deviceUsage(value, permissions) {
    const { custom_names: names, dlc_names: dlc, game_notes: notes, search_suggestions: search } = value;
    if (usageValue(names, "used") === null || quotaValue(names) === null
      || usageValue(dlc, "used") === null
      || usageValue(notes, "used") === null || quotaValue(notes) === null
      || usageValue(search, "used") === null || usageValue(search, "daily_used") === null
      || quotaValue(search, "daily_quota") === null || typeof search.usage_date !== "string"
      || search.enabled !== permissions.searchSuggestions) invalidOverview();
    return {
      customNames: { used: names.used, quota: names.quota },
      dlcNames: { used: dlc.used, quota: dlcLimit(dlc, "quota", permissions) },
      gameNotes: { used: notes.used, quota: notes.quota },
      searchSuggestions: { enabled: search.enabled, used: search.used, date: search.usage_date,
        dailyUsed: search.daily_used, dailyQuota: search.daily_quota },
    };
  }

  /** 设备概览只接受本次生效组。显式空组表示仅有普通 API，不由会员身份推断任何个人权限 */
  function overview(value) {
    const id = v => typeof v === "string" && /^[1-9]\d*$/.test(v);
    const account = value?.account, group = value?.entitlement_group;
    if (!account || !id(account.user_id) || !(value.profile_id === null || id(value.profile_id))
      || typeof account.nickname !== "string" || typeof account.avatar_url !== "string"
      || typeof value.prices_enabled !== "boolean" || typeof value.has_other_groups !== "boolean") invalidOverview();
    const member = membership(value.membership, account.vip_expires_at);
    if (group === null) {
      if (member || value.permissions !== null || value.usage !== null) invalidOverview();
    } else if (!id(group?.id) || !label(group.name) || group.is_vip !== !!member || !value.usage ||
        typeof group.independent !== "boolean" || (group.independent && !member?.tier)) invalidOverview();
    if (!member && value.has_other_groups) invalidOverview();
    const permissions = group === null ? Object.fromEntries(DEVICE_PERMISSIONS.map(key => [key, false]))
      : devicePermissions(value.permissions);
    // LightSNS 的 user.get 可返回站内头像路径，不能交给扩展按 chrome-extension 地址解析
    const avatar = account.avatar_url ? new URL(account.avatar_url, root.STConfig.origin(root.STConfig.hosts.site)) : null;
    if (avatar && (avatar.protocol !== "https:" || avatar.username || avatar.password)) invalidOverview();
    return {
      version: "V2", logged: true, profile: group === null ? null : group.name, vip: !!member,
      entitlementId: group === null ? null : group.id, independent: group !== null && group.independent,
      membership: member, hasOtherGroups: value.has_other_groups, apiQuota: { ...apiLimits(value.api_quota), enabled: true, ...balance(value.api_quota) },
      expires: account.vip_expires_at === null ? null : Date.parse(account.vip_expires_at) / 1000, pricesEnabled: value.prices_enabled,
      owner: "V2:" + account.user_id, archive: value.profile_id,
      user: { id: account.user_id, name: account.nickname, avatar: avatar ? avatar.href : "" },
      permissions, usage: group === null ? null : deviceUsage(value.usage, permissions),
    };
  }

  /** 把同一账号已核实的名称回执合入会员卡。权限遵循权益组额度，不延长核验有效期 */
  function withNameUsage(member, { used, quota, dlc_used, dlc_quota }) {
    const { current: card } = member;
    const { usage, permissions } = card;
    if (usage.customNames.used === used && usage.customNames.quota === quota &&
        usage.dlcNames.used === dlc_used && usage.dlcNames.quota === dlc_quota) return member;
    return { ...member, current: { ...card,
      permissions: { ...permissions, customNames: quota !== 0, dlcNames: quota !== 0 && dlc_quota !== null && dlc_quota !== 0 },
      usage: { ...usage, customNames: { used, quota }, dlcNames: { used: dlc_used, quota: dlc_quota } },
    } };
  }

  function plan(raw) {
    if (!raw || (raw.api !== null && typeof raw.api?.enabled !== "boolean")) invalidOverview();
    const api = raw.api === null ? null : { ...apiLimits(raw.api), enabled: raw.api.enabled };
    if (raw.profile === null && raw.permissions === null && raw.limits === null) return { permissions: null, api };
    if (!label(raw.profile) || !["custom_names", "game_notes", "search_suggestions"].every(key =>
        quotaValue(raw.limits, key) !== null)) invalidOverview();
    const permissions = devicePermissions(raw.permissions);
    return { permissions, api, customNames: raw.limits.custom_names, dlcNames: dlcLimit(raw.limits, "dlc_names", permissions),
      gameNotes: raw.limits.game_notes, searchSuggestions: raw.limits.search_suggestions };
  }

  /** 档位明细只在当次弹窗使用，必须和同一响应中的会员区间一致，不保存到会员快照 */
  function comparison(value, card) {
    const raw = value.comparison, member = card.membership;
    if (!member || !Array.isArray(raw?.tiers) || raw.tiers.length !== member.count ||
        !Array.isArray(value.other_groups) || !!value.other_groups.length !== card.hasOtherGroups) invalidOverview();
    const other = value.other_groups.map(g => {
      if (!label(g?.name)) invalidOverview();
      validity(g.validity, g.expires_at);
      return { name: g.name, validity: g.validity, expires: g.expires_at === null ? null : Date.parse(g.expires_at) / 1000 };
    });
    const tiers = raw.tiers.map(item => ({ ...tier(item), benefits: item.benefits === null ? null : plan(item.benefits) }));
    const index = expected => {
      if (!expected) return -1;
      const i = tiers.findIndex(item => item.from === expected.from && item.to === expected.to && item.name === expected.name);
      if (i < 0) invalidOverview();
      return i;
    };
    const current = index(member.tier);
    if ((current >= 0 && tiers[current].benefits !== null) !== card.independent) invalidOverview();
    return { ordinary: plan(raw.ordinary), base: plan(raw.base), tiers, current, next: index(member.next), other };
  }

  const api = Object.freeze({
    overview,
    balance,
    comparison,
    withNameUsage,
    first,
    num,
    clamp,
    dateText,
    explicitPermissions,
    permissionsValue,
    okCode,
    deviceAuthorized,
    centerExpired,
    centerData,
    normalizeData,
    membershipSnapshot,
  });

  root.STAccountProfile = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
