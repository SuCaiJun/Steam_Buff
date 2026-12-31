/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 库属性 DLC 页的个人名称显示
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";

  const id = "library-dlc-names";
  const panelSelector = "[role='tabpanel'][id*='/app/'][id$='/properties/dlc_Content']";
  const linkSelector = "[role='cell'] > a[href^='steam://url/StoreAppPage/']";

  function start(api, _feature, _context, scope) {
    const transition = document.querySelector(".DialogContentTransition > [role='tabpanel'][id*='/app/'][id*='/properties/']")?.parentElement;
    // 弹窗外壳可能先于页签创建，交回原有客户端准入流程再次确认
    if (!transition) return { started: false, reason: "property-panel-pending" };
    const host = window.STSurfaceManager.createHost({ id });
    const changed = new Map();
    let table;
    let parent;
    let names;
    const style = document.createElement("style");
    // 保留链接的原生焦点和跳转，键盘聚焦时也能看到原名
    style.textContent = `
      ${panelSelector} a:focus-visible[data-st-dlc-original]::after {
        content: attr(data-st-dlc-original); display: block; overflow-wrap: anywhere; opacity: .8;
      }`;
    document.head.append(style);
    scope.style("original-name", style);

    function restore(link) {
      const entry = changed.get(link);
      if (!entry) return;
      // Steam 可能已把同一节点交给下一项，不能把旧文案写回新行
      if (entry.text.data === entry.name) entry.text.data = entry.original;
      link.removeAttribute("data-st-dlc-original");
      if (link.title === entry.original) link.removeAttribute("title");
      if (link.getAttribute("aria-label") === entry.label) link.removeAttribute("aria-label");
      changed.delete(link);
    }

    function clear() {
      for (const link of changed.keys()) restore(link);
    }

    function paint(link) {
      const match = /^steam:\/\/url\/StoreAppPage\/([1-9]\d*)$/.exec(link.getAttribute("href"));
      const key = match && match[1];
      const name = key && key !== parent && names[key];
      const old = changed.get(link);
      // 封面随数量隐藏，标题始终是链接内包装节点的最后一个 div
      const title = link.querySelector(":scope > div > div:last-child");
      const text = title?.firstChild;
      if (old && old.text === text && old.name === name && text.data === name) return;
      restore(link);
      if (!name || text?.nodeType !== Node.TEXT_NODE || title.childNodes.length !== 1
        || !text.data.trim() || name === text.data || link.hasAttribute("title") || link.hasAttribute("aria-label")) return;
      const original = text.data;
      const label = `${name} (${original})`;
      changed.set(link, { text, name, original, label });
      link.dataset.stDlcOriginal = original;
      link.title = original;
      link.setAttribute("aria-label", label);
      text.data = name;
    }

    function refreshNames() {
      if (!table) return;
      names = api.ctx.userNames();
      for (const link of table.querySelectorAll(linkSelector)) paint(link);
    }

    function mount() {
      clear();
      const panel = transition.querySelector(":scope > [role='tabpanel']");
      const match = panel && /\/app\/([1-9]\d*)\/properties\/dlc_Content$/.exec(panel.id);
      parent = match && match[1];
      table = parent && panel.querySelector("[role='table']");
      const observer = host.observe(transition, update, { childList: true });
      if (panel) observer.observe(panel, { attributeFilter: ["id"] });
      if (!table) return;
      observer.observe(table, { childList: true });
      refreshNames();
    }

    function update(records) {
      if (records.some(record => record.target !== table)) return mount();
      // 原生搜索和排序只增删或移动表格直属行，复选框、图片和日期变化不触发
      for (const record of records) {
        for (const row of record.removedNodes) {
          if (row.nodeType !== Node.ELEMENT_NODE || row.parentElement === table) continue;
          for (const link of row.querySelectorAll(linkSelector)) restore(link);
        }
        for (const row of record.addedNodes) {
          if (row.nodeType !== Node.ELEMENT_NODE || row.parentElement !== table) continue;
          for (const link of row.querySelectorAll(linkSelector)) paint(link);
        }
      }
    }

    scope.listener("names", document, window.STConfig.libraryNameMode.snapshotChangedEvent, refreshNames);
    scope.resource({ key: "properties", type: "surface", dispose() { host.stop(); clear(); } });
    mount();
  }

  window.SteamBuff.reg.addEntry(id, "steam/features/library-independent-name/dlc-properties.js", start);
})();
