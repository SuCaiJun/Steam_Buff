/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|第三方服务业务面板
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const TEST_TIMEOUT_MS = 12 * 1000;
  const log = root.STLoggerFactory.createLogger("settings", "third-party-services");
  const privateSettings = root.location?.protocol === "chrome-extension:"
    && root.location.pathname === "/settings/center.html";
  const itadKeyPath = "isthereanydeal.key";
  const itadKeySelector = `[data-third-party-services="${itadKeyPath}"]`;
  const itadClearSelector = `${itadKeySelector} + [data-credential-clear]`;
  const panelControls = `[data-third-party-services], ${itadClearSelector}, .third-party-services-test, .third-party-services-save`;

  function text(key, fallback, params) {
    return root.STI18n.text(key, fallback, params);
  }

  function fallback(value, name) {
    if (typeof value === "function") {
      return value;
    }
    return root.STSettingsHtml?.[name] || ((text) => String(text ?? ""));
  }

  function clone(value) {
    try {
      return JSON.parse(JSON.stringify(value ?? {}));
    } catch {
      return {};
    }
  }

  function getPath(src, path, fallbackValue = "") {
    const parts = String(path || "").split(".").filter(Boolean);
    let cur = src;
    for (const part of parts) {
      if (!cur || typeof cur !== "object" || !Object.hasOwn(cur, part)) {
        return fallbackValue;
      }
      cur = cur[part];
    }
    return cur === undefined ? fallbackValue : cur;
  }

  function setPath(target, path, value) {
    const parts = String(path || "").split(".").filter(Boolean);
    if (!parts.length) {
      return;
    }
    let cur = target;
    for (let i = 0; i < parts.length - 1; i += 1) {
      const part = parts[i];
      if (!cur[part] || typeof cur[part] !== "object" || Array.isArray(cur[part])) {
        cur[part] = {};
      }
      cur = cur[part];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function requestId() {
    return `itad-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function hasItadKey(conf) {
    return String(conf?.isthereanydeal?.key || "").trim() !== "";
  }

  function testUrl() {
    const endpoint = root.STConfig?.vendors?.isthereanydeal?.statsMostPopular;
    if (typeof endpoint !== "function") {
      const error = new Error(text("settings.thirdParty.testEndpointUnavailable", "ITAD 测试接口配置未就绪。"));
      error.name = "ConfigurationError";
      throw error;
    }
    return endpoint(1, 0);
  }

  function testFailureFromStatus(status) {
    if (status === 401 || status === 403) {
      return {
        code: "PROVIDER_AUTH_FAILED",
        message: text("settings.thirdParty.authFailed", "ITAD API Key 验证失败，请检查密钥是否正确或权限是否可用。"),
        retryable: false,
      };
    }
    if (status === 429) {
      return {
        code: "PROVIDER_RATE_LIMITED",
        message: text("settings.thirdParty.rateLimited", "ITAD 请求已触发限流，请稍后再试。"),
        retryable: true,
      };
    }
    if (status >= 500) {
      return {
        code: "PROVIDER_UNAVAILABLE",
        message: text("settings.thirdParty.unavailable", "ITAD 服务暂时不可用，请稍后重试。"),
        retryable: true,
      };
    }
    if (status > 0) {
      return {
        code: "PROVIDER_HTTP_ERROR",
        message: text("settings.thirdParty.httpError", "ITAD 测试接口返回状态码 $status$。", { status }),
        retryable: status >= 500,
      };
    }
    return {
      code: "NETWORK_FAILED",
      message: text("common.networkFailed", "网络请求失败，请检查网络连接或稍后重试。"),
      retryable: true,
    };
  }

  function parseTestPayload(response) {
    try {
      const payload = JSON.parse(response?.data || "null");
      if (!payload || (typeof payload !== "object" && !Array.isArray(payload))) {
        throw new Error("invalid-shape");
      }
      return payload;
    } catch (error) {
      const err = new Error(text("settings.thirdParty.invalidResponse", "ITAD 测试接口响应格式异常。"));
      err.name = "ValidationError";
      err.cause = error;
      throw err;
    }
  }

  function create(options = {}) {
    const esc = fallback(options.esc, "esc");
    const fieldInput = typeof options.fieldInput === "function"
      ? options.fieldInput
      : (...args) => root.STSettingsFields?.fieldInput?.(...args) || "";
    const dialog = typeof options.dialog === "function" ? options.dialog : () => Promise.resolve("");
    const savePrompt = typeof options.savePrompt === "function" ? options.savePrompt : () => Promise.resolve();
    const storage = options.storage || root.STSettings?.storage || {};
    const onConfigChange = typeof options.onConfigChange === "function" ? options.onConfigChange : () => {};
    const getDefaults = typeof options.getDefaults === "function"
      ? options.getDefaults
      : () => options.catalog?.thirdPartyServicesDefaults?.() || root.STSettings?.catalog?.thirdPartyServicesDefaults?.() || {};
    const normalize = values => storage.normalizeThirdPartyServices(values, getDefaults());
    const getFields = typeof options.getFields === "function"
      ? options.getFields
      : () => options.catalog?.thirdPartyServicesFields?.() || root.STSettings?.catalog?.thirdPartyServicesFields?.() || [];
    let conf = normalize(options.config || {});
    let persistedConf = clone(conf);
    let publishingConfig = false;
    let steamForm = null;
    let activeAction = "";

    function setConfig(next) {
      conf = normalize(next || {});
      if (!publishingConfig) {
        persistedConf = clone(conf);
      }
    }

    function publishConfig() {
      publishingConfig = true;
      try {
        onConfigChange(conf);
      } finally {
        publishingConfig = false;
      }
    }

    function getConfig() {
      return clone(conf);
    }

    function input(field) {
      const value = getPath(conf, field.key, "");
      if (field.type === "checkbox") {
        return fieldInput({
          field,
          value: value === true,
          dataset: "data-third-party-services",
          checkClass: "settings-check",
        });
      }
      const control = fieldInput({
        field,
        value: field.type === "password" ? "" : String(value ?? ""),
        dataset: "data-third-party-services",
        className: "settings-control",
      });
      if (field.key !== itadKeyPath) return control;
      return `<span class="settings-key-field">
        ${control}
        <button type="button" class="btn btn-secondary" data-credential-clear hidden>${esc(text("common_clear", "清空"))}</button>
      </span>`;
    }

    function itadKeyStatus(value) {
      return value ? text("settings.thirdParty.keyConfigured", "已填写 ITAD Key")
        : text("settings.thirdParty.keyMissing", "未填写 ITAD Key");
    }

    function showItadKey(shadow, value) {
      const testStatus = shadow.querySelector("[data-itad-test-status]");
      root.STSettingsToast.setStatus(testStatus);
      let input = shadow.querySelector(itadKeySelector);
      if (input) {
        const type = value ? "text" : "password";
        // 折叠时改已有控件的类型会让 Chromium 在展开后漏掉输入框布局
        if (input.type !== type && input.closest("details")?.open === false) {
          const replacement = input.cloneNode(false);
          replacement.value = root.STSettingsFields.credentialMask(value);
          replacement.type = type;
          input.replaceWith(replacement);
          input = replacement;
        }
        root.STSettingsFields.editableCredential(input, () => root.STSettingsToast.setStatus(testStatus)).showSaved(value);
      }
      const status = shadow.querySelector("[data-itad-key-status]");
      if (status) status.textContent = itadKeyStatus(value);
    }

    function validateItadDraft(shadow, showError) {
      const input = shadow.querySelector(itadKeySelector);
      const draft = input ? root.STSettingsFields.editableCredential(input).readDraft() : { value: undefined, invalid: false };
      if (!draft.invalid) return draft;
      showError(text("settings.thirdParty.itadKeyInvalid", "请填写有效的 ITAD API Key。需要清除时，请删空输入框。"));
      return null;
    }

    function read(shadow) {
      const next = clone(conf);
      setPath(next, itadKeyPath, getPath(persistedConf, itadKeyPath));
      shadow.querySelectorAll("[data-third-party-services]").forEach((node) => {
        const id = node.dataset.thirdPartyServices;
        if (!id || id === itadKeyPath) return;
        setPath(next, id, node.type === "checkbox" ? node.checked : node.value);
      });
      return normalize(next);
    }

    function restoreInputs(shadow, source) {
      shadow.querySelectorAll("[data-third-party-services]").forEach((node) => {
        const id = node.dataset.thirdPartyServices;
        if (!id || id === itadKeyPath) return;
        const value = getPath(source, id, "");
        if (node.type === "checkbox") {
          node.checked = value === true;
          return;
        }
        node.value = String(value ?? "");
      });
      showItadKey(shadow, getPath(source, itadKeyPath));
      shadow.querySelectorAll("[data-third-party-services]").forEach(root.STSettingsFields.acceptEdit);
    }

    function syncControls(shadow) {
      shadow.querySelectorAll(panelControls).forEach((node) => {
        node.disabled = activeAction !== "";
      });
      const test = shadow.querySelector(".third-party-services-test");
      if (test) test.textContent = activeAction === "test" ? text("settings.thirdParty.testing", "测试中")
        : text("settings.thirdParty.test", "测试");
    }

    function unmountSteamForm() {
      if (!steamForm) return;
      root.clearTimeout(steamForm.timeout);
      root.removeEventListener("message", steamForm.receive);
      steamForm.frame.remove();
      steamForm = null;
    }

    function mountSteamForm(shadow) {
      const host = shadow.querySelector(".overlay.open [data-steam-key-frame-host]");
      if (host && steamForm?.host === host) return;
      unmountSteamForm();
      if (!host) return;

      const frame = root.document.createElement("iframe");
      const url = new URL(root.chrome.runtime.getURL("settings/steam-key-form.html"));
      const extensionOrigin = "chrome-extension://" + url.hostname;
      url.hash = new URLSearchParams({ parent: root.location.origin }).toString();
      frame.title = text("settings.thirdParty.steamSection", "Steam 相关");
      frame.referrerPolicy = "no-referrer";
      frame.height = "0";
      const status = host.querySelector("[data-steam-key-frame-status]");
      status.hidden = false;
      status.textContent = text("settings.thirdParty.steamFormLoading", "正在加载 Steam 密钥表单…");
      const fail = () => {
        unmountSteamForm();
        status.hidden = false;
        status.textContent = text("settings.thirdParty.steamFormFailed", "Steam 密钥表单加载失败，请重新打开设置。");
      };
      const receive = event => {
        if (!event.isTrusted || !host.isConnected || event.source !== frame.contentWindow || event.origin !== extensionOrigin ||
            event.data?.type !== "steam-buff-steam-key-form") return;
        const { action, height, pending } = event.data;
        if (action === "layout" && Number.isSafeInteger(height) && height > 0) {
          root.clearTimeout(steamForm.timeout);
          frame.height = String(Math.min(height, 1400));
          status.hidden = true;
        } else if (action === "draft" && typeof pending === "boolean") {
          steamForm.pending = pending;
        } else if (action === "close") {
          root.STSettingsMenu?.close();
        } else if (action === "failed") {
          fail();
        }
      };
      steamForm = { host, frame, receive, timeout: root.setTimeout(() => {
        log.warn("steam-key-form-timeout", "等待 Steam 密钥内嵌表单超时");
        fail();
      }, 10000) };
      root.addEventListener("message", receive);
      frame.src = url.href;
      host.prepend(frame);
    }

    function bind(shadow) {
      showItadKey(shadow, getPath(persistedConf, itadKeyPath));
      syncControls(shadow);
      mountSteamForm(shadow);
    }

    function showSavePrompt(status, signal, operationId) {
      void Promise.resolve()
        .then(() => savePrompt(status, signal))
        .catch((error) => {
          log.warn("third-party-services-save-prompt-failed", "第三方服务配置已保存，但成功提示显示失败", {
            operationId,
            error,
          });
        });
    }

    async function save(shadow, button) {
      const status = shadow.querySelector("[data-save-status]");
      const signal = root.STSettingsToast.capture(shadow);
      const hadFocus = shadow.activeElement === button;
      root.STSettingsToast.setStatus(status);
      const draft = validateItadDraft(shadow, message => dialog(shadow, { title: text("common.saveFailed", "保存失败"), message }));
      if (!draft) return false;
      const previous = clone(persistedConf);
      const next = read(shadow);
      const preserveItadKey = draft.value === undefined;
      if (!preserveItadKey) setPath(next, itadKeyPath, draft.value);
      const restoreServiceInputs = () => {
        conf = previous;
        persistedConf = clone(previous);
        publishConfig();
        restoreInputs(shadow, conf);
      };
      const startedAt = Date.now();
      const operationId = root.STLoggerFactory?.createOperationId?.() || "";
      log.info("third-party-services-save-start", "开始保存第三方服务配置", {
        operationId,
        enabled: next.enabled === true,
        provider: next.defaultProvider,
        hasItadKey: hasItadKey(next),
        reason: "save",
      });
      activeAction = "save";
      syncControls(shadow);
      try {
        let saved;
        try {
          saved = privateSettings && preserveItadKey && JSON.stringify(next) === JSON.stringify(previous)
            ? await storage.getThirdPartyServices({ strict: true })
            : await storage.setThirdPartyServices(next, {
              operationId, preserveItadKey, expectedItadKey: preserveItadKey ? undefined : getPath(previous, itadKeyPath),
            });
        } catch (error) {
          if (error?.code !== "ITAD_KEY_CHANGED") throw error;
          const current = await storage.getThirdPartyServices({ strict: true });
          const currentKey = getPath(current, itadKeyPath);
          // 使用新密钥回显替换过期草稿，保留其他未保存的输入
          setPath(persistedConf, itadKeyPath, currentKey);
          setPath(conf, itadKeyPath, currentKey);
          showItadKey(shadow, currentKey);
          publishConfig();
          log.warn("third-party-services-save-failed", "ITAD 密钥已被其他设置更新", { operationId, error });
          dialog(shadow, {
            title: text("common.saveFailed", "保存失败"),
            message: text("settings.thirdParty.itadKeyChanged", "ITAD 密钥已在另一处更改，请重新编辑后保存。"),
          });
          return false;
        }
        if (!saved || typeof saved !== "object") {
          restoreServiceInputs();
          log.warn("third-party-services-save-failed", "第三方服务配置保存失败", {
            operationId,
            enabled: next.enabled === true,
            provider: next.defaultProvider,
            hasItadKey: hasItadKey(next),
            durationMs: Date.now() - startedAt,
            errorCode: saved === false ? "STORAGE_REJECTED" : "STORAGE_RESULT_UNCONFIRMED",
          });
          dialog(shadow, {
            title: text("common.saveFailed", "保存失败"),
            message: text("settings.thirdParty.saveFailed", "数据服务配置保存失败，请稍后重试。"),
          });
          return false;
        }
        conf = clone(saved);
        persistedConf = clone(conf);
        publishConfig();
        restoreInputs(shadow, conf);
        log.info("third-party-services-save-success", "第三方服务配置保存成功", {
          operationId,
          enabled: conf.enabled === true,
          provider: conf.defaultProvider,
          hasItadKey: hasItadKey(conf),
          durationMs: Date.now() - startedAt,
        });
        showSavePrompt(status, signal, operationId);
        return true;
      } catch (error) {
        restoreServiceInputs();
        log.error("third-party-services-save-failed", "第三方服务配置保存异常", {
          operationId,
          enabled: next.enabled === true,
          provider: next.defaultProvider,
          hasItadKey: hasItadKey(next),
          durationMs: Date.now() - startedAt,
          errorCode: "STORAGE_THROWN",
          error,
        });
        dialog(shadow, {
          title: text("common.saveFailed", "保存失败"),
          message: text("settings.thirdParty.saveException", "数据服务配置保存异常，请稍后重试。"),
        });
        return false;
      } finally {
        activeAction = "";
        syncControls(shadow);
        if (hadFocus) root.STSettingsToast.restoreFocus(button, signal);
      }
    }

    async function testConnection(shadow, button) {
      const statusNode = shadow.querySelector("[data-itad-test-status]");
      const signal = root.STSettingsToast.capture(shadow);
      const updateStatus = (message, tone = "") => root.STSettingsToast.setStatus(statusNode, message, tone, signal);
      updateStatus("");
      const draft = validateItadDraft(shadow, message => updateStatus(message, "error"));
      if (!draft) return;
      const key = draft.value ?? getPath(persistedConf, itadKeyPath);
      const id = requestId();
      const operationId = root.STLoggerFactory?.createOperationId?.() || "";

      if (!key) {
        log.warn("itad-test-failed", "ITAD 连接测试缺少 API Key", {
          operationId,
          requestId: id,
          status: 0,
          durationMs: 0,
          retryable: false,
          errorCode: "PROVIDER_CONFIG_MISSING",
        });
        updateStatus(text("settings.thirdParty.keyRequired", "请先填写 ITAD API Key。"), "error");
        return;
      }

      const hadFocus = shadow.activeElement === button;
      activeAction = "test";
      syncControls(shadow);
      const startedAt = Date.now();
      log.info("itad-test-start", "开始测试 ITAD 连接", {
        operationId,
        requestId: id,
        hasItadKey: true,
      });
      try {
        const response = await root.STSettingsApiRequest.request({
          url: testUrl(),
          method: "GET",
          headers: {
            Accept: "application/json",
            "ITAD-API-Key": key,
          },
          allowHttpError: true,
          timeoutMs: TEST_TIMEOUT_MS,
          label: text("settings.thirdParty.testRequestLabel", "ITAD 测试接口"),
          operationId,
          requestId: id,
        });
        const status = Number(response?.status) || 0;
        if (response?.ok === false) {
          const failure = testFailureFromStatus(status);
          log.warn("itad-test-failed", "ITAD 连接测试失败", {
            operationId,
            requestId: id,
            status,
            durationMs: Date.now() - startedAt,
            retryable: failure.retryable,
            errorCode: failure.code,
          });
          updateStatus(failure.message, "error");
          return;
        }
        parseTestPayload(response);
        log.info("itad-test-success", "ITAD 连接测试成功", {
          operationId,
          requestId: id,
          status,
          durationMs: Date.now() - startedAt,
        });
        updateStatus(text("settings.thirdParty.testSucceededTitle", "ITAD 测试成功"), "success");
      } catch (error) {
        const status = Number(error?.status) || 0;
        const failure = error?.name === "ValidationError"
          ? { code: "RESPONSE_SHAPE_INVALID", message: text("settings.thirdParty.invalidResponse", "ITAD 测试接口响应格式异常。"), retryable: false }
          : error?.name === "ConfigurationError"
            ? { code: "TEST_ENDPOINT_UNAVAILABLE", message: error.message, retryable: false }
            : testFailureFromStatus(status);
        log[failure.retryable ? "warn" : "error"]("itad-test-failed", "ITAD 连接测试异常", {
          operationId,
          requestId: id,
          status,
          durationMs: Date.now() - startedAt,
          retryable: failure.retryable,
          errorCode: failure.code,
          error,
        });
        updateStatus(failure.message, "error");
      } finally {
        activeAction = "";
        syncControls(shadow);
        if (hadFocus) root.STSettingsToast.restoreFocus(button, signal);
      }
    }

    function html() {
      const startedAt = Date.now();
      const fields = getFields();
      const steamKey = fields.find(field => field.key === "steamWebApiKey");
      const body = `
        <div class="settings-form">
          <details class="settings-card section-card"${privateSettings && new URLSearchParams(root.location.search).get("category") === "third-party-services" ? " open" : ""}>
            <summary class="section-header settings-fold-title" data-settings-search-feature="third-party-services">
              <div class="dot"></div>
              <div class="title">${esc(text("settings.feature.third-party-services.name", "数据服务配置"))}</div>
              <div class="hint" data-itad-key-status>${esc(itadKeyStatus(getPath(persistedConf, itadKeyPath)))}</div>
            </summary>
            <div class="settings-grid">
              ${fields.filter(field => field !== steamKey).map((field) => `
                <div class="settings-row form-row">
                  <span class="settings-label label">${esc(root.STSettingsFields?.label?.(field) || field.label)}</span>
                  <span class="settings-value control">${input(field)}</span>
                </div>
              `).join("")}
            </div>
            <div class="settings-actions form-footer third-party-services-actions">
              <span class="settings-action-status is-brief" data-save-status role="status"></span>
              <button class="third-party-services-test btn btn-secondary" type="button">${esc(text("settings.thirdParty.test", "测试"))}</button>
              <button class="third-party-services-save btn btn-blue" type="button">${esc(text("common_save", "保存"))}</button>
              <span class="settings-action-status" data-itad-test-status role="status"></span>
            </div>
          </details>
          ${steamKey ? steamSection() : ""}
        </div>
      `;
      log.info("third-party-services-panel-open", "第三方服务面板打开", {
        enabled: conf.enabled === true,
        defaultProvider: conf.defaultProvider,
        hasItadKey: hasItadKey(conf),
        durationMs: Date.now() - startedAt,
      });
      return body;
    }

    function steamSection() {
      return `<details class="settings-card section-card" open>
        <summary class="section-header settings-fold-title">
          <span class="dot"></span><span class="title">${esc(text("settings.thirdParty.steamSection", "Steam 相关"))}</span>
        </summary>
        <div data-steam-key-frame-host>
          <div class="settings-card-note" role="status" data-steam-key-frame-status></div>
        </div>
      </details>`;
    }

    function handleClick(event, shadow) {
      const clear = event.target.closest(itadClearSelector);
      if (clear) {
        if (!activeAction && event.isTrusted) root.STSettingsFields.editableCredential(clear.previousElementSibling).clear();
        return true;
      }
      const test = event.target.closest(".third-party-services-test");
      if (test) {
        if (!activeAction && !test.disabled) void testConnection(shadow, test);
        return true;
      }
      const submit = event.target.closest(".third-party-services-save");
      if (!submit) {
        return false;
      }
      if (activeAction || submit.disabled) {
        return true;
      }
      void save(shadow, submit);
      return true;
    }

    function handleChange(event, shadow) {
      const node = event.target.closest("[data-third-party-services]");
      if (!node) {
        return false;
      }
      root.STSettingsToast.setStatus(shadow.querySelector("[data-save-status]"));
      conf = read(shadow);
      publishConfig();
      return true;
    }

    return Object.freeze({
      bind,
      getConfig,
      handleChange,
      handleClick,
      html,
      hasSteamFormDraft: () => steamForm?.pending === true,
      mountSteamForm,
      unmountSteamForm,
      read,
      setConfig,
    });
  }

  const api = Object.freeze({ create });
  root.STSettingsThirdPartyServicesPanel = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
