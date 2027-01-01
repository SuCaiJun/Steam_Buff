/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 商店搜索框中文名称联想
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root, factory) => {
  "use strict";

  const core = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = core;
    return;
  }

  const api = root.STStore;
  if (!api) return;

  const API_QUERY = root.STConfig.steamBuff("/search/suggestions");
  const API_CLICK = root.STConfig.steamBuff("/search/suggestions/click");
  const AUTH_REFRESH = root.STConfig.loginAuth("/auth/refresh");
  const STEAM_STORE = root.STConfig.vendors?.steamStore;
  const STEAM_SHARED_CDN = root.STConfig.vendors?.steamSharedCdn;
  const DEBOUNCE_MS = 300;
  const SCAN_DEBOUNCE_MS = 300;
  const CACHE_MS = 45 * 1000;
  const HOST_CLASS = "st-search-suggestions";
  const INPUT_SEL = [
    "#store_nav_search_term",
    "#term",
    "input[name='term'][type='text']",
    "form[action*='/search'] input[type='text']",
  ].join(",");
  const FALLBACK_IMG = (() => {
    try {
      return root.chrome?.runtime?.getURL?.("images/store/search-fallback.png") || "";
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "store", feature: "search", event: "callback-failed", message: "商店功能处理失败", level: "warn", phase: "callback" });
      return "";
    }
  })();

  const bound = new WeakSet();
  const states = new WeakMap();
  const cache = new Map();
  let options = core.defaultOptions();
  let started = false;
  let generation = 0;
  let observer = null;
  let scanPending = false;
  let optionsRead = 0;
  let starting = null;

  /* 授权与接口请求 */
  function storage() {
    return root.STSettings?.storage || null;
  }

  const authClient = root.STAuthClient?.createClient({
    storage: storage(),
    refreshUrl: AUTH_REFRESH,
  });
  const log = root.STLoggerFactory.createLogger("store", "search-suggestions");

  function i18n(key, fallback, params) {
    return root.STI18n.text(key, fallback, params);
  }

  function sourceLabel(source) {
    const key = ({
      user_custom: "settings.feature.search-suggestions-user-custom.name",
      user_alias: "settings.feature.search-suggestions-user-alias.name",
      community: "settings.feature.search-suggestions-community.name",
      community_alias: "settings.feature.search-suggestions-community-alias.name",
      ai: "settings.feature.search-suggestions-ai.name",
    })[source];
    return key ? i18n(key, source) : source;
  }

  async function loadOptions() {
    const read = ++optionsRead;
    const next = core.normalizeOptions(await storage().getSearchSuggestions({ strict: true }));
    if (read !== optionsRead) return null;
    if (next.limit === options.limit && next.nativeMode === options.nativeMode) return false;
    cache.clear();
    options = next;
    return true;
  }

  async function requestSuggestions(keyword, sources, modes, bound, guard) {
    if (!authClient) {
      return [];
    }
    const startedAt = Date.now();
    log.info("search-suggestions-query-start", "开始查询搜索联想词", {
      keywordLength: String(keyword || "").length,
      sources,
      modes,
      limit: options.limit,
    });
    try {
      if (bound.version === "V2") {
        const api = root.STBuff;
        const selected = Object.keys(sources).filter(key => sources[key]);
        const reply = await api.call(bound, "search/suggestions", {
          keyword, locale: api.locale, sources: selected, limit: options.limit,
          pinyin: modes.pinyin, mnemonic: modes.mnemonic, idempotencyKey: crypto.randomUUID(),
        }, undefined, guard);
        api.ensure(typeof reply.query_id === "string" && /^[1-9]\d*$/.test(reply.query_id)
          && api.rows(reply, "search/suggestions").every(row => selected.includes(row.source)
            && Number.isSafeInteger(row.appid) && typeof row.label === "string" && typeof row.steam_name === "string"), "search/suggestions");
        return core.mergeByApp(reply.list, options.limit).map(item => ({ ...item, queryId: reply.query_id, bound }));
      }
      // URL 查询契约：keyword、sources、modes、limit 放在查询参数中；JSON 请求体保持为空。
      const query = new URLSearchParams({
        keyword: String(keyword || ""),
        sources: Object.keys(sources || {}).filter(key => sources[key]).join(","),
        modes: Object.keys(modes || {}).filter(key => modes[key]).join(","),
        limit: String(Math.min(10, Math.max(1, options.limit))),
      });
      const { body, code } = await authClient.authedPost(`${API_QUERY}?${query.toString()}`, {});
      if (code === 401 || code === 403) {
        log.warn("search-suggestions-query-failed", "搜索联想词查询未授权", {
          keywordLength: String(keyword || "").length,
          status: code,
          durationMs: Date.now() - startedAt,
        });
        return [];
      }
      if (code < 200 || code >= 300) {
        log.warn("search-suggestions-query-failed", "搜索联想词查询失败", {
          keywordLength: String(keyword || "").length,
          status: code,
          durationMs: Date.now() - startedAt,
        });
        return [];
      }
      const items = Array.isArray(body?.data) ? core.mergeByApp(body.data, options.limit) : [];
      log.info("search-suggestions-query-success", "搜索联想词查询完成", {
        keywordLength: String(keyword || "").length,
        count: items.length,
        durationMs: Date.now() - startedAt,
      });
      return items;
    } catch (error) {
      if (bound.version === "V2") throw error;
      log.error("search-suggestions-query-failed", "搜索联想词查询失败", {
        keywordLength: String(keyword || "").length,
        durationMs: Date.now() - startedAt,
        error,
      });
      return [];
    }
  }

  async function reportClick(keyword, item) {
    if (!Number(item?.appid)) {
      return false;
    }
    if (!authClient) {
      return false;
    }
    log.info("search-suggestion-click-start", "开始上报搜索联想点击", {
      appid: Number(item.appid) || 0,
      source: item.source || "",
      keywordLength: String(keyword || "").length,
    });
    if (item.bound) {
      const result = await root.STBuff.call(item.bound, "search/click", {
        idempotencyKey: crypto.randomUUID(), query_id: item.queryId, appid: item.appid, source: item.source,
      });
      root.STBuff.ensure(typeof result.counted === "boolean", "search/click");
    } else {
      await authClient.authedPost(API_CLICK, {
        keyword,
        appid: item.appid,
        source: item.source,
      });
    }
    log.info("search-suggestion-click-success", "搜索联想点击已上报", {
      appid: Number(item.appid) || 0,
      source: item.source || "",
      keywordLength: String(keyword || "").length,
    });
    return true;
  }

  function sources() {
    return core.sourcesFromSettings(api.settings?.all?.() || {});
  }

  function modes() {
    return core.modesFromSettings(api.settings?.all?.() || {});
  }

  // 缓存 key 包含来源和匹配模式，避免切换开关后复用旧候选。
  function cached(keyword, src, mode, epoch) {
    const key = epoch + ":" + core.cacheKey(keyword, src, mode);
    const item = cache.get(key);
    if (!item || Date.now() - item.time >= CACHE_MS) {
      cache.delete(key);
      return null;
    }
    return item.items;
  }

  function setCache(keyword, src, mode, items, epoch) {
    cache.set(epoch + ":" + core.cacheKey(keyword, src, mode), {
      time: Date.now(),
      items,
    });
  }

  function visible(el) {
    return !!(el?.offsetWidth || el?.offsetHeight || el?.getClientRects?.().length);
  }

  // 优先挂到 Steam 原生搜索联想层；搜索结果页没有弹层时再落到表单下方。
  function nativeLayer(input) {
    const direct = [
      document.getElementById("search_suggestion_contents"),
      document.querySelector(".search_suggestion_contents"),
      document.querySelector(".search_suggestion_popup"),
      document.querySelector('[id^="searchSuggestions_"]'),
    ].find(visible);
    if (direct) {
      return direct;
    }
    const form = input?.closest?.("form");
    return form?.querySelector?.('#search_suggestion_contents, .search_suggestion_contents, .search_suggestion_popup, [id^="searchSuggestions_"]') || null;
  }

  function findAdvancedAnchor(native) {
    const direct = native.querySelector(":scope > .search_suggest_advanced");
    if (direct) return direct;
    const links = Array.from(native.querySelectorAll(":scope > a, :scope > .search_suggest_advanced"));
    return links.reverse().find(el => /高级|advanced/i.test(el.textContent || "")) || null;
  }

  function nativeCandidates(native) {
    if (!native) {
      return [];
    }
    const advanced = findAdvancedAnchor(native);
    return Array.from(native.children).filter((el) => (
      el !== advanced
      && !el.classList?.contains(HOST_CLASS)
      && !el.classList?.contains("st-search-suggestion-head")
      && !el.classList?.contains("search_suggest_advanced")
      && !["SCRIPT", "STYLE", "TEMPLATE"].includes(el.tagName)
    ));
  }

  function setNativeHidden(el, hidden) {
    if (!el) {
      return;
    }
    if (hidden) {
      if (el.dataset.stSearchNativeHidden !== "1") {
        el.dataset.stSearchNativeHidden = "1";
        el.dataset.stSearchNativeDisplay = el.style.display || "";
      }
      el.style.display = "none";
      return;
    }
    if (el.dataset.stSearchNativeHidden !== "1") {
      return;
    }
    el.style.display = el.dataset.stSearchNativeDisplay || "";
    delete el.dataset.stSearchNativeHidden;
    delete el.dataset.stSearchNativeDisplay;
  }

  function applyNativeResults(input) {
    const native = nativeLayer(input);
    if (!native) {
      return;
    }
    // 本代查询失败时显示 Steam 原始候选，换号、重启或查询成功后恢复原偏好
    const mode = !started || states.get(input)?.failedGeneration === generation ? "default" : options.nativeMode;
    nativeCandidates(native).forEach((el, idx) => {
      setNativeHidden(el, mode === "hide" || (mode === "one" && idx > 0));
    });
  }

  function host(input) {
    const native = nativeLayer(input);
    if (native) {
      let el = Array.from(native.children).find(child => child.classList?.contains(HOST_CLASS));
      if (!el) {
        el = document.createElement("div");
        el.className = HOST_CLASS;
        const advanced = findAdvancedAnchor(native);
        if (advanced && advanced.parentElement === native) {
          native.insertBefore(el, advanced);
        } else {
          native.appendChild(el);
        }
      }
      applyNativeResults(input);
      return el;
    }

    if (!/^\/search\/?/i.test(location.pathname)) {
      return null;
    }
    const anchor = input.closest("form") || input.parentElement;
    if (!anchor) {
      return null;
    }
    let el = anchor.parentElement?.querySelector?.(`:scope > .${HOST_CLASS}`) || null;
    if (!el) {
      el = document.createElement("div");
      el.className = `${HOST_CLASS} page-mode`;
      anchor.insertAdjacentElement("afterend", el);
    }
    return el;
  }

  /* 候选渲染 */
  function clear(input) {
    if (api.gamepad) delete input.dataset.stPadMatches;
    const state = states.get(input);
    if (state) {
      clearTimeout(state.timer);
      state.timer = 0;
      state.seq += 1;
    }
    const layer = host(input);
    if (layer) {
      layer.remove();
    }
    applyNativeResults(input);
  }

  function clearAll() {
    for (const input of document.querySelectorAll(INPUT_SEL)) {
      if (input instanceof HTMLInputElement) {
        clear(input);
      }
    }
  }

  function fallbackThumb(img) {
    const fallback = img?.dataset?.stSearchFallback || "";
    if (!fallback || img.src === fallback) {
      return;
    }
    img.src = fallback;
  }

  function safeUrl(value, fallback = "") {
    const raw = String(value || "").trim();
    if (!raw) {
      return fallback;
    }
    try {
      const url = new URL(raw, location.origin);
      return ["http:", "https:", "chrome-extension:"].includes(url.protocol) ? url.href : fallback;
    } catch {
      return fallback;
    }
  }

  function bindThumbFallbacks(layer) {
    for (const img of layer.querySelectorAll(".st-search-suggestion-img[data-st-search-fallback]")) {
      img.addEventListener("error", () => fallbackThumb(img), { once: true });
      if (img.complete && img.naturalWidth === 0) {
        fallbackThumb(img);
      }
    }
  }

  function createSuggestionThumb(item, appid) {
    const capsule = appid > 0
      ? STEAM_SHARED_CDN?.appCapsule?.(appid) || ""
      : "";
    const imgUrl = safeUrl(capsule || FALLBACK_IMG);
    if (!imgUrl) {
      const empty = document.createElement("span");
      empty.className = "st-search-suggestion-img st-search-suggestion-img-empty";
      return empty;
    }
    const img = document.createElement("img");
    img.className = "st-search-suggestion-img";
    img.src = imgUrl;
    img.alt = "";
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    const fallback = safeUrl(FALLBACK_IMG);
    if (fallback) {
      img.dataset.stSearchFallback = fallback;
      img.addEventListener("error", () => fallbackThumb(img), { once: true });
    }
    return img;
  }

  function createSuggestionItem(item, index) {
    const appid = Number(item?.appid) || 0;
    const link = document.createElement("a");
    link.className = "st-search-suggestion-item match";
    link.href = safeUrl(item?.url || appUrl(appid), "#");
    link.dataset.idx = String(index);
    link.dataset.source = String(item?.source || "");

    const body = document.createElement("div");
    body.className = "st-search-suggestion-body";

    const title = document.createElement("div");
    title.className = "st-search-suggestion-title";
    title.textContent = String(item?.label || "");
    body.appendChild(title);

    const subParts = [];
    const sourceLabelText = sourceLabel(String(item?.source || ""));
    const steamName = String(item?.steam_name || "");
    if (sourceLabelText) subParts.push(sourceLabelText);
    if (steamName) subParts.push(steamName);
    if (subParts.length) {
      const sub = document.createElement("div");
      sub.className = "st-search-suggestion-sub";
      sub.textContent = subParts.join(" · ");
      body.appendChild(sub);
    }

    link.appendChild(createSuggestionThumb(item, appid));
    link.appendChild(body);
    return link;
  }

  function render(input, keyword, items, tries = 0, seq = states.get(input)?.seq, ticket = generation) {
    if (!started || ticket !== generation || !input.isConnected || states.get(input)?.seq !== seq
      || core.readyKeyword(input.value) !== keyword) return;
    // 请求恢复（包括零结果）后恢复用户原有的 Steam 结果显示设置
    states.get(input).failedGeneration = null;
    if (!items.length) {
      clear(input);
      return;
    }
    const layer = host(input);
    if (!layer) {
      if (tries < 4) {
        setTimeout(() => render(input, keyword, items, tries + 1, seq, ticket), 120);
      }
      return;
    }
    layer.dataset.keyword = keyword;
    const head = document.createElement("div");
    head.className = "st-search-suggestion-head";
    head.textContent = i18n("store.searchSuggestions.heading", "Steam Buff 中文名称匹配");
    const list = document.createElement("div");
    list.className = "st-search-suggestion-list";
    items.forEach((item, index) => {
      list.appendChild(createSuggestionItem(item, index));
    });
    layer.replaceChildren(head, list);
    applyNativeResults(input);
    bindThumbFallbacks(layer);
    bindClicks(layer, input, keyword, items);
    if (api.gamepad) api.gamepad.suggestions(input, list);
  }

  function fallbackSearch(input, item) {
    input.value = item.steam_name || item.label || "";
    const form = input.closest("form");
    if (form?.requestSubmit) {
      form.requestSubmit();
      return;
    }
    form?.submit?.();
  }

  function bindClicks(layer, input, keyword, items) {
    const map = new Map(items.map((item, idx) => [String(idx), item]));
    for (const link of layer.querySelectorAll(".st-search-suggestion-item")) {
      link.addEventListener("click", (event) => {
        const item = map.get(link.dataset.idx);
        if (!item) {
          return;
        }
        event.preventDefault();
        const url = safeUrl(item.url || appUrl(item.appid));
        let moved = false;
        const go = () => {
          if (moved) return;
          moved = true;
          if (url) {
            location.href = url;
          } else {
            fallbackSearch(input, item);
          }
        };
        reportClick(keyword, item).catch((error) => {
          globalThis.STLoggerFactory.reportError(error, { domain: "store", feature: "search", event: "bind-clicks-failed", message: "商店功能处理失败", level: "error", phase: "bindClicks" });}).finally(go);
        // 点击统计只是热度参考，网络失败或接口慢都不能阻断用户跳转。
        setTimeout(go, 180);
      });
    }
  }

  async function update(input) {
    if (!started || !input.isConnected || !api.settings?.on?.("search-suggestions")) {
      clear(input);
      return;
    }
    const state = states.get(input);
    const keyword = core.readyKeyword(input.value);
    if (!keyword) {
      clear(input);
      return;
    }
    const src = sources();
    if (!src.user_custom && !src.user_alias && !src.community && !src.community_alias && !src.ai) {
      clear(input);
      return;
    }
    const mode = modes();
    const ticket = generation;
    const queryLimit = options.limit;
    const seq = (state.seq || 0) + 1;
    state.seq = seq;
    const current = () => ticket === generation && queryLimit === options.limit && state.seq === seq
      && core.readyKeyword(input.value) === keyword && input.isConnected;
    let bound, items;
    try {
      bound = await root.STBuff.scope();
      if (!current()) return;
      const hit = cached(keyword, src, mode, bound.epoch);
      if (hit) {
        render(input, keyword, hit);
        return;
      }
      items = await requestSuggestions(keyword, src, mode, bound, () => {
        if (!current()) throw Object.assign(new Error("搜索已更新"), { code: "request-obsolete" });
      });
    } catch (error) {
      if (!current()) return;
      clear(input);
      if (["cancelled", "request-obsolete", "owner-changed"].includes(error.code)) return;
      log.error("search-suggestions-query-failed", "搜索联想失败", { error, requestId: error.requestId });
      if (bound?.version === "V2") {
        state.failedGeneration = generation;
        applyNativeResults(input);
        const layer = host(input);
        if (layer) {
          const message = document.createElement("div");
          message.className = "st-search-suggestion-head";
          message.setAttribute("role", "status");
          message.textContent = error.message;
          layer.replaceChildren(message);
          return;
        }
      }
      await root.STFeedback.show(document.body, { message: error.message });
      return;
    }
    // 功能代次、输入内容或请求序号变化时，丢弃旧响应。
    if (ticket !== generation || queryLimit !== options.limit || state.seq !== seq || core.readyKeyword(input.value) !== keyword) {
      return;
    }
    setCache(keyword, src, mode, items, bound.epoch);
    render(input, keyword, items);
  }

  // 中文 IME 组合输入期间不触发请求，compositionend 后再按防抖节奏查询。
  function schedule(input) {
    const state = states.get(input);
    if (!started || !state || state.composing) {
      return;
    }
    clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      update(input).catch((error) => { globalThis.STLoggerFactory.reportError(error, { domain: "store", feature: "search", event: "schedule-failed", message: "商店功能处理失败", level: "error", phase: "schedule" }); return clear(input); });
    }, DEBOUNCE_MS);
  }

  function bind(input) {
    if (bound.has(input)) {
      return;
    }
    bound.add(input);
    states.set(input, { timer: 0, seq: 0, composing: false });
    input.addEventListener("compositionstart", () => {
      const state = states.get(input);
      if (state) state.composing = true;
    });
    input.addEventListener("compositionend", () => {
      const state = states.get(input);
      if (state) state.composing = false;
      schedule(input);
    });
    input.addEventListener("input", () => schedule(input));
    input.addEventListener("focus", () => schedule(input));
    input.addEventListener("blur", () => {
      setTimeout(() => clear(input), 300);
    });
  }

  function scan() {
    if (!started) return;
    for (const input of document.querySelectorAll(INPUT_SEL)) {
      if (input instanceof HTMLInputElement && input.offsetParent !== null) {
        bind(input);
        applyNativeResults(input);
      }
    }
  }

  function queueScan(delay) {
    if (scanPending) {
      return;
    }
    scanPending = true;
    const ticket = generation;
    const waitMs = Math.max(0, Number(delay) || 0);
    setTimeout(() => {
      if (!started || ticket !== generation) return;
      scanPending = false;
      scan();
    }, waitMs);
  }

  function scheduleScan() {
    queueScan(SCAN_DEBOUNCE_MS);
  }

  function addStyle() {
    api.styles?.ensureFeatureStyle?.("search-suggestions");
  }

  function observerTarget(input) {
    const form = input?.closest?.("form");
    return form?.parentElement
      || document.getElementById("store_header")
      || document.getElementById("global_header")
      || null;
  }

  function observe() {
    if (observer || !document.documentElement) {
      return;
    }
    const target = observerTarget(document.querySelector(INPUT_SEL));
    if (!target) {
      return;
    }
    observer = root.STObserverUtils?.createDebouncedObserver?.(() => queueScan(0), SCAN_DEBOUNCE_MS, { records: false })
      || new MutationObserver(() => scheduleScan());
    // 只监听搜索表单/商店头部或主内容容器，避免全页商品流变化触发联想扫描。
    const options = {
      childList: true,
      subtree: true,
    };
    root.STObserverUtils?.createVisibilityGatedObserver?.(observer, target, options)
      || observer.observe(target, options);
  }

  function appUrl(appid) {
    return STEAM_STORE?.app?.(appid) || core.appUrl(appid, STEAM_STORE?.origin || "");
  }

  async function refreshOptions() {
    // 设置订阅早于首次挂载，启动期间的变更须等首读完成后重新取值
    if (starting && !await starting) return;
    const limit = options.limit;
    if (!started || !await loadOptions()) return;
    for (const input of document.querySelectorAll(INPUT_SEL)) {
      const state = states.get(input);
      if (!state) continue;
      applyNativeResults(input);
      if (limit === options.limit) continue;
      state.seq += 1;
      if (core.readyKeyword(input.value) &&
          (document.activeElement === input || nativeLayer(input)?.querySelector(`:scope > .${HOST_CLASS}`))) {
        schedule(input);
      }
    }
  }

  async function start() {
    if (!api.settings.on("search-suggestions")) return false;
    if (starting) return starting;
    // 首次读取成功后才绑定输入。失败交给商店注册器，暂停时废弃在途结果
    const task = loadOptions().then(changed => {
      if (changed === null) return false;
      if (!started) {
        started = true;
        generation += 1;
        addStyle();
        observe();
      }
      scan();
      return true;
    }).finally(() => {
      if (starting === task) starting = null;
    });
    starting = task;
    return task;
  }

  function stop() {
    cache.clear();
    starting = null;
    optionsRead += 1;
    if (!started) {
      return false;
    }
    started = false;
    generation += 1;
    observer?.disconnect?.();
    observer = null;
    scanPending = false;
    clearAll();
    return true;
  }

  api.features.searchSuggestions = Object.freeze({
    prepareStyles: addStyle,
    start,
    stop,
    scan,
    refreshOptions,
  });
})(typeof globalThis !== "undefined" ? globalThis : window, () => {
  "use strict";

  const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff\u3040-\u30ff]/;
  const SUGGESTION_DEFAULT = 5;
  const SUGGESTION_MAX = 10;
  const DEFAULT_OPTIONS = Object.freeze({
    limit: SUGGESTION_DEFAULT,
    nativeMode: "default",
  });
  const NATIVE_MODES = new Set(["default", "one", "hide"]);

  function norm(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function readyKeyword(value) {
    const keyword = norm(value);
    if (!keyword) {
      return "";
    }
    if (CJK_RE.test(keyword)) {
      return keyword;
    }
    return Array.from(keyword).length >= 2 ? keyword : "";
  }

  function sourcesFromSettings(settings) {
    const src = settings || {};
    return {
      user_custom: src["search-suggestions-user-custom"] !== false,
      user_alias: src["search-suggestions-user-alias"] !== false,
      community: src["search-suggestions-community"] !== false,
      community_alias: src["search-suggestions-community-alias"] !== false,
      ai: src["search-suggestions-ai"] !== false,
    };
  }

  function modesFromSettings(settings) {
    const src = settings || {};
    return {
      pinyin: src["search-suggestions-pinyin"] !== false,
      mnemonic: src["search-suggestions-mnemonic"] !== false,
    };
  }

  function normalizeLimit(value) {
    const num = Number.parseInt(value, 10);
    if (!Number.isFinite(num)) {
      return SUGGESTION_DEFAULT;
    }
    return Math.max(1, Math.min(SUGGESTION_MAX, num));
  }

  function defaultOptions() {
    return { ...DEFAULT_OPTIONS };
  }

  function normalizeOptions(value) {
    const src = value && typeof value === "object" ? value : {};
    const nativeMode = NATIVE_MODES.has(src.nativeMode) ? src.nativeMode : DEFAULT_OPTIONS.nativeMode;
    return {
      limit: normalizeLimit(src.limit),
      nativeMode,
    };
  }

  function mergeByApp(items, limit = SUGGESTION_DEFAULT) {
    const max = normalizeLimit(limit);
    const out = [];
    const seen = new Set();
    for (const item of Array.isArray(items) ? items : []) {
      const appid = Number(item?.appid) || 0;
      if (!appid) {
        const key = `missing:${item?.steam_name || item?.label || out.length}`;
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);
        out.push({ ...item, appid: 0, _idx: out.length });
        if (out.length >= max) {
          break;
        }
        continue;
      }
      if (seen.has(appid)) {
        continue;
      }
      seen.add(appid);
      out.push({ ...item, appid, _idx: out.length });
      if (out.length >= max) {
        break;
      }
    }
    return out;
  }

  function cacheKey(keyword, sources, modes) {
    const src = sources || {};
    const mode = modes || {};
    return [
      norm(keyword),
      src.user_custom === false ? 0 : 1,
      src.user_alias === false ? 0 : 1,
      src.community === false ? 0 : 1,
      src.community_alias === false ? 0 : 1,
      src.ai === false ? 0 : 1,
      mode.pinyin === false ? 0 : 1,
      mode.mnemonic === false ? 0 : 1,
    ].join("|");
  }

  function appUrl(appid, origin = "") {
    const id = Number(appid) || 0;
    const base = String(origin || "").replace(/\/+$/, "");
    return id > 0 && base ? `${base}/app/${id}/` : "";
  }

  return {
    readyKeyword,
    defaultOptions,
    normalizeOptions,
    sourcesFromSettings,
    modesFromSettings,
    mergeByApp,
    cacheKey,
    appUrl,
    SUGGESTION_LIMIT: SUGGESTION_DEFAULT,
    SUGGESTION_MAX,
  };
});
