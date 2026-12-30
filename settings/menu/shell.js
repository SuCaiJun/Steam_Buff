/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|分类渲染与页面外壳
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  function fallback(value, name) {
    if (typeof value === "function") {
      return value;
    }
    return root.STSettingsHtml?.[name] || ((text) => String(text ?? ""));
  }

  function noop() {}

  function create(options = {}) {
    const api = options.api || root.STSettings || {};
    const storage = options.storage || api.storage || {};
    const deps = options.deps || {};
    const panels = options.panels || {};
    const getActiveCat = typeof options.getActiveCat === "function" ? options.getActiveCat : () => "general";
    const setActiveCat = typeof options.setActiveCat === "function" ? options.setActiveCat : noop;
    const getStates = typeof options.getStates === "function" ? options.getStates : () => ({});
    const esc = fallback(options.esc, "esc");
    const escAttr = fallback(options.escAttr, "escAttr");
    const dialog = typeof options.dialog === "function" ? options.dialog : () => Promise.resolve("");
    const navigation = root.STSettingsNavigation;
    const categories = navigation.categories(api.catalog);
    const ctxCache = new WeakMap();
    let automationReady;
    let cloudReady;
    let pageReady;
    const log = root.STLoggerFactory?.createLogger?.("settings", "menu-shell") || {
      warn() {},
    };

    function tr(key, fallback, params) {
      return root.STI18n.text(key, fallback, params);
    }

    function catName(cat) {
      const key = cat?.nameKey || (cat?.kind === "page" && cat?.id ? `settings.page.${cat.id}.name` : "");
      return tr(key, cat?.name || "");
    }

    function pageApi() {
      return root.STSettingsPages;
    }

    function allCategories() {
      return categories;
    }

    function pageById(id) {
      return pageApi()?.get?.(id) || null;
    }

    function pageStyles() {
      return pageApi()?.styles?.() || "";
    }

    function settingsCss() {
      return root.STSettingsStyles?.css?.(pageStyles()) || pageStyles();
    }

    function refreshCat(shadow, id) {
      if (shadow && getActiveCat() === id && !hasDraft(shadow)) {
        render(shadow);
      }
    }

    function pageCtx(shadow) {
      if (shadow && ctxCache.has(shadow)) {
        return ctxCache.get(shadow);
      }
      const ctx = {
        storage,
        esc,
        parseJson: options.parseJson || (() => ({})),
        version: options.version || (() => ""),
        homepage: options.homepage || (() => ""),
        deviceName: options.deviceName || (() => "Steam Buff"),
        timeText: options.timeText || (() => tr("common.none", "暂无")),
        openChatThread: options.openChatThread,
        dialog,
        refresh: (id) => refreshCat(shadow, id),
      };
      if (shadow) {
        ctxCache.set(shadow, ctx);
      }
      return ctx;
    }

    function hookMeta(meta, startedAt, error) {
      return {
        pageId: String(meta.pageId || ""),
        hook: String(meta.hook || ""),
        activeCat: getActiveCat(),
        error,
        durationMs: Date.now() - startedAt,
      };
    }

    function callPageOpen(shadow, id = getActiveCat()) {
      const page = pageById(id);
      if (!page?.onOpen) return;
      const content = shadow.querySelector(".content-swap");
      const ctx = pageCtx(shadow);
      const startedAt = Date.now();
      pageReady = { id, promise: (async () => {
        try {
          await page.onOpen(shadow, ctx);
        } catch (error) {
          log.error("settings-page-open-failed", "设置页面打开失败", hookMeta({ pageId: id, hook: "onOpen" }, startedAt, error));
          if (content?.isConnected) {
            const status = document.createElement("p");
            status.setAttribute("role", "alert");
            status.textContent = error.message;
            content.prepend(status);
          }
        }
      })() };
    }

    let thirdPartyVisible = false;
    let disposeMyData, disposeBenefits;

    function callPanelClose() {
      disposeBenefits?.();
      disposeBenefits = undefined;
      disposeMyData?.();
      disposeMyData = undefined;
      if (thirdPartyVisible) panels.thirdPartyServices().unmountSteamForm();
      thirdPartyVisible = false;
    }

    function navHtml() {
      const active = getActiveCat();
      return navigation.groups.map(group => `
        <div class="nav-group">
          <h2 class="nav-group-title">${esc(tr("settings.nav.group." + group.key, group.name))}</h2>
          ${group.ids.map(id => {
            const cat = categories.find(entry => entry.id === id);
            const icon = root.chrome.runtime.getURL("images/tabler/" + cat.icon + ".svg");
            return `<button type="button" class="nav-item${id === active ? " active" : ""}" data-cat="${escAttr(id)}"${id === active ? ' aria-current="page"' : ""}>
              <span class="nav-icon" style="--nav-icon:url('${escAttr(icon)}')" aria-hidden="true"></span>
              <span>${esc(catName(cat))}</span>
            </button>`;
          }).join("")}
        </div>`
      ).join("");
    }

    function itemPanelHtml(cat, item) {
      if (item?.aiTasks) {
        return root.STWorkflowView.taskBindingsHtml(item.aiTasks);
      }
      if (item?.panel === "game-links") {
        return panels.gameLinks().html();
      }
      if (item?.panel === "search-suggestion") {
        return panels.searchSuggestion().html(cat);
      }
      if (item?.panel === "store-price-chart") {
        return panels.storePriceChart().html(cat);
      }
      return "";
    }

    function blockHtml(cat, block) {
      const items = block.items.map(item => `${deps.itemHtml(cat, item)}${itemPanelHtml(cat, item)}`).join("");
      const title = block.title ? `<h3 class="section-header title">${esc(tr("settings.nav.block." + block.key, block.title))}</h3>` : "";
      return `<section class="section-card settings-feature-block" data-settings-block="${escAttr(block.key)}">${title}${items}</section>`;
    }

    function categoryBodyHtml(cat, page) {
      const block = (item) => blockHtml(cat, item);
      if (cat.id === "general") {
        return themeHtml() + uiLocaleHtml() + updateCheckHtml() + cat.blocks.map(block).join("")
          + pageById("account").versionHtml(esc);
      }
      if (cat.id === "sync-backup") return root.STSettingsCloudUi.htmlSync() + page.html(pageCtx(null));
      if (page) return page.html(pageCtx(null));
      switch (cat.kind) {
        case "translate": {
          const module = cat.items.find(item => item.id === "translate");
          const news = cat.items.find(item => item.id === "steam-news-translate");
          return panels.translate().html({ ...cat, items: [module] }, deps.itemHtml(cat, news)) + block(cat.blocks[1]);
        }
        case "review-filter":
          return panels.review().html(cat);
        case "ai-services":
          return panels.ai().html() + panels.ai().searchHtml() + panels.ai().chatHtml();
        case "third-party-services":
          return panels.thirdPartyServices().html(cat);
        default:
          return cat.blocks.map(block).join("");
      }
    }

    function contentHtml() {
      const cat = categories.find((item) => item.id === getActiveCat());
      if (!cat) throw new Error("未知设置分类 " + getActiveCat());
      const page = pageById(cat.id);
      const header = page?.hideHeader ? "" : `<h1 class="page-title" tabindex="-1">${esc(catName(cat))}${deps.helpLinkHtml(cat, "category")}</h1>`;
      const invalid = options.invalidCategory?.()
        ? `<p class="center-warning" role="status">${esc(tr("settings.center.unknownCategory", "找不到请求的分类，已打开常规设置。"))}</p>`
        : "";
      return `<div class="content-swap" data-active="${escAttr(cat.id)}">${header}${invalid}${categoryBodyHtml(cat, page)}</div>`;
    }

    function themeHtml() {
      const themes = root.STTheme.settings;
      const current = options.getTheme();
      const buttons = Object.entries(themes.choices).map(([id, choice]) => `
        <button class="theme-choice" type="button" data-theme-choice="${escAttr(id)}" aria-pressed="${id === current}">${esc(tr(choice.labelKey, choice.name))}</button>
      `).join("");
      return `<section class="settings-card section-card">
        <h2 class="section-header title">${esc(tr("settings.nav.block.appearance", "外观"))}</h2>
        <div class="settings-row form-row">
          <span class="settings-label label" id="settings-theme-label">${esc(tr("settings.theme.label", "主题"))}</span>
          <div class="theme-options" role="group" aria-labelledby="settings-theme-label">${buttons}</div>
        </div>
      </section>`;
    }

    function uiLocaleHtml() {
      const i18n = root.STI18n;
      const locale = i18n.locale();
      const options = i18n.locales().map((item) => `
        <option value="${escAttr(item.value || item.id)}" ${String(item.value || item.id) === String(locale) ? "selected" : ""}>${esc(item.label)}</option>
      `).join("");
      return `
        <section class="settings-card section-card ui-locale-card">
          <div class="section-header">
            <div class="dot"></div>
            <div class="title">${esc(tr("settings.uiLocale.title", "界面语言"))}</div>
          </div>
          <div class="settings-grid">
            <div class="settings-row form-row">
              <span class="settings-label label">${esc(tr("settings.uiLocale.label", "显示语言"))}</span>
              <span class="settings-value control">
                <select class="settings-control" data-ui-locale aria-label="${escAttr(tr("settings.uiLocale.label", "显示语言"))}">
                  ${options}
                </select>
              </span>
            </div>
          </div>
        </section>
      `;
    }

    function updateCheckHtml() {
      const options = root.STConfig.updates.intervals.map(hours => `<option value="${hours}">${esc(hours ? tr("settings.updateCheck.hours", "$hours$小时", { hours }) : tr("settings.updateCheck.off", "不检查"))}</option>`).join("");
      return `<section class="settings-card section-card update-check-card">
        <div class="section-header"><div class="dot"></div><div class="title">${esc(tr("settings.updateCheck.title", "扩展更新"))}</div></div>
        <div class="settings-grid"><div class="settings-row form-row">
          <label class="settings-label label" for="st-update-check-hours">${esc(tr("settings.updateCheck.frequency", "检查更新频率"))}</label>
          <span class="settings-value control"><select id="st-update-check-hours" class="settings-control" data-update-hours aria-describedby="st-update-check-note" disabled>
            <option value="" selected disabled>${esc(tr("settings.updateCheck.loading", "正在读取设置…"))}</option>${options}
          </select></span>
        </div></div>
        <div id="st-update-check-note" class="settings-card-note" role="status" hidden></div>
      </section>`;
    }

    async function refreshUpdateCheck(shadow) {
      const control = shadow.querySelector("[data-update-hours]");
      if (!control) return;
      try {
        const value = await storage.getUpdateCheck();
        if (!control.isConnected) return;
        control.value = String(value.hours); control.disabled = false;
      } catch (error) {
        log.warn("update-check-setting-read-failed", "读取检查更新频率失败", { error });
        if (control.isConnected) {
          const note = shadow.querySelector("#st-update-check-note");
          note.hidden = false;
          note.textContent = error.message || tr("settings.updateCheck.readFailed", "设置读取失败，请重新打开设置重试。");
        }
      }
    }

    function setTrustedTemplate(element, html, reason) {
      const dom = root.STDomUtils;
      dom.setTrustedHTML(element, dom.trustedHTML(html, reason));
    }

    function afterRender(shadow) {
      const active = getActiveCat();
      if (root.STSettingsMyData.has(active)) disposeMyData = root.STSettingsMyData.mount(shadow, active, pageCtx(shadow));
      if (active === "automation") automationReady = root.STWorkflowView.mount(shadow, pageCtx(shadow));
      if (active === "custom-names" || active === "translate") {
        void root.STWorkflowView.mountTaskBindings(shadow, pageCtx(shadow));
      }
      if (active === "custom-names") panels.searchSuggestion().bind(shadow);
      if (active === "translate") void panels.translate().loadBindings(shadow);
      if (active === "ai-services") {
        panels.ai().bindPreferences(shadow);
        void panels.ai().loadSearchForm(shadow);
        void panels.ai().loadChatForm(shadow);
      }
      if (active === "third-party-services") {
        thirdPartyVisible = true;
        panels.thirdPartyServices().bind(shadow);
      }
      if (active === "general") void refreshUpdateCheck(shadow);
      if (active === "about") pageById(active).renderDonors(shadow);
      if (active === "review-filter") panels.review().renderDynamicLists(shadow);
      if (active === "sync-backup") cloudReady = root.STSettingsCloudUi.refresh(shadow);
    }

    function hasDraft(shadow) {
      const body = shadow.querySelector(".body");
      return Boolean(shadow.querySelector(".settings-dialog-layer") || (body && root.STSettingsFields.hasEdits(body))
        || (thirdPartyVisible && panels.thirdPartyServices().hasSteamFormDraft()));
    }

    let renderedLocale;
    function refreshLocale(shadow) {
      if (renderedLocale === root.STI18n.locale()) return;
      if (hasDraft(shadow)) {
        // 保留正在填写的表单；主内容在下一次正常渲染时使用新语言。
        syncChromeText(shadow);
        renderNav(shadow);
        renderedLocale = root.STI18n.locale();
        return;
      }
      render(shadow);
    }

    function render(shadow) {
      syncChromeText(shadow);
      renderNav(shadow);
      const body = shadow.querySelector(".body");
      renderedLocale = root.STI18n.locale();
      callPanelClose();
      const pending = options.status();
      const side = shadow.querySelector(".side");
      side.hidden = pending === "setup" || pending === "error";
      side.inert = Boolean(pending);
      shadow.querySelector("[data-settings-dialog-host]").setAttribute("aria-busy", String(pending === "loading"));
      if (pending) {
        renderState(body, pending);
        return;
      }
      const mountBenefits = getActiveCat() === "account" ? pageById("account").prepare(body, esc) : null;
      setTrustedTemplate(body, contentHtml(), "settings-center-content-template");
      disposeBenefits = mountBenefits?.();
      afterRender(shadow);
    }

    function renderState(body, status) {
      const title = document.createElement("h1");
      title.className = "page-title";
      if (status === "loading") {
        title.setAttribute("role", "status");
        title.textContent = tr("settings.center.loading", "正在读取设置…");
        body.replaceChildren(title);
        return;
      }
      if (status === "setup") {
        const setup = document.createElement("section");
        setup.className = "setup-pending";
        const logo = document.createElement("img");
        logo.src = root.STSettingsAssets.appIcon();
        logo.alt = "";
        title.textContent = tr("setup.pending", "欢迎使用 Steam Buff");
        const hint = document.createElement("p");
        hint.textContent = tr("setup.hint", "完成首次设置后，即可进入设置中心。");
        const link = document.createElement("a");
        link.href = root.STConfig.urls.onboardingPage(1);
        link.target = "_blank";
        link.rel = "noopener";
        link.className = "btn btn-blue";
        link.textContent = tr("setup.open", "打开安装引导");
        const onboarding = root.STConfig.pages.onboarding;
        const skip = document.createElement("a");
        skip.href = chrome.runtime.getURL(onboarding.path + onboarding.localQuery(1));
        skip.target = "_blank";
        skip.rel = "noopener";
        skip.className = "setup-skip";
        skip.textContent = tr("setup.skipTutorial", "跳过教程");
        setup.append(logo, title, hint, link, skip);
        body.replaceChildren(setup);
        return;
      }
      title.setAttribute("role", "alert");
      title.textContent = tr("settings.center.readFailed", "设置中心加载失败，请重试。");
      const detail = document.createElement("p");
      detail.textContent = options.error()?.message || "";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "btn btn-blue";
      retry.textContent = tr("common.retry", "重试");
      retry.addEventListener("click", options.retry, { once: true });
      body.replaceChildren(title, detail, retry);
    }

    function syncChromeText(shadow) {
      const title = tr("settings.shell.settingsButton", "设置");
      shadow.querySelector(".center-title").textContent = title;
      shadow.querySelector(".center-back").textContent = tr("settings.center.back", "返回设置");
      shadow.querySelector(".nav").setAttribute("aria-label", tr("settings.shell.navLabel", "设置分类"));
    }

    function renderNav(shadow) {
      const nav = shadow.querySelector(".nav");
      const focused = shadow.activeElement?.closest(".nav-item")?.dataset.cat;
      setTrustedTemplate(nav, navHtml(), "settings-center-nav-template");
      if (focused) nav.querySelector(`[data-cat="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
    }

    function template() {
      return `
        <style>${settingsCss()}</style>
        <div class="settings-workspace" data-settings-dialog-host data-view="content">
          <aside class="side">
            <div class="side-header">
              <div class="center-title"></div>
              ${root.STSettingsMenuSearch.html()}
            </div>
            <nav class="nav"></nav>
          </aside>
          <div class="center-main">
            <button class="center-back" type="button"></button>
            <main class="body" id="settings-content"></main>
          </div>
        </div>`;
    }

    return Object.freeze({
      allCategories,
      refreshUpdateCheck,
      refreshLocale,
      pageCtx,
      pageById,
      callPageOpen,
      callPanelClose,
      navHtml,
      contentHtml,
      render,
      syncChromeText,
      settingsCss,
      template,
      getActiveCat,
      setActiveCat,
      hasDraft,
      refreshUpdateCheck,
      searchEntries: () => root.STSettingsSearchIndex.collect(allCategories(), catName),
      searchReady(entry) {
        if (entry.cloud) return cloudReady;
        if (entry.tab) return automationReady;
        if (entry.category === "about" && pageReady?.id === "about") return pageReady.promise;
      },
    });
  }

  const api = Object.freeze({ create });
  root.STSettingsMenuShell = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
