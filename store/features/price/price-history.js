/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 购买区历史价格紧凑展示入口
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const api = window.STStore;
  if (!api) return;

  const t = (key, fallback, params) => globalThis.STI18n?.text?.(key, fallback, params) ?? fallback;

  const PROVIDER_LABEL = "IsThereAnyDeal";
  const DLC_SECTION_SELECTOR = ".game_area_dlc_section";
  const DLC_ROW_SELECTOR = ".game_area_dlc_row";
  const DLC_NODE_CLASS = "st-dlc-lowest-price";
  const log = window.STLoggerFactory.createLogger("store", "price-history");
  const THEME = window.STTheme || {};
  const colors = THEME.colors || {};
  const spacing = THEME.spacing || {};
  const { applyStyles } = api.styles || {};
  const hasHiddenAncestor = api.dom?.hasHiddenAncestor;
  const formatPrice = api.format?.formatPrice;
  const formatDate = api.format?.formatDate;
  const calculateDaysDiff = api.format?.calculateDaysDiff;
  let seq = 0;
  let monitorSubscription = null;
  let wishlistContext;

  function normalizeSteamText(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function isSteamPriceTextFree(priceText) {
    const text = normalizeSteamText(priceText);
    const lowerText = text.toLowerCase();

    return text.includes("免费")
      || text.includes("免費")
      || text.includes("無料")
      || /\bfree\b/.test(lowerText)
      || lowerText.includes("free to play")
      || lowerText.includes("play for free")
      || lowerText.includes("kostenlos")
      || lowerText.includes("gratuit");
  }

  function visibleSections() {
    const sections = Array.from(new Set(Array.from(document.querySelectorAll(
      "#game_area_purchase .game_area_purchase_game, .game_area_purchase_game"
    ))));

    return sections.filter((section) => {
      if (typeof hasHiddenAncestor === "function") {
        return !hasHiddenAncestor(section, true);
      }

      return !!(section.offsetWidth || section.offsetHeight || section.getClientRects().length);
    });
  }

  function secText(section) {
    const nodes = section.querySelectorAll([
      ".title",
      ".game_purchase_price",
      ".discount_final_price",
      ".discount_original_price",
      ".game_purchase_action",
      ".btn_addtocart",
      ".btn_green_steamui",
    ].join(","));

    return normalizeSteamText(Array.from(nodes).map(node => node.textContent).join(" "));
  }

  function isDemoPurchaseSection(section) {
    const text = secText(section).toLowerCase();
    return text.includes("demo")
      || text.includes("试玩")
      || text.includes("試玩")
      || text.includes("体験版");
  }

  function freeSec(section) {
    const text = secText(section);
    return isSteamPriceTextFree(text)
      || !!section.querySelector("[onclick*='AddFreeLicense'], a[href*='/checkout/addfreelicense'], a[href*='/freelicense/addfreelicense']");
  }

  function paidSec(section) {
    if (freeSec(section)) return false;

    const priceText = normalizeSteamText(Array.from(section.querySelectorAll(
      ".game_purchase_price, .discount_final_price, .discount_original_price"
    )).map(node => node.textContent).join(" "));

    return /(?:[$€£¥￥₩₽₹₺฿₫₴]|R\$|A\$|C\$|S\$|HK\$|NT\$|Rp|kr\b|zł)/i.test(priceText)
      || /\d+[.,]\d{2}/.test(priceText);
  }

  function skipPrice() {
    if (!/\/app\/\d+/.test(location.href)) return false;

    const purchaseSections = visibleSections().filter(section => !isDemoPurchaseSection(section));
    if (purchaseSections.length === 0) return false;

    const hasFreeSection = purchaseSections.some(freeSec);
    const hasPaidSection = purchaseSections.some(paidSec);

    return hasFreeSection && !hasPaidSection;
  }

  function clearNode(node) {
    api.dom.loading.clear(node);
    node.replaceChildren();
  }

  function appendText(parent, value) {
    parent.appendChild(document.createTextNode(String(value ?? "")));
  }

  function appendBreak(parent) {
    parent.appendChild(document.createElement("br"));
  }

  function appendSpan(parent, text, className = "", styles = null) {
    const span = document.createElement("span");
    if (className) span.className = className;
    if (styles && typeof applyStyles === "function") applyStyles(span, styles);
    span.textContent = String(text ?? "");
    parent.appendChild(span);
    return span;
  }

  function setMessage(node, first, second = "") {
    clearNode(node);
    appendText(node, first);
    if (second) {
      appendBreak(node);
      appendText(node, second);
    }
  }

  function monitorTrigger(text, title, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "st-price-monitor-trigger";
    button.textContent = text;
    button.title = title;
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    });
    return button;
  }

  async function monitorIdentity(storage) {
    const { auth, priceMonitor, version, pricesEnabled, unavailable, usage } =
      await storage.getAuthIdentity({ withPriceMonitor: true, withEditor: true });
    const bound = version === "V2" ? await window.STBuff.scope() : null;
    if (bound && (bound.version !== version || bound.ownerId !== auth?.ownerId || (auth && bound.epoch !== auth.epoch)))
      throw window.STBuff.ownerChanged();
    return bound && { ...bound, priceMonitor, pricesEnabled, unavailable, unconfigured: usage === null };
  }

  function monitorUnavailable(identity) {
    if (identity.pricesEnabled === false) return t("settings.account.device.pausedPrice", "价格服务暂时停用");
    if (identity.unavailable) return identity.unavailable === "api_disabled" ? t("buff_apiDisabled", "账号 API 已停用")
      : t("settings.account.device.unverified", "已登录，尚未核实当前权益");
  }

  function sameMonitor(prior, bound) {
    return prior && bound && prior.epoch === bound.epoch && prior.ownerId === bound.ownerId && prior.priceMonitor === bound.priceMonitor
      && prior.pricesEnabled === bound.pricesEnabled && prior.unavailable === bound.unavailable && prior.unconfigured === bound.unconfigured;
  }

  function closeWishlist() {
    if (!wishlistContext) return;
    window.STBuffHistory.close(wishlistContext);
    wishlistContext = null;
  }

  // 每个游戏只挂一个 V2 入口，刷新同一设备的会员快照时保留编辑窗口
  function mountPriceHistory(slot, appid, cc) {
    api.styles?.ensureFeatureStyle?.("price-monitor");
    const host = document.createElement("span");
    host.className = "st-price-monitor-row";
    slot.append(host);
    const context = { appid, cc, host };
    const storage = window.STSettings.storage;
    let generation = 0;
    async function refresh() {
      const request = ++generation;
      const current = () => host.isConnected && request === generation;
      try {
        const bound = await monitorIdentity(storage);
        if (!current()) return;
        const prior = context.identity;
        if (sameMonitor(prior, bound)) return;
        window.STBuffHistory.close(context);
        context.identity = bound;
        slot.hidden = !bound;
        host.replaceChildren();
        const reason = bound && monitorUnavailable(bound);
        if (reason) {
          host.textContent = reason;
          return;
        }
        if (bound) host.append(monitorTrigger(t("buff_trigger", "Steam Buff 价格历史 · 价格监控"),
          t("buff_triggerHint", "按市场和销售版本查看价格"), () => window.STBuffHistory.open(context)));
      } catch (error) {
        if (!current()) return;
        window.STBuffHistory.close(context);
        context.identity = null;
        slot.hidden = false;
        host.replaceChildren(monitorTrigger(t("buff_retryStatus", "重新读取接口状态"),
          t("buff_checkAccount", "重新核对当前账号和接口"), refresh));
        log.warn("price-monitor-auth-failed", "价格监控鉴权检查失败", { error });
      }
    }
    monitorSubscription = window.STSettingsBus.subscribe(refresh, {
      owner: "store:price-history", key: "monitor-session", keys: [storage.AUTH_KEY, storage.MEMBERSHIP_KEY],
    });
    void refresh();
  }

  function idsFrom(value) {
    const raw = Array.isArray(value) ? value : [value];
    return raw.map(item => parseInt(item, 10)).filter(item => item > 0);
  }

  function targetKey(target) {
    return `${target.type}:${target.id}`;
  }

  function appidFromDlcRow(row) {
    const appid = parseInt(row?.dataset?.dsAppid, 10);
    return appid > 0 ? appid : 0;
  }

  function dlcPriceText(row) {
    return normalizeSteamText(row?.querySelector?.(".game_area_dlc_price")?.textContent || "");
  }

  function dlcPaid(row) {
    const text = dlcPriceText(row);
    if (!text || isSteamPriceTextFree(text)) return false;
    return /(?:[$€£¥￥₩₽₹₺฿₫₴]|R\$|A\$|C\$|S\$|HK\$|NT\$|Rp|kr\b|zł)/i.test(text)
      || /\d+[.,]\d{2}/.test(text)
      || /\d+/.test(text);
  }

  // 优化: DLC 行只在精准 DLC 容器内做一次 O(n) 收集，不启动观察器，也不退回整页扫描。
  function dlcTargets() {
    if (api.gamepad) {
      const node = api.gamepad.dlc();
      return node ? api.gamepad.dlcRows(node).filter(item => item.link.querySelector(".StoreSalePriceWidgetContainer"))
        .map(({ link, appid }) => ({ row: link, id: appid })) : [];
    }
    const section = document.querySelector?.(DLC_SECTION_SELECTOR);
    if (!section) return [];
    return Array.from(section.querySelectorAll?.(DLC_ROW_SELECTOR) || [])
      .filter(row => {
        if (typeof hasHiddenAncestor === "function" && hasHiddenAncestor(row, true)) return false;
        return dlcPaid(row);
      })
      .map(row => ({ row, id: appidFromDlcRow(row) }))
      .filter(item => item.id > 0);
  }

  function purchaseTargets(appId, type, subIds = [], bundleids = []) {
    const out = [];
    const seen = new Set();
    const add = (kind, id, extra = {}) => {
      const parsed = parseInt(id, 10);
      if (!parsed || parsed <= 0) return;
      const item = { type: kind, id: parsed, ...extra };
      const key = targetKey(item);
      if (seen.has(key)) return;
      seen.add(key);
      out.push(item);
    };

    if (type === "bundle") {
      add("bundle", appId);
    } else if (type === "sub") {
      add("sub", appId);
      idsFrom(subIds).forEach(id => add("sub", id));
      idsFrom(bundleids).forEach(id => add("bundle", id));
    } else {
      idsFrom(subIds).forEach(id => add("sub", id));
      idsFrom(bundleids).forEach(id => add("bundle", id));
      if (!out.length && !api.gamepad) add("app", appId);
    }

    if (type === "app") {
      dlcTargets().forEach(item => add("app", item.id, { surface: "dlc", row: item.row }));
    }

    return out;
  }

  function pageInfo(appId, type, subIds, bundleids, targets = []) {
    return {
      type: type || "app",
      id: appId,
      appid: type === "app" ? appId : "",
      appId,
      appIds: targets.filter(target => target.type === "app" && target.surface === "dlc").map(target => target.id),
      subid: type === "sub" ? appId : "",
      subIds,
      bundleid: type === "bundle" ? appId : "",
      bundleids,
    };
  }

  function inputMatchesTarget(input, target) {
    const name = normalizeSteamText(input.getAttribute?.("name")).toLowerCase();
    const value = parseInt(input.value || input.getAttribute?.("value"), 10);
    if (value !== target.id) return false;
    if (target.type === "bundle") return name.includes("bundle");
    if (target.type === "sub") return name.includes("sub") || name.includes("package");
    return true;
  }

  function sectionFromInput(input) {
    return input.closest?.(".game_area_purchase_game") || input.parentNode?.parentNode || null;
  }

  function dlcPriceAnchor(row) {
    if (api.gamepad) return row.querySelector(".StoreSalePriceWidgetContainer");
    return row?.querySelector?.(".game_area_dlc_price") || null;
  }

  function dlcMountPoint(row) {
    if (!row || row.isConnected === false) return null;
    const price = dlcPriceAnchor(row);
    return price?.parentNode ? { parent: price.parentNode, before: price } : null;
  }

  function mountPointForTarget(target, products) {
    if (target.surface === "dlc") {
      return dlcMountPoint(target.row);
    }
    const section = products ? products.get(targetKey(target)) : sectionForTarget(target);
    return section ? { parent: section, before: null } : null;
  }

  function sectionForTarget(target) {
    if (api.gamepad && api.ctx.pageInfo()?.type === "app") {
      return api.gamepad.purchase();
    }
    if (target.type === "app") {
      return visibleSections().find(section => !isDemoPurchaseSection(section)) || null;
    }

    const inputs = Array.from(document.querySelectorAll("#game_area_purchase .game_area_purchase_game input"));
    const match = inputs.find(input => inputMatchesTarget(input, target));
    return match ? sectionFromInput(match) : null;
  }

  function clearExistingPriceNodes() {
    document.querySelectorAll("#game_area_purchase .game_lowest_price, .game_lowest_price").forEach(node => { api.dom.loading.clear(node); node.remove(); });
    monitorSubscription?.dispose();
    monitorSubscription = null;
    window.STBuffHistory.close();
  }

  function markLoading(node, queryId, target) {
    node.dataset.stPriceHistoryQueryId = String(queryId);
    node.dataset.stPriceHistoryTarget = targetKey(target);
    node.dataset.stPriceHistoryProvider = "store-data-service";
    node.dataset.stPriceHistoryState = "loading";
    api.dom.loading.show(node, "line");
  }

  function styleDlcNode(node) {
    if (typeof applyStyles !== "function") return;
    applyStyles(node, {
      display: "inline-flex",
      alignItems: "center",
      gap: spacing.xs || "4px",
      margin: `0 ${spacing.xs || "4px"} 0 0`,
      padding: `0 ${spacing.xs || "4px"}`,
      border: "1px solid var(--st-color-border-primary-solid, var(--st-color-border-primary))",
      borderRadius: "2px",
      background: "var(--st-color-surface-panel-dark, var(--st-color-surface-control-strong))",
      boxSizing: "border-box",
      boxShadow: "0 1px 3px var(--st-color-black-alpha-30), inset 0 0 0 1px var(--st-color-white-alpha-08)",
      flex: "0 0 auto",
      whiteSpace: "nowrap",
      fontSize: "12px",
      lineHeight: "18px",
      color: "var(--st-color-text-primary)",
      verticalAlign: "middle",
    });
  }

  function mountNodes(targets, queryId) {
    const nodes = {};
    const products = api.gamepad && api.ctx.pageInfo()?.type === "app"
      ? new Map(api.gamepad.products().map(item => [targetKey(item), item.el])) : null;
    targets.forEach((target) => {
      const mount = mountPointForTarget(target, products);
      if (!mount?.parent) return;
      const node = document.createElement(target.surface === "dlc" ? "span" : "div");
      const key = targetKey(target);
      node.className = target.surface === "dlc" ? `game_lowest_price ${DLC_NODE_CLASS}` : "game_lowest_price";
      markLoading(node, queryId, target);
      if (target.surface === "dlc") {
        styleDlcNode(node);
      } else if (typeof applyStyles === "function") {
        applyStyles(node, { margin: `${spacing.sm || "8px"} 0` });
      }
      if (mount.before && typeof mount.parent.insertBefore === "function") {
        mount.parent.insertBefore(node, mount.before);
      } else {
        mount.parent.append(node);
      }
      api.dom.loading.activate(node);
      nodes[key] = { node, target };
    });
    return nodes;
  }

  function activeNode(node, queryId) {
    return node
      && node.isConnected
      && node.dataset.stPriceHistoryQueryId === String(queryId);
  }

  function setActiveMessage(node, queryId, first, second = "") {
    if (!activeNode(node, queryId)) return false;
    node.dataset.stPriceHistoryState = "done";
    setMessage(node, first, second);
    return true;
  }

  function money(price) {
    const amount = price?.amount ?? null;
    if (amount === null) return t("store_priceHistory_unavailable", "暂无");
    const currency = String(price?.currency || "").trim();
    return typeof formatPrice === "function" && currency ? formatPrice(amount, currency) : `${currency} ${amount}`.trim();
  }

  function compactMoney(price) {
    return money(price).replace(/\s+/g, "");
  }

  function dateText(value) {
    if (typeof formatDate === "function") return formatDate(value);
    const time = Date.parse(String(value || ""));
    if (!Number.isFinite(time)) return t("store_priceHistory_unknownDate", "未知日期");
    return new Date(time).toISOString().slice(0, 10);
  }

  function daysText(value) {
    if (typeof calculateDaysDiff !== "function") return "";
    const days = calculateDaysDiff(value);
    return days > 0 ? t("store_priceHistory_daysAgo", "（$days$天前）", { days }) : "";
  }

  function appendDiscount(parent, cut) {
    appendSpan(parent, `-${Number(cut) || 0}%`, "discount_pct");
  }

  function appendDlcDiscount(parent, cut) {
    appendSpan(parent, `-${Number(cut) || 0}%`, `${DLC_NODE_CLASS}__discount`, {
      background: "transparent",
      border: "0",
      padding: "0",
      color: "var(--st-color-success-text, inherit)",
      fontWeight: "700",
    });
  }

  function removeActiveNode(node, queryId) {
    if (!activeNode(node, queryId)) return false;
    api.dom.loading.clear(node);
    node.remove();
    return true;
  }

  function appendCompare(parent, current, low) {
    const currentAmount = current?.price?.amount ?? null;
    const lowAmount = low?.price?.amount ?? null;
    if (currentAmount === null || lowAmount === null) return;

    const currency = current?.price?.currency || low?.price?.currency || "";
    const diff = Number((currentAmount - lowAmount).toFixed(2));
    const cutDiff = (Number(current?.cut) || 0) - (Number(low?.cut) || 0);

    if (diff < 0) {
      appendText(parent, t("store_priceHistory_compareLowPrefix", " ，比历史最低"));
      appendSpan(parent, t("store_priceHistory_compareCheaper", "便宜$amount$元(-$discount$%)。", {
        amount: compactMoney({ amount: Math.abs(diff), currency }),
        discount: Math.abs(cutDiff),
      }), "", {
        color: colors.success,
      });
      return;
    }
    if (diff === 0) {
      appendText(parent, t("store_priceHistory_compareEqual", " ，与历史最低持平。"));
      return;
    }
    appendText(parent, t("store_priceHistory_compareLowPrefix", " ，比历史最低"));
    appendSpan(parent, t("store_priceHistory_compareMoreExpensive", "贵$amount$元(+$discount$%)。", {
      amount: compactMoney({ amount: diff, currency }),
      discount: Math.abs(cutDiff),
    }), "", {
      color: colors.danger,
    });
  }

  function lowSelection(summary, chartSettings) {
    return api.features.dataDisplayCharts.prepareSeries({
      current: summary.current,
      storeLow: summary.historicalLow,
      events: summary.historyEvents,
    }, chartSettings).stats;
  }

  function renderSummary(node, queryId, summary, target, chartSettings) {
    if (!activeNode(node, queryId)) return false;
    const current = summary.current;
    const selection = lowSelection(summary, chartSettings);
    const low = selection.referenceLow;
    if (!summary.found) {
      setActiveMessage(node, queryId, t("store_priceHistory_itadNotListed", "ITAD 暂未收录当前购买项。"));
      return null;
    }
    if (!current?.price || !low?.price) {
      setActiveMessage(node, queryId, t("store_priceHistory_priceIncomplete", "价格数据不完整。"));
      return null;
    }

    node.dataset.stPriceHistoryState = "done";
    clearNode(node);
    appendText(node, t("store_priceHistory_historicalLowAt", "历史最低折扣在 "));
    appendSpan(node, dateText(low.timestamp), "", { textDecoration: "underline" });
    appendText(node, t("store_priceHistory_historicalLowValuePrefix", "$days$ 为 ", { days: daysText(low.timestamp) }));
    appendDiscount(node, low.cut);
    appendText(node, ` ${money(low.price)}`);

    appendBreak(node);
    const currentIsHistoricalLow = selection.isCurrentLow;
    if (currentIsHistoricalLow) {
      appendSpan(node, t("store_priceHistory_currentHistoricalLow", "当前为历史最低折扣"), "game_purchase_discount_countdown", {
        color: colors.danger,
      });
    } else if ((Number(current.cut) || 0) === 0) {
      appendSpan(node, t("store_priceHistory_currentRegularPrice", "当前为原价"));
    } else {
      appendSpan(node, t("store_priceHistory_currentLowestDiscount", "当前最低折扣"));
    }

    if ((Number(current.cut) || 0) > 0) {
      appendText(node, " ");
      appendDiscount(node, current.cut);
    }
    if (currentIsHistoricalLow) {
      appendSpan(node, ` ${money(current.price)}`, "", { color: colors.danger });
    } else {
      appendText(node, ` ${money(current.price)}`);
    }
    appendCompare(node, current, low);

    if (summary.overviewAvailable) {
      appendText(node, Number.isInteger(summary.bundled)
        ? t("store_priceHistory_bundled", " 进包：$count$次", { count: summary.bundled })
        : t("store_priceHistory_bundledUnavailable", " 进包：暂不可用"));
    }
  }

  function bindDlcRegionalPrice(node, queryId, target, historyLabel) {
    const bindTarget = api.features.regionalPricePopover?.bindTarget;
    if (typeof bindTarget !== "function") return;
    Promise.resolve(bindTarget(node, target.id)).then((result) => {
      if (!result?.started || !activeNode(node, queryId)) return;
      node.title = "";
      node.setAttribute("aria-label", historyLabel);
    }).catch((error) => {
      globalThis.STLoggerFactory.reportError(error, { domain: "store", feature: "price", event: "bind-dlc-regional-price-failed", message: "商店功能处理失败", level: "error", phase: "bindDlcRegionalPrice" });
      // 保留已存在的历史价格 title，区域价格绑定失败时不制造空白悬浮目标。
    });
  }

  function renderDlcSummary(node, queryId, summary, target) {
    if (!activeNode(node, queryId)) return false;
    const low = summary.historicalLow;
    if (!summary.found || !low?.price) {
      return removeActiveNode(node, queryId);
    }
    node.dataset.stPriceHistoryState = "done";
    clearNode(node);
    appendSpan(node, t("store_priceHistory_dlcHistoricalLow", "史低"), `${DLC_NODE_CLASS}__label`);
    if ((Number(low.cut) || 0) > 0) {
      appendDlcDiscount(node, low.cut);
    }
    appendText(node, money(low.price));
    const historyLabel = t("store_priceHistory_dlcHistoryLabel", "历史最低 $price$，$date$，来源 $source$", {
      price: money(low.price),
      date: dateText(low.timestamp),
      source: summary.source?.name || PROVIDER_LABEL,
    });
    node.title = historyLabel;
    bindDlcRegionalPrice(node, queryId, target, historyLabel);
    return true;
  }

  function resultMessage(result = {}) {
    if (result.userMessage) return result.userMessage;
    if (result.code === "PROVIDER_GAME_NOT_FOUND") return t("store_priceHistory_providerGameNotFound", "ITAD 暂未收录当前 Steam 商品。");
    if (result.code === "CAPABILITY_UNSUPPORTED") return t("store_priceHistory_capabilityUnsupported", "当前平台暂不支持价格能力。");
    if (result.code === "PROVIDER_DISABLED") return t("store_priceHistory_providerDisabled", "第三方数据服务已关闭");
    if (result.code === "PROVIDER_CONFIG_MISSING") return t("store_priceHistory_providerConfigMissing", "第三方价格数据未配置。");
    return t("store_priceHistory_providerUnavailable", "第三方价格数据暂不可用。");
  }

  function renderUnavailable(nodes, queryId, result) {
    Object.values(nodes).forEach(({ node, target }) => {
      if (target.surface === "dlc") {
        removeActiveNode(node, queryId);
        return;
      }
      if (!setActiveMessage(node, queryId, resultMessage(result))) return;
      if (result.code === "PROVIDER_DISABLED") {
        const help = api.assets?.createThirdPartyDisabledHelpLink?.(
          t("store_thirdPartyDisabled_help", "查看第三方数据服务关闭说明"),
        );
        if (help) node.appendChild(help);
      }
    });
  }

  function renderPack(nodes, queryId, result, chartSettings) {
    Object.values(nodes).forEach(({ node, target }) => {
      const summary = api.thirdPartyData?.summarizePricePack?.(result, target) || {};
      if (target.surface === "dlc") {
        renderDlcSummary(node, queryId, summary, target);
      } else {
        renderSummary(node, queryId, summary, target, chartSettings);
      }
    });
  }

  async function storePriceChartSettings() {
    const storage = globalThis.STSettings.storage;
    if (typeof storage.getStorePriceChart === "function") return storage.getStorePriceChart();
    return globalThis.STSettings.catalog.storePriceChartDefaults();
  }

  async function queryPricePack(appId, type, subIds, bundleids, cc, targets, chartSettings) {
    return api.thirdPartyData.getPricePack(pageInfo(appId, type, subIds, bundleids, targets), {
      pageCountry: cc,
      mode: "summary",
      includeHistory: type === "app" && chartSettings.lowCriterion !== "api",
      overviewSummary: type === "app",
      items: targets.map(target => ({ type: target.type, id: target.id })),
      overviewItems: targets
        .filter(target => target.surface !== "dlc")
        .map(target => ({ type: target.type, id: target.id })),
      historyItems: targets
        .filter(target => target.surface !== "dlc")
        .map(target => ({ type: target.type, id: target.id })),
      legacyItems: targets
        .filter(target => target.surface === "dlc")
        .map(target => ({ type: target.type, id: target.id })),
    });
  }

  function addPriceHistoryTag(appId, type, subIds = [], bundleids = [], cc = "cn") {
    const startedAt = Date.now();
    const queryId = `${Date.now()}-${seq += 1}`;

    clearExistingPriceNodes();
    // 复用购买区现有定位，免费游戏也能查看本站观测。第三方数据查询仍遵循原跳过规则
    if (type === "app") {
      const section = sectionForTarget({ type, id: appId });
      if (section) {
        const slot = document.createElement("div");
        slot.className = "game_lowest_price";
        slot.hidden = true;
        section.append(slot);
        mountPriceHistory(slot, Number(appId), cc);
      }
    }
    if (type === "app" && !api.gamepad && skipPrice()) {
      log.info("price-history-query-skipped", "免费游戏跳过价格历史查询", {
        appid: Number(appId) || 0,
        type,
        reason: "free-only",
      });
      return Promise.resolve({});
    }

    if (!api.thirdPartyData?.getPricePack || !api.thirdPartyData?.summarizePricePack) {
      log.warn("price-history-service-missing", "价格数据服务未就绪", {
        appid: Number(appId) || 0,
        type: type || "app",
      });
      return Promise.resolve({});
    }

    const targets = purchaseTargets(appId, type, subIds, bundleids);
    const nodes = mountNodes(targets, queryId);
    const targetCount = Object.keys(nodes).length;
    if (!targetCount) {
      return Promise.resolve({});
    }

    log.info("price-history-query-start", "开始查询购买区历史价格", {
      appid: Number(appId) || 0,
      type: type || "app",
      targetCount,
      provider: "isthereanydeal",
    });

    return api.dom.loading.afterPaint(() => Object.values(nodes).some(({ node }) => activeNode(node, queryId)))
      .then(ready => ready ? storePriceChartSettings() : null)
      .then(chartSettings => chartSettings ? queryPricePack(appId, type, subIds, bundleids, cc, targets, chartSettings)
        .then(result => ({ chartSettings, result })) : { chartSettings: null, result: null })
      .then(({ chartSettings, result }) => {
        if (!chartSettings) return nodes;
        if (result?.ok === true) {
          renderPack(nodes, queryId, result, chartSettings);
        } else {
          renderUnavailable(nodes, queryId, result || {});
        }
        log[result?.ok === true ? "info" : "warn"](
          result?.ok === true ? "price-history-query-success" : "price-history-query-unavailable",
          result?.ok === true ? "购买区历史价格查询完成" : "购买区历史价格不可用",
          {
            appid: Number(appId) || 0,
            type: type || "app",
            targetCount,
            provider: result?.provider || "isthereanydeal",
            durationMs: Date.now() - startedAt,
            errorCode: result?.code || "",
          }
        );
        return nodes;
      })
      .catch((error) => {
        Object.values(nodes).forEach(({ node }) => {
          setActiveMessage(node, queryId, t("store_priceHistory_queryFailed", "价格查询失败，请稍后重试。"));
        });
        log.error("price-history-query-failed", "购买区历史价格查询异常", {
          appid: Number(appId) || 0,
          type: type || "app",
          durationMs: Date.now() - startedAt,
          errorCode: error?.code || error?.name || "PRICE_HISTORY_QUERY_FAILED",
          error,
        });
        return nodes;
      });
  }

  api.features.priceHistory = Object.freeze({
    closeWishlist,
    async wishlistMonitor(appid, host, current) {
      const storage = window.STSettings.storage;
      const identity = await monitorIdentity(storage);
      if (!current()) return;
      const reason = identity ? monitorUnavailable(identity) : t("settings.myData.v2Required", "需要 V2 账号");
      if (reason) throw new Error(reason);
      return () => {
        const context = { appid, cc: api.ctx.country(), host, identity };
        const dialog = window.STBuffHistory.open(context);
        wishlistContext = context;
        // 愿望单虚拟行不持有弹窗。按本次弹窗订阅身份，额度更新不会让用户丢失编辑内容
        const watch = window.STSettingsBus.subscribe(async () => {
          try {
            const bound = await monitorIdentity(storage);
            if (wishlistContext === context && !sameMonitor(identity, bound)) closeWishlist();
          } catch (error) {
            if (wishlistContext !== context) return;
            closeWishlist();
            log.warn("price-monitor-auth-failed", "愿望单价格监控鉴权检查失败", { error });
            void STFeedback.show(host.parentElement, { message: error.message });
          }
        }, { owner: "store:price-history", key: "wishlist-session", keys: [storage.AUTH_KEY, storage.MEMBERSHIP_KEY] });
        dialog.addEventListener("close", () => {
          watch.dispose();
          if (wishlistContext === context) wishlistContext = null;
        }, { once: true });
      };
    },
    add: addPriceHistoryTag,
    shouldSkip: skipPrice,
    stop() {
      seq += 1;
      clearExistingPriceNodes();
      return true;
    },
  });
})();
