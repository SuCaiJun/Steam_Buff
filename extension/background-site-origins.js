/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 可选域名的 Origin 请求头设置
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const key = "st.siteOriginOverrides.v1";
  const firstId = 1000000;
  const index = root.STAI.hostPermissionPattern(root.STConfig.urls.indexTranslate);
  const dnr = chrome.declarativeNetRequest;
  let indexReady = false;

  // URL 前缀限定协议并排除子域，requestDomains 排除含其他分隔符的相似主机。端口沿用浏览器授权范围
  function rule(pattern, offset) {
    return {
      id: firstId + offset,
      action: { type: "modifyHeaders", requestHeaders: [{ header: "origin", operation: "remove" }] },
      condition: {
        initiatorDomains: [chrome.runtime.id], requestDomains: [new URL(pattern).hostname],
        resourceTypes: ["xmlhttprequest"],
        urlFilter: "|" + pattern.slice(0, -2) + "^",
      },
    };
  }

  /** 只有已授权的精确站点可以生效。持久化差异项，撤销权限时同时丢弃该站点的选择 */
  function sync({ change, removed = [], reinstall = false } = {}) {
    return navigator.locks.request(key, async () => {
      const [{ removable, fixed }, data, rules] = await Promise.all([
        root.STBackgroundAutomation.siteGrants(), chrome.storage.local.get(key), dnr.getDynamicRules(),
      ]);
      const sites = removable.filter(pattern => root.STAI.hostPermissionPattern(pattern) === pattern);
      const saved = Object.hasOwn(data, key) ? data[key] : [];
      if (!Array.isArray(saved) || saved.some(pattern => typeof pattern !== "string" || root.STAI.hostPermissionPattern(pattern) !== pattern)) {
        throw new TypeError("本机域名 Origin 设置无效");
      }
      const granted = new Set(sites);
      const overrides = new Set(saved.filter(pattern => granted.has(pattern) && !removed.includes(pattern)));
      if (change) {
        if (!granted.has(change.pattern)) throw new Error("请先授权该域名，固定权限不支持修改");
        if (change.enabled === (change.pattern === index)) overrides.delete(change.pattern);
        else overrides.add(change.pattern);
      }
      const enabled = sites.filter(pattern => (pattern === index) !== overrides.has(pattern));
      const before = rules.filter(item => item.id >= firstId && item.id < firstId * 2);
      const after = enabled.map(rule);
      // 安装或升级时用当前规则定义覆盖旧版本的匹配范围，普通读取只同步站点变化
      const active = new Map(before.map(old => [old.id, old.condition.urlFilter]));
      const changed = (reinstall && before.length > 0) || before.length !== after.length ||
        after.some(item => active.get(item.id) !== item.condition.urlFilter);
      if (changed) await dnr.updateDynamicRules({ removeRuleIds: before.map(item => item.id), addRules: after });
      if (saved.length !== overrides.size || saved.some(pattern => !overrides.has(pattern))) {
        try {
          await chrome.storage.local.set({ [key]: [...overrides] });
        } catch (error) {
          // 本机偏好写入失败时恢复原规则，避免界面报告失败但后续请求已经改写
          if (changed) await dnr.updateDynamicRules({ removeRuleIds: after.map(item => item.id), addRules: before });
          throw error;
        }
      }
      indexReady = granted.has(index);
      return { enabled, fixed, index, sites, removable };
    });
  }

  /** 只接受设置页及向导提交的单项选择，规则本身始终由后台生成 */
  function settings(request) {
    if (request.action === "read") return sync();
    if (request.action !== "set" || typeof request.enabled !== "boolean" || typeof request.pattern !== "string") {
      throw new TypeError("域名 Origin 设置参数无效");
    }
    return sync({ change: request });
  }

  /** 授权页优先展示表单选择。固定权限不开放编辑，使用 null 标识 */
  async function initial(pattern, choice) {
    const policy = await sync();
    if (root.STAI.fixedHostPermission(pattern, policy.fixed)) return null;
    if (choice !== undefined) return choice;
    return policy.sites.includes(pattern) ? policy.enabled.includes(pattern) : pattern === index;
  }

  async function ready() {
    if (!indexReady) await sync();
    return indexReady;
  }

  root.STSiteOrigins = Object.freeze({ sync, settings, initial, ready });
})(globalThis);
