/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 自动化配置、条件与有限分支流程契约
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";
  const { channel: CHANNEL, checkIntervalMs: CHECK_INTERVAL_MS, matchesEvent: triggered } = root.STConfig.nativeAutomation;
  const KEY = root.STConfig.automationConfigKey,
    ROUTE = "AUTOMATION",
    PREVIEW_CHANNEL = "steam-buff-workflow-preview",
    VERSION = 8;
  const triggerTypes = new Set(["manual", "added", "installed", "schedule"]);
  const isTriggerType = type => triggerTypes.has(type);
  const DEFAULT_LANGUAGE = "chinese_simplified";
  const STEP_STATES = Object.freeze({ success: "成功", failed: "失败", skipped: "跳过" });
  const NOTICE_TYPES = Object.freeze({ info: "普通", success: "成功", warning: "警告", error: "错误" });
  const RANGES = Object.freeze([
    ["30m", "最近 30 分钟", 1800],
    ["1h", "最近 1 小时", 3600],
    ["6h", "最近 6 小时", 21600],
    ["12h", "最近 12 小时", 43200],
    ["24h", "最近 24 小时", 86400],
    ["3d", "最近 3 天", 259200],
    ["7d", "最近 7 天", 604800],
    ["14d", "最近 14 天", 1209600],
    ["30d", "最近 30 天", 2592000],
    ["next1d", "未来 1 天", 86400],
    ["next3d", "未来 3 天", 259200],
    ["next7d", "未来 7 天", 604800],
    ["next30d", "未来 30 天", 2592000],
  ]);
  const OPS = Object.freeze({
    equals: "等于",
    notEquals: "不等于",
    contains: "包含",
    notContains: "不包含",
    startsWith: "以…开头",
    endsWith: "以…结尾",
    regex: "正则匹配",
    empty: "为空",
    notEmpty: "不为空",
    gt: "大于",
    gte: "大于等于",
    lt: "小于",
    lte: "小于等于",
    between: "范围内",
    unknown: "未提供",
  });
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const group = () => ({ op: "all", children: [] });
  function id(value, label = "ID") {
    if (typeof value !== "string" || !value.trim() || value.length > 200)
      throw new TypeError(`${label}无效`);
    return value;
  }
  function* conditionFields(item) {
    if (item.children) { for (const child of item.children) yield* conditionFields(child); }
    else yield item.field;
  }
  const taskFields = Object.freeze(["logged_in", "has_family"]);
  /** 编辑、导入和执行按同一事件来源选择字段。手动运行可同时提供筛选游戏与当前账号 */
  function triggerConditionFields(type) {
    if (type === "schedule") return taskFields;
    const game = [...Object.keys(root.STWorkflowFields.labels), "target_name", "achievement_language", "untranslated_count", "achievement_count"];
    return type === "manual" ? game.concat(taskFields) : game;
  }
  function operators(field) {
    const kind = root.STWorkflowFields.kind(field);
    return kind === "number"
      ? ["equals", "notEquals", "gt", "gte", "lt", "lte", "between", "unknown"]
      : kind === "date"
        ? ["between", "unknown"]
        : kind === "boolean"
          ? ["equals", "notEquals"]
          : [
              "equals",
              "notEquals",
              "contains",
              "notContains",
              "startsWith",
              "endsWith",
              "regex",
              "empty",
              "notEmpty",
              "unknown",
            ];
  }
  function setTerms(value) {
    return String(value ?? "").split(/[,，]/).map((item) => item.trim()).filter(Boolean);
  }
  /** 允许停用的旧配置保留待补的值，结构错误始终拒绝 */
  const filterError = (message, messageKey) => Object.assign(new TypeError(message), { messageKey });
  function validateCondition(condition, { allowBlank = false, available } = {}) {
    if (!condition || typeof condition !== "object") throw filterError("筛选条件无效", "workflow_error_filter");
    if (["all", "any"].includes(condition.op)) {
      if (Object.hasOwn(condition, "field") || !Array.isArray(condition.children))
        throw filterError("条件组需要条件列表", "workflow_error_filter_group");
      let complete = true;
      for (const child of condition.children)
        if (!validateCondition(child, { allowBlank, available })) complete = false;
      return complete;
    }
    if (
      Object.hasOwn(condition, "children") ||
      (available ? !available.includes(condition.field) : !root.STWorkflowFields.valid(condition.field)) ||
      !operators(condition.field).includes(condition.op)
    )
      throw filterError("条件字段或关系无效", "workflow_error_filter_op");
    if (condition.op === "regex" && (typeof condition.value !== "string" || !condition.value.trim()))
      throw filterError("请输入正则表达式", "workflow_error_filter_regex");
    const kind = root.STWorkflowFields.kind(condition.field);
    if (
      condition.op === "between" &&
      kind === "date" &&
      !RANGES.some(
        ([key]) =>
          key === condition.preset && (condition.field === "date_release" || !key.startsWith("next")),
      )
    )
      throw filterError("日期范围无效", "workflow_error_filter_date");
    if (kind === "number" && condition.op !== "unknown") {
      const values = condition.op === "between" ? [condition.min, condition.max] : [condition.value];
      if (
        values.some((value) => typeof value !== "number" || !Number.isFinite(value)) ||
        (condition.op === "between" && condition.min > condition.max)
      )
        throw filterError("数值范围无效", "workflow_error_filter_range");
    }
    if (["unknown", "empty", "notEmpty", "between"].includes(condition.op)) return true;
    if (condition.values !== undefined && (!Array.isArray(condition.values) ||
      (condition.values.length && (condition.value !== undefined || condition.values.length > 1 && !(kind === "set" && ["equals", "notEquals"].includes(condition.op))))))
      throw filterError("匹配条件的值格式无效", "workflow_error_filter");
    const value = condition.values?.length ? condition.values[0] : condition.value;
    if (kind === "boolean" && typeof value !== "boolean")
      throw filterError("登录和家庭状态需要布尔值", "workflow_error_filter");
    const choices = kind === "set" && ["equals", "notEquals"].includes(condition.op)
      ? (condition.values?.length ? condition.values : setTerms(condition.value))
      : [value];
    if (choices.length && choices.every((item) => item != null && String(item).trim())) return true;
    if (!allowBlank) throw filterError("请填写匹配条件的值", "workflow_error_filter_value");
    return false;
  }
  function missing(field) {
    return Object.assign(
      new Error(`${root.STWorkflowFields.labels[field] || root.STWorkflowFields.task[field]}数据不可用`),
      { code: "AUTOMATION_DATA_UNAVAILABLE", field },
    );
  }
  /** 相对日期预设的毫秒闭区间，扫描与规则匹配使用同一边界 */
  function dateWindow(preset, time) {
    const range = RANGES.find(([key]) => key === preset);
    if (!range) throw missing("date_added");
    const offset = range[2] * 1000;
    return preset.startsWith("next") ? [time, time + offset] : [time - offset, time];
  }
  function inRange(value, preset, time) {
    if (!Number.isFinite(value)) throw missing("date_added");
    const [start, end] = dateWindow(preset, time);
    return value >= start && value <= end;
  }
  /** 上层传入已确认的字段/标签快照；缺失是未知状态，不作为否定关系的命中依据 */
  function match(condition, context, now = Date.now()) {
    if (condition.op === "all") {
      let failure = null;
      for (const child of condition.children) {
        try {
          if (!match(child, context, now)) return false;
        } catch (error) {
          if (error.code !== "AUTOMATION_DATA_UNAVAILABLE") throw error;
          failure = error;
        }
      }
      if (failure) throw failure;
      return true;
    }
    if (condition.op === "any") {
      let failure = null;
      for (const child of condition.children) {
        try {
          if (match(child, context, now)) return true;
        } catch (error) {
          if (error.code !== "AUTOMATION_DATA_UNAVAILABLE") throw error;
          failure = error;
        }
      }
      if (failure) throw failure;
      return false;
    }
    const available =
      Object.hasOwn(context.fields, condition.field) && context.fields[condition.field] !== undefined;
    if (condition.op === "unknown") return !available;
    if (!available) throw missing(condition.field);
    const raw = context.fields[condition.field],
      kind = root.STWorkflowFields.kind(condition.field),
      values = Array.isArray(raw) ? raw : [raw];
    if (condition.op === "empty") return !values.some((value) => value !== null && String(value).trim());
    if (condition.op === "notEmpty")
      return values.some((value) => value !== null && String(value).trim());
    if (kind === "date") return inRange(raw, condition.preset, now);
    if (kind === "number") {
      if (raw === null || !Number.isFinite(Number(raw))) throw missing(condition.field);
      const number = Number(raw),
        wanted = Number(condition.value);
      if (condition.op === "between")
        return number >= Number(condition.min) && number <= Number(condition.max);
      return {
        equals: () => number === wanted,
        notEquals: () => number !== wanted,
        gt: () => number > wanted,
        gte: () => number >= wanted,
        lt: () => number < wanted,
        lte: () => number <= wanted,
      }[condition.op]();
    }
    const wanted =
      Array.isArray(condition.values) && condition.values.length ? condition.values : [condition.value];
    if (kind === "boolean") {
      if (typeof raw !== "boolean") throw missing(condition.field);
      return condition.op === "equals" ? raw === wanted[0] : raw !== wanted[0];
    }
    if (kind === "set" && ["equals", "notEquals"].includes(condition.op)) {
      const terms = setTerms(condition.value);
      const wantedValues = condition.values?.length ? condition.values : terms;
      const candidates = [...values, ...(context.labels?.[condition.field] || [])].map((value) =>
        String(value).toLocaleLowerCase(),
      );
      const found = wantedValues.some((value) => candidates.includes(String(value).toLocaleLowerCase()));
      return condition.op === "notEquals" ? !found : found;
    }
    const candidates = (context.labels?.[condition.field] || values)
      .filter((value) => value !== null)
      .map(String);
    const query = String(condition.value ?? wanted[0] ?? "").toLocaleLowerCase();
    if (condition.op === "regex") throw new Error("正则条件必须在隔离工作线程中执行");
    const selectedId = ["contains", "notContains"].includes(condition.op) &&
      root.STWorkflowFields.filterChoices[condition.field]?.some(([id]) => id === query) &&
      values.some(value => value === query);
    const found = selectedId || candidates.some((value) =>
      condition.op === "startsWith"
        ? value.toLocaleLowerCase().startsWith(query)
        : condition.op === "endsWith"
          ? value.toLocaleLowerCase().endsWith(query)
          : ["contains", "notContains"].includes(condition.op)
            ? value.toLocaleLowerCase().includes(query)
            : value.toLocaleLowerCase() === query,
    );
    return ["notEquals", "notContains"].includes(condition.op) ? !found : found;
  }
  async function matchAsync(condition, context, regex, now = Date.now()) {
    if (condition.children) {
      let unavailable = null;
      for (const child of condition.children) {
        try {
          const found = await matchAsync(child, context, regex, now);
          if (condition.op === "all" && !found) return false;
          if (condition.op === "any" && found) return true;
        } catch (error) {
          if (error.code !== "AUTOMATION_DATA_UNAVAILABLE") throw error;
          unavailable = error;
        }
      }
      if (unavailable) throw unavailable;
      return condition.op === "all";
    }
    if (context.ensure) await context.ensure(condition.field);
    if (condition.op !== "regex") return match(condition, context, now);
    if (!Object.hasOwn(context.fields, condition.field)) throw missing(condition.field);
    const value = context.labels?.[condition.field] || context.fields[condition.field];
    return regex(condition.value, (Array.isArray(value) ? value : [value]).map(String));
  }
  const engine = root.STWorkflow;
  const walkSteps = engine.walk;
  const definitionStateKey = section => section === "tools" ? "enabled" : "paused";
  const definitionEnabled = definition => Boolean(definition &&
    (engine.isToolId(definition.id) ? definition.enabled === true : definition.paused !== true));
  function setDefinitionEnabled(section, definition, enabled) {
    definition[definitionStateKey(section)] = section === "tools" ? enabled : !enabled;
  }
  function newWorkflow(id = "wf-1", name = "未命名工作流") { return { id, name, revision: 1, variables: [], steps: [] }; }
  const TOOL_CREDENTIALS_KEY = "st.automation.tool-credentials.v1";
  const TOOL_LIBRARY_VERSION = 1;
  const toolTypes = Object.freeze(["string", "integer", "number", "boolean", "array", "object"]);
  function newTool(name) {
    return { ...newWorkflow(engine.numericId("tool-"), name), executionId: crypto.randomUUID(),
      enabled: true, description: "", parameters: [] };
  }
  function newLibrary(name) {
    const library = { ...newWorkflow(engine.numericId("lib-"), name), executionId: crypto.randomUUID(),
      description: "", parameters: [], outputs: [] };
    library.steps.push(engine.createNode("library-return", library));
    return library;
  }
  const isPackagedProviderTool = tool => Boolean(tool && root.STAI.isPresetChatTool(tool.id) && tool.presetToolId === tool.id);
  const toolOperations = tool => root.STAI.factoryTool(tool?.presetToolId)?.operations;
  function providerId(tool, operation) {
    const operations = toolOperations(tool);
    const key = typeof operations === "string" ? operations : operations && Object.hasOwn(operations, operation) ? operations[operation] : null;
    return key ? root.STAI.PROVIDER_TOOL_IDS[key] : null;
  }
  const isDirectTool = tool => Boolean(tool?.steps && [...engine.walk(tool.steps, true, true)].some(node => engine.directSteamToolId(node.action)));
  const isWalletTool = tool => toolOperations(tool) === "wallet_redeem";
  function requiresChat(tool, operation) {
    const operations = toolOperations(tool);
    if (!operations || typeof operations === "string") return isDirectTool(tool);
    return (operation === undefined ? Object.keys(operations) : [operation])
      .every(action => root.STAI.isDirectSteamTool(providerId(tool, action)));
  }
  const toolConfigError = (message, messageKey) => Object.assign(new TypeError(message), { code: "WORKFLOW_CONFIG_INVALID", messageKey });
  function toolParameters(parameters) {
    if (!Array.isArray(parameters)) throw toolConfigError("工具输入列表无效", "workflow_tool_invalid_parameters");
    const names = new Set();
    return parameters.map(parameter => {
      if (!parameter || typeof parameter.name !== "string" || !/^[\p{L}_][\p{L}\p{N}_-]*$/u.test(parameter.name) ||
        ["__proto__", "constructor", "prototype"].includes(parameter.name) || names.has(parameter.name) ||
        !toolTypes.includes(parameter.type) || typeof parameter.required !== "boolean" || typeof parameter.description !== "string")
        throw toolConfigError("工具输入名称、类型或必填设置无效", "workflow_tool_invalid_parameters");
      names.add(parameter.name);
      const { name, type, required, description, variableId } = parameter;
      return { name, type, required, description, ...(variableId !== undefined && { variableId }) };
    });
  }
  function toolDefinition(tool) {
    if (!engine.isToolId(tool?.id) || typeof tool.executionId !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(tool.executionId) ||
      typeof tool.enabled !== "boolean" ||
      typeof tool.description !== "string" || !tool.description.trim())
      throw toolConfigError("请填写工具描述", "workflow_tool_incomplete_definition");
    return toolParameters(tool.parameters);
  }
  function requireToolResult(tool) {
    if (![...engine.walk(tool.steps, true)].some(node => node.action === "tool-return"))
      throw toolConfigError("请插入「返回工具结果」指令", "workflow_tool_missing_return");
  }
  function directStoreInstruction(tool, operation) {
    const id = providerId(tool, operation);
    if (!root.STAI.isDirectSteamTool(id)) return null;
    const entry = engine.entryInstruction("tool")?.id;
    const steps = operationSteps(tool, operation).filter(node => !node.disabled && node.action !== entry && node.action !== "comment" && node.kind !== "fold");
    if (steps.length !== 2 || steps[1].action !== "tool-return") return null;
    return engine.directSteamToolId(steps[0].action) === id ? steps[0] : null;
  }

  function operationSteps(tool, operation) {
    const operations = toolOperations(tool);
    if (!operations || typeof operations === "string") return tool.steps;
    const dispatch = tool.steps.find(node => node.id === "step-operation-dispatch" && node.kind === "if" && !node.disabled);
    const variable = tool.parameters.find(parameter => parameter.name === "operation")?.variableId;
    const branches = dispatch?.branches.filter(({ condition }) => {
      const left = engine.activeValue(condition.left), right = engine.activeValue(condition.right);
      return condition.op === "equals" && left?.source === "variable" && left.id === variable && left.path.length === 0 &&
        right?.literal === operation;
    });
    if (branches?.length !== 1)
      throw Object.assign(toolConfigError("请检查「操作」参数与对应 IF 分支的绑定", "workflow_tool_operation_binding"), { nodeId: dispatch?.id });
    return tool.steps.flatMap(node => node === dispatch ? branches[0].steps : [node]);
  }

  function walletCodeBinding(tool, steps = engine.walk(tool.steps, true, true)) {
    const parameter = tool.parameters.find(item => item.name === "code" && item.type === "string" && item.required);
    if (!parameter) return null;
    for (const node of steps) {
      if (node.action !== "steam-wallet-redeem") continue;
      const value = engine.activeValue(node.code);
      if (value?.source === "variable" && value.id === parameter.variableId && value.path?.length === 0) return node;
    }
    return null;
  }

  function boundVariables(steps) {
    const bound = new Set();
    for (const node of engine.walk(steps, true, true)) for (const ref of engine.nodeReferences(node))
      if (ref.source === "variable") bound.add(ref.id);
    return bound;
  }

  function requireBoundToolInputs(tool) {
    if (!toolOperations(tool) || !Array.isArray(tool.parameters) || tool.parameters.some(parameter => !parameter)) return;
    const steps = [...engine.walk(tool.steps, true, true)];
    const bound = boundVariables(tool.steps);
    const wallet = isWalletTool(tool);
    if (wallet && !walletCodeBinding(tool, steps)) throw Object.assign(
      toolConfigError("请绑定 AI 传入的充值码参数", "workflow_error_wallet_binding"),
      { nodeId: steps.find(node => node.action === "steam-wallet-redeem")?.id, field: "code" });
    const unused = tool.parameters.find(parameter => !bound.has(parameter.variableId));
    if (unused) throw Object.assign(toolConfigError("请绑定或移除未使用的工具参数「" + unused.name + "」", "workflow_tool_unbound_input"), {
      messageParams: { name: unused.name }, nodeId: steps.find(node => engine.providerQueries[node.action]?.filter ||
        engine.directSteamToolId(node.action))?.id,
    });
  }
  /** 工具元数据和返回结果使用与正式保存相同的检查，编辑器另外定位各指令错误 */
  function toolDiagnostics(tool) {
    const issues = [];
    for (const check of [toolDefinition, requireToolResult, requireBoundToolInputs]) {
      try { check(tool); }
      catch (error) { if (error.code !== "WORKFLOW_CONFIG_INVALID") throw error; issues.push(error); }
    }
    return issues;
  }
  /** 验证工具定义和指令能力，保存、导入和试运行共用 */
  function validateTool(tool, { structureOnly = false } = {}) {
    const parameters = toolDefinition(tool);
    const { id, name, revision, executionId, enabled, chatEnabled, description, note, variables, steps, folds, entryRow, entryGroups, presetToolId, presetVersion } = tool;
    if (chatEnabled !== undefined && typeof chatEnabled !== "boolean")
      throw toolConfigError("AI 工具的聊天使用状态无效");
    if (presetToolId !== undefined && (!root.STAI.factoryTool(presetToolId) ||
        isPresetId("tools", id) && presetToolId !== id))
      throw toolConfigError("工具预设来源无效", "workflow_tool_invalid_parameters");
    validatePresetVersion(presetVersion);
    const definition = clone({ id, name, revision, executionId, enabled, description, note, parameters, variables, steps,
      ...(presetToolId !== undefined && { presetToolId }), ...(presetVersion !== undefined && { presetVersion }), ...(folds ? { folds } : {}),
      ...(entryRow !== undefined && { entryRow }), ...(entryGroups !== undefined && { entryGroups }),
      ...(chatEnabled === true && !root.STAI.isPresetChatTool(id) && { chatEnabled }) });
    engine.migrateToolArgumentSources(definition);
    engine.validate(definition, { structureOnly });
    requireToolResult(definition);
    if (!structureOnly) {
      const operations = toolOperations(definition);
      if (operations && typeof operations !== "string") {
        if (!definition.parameters.some(parameter => parameter.name === "operation" && parameter.type === "string" && parameter.required))
          throw toolConfigError("请绑定必填的「操作」参数", "workflow_tool_operation_binding");
        for (const operation of Object.keys(operations)) operationSteps(definition, operation);
      }
      requireBoundToolInputs(definition);
    }
    return definition;
  }

  function forkFactoryTool(current, edited) {
    const { id, executionId } = newTool(edited.name);
    const fork = { ...edited, id, executionId, revision: 1, presetToolId: current.presetToolId,
      chatEnabled: edited.chatEnabled ?? root.STAI.isChatTool(current) };
    delete fork.presetVersion;
    return validateTool(fork);
  }
  const libraryDefinitionError = () => toolConfigError("自定义库的名称、输入或输出定义无效", "workflow_library_definition_invalid");
  function librarySourceMatches(type, source) {
    const target = engine.parameterVariableType(type);
    return type === "any" || source === "any" || target === source || (target === "object" && source === "result");
  }
  function libraryOutputs({ outputs, variables }) {
    if (!Array.isArray(outputs)) throw libraryDefinitionError();
    const outputIds = new Set(), outputNames = new Set();
    return outputs.map(field => {
      if (!field || typeof field.id !== "string" || !/^out-\d+$/.test(field.id) || outputIds.has(field.id) ||
          typeof field.name !== "string" || !field.name.trim() || outputNames.has(field.name) ||
          ["__proto__", "constructor", "prototype"].includes(field.name) ||
          ![...toolTypes, "any"].includes(field.type) || typeof field.description !== "string" ||
           !Array.isArray(variables) || !variables.some(item => item.id === field.variableId && librarySourceMatches(field.type, item.type)))
        throw libraryDefinitionError();
      outputIds.add(field.id); outputNames.add(field.name);
      return { id: field.id, name: field.name, type: field.type, description: field.description, variableId: field.variableId };
    });
  }
  function validateLibrary(library, { structureOnly = false } = {}) {
    if (!engine.isLibraryId(library?.id) || typeof library.description !== "string")
      throw libraryDefinitionError();
    const { id, name, revision, executionId, paused, description, note, variables, steps, folds, entryRow, entryGroups, presetVersion } = library;
    validatePresetVersion(presetVersion);
    if (paused !== undefined && typeof paused !== "boolean") throw libraryDefinitionError();
    if (executionId !== undefined && (typeof executionId !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(executionId)))
      throw libraryDefinitionError();
    // 旧库的 enabled 字段曾被忽略，独立的 paused 字段才用于实际停用
    const definition = clone({ id, name, revision, description, note, ...(paused !== undefined && { paused }), parameters: toolParameters(library.parameters),
      outputs: libraryOutputs(library), variables, steps, ...(executionId !== undefined && { executionId }), ...(presetVersion !== undefined && { presetVersion }),
      ...(folds ? { folds } : {}), ...(entryRow !== undefined && { entryRow }), ...(entryGroups !== undefined && { entryGroups }) });
    engine.migrateToolArgumentSources(definition);
    engine.validate(definition, { structureOnly });
    if (![...engine.walk(definition.steps, true)].some(node => node.action === "library-return"))
      throw toolConfigError("请插入「指令输出」", "workflow_library_output_missing");
    return definition;
  }
  function libraryBindingIssue(library, node, workflow) {
    if (!library) return toolConfigError("找不到自定义库，请重新选择", "workflow_library_missing");
    const inputs = new Map(library.parameters.map(field => [field.variableId, field]));
    const outputs = new Map(library.outputs.map(field => [field.id, field]));
    const invalid = name => Object.assign(toolConfigError("库字段绑定无效：" + name, "workflow_library_field_invalid"), { messageParams: { name } });
    for (const field of inputs.values()) {
      if (!Object.hasOwn(node.libraryInputs, field.variableId)) {
        if (field.required) return Object.assign(toolConfigError("请填写必填参数「" + field.name + "」", "workflow_library_required_input"),
          { messageParams: { name: field.name } });
        continue;
      }
      const value = engine.activeValue(node.libraryInputs[field.variableId]);
      if (Object.hasOwn(value || {}, "literal") && !parameterAccepts(field.type, value.literal)) return invalid(field.name);
      const target = engine.parameterVariableType(field.type);
      if (value?.template && target !== "text") return invalid(field.name);
      if (value?.source === "variable" && value.path.length === 0) {
        const source = workflow.variables.find(variable => variable.id === value.id)?.type;
        if (!librarySourceMatches(field.type, source)) return invalid(field.name);
      }
    }
    for (const id of Object.keys(node.libraryInputs)) if (!inputs.has(id)) return invalid(id);
    for (const [id, target] of Object.entries(node.libraryOutputs)) {
      const field = outputs.get(id), variable = workflow.variables.find(item => item.id === target);
      if (!field || !variable || (field.type !== "any" && !["any", engine.parameterVariableType(field.type)].includes(variable.type)))
        return invalid(field?.name || id);
    }
    return null;
  }
  function parameterAccepts(type, value) {
    if (value === undefined) return false;
    switch (type) {
      case "any": return true;
      case "integer": return Number.isSafeInteger(value);
      case "number": return Number.isFinite(value);
      case "object": return !!value && typeof value === "object" && !Array.isArray(value);
      case "list": case "array": return Array.isArray(value);
      case "text": case "string": return typeof value === "string";
      case "boolean": return typeof value === "boolean";
      default: return false;
    }
  }
  const commonEventFields = { id: "text", type: "text" };
  const gameEventFields = { ...commonEventFields, game: "object", "game.official": "text", "game.appid": "integer", appid: "integer" };
  const eventFields = {
    added: gameEventFields,
    installed: { ...gameEventFields, phase: "text" },
    schedule: { ...commonEventFields, scheduledAt: "number", at: "number", unconfirmed: "boolean" },
  };
  const triggerEventPaths = type => Object.keys(eventFields[type] || {}).map(key => key.split("."));
  function eventParameterType(eventType, path) {
    if (!Object.hasOwn(eventFields, eventType)) return null;
    if (!path.length) return "object";
    const key = path.join("."), fields = eventFields[eventType];
    return Object.hasOwn(fields, key) && key.split(".").length === path.length ? fields[key] : null;
  }
  function triggerParameterIssue({ name, type }, binding, eventType, allowMissing) {
    const issue = (message, key, params = { name }) => Object.assign(toolConfigError(message, key), { messageParams: params });
    const value = engine.activeValue(binding);
    if (!value) return allowMissing ? null : issue("缺少触发参数：" + name, "workflow_parameter_missing");
    for (const ref of engine.references(value)) {
      if (ref.source === "input" && eventParameterType(eventType, ref.path)) continue;
      const path = ref.path.join(".");
      return issue("当前触发方式无法提供参数「" + name + "」的来源", "workflow_format_source_unavailable", { name, path });
    }
    const actualType = value.template ? "text" : value.source === "input" ? eventParameterType(eventType, value.path) : null;
    const matchesType = !actualType || type === "any" || type === actualType || (type === "number" && actualType === "integer");
    if (!matchesType || (Object.hasOwn(value, "literal") && !parameterAccepts(type, value.literal)))
      return issue("触发参数类型不符：" + name, "workflow_parameter_type");
    return null;
  }
  function inputBindingIssue(workflow, inputs, eventType, { allowMissing = false } = {}) {
    for (const parameter of workflow.inputParameters ?? []) {
      const issue = triggerParameterIssue(parameter, inputs[parameter.variableId], eventType, allowMissing);
      if (issue) return issue;
    }
    return null;
  }
  function workflowArguments(workflow, input) {
    engine.validateEntryPosition(workflow);
    for (const { name, type, variableId } of workflow.inputParameters ?? []) {
      if (!Object.hasOwn(input, variableId))
        throw Object.assign(toolConfigError("缺少触发参数：" + name, "workflow_parameter_missing"), { messageParams: { name } });
      if (!parameterAccepts(type, input[variableId]))
        throw Object.assign(toolConfigError("触发参数类型不符：" + name, "workflow_parameter_type"), { messageParams: { name } });
    }
    return input;
  }
  function filterProperties(tool, kind, operation) {
    const rules = root.STWorkflowFields.query;
    const properties = rules.schema(kind, true), bindings = new Map();
    const names = new Map(tool.parameters.map(parameter => [parameter.variableId, parameter.name]));
    for (const node of engine.walk(operationSteps(tool, operation), true, true)) {
      if (engine.providerQueries[node.action]?.filter !== kind) continue;
      for (const [field, source] of Object.entries({ ...node.filterBindings, sortBy: node.sortBy, direction: node.direction, limit: node.limit })) {
        const ref = engine.activeValue(source);
        const name = ref?.source === "variable" && ref.path.length === 0 ? names.get(ref.id) : undefined;
        if (!name) continue;
        if (!bindings.has(name)) bindings.set(name, new Set());
        bindings.get(name).add(field);
      }
    }
    return Object.fromEntries([...bindings].map(([name, fields]) => {
      const [field] = fields;
      const description = fields.size !== 1 || field !== name
        ? "Bound filter inputs: " + [...fields].join(", ") : undefined;
      const property = fields.size === 1 ? { ...properties[field] } : {};
      if (description) property.description = description;
      return [name, property];
    }));
  }

  function providerProperties(tool, provider, operation) {
    const { PROVIDER_TOOL_IDS: ids } = root.STAI;
    if (provider === ids.library || provider === ids.wishlist)
      return filterProperties(tool, provider === ids.library ? "library" : "wishlist", operation);
    if (provider === ids.search) return root.STAI.STORE_SEARCH_PROPERTIES;
    return root.STAI.steamProvider(provider)?.properties ?? {};
  }

  // 错误只引用已声明的字段和行号，不回显输入正文
  function matchesToolProperty(value, property, path) {
    if (property.anyOf && !property.anyOf.some(choice => matchesToolProperty(value, choice))) return false;
    if (!property.type) return true;
    if (property.type === "null") return value === null;
    if (!parameterAccepts(property.type, value)) return false;
    if (property.enum && !property.enum.includes(value)) return false;
    if (property.type === "integer" || property.type === "number")
      return (property.minimum === undefined || value >= property.minimum) &&
        (property.maximum === undefined || value <= property.maximum);
    if (property.type === "string") return (!property.minLength || value.trim().length >= property.minLength) &&
      (property.maxLength === undefined || value.length <= property.maxLength) &&
      (!property.pattern || new RegExp(property.pattern).test(value));
    if (property.type === "array") return value.length >= (property.minItems ?? 0) && (!property.items || value.every((item, index) =>
      matchChild(item, property.items, path && path + "[" + index + "]")));
    if (property.type === "object") {
      for (const key of property.required ?? []) {
        if (Object.hasOwn(value, key)) continue;
        if (path) throw invalidToolInput("缺少工具参数：" + path + "." + key);
        return false;
      }
      if (!property.properties) return true;
      for (const [key, entry] of Object.entries(value)) {
        if (!Object.hasOwn(property.properties, key)) {
          if (path) throw invalidToolInput(path + " 只接受：" + Object.keys(property.properties).join("、"));
          return false;
        }
        if (!matchChild(entry, property.properties[key], path && path + "." + key)) return false;
      }
    }
    return true;
  }

  function matchChild(value, property, path) {
    if (matchesToolProperty(value, property, path)) return true;
    if (path) {
      const expected = property.enum ? "以下选项之一：" + property.enum.join("、")
        : property.minItems ? "非空数组" : property.maxLength ? "不超过 " + property.maxLength + " 个字符的文本"
        : property.minLength ? "非空文本" : property.pattern && path === "language" ? "语言标识，例如 chinese_simplified"
        : property.pattern && path === "steamId" ? "17 位 SteamID64 字符串"
        : property.pattern && path === "lineId" ? "购物车行 ID 字符串"
        : property.type === "integer" || property.type === "number"
          ? (property.type === "integer" ? "整数" : "数字") + (property.minimum === undefined ? "" : "，最小 " + property.minimum)
            + (property.maximum === undefined ? "" : "，最大 " + property.maximum)
          : property.type;
      throw invalidToolInput("工具参数无效：" + path + "，需要" + expected);
    }
    return false;
  }

  const invalidToolInput = (message = "输入不符合工具参数定义") =>
    Object.assign(new TypeError(message), { code: "CHAT_TOOL_INVALID" });

  function writeFormat(provider) {
    const ids = root.STAI.PROVIDER_TOOL_IDS;
    if (provider === ids.achievements) return "顶层传 language，另传 appId 和单条成就字段，或 changes，每项为 {appId, translations}。";
    if (provider === ids.collections) return "传 appIds，并在 collectionIds 和 collectionName 中选一种，或只传 changes，每项为 {appId, collectionIds}。";
    return "传 appId 和 name，或只传 changes，每项为 {appId, name}。";
  }

  // 相同目标仍由可见指令合并，互相冲突的输入在发起审批及执行脚本前就交回模型
  function checkWriteConflicts(changes, achievements) {
    const targets = new Map();
    for (const [index, row] of changes.entries()) {
      if (!achievements) {
        const name = row.name.trim();
        if (targets.has(row.appId) && targets.get(row.appId) !== name)
          throw invalidToolInput("changes[" + index + "].name 与同一 AppID 的其他名称冲突，请为每款游戏指定一个名称。");
        targets.set(row.appId, name);
        continue;
      }
      const entries = targets.get(row.appId) ?? new Map();
      for (const [offset, entry] of row.translations.entries()) {
        const prior = entries.get(entry.id);
        if (prior) {
          const field = Object.keys(entry).find(key => entry[key] !== prior[key]);
          if (field) throw invalidToolInput("changes[" + index + "].translations[" + offset + "]." + field +
            " 与同一游戏同一成就的其他记录冲突，请核对原文和译文后只提交一份。");
        }
        entries.set(entry.id, entry);
      }
      targets.set(row.appId, entries);
    }
  }

  // 内置账号工具的写入参数先在聊天入口核对。明细仍由可见的指令绑定整理，审批和执行共用
  function checkWriteFields(args, provider, properties) {
    const ids = root.STAI.PROVIDER_TOOL_IDS;
    const achievements = provider === ids.achievements;
    if (args.changes !== undefined) {
      const extra = Object.keys(args).find(key => key !== "operation" && key !== "changes" && !(achievements && key === "language"));
      if (extra) throw invalidToolInput("批量写入不能同时传顶层 " + extra + "。" + writeFormat(provider));
      if (provider !== ids.collections) checkWriteConflicts(args.changes, achievements);
      return;
    }
    if (provider === ids.collections) {
      if (!args.appIds || (args.collectionIds === undefined) === (args.collectionName === undefined))
        throw invalidToolInput("添加收藏请" + writeFormat(provider));
      return;
    }
    const row = properties.changes.items;
    const fields = achievements ? ["appId", ...row.properties.translations.items.required] : row.required;
    const missing = fields.filter(key => !Object.hasOwn(args, key));
    if (missing.length) throw invalidToolInput("单条写入缺少：" + missing.join("、") + "。" + writeFormat(provider));
  }

  /** 对话和工作流共用参数入口，解析异常可含原文，保留原始 cause 并标记为不可披露 */
  function parseToolArguments(args, message) {
    if (typeof args !== "string") return args;
    try { return JSON.parse(args); }
    catch (cause) {
      if (!(cause instanceof SyntaxError)) throw cause;
      throw Object.assign(invalidToolInput(message), { cause: root.STLoggerSchema.markJsonError(cause) });
    }
  }
  function toolArguments(tool, args, { steamClient } = {}) {
    args = parseToolArguments(args);
    const parameters = tool.parameters ?? [];
    if (!args || typeof args !== "object" || Array.isArray(args)) throw invalidToolInput();
    const operations = toolOperations(tool), multi = operations && typeof operations !== "string";
    const provider = providerId(tool, args.operation), spec = root.STAI.steamProvider(provider);
    if (multi && !provider) throw invalidToolInput("请选择有效的操作：" + Object.keys(operations).join("、"));
    const ids = root.STAI.PROVIDER_TOOL_IDS;
    // 工作流内这两款工具由原有的范围判断指令返回越界提示
    const properties = steamClient === undefined && (provider === ids.players || provider === ids.prices)
      ? {} : providerProperties(tool, provider, args.operation);
    const factory = isPackagedProviderTool(tool);
    if (factory && steamClient === false && provider === ids.library_game)
      throw invalidToolInput("游戏库 details 需要 Steam 客户端，网页请用 filter 按 appid 筛选");
    const steps = multi ? operationSteps(tool, args.operation) : null;
    const bound = multi ? boundVariables(steps) : null;
    // 工具也能改为由自定义库提供写入目标，只约束实际使用出厂输入整理步骤的分支
    const write = factory && multi && spec?.writes && steps.some(node =>
      node.id === "step-write-input-" + args.operation && node.action === "record" && !node.disabled);
    if (Object.keys(args).some(name => !parameters.some(parameter => parameter.name === name)))
      throw invalidToolInput(write ? "写入参数不符合定义。" + writeFormat(provider) :
        "仅接受已声明的参数：" + parameters.map(item => item.name).join("、"));
    const required = factory && multi && (!spec?.writes || write)
      ? (operations[args.operation] === "wishlist_game" ? ["appIds"] : spec?.required ?? []).filter(name => name !== "start" && !(write && name === "changes"))
      : [];
    for (const { name, type, variableId, required: declared } of parameters) {
      if (!Object.hasOwn(args, name)) {
        if (declared || required.includes(name)) throw invalidToolInput("缺少工具参数：" + name);
        continue;
      }
      if (!parameterAccepts(type, args[name])) {
        if (type !== "integer") throw invalidToolInput("工具参数无效：" + name);
        throw Object.assign(invalidToolInput("参数「" + name + "」必须传入整数，数字无需加引号。"), {
          messageKey: "workflow_tool_parameter_integer_required", messageParams: { name },
        });
      }
      if (multi && name === "operation") continue;
      if (bound && !bound.has(variableId)) {
        if (write && provider === root.STAI.PROVIDER_TOOL_IDS.collections)
          throw invalidToolInput("添加收藏不使用 " + name + "，请传 appIds 和 collectionIds 或 collectionName，或单独传 changes。");
        throw invalidToolInput("此操作不使用参数：" + name);
      }
      const property = properties[name];
      if (property?.type === type) matchChild(args[name], property, name);
    }
    if (write) checkWriteFields(args, provider, properties);
    if (steamClient !== undefined && factory && (provider === root.STAI.PROVIDER_TOOL_IDS.library || provider === root.STAI.PROVIDER_TOOL_IDS.wishlist)) {
      // 只对出厂直绑字段提前核对比较值，实际执行时仍从当前账号核验动态选项
      const query = root.STWorkflowFields.query;
      const kind = provider === root.STAI.PROVIDER_TOOL_IDS.wishlist ? "wishlist" : steamClient === false ? "library_web" : "library";
      const { sortBy, direction, limit } = args;
      const conditions = [];
      for (const [field, rows] of Object.entries(args)) {
        if (!Array.isArray(rows)) continue;
        for (const row of rows) conditions.push({ ...row, field });
      }
      query.validate(kind, { conditions, sortBy, direction, limit });
    }
    return args;
  }

  // 模型使用平铺参数，按当前工具实际支持的操作补充互斥和必填关系
  function operationHint(operations, choices) {
    const hints = {
      library: "filter: use filter fields only; appid is a condition list.",
      library_game: "details: appId (one integer) is required. Requires the Steam client.",
      wishlist: "filter: use filter fields only; appid is a condition list.",
      wishlist_game: "details: appIds (nonempty integer array) is required.",
      wishlist_change: "appIds (nonempty integer array) is required.",
      cart_read: "read: no other fields.",
      cart_change: "add: appId and/or packageId, or bundleId alone. remove: lineId string only. clear: no other fields.",
      free_eligibility: "Provide either appId or an official Steam /app/ URL in url. packageId is optional.",
      free_claim: "Provide either appId or an official Steam /app/ URL in url. packageId is optional.",
      checkout_preview: "preview: no other fields.", wallet_checkout: "open: no other fields.",
    };
    return [...new Set(choices.map(choice => {
      const kind = operations[choice];
      return kind === "wishlist_change" ? choice + ": " + hints[kind] : hints[kind];
    }).filter(Boolean))].join(" ");
  }

  function toolSchema(tool, { workflow = false, steamClient } = {}) {
    const operations = toolOperations(tool), multi = operations && typeof operations !== "string";
    const factory = isPackagedProviderTool(tool);
    const webLibrary = factory && operations?.filter === "library" && steamClient === false;
    const choices = multi ? Object.keys(operations).filter(operation => (!workflow || !requiresChat(tool, operation)) &&
      !(webLibrary && operations[operation] === "library_game")) : [];
    const schema = multi ? Object.assign({}, ...choices.map(operation => providerProperties(tool, providerId(tool, operation), operation))) :
      { ...providerProperties(tool, providerId(tool)) };
    if (multi) schema.operation = { type: "string", enum: choices };
    const bound = workflow && multi ? new Set(choices.flatMap(operation => [...boundVariables(operationSteps(tool, operation))])) : null;
    let parameters = bound ? tool.parameters.filter(({ name, variableId }) => name === "operation" || bound.has(variableId)) : tool.parameters;
    if (webLibrary) {
      const web = root.STWorkflowFields.query.schema("library_web", true);
      parameters = parameters.filter(({ name }) => name === "operation" || Object.hasOwn(web, name));
      Object.assign(schema, web);
    }
    const hint = multi && factory && operationHint(operations, choices);
    return { type: "function", function: {
      name: tool.id, description: webLibrary ? root.STAI.ACCOUNT_TOOLS.library_web.description : tool.description,
      parameters: { type: "object", additionalProperties: false,
        properties: Object.fromEntries(parameters.map(({ name, type, description }) => {
          const property = Object.hasOwn(schema, name) ? schema[name] : undefined;
          const boundDescription = name === "operation" && hint ? hint
            : choices.includes("filter") ? property?.description ?? description : description;
          return [name, { ...(property?.type === type ? property : { type }), ...(boundDescription && { description: boundDescription }) }];
        })),
        required: parameters.filter(parameter => parameter.required).map(parameter => parameter.name) },
    } };
  }
  function workflowDefinitionKey(workflow) {
    // 聊天准入仅影响蒸汽姬的工具目录，工作流中的固定引用沿用原执行版本
    const { entryRow, entryGroups, note, chatEnabled, ...definition } = workflow;
    return JSON.stringify({ ...definition, revision: 0, ...(engine.isToolId(workflow.id) ? { name: "", executionId: "" } : {}) });
  }
  function newTrigger(id = "trigger-1", workflowId = "", name = "未命名触发器") {
    return { id, name, revision: 1, enabled: false, workflowId, event: { type: "manual" },
      conditions: group(), inputs: {}, busy: "queue" };
  }
  function initialBindings() { return Object.fromEntries(Object.keys(root.STAI.MANUAL_TASKS).map(scene => [scene, root.STAI.initialBinding(scene)])); }
  const presetSections = Object.freeze({
    workflows: ["workflows", "wf-"],
    prompts: ["prompts", "P-"],
    tools: ["ai-tools", "tool-"],
    triggers: ["triggers", "trigger-"],
    libraries: ["custom-libraries", "lib-"],
  });
  const definitionFiles = Object.freeze({
    workflows: { property: "workflow", suffix: ".workflow.json" },
    tools: { property: "tool", type: "steam-buff-tool", suffix: ".tool.json" },
    libraries: { property: "library", type: "steam-buff-library", suffix: ".library.json" },
  });

  function definitionPackage(section, definition) {
    const { property, type } = definitionFiles[section];
    if (section === "tools") {
      const { chatEnabled, ...tool } = definition;
      return { type, schemaVersion: 1, tool };
    }
    return { ...(type && { type }), schemaVersion: 1, [property]: definition };
  }

  function readDefinitionPackage(section, data) {
    const { property, type } = definitionFiles[section];
    if (data?.schemaVersion !== 1 || type && data.type !== type)
      throw new TypeError("自动化文件类型或版本无效");
    const definition = data[property];
    if (section === "tools") {
      const { chatEnabled, ...tool } = validateTool(definition);
      return tool;
    }
    if (section === "libraries") return validateLibrary(definition);
    if (!/^wf-\d+$/.test(definition?.id)) throw new TypeError("工作流文件编号无效");
    return definition;
  }
  const presetRoot = "presets/automation/";
  const presetLocales = new Set(["zh_CN", "zh_TW", "en", "ja", "ko"]);
  const firstUserId = 100;
  const presetCache = new Map();
  let presetCatalog;

  function isPresetId(section, itemId) {
    const prefix = Object.hasOwn(presetSections, section) ? presetSections[section][1] : undefined;
    if (typeof itemId !== "string" || !prefix || !itemId.startsWith(prefix)) return false;
    return /^(?:[1-9][0-9]?)$/.test(itemId.slice(prefix.length)) ||
      (["workflows", "triggers"].includes(section) && itemId === prefix + "0");
  }

  function isBuiltinId(section, id, paths) {
    return Object.hasOwn(definitionFiles, section) && paths.has(`${presetSections[section][0]}/${id}/definition.json`);
  }

  function isBuiltinDefinition(section, item, paths) {
    return Boolean(item && isBuiltinId(section, item.id, paths) &&
      (section === "tools" ? isPackagedProviderTool(item) : section === "workflows" || item.presetVersion !== undefined));
  }

  /** 把已编辑的内置定义另存到同一份配置草稿，原编号仅更新启停状态 */
  function forkBuiltinDefinition(bundle, section, index, edited) {
    const items = bundle[section], original = items[index];
    const fork = section === "tools" ? forkFactoryTool(original, edited) :
      { ...edited, id: engine.numericId(presetSections[section][1], items), revision: 1 };
    delete fork.presetVersion;
    items[index] = { ...original };
    setDefinitionEnabled(section, items[index], false);
    items.push(fork);
    return fork;
  }

  function builtinSavedMessage(section, name) {
    const type = { workflows: "工作流", tools: "工具", libraries: "自定义库" }[section];
    const message = `已为你创建新的「$name$」，原内置${type}已停用。`;
    return root.STI18n?.text("workflow_builtin_saved_" + section, message, { name }) ?? message.replace("$name$", () => name);
  }

  /** 配置通过 Chrome storage 和消息往返时，对象键顺序可能不同 */
  function canonicalConfig(value) {
    if (Array.isArray(value)) return value.map(canonicalConfig);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonicalConfig(value[key])]));
  }

  function validatePresetVersion(version) {
    if (version !== undefined && (!Number.isSafeInteger(version) || version < 1)) throw new TypeError("自动化预设版本无效");
  }

  function empty() {
    return { version: VERSION, epoch: "initial", revision: 1, prompts: [], bindings: initialBindings(), workflows: [], triggers: [],
      toolLibraryVersion: TOOL_LIBRARY_VERSION, tools: [], libraries: [], presetImportVersion: "", deletedPresets: {}, nextIds: {} };
  }

  function presetPaths(manifest) {
    if (manifest?.schemaVersion !== 1 || Object.keys(manifest).length !== Object.keys(presetSections).length + 1)
      throw new TypeError("自动化预设清单格式无效");
    const paths = new Map();
    for (const [section, [folder]] of Object.entries(presetSections)) {
      if (!Array.isArray(manifest[section])) throw new TypeError("自动化预设清单缺少分类：" + section);
      for (const path of manifest[section]) {
        const [directory, itemId] = typeof path === "string" ? path.split("/") : [];
        if (directory !== folder || !isPresetId(section, itemId) || path !== folder + "/" + itemId + "/definition.json" || paths.has(path))
          throw new TypeError("自动化预设路径无效或重复：" + path);
        paths.set(path, { section, id: itemId });
      }
    }
    return paths;
  }

  function localizedPreset(definition, strings, path) {
    if (!strings || typeof strings !== "object" || Array.isArray(strings))
      throw new TypeError("自动化预设语言格式无效：" + path);
    const used = new Set();
    const translate = value => {
      if (!value.startsWith("$text:")) return value;
      const key = value.slice(6);
      if (!Object.hasOwn(strings, key) || typeof strings[key] !== "string")
        throw new TypeError("自动化预设缺少语言字段：" + path + " " + key);
      used.add(key);
      return strings[key];
    };
    function visit(value) {
      if (typeof value === "string") return translate(value);
      if (Array.isArray(value)) return value.map(visit);
      if (!value || typeof value !== "object") return value;
      const keys = new Set();
      return Object.fromEntries(Object.entries(value).map(([key, entry]) => {
        const translated = translate(key);
        if (keys.has(translated) || ["__proto__", "constructor", "prototype"].includes(translated))
          throw new TypeError("自动化预设语言字段无效或重复：" + path + " " + translated);
        keys.add(translated);
        return [translated, visit(entry)];
      }));
    }
    const result = visit(definition);
    if (used.size !== Object.keys(strings).length) throw new TypeError("自动化预设存在未使用的语言字段：" + path);
    return result;
  }

  function assemblePresets(manifest, entries) {
    const bundle = empty();
    bundle.factoryToolCatalogVersion = root.STAI.FACTORY_TOOL_CATALOG_VERSION;
    for (const [path, { section, id }] of presetPaths(manifest)) {
      const { definition, strings } = entries.get(path) ?? {};
      if (definition?.id !== id) throw new TypeError("自动化预设编号与目录不一致：" + path);
      const item = localizedPreset(definition, strings, path);
      if (Object.hasOwn(definitionFiles, section)) item.presetVersion ??= 1;
      bundle[section].push(item);
    }
    const normalized = normalize(bundle);
    const missing = (section, itemId) => !normalized[section].some(item => item.id === itemId);
    for (const binding of Object.values(normalized.bindings))
      if (missing("prompts", binding.promptId)) throw new TypeError("自动化预设缺少默认提示词：" + binding.promptId);
    for (const trigger of normalized.triggers)
      if (trigger.enabled || missing("workflows", trigger.workflowId))
        throw new TypeError("自动化预设触发器必须停用并引用有效工作流：" + trigger.id);
    for (const definition of [...normalized.workflows, ...normalized.tools, ...normalized.libraries]) {
      for (const node of walkSteps(definition.steps)) {
        if ((node.promptId && missing("prompts", node.promptId)) ||
            engine.toolIds(node).some(itemId => missing("tools", itemId)) ||
            (node.libraryId && missing("libraries", node.libraryId)))
          throw new TypeError("自动化预设引用不存在：" + definition.id + " " + node.id);
      }
    }
    return normalized;
  }

  async function presetJson(path) {
    const response = await root.fetch(root.chrome.runtime.getURL(presetRoot + path));
    if (!response.ok) throw new Error("无法读取自动化预设：" + path + " (" + response.status + ")");
    return response.json();
  }

  /** 同一运行域复用已校验的本地发布清单，不加载定义或语言包 */
  async function loadPresetCatalog() {
    presetCatalog ??= (async () => {
      const manifest = await presetJson("import.json");
      return { manifest, paths: presetPaths(manifest) };
    })().catch(error => {
      presetCatalog = undefined;
      throw error;
    });
    return presetCatalog;
  }

  async function readPresets(locale) {
    const { manifest, paths } = await loadPresetCatalog();
    const entries = await Promise.all([...paths.keys()].map(async path => {
      const [definition, strings] = await Promise.all([
        presetJson(path), presetJson(path.replace("definition.json", "locales/" + locale + ".json")),
      ]);
      return [path, { definition, strings }];
    }));
    return assemblePresets(manifest, new Map(entries));
  }

  async function loadDefaults(locale) {
    if (!presetLocales.has(locale)) throw new TypeError("自动化预设语言无效：" + locale);
    if (!presetCache.has(locale)) {
      const pending = readPresets(locale).catch(error => {
        presetCache.delete(locale);
        throw error;
      });
      presetCache.set(locale, pending);
    }
    return clone(await presetCache.get(locale));
  }

  function normalizePresetState(result) {
    if (result.presetImportVersion === undefined) result.presetImportVersion = "";
    if (typeof result.presetImportVersion !== "string" || !/^(?:\d+(?:\.\d+){1,3})?$/.test(result.presetImportVersion))
      throw new TypeError("自动化预设导入版本无效");
    result.factoryToolCatalogVersion ??= 0;
    if (![0, root.STAI.FACTORY_TOOL_CATALOG_VERSION].includes(result.factoryToolCatalogVersion))
      throw new TypeError("出厂 AI 工具目录版本无效");
    for (const key of ["deletedPresets", "nextIds"]) {
      if (result[key] === undefined) result[key] = {};
      if (!result[key] || typeof result[key] !== "object" || Array.isArray(result[key]))
        throw new TypeError("自动化预设状态无效：" + key);
      for (const [section, value] of Object.entries(result[key])) {
        if (!Object.hasOwn(presetSections, section) || (key === "deletedPresets"
          ? !Array.isArray(value) || new Set(value).size !== value.length || value.some(itemId => !isPresetId(section, itemId))
          : !Number.isSafeInteger(value) || value < firstUserId))
          throw new TypeError("自动化预设状态无效：" + key + "/" + section);
      }
    }
  }

  // Old snapshots still carry the previous factory definitions until the background replaces those entries.
  const normalizeBackup = value => normalize(value, { structureOnly: value?.factoryToolCatalogVersion === undefined || value.factoryToolCatalogVersion === 0 });

  function reserveUserId(bundle, current, creation, promptReferences = []) {
    const { section, id, retainId = false } = creation ?? {};
    if (!Object.hasOwn(presetSections, section) || typeof id !== "string" || typeof retainId !== "boolean" ||
        (retainId ? !["tools", "libraries"].includes(section) || section === "tools" && isPresetId(section, id) : isPresetId(section, id)) ||
        current[section]?.some(item => item.id === id))
      throw new TypeError("自动化新增项无效");
    const item = bundle[section]?.find(item => item.id === id);
    if (!item) throw new TypeError("自动化新增项不存在：" + id);
    const prefix = presetSections[section][1];
    let number = Math.max(current.nextIds?.[section] ?? firstUserId, bundle.nextIds[section] ?? firstUserId);
    if (retainId) {
      const imported = Number(id.slice(prefix.length));
      if (Number.isSafeInteger(imported) && imported >= number && imported < Number.MAX_SAFE_INTEGER)
        bundle.nextIds[section] = imported + 1;
      return;
    }
    const occupied = new Set([...(bundle[section] ?? []), ...(current[section] ?? [])].map(row => row.id));
    if (section === "workflows") bundle.triggers.forEach(trigger => occupied.add(trigger.workflowId));
    if (section === "prompts") promptReferences.forEach(itemId => occupied.add(itemId));
    if (["prompts", "tools", "libraries"].includes(section)) {
      for (const definition of [...bundle.workflows, ...bundle.tools, ...(bundle.libraries ?? [])]) {
        for (const node of walkSteps(definition.steps)) {
          if (section === "prompts") occupied.add(node.promptId);
          if (section === "tools") engine.toolIds(node).forEach(itemId => occupied.add(itemId));
          if (section === "libraries") occupied.add(node.libraryId);
        }
      }
    }
    while (occupied.has(prefix + number) && number < Number.MAX_SAFE_INTEGER) number++;
    if (number >= Number.MAX_SAFE_INTEGER) throw new RangeError("自动化编号已用尽");
    bundle.nextIds[section] = number + 1;
    item.id = prefix + number;
  }

  /** 正式版没有工作流，只转换全局家庭库配置。现有新版流程用独立的保留 ID 承接旧配置 */
  function restoreFamilySchedule(bundle, settings, featureEnabled, initial, defaultFamily) {
    const next = clone(bundle);
    let trigger = next.triggers.find(item => item.id === "trigger-0");
    if (!trigger) {
      let workflow = next.workflows.find(item => item.id === "wf-0");
      if (!workflow) {
        const starter = initial ? next.workflows.find(item => item.id === "wf-4") : defaultFamily;
        if (!starter) throw new Error("自动化预设缺少家庭库工作流");
        workflow = { ...clone(starter), id: "wf-0" };
        next.workflows.push(workflow);
      }
      trigger = newTrigger("trigger-0", workflow.id, workflow.name);
      if (initial) {
        next.workflows = next.workflows.filter(item => item.id !== "wf-4");
        next.triggers = next.triggers.filter(item => item.id !== "trigger-4");
        next.deletedPresets.workflows = [...new Set([...(next.deletedPresets.workflows ?? []), "wf-4"])];
        next.deletedPresets.triggers = [...new Set([...(next.deletedPresets.triggers ?? []), "trigger-4"])];
      }
      next.triggers.push(trigger);
    }
    const interval = root.STFamilyLibrary.INTERVALS[settings.refreshInterval];
    trigger.event = interval ? { type: "schedule", timing: { mode: "minute", every: interval / 60 } } : { type: "manual" };
    // 旧浏览器的询问模式需要用户发起刷新，Steam 客户端周期原本由后台执行
    trigger.enabled = Boolean(interval && featureEnabled && (settings.autoRefresh || root.STClientEnvironment.isSteamClientRuntime()));
    return next;
  }
  function normalize(value, { structureOnly = false } = {}) {
    if (!value || value.version !== VERSION || !Array.isArray(value.prompts) || !Array.isArray(value.triggers) || !Array.isArray(value.workflows) || !value.bindings || Object.hasOwn(value, "rules"))
      throw new TypeError("提示词与工作流配置包无效");
    id(value.epoch, "配置代次");
    if (!Number.isSafeInteger(value.revision) || value.revision < 1) throw new TypeError("配置修订号无效");
    const result = clone(value), ids = new Set();
    normalizePresetState(result);
    result.prompts = result.prompts.map(plan => {
      if (ids.has(plan.id)) throw new TypeError("提示词 ID 重复");
      ids.add(plan.id); return root.STPromptPlans.validate(plan);
    });
    if (Object.keys(result.bindings).length !== Object.keys(root.STAI.MANUAL_TASKS).length) throw new TypeError("手动功能的 AI 绑定无效");
    for (const scene of Object.keys(root.STAI.MANUAL_TASKS)) {
      const binding = result.bindings[scene];
      if (!root.STAI.isServiceId(binding?.serviceId) || !root.STAI.isPromptId(binding.promptId)) throw new TypeError("手动功能的 AI 绑定格式无效");
    }
    ids.clear();
    for (const workflow of result.workflows) {
      if (!/^wf-\d+$/.test(workflow.id) || ids.has(workflow.id)) throw new TypeError("工作流 ID 无效或重复");
      ids.add(workflow.id);
      validatePresetVersion(workflow.presetVersion);
      if (workflow.paused !== undefined && typeof workflow.paused !== "boolean") throw new TypeError("工作流启用状态无效");
      engine.migrateToolArgumentSources(workflow);
      engine.validate(workflow, { structureOnly });
    }
    ids.clear();
    if (result.tools === undefined) result.tools = [];
    if (!Array.isArray(result.tools)) throw new TypeError("工具列表无效");
    if (result.toolLibraryVersion === undefined) result.toolLibraryVersion = TOOL_LIBRARY_VERSION;
    if (result.toolLibraryVersion !== TOOL_LIBRARY_VERSION) throw new TypeError("工具库配置版本无效");
    result.tools = result.tools.map(tool => {
      const valid = validateTool(tool, { structureOnly });
      if (ids.has(valid.id)) throw new TypeError("工具 ID 重复");
      ids.add(valid.id); return valid;
    });
    ids.clear();
    if (Object.hasOwn(result, "libraries")) {
      if (!Array.isArray(result.libraries)) throw new TypeError("自定义库列表无效");
      result.libraries = result.libraries.map(library => {
        const valid = validateLibrary(library, { structureOnly });
        if (ids.has(valid.id)) throw new TypeError("自定义库 ID 重复");
        ids.add(valid.id); return valid;
      });
    }
    ids.clear();
    const workflows = new Map(result.workflows.map(workflow => [workflow.id, workflow]));
    for (const trigger of result.triggers) {
      if (!/^trigger-\d+$/.test(trigger.id) || ids.has(trigger.id) || typeof trigger.name !== "string" || !trigger.name.trim() ||
        typeof trigger.enabled !== "boolean" || !Number.isSafeInteger(trigger.revision) || trigger.revision < 1 || !/^wf-\d+$/.test(trigger.workflowId) ||
        !["queue", "ignore"].includes(trigger.busy) || !trigger.inputs || typeof trigger.inputs !== "object" || Array.isArray(trigger.inputs)) throw new TypeError("触发器配置无效");
      if (trigger.note !== undefined && typeof trigger.note !== "string")
        throw toolConfigError("备注格式无效", "workflow_item_note_invalid");
      ids.add(trigger.id);
      const event = trigger.event;
      if (!isTriggerType(event?.type)) throw new TypeError("触发类型无效");
      if (event.type === "installed" && !["started", "completed"].includes(event.phase)) throw new TypeError("请选择安装阶段");
      if (event.type === "schedule") root.STAutomationCalendar.validate(event);
      if (trigger.maxRunMinutes !== undefined && (!Number.isSafeInteger(trigger.maxRunMinutes) || trigger.maxRunMinutes < 0 ||
          !Number.isSafeInteger(trigger.maxRunMinutes * 60_000 + Date.now()))) throw new TypeError("请输入有效的运行时限分钟数");
      validateCondition(trigger.conditions, { allowBlank: !trigger.enabled, available: triggerConditionFields(event.type) });
      for (const [key, value] of Object.entries(trigger.inputs)) {
        if (!key.trim() || ["__proto__", "constructor", "prototype"].includes(key)) throw new TypeError("输入字段名称无效");
        engine.validateValue(value, new Set(), false);
        if (value.source === "meta") throw new TypeError("触发器输入只能选择事件字段或固定值");
      }
      const workflow = workflows.get(trigger.workflowId);
      if (workflow?.inputParameters) {
        const declared = new Set(workflow.inputParameters.map(parameter => parameter.variableId));
        if (Object.keys(trigger.inputs).some(key => !declared.has(key)))
          throw toolConfigError("触发器包含未声明的参数", "workflow_parameter_invalid");
        if (trigger.enabled) {
          const issue = inputBindingIssue(workflow, trigger.inputs, event.type);
          if (issue) throw issue;
        }
      }
    }
    return result;
  }
  function nativeConfig(bundle, resetRegex = false) {
    return { epoch: bundle.epoch, revision: bundle.revision, resetRegex,
      triggers: bundle.triggers.map(trigger => {
        const workflow = bundle.workflows.find(item => item.id === trigger.workflowId);
        return { id: trigger.id, name: trigger.name, revision: trigger.revision, event: trigger.event, workflowId: trigger.workflowId, workflowRevision: workflow?.revision ?? null,
           enabled: trigger.enabled && definitionEnabled(workflow) };
      }) };
  }
  root.STAutomation = Object.freeze({ empty, KEY, ROUTE, CHANNEL, PREVIEW_CHANNEL, VERSION, DEFAULT_LANGUAGE, CHECK_INTERVAL_MS, isTriggerType,
    STEP_STATES, NOTICE_TYPES, RANGES, OPS, group, conditionFields, taskFields, triggerConditionFields, parseToolArguments,
    newWorkflow, newTrigger, newTool, newLibrary, validateTool, validateLibrary, libraryOutputs, libraryBindingIssue, parameterAccepts,
    toolDiagnostics, toolParameters, toolArguments, toolSchema, toolTypes, directStoreInstruction, walletCodeBinding, matchesToolProperty, toolOperations, providerId, operationSteps, isDirectTool, isWalletTool, requiresChat, forkFactoryTool, forkBuiltinDefinition, builtinSavedMessage, canonicalConfig, workflowDefinitionKey, triggerEventPaths, triggerParameterIssue, inputBindingIssue, workflowArguments, isPackagedProviderTool, TOOL_CREDENTIALS_KEY, definitionEnabled, definitionStateKey, setDefinitionEnabled, presetSections, definitionFiles, definitionPackage, readDefinitionPackage, isPresetId, isBuiltinId, isBuiltinDefinition, reserveUserId, assemblePresets, loadPresetCatalog, loadDefaults, restoreFamilySchedule, normalize, normalizeBackup, walkSteps, operators, validateCondition, match, matchAsync, dateWindow, inRange, triggered, nativeConfig, clone });

})(globalThis);
