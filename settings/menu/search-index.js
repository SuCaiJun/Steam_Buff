/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置搜索目录
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const tr = (key, fallback) => root.STI18n.text(key, fallback);
  const feature = (id) => attr("data-settings-search-feature", id);
  const name = (item) => tr(item.nameKey, item.name);
  const optionNames = (item) => (item.options || []).map(option => tr(option.labelKey, option.label));

  const featureAliases = {
    "library-sort-title": ["改名", "庫改名", "Rename"],
    "store-title-custom-name": ["改名", "商店改名", "Rename"],
    "download-auto-shutdown": ["下载关机", "下載關機"],
  };

  function attr(attribute, key) {
    return `[${attribute}="${CSS.escape(String(key))}"]`;
  }

  function fields(add, list, attribute, options = {}) {
    for (const field of list) {
      const selector = attr(attribute, field.key);
      const fallback = options.fallback?.(field);
      add(root.STSettingsFields.label(field), selector, {
        row: true, aliases: [field.label, ...optionNames(field)], fallback,
      });
    }
  }

  function section(add, key, label, selector) {
    const title = tr(key, label);
    add(title, selector);
    return (text, target, options = {}) => add(text, target, { ...options, path: [title] });
  }

  const automationTabs = [
    ["workflows", "workflow_ui_workflows", "工作流"],
    ["prompts", "workflow_ui_prompts", "提示词"],
    ["tools", "workflow_ai_tools_tab", "AI 工具"],
    ["libraries", "workflow_libraries_tab", "自定义库"],
    ["triggers", "workflow_ui_triggers", "触发器"],
    ["site-permissions", "workflow_site_permissions", "域名授权"],
    ["history", "workflow_ui_run_history", "运行记录"],
  ];

  const taskScenes = {
    "game-name": ["seed_prompt_P_1_name", "手动游戏改名"],
    achievement: ["seed_prompt_P_3_name", "手动成就翻译"],
    "achievement-group": ["seed_prompt_P_5_name", "成就分组翻译"],
  };

  const aiEditorGroups = [
    [null, [
      ["settings.ai.provider", "供应商"],
      ["settings_ai_connectionName", "连接名称"],
      ["settings_ai_apiKey", "API 密钥"],
    ]],
    [["settings_ai_connectionOptions", "自定义设置"], [
      ["settings_field_ai_host_label", "接口地址"],
      ["settings_field_ai_keyMode_label", "密钥方式"],
      ["settings_field_ai_keyName_label", "密钥名称"],
      ["settings_ai_customHeaders", "自定义请求头"],
    ]],
    [["settings_ai_modelList", "模型列表"], [
      ["settings_ai_modelId", "模型 ID"],
      ["settings_ai_modelDisplayName", "显示名称"],
      ["settings_ai_contextWindow", "上下文窗口"],
      ["settings_ai_maxOutputTokens", "最大输出 Token"],
      ["settings_field_ai_temperature_label", "温度"],
      ["settings_ai_inputTypes", "输入类型"],
      ["settings_ai_reasoningLevels", "推理等级与 API 参数值"],
      ["settings_ai_customizeEffort", "自定义推理档位"],
      ["settings_ai_replayReasoning", "随续答回传推理内容"],
      ["settings_ai_makeDefault", "设为默认模型"],
    ]],
  ];

  function panelFields(add, item, catalog) {
    if (item.panel === "search-suggestion") {
      fields(add, catalog.searchSuggestionFields(), "data-search-suggestion");
    }
    if (item.panel === "game-links") {
      add(tr("gameLinks.layout", "排版"), ".game-links-layout", { fallback: "[data-game-links-panel]" });
      add(tr("gameLinks.add", "添加链接"), '[data-game-links-action="add"]', { fallback: "[data-game-links-panel]" });
      for (const [key, label] of [["name", "链接名称"], ["typeLabel", "类型"], ["scopeLabel", "显示范围"], ["template", "网址"]]) {
        add(tr(`gameLinks.${key}`, label), "[data-game-links-list]", { fallback: "[data-game-links-panel]" });
      }
    }
    if (item.panel === "store-price-chart") {
      add(tr("settings.storePriceChart.field.mainRegion", "主定价区"), "#st-price-chart-main-country", { row: true });
      add(tr("settings.storePriceChart.section.steamRegions", "Steam 定价区"), "[data-store-price-chart-add-region]", { row: true });
      add(tr("settings.storePriceChart.section.shops", "游戏商店"), "[data-store-price-chart-add-shop]", { row: true });
      add(tr("settings.storePriceChart.field.exchangeRateSource", "汇率来源"), ".store-price-chart-source-link", { row: true });
      add(tr("settings.storePriceChart.field.lowCriterion", "史低判定"), '[data-store-price-chart-setting="lowCriterion"]', { row: true });
      add(tr("settings.storePriceChart.field.lowReferenceScope", "史低范围"), "[data-store-price-chart-reference-field]");
      add(tr("settings.storePriceChart.field.lowOccurrence", "史低时间"), "[data-store-price-chart-occurrence-field]");
      add(tr("settings.search.seriesColor", "线条颜色"), ".store-price-chart-entry:has([data-store-price-chart-color])",
        { aliases: ["曲线颜色", "图表颜色"] });
      add(tr("settings.storePriceChart.action.resetColors", "恢复全部默认颜色"), "[data-store-price-chart-reset-colors]");
    }
    for (const scene of item.aiTasks || []) {
      const path = [tr(...taskScenes[scene])];
      add(tr("onboarding_aiServices", "AI 服务"), attr("data-task-service", scene), { row: true, path });
      add(tr("settings_translate_prompt", "提示词方案"), attr("data-task-prompt", scene), { row: true, path });
    }
  }

  // 自绘表单沿用实际字段定义和 DOM 锚点；选择方式等条件不满足时定位到对应控件
  const custom = {
    general(add) {
      section(add, "settings.uiLocale.title", "界面语言", ".ui-locale-card")(
        tr("settings.uiLocale.label", "显示语言"), "[data-ui-locale]", { row: true, aliases: ["语言 Language"] },
      );
      section(add, "settings.updateCheck.title", "扩展更新", ".update-check-card")(
        tr("settings.updateCheck.frequency", "检查更新频率"), "[data-update-hours]", { row: true, aliases: ["自动更新"] },
      );
      add(tr("settings.theme.label", "主题"), "[data-theme-choice]", { row: true, aliases: ["浅色 深色 Theme"] });
    },
    "sync-backup"(add) {
      const title = tr("settings.cloud.title", "设置云同步");
      add(title, null, { cloud: "card", aliases: ["云备份 Cloud sync"] });
      for (const [id, key, label, aliases] of root.STSettingsCloudUi.searchFields) {
        add(tr(key, label), null, { cloud: id, path: [title], aliases });
      }
      const backup = section(add, "about.card.backup.title", "设置备份", '[data-about-action="settings-backup"]');
      backup(tr("common.export", "导出"), ".about-settings-export", { aliases: ["导出设置"] });
      backup(tr("common.import", "导入"), ".about-settings-import", { aliases: ["导入设置"] });
    },
    "review-filter"(add, catalog) {
      const rules = section(add, "settings.reviewFilter.rule.title", "过滤规则", ".review-rule-card");
      rules(tr("settings.reviewFilter.rule.type", "规则类型"), "[data-review-rule-type]", { fallback: "[data-review-reload]" });
      rules(tr("settings.reviewFilter.rule.content", "屏蔽内容"), "[data-review-rule-value]", { aliases: ["关键词 正则"], fallback: "[data-review-reload]" });
      const conditions = tr("settings.reviewFilter.conditions.title", "附加条件");
      fields((label, selector, options) => add(label, selector, { ...options, path: [conditions], fallback: "[data-review-reload]" }),
        catalog.reviewFilterFields(), "data-review-filter");
    },
    translate(add, catalog) {
      const selection = new Set(["selection", "selectionTrigger", "selectionAction", "selectionClose", "selectionService"]);
      const news = new Set(["newsPopup", "newsPopupService"]);
      const titles = {
        page: tr("settings.translate.wholePage", "整页翻译"),
        selection: tr("settings.translate.selection", "划词翻译"),
        news: tr("settings.translate.newsPopup", "Steam 新闻弹窗翻译"),
      };
      for (const field of catalog.translateFields()) {
        const path = [titles[selection.has(field.key) ? "selection" : news.has(field.key) ? "news" : "page"]];
        fields((label, selector, options) => add(label, selector, { ...options, path }), [field], "data-translate-row", {
          fallback: (entry) => entry.showWhen?.key ? attr("data-translate-row", entry.showWhen.key)
            : entry.aiOnly || entry.aiHidden ? attr("data-translate-row", "service") : undefined,
        });
      }
      for (const [surface, keys] of Object.entries(root.STAI.TRANSLATION)) {
        const path = [titles[surface]];
        const bind = (label, key, fallback) => add(label, attr("data-translate", key), { path, row: true, fallback });
        bind(tr("onboarding_aiServices", "AI 服务"), keys.service);
        bind(keys.webPrompt ? tr("settings.translate.steamPrompt", "Steam 提示词方案") : tr("settings.translate.prompt", "提示词方案"), keys.prompt);
        if (keys.webPrompt) bind(tr("settings.translate.webPrompt", "网页提示词方案"), keys.webPrompt, attr("data-translate-row", "scope"));
      }
    },
    "ai-services"(add) {
      const fallback = "[data-ai-card]";
      add(tr("settings_ai_module_section", "模块设置"), '[data-ai-card] section:has([data-ai-global="enabled"])', { fallback });
      add(tr("settings_field_ai_aiConcurrency_label", "AI 并发上限"), '[data-ai-global="aiConcurrency"]',
        { row: true, path: [tr("settings_ai_module_section", "模块设置")], fallback });
      const search = section(add, "settings_ai_search_section", "搜索服务", "[data-ai-search-form]");
      search(tr("settings.ai.provider", "供应商"), '[data-ai-search-form] [name="provider"]', { row: true, aliases: ["DeepSeek Search", "博查 Web Search"] });
      search(tr("settings_ai_apiKey", "API 密钥"), '[data-ai-search-form] [name="apiKey"]', { row: true, aliases: ["API Key"] });
      section(add, "settings_ai_entry_section", "对话入口", "[data-ai-chat-form]");
      const services = "[data-ai-card] section:has(> .ai-service-list)";
      const title = tr("settings_ai_services_section", "服务列表");
      add(title, services, { fallback, jump: "ai-service-list" });
      add(tr("settings.ai.add", "＋ 添加 AI 服务"), '[data-ai-action="new"]', { fallback, path: [title] });
      // 编辑字段属于各自的连接和模型，由用户从服务列表选定编辑对象
      for (const [group, items] of aiEditorGroups) {
        const path = [title, tr("settings.ai.editService", "编辑 AI 服务")];
        if (group) path.push(tr(...group));
        for (const [key, label] of items) add(tr(key, label), services, { fallback, path });
      }
    },
    "third-party-services"(add, catalog) {
      const title = tr("settings.feature.third-party-services.name", "数据服务配置");
      const all = catalog.thirdPartyServicesFields();
      fields((label, selector, options) => add(label, selector, { ...options, path: [title] }),
        all.filter(field => field.key !== "steamWebApiKey"), "data-third-party-services");
      const steam = section(add, "settings.thirdParty.steamSection", "Steam 相关", "[data-steam-key-frame-host]");
      steam(root.STSettingsFields.label(all.find(field => field.key === "steamWebApiKey")),
        "[data-steam-key-frame-host]", { aliases: ["Steam API Key", "Steam 密钥"] });
    },
    automation(add) {
      for (const [tab, key, label] of automationTabs) add(tr(key, label), `#aw-tab-${tab}`, { tab });
    },
    about(add) {
      add(tr("about.update.checkTitle", "检查更新"), ".about-check");
      const logs = section(add, "about.card.logs.title", "日志", '[data-about-action="diag-log"]');
      logs(tr("about.debug.title", "开启日志"), ".about-debug-toggle", { aliases: ["调试日志 诊断日志"] });
      logs(tr("about.card.logs.export", "导出日志"), ".about-log-export");
      logs(tr("about.card.logs.clear", "清空日志"), ".about-log-clear");
      add(tr("about.card.versionLog.title", "版本日志"), '[data-about-action="version-log"]');
    },
  };

  function featureTarget(cat, item) {
    if (cat.kind === "ai-services") {
      return item.id === "ai"
        ? { selector: '[data-ai-global="enabled"]', row: true, fallback: "[data-ai-card]", path: [tr("settings_ai_module_section", "模块设置")] }
        : { selector: `[data-ai-chat-form] ${attr("name", item.id)}`, row: true, path: [tr("settings_ai_entry_section", "对话入口")] };
    }
    if (cat.kind === "review-filter") return { selector: feature(item.id), fallback: "[data-review-reload]" };
    return { selector: feature(item.id) };
  }

  /** 从目录创建当前语言的搜索条目，仅使用显示名、选项文字和预先声明的定位目标 */
  function collect(categories, categoryName) {
    const entries = [];
    const catalog = root.STSettings.catalog;
    for (const cat of categories) {
      const title = categoryName(cat);
      const add = (label, selector, { path = [], aliases = [], ...target } = {}) => {
        const breadcrumb = [title, ...path].filter(Boolean).join(" › ");
        entries.push({ value: String(entries.length), label, breadcrumb, category: cat.id, selector,
          search: [label, ...aliases, breadcrumb, ...path].join(" "), ...target });
      };
      add(title, null, { aliases: [cat.name] });
      for (const block of cat.blocks) {
        const path = block.title ? [tr("settings.nav.block." + block.key, block.title)] : [];
        for (const item of block.items) {
          const label = name(item);
          const target = featureTarget(cat, item);
          const itemPath = target.path || path;
          const source = item.source;
          const aliases = [item.name, item.searchName || "", tr(item.searchNameKey, item.searchName || ""),
            source.name, tr(source.nameKey, source.name), ...optionNames(item), ...(featureAliases[item.id] || [])];
          add(label, target.selector, { ...target, path: itemPath, aliases, jump: item.id });
          panelFields((text, selector, { path: nested = [], ...options } = {}) =>
            add(text, selector, { ...options, path: [...itemPath, label, ...nested], aliases: [...aliases, ...(options.aliases || [])] }),
          item, catalog);
        }
      }
      if (Object.hasOwn(custom, cat.id)) custom[cat.id](add, catalog);
    }
    return entries;
  }

  root.STSettingsSearchIndex = Object.freeze({ collect });
})(globalThis);
