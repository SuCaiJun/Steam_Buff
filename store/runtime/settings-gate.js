/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 商店页设置门禁
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const api = window.STStore;
  if (!api) return;

  const SETTINGS_PREFIX = "st.settings.";
  const SETTINGS_SUFFIX = ".enabled";
  const SEARCH_SUGGESTION_PREFIX = `${SETTINGS_PREFIX}searchSuggestions.`;
  const FAMILY_LIBRARY_PREFIX = `${SETTINGS_PREFIX}familyLibrary.`;
  const MEMBERSHIP_KEY = globalThis.STSettingsMembership?.KEY || "steam_buff_membership";


  let settings;
  let membership = { active: false, features: {} };
  let watchingSettings = false;
  let refreshQueue = Promise.resolve();
  const logger = globalThis.STLoggerFactory?.createLogger?.("store", "settings-gate");


  function log(level, event, message, meta = {}) {
    logger?.[level](event, message, meta);
  }

  async function load() {
    const startedAt = Date.now();
    const storage = globalThis.STSettings.storage;
    // getAll 会发布功能快照，先确认会员设置读取成功。
    const nextMembership = await storage.getMembership({ strict: true });
    const nextSettings = await storage.getAll({ strict: true });
    settings = nextSettings;
    membership = nextMembership;
    globalThis.STPageContext?.setSettingsSnapshot?.(settings);
    log("info", "settings-load-success", "商店页设置快照加载完成", {
      count: Object.keys(settings).length,
      membershipActive: membership.active === true,
      durationMs: Date.now() - startedAt,
      path: location.pathname,
    });
  }

  function on(id) {
    const item = globalThis.STSettings?.catalog?.featureById?.(id);
    if (!settings || item?.disabled === true) {
      return false;
    }
    if (settings[id] === false) {
      return false;
    }
    if (globalThis.STSettingsMembership?.canUse?.(item, membership) === false) {
      return false;
    }
    if (!item) {
      return true;
    }
    const dep = globalThis.STSettings?.catalog?.dependency?.(item) || { mode: "all", ids: [] };
    if (!dep.ids.length) return true;
    return dep.mode === "any"
      ? dep.ids.some(depId => on(depId))
      : dep.ids.every(depId => on(depId));
  }

  function settingsChanged(changes, area) {
    if (area !== "local") return false;
    return Object.keys(changes || {}).some(key => (
      key === (globalThis.STSettings?.storage?.MEMBERSHIP_KEY || MEMBERSHIP_KEY)
      || globalThis.STSettingsMembership?.isChange?.(changes, area)
      || (key.startsWith(SETTINGS_PREFIX)
        && (key.endsWith(SETTINGS_SUFFIX) || key.endsWith(".value") || key.startsWith(SEARCH_SUGGESTION_PREFIX) || key.startsWith(FAMILY_LIBRARY_PREFIX)))
    ));
  }

  function membershipStorageKey() {
    return globalThis.STSettings?.storage?.MEMBERSHIP_KEY || MEMBERSHIP_KEY;
  }

  function settingIdFromKey(key) {
    if (!key.startsWith(SETTINGS_PREFIX)) return "";
    if (key.endsWith(SETTINGS_SUFFIX)) {
      return key.slice(SETTINGS_PREFIX.length, -SETTINGS_SUFFIX.length);
    }
    if (key.endsWith(".value")) {
      return key.slice(SETTINGS_PREFIX.length, -".value".length);
    }
    return "";
  }


  /** 设置层只定位受影响 ID，启停方法和实例状态统一归注册器所有。 */
  function planChange(keys, previousMember) {
    const ids = new Set();
    const restart = new Set();
    const current = api.reg.pageIds();
    for (const id of api.reg.state.active.keys()) current.add(id);
    let shouldLoad = false;
    for (const key of keys) {
      if (key === membershipStorageKey()) {
        shouldLoad = true;
        // 持有个人数据的商店功能在身份变化时卸载原视图，额度刷新不清空编辑器
        const switched = previousMember && (previousMember.version !== membership.version
          || previousMember.userId !== membership.userId);
        for (const id of ["store-title-custom-name", "store-dlc-names", "game-notes", "search-suggestions"]) {
          if (!current.has(id)) continue;
          ids.add(id);
          // 同一账号的私人来源权限变化时，清理仍带有旧名称或别名的搜索结果
          if (switched || (id === "search-suggestions" && membership.version === "V2"
              && previousMember && previousMember.permissions.customNames !== membership.permissions.customNames)) restart.add(id);
        }
        continue;
      }
      if (key.startsWith(FAMILY_LIBRARY_PREFIX)) {
        shouldLoad = true;
        continue;
      }
      if (key.startsWith(SEARCH_SUGGESTION_PREFIX)) continue;
      const settingId = settingIdFromKey(key);
      if (!settingId) continue;
      if (api.gamepad && current.has("wishlist-price-history") &&
          (settingId === "price-history" || settingId === "price-related-enhancements")) shouldLoad = true;
      const targets = api.reg.settingIds(settingId);
      for (const id of targets) {
        if (!current.has(id)) continue;
        ids.add(id);
        if (api.reg.state.definitions.get(id).settingsIds?.includes(settingId)) restart.add(id);
      }
      if (ids.size) shouldLoad = true;
    }
    return { load: shouldLoad, ids, restart };
  }

  /** 保留每项挂载结果。单项失败由注册器记录，整次刷新异常由最终调用者处理 */
  async function refreshActiveFeatureSet(reason = "settings", change = {}) {
    const startedAt = Date.now();
    const meta = { reason, path: location.pathname, pageType: globalThis.STPageContext.storePageType() };
    log("info", "settings-refresh-start", "商店页设置快照刷新开始", meta);
    const refreshed = await api.reg.refresh(reason, change);
    const failed = refreshed.filter(row => row.status === "failed");
    const allowed = api.settings.on("store-enhancements");
    globalThis.STRuntime?.current?.()?.markFeature?.({
      domain: "store", id: "store-enhancements",
      status: failed.length ? "failed" : allowed ? "started" : "disabled", meta,
    });
    if (failed.length) {
      api.showLoadFailure({
        code: "STORE_SETTINGS_REFRESH_FAILED",
        message: failed.map(row => `${row.id} · ${row.error}`).join("\n"),
      });
    } else {
      api.clearLoadFailure("STORE_SETTINGS_REFRESH_FAILED");
      log("info", "settings-refresh-success", "商店页设置快照刷新完成", {
        ...meta, active: allowed, refreshed, durationMs: Date.now() - startedAt,
      });
    }
    return refreshed;
  }

  /** 一次读取可能包含后续事件的设置；比较整份快照的实际变化，避免漏掉并发变更。 */
  function applySettingsChange(keys, reason) {
    const apply = async () => {
      if (keys.some(key => key.startsWith(SEARCH_SUGGESTION_PREFIX))) {
        await api.features.searchSuggestions?.refreshOptions();
        if (keys.every(key => key.startsWith(SEARCH_SUGGESTION_PREFIX))) return;
      }
      if (!planChange(keys).load) return;
      const previous = settings;
      const previousMember = membership;
      await load();
      const actualKeys = new Set(keys);
      for (const id of new Set([...Object.keys(previous), ...Object.keys(settings)])) {
        if (previous[id] !== settings[id]) actualKeys.add(SETTINGS_PREFIX + id + SETTINGS_SUFFIX);
      }
      const plan = planChange(actualKeys, previousMember);
      if (api.gamepad && !on("price-history")) api.features.priceHistory?.closeWishlist();
      const current = api.reg.pageIds();
      for (const id of api.reg.state.dirty) {
        if (current.has(id)) plan.ids.add(id);
      }
      if (plan.ids.size) {
        if (api.gamepad && (actualKeys.has(membershipStorageKey()) || !api.gamepad.quickOpen())) api.gamepad.close();
        return refreshActiveFeatureSet(reason, plan);
      }
    };
    // 后续独立事件仍可排队，本次失败保留在原任务中
    refreshQueue = refreshQueue.then(apply, apply);
    refreshQueue.catch(error => {
      log("error", "settings-refresh-failed", "商店页设置快照刷新失败", { reason, path: location.pathname, error });
      api.showLoadFailure({ code: "STORE_SETTINGS_REFRESH_FAILED", message: error.message });
    });
  }


  function watch() {
    if (watchingSettings) return;
    watchingSettings = true;
    try {
      if (globalThis.STSettingsBus?.subscribe) {
        globalThis.STSettingsBus.subscribe((event) => {
          const changes = {};
          for (const key of event.changedKeys || []) {
            changes[key] = true;
          }
          if (!settingsChanged(changes, "local")) return;
          applySettingsChange(event.changedKeys || [], event.reason || "settings");
        }, {
          owner: "store:settings-gate",
          key: "settings-watch",
          prefixes: [SETTINGS_PREFIX, SEARCH_SUGGESTION_PREFIX, FAMILY_LIBRARY_PREFIX],
          keys: [membershipStorageKey()],
        });
        log("info", "settings-watch-start", "商店页设置变化监听已启动", {
          transport: "settings-bus",
          path: location.pathname,
        });
        return;
      }
      chrome.storage.onChanged.addListener((changes, area) => {
        if (!settingsChanged(changes, area)) return;
        applySettingsChange(Object.keys(changes || {}), "settings");
      });
      log("info", "settings-watch-start", "商店页设置变化监听已启动", {
        transport: "chrome-storage",
        path: location.pathname,
      });
    } catch (error) {
      watchingSettings = false;
      throw error;
    }
  }


  api.settings = Object.freeze({
    on,
    all() { return { ...settings }; },
    membership() { return membership; },
  });
  api.settingsGate = Object.freeze({ load, watch, refresh: refreshActiveFeatureSet });
})();
