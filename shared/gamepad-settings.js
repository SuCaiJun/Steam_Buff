/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 大屏快捷设置，复用设置中心的配置和并发校验
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";
  const library = ["library-sort-title", "library-group-labels", "steam-achievement-translate", "steam-news-translate",
    "steam-player-stats", "steam-game-links", "download-manager-enhancement", "download-batch-actions", "download-auto-shutdown"];
  const store = ["store-title-custom-name", "game-notes", "steam-news-translate", "price-history", "wishlist-price-history", "dlc-tools",
    "search-suggestions", "cart-select"];

  /** 只列出已满足依赖、当前账号可用的开关。写入时核对原值，避免覆盖在其他窗口做出的修改 */
  async function read(gate) {
    const { catalog, storage } = STSettings;
    const config = await storage.getAll({ strict: true, force: true });
    const rows = [];
    for (const id of gate ? store : library) {
      const item = catalog.featureById(id);
      if (item.disabled || (item.member && !STSettingsMembership.canUse(item, gate.membership()))) continue;
      const dep = catalog.dependency(item);
      const enabled = key => gate ? gate.on(key) : config[key] === true;
      if (!(dep.mode === "all" ? dep.ids.every(enabled) : dep.ids.some(enabled))) continue;
      const previous = config[id];
      if (typeof previous !== "boolean") throw new TypeError("开关配置无效 " + id);
      rows.push({ id, title: STI18n.t("settings.feature." + id + ".name"),
        value: STI18n.t(previous ? "common.enabled" : "common.disabled"),
        async toggle(operationId) {
          const ok = await storage.set(id, !previous, { strict: true, operationId, expected: { [id]: previous } });
          if (!ok) throw new Error(STI18n.t("common.saveFailed"));
        } });
    }
    return rows;
  }
  globalThis.STGamepadSettings = Object.freeze({ read });
})();
