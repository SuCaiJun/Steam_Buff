/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置快照与缓存总线
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  if (root.STSettingsBus?.ready) {
    return;
  }

  const PREFIX = "st.settings.";
  const SUFFIX = ".enabled";
  const EVENT = "STSettingsSnapshotChanged";
  const log = root.STLoggerFactory?.createLogger?.("shared", "settings-bus") || {
    warn() {},
  };
  const POLICY = Object.freeze({
    version: 1,
    keyPrefix: PREFIX,
    featureSuffix: SUFFIX,
    cacheKeyPrefix: "st.settings.snapshot.",
    defaultTtlMs: 30 * 1000,
    maxEntries: 24,
    cleanup: "read/write/onChanged/clearOwner",
    ownerRequired: true,
  });

  const cache = new Map();
  const snapshotReads = new Map();
  const subscribers = new Map();
  const stats = {
    reads: 0,
    writes: 0,
    removes: 0,
    hits: 0,
    misses: 0,
    pruned: 0,
    broadcasts: 0,
    lastChangeSeq: 0,
    lastReason: "",
    lastOwner: "",
  };
  let boundStorage = false;
  const pendingWrites = [];

  function text(value) {
    return value == null ? "" : String(value);
  }

  function now() {
    return Date.now();
  }

  function featureKey(id) {
    const control = root.STSettings?.catalog?.valueControl?.(id);
    if (control) {
      return `${PREFIX}${text(id)}.value`;
    }
    return `${PREFIX}${text(id)}${SUFFIX}`;
  }

  function decodeValue(id, value, def) {
    if (id === root.STConfig.aiChatToolTimeout.id) return root.STConfig.aiChatToolTimeout.read(value);
    if (Array.isArray(def)) return root.STConfig.settingOrder(id, value, def);
    if (typeof def === "string") {
      const mode = root.STConfig.libraryNameMode;
      if (id === mode.key) return mode.read(value, def);
      if (value === undefined) return def;
      if (typeof value !== "string") throw new TypeError("设置值必须为文本：" + id);
      return value || def;
    }
    return root.STConfig.settingSwitch(id, value, def);
  }

  function ownerOf(options = {}) {
    return text(options.owner || "settings-bus");
  }

  function cacheId(owner, key) {
    return `${text(owner) || "settings-bus"}:${text(key)}`;
  }

  function list(value) {
    return Array.isArray(value) ? value.filter(Boolean).map(String) : [];
  }

  function store() {
    return root.chrome?.storage?.local || null;
  }

  function runtime() {
    return root.STRuntime?.current?.() || root.STRuntime?.get?.({ id: "steam-buff-page-runtime" }) || null;
  }

  function changedKeysFrom(data) {
    return Object.keys(data || {});
  }

  // Chrome 存储会调整对象字段顺序，数组元素顺序仍有业务含义
  function sameStoredValue(left, right) {
    if (left === right) return true;
    if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
    const array = Array.isArray(left);
    if (array !== Array.isArray(right) || (array && left.length !== right.length)) return false;
    const keys = Object.keys(left);
    return keys.length === Object.keys(right).length
      && keys.every(key => Object.hasOwn(right, key) && sameStoredValue(left[key], right[key]));
  }

  function rememberWrite(data, options) {
    const write = {
      values: new Map(Object.entries(data)),
      owner: ownerOf(options),
      reason: options.reason,
      operationId: text(options?.operationId || ""),
      createdAt: now(),
    };
    pendingWrites.push(write);
    return write;
  }

  function forgetWrite(write) {
    const index = pendingWrites.indexOf(write);
    if (index >= 0) pendingWrites.splice(index, 1);
  }

  function expireWrites() {
    const time = now();
    for (let i = pendingWrites.length - 1; i >= 0; i -= 1) {
      if (time - pendingWrites[i].createdAt > 30 * 1000) pendingWrites.splice(i, 1);
    }
  }

  function consumeWrite(changes) {
    if (!pendingWrites.length) return null;
    expireWrites();
    // Chrome 只报告实际变化的字段，事件也可能在 set 回调前到达
    let first = null, unmatched = false;
    for (const [key, change] of Object.entries(changes)) {
      const candidates = pendingWrites.filter(item => item.values.has(key));
      const write = candidates.findLast(item => sameStoredValue(item.values.get(key), change.newValue));
      // 这个值之前的同键写入已被消费或取代，不能用于识别之后的本机编辑
      for (const item of candidates) {
        item.values.delete(key);
        if (!item.values.size) forgetWrite(item);
        if (item === write) break;
      }
      if (!write) {
        unmatched = true;
        continue;
      }
      first ??= write;
      if (first.operationId !== write.operationId) unmatched = true;
    }
    return !unmatched && first ? { owner: first.owner, reason: first.reason, operationId: first.operationId } : null;
  }

  function normalizeKeys(keys) {
    if (Array.isArray(keys)) {
      return keys.map(String);
    }
    if (typeof keys === "string") {
      return [keys];
    }
    if (keys && typeof keys === "object") {
      return Object.keys(keys);
    }
    return [];
  }

  function prune() {
    const time = now();
    expireWrites();
    let removed = 0;
    for (const [key, item] of cache.entries()) {
      if (item.expiresAt <= time) {
        cache.delete(key);
        removed += 1;
      }
    }
    if (cache.size > POLICY.maxEntries) {
      const entries = Array.from(cache.entries())
        .sort((left, right) => left[1].createdAt - right[1].createdAt);
      for (const [key] of entries.slice(0, cache.size - POLICY.maxEntries)) {
        cache.delete(key);
        removed += 1;
      }
    }
    stats.pruned += removed;
    return removed;
  }

  function cacheGet(owner, key) {
    prune();
    const item = cache.get(cacheId(owner, key));
    if (!item || item.expiresAt <= now()) {
      stats.misses += 1;
      return null;
    }
    stats.hits += 1;
    return item.value;
  }

  function cacheSet(owner, key, value, options = {}) {
    prune();
    const ttlMs = Number(options.ttlMs ?? POLICY.defaultTtlMs);
    cache.set(cacheId(owner, key), {
      owner: text(owner) || "settings-bus",
      key: text(key),
      storageKeys: list(options.storageKeys),
      value,
      createdAt: now(),
      expiresAt: now() + (Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : POLICY.defaultTtlMs),
    });
    prune();
    return value;
  }

  function invalidateKeys(keys = []) {
    const target = new Set(list(keys));
    if (!target.size) {
      return 0;
    }
    let count = 0;
    for (const [key, read] of snapshotReads) {
      if (read.storageKeys.some(id => target.has(id))) snapshotReads.delete(key);
    }
    for (const [key, item] of Array.from(cache.entries())) {
      if (!item.storageKeys?.length || item.storageKeys.some(storageKey => target.has(storageKey))) {
        cache.delete(key);
        count += 1;
      }
    }
    return count;
  }

  /** strict 读取失败时拒绝 Promise，由调用方记录最终错误；默认保留空对象降级语义。 */
  function rawGet(keys, options = {}) {
    const box = store();
    if (!box) {
      if (options.strict === true) return Promise.reject(new Error("本地设置存储不可用"));
      return Promise.resolve({});
    }
    stats.reads += 1;
    const cleanKeys = normalizeKeys(keys);
    return new Promise((resolve, reject) => {
      try {
        box.get(keys, (rt) => {
          if (root.chrome?.runtime?.lastError) {
            if (options.strict === true) {
              reject(root.chrome.runtime.lastError);
              return;
            }
            log.warn("settings-bus-read-failed", "设置总线读取失败", {
              owner: ownerOf(options),
              reason: text(options.reason || "read"),
              keyCount: cleanKeys.length,
              error: root.chrome.runtime.lastError,
            });
            resolve({});
            return;
          }
          if (options.strict === true && (!rt || typeof rt !== "object" || Array.isArray(rt))) {
            reject(new TypeError("本地设置读取结果无效"));
            return;
          }
          resolve(rt || {});
        });
      } catch (error) {
        if (options.strict === true) {
          reject(error);
          return;
        }
        log.warn("settings-bus-read-failed", "设置总线读取失败", {
          owner: ownerOf(options),
          reason: text(options.reason || "read"),
          keyCount: cleanKeys.length,
          error,
        });
        resolve({});
      }
    });
  }

  /** 默认返回写入回执，strict 由最终任务接收原始存储异常并反馈原因 */
  function rawSet(data, options = {}) {
    const box = store();
    if (!box) {
      if (options.strict) return Promise.reject(new Error("本地设置存储不可用"));
      return Promise.resolve(false);
    }
    stats.writes += 1;
    const keys = changedKeysFrom(data);
    return new Promise((resolve, reject) => {
      const cloudWrite = boundStorage && options.reason === "settings-cloud-apply" && options.owner === "settings:storage"
        ? rememberWrite(data, options) : null;
      try {
        box.set(data, () => {
          const error = root.chrome.runtime.lastError;
          if (!error) {
            invalidateKeys(keys);
            if (!boundStorage) {
              publish({
                owner: ownerOf(options),
                reason: options.reason || "write",
                operationId: options.operationId,
                changedKeys: keys,
              });
            }
          } else {
            if (cloudWrite) forgetWrite(cloudWrite);
            if (options.strict) return reject(error);
            log.warn("settings-bus-write-failed", "设置总线写入失败", {
              operationId: text(options.operationId || ""),
              owner: ownerOf(options),
              reason: text(options.reason || "write"),
              keyCount: keys.length,
              error,
            });
          }
          resolve(!error);
        });
      } catch (error) {
        if (cloudWrite) forgetWrite(cloudWrite);
        if (options.strict) return reject(error);
        log.warn("settings-bus-write-failed", "设置总线写入失败", {
          operationId: text(options.operationId || ""),
          owner: ownerOf(options),
          reason: text(options.reason || "write"),
          keyCount: keys.length,
          error,
        });
        resolve(false);
      }
    });
  }

  function rawRemove(keys, options = {}) {
    const box = store();
    if (!box) {
      return Promise.resolve(false);
    }
    const cleanKeys = normalizeKeys(keys);
    stats.removes += 1;
    return new Promise((resolve) => {
      try {
        box.remove(cleanKeys, () => {
          const ok = !root.chrome?.runtime?.lastError;
          if (ok) {
            invalidateKeys(cleanKeys);
            if (!boundStorage) {
              publish({
                owner: ownerOf(options),
                reason: options.reason || "remove",
                operationId: options.operationId,
                changedKeys: cleanKeys,
              });
            }
          } else {
            log.warn("settings-bus-remove-failed", "设置总线删除失败", {
              operationId: text(options.operationId || ""),
              owner: ownerOf(options),
              reason: text(options.reason || "remove"),
              keyCount: cleanKeys.length,
              error: root.chrome?.runtime?.lastError,
            });
          }
          resolve(ok);
        });
      } catch (error) {
        log.warn("settings-bus-remove-failed", "设置总线删除失败", {
          operationId: text(options.operationId || ""),
          owner: ownerOf(options),
          reason: text(options.reason || "remove"),
          keyCount: cleanKeys.length,
          error,
        });
        resolve(false);
      }
    });
  }

  /** strict 跳过缓存。所有实际读取失败均拒绝，不缓存或广播默认快照 */
  async function loadSettingsSnapshot(options = {}) {
    const owner = ownerOf(options);
    const defaults = options.defaults && typeof options.defaults === "object" ? options.defaults : {};
    const ids = list(options.ids?.length ? options.ids : Object.keys(defaults));
    const keyBuilder = typeof options.keyBuilder === "function" ? options.keyBuilder : featureKey;
    const storageKeys = ids.map(keyBuilder);
    // 同一组设置可能由不同上下文使用不同的键规则，缓存必须按实际存储键隔离
    const cacheKey = `${POLICY.cacheKeyPrefix}${storageKeys.join(",")}`;
    if (options.force !== true && options.strict !== true) {
      const cached = cacheGet(owner, cacheKey);
      if (cached) {
        root.STPageContext?.setSettingsSnapshot?.(cached);
        return { ...cached };
      }
    }
    // 键变更、owner 释放或更新的同组读取会使本次发布失效，旧回调不能覆盖新缓存
    const key = cacheId(owner, cacheKey);
    const read = { owner, storageKeys };
    snapshotReads.set(key, read);
    let rt, current;
    try {
      rt = await rawGet(storageKeys, { owner, reason: "snapshot-read", strict: true });
    } finally {
      current = snapshotReads.get(key) === read;
      if (current) snapshotReads.delete(key);
    }
    const out = {};
    for (const id of ids) {
      const def = Object.hasOwn(defaults, id) ? defaults[id] : true;
      const value = rt[keyBuilder(id)];
      out[id] = decodeValue(id, value, def);
    }
    if (!current) return out;
    cacheSet(owner, cacheKey, out, {
      ttlMs: options.ttlMs,
      storageKeys,
    });
    root.STPageContext?.setSettingsSnapshot?.(out);
    publish({
      owner,
      reason: options.reason || "snapshot-load",
      snapshot: out,
      changedKeys: options.changedKeys || [],
    });
    return { ...out };
  }

  function isSettingsKey(key) {
    const value = text(key);
    return value.startsWith(PREFIX) || value === root.STAutomation?.TOOL_CREDENTIALS_KEY ||
      value === "steam_buff_membership" || value === "steam_buff_auth" || value === "SETTING_UI_LOCALE" || value === "SETTING_UPDATE_CHECK_HOURS";
  }

  function isSettingsChange(changes, area = "local", options = {}) {
    if (area !== "local") {
      return false;
    }
    const prefixes = [PREFIX, ...list(options.prefixes)];
    const keys = new Set(list(options.keys));
    return Object.keys(changes || {}).some((key) => (
      keys.has(key) || prefixes.some(prefix => key.startsWith(prefix)) || isSettingsKey(key)
    ));
  }

  function subscriberHit(item, event) {
    if (!item.keys.length && !item.prefixes.length) {
      return true;
    }
    const keys = event.changedKeys || [];
    return keys.some(key => item.keys.includes(key) || item.prefixes.some(prefix => key.startsWith(prefix)));
  }

  function reportSubscriberFailure(item, event, error) {
    log.warn("settings-bus-subscriber-failed", "设置订阅回调失败", {
      operationId: event.operationId,
      owner: item.owner,
      key: item.key,
      reason: event.reason,
      keyCount: event.changedKeys.length,
      error,
    });
    runtime()?.markError?.("settings-bus-subscriber-failed", error, {
      owner: item.owner,
      key: item.key,
    });
  }

  function publish(input = {}) {
    const event = {
      type: EVENT,
      seq: stats.lastChangeSeq + 1,
      time: now(),
      owner: text(input.owner || "settings-bus"),
      reason: text(input.reason || "change"),
      operationId: text(input.operationId || ""),
      changedKeys: list(input.changedKeys),
      snapshot: input.snapshot && typeof input.snapshot === "object" ? { ...input.snapshot } : null,
    };
    stats.lastChangeSeq = event.seq;
    stats.lastReason = event.reason;
    stats.lastOwner = event.owner;
    stats.broadcasts += 1;
    root.STPageContext?.setSettingsSnapshot?.(event.snapshot || root.STPageContext?.getSettingsSnapshot?.() || {});
    try {
      root.dispatchEvent?.(new CustomEvent(EVENT, { detail: event }));
    } catch (error) {
      log.warn("settings-bus-dispatch-failed", "设置快照变更事件派发失败", {
        operationId: event.operationId,
        owner: event.owner,
        reason: event.reason,
        keyCount: event.changedKeys.length,
        error,
      });
    }
    for (const item of Array.from(subscribers.values())) {
      if (!subscriberHit(item, event)) {
        continue;
      }
      try {
        const result = item.callback(event);
        if (result && typeof result.then === "function") {
          Promise.resolve(result).catch((error) => {
            reportSubscriberFailure(item, event, error);
          });
        }
      } catch (error) {
        reportSubscriberFailure(item, event, error);
      }
    }
    return event;
  }

  function bindStorageWatcher() {
    if (boundStorage || !root.chrome?.storage?.onChanged) {
      return false;
    }
    boundStorage = true;
    try {
      root.chrome.storage.onChanged.addListener((changes, area) => {
        if (!isSettingsChange(changes, area)) {
          return;
        }
        const keys = Object.keys(changes || {});
        invalidateKeys(keys);
        const source = consumeWrite(changes);
        publish({
          owner: source?.owner || "chrome.storage.onChanged",
          reason: source?.reason || "storage-change",
          operationId: source?.operationId,
          changedKeys: keys,
        });
      });
      return true;
    } catch (error) {
      log.warn("settings-bus-watch-bind-failed", "设置存储监听绑定失败", {
        error,
      });
      boundStorage = false;
      return false;
    }
  }

  function subscribe(callback, options = {}) {
    if (typeof callback !== "function") {
      return null;
    }
    bindStorageWatcher();
    const owner = ownerOf(options);
    const key = text(options.key || "settings");
    const id = `${owner}:${key}:${now()}:${Math.random().toString(16).slice(2)}`;
    const keys = list(options.keys);
    const prefixes = list(options.prefixes);
    const item = {
      id,
      owner,
      key,
      keys,
      prefixes: prefixes.length ? prefixes : (keys.length ? [] : [PREFIX]),
      callback,
      createdAt: now(),
    };
    subscribers.set(id, item);
    const dispose = () => {
      subscribers.delete(id);
    };
    runtime()?.registerResource?.({
      owner,
      key,
      type: "settings-subscription",
      dispose,
    });
    return Object.freeze({ id, owner, key, dispose });
  }

  function clearOwner(owner) {
    const target = text(owner);
    for (const [key, read] of snapshotReads) {
      if (read.owner === target) snapshotReads.delete(key);
    }
    let count = 0;
    for (const [key, item] of Array.from(cache.entries())) {
      if (item.owner === target) {
        cache.delete(key);
        count += 1;
      }
    }
    for (const [key, item] of Array.from(subscribers.entries())) {
      if (item.owner === target) {
        subscribers.delete(key);
        count += 1;
      }
    }
    return count;
  }

  // 页面展示快照不写入 storage；beginUpdate/commitUpdate 防止较早的异步读取覆盖新快照
  // subscribe 只比较声明字段，返回 dispose，并由 Runtime 按 owner/key 管理订阅生命周期
  // 快照顶层只读，调用方提供的嵌套数据也应作为快照使用，禁止就地修改
  function createSnapshotStore(options = {}) {
    const owner = text(options.owner);
    const key = text(options.key);
    if (!owner || !key) throw new TypeError("展示快照必须声明 owner 和 key");
    if (typeof root.STLoggerFactory?.createLogger !== "function") {
      throw new Error("展示快照缺少日志依赖");
    }
    const storeLog = root.STLoggerFactory.createLogger("settings", "snapshot-store");
    const listeners = new Map();
    let generation = 0;
    let snapshot = null;

    function commitUpdate(ticket, next, source = {}) {
      if (ticket !== generation) return false;
      if (!next || typeof next !== "object" || Array.isArray(next)) {
        throw new TypeError("展示快照必须是对象");
      }
      const previous = snapshot;
      const committed = Object.freeze({ ...next });
      snapshot = committed;
      for (const item of Array.from(listeners.values())) {
        if (snapshot !== committed) break;
        if (listeners.get(item.key) !== item) continue;
        if (!item.fields.some(field => !Object.is(previous?.[field], committed[field]))) continue;
        try {
          item.callback(committed, Object.freeze({
            owner, reason: text(source.reason), operationId: text(source.operationId),
          }));
        } catch (error) {
          storeLog.error("settings-snapshot-subscriber-failed", "展示快照订阅更新失败", {
            owner, key: item.key, reason: text(source.reason), operationId: text(source.operationId), error,
          });
        }
      }
      return true;
    }

    function subscribeFields(fields, callback, subscription = {}) {
      const selected = list(fields);
      const listenerKey = text(subscription.key);
      if (!selected.length || !listenerKey || typeof callback !== "function") {
        throw new TypeError("展示快照订阅必须声明字段、key 和同步回调");
      }
      const item = { fields: selected, key: listenerKey, callback };
      listeners.set(listenerKey, item);
      const dispose = () => {
        if (listeners.get(listenerKey) === item) listeners.delete(listenerKey);
      };
      runtime()?.registerResource?.({ owner, key: `${key}:${listenerKey}`, type: "snapshot-subscription", dispose });
      return Object.freeze({ dispose });
    }

    return Object.freeze({
      getSnapshot: () => snapshot,
      beginUpdate: () => ++generation,
      commitUpdate,
      subscribe: subscribeFields,
    });
  }

  function diagnostics() {
    prune();
    return {
      policy: POLICY,
      stats: { ...stats },
      cache: Array.from(cache.values()).map(item => ({
        owner: item.owner,
        key: item.key,
        storageKeys: item.storageKeys.slice(),
        expiresInMs: Math.max(0, item.expiresAt - now()),
      })),
      subscribers: Array.from(subscribers.values()).map(item => ({
        owner: item.owner,
        key: item.key,
        prefixes: item.prefixes.slice(),
        keys: item.keys.slice(),
        ageMs: now() - item.createdAt,
      })),
    };
  }

  root.STSettingsBus = Object.freeze({
    ready: true,
    EVENT,
    POLICY,
    PREFIX,
    SUFFIX,
    featureKey,
    rawGet,
    rawSet,
    rawRemove,
    loadSettingsSnapshot,
    createSnapshotStore,
    isSettingsChange,
    subscribe,
    publish,
    clearOwner,
    prune,
    diagnostics,
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
