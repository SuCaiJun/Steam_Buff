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
          count: usageValue(customNames, "count"),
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

  /** Rust 设备概览只接受完整的七项显式权限，不借用旧站赞助等级或昵称推断权益 */
  function overview(value) {
    const invalid = () => { throw new TypeError("素材君账号概览格式有误"); };
    const id = v => typeof v === "string" && /^[1-9]\d*$/.test(v);
    const account = value?.account, group = value?.entitlement_group;
    const permission = key => value.permissions[key.replace(/[A-Z]/g, c => "_" + c.toLowerCase())];
    if (!account || !group || !id(account.user_id) || !(value.profile_id === null || id(value.profile_id))
      || typeof group.name !== "string" || !group.name.trim()
      || typeof account.nickname !== "string" || typeof account.avatar_url !== "string"
      || typeof value.prices_enabled !== "boolean" || typeof group.is_vip !== "boolean"
      || !(account.vip_expires_at === null || (typeof account.vip_expires_at === "string" && Number.isFinite(Date.parse(account.vip_expires_at))))
      || !value.permissions || !PERMISSION_KEYS.every(key => typeof permission(key) === "boolean")
      || !value.usage) invalid();
    const { custom_names: names, game_notes: notes, search_suggestions: search } = value.usage;
    if (!names || !notes || !search || usageValue(names, "count") === null || quotaValue(names) === null
      || usageValue(notes, "used") === null || quotaValue(notes) === null
      || usageValue(search, "used") === null || usageValue(search, "daily_used") === null
      || quotaValue(search, "daily_quota") === null || typeof search.usage_date !== "string"
      || search.enabled !== value.permissions.search_suggestions) invalid();
    // LightSNS 的 user.get 可返回站内头像路径，不能交给扩展按 chrome-extension 地址解析
    const avatar = account.avatar_url ? new URL(account.avatar_url, root.STConfig.origin(root.STConfig.hosts.site)) : null;
    if (avatar && (avatar.protocol !== "https:" || avatar.username || avatar.password)) invalid();
    return {
      version: "V2", logged: true, profile: group.name, vip: group.is_vip,
      expires: account.vip_expires_at === null ? null : Date.parse(account.vip_expires_at) / 1000, pricesEnabled: value.prices_enabled,
      owner: "V2:" + account.user_id, archive: value.profile_id,
      user: { id: account.user_id, name: account.nickname, avatar: avatar ? avatar.href : "" },
      permissions: Object.fromEntries(PERMISSION_KEYS.map(key => [key, permission(key)])),
      usage: {
        customNames: { count: names.count, quota: names.quota },
        gameNotes: { used: notes.used, quota: notes.quota },
        searchSuggestions: { enabled: search.enabled, used: search.used, date: search.usage_date,
          dailyUsed: search.daily_used, dailyQuota: search.daily_quota },
      },
    };
  }

  const api = Object.freeze({
    overview,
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
