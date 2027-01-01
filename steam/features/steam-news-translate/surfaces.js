/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 商店、社区和大屏公告的文章定位、按钮与导航生命周期
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const CARD = ".vO1QeI3w9Dk-.zMH1K8bigkM-";
  const TITLE = "._3wNjVve5vqc-";
  const BUTTON = ".steam-buff-news-translate-button[data-news-placement]";
  const STYLE = `
    ${BUTTON} {
      box-sizing: border-box;
      display: inline-grid;
      place-items: center;
      position: relative;
      width: 50px;
      height: 50px;
      flex: none;
      margin: 0 0 8px;
      padding: 0;
      border: 1px solid var(--st-color-steam-toolbar-button-border);
      border-radius: var(--st-control-radius);
      background: var(--st-color-steam-toolbar-button-bg);
      box-shadow: var(--st-shadow-steam-toolbar-button);
      cursor: pointer;
      transition: background-color var(--st-motion-fast), transform var(--st-motion-fast);
    }
    ${BUTTON} > img {
      display: block;
      width: 64%;
      height: auto;
      margin: 0;
      pointer-events: none;
      filter: var(--st-filter-icon-steam-blue);
    }
    ${BUTTON}[data-news-placement="gamepad"] {
      position: fixed;
      top: clamp(12px, 3vh, 36px);
      left: min(calc(50% + var(--st-news-half) + 12px), calc(100% - var(--st-news-size) - 8px));
      --st-news-size: clamp(44px, 6vh, 72px);
      width: var(--st-news-size);
      height: var(--st-news-size);
      z-index: var(--st-z-index-raised);
    }
    ${BUTTON}[data-news-placement="heading"] {
      position: absolute;
      top: 12px;
      right: 12px;
      width: 40px;
      height: 40px;
    }
    .bD0kY0dKy3k-:has(> ${BUTTON}[data-news-placement="heading"]) {
      padding-right: 64px;
    }
    ${BUTTON}:is(:hover, :focus-visible, .gpfocus):enabled {
      border-color: var(--st-color-steam-toolbar-button-border-hover);
      background-color: var(--st-color-steam-toolbar-button-bg-hover);
    }
    ${BUTTON}:is(:focus-visible, .gpfocus) {
      outline: 2px solid var(--st-color-steam-blue);
      outline-offset: 2px;
      transform: scale(1.06);
    }
    ${BUTTON}:enabled:active { transform: scale(.96); }
    ${BUTTON}:disabled { opacity: .6; cursor: default; }
    ${BUTTON}[data-state="loading"] {
      opacity: 1;
      cursor: wait;
      background-image: linear-gradient(90deg, transparent 35%, var(--st-color-steam-blue-alpha-55), transparent 65%);
      background-size: 220% 100%;
      background-position: var(--st-news-button-sweep-x) 0;
    }
    ${BUTTON}[data-state="done"] { border-color: var(--st-color-success); }
    ${BUTTON}[data-state="error"] { border-color: var(--st-color-danger); }
    ${BUTTON}[data-state="error"]::after {
      content: attr(aria-label);
      position: absolute;
      top: 100%;
      margin-top: 4px;
      right: 0;
      width: max-content;
      max-width: min(280px, 65vw);
      padding: 6px 10px;
      font-size: 14px;
      line-height: 1.5;
      color: var(--st-color-danger-text);
      background: var(--st-dialog-surface);
      border-radius: var(--st-control-radius);
      white-space: normal;
      overflow-wrap: anywhere;
      pointer-events: none;
    }
    @media (prefers-reduced-motion: reduce) {
      ${BUTTON} { transition: none; transform: none !important; }
      ${BUTTON}[data-state="loading"] { background: var(--st-color-steam-blue-alpha-28); }
    }
  `;
  let createView, visibleCard;

  // 大屏标题是普通 div，只有带官方文章链接的桌面标题才能提供链接元数据
  function articleMeta(title) {
    if (title.tagName !== "A") return {};
    const url = new URL(title.href);
    const match = url.pathname.match(/^\/news\/app\/(\d+)\/view\/(\d+)\/?$/);
    if (globalThis.STConfig.matchers.isSteamStoreHost(url.hostname) && match) {
      return { appid: match[1], gid: match[2], href: url.origin + url.pathname };
    }
    return {};
  }

  function article(root, card, titleContainer, bodyHost, target, placement) {
    const link = titleContainer?.querySelector(`:scope > ${TITLE}`);
    if (!link || !target) return null;
    const contract = {
      card, panel: root, titleContainer, link, typeHost: titleContainer.querySelector(".KwOhtU9RR3w-"),
      bodyHost, valid: !!bodyHost, reason: bodyHost ? "" : "body-host-mismatch", meta: articleMeta(link),
    };
    return { card, contract, target, placement };
  }

  function resolve({ root, native, standalone }) {
    if (!root.isConnected || document.hidden) return null;
    if (standalone) {
      const card = root.closest(".EventDetail").parentElement;
      const heading = card.querySelector(":scope > .bD0kY0dKy3k-");
      return article(root, card, heading, root, heading, "heading");
    }
    const gamepad = native || (document.documentElement.classList.contains("GamepadMode") &&
      globalThis.STClientEnvironment.isSteamClientPage());
    const list = native ? root.querySelector(".lAX7o7btTok- > .ReactVirtualized__Grid__innerScrollContainer")
      : root.querySelector(":scope > .oN6p82rKRck-");
    if (!list) return null;
    // 大屏库预渲染左右文章，滚动期间优先跟随 Steam 当前焦点，不选占位卡
    const focused = native && document.activeElement.closest("._28-8gO9ClV4-");
    const cards = native ? list.querySelectorAll(`._28-8gO9ClV4- > .Panel > ${CARD}`)
      : list.querySelectorAll(`:scope > ${CARD}, :scope > .FWBjPdaX-Nk- > ${CARD}`);
    const card = focused && list.contains(focused) ? focused.querySelector(`:scope > .Panel > ${CARD}`) : visibleCard(root, cards);
    if (!card) return null;
    const heading = card.querySelector(":scope > .DCoTBaIhgjA- > .bD0kY0dKy3k-");
    const body = card.querySelector(":scope > .Dw62Gq5AJZE- > .aFhUTUuEGZ4-._3aW3Mxt8m1Q-");
    if (gamepad) return article(root, card, heading, body, root, "gamepad");
    const toolbar = root.querySelector(":scope > .xrOiSU9R97s- .jcxmsuUFA2M-");
    return article(root, card, heading, body, toolbar, "toolbar");
  }

  /** 打开已确认的公告，返回本次挂载的释放入口。面板关闭或文档隐藏后停止所有局部交互 */
  function open(options) {
    const { root, native, standalone, config } = options;
    const style = document.createElement("style");
    style.textContent = STYLE;
    const events = new AbortController();
    let current, activeButton;
    const view = createView({
      prepare: options.prepare, translate: options.translate,
      resolve() {
        current = resolve(options);
        return current;
      },
      attach(button, activate) {
        activeButton = button;
        button.dataset.newsPlacement = current.placement;
        if (current.placement !== "gamepad") return;
        const action = crypto.randomUUID();
        const mount = crypto.randomUUID();
        button.dataset.newsMount = mount;
        // 由当前公告控制网页悬浮栏，换篇时旧按钮的释放不能影响新公告
        if (!native) document.documentElement.dataset.stNewsPad = mount;
        button.dataset.newsAction = globalThis.STI18n.text("settings.nav.page.translate", "翻译");
        button.addEventListener(action, activate);
        button.style.setProperty("--st-news-half", `${current.card.clientWidth / 2}px`);
        options.bindGamepad({ mount, action }).catch(error => {
          if (activeButton !== button) return;
          button.dataset.state = "error";
          button.title = globalThis.STI18n.text("steam.newsTranslate.gamepadFailed", "手柄翻译不可用");
          button.setAttribute("aria-label", button.title);
          globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "steam-news-translate",
            event: "news-gamepad-bind-failed", message: "公告手柄操作注册失败", level: "error" });
        });
      },
      detach(button) {
        if (button.dataset.newsMount) {
          if (document.documentElement.dataset.stNewsPad === button.dataset.newsMount)
            delete document.documentElement.dataset.stNewsPad;
          button.dispatchEvent(new Event("steam-buff-news-detach"));
        }
        activeButton = null;
      },
    }, config);
    function refresh() {
      if (!root.isConnected) {
        options.close();
        return;
      }
      const previous = current;
      view.refresh();
      if (previous?.card !== current?.card) {
        if (previous) resize.unobserve(previous.card);
        if (current && current.card !== root) resize.observe(current.card);
      }
      if (current?.placement === "gamepad" && activeButton) {
        activeButton.style.setProperty("--st-news-half", `${current.card.clientWidth / 2}px`);
      }
    }
    const resize = new ResizeObserver(refresh);
    document.head.appendChild(style);
    resize.observe(root);
    if (!standalone) {
      root.addEventListener("scrollend", refresh, { capture: true, signal: events.signal });
      if (native) root.addEventListener("focusin", refresh, { signal: events.signal });
    }
    function dispose() {
      events.abort();
      resize.disconnect();
      view.dispose();
      style.remove();
    }
    try {
      refresh();
    } catch (error) {
      dispose();
      throw error;
    }
    return { dispose };
  }

  globalThis.STNewsSurface = Object.freeze({
    /** 由同一隔离环境中的新闻 UI 注入公用翻译流程和多卡可见面积选择器 */
    register(factory, pickCard) {
      createView = factory;
      visibleCard = pickCard;
    },
    open,
  });
})();
