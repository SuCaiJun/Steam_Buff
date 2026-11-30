/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|表单控件渲染
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  function esc(text) {
    return globalThis.STSettingsHtml?.esc?.(text) || String(text ?? "");
  }

  function escAttr(value) {
    return globalThis.STSettingsHtml?.escAttr?.(value) || String(value ?? "");
  }

  function text(key, fallback, params) {
    return globalThis.STI18n.text(key, fallback, params);
  }

  function label(field) {
    return text(field?.labelKey, field?.label || "");
  }

  function localizedField(field = {}) {
    return {
      ...field,
      label: label(field),
      placeholder: field.placeholderKey ? text(field.placeholderKey, field.placeholder || "") : field.placeholder,
      options: Array.isArray(field.options)
        ? field.options.map(option => ({ ...option, label: text(option.labelKey, option.label || "") }))
        : field.options,
    };
  }

  function optionHtml(options, value, disabled) {
    return (options || []).map((opt) => {
      const off = typeof disabled === "function" ? disabled(opt) : false;
      return `
        <option value="${escAttr(opt.value)}" ${String(opt.value) === String(value) ? "selected" : ""} ${off ? "disabled" : ""}>${esc(opt.label)}</option>
      `;
    }).join("");
  }

  function fieldInput(options = {}) {
    const field = localizedField(options.field || {});
    const value = options.value ?? "";
    const dataset = options.dataset || "data-field";
    const cls = options.className || "settings-control";
    const checkClass = options.checkClass || "settings-check";
    const label = field.label ? ` aria-label="${escAttr(field.label)}"` : "";
    const data = `${dataset}="${escAttr(field.key)}"`;

    if (field.type === "select") {
      return `
        <select class="${escAttr(cls)}" ${data}${label}>
          ${optionHtml(field.options, value, options.disabledOption)}
        </select>
      `;
    }

    if (field.type === "checkbox") {
      return `<input class="${escAttr(checkClass)}" type="checkbox" ${data}${label} ${value ? "checked" : ""}>`;
    }

    if (field.type === "textarea") {
      return `<textarea class="${escAttr(cls)}" ${data}${label} placeholder="${escAttr(field.placeholder || "")}">${esc(value)}</textarea>`;
    }

    const type = field.type === "password" ? "password" : field.type === "number" ? "number" : "text";
    const attrs = [
      field.min !== undefined ? `min="${escAttr(field.min)}"` : "",
      field.max !== undefined ? `max="${escAttr(field.max)}"` : "",
      field.step !== undefined ? `step="${escAttr(field.step)}"` : "",
      field.placeholder !== undefined ? `placeholder="${escAttr(field.placeholder)}"` : "",
    ].filter(Boolean).join(" ");
    return `<input class="${escAttr(cls)}" type="${type}" ${attrs} ${data} value="${escAttr(value)}"${label}>`;
  }

  function credentialMask(value) {
    const length = typeof value === "string" ? Array.from(value).length : value;
    return Number.isSafeInteger(length) && length > 0 ? "*".repeat(length) : "";
  }

  function showCredentialMask(control, value, placeholder = "") {
    const mask = credentialMask(value);
    control.placeholder = mask || placeholder;
    control.toggleAttribute("data-masked-credential", Boolean(mask));
  }

  const savedCredentials = new WeakMap();
  function setSavedCredential(control, value, placeholder = savedCredentials.get(control)?.placeholder ?? control.placeholder) {
    savedCredentials.set(control, { value, placeholder });
    control.value = "";
    showCredentialMask(control, value, placeholder);
  }

  function credentialValue(control) {
    return control.value || savedCredentials.get(control)?.value || "";
  }

  // 只记录用户动过的控件，异步填充下拉选项或回显已存数值不会产生草稿。
  const editedControls = new WeakSet();
  const editable = 'input, textarea, select, [contenteditable="true"]';
  function recordEdit(control) {
    if (control.matches?.(editable) &&
        !control.matches('[data-ui-locale], [data-update-hours], [data-setting-mode-option], [data-game-links-columns]')) {
      editedControls.add(control);
    }
  }
  function acceptEdit(control) {
    editedControls.delete(control);
  }
  function hasEdits(scope) {
    return Array.from(scope.querySelectorAll(editable)).some(control => editedControls.has(control));
  }

  const credentialEditors = new WeakMap();

  /** 绑定可编辑掩码及同一字段内的清空控件。清空只生成空字符串草稿 */
  function editableCredential(control, onEdit) {
    const existing = credentialEditors.get(control);
    if (existing) return existing;
    const clearButton = control.parentElement?.querySelector("[data-credential-clear]");

    function syncClearButton() {
      if (clearButton) clearButton.hidden = control.value === "";
    }

    function markEdited() {
      recordEdit(control);
      if (control.type !== "password") control.type = "password";
      control.removeAttribute("data-masked-credential");
      syncClearButton();
      onEdit?.();
    }

    control.addEventListener("beforeinput", event => {
      if (!control.hasAttribute("data-masked-credential")) return;
      const type = event.inputType ?? "";
      const changesText = type.startsWith("delete") ||
        (type.startsWith("insert") && type !== "insertLineBreak" && type !== "insertParagraph");
      if (!changesText) return;
      // 首次修改时替换整段星号，保存和测试只读取真实输入
      control.value = "";
      markEdited();
    });
    control.addEventListener("input", markEdited);

    const editor = Object.freeze({
      get edited() { return editedControls.has(control); },
      clear() {
        if (control.disabled || control.value === "") return;
        control.value = "";
        markEdited();
        control.focus();
      },
      showSaved(value) {
        const mask = credentialMask(value);
        if (control.value !== mask) control.value = mask;
        const type = mask ? "text" : "password";
        if (control.type !== type) control.type = type;
        control.toggleAttribute("data-masked-credential", Boolean(mask));
        acceptEdit(control);
        syncClearButton();
      },
      readDraft() {
        if (!editedControls.has(control)) return { value: undefined, invalid: false };
        const value = control.value.trim();
        return { value, invalid: (value === "" && control.value !== "") || /^\*+$/.test(value) };
      },
    });
    credentialEditors.set(control, editor);
    return editor;
  }

  const api = Object.freeze({ fieldInput, label, localizedField, optionHtml, credentialMask, showCredentialMask, setSavedCredential, credentialValue,
    recordEdit, acceptEdit, hasEdits, editableCredential });
  globalThis.STSettingsFields = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
