/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 系统工具的设置字段读写
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const strict = { strict: true };
  const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
  const invalid = (message, options) => Object.assign(new TypeError(message, options), { code: "SYSTEM_SETTING_INVALID" });
  const changed = () => Object.assign(new Error("设置在确认期间已变化，请重新查询"), { code: "SETTINGS_CHANGED" });
  const locked = message => Object.assign(new Error(message), { code: "SYSTEM_SETTING_UNAVAILABLE" });
  const tr = (...args) => root.STI18n.text(...args);
  const store = () => root.STSettings.storage;
  const catalog = () => root.STSettings.catalog;
  const member = () => store().getMembership(strict);
  const object = value => value && typeof value === "object" && !Array.isArray(value);
  const names = (...path) => path.join(" → ");
  const label = entry => names(entry.categoryName, ...(entry.section ? [entry.section] : []), entry.name);

  /** 当前消息的凭据直接交给保存入口，附件仍需先核对目标作用域。审批行只显示来源 */
  function credentialInput(change, id, scope, field = "key", title = label(change.entry)) {
    const value = field === "headers" ? change.headers : change.secret;
    return value === undefined ? { id, ref: change.attachment, label: title, scope, field } : { id, value };
  }

  function credentialSource(change) {
    return change.attachment === undefined ? tr("ai_systemTool_chatInput", "来自本轮聊天")
      : tr("ai_systemTool_localInput", "来自本机配置附件");
  }

  function readPath(source, path) {
    return path.split(".").reduce((entry, key) => entry?.[key], source);
  }

  function patchPath(target, path, value) {
    const parts = path.split(".");
    const key = parts.pop();
    const container = parts.reduce((entry, part) => entry[part] ??= {}, target);
    container[key] = value;
  }

  function assertValue(entry, value) {
    const fail = () => { throw invalid(label(entry) + "的目标值无效"); };
    if (entry.type !== "order" && entry.options && !entry.options.some(option => same(option.value, value))) fail();
    if (entry.type === "checkbox" && typeof value !== "boolean") fail();
    if (entry.type === "number" && (typeof value !== "number" || !Number.isFinite(value)
      || entry.step === 1 && !Number.isInteger(value) || value < (entry.min ?? -Infinity) || value > (entry.max ?? Infinity))) fail();
    if (["text", "password"].includes(entry.type) && typeof value !== "string") fail();
    if (entry.type === "model" && !root.STAI.isServiceId(value)) fail();
    if (entry.type === "prompt" && !root.STAI.isPromptId(value)) fail();
    if (entry.type === "order" && (!Array.isArray(value) || new Set(value).size !== value.length
      || value.some(id => typeof id !== "string" || entry.options && !entry.options.some(option => option.value === id)))) fail();
    if (entry.key === root.STConfig.aiChatNickname.id && !root.STConfig.aiChatNickname.isValid(value)) fail();
  }

  function featureAccess(entry, { features, membership, thirdParty }, proposed = features) {
    if (!entry.feature) return "";
    const visited = new Set();
    function check(id) {
      const item = catalog().featureById(id);
      if (visited.has(id)) return "";
      if (!item) return "设置项已移除";
      if (item.disabled === true || !root.STSettingsMembership.canUse(item, membership))
        return root.STSettingsMembership.lockText(item, membership);
      if (item.visibleInLibraryNameMode && root.STConfig.effectiveLibraryNameMode(proposed, membership) !== item.visibleInLibraryNameMode)
        return "当前库自定义名称方案下不可修改";
      visited.add(id);
      const deps = catalog().dependency(item);
      const usable = dep => dep === "third-party-services" ? thirdParty.enabled === true : proposed[dep] !== false && !check(dep);
      const result = deps.mode === "any" ? deps.ids.some(usable) : deps.ids.every(usable);
      visited.delete(id);
      if (!result) return "请先启用相关设置：" + deps.ids.map(dep => catalog().featureById(dep)?.name ?? dep).join("、");
      return "";
    }
    return check(entry.feature);
  }

  function checkOption(entry, value, membership) {
    const option = catalog().featureById(entry.feature).options?.find(item => item.value === value);
    if (option && !root.STSettingsMembership.canUse(option, membership))
      throw locked(root.STSettingsMembership.lockText(option, membership));
  }

  async function accessState() {
    const [features, membership, thirdParty] = await Promise.all([
      store().getAll(strict), member(), store().getThirdPartyServices(strict),
    ]);
    return { features, membership, thirdParty };
  }

  async function getTheme() {
    const { key, defaultId, choices } = root.STTheme.settings;
    const data = await root.STSettingsBus.rawGet([key], strict);
    return Object.hasOwn(choices, data[key]) ? data[key] : defaultId;
  }

  async function saveTheme(value, diagnostics) {
    const { key, choices } = root.STTheme.settings;
    if (!Object.hasOwn(choices, value)) throw invalid("主题不可用");
    await diagnostics.beforeCloudWrite?.();
    return root.STSettingsBus.rawSet({ [key]: value }, { owner: "settings:storage", reason: "settings-theme", operationId: diagnostics.operationId });
  }

  const reads = {
    feature: () => store().getAll(strict),
    chat: () => store().getAll(strict),
    "ai-flags": () => store().getAiFlags(),
    search: () => store().getSearchSuggestions(strict),
    translate: () => store().getTranslate(),
    review: () => store().getReviewFilter(),
    "third-party": () => store().getThirdPartyServices(strict),
    "steam-key": async () => ({ steamWebApiKey: await store().getSteamWebApiKey() }),
    general: async () => {
      const [theme, locale, { hours }] = await Promise.all([getTheme(), store().getUiLocale(strict), store().getUpdateCheck()]);
      return { theme, locale, updateHours: hours };
    },
    diagnostics: async () => ({ enabled: (await root.STBackgroundDebug.initialize()).enabled }),
    task: async entry => (await store().getWorkflow()).bindings[entry.scene],
  };

  const writes = {
    feature: (patch, diagnostics) => store().setAll(patch, diagnostics),
    chat: (patch, diagnostics) => store().setChatPreferences(patch, diagnostics),
    "ai-flags": (patch, diagnostics) => store().setAiPreferences(patch, diagnostics),
    search: (patch, diagnostics) => store().setSearchSuggestions(patch, { ...diagnostics, partial: true }),
    translate: (patch, diagnostics) => store().setTranslate(patch, { ...diagnostics, returnValues: true }),
    review: (patch, diagnostics) => store().setReviewFilter(patch, diagnostics),
    "third-party": (patch, diagnostics) => store().setThirdPartyServices(null, {
      ...diagnostics, partialServices: patch, preserveItadKey: !Object.hasOwn(patch.isthereanydeal ?? {}, "key"),
    }),
    "steam-key": (patch, diagnostics) => store().setSteamWebApiKey(patch.steamWebApiKey, diagnostics),
    general: async (patch, diagnostics) => {
      if (Object.hasOwn(patch, "theme")) return saveTheme(patch.theme, diagnostics);
      if (Object.hasOwn(patch, "locale")) return store().setUiLocale(patch.locale, diagnostics);
      return store().setUpdateCheck({ hours: patch.updateHours }, diagnostics);
    },
    diagnostics: async (patch, diagnostics) => {
      await diagnostics.beforeCloudWrite?.();
      return root.STBackgroundDebug.setEnabled(patch.enabled, diagnostics.operationId);
    },
    task: (patch, diagnostics, _previous, entry) => store().setTaskBinding(entry.scene, patch, diagnostics),
  };

  function stateKey(entry) {
    if (entry.group === "task") return "task:" + entry.scene;
    if (entry.group === "general") return "general:" + entry.key;
    return entry.group;
  }

  async function load(entry, cache = new Map()) {
    const key = stateKey(entry);
    if (!cache.has(key)) cache.set(key, reads[entry.group](entry));
    return cache.get(key);
  }

  async function bindingOptions(type) {
    if (type === "model") {
      const { services } = await store().getAi();
      return services.filter(item => item.enabled).map(item => ({ value: item.id, label: item.displayName || item.name, model: item.model }));
    }
    const { prompts } = await store().getWorkflow();
    return prompts.filter(item => item.enabled).map(item => ({ value: item.id, label: item.name }));
  }

  function restriction(entry, state) {
    if (entry.showWhen && !entry.showWhen.values.includes(state[entry.showWhen.key])) return "请先选择适用的上级选项";
    if (entry.aiOnly && state.service !== "steam-buff.ai" || entry.aiHidden && state.service === "steam-buff.ai")
      return "当前翻译服务下不可修改";
    return "";
  }

  function publicValue(entry, value) {
    return entry.type === "password" ? { configured: typeof value === "string" && value.length > 0 } : value;
  }

  async function prepareCredentialTest(change, signal) {
    const { entry, credential } = change;
    const stored = readPath(await load(entry), entry.key);
    const replace = credential === "replace";
    if (!replace && !stored) throw invalid(label(entry) + "尚未填写");
    const testKind = entry.credentialTest;
    if (!testKind) throw invalid("该密钥没有连接测试入口");
    const execute = async ({ secret }, diagnostics) => {
      await diagnostics.beforeCloudWrite();
      const key = replace ? secret.trim() : stored;
      if (!key) throw invalid(label(entry) + "尚未填写");
      if (!replace && !same(stored, readPath(await load(entry), entry.key))) throw changed();
      if (testKind === "steam") await root.STBackgroundSteamRead.testKey(key, signal);
      else {
        const test = root.STSettingsCredentialTests.itad;
        await root.STNetworkRequest.run(test.timeoutMs, async requestSignal => {
          const response = await fetch(test.url(), { method: "GET", headers: test.headers(key),
            credentials: "omit", redirect: "error", signal: requestSignal });
          if (!response.ok) throw Object.assign(new Error("ITAD 连接测试失败（HTTP " + response.status + "）"), { status: response.status });
          test.parse(await response.text());
        }, signal);
      }
      return { status: "completed" };
    };
    return { rows: [{ id: entry.id, label: label(entry), action: "test", before: publicValue(entry, stored),
      after: replace ? credentialSource(change) : undefined }],
      inputs: replace ? [credentialInput(change, "secret", { id: entry.id })] : [], confirm: change.secret === undefined, execute };
  }

  async function describe(entry, cache) {
    const state = await load(entry, cache);
    let issue = restriction(entry, state);
    if (entry.feature) {
      if (!cache.has("access")) cache.set("access", accessState());
      issue ||= featureAccess(entry, await cache.get("access"));
    }
    const options = entry.type === "model" || entry.type === "prompt" ? await bindingOptions(entry.type) : entry.options;
    return { value: publicValue(entry, readPath(state, entry.key)), ...(options && { options }),
      ...(issue && { unavailable: issue }) };
  }

  /** 只保存已明确选择的字段，并在原保存边界再次校验审批时的旧值。 */
  async function prepare(changes) {
    const cache = new Map(), groups = new Map();
    const checkAccess = changes.some(({ entry }) => entry.feature);
    const access = checkAccess ? await accessState() : null;
    const proposed = { ...access?.features, ...Object.fromEntries(
      changes.filter(({ entry }) => entry.feature).map(({ entry, value }) => [entry.feature, value])) };
    for (const change of changes) {
      const { entry, action, value } = change;
      if (entry.type !== "password" && action !== "set" || entry.type === "password" && !["set", "clear"].includes(action))
        throw invalid(label(entry) + "不支持该操作");
      if (entry.feature) {
        const issue = featureAccess(entry, access, proposed);
        if (issue) throw locked(label(entry) + " · " + issue);
        checkOption(entry, value, access.membership);
      }
      if (entry.type !== "password") assertValue(entry, value);
      const key = stateKey(entry);
      const previous = await load(entry, cache);
      if (!previous) throw locked(label(entry) + "的设置尚不可用");
      if (!groups.has(key)) groups.set(key, { entry, previous, changes: [] });
      groups.get(key).changes.push(change);
    }
    const result = [];
    for (const group of groups.values()) {
      const { changes: rows, entry, previous } = group;
      const next = { ...previous, ...Object.fromEntries(rows.map(item => [item.entry.key, item.value])) };
      for (const { entry } of rows) {
        const issue = restriction(entry, next);
        if (issue) throw locked(label(entry) + " · " + issue);
      }
      const extra = entry.group === "translate" && next.service === "steam-buff.ai" && previous.select === true
        ? [{ id: "translate.select", label: tr("settings_field_translate_select_label", "显示原生语言选择框"), before: true, after: false }] : [];
      result.push({
        rows: [...rows.map(change => ({
          id: change.entry.id, label: label(change.entry), before: publicValue(change.entry, readPath(previous, change.entry.key)),
          after: change.entry.type === "password" ? change.action === "clear"
            ? tr("common_clear", "清除") : credentialSource(change) : change.value,
          ...(change.entry.restart && { note: tr("settings.libraryNameMode.restartConfirmEmphasis", "需要手动重启 Steam") }),
          ...(change.entry.group === "ai-flags" && change.entry.key === "enabled" && change.value === false
            && { note: tr("ai_systemTool_disableAiImpact", "依赖 AI 服务的活动自动化任务会过期") }),
        })), ...extra],
        inputs: rows.filter(item => item.entry.type === "password" && item.action === "set")
          .map(item => credentialInput(item, item.entry.id, { id: item.entry.id })),
        confirm: rows.some(item => item.action === "clear" || item.entry.restart || item.entry.group === "diagnostics"
          || item.entry.id === "ai" && item.value === false || item.entry.id === "cart-remove-all-confirm" && item.value === false),
        async execute(locals, diagnostics) {
          const current = await load(entry);
          const patch = {}, expected = {};
          for (const { entry, action, value } of rows) {
            const before = readPath(previous, entry.key);
            const now = readPath(current, entry.key);
            const target = entry.type === "password" ? action === "clear" ? "" : locals[entry.id] : value;
            if (same(now, target)) continue;
            if (!same(now, before)) throw changed();
            expected[entry.key] = before;
            patchPath(patch, entry.key, target);
          }
          if (rows.some(({ entry }) => entry.feature)) {
            const live = await accessState();
            const values = entry.group === "feature" ? { ...live.features, ...patch } : live.features;
            for (const { entry, value } of rows) {
              if (!entry.feature) continue;
              const issue = featureAccess(entry, live, values);
              if (issue) throw locked(label(entry) + " · " + issue);
              checkOption(entry, value, live.membership);
            }
          }
          if (!Object.keys(patch).length) return { status: "unchanged" };
          const saved = await writes[entry.group](patch, { ...diagnostics, expected }, current, entry);
          if (saved === false || saved == null) throw new Error("设置保存结果未确认");
          const actual = await load(entry);
          const warning = saved.warning ?? saved.jobUpdateError;
          return { perField: Object.fromEntries([...rows.map(({ entry }) => entry), ...extra.map(entry => ({ ...entry, key: "select" }))]
            .map(item => {
              const wrote = Object.hasOwn(expected, item.key) || !same(readPath(current, item.key), readPath(actual, item.key));
              return [item.id, { status: !wrote ? "unchanged" : warning ? "partial" : item.restart ? "restart-required" : "saved",
                value: publicValue(item, readPath(actual, item.key)), ...(wrote && warning && { reason: warning }) }];
            })) };
        },
      });
    }
    return result;
  }

  root.STBackgroundSettingsValues = Object.freeze({
    same, invalid, changed, locked, object, label, describe, prepare, prepareCredentialTest, credentialInput, credentialSource,
  });
})(globalThis);
