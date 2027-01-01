/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : Steam 新闻弹窗翻译界面
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const ID = "steam-news-translate";
  const RT = "__SteamBuffNewsTranslate";
  const SCHEDULER_TASK = "steam-news-translate-config";
  const BUTTON_CLASS = "steam-buff-news-translate-button";
  const ICON_CLASS = "steam-buff-news-translate-icon";
  const TOOL_CLASS = "steam-buff-news-translate-tools";
  const BOX_CLASS = "steam-buff-news-translation";
  const TRANSLATED_CLASS = "steam-buff-news-translated";
  const TRANSLATED_BODY_CLASS = "steam-buff-news-translated-body";
  const SEL_ACTION_CLASS = "steam-buff-news-selection-action";
  const SEL_TIP_CLASS = "steam-buff-news-selection-tip";
  const SEL_DELAY_MS = 35;
  const ICON_PATH = "images/features/translate.svg";
  const CONFIG_ATTR = "steamBuffNewsTranslate";
  const CONFIG_REQ = "STEAM_BUFF_NEWS_TRANSLATE_CONFIG_REQUEST";
  const CONFIG_RES = "STEAM_BUFF_NEWS_TRANSLATE_CONFIG_RESPONSE";
  const TEXT_REQ = "STEAM_BUFF_NEWS_TRANSLATE_TEXT_REQUEST";
  const TEXT_RES = "STEAM_BUFF_NEWS_TRANSLATE_TEXT_RESPONSE";
  const CONFIG_REFRESH_MS = 15000;
  const REQUEST_TIMEOUT_MS = 120_000;
  const AI_SERVICE = "steam-buff.ai";
  const AI_BODY_FIRST_TASK_COUNT = 3;
  const AI_BODY_FIRST_MIN_WORD_LIMIT = 350;
  const AI_BODY_FIRST_WORD_LIMIT = 600;
  const AI_BODY_FIRST_LONG_WORD_LIMIT = 600;
  const AI_BODY_MIN_WORD_LIMIT = 800;
  const AI_BODY_WORD_LIMIT = 1200;
  const AI_BODY_LONG_WORD_LIMIT = 1200;
  const AI_BODY_TEXT_BATCH_SIZE = 8;
  const AI_BODY_TEXT_BATCH_CHARS = 1200;
  const AI_BODY_RETRY_WORD_LIMIT = 320;
  const AI_BODY_RETRY_MAX_UNITS = 4;
  const AI_DEFAULT_CONCURRENCY = 10;
  const AI_MAX_CONCURRENCY = 10;
  const BUTTON_SWEEP_MS = 1150;
  const BUTTON_SWEEP_FRAME_MS = 32;
  const BUTTON_SWEEP_FROM = 160;
  const BUTTON_SWEEP_TO = -160;
  const DEFAULT_CONTENT_TYPE = "新闻/社区公告或更新公告";

  function i18n(key, fallback, params) {
    return globalThis.STI18n.text(key, fallback, params);
  }

  const CONTROL_SELECTOR = [
    "button",
    "input",
    "select",
    "textarea",
    "[role='button']",
    `.${BUTTON_CLASS}`,
    `.${TOOL_CLASS}`,
    `.${BOX_CLASS}`,
  ].join(",");
  const BLOCK_TEXT_SELECTOR = "p,li,tr,[role='row'],blockquote,pre,dd,dt,h1,h2,h3,h4,h5,h6";
  const NEWS_ENTRY_SELECTOR = "a[href^='steam://openurl/https://store.steampowered.com/news/app/']";
  const NEWS_PANEL_SELECTOR = "div._3CJsgSK-y815Zeoe6bz6dh > div._1XLRr8eh1ip-E17C8Jzrmc, div.CmGdbGDNSV4- > div.LwJMhK0HNVM-";
  const NEWS_LIST = "._3GCEyyVil-cCS-8hoI2Zo1, .oN6p82rKRck-";
  const NEWS_CARD = "._1KsYSVzmvIfRivBTcx-_GE, .vO1QeI3w9Dk-";
  const NEWS_TOOLBAR_SLOT = "._2pA5CW91XQQDfo6yZEdPd-, .xrOiSU9R97s-";
  const NEWS_TOOLBAR = "._2tSyrRxMCRWK6K09JErgI_, .jcxmsuUFA2M-";
  const OWN_SURFACE_SELECTOR = `.${BUTTON_CLASS},.${TOOL_CLASS},.${BOX_CLASS},.${SEL_ACTION_CLASS},.${SEL_TIP_CLASS}`;
  const LIBRARY_EVENT_TITLE_CONTAINER = ".ZHAfj0MPg1zDLXRnCzSsx, .DCoTBaIhgjA-";
  const EVENT_TYPE = ".Udzrpqr8534T5DvVZveNP, .KwOhtU9RR3w-";
  const LIBRARY_EVENT_BODY_CONTAINER = "._32mHvRSmD7AVK9OIOPlaFu, .Dw62Gq5AJZE-";
  const LIBRARY_EVENT_BODY = ".A_A2B6fTn_MPLlGCmsLtd._3NW5vEM9HgfQrgR4W-Xy_s, .aFhUTUuEGZ4-._3aW3Mxt8m1Q-";
  const mounted = new WeakMap();
  const articleRequests = new WeakMap();
  const buttonMotion = new WeakMap();
  const styles = window.SteamBuff?.styles;

  const log = window.STLoggerFactory.createLogger("steam", ID);

  function logError(event, message, meta = {}, error = null) {
    log.error(event, message, {
      ...meta,
      error: error || null,
    });
  }

  function parseConfig(value) {
    try {
      const data = JSON.parse(String(value || ""));
      return data && typeof data === "object" ? data : null;
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "steam-news-translate", event: "parse-config-failed", message: "客户端功能处理失败", level: "warn", phase: "parseConfig" });
      return null;
    }
  }

  function datasetConfig() {
    return parseConfig(document.documentElement?.dataset?.[CONFIG_ATTR]);
  }

  function localFeatureEnabled(rt) {
    return rt?.api?.ctx?.settingOn?.(ID) !== false;
  }

  function localConfig(rt, reason) {
    const data = datasetConfig();
    const featureEnabled = localFeatureEnabled(rt);
    if (data) {
      return {
        ...data,
        enabled: data.enabled === true && featureEnabled,
        featureEnabled,
        source: "dataset",
        reason,
      };
    }
    return {
      enabled: featureEnabled,
      featureEnabled,
      translateEnabled: null,
      newsPopup: null,
      source: "page-settings",
      reason,
    };
  }

  function css() {
    styles?.ensureFeatureStyle?.(ID);
  }

  function visible(el) {
    if (!el || !el.isConnected || el.nodeType !== 1) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) {
      return false;
    }
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity || 1) !== 0;
  }

  function clean(value) {
    return String(value || "").replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim();
  }

  function nodeText(el) {
    return clean(el?.textContent || "");
  }

  function assetUrl(path) {
    if (globalThis.STNewsSurface) return chrome.runtime.getURL(path);
    return window.SteamBuff?.path?.url ? window.SteamBuff.path.url(path) : path;
  }

  function newsEntryMeta(el) {
    const raw = String(el?.getAttribute?.("href") || el?.href || "");
    const news = raw.match(/^steam:\/\/openurl\/https:\/\/store\.steampowered\.com\/news\/app\/(\d+)\/view\/([^/?#]+)(?:[/?#].*)?$/i);
    return news ? { appid: news[1], gid: news[2], kind: "news", href: raw } : null;
  }

  // 只接受所属容器的唯一直属节点，正文、播放器里的同名后代不参与结构识别
  function newsChild(root, selector) {
    const children = Array.from(root?.children || []).filter((child) => child.matches(selector));
    return children.length === 1 ? children[0] : null;
  }

  function newsPanelFromTargets(targets) {
    let panel = null;
    for (const target of targets) {
      const candidate = target.querySelector?.(NEWS_PANEL_SELECTOR) || null;
      if (!candidate) {
        continue;
      }
      if (panel && panel !== candidate) {
        return null;
      }
      panel = candidate;
    }
    return panel?.isConnected ? panel : null;
  }

  // 返回原生列表、工具栏与当前卡片；结构缺失写入 reason，正文有效性保留在 contract
  function activeNewsSurface(panel) {
    const surface = { panel, list: null, toolbarSlot: null, target: null, card: null, contract: null, reason: "" };
    if (!panel?.isConnected) {
      surface.reason = "panel-disconnected";
      return surface;
    }
    surface.list = newsChild(panel, NEWS_LIST);
    surface.toolbarSlot = newsChild(panel, NEWS_TOOLBAR_SLOT);
    const toolbars = Array.from(surface.toolbarSlot?.querySelectorAll(NEWS_TOOLBAR) || []);
    surface.target = toolbars.length === 1 ? toolbars[0] : null;
    if (!surface.list || !surface.target) {
      surface.reason = !surface.list ? "news-list-mismatch" : "news-toolbar-mismatch";
      return surface;
    }
    surface.card = visibleCard(panel, surface.list.children);
    if (!surface.card) {
      surface.reason = "news-card-missing";
      return surface;
    }
    surface.contract = newsContentSurface(surface.card);
    return surface;
  }

  // 只比较宿主确认的文章，避免上一条的尾部或预加载的下一条抢占翻译
  function visibleCard(panel, candidates) {
    let card = null;
    const panelRect = panel.getBoundingClientRect();
    const top = Math.max(0, panelRect.top);
    const bottom = Math.min(window.innerHeight, panelRect.bottom);
    const left = Math.max(0, panelRect.left);
    const right = Math.min(window.innerWidth, panelRect.right);
    let largestArea = 0;
    // 选择面板与窗口交集内显示最多的卡片，等面积时保留原生顺序
    for (const candidate of candidates) {
      if (!candidate.matches(NEWS_CARD)) {
        continue;
      }
      const rect = candidate.getBoundingClientRect();
      const width = Math.max(0, Math.min(rect.right, right) - Math.max(rect.left, left));
      const height = Math.max(0, Math.min(rect.bottom, bottom) - Math.max(rect.top, top));
      const area = width * height;
      if (area > largestArea) {
        largestArea = area;
        card = candidate;
      }
    }
    return card;
  }

  function newsContentResult(valid, reason, nodes = {}) {
    return {
      valid,
      reason,
      card: nodes.card || null,
      panel: nodes.panel || null,
      link: nodes.link || null,
      titleContainer: nodes.titleContainer || null,
      bodyContainer: nodes.bodyContainer || null,
      bodyHost: nodes.bodyHost || null,
      typeHost: nodes.typeHost || null,
    };
  }

  // 挂载、整卡翻译与划词共用卡片归属和内容契约，不根据正文链接反推文章
  function newsContentSurface(card) {
    // 隔离环境的文章由所在页面在激活时重新解析，桌面库及划词仍按原生列表验证归属
    if (globalThis.STNewsSurface) return mounted.get(card).contract;
    const list = card?.parentElement || null;
    const panel = list?.parentElement || null;
    const nodes = { card, panel };
    if (!card?.isConnected) {
      return newsContentResult(false, "card-disconnected", nodes);
    }
    if (!card.matches(NEWS_CARD) || !list?.matches(NEWS_LIST) ||
        !panel?.matches(NEWS_PANEL_SELECTOR)) {
      return newsContentResult(false, "card-container-mismatch", nodes);
    }
    nodes.titleContainer = newsChild(card, LIBRARY_EVENT_TITLE_CONTAINER);
    if (!nodes.titleContainer) {
      return newsContentResult(false, "title-container-mismatch", nodes);
    }
    const links = Array.from(nodes.titleContainer.querySelectorAll(NEWS_ENTRY_SELECTOR));
    nodes.link = links.length === 1 ? links[0] : null;
    if (!newsEntryMeta(nodes.link)) {
      return newsContentResult(false, "news-link-missing", nodes);
    }
    nodes.typeHost = nodes.titleContainer.querySelector(EVENT_TYPE);
    // 直播播放器位于标题与正文之间，正文只按当前卡片的直属容器定位
    nodes.bodyContainer = newsChild(card, LIBRARY_EVENT_BODY_CONTAINER);
    if (!nodes.bodyContainer) {
      return newsContentResult(false, "body-container-mismatch", nodes);
    }
    nodes.bodyHost = nodes.bodyContainer.firstElementChild || null;
    if (!nodes.bodyHost?.matches(LIBRARY_EVENT_BODY)) {
      return newsContentResult(false, "body-host-mismatch", nodes);
    }
    return newsContentResult(true, "", nodes);
  }

  function skipTextParent(el) {
    if (!el || el.closest?.(CONTROL_SELECTOR)) {
      return true;
    }
    const tag = el.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "IFRAME" || tag === "VIDEO" || tag === "IMG") {
      return true;
    }
    if (el.closest?.("[aria-hidden='true'],[hidden]")) {
      return true;
    }
    if (globalThis.STNewsSurface && el.classList.contains("steam-buff-translated-content")) return true;
    return !visible(el);
  }

  function collectText(root) {
    return textParts(root).map((part) => part.text).join("\n").trim();
  }

  function textParts(root) {
    const parts = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        const text = clean(node.nodeValue);
        if (!text || skipTextParent(parent)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    while (walker.nextNode()) {
      const text = clean(walker.currentNode.nodeValue);
      parts.push({ node: walker.currentNode, text });
    }
    return parts;
  }

  function replaceTitleText(host, text) {
    if (!host?.isConnected) {
      return false;
    }
    const parts = [];
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const value = clean(walker.currentNode.nodeValue);
      if (value) {
        parts.push(walker.currentNode);
      }
    }
    if (!parts.length) {
      return false;
    }
    setTextNode(parts[0], text || i18n("steam.newsTranslate.emptyResult", "翻译结果为空"));
    parts.slice(1).forEach((node) => setTextNode(node, ""));
    return true;
  }

  function translatedLines(text) {
    return String(text || "")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  }

  function comparableText(text) {
    return clean(String(text || "").replace(/\r\n/g, "\n").replace(/\s+/g, " "));
  }

  function translationChanged(text, sourceText) {
    const next = comparableText(text);
    return !!next && next !== comparableText(sourceText);
  }

  function sourceTextLines(text) {
    return String(text || "")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => clean(line))
      .filter(Boolean);
  }

  function unitSlots(parts) {
    // 链接文字必须写回自己的节点，不能并入相邻段落后留下空链接
    const separate = parts.some(part => part.node.parentElement?.closest("a") || sourceTextLines(part.text).length > 1);
    if (!separate) {
      return [{
        text: parts.map((part) => part.text).join("\n").trim(),
        parts,
      }];
    }
    return parts.flatMap((part) => sourceTextLines(part.text).map((line) => ({
      text: line,
      parts: [part],
    })))
      .filter((slot) => slot.text);
  }

  function unitText(slots) {
    return slots.map((slot) => slot.text).join("\n").trim();
  }

  const articleEdits = new WeakMap();
  function setTextNode(node, text) {
    const original = String(node.nodeValue || "");
    const leading = original.match(/^\s*/)?.[0] || "";
    const trailing = original.match(/\s*$/)?.[0] || "";
    node.nodeValue = `${leading}${text}${trailing}`;
    const edit = articleEdits.get(node);
    if (edit) edit.translation = node.nodeValue;
  }

  function aiServiceOn(rt) {
    return String(rt?.config?.resolvedService || rt?.config?.service || "") === AI_SERVICE;
  }

  function aiRequestLimit(rt) {
    const num = Number.parseInt(rt?.config?.aiConcurrency, 10);
    if (!Number.isFinite(num)) {
      return AI_DEFAULT_CONCURRENCY;
    }
    return Math.min(AI_MAX_CONCURRENCY, Math.max(1, num));
  }

  function bodyUnitHost(part, root) {
    const parent = part.node?.parentElement || null;
    const block = parent?.closest?.(BLOCK_TEXT_SELECTOR) || parent;
    return block && root?.contains?.(block) ? block : parent;
  }

  function collectBodyText(data) {
    return data?.host ? collectText(data.host) : "";
  }

  function bodyUnits(source) {
    const host = source.host;
    const units = [];
    let current = null;
    for (const part of source.parts.filter(item => item.node.isConnected)) {
      const unitHost = bodyUnitHost(part, host);
      if (!current || current.host !== unitHost) {
        current = { host: unitHost, parts: [] };
        units.push(current);
      }
      current.parts.push(part);
    }
    return units.map((unit) => ({
      ...unit,
      slots: unitSlots(unit.parts),
    }))
      .map((unit) => ({
        ...unit,
        text: unitText(unit.slots),
      }))
      .filter((unit) => unit.text)
      .flatMap(splitBodyHostUnit)
      .map((unit, index) => ({
        ...unit,
        index,
      }));
  }

  function splitBodyHostUnit(unit) {
    if (!unit?.parts?.length || unit.parts.length <= 1 || wordCount(unit.text) <= AI_BODY_LONG_WORD_LIMIT) {
      return [unit];
    }
    const out = [];
    let parts = [];
    let words = 0;
    const push = () => {
      if (!parts.length) {
        return;
      }
      const slots = unitSlots(parts);
      out.push({
        host: unit.host,
        parts,
        slots,
        text: unitText(slots),
      });
      parts = [];
      words = 0;
    };
    for (const part of unit.parts) {
      const partWords = Math.max(1, wordCount(part.text));
      const nextWords = words + partWords;
      if (parts.length && nextWords > AI_BODY_WORD_LIMIT && words >= AI_BODY_MIN_WORD_LIMIT) {
        push();
      }
      parts.push(part);
      words += partWords;
      if (words >= AI_BODY_WORD_LIMIT) {
        push();
      }
    }
    push();
    return out.length ? out : [unit];
  }

  function wordLike(text) {
    return /[\p{L}\p{N}]/u.test(String(text || ""));
  }

  function cjkChar(text) {
    return /[\u3400-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/u.test(String(text || ""));
  }

  function fallbackWordCount(text) {
    let count = 0;
    let latin = false;
    for (const ch of String(text || "")) {
      if (cjkChar(ch)) {
        count += 1;
        latin = false;
        continue;
      }
      if (wordLike(ch)) {
        if (!latin) {
          count += 1;
        }
        latin = true;
        continue;
      }
      latin = false;
    }
    return count;
  }

  function wordCount(text) {
    const value = String(text || "").trim();
    if (!value) {
      return 0;
    }
    const Segmenter = globalThis.Intl?.Segmenter;
    if (typeof Segmenter === "function") {
      let count = 0;
      for (const item of new Segmenter(undefined, { granularity: "word" }).segment(value)) {
        const segment = String(item?.segment || "").trim();
        if (!segment || item?.isWordLike === false) {
          continue;
        }
        if (item?.isWordLike === true || wordLike(segment)) {
          count += 1;
        }
      }
      if (count > 0) {
        return count;
      }
    }
    return fallbackWordCount(value);
  }

  function softCutIndex(text, limit) {
    const value = String(text || "");
    let low = 1;
    let high = value.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (wordCount(value.slice(0, mid)) <= limit) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    const raw = Math.max(1, Math.min(low, value.length - 1));
    const cutStart = Math.max(0, raw - 800);
    const probe = value.slice(cutStart, raw);
    const soft = Math.max(
      probe.lastIndexOf("\n"),
      probe.lastIndexOf(". "),
      probe.lastIndexOf("! "),
      probe.lastIndexOf("? "),
      probe.lastIndexOf("。"),
      probe.lastIndexOf("！"),
      probe.lastIndexOf("？"),
      probe.lastIndexOf("；"),
      probe.lastIndexOf("; ")
    );
    if (soft > 120) {
      return cutStart + soft + 1;
    }
    return /[\uD800-\uDBFF]/.test(value[raw - 1]) ? raw - 1 : raw;
  }

  function splitSoftText(text, limit) {
    const out = [];
    let rest = String(text || "");
    while (wordCount(rest) > limit) {
      const cut = softCutIndex(rest, limit);
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) {
      out.push(rest);
    }
    return out.filter(Boolean);
  }

  function bodyTask(units, order, phase = "later", meta = {}) {
    const parts = units.flatMap((unit) => unit.parts);
    const texts = units.flatMap((unit) => unit.slots.map((slot) => slot.text));
    const text = units.map((unit) => unit.text).join("\n");
    const words = wordCount(text);
    const limit = phase === "first" ? AI_BODY_FIRST_WORD_LIMIT : AI_BODY_WORD_LIMIT;
    const longLimit = phase === "first" ? AI_BODY_FIRST_LONG_WORD_LIMIT : AI_BODY_LONG_WORD_LIMIT;
    return {
      order,
      phase,
      firstIndex: units[0]?.index ?? order,
      units,
      parts,
      texts,
      text,
      words,
      meta,
      pieces: units.length === 1 && units[0]?.slots?.length === 1 && words > longLimit ? splitSoftText(text, limit) : null,
    };
  }

  function aiBodyTasks(data) {
    const units = bodyUnits(data);
    const tasks = [];
    let group = [];
    let words = 0;
    let order = 0;
    const phase = () => tasks.length < AI_BODY_FIRST_TASK_COUNT ? "first" : "later";
    const firstPhase = () => phase() === "first";
    const wordLimit = () => firstPhase() ? AI_BODY_FIRST_WORD_LIMIT : AI_BODY_WORD_LIMIT;
    const minWordLimit = () => firstPhase() ? AI_BODY_FIRST_MIN_WORD_LIMIT : AI_BODY_MIN_WORD_LIMIT;
    const longWordLimit = () => firstPhase() ? AI_BODY_FIRST_LONG_WORD_LIMIT : AI_BODY_LONG_WORD_LIMIT;
    const add = (unit, unitWords) => {
      group.push(unit);
      words += unitWords;
    };
    const push = () => {
      if (!group.length) {
        return;
      }
      tasks.push(bodyTask(group, order, phase(), data.meta));
      group = [];
      words = 0;
      order += 1;
    };
    units.forEach((unit) => {
      const unitWords = Math.max(1, wordCount(unit.text));
      if (unitWords > longWordLimit()) {
        push();
        tasks.push(bodyTask([unit], order, phase(), data.meta));
        order += 1;
        return;
      }
      if (!group.length) {
        add(unit, unitWords);
        return;
      }
      const nextWords = words + unitWords;
      if (nextWords <= wordLimit() || (words < minWordLimit() && nextWords <= longWordLimit())) {
        add(unit, unitWords);
        return;
      }
      if (nextWords > wordLimit()) {
        push();
      }
      add(unit, unitWords);
    });
    push();
    return tasks;
  }

  // 优化: AI 数组批次偶发数量漂移或原文回显时，只补偿仍保持原文的失败段落；每组最多 4 个 unit / 320 words，禁止整篇重翻。
  function retryBodyTasks(units, meta = {}) {
    const current = Array.from(units || [])
      .filter((unit) => unit?.parts?.length && textPartsCurrent(unit.parts))
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    const tasks = [];
    let group = [];
    let words = 0;
    let order = 0;
    const push = () => {
      if (!group.length) {
        return;
      }
      tasks.push(bodyTask(group, order, "retry", meta));
      group = [];
      words = 0;
      order += 1;
    };
    for (const unit of current) {
      const unitWords = Math.max(1, wordCount(unit.text));
      if (group.length && (group.length >= AI_BODY_RETRY_MAX_UNITS || words + unitWords > AI_BODY_RETRY_WORD_LIMIT)) {
        push();
      }
      group.push(unit);
      words += unitWords;
    }
    push();
    return tasks;
  }

  function textPartsCurrent(parts) {
    return parts.every((part) => part.node?.isConnected && clean(part.node.nodeValue) === part.text);
  }

  function bodyTaskCurrent(task) {
    return task.units.every((unit) => textPartsCurrent(unit.parts));
  }

  function unitTranslationItems(unit, values) {
    const items = Array.isArray(values)
      ? values.map((text) => String(text || "").trim()).filter(Boolean)
      : translatedLines(values);
    if (!unit?.slots?.length || items.length !== unit.slots.length) {
      return [];
    }
    return items;
  }

  function unitTranslationText(unit, values) {
    return unitTranslationItems(unit, values).join("\n");
  }

  function canApplyTextUnit(unit, values) {
    const items = unitTranslationItems(unit, values);
    const nextText = items.join("\n");
    return !!(
      unit?.parts?.length &&
      items.length &&
      textPartsCurrent(unit.parts) &&
      translationChanged(nextText, unit.text)
    );
  }

  function applyTextUnit(unit, values) {
    if (!canApplyTextUnit(unit, values)) {
      return false;
    }
    const items = unitTranslationItems(unit, values);
    if (unit.slots.length === 1) {
      const parts = unit.slots[0].parts?.length ? unit.slots[0].parts : unit.parts;
      setTextNode(parts[0].node, items[0]);
      parts.slice(1).forEach((part) => setTextNode(part.node, ""));
      return true;
    }
    const grouped = [];
    unit.slots.forEach((slot, index) => {
      const part = slot.parts?.[0] || null;
      if (!part) {
        return;
      }
      let group = grouped.find((item) => item.part === part);
      if (!group) {
        group = { part, lines: [] };
        grouped.push(group);
      }
      group.lines.push(items[index]);
    });
    if (grouped.length < 1) {
      return false;
    }
    grouped.forEach((group) => setTextNode(group.part.node, group.lines.join("\n")));
    return true;
  }

  function batchMostlyTranslated(items) {
    return items.filter((item) => item.changed).length > items.length / 2;
  }

  function applyBodyTaskResult(task, value) {
    const values = Array.isArray(value)
      ? value.map((text) => String(text || "").trim()).filter(Boolean)
      : translatedLines(value);
    const result = {
      applied: 0,
      failedUnits: [],
      mismatch: false,
    };
    if (!task?.units?.length || !values.length || !bodyTaskCurrent(task)) {
      return result;
    }
    if (values.length !== task.texts.length) {
      result.mismatch = true;
      result.failedUnits = task.units.filter((unit) => textPartsCurrent(unit.parts));
      return result;
    }
    const slices = [];
    let at = 0;
    for (const unit of task.units) {
      const next = at + unit.slots.length;
      const slice = values.slice(at, next);
      slices.push([unit, slice]);
      at = next;
    }
    if (at !== values.length) {
      result.mismatch = true;
      result.failedUnits = task.units.filter((unit) => textPartsCurrent(unit.parts));
      return result;
    }
    const mapped = slices.map(([unit, slice]) => ({
      unit,
      slice,
      changed: translationChanged(unitTranslationText(unit, slice), unit.text),
    }));
    const acceptUnchanged = batchMostlyTranslated(mapped);
    mapped.forEach(({ unit, slice, changed }) => {
      if (applyTextUnit(unit, slice)) {
        result.applied += 1;
        return;
      }
      if (acceptUnchanged && !changed) {
        return;
      }
      if (textPartsCurrent(unit.parts)) {
        result.failedUnits.push(unit);
      }
    });
    return result;
  }

  async function runLimited(items, limit, worker) {
    let next = 0;
    const size = Math.min(Math.max(1, limit), items.length);
    async function runWorker() {
      while (next < items.length) {
        const index = next;
        next += 1;
        await worker(items[index], index);
      }
    }
    await Promise.all(Array.from({ length: size }, () => runWorker()));
  }

  function newsContentMeta(contract) {
    const newsMeta = contract.valid ? contract.meta || newsEntryMeta(contract.link) : null;
    const steamTypeLabel = contract.valid ? nodeText(contract.typeHost) : "";
    return {
      title: contract.valid ? nodeText(contract.link) : "",
      gameName: "",
      appid: newsMeta?.appid || "",
      gid: newsMeta?.gid || "",
      newsHref: newsMeta?.href || "",
      steamTypeLabel,
      steamStatusLabel: "",
      contentType: steamTypeLabel || DEFAULT_CONTENT_TYPE,
    };
  }

  function extract(card) {
    const contract = newsContentSurface(card);
    const host = contract.valid ? contract.bodyHost : null;
    const titleHost = contract.valid ? contract.link : null;
    const meta = newsContentMeta(contract);
    const titleText = globalThis.STNewsSurface && titleHost?.classList.contains("steam-buff-translated-content") ? "" : meta.title;
    const parts = host ? textParts(host) : [];
    const text = parts.map(part => part.text).join("\n");
    return {
      parts,
      contractValid: contract.valid,
      contractReason: contract.reason,
      contract,
      host,
      text,
      titleHost,
      titleText,
      meta,
      titleHash: hashText(titleText),
      hash: hashText(`${meta.gid}\n---steam-buff-news-id---\n${titleText}\n---steam-buff-news---\n${text}`),
      length: titleText.length + text.length,
    };
  }

  // 记录面板或卡片的真实契约状态变化，重复 mutation 不生成日志，也不读取正文
  function reportNewsSurface(rt, surface) {
    const { panel, card } = surface;
    const reason = surface.reason || surface.contract?.reason || "";
    const previous = rt.surfaceState;
    if (previous?.panel === panel && previous.card === card && previous.reason === reason) {
      return;
    }
    rt.surfaceState = { panel, card, reason };
    if (!panel?.isConnected || reason === "news-card-missing") {
      return;
    }
    if (reason) {
      const details = { reason };
      if (card) details.cardChildCount = card.children.length;
      log.warn("news-popup-content-contract-mismatch", "新闻弹窗结构与已验证契约不一致", details);
    } else if (previous?.reason && previous.reason !== "news-card-missing" &&
        previous.panel === panel && (!previous.card || previous.card === card)) {
      log.warn("news-popup-content-contract-restored", "新闻弹窗结构已恢复", {});
    }
  }

  function unavailableContentMessage(contract) {
    const bodyIssue = contract.reason === "body-container-mismatch" || contract.reason === "body-host-mismatch";
    return bodyIssue
      ? i18n("steam.newsTranslate.bodyTargetMissing", "未找到可替换的正文区域")
      : i18n("steam.newsTranslate.cardUnrecognized", "未识别当前新闻卡");
  }

  function releaseJob(record) {
    record.pending = false;
    delete record.jobId;
    record.controller?.abort();
    delete record.controller;
  }

  // 宿主替换时更换任务记录并保留按钮，旧异步结果不能取得新记录的所有权
  function syncButtonContract(record, contract, rt, card) {
    const previous = record.contract;
    const replaced = previous && (previous.link !== contract.link || previous.bodyHost !== contract.bodyHost);
    if (replaced) {
      if (record.edits) resetArticle(rt, card, record);
      releaseJob(record);
      record = { button: record.button, target: record.target, contract: null };
    }
    record.contract = contract;
    if (previous?.valid === contract.valid && previous.reason === contract.reason && !replaced) {
      return record;
    }
    if (!contract.valid || replaced) {
      releaseJob(record);
      setButton(record.button, contract.valid ? "idle" : "unavailable", contract.valid ? "" : unavailableContentMessage(contract));
    } else if (previous?.valid === false) {
      setButton(record.button, "idle");
    }
    return record;
  }

  function hashText(text) {
    let hash = 2166136261;
    const value = String(text || "");
    for (let i = 0; i < value.length; i += 1) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
  }

  function buttonClass() {
    return `${BUTTON_CLASS} notranslate`;
  }

  function removeButtonRecord(rt, card) {
    const record = mounted.get(card);
    if (record?.edits) {
      const finished = rt.translated.get(card);
      if (finished && ["done", "original"].includes(record.button.dataset.state)) {
        // 原生轮播会重挂相邻卡片。译文和原文共用卡片的弱引用，保留返回时的语言
        finished.edits = record.edits;
        finished.state = record.button.dataset.state;
      } else resetArticle(rt, card, record);
    }
    if (record) releaseJob(record);
    stopButtonMotion(record?.button);
    if (record && rt.article) rt.article.detach(record.button);
    record?.button?.remove?.();
    mounted.delete(card);
    rt.cards.delete(card);
  }

  function pruneMounted(rt, activeCards) {
    for (const card of Array.from(rt.cards)) {
      const record = mounted.get(card);
      if (!card.isConnected || !record?.button?.isConnected || (activeCards && !activeCards.has(card))) {
        removeButtonRecord(rt, card);
      }
    }
  }

  function clearTargetButtons(rt, target, currentCard) {
    for (const card of Array.from(rt.cards)) {
      const record = mounted.get(card);
      if (card !== currentCard && record?.target === target) {
        removeButtonRecord(rt, card);
      }
    }
    Array.from(target?.children || [])
      .filter((el) => el.classList?.contains(BUTTON_CLASS))
      .forEach((el) => {
        stopButtonMotion(el);
        el.remove();
      });
  }

  function clearLegacyBoxes(card) {
    card.querySelectorAll?.(`.${BOX_CLASS}`)?.forEach((el) => el.remove());
  }

  function renderTitleTranslation(card, data, text) {
    if (!data.titleText) {
      return null;
    }
    const host = data.titleHost;
    if (!host?.isConnected || !replaceTitleText(host, text)) {
      return null;
    }
    host.classList.add(TRANSLATED_CLASS, "notranslate");
    host.setAttribute("translate", "no");
    if (host.dataset) {
      host.dataset.steamBuffNewsTranslateTitleHash = data.titleHash;
    }
    return host;
  }

  // 正文原位翻译只替换文本节点，保留视频、图片、链接及交互
  function renderBodyTranslation(data, texts) {
    const host = data.host;
    if (!host?.isConnected || !textPartsCurrent(data.parts)) throw staleJobError();
    if (texts.length !== data.parts.length) {
      throw new Error(i18n("steam.newsTranslate.chunkCountMismatch", "分块翻译结果数量不一致"));
    }
    // 按采集时的节点顺序回填。译文中的换行不代表下一个节点，链接与媒体仍留在原位
    data.parts.forEach((part, index) => setTextNode(part.node, texts[index]));
    host.classList.add(TRANSLATED_CLASS, TRANSLATED_BODY_CLASS, "notranslate");
    host.setAttribute("translate", "no");
    host.dataset.steamBuffNewsTranslateHash = data.hash;
    return host;
  }

  function rememberTranslation(rt, card, data, titleHost, host) {
    rt.translated.set(card, {
      hash: data.hash,
      host,
      titleHost: titleHost || data.titleHost || null,
      titleHash: data.titleHash,
      text: host?.isConnected ? collectBodyText({ host, titleHost: titleHost || data.titleHost || null }) : "",
      titleText: titleHost?.isConnected ? nodeText(titleHost) : "",
    });
  }

  function renderTranslation(rt, card, data, result, needs) {
    clearLegacyBoxes(card);
    const titleHost = needs.title ? renderTitleTranslation(card, data, result.title) : data.titleHost;
    if (needs.title && !titleHost) {
      throw new Error(i18n("steam.newsTranslate.titleTextMissing", "未找到可替换的标题文本"));
    }
    const host = needs.body ? renderBodyTranslation(data, result.texts) : data.host;
    rememberTranslation(rt, card, data, titleHost, host);
  }

  function stopButtonMotion(button) {
    const motion = buttonMotion.get(button);
    if (motion?.timer) {
      window.clearTimeout(motion.timer);
    }
    buttonMotion.delete(button);
    button?.style?.removeProperty("--st-news-button-sweep-x");
  }

  // 优化: Steam CEF 对这个侧边按钮的 CSS animation 不推进，loading 期间只更新单个 CSS 变量。
  function startButtonMotion(button) {
    if (!button?.style || buttonMotion.has(button) || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const motion = { timer: 0, start: 0 };
    const step = () => {
      if (button.dataset.state !== "loading" || !button.isConnected) {
        stopButtonMotion(button);
        return;
      }
      const time = window.performance?.now?.() || Date.now();
      if (!motion.start) {
        motion.start = time;
      }
      const progress = ((time - motion.start) % BUTTON_SWEEP_MS) / BUTTON_SWEEP_MS;
      const x = BUTTON_SWEEP_FROM + (BUTTON_SWEEP_TO - BUTTON_SWEEP_FROM) * progress;
      button.style.setProperty("--st-news-button-sweep-x", `${x.toFixed(2)}%`);
      motion.timer = window.setTimeout(step, BUTTON_SWEEP_FRAME_MS);
    };
    button.style.setProperty("--st-news-button-sweep-x", `${BUTTON_SWEEP_FROM}%`);
    motion.timer = window.setTimeout(step, 0);
    buttonMotion.set(button, motion);
  }

  function setButton(button, state, message = "") {
    button.dataset.state = state;
    const loading = state === "loading";
    const disabled = loading || state === "unavailable";
    if (loading) {
      button.dataset.busy = "1";
    } else {
      delete button.dataset.busy;
    }
    // 新页面的导航树依赖 DOM 焦点。加载时用 aria-disabled 和 pending 拦截重复操作，保留返回键目标
    button.disabled = disabled && !(loading && globalThis.STNewsSurface);
    button.setAttribute("aria-busy", loading ? "true" : "false");
    const gamepad = button.dataset.newsPlacement === "gamepad";
    button.setAttribute("aria-disabled", disabled && !(loading && gamepad) ? "true" : "false");
    button.title = message || i18n("steam.newsTranslate.buttonTitle", "Steam Buff 翻译");
    if (gamepad) {
      const action = loading ? i18n("common.cancel", "取消") : state === "done" ? i18n("steam.gamepad.showOriginal", "查看原文")
        : state === "original" ? i18n("steam.gamepad.showTranslation", "查看译文") : state === "error" ? i18n("common.retry", "重试")
        : i18n("settings.nav.page.translate", "翻译");
      if (!message) button.title = action;
      if (button.dataset.newsAction !== action) {
        button.dataset.newsAction = action;
        button.dispatchEvent(new Event("st-news-action"));
      }
    }
    button.setAttribute("aria-label", button.title);
    if (loading) {
      startButtonMotion(button);
    } else {
      stopButtonMotion(button);
    }
  }

  function stopControlEvent(event) {
    if (globalThis.STNewsSurface && event.type === "mousedown") event.preventDefault();
    event.stopPropagation();
  }

  function request(type, responseType, payload = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
    if (globalThis.STNewsSurface) return articleRequests.get(payload.meta)(payload, timeoutMs);
    const rid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        cleanup();
        reject(new Error(i18n("steam.newsTranslate.requestTimedOut", "翻译请求超时")));
      }, timeoutMs);
      const onMessage = (event) => {
        if (event.source !== window || event.origin !== window.location.origin) {
          return;
        }
        const data = event.data || {};
        if (data.source !== "steam-buff-content" || data.type !== responseType || data.rid !== rid) {
          return;
        }
        cleanup();
        resolve(data);
      };
      const cleanup = () => {
        window.clearTimeout(timer);
        window.removeEventListener("message", onMessage);
      };
      window.addEventListener("message", onMessage);
      window.postMessage({
        type,
        source: "steam-buff-page",
        rid,
        ...payload,
      }, window.location.origin);
    });
  }

  function trimCache(cache) {
    while (cache.size > 24) {
      cache.delete(cache.keys().next().value);
    }
  }

  function sameRenderedTitle(data, existing) {
    const host = existing?.titleHost;
    return !!(
      host?.isConnected &&
      data.titleHost === host &&
      nodeText(host) === existing.titleText
    );
  }

  function sameRenderedBody(data, existing) {
    const host = existing?.host;
    return !!(
      host?.isConnected &&
      data.host === host &&
      collectBodyText({ host, titleHost: data.titleHost }).trim() === existing.text
    );
  }

  function titleAlreadyTranslated(data, existing) {
    if (!data.titleText) {
      return true;
    }
    if (sameRenderedTitle(data, existing)) {
      return true;
    }
    return false;
  }

  function bodyAlreadyTranslated(data, existing) {
    if (!data.text) {
      return true;
    }
    if (sameRenderedBody(data, existing)) {
      return true;
    }
    return false;
  }

  function translationNeeds(data, existing) {
    return {
      title: !!data.titleText && !titleAlreadyTranslated(data, existing),
      body: !!data.text && !bodyAlreadyTranslated(data, existing),
    };
  }

  function hasTranslationNeeds(needs) {
    return needs.title || needs.body;
  }

  function cachedCoversNeeds(cached, needs, data) {
    return (!needs.title || !!cached.title) && (!needs.body || cached.texts.length === data.parts.length);
  }

  function stillCurrent(data, needs) {
    if (needs.title && (!data.titleHost?.isConnected || nodeText(data.titleHost) !== data.titleText)) {
      return false;
    }
    if (needs.body && (!data.host?.isConnected || collectBodyText(data).trim() !== data.text)) {
      return false;
    }
    return true;
  }

  function requestMeta(meta) {
    return meta && typeof meta === "object" ? meta : {};
  }

  async function requestTranslationText(text, meta = {}) {
    const response = await request(TEXT_REQ, TEXT_RES, { text, meta: requestMeta(meta) });
    if (!response.ok) {
      throw new Error(response.error || i18n("steam.newsTranslate.failed", "翻译失败"));
    }
    if (typeof response.text !== "string" || !response.text.trim()) {
      throw new Error(i18n("steam.newsTranslate.emptyResult", "翻译结果为空"));
    }
    return { text: response.text.trim(), meta: response.meta };
  }

  function textRequestBatches(items) {
    const batches = [];
    let current = [];
    let chars = 0;
    const push = () => {
      if (!current.length) {
        return;
      }
      batches.push(current);
      current = [];
      chars = 0;
    };
    for (const item of items) {
      const length = String(item || "").length;
      if (current.length && (current.length >= AI_BODY_TEXT_BATCH_SIZE || chars + length > AI_BODY_TEXT_BATCH_CHARS)) {
        push();
      }
      current.push(item);
      chars += length;
    }
    push();
    return batches;
  }

  async function requestTranslationTextBatch(items, meta = {}) {
    const response = await request(TEXT_REQ, TEXT_RES, { texts: items, meta: requestMeta(meta) });
    if (!response.ok) {
      throw new Error(response.error || i18n("steam.newsTranslate.failed", "翻译失败"));
    }
    if (!Array.isArray(response.texts) || response.texts.length !== items.length) {
      throw new Error(i18n("steam.newsTranslate.chunkCountMismatch", "分块翻译结果数量不一致"));
    }
    if (response.texts.some(text => typeof text !== "string" || !text.trim())) {
      throw new Error(i18n("steam.newsTranslate.emptyResult", "翻译结果为空"));
    }
    const out = response.texts.map(text => text.trim());
    return {
      texts: out,
      text: out.join("\n"),
      meta: response.meta || {},
    };
  }

  async function requestTranslationTexts(items, meta, progress) {
    if (!items.length) {
      throw new Error(i18n("steam.newsTranslate.chunkEmpty", "AI 分块文本为空"));
    }
    const batches = textRequestBatches(items);
    if (batches.length === 1) return requestTranslationTextBatch(items, meta);
    const out = [];
    const metas = [];
    // 优化: 新闻正文 slot 多时，大 JSON 数组容易被模型合并/漏项；小批串行请求保证返回数量稳定，避免系统性“部分内容翻译失败”。
    for (const batch of batches) {
      const result = await requestTranslationTextBatch(batch, meta);
      out.push(...result.texts);
      metas.push(result.meta);
      progress?.(out.length, items.length);
    }
    return {
      texts: out,
      text: out.join("\n"),
      meta: {
        requestCount: metas.reduce((sum, item) => sum + (item?.requestCount || 1), 0),
        batches: metas,
      },
    };
  }

  function jobActive(card, record, jobId) {
    return !!card?.isConnected && mounted.get(card) === record && record?.pending === true && record?.jobId === jobId;
  }

  function titleTextCurrent(data) {
    return !data.titleHost?.isConnected || nodeText(data.titleHost) === data.titleText;
  }

  function staleJobError() {
    const error = new Error(i18n("steam.newsTranslate.popupChanged", "新闻弹窗已切换"));
    error.staleNewsJob = true;
    return error;
  }

  function isStaleJobError(error) {
    return error?.staleNewsJob === true || error?.message === i18n("steam.newsTranslate.popupChanged", "新闻弹窗已切换");
  }

  async function requestBodyTaskText(task) {
    if (Array.isArray(task.pieces) && task.pieces.length > 1) {
      const results = await Promise.all(task.pieces.map((piece) => requestTranslationText(piece, task.meta)));
      const out = results.map((result) => result.text);
      const metas = results.map((result) => result.meta);
      const text = out.join("\n");
      return {
        text,
        texts: [text],
        meta: {
          requestCount: metas.length,
          pieces: metas,
        },
      };
    }
    if (task.texts.length > 1) {
      const result = await requestTranslationTexts(task.texts, task.meta);
      return {
        text: result.text,
        texts: result.texts,
        meta: {
          requestCount: result.meta.requestCount || 1,
          chunks: result.meta.batches || [result.meta],
        },
      };
    }
    const result = await requestTranslationText(task.text, task.meta);
    return {
      text: result.text,
      texts: [result.text],
      meta: {
        requestCount: 1,
        chunks: [result.meta],
      },
    };
  }

  async function translateNeededText(data, needs, progress) {
    const [title, body] = await Promise.all([
      needs.title ? requestTranslationText(data.titleText, data.meta) : Promise.resolve(null),
      needs.body ? requestTranslationTexts(data.parts.map(part => part.text), data.meta, progress) : Promise.resolve(null),
    ]);
    return {
      title: title?.text || "",
      body: body?.text || "",
      texts: body?.texts || [],
      meta: {
        title: title?.meta || null,
        body: body?.meta || null,
      },
    };
  }

  async function translateAiNeededText(rt, card, data, needs, record, jobId) {
    let titleHost = data.titleHost;
    let titleText = "";
    let titleMeta = null;
    const tasks = needs.body ? aiBodyTasks(data) : [];
    const firstTasks = tasks
      .filter((task) => task.phase === "first")
      .sort((a, b) => a.firstIndex - b.firstIndex);
    const laterTasks = tasks
      .filter((task) => task.phase !== "first")
      .sort((a, b) => a.firstIndex - b.firstIndex);
    let failedCount = 0;
    let requestCount = 0;
    let retryCount = 0;
    let translatedCount = 0;
    const failedUnits = new Set();
    const trackUnits = (units) => {
      units
        .filter((unit) => textPartsCurrent(unit.parts))
        .forEach((unit) => failedUnits.add(unit));
    };
    const trackFailedUnits = (task) => {
      trackUnits(task.units);
    };
    const clearUnits = (units) => {
      units.forEach((unit) => failedUnits.delete(unit));
    };
    const clearFailedUnits = (task) => {
      clearUnits(task.units);
    };
    const translateTitle = async () => {
      if (!needs.title) {
        return;
      }
      const title = await requestTranslationText(data.titleText, data.meta);
      if (!jobActive(card, record, jobId) || !titleTextCurrent(data)) {
        throw staleJobError();
      }
      titleHost = renderTitleTranslation(card, data, title.text);
      if (!titleHost) {
        throw new Error(i18n("steam.newsTranslate.titleTextMissing", "未找到可替换的标题文本"));
      }
      titleText = title.text;
      titleMeta = title.meta;
    };
    const translateTask = async (task) => {
      if (!jobActive(card, record, jobId) || !bodyTaskCurrent(task)) {
        failedCount += 1;
        trackFailedUnits(task);
        return;
      }
      try {
        const result = await requestBodyTaskText(task);
        requestCount += result.meta.requestCount || 1;
        const applied = jobActive(card, record, jobId)
          ? applyBodyTaskResult(task, result.texts || result.text)
          : { applied: 0, failedUnits: task.units };
        if (applied.applied > 0) {
          translatedCount += applied.applied;
          clearFailedUnits(task);
          trackUnits(applied.failedUnits);
          if (!applied.failedUnits.length || !jobActive(card, record, jobId)) {
            return;
          }
          return;
        }
        failedCount += 1;
        trackFailedUnits(task);
      } catch (error) {
        if (!jobActive(card, record, jobId)) {
          return;
        }
        failedCount += 1;
        trackFailedUnits(task);
          log.warn("news-popup-ai-chunk-failed", "AI 新闻分块翻译失败", {
            order: task.order,
            textLength: task.text.length,
            pieceCount: task.pieces?.length || 1,
            error,
          });
      }
    };
    const retryFailedBodyUnits = async () => {
      const retryTasks = retryBodyTasks(failedUnits, data.meta);
      if (!retryTasks.length || !jobActive(card, record, jobId)) {
        return;
      }
      const retryLimit = Math.max(1, Math.min(bodyLimit, 3));
      await runLimited(retryTasks, retryLimit, async (task) => {
        if (!jobActive(card, record, jobId) || !bodyTaskCurrent(task)) {
          trackFailedUnits(task);
          return;
        }
        retryCount += 1;
        try {
          const result = await requestBodyTaskText(task);
          requestCount += result.meta.requestCount || 1;
          const applied = jobActive(card, record, jobId)
            ? applyBodyTaskResult(task, result.texts || result.text)
            : { applied: 0, failedUnits: task.units };
          clearFailedUnits(task);
          if (applied.applied > 0) {
            translatedCount += applied.applied;
            trackUnits(applied.failedUnits);
            return;
          }
          failedCount += 1;
          trackFailedUnits(task);
        } catch (error) {
          if (!jobActive(card, record, jobId)) {
            return;
          }
          failedCount += 1;
          trackFailedUnits(task);
          log.warn("news-popup-ai-retry-failed", "AI 新闻失败段落补偿翻译失败", {
            order: task.order,
            textLength: task.text.length,
            unitCount: task.units.length,
            error,
          });
        }
      });
    };
    const serviceLimit = aiRequestLimit(rt);
    const bodyLimit = Math.max(1, serviceLimit - (needs.title ? 1 : 0));
    const titleTask = translateTitle();
    const bodyTasks = firstTasks.concat(laterTasks);
    const bodyQueueTask = runLimited(bodyTasks, bodyLimit, translateTask);
    await Promise.all([titleTask, bodyQueueTask]);
    if (needs.body) {
      await retryFailedBodyUnits();
    }
    if (!jobActive(card, record, jobId)) {
      throw staleJobError();
    }

    const host = data.host?.isConnected ? data.host : null;
    const bodyText = host ? collectBodyText({ ...data, host }) : "";
    const bodyChanged = !needs.body || (host && translationChanged(bodyText, data.text));
    let finalFailedCount = Array.from(failedUnits).filter((unit) => textPartsCurrent(unit.parts)).length;
    if (needs.body && tasks.length && !bodyChanged) {
      finalFailedCount = Math.max(finalFailedCount, 1);
    }
    if (tasks.length && needs.body && !bodyChanged && !titleText) {
      throw new Error(i18n("steam.newsTranslate.aiBodyEmpty", "AI 正文未产生有效翻译"));
    }
    rememberTranslation(rt, card, data, titleHost, finalFailedCount ? null : host);
    return {
      title: titleText,
      body: bodyText,
      meta: {
        title: titleMeta,
        body: {
          progressive: true,
          chunkCount: tasks.length,
          firstCount: firstTasks.length,
          laterCount: laterTasks.length,
          retryCount,
          translatedCount,
          failedCount: finalFailedCount,
          failedAttemptCount: failedCount,
          requestCount,
          concurrency: serviceLimit,
          firstConcurrency: bodyLimit,
          laterConcurrency: bodyLimit,
          serviceConcurrency: serviceLimit,
          service: AI_SERVICE,
        },
      },
    };
  }

  // 大屏只保留本次实际写过的文本节点，切换原文时不克隆链接、媒体或 Steam 的焦点控件
  function trackArticle(record, data) {
    const edits = new Map();
    function track(node) {
      const edit = { original: node.nodeValue };
      articleEdits.set(node, edit);
      edits.set(node, edit);
    }
    for (const part of data.parts) track(part.node);
    if (data.titleHost) {
      const walker = document.createTreeWalker(data.titleHost, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) track(walker.currentNode);
    }
    record.edits = edits;
  }

  function switchArticle(record, original) {
    for (const [node, edit] of record.edits) {
      if (edit.translation === undefined) continue;
      if (node.nodeValue === (original ? edit.translation : edit.original))
        node.nodeValue = original ? edit.original : edit.translation;
    }
  }

  function resetArticle(rt, card, record) {
    switchArticle(record, true);
    for (const node of record.edits.keys()) articleEdits.delete(node);
    rt.translated.delete(card);
    delete record.edits;
  }

  async function translateCard(rt, card, record) {
    const button = record.button;
    if (record.pending === true) {
      setButton(button, "loading", i18n("steam.newsTranslate.translating", "正在翻译..."));
      return;
    }
    const data = extract(card);
    if (!data.contractValid) {
      refreshMountedSurface(rt);
      return;
    }
    const existing = rt.translated.get(card);
    const needs = translationNeeds(data, existing);
    if (!hasTranslationNeeds(needs)) {
      setButton(button, "done");
      return;
    }
    if (!data.text && !data.titleText) {
      setButton(button, "error", i18n("steam.newsTranslate.noContent", "没有可翻译内容"));
      return;
    }
    if (button.dataset.newsPlacement === "gamepad") trackArticle(record, data);
    if (rt.config.resolvedService === "steam-buff.ai") data.meta.displayLocale = globalThis.STI18n.locale();
    const cacheKey = JSON.stringify([data.hash, rt.config.resolvedService, rt.config.to, data.meta.displayLocale]);
    // AI 适配器按完整服务、提示词修订和目标复用译文。
    const cachePageResult = rt.config.resolvedService !== "steam-buff.ai";
    const cached = cachePageResult && rt.cache.get(cacheKey);
    if (cached && cachedCoversNeeds(cached, needs, data)) {
      try {
        renderTranslation(rt, card, data, cached, needs);
        setButton(button, "done");
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "steam-news-translate", event: "translate-card-failed", message: "翻译新闻失败", level: "error", phase: "translateCard" });
        setButton(button, "error", error?.message || i18n("steam.newsTranslate.failed", "翻译失败"));
      }
      return;
    }

    record.pending = true;
    const jobId = `${data.hash}:${Date.now().toString(36)}`;
    record.jobId = jobId;
    setButton(button, "loading", i18n("steam.newsTranslate.translating", "正在翻译..."));
    log.info("news-popup-translate-start", "新闻弹窗翻译开始", {
      textLength: data.length,
      titleLength: data.titleText.length,
      bodyLength: data.text.length,
      needsTitle: needs.title,
      needsBody: needs.body,
    });

    try {
      if (rt.article) {
        const conf = await rt.article.prepare();
        if (!jobActive(card, record, jobId)) return;
        // 整卡撤销与单次请求超时相互独立，保留桌面桥接的每批超时语义
        const controller = record.controller = new AbortController();
        articleRequests.set(data.meta, async (payload, timeoutMs) => {
          if (!jobActive(card, record, jobId)) throw staleJobError();
          const deadline = new AbortController();
          const timer = window.setTimeout(() => {
            deadline.abort(new Error(i18n("steam.newsTranslate.requestTimedOut", "翻译请求超时")));
          }, timeoutMs);
          try {
            return await rt.article.translate(payload, conf, AbortSignal.any([controller.signal, deadline.signal]));
          } finally {
            window.clearTimeout(timer);
          }
        });
      }
      const aiProgressive = aiServiceOn(rt);
      const result = aiProgressive
        ? await translateAiNeededText(rt, card, data, needs, record, jobId)
        : await translateNeededText(data, needs, (done, total) => {
          if (!jobActive(card, record, jobId)) throw staleJobError();
          setButton(button, "loading", `${i18n("steam.newsTranslate.translating", "正在翻译...")} ${done}/${total}`);
        });
      if (!jobActive(card, record, jobId)) {
        return;
      }
      if (!aiProgressive && (!card.isConnected || !stillCurrent(data, needs))) {
        setButton(button, "idle");
        return;
      }
      const failedCount = result.meta.body?.failedCount || 0;
      if (!aiProgressive) {
        renderTranslation(rt, card, data, result, needs);
      }
      if (!failedCount) {
        if (cachePageResult) {
          rt.cache.set(cacheKey, result);
          trimCache(rt.cache);
        }
      }
      setButton(button, failedCount ? "error" : "done", failedCount
        ? i18n("steam.newsTranslate.partialFailed", "部分内容翻译失败")
        : "");
      log[failedCount ? "warn" : "info"](failedCount ? "news-popup-translate-partial" : "news-popup-translate-success",
        failedCount ? "新闻弹窗翻译部分失败" : "新闻弹窗翻译完成", {
        textLength: data.length,
        titleLength: data.titleText.length,
        bodyLength: data.text.length,
        resultLength: result.title.length + result.body.length,
        progressive: result.meta.body?.progressive === true,
        chunkCount: result.meta.body?.chunkCount || 0,
        failedCount,
        titleDurationMs: result.meta.title?.durationMs || 0,
        bodyDurationMs: result.meta.body?.durationMs || 0,
        service: result.meta.body?.service || result.meta.title?.service || "",
      });
    } catch (error) {
      if (!jobActive(card, record, jobId)) {
        return;
      }
      if (isStaleJobError(error)) {
        if (card.isConnected) {
          setButton(button, "idle");
          refreshMountedSurface(rt);
        }
        return;
      }
      if (card.isConnected) {
        setButton(button, "error", error?.message || i18n("steam.newsTranslate.failed", "翻译失败"));
      }
      logError("news-popup-translate-failed", "新闻弹窗翻译失败", {
        textLength: data.length,
        titleLength: data.titleText.length,
        bodyLength: data.text.length,
        needsTitle: needs.title,
        needsBody: needs.body,
      }, error);
    } finally {
      // 旧请求只能释放自己的任务，不能修改恢复后新按钮的状态。
      if (record.jobId === jobId) {
        releaseJob(record);
      }
    }
  }

  function activateButton(rt, button) {
    if (rt.stopped || document.hidden || !button.isConnected || button.disabled) {
      return;
    }
    const target = button.parentElement;
    const surface = refreshMountedSurface(rt);
    if (!surface || surface.target !== target) {
      return;
    }
    const record = mounted.get(surface.card);
    if (!record || record.button.disabled) {
      return;
    }
    if (record.edits && button.dataset.newsPlacement === "gamepad") {
      const state = button.dataset.state;
      if (record.pending || state === "error") {
        const cancel = record.pending;
        releaseJob(record);
        resetArticle(rt, surface.card, record);
        setButton(button, "idle");
        if (cancel) return;
      } else if (state === "done" || state === "original") {
        switchArticle(record, state === "done");
        setButton(button, state === "done" ? "original" : "done");
        return;
      }
    }
    if (record.pending) return;
    translateCard(rt, surface.card, record).catch((error) => {
      if (mounted.get(surface.card) === record) setButton(record.button, "error", i18n("steam.newsTranslate.failed", "翻译失败"));
      globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "steam-news-translate", event: "activate-button-failed", message: "处理新闻翻译失败", level: "error", phase: "activateButton" });});
  }

  function mount(rt, surface) {
    const { card, target, contract } = surface;
    const existing = mounted.get(card);
    if (existing?.button?.isConnected && existing.target === target) {
      mounted.set(card, syncButtonContract(existing, contract, rt, card));
      rt.activeCard = card;
      return;
    }

    clearLegacyBoxes(card);
    if (existing?.button?.isConnected) {
      removeButtonRecord(rt, card);
    }
    clearTargetButtons(rt, target, card);
    const button = document.createElement("button");
    button.type = "button";
    button.className = buttonClass();
    button.setAttribute("role", "button");
    button.setAttribute("tabindex", "0");
    button.title = i18n("steam.newsTranslate.buttonTitle", "Steam Buff 翻译");
    button.setAttribute("aria-label", button.title);
    button.setAttribute("translate", "no");
    button.classList.add("notranslate");
    const icon = document.createElement("img");
    icon.className = ICON_CLASS;
    icon.src = assetUrl(ICON_PATH);
    icon.alt = "";
    icon.setAttribute("aria-hidden", "true");
    button.appendChild(icon);
    setButton(button, "idle");
    ["pointerdown", "mousedown", "mouseup"].forEach((type) => {
      button.addEventListener(type, stopControlEvent);
    });
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if ((rt.article && !event.isTrusted) || button.disabled || (button.dataset.newsPlacement !== "gamepad" &&
          (button.dataset.busy === "1" || button.dataset.state === "loading"))) {
        return;
      }
      activateButton(rt, button);
    });
    button.addEventListener("keydown", (event) => {
      if (rt.article) return;
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      button.click();
    });
    target.appendChild(button);
    const record = { button, target, contract: null };
    syncButtonContract(record, contract, rt, card);
    mounted.set(card, record);
    rt.cards.add(card);
    rt.activeCard = card;
    if (rt.article) rt.article.attach(button, () => activateButton(rt, button));
    if (button.dataset.newsPlacement === "gamepad") {
      const prior = rt.translated.get(card);
      if (prior?.edits && prior.host === contract.bodyHost && prior.titleHost === contract.link) {
        record.edits = prior.edits;
        setButton(button, prior.state);
      }
    }
    log.info("news-popup-button-mounted", "新闻弹窗翻译按钮已挂载", {
      contentReady: contract.valid,
    });
  }

  // 注: steamloopback 不注入划词 runner，划词事件仅挂在已确认的新闻面板
  function newsSelectionUi(el) {
    return !!el?.closest?.(`.${SEL_ACTION_CLASS}, .${SEL_TIP_CLASS}`);
  }

  // 选区归属由面板内的真实节点确定，窗口恢复后的缓存可能与实际选区所属文章不一致
  function newsSelectionContent(rt, selection) {
    const panel = rt.newsPanel;
    const anchor = selection.anchorNode;
    const focus = selection.focusNode;
    if (!panel?.isConnected || !anchor || !focus || !panel.contains(anchor) || !panel.contains(focus)) {
      return null;
    }
    const element = anchor.nodeType === 1 ? anchor : anchor.parentElement;
    const card = element?.closest(NEWS_CARD) || null;
    if (!card?.contains(focus)) {
      return null;
    }
    const contract = newsContentSurface(card);
    return contract.valid && contract.panel === panel ? contract : null;
  }

  function newsSelectionTrigger(rt) {
    const value = String(rt?.config?.selectionTrigger || "direct");
    return value === "icon" || value === "dot" || value === "direct" ? value : "icon";
  }

  function newsSelectionPoint(event) {
    return {
      clientX: event.clientX,
      clientY: event.clientY,
    };
  }

  function placeNewsOverlay(el, point, size) {
    if (!el || !point) {
      return;
    }
    const gap = 8;
    const width = size?.width || el.offsetWidth || 24;
    const height = size?.height || el.offsetHeight || 24;
    let left = point.clientX + gap;
    let top = point.clientY - Math.max(6, Math.round(height / 2));
    if (left + width > window.innerWidth - 6) {
      left = Math.max(6, point.clientX - width - gap);
    }
    if (top + height > window.innerHeight - 6) {
      top = Math.max(6, window.innerHeight - height - 6);
    }
    if (top < 6) {
      top = 6;
    }
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }

  function enableNewsOverlay(el) {
    if (el && typeof el.showPopover === "function" && el.getAttribute("popover") !== "manual") {
      el.setAttribute("popover", "manual");
    }
  }

  function openNewsOverlay(el) {
    if (!el) {
      return;
    }
    el.hidden = false;
    if (typeof el.showPopover !== "function") {
      return;
    }
    try {
      if (!el.matches(":popover-open")) {
        el.showPopover();
      }
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "steam-news-translate", event: "open-news-overlay-failed", message: "客户端功能处理失败", level: "warn", phase: "openNewsOverlay" });
    }
  }

  function closeNewsOverlay(el) {
    if (!el) {
      return;
    }
    if (typeof el.hidePopover === "function") {
      try {
        if (el.matches(":popover-open")) {
          el.hidePopover();
        }
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "steam-news-translate", event: "close-news-overlay-failed", message: "客户端功能处理失败", level: "warn", phase: "closeNewsOverlay" });
      }
    }
    el.hidden = true;
  }

  function ensureNewsSelAction(rt) {
    if (rt.selAction?.isConnected) {
      return rt.selAction;
    }
    const el = document.createElement("button");
    el.type = "button";
    el.className = SEL_ACTION_CLASS;
    el.title = i18n("steam.newsTranslate.selectionTitle", "翻译选中文字");
    el.setAttribute("aria-label", el.title);
    el.hidden = true;
    enableNewsOverlay(el);
    const img = document.createElement("img");
    img.className = ICON_CLASS;
    img.alt = "";
    img.src = assetUrl(ICON_PATH);
    el.appendChild(img);
    el.addEventListener("mousedown", (event) => {
      event.preventDefault();
      event.stopPropagation();
    }, true);
    el.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      startNewsSelection(rt);
    });
    el.addEventListener("mouseenter", () => {
      if (String(rt.config?.selectionAction || "click") === "hover") {
        startNewsSelection(rt);
      }
    });
    (document.body || document.documentElement).appendChild(el);
    rt.selAction = el;
    return el;
  }

  function ensureNewsSelTip(rt) {
    if (rt.selTip?.isConnected) {
      return rt.selTip;
    }
    const el = document.createElement("div");
    el.className = SEL_TIP_CLASS;
    el.hidden = true;
    enableNewsOverlay(el);
    (document.body || document.documentElement).appendChild(el);
    rt.selTip = el;
    return el;
  }

  function hideNewsSelAction(rt) {
    rt.selCtx = null;
    closeNewsOverlay(rt.selAction);
  }

  function hideNewsSelTip(rt) {
    closeNewsOverlay(rt.selTip);
    if (rt.selTip) {
      rt.selTip.textContent = "";
      delete rt.selTip.dataset.state;
    }
  }

  function hideNewsSelection(rt) {
    rt.selSeq = (rt.selSeq || 0) + 1;
    if (rt.selTimer) {
      window.clearTimeout(rt.selTimer);
      rt.selTimer = 0;
    }
    hideNewsSelAction(rt);
    hideNewsSelTip(rt);
  }

  function showNewsSelAction(rt, ctx) {
    const el = ensureNewsSelAction(rt);
    rt.selCtx = ctx;
    el.dataset.kind = ctx.trigger;
    openNewsOverlay(el);
    placeNewsOverlay(el, ctx.point, { width: 24, height: 24 });
  }

  function showNewsSelTip(rt, text, point, state = "") {
    const el = ensureNewsSelTip(rt);
    el.textContent = text;
    if (state) {
      el.dataset.state = state;
    } else {
      delete el.dataset.state;
    }
    openNewsOverlay(el);
    placeNewsOverlay(el, point, { width: el.offsetWidth || 160, height: el.offsetHeight || 40 });
  }

  async function startNewsSelection(rt) {
    const ctx = rt.selCtx;
    if (!ctx?.text) {
      return;
    }
    hideNewsSelAction(rt);
    const seq = (rt.selSeq || 0) + 1;
    rt.selSeq = seq;
    showNewsSelTip(rt, i18n("steam.newsTranslate.translating", "正在翻译..."), ctx.point, "loading");
    log.info("news-popup-selection-start", "新闻弹窗划词翻译开始", {
      textLength: ctx.text.length,
    });
    try {
      const result = await requestTranslationText(ctx.text, ctx.meta || {});
      if (seq !== rt.selSeq) {
        return;
      }
      showNewsSelTip(rt, result.text || i18n("steam.newsTranslate.emptyResult", "翻译结果为空"), ctx.point);
    } catch (error) {
      if (seq !== rt.selSeq) {
        return;
      }
      showNewsSelTip(rt, error?.message || i18n("steam.newsTranslate.failed", "翻译失败"), ctx.point, "error");
      logError("news-popup-selection-failed", "新闻弹窗划词翻译失败", {
        textLength: ctx.text.length,
      }, error);
    }
  }

  function finishNewsSelection(rt, event) {
    const selection = window.getSelection?.();
    if (!selection || selection.isCollapsed) {
      return;
    }
    const contract = newsSelectionContent(rt, selection);
    if (!contract) {
      return;
    }
    const text = clean(selection.toString()).replace(/\s*\n\s*/g, "\n").trim();
    if (!text) {
      return;
    }
    const ctx = {
      text,
      trigger: newsSelectionTrigger(rt),
      point: newsSelectionPoint(event),
      meta: newsContentMeta(contract),
    };
    if (ctx.trigger === "icon" || ctx.trigger === "dot") {
      showNewsSelAction(rt, ctx);
      return;
    }
    rt.selCtx = ctx;
    startNewsSelection(rt);
  }

  function unbindNewsSelection(rt) {
    hideNewsSelection(rt);
    rt.selUnbind?.();
    rt.selUnbind = null;
    rt.selRoot = null;
  }

  function bindNewsSelection(rt) {
    const root = rt.newsPanel;
    if (!root?.isConnected || rt.config?.enabled !== true || rt.config?.selection === false) {
      unbindNewsSelection(rt);
      return;
    }
    if (rt.selRoot === root && rt.selUnbind) {
      return;
    }
    unbindNewsSelection(rt);

    const onMouseDown = (event) => {
      if (event.button != null && event.button !== 0) {
        return;
      }
      if (newsSelectionUi(event.target)) {
        return;
      }
      hideNewsSelection(rt);
    };
    const onMouseUp = (event) => {
      if (event.button != null && event.button !== 0) {
        return;
      }
      if (newsSelectionUi(event.target)) {
        return;
      }
      if (rt.selTimer) {
        window.clearTimeout(rt.selTimer);
      }
      const point = newsSelectionPoint(event);
      rt.selTimer = window.setTimeout(() => {
        rt.selTimer = 0;
        finishNewsSelection(rt, point);
      }, SEL_DELAY_MS);
    };

    root.addEventListener("mousedown", onMouseDown, true);
    root.addEventListener("mouseup", onMouseUp, true);
    root.addEventListener("pointerup", onMouseUp, true);
    rt.selRoot = root;
    rt.selUnbind = () => {
      root.removeEventListener("mousedown", onMouseDown, true);
      root.removeEventListener("mouseup", onMouseUp, true);
      root.removeEventListener("pointerup", onMouseUp, true);
    };
  }

  function clearMounted(rt) {
    hideNewsSelection(rt);
    for (const card of rt.cards) {
      card.querySelectorAll?.(`.${TOOL_CLASS},.${BOX_CLASS}`)?.forEach((el) => el.remove());
      removeButtonRecord(rt, card);
    }
    rt.cards.clear();
    rt.activeCard = null;
  }

  function ownNewsSurfaceNode(node) {
    const element = node?.nodeType === 1 ? node : node?.parentElement;
    return !!element?.closest?.(OWN_SURFACE_SELECTOR);
  }

  function newsSurfaceMutation(rt, records) {
    const surface = rt.surface;
    return Array.from(records || []).some((record) => {
      if (record.type !== "childList") {
        return false;
      }
      // 正文深层的图片、视频与引用链接不改变卡片契约，先排除无关目标再检查节点
      const target = record.target;
      const relevant = target === rt.newsPanel || target === surface?.list || surface?.toolbarSlot?.contains(target) ||
        target === surface?.card || target === surface?.contract?.bodyContainer || surface?.contract?.titleContainer?.contains(target);
      if (!relevant || ownNewsSurfaceNode(target)) {
        return false;
      }
      return Array.from(record.addedNodes).some((node) => !ownNewsSurfaceNode(node)) ||
        Array.from(record.removedNodes).some((node) => !ownNewsSurfaceNode(node));
    });
  }

  function setNewsPanel(rt, panel) {
    if (rt.newsPanel !== panel) {
      unbindNewsSelection(rt);
      clearMounted(rt);
      rt.newsPanel = panel;
      rt.surface = null;
      rt.surfaceState = null;
    }
    rt.surfaceHandle?.setTarget(rt.config?.enabled === true ? panel : null);
    bindNewsSelection(rt);
  }

  // 返回当前真实 surface 或 null，点击直接复用本次解析结果，不保留旧卡片 fallback
  function refreshMountedSurface(rt) {
    if (rt.stopped || rt.config?.enabled !== true) {
      clearMounted(rt);
      return null;
    }
    if (rt.article) {
      const article = rt.article.resolve();
      if (!article) {
        clearMounted(rt);
        return null;
      }
      mount(rt, article);
      pruneMounted(rt, new Set([article.card]));
      return article;
    }
    const surface = activeNewsSurface(rt.newsPanel);
    rt.surface = surface;
    reportNewsSurface(rt, surface);
    if (surface.reason) {
      clearMounted(rt);
      return null;
    }
    if (rt.activeCard !== surface.card) {
      hideNewsSelection(rt);
    }
    mount(rt, surface);
    pruneMounted(rt, new Set([surface.card]));
    rt.activeCard = surface.card;
    return surface;
  }

  function onMainPopupSurface(rt, active, context) {
    rt.popupRoot = active ? context?.root || null : null;
    if (!active || !rt.popupRoot?.isConnected) {
      rt.popupTargets = [];
      setNewsPanel(rt, null);
      return;
    }
    rt.popupTargets = context.targets;
    if (context?.reason !== "scroll" && context?.reason !== "mutation") {
      setNewsPanel(rt, newsPanelFromTargets(rt.popupTargets));
    }
    if (!rt.newsPanel?.isConnected || rt.config?.enabled !== true) {
      return;
    }
    if (context?.reason === "mutation" &&
        !newsSurfaceMutation(rt, context.records)) {
      return;
    }
    refreshMountedSurface(rt);
  }

  function configStateKey(config) {
    return [
      config?.enabled === true ? "on" : "off",
      config?.featureEnabled === false ? "feature-off" : "feature-on",
      config?.translateEnabled === false ? "translate-off" : "translate-on-or-unknown",
      config?.newsPopup === false ? "news-off" : "news-on-or-unknown",
      config?.selection === false ? "sel-off" : "sel-on",
      config?.selectionTrigger || "",
      config?.source || "",
      config?.reason || "",
    ].join("|");
  }

  function logConfigState(rt) {
    const key = configStateKey(rt.config);
    if (rt.configStateKey === key) {
      return;
    }
    rt.configStateKey = key;
    log.info(
      rt.config.enabled === true ? "news-popup-config-enabled" : "news-popup-config-disabled",
      rt.config.enabled === true ? "新闻弹窗翻译配置已启用" : "新闻弹窗翻译配置未启用",
      {
        source: rt.config.source || "",
        reason: rt.config.reason || "",
        featureEnabled: rt.config.featureEnabled !== false,
        translateEnabled: rt.config.translateEnabled,
        newsPopup: rt.config.newsPopup,
      }
    );
  }

  function applyConfig(rt, config) {
    const source = config && typeof config === "object" ? config : localConfig(rt, "invalid-config");
    const featureEnabled = localFeatureEnabled(rt);
    const previous = rt.config;
    rt.config = {
      ...source,
      enabled: source.enabled === true && featureEnabled,
      featureEnabled,
    };
    logConfigState(rt);
    if (previous.enabled === rt.config.enabled &&
        previous.selection === rt.config.selection &&
        previous.selectionTrigger === rt.config.selectionTrigger &&
        previous.selectionAction === rt.config.selectionAction) {
      return;
    }
    if (rt.config.enabled !== true) {
      rt.surfaceHandle?.setTarget(null);
      unbindNewsSelection(rt);
      clearMounted(rt);
      return;
    }
    if (document.hidden) {
      return;
    }
    setNewsPanel(rt, newsPanelFromTargets(rt.popupTargets));
    if (previous.enabled !== true) {
      refreshMountedSurface(rt);
    } else {
      hideNewsSelection(rt);
    }
  }

  function hasNewsPopupContext(rt) {
    return !!rt.newsPanel?.isConnected;
  }

  async function refreshConfig(rt, options = {}) {
    if (!options.force && !hasNewsPopupContext(rt)) {
      applyConfig(rt, localConfig(rt, "no-popup-local"));
      return false;
    }
    try {
      const response = await request(CONFIG_REQ, CONFIG_RES, {}, 8000);
      applyConfig(rt, response.config);
    } catch (error) {
      if (hasNewsPopupContext(rt)) {
        logConfigFailure(rt, error);
      }
      applyConfig(rt, localConfig(rt, "bridge-fallback"));
    }
    return true;
  }

  function logConfigFailure(rt, error) {
    const at = Date.now();
    if (at - (rt.configWarnAt || 0) < 30000) {
      return;
    }
    rt.configWarnAt = at;
    log.warn("news-popup-config-request-failed", "新闻弹窗翻译配置获取失败，已使用本地设置快照", {
      error,
      retryMs: CONFIG_REFRESH_MS,
      hasDatasetConfig: !!datasetConfig(),
    });
  }

  function onBridgeConfig(rt, event) {
    const data = event.data || {};
    if (data.source === "steam-buff-content" && data.type === CONFIG_RES && !data.rid) {
      applyConfig(rt, data.config);
    }
  }

  function start(api, _feature, _context, scope) {
    if (!api.ctx?.isMainUi?.()) {
      log.info("news-popup-ui-start-skipped", "新闻弹窗翻译界面跳过非主界面", {
        reason: "not-main-ui",
      });
      return { started: false, reason: "not-main-ui" };
    }
    if (window[RT]) {
      log.info("news-popup-ui-start-skipped", "新闻弹窗翻译界面已启动，跳过重复启动", {
        reason: "already-started",
      });
      return { started: false, reason: "already-started", stop: window[RT].stop };
    }
    if (!window.STScheduler?.register) {
      log.warn("news-popup-config-scheduler-missing", "新闻翻译缺少统一调度器", {});
      return { started: false, reason: "scheduler-unavailable" };
    }
    const popupHost = api.surfaces?.mainPopup;
    if (!popupHost?.register) {
      log.warn("news-popup-surface-host-missing", "新闻翻译缺少主窗口弹窗 Surface Host", {});
      return { started: false, reason: "surface-host-unavailable" };
    }

    css();
    const rt = {
      stopped: false,
      api,
      config: { enabled: false },
      cards: new Set(),
      cache: new Map(),
      translated: new WeakMap(),
      surface: null,
      surfaceState: null,
      activeCard: null,
      popupRoot: null,
      popupTargets: [],
      newsPanel: null,
      surfaceHandle: null,
      configWarnAt: 0,
      selSeq: 0,
      selTimer: 0,
      selCtx: null,
      selRoot: null,
      selUnbind: null,
      selAction: null,
      selTip: null,
      stop() {
        log.info("news-popup-ui-stop", "新闻弹窗翻译界面已停止", {
          cardCount: rt.cards.size,
        });
        rt.stopped = true;
        window.STScheduler?.unregister?.(SCHEDULER_TASK);
        rt.surfaceHandle?.dispose?.();
        rt.surfaceHandle = null;
        rt.popupRoot = null;
        rt.popupTargets = [];
        rt.newsPanel = null;
        rt.surface = null;
        rt.surfaceState = null;
        window.removeEventListener("message", rt.onMessage);
        unbindNewsSelection(rt);
        rt.selAction?.remove?.();
        rt.selTip?.remove?.();
        rt.selAction = null;
        rt.selTip = null;
        clearMounted(rt);
        if (window[RT] === rt) {
          window[RT] = null;
        }
      },
    };
    rt.onMessage = (event) => onBridgeConfig(rt, event);
    window[RT] = rt;

    scope?.listener?.("bridge-config-message", window, "message", rt.onMessage);
    applyConfig(rt, localConfig(rt, "startup"));
    rt.surfaceHandle = popupHost.register({
      id: ID,
      order: 10,
      onSurfaceChange(active, context) {
        onMainPopupSurface(rt, active, context);
      },
      onDispose() {
        rt.popupRoot = null;
        rt.popupTargets = [];
        setNewsPanel(rt, null);
      },
    });
    rt.surfaceHandle.setTarget(rt.config.enabled === true ? rt.newsPanel : null);
    // 配置刷新迁移到统一调度器，避免新闻弹窗功能持有独立巡检。
    window.STScheduler.register(
      SCHEDULER_TASK,
      () => refreshConfig(rt).catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "steam-news-translate", event: "start-failed", message: "启动功能失败", level: "error", phase: "start" });}),
      () => !rt.stopped && !document.hidden && !!rt.popupRoot?.isConnected,
      { intervalMs: CONFIG_REFRESH_MS }
    );
    scope?.schedulerTask?.("config-refresh", SCHEDULER_TASK);
    log.info("news-popup-ui-start", "新闻弹窗翻译界面已启动", {
      hasPopupTarget: !!rt.popupRoot,
      surfaceHostId: popupHost.hostId,
      refreshMs: CONFIG_REFRESH_MS,
    });
    refreshConfig(rt).catch((error) => {
      globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "steam-news-translate", event: "start-failed", message: "启动功能失败", level: "error", phase: "start" });});
    return { started: true, stop: rt.stop };
  }

  if (globalThis.STNewsSurface) {
    // 只在已匹配的隔离环境创建文章状态，桌面库的注册器和 Surface Host 保持原有生命周期
    const translated = new WeakMap();
    globalThis.STNewsSurface.register((article, config) => {
      const rt = { article, config, cards: new Set(), translated, cache: new Map(), selSeq: 0, stopped: false };
      return {
        refresh: () => refreshMountedSurface(rt),
        dispose() {
          rt.stopped = true;
          clearMounted(rt);
        },
      };
    }, visibleCard);
  } else {
    window.SteamBuff.reg.addEntry(ID, "ui.js", start);
  }
})();
