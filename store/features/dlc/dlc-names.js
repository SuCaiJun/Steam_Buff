/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 商店本体与 DLC 专区的名称显示
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";

  const api = window.STStore;
  const names = window.STAppTitleNames;
  const hubId = () => window.STConfig.matchers.storeDlcAppId(location.pathname);
  const section = ".game_area_dlc_section";
  const recommendation = ".recommendation";
  let view;

  function target() {
    if (!hubId() && api.gamepad) return api.gamepad.dlc();
    return hubId() ? document.getElementById("RecommendationsRows") : document.querySelector(section);
  }

  function itemId(link) {
    if (!link || link.origin !== location.origin) return null;
    const match = /^\/app\/([1-9]\d*)(?:\/|$)/.exec(link.pathname);
    return match && Number.isSafeInteger(Number(match[1])) ? Number(match[1]) : null;
  }

  function detailRow(row) {
    const appid = itemId(row);
    const title = row.querySelector(".game_area_dlc_name");
    if (!appid || !title) return null;
    // 推荐原因和购买复选框都是子元素，商品原名只取直接文本
    const original = names.text(Array.from(title.childNodes)
      .filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.data).join(""));
    return { appid, title, original };
  }

  function hubRow(row) {
    const link = row.querySelector("a.recommendation_link");
    const appid = itemId(link);
    const capsule = row.querySelector("a.store_capsule");
    if (!appid || itemId(capsule) !== appid || capsule.dataset.dsAppid !== String(appid)) return null;
    const title = link.querySelector(".recommendation_type_ctn > .color_created");
    return title && { appid, title, original: names.text(title) };
  }

  function readRows(node, parent) {
    const hub = hubId();
    if (!hub && api.gamepad) return api.gamepad.dlcRows(node).filter(row => row.appid !== parent);
    const rows = node.querySelectorAll(hub ? recommendation : "a.game_area_dlc_row[href]");
    return Array.from(rows, hub ? hubRow : detailRow).filter(row => row && row.original && row.appid !== parent);
  }

  function refresh() {
    if (!view || document.hidden) return;
    const node = target();
    if (node !== view.node) {
      const { context } = view;
      stop();
      if (node && context.isCurrent()) start(context);
      return;
    }
    view.list.update(readRows(node, view.parent));
  }

  function start(context) {
    if (view) return true;
    const node = target();
    if (!node) return false;
    const hub = hubId();
    const parent = hub || Number(context.info.appId);
    const member = api.settings.membership();
    const sources = names.sources(api.settings.all());
    const state = { context, parent, node, observer: null };
    view = state;
    const current = () => view === state && context.isCurrent() && api.settings.on(names.FEATURE)
      && api.settings.membership().userId === member.userId;
    const getDevice = async () => {
      const device = await window.STBuff.scope();
      if (device.version !== "V2" || device.ownerId !== member.userId) throw window.STBuff.ownerChanged();
      return device;
    };
    state.list = window.STDlcTitleNames.create({ domain: "store", getDevice, sources, container: node, current });
    if (!hub && api.gamepad) {
      // 轮播替换卡片或补齐标题时刷新，译名属性和价格节点不触发重读
      state.observer = new MutationObserver(records => {
        if (!document.hidden && view === state && records.some(record => record.target === node ||
          record.target.matches("a.ufo-chn6zRk-, .QKlzhnHROyA-, .QKlzhnHROyA- > h1")) && current()) refresh();
      });
      window.STObserverUtils.createVisibilityGatedObserver(state.observer, node,
        { childList: true, subtree: true, attributeFilter: ["href"] }, { resolveTarget: target, onResume: refresh });
    } else if (hub) {
      // 专区按页追加包装节点，两个商品链接在不同层级。只处理页面、行、标题或商品身份变化
      state.observer = new MutationObserver(records => {
        if (document.hidden || view !== state) return;
        if (records.some(record => record.type === "attributes"
          ? record.target.matches("a.store_capsule, a.recommendation_link")
          : record.target === node || record.target.parentElement === node
            || record.target.matches(".recommendation, .color_created, .recommendation_type_ctn")) && current()) refresh();
      });
      window.STObserverUtils.createVisibilityGatedObserver(state.observer, node,
        { childList: true, subtree: true, attributeFilter: ["href", "data-ds-appid"] },
        { resolveTarget: target, onResume: refresh });
    } else {
      node.addEventListener("st-dlc-section-replaced", refresh);
      document.addEventListener("visibilitychange", refresh);
    }
    refresh();
    return true;
  }

  function stop() {
    document.removeEventListener("visibilitychange", refresh);
    view?.node.removeEventListener("st-dlc-section-replaced", refresh);
    view?.observer?.disconnect();
    view?.list.stop();
    view = null;
  }

  api.features.dlcNames = Object.freeze({ start, target, stop,
    page: (ids, visible) => view?.list.page(ids, visible),
  });
})();
