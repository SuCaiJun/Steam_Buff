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
  const appliedControls = new WeakMap();
  const editable = 'input, textarea, select, [contenteditable="true"]';
  const editValue = control => ["checkbox", "radio"].includes(control.type) ? control.checked : control.value;
  function recordEdit(control) {
    if (control.matches?.(editable) &&
        !control.matches('[data-ui-locale], [data-update-hours], [data-setting-mode-option], [data-game-links-columns], [data-benefit-input]')) {
      if (appliedControls.has(control) && appliedControls.get(control) === editValue(control)) acceptEdit(control);
      else editedControls.add(control);
    }
  }
  function acceptEdit(control) {
    editedControls.delete(control);
  }
  function hasEdits(scope) {
    return Array.from(scope.querySelectorAll(editable)).some(control => editedControls.has(control));
  }

  const applying = new WeakMap();
  const autoApplyScopes = new WeakSet();
  let applyErrorId = 0;

  /** 等待当前设置页已提交的更改，再判断是否还有未保存的输入。 */
  async function waitForAutoApply(shadow) {
    while (applying.has(shadow)) await applying.get(shadow);
  }

  /** 提交一个字段或一组相互依赖的字段，成功后用实际保存值回显。 */
  function bindAutoApply(scope, { selector, key, group = key, save, feature, onChange }) {
    if (autoApplyScopes.has(scope)) return;
    autoApplyScopes.add(scope);
    const shadow = scope.getRootNode();
    const controls = [...scope.querySelectorAll(selector)];
    const groups = new Map();
    const saved = new Map();
    const log = globalThis.STLoggerFactory.createLogger("settings", feature);
    const read = control => control.type === "checkbox" ? control.checked : control.value;
    for (const control of controls) {
      appliedControls.set(control, editValue(control));
      if (control.type !== "radio" || control.checked) saved.set(key(control), read(control));
    }

    function clearError(state) {
      if (!state.error) return;
      const { control, note } = state.error;
      const descriptions = (control.getAttribute("aria-describedby") || "").split(/\s+/)
        .filter(id => id && id !== note.id);
      if (descriptions.length) control.setAttribute("aria-describedby", descriptions.join(" "));
      else control.removeAttribute("aria-describedby");
      note.remove();
      state.error = null;
    }

    function showIssue(state, control, message, tone) {
      const note = control.ownerDocument.createElement("small");
      note.id = `st-apply-error-${++applyErrorId}`;
      note.className = "settings-apply-error settings-action-status";
      note.dataset.tone = tone;
      note.setAttribute("role", "alert");
      const description = control.getAttribute("aria-describedby");
      control.setAttribute("aria-describedby", description ? `${description} ${note.id}` : note.id);
      note.textContent = message;
      (control.closest(".form-row") || control.parentElement).append(note);
      state.error = { control, note };
    }

    function confirmValue(state, id, edit, value) {
      const { control } = edit;
      const display = control.type === "checkbox" ? value : String(value);
      saved.set(id, display);
      const sameField = controls.filter(candidate => key(candidate) === id);
      for (const candidate of sameField) {
        appliedControls.set(candidate, candidate.type === "radio" ? candidate.value === display : display);
        recordEdit(candidate);
      }
      if (state.draft.get(id) !== edit) return;
      state.draft.delete(id);
      if (!control.isConnected || read(control) !== edit.value ||
          (control.type === "radio" && !control.checked)) return;
      if (control.type === "checkbox") control.checked = display;
      else if (control.type !== "radio") control.value = display;
      sameField.forEach(acceptEdit);
      onChange?.(control);
    }

    function commit(control) {
      if (control.disabled || (control.type === "radio" && !control.checked)) return;
      const id = key(control), groupId = group(control), value = read(control);
      if (!groups.has(groupId)) groups.set(groupId, { draft: new Map(), ticket: 0 });
      const state = groups.get(groupId);
      if (state.busy && state.draft.get(id)?.value === value) return;
      clearError(state);
      state.draft.set(id, { control, value });
      const ticket = ++state.ticket;
      state.busy = true;
      const pending = Promise.resolve(applying.get(shadow)).then(async () => {
        if (state.ticket !== ticket) return;
        const edits = [...state.draft];
        const patch = Object.fromEntries(edits.filter(([id, edit]) => saved.get(id) !== edit.value)
          .map(([id, edit]) => [id, edit.value]));
        const row = control.closest(".form-row");
        let operationId;
        try {
          let result = {};
          if (Object.keys(patch).length) {
            row?.setAttribute("aria-busy", "true");
            operationId = globalThis.STLoggerFactory.createOperationId();
            result = await save(patch, { operationId }, groupId);
            if (!result || Object.keys(patch).some(id => !Object.hasOwn(result, id)))
              throw new Error(text("common.saveFailed", "保存失败"));
          }
          for (const [id, edit] of edits) {
            confirmValue(state, id, edit, Object.hasOwn(patch, id) ? result[id] : edit.value);
          }
          if (result.applyWarning && state.ticket === ticket && control.isConnected)
            showIssue(state, control, result.applyWarning, "warning");
        } catch (error) {
          log.error("settings-auto-apply-failed", "自动应用设置失败", { operationId, error });
          for (const [, { control }] of edits) recordEdit(control);
          if (state.ticket === ticket && control.isConnected) {
            const detail = error.code === "PROMPT_INVALID"
              ? text("settings.apply.bindingInvalid", "$error$。请选择匹配的 AI 服务与提示词。", { error: error.message })
              : error.message;
            showIssue(state, control, text("settings.apply.failed", "未应用 · $error$", { error: detail }), "error");
          }
        } finally {
          row?.removeAttribute("aria-busy");
          if (state.ticket === ticket) state.busy = false;
        }
      });
      applying.set(shadow, pending);
      void pending.then(() => {
        if (applying.get(shadow) === pending) applying.delete(shadow);
      });
    }

    scope.addEventListener("change", event => {
      if (!event.target.matches(selector)) return;
      onChange?.(event.target);
      commit(event.target);
    });
    scope.addEventListener("keydown", event => {
      const control = event.target;
      if (event.key !== "Enter" || event.isComposing || !control.matches(selector) ||
          !["text", "number"].includes(control.type)) return;
      event.preventDefault();
      commit(control);
    });

    return function syncAppliedValue(control, value) {
      const id = key(control);
      const display = control.type === "checkbox" ? value : String(value);
      saved.set(id, display);
      appliedControls.set(control, display);
      if (groups.get(group(control))?.draft.has(id)) return;
      if (control.type === "checkbox") control.checked = display;
      else control.value = display;
      acceptEdit(control);
    };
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

  const siteOriginLabel = () => text("settings_site_removeOrigin", "移除 Origin");
  function siteOriginInput({ pattern, checked, immediate } = {}) {
    const hint = text("settings_site_originHint", "同一协议和域名共用，授权、获取模型、测试或保存时生效");
    const attrs = pattern
      ? `${immediate ? 'data-aw="site-origin"' : "data-site-origin"} aria-label="${escAttr(siteOriginLabel() + " " + pattern.slice(0, -2))}" ${checked ? "checked" : ""}`
      : `data-site-origin disabled title="${escAttr(hint)}"`;
    return `<span class="switch form-switch"><input class="switch-input" type="checkbox" role="switch" ${attrs}><span class="knob switch-knob" aria-hidden="true"></span></span>${pattern ? "" : '<small role="alert" data-site-origin-error></small>'}`;
  }

  async function siteOriginPolicy(change) {
    const result = await globalThis.STMessageBus.request({
      type: "SITE_ORIGIN_POLICY", action: change ? "set" : "read", ...change,
    }, { expectSuccess: true, logFailures: false });
    return result.value;
  }

  /** 表单只暂存当前域名的显式选择，授权成功才写入，避免用旧表单覆盖其他入口的新设置 */
  function bindSiteOrigin(node, address) {
    const input = node.querySelector("[data-site-origin]");
    const pattern = () => globalThis.STAI.hostPermissionPattern(address());
    const problem = node.querySelector("[data-site-origin-error]");
    problem.textContent = "";
    let current, policy, initial;
    const confirmed = new Map();
    function refresh() {
      const next = pattern();
      if (policy && current === next) return;
      current = next;
      initial = confirmed.get(next) ?? (policy && (policy.enabled.includes(next) || (next === policy.index && !policy.sites.includes(next))));
      input.checked = Boolean(initial);
      input.disabled = !policy || !next || globalThis.STAI.fixedHostPermission(next, policy.fixed);
      input.toggleAttribute("data-site-unavailable", input.disabled);
    }
    async function load() {
      try {
        policy = await siteOriginPolicy();
        current = undefined;
        refresh();
      } catch (error) {
        globalThis.STLoggerFactory.createLogger("settings", "site-origin").error("site-origin-read-failed", "读取域名 Origin 设置失败", { error });
        problem.textContent = error.message;
      }
    }
    refresh();
    void load();
    const changed = () => Boolean(policy) && input.checked !== initial;
    const value = () => policy ? input.checked : undefined;
    // 独立授权页已在后台提交，回填确认值时不能重放原表单的提交
    function accept(pattern, enabled) {
      confirmed.set(pattern, enabled);
      if (current === pattern) input.checked = initial = enabled;
    }
    function pending() {
      if (!changed()) return;
      const change = { pattern: current, enabled: input.checked };
      return async () => {
        policy = await siteOriginPolicy(change);
        confirmed.delete(change.pattern);
        if (current === change.pattern) initial = change.enabled;
      };
    }
    return { refresh, changed, pending, input, value, accept };
  }

  const api = Object.freeze({ siteOriginLabel, siteOriginInput, siteOriginPolicy, bindSiteOrigin, fieldInput, label, localizedField, optionHtml, credentialMask, showCredentialMask, setSavedCredential, credentialValue,
    recordEdit, acceptEdit, hasEdits, bindAutoApply, waitForAutoApply, editableCredential });
  globalThis.STSettingsFields = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
