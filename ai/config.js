/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : AI 服务配置与读取
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const api = globalThis.STAI = globalThis.STAI || {};
  // 翻译启动和设置页都会加载本文件，ready 早退用于保留依赖顺序并避免重复初始化。
  if (api.ready) {
    return;
  }

  const PREFIX = "st.settings.ai.";
  const CHAT_PATH = "chat/completions";
  const QWEN_WORKSPACE = /^[a-z0-9-]+\.(?:cn-beijing|ap-southeast-1|cn-hongkong|ap-northeast-1|eu-central-1)\.maas\.aliyuncs\.com$/;
  const CONCURRENCY_MIN = 1;
  const CONCURRENCY_MAX = 10;
  const DEFAULTS = Object.freeze({
    enabled: false,
    protocol: "chat-completions",
    host: "https://open.bigmodel.cn/api/paas/v4/chat/completions/",
    model: "GLM-4-Flash",
    key: "",
    keyMode: "bearer",
    keyName: "",
    temperature: "",
    aiConcurrency: 10,
  });

  const FIELDS = Object.freeze([
    {
      type: "checkbox",
      key: "enabled",
      label: "AI模块",
    },
    {
      type: "text",
      key: "host",
      label: "AI 网关地址",
      placeholder: DEFAULTS.host,
    },
    {
      type: "text",
      key: "model",
      label: "模型",
      placeholder: DEFAULTS.model,
    },
    {
      type: "select",
      key: "keyMode",
      label: "密钥方式",
      options: Object.freeze([
        { value: "none", label: "不传递" },
        { value: "bearer", label: "Authorization Bearer" },
        { value: "header", label: "自定义请求头" },
        { value: "param", label: "表单参数" },
      ]),
    },
    {
      type: "password",
      key: "key",
      label: "访问密钥",
      placeholder: "sk-...",
    },
    {
      type: "text",
      key: "keyName",
      label: "密钥字段名",
      placeholder: "x-api-key / key",
    },
    {
      type: "text",
      key: "temperature",
      label: "温度",
      placeholder: "0.2",
    },
    {
      type: "number",
      key: "aiConcurrency",
      label: "AI 并发上限",
      min: CONCURRENCY_MIN,
      max: CONCURRENCY_MAX,
      step: 1,
    },
  ]);

  function storageKey(id) {
    return `${PREFIX}${id}`;
  }

  function defaults() {
    return { ...DEFAULTS };
  }

  function fields() {
    return FIELDS;
  }

  function str(value) {
    return String(value ?? "").trim();
  }

  function bool(value) {
    return value === true || value === "true";
  }

  function int(value, def, min, max) {
    const num = Number.parseInt(value, 10);
    if (!Number.isFinite(num)) {
      return def;
    }
    return Math.min(max, Math.max(min, num));
  }

  function concurrency(values = {}) {
    return int(values?.aiConcurrency, DEFAULTS.aiConcurrency, CONCURRENCY_MIN, CONCURRENCY_MAX);
  }

  function normalizeHost(value) {
    const host = str(value);
    if (!host) {
      return "";
    }
    return host.endsWith("/") ? host : `${host}/`;
  }

  function endpoint(conf) {
    const raw = str(conf?.host);
    if (!raw) {
      return "";
    }
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
      throw new TypeError("AI 网关需要不含登录信息的 HTTP/HTTPS 地址");
    url.pathname = url.pathname.replace(/\/+$/, "");
    if (!/\/chat\/completions$/i.test(url.pathname))
      url.pathname = `${url.pathname}/${CHAT_PATH}`.replace(/\/{2,}/g, "/");
    return url.toString();
  }

  /** 固定站点包括清单中显式授权的子域通配符，精确授权不能覆盖其兄弟域名 */
  function fixedHostPermission(pattern, fixed) {
    return fixed.some(entry => {
      if (entry === pattern) return true;
      const parts = entry.split("://*.");
      if (parts.length !== 2 || !pattern.startsWith(parts[0] + "://")) return false;
      const host = pattern.slice(parts[0].length + 3);
      return host === parts[1] || host.endsWith("." + parts[1]);
    });
  }

  function hostPermissionPattern(value) {
    const raw = typeof value === "object" && value !== null ? value.host : value;
    try {
      const url = new URL(str(raw));
      if ((url.protocol !== "http:" && url.protocol !== "https:") || !url.hostname || url.hostname.includes("*")) {
        return "";
      }
      return `${url.protocol}//${url.hostname}/*`;
    } catch {
      return "";
    }
  }

  function temp(value) {
    if (value == null || (typeof value === "string" && !value.trim())) return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  }

  function normalizeCustomHeaders(value, { keyMode, keyName }) {
    if (value === undefined) return undefined;
    if (!Array.isArray(value) || value.length > 32) throw new TypeError("AI 自定义请求头格式无效");
    const auth = keyMode === "bearer" ? "authorization" : keyMode === "header" ? (keyName || "x-api-key").toLowerCase() : "";
    const names = new Set(["accept", "content-type", "content-length", "cookie", "host", "origin", "referer", auth]);
    const headers = value.map(header => {
      const name = typeof header?.name === "string" ? header.name.trim() : "";
      const lower = name.toLowerCase();
      const content = header?.value;
      if (!/^[!#$%&'*+.^_`|~0-9a-z-]{1,128}$/i.test(name) || names.has(lower) ||
          /^(?:proxy-|sec-)/i.test(name) || typeof content !== "string" || content.length > 4096 || /[^\x20-\x7e\x80-\xff]/.test(content))
        throw new TypeError("AI 自定义请求头无效、重复或与密钥方式冲突");
      names.add(lower);
      return { name, value: content.trim() };
    });
    return headers.length ? headers : undefined;
  }

  function normalize(values) {
    const src = values && typeof values === "object" ? values : {};
    const protocol = str(src.protocol) || DEFAULTS.protocol;
    if (protocol !== DEFAULTS.protocol) throw new TypeError("AI API 格式无效");
    const keyMode = str(src.keyMode) || DEFAULTS.keyMode;
    const keyName = str(src.keyName);
    const headers = normalizeCustomHeaders(src.headers, { keyMode, keyName });
    return {
      enabled: bool(src.enabled),
      protocol,
      host: normalizeHost(src.host),
      model: str(src.model),
      key: str(src.key),
      keyMode,
      keyName,
      ...(headers && { headers }),
      temperature: str(src.temperature),
      aiConcurrency: concurrency(src),
    };
  }

  const SERVICES_KEY = storageKey("services.v1");
  const ONBOARDING_CONNECTION_KEY = "st.onboarding.aiConnection";
  const DEFAULT_SERVICE_ID = "AI-0";
  const SERVICE_FIELDS = FIELDS.filter((field) => !["enabled", "aiConcurrency"].includes(field.key));
  const TRANSLATION_SERVICE = "steam-buff.ai";
  const TRANSLATION = Object.freeze({
    page: { method: "service", service: "pageAiService", prompt: "pageAiPrompt", webPrompt: "pageWebAiPrompt" },
    selection: { method: "selectionService", service: "selectionAiService", prompt: "selectionAiPrompt", webPrompt: "selectionWebAiPrompt" },
    news: { method: "newsPopupService", service: "newsPopupAiService", prompt: "newsPopupAiPrompt" },
  });
  const MANUAL_TASKS = Object.freeze({
    "game-name": "手动游戏改名",
    achievement: "手动成就翻译",
    "achievement-group": "成就分组翻译",
  });
  const PRESET_PROMPTS = Object.freeze({
    "game-name": "P-1",
    "auto-name": "P-2",
    achievement: "P-3",
    "auto-achievement": "P-4",
    "achievement-group": "P-5",
    collection: "P-6",
    chat: "P-7",
    "steam-news": "P-8",
    "steam-content": "P-9",
    "web-translate": "P-10",
  });

  const isServiceId = (id) => typeof id === "string" && /^AI-(?:0|[1-9][0-9]{0,19})$/.test(id);
  const isPromptId = (id) => typeof id === "string" && /^P-[1-9][0-9]{0,19}$/.test(id);
  const CHAT_ENTRY_FEATURES = Object.freeze(["ai-chat-web", "ai-chat-main", "ai-chat-friends"]);

  const connectionOrigin = host => URL.canParse(host) ? new URL(host).origin : "";

  function requiresConnectionTest(connection) {
    return !connection?.host || !connection.models.some(row => row.model);
  }

  function validateConnection({ host, model }) {
    if (!host?.trim() || !model?.trim()) throw new TypeError(globalThis.STI18n?.text(
      "settings.ai.gatewayRequired", "请填写 AI 网关地址和模型") ?? "请填写 AI 网关地址和模型");
    endpoint({ host });
  }

  function normalizeDefaultModelId(registry) {
    if (registry.defaultModelId === DEFAULT_SERVICE_ID) return registry;
    const previous = registry.connections.find(row => row.models.some(model => model.id === DEFAULT_SERVICE_ID));
    if (previous) previous.models = previous.models.flatMap(model => model.id !== DEFAULT_SERVICE_ID
      ? [model] : model.model ? [{ ...model, id: "AI-" + newNumber() }] : []);
    return registry;
  }

  /** 随机编号避免按现有最大值编号时复用已删除的引用。低位编号保留给预置方案 */
  function newNumber() {
    return 100n + crypto.getRandomValues(new BigUint64Array(1))[0];
  }

  function connectionFields(conf) {
    return { protocol: conf.protocol, ...Object.fromEntries(SERVICE_FIELDS.map(({ key }) => [key, conf[key]])),
      ...(conf.headers && { headers: conf.headers }) };
  }

  function defaultService() {
    return {
      ...connectionFields(normalize({})),
      id: DEFAULT_SERVICE_ID,
      name: "默认 AI 服务",
      enabled: true,
      revision: "unconfigured",
    };
  }

  function modelOptions(item) {
    const { displayName, contextWindow, maxOutputTokens, inputTypes } = item;
    if ((displayName !== undefined && (typeof displayName !== "string" || displayName.length > 200)) ||
        (contextWindow !== undefined && !positiveBudget(contextWindow)) ||
        (maxOutputTokens !== undefined && !positiveBudget(maxOutputTokens)) ||
        (contextWindow !== undefined && maxOutputTokens > contextWindow) ||
        (inputTypes !== undefined && (!Array.isArray(inputTypes) || !inputTypes.length ||
          inputTypes.length !== new Set(inputTypes).size || inputTypes.some(type => !["text", "image"].includes(type)))))
      throw new TypeError("AI 模型名称、Token 上限或输入类型无效");
    return {
      ...(displayName?.trim() && { displayName: displayName.trim() }),
      ...(contextWindow !== undefined && { contextWindow }),
      ...(maxOutputTokens !== undefined && { maxOutputTokens }),
      ...(inputTypes !== undefined && { inputTypes: [...inputTypes] }),
    };
  }

  function connectedModels(registry) {
    if (!registry.connections) return registry.services;
    return registry.connections.flatMap(({ models, ...connection }) => models.map(model => ({
      ...connection, ...model, enabled: connection.enabled && model.enabled,
    })));
  }

  /** 聊天列表和诊断摘要共用的本地入选条件。空数组表示模型可选 */
  function chatModelIssues(registry, connection, model) {
    const issues = [];
    if (!registry.enabled) issues.push("module-disabled");
    if (!connection.enabled) issues.push("connection-disabled");
    if (!model.enabled) issues.push("model-disabled");
    if (!connection.host) issues.push("missing-host");
    if (!model.model) issues.push("missing-model");
    return issues;
  }

  function normalizeGroupedServices(source) {
    if (source.schemaVersion !== 2 || !Array.isArray(source.connections) ||
        !Number.isSafeInteger(source.revision) || source.revision < 0 || !isServiceId(source.defaultModelId))
      throw new TypeError("AI 连接列表无效");
    const connectionIds = new Set(), modelIds = new Set();
    let availableDefault = false;
    const connections = source.connections.map(item => {
      if (!item || !isServiceId(item.id) || connectionIds.has(item.id) ||
          typeof item.name !== "string" || !item.name.trim() || item.name.length > 200 ||
          typeof item.enabled !== "boolean" || !Array.isArray(item.models) ||
          ["protocol", "provider", "host", "key", "keyMode", "keyName"].some(key => item[key] !== undefined && typeof item[key] !== "string"))
        throw new TypeError("AI 连接记录无效或编号重复");
      connectionIds.add(item.id);
      const { model: ignoredModel, temperature: ignoredTemperature, ...connection } = connectionFields(normalize(item));
      const provider = typeof item.provider === "string" && item.provider ? { provider: item.provider } : {};
      const apiIds = new Set();
      const models = item.models.map(row => {
        if (!row || !isServiceId(row.id) || modelIds.has(row.id) ||
            row.id === DEFAULT_SERVICE_ID && source.defaultModelId !== DEFAULT_SERVICE_ID ||
            typeof row.enabled !== "boolean" || typeof row.revision !== "string" || !row.revision ||
            typeof row.model !== "string" || row.temperature !== undefined && typeof row.temperature !== "string")
          throw new TypeError("AI 模型记录无效或编号重复");
        const model = str(row.model);
        if ((!model && row.id !== DEFAULT_SERVICE_ID) || apiIds.has(model))
          throw new TypeError("同一连接的模型 ID 必须填写且不能重复");
        modelIds.add(row.id);
        apiIds.add(model);
        if (row.id === source.defaultModelId) availableDefault = item.enabled && row.enabled;
        const directoryModel = normalizeDirectoryModel(row, { ...connection, model });
        const customReasoning = row.customReasoning === undefined ? undefined : normalizeCustomReasoning(row.customReasoning);
        return { id: row.id, model, enabled: row.enabled, revision: row.revision, temperature: str(row.temperature),
          ...modelOptions(row), ...(directoryModel && { directoryModel }), ...(customReasoning && { customReasoning }) };
      });
      return { id: item.id, name: item.name.trim(), enabled: item.enabled, ...connection, ...provider, models };
    });
    if (!availableDefault) throw new TypeError("默认 AI 服务必须存在且启用");
    return {
      schemaVersion: 2, enabled: bool(source.enabled), aiConcurrency: concurrency(source),
      revision: source.revision, defaultModelId: source.defaultModelId, connections,
    };
  }

  /** 保留各功能原有的服务编号。AI-0 始终解析到明确选定的默认模型。 */
  function normalizeServices(source = { revision: 0, services: [defaultService()] }) {
    if (source && (Object.hasOwn(source, "schemaVersion") || Object.hasOwn(source, "connections"))) {
      const registry = normalizeGroupedServices(source);
      const models = connectedModels(registry);
      const selected = models.find(item => item.id === registry.defaultModelId);
      return { ...registry, services: [{ ...selected, id: DEFAULT_SERVICE_ID },
        ...models.filter(item => item.id !== DEFAULT_SERVICE_ID)] };
    }
    if (
      !source || !Array.isArray(source.services) || !Number.isSafeInteger(source.revision) ||
      source.revision < 0 || Object.hasOwn(source, "defaultId")
    ) throw new TypeError("AI 服务列表无效");
    const ids = new Set();
    const services = source.services.map((item) => {
      if (
        !item || !isServiceId(item.id) ||
        ids.has(item.id) || typeof item.name !== "string" || !item.name.trim() || item.name.length > 200 ||
        typeof item.enabled !== "boolean" || typeof item.revision !== "string" || !item.revision
      ) throw new TypeError("AI 服务记录无效或 ID 重复");
      ids.add(item.id);
      const connection = connectionFields(normalize(item));
      const directoryModel = normalizeDirectoryModel(item, connection);
      const customReasoning = item.customReasoning === undefined ? undefined : normalizeCustomReasoning(item.customReasoning);
      if (customReasoning && item.provider !== "custom") throw invalidReasoning();
      return {
        id: item.id, name: item.name.trim(), enabled: item.enabled, revision: item.revision,
        ...connection,
        ...modelOptions(item),
        ...(typeof item.provider === "string" && item.provider ? { provider: item.provider } : {}),
        ...(directoryModel && { directoryModel }),
        ...(customReasoning && { customReasoning }),
      };
    });
    const fixed = services.find((item) => item.id === DEFAULT_SERVICE_ID);
    if (!fixed?.enabled) throw new TypeError("默认 AI 服务必须存在且启用");
    return {
      enabled: bool(source.enabled),
      aiConcurrency: concurrency(source),
      revision: source.revision,
      services: [fixed, ...services.filter((item) => item !== fixed)],
    };
  }

  /** 存储及备份只保存连接和模型，运行时的平铺视图按需生成。 */
  function serviceSettings(source) {
    if (source?.schemaVersion !== undefined || source?.connections !== undefined)
      return normalizeGroupedServices(source);
    const { services, ...flags } = normalizeServices(source);
    const connections = services.map(({ id, name, enabled, revision, model, temperature, directoryModel,
      customReasoning, displayName, contextWindow, maxOutputTokens, inputTypes, provider, ...connection }) => ({
      ...connection, id, name, enabled, ...(provider && { provider }),
      models: [{ id, model, enabled: true, revision, temperature,
        ...modelOptions({ displayName, contextWindow, maxOutputTokens, inputTypes }),
        ...(directoryModel && { directoryModel }), ...(customReasoning && { customReasoning }) }],
    }));
    return { ...flags, schemaVersion: 2, defaultModelId: DEFAULT_SERVICE_ID, connections };
  }

  const CONCURRENCY_KEY = storageKey("aiConcurrency");
  const LEGACY_CONCURRENCY_KEY = "st.settings.translate.aiConcurrency";
  const FLAG_KEYS = Object.freeze([storageKey("enabled"), CONCURRENCY_KEY, LEGACY_CONCURRENCY_KEY]);
  const SETTINGS_KEYS = Object.freeze([SERVICES_KEY, ONBOARDING_CONNECTION_KEY, ...FLAG_KEYS]);

  // 冻结 2.2.2 的单连接字段和缺省值，供本机升级与旧快照转换共用
  const V222_CONNECTION = Object.freeze({
    host: "https://open.bigmodel.cn/api/paas/v4/chat/completions/",
    model: "GLM-4-Flash",
    key: "",
    keyMode: "bearer",
    keyName: "",
    temperature: "",
  });
  const V222_CONNECTION_FIELDS = Object.freeze(Object.keys(V222_CONNECTION));
  const V222_FIELDS = new Set(["enabled", "aiConcurrency", ...V222_CONNECTION_FIELDS]);

  /** 将 2.2.2 单连接转为固定服务。快照必须包含完整的旧字段，本机允许部分字段未保存 */
  function migrateV222Service(source, { snapshot = false } = {}) {
    if (!source || typeof source !== "object" || Array.isArray(source)) return undefined;
    const keys = Object.keys(source);
    if (keys.some((key) => !V222_FIELDS.has(key)) || (snapshot && keys.length !== V222_FIELDS.size) ||
      !V222_CONNECTION_FIELDS.some((field) => Object.hasOwn(source, field))) return undefined;

    const { enabled, aiConcurrency } = source;
    const connection = { ...V222_CONNECTION, ...source, protocol: "chat-completions" };
    if (typeof enabled !== "boolean" || !Number.isInteger(aiConcurrency) ||
      V222_CONNECTION_FIELDS.some((field) => typeof connection[field] !== "string"))
      throw Object.assign(new TypeError("2.2.2 AI 连接配置无效"), { code: "AI_V222_INVALID_CONNECTION" });
    const service = {
      ...defaultService(),
      ...connectionFields(normalize(connection)),
      revision: "migrated-v2.2.2",
    };
    return normalizeServices({ enabled, aiConcurrency, revision: 1, services: [service] });
  }

  function flagsFromStorage(data) {
    return {
      enabled: data[storageKey("enabled")] === true,
      aiConcurrency: concurrency({ aiConcurrency: data[CONCURRENCY_KEY] ?? data[LEGACY_CONCURRENCY_KEY] }),
    };
  }

  function servicesFromStorage(data) {
    const shared = flagsFromStorage(data);
    if (Object.hasOwn(data, SERVICES_KEY)) {
      const stored = { ...data[SERVICES_KEY], ...shared };
      return normalizeServices(stored.schemaVersion === undefined ? serviceSettings(stored) : stored);
    }
    const pending = data[ONBOARDING_CONNECTION_KEY];
    if (pending == null) return { ...normalizeServices(), ...shared };
    if (pending.schemaVersion !== undefined) {
      if (pending.schemaVersion === 2 && pending.seedName === true) {
        const connections = pending.connections.map(connection => connection.models.some(model => model.id === pending.defaultModelId)
          ? { ...connection, name: defaultService().name } : connection);
        return normalizeServices({ ...pending, ...shared, connections });
      }
      return normalizeServices({ ...pending, ...shared });
    }
    return normalizeServices({ ...shared, revision: pending.revision,
      services: [{ ...defaultService(), ...pending.connection }] });
  }
  function findService(settings, id) {
    return settings.services.find((service) => service.id === id);
  }

  async function resolveService(settings, id, { preview = false } = {}) {
    if (!preview && !settings.enabled) throw Object.assign(new Error("AI 模块已停用"), { code: "AI_CONFIG_UNAVAILABLE" });
    const service = findService(settings, id);
    if (!service) {
      const selected = isServiceId(id);
      const i18n = globalThis.STI18n;
      let locale;
      try {
        locale = await globalThis.STSettings.storage.getUiLocale({ strict: true });
        await i18n.load(locale);
      } catch (cause) {
        throw new Error(`找不到指定的 AI 服务（${selected ? id : "未选择"}），读取提示语言失败：${cause.message}`, { cause });
      }
      const key = selected ? "workflow_missing_local_service" : "workflow_ui_select_an_ai_service_again";
      const message = i18n.forLocale(locale)(key, undefined, { id });
      throw Object.assign(new Error(message), { code: "AI_CONFIG_UNAVAILABLE" });
    }
    if (!preview && !service.enabled) throw Object.assign(new Error("AI 服务「" + service.name + "」已停用"), { code: "AI_CONFIG_UNAVAILABLE" });
    if (!service.model || !service.host) {
      if (service.id === DEFAULT_SERVICE_ID) throw Object.assign(new Error("请在设置中心的「AI 服务」中配置默认服务"), { code: "AI_CONFIG_UNAVAILABLE" });
      throw Object.assign(new Error("AI 服务「" + service.name + "」的连接配置不完整"), { code: "AI_CONFIG_UNAVAILABLE" });
    }
    return { ...service, enabled: true, aiConcurrency: settings.aiConcurrency };
  }

  function initialBinding(scene) {
    if (!Object.hasOwn(PRESET_PROMPTS, scene)) throw new TypeError("AI 默认绑定无效");
    return { serviceId: DEFAULT_SERVICE_ID, promptId: PRESET_PROMPTS[scene] };
  }

  function translationDefaults() {
    const result = {};
    for (const [surface, fields] of Object.entries(TRANSLATION)) {
      const binding = initialBinding(surface === "news" ? "steam-news" : "steam-content");
      result[fields.service] = binding.serviceId;
      result[fields.prompt] = binding.promptId;
      if (fields.webPrompt) result[fields.webPrompt] = initialBinding("web-translate").promptId;
    }
    return result;
  }

  function translationBinding(config, surface, scene) {
    if (!Object.hasOwn(TRANSLATION, surface)) throw new TypeError("AI 翻译入口无效");
    const fields = TRANSLATION[surface];
    const method = surface === "page" ? config.service : config[fields.method] || "follow";
    return {
      method: method === "follow" ? config.service : method,
      serviceId: config[fields.service],
      promptId: config[scene === "web-translate" ? fields.webPrompt : fields.prompt],
    };
  }

  function appendParams(conf) {
    const out = {};
    if (conf.model) {
      out.model = conf.model;
    }
    if (conf.temperature) {
      out.temperature = conf.temperature;
    }
    if (conf.key && conf.keyMode === "param") {
      out[conf.keyName || "key"] = conf.key;
    }
    return out;
  }

  function appendHeaders(conf) {
    const out = Object.fromEntries((conf.headers || []).map(({ name, value }) => [name, value]));
    if (!conf.key) return out;
    if (conf.keyMode === "bearer") {
      out.Authorization = `Bearer ${conf.key}`;
    } else if (conf.keyMode === "header") {
      out[conf.keyName || "x-api-key"] = conf.key;
    }
    return out;
  }

  function presetConnection(preset) {
    return {
      host: endpoint({ host: preset.base }),
      model: preset.models[0],
      keyMode: preset.keyMode || "bearer",
      keyName: preset.keyName || "",
    };
  }

  const EFFORT_LEVELS = Object.freeze(["minimal", "low", "medium", "high", "xhigh", "max", "ultra"]);
  const REASONING_CHOICES = new Set(["off", "on", ...EFFORT_LEVELS]);
  const known = (levels, defaultLevel, off = false) => ({ levels, defaultLevel, off });
  const offOn = (defaultLevel = "on") => known([], defaultLevel, true);
  const DEEPSEEK_EFFORT = known(["low", "high", "max"], "high", true);
  const LOW_HIGH_MAX = known(["low", "high", "max"], "max");
  const THINKING_MODELS = {
    deepseek: { "deepseek-flash": DEEPSEEK_EFFORT, "deepseek-v4-pro": DEEPSEEK_EFFORT },
    zhipu: { "glm-5.2": known(["high", "max"], "max", true), "glm-5.3": LOW_HIGH_MAX,
      "glm-5.3-flash": LOW_HIGH_MAX, "glm-5.3-flashx": LOW_HIGH_MAX },
    qwen: { "qwen-flash": offOn("off"), "qwen-plus": offOn("off"), "qwen3.8-max": known(["low", "medium", "xhigh"], "xhigh", true) },
    hunyuan: { "hy4": offOn(), "hy4-flash": offOn() },
    qianfan: { "ernie-light-dt-1.0": known(["low", "high", "max"], "max", true), "ernie-4.5-turbo-32k": false },
    mimo: { "mimo-v2.6-flash": offOn(), "mimo-v2.6-pro": offOn(), "mimo-v2.6-pro-ultraspeed": offOn() },
    kimi: { "kimi-k3.1-pro": LOW_HIGH_MAX, "kimi-k3": LOW_HIGH_MAX },
    minimax: { "MiniMax-M3.1-Flash": known(["low", "medium", "high", "xhigh", "max"], "max"), "MiniMax-M3": offOn() },
    doubao: { "doubao-seed-2-1-pro-260915": known(["low", "medium", "high"], "high", true) },
    openai: { "gpt-4o-mini": false, "gpt-5.2": known(["low", "medium", "high", "xhigh"], "off", true),
      "gpt-5.2-2025-12-11": known(["low", "medium", "high", "xhigh"], "off", true) },
    grok: { "grok-4.7": known(["low", "medium", "high", "xhigh"], "high") },
    gemini: { "gemini-4-hydrogen": known(["low", "medium", "high", "xhigh"], "high") },
  };

  function reasoningGateway(service) {
    const address = endpoint(service);
    if (!address) return "";
    const cfg = globalThis.STConfig;
    const preset = cfg.aiProviders.find(({ base }) => base && address === endpoint({ host: base }));
    if (preset) return preset.id;
    if (address === endpoint({ host: cfg.aiOpenRouterBase })) return "openrouter";
    const url = new URL(address);
    return url.protocol === "https:" && !url.port && !url.search && !url.hash &&
      url.pathname === "/compatible-mode/v1/chat/completions" &&
      (QWEN_WORKSPACE.test(url.hostname) || url.hostname === "dashscope-us.aliyuncs.com") ? "qwen" : "";
  }

  const CHAT_IMAGE_TYPES = Object.freeze(["image/png", "image/jpeg", "image/webp", "image/gif"]);
  const CHAT_IMAGE_COUNT = 4;
  const CHAT_IMAGE_BYTES = 8 * 1024 * 1024;

  function chatInputs(service) {
    const types = service.inputTypes || ["text"];
    const gateway = reasoningGateway(service);
    return {
      text: types.includes("text"),
      image: types.includes("image") && (["openai", "openrouter"].includes(gateway) ||
        gateway === "deepseek" && service.model === "deepseek-flash" || !gateway && service.provider === "custom"),
    };
  }

  /** 聊天窗口容量优先使用手填值，其次使用已保存的官方目录容量 */
  function chatContextWindow(service) {
    return service.contextWindow ?? service.directoryModel?.contextWindow;
  }

  function normalizeEffort(levels, defaultLevel, off) {
    if (!Array.isArray(levels) || levels.length > 16 || levels.some(level => typeof level !== "string" || !/^[a-z][a-z0-9_-]{0,31}$/.test(level)) ||
        (defaultLevel !== undefined && !levels.includes(defaultLevel) && !(off && defaultLevel === "none")))
      throw new TypeError("模型目录中的推理档位无效");
    return {
      levels: [...new Set(levels.filter(level => level !== "none"))],
      ...(defaultLevel !== undefined && { defaultLevel: defaultLevel === "none" ? "off" : defaultLevel }),
      ...(off || levels.includes("none") ? { off: true } : {}),
    };
  }

  function modelReasoning(row, gateway) {
    if (gateway === "deepseek" || gateway === "doubao") {
      const type = row.features?.thinking?.type;
      if (gateway === "doubao" && type === "disabled") return false;
      if (row.effort != null) return normalizeEffort(row.effort.supported_levels, row.effort.default_level);
      if (gateway === "doubao" && type === "enabled") return true;
    } else if (gateway === "grok" && row.capabilities?.reasoning_effort != null) {
      return normalizeEffort(row.capabilities.reasoning_effort, row.capabilities.default_reasoning_effort);
    } else if (gateway === "openrouter" && isRecord(row.reasoning)) {
      const { supported_efforts: reported, default_effort: effort, default_enabled: enabled, mandatory } = row.reasoning;
      const off = mandatory === false;
      const levels = reported === null ? EFFORT_LEVELS.filter(level => level !== "ultra")
        : reported === undefined ? (off ? ["on"] : []) : Array.isArray(reported)
          ? reported.filter(level => mandatory !== true || level !== "none").reverse() : reported;
      let defaultLevel;
      if (off && (enabled === false || effort === "none")) defaultLevel = "none";
      else if (Array.isArray(levels) && levels.includes(effort)) defaultLevel = effort;
      else if (enabled === true && levels[0] === "on") defaultLevel = "on";
      return normalizeEffort(levels, defaultLevel, off);
    } else if (gateway === "qwen" && Array.isArray(row.capabilities)) {
      return row.capabilities.includes("Reasoning");
    }
    return undefined;
  }

  /** 只保留当前网关契约中已识别的模型目录字段 */
  function modelDetails(rows, gateway, field) {
    return modelIds(rows, field).map((id, index) => {
      const row = rows[index];
      const name = typeof row.name === "string" && row.name.length <= 200 ? row.name.trim() : "";
      const reasoning = modelReasoning(row, gateway);
      const supportsTools = gateway === "openrouter" && Array.isArray(row.supported_parameters) &&
        row.supported_parameters.every(parameter => typeof parameter === "string")
        ? row.supported_parameters.includes("tools") : undefined;
      const budget = gateway === "deepseek" ? modelOptions({
        contextWindow: row.context_window, maxOutputTokens: row.max_output_tokens,
      }) : {};
      return { id, ...(name && name !== id && { name }), ...(reasoning !== undefined && { reasoning }),
        ...(supportsTools !== undefined && { supportsTools }), ...budget };
    });
  }

  function normalizeDirectoryModel(item, connection) {
    const entry = item.directoryModel;
    if (entry === undefined) return undefined;
    if (!entry || typeof entry !== "object" || entry.id !== connection.model || entry.endpoint !== endpoint(connection))
      throw invalidReasoning();
    const { id, name, reasoning } = entry;
    const result = { id, endpoint: entry.endpoint };
    const gateway = reasoningGateway(connection);
    if (gateway === "deepseek") Object.assign(result, modelOptions({
      contextWindow: entry.contextWindow, maxOutputTokens: entry.maxOutputTokens,
    }));
    if (gateway === "openrouter" && typeof entry.supportsTools === "boolean")
      result.supportsTools = entry.supportsTools;
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim() || name.length > 200) throw invalidReasoning();
      result.name = name;
    }
    if (typeof reasoning === "boolean") result.reasoning = reasoning;
    else if (reasoning !== undefined) {
      if (!reasoning || !Array.isArray(reasoning.levels) ||
          (reasoning.off !== undefined && typeof reasoning.off !== "boolean")) throw invalidReasoning();
      const level = reasoning.defaultLevel === "off" ? "none" : reasoning.defaultLevel;
      const levels = level === "none" ? [...reasoning.levels, "none"] : reasoning.levels;
      result.reasoning = normalizeEffort(levels, level, reasoning.off === true);
      const recommended = reasoning.recommendedLevel;
      if (recommended !== undefined) {
        if (!result.reasoning.levels.includes(recommended) && !(recommended === "off" && result.reasoning.off))
          throw invalidReasoning();
        result.reasoning.recommendedLevel = recommended;
      }
    }
    return result;
  }

  const invalidReasoning = (cause) => Object.assign(new TypeError("推理设置无效，请在 AI 服务中检查模型或档位配置", { cause }),
    { code: "CHAT_REASONING_INVALID" });
  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const objectKeys = (value, keys) => isRecord(value) && Object.keys(value).every(key => keys.includes(key));
  const positiveBudget = value => Number.isSafeInteger(value) && value > 0;

  function validReasoningPatch(body) {
    if (!objectKeys(body, ["reasoning_effort", "enable_thinking", "thinking_budget", "thinking", "reasoning"]) ||
        !Object.keys(body).length) return false;
    const effort = value => typeof value === "string" && /^[a-z][a-z0-9_-]{0,31}$/.test(value);
    if (Object.hasOwn(body, "reasoning_effort") && !effort(body.reasoning_effort)) return false;
    if (Object.hasOwn(body, "enable_thinking") && typeof body.enable_thinking !== "boolean") return false;
    if (Object.hasOwn(body, "thinking_budget") && !positiveBudget(body.thinking_budget)) return false;
    if (Object.hasOwn(body, "thinking") && (!objectKeys(body.thinking, ["type", "budget_tokens"]) ||
        !["enabled", "disabled", "auto", "adaptive"].includes(body.thinking.type) ||
        (Object.hasOwn(body.thinking, "budget_tokens") && !positiveBudget(body.thinking.budget_tokens)))) return false;
    return !Object.hasOwn(body, "reasoning") || (objectKeys(body.reasoning, ["effort", "enabled", "max_tokens"]) &&
      Object.keys(body.reasoning).length > 0 &&
      (!Object.hasOwn(body.reasoning, "effort") || effort(body.reasoning.effort)) &&
      (!Object.hasOwn(body.reasoning, "enabled") || typeof body.reasoning.enabled === "boolean") &&
      (!Object.hasOwn(body.reasoning, "max_tokens") || positiveBudget(body.reasoning.max_tokens)));
  }

  /** 自定义配置只提供已列出的推理字段，无法覆盖认证或对话请求 */
  function normalizeCustomReasoning(data) {
    if (!objectKeys(data, ["choices", "continuation"]) || !isRecord(data.choices) ||
        !Object.keys(data.choices).length ||
        Object.entries(data.choices).some(([key, body]) => !REASONING_CHOICES.has(key) || !validReasoningPatch(body)) ||
        (data.continuation !== undefined && data.continuation !== "reasoning_content")) throw invalidReasoning();
    return data;
  }

  function reasoningProfile(service) {
    const gateway = reasoningGateway(service);
    const builtin = THINKING_MODELS[gateway];
    const knownModel = builtin && Object.hasOwn(builtin, service.model) ? builtin[service.model] : undefined;
    const discovered = service.directoryModel?.reasoning;
    if (service.customReasoning) {
      const custom = normalizeCustomReasoning(service.customReasoning);
      return { gateway, custom, choices: ["off", "on", ...EFFORT_LEVELS].filter(choice => Object.hasOwn(custom.choices, choice)) };
    }
    if (discovered === false || (!discovered && knownModel === false)) return { gateway, unsupported: true };
    if (!isRecord(knownModel) && !isRecord(discovered)) return { gateway, supported: discovered === true };
    // 方舟部分档位是兼容别名，已核实型号只展示实际生效的档位
    const levels = isRecord(discovered)
      ? (gateway === "doubao" && knownModel ? discovered.levels.filter(level => knownModel.levels.includes(level)) : discovered.levels)
      : knownModel.levels;
    const off = Boolean(discovered?.off || knownModel?.off || gateway === "deepseek");
    const choices = [...(off ? ["off"] : []), ...(levels.length ? levels : knownModel?.levels.length === 0 ? ["on"] : [])];
    const defaultLevel = discovered?.defaultLevel ?? knownModel?.defaultLevel;
    return { gateway, choices, defaultLevel: choices.includes(defaultLevel) ? defaultLevel : undefined, supported: true };
  }

  /** 只向聊天窗公开可显示的能力，不公开连接、认证或自定义请求片段 */
  function describeReasoning(service) {
    const { choices = [], defaultLevel, supported, unsupported, gateway, custom } = reasoningProfile(service);
    // 恢复按钮使用目录报告的档位。省略请求参数时的界面默认仍可来自已知模型能力
    const { recommendedLevel, defaultLevel: apiDefaultLevel } = service.directoryModel?.reasoning ?? {};
    return { choices, defaultLevel, supported: supported === true, unsupported: unsupported === true,
      ...(!custom && choices.includes(recommendedLevel) && { recommendedLevel }),
      ...(!custom && choices.includes(apiDefaultLevel) && { apiDefaultLevel }),
      offWithToolsByDefault: gateway === "deepseek" && DEEPSEEK_PRESETS.has(service.model) };
  }

  const DEEPSEEK_PRESETS = new Set(["deepseek-flash", "deepseek-v4-pro"]);

  /** 固定本轮的请求参数及供应商要求的续答数据类型 */
  function chatReasoning(service, choice, hasTools) {
    const { gateway, choices = [], defaultLevel, supported, custom } = reasoningProfile(service);
    if (choice !== undefined && (!choices.includes(choice))) throw invalidReasoning();
    const off = choice === "off";
    let body;
    if (choice === undefined) {
      if (gateway === "deepseek" && DEEPSEEK_PRESETS.has(service.model) && hasTools) body = { thinking: { type: "disabled" } };
      if (gateway === "minimax" && service.model === "MiniMax-M3") body = { reasoning_split: true };
    } else if (custom) body = custom.choices[choice];
    else if (gateway === "deepseek" || gateway === "openai" || gateway === "grok" || gateway === "gemini" || gateway === "kimi") {
      body = { reasoning_effort: off ? "none" : choice };
    } else if (gateway === "qwen") {
      body = { enable_thinking: !off, ...(!off && choice !== "on" && { reasoning_effort: choice }) };
    } else if (gateway === "openrouter") {
      body = { reasoning: choice === "on" ? { enabled: true } : { effort: off ? "none" : choice } };
    } else {
      const type = off ? "disabled" : gateway === "minimax" ? "adaptive" : "enabled";
      body = {
        ...(gateway === "minimax" && { reasoning_split: true }),
        ...(choice === "on" || ["zhipu", "qianfan", "doubao"].includes(gateway) || off ? { thinking: { type } } : {}),
        ...(!off && choice !== "on" && { reasoning_effort: choice }),
      };
    }
    const active = !off && body?.thinking?.type !== "disabled" && (choice !== undefined || defaultLevel !== "off");
    const field = !active ? undefined : custom ? custom.continuation
      : gateway === "gemini" ? "signature"
      : gateway === "doubao" ? "encrypted_content"
      : gateway === "openrouter" ? "reasoning_details"
      : supported && ["deepseek", "qwen", "zhipu", "hunyuan", "qianfan", "mimo", "kimi", "minimax"].includes(gateway) ? "reasoning_content" : undefined;
    const retain = field !== undefined && ["deepseek", "qwen", "mimo", "kimi", "minimax", "doubao", "gemini", "openrouter"].includes(gateway);
    const requireToolContext = !custom && (field === "signature" ? supported
      : field === "reasoning_content" && ["deepseek", "mimo"].includes(gateway));
    const ignoreTemperature = active && (gateway === "mimo" || (choice !== undefined && ["deepseek", "openai"].includes(gateway)));
    if (service.keyMode === "param" && service.key &&
        ((body && Object.hasOwn(body, service.keyName || "key")) || (ignoreTemperature && service.keyName === "temperature"))) throw invalidReasoning();
    return { body, field, retain, requireToolContext, ignoreTemperature };
  }

  /**
   * 从同一网关构造只读模型目录请求，鉴权密钥仅放在请求头。
   * 自定义服务采用 OpenAI Models API 路径，供应商预设只使用其声明的官方入口。
   */
  function modelListRequest(values) {
    const conf = normalize(values);
    if (!conf.host) throw Object.assign(new Error("请填写 AI 网关地址"), { code: "AI_MODEL_HOST_REQUIRED" });
    let url;
    try {
      url = new URL(endpoint(conf));
    } catch (cause) {
      if (!(cause instanceof TypeError)) throw cause;
      throw Object.assign(new TypeError("AI 网关地址无效", { cause }), { code: "AI_MODEL_HOST_INVALID" });
    }
    const preset = globalThis.STConfig.aiProviders.find(row => row.id === values.provider);
    const unsupported = () => Object.assign(new Error("此网关的模型列表不可检测"), { code: "AI_MODELS_UNAVAILABLE" });
    if (url.search || url.hash) throw unsupported();
    if (preset?.id === "qwen") {
      const knownHost = QWEN_WORKSPACE.test(url.hostname) || url.hostname === "dashscope-us.aliyuncs.com";
      if (url.protocol !== "https:" || url.port || !knownHost ||
          url.pathname !== "/compatible-mode/v1/chat/completions")
        throw Object.assign(new Error("请填写百炼业务空间的 Chat Completions 地址"), { code: "AI_MODEL_WORKSPACE_REQUIRED" });
      if (conf.keyMode !== "bearer")
        throw Object.assign(new Error("千问模型检测需要使用 Authorization Bearer"), { code: "AI_MODEL_KEY_MODE_REQUIRED" });
      url.pathname = "/api/v1/models";
      url.searchParams.set("capabilities", "TG");
    } else if (preset && preset.id !== "custom") {
      if (!preset.list || url.href !== endpoint({ host: preset.base })) throw unsupported();
      url.pathname = preset.list;
    } else {
      url.pathname = url.pathname.slice(0, -CHAT_PATH.length) + "models";
    }
    if (conf.keyMode === "param") throw unsupported();
    if (["bearer", "header"].includes(conf.keyMode) && !conf.key)
      throw Object.assign(new Error("请填写访问密钥"), { code: "AI_MODEL_KEY_REQUIRED" });
    return { url: url.href, headers: { Accept: "application/json", ...appendHeaders(conf) },
      paged: preset?.id === "qwen", gateway: reasoningGateway(conf) };
  }

  const MODEL_LIST_ISSUES = Object.freeze({
    AI_MODELS_UNAVAILABLE: ["model", "settings.ai.modelsUnavailable", "此网关无法检测模型，请选择预设或手动输入。"],
    AI_MODEL_WORKSPACE_REQUIRED: ["host", "settings.ai.modelWorkspaceRequired", "请填写百炼业务空间的 API 地址后检测。"],
    AI_MODEL_HOST_REQUIRED: ["host", "settings.ai.modelHostRequired", "请填写 AI 网关地址。"],
    AI_MODEL_HOST_INVALID: ["host", "settings.ai.modelHostInvalid", "请输入有效的 HTTP 或 HTTPS 网关地址。"],
    AI_MODEL_KEY_REQUIRED: ["key", "settings.ai.modelKeyRequired", "请填写访问密钥。"],
    AI_MODEL_KEY_MODE_REQUIRED: ["keyMode", "settings.ai.modelKeyModeRequired", "千问模型检测需要使用 Authorization Bearer。"],
  });

  function modelListIssue(code) {
    return Object.hasOwn(MODEL_LIST_ISSUES, code) ? MODEL_LIST_ISSUES[code] : undefined;
  }

  /** 编辑器与向导共用目录请求，授权外观和生命周期由调用方提供 */
  async function detectModels({ host, key, keyMode, keyName, provider, headers }, authorize, { operationId, signal, details = false } = {}) {
    signal?.throwIfAborted();
    const connection = { host, key, keyMode, keyName, provider, headers };
    modelListRequest(connection);
    await authorize({ host, enabled: true });
    signal?.throwIfAborted();
    const response = await globalThis.STMessageBus.send({
      type: "AI_CHAT_COMPLETIONS", action: "list-models", ai: connection, operationId, timeoutMs: 15_000,
    }, { timeoutMs: 20_000, signal });
    if (response?.success !== true) throw Object.assign(new Error(response?.error), { code: response?.code });
    if (!Array.isArray(response.models) || response.models.some(model => typeof model !== "string" || !model.trim())) {
      throw new TypeError("检测模型回复无效");
    }
    if (!details) return response.models;
    if (!Array.isArray(response.modelDetails) || response.modelDetails.length !== response.models.length ||
        response.modelDetails.some((row, index) => row?.id !== response.models[index])) throw new TypeError("模型目录详情无效");
    return response.modelDetails;
  }

  function modelIds(rows, field = "id") {
    if (!Array.isArray(rows)) throw new TypeError("模型响应缺少列表");
    return rows.map(row => {
      const id = row?.[field];
      if (typeof id !== "string" || !id.trim()) throw new TypeError("模型列表包含无效的模型 ID");
      return id;
    });
  }

  function chatHeaders(conf) {
    return {
      "content-type": "application/json",
      ...appendHeaders(conf),
    };
  }

  function chatBody(conf, messages) {
    if (!conf.model || !Array.isArray(messages) || !messages.length) {
      return null;
    }
    const body = { model: conf.model, messages };
    const temperature = temp(conf.temperature);
    if (temperature !== null) {
      body.temperature = temperature;
    }
    if (conf.key && conf.keyMode === "param") {
      body[conf.keyName || "key"] = conf.key;
    }
    return body;
  }

  function requestConfig(values) {
    const conf = normalize(values);
    if (!conf.enabled || !conf.host) {
      return null;
    }
    return {
      hosts: [conf.host],
      appendParams: appendParams(conf),
      appendHeaders: appendHeaders(conf),
    };
  }

  function chatRequest(values, messages, templateBody) {
    const conf = normalize(values);
    const url = endpoint(conf);
    const body =
      templateBody === undefined ? chatBody(conf, messages) : validateBody(templateBody, conf.protocol);
    if (body && conf.key && conf.keyMode === "param") body[conf.keyName || "key"] = conf.key;
    if (!conf.enabled || !url || !body) {
      return null;
    }
    const limit = values.maxOutputTokens;
    if (limit !== undefined) {
      const gateway = reasoningGateway(conf);
      const limits = ["max_tokens", "max_completion_tokens"];
      if (!positiveBudget(limit) || conf.keyMode === "param" && conf.key && limits.includes(conf.keyName))
        throw Object.assign(new TypeError("最大输出 Token 设置无效或与密钥字段冲突"), { code: "CHAT_OUTPUT_LIMIT_INVALID" });
      const key = ["openai", "openrouter"].includes(gateway) || !gateway && Object.hasOwn(body, "max_completion_tokens")
        ? "max_completion_tokens" : "max_tokens";
      let max = limit;
      for (const field of limits) {
        if (body[field] != null) {
          if (!positiveBudget(body[field]))
            throw Object.assign(new TypeError("高级请求的最大输出 Token 必须是正整数"), { code: "CHAT_OUTPUT_LIMIT_INVALID" });
          max = Math.min(max, body[field]);
        }
        delete body[field];
      }
      body[key] = max;
    }
    return {
      url,
      headers: chatHeaders(conf),
      body,
      protocol: conf.protocol,
      ...(conf.headers && { rejectRedirect: true }),
    };
  }

  const TOOL_APP_ID_MAX = 0xffffffff;
  const isToolAppId = id => Number.isSafeInteger(id) && id > 0 && id <= TOOL_APP_ID_MAX;
  const PROVIDER_TOOL_IDS = Object.freeze({ game: "tool-1", players: "tool-2", prices: "tool-3", search: "tool-4",
    rename: "tool-5", collections: "tool-6", achievements: "tool-7", library: "tool-8", library_game: "tool-9", wishlist: "tool-10",
    custom_name: "tool-11", game_names: "tool-12", writable_collections: "tool-13", achievement_sources: "tool-14", wishlist_game: "tool-15",
    profile: "tool-16", friends: "tool-17", badges: "tool-18", licenses: "tool-19",
    friend_library: "tool-20", friend_achievements: "tool-21", game_batch: "tool-22", reviews: "tool-23", news: "tool-24",
    wishlist_change: "tool-25", cart_read: "tool-26", cart_change: "tool-27", free_eligibility: "tool-28", free_claim: "tool-29",
    checkout_preview: "tool-30", wallet_checkout: "tool-31", wallet_redeem: "tool-32", family_library: "tool-33", library_web: "tool-34" });
  const STORE_SEARCH_TOOL_ID = PROVIDER_TOOL_IDS.search;
  const WEB_SEARCH_TOOL_ID = "web_search";
  const WEB_SEARCH_COUNT = 6;
  const searchProvider = id => globalThis.STConfig.aiSearchProviders.find(provider => provider.id === id);
  const isSearchKey = value => typeof value === "string" && /^[!-~]{1,2048}$/.test(value);

  function searchSettingsState(value) {
    const provider = searchProvider(value?.provider)?.id;
    if (provider && isSearchKey(value.apiKey)) return { provider, invalid: false };
    return { provider: "", invalid: value != null };
  }

  function normalizeSearchSettings(value) {
    const { provider, invalid } = searchSettingsState(value);
    if (invalid)
      throw Object.assign(new TypeError("搜索服务的提供商或 API 密钥无效"), { code: "CHAT_SEARCH_CONFIG" });
    return provider ? { provider, apiKey: value.apiKey } : null;
  }
  const storeSearchProperties = () => globalThis.STWorkflowFields.storeSearchProperties;
  const idsProperty = { type: "array", minItems: 1, items: { type: "integer", minimum: 1, maximum: TOOL_APP_ID_MAX }, description: "Steam 游戏 AppID 列表，传整数。" };
  const pageProperty = { type: "integer", minimum: 0, description: "从 0 开始；翻页时使用上次返回的 nextStart。" };
  const steamIdProperty = { type: "string", pattern: "^[0-9]{17}$", description: "SteamID64 字符串，省略时使用当前登录账号。" };
  const friendIdProperty = { ...steamIdProperty, description: "目标好友的 SteamID64 字符串。只有昵称时，先查询 Steam 好友。" };
  const accountPageSize = { type: "integer", minimum: 1, maximum: 100 };
  const STEAM_QUERY_DEFAULTS = Object.freeze({
    accountPage: Object.freeze({ start: 0, limit: 25 }),
    reviews: Object.freeze({ reviewType: "all", language: "all", cursor: "*", limit: 20 }),
    news: Object.freeze({ limit: 10 }),
  });
  const accountPage = { start: { ...pageProperty, default: STEAM_QUERY_DEFAULTS.accountPage.start },
    limit: { ...accountPageSize, default: STEAM_QUERY_DEFAULTS.accountPage.limit } };
  const appIdProperty = { type: "integer", minimum: 1, maximum: TOOL_APP_ID_MAX };
  const nonemptyText = { type: "string", minLength: 1 };
  const changeList = (properties, required = Object.keys(properties)) => ({ type: "array", minItems: 1,
    items: { type: "object", additionalProperties: false, properties, required } });
  const nameFields = { appId: appIdProperty, name: nonemptyText };
  const nameChanges = changeList(nameFields);
  const collectionIds = { type: "array", minItems: 1, items: nonemptyText };
  const collectionChanges = changeList({ appId: appIdProperty,
    collectionIds });
  const achievementLanguage = { type: "string", pattern: "^[a-zA-Z][a-zA-Z0-9_-]{0,40}$" };
  const achievementFields = { id: nonemptyText, title: { type: "string" }, description: { type: "string" },
    revision: { type: "integer", minimum: 0, description: "Use the revision returned by the read operation for this achievement and language." },
    translatedTitle: nonemptyText, translatedDescription: { type: "string" } };
  const achievementChanges = changeList({ appId: appIdProperty, translations: changeList(achievementFields) });
  const ACCOUNT_TOOLS = Object.freeze(Object.fromEntries([
    ["rename", "修改游戏自定义排序名称", "修改 Steam 游戏排序位置。", { ...nameFields, changes: nameChanges }, ["changes"], true],
    ["collections", "批量添加到收藏分组", "把游戏加入指定的可写收藏分组。", {
      appIds: idsProperty, collection: nonemptyText, collectionName: nonemptyText, collectionIds, changes: collectionChanges,
    }, [], true],
    ["achievements", "批量游戏成就翻译", "保存指定语言的成就译文。", {
      language: achievementLanguage, appId: appIdProperty, ...achievementFields, changes: achievementChanges,
    }, ["language", "changes"], true],
    ["library", "筛选我的 Steam 游戏库", "按条件筛选整个 Steam 游戏库，排序后返回 AppID 列表。查询玩得最久时按累计游戏时间降序排序。", () => globalThis.STWorkflowFields.query.schema("library"), []],
    ["library_web", "筛选我的 Steam 游戏库（网页 API）", "读取当前商店账号可见的个人库，按 AppID、Steam 原名或累计时长筛选。", () => globalThis.STWorkflowFields.query.schema("library_web"), [], false, true],
    ["library_game", "查询我的游戏详情", "按一个 AppID 查询当前账号 Steam 游戏库中的一条详情。", { appId: appIdProperty }, ["appId"]],
    ["wishlist", "筛选 Steam 愿望单", "按条件筛选当前账号的 Steam 愿望单，排序后返回 AppID 列表。", () => globalThis.STWorkflowFields.query.schema("wishlist"), []],
    ["custom_name", "批量修改游戏自定义名称", "按 AppID 设置一款或多款游戏的 Steam Buff 独立自定义名称。", { ...nameFields, changes: nameChanges }, ["changes"], true],
    ["game_names", "读取游戏名称", "读取游戏官方名称和指定的当前名称字段。", {
      appIds: idsProperty, field: { type: "string", enum: ["sort", "custom"] },
    }, ["appIds", "field"]],
    ["writable_collections", "查询可写收藏分组", "返回当前账号可写收藏分组的 ID 与名称。", { collectionId: nonemptyText, name: nonemptyText }, []],
    ["achievement_sources", "读取游戏成就", "分页读取成就原文以及目标语言的译文状态。", {
      appId: appIdProperty, language: achievementLanguage, start: pageProperty,
    }, ["appId", "language", "start"]],
    ["wishlist_game", "批量查询我的 Steam 愿望单", "按 AppID 列表逐项查询当前账号愿望单中的详情和报价。", { appId: appIdProperty, appIds: idsProperty }, ["appId"]],
    ["profile", "查询 Steam 档案", "用 Steam Web API 按 SteamID64 查询档案。", { steamId: steamIdProperty }, [], false, true],
    ["friends", "查询 Steam 好友", "分页读取好友和可见的在线状态，也可按 Steam 显示昵称搜索。存在多个匹配时，请用户确认好友。", {
      steamId: steamIdProperty, nickname: nonemptyText, ...accountPage,
    }, [], false, true],
    ["badges", "查询徽章与卡牌进度", "读取徽章和等级，查询本人时可以读取社区卡牌进度。", {
      steamId: steamIdProperty, ...accountPage, cardPage: { type: "integer", minimum: 1 },
    }, [], false, true],
    ["licenses", "查询我的许可证记录", "读取当前 Steam 商店账号的许可证取得记录。", accountPage, [], false, true],
    ["family_library", "家庭库查询", "读取当前 Steam 家庭组可共享的游戏、每款游戏的副本数量和持有成员。可按 AppID 或游戏名搜索，也可分页浏览。", {
      appId: appIdProperty, term: nonemptyText, ...accountPage,
    }, [], false, true],
    ["friend_library", "查询好友游戏库", "读取指定好友可见的游戏及 Steam 返回的累计游玩分钟数，可按游戏名搜索或按时长降序排列。", {
      steamId: friendIdProperty, term: nonemptyText, sortBy: { type: "string", enum: ["playtime"] }, ...accountPage,
    }, ["steamId"], false, true],
    ["friend_achievements", "查询好友单款游戏成就", "按好友 SteamID64 和游戏 AppID 查询可见成就，返回解锁数、总数和明细。", {
      steamId: friendIdProperty, appId: appIdProperty, ...accountPage,
    }, ["steamId", "appId"], false, true],
  ].map(([key, name, description, properties, required, writes = false, steamWeb = false]) => [key, Object.freeze({
    id: PROVIDER_TOOL_IDS[key], label: "ai_chat_tool_" + key, name, description, required, writes,
    ...(steamWeb && { steamWeb: key }),
    get properties() { return typeof properties === "function" ? properties() : properties; },
  })])));
  const CHAT_APPROVAL_MODES = Object.freeze(["ask", "read-only", "full"]);
  const CHAT_APPROVAL_VERSION = 2;
  const freeOfferProperties = { appId: appIdProperty, url: nonemptyText, packageId: appIdProperty };
  const STORE_TOOLS = Object.freeze(Object.fromEntries([
    ["game_batch", "批量查询 Steam 游戏资料", "按 AppID 列表逐款读取 Steam 商店资料、DLC、平台、评分和当前报价。", {
      appIds: idsProperty,
    }, ["appIds"]],
    ["reviews", "查询 Steam 游戏评测", "按 AppID 读取最新 Steam 评测，可按好评、差评和语言筛选，也可用游标翻页。", {
      appId: appIdProperty, reviewType: { type: "string", enum: ["all", "positive", "negative"], default: STEAM_QUERY_DEFAULTS.reviews.reviewType },
      language: { type: "string", pattern: "^[a-z][a-z_]+$", default: STEAM_QUERY_DEFAULTS.reviews.language },
      cursor: { ...nonemptyText, default: STEAM_QUERY_DEFAULTS.reviews.cursor },
      limit: { ...accountPageSize, default: STEAM_QUERY_DEFAULTS.reviews.limit },
    }, ["appId"]],
    ["news", "查询 Steam 游戏新闻", "按 AppID 读取最近的 Steam 新闻标题、发布日期、摘要和原文链接。", {
      appId: appIdProperty, limit: { ...accountPageSize, default: STEAM_QUERY_DEFAULTS.news.limit },
    }, ["appId"]],
    ["wishlist_change", "修改 Steam 愿望单", "在 AI 对话中确认对当前 Steam 账号的变更后，按 AppID 添加或移出愿望单。", {
      appIds: idsProperty, operation: { type: "string", enum: ["add", "remove"] },
    }, ["appIds", "operation"]],
    ["cart_read", "查询 Steam 购物车", "通过当前已登录的 Steam 商店页面读取购物车和暂存信息，无需打开购物车。", {}, [], "read"],
    ["cart_change", "修改 Steam 购物车", "确认后加购、移除指定购物车行或清空。add 用 AppID、确定的套餐 ID 或捆绑包 ID，remove 用购物车行 ID 字符串，clear 逐行确认整个购物车。", {
      operation: { type: "string", enum: ["add", "remove", "clear"] }, lineId: { type: "string", pattern: "^[1-9][0-9]{0,19}$" },
      appId: appIdProperty, packageId: appIdProperty, bundleId: appIdProperty,
    }, ["operation"], "write"],
    ["free_eligibility", "查询 Steam 免费领取资格", "按单个 AppID 或 Steam 商店商品链接核对当前账号的免费领取资格和套餐。", freeOfferProperties, [], "read"],
    ["free_claim", "领取 Steam 免费许可证", "按单个 AppID 或 Steam 商店商品链接核对免费许可证。只提交可验证且在 AI 对话中确认的免费套餐，提交后按套餐 ID 核对归属。", freeOfferProperties, [], "write"],
    ["checkout_preview", "预览 Steam 结账", "通过当前已登录的 Steam 商店页面核对购物车、预计小计、暂存商品和可核实的钱包余额，无需打开购物车。最终应付金额由 Steam 付款页面确认。", {}, [], "read", true],
    ["wallet_checkout", "前往 Steam 结账", "核对当前 Steam 购物车，确认后回到 Steam 原生结账，最终金额和扣款在 Steam 付款页确认。", {}, [], "write", true],
    ["wallet_redeem", "兑换 Steam 钱包充值码", "将用户在聊天中提供的完整充值码传给 code，弹窗核对收款账号后确认兑换。缺少充值码时在聊天中询问用户。", {
      code: { type: "string", minLength: 1, maxLength: 256 },
    }, ["code"], "write", true],
  ].map(([kind, name, description, properties, required, commerce, checkout]) => [PROVIDER_TOOL_IDS[kind], Object.freeze({
    id: PROVIDER_TOOL_IDS[kind], kind, label: "ai_chat_tool_" + kind, name, description, properties, required, commerce, ...(checkout && { checkout }),
  })])));
  const storeTool = id => Object.hasOwn(STORE_TOOLS, id) ? STORE_TOOLS[id] : undefined;
  const isDirectSteamTool = id => id === PROVIDER_TOOL_IDS.wishlist_change || Boolean(storeTool(id)?.commerce);
  // Provider IDs identify internal Steam instruction handlers. Factory tool IDs identify editable chat definitions.
  const STEAM_PROVIDER_TOOLS = Object.freeze([
    { id: PROVIDER_TOOL_IDS.game, label: "ai_chat_tool_game", name: "Steam 游戏资料", description: "按 AppID 查询 Steam 商店公开资料及可用的 DLC、平台、评分和当前报价。" },
    { id: PROVIDER_TOOL_IDS.players, properties: { appId: appIdProperty }, required: ["appId"], label: "ai_chat_tool_players", name: "Steam 在线人数", description: "按 AppID 查询当前在线人数。" },
    { id: PROVIDER_TOOL_IDS.prices, properties: { appId: appIdProperty }, required: ["appId"], label: "ai_chat_tool_prices", name: "ITAD 价格与史低", description: "按 AppID 查询配置地区的当前报价和历史最低价。" },
    { id: STORE_SEARCH_TOOL_ID, label: "ai_chat_tool_search", name: "Steam 商店搜索",
      description: '搜索 Steam 国区商店的游戏和商品，返回当前价、折扣、评测摘要及链接。全部参数可省略，无需 AppID。查 50 元以下、支持简中且正打折的游戏：{"types":["游戏"],"discountsOnly":true,"priceBelow":50,"languages":["schinese"]}。价格结果以分计，items 是本页命中，candidateTotal 是 Steam 候选总数，未扣除本页价格筛除的商品。nextStart 非空时可用原条件继续翻页。' +
        "\n\n按游戏名查 AppID 时，用 term 传游戏名，查本体可传 types 为 [\"游戏\"]。从 items 中选名称明确匹配且 type 为 app 的条目，将它的 id 作为后续工具的 appId。sub 和 bundle 的 id 不能用作 AppID。" },
    ...Object.values(ACCOUNT_TOOLS),
    ...Object.values(STORE_TOOLS),
  ]);
  const steamProviders = new Map(STEAM_PROVIDER_TOOLS.map(tool => [tool.id, tool]));
  const steamProvider = id => steamProviders.get(id);
  const FACTORY_TOOL_CATALOG_VERSION = 1;
  const CHAT_TOOLS = Object.freeze([
    "game_batch", "players", "prices", "search",
    { read: "game_names", set_sort: "rename", set_custom: "custom_name" },
    { list: "writable_collections", add: "collections" },
    { read: "achievement_sources", save: "achievements" },
    { filter: "library", details: "library_game" },
    { filter: "wishlist", details: "wishlist_game", add: "wishlist_change", remove: "wishlist_change" },
    "profile", "friends", "badges", "licenses", "friend_library", "friend_achievements", "reviews", "news",
    { read: "cart_read", add: "cart_change", remove: "cart_change", clear: "cart_change" },
    { eligibility: "free_eligibility", claim: "free_claim" },
    { preview: "checkout_preview", open: "wallet_checkout" },
    "wallet_redeem", "family_library",
  ].map((operations, index) => Object.freeze({ id: "tool-" + (index + 1), operations: typeof operations === "string"
    ? operations : Object.freeze(operations) })));
  const factoryTools = new Map(CHAT_TOOLS.map(tool => [tool.id, tool]));
  const factoryTool = id => factoryTools.get(id);
  const factoryToolForProvider = key => CHAT_TOOLS.find(tool => tool.operations === key ||
    typeof tool.operations === "object" && Object.values(tool.operations).includes(key));
  const isPresetChatTool = id => factoryTools.has(id);
  const isReplacedFactoryTool = id => /^tool-(?:[1-9]|[12][0-9]|3[0-3])$/.test(id);
  const isChatTool = tool => Boolean(tool && (isPresetChatTool(tool.id) || tool.chatEnabled === true));

  /** 读取旧提示词的目录字段。选用的工具由聊天目录决定。 */
  function validateChatToolIds(ids) {
    if (!Array.isArray(ids) || new Set(ids).size !== ids.length ||
        ids.some(id => !isPresetChatTool(id) && !isReplacedFactoryTool(id)))
      throw new TypeError("AI 工具选择无效");
    return [...ids];
  }

  function chatToolsFromWorkflow(workflow) {
    return (workflow?.tools ?? []).filter(isChatTool)
      .map(({ id, name, enabled }) => ({ id, name, enabled: enabled === true }));
  }

  function chatText(data) {
    const choice = data?.choices?.[0];
    const content = choice?.message?.content ?? choice?.text;
    return typeof content === "string" ? content.trim() : "";
  }

  function chatDelta(data) {
    const content = data?.choices?.[0]?.delta?.content;
    return typeof content === "string" ? content : "";
  }

  function bodyIssue(value, protocol, isTemplateValue = () => false) {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      typeof value.model !== "string" ||
      !value.model.trim()
    )
      return "AI 请求体需要有效的 model";
    if (protocol !== DEFAULTS.protocol) return "AI API 格式无效";
    if (!(Array.isArray(value.messages) && value.messages.length) && !isTemplateValue(value.messages))
      return "Chat Completions 请求体需要 messages 数组";
    if (value.stream !== undefined && typeof value.stream !== "boolean" && !isTemplateValue(value.stream))
      return "stream 必须是布尔值";
    return "";
  }
  /** 校验完整高级请求体；不合并基础模式参数，返回独立对象以隔离鉴权注入 */
  function validateBody(value, protocol, isTemplateValue) {
    const issue = bodyIssue(value, protocol, isTemplateValue);
    if (issue) throw new TypeError(issue);
    return JSON.parse(JSON.stringify(value));
  }

  Object.assign(api, {
    ready: true,
    SERVICES_KEY,
    ONBOARDING_CONNECTION_KEY,
    DEFAULT_SERVICE_ID,
    MANUAL_TASKS,
    connectionOrigin,
    requiresConnectionTest,
    validateConnection,
    normalizeDefaultModelId,
    PRESET_PROMPTS,
    CHAT_ENTRY_FEATURES,
    SERVICE_FIELDS,
    TRANSLATION,
    TRANSLATION_SERVICE,
    normalizeServices,
    serviceSettings,
    connectedModels,
    chatModelIssues,
    FLAG_KEYS,
    SETTINGS_KEYS,
    V222_CONNECTION_FIELDS,
    migrateV222Service,
    flagsFromStorage,
    servicesFromStorage,
    findService,
    resolveService,
    isServiceId,
    isPromptId,
    newServiceId: () => `AI-${newNumber()}`,
    newPromptId: () => `P-${newNumber()}`,
    initialBinding,
    translationDefaults,
    translationBinding,
    DEFAULTS,
    FIELDS,
    storageKey,
    defaults,
    fields,
    normalize,
    concurrency,
    endpoint,
    reasoningGateway,
    chatInputs, chatContextWindow, CHAT_IMAGE_TYPES, CHAT_IMAGE_COUNT, CHAT_IMAGE_BYTES,
    presetConnection,
    detectModels,
    modelListIssue,
    hostPermissionPattern, fixedHostPermission,
    chatRequest,
    CHAT_TOOLS, CHAT_APPROVAL_MODES, CHAT_APPROVAL_VERSION, ACCOUNT_TOOLS, PROVIDER_TOOL_IDS, STEAM_QUERY_DEFAULTS, TOOL_APP_ID_MAX, isToolAppId, STORE_SEARCH_TOOL_ID, storeTool, steamProvider, isDirectSteamTool,
    FACTORY_TOOL_CATALOG_VERSION, factoryTool, factoryToolForProvider, isReplacedFactoryTool,
    WEB_SEARCH_TOOL_ID, WEB_SEARCH_COUNT, searchProvider, isSearchKey, searchSettingsState, normalizeSearchSettings,
    validateChatToolIds, isPresetChatTool, isChatTool, chatToolsFromWorkflow,
    chatBody,
    chatText,
    chatDelta,
    validateBody, bodyIssue,
    modelListRequest,
    modelIds,
    modelDetails,
    normalizeCustomReasoning,
    describeReasoning,
    chatReasoning,
    requestConfig,
  });
  Object.defineProperty(api, "STORE_SEARCH_PROPERTIES", { get: storeSearchProperties, enumerable: true });
})();
