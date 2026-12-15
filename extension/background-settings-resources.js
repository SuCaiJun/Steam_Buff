/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 系统工具的设置列表及管理操作
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const values = root.STBackgroundSettingsValues;
  const { object, same, changed, invalid, label, credentialInput } = values;
  const storage = () => root.STSettings.storage;
  const strict = { strict: true };
  const t = (...args) => root.STI18n.text(...args);
  const own = (value, key) => Object.hasOwn(value, key);
  const localFile = (change, id, label, ref = change.attachment) => ({ id, label, ref });
  const snapshot = value => structuredClone(value);

  function patch(value, fields) {
    if (!object(value) || !Object.keys(value).length || Object.keys(value).some(key => !fields.includes(key)))
      throw invalid("修改内容包含未知字段或缺少字段");
    return value;
  }

  function record(items, target) {
    const found = items?.find(item => item.id === target);
    if (!found) throw invalid("目标已不存在或未指定，请先查询其 ID");
    return found;
  }

  function recheck(previous, actual) {
    if (!same(previous, actual)) throw changed();
  }

  function reorder(items, ids) {
    if (!Array.isArray(ids) || ids.length !== items.length || new Set(ids).size !== items.length)
      throw invalid("排序须包含每个现有条目且只出现一次");
    return ids.map(id => record(items, id));
  }

  function describeRecord(data, target) {
    return target ? record(data, target) : data;
  }

  function verifySaved(result) {
    if (result === false || result == null) throw new Error("操作结果未确认");
    return result;
  }

  function approvalRow(change, before, after, note) {
    return { id: change.entry.id, label: label(change.entry), ...(change.target && { target: change.target }),
      action: change.action, before, after, note };
  }

  function plan(change, before, after, execute, extra = {}) {
    const { note, ...options } = extra;
    if (change.attachment !== undefined && !options.inputs?.length) throw invalid("该操作不需要配置附件");
    return { rows: [approvalRow(change, before, after, note)], execute, ...options };
  }

  function publishResult(result) {
    verifySaved(result);
    return { status: "saved", ...(result !== true && { value: result }) };
  }

  const links = {
    async get({ target }) {
      const config = await storage().getGameLinks();
      return { columns: config.columns, items: target
        ? [root.STGameLinks.definition(record(config.items, target))] : config.items.map(root.STGameLinks.definition),
      types: root.STGameLinks.TYPES, scopes: root.STGameLinks.SCOPES, tokens: root.STGameLinks.TOKENS };
    },
    async prepareBatch(changes) {
      const links = root.STGameLinks;
      const current = await storage().getGameLinks();
      const fields = ["enabled", "name", "urlTemplate", "type", "scope"];
      let draft = snapshot(current);
      const rows = changes.map(change => {
        const { action, target, value } = change;
        if (action === "reset") {
          draft = links.resetBuiltins(draft, root.STI18n.text);
          return approvalRow(change, undefined, undefined);
        }
        const item = ["update", "delete"].includes(action) ? record(draft.items, target) : undefined;
        const before = item ? links.definition(item) : action === "configure" ? { columns: draft.columns }
          : action === "order" ? draft.items.map(({ id }) => id) : undefined;
        if (action === "delete") draft = links.remove(draft, target);
        if (action === "configure") Object.assign(draft, patch(value, ["columns"]));
        if (action === "order") draft.items = reorder(draft.items, value);
        if (action === "create") draft.items.push({ id: "custom-" + crypto.randomUUID(), enabled: true, ...patch(value, fields) });
        if (action === "update") Object.assign(item, patch(value, fields));
        return approvalRow(change, before, action === "delete" ? null : value);
      });
      const next = links.normalize(draft);
      return { rows, confirm: changes.some(({ action }) => action === "reset" || action === "delete"),
        async execute(_local, diagnostics) {
          const applied = verifySaved(await storage().setGameLinks(next, { ...diagnostics, expected: current }));
          return publishResult({ columns: applied.columns, items: applied.items.map(links.definition) });
        } };
    },
  };

  const rules = {
    async get({ target }) {
      return { rules: describeRecord((await storage().getReviewFilter()).rules, target),
        types: root.STSettings.catalog.reviewRuleTypes };
    },
    async prepareBatch(changes) {
      const { rules } = await storage().getReviewFilter();
      const draft = snapshot(rules);
      const rows = changes.map(change => {
        const { action, target, value } = change;
        const previous = action === "create" ? undefined : record(draft, target);
        const index = previous ? draft.indexOf(previous) : -1;
        if (action === "delete") {
          draft.splice(index, 1);
          return approvalRow(change, previous, null);
        }
        const input = patch(value, ["type", "value", "enabled"]);
        const next = { id: previous?.id ?? crypto.randomUUID(), enabled: true, ...previous, ...input };
        if (!root.STSettings.catalog.reviewRuleTypes.includes(next.type) ||
          typeof next.value !== "string" || !next.value.trim() || typeof next.enabled !== "boolean")
          throw invalid("过滤规则的类型、内容或状态无效");
        if (next.type === "regex") {
          const { source, flags } = root.STReviewRegex.parse(next.value);
          new RegExp(source, flags);
        }
        if (previous) draft[index] = next;
        else draft.push(next);
        return approvalRow(change, previous, { ...next });
      });
      return { rows, confirm: changes.some(({ action }) => action === "delete"),
        async execute(_local, diagnostics) {
          verifySaved(await storage().setReviewFilter({ rules: draft }, { ...diagnostics, expected: { rules } }));
          return publishResult({ rules: (await storage().getReviewFilter()).rules });
        } };
    },
  };

  async function chartState() {
    const [chart, services] = await Promise.all([
      storage().getStorePriceChart(strict), storage().getThirdPartyServices(strict),
    ]);
    return { chart, country: services.isthereanydeal.country, shops: services.isthereanydeal.shops };
  }
  const prices = {
    async get() {
      const catalog = root.STPriceComparisonCatalog;
      return { ...await chartState(), options: {
        country: catalog.STEAM_PRICE_REGIONS.map(({ cc, label }) => ({ value: cc, label })),
        shops: catalog.ITAD_PRICE_SHOPS.map(({ id, label }) => ({ value: id, label })),
      } };
    },
    async prepare(change) {
      const previous = await chartState();
      const { action, value } = change;
      const allowed = [...Object.keys(root.STSettings.catalog.storePriceChartDefaults()), "country", "shops"];
      const edit = action === "reset-colors" ? { lineColors: {} } : patch(value, allowed);
      const { country = previous.country, shops = previous.shops, ...chartFields } = edit;
      const chart = { ...previous.chart, ...chartFields };
      const catalog = root.STPriceComparisonCatalog;
      if (Object.hasOwn(edit, "country") && (typeof country !== "string" || !catalog.getSteamPriceRegion(country)))
        throw invalid("Steam 主定价区无效");
      if (Object.hasOwn(edit, "shops") && (!Array.isArray(shops) || new Set(shops).size !== shops.length ||
        shops.some(id => !Number.isInteger(id) || !catalog.getItadPriceShop(id))))
        throw invalid("游戏商店编号无效");
      if (chart.lowCriterion === "api" && ["lowReferenceScope", "lowOccurrence"].some(key => own(chartFields, key)))
        throw invalid("请先将史低判定改为按折扣力度或按到手价");
      const effectiveCountry = country === "auto" ? "CN" : country;
      if (own(edit, "country") && country !== previous.country && !own(chartFields, "additionalSteamRegions")) {
        const previousCountry = previous.country === "auto" ? "CN" : previous.country;
        chartFields.additionalSteamRegions = [...new Set([
          ...(catalog.getSteamPriceRegion(previousCountry) ? [previousCountry] : []), ...chart.additionalSteamRegions,
        ])].filter(code => code !== country);
        chart.additionalSteamRegions = chartFields.additionalSteamRegions;
      }
      const normalized = storage().normalizeStorePriceChartSettings({
        thirdPartyServices: { isthereanydeal: { country: effectiveCountry, shops } }, storePriceChart: chart,
      });
      for (const [key, value] of Object.entries(chartFields))
        if (!same(key === "lineColors" && object(value)
          ? Object.fromEntries(Object.entries(value).map(([id, color]) => [id, typeof color === "string" ? color.toUpperCase() : color]))
          : value, normalized.storePriceChart[key])) throw invalid("价格图表选项无效或与主定价区冲突：" + key);
      if (!same(chart.additionalSteamRegions, normalized.storePriceChart.additionalSteamRegions) ||
          own(edit, "shops") && !same(shops, normalized.thirdPartyServices.isthereanydeal.shops))
        throw invalid("地区与商店组合超出现有图表容量，或缺少固定的 Steam 商店");
      const after = { ...edit, ...chartFields, ...(country === "auto" && { country: effectiveCountry }) };
      return plan(change, Object.fromEntries(Object.keys(after).map(key => [key, previous[key] ?? previous.chart[key]])), after,
        async (_local, diagnostics) => {
          const current = await chartState();
          recheck(previous, current);
          const next = verifySaved(await storage().setStorePriceChartSettings({
            thirdPartyServices: { isthereanydeal: { country, shops } },
            storePriceChart: { ...current.chart, ...chartFields },
          }, { ...diagnostics, preserveItadKey: true, expected: current }));
          return publishResult({ chart: next.storePriceChart, country: next.thirdPartyServices.isthereanydeal.country,
            shops: next.thirdPartyServices.isthereanydeal.shops });
        });
    },
  };

  const aiFields = {
    connections: () => ["name", "enabled", "protocol", "provider", ...root.STAI.fields()
      .map(field => field.key).filter(key => !["enabled", "model", "temperature", "key", "aiConcurrency"].includes(key))],
    models: () => ["model", "enabled", "temperature", "displayName", "contextWindow", "maxOutputTokens",
      "inputTypes", "customReasoning"],
  };

  function publicAi(registry) {
    return { defaultModelId: registry.defaultModelId, connections: registry.connections.map(({ key, headers, ...entry }) => ({
      ...entry, key: { configured: Boolean(key) }, headers: (headers ?? []).map(({ name }) => name),
    })) };
  }

  async function aiState() {
    return root.STAI.serviceSettings(await storage().getAi());
  }

  function aiId(registry) {
    const used = new Set(registry.connections.flatMap(item => [item.id, ...item.models.map(model => model.id)]));
    let id;
    do id = root.STAI.newServiceId(); while (used.has(id));
    return id;
  }

  function modelOwner(registry, id) {
    const connection = registry.connections.find(item => item.models.some(model => model.id === id));
    if (!connection) throw invalid("模型已不存在或未指定");
    return connection;
  }

  const ai = {
    async get({ entry, target }) {
      const registry = publicAi(await aiState());
      if (entry.key === "connections") return {
        ...(target ? { connection: record(registry.connections, target) } : registry),
        fields: aiFields.connections(), providers: root.STConfig.aiProviders.map(({ id }) => id),
        keyModes: root.STAI.fields().find(field => field.key === "keyMode").options.map(({ value }) => value),
      };
      const models = registry.connections.flatMap(connection => connection.models.map(model => ({ ...model, connectionId: connection.id })));
      return { defaultModelId: registry.defaultModelId, models: describeRecord(models, target), fields: aiFields.models() };
    },
    async prepare(change, dependencies) {
      const { action, target, value, entry, credential, owner } = change;
      const previous = await aiState();
      const kind = entry.key, connection = kind === "connections";
      const ai = root.STAI;
      const credentialEdit = ["replace", "clear"].includes(credential);
      if (connection && ["update", "delete", "test"].includes(action)) record(previous.connections, target);
      const identity = connection ? (action === "create" ? undefined : action === "order" ? undefined : target)
        : ["create", "order", "discover"].includes(action) ? owner : modelOwner(previous, target).id;
      const prior = identity ? record(previous.connections, identity) : undefined;
      if (!connection && ["create", "order", "discover"].includes(action) && !prior) throw invalid("请指定所属 AI 连接");
      if (credentialEdit && !connection) throw invalid("请选择模型所属的 AI 连接配置密钥");
      const before = identity ? publicAi(previous).connections.find(item => item.id === identity) : undefined;
      const direct = change.secret !== undefined || change.headers !== undefined;
      if ((credentialEdit || change.headers) && value !== undefined && !object(value)) throw invalid("AI 连接设置须为对象");
      const edit = value === undefined && (credentialEdit || change.headers) ? {} : snapshot(value);
      if (change.headers && edit?.headers !== undefined) throw invalid("请只指定一种请求头修改方式");
      const headerEdit = change.headers ? "replace" : edit?.headers;
      if (headerEdit !== undefined) {
        if (!connection || !["replace", "clear"].includes(headerEdit)) throw invalid("自定义请求头仅支持替换或清除");
        delete edit.headers;
      }
      if (action === "create" || action === "update" && (!credentialEdit && !headerEdit || Object.keys(edit ?? {}).length))
        patch(edit, [...aiFields[kind](), ...(connection && action === "create" ? ["models"] : [])]);
      if (connection && action === "create") {
        if (!Array.isArray(edit.models) || !edit.models.length) throw invalid("新 AI 连接至少需要一个模型");
        for (const row of edit.models) patch(row, aiFields.models());
      }
      if (connection && Object.hasOwn(edit ?? {}, "keyMode") &&
          !ai.fields().find(field => field.key === "keyMode").options.some(option => option.value === edit.keyMode))
        throw invalid("密钥方式无效");
      if (connection && (action === "update" || action === "create") && own(edit, "provider")) {
        const provider = root.STConfig.aiProviders.find(item => item.id === edit.provider);
        if (!provider) throw invalid("AI 连接供应商无效");
        if (provider.id !== "custom" && prior?.provider !== provider.id) {
          const preset = ai.presetConnection(provider);
          for (const field of ["host", "keyMode", "keyName"]) if (!own(edit, field)) edit[field] = preset[field];
        }
      }
      const host = connection && typeof edit?.host === "string" ? edit.host : prior?.host;
      if (host && connection && own(edit ?? {}, "host")) ai.endpoint({ host });
      const provider = edit?.provider ?? prior?.provider;
      const scope = { host, ...(provider && { provider }) };
      const inputs = [];
      if (credential === "replace") inputs.push(credentialInput(change, "secret", scope, "key", t("settings_ai_apiKey", "API 密钥")));
      if (headerEdit === "replace") inputs.push(credentialInput(change, "headers", scope, "headers", t("settings_ai_customHeaders", "自定义请求头 JSON")));
      const credentialsChanged = connection && action === "update" &&
        ((own(edit, "provider") && prior.provider !== edit.provider) || ai.connectionOrigin(prior.host) !== ai.connectionOrigin(host));
      if (credential === "replace" && (edit?.keyMode ?? prior?.keyMode) === "none")
        throw invalid("当前密钥方式为不传递，请选择传递方式后再配置密钥");
      // 完全访问下只有单独更新当前连接的凭据可免额外确认，原有网关权限和连接测试仍然执行
      const directUpdate = direct && action === "update" && credential !== "clear" && headerEdit !== "clear" && !Object.keys(edit).length;
      const protectedFields = action === "delete" || credentialEdit || Boolean(headerEdit) || credentialsChanged ||
        ["host", "keyMode", "keyName", "protocol", "provider", "customReasoning"].some(key => own(value || {}, key));
      const permission = host && (protectedFields || action === "test" || action === "discover" || action === "create" ||
        connection && edit?.enabled === true) ? ai.hostPermissionPattern(host) : null;
      const requiresTest = connection && (action === "create" || action === "update" && ai.requiresConnectionTest(prior));
      const after = connection && (action === "update" || action === "create") ? {
        ...edit, ...((credentialEdit || credentialsChanged) && { key: credential === "replace"
          ? values.credentialSource(change) : t("common_clear", "清除") }),
        ...((headerEdit || credentialsChanged) && { headers: headerEdit === "replace"
          ? values.credentialSource(change) : t("common_clear", "清除") }),
      } : value;
      const note = requiresTest ? t("common_testConnection", "测试连接") : undefined;
      return plan(change, before, after, async (local, diagnostics) => {
        const draft = await aiState();
        if (prior) recheck(prior, record(draft.connections, identity));
        if (action === "order" && connection) recheck(previous.connections.map(item => item.id), draft.connections.map(item => item.id));
        const conn = identity && record(draft.connections, identity);
        const model = connection ? conn?.models[0] : conn && target && conn.models.find(item => item.id === target);
        if (action === "test" || action === "discover") {
          if (!conn) throw invalid("请选择 AI 连接");
          const service = { ...conn, ...(model ?? conn.models.find(model => model.id === draft.defaultModelId) ?? conn.models[0]),
            aiConcurrency: draft.aiConcurrency };
          if (action === "test") ai.validateConnection(service);
          const result = action === "test" ? await dependencies.testAi(service) : await dependencies.discoverAi(service);
          return { status: "completed", value: result };
        }
        let candidate = conn;
        if (connection && action === "create") {
          const id = aiId(draft), { models, ...data } = edit;
          if (!Array.isArray(models) || !models.length) throw invalid("新 AI 连接至少需要一个模型");
          const next = { id, enabled: true, ...data, models: [] };
          candidate = next;
          draft.connections.push(next);
          for (const row of models) next.models.push({ id: aiId(draft), revision: "draft", enabled: true, ...patch(row, aiFields.models()) });
          if (credentialEdit) next.key = credential === "replace" ? local.secret : "";
          if (headerEdit) next.headers = headerEdit === "replace" ? local.headers : undefined;
        } else if (connection && action === "update") {
          if (credentialsChanged) {
            conn.key = "";
            delete conn.headers;
          }
          Object.assign(conn, edit);
          if (credentialEdit) conn.key = credential === "replace" ? local.secret : "";
          if (headerEdit) conn.headers = headerEdit === "replace" ? local.headers : undefined;
        } else if (connection && action === "order") draft.connections = reorder(draft.connections, value);
        else if (connection && action === "delete") draft.connections = draft.connections.filter(item => item.id !== target);
        else if (action === "create") conn.models.push({ id: aiId(draft), revision: "draft", enabled: true, ...edit });
        else if (action === "update") {
          if (own(edit, "model") && edit.model !== model.model && model.customReasoning && !own(edit, "customReasoning"))
            throw invalid("模型已更换，请明确更新或清除自定义推理参数");
          for (const [key, value] of Object.entries(edit)) {
            if (value === null && ["contextWindow", "maxOutputTokens", "inputTypes", "customReasoning"].includes(key))
              delete model[key];
            else model[key] = value;
          }
        }
        else if (action === "order") conn.models = reorder(conn.models, value);
        else if (action === "delete") conn.models = conn.models.filter(item => item.id !== target);
        else if (action === "default") draft.defaultModelId = target;
        if (connection && ["create", "update"].includes(action)) {
          const selected = candidate.models.find(model => model.id === draft.defaultModelId) ?? candidate.models[0];
          ai.validateConnection({ ...candidate, ...selected });
          if (prior?.host !== candidate.host && prior?.models.some(model => model.customReasoning))
            throw invalid("网关已更换，请先清除原模型的自定义推理参数");
          if (requiresTest) await dependencies.testAi({ ...candidate, ...selected, aiConcurrency: draft.aiConcurrency });
        }
        const normalized = ai.serviceSettings(ai.normalizeDefaultModelId(draft));
        return publishResult(publicAi(verifySaved(await storage().setAi(normalized, { ...diagnostics, registryOnly: true }))));
      }, { inputs, permission, note, confirm: !directUpdate &&
        (protectedFields || requiresTest || ["default", "test", "discover"].includes(action)) });
    },
  };

  const aiSearch = {
    async get() { return { ...await storage().getAiSearchState(),
      providers: root.STConfig.aiSearchProviders.map(({ id, name }) => ({ id, name })) }; },
    async prepare(change, dependencies) {
      const { action, value, credential } = change;
      if (credential === "clear") throw invalid("请使用清除搜索服务操作");
      const previous = await storage().getAiSearch();
      const configuration = action === "clear" ? null : patch(value ?? (previous && { provider: previous.provider }), ["provider"]);
      const provider = configuration && root.STAI.searchProvider(configuration.provider);
      if (configuration && !provider) throw invalid("搜索服务提供商无效");
      const replacement = credential === "replace" || configuration && configuration.provider !== previous?.provider;
      const after = replacement ? { ...configuration, apiKey: values.credentialSource(change) } : configuration;
      return plan(change, await aiSearch.get(), after, async (local, diagnostics) => {
        recheck(previous, await storage().getAiSearch());
        const next = configuration ? { provider: configuration.provider, apiKey: replacement ? local.secret : previous?.apiKey } : null;
        root.STAI.normalizeSearchSettings(next);
        if (action === "test") return { status: "completed", value: await dependencies.testSearch(next) };
        await storage().setAiSearch(next, diagnostics);
        return publishResult(await aiSearch.get());
      }, { confirm: change.secret === undefined || configuration.provider !== previous?.provider,
        inputs: replacement ? [credentialInput(change, "secret", configuration, "apiKey")] : [],
        permission: action === "test" ? root.STAI.hostPermissionPattern(provider.endpoint) : null });
    },
  };

  const runAutomation = request => root.STBackgroundAutomation.execute(request);
  const automationFields = {
    workflows: ["name", "note", "paused", "variables", "steps", "inputParameters", "entryRow", "entryGroups"],
    prompts: ["name", "note", "enabled", "mode", "basic", "advanced", "toolIds", "tokenLocale", "tokens"],
    tools: ["name", "note", "enabled", "description", "variables", "steps", "parameters", "entryRow", "entryGroups"],
    libraries: ["name", "note", "paused", "description", "variables", "steps", "parameters", "outputs", "entryRow", "entryGroups"],
    triggers: ["name", "note", "enabled", "workflowId", "event", "conditions", "inputs", "busy", "maxRunMinutes"],
  };
  const automation = {
    async get({ entry, target, owner, cursor }, dependencies) {
      if (entry.key === "site-permissions") return runAutomation({ action: "site-permissions" });
      if (entry.key === "management") {
        if (target && cursor) throw invalid("运行记录详情不接受分页游标");
        const result = await dependencies.automationHistory(target, cursor);
        if (!target) return result;
        const { id, status, createdAt, updatedAt, workflow, trigger, error, summary } = result;
        return { id, status, createdAt, updatedAt, workflowName: workflow?.name, triggerName: trigger?.name, error, summary };
      }
      const bundle = await storage().getWorkflow();
      if (entry.key === "tool-key") {
        const tool = record(bundle.tools, owner), node = [...root.STWorkflow.walk(tool.steps)].find(item => item.id === target);
        if (!node?.keyHeader) throw invalid("请选择已声明本机密钥的工具指令");
        const result = await runAutomation(credentialRequest(bundle, tool, node, "tool-credential-length"));
        return { configured: result > 0 };
      }
      const data = bundle[entry.key];
      return { items: describeRecord(data, target), fields: editFields(entry.key, target ? record(data, target) : null) };
    },
    async prepare(change, dependencies) {
      const { entry, action, target, value, owner } = change, section = entry.key;
      if (section === "site-permissions") {
        const pattern = root.STAI.hostPermissionPattern(target);
        if (!pattern) throw invalid("请指定可识别的 HTTP/HTTPS 域名");
        return plan(change, undefined, pattern, async (_local, diagnostics) => {
          await diagnostics.beforeCloudWrite();
          if (action === "revoke") return publishResult(await runAutomation({ action: "remove-site-permission", pattern }));
          if (!await root.chrome.permissions.contains({ origins: [pattern] })) throw values.locked("浏览器未授予该站点权限");
          return publishResult({ pattern });
        }, { confirm: true, permission: action === "grant" ? pattern : null });
      }
      if (section === "management") return plan(change, undefined, target, async (_local, diagnostics) => {
        await diagnostics.beforeCloudWrite();
        const result = action === "reset"
          ? await root.STBackgroundAutomation.reset(diagnostics.operationId, { ...diagnostics, signal: dependencies.signal })
          : await runAutomation({ action: "stop-run", id: target });
        return publishResult(action === "reset" ? { revision: result.workflow.revision, steamPending: result.steamPending } : result);
      }, { confirm: true, ...(action === "reset" && { note: t("workflow_ui_restore_automation_defaults_warning",
        "将停止未完成的任务、试运行和相关工具审批，清除工作流、触发器、提示词、AI 工具、自定义库及工具专属 HTTP 密钥，再按当前语言导入出厂设置。失效的提示词绑定会恢复默认。运行记录和 AI 服务会保留。此操作无法撤销。") }) });
      const previous = await storage().getWorkflow();
      if (section === "tool-key") {
        const tool = record(previous.tools, owner), node = [...root.STWorkflow.walk(tool.steps)].find(item => item.id === target);
        if (!node?.keyHeader) throw invalid("请选择已声明本机密钥的工具指令");
        const after = { tool: tool.name, origin: node.origin, header: node.keyHeader,
          key: action === "clear" ? t("common_clear", "清除") : values.credentialSource(change) };
        return plan(change, undefined, after, async (local, diagnostics) => {
          await diagnostics.beforeCloudWrite();
          const request = credentialRequest(previous, tool, node, "tool-credential");
          await runAutomation({ ...request, value: action === "clear" ? "" : local.secret });
          return publishResult({ configured: action !== "clear" });
        }, { confirm: action === "clear", inputs: action === "update" ? [credentialInput(change, "secret", { owner, target })] : [] });
      }
      if (action === "import") return prepareImport(change, dependencies, previous);
      const old = action === "create" ? null : record(previous[section], target);
      if (action === "export") return plan(change, old.name, action, async () => {
        const current = record((await storage().getWorkflow())[section], target);
        recheck(old, current);
        const model = root.STAutomation;
        dependencies.deliverFile({ filename: current.id + model.definitionFiles[section].suffix,
          data: JSON.stringify(model.definitionPackage(section, current), null, 2) });
        return { status: "completed" };
      }, { confirm: true });
      if (action === "run") {
        if (!old.enabled || old.event.type !== "manual") throw invalid("请先选择已启用的手动触发器");
        if (previous.workflows.find(item => item.id === old.workflowId)?.paused === true)
          throw invalid(t("workflow_ui_workflow_paused", "工作流已停用"));
        const inputs = value === undefined ? {} : patch(value, ["inputs", "filterAppId"]);
        if (inputs.inputs !== undefined && !object(inputs.inputs)) throw invalid("手动触发器输入须为对象");
        return plan(change, { name: old.name, workflowId: old.workflowId }, inputs, async (_local, diagnostics) => {
          recheck(old, record((await storage().getWorkflow()).triggers, target));
          await diagnostics.beforeCloudWrite();
          const result = await runAutomation({ action: "manual-run", triggerId: target, ...inputs, inputs: inputs.inputs ?? {} });
          return { status: result.matched ? "completed" : "unchanged", value: result };
        }, { confirm: true });
      }
      const input = action === "create" || action === "update" ? patch(value, editFields(section, old)) : {};
      const model = root.STAutomation;
      const builtin = old && Object.hasOwn(model.definitionFiles, section) && (action === "update" || action === "delete") &&
        model.isBuiltinDefinition(section, old, (await model.loadPresetCatalog()).paths);
      if (builtin && action === "delete") throw values.locked(t("workflow_builtin_delete_locked", "内置条目不可删除，可停用"));
      const fork = builtin && action === "update" &&
        Object.entries(input).some(([field, next]) => field !== model.definitionStateKey(section) && !same(old[field], next));
      const nextValue = action === "update" ? { ...old, ...input } : action === "create" ? input : undefined;
      const references = action === "delete" && section === "prompts"
        ? await runAutomation({ action: "prompt-references", id: target, includeIds: true }) : undefined;
      const proposed = fork ? { ...nextValue, message: t("workflow_builtin_save_plan", "将另存为用户条目并停用原内置条目。") } : nextValue;
      return plan(change, old, references?.length ? { references: references.map(item => item.label) } : proposed, async (_local, diagnostics) => {
        const current = await storage().getWorkflow();
        if (previous.epoch !== current.epoch) throw changed();
        if (old) recheck(old, record(current[section], target));
        const next = snapshot(current);
        const items = next[section];
        let creation, promptDeletion, touched;
        if (action === "create" || action === "copy") {
          const id = root.STWorkflow.numericId(root.STAutomation.presetSections[section][1], items);
          const name = action === "copy" ? old.name + " " + t("common_copy", "副本") : input.name;
          const base = automationDraft(section, id, name, input);
          touched = { ...base, ...(action === "copy" && old), ...input, id, revision: 1 };
          if (action === "copy") touched.name = name;
          if (section === "tools" || section === "libraries") touched.executionId = crypto.randomUUID();
          delete touched.presetVersion;
          if (action === "copy" && section === "tools") {
            touched.enabled = false;
            delete touched.chatEnabled;
          }
          items.push(touched);
          creation = { section, id };
        }
        if (fork) {
          touched = model.forkBuiltinDefinition(next, section, items.findIndex(item => item.id === target), nextValue);
          creation = { section, id: touched.id };
        } else if (action === "update") Object.assign(record(items, target), input);
        if (action === "delete") {
          if (section === "prompts") {
            const refs = await runAutomation({ action: "prompt-references", id: target, includeIds: true });
            recheck(references, refs);
            promptDeletion = { id: target, referenceIds: refs.map(item => item.id) };
          }
          items.splice(items.findIndex(item => item.id === target), 1);
        }
        let saved, warning, steamPending = false;
        try {
          saved = verifySaved(await storage().setWorkflow(next, { ...diagnostics, creation, promptDeletion,
            onSteamPending: () => { steamPending = true; } }));
        } catch (error) {
          if (error.code !== "WORKFLOW_SAVED_SYNC_FAILED" || !error.savedWorkflow) throw error;
          saved = error.savedWorkflow;
          warning = error;
          root.STLoggerFactory.reportError(error, { domain: "extension", feature: "settings-tool", event: "automation-run-sync-failed",
            message: "配置已保存，更新运行状态失败", operationId: diagnostics.operationId, level: "error" });
        }
        const oldIds = new Set(current[section].map(item => item.id));
        const result = creation ? saved[section].find(item => !oldIds.has(item.id))
          : saved[section].find(item => item.id === target);
        if (creation && !result) throw new Error(t("workflow_builtin_copy_missing", "保存结果中找不到新的用户条目"));
        const message = fork ? model.builtinSavedMessage(section, result.name) : "";
        // 聊天中断时，既有回执只保留目标、状态和原因，副本标识随原因一并保留
        const reason = [message && `${message} (${result.id})`, warning?.message].filter(Boolean).join("\n");
        return { ...publishResult(result ?? { id: target, deleted: action === "delete" }),
          ...(fork && { [section === "tools" ? "pausedToolId" : "pausedId"]: target, message }),
          ...(warning && { status: "partial", code: warning.code }),
          ...(reason && { reason }),
          ...(steamPending && { steamPending }) };
      }, { confirm: true });
    },
  };

  function editFields(section, existing) {
    return [...new Set([...automationFields[section], ...Object.keys(existing ?? {})
      .filter(key => !["id", "executionId", "revision", "presetVersion", "presetToolId"].includes(key))])];
  }

  function prepareImport(change, context, before) {
    const section = change.entry.key, model = root.STAutomation;
    if (change.target !== undefined && !["copy", "update"].includes(change.target))
      throw invalid("导入目标只能选择另存副本或更新同编号定义");
    return plan(change, undefined, change.target ?? "import", async (local, diagnostics) => {
      let definition;
      try {
        definition = model.readDefinitionPackage(section, JSON.parse(local.file));
      } catch (error) {
        root.STLoggerSchema.markJsonError(error);
        if (error instanceof SyntaxError) throw invalid("文件内容须为有效 JSON", { cause: error });
        throw error;
      }
      const current = await storage().getWorkflow();
      if (current.epoch !== before.epoch) throw changed();
      const existing = section !== "workflows" && current[section].find(item => item.id === definition.id);
      const { paths } = await model.loadPresetCatalog();
      const factory = section === "tools" ? model.isPresetId(section, definition.id) : existing
        ? model.isBuiltinDefinition(section, existing, paths) : model.isBuiltinId(section, definition.id, paths);
      if (factory && change.target === "update") throw invalid(t("workflow_builtin_copy_required", "内置条目请另存为用户条目"));
      if (existing && !change.target && !factory) throw invalid("编号已存在，请指定另存副本或更新同编号定义");
      if (!existing && change.target === "update") throw invalid("不存在可更新的同编号定义");
      const decision = await context.requestApproval({ operations: [], parameters: {}, items: [],
        settings: [{ label: label(change.entry), action: "import", before: existing?.name, after: definition }] });
      if (!decision || decision.approved === false) return { status: "skipped" };
      const next = snapshot(current), rows = next[section];
      const updating = change.target === "update";
      if (updating) rows[rows.findIndex(item => item.id === definition.id)] = definition;
      else {
        if (section === "workflows" || change.target === "copy" || factory) {
          definition.id = root.STWorkflow.numericId(model.presetSections[section][1], rows);
          definition.revision = 1;
          if (section === "tools" || section === "libraries") definition.executionId = crypto.randomUUID();
        }
        rows.push(definition);
      }
      if (section === "tools") {
        definition.enabled = false;
        delete definition.chatEnabled;
      }
      if (!updating) delete definition.presetVersion;
      const creation = !updating && { section, id: definition.id, retainId: section !== "workflows" && change.target !== "copy" && !factory };
      const saved = verifySaved(await storage().setWorkflow(next, { ...diagnostics, ...(creation && { creation }) }));
      return publishResult({ section, revision: saved.revision });
    }, { confirm: true, inputs: [localFile(change, "file", label(change.entry))] });
  }

  function credentialRequest(bundle, tool, node, action) {
    return { action, toolId: tool.id, nodeId: node.id, origin: node.origin, header: node.keyHeader,
      revision: tool.revision, executionId: tool.executionId, epoch: bundle.epoch };
  }

  function automationDraft(section, id, name, fields) {
    const model = root.STAutomation;
    switch (section) {
      case "workflows": return model.newWorkflow(id, name);
      case "tools": return model.newTool(name);
      case "libraries": return model.newLibrary(name);
      case "triggers": return model.newTrigger(id, fields.workflowId, name);
      case "prompts": return root.STPromptPlans.create(id, name);
    }
    throw invalid("自动化配置类型无效");
  }

  const adapters = { links, prices, review: rules, ai, "ai-search": aiSearch, automation };

  root.STBackgroundSettingsResources = Object.freeze({ adapters, plan, patch, localFile, publishResult, recheck,
    describeRecord, verifySaved });
})(globalThis);
