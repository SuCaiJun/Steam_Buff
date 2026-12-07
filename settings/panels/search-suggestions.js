/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|搜索联想业务面板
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

  function create(options = {}) {
    const esc = fallback(options.esc, "esc");
    const fieldInput = typeof options.fieldInput === "function"
      ? options.fieldInput
      : (...args) => root.STSettingsFields?.fieldInput?.(...args) || "";
    const storage = options.storage || root.STSettings?.storage || {};
    const onConfigChange = typeof options.onConfigChange === "function" ? options.onConfigChange : () => {};
    const getFields = typeof options.getFields === "function"
      ? options.getFields
      : () => options.catalog?.searchSuggestionFields?.() || root.STSettings?.catalog?.searchSuggestionFields?.() || [];
    let conf = { ...(options.config || {}) };

    function uiText(key, fallback, params) {
      return root.STI18n.text(key, fallback, params);
    }

    function setConfig(next) {
      conf = { ...(next || {}) };
    }

    function getConfig() {
      return { ...conf };
    }

    function input(field) {
      const value = conf[field.key] ?? "";
      if (field.type === "select") {
        return fieldInput({
          field,
          value,
          dataset: "data-search-suggestion",
          className: "settings-control",
        });
      }
      return fieldInput({
        field: { ...field, min: field.min ?? "1", max: field.max ?? "10", step: field.step ?? "1" },
        value,
        dataset: "data-search-suggestion",
        className: "settings-control",
      });
    }

    function html() {
      const fields = getFields();
      return `
        <div class="settings-form" data-search-suggestion-panel>
          <section class="settings-card section-card">
            <div class="section-header">
              <div class="dot"></div>
              <div class="title">${esc(uiText("settings.searchSuggestions.title", "搜索联想词设置"))}</div>
              <div class="hint">${esc(uiText("settings.searchSuggestions.hint", "控制联想条数和 Steam 原生结果显示"))}</div>
            </div>
            <div class="settings-grid">
              ${fields.map((field) => `
                <div class="settings-row form-row">
                  <span class="settings-label label">${esc(root.STSettingsFields?.label?.(field) || field.label)}</span>
                  <span class="settings-value control">${input(field)}</span>
                </div>
              `).join("")}
            </div>
          </section>
        </div>
      `;
    }

    function bind(shadow) {
      const scope = shadow.querySelector("[data-search-suggestion-panel]");
      if (!scope) return;
      root.STSettingsFields.bindAutoApply(scope, {
        selector: "[data-search-suggestion]",
        feature: "search-suggestions-panel",
        key: control => control.dataset.searchSuggestion,
        async save(values, diagnostics) {
          if (values.limit === "") {
            const current = await storage.getSearchSuggestions({ strict: true });
            return { limit: current.limit };
          }
          const saved = await storage.setSearchSuggestions(values, { ...diagnostics, partial: true });
          if (!saved || typeof saved !== "object")
            throw new Error(uiText("settings.searchSuggestions.saveFailed", "搜索联想设置未能保存，请稍后重试。"));
          conf = { ...conf, ...Object.fromEntries(Object.keys(values).map(key => [key, saved[key]])) };
          onConfigChange(conf);
          return saved;
        },
      });
    }

    return Object.freeze({ bind, getConfig, html, setConfig });
  }

  const api = Object.freeze({
    create,
  });
  root.STSettingsSearchSuggestionPanel = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
