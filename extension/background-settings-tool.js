/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置中心系统 AI 工具
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const values = root.STBackgroundSettingsValues;
  const resources = root.STBackgroundSettingsResources;
  const { object, invalid, label } = values;
  const id = root.STSystemTools.SETTINGS_ID;
  const tr = (...args) => root.STI18n.text(...args);
  const log = root.STLoggerFactory.createLogger("background", "settings-tool");
  const definition = root.STSystemTools.find(id);
  const itemFields = ["id", "action", "target", "owner", "valueJson", "credential", "cursor", "attachment", "recoveryAttachment"];
  const operations = ["search", "get", "apply"];

  function schema() {
    return { type: "function", function: { name: id,
      description: `${root.STSystemTools.name(definition)}。用 search 查询当前设置中心目录和操作，get 读取真实值或目标对象，apply 提交具体设置变更。查询参数和值类型后按字段 ID 和对象 ID 提交，保留 false、0 和空字符串。缺少业务参数时在原对话询问。优先复用已保存的凭据，禁止索要或传入密钥、密码、请求头或附件正文。`,
      parameters: { type: "object", additionalProperties: false, required: ["operation"], properties: {
        operation: { type: "string", enum: operations },
        query: { type: "string", description: "按当前设置名称、分类或 ID 查找。可省略以查看全部分类。" },
        category: { type: "string", description: "search 返回的分类 ID，可省略。" },
        items: { type: "array", description: "get/apply 的设置项列表。每项以目录中的 id 定位。",
          items: { type: "object", required: ["id"], additionalProperties: false, properties: {
            id: { type: "string" },
            action: { type: "string", description: "apply 必填，使用 search 返回的 action。普通设置使用 set。" },
            target: { type: "string", description: "列表条目或授权域名，按 get 返回的 ID 填写。" },
            owner: { type: "string", description: "父对象 ID，例如所属 AI 服务连接或所属用户工具。" },
            cursor: { type: "array", items: { anyOf: [{ type: "integer" }, { type: "string" }] },
              description: "查询自动化运行记录下一页时，原样传入上一页返回的 next 游标。" },
            valueJson: { type: "string", description: "实际新值的 JSON 文本，普通选项传 JSON 字符串，布尔值传 true/false。不要在此填写密钥。" },
            credential: { type: "string", enum: ["replace", "clear"], description: "替换须同时提供本机配置附件编号，清除时确认。" },
            attachment: { type: "integer", minimum: 1, description: "本轮 JSON 附件编号，从 1 开始。导入、配对、恢复或替换凭据时使用。缺少配置时请用户在设置中心保存或附上对应本机配置。" },
            recoveryAttachment: { type: "integer", minimum: 1, description: "仅 restore-archive 可额外引用本轮的恢复文件编号。" },
          } } },
      } },
    } };
  }

  function parseValue(source, message) {
    try { return JSON.parse(source); }
    catch (cause) {
      if (!(cause instanceof SyntaxError)) throw cause;
      throw invalid(message, { cause: root.STLoggerSchema.markJsonError(cause) });
    }
  }

  function parse(raw) {
    const input = typeof raw === "string" ? parseValue(raw, "设置工具参数须为有效 JSON") : raw;
    if (!object(input) || !operations.includes(input.operation) || Object.keys(input).some(
      key => !["operation", "query", "category", "items"].includes(key))) throw invalid("设置工具操作无效");
    if (input.operation === "search") {
      if (input.items !== undefined || ["query", "category"].some(key => input[key] !== undefined && typeof input[key] !== "string"))
        throw invalid("设置目录查询参数无效");
      return input;
    }
    if (input.query !== undefined || input.category !== undefined || !Array.isArray(input.items) || !input.items.length)
      throw invalid("请明确指定设置项");
    const seen = new Set();
    const items = input.items.map(item => {
      if (!object(item) || typeof item.id !== "string" || !item.id || Object.entries(item).some(
        ([key, value]) => !itemFields.includes(key) || key !== "cursor" && (key === "attachment" || key === "recoveryAttachment"
            ? !Number.isSafeInteger(value) || value < 1 : typeof value !== "string"))) throw invalid("设置项参数格式无效");
      if (item.cursor !== undefined && (!Array.isArray(item.cursor) || item.cursor.length !== 2 ||
        !Number.isSafeInteger(item.cursor[0]) || item.cursor[0] < 0 || typeof item.cursor[1] !== "string" || !item.cursor[1]))
        throw invalid("运行记录分页游标无效");
      if (input.operation === "apply" && !item.action || input.operation === "get" &&
        (["action", "valueJson", "credential", "attachment", "recoveryAttachment"].some(key => Object.hasOwn(item, key))))
        throw invalid("请填写操作及所需目标值");
      if (item.credential !== undefined && !["replace", "clear"].includes(item.credential)) throw invalid("凭据操作无效");
      const fingerprint = JSON.stringify([item.id, item.target, item.owner, item.cursor]);
      if (item.action !== "create") {
        if (seen.has(fingerprint)) throw invalid("同一次操作中的设置项重复：" + item.id);
        seen.add(fingerprint);
      }
      const { valueJson, ...entry } = item;
      if (valueJson === undefined) return entry;
      return { ...entry, value: parseValue(valueJson, item.id + "的目标值须为有效 JSON") };
    });
    return { operation: input.operation, items };
  }

  function info(entry) {
    const { id, name, category, categoryName, section, type, options, min, max, step, credential, showWhen, feature } = entry;
    const deps = feature ? root.STSettings.catalog.dependency(root.STSettings.catalog.featureById(feature)) : null;
    const parameters = type === "password" ? { set: ["attachment"], clear: [], ...(entry.credentialTest && { test: ["credential", "attachment"] }) }
      : entry.parameters && { ...entry.parameters };
    const readParameters = parameters?.get;
    if (parameters) delete parameters.get;
    return { id, name, category, categoryName, section, type, options, min, max, step,
      ...(credential || type === "password" ? { credential: true } : {}),
      ...(showWhen && { showWhen }), ...(deps?.ids.length && { dependencies: deps }),
      actions: parameters ? Object.keys(parameters) : ["set"],
      ...(parameters && { readParameters, actionParameters: Object.fromEntries(Object.entries(parameters).map(
        ([action, fields]) => [action, fields.map(field => field === "value" ? "valueJson" : field)])) }) };
  }

  const adapters = () => ({ ...resources.adapters, ...root.STBackgroundSettingsManagement.adapters });

  async function enabled(signal) {
    signal.throwIfAborted();
    if (!await root.STSystemTools.enabled(id)) throw values.locked("「设置中心管理」已暂停，请在 AI 工具列表启用");
    signal.throwIfAborted();
  }

  // 确认卡只传回已授权的本轮附件，解析错误不能把配置片段带到模型或日志
  function localValues(files, contents) {
    return Object.fromEntries(files.map(({ ref, id, scope, field }) => {
      const source = contents?.[ref];
      if (typeof source !== "string" || !source) throw invalid("未收到已授权的本机配置附件");
      if (!scope) return [id, source];
      const config = parseValue(source, "本机配置附件须为有效 JSON");
      if (!object(config) || Object.entries(scope).some(([key, value]) => value === undefined || config[key] !== value))
        throw invalid("本机配置与当前操作对象不匹配，请核对 " + Object.keys(scope).join("、"));
      const value = config[field];
      if (field === "headers" ? !Array.isArray(value) : typeof value !== "string" || !value.trim())
        throw invalid("本机配置缺少有效的 " + field + " 字段");
      return [id, value];
    }));
  }

  async function run(input, context) {
    const { signal, mode, requestApproval, onStart } = context;
    await enabled(signal);
    const entries = root.STSettingsDirectory.entries();
    if (input.operation === "search") {
      const query = input.query?.trim().toLocaleLowerCase() ?? "";
      const selected = entries.filter(entry => (!input.category || entry.category === input.category)
        && [entry.id, label(entry)].some(text => text.toLocaleLowerCase().includes(query)));
      onStart();
      return { status: "ok", items: selected.map(info) };
    }
    const directory = new Map(entries.map(entry => [entry.id, entry])), stores = adapters();
    const changes = input.items.map(change => {
      const entry = directory.get(change.id);
      if (!entry) throw invalid("设置项已移除或不存在：" + change.id);
      if (input.operation === "apply" && (change.action === "get" || !info(entry).actions.includes(change.action)))
        throw invalid(label(entry) + "不支持该操作");
      if (entry.type === "resource") {
        const action = input.operation === "get" ? "get" : change.action;
        if (!Object.hasOwn(entry.parameters, action) || ["target", "owner", "value", "credential", "cursor", "attachment", "recoveryAttachment"].some(
          field => Object.hasOwn(change, field) && !entry.parameters[action].includes(field)))
          throw invalid(label(entry) + "的参数与当前操作不匹配");
      }
      const credentialTest = entry.type === "password" && change.action === "test";
      if (entry.type !== "resource" && (["target", "owner", "cursor", "recoveryAttachment"].some(field => Object.hasOwn(change, field)) ||
          change.attachment !== undefined && !(entry.type === "password" && change.action === "set" || credentialTest && change.credential === "replace") ||
          change.credential !== undefined && !(credentialTest && change.credential === "replace")))
        throw invalid(label(entry) + "只接受设置值");
      if (entry.type === "password" && change.value !== undefined)
        throw invalid("请使用设置中心的已保存凭据或本机配置附件，禁止把凭据写入对话");
      return { ...change, entry };
    });
    if (input.operation === "get") {
      onStart();
      const cache = new Map(), items = [];
      for (const change of changes) {
        signal.throwIfAborted();
        const { entry } = change;
        items.push({ ...info(entry), ...(entry.type === "resource"
          ? { value: await stores[entry.group].get(change, context) } : await values.describe(entry, cache)) });
      }
      return { status: "ok", items };
    }

    const groups = await values.prepare(changes.filter(item => item.entry.type !== "resource" && item.action !== "test"));
    for (const change of changes.filter(item => item.entry.type === "password" && item.action === "test"))
      groups.push(await values.prepareCredentialTest(change, signal));
    const resourcesToPrepare = new Map();
    for (const change of changes.filter(item => item.entry.type === "resource")) {
      const adapter = stores[change.entry.group];
      const key = adapter.prepareBatch ? change.entry.id : change;
      if (!resourcesToPrepare.has(key)) resourcesToPrepare.set(key, []);
      resourcesToPrepare.get(key).push(change);
    }
    for (const batch of resourcesToPrepare.values()) {
      signal.throwIfAborted();
      const adapter = stores[batch[0].entry.group];
      groups.push(adapter.prepareBatch ? await adapter.prepareBatch(batch, context) : await adapter.prepare(batch[0], context));
    }
    const permissionOrigins = [...new Set(groups.map(group => group.permission).filter(Boolean))];
    const origins = [];
    for (const pattern of permissionOrigins)
      if (!await root.chrome.permissions.contains({ origins: [pattern] })) origins.push(pattern);
    const files = groups.flatMap(group => group.files ?? []);
    if (files.some(({ ref }) => !ref || !context.fileCount || ref > context.fileCount))
      throw invalid("请在原聊天中确认本轮的 JSON 附件编号，密钥请保留在设置中心或本机配置");
    let local;
    if (mode !== "full" || groups.some(group => group.confirm) || files.length || origins.length) {
      const decision = await requestApproval({ operations: [], parameters: {}, items: [],
        settings: groups.flatMap(group => group.rows), settingFiles: files.map(({ label, ref }) => ({ label, ref })), settingOrigins: origins });
      if (!decision?.approved) return { status: "skipped", declined: true, code: "CHAT_TOOL_DECLINED" };
      if (files.length) local = groups.map(group => localValues(group.files ?? [], decision.files));
      for (const pattern of origins)
        if (!await root.chrome.permissions.contains({ origins: [pattern] })) throw values.locked("浏览器未授予所需站点权限");
    }
    const reports = [], operationId = root.STLoggerFactory.createOperationId();
    const beforeCloudWrite = () => enabled(signal);
    await beforeCloudWrite();
    onStart();
    for (const [index, group] of groups.entries()) {
      const rows = group.rows.map(({ id, label, target }) => ({ settingId: id, label, target }));
      let result;
      try {
        await beforeCloudWrite();
        result = await group.execute(local?.[index] ?? {}, { operationId, beforeCloudWrite });
      } catch (error) {
        // 工作流文件在与现有配置合并写入时还会校验引用，异常可能包含附件中的名称或指令
        if (group.files?.length && error.code === "WORKFLOW_CONFIG_INVALID") root.STLoggerSchema.markJsonError(error);
        const reason = root.STLoggerSchema.redactErrorMessage(error);
        const code = error.code ?? "SYSTEM_SETTING_SAVE_FAILED";
        log.error("system-setting-save-failed", "修改设置失败", { operationId, error, count: rows.length });
        result = { status: signal.aborted || code === "SYSTEM_SETTING_UNAVAILABLE" ? "stopped" : "failed", code, reason };
      }
      reports.push(...rows.map(row => ({ ...row, ...(result.perField?.[row.settingId] ?? result) })));
      context.receipt(reports.map(({ settingId, label, target, status, reason }) => ({ settingId, label, target, status, reason })));
    }
    const failed = reports.filter(item => ["failed", "stopped"].includes(item.status)).length;
    const status = failed === reports.length ? "failed"
      : failed || reports.some(item => item.status === "partial") ? "partial"
        : reports.some(item => item.status === "waiting") ? "waiting"
          : reports.every(item => item.status === "skipped") ? "skipped" : "ok";
    log[failed ? "warn" : "info"]("system-settings-apply-result", "设置操作完成", { operationId, count: reports.length, failed, status });
    return { status, operationId, items: reports,
      ...(failed && { code: "SYSTEM_SETTING_SAVE_FAILED", reason: reports.find(item => item.reason)?.reason }) };
  }

  root.STBackgroundSettingsTool = Object.freeze({ id, schema, parse, run });
})(globalThis);
