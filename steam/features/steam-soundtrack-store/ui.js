/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 桌面库原声音轨专辑商店入口
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";
  const ID = "steam-soundtrack-store";
  const ALBUM = ".craqEUaUcW4-";
  // 下载、浏览文件和附加画册都在同一操作区，末尾的原生占位节点在两种安装状态下都保留
  const SPACER = "._4kNVU4VPTAg- .AAqKuJkbeL0-";

  window.SteamBuff.reg.addEntry(ID, "ui.js", (api, feature, context, scope) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "QIalCb5PX1g- DialogButton _DialogLayout Secondary Focusable st-soundtrack-store";
    let gameColumn = null;

    function label() {
      button.textContent = window.STI18n.t("steam.soundtrack.storePage");
    }

    // 主窗口的本地路径可能仍是库首页，只接受共享路由和已渲染专辑一致的页面
    function currentAlbum(album) {
      const id = api.ctx.soundtrackAppId(album);
      return id && api.contextRouter.route() === `/library/app/${id}` ? id : 0;
    }

    function openStore() {
      const album = button.closest(ALBUM);
      const id = album && currentAlbum(album);
      if (!id) {
        button.remove();
        return;
      }
      const link = document.createElement("a");
      link.href = `steam://store/${id}`;
      link.click();
    }

    function reconcile() {
      gameColumn = null;
      if (!api.contextRouter.route().startsWith("/library/app/")) {
        button.remove();
        return;
      }
      // 专辑切换会复用操作区，按钮不保存 AppID，无需随路由拆装或丢失焦点
      if (document.hidden || button.isConnected) return;
      const album = document.querySelector(ALBUM);
      if (!album) {
        gameColumn = api.libraryDetailCards.target();
        return;
      }
      if (!currentAlbum(album)) return;
      const spacer = album.querySelector(SPACER);
      if (!spacer) return;
      label();
      // Steam 替换下载或浏览按钮时总在占位节点前插入，商店按钮必须留在它后面
      spacer.after(button);
    }

    // 路由可早于详情内容，正常游戏右栏或专辑按钮仍在时不做 DOM 查询
    function needsMount() {
      return !document.hidden && !button.isConnected && !gameColumn?.isConnected &&
        api.contextRouter.route().startsWith("/library/app/");
    }

    scope.style("button", api.styles.ensureStyle("st-soundtrack-store-style", `
      ${SPACER}:has(+ .st-soundtrack-store) { display: none; }
      button.st-soundtrack-store.DialogButton { margin-top: var(--st-spacing-sm); }
      button.st-soundtrack-store.DialogButton:focus-visible { outline: 2px solid var(--st-color-steam-blue); }
      @media (prefers-reduced-motion: reduce) { button.st-soundtrack-store.DialogButton { transition: none; } }
    `));
    scope.listener("open", button, "click", openStore);
    scope.listener("language", window, window.STI18n.CHANGE_EVENT, label);
    scope.resource({ key: "button", type: "element", dispose: () => button.remove() });
    // subscribe 会在返回清理句柄前同步通知，首次挂载须等订阅归入作用域
    let route;
    route = api.contextRouter.subscribe(() => { if (route) reconcile(); });
    scope.resource({ key: "route", type: "subscription", dispose: route.dispose });
    reconcile();
    window.STScheduler.register(ID, reconcile, needsMount, { intervalMs: 1000 });
    scope.schedulerTask("mount", ID);
    return { started: true };
  });
})();
