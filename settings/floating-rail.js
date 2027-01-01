/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置中心轻量悬浮入口
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const VERSION = "steam-buff-floating-rail-v3";
  if (root.STSettingsFloatingRail?.version === VERSION) {
    root.STSettingsFloatingRail.mount?.();
    return;
  }

  const ROOT_ID = "st-settings-root";
  const RAIL_MARK = "steamBuffSettingsRail";
  const REVIEW_UPDATE_EVT = "STReviewFilterUpdate";
  const RAIL_TOP_KEY = "st.settings.rail.top";
  const RAIL_SIDE_KEY = "st.settings.rail.side";
  const RAIL_MIN_TOP = 24;
  const RAIL_MARGIN = 24;
  const DRAG_THRESHOLD = 10;
  const OWNER = "settings:floating-rail";

  const runtime = root.STRuntime?.get?.({ id: "steam-buff-page-runtime" });
  const log = root.STLoggerFactory?.createLogger?.("settings", "floating-rail");

  let host = null;
  let shadow = null;
  let rail = null;
  let settingsBtn = null;
  let topBtn = null;
  let translateBtn = null;
  let reviewBtn = null;
  let reviewCount = null;
  let reviewsDialog;
  let railTop = null;
  let railSide = "right";
  let mounted = false;
  let latestReview = { count: 0, items: [] };
  let disposers = [];

  function topFrame() {
    try {
      return root.top === root;
    } catch {
      return false;
    }
  }

  function targetPage() {
    return root.STPageContext?.settingsPage?.() === "settings-web";
  }

  function ready(fn) {
    if (root.document?.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once: true });
      return;
    }
    fn();
  }

  function iconUrl() {
    return root.STSettingsAssets.settingsIcon();
  }

  function topUrl() {
    return root.STSettingsAssets.topIcon();
  }

  function commentFilterUrl() {
    return root.STSettingsAssets.commentFilterIcon();
  }

  function tr(key, fallback, params) {
    return root.STI18n.text(key, fallback, params);
  }

  function addDisposer(dispose) {
    if (typeof dispose === "function") {
      disposers.push(dispose);
    }
  }

  function listen(target, type, handler, options) {
    if (!target?.addEventListener || typeof handler !== "function") {
      return;
    }
    target.addEventListener(type, handler, options);
    addDisposer(() => target.removeEventListener(type, handler, options));
  }

  function clampRailTop(value) {
    const height = rail?.offsetHeight || 54;
    const max = Math.max(RAIL_MIN_TOP, root.innerHeight - height - RAIL_MARGIN);
    const top = Number(value);
    if (!Number.isFinite(top)) {
      return Math.round((root.innerHeight - height) / 2);
    }
    return Math.min(Math.max(top, RAIL_MIN_TOP), max);
  }

  function applyRailPos(value, side, save) {
    if (!rail) {
      return;
    }
    railTop = clampRailTop(value);
    railSide = side === "left" ? "left" : "right";
    rail.style.top = `${railTop}px`;
    rail.style.left = "auto";
    rail.style.right = "auto";
    rail.classList.toggle("left", railSide === "left");
    rail.classList.toggle("right", railSide !== "left");
    rail.style[railSide] = "0";
    if (save) {
      saveRailPos({ top: railTop, side: railSide });
    }
  }

  function moveRail(x, y) {
    if (!rail) {
      return;
    }
    const width = rail.offsetWidth || 42;
    const left = Math.min(Math.max(x, 0), Math.max(0, root.innerWidth - width));
    railTop = clampRailTop(y);
    rail.style.left = `${left}px`;
    rail.style.right = "auto";
    rail.style.top = `${railTop}px`;
  }

  function snapRail(x, y, save) {
    if (!rail) {
      return;
    }
    const width = rail.offsetWidth || 42;
    const side = x + width / 2 < root.innerWidth / 2 ? "left" : "right";
    applyRailPos(y, side, save);
  }

  const scrollModule = root.STSettingsScrollTargets;
  if (!scrollModule) {
    throw new Error("悬浮栏缺少滚动模块 settings/ui/scroll-targets.js");
  }
  const scroll = scrollModule.create();

  function toTop(container) {
    const scrollPage = container === document.body;
    const targets = scrollPage ? scroll.scrollTargets() : [container];
    if (scrollPage) {
      try {
        root.scrollTo({ top: 0, behavior: "smooth" });
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "settings", feature: "floating-rail", event: "to-top-failed", message: "设置中心处理失败", level: "warn", phase: "toTop" });
        root.scrollTo(0, 0);
      }
    }

    for (const el of targets) {
      if (!el.scrollTop) {
        continue;
      }
      try {
        el.scrollTo({ top: 0, behavior: "smooth" });
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "settings", feature: "floating-rail", event: "to-top-failed", message: "设置中心处理失败", level: "warn", phase: "toTop" });
        el.scrollTop = 0;
      }
    }
    log?.info?.("floating-rail-top-action", "轻量悬浮栏触发回到顶部", {
      targetCount: targets.length,
      railSide,
    });
  }

  function rememberScrollTarget(event) {
    // 优化: 滚动只记录真实容器。半屏显隐由标记观察负责，这里不读位置或排绘制任务
    scroll.rememberScrollTarget(event?.target);
  }

  function reviewCountBadge(count) {
    const num = Math.max(0, Math.floor(Number(count) || 0));
    return num > 99 ? "99+" : String(num);
  }

  function updateReviewButton(detail = latestReview) {
    const count = Math.max(0, Number(detail?.count ?? detail?.items?.length) || 0);
    latestReview = {
      count,
      items: Array.isArray(detail?.items) ? detail.items : [],
    };
    reviewsDialog?.update(latestReview.items);
    if (!reviewBtn) {
      return;
    }
    const title = count
      ? tr("settings.shell.filteredReviewsButtonWithCount", "查看已过滤评论（$count$）", { count })
      : tr("settings.shell.filteredReviewsButton", "查看已过滤评论");
    reviewBtn.hidden = count === 0;
    reviewBtn.title = title;
    reviewBtn.setAttribute("aria-label", title);
    if (reviewCount) {
      reviewCount.textContent = reviewCountBadge(count);
      reviewCount.hidden = count === 0;
    }
  }

  function syncReviewFilterState() {
    const items = root.STStore?.features?.reviewFilter?.hidden?.();
    if (!Array.isArray(items)) {
      return;
    }
    updateReviewButton({
      count: items.length,
      items,
    });
  }

  async function requestOpen() {
    try {
      const reply = await root.STMessageBus.request({ type: "STEAM_BUFF_OPEN_SETTINGS" }, { expectSuccess: true });
      if (reply?.success !== true || !(Number.isInteger(reply.tabId) || Number.isInteger(reply.windowId))) {
        throw new Error("打开设置中心未收到浏览器确认");
      }
    } catch (error) {
      log.error("floating-rail-settings-open-failed", "商店打开设置中心失败", { error });
      if (host?.isConnected) {
        // 扩展重载后，旧页面的消息 API 可能消失，或仍存在但调用时抛出固定错误。
        const connectionInvalidated = error.message === "Extension context invalidated."
          || !root.chrome?.runtime?.sendMessage;
        const message = connectionInvalidated
          ? tr("settings.center.connectionInvalidated", "扩展连接已失效，请刷新当前页面后重试。")
          : tr("settings.center.openFailed", "无法打开设置中心。") + " " + error.message;
        void root.STFeedback.show(shadow, { message });
      }
    }
  }

  function openReviews() {
    try {
      reviewsDialog.open(latestReview.items, reviewBtn);
    } catch (error) {
      log.error("filtered-reviews-open-failed", "查看已过滤评论失败", { error });
      if (host?.isConnected) void root.STFeedback.show(shadow, { message: error.message });
    }
  }

  async function loadRailPos() {
    try {
      const rt = await root.STSettingsBus?.rawGet?.([RAIL_TOP_KEY, RAIL_SIDE_KEY], {
        owner: OWNER,
        reason: "floating-rail-position-read",
      });
      const top = Number(rt?.[RAIL_TOP_KEY]);
      railTop = Number.isFinite(top) ? top : null;
      railSide = rt?.[RAIL_SIDE_KEY] === "left" ? "left" : "right";
    } catch (error) {
      log?.warn?.("floating-rail-position-read-failed", "轻量悬浮栏位置读取失败", {
        error,
      });
      railTop = null;
      railSide = "right";
    }
  }

  function saveRailPos(pos) {
    const top = Number(pos?.top);
    if (!Number.isFinite(top)) {
      return;
    }
    root.STSettingsBus?.rawSet?.({
      [RAIL_TOP_KEY]: top,
      [RAIL_SIDE_KEY]: pos?.side === "left" ? "left" : "right",
    }, {
      owner: OWNER,
      reason: "floating-rail-position-write",
    })?.catch?.((error) => {
      log?.warn?.("floating-rail-position-write-failed", "轻量悬浮栏位置保存失败", {
        error,
      });
    });
  }

  function button(className, title, src) {
    const node = document.createElement("button");
    node.className = className;
    node.type = "button";
    node.title = title;
    node.setAttribute("aria-label", title);
    const content = document.createElement("span");
    content.className = "content";
    const img = document.createElement("img");
    img.alt = "";
    img.src = src;
    content.appendChild(img);
    node.appendChild(content);
    return node;
  }

  function render() {
    host = document.getElementById(ROOT_ID);
    if (!host) {
      host = document.createElement("div");
      host.id = ROOT_ID;
    }
    shadow = host.shadowRoot || host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = root.STSettingsRailStyles;
    if (document.documentElement.classList.contains("GamepadMode")) {
      // 仅收起按钮，保留翻译状态、过滤结果和错误提示
      style.textContent += `
        :host-context(html.GamepadMode[data-st-store-shortcut]) .rail button,
        :host-context(html.GamepadMode[data-st-news-pad]) .rail button {display:none}
      `;
    }

    rail = document.createElement("div");
    rail.className = "rail";

    settingsBtn = button("round", tr("settings.shell.settingsButton", "设置"), iconUrl());
    const reviewTitle = tr("settings.shell.filteredReviewsButton", "查看已过滤评论");
    reviewBtn = button("comment-filter", reviewTitle, commentFilterUrl());
    reviewBtn.hidden = true;
    reviewCount = document.createElement("span");
    reviewCount.className = "comment-filter-count";
    reviewCount.hidden = true;
    reviewCount.textContent = "0";
    reviewBtn.appendChild(reviewCount);
    topBtn = button("top", tr("settings.shell.topButton", "回到顶部"), topUrl());
    topBtn.hidden = true;

    const translateItem = document.createElement("div");
    translateItem.className = "item page-translate-slot";
    const translateView = root.STSettingsPageTranslate.mount(translateItem);
    translateBtn = translateView.button;
    addDisposer(translateView.dispose);

    for (const node of [settingsBtn, translateItem, reviewBtn, topBtn]) {
      if (node === translateItem) {
        rail.appendChild(node);
        continue;
      }
      const item = document.createElement("div");
      item.className = "item";
      item.appendChild(node);
      rail.appendChild(item);
    }

    shadow.replaceChildren(style, rail);
    reviewsDialog = root.STFilteredReviews.create(shadow);
    if (!host.isConnected) {
      document.body.appendChild(host);
    }
    host.dataset[RAIL_MARK] = "1";
  }

  function bindDrag(topContainer) {
    const drag = {
      active: false,
      moved: false,
      startY: 0,
      startX: 0,
      startTop: 0,
      startLeft: 0,
      pointerId: 0,
      target: "",
      handledClick: false,
    };

    const endDrag = (event, save) => {
      if (!rail || !drag.active || event.pointerId !== drag.pointerId) {
        return;
      }
      drag.active = false;
      try {
        rail.releasePointerCapture(event.pointerId);
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "settings", feature: "floating-rail", event: "bind-drag-failed", message: "设置中心处理失败", level: "warn", phase: "bindDrag" });
      }
      rail.classList.remove("dragging");
      if (save && drag.moved) {
        snapRail(rail.offsetLeft, railTop, true);
        root.setTimeout(() => {
          drag.moved = false;
        }, 80);
      } else if (save && drag.target && event.isTrusted) {
        drag.handledClick = true;
        if (drag.target === "settings") {
          void requestOpen();
        } else if (drag.target === "review-filter") {
          openReviews();
        } else if (drag.target === "top") {
          toTop(topContainer);
        } else if (drag.target === "page-translate" && !translateBtn.disabled) {
          root.STSettingsPageTranslate.run();
        }
        root.setTimeout(() => {
          drag.handledClick = false;
        }, 80);
      }
      drag.target = "";
    };

    listen(rail, "pointerdown", (event) => {
      if (event.button !== 0 && event.pointerType === "mouse") {
        return;
      }
      drag.active = true;
      drag.moved = false;
      drag.startX = event.clientX;
      drag.startY = event.clientY;
      drag.startTop = railTop ?? rail.offsetTop;
      drag.startLeft = rail.getBoundingClientRect().left;
      drag.pointerId = event.pointerId;
      drag.target = event.target.closest(".round")
        ? "settings"
        : event.target.closest(".comment-filter")
          ? "review-filter"
          : event.target.closest(".top") ? "top"
            : event.target.closest(".page-translate") ? "page-translate" : "";
      rail.setPointerCapture(event.pointerId);
    });

    listen(rail, "pointermove", (event) => {
      if (!drag.active || event.pointerId !== drag.pointerId) {
        return;
      }
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= DRAG_THRESHOLD && !drag.moved) {
        drag.moved = true;
        rail.style.left = `${drag.startLeft}px`;
        rail.style.right = "auto";
        rail.classList.add("dragging");
      }
      if (drag.moved) {
        event.preventDefault();
        moveRail(drag.startLeft + dx, drag.startTop + dy);
      }
    });

    listen(rail, "pointerup", (event) => endDrag(event, true));
    listen(rail, "pointercancel", (event) => endDrag(event, false));

    listen(settingsBtn, "click", (event) => {
      if (!event.isTrusted) return;
      if (drag.moved || drag.handledClick) {
        event.preventDefault();
        event.stopPropagation();
        drag.moved = false;
        return;
      }
      void requestOpen();
    });
    listen(topBtn, "click", (event) => {
      if (drag.moved || drag.handledClick) {
        event.preventDefault();
        event.stopPropagation();
        drag.moved = false;
        return;
      }
      toTop(topContainer);
    });
    listen(reviewBtn, "click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (drag.moved || drag.handledClick) {
        drag.moved = false;
        return;
      }
      openReviews();
    });
    listen(translateBtn, "click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (drag.moved || drag.handledClick) {
        drag.moved = false;
        return;
      }
      root.STSettingsPageTranslate.run();
    });
  }

  function bind() {
    // 愿望单在 StoreTemplate 内滚动。显隐和点击共用同一容器，恢复滚动位置后无需等下一次滚动
    const topContainer = root.STPageContext.storePage() === "store-wishlist"
      ? document.getElementById("StoreTemplate")
      : document.body;
    bindDrag(topContainer);
    // 注: 窗口/Steam UI 尺寸变化只重排，不写入存储，避免覆盖用户手动拖动的位置。
    listen(root, "resize", () => applyRailPos(railTop, railSide, false));
    if (topContainer === document.body) {
      // 文档滚动页还需要记录内层容器，愿望单只回到列表顶部
      listen(document, "scroll", rememberScrollTarget, { passive: true, capture: true });
    }
    listen(root, REVIEW_UPDATE_EVT, (event) => updateReviewButton(event.detail || {}));
    if (!topContainer) {
      // hidden 只影响显示，禁用后脚本调用 click() 也不会触发无目标的回顶操作
      topBtn.disabled = true;
      log.warn("floating-rail-top-target-missing", "愿望单缺少 StoreTemplate，回到顶部不可用");
      return;
    }
    const release = scrollModule.watchHalfViewport(topBtn, topContainer);
    addDisposer(() => release.dispose());
  }

  function dispose() {
    reviewsDialog?.dispose();
    reviewsDialog = undefined;
    for (const disposeOne of disposers.splice(0)) {
      try {
        disposeOne();
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "settings", feature: "floating-rail", event: "dispose-failed", message: "释放界面资源失败", level: "warn", phase: "dispose" });
      }
    }
    scroll.clear();
    mounted = false;
    host?.remove();
    host = shadow = null;
    rail = null;
    settingsBtn = null;
    topBtn = null;
    translateBtn = null;
    reviewBtn = null;
    reviewCount = null;
  }

  async function mount() {
    if (!topFrame() || !targetPage() || !document.body) {
      log?.info?.("floating-rail-mount-skipped", "轻量悬浮栏挂载跳过", {
        path: location.pathname,
        topFrame: topFrame(),
        targetPage: targetPage(),
        hasBody: !!document.body,
      });
      return false;
    }
    if (mounted) {
      log?.info?.("floating-rail-mount-skipped", "轻量悬浮栏挂载跳过", {
        path: location.pathname,
        reason: "already-mounted",
      });
      return true;
    }
    log?.info?.("floating-rail-mount-start", "开始挂载轻量悬浮栏", {
      path: location.pathname,
    });
    await root.STI18n?.ready?.();
    await loadRailPos();
    render();
    bind();
    applyRailPos(railTop, railSide, false);
    updateReviewButton(latestReview);
    syncReviewFilterState();
    mounted = true;
    runtime?.registerResource?.({
      owner: OWNER,
      key: "shadow-root",
      type: "feature-lifecycle",
      dispose,
    });
    log?.info?.("floating-rail-mount-success", "轻量悬浮栏挂载成功", {
      path: location.pathname,
      railSide,
      hiddenReviewCount: latestReview.count,
    });
    return true;
  }

  function mountSoon() {
    ready(() => {
      mount().catch((error) => {
        log?.error?.("floating-rail-mount-failed", "设置中心轻量悬浮入口挂载失败", {
          path: location.pathname,
          error,
        });
      });
    });
  }

  root.STSettingsFloatingRail = Object.freeze({
    version: VERSION,
    dispose,
    mount,
    // 只向扩展隔离上下文中的大屏菜单提供当前启用的操作，保留鼠标入口原有的信任检查
    gamepadActions() {
      if (!mounted) return [];
      const actions = [];
      for (const button of [translateBtn, reviewBtn, topBtn]) {
        if (button && !button.hidden) actions.push({
          label: button.title, translate: button === translateBtn, run: button.disabled ? null : () => button.click(),
        });
      }
      actions.push({ label: settingsBtn.title, run: requestOpen });
      return actions;
    },
  });

  if (typeof module === "object" && module.exports) {
    module.exports = root.STSettingsFloatingRail;
  }

  if (typeof document !== "undefined") {
    mountSoon();
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
