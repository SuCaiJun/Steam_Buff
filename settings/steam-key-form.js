/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 扩展域内嵌 Steam 密钥设置表单
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，允许二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";

  const requestedParent = new URLSearchParams(location.hash.slice(1)).get("parent");
  if (window.parent === window || window.parent !== window.top || !URL.canParse(requestedParent)) return;
  const parentUrl = new URL(requestedParent);
  const extensionOrigin = "chrome-extension://" + chrome.runtime.id;
  const actualParent = location.ancestorOrigins?.[0];
  if (parentUrl.protocol !== "chrome-extension:" || parentUrl.hostname !== chrome.runtime.id ||
      (actualParent && actualParent !== extensionOrigin) ||
      window.parent.location.pathname !== "/settings/center.html") return;

  const log = STLoggerFactory.createLogger("settings", "steam-key-form");
  const text = (key, fallback, params) => STI18n.text(key, fallback, params);
  const storage = STSettings.storage;

  // 布局和编辑状态可跨文档通知，密钥操作在扩展文档内执行。
  function post(action, details = {}) {
    window.parent.postMessage({ type: "steam-buff-steam-key-form", action, ...details }, extensionOrigin);
  }

  function steamTestMessage(reply) {
    if (reply?.success === true) return text("settings.thirdParty.steamTestSucceeded", "Steam Web API Key 验证通过。");
    switch (reply?.errorCode) {
      case "STEAM_API_KEY_REQUIRED":
        return text("settings.thirdParty.steamKeyRequired", "请先填写 Steam Web API Key。");
      case "STEAM_API_KEY_INVALID":
        return text("settings.thirdParty.steamKeyInvalid", "Steam Web API Key 格式无效，请检查后重试。");
      case "STEAM_API_ACCESS_DENIED":
        return text("settings.thirdParty.steamKeyDenied", "Steam 拒绝了此密钥，请核对密钥和权限。");
      case "STEAM_RATE_LIMITED":
        return text("settings.thirdParty.steamTestRateLimited", "Steam 请求过于频繁，请稍后重试。");
      case "STEAM_API_TEST_TIMEOUT":
        return text("settings.thirdParty.steamTestTimeout", "Steam 测试超时，请稍后重试。");
      case "NETWORK_REQUEST_FAILED":
        return text("common.networkFailed", "网络请求失败，请检查网络连接或稍后重试。");
      case "AI_TOOL_RESPONSE_INVALID":
        return text("settings.thirdParty.steamTestInvalidResponse", "Steam 返回的数据格式异常。");
    }
    return Number.isInteger(reply?.status)
      ? text("settings.thirdParty.steamTestHttpError", "Steam 测试失败（HTTP $status$）。", { status: reply.status })
      : text("settings.thirdParty.steamTestFailed", "Steam 测试失败，请稍后重试。");
  }

  async function mount() {
    await STI18n.ready();
    const themes = STTheme.settings;
    const applyTheme = id => themes.apply(document.documentElement, id ?? themes.defaultId);
    applyTheme((await chrome.storage.local.get(themes.key))[themes.key]);
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STSettingsStyles.css(`
      :host {
        display: block;
        position: static;
        pointer-events: auto;
        font-family: var(--st-font-family-base);
        background: var(--st-color-steam-property-window);
      }
      [data-steam-key-form] { background: var(--st-color-bg-card); }
      [data-steam-key-form] .btn-blue { color: var(--st-settings-accent-text); }
      @media (min-width: 460px) {
        [data-steam-key-form] .settings-row { flex-direction: row; align-items: center; gap: 16px; }
        [data-steam-key-form] .settings-value { width: auto; justify-content: flex-end; }
      }
    `);
    shadow.append(style, document.querySelector("#steam-key-template").content.cloneNode(true));
    const form = shadow.querySelector("form");
    const input = form.elements.apiKey;
    const clear = form.querySelector("[data-credential-clear]");
    const test = form.querySelector("[data-steam-key-test]");
    const submit = form.querySelector('[type="submit"]');
    const status = form.querySelector("[data-steam-key-status]");
    const controls = form.querySelectorAll("input, button");
    let length = 0, pending = false;
    let activeAction, staleDraft = false, stateFailed = false;
    let readRevision = 0, feedback;
    const lifetime = new AbortController();
    const credential = STSettingsFields.editableCredential(input, () => {
      staleDraft = false;
      setFeedback();
      reportDraft();
    });

    function reportDraft() {
      const next = Boolean(activeAction) || credential.edited;
      if (next === pending) return;
      pending = next;
      post("draft", { pending });
    }

    function applyLocale() {
      const title = text("settings.thirdParty.steamSection", "Steam 相关");
      document.documentElement.lang = STI18n.intlLocale();
      document.title = title;
      form.setAttribute("aria-label", title);
      form.querySelector("label").textContent = text("settings.field.thirdPartyServices.steamWebApiKey.label", "Steam Web API Key");
      clear.textContent = text("common_clear", "清空");
      test.textContent = text("settings.thirdParty.test", "测试");
      submit.textContent = text("common_save", "保存");
      input.placeholder = stateFailed ? text("settings.thirdParty.steamKeyStatusFailed", "密钥状态读取失败")
        : text("settings.field.thirdPartyServices.steamWebApiKey.placeholder", "输入 Steam Web API Key");
      if (!credential.edited) credential.showSaved(length);
      status.textContent = feedback?.() ?? "";
    }

    function setFeedback(render) {
      feedback = render;
      status.textContent = feedback?.() ?? "";
    }

    function keyChangedMessage() {
      return text("settings.thirdParty.steamKeyChanged", "Steam 密钥已在另一处更改，请重新编辑后保存。");
    }

    async function run(action) {
      if (input.disabled) return;
      const { value: update, invalid } = credential.readDraft();
      if (action === "save" && staleDraft) {
        setFeedback(keyChangedMessage);
        input.focus();
        return;
      }
      if (invalid) {
        setFeedback(() => steamTestMessage({ errorCode: "STEAM_API_KEY_INVALID" }));
        input.focus();
        return;
      }
      if (action === "test" && update === "") {
        setFeedback(() => steamTestMessage({ errorCode: "STEAM_API_KEY_REQUIRED" }));
        input.focus();
        return;
      }
      const operationId = STLoggerFactory.createOperationId();
      setFeedback(action === "test" ? () => text("settings.thirdParty.testing", "测试中") : undefined);
      activeAction = action;
      controls.forEach(node => { node.disabled = true; });
      reportDraft();
      try {
        if (action === "test") {
          const reply = await STMessageBus.request({
            type: "STEAM_WEB_API_KEY_TEST", operationId, ...(update !== undefined && { key: update }),
          }, { timeoutMs: 14000 });
          setFeedback(() => steamTestMessage(reply));
        } else {
          if (update !== undefined) {
            if (await storage.setSteamWebApiKey(update, { operationId }) !== true) throw new Error("Steam 密钥保存未确认");
            STSettingsFields.acceptEdit(input);
            await refreshKeyLength();
          }
          setFeedback(() => text("common_saved", "已保存"));
        }
      } catch (error) {
        log.error("steam-web-api-key-action-failed", "Steam 密钥操作失败", { phase: action, operationId, error });
        setFeedback(action === "test" ? () => steamTestMessage() : () => text("common.saveFailed", "保存失败"));
      } finally {
        activeAction = undefined;
        controls.forEach(node => { node.disabled = false; });
        reportDraft();
      }
    }

    form.addEventListener("submit", event => {
      event.preventDefault();
      if (event.isTrusted) void run("save");
    });
    test.addEventListener("click", event => { if (event.isTrusted) void run("test"); });
    clear.addEventListener("click", event => { if (event.isTrusted) credential.clear(); });
    const onTheme = (changes, area) => {
      if (area === "local" && changes[themes.key]) applyTheme(changes[themes.key].newValue);
    };
    chrome.storage.onChanged.addListener(onTheme);
    window.addEventListener(STI18n.CHANGE_EVENT, applyLocale, { signal: lifetime.signal });
    applyLocale();
    document.body.append(host);

    let height = 0;
    const reportLayout = () => {
      const next = Math.ceil(form.getBoundingClientRect().height);
      if (next <= 0 || next === height) return;
      height = next;
      post("layout", { height });
    };
    const observer = new ResizeObserver(reportLayout);
    observer.observe(form);
    window.addEventListener("pagehide", event => {
      if (event.persisted) return;
      lifetime.abort();
      observer.disconnect();
      chrome.storage.onChanged.removeListener(onTheme);
    });
    reportLayout();

    async function refreshKeyLength() {
      const revision = ++readRevision;
      try {
        const nextLength = await storage.getSteamWebApiKeyLength();
        if (revision !== readRevision || lifetime.signal.aborted) return;
        length = nextLength;
        stateFailed = false;
      } catch (error) {
        if (revision !== readRevision || lifetime.signal.aborted) return;
        length = 0;
        stateFailed = true;
        log.error("steam-web-api-key-status-failed", "Steam Web API Key 状态读取失败", { error });
      }
      applyLocale();
    }
    storage.watchSteamWebApiKey(() => {
      if (credential.edited && activeAction !== "save") {
        staleDraft = true;
        if (input.value === "") STSettingsFields.acceptEdit(input);
        setFeedback(keyChangedMessage);
        reportDraft();
      }
      void refreshKeyLength();
    }, lifetime.signal);
    await refreshKeyLength();
    controls.forEach(node => { node.disabled = false; });
  }

  void mount().catch(error => {
    post("failed");
    log.error("steam-web-api-key-form-failed", "Steam 密钥内嵌表单加载失败", { error });
  });
})();
