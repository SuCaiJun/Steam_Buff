/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置中心字段与操作目录
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const tr = (...args) => root.STI18n.text(...args);
  const choices = options => options.map(({ value, label, labelKey }) => ({ value, label: tr(labelKey, label) }));
  const withTarget = ["target"];
  const withValue = ["value"];
  const editable = {
    get: withTarget, create: withValue, update: ["target", "value"], delete: withTarget,
  };
  const automationFileActions = { copy: withTarget, import: ["target", "attachment"], export: withTarget };
  const automation = [
    ["workflows", "workflow_ui_workflows", "工作流", { ...editable, ...automationFileActions }],
    ["prompts", "workflow_ui_prompts", "提示词", editable],
    ["tools", "workflow_ai_tools_tab", "AI 工具", { ...editable, ...automationFileActions }],
    ["libraries", "workflow_libraries_tab", "自定义库", { ...editable, ...automationFileActions }],
    ["triggers", "workflow_ui_triggers", "触发器", { ...editable, run: ["target", "value"] }],
  ];
  const automationTabs = () => [
    ...automation.map(([id, key, name]) => [id, key, name]),
    ["site-permissions", "workflow_site_permissions", "域名授权"], ["history", "workflow_ui_run_history", "运行记录"],
  ];

  function general() {
    const { choices: themes } = root.STTheme.settings;
    return [
      { key: "theme", labelKey: "settings.theme.label", label: "主题", type: "select",
        options: Object.entries(themes).map(([value, item]) => ({ value, label: tr(item.labelKey, item.name) })) },
      { key: "locale", labelKey: "settings.uiLocale.label", label: "显示语言", type: "select",
        options: root.STI18n.locales().map(item => ({ value: item.id, label: item.label })) },
      { key: "updateHours", labelKey: "settings.updateCheck.frequency", label: "检查更新频率", type: "select",
        options: root.STConfig.updates.intervals.map(value => ({ value, label: value
          ? tr("settings.updateCheck.hours", "$hours$小时", { hours: value }) : tr("settings.updateCheck.off", "不检查") })) },
    ];
  }

  function panel(group) {
    const catalog = root.STSettings.catalog;
    switch (group) {
      case "general": return general();
      case "search": return catalog.searchSuggestionFields();
      case "review": return catalog.reviewFilterFields();
      case "translate": return catalog.translateFields();
      case "third-party": return catalog.thirdPartyServicesFields();
    }
    throw new TypeError("未知设置面板");
  }

  /** 与导航使用同一组已显示的功能。复杂设置由自己的字段定义或业务对象提供。 */
  function entries() {
    const catalog = root.STSettings.catalog;
    const categories = root.STSettingsNavigation.categories(catalog);
    const out = [], names = new Map(categories.map(cat => [cat.id, tr(cat.nameKey, cat.name)]));
    const kinds = new Set(categories.map(cat => cat.kind));
    const chatSettings = new Set([...root.STAI.CHAT_ENTRY_FEATURES, root.STConfig.aiChatNickname.id,
      root.STConfig.aiChatToolTimeout.id, "ai-chat-prompt", "ai-chat-send-shortcut"]);
    const add = (category, group, field, details = {}) => {
      if (!names.has(category)) return;
      const { key, type, labelKey, label, options, min, max, step } = field;
      out.push({ id: details.id ?? group + "." + key, category, categoryName: names.get(category),
        group, key, name: tr(labelKey, label), type,
        ...(options && { options: choices(options) }), ...(min != null && { min: Number(min) }),
        ...(max != null && { max: Number(max) }), ...(step != null && { step: Number(step) }),
        ...details });
    };
    const command = (category, group, key, labelKey, label, parameters, extra = {}) =>
      add(category, group, { key, labelKey, label, type: "resource" }, { parameters, ...extra });
    const addFields = (category, group) => {
      for (const field of panel(group)) {
        add(category, group, field, {
          ...(field.key === "steamWebApiKey" && { group: "steam-key", credentialTest: "steam" }),
          ...(field.key === "isthereanydeal.key" && { credentialTest: "itad" }),
          ...(field.showWhen && { showWhen: field.showWhen }), ...(field.aiOnly && { aiOnly: true }),
          ...(field.aiHidden && { aiHidden: true }),
        });
      }
    };
    for (const cat of categories) {
      for (const item of cat.items) {
        if (item.id === "third-party-services") continue;
        const control = catalog.valueControl(item.id);
        const type = control === "order" ? "order" : control === "choice" ? "select"
          : control === "prompt" ? "prompt" : control === "text" || control === "number" ? control : "checkbox";
        const group = item.id === "ai" ? "ai-flags" : chatSettings.has(item.id) ? "chat" : "feature";
        add(cat.id, group, { key: item.id === "ai" ? "enabled" : item.id,
          type, label: item.name, labelKey: item.nameKey, options: item.options, min: item.min, max: item.max, step: item.step },
        { id: item.id, feature: item.id, ...(item.id === root.STConfig.libraryNameMode.key && { restart: true }) });
        for (const scene of item.aiTasks ?? []) {
          const tasks = root.STAI.MANUAL_TASKS;
          for (const [key, labelKey, label, binding] of [
            ["serviceId", "onboarding_aiServices", "AI 服务", "model"],
            ["promptId", "settings_translate_prompt", "提示词方案", "prompt"],
          ]) {
            add(cat.id, "task", { key, labelKey, label, type: binding },
              { id: "task." + scene + "." + key, scene, section: tasks[scene] });
          }
        }
        if (item.panel === "search-suggestion") {
          addFields(cat.id, "search");
        } else if (item.panel === "game-links") {
          command(cat.id, "links", "list", "settings.nav.block.game-links", "相关链接",
            { ...editable, order: withValue, reset: [], configure: withValue });
        } else if (item.panel === "store-price-chart") {
          command(cat.id, "prices", "chart", "settings.nav.block.price-history", "历史价格图表",
            { get: [], update: withValue, "reset-colors": [] });
        }
      }
    }
    if (names.has("general")) addFields("general", "general");
    for (const [category, group] of [["review-filter", "review"], ["translate", "translate"],
      ["third-party-services", "third-party"]]) if (kinds.has(category)) addFields(category, group);
    for (const [surface, fields] of Object.entries(kinds.has("translate") ? root.STAI.TRANSLATION : {})) {
      for (const [key, setting] of Object.entries(fields)) {
        if (key === "method") continue;
        const model = key === "service", type = model ? "model" : "prompt";
        add("translate", "translate", { key: setting, type,
          labelKey: model ? "onboarding_aiServices" : key === "webPrompt" ? "settings.translate.webPrompt" : "settings.translate.steamPrompt",
          label: model ? "AI 服务" : key === "webPrompt" ? "网页提示词方案" : "Steam 提示词方案" },
        { section: surface, ...(key === "webPrompt" && { showWhen: { key: "scope", values: ["global"] } }) });
      }
    }
    if (kinds.has("review-filter"))
      command("review-filter", "review", "rules", "settings.reviewFilter.rule.title", "过滤规则", editable);
    if (kinds.has("ai-services")) {
      const concurrency = catalog.aiFields().find(field => field.key === "aiConcurrency");
      if (concurrency) add("ai-services", "ai-flags", concurrency);
      command("ai-services", "ai", "connections", "settings_ai_services_section", "AI 服务列表",
        { ...editable, create: ["value", "credential", "secret", "headers", "attachment"],
          update: ["target", "value", "credential", "secret", "headers", "attachment"], order: withValue, test: withTarget },
        { credential: true });
      command("ai-services", "ai", "models", "settings_ai_modelList", "模型列表",
        { ...editable, create: ["owner", "value"], order: ["owner", "value"], default: withTarget, discover: ["owner"] });
      command("ai-services", "ai-search", "provider", "settings_ai_search_section", "搜索服务",
        { get: [], update: ["value", "credential", "secret", "attachment"], clear: [], test: ["value", "credential", "secret", "attachment"] },
        { credential: true });
    }
    for (const [key, labelKey, label, actions] of automation) command("automation", "automation", key,
      key === "tools" ? "workflow_user_tools" : labelKey, key === "tools" ? "用户 AI 工具" : label, actions);
    command("automation", "automation", "site-permissions", "workflow_site_permissions", "域名授权",
      { get: [], grant: withTarget, revoke: withTarget });
    command("automation", "automation", "tool-key", "workflow_tool_credentials", "工具本机密钥",
      { get: ["target", "owner"], update: ["target", "owner", "secret", "attachment"], clear: ["target", "owner"] },
      { credential: true });
    command("automation", "automation", "management", "settings_page_automation_name", "自动化管理",
      { get: ["target", "cursor"], reset: [], stop: withTarget });
    command("account", "account", "session", "settings.nav.page.account", "账号", { get: [], login: [], logout: [], profile: [] });
    command("sync-backup", "cloud", "sync", "settings.cloud.title", "设置云同步",
      { get: withTarget, update: ["value", "credential", "secret", "attachment"], sync: [], "use-cloud": [], "use-local": [], reset: [],
        "restore-remote": ["attachment"], "restore-archive": ["attachment", "recoveryAttachment"], "test-webdav": ["value", "credential", "secret", "attachment"],
        "pair-request": [], "approve-device": ["attachment"], "recover-device": ["attachment"], "new-recovery": withTarget,
        "recovery-saved": withTarget, "export-archive": [] },
      { credential: true });
    command("sync-backup", "backup", "settings", "about.card.backup.title", "设置备份", { get: [], import: ["attachment"], export: [] });
    add("about", "diagnostics", { key: "enabled", labelKey: "about.debug.title", label: "开启日志", type: "checkbox" });
    command("about", "diagnostics", "logs", "about.card.logs.title", "诊断日志", { get: [], export: [], clear: [] });
    command("about", "about", "version", "about.card.versionLog.title", "扩展版本", { get: [], check: [] });
    return out;
  }

  root.STSettingsDirectory = Object.freeze({ entries, panel, automationTabs });
})(globalThis);
