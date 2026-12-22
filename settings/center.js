(() => {
  "use strict";

  const root = globalThis;
  const api = root.STSettings;
  const storage = api.storage;
  const nav = root.STSettingsNavigation;
  const themes = root.STTheme.settings;
  const log = root.STLoggerFactory.createLogger("settings", "center");
  const t = (key, label, params) => root.STI18n.text(key, label, params);
  const host = document.getElementById("st-settings-root");
  const shadow = host.attachShadow({ mode: "open" });
  const requested = new URL(location.href).searchParams.get("category");
  let active = nav.location(requested);
  let unknownCategory = active === null;
  active ??= "general";
  let theme = themes.defaultId;
  let themeChange = 0;
  let savingTheme = false;
  let status = "loading";
  let bootError;
  let booting;
  let states = {};
  let configs = {};
  const featureKeys = api.catalog.featureItems().map(item => storage.key(item.id));
  const storageRevision = {};
  const pendingPanelReads = new Map();
  let pendingPaneRedraw = false;
  let membership = root.STSettingsMembership.empty();
  let chatEntry;

  const { esc, escAttr } = root.STSettingsHtml;
  const dialog = root.STSettingsDialogs.dialog;
  const deps = root.STSettingsMenuDependencies.create({
    catalog: api.catalog, getStates: () => states, getMembership: () => membership,
    getThirdPartyServices: () => configs.thirdPartyServices,
    esc, escAttr, tipIconUrl: root.STSettingsAssets.tipIcon, helpIconUrl: root.STSettingsAssets.helpIcon,
  });
  const panels = root.STSettingsPanelFactory.create({
    catalog: api.catalog, storage, deps, esc, escAttr, dialog,
    getConfig: name => configs[name],
    setConfig: (name, value) => { configs[name] = value; },
    savePrompt: root.STSettingsToast.savePrompt,
    fieldInput: root.STSettingsFields.fieldInput,
    refreshReviewFilter, refreshGameLinks,
    render: () => shell.render(shadow),
  });
  const manifest = chrome.runtime.getManifest();
  const shell = root.STSettingsMenuShell.create({
    api, storage, deps, panels, esc, escAttr, dialog,
    status: () => status, error: () => bootError, retry: () => { void start(true); },
    getTheme: () => theme, invalidCategory: () => unknownCategory,
    getActiveCat: () => active, setActiveCat(id) {
      active = id;
      panels.syncConfigs(configs);
      unknownCategory = false;
      const url = new URL(location.href);
      url.searchParams.set("category", id);
      url.searchParams.delete("cloudRequest");
      history.replaceState(null, "", url.href);
    },
    version: () => manifest.version,
    homepage: () => manifest.homepage_url,
    deviceName: () => "Steam Buff " + manifest.version,
    parseJson: root.STSettingsApiRequest.parseJson,
    timeText: value => value ? new Date(value).toLocaleString(root.STI18n.intlLocale(), { hour12: false }) : t("common.none", "暂无"),
    openChatThread(id, focusTarget) {
      syncChatEntry(true);
      chatEntry.openThread(id, focusTarget);
    },
  });

  function applyLocale() {
    document.documentElement.lang = root.STI18n.intlLocale();
    document.title = t("steamRootMenu.settingsCenter", "Steam Buff 设置中心");
  }

  function syncChatEntry(fromHistory = false) {
    const enabled = states.ai === true;
    if (!enabled && !fromHistory && !chatEntry?.isOpen()) {
      chatEntry?.dispose();
      chatEntry = undefined;
      return;
    }
    const nickname = states[root.STConfig.aiChatNickname.id];
    chatEntry ??= root.STAIChatLauncher.mount({
      doc: document, parent: document.body, variant: "settings", nickname,
      avatarSrc: chrome.runtime.getURL("images/ai/launcher.png"),
      recommendations: true, recommendationSurface: "settings-center",
      recommendationIconSrc: chrome.runtime.getURL("images/tabler/message-question.svg"),
      url: () => {
        const target = new URL(chrome.runtime.getURL("ai/chat.html?layout=web"));
        target.searchParams.set("parentOrigin", location.origin);
        return target.href;
      },
      reportSuggestionFailure(error) {
        showError(error, "settings-chat-recommendation-failed", t("ai_chat_suggestion_delivery_failed", "无法确认推荐问题是否送达，请查看聊天窗口。"));
      },
      reportThreadFailure(error) {
        showError(error, "settings-chat-thread-open-failed", t("settings.myData.readFailed", "读取记录失败"));
      },
      onClose: syncChatEntry,
    });
    chatEntry.setNickname(nickname);
    chatEntry.setLauncherVisible(enabled);
  }

  function applyTheme(id) {
    root.STTheme.settings.apply(document.documentElement, id);
    theme = id;
    for (const button of shadow.querySelectorAll("[data-theme-choice]")) {
      button.setAttribute("aria-pressed", String(button.dataset.themeChoice === id));
    }
  }

  function showError(error, event, message) {
    log.error(event, message, { error });
    void root.STSettingsDialogs.notice(shadow, { message: message + " " + error.message });
  }

  async function saveTheme(id) {
    if (savingTheme || id === theme) return;
    savingTheme = true;
    try {
      if (!Object.hasOwn(themes.choices, id)) throw new TypeError("无效的设置页主题 " + id);
      await chrome.storage.local.set({ [themes.key]: id });
      applyTheme(id);
    } catch (error) {
      showError(error, "theme-save-failed", t("settings.theme.saveFailed", "无法保存主题。"));
    } finally {
      savingTheme = false;
    }
  }

  async function readPanel(read, event, message) {
    try {
      return await read();
    } catch (error) {
      log.error(event, message, { error });
      return { unavailable: true, error: error.message };
    }
  }

  async function loadSettings(aiError) {
    const [flags, rights, translate, reviewFilter, searchSuggestion, ai, thirdPartyServices, storePriceChart, gameLinks] = await Promise.all([
      storage.getAll({ strict: true }),
      storage.getMembership({ strict: true }),
      storage.getTranslate(),
      readPanel(() => storage.getReviewFilter(), "review-filter-load-failed", "评论过滤规则读取失败"),
      storage.getSearchSuggestions(),
      readPanel(() => { if (aiError) throw aiError; return storage.getAi(); }, "ai-config-load-failed", "AI 服务配置读取失败"),
      storage.getThirdPartyServices({ strict: true }),
      storage.getStorePriceChart({ strict: true }),
      readPanel(() => storage.getGameLinks(), "game-links-config-load-failed", "相关链接设置读取失败"),
    ]);
    states = flags;
    membership = rights;
    configs = { translate, reviewFilter, searchSuggestion, ai, thirdPartyServices, storePriceChart, gameLinks };
    panels.syncConfigs(configs);
  }

  async function initialize(retry) {
    if (retry) await root.STI18n.retry();
    else await root.STI18n.ready();
    applyLocale();
    const revision = themeChange;
    const saved = await chrome.storage.local.get(themes.key);
    if (revision === themeChange) applyTheme(saved[themes.key] ?? themes.defaultId);

    let initialized = true;
    let aiError;
    try {
      initialized = await storage.waitForAiSettings({ retry });
    } catch (error) {
      // 旧 AI 连接无效时由 AI 面板显示失败。工作流错误由自动化的现有恢复流程处理
      if (error.code === "AI_V222_INVALID_CONNECTION") aiError = error;
      else if (error.code !== "WORKFLOW_CONFIG_INVALID") throw error;
    }
    if (initialized === false) {
      status = "setup";
      shell.render(shadow);
      return;
    }
    await loadSettings(aiError);
    await root.STSettingsPages.load(shell.pageCtx(shadow));
    status = "";
    shell.render(shadow);
    syncChatEntry();
    shell.callPageOpen(shadow);
    events.refreshSearch();
    void root.STSettingsCloudUi.notifyOpen(shadow);
    log.info("settings-center-opened", "独立设置页已打开", { category: active });
  }

  function start(retry = false) {
    if (booting) return booting;
    status = "loading";
    shell.render(shadow);
    booting = initialize(retry).catch(error => {
      bootError = error;
      status = "error";
      log.error("settings-center-open-failed", "独立设置页加载失败", { category: active, error });
      shell.render(shadow);
    }).finally(() => { booting = null; });
    return booting;
  }

  async function refreshConfig(name, read, apply) {
    const revision = storageRevision[name] = (storageRevision[name] || 0) + 1;
    try {
      const next = await read();
      if (revision === storageRevision[name] && host.isConnected) apply(next);
    } catch (error) {
      if (revision === storageRevision[name]) {
        showError(error, "settings-center-refresh-failed", t("settings.center.refreshFailed", "无法读取更新后的设置。"));
      }
    }
  }

  function refreshReviewFilter() {
    return refreshConfig("reviewFilter", storage.getReviewFilter, next => {
      if (active === "review-filter" && !configs.reviewFilter.unavailable) panels.review().receiveConfig(shadow, next);
      else {
        const wasUnavailable = configs.reviewFilter.unavailable;
        panels.setConfig("reviewFilter", next);
        if (active === "review-filter" && wasUnavailable) shell.render(shadow);
      }
    });
  }

  function refreshGameLinks() {
    return refreshConfig("gameLinks", storage.getGameLinks, next => {
      if (active === "game-info" && !configs.gameLinks.unavailable) panels.gameLinks().receiveConfig(shadow, next);
      else {
        const wasUnavailable = configs.gameLinks.unavailable;
        panels.setConfig("gameLinks", next);
        if (active === "game-info" && wasUnavailable && !shell.hasDraft(shadow)) shell.render(shadow);
      }
    });
  }

  function refreshExternalPanels(changes) {
    const keys = Object.keys(changes);
    const match = prefix => keys.some(key => key.startsWith(prefix));
    const editedAi = root.STAI.SETTINGS_KEYS.some(key => Object.hasOwn(changes, key));
    const panelsToRead = [
      [match(storage.SEARCH_SUGGESTION_PREFIX), "searchSuggestion", ["custom-names"], storage.getSearchSuggestions],
      [match(storage.TRANS_PREFIX), "translate", ["translate"], storage.getTranslate],
      [editedAi, "ai", ["ai-services", "translate", "custom-names"], storage.getAi],
      [match(storage.THIRD_PARTY_SERVICES_PREFIX), "thirdPartyServices",
        ["third-party-services", "prices"], () => storage.getThirdPartyServices({ strict: true })],
      [Object.hasOwn(changes, storage.STORE_PRICE_CHART_KEY), "storePriceChart",
        ["prices"], () => storage.getStorePriceChart({ strict: true })],
    ].filter(([edited]) => edited);
    const workflow = changes[root.STConfig.automationConfigKey]?.newValue;
    const oldWorkflow = changes[root.STConfig.automationConfigKey]?.oldValue;
    const bindingsChanged = workflow && ["translate", "custom-names", "ai-services"].includes(active) &&
      (JSON.stringify(workflow.bindings) !== JSON.stringify(oldWorkflow?.bindings) ||
       JSON.stringify(workflow.prompts) !== JSON.stringify(oldWorkflow?.prompts));
    // 当前表单提交成功后自行回显，存储事件先于保存回执到达，重绘会丢失焦点和保存状态
    const searchChanged = Object.hasOwn(changes, root.STConfig.aiSearchKey) && active === "ai-services" &&
      !shadow.querySelector("[data-ai-search-form][data-saving]");
    for (const [, name, categories, read] of panelsToRead) pendingPanelReads.set(name, { categories, read });
    pendingPaneRedraw ||= Boolean(bindingsChanged || searchChanged);
    if (!pendingPanelReads.size && !pendingPaneRedraw) return;
    const reads = [...pendingPanelReads];
    void refreshConfig("external-panels", async () => {
      await root.STSettingsFields.waitForAutoApply(shadow);
      return Promise.all(reads.map(async ([name, { categories, read }]) => [name, categories, await read()]));
    }, next => {
      let redraw = pendingPaneRedraw;
      pendingPaneRedraw = false;
      pendingPanelReads.clear();
      const hasDraft = shell.hasDraft(shadow);
      for (const [name, categories, value] of next) {
        if (JSON.stringify(configs[name]) === JSON.stringify(value)) continue;
        const visible = categories.includes(active);
        if (visible && hasDraft) configs[name] = value;
        else panels.setConfig(name, value);
        redraw ||= visible;
      }
      if (redraw && !hasDraft) {
        const focus = shadow.activeElement?.id;
        shell.render(shadow);
        if (focus) shadow.getElementById(focus)?.focus({ preventScroll: true });
      }
    });
  }

  function changeSettings(changes, area) {
    if (area !== "local") return;
    if (Object.hasOwn(changes, themes.key)) {
      themeChange++;
      try {
        applyTheme(changes[themes.key].newValue ?? themes.defaultId);
      } catch (error) {
        showError(error, "theme-change-failed", t("settings.theme.readFailed", "无法应用已保存的主题。"));
      }
    }
    if (status === "setup" && changes[storage.SETUP_KEY]?.newValue) void start();
    if (status) return;
    const account = root.STConfig.account;
    if (changes[account.stateKey] || changes[account.versionKey]
        || changes[storage.AUTH_KEY] || (active === "account" && changes[root.STSettingsMembership.KEY])) {
      root.STSettingsPages.get("account").changed(shadow, shell.pageCtx(shadow), changes, active);
    }
    if (featureKeys.some(key => Object.hasOwn(changes, key))) {
      void refreshConfig("features", () => storage.getAll({ strict: true }), next => {
        events.syncSavedFeatures(next);
        syncChatEntry();
      });
    }
    if (Object.keys(changes).some(key => key.startsWith(storage.REVIEW_FILTER_PREFIX))) void refreshReviewFilter();
    if (Object.hasOwn(changes, storage.GAME_LINKS_KEY)) void refreshGameLinks();
    if (active === "general" && Object.hasOwn(changes, root.STConfig.updates.settingKey)) void shell.refreshUpdateCheck(shadow);
    refreshExternalPanels(changes);
  }

  root.STDomUtils.setTrustedHTML(shadow, root.STDomUtils.trustedHTML(shell.template(), "settings-center-shell-template"));
  host.replaceChildren();
  const events = root.STSettingsMenuEvents.bind({
    api, shadow, shell, deps, panels, setupPending: () => Boolean(status), saveTheme,
    getStates: () => states, setState: (id, value) => {
      states[id] = value;
      if (id === "ai" || id === root.STConfig.aiChatNickname.id) syncChatEntry();
    },
  });
  root.STSettingsCloudUi.bind(shadow);
  const probe = root.STMessageBus.listen("SETTINGS_CENTER_PROBE", (_message, sender, respond) => {
    if (sender.id === chrome.runtime.id) respond({ ready: true });
  }, { owner: "settings:center" });

  async function registerPage() {
    try {
      const reply = await root.STMessageBus.request({ type: "SETTINGS_CENTER_READY" });
      if (reply?.success !== true) throw new Error(reply?.error || "后台未确认设置页已就绪");
    } catch (error) {
      showError(error, "settings-center-registration-failed", t("settings.center.cloudRegistrationFailed", "无法向后台登记设置页。"));
    }
  }

  root.addEventListener("pageshow", event => { if (event.persisted) void registerPage(); });
  const membershipSubscription = root.STSettingsMembership.watch({ storage, onChange(next) {
    membership = next;
    if (status) return;
    for (const item of api.catalog.featureItems()) {
      if (!item.member && !item.memberFeature && !item.options?.some(option => option.member || option.memberFeature)) continue;
      deps.updateFeature(shadow, item.id);
      deps.dependentIds(item.id).forEach(id => deps.updateFeature(shadow, id));
    }
  } });
  chrome.storage.onChanged.addListener(changeSettings);
  root.addEventListener(root.STI18n.CHANGE_EVENT, applyLocale);
  root.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    chatEntry?.dispose();
    chrome.storage.onChanged.removeListener(changeSettings);
    root.removeEventListener(root.STI18n.CHANGE_EVENT, applyLocale);
    membershipSubscription?.dispose();
    probe.dispose();
    events.dispose();
    shell.callPanelClose();
    root.STSettingsPages.get("account").dispose();
    root.STSettingsPages.get("about").dispose();
    root.STSettingsDialogs.cancel();
    root.STSettingsCloudUi.dispose(shadow);
  });
  void registerPage();
  void start();
})();
