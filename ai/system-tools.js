/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 系统 AI 工具目录与本机启停
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const SETTINGS_ID = "system-settings";
  const TUTORIALS_ID = "system-tutorials";
  const definitions = Object.freeze([Object.freeze({
    id: SETTINGS_ID,
    nameKey: "ai_systemTool_settingsName",
    name: "设置中心管理",
    descriptionKey: "ai_systemTool_settingsDescription",
    description: "查询和修改设置中心的设置。",
  }), Object.freeze({
    id: TUTORIALS_ID,
    nameKey: "ai_systemTool_tutorialsName",
    name: "搜索素材君教程",
    descriptionKey: "ai_systemTool_tutorialsDescription",
    description: "用问题或关键词搜索素材君帮助中心，或按文档路径查看公开教程和截图。",
  })]);
  const keyOf = id => "steam_buff_system_tool_enabled:" + id;
  const find = id => definitions.find(item => item.id === id);
  const name = item => root.STI18n.text(item.nameKey, item.name);
  const description = item => root.STI18n.text(item.descriptionKey, item.description);
  const owner = { owner: "ai:system-tools" };

  function check(id) {
    if (!find(id)) throw new TypeError("系统 AI 工具不存在");
  }

  function storedEnabled(data, id) {
    const key = keyOf(id);
    if (!Object.hasOwn(data, key)) return true;
    if (typeof data[key] !== "boolean") throw new TypeError("系统 AI 工具状态无效");
    return data[key];
  }

  async function list() {
    const data = await root.STSettingsBus.rawGet(definitions.map(item => keyOf(item.id)), { ...owner, strict: true });
    return definitions.map(item => ({
      id: item.id, name: name(item), description: description(item), enabled: storedEnabled(data, item.id),
    }));
  }

  async function enabled(id) {
    check(id);
    return storedEnabled(await root.STSettingsBus.rawGet([keyOf(id)], { ...owner, strict: true }), id);
  }

  async function setEnabled(id, value) {
    check(id);
    if (typeof value !== "boolean") throw new TypeError("系统 AI 工具状态须为布尔值");
    const saved = await root.STSettingsBus.rawSet({ [keyOf(id)]: value }, { ...owner, reason: "system-tool-enabled" });
    if (saved !== true) throw new Error("系统 AI 工具状态未能保存");
    return value;
  }

  root.STSystemTools = Object.freeze({ SETTINGS_ID, TUTORIALS_ID, find, name, list, enabled, setEnabled });
})(globalThis);
