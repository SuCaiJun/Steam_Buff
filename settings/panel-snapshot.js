/*
 * @Author : 顾青离
 * @Url : sucaijun.com
 * @Email : Ricky@LiHai.La
 * @Project : Steam Buff
 * @Description : Steam 客户端增强小工具
 * @File : 设置中心面板快照归一与读写
 * @Read me : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind : 二次开发请保留原版权信息，谢谢。
 */

/*
 * 备份 JSON 与云同步共用这一份面板快照。不含云同步通道、浮窗位置、登录会员、日志缓存。
 * 新增功能开关走 catalog.featureItems().enabled；新增业务面板时要补 PANEL_SECTIONS、defaults 和 storage 读写。
 */
((root) => {
  "use strict";

  const settings = root.STSettings = root.STSettings || {};
  if (settings.panelSnapshot?.ready) {
    return;
  }

  const LOCALES = Object.freeze(["zh_CN", "en", "zh_TW", "ja", "ko"]);

  function catalog() {
    return settings.catalog || {};
  }

  function storage() {
    return settings.storage || {};
  }

  function sections() {
    return catalog().panelSections || [];
  }

  function clone(value) {
    return settings.storage.fields.clone(value ?? null);
  }

  function isPlainObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  function localeOf(value, fallback = "zh_CN") {
    if (typeof root.STI18n?.normalizeLocale === "function") {
      return root.STI18n.normalizeLocale(value, fallback);
    }
    const raw = String(value || "").trim().replace("-", "_");
    if (LOCALES.includes(raw)) {
      return raw;
    }
    const lower = raw.toLowerCase();
    if (lower === "zh_tw") {
      return "zh_TW";
    }
    if (lower === "en" || lower.startsWith("en_")) {
      return "en";
    }
    if (lower === "ja" || lower.startsWith("ja_")) {
      return "ja";
    }
    if (lower === "ko" || lower.startsWith("ko_")) {
      return "ko";
    }
    return fallback;
  }

  function sectionDefaults(name) {
    return catalog().panelSectionDefaults?.(name) ?? (name === "uiLocale" ? "zh_CN" : {});
  }

  // lineColors 的默认值是空对象，合法键来自价格目录。不能按空对象丢弃，也不能收下目录外的键
  function copyLineColors(value, stats, present) {
    const source = isPlainObject(value) ? value : {};
    const normalizeChart = storage().normalizeStorePriceChart;
    const normalized = typeof normalizeChart === "function"
      ? normalizeChart({ lineColors: source })
      : {};
    const kept = isPlainObject(normalized?.lineColors) ? clone(normalized.lineColors) : {};
    const colors = kept || {};
    if (!stats || present !== true) {
      return colors;
    }
    if (!isPlainObject(value)) {
      stats.skipped += 1;
      return {};
    }
    const srcCount = Object.keys(source).length;
    const keptCount = Object.keys(colors).length;
    stats.imported += keptCount;
    stats.skipped += srcCount - keptCount;
    return colors;
  }

  function copyKnown(src, defs, stats) {
    const out = {};
    const source = isPlainObject(src) ? src : {};
    const defaults = isPlainObject(defs) ? defs : {};
    const known = new Set(Object.keys(defaults));
    for (const key of Object.keys(defaults)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        continue;
      }
      if (key === "lineColors") {
        out[key] = copyLineColors(Object.hasOwn(source, key) ? source[key] : {}, stats, Object.hasOwn(source, key));
        continue;
      }
      if (Object.hasOwn(source, key)) {
        const value = source[key];
        if (isPlainObject(defaults[key]) && isPlainObject(value)) {
          out[key] = copyKnown(value, defaults[key], stats);
        } else {
          out[key] = clone(value);
          if (stats) {
            stats.imported += 1;
          }
        }
      } else if (isPlainObject(defaults[key])) {
        out[key] = copyKnown({}, defaults[key], stats);
      } else {
        out[key] = clone(defaults[key]);
        if (stats) {
          stats.defaulted += 1;
        }
      }
    }
    if (stats) {
      for (const key of Object.keys(source)) {
        if (!known.has(key)) {
          stats.skipped += 1;
        }
      }
    }
    return out;
  }

  function emptyStats() {
    return {
      imported: 0,
      skipped: 0,
      defaulted: 0,
    };
  }

  function normalize(settingsValue, stats) {
    let src = isPlainObject(settingsValue) ? settingsValue : {};
    const nickname = root.STConfig.aiChatNickname;
    if (isPlainObject(src.features) && Object.hasOwn(src.features, nickname.id) && !nickname.isValid(src.features[nickname.id]))
      throw new TypeError("设置字段「settings.features." + nickname.id + "」必须为单行文本");
    const timeout = root.STConfig.aiChatToolTimeout;
    if (isPlainObject(src.features) && Object.hasOwn(src.features, timeout.id) && !timeout.isValid(src.features[timeout.id]))
      throw new TypeError("设置字段「settings.features." + timeout.id + "」超时时间无效");
    if (isPlainObject(src.features) && !Object.hasOwn(src.features, "download-manager-enhancement") &&
      ["download-auto-shutdown", "download-batch-actions"].some(key => Object.hasOwn(src.features, key)))
      src = { ...src, features: { ...src.features, "download-manager-enhancement":
        src.features["download-auto-shutdown"] !== false || src.features["download-batch-actions"] !== false } };
    const out = {};
    const box = stats || emptyStats();
    for (const name of sections()) {
      if (name === "uiLocale") {
        if (Object.hasOwn(src, "uiLocale")) {
          out.uiLocale = localeOf(src.uiLocale);
          box.imported += 1;
        } else {
          box.defaulted += 1;
        }
        continue;
      }
      if (name === "updateCheck") {
        if (Object.hasOwn(src, name) && !isPlainObject(src[name])) throw new TypeError("更新频率配置格式错误");
        const value = copyKnown(src[name], sectionDefaults(name), box);
        out[name] = { hours: root.STConfig.updates.hours(value.hours) };
        continue;
      }
      if (name === "gameLinks") {
        out[name] = root.STGameLinks.normalize(src[name]);
        if (Object.hasOwn(src, name)) box.imported += out[name].items.length;
        else box.defaulted += out[name].items.length;
        continue;
      }
      if (name === "workflow") {
        if (Object.hasOwn(src, name)) { out[name] = root.STAutomation.normalizeBackup(src[name]); box.imported += 1; }
        continue;
      }
      if (name === "ai") {
        out.ai = root.STAI.serviceSettings(root.STAI.migrateV222Service(src.ai, { snapshot: true }) ?? src.ai);
        if (Object.hasOwn(src, name)) box.imported += 1;
        continue;
      }
      out[name] = copyKnown(src[name], sectionDefaults(name), box);
    }
    if (!Object.hasOwn(src, "workflow") && Object.hasOwn(src, "familyLibrary")) {
      out.familyLibrary = root.STFamilyLibrary.settings(src.familyLibrary);
      box.imported += 1;
    }
    for (const name of Object.keys(src)) {
      if (!Object.hasOwn(out, name) && !sections().includes(name)) {
        const extra = src[name];
        box.skipped += isPlainObject(extra) ? (Object.keys(extra).length || 1) : 1;
      }
    }
    return stats ? { settings: out, stats: box } : out;
  }

  async function defaultsPack(locale = "zh_CN") {
    const out = {};
    for (const name of sections()) {
      if (name === "workflow") out[name] = await root.STAutomation.loadDefaults(locale);
      else if (name === "ai") {
        const ai = root.STAI.serviceSettings();
        await root.STI18n.load(locale);
        ai.connections[0].name = root.STI18n.forLocale(locale)("seed.ai.default", "默认 AI 服务");
        out.ai = ai;
      }
      else out[name] = name === "uiLocale" ? locale : clone(sectionDefaults(name));
    }
    return out;
  }

  async function pack(options = {}) {
    const store = storage();
    if (typeof store.getPanelSettings !== "function") {
      throw new Error("设置面板读取接口不可用");
    }
    return normalize(await store.getPanelSettings({ ...options, workflow: true }));
  }

  async function write(settingsValue, diagnostics = {}) {
    const store = storage();
    if (typeof store.setPanelSettings !== "function") {
      return false;
    }
    return store.setPanelSettings(normalize(settingsValue), diagnostics);
  }

  const api = Object.freeze({
    ready: true,
    get SECTIONS() {
      return sections();
    },
    LOCALES,
    clone,
    isPlainObject,
    copyKnown,
    localeOf,
    normalize,
    defaultsPack,
    pack,
    write,
  });

  settings.panelSnapshot = api;
  root.STSettingsPanelSnapshot = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
