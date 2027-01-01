/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|翻译业务面板
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const AI_SERVICE = "steam-buff.ai";

  function fallback(value, name) {
    if (typeof value === "function") {
      return value;
    }
    return root.STSettingsHtml?.[name] || ((text) => String(text ?? ""));
  }

  function create(options = {}) {
    const esc = fallback(options.esc, "esc");
    const escAttr = fallback(options.escAttr, "escAttr");
    const fieldInput = typeof options.fieldInput === "function"
      ? options.fieldInput
      : (...args) => root.STSettingsFields?.fieldInput?.(...args) || "";
    const storage = options.storage || root.STSettings?.storage || {};
    const log = root.STLoggerFactory?.createLogger?.("settings", "translate-panel") || {
      info() {},
      warn() {},
      error() {},
    };
    const onConfigChange = typeof options.onConfigChange === "function" ? options.onConfigChange : () => {};
    const getAiConfig = typeof options.getAiConfig === "function" ? options.getAiConfig : () => ({});
    const getFields = typeof options.getFields === "function"
      ? options.getFields
      : () => options.catalog?.translateFields?.() || root.STSettings?.catalog?.translateFields?.() || [];
    let conf = { ...(options.config || {}) };
    const bindings = root.STAI.TRANSLATION;

    function uiText(key, fallback) {
      return root.STI18n.text(key, fallback);
    }

    function setConfig(next) {
      conf = { ...(next || {}) };
    }

    function getConfig() {
      return { ...conf };
    }

    function input(field) {
      if (field.type === "select") {
        const aiOff = (field.key === "service" || field.key === "selectionService" || field.key === "newsPopupService") &&
          getAiConfig()?.enabled !== true;
        const value = String(conf[field.key] ?? "");
        return fieldInput({
          field,
          value,
          dataset: "data-translate",
          className: "translate-control",
          disabledOption: (opt) => aiOff && opt.value === AI_SERVICE,
        });
      }

      if (field.type === "number") {
        const value = String(conf[field.key] ?? "");
        return fieldInput({
          field: { ...field, min: field.min ?? "", max: field.max ?? "", step: field.step ?? "1" },
          value,
          dataset: "data-translate",
          className: "translate-control",
        });
      }

      const checked = conf[field.key] !== false;
      return fieldInput({
        field,
        value: checked,
        dataset: "data-translate",
        checkClass: "translate-check",
      });
    }

    function fieldVisible(field) {
      if (field.aiOnly === true && conf.service !== AI_SERVICE) {
        return false;
      }
      if (field.aiHidden === true && conf.service === AI_SERVICE) {
        return false;
      }
      if (field.showWhen?.key) {
        const values = Array.isArray(field.showWhen.values) ? field.showWhen.values : [field.showWhen.value];
        return values.map(String).includes(String(conf[field.showWhen.key] ?? ""));
      }
      return true;
    }

    function syncFields(shadow) {
      const fields = getFields();
      const rows = new Map(Array.from(shadow.querySelectorAll("[data-translate-row]"))
        .map((row) => [row.dataset.translateRow, row]));
      for (const field of fields) {
        const row = rows.get(field.key);
        if (row) {
          row.hidden = !fieldVisible(field);
        }
      }
      syncBindings(shadow);
    }

    function bindAutoApply(form) {
      const groups = new Map(Object.entries(bindings).flatMap(([surface, fields]) =>
        Object.values(fields).map(key => [key, surface])));
      const syncAppliedValue = root.STSettingsFields.bindAutoApply(form, {
        selector: "[data-translate]",
        feature: "translate-panel",
        key: control => control.dataset.translate,
        group: control => groups.get(control.dataset.translate) ?? control.dataset.translate,
        onChange(control) {
          if (control.dataset.translateAiChoice) root.STWorkflowView.syncBindingNote(control);
        },
        async save(values, diagnostics) {
          const saved = await storage.setTranslate(values, { ...diagnostics, returnValues: true });
          if (!saved || typeof saved !== "object")
            throw new Error(uiText("settings.translate.saveFailed", "翻译设置未能保存，请稍后重试。"));
          setConfig(saved);
          onConfigChange(conf);
          if (form.isConnected) {
            if (Object.hasOwn(values, "service") && saved.service === AI_SERVICE) {
              syncAppliedValue(form.querySelector('[data-translate="select"]'), saved.select);
            }
            syncFields(form);
          }
          return saved;
        },
      });
    }

    function bindingRows(surface) {
      const keys = bindings[surface];
      const control = (label, key, scene) => `<label class="translate-row form-row" data-ai-binding="${surface}" ${scene === "web-translate" && conf.scope !== "global" ? "hidden" : ""}>
        <span class="translate-label label" id="translate-${key}-label">${label}</span>
        <span class="translate-value control ai-binding-control">
          <select class="translate-control" data-translate="${key}" data-translate-ai-choice="${scene || "service"}"
            aria-labelledby="translate-${key}-label" aria-describedby="translate-${key}-state" disabled></select>
          <small class="ai-binding-note" id="translate-${key}-state" hidden></small>
        </span>
      </label>`;
      const scene = surface === "news" ? "steam-news" : "steam-content";
      return control(uiText("onboarding_aiServices", "AI 服务"), keys.service) +
        control(keys.webPrompt ? uiText("settings.translate.steamPrompt", "Steam 提示词方案") : uiText("settings.translate.prompt", "提示词方案"), keys.prompt, scene) +
        (keys.webPrompt ? control(uiText("settings.translate.webPrompt", "网页提示词方案"), keys.webPrompt, "web-translate") : "");
    }

    function syncBindings(shadow) {
      for (const input of shadow.querySelectorAll('[data-translate-ai-choice="web-translate"]'))
        input.closest("[data-ai-binding]").hidden = conf.scope !== "global";
    }

    async function loadBindings(shadow) {
      const form = shadow.querySelector(".translate-form");
      if (!form || form.dataset.mounted) return;
      form.dataset.mounted = "1";
      const fields = [...form.querySelectorAll("[data-translate]:not(:disabled)")];
      for (const control of fields) control.disabled = true;
      try {
        const [registry, workflow, saved] = await Promise.all([
          storage.getAi(), storage.getWorkflow(), storage.getTranslate(),
        ]);
        if (!form.isConnected) return;
        setConfig(saved);
        onConfigChange(conf);
        for (const control of fields) {
          const value = saved[control.dataset.translate];
          if (control.type === "checkbox") control.checked = value !== false;
          else {
            control.value = String(value ?? "");
            const aiChoice = control.querySelector(`option[value="${AI_SERVICE}"]`);
            if (aiChoice) aiChoice.disabled = registry.enabled !== true;
          }
        }
        const view = root.STWorkflowView;
        for (const select of form.querySelectorAll("[data-translate-ai-choice]")) {
          const key = select.dataset.translate;
          const scene = select.dataset.translateAiChoice;
          const selected = saved[key];
          const rows = scene === "service" ? view.serviceChoices(registry, selected) : view.promptChoices(workflow.prompts, selected);
          view.fillBindingSelect(select, rows, selected);
        }
        syncFields(form);
      } catch (error) {
        if (form.isConnected) void root.STSettingsDialogs.notice(form.getRootNode(), { message: error.message });
        log.error("translation-bindings-load-failed", "读取 AI 翻译绑定失败", { error });
      } finally {
        if (form.isConnected) {
          for (const control of fields) control.disabled = false;
          bindAutoApply(form);
        }
      }
    }

    function section(title, fields, surface, extra = "") {
      return `
        <section class="translate-card section-card">
          <div class="section-header">
            <div class="dot"></div>
            <div class="title">${esc(title)}</div>
          </div>
          ${extra}
          <div class="translate-grid">
            ${fields.map((field) => `
              <div class="translate-row form-row" data-translate-row="${escAttr(field.key)}" ${fieldVisible(field) ? "" : "hidden"}>
                <span class="translate-label label">${esc(field.key === "newsPopup" ? uiText("settings.nav.label.news-enabled", "允许翻译新闻与公告") : (root.STSettingsFields?.label?.(field) || field.label))}</span>
                <span class="translate-value control">${input(field)}</span>
              </div>
              ${field.key === bindings[surface].method ? bindingRows(surface) : ""}
            `).join("")}
          </div>
        </section>
      `;
    }

    function html(cat, newsFeature = "") {
      const fields = getFields();
      const selectionKeys = new Set([
        "selection",
        "selectionTrigger",
        "selectionAction",
        "selectionClose",
        "selectionService",
      ]);
      const newsKeys = new Set([
        "newsPopup",
        "newsPopupService",
      ]);
      const base = fields.filter((field) => !selectionKeys.has(field.key) && !newsKeys.has(field.key));
      const selection = fields.filter((field) => selectionKeys.has(field.key));
      const news = fields.filter((field) => newsKeys.has(field.key));
      return `
        ${cat.items.map((item) => options.masterItemHtml?.(item) || "").join("")}
        <div class="translate-form">
          ${section(uiText("settings.translate.wholePage", "整页翻译"), base, "page")}
          ${section(uiText("settings.translate.selection", "划词翻译"), selection, "selection")}
          ${section(uiText("settings.translate.newsPopup", "Steam 新闻与公告翻译"), news, "news", newsFeature)}
        </div>
      `;
    }

    return Object.freeze({ getConfig, html, loadBindings, setConfig, syncFields });
  }

  const api = Object.freeze({
    create,
  });
  root.STSettingsTranslatePanel = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
