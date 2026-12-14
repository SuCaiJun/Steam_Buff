/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 商店 app 卡片角标共享扫描器
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const api = window.STStore;
  if (!api) return;
  const observerUtils = window.STObserverUtils;
  if (typeof observerUtils?.createVisibilityGatedObserver !== "function") {
    throw new Error("商品角标扫描器缺少 Observer 生命周期依赖");
  }

  const OWNER = "store:app-card-badge-scanner";
  const SCAN_DELAY_MS = 1000;
  const OBSERVER_DEBOUNCE_MS = 1000;
  const BOOTSTRAP_RETRY_MAX = 10;
  const MISSING_TARGET_LOG_MS = 30_000;
  const EXCLUDED_TARGET_SELECTOR = "#home_maincap_v7 .store_main_capsule, .carousel_container.maincap .store_main_capsule";
  const TARGET_STATE_CLASSES = Object.freeze([
    "st_subscription_target",
    "st_family_library_badge_target",
    "st_subscription_pos",
    "st_store_cart_badge_target",
    "st_store_image_badge_target",
  ]);
  const TARGET_STATE_DATA_KEYS = Object.freeze([
    "stSubId",
    "stSubType",
    "stSubScope",
    "stSubDone",
    "stFgId",
    "stFgType",
    "stFgScope",
    "stFgDone",
  ]);
  const VALID_SCOPES = Object.freeze(new Set(["store", "wishlist", "cart"]));
  const MENU = ".XLbP8xOkCYw-.Panel";
  const PACKAGE_ROW = ".bundle_package_item .tab_item, .package_landing_page_item_list .tab_item";
  const DEMO = "#tab_trendingfree_content a.tab_row_item, .morelikethis_block #demogames3 a.similar_grid_capsule";
  const STORE_CARD = [
    "[data-ds-appid]:not(.gutter_item)",
    "#search_resultsRows a.search_result_row[href*='/app/']",
    "#StoreTemplate .Panel .Panel a[href*='/app/']",
    ".SaleSectionContainer a[href*='/app/']",
    ".SaleSectionCarousel a[href*='/app/']",
    ".SaleSectionCtn .VideoRow a[href*='/app/']",
    ".LibraryAssetExpandedDisplay a[href*='/app/']",
    "#module_discounts_and_events a[href*='/app/']",
    ".personal_calendar_ctn a[href*='/app/']",
    ".similar_grid_ctn a.similar_grid_capsule",
    ".creator_grid_ctn a.store_capsule",
    MENU + " .WHV9yn7TELM- a.QHiQcR8jG10-[href*='/app/']",
    ".tab_item",
  ].join(",");
  const OLD_WISHLIST = "#wishlist_ctn a[href*='/app/'], #wishlist_list a[href*='/app/']";
  const STORE_REGIONS = [
    ".PU7fdVEQB8s-.Panel", "#search_resultsRows", "#search_result_container", ".tab_content_ctn",
    ".SaleOuterContainer", ".SaleSectionContainer", ".related_items_ctn", ".morelikethis_block",
    ".page_header_ctn.more_like", ".creator_grid_ctn", ".bundle_package_item", ".package_landing_page_item_list",
    MENU,
  ].join(",");
  const entries = new Map();
  const cards = new Map();
  const roots = new Set();
  const menuRoots = new Set();
  const OBSERVER_OPTIONS = Object.freeze({
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-ds-appid", "data-ds-itemkey", "href", "src", "data-delayed-image",
      "data-st-cart-line-id", "data-st-cart-select-ready"],
  });
  const disposers = new Set();
  const log = window.STLoggerFactory?.createLogger?.("store", "app-card-badge-scanner");
  let scanTimer = null;
  let cancelScanTimer = null;
  let observer = null;
  let regions = [];
  let menuFrame = 0;
  let bootstrapRetryCount = 0;
  let missingTargetLogAt = 0;
  let missingTargetLogKey = "";
  let needsFullScan = true;
  let scopeVersion = 0;

  function normalizeScope(scope) {
    const text = String(scope || "store");
    return VALID_SCOPES.has(text) ? text : "store";
  }

  function track(dispose) {
    const wrapped = () => {
      if (!disposers.delete(wrapped)) return;
      dispose();
    };
    disposers.add(wrapped);
    return wrapped;
  }

  function pageMeta(extra = {}) {
    const ctx = window.STPageContext?.snapshot?.() || {};
    return {
      path: location.pathname,
      pageType: ctx.pageType || "",
      title: document.title || "",
      ...extra,
    };
  }

  function isExcludedTarget(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    return node.matches?.(EXCLUDED_TARGET_SELECTOR)
      || !!node.closest?.("#home_maincap_v7, .carousel_container.maincap");
  }

  function cleanupExcludedTarget(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return;
    Array.from(node.children || []).forEach((child) => {
      if (child.classList?.contains("st_subscription_badges")) {
        child.remove();
      }
    });
    node.classList.remove(...TARGET_STATE_CLASSES);
    TARGET_STATE_DATA_KEYS.forEach((key) => {
      delete node.dataset?.[key];
    });
  }

  function cleanupExcludedTargets(root = document) {
    const nodes = new Set();
    if (root?.matches?.(EXCLUDED_TARGET_SELECTOR)) {
      nodes.add(root);
    }
    root?.querySelectorAll?.(EXCLUDED_TARGET_SELECTOR).forEach((node) => nodes.add(node));
    nodes.forEach(cleanupExcludedTarget);
  }

  function activeScopes() {
    const scopes = new Set();
    for (const entry of entries.values()) {
      entry.scopes.forEach(scope => scopes.add(scope));
    }
    return scopes;
  }

  function coverAppId(image) {
    const src = image.getAttribute("src") || "";
    const path = /(?:^|\/)trans\.gif(?:[?#]|$)/.test(src) ? image.dataset.delayedImage : src;
    return path?.match(/(?:^|\/)apps\/(\d+)\//)?.[1] || "";
  }

  // Demo 链接会跳转到本体。只有已核实的两个 Demo 区、商品键和封面同时指向同一试玩版才例外。
  function demoImage(node, id) {
    if (!node.matches(DEMO) || node.dataset.dsItemkey !== "App_" + id) return null;
    const image = node.querySelector("img");
    return image && coverAppId(image) === id ? image : null;
  }

  // 一张封面只归一个商品所有。父级 Panel、组合包和普通文字链接不能代领子卡片。
  function storeCard(base) {
    const dataId = base.getAttribute("data-ds-appid");
    const linkedId = api.dom.appIdFromSteamUrl(base.href);
    const id = dataId ?? linkedId;
    if (!/^[1-9]\d*$/.test(id)) return null;
    if (base.matches(PACKAGE_ROW)) {
      const link = base.querySelector("a.tab_item_overlay[href*='/app/']");
      const image = base.querySelector("img.tab_item_cap_img");
      return image && api.dom.appIdFromSteamUrl(link?.href) === id ? { appId: id, image, link } : null;
    }
    if (base.matches("a") && !linkedId) return null;
    const demo = !!linkedId && id !== linkedId;
    const image = demo ? demoImage(base, id) : api.dom.imageBadgeForNode(base, id);
    if (!image) return null;
    const link = image.closest("a");
    if (base.closest(MENU) && !image.matches(".WHV9yn7TELM- a.QHiQcR8jG10- > .Jhq3hD97Ms8- > img")) return null;
    return { appId: id, image, link };
  }

  function candidates(root, selector) {
    const nodes = Array.from(root.querySelectorAll(selector));
    if (root.nodeType === Node.ELEMENT_NODE && root.matches(selector)) nodes.unshift(root);
    return nodes;
  }

  function regularTargets(scopes, root) {
    const nodes = [];
    const seen = new Set();
    function add(base, scope) {
      if (seen.has(base)) return;
      seen.add(base);
      if (isExcludedTarget(base)) {
        cleanupExcludedTarget(base);
        return;
      }
      const item = storeCard(base);
      if (item) nodes.push({ ...item, node: base, type: "image", scope,
        badgePlacement: scope === "wishlist" ? "top-left" : "bottom-left" });
    }
    if (scopes.has("store")) {
      for (const node of candidates(root, STORE_CARD)) {
        add(node.closest("[data-ds-appid]") || node, "store");
      }
    }
    if (scopes.has("wishlist")) {
      for (const link of candidates(root, OLD_WISHLIST)) add(link.closest("[data-ds-appid]") || link, "wishlist");
      const wishlist = api.wishlistDom;
      for (const row of wishlist.rows(root)) {
        const node = wishlist.card(row);
        const appId = String(wishlist.rowAppid(row));
        const image = node && api.dom.imageBadgeForNode(node, appId);
        const identity = wishlist.titleNode(row);
        if (!image || api.dom.appIdFromSteamUrl(identity?.href) !== appId) continue;
        nodes.push({ node, image, appId, identity, link: image.closest("a"), type: "image",
          scope: "wishlist", badgePlacement: "top-left" });
      }
    }
    return nodes;
  }

  function cartTargets(scopes, root) {
    if (!scopes.has("cart")) return [];
    return api.dom.cartBadgeTargets(root).map(item => ({
      ...item, link: item.image.closest("a"), type: "cart", scope: "cart", badgePlacement: "top-left",
    }));
  }

  // 保留最外层的已验证业务区，避免多层轮播和搜索父子容器重复监听、重复解析。
  function disjoint(nodes) {
    return Array.from(nodes).filter(node => {
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        if (nodes.has(parent)) return false;
      }
      return true;
    });
  }

  function regionsFor(scopes) {
    const result = new Set();
    function add(node) {
      if (node && node !== document.body && node !== document.documentElement
          && node.id !== "StoreTemplate" && node.id !== "responsive_page_template_content") result.add(node);
    }
    if (scopes.has("store")) {
      document.querySelectorAll(STORE_REGIONS).forEach(add);
      if (location.pathname === "/") {
        document.querySelectorAll(".main_content_ctn, .home_ctn #content_more, #module_discounts_and_events, .personal_calendar_ctn").forEach(add);
      }
    }
    if (scopes.has("wishlist")) {
      document.querySelectorAll("#wishlist_ctn, #wishlist_list").forEach(add);
      add(api.wishlistDom.listObserverTarget());
    }
    if (scopes.has("cart")) add(api.dom.cartBadgeObserverTarget());
    return disjoint(result);
  }
  function shouldLogMissingTarget(scopes, candidateCount) {
    const at = Date.now();
    const key = `${location.pathname}:${Array.from(scopes).join(",")}:${candidateCount > 0 ? "has-candidates" : "empty"}`;
    if (missingTargetLogKey === key && at - missingTargetLogAt < MISSING_TARGET_LOG_MS) {
      return false;
    }
    missingTargetLogKey = key;
    missingTargetLogAt = at;
    return true;
  }

  function targetsFor(scopes = activeScopes(), root = document) {
    if (!root) return [];
    if (scopes.has("store")) cleanupExcludedTargets(root);
    const targets = [...regularTargets(scopes, root), ...cartTargets(scopes, root)];
    const route = location.pathname;
    return targets.map(item => ({
      ...item, route,
      dataId: item.node.getAttribute("data-ds-appid"),
      itemKey: item.node.getAttribute("data-ds-itemkey"),
      linkedId: api.dom.appIdFromSteamUrl(item.link.href),
      imageSrc: item.image.getAttribute("src"),
      delayed: item.image.getAttribute("data-delayed-image"),
    }));
  }

  // 套餐透明点击层与封面是兄弟节点，愿望单还需同时验证标题，不能只凭图片的最近祖先。
  function isCurrent(target) {
    const { node, image, link, identity } = target;
    // 页面和商品链接上的追踪参数不会改变商品，试玩版的链接身份单独与原本体比较。
    if (!node.isConnected || target.route !== location.pathname || isExcludedTarget(node)) return false;
    if (!node.contains(image) || !node.contains(link) || api.dom.appIdFromSteamUrl(link.href) !== target.linkedId
        || node.getAttribute("data-ds-appid") !== target.dataId || node.getAttribute("data-ds-itemkey") !== target.itemKey) return false;
    // Steam 用真实封面替换 trans.gif 时仍是同一游戏。保留命中结果，避免防抖期间短暂消失。
    if ((image.getAttribute("src") !== target.imageSrc || image.getAttribute("data-delayed-image") !== target.delayed)
        && coverAppId(image) !== target.appId) return false;
    if (identity && (!node.contains(identity) || api.dom.appIdFromSteamUrl(identity.href) !== target.appId)) return false;
    return target.scope !== "cart" || (node.matches(api.dom.cartBadgeSelector) && (node.dataset.stCartLineId || "") === target.lineId);
  }

  // 每个功能独立认领同一快照，停用范围、换页、换图或复用节点会使旧任务立即失效。
  function claim(featureId, target) {
    const entry = entries.get(featureId);
    if (!entry || !entry.scopes.has(target.scope) || !isCurrent(target)) return null;
    const version = entry.versions.get(target.scope);
    const old = entry.records.get(target.node);
    if (old && old.version === version && old.target === target) return { token: old, fresh: false };
    const token = { target, version };
    token.valid = () => entries.get(featureId) === entry && entry.scopes.has(target.scope)
      && entry.versions.get(target.scope) === version && entry.records.get(target.node) === token && isCurrent(target);
    entry.records.set(target.node, token);
    return { token, fresh: true };
  }

  function ownNode(node) {
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    return !!element?.closest(".st_subscription_badges");
  }

  function forgetCard(node) {
    if (!cards.delete(node)) return;
    entries.forEach(entry => {
      entry.records.delete(node);
      entry.handler.release?.(node);
    });
    api.dom.releaseBadgeTarget(node);
    cleanupExcludedTarget(node);
  }

  function changedRoot(node, scopes) {
    if (scopes.has("wishlist")) {
      const row = node.closest(api.wishlistDom.ROW_SEL);
      if (row) return row;
      return node.closest(OLD_WISHLIST);
    }
    if (scopes.has("cart")) return node.closest(api.dom.cartBadgeSelector);
    const base = node.closest(STORE_CARD);
    return base?.closest("[data-ds-appid]") || base;
  }

  // 删除后的节点已失去祖先选择器上下文，只检查可能持有快照的节点，不枚举整页。
  function forgetRemoved(node) {
    forgetCard(node);
    if (!node.childElementCount) return;
    node.querySelectorAll("a, [data-ds-appid], .tab_item, .st_subscription_target, .st_family_library_badge_target, "
      + ".st_cart_select_row, [data-st-cart-line-id], .i-xXuvHLioU-, [role='button']").forEach(forgetCard);
  }

  function previousCard(node) {
    for (let parent = node; parent; parent = parent.parentElement) {
      const target = cards.get(parent);
      if (target) return target;
    }
    return null;
  }

  function onMutation(records) {
    const scopes = activeScopes();
    for (const record of records) {
      if (ownNode(record.target)) continue;
      const node = record.target;
      if (record.attributeName === "src" && node.tagName !== "IMG") continue;
      const pending = node.closest(MENU) ? menuRoots : roots;
      if (record.type === "childList") {
        let changed = false;
        for (const removed of record.removedNodes) {
          if (removed.nodeType !== Node.ELEMENT_NODE) continue;
          if (ownNode(removed)) {
            // React 有时仅替换链接内的子节点。自行撤销槽位时，绘制器已清除定位标记。
            if (removed.classList.contains("st_subscription_badges") && !node.contains(removed)
                && node.matches(".st_store_image_badge_target, .st_store_cart_badge_target") && cards.has(node)) {
              forgetCard(node);
              changed = true;
            }
            continue;
          }
          forgetRemoved(removed);
          changed = true;
        }
        for (const added of record.addedNodes) {
          if (added.nodeType !== Node.ELEMENT_NODE || ownNode(added)) continue;
          pending.add(added);
          changed = true;
        }
        if (!changed) continue;
      }
      // 属性被删时原选择器可能已经失效，先按旧快照撤销，再认领变化后的商品。
      const old = previousCard(node);
      if (old && !isCurrent(old)) forgetCard(old.node);
      else if (old && record.type === "attributes" && (node === old.image || node === old.link || node === old.identity)) continue;
      const card = changedRoot(node, scopes);
      if (card) pending.add(card);
    }
    if (roots.size) queueScan(OBSERVER_DEBOUNCE_MS);
    // 顶部菜单在关闭时会被卸载，单独合并到下一帧，避免等列表防抖后已经消失。
    if (menuRoots.size && !menuFrame && !document.hidden) {
      menuFrame = requestAnimationFrame(() => {
        menuFrame = 0;
        scan(menuRoots);
      });
    }
  }

  function clearPending() {
    cancelScanTimer?.();
    if (menuFrame) cancelAnimationFrame(menuFrame);
    menuFrame = 0;
    roots.clear();
    menuRoots.clear();
  }

  function stopRuntime() {
    clearPending();
    observer?.disconnect();
    observer = null;
    regions = [];
    cards.forEach((_target, node) => forgetCard(node));
    window.STRuntime?.current?.()?.disposeOwner?.(OWNER);
    Array.from(disposers).forEach(dispose => dispose());
    disposers.clear();
  }

  function scan(pending = roots) {
    const scopes = activeScopes();
    if (!scopes.size || document.hidden) return;
    const full = pending === roots && needsFullScan;
    if (full) {
      needsFullScan = false;
      setupObserver();
      cards.forEach((target, node) => {
        if (!scopes.has(target.scope) || !isCurrent(target) || !regions.some(region => region.contains(node))) forgetCard(node);
      });
    }
    const sources = full ? regions : disjoint(pending).filter(node => node.isConnected && regions.some(region => region.contains(node)));
    pending.clear();
    const selected = new Map();
    for (const source of sources) {
      for (const target of targetsFor(scopes, source)) {
        const { node } = target;
        const old = cards.get(node);
        if (old && (old.image !== target.image || old.link !== target.link || old.identity !== target.identity
            || old.appId !== target.appId || !isCurrent(old))) forgetCard(node);
        if (!cards.has(node)) cards.set(node, target);
        else if (!full) api.dom.repositionBadge(target);
        selected.set(node, cards.get(node));
      }
    }
    if (!selected.size) return;
    const targets = Array.from(selected.values());
    for (const [featureId, entry] of entries) {
      const featureTargets = targets.filter(target => entry.scopes.has(target.scope));
      if (!featureTargets.length) continue;
      void dispatch(entry, featureId, featureTargets).catch(entry.handler.onError);
    }
  }

  async function dispatch(entry, featureId, targets) {
    await entry.handler.scan(targets, {
      featureId,
      scopes: Array.from(entry.scopes).join(","),
      targetCount: targets.length,
    });
  }
  function maybeRetryBootstrap() {
    if (!entries.size || bootstrapRetryCount >= BOOTSTRAP_RETRY_MAX) return;
    if (regions.some(node => node.isConnected && !node.matches(MENU))) return;
    bootstrapRetryCount += 1;
    needsFullScan = true;
    queueScan(SCAN_DELAY_MS);
  }

  function queueScan(delay = SCAN_DELAY_MS) {
    if (scanTimer || entries.size === 0 || document.hidden) return;
    let disposeTimer = null;
    let timerResource = null;
    const waitMs = Math.max(0, Number(delay) || 0);
    scanTimer = setTimeout(() => {
      if (timerResource) {
        timerResource.dispose();
      } else {
        disposeTimer?.();
      }
      scan();
      maybeRetryBootstrap();
    }, waitMs);
    const timerId = scanTimer;
    disposeTimer = track(() => {
      if (scanTimer === timerId) {
        scanTimer = null;
        cancelScanTimer = null;
      }
      clearTimeout(timerId);
    });
    cancelScanTimer = disposeTimer;
    timerResource = window.STRuntime?.current?.()?.registerResource?.({
      owner: OWNER,
      key: "scan-timer",
      type: "timer",
      dispose: disposeTimer,
    });
  }

  // 同一个可见性门控的 Observer 可监听多个互不嵌套的业务区。恢复时还原所有目标。
  function setupObserver() {
    const scopes = activeScopes();
    const next = regionsFor(scopes);
    if (observer && next.length === regions.length && next.every((node, index) => regions[index] === node)) return true;
    observer?.disconnect();
    observer = null;
    regions = next;
    if (!regions.length) return false;
    observer = new MutationObserver(onMutation);
    const observeOthers = () => {
      for (let index = 1; index < regions.length; index++) observer.observe(regions[index], OBSERVER_OPTIONS);
    };
    observerUtils.createVisibilityGatedObserver(observer, regions[0], OBSERVER_OPTIONS, { onResume: observeOthers });
    if (!document.hidden) observeOthers();
    return true;
  }

  function bindRuntime() {
    const disposeObserver = track(() => observer?.disconnect());
    window.STRuntime?.current?.()?.registerResource?.({
      owner: OWNER,
      key: "list-observer",
      type: "observer",
      dispose: disposeObserver,
    });
    const scheduleScan = () => {
      bootstrapRetryCount = 0;
      needsFullScan = true;
      queueScan(SCAN_DELAY_MS);
    };
    const onVisibility = () => {
      if (document.hidden) {
        clearPending();
        entries.forEach(entry => entry.handler.pause?.());
      } else scheduleScan();
    };
    window.addEventListener("pageshow", scheduleScan);
    document.addEventListener("visibilitychange", onVisibility);
    const dispose = track(() => {
      window.removeEventListener("pageshow", scheduleScan);
      document.removeEventListener("visibilitychange", onVisibility);
      clearPending();
    });
    window.STRuntime?.current?.()?.registerResource?.({
      owner: OWNER,
      key: "pageshow",
      type: "listener",
      meta: { event: "pageshow" },
      dispose,
    });
  }

  // 注册角标处理器并启动共享扫描资源。
  function start(featureId, scope, handler) {
    if (!featureId || typeof handler?.scan !== "function") return { started: false, observerReady: false };
    const wasIdle = entries.size === 0;
    const normalized = normalizeScope(scope);
    const shared = activeScopes().has(normalized);
    const entry = entries.get(featureId) || { scopes: new Set(), versions: new Map(), records: new WeakMap(), handler };
    entry.handler = handler;
    if (!entry.scopes.has(normalized)) entry.versions.set(normalized, ++scopeVersion);
    entry.scopes.add(normalized);
    entries.set(featureId, entry);
    if (wasIdle) {
      bootstrapRetryCount = 0;
      bindRuntime();
      if (normalized === "store") cleanupExcludedTargets();
    }
    const observerReady = shared ? !!observer : setupObserver();
    if (!observerReady && shouldLogMissingTarget(activeScopes(), 0)) {
      log?.debug?.("app-card-badge-target-missing", "商店 app 卡片角标监听目标缺失", pageMeta({ scope: normalized }));
    }
    needsFullScan = true;
    queueScan(SCAN_DELAY_MS);
    return { started: true, observerReady };
  }

  // 停止指定功能或指定 scope；没有活跃处理器时释放共享 observer/listener/timer。
  function stop(featureId, scope = "") {
    const entry = entries.get(featureId);
    if (!entry) return true;
    const normalized = scope && VALID_SCOPES.has(scope) ? scope : "";
    if (normalized) {
      entry.scopes.delete(normalized);
    } else {
      entry.scopes.clear();
    }
    if (entry.scopes.size === 0) {
      entries.delete(featureId);
    }
    if (entries.size === 0) {
      stopRuntime();
      bootstrapRetryCount = 0;
      return true;
    }
    const remaining = activeScopes();
    if (normalized && remaining.has(normalized)) return true;
    setupObserver();
    needsFullScan = true;
    queueScan(SCAN_DELAY_MS);
    return true;
  }

  api.appCardBadgeScanner = Object.freeze({
    start,
    stop,
    queue(delay = SCAN_DELAY_MS) { needsFullScan = true; queueScan(delay); },
    targets: targetsFor,
    claim,
    isCurrent,
    diagnostics() {
      return {
        activeFeatureCount: entries.size,
        scopes: Array.from(activeScopes()),
        observerReady: !!observer,
        regionCount: regions.length,
        timerActive: !!scanTimer,
      };
    },
  });
})();
