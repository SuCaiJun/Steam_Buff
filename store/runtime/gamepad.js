/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 大屏商店标题、购买选项、DLC 和快捷菜单
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";
  const api = window.STStore;
  const html = document.documentElement;
  if (api.gamepad || !html.classList.contains("GamepadMode") || !STClientEnvironment.isSteamClientPage()) return;
  const t = STI18n.t;
  const label = key => t("steam.gamepad." + key);
  const hero = ".game_media_and_summary_ctn .IXaJGMe19a0- .icJTR-r-wDw- > .xuzc3QDXAUA- > span.FTwvzjX-DeA-";
  const carousel = ".game_media_and_summary_ctn .game_background_glow > .full_width_carousel_container";
  const purchase = () => document.querySelector(carousel + ":has(.R9ByU6YMiD4-)");
  const dlc = () => document.querySelector(carousel + " + div .ScrollSnapCarousel.B7-J1q1-GxM-");
  const title = () => document.querySelector(hero);
  const card = ".R9ByU6YMiD4- .FneGtSBNXCI-";
  // 游戏和 DLC 两段轮播分开挂载。DLC 到位时让原有挂载协调器补齐新增购买目标
  const priceMount = () => ({ target: dlc() || purchase()?.querySelector(".StoreSalePriceWidgetContainer") });
  const menuId = "st-store-pad-menu";
  const events = new AbortController();
  let menu, origin, back, dlcHeading;
  let cartView, menuVersion = 0, searchInput, pages;
  const matches = new WeakMap(), charts = new WeakMap();
  let adding = false;
  const languages = () => document.querySelector(".rightcol.game_meta_data .Sl0-0gWyXH4- details.G4Y5vnKnjss- table.q22iQ3zsDw4-");

  // 只读取 Steam 已挂载的商品，不把「查看全部」当成最后一项 DLC
  function dlcRows(node) {
    const rows = [];
    for (const link of node.querySelectorAll(":scope > a.ufo-chn6zRk-[href]")) {
      const match = /^\/app\/([1-9]\d*)(?:\/|$)/.exec(link.pathname);
      if (!match || link.origin !== location.origin || !Number.isSafeInteger(Number(match[1]))) continue;
      const heading = link.querySelector(".QKlzhnHROyA- > h1");
      if (!heading) continue;
      const original = heading.textContent.trim();
      if (original) rows.push({ appid: Number(match[1]), title: heading, original, link });
    }
    return rows;
  }

  function product(el) {
    delete el.dataset.stProduct;
    el.dispatchEvent(new Event("st-store-product"));
    const match = /^(sub|bundle):([1-9]\d*)$/.exec(el.dataset.stProduct);
    delete el.dataset.stProduct;
    if (!match || !Number.isSafeInteger(Number(match[2]))) return null;
    return { type: match[1], id: Number(match[2]) };
  }

  function products() {
    const root = purchase();
    if (!root) return [];
    const items = [];
    for (const el of root.querySelectorAll(card)) {
      const price = el.querySelector(".StoreSalePriceWidgetContainer");
      if (!price) continue;
      const item = product(el);
      if (item) items.push({ ...item, el, price });
    }
    return items;
  }

  function close() {
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    menuVersion++;
    cartView = null;
    pages = null;
    menu.dispatchEvent(new Event("st-store-close"));
    menu.replaceChildren();
    back = null;
  }

  /** 为现有商店弹窗接入原生返回和方向键。价格控件在闭合的 ShadowRoot 内，控件查找限定到本次窗口 */
  function bindForm(dialog, scope = dialog, scroll) {
    if (dialog.hasAttribute("data-st-pad-form")) return;
    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    dialog.dataset.stPadForm = "";
    dialog.dataset.ok = t("common.select");
    dialog.dataset.back = t("onboarding.back");
    dialog.addEventListener("close", () => {
      listeners.abort();
      delete dialog.dataset.stPadForm;
      delete dialog.dataset.ok;
      delete dialog.dataset.back;
    }, { once: true });
    const focused = () => scope === dialog ? dialog.getRootNode().activeElement : scope.activeElement;
    function handle(event) {
      if (event.defaultPrevented || !dialog.open || document.hidden || !dialog.matches(":modal")) return;
      const key = event.detail;
      if (key === 2) {
        if (dialog.dispatchEvent(new Event("cancel", { cancelable: true })) && dialog.open) dialog.close();
        return;
      }
      const active = focused();
      if (key === 1) {
        if (active && scope.contains(active) && active.matches("button:enabled,input:enabled,textarea:enabled,select:enabled,summary,a[href]"))
          active.click();
        return;
      }
      const delta = key === 9 || key === 11 ? -1 : 1;
      if (scroll && (key === 9 || key === 10)) {
        scroll.scrollBy({ top: delta * scroll.clientHeight * .8 });
        return;
      }
      if ((key === 11 || key === 12) && active?.matches("select:enabled")) {
        const option = active.options[active.selectedIndex + delta];
        if (option && !option.disabled) {
          option.selected = true;
          active.dispatchEvent(new Event("input", { bubbles: true }));
          active.dispatchEvent(new Event("change", { bubbles: true }));
        }
        return;
      }
      const fields = Array.from(scope.querySelectorAll("button:enabled,input:enabled,textarea:enabled,select:enabled,summary,a[href]"))
        .filter(el => el.getClientRects().length && !el.closest("[inert]"));
      if (!fields.length) return;
      const index = fields.indexOf(active);
      const next = fields[index < 0 ? 0 : (index + delta + fields.length) % fields.length];
      next.focus();
      next.scrollIntoView({ block: "nearest" });
    }
    dialog.addEventListener(api.gamepadAction, handle, options);
    const initial = focused();
    dialog.dispatchEvent(new Event("st-store-form", { bubbles: true, composed: true }));
    initial?.focus();
  }

  function show(heading, rows, parent, index = 0, paging) {
    menuVersion++;
    cartView = null;
    pages = paging;
    back = parent;
    const title = document.createElement("h2");
    title.textContent = heading;
    const buttons = rows.map(({ label: text, run, sub, detail, step, series }, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.key = "store-" + i;
      button.dataset.ok = t("common.select");
      if (step) button.dataset.step = "true";
      if (series) {
        menu.dataset.prev = label("prevRegion");
        menu.dataset.next = label("nextRegion");
      }
      button.textContent = text;
      if (detail) {
        const note = document.createElement("small");
        note.textContent = detail;
        button.append(note);
      }
      button.disabled = !run;
      const execute = () => {
        if (menu.hidden || !button.isConnected || button.disabled) return;
        if (!sub) close();
        run();
      };
      // 商店脚本派发的普通 click 不具有设置和翻译权限，原生手柄确认走当前文档独立通道
      button.onclick = event => { if (event.isTrusted) execute(); };
      button.addEventListener(api.gamepadAction, execute);
      if (step) {
        button.addEventListener("st-pad-action", event => {
          if (event.detail === 11 || event.detail === 12) step(event.detail === 11 ? -1 : 1);
          if (series && (event.detail === 5 || event.detail === 6)) series(event.detail === 5 ? -1 : 1);
        });
        button.addEventListener("keydown", event => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            step(event.key === "ArrowLeft" ? -1 : 1);
          }
        });
      }
      return button;
    });
    if (!rows.some(row => row.series)) {
      delete menu.dataset.prev;
      delete menu.dataset.next;
      if (pages?.prev) menu.dataset.prev = t("common.previousPage");
      if (pages?.next) menu.dataset.next = t("common.nextPage");
    }
    const first = buttons[index] && !buttons[index].disabled ? buttons[index] : buttons.find(button => !button.disabled);
    if (!first) return close();
    first.dataset.initial = "";
    menu.replaceChildren(title, ...buttons);
    menu.setAttribute("aria-label", heading);
    menu.hidden = false;
    menu.dispatchEvent(new Event("st-store-render"));
    first.scrollIntoView({ block: "nearest" });
  }

  function dlcOptions(node) {
    const cards = dlcRows(node);
    const rows = cards.map(({ link, title, original }) => ({
      label: title.dataset.stDlcName || original, detail: title.dataset.stDlcName ? original : link.querySelector(".game_lowest_price")?.textContent,
      run: () => link.click(),
    }));
    const paid = [];
    for (const { link, title, original } of cards) {
      const price = link.querySelector(".StoreSalePriceWidgetContainer");
      if (!price) continue;
      const item = product(link);
      if (item?.type === "sub") paid.push({ link, id: item.id, name: title.dataset.stDlcName || original, price: price.innerText });
    }
    if (paid.length) rows.unshift({ label: label("storeChoose"), sub: true,
      run: adding ? null : () => chooseDlc(node, paid) });
    const all = node.lastElementChild;
    if (all?.origin === location.origin && STConfig.matchers.storeDlcAppId(all.pathname) === Number(api.ctx.pageInfo().appId))
      rows.unshift({ label: label("storeAll"), run: () => all.click() });
    rows.unshift({ label: label("catalog"), sub: true, run: () => catalog(node) });
    return rows;
  }

  // 商店轮播只挂载首批 DLC。按本体索引分页，局部失败的项目保留 Steam 详情入口
  function catalog(node) {
    const vendor = STConfig.vendors.steamStore;
    const parent = Number(api.ctx.pageInfo().appId);
    const cache = new Map();
    const claimed = new Set();
    const heading = label("catalog");
    const leave = () => show(t("settings.feature.dlc-tools.name"), dlcOptions(node), home);
    const size = 8;
    let ids, offset = 0, hideOwned = false;
    const current = version => menuVersion === version && node === dlc() && Number(api.ctx.pageInfo()?.appId) === parent;
    async function details(id) {
      if (cache.has(id)) return cache.get(id);
      const data = await api.net.sendRequest({ method: "GET", parseJSON: true, retries: 0,
        url: vendor.appDetails(id, id === parent ? "basic" : "basic,fullgame",
          ({ zh_CN: "schinese", zh_TW: "tchinese", en: "english", ja: "japanese", ko: "koreana" })[STI18n.locale()]),
        service: "steam-store", messageType: "steam-product-options-appdetails", endpointKey: "appdetails-product-options" });
      const row = data[id];
      if (row?.success !== true || row.data.steam_appid !== id || typeof row.data.name !== "string" ||
          (id !== parent && (row.data.type !== "dlc" || Number(row.data.fullgame?.appid) !== parent || typeof row.data.is_free !== "boolean")))
        throw new Error(label("storeProduct"));
      cache.set(id, row.data);
      return row.data;
    }
    function ownership() {
      const owned = new Set(claimed);
      const mark = event => owned.add(event.detail);
      menu.addEventListener("st-store-owned-item", mark);
      const ready = !menu.dispatchEvent(new CustomEvent("st-store-owned", { cancelable: true, detail: [...ids, parent] }));
      menu.removeEventListener("st-store-owned-item", mark);
      return ready ? owned : null;
    }
    async function load(index = 0) {
      show(heading, [{ label: t("common.cancel"), sub: true, detail: t("common.loading"), run: leave }], leave);
      const version = menuVersion;
      try {
        if (!ids) {
          const info = await details(parent);
          if (!current(version)) return;
          if (!Array.isArray(info.dlc) || !info.dlc.every(id => Number.isSafeInteger(id) && id > 0 && id !== parent))
            throw new Error(label("storeProduct"));
          ids = [...new Set(info.dlc)];
        }
        const owned = ownership();
        if (!owned) hideOwned = false;
        const items = hideOwned ? ids.filter(id => !owned.has(id)) : ids;
        if (offset >= items.length) offset = 0;
        const subset = items.slice(offset, offset + size);
        const rows = [{ label: hideOwned ? label("includeOwned") : label("excludeOwned"), sub: true,
          detail: !owned ? label("ownedUnknown") : "", run: owned ? () => { hideOwned = !hideOwned; offset = 0; void load(); } : null }];
        const [translations, ...results] = await Promise.allSettled([
          api.features.dlcNames?.page(subset, () => current(version)), ...subset.map(details),
        ]);
        if (!current(version)) return;
        for (const [i, item] of results.entries()) {
          const id = subset[i];
          const url = vendor.app(id);
          const page = () => location.assign(url);
          if (item.status === "rejected") {
            rows.push({ label: "AppID " + id, detail: item.reason.message, run: page });
            continue;
          }
          const name = translations.value?.get(id) || item.value.name;
          const detail = [owned?.has(id) && label("owned"), item.value.is_free && label("free"),
            name !== item.value.name && item.value.name].filter(Boolean).join(" · ");
          if (!item.value.is_free || owned?.has(id)) rows.push({ label: name, detail, run: page });
          else rows.push({ label: name, detail, sub: true, run: () => check({ id, name, url, page }, () => load(i + 1)) });
        }
        if (translations.status === "rejected") rows.push({ label: t("store.titleCustomName.readRetry"), detail: translations.reason.message,
          sub: true, run: () => load(index) });
        const paging = {};
        if (offset) {
          paging.prev = () => { offset -= size; void load(1); };
          rows.push({ label: t("common.previousPage"), sub: true, run: paging.prev });
        }
        if (offset + size < items.length) {
          paging.next = () => { offset += size; void load(1); };
          rows.push({ label: t("common.nextPage"), sub: true, run: paging.next });
        }
        rows.push({ label: t("onboarding.back"), sub: true, run: leave });
        show(heading + "  ·  " + (items.length ? offset + 1 + "–" + (offset + subset.length) + " / " : "") + items.length,
          rows, leave, index, paging);
      } catch (error) {
        if (!current(version)) return;
        show(heading, [{ label: t("common.retry"), detail: error.message, sub: true, run: () => { cache.delete(parent); void load(); } }], leave);
      }
    }
    async function check(item, resume) {
      const { id, name, url, page } = item;
      const native = { label: label("steamPage"), run: page };
      show(name, [{ label: t("common.cancel"), detail: t("store_dlc_loadingFreeInfo"), sub: true, run: resume }], resume);
      const version = menuVersion;
      try {
        const appid = String(id);
        const subid = await api.features.dlc.fetchSubidFromDLCPage({ url, appid });
        if (!current(version)) return;
        if (!subid || !ownership()?.has(parent)) return show(name, [native], resume);
        show(name, [{ label: t("common.cancel"), sub: true, run: resume },
          { label: label("claim"), detail: name, sub: true, run: () => claim({ name, subid, appid }, resume) }, native], resume);
      } catch (error) {
        if (current(version)) show(name, [{ ...native, detail: error.message }], resume);
      }
    }
    async function claim(item, resume) {
      if (adding) return;
      const owned = ownership();
      if (dlc() !== node || !api.settings.on("store-enhancements") || !api.settings.on("dlc-tools") ||
          !owned?.has(parent) || owned.has(Number(item.appid))) return resume();
      adding = true;
      show(item.name, [{ label: t("onboarding.back"), detail: t("store_dlc_claimingFree"), run: close }], close);
      const version = menuVersion;
      try {
        const started = Date.now();
        let checking = false;
        const receipt = await api.features.dlcBridge.claimBatch([item], progress => {
          checking = progress.type === "checking";
          if (current(version) && progress.type === "checking") menu.querySelector("small").textContent = t("common.loading");
        });
        const status = api.features.dlc.claimReceipt(receipt, checking, started);
        if (receipt.results.some(entry => entry.status === "confirmed" || entry.status === "owned")) claimed.add(Number(item.appid));
        if (current(version)) show(item.name, [{ label: t("onboarding.back"), detail: status, sub: true, run: resume }], resume);
        else if (node.isConnected) void STFeedback.show(document.body, { message: item.name + " · " + status });
      } catch (error) {
        STLoggerFactory.reportError(error, { domain: "store", feature: "dlc-checkboxes", event: "dlc-free-claim-failed", message: "免费 DLC 领取失败", level: "error" });
        if (current(version)) show(item.name, [{ label: t("onboarding.back"), detail: error.message, sub: true, run: resume }], resume);
      } finally {
        adding = false;
      }
    }
    void load();
  }

  // 只展示已核对购买包的商品。免费和未发售项保留 Steam 详情入口，整库入口不参与选择
  function chooseDlc(node, items) {
    const selected = new Set();
    const heading = t("store_dlc_addSelectedToCart");
    const leave = () => show(t("settings.feature.dlc-tools.name"), dlcOptions(node), home);
    function pick(index = 0) {
      const rows = items.map((item, i) => ({
        label: (selected.has(item) ? "☑ " : "☐ ") + item.name, detail: item.price, sub: true,
        run() {
          if (!selected.delete(item)) selected.add(item);
          pick(i);
        },
      }));
      rows.push({ label: heading + " (" + selected.size + ")", sub: true, run: selected.size ? confirm : null });
      show(label("storeChoose"), rows, leave, index);
    }
    function confirm() {
      const cancel = () => pick(items.length);
      show(heading, [{ label: t("common.cancel"), sub: true, run: cancel },
        { label: t("common.confirm"), detail: Array.from(selected, item => item.name).join("\n"), run: submit }], cancel);
    }
    async function submit() {
      if (adding) return;
      const operationId = crypto.randomUUID();
      adding = true;
      try {
        if (!api.settings.on("store-enhancements") || !api.settings.on("dlc-tools") || node !== dlc() ||
            Array.from(selected).some(({ link, id }) => !node.contains(link) || product(link)?.id !== id))
          throw new Error(label("storeProduct"));
        await api.features.dlcBridge.addToCart(Array.from(selected, item => item.id), operationId);
        if (node.isConnected) void STFeedback.show(document.body, { message: label("storeCartSent") });
      } catch (error) {
        STLoggerFactory.reportError(error, { domain: "store", feature: "dlc-checkboxes",
          event: "dlc-cart-add-failed", message: "提交所选 DLC 失败", operationId, level: "error" });
        if (node.isConnected) void STFeedback.show(document.body, { message: error.message });
      } finally {
        adding = false;
      }
    }
    pick();
  }

  function suggestions(input, list) {
    if (!matches.has(input)) {
      const enter = event => {
        if (event.defaultPrevented || event.isComposing || event.repeat || event.detail?.is_repeat ||
            (event.type === "keydown" ? event.key !== "ArrowDown" : event.detail.button !== 10)) return;
        const current = matches.get(input);
        if (!input.hasAttribute("data-st-pad-matches") || !current.getClientRects().length || current.parentElement.dataset.keyword !== input.value.replace(/\s+/g, " ").trim()) return;
        searchInput = input;
        const consumed = !input.dispatchEvent(new Event("st-store-suggestions", { cancelable: true }));
        searchInput = null;
        if (consumed) {
          event.preventDefault();
          event.stopPropagation();
        }
      };
      input.addEventListener("keydown", enter, { capture: true, signal: events.signal });
      input.addEventListener("vgp_onbuttondown", enter, { capture: true, signal: events.signal });
    }
    input.dataset.stPadMatches = "";
    matches.set(input, list);
  }

  function searchRows(list) {
    return Array.from(list.querySelectorAll(".st-search-suggestion-item"))
      .filter(link => link.getClientRects().length)
      .map(link => ({ label: link.querySelector(".st-search-suggestion-title").textContent, run: () => link.click() }));
  }

  // 等原购物车保存完毕再读取复选框和金额，保留相同行的焦点
  function cartRows(index = 0) {
    const controls = [...document.querySelectorAll(".st_cart_select_bulk_btn[data-st-cart-bulk],.st_cart_select_check input[data-st-cart-key]")];
    const { amount, count } = api.features.cartSelect.selectionSummary();
    const view = { index, pending: false };
    const rows = controls.map((control, i) => ({
      label: control.tagName === "INPUT" ? (control.checked ? "☑ " : "☐ ") + control.getAttribute("aria-label") : control.textContent,
      sub: true, run: control.disabled ? null : () => {
        if (view.pending || control.disabled) return;
        if (!control.isConnected) return cartRows(i);
        view.index = i;
        view.pending = true;
        menu.querySelector("h2").textContent = t("common.loading");
        control.click();
      },
    }));
    show([t("settings.feature.cart-select.name"), count, amount].filter(Boolean).join(" · "), rows, () => home(), index);
    if (!menu.hidden) cartView = view;
  }
  function refreshCart() {
    if (cartView) cartRows(cartView.index);
  }

  function wishlistRows(rows) {
    const dom = api.wishlistDom;
    const row = dom.rowFromNode(origin);
    if (!row) return;
    const appid = dom.rowAppid(row);
    const steamTitle = dom.titleText(dom.titleNode(row));
    const current = () => row.isConnected && dom.rowAppid(row) === appid;
    const edit = tab => {
      if (current()) api.features.titleCustomName.openEditor({ appid, steamTitle, mode: "wishlist", trigger: origin }, tab);
    };
    if (api.settings.on("store-title-custom-name"))
      rows.push({ label: t("store.titleCustomName.customName"), detail: steamTitle, run: () => edit("base") });
    if (api.settings.on("game-notes")) rows.push({ label: t("store.titleCustomName.gameNote"), run: () => edit("note") });
    if (api.settings.on("wishlist-price-history")) rows.push({ label: label("zoom"), sub: true, run: async () => {
      const cancel = () => home();
      show(steamTitle, [{ label: t("common.cancel"), detail: t("common.loading"), run: cancel, sub: true }], cancel);
      const version = menuVersion;
      let result;
      try {
        result = await api.features.wishlistPriceHistory.chartForRow(row, () => version === menuVersion && current());
      } catch (error) {
        if (version !== menuVersion) return;
        STLoggerFactory.reportError(error, { domain: "store", feature: "wishlist-price-history",
          event: "wishlist-chart-failed", message: "读取大屏愿望单价格图表失败", level: "error" });
        show(steamTitle, [{ label: t("onboarding.back"), detail: error.message, run: cancel, sub: true }], cancel);
        return;
      }
      if (version !== menuVersion) return;
      if (!current()) return close();
      if (charts.has(result)) zoom(result, cancel);
      else show(steamTitle, [{ label: t("onboarding.back"), detail: result.textContent, run: cancel, sub: true }], cancel);
    } });
    if (!api.settings.on("price-history")) return;
    rows.push({ label: t("buff_trigger"), sub: true, run: async () => {
      const cancel = () => home();
      show(t("buff_trigger"), [{ label: t("common.cancel"), detail: t("common.loading"), run: cancel, sub: true }], cancel);
      const version = menuVersion;
      let open;
      try {
        open = await api.features.priceHistory.wishlistMonitor(appid, menu, () => version === menuVersion && current());
        if (version !== menuVersion) return;
        close();
        if (open) open();
      } catch (error) {
        if (!open && version !== menuVersion) return;
        STLoggerFactory.reportError(error, { domain: "store", feature: "price-history", event: "price-monitor-auth-failed", message: "愿望单价格监控打开失败", level: "error" });
        close();
        void STFeedback.show(document.body, { message: error.message });
      }
    } });
  }

  // 使用原图生成时的坐标和报价，移动日期只更改光标与读数，不触发价格查询
  function zoom(box, parent) {
    const groups = charts.get(box);
    let region = 0, index = groups[0].size - 1;
    const plot = box.querySelector("svg").cloneNode(true);
    const cursor = document.createElement("i");
    const draw = () => {
      const group = groups[region];
      const point = group.at(index);
      cursor.style.left = Math.max(0, Math.min(100, point.x)) + "%";
      menu.querySelector("small").textContent = point.text;
      for (const line of plot.querySelectorAll("[data-chart-series]")) {
        line.style.display = line.dataset.chartSeries === group.id ? "" : "none";
        line.classList.remove("is-hidden");
      }
    };
    const step = delta => { index = Math.max(0, Math.min(groups[region].size - 1, index + delta)); draw(); };
    const series = delta => {
      const time = groups[region].at(index).time;
      region = (region + delta + groups.length) % groups.length;
      let low = 0, high = groups[region].size;
      while (low < high) {
        const mid = Math.floor((low + high) / 2);
        if (groups[region].at(mid).time <= time) low = mid + 1;
        else high = mid;
      }
      index = Math.max(0, low - 1);
      draw();
    };
    show(label("storePrice"), [{ label: label("dates"), detail: " ", step, series: groups.length > 1 ? series : null,
      sub: true, run: parent }], parent);
    const frame = document.createElement("div");
    frame.className = "st-pad-chart";
    frame.append(plot, cursor);
    menu.querySelector("button").before(frame);
    draw();
  }

  function priceOptions() {
    const rows = [];
    const monitor = purchase()?.querySelector(".st-price-monitor-trigger");
    if (monitor) rows.push({ label: monitor.textContent, run: () => monitor.click() });
    const panel = api.features.dataDisplayPanel?.current();
    if (panel) {
      const box = panel.root.querySelector(".st-data-display-chart--multi");
      const resume = () => show(label("storePrice"), priceOptions(), home);
      if (box && charts.has(box)) rows.push({ label: label("zoom"), sub: true, run: () => zoom(box, resume) });
      const select = panel.root.querySelector("select.st-data-display-range__product-select:enabled");
      if (select) rows.push({ label: select.getAttribute("aria-label"), detail: select.selectedOptions[0].textContent,
        sub: true, run: () => show(select.getAttribute("aria-label"), Array.from(select.options, option => ({
          label: option.textContent, run: () => {
            if (!select.isConnected || select.disabled) return;
            option.selected = true;
            select.dispatchEvent(new Event("change", { bubbles: true }));
            panel.root.scrollIntoView({ block: "center" });
          },
        })), resume, select.selectedIndex) });
    }
    if (panel) rows.push({ label: panel.expand.textContent, run: () => {
      panel.expand.click();
      panel.root.scrollIntoView({ block: "center" });
    } });
    for (const { el } of products()) {
      const summary = el.querySelector("[data-st-price-history-target]");
      if (summary) rows.push({ label: el.querySelector("h1").innerText, detail: summary.innerText,
        run: () => el.focus() });
    }
    return rows;
  }

  async function quickSettings(index, item) {
    const heading = label("quickTitle"), leave = () => home(index);
    const exit = { label: t("onboarding.back"), sub: true, run: leave };
    show(heading, [{ ...exit, detail: t(item ? "steam.independentName.saving" : "common.loading") }], leave);
    const version = menuVersion;
    const operationId = crypto.randomUUID();
    try {
      if (item) await item.toggle(operationId);
      const options = await STGamepadSettings.read(api.settings);
      if (menu.hidden || menuVersion !== version) return;
      const rows = options.map(option => ({ label: option.title, detail: option.value, sub: true,
        run: () => quickSettings(index, option) }));
      show(heading, [...rows, exit], leave, options.findIndex(option => option.id === item?.id));
    } catch (error) {
      STLoggerFactory.reportError(error, { domain: "store", feature: "gamepad", event: "quick-settings-failed",
        message: "大屏商店快捷设置操作失败", operationId, level: "error" });
      if (!menu.hidden && version === menuVersion) show(heading, [{ ...exit, detail: error.message }], leave);
    }
  }

  function home(index) {
    const actions = globalThis.STSettingsFloatingRail?.gamepadActions() || [];
    const rows = [];
    const submenu = (heading, items) => {
      if (!items.length) return;
      const position = rows.length;
      rows.push({ label: heading + "  ›", sub: true, run: () => show(heading, items, () => home(position)) });
    };
    const translate = actions.find(item => item.translate);
    if (translate) rows.push({ ...translate, label: translate.run ? label("storeTranslate") : translate.label });
    const info = api.ctx.pageInfo();
    const enabled = api.settings.on("store-enhancements");
    if (enabled && info?.type === "app") {
      const el = title();
      const edit = tab => api.features.titleCustomName.openEditor({
        appid: Number(info.appId), steamTitle: el.firstChild.textContent, mode: "detail", trigger: origin,
      }, tab);
      if (el && api.settings.on("store-title-custom-name"))
        rows.push({ label: t("store.titleCustomName.customName"), run: () => edit("base") });
      if (el && api.settings.on("game-notes"))
        rows.push({ label: t("store.titleCustomName.gameNote"), run: () => edit("note") });
      const node = dlc();
      if (node && api.settings.on("dlc-tools")) submenu(t("settings.feature.dlc-tools.name"), dlcOptions(node));
      if (api.settings.on("price-history")) submenu(label("storePrice"), priceOptions());
    }
    if (enabled && api.settings.on("cart-select") && STPageContext.storePage() === "store-cart") {
      if (document.querySelector(".st_cart_select_check input[data-st-cart-key]"))
        rows.push({ label: t("settings.feature.cart-select.name") + "  ›", sub: true, run: () => cartRows() });
    }
    if (enabled && STPageContext.storePage() === "store-wishlist") wishlistRows(rows);
    if (enabled && api.settings.on("search-suggestions")) {
      const list = document.querySelector(".st-search-suggestion-list");
      if (list) submenu(t("settings.feature.search-suggestions.name"), searchRows(list));
    }
    const quickIndex = rows.length;
    if (enabled) rows.push({ label: label("quick") + "  ›", sub: true, run: () => quickSettings(quickIndex) });
    rows.push(...actions.filter(item => !item.translate));
    show("Steam Buff", rows, close, index);
  }

  function mount() {
    menu = document.createElement("section");
    menu.id = menuId;
    menu.hidden = true;
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-modal", "true");
    menu.dataset.back = t("onboarding.back");
    menu.addEventListener(api.gamepadAction, () => {
      origin = document.activeElement;
      if (searchInput) show(t("settings.feature.search-suggestions.name"), searchRows(matches.get(searchInput)), close);
      else home();
    });
    menu.addEventListener("st-pad-back", () => back());
    menu.addEventListener("st-pad-action", event => {
      if (event.detail === 5) pages?.prev?.();
      if (event.detail === 6) pages?.next?.();
    });
    menu.addEventListener("keydown", event => {
      const items = [...menu.querySelectorAll("button:enabled")];
      if (!["Escape", "ArrowUp", "ArrowDown", "Tab"].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") {
        if (!event.repeat) back();
        return;
      }
      const step = event.key === "ArrowUp" || event.shiftKey ? -1 : 1;
      items[(items.indexOf(event.target) + step + items.length) % items.length].focus();
    });
    document.body.append(menu);
    document.addEventListener("visibilitychange", () => { if (document.hidden) close(); }, { signal: events.signal });
    document.dispatchEvent(new Event("st-store-ready"));
  }

  function labelDlc() {
    const section = dlc()?.closest(".TiRXo4w03Vk-");
    const heading = section?.previousElementSibling;
    if (!heading) return;
    const match = /^DOWNLOADABLE CONTENT\s*(\(\d+\))$/i.exec(heading.textContent.trim());
    if (match) {
      dlcHeading = heading;
      heading.dataset.stDlcHeading = label("storeDlc") + " " + match[1];
    }
  }
  function clearDlc() {
    if (dlcHeading) delete dlcHeading.dataset.stDlcHeading;
    dlcHeading = null;
  }

  const style = document.createElement("style");
  style.textContent = `
    html.GamepadMode .icJTR-r-wDw- > div:has(> .FTwvzjX-DeA-) { flex-direction:column; align-items:stretch }
    html.GamepadMode .FTwvzjX-DeA- #st-title-custom-name { display:block; margin:0; font-size:.82em; line-height:1.25 }
    html.GamepadMode .FTwvzjX-DeA- #st-title-custom-name::before { font-size:inherit }
    html.GamepadMode .icJTR-r-wDw- #st-game-notes-detail:has(.st-game-notes-empty) { display:none }
    html.GamepadMode .icJTR-r-wDw- #st-game-notes-detail { margin:.18em 0; font-size:1em; overflow-wrap:anywhere }
    html.GamepadMode [data-st-dlc-heading] { font-size:0 }
    html.GamepadMode [data-st-dlc-heading]::after { content:attr(data-st-dlc-heading); font-size:clamp(14px,1vw,24px) }
    html.GamepadMode .B7-J1q1-GxM- .QKlzhnHROyA- > h1[data-st-dlc-name] { font-size:0; display:block }
    html.GamepadMode .B7-J1q1-GxM- .QKlzhnHROyA- > h1[data-st-dlc-name]::after {
      font-weight:600; font-size:clamp(14px,1.04vw,24px);
      line-height:1.24; margin:0; color:inherit; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden }
    html.GamepadMode .FneGtSBNXCI-:has([data-st-price-history-target]) { min-height:calc(20vw + 6em); height:auto }
    html.GamepadMode .FneGtSBNXCI- .game_lowest_price { font-size:.92em; line-height:1.28; white-space:normal; overflow-wrap:anywhere }
    html.GamepadMode .B7-J1q1-GxM- .game_lowest_price { margin-inline-end:auto!important; align-self:center }
    html.GamepadMode .st-store-detail-panel { width:100%; box-sizing:border-box }
    #st-store-pad-menu:not([hidden]) {
      position:fixed; inset:auto 3vw 3vh auto; z-index:2147483646; width:min(28em,90vw);
      max-height:82vh; overflow:auto; overscroll-behavior:contain; background:var(--st-dialog-surface);
      color:var(--st-color-text-primary); box-shadow:var(--st-dialog-shadow); font-size:clamp(16px,1.28vw,32px);
      padding:.65em; border-radius:var(--st-radius-sm); box-sizing:border-box; animation:st-store-enter var(--st-motion-entrance) }
    #st-store-pad-menu h2 { font:inherit; font-weight:700; margin:0; padding:.45em .65em .75em; color:inherit;
      position:sticky; top:-.65em; z-index:1; background:var(--st-dialog-surface) }
    #st-store-pad-menu:has(.st-pad-chart) { width:86vw; inset:0; margin:auto; height:fit-content }
    #st-store-pad-menu .st-pad-chart { position:relative; margin:1em; pointer-events:none }
    #st-store-pad-menu .st-pad-chart svg { width:100%; height:36vh }
    #st-store-pad-menu .st-pad-chart i { position:absolute; inset-block:0; width:2px; background:currentColor }
    #st-store-pad-menu:has(.st-pad-chart) small { white-space:normal; line-height:1.6 }
    #st-store-pad-menu button { display:block; border:0; background:transparent; width:100%; padding:.65em;
      text-align:start; color:inherit; font:inherit; cursor:pointer; overflow-wrap:anywhere }
    #st-store-pad-menu button:disabled { opacity:.6 }
    #st-store-pad-menu small { display:block; font-size:.82em; opacity:.85; margin-top:.3em; white-space:pre-line }
    #st-store-pad-menu button { scroll-margin-block:3em .5em }
    #st-store-pad-menu button:hover:enabled { background:var(--st-color-white-alpha-08) }
    #st-store-pad-menu button:focus:enabled { background:var(--st-color-text-primary); color:var(--st-dialog-surface); outline:none }
    @keyframes st-store-enter { from { opacity:0; transform:translateY(.5em) } }
    @media (prefers-reduced-motion:reduce) { #st-store-pad-menu:not([hidden]) {animation:none} }
  `;
  document.head.append(style);
  api.gamepad = Object.freeze({ title, purchase, products, dlc, dlcRows, bindForm, labelDlc, clearDlc, languages, priceMount, suggestions, refreshCart,
    quickOpen: () => !menu.hidden && menu.getAttribute("aria-label") === label("quickTitle"),
    chart: (box, groups) => { if (groups.length) charts.set(box, groups); },
    ids: type => products().filter(item => item.type === type).map(item => String(item.id)), close });
  api.ctx.waitReady(mount);
  window.addEventListener("pagehide", event => {
    if (event.persisted) return;
    events.abort();
    close();
    menu?.remove();
    style.remove();
  }, { signal: events.signal });
})();
