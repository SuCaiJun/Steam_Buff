/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 网页游戏信息编辑弹窗
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const { text, splitAliasDraft } = root.STAppTitleNames;
  const NOTE_MAX = 2000;
  const MODAL_ID = "st-title-custom-name-modal";
  const EDITOR_CSS = `
      #st-title-custom-name-modal {
        box-sizing: border-box;
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100%;
        max-width: none;
        max-height: none;
        margin: 0;
        border: 0;
        z-index: var(--st-z-index-max);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: var(--st-color-overlay);
        color: var(--st-color-text-primary);
        font-family: Motiva Sans, Arial, Helvetica, sans-serif;
      }
      #st-title-custom-name-modal[hidden] {
        display: none;
      }
      #st-title-custom-name-modal .st-title-custom-name-panel {
        box-sizing: border-box;
        color-scheme: dark;
        width: min(640px, calc(100vw - 48px));
        height: auto;
        max-height: calc(100vh - 48px);
        min-width: 0;
        display: grid;
        grid-template-rows: auto minmax(0, 1fr) auto;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 6px;
        background: var(--st-color-steam-property-window);
        box-shadow: var(--st-shadow-panel-large);
        overflow: hidden;
      }
      #st-title-custom-name-modal .st-title-custom-name-head {
        display: flex;
        align-items: center;
        gap: 16px;
        min-width: 0;
        padding: 16px 24px;
        border-bottom: 1px solid var(--st-color-surface-inset-hover);
      }
      #st-title-custom-name-modal h3 {
        flex: 1;
        margin: 0;
        color: var(--st-color-white);
        font-size: 16px;
        font-weight: 600;
        letter-spacing: 0;
      }
      #st-title-custom-name-modal .st-title-custom-name-tabs {
        display: flex;
        gap: 4px;
        align-items: center;
      }
      #st-title-custom-name-modal .st-title-custom-name-tabs button {
        min-width: 56px;
        min-height: 36px;
        border: 0;
        border-bottom: 2px solid transparent;
        padding: 0 12px;
        color: var(--st-color-text-muted);
        background: transparent;
        font-size: 13px;
        font-weight: 500;
      }
      #st-title-custom-name-modal .st-title-custom-name-tabs button[data-locked]::before {
        content: ""; display:inline-block; width:14px; height:14px; margin-inline-end:5px;
        vertical-align:-2px; background:currentColor;
        mask:var(--st-tab-lock) center / contain no-repeat;
      }
      #st-title-custom-name-modal .st-title-custom-name-lock {
        display:grid; gap:12px; padding:36px 12px; justify-items:center; text-align:center;
        color:var(--st-color-text-muted); font-size:14px;
      }
      #st-title-custom-name-modal .st-title-custom-name-lock strong { color:var(--st-color-white); font-size:16px; }
      #st-title-custom-name-modal .st-title-custom-name-lock a { color:var(--st-color-primary); }
      #st-title-custom-name-modal .st-title-custom-name-tabs button.active {
        color: var(--st-color-white);
        border-bottom-color: var(--st-color-primary);
      }
      #st-title-custom-name-modal .st-title-custom-name-close {
        width: 28px;
        height: 28px;
        min-height: 28px;
        margin-left: 0;
        border: 0;
        border-radius: 4px;
        padding: 0;
        color: var(--st-color-text-muted);
        background: transparent;
        font-size: 18px;
        line-height: 28px;
      }
      #st-title-custom-name-modal .st-title-custom-name-close:hover {
        color: var(--st-color-text-primary);
        background: var(--st-color-border-light);
      }
      #st-title-custom-name-modal .st-title-custom-name-body {
        min-height: 0;
        overflow: auto;
        padding: 24px;
        overscroll-behavior: contain;
      }
      #st-title-custom-name-modal [data-title-custom-name-panel][hidden] {
        display: none;
      }
      #st-title-custom-name-modal [data-title-custom-name-panel] {
        min-height: 0;
      }
      #st-title-custom-name-modal .st-title-custom-name-card {
        display: grid;
        gap: 24px;
      }
      #st-title-custom-name-modal .st-title-custom-name-meta {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 16px;
        margin-bottom: 24px;
        border-bottom: 1px solid var(--st-color-border-light);
        padding-bottom: 16px;
      }
      #st-title-custom-name-modal .st-title-custom-name-meta-item {
        min-width: 0;
        display: grid;
        gap: 4px;
        color: var(--st-color-text-muted);
        font-size: 12px;
        line-height: 1.5;
      }
      #st-title-custom-name-modal [data-title-custom-name-meta="steamName"] {
        grid-column: 1;
        grid-row: 1;
      }
      #st-title-custom-name-modal [data-title-custom-name-meta="appid"] {
        grid-column: 2;
        grid-row: 1;
        text-align: right;
      }
      #st-title-custom-name-modal output {
        color: var(--st-color-text-secondary);
        font-size: 13px;
        overflow-wrap: anywhere;
      }
      #st-title-custom-name-modal label {
        min-width: 0;
        display: grid;
        gap: 8px;
        margin: 0;
        color: var(--st-color-text-secondary);
        font-size: 13px;
      }
      #st-title-custom-name-modal .st-title-custom-name-field {
        color: var(--st-color-text-secondary);
        line-height: 1.4;
      }
      #st-title-custom-name-modal .st-title-custom-name-control {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 7px;
        justify-content: flex-start;
      }
      #st-title-custom-name-modal input,
      #st-title-custom-name-modal textarea {
        box-sizing: border-box;
        width: 100%;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 5px;
        background: var(--st-color-bg-input);
        color: var(--st-color-text-primary);
        padding: 0 12px;
        outline: none;
        font-size: 13px;
        font-family: inherit;
      }
      #st-title-custom-name-modal input {
        height: 36px;
      }
      #st-title-custom-name-modal input:focus,
      #st-title-custom-name-modal textarea:focus {
        border-color: var(--st-color-primary);
      }
      #st-title-custom-name-modal textarea {
        width: 100%;
        min-height: 220px;
        padding: 10px 12px;
        resize: vertical;
        line-height: 1.45;
      }
      #st-title-custom-name-modal .st-title-custom-name-note-wrap {
        width: 100%;
        position: relative;
        display: block;
      }
      #st-title-custom-name-modal .st-title-custom-name-clear-note {
        position: static;
        min-height: 20px;
        height: 20px;
        border: 0;
        padding: 0;
        background: transparent;
        color: var(--st-color-text-muted);
        font-size: 12px;
        line-height: 20px;
      }
      #st-title-custom-name-modal .st-title-custom-name-clear-note:hover {
        color: var(--st-color-badge-blue-text);
      }
      #st-title-custom-name-modal input:disabled {
        color: var(--st-color-text-muted);
        background: var(--st-color-surface-control);
      }
      #st-title-custom-name-modal .st-title-custom-name-count {
        flex: 1;
        min-width: 0;
        text-align: right;
        color: var(--st-color-text-muted);
        font-size: 12px;
      }
      #st-title-custom-name-modal .st-title-custom-name-note-meta {
        width: 100%;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        margin-top: 8px;
      }
      #st-title-custom-name-modal .st-title-custom-name-switch {
        position: relative;
        width: 40px;
        height: 22px;
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
      }
      #st-title-custom-name-modal .st-title-custom-name-switch input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }
      #st-title-custom-name-modal .st-title-custom-name-switch input:disabled {
        cursor: not-allowed;
      }
      #st-title-custom-name-modal .st-title-custom-name-switch input:disabled + span {
        opacity: .48;
      }
      #st-title-custom-name-modal .st-title-custom-name-switch span {
        width: 40px;
        height: 22px;
        border-radius: 11px;
        background: var(--st-color-border-hover);
        transition: background-color .15s ease;
      }
      #st-title-custom-name-modal .st-title-custom-name-switch span::after {
        content: "";
        position: absolute;
        left: 2px;
        top: 2px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: var(--st-color-white);
        transition: transform .15s ease;
      }
      #st-title-custom-name-modal .st-title-custom-name-switch input:checked + span {
        background: var(--st-color-primary);
      }
      #st-title-custom-name-modal .st-title-custom-name-switch input:checked + span::after {
        transform: translateX(18px);
      }
      #st-title-custom-name-modal .st-title-custom-name-desc {
        color: var(--st-color-text-muted);
        font-size: 12px;
        line-height: 1.4;
      }
      #st-title-custom-name-modal .st-title-custom-name-alias-box {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      #st-title-custom-name-modal .st-title-custom-name-alias-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      #st-title-custom-name-modal .st-title-custom-name-alias-tags:empty,
      #st-title-custom-name-modal .st-title-custom-name-msg:empty {
        display: none;
      }
      #st-title-custom-name-modal .st-title-custom-name-alias-chip {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        max-width: 100%;
        padding: 4px 8px;
        border: 1px solid var(--st-color-border-normal, var(--st-color-white-alpha-08));
        border-radius: 4px;
        background: var(--st-color-bg-input, var(--st-color-surface-control));
        color: var(--st-color-text-primary);
        overflow-wrap: anywhere;
      }
      #st-title-custom-name-modal .st-title-custom-name-alias-del {
        min-width: 0;
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--st-color-text-muted);
        cursor: pointer;
      }
      #st-title-custom-name-modal .st-title-custom-name-msg {
        min-height: 20px;
        padding: 16px 0 0;
        color: var(--st-color-text-muted);
        font-size: 12px;
      }
      #st-title-custom-name-modal .st-title-custom-name-actions {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 10px;
        border-top: 1px solid var(--st-color-border-light);
        padding: 16px 24px;
      }
      #st-title-custom-name-modal button {
        min-width: 0;
        height: 32px;
        border: 1px solid var(--st-color-border-normal);
        border-radius: 5px;
        padding: 0 18px;
        color: var(--st-color-text-primary);
        background: var(--st-color-surface-subtle);
        cursor: pointer;
        font-size: 13px;
        font-weight: 500;
        font-family: inherit;
        line-height: 30px;
      }
      #st-title-custom-name-modal button.primary {
        border-color: transparent;
        color: var(--st-dialog-primary-color, var(--st-color-white));
        background: var(--st-gradient-primary-vertical);
        box-shadow: var(--st-shadow-button-primary);
      }
      #st-title-custom-name-modal button:hover {
        border-color: var(--st-color-border-hover);
        background: var(--st-color-surface-subtle-hover);
      }
      #st-title-custom-name-modal button.primary:hover {
        filter: brightness(1.1);
        background: var(--st-gradient-primary-vertical);
      }
      @media (max-width: 600px) {
        #st-title-custom-name-modal {
          padding: 16px;
        }
        #st-title-custom-name-modal .st-title-custom-name-panel {
          width: calc(100vw - 32px);
          max-height: calc(100vh - 32px);
        }
        #st-title-custom-name-modal .st-title-custom-name-head {
          flex-wrap: wrap;
          gap: 8px;
          padding: 16px;
        }
        #st-title-custom-name-modal .st-title-custom-name-tabs {
          order: 3;
          flex-basis: 100%;
        }
        #st-title-custom-name-modal .st-title-custom-name-body {
          padding: 16px;
        }
        #st-title-custom-name-modal .st-title-custom-name-actions {
          padding: 16px;
        }
      }
    #st-title-custom-name-modal [data-title-custom-name-panel="community"] { gap:10px }
    #st-title-custom-name-modal [data-title-custom-name-panel="community"] [role=status]:empty { display:none }
    #st-title-custom-name-modal [data-title-custom-name-panel="community"] [role=status] { overflow-wrap:anywhere }
    #st-title-custom-name-modal .st-community-row {
      display:flex; gap:8px; align-items:center; flex-wrap:wrap; padding:8px 0;
      border-bottom:1px solid var(--st-color-border-normal);
    }
    #st-title-custom-name-modal .st-community-row > span { flex:1 1 148px; overflow-wrap:anywhere }
    #st-title-custom-name-modal .st-community-row input { flex:1 1 160px; min-width:0 }
    #st-title-custom-name-modal .st-community-row [aria-pressed=true] { color:var(--st-color-steam-blue) }
    #st-title-custom-name-modal .st-community-row button { min-width:0; padding:4px 12px }
    #st-title-custom-name-modal .st-community-row strong { overflow-wrap:anywhere }
    #st-title-custom-name-modal .st-community-row select { color:inherit; background:var(--st-color-bg-input); padding:6px }
    #st-title-custom-name-modal [hidden] { display:none }
  `;

  function i18n(key, fallback, params) {
    return root.STI18n.text(key, fallback, params);
  }

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function attr(value) {
    return esc(value).replace(/'/g, "&#39;");
  }

  /** 共用编辑器 UI。请求与保存后的页面更新由各入口按当前会话提供 */
  // 编辑器随账号切换卸载。同一账号在本页再次打开游戏时取回未提交的输入
  function create({ domain, feature, log, post, loadName, getNote, saveNote, onNameSaved, onClose }) {
    const dom = root.STDomUtils;
    let context = null;
    let modalSeq = 0;
    function markEdit() {
      context.edit.mark();
    }

    // 暂时不能编辑的字段不回填，也不随另一标签的保存或取消清除
    function lockedDraft(ctx) {
      if (!ctx.edit.value || (ctx.canName && ctx.canNote)) return {};
      return Object.fromEntries(Object.entries(ctx.edit.value).filter(([field]) =>
        field === "note" ? !ctx.canNote : !ctx.canName));
    }

    function preserveDraft() {
      const modal = document.getElementById(MODAL_ID);
      if (modal && context?.edit.dirty) {
        const draft = lockedDraft(context);
        for (const name of ["input", "alias-input", "note", "alias"]) {
          const input = modal.querySelector("[data-title-custom-name-" + name + "]");
          if (input.hasAttribute("data-title-custom-name-user-touched")) {
            draft[name] = name === "alias" ? aliasList(modal) : input.value;
          }
        }
        if (Object.keys(draft).length) context.edit.keep(draft);
        else context.edit.clear();
      }
      closeModal();
    }

    function setTrustedTemplate(element, html, reason) {
      dom.setTrustedHTML(element, dom.trustedHTML(html, reason));
    }

    function setMsg(message) {
      const el = document.querySelector(`#${MODAL_ID} [data-editor-status]`);
      if (el) el.textContent = message || "";
    }

    function toast(message) {
      setMsg("");
      return root.STFeedback.show(document.body, { message });
    }

    function prepareTabs(modal, ctx) {
      const device = ctx.ownerId.startsWith("V2:");
      for (const [key, allowed, feature] of [["base", ctx.canName, "customNames"], ["note", ctx.canNote, "gameNotes"]]) {
        const tab = modal.querySelector('[data-title-custom-name-tab="' + key + '"]');
        tab.hidden = !device && !allowed;
        if (!device) continue;
        tab.textContent = root.STI18n.t("settings.account.feature." + feature + ".name");
        if (allowed) continue;
        tab.dataset.locked = "";
        tab.style.setProperty("--st-tab-lock", 'url("' + root.chrome.runtime.getURL("images/tabler/lock.svg") + '")');
        tab.title = root.STI18n.t(ctx.usage === null ? "settings.account.device.pending" : "settings.account.deniedRight");
        tab.setAttribute("aria-label", tab.textContent + " · " + tab.title);
        const panel = document.createElement("div");
        panel.className = "st-title-custom-name-lock";
        panel.dataset.titleCustomNamePanel = key + "-locked";
        const title = document.createElement("strong");
        title.textContent = tab.textContent;
        panel.append(title, tab.title);
        if (ctx.usage !== null) {
          const link = document.createElement("a");
          link.href = root.STConfig.urls.buffAccount;
          link.rel = "noopener noreferrer";
          link.target = "_blank";
          link.textContent = root.STI18n.t("settings.account.benefits.ways");
          panel.append(link);
        }
        modal.querySelector("[data-editor-status]").before(panel);
      }
    }

    function updateSave(modal) {
      const tab = modal.dataset.activeTab;
      const save = modal.querySelector("[data-title-custom-name-save]");
      save.hidden = tab === "community" || tab.endsWith("-locked");
      save.disabled = save.hidden || modal._stSaving || (tab === "base" && context.ownerId.startsWith("V2:") && (!modal._stAliasesReady || modal._stDlcDenied))
        || (tab === "note" && modal.querySelector("[data-title-custom-name-note]").disabled);
    }

    function setTab(modal, tab) {
      modal.querySelectorAll("[data-title-custom-name-tab]").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.titleCustomNameTab === tab);
      });
      if (modal.querySelector(".st-title-custom-name-tabs .active").hasAttribute("data-locked")) tab += "-locked";
      modal.querySelectorAll("[data-title-custom-name-panel]").forEach(panel => {
        panel.hidden = panel.dataset.titleCustomNamePanel !== tab;
      });
      modal.dataset.activeTab = tab;
      updateSave(modal);
      setMsg("");
    }

    // 已保存别名按完整字符串保留，不再按空格或逗号重新拆开
    function aliasList(modal) {
      return modal._stAliases.slice();
    }

    function setAliasList(modal, aliases) {
      if (!modal) {
        return;
      }
      modal._stAliases = aliases.slice();
      renderAliasTags(modal);
    }

    function renderAliasTags(modal) {
      const host = modal?.querySelector("[data-title-custom-name-alias-host]");
      const input = modal?.querySelector("[data-title-custom-name-alias-input]");
      if (!host) {
        return;
      }
      host.textContent = "";
      const aliases = aliasList(modal);
      for (const alias of aliases) {
        const chip = document.createElement("span");
        chip.className = "st-title-custom-name-alias-chip";
        const label = document.createElement("span");
        label.textContent = alias;
        const del = document.createElement("button");
        del.type = "button";
        del.className = "st-title-custom-name-alias-del";
        del.dataset.titleCustomNameAliasDel = alias;
        del.setAttribute("aria-label", i18n("common.delete", "删除"));
        del.textContent = "×";
        chip.append(label, del);
        host.appendChild(chip);
      }
      if (input) input.disabled = !modal._stAliasesReady;
    }

    function updateCount(modal) {
      const textarea = modal.querySelector("[data-title-custom-name-note]");
      const count = modal.querySelector("[data-title-custom-name-count]");
      if (textarea && count) {
        count.textContent = i18n("store.titleCustomName.remaining", "剩余 $remaining$ / $limit$", {
          remaining: Math.max(0, NOTE_MAX - textarea.value.length),
          limit: NOTE_MAX,
        });
      }
    }

    function currentModalContext(modal) {
      return modal && !modal.hidden ? context : null;
    }

    function modalLoadCurrent(modal, appid, loadSeq) {
      return !!modal
        && !modal.hidden
        && modal.dataset.loadSeq === loadSeq
        && Number(modal.dataset.appid) === Number(appid);
    }

    function baseFields(ctx, currentName, currentAlias = "") {
      return [
        { id: "appid", label: "APPID", type: "text", value: String(ctx.appid || ""), readonly: true },
        { id: "steamName", label: i18n("store.titleCustomName.steamName", "Steam 原名"), type: "text", value: ctx.steamTitle || "", readonly: true },
        { id: "customName", label: i18n("store.titleCustomName.customName", "自定义名称"), type: "text", value: currentName || "", attr: "data-title-custom-name-input" },
        {
          id: "alias",
          label: i18n("store.titleCustomName.customAlias", "自定义别名"),
          type: "alias-tags",
          value: currentAlias || "",
          attr: "data-title-custom-name-alias",
          desc: i18n("store.titleCustomName.aliasDescription", "别名功能只针对steam商店页面搜索生效，添加别名后，可在steam商店搜索框中使用别名查找该游戏。"),
        },
      ];
    }

    function baseFieldHtml(field) {
      const common = `${field.attr || ""} data-title-custom-name-field="${attr(field.id)}"`;
      if (field.readonly) {
        return `<div class="st-title-custom-name-meta-item" data-title-custom-name-meta="${attr(field.id)}"><span id="st-title-custom-name-label-${attr(field.id)}">${esc(field.label)}</span><output ${common} aria-labelledby="st-title-custom-name-label-${attr(field.id)}">${esc(field.value)}</output></div>`;
      }
      if (field.type === "alias-tags") {
        return `
          <label>
            <span class="st-title-custom-name-field">${esc(field.label)}</span>
            <span class="st-title-custom-name-control">
              <span class="st-title-custom-name-alias-box">
                <span class="st-title-custom-name-alias-tags" data-title-custom-name-alias-host></span>
                <input type="text" data-title-custom-name-alias-input placeholder="${attr(i18n("store.titleCustomName.aliasHint", "回车或空格添加"))}">
                <input type="hidden" value="${attr(field.value)}" ${common}>
              </span>
              ${field.desc ? `<span class="st-title-custom-name-desc">${esc(field.desc)}</span>` : ""}
            </span>
          </label>
        `;
      }
      if (field.type === "switch") {
        const disabled = field.disabled ? "disabled" : "";
        return `
          <label>
            <span class="st-title-custom-name-field">${esc(field.label)}</span>
            <span class="st-title-custom-name-control">
              <span class="st-title-custom-name-switch">
                <input type="checkbox" ${common} ${field.checked ? "checked" : ""} ${disabled} role="switch" aria-checked="${field.checked ? "true" : "false"}" aria-disabled="${field.disabled ? "true" : "false"}">
                <span aria-hidden="true"></span>
              </span>
              ${field.desc ? `<span class="st-title-custom-name-desc">${esc(field.desc)}</span>` : ""}
            </span>
          </label>
        `;
      }
      return `
        <label>
          <span class="st-title-custom-name-field">${esc(field.label)}</span>
          <span class="st-title-custom-name-control">
            <input type="text" value="${attr(field.value)}" ${field.placeholder ? `placeholder="${attr(field.placeholder)}"` : ""} ${common}>
            ${field.desc ? `<span class="st-title-custom-name-desc">${esc(field.desc)}</span>` : ""}
          </span>
        </label>
      `;
    }

    // 其他设备可能已经腾出名额，概览仅用于提示。实际新增由服务端判定，旧记录与别名仍能维护
    function quotaText(key, { used, quota }) {
      if (quota <= 0 || used < quota) return "";
      return key === "customNames"
        ? i18n("settings.account.device.namesFull", "自定义名称已达上限，仍可编辑已有名称或单独修改别名。")
        : i18n("settings.account.device.notesFull", "备注已达上限，仍可修改和删除已有备注。");
    }

    function quotaHint(ctx, key) {
      if (!ctx.ownerId.startsWith("V2:")) return "";
      const message = quotaText(key, ctx.usage[key]);
      return `<div class="st-title-custom-name-msg" data-capacity ${message ? "" : "hidden"}>${esc(message)}</div>`;
    }

    function modalTemplate(ctx, currentName, currentAlias = "") {
      const fields = baseFields(ctx, currentName, currentAlias);
      const remaining = i18n("store.titleCustomName.remaining", "剩余 $remaining$ / $limit$", {
        remaining: NOTE_MAX,
        limit: NOTE_MAX,
      });
      return `
        <div class="st-title-custom-name-panel">
          <div class="st-title-custom-name-head">
            <h3 id="st-title-custom-name-dialog-title">${esc(i18n("store.titleCustomName.dialogTitle", "编辑游戏信息"))}</h3>
            <div class="st-title-custom-name-tabs">
              <button type="button" class="active" data-title-custom-name-tab="base">${esc(i18n("store.titleCustomName.baseTab", "基础"))}</button>
              <button type="button" data-title-custom-name-tab="note">${esc(i18n("store.titleCustomName.noteTab", "备注"))}</button>
              ${ctx.ownerId.startsWith("V2:") ? '<button type="button" data-title-custom-name-tab="community">' + esc(i18n("buff_community", "社区名称")) + '</button>' : ""}
            </div>
            <button type="button" class="st-title-custom-name-close" data-title-custom-name-close title="${attr(i18n("common.close", "关闭"))}">×</button>
          </div>
          <div class="st-title-custom-name-body">
            <div class="st-title-custom-name-meta">
              ${fields.filter((field) => field.readonly).map(baseFieldHtml).join("")}
            </div>
            <div class="st-title-custom-name-card" data-title-custom-name-panel="base">
              ${fields.filter((field) => !field.readonly).map(baseFieldHtml).join("")}
              ${ctx.canName ? quotaHint(ctx, "customNames") : ""}
            </div>
            <div class="st-title-custom-name-card" data-title-custom-name-panel="note" hidden>
              <label>
                <span class="st-title-custom-name-field">${esc(i18n("store.titleCustomName.gameNote", "游戏备注"))}</span>
                <span class="st-title-custom-name-control">
                  <span class="st-title-custom-name-note-wrap">
                    <textarea disabled maxlength="${NOTE_MAX}" data-title-custom-name-note placeholder="${attr(i18n("store.titleCustomName.notePlaceholder", "支持 BBCode，例如 [b]粗体[/b]、[url=https://example.com]链接[/url]"))}"></textarea>
                    <span class="st-title-custom-name-note-meta">
                      <button type="button" disabled class="st-title-custom-name-clear-note" data-title-custom-name-clear-note title="${attr(i18n("store.titleCustomName.clearNote", "清空备注"))}">${esc(i18n("common.clear", "清空"))}</button>
                      <span role="status" data-note-load-status>${esc(i18n("common.loading", "加载中..."))}</span>
                      <span class="st-title-custom-name-count" data-title-custom-name-count>${esc(remaining)}</span>
                    </span>
                  </span>
                </span>
              </label>
              ${ctx.canNote ? quotaHint(ctx, "gameNotes") : ""}
            </div>
            <div class="st-title-custom-name-card" data-title-custom-name-panel="community" hidden></div>
            <div class="st-title-custom-name-msg" role="status" data-editor-status></div>
          </div>
          <div class="st-title-custom-name-actions">
            <button type="button" data-title-custom-name-close>${esc(i18n("common.cancel", "取消"))}</button>
            <button type="button" class="primary" data-title-custom-name-save>${esc(i18n("common.save", "保存"))}</button>
          </div>
        </div>
      `;
    }

    function populateModalValues(modal, ctx, currentName, currentAlias = "") {
      const values = {
        appid: String(ctx.appid || ""),
        steamName: ctx.steamTitle || "",
        customName: currentName || "",
        alias: currentAlias || "",
      };
      Object.entries(values).forEach(([id, value]) => {
        const input = modal.querySelector(`[data-title-custom-name-field="${id}"]`);
        if (input) {
          input.value = String(value || "");
        }
      });
    }

    async function openModal(source, initialTab = "base") {
      if (!source?.appid) return;
      const activeTab = initialTab === "note" ? "note" : "base";
      const openSeq = ++modalSeq;
      const errors = new Set();
      let nameReadError = null;
      let item = source.canName ? source.item : null;
      if (source.canName && !item && !source.ownerId.startsWith("V2:")) {
        try {
          item = await loadName(source.appid, source);
          if (openSeq !== modalSeq) return;
        } catch (error) {
          if (error?.code === "request-obsolete" || error?.code === "owner-changed") throw error;
          root.STLoggerFactory.reportError(error, { domain, feature, event: "open-modal-failed", message: "打开名称编辑窗口失败", level: "warn", phase: "openModal" });
          if (openSeq !== modalSeq) return;
          nameReadError = error;
          errors.add(error?.message || String(error));
        }
      }
      root.STComponents.ensureStyle("st-title-custom-name-editor-style", EDITOR_CSS);
      let modal = document.getElementById(MODAL_ID);
      if (!modal) {
        modal = document.createElement("dialog");
        modal.id = MODAL_ID;
        modal.hidden = true;
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-labelledby", "st-title-custom-name-dialog-title");
        modal.addEventListener("click", onModalClick);
        modal.addEventListener("input", onModalInput);
        modal.addEventListener("keydown", onModalKey);
        modal.addEventListener("cancel", event => {
          event.preventDefault();
          discardDraft();
        });
        document.body.appendChild(modal);
      }
      const steamTitle = text(item?.steam_name) || source.steamTitle || "";
      const current = text(item?.mine);
      const edit = root.STAuthSession.editDraft(source.ownerId, ["game", source.appid]);
      const draft = edit.value;
      context = { ...source, edit, steamTitle, trigger: source.trigger || document.activeElement };
      modal._stAliasesReady = false;
      modal._stNameBase = null;
      modal._stDlcDenied = false;
      modal._stNameReadError = nameReadError;
      modal._stSaving = false;
      modal.dataset.appid = String(source.appid);
      modal.dataset.steamTitle = steamTitle;
      modal.dataset.mode = source.mode || "detail";
      modal.dataset.loadSeq = String(openSeq);
      modal._stAliases = [];
      const loadSeq = modal.dataset.loadSeq;
      setTrustedTemplate(modal, modalTemplate({ ...source, steamTitle }, current, ""), "title-custom-name-modal-static-template");
      populateModalValues(modal, { ...source, steamTitle }, current, "");
      renderAliasTags(modal);
      if (draft && source.canName) {
        markEdit();
        for (const name of ["input", "alias-input"]) {
          if (!Object.hasOwn(draft, name)) continue;
          const input = modal.querySelector("[data-title-custom-name-" + name + "]");
          input.value = draft[name];
          input.setAttribute("data-title-custom-name-user-touched", "1");
        }
        setMsg(i18n("settings.account.draft", "已恢复本页草稿，请核对云端记录后再保存。"));
      }
      prepareTabs(modal, source);
      setTab(modal, activeTab);
      modal.hidden = false;
      if (!modal.open) modal.showModal();
      const initialFocus = modal.querySelector(activeTab === "note" ? "[data-title-custom-name-note]" : "[data-title-custom-name-input]");
      (initialFocus.disabled || modal.dataset.activeTab !== activeTab
        ? modal.querySelector(".st-title-custom-name-tabs .active") : initialFocus).focus();
      if (domain === "store") root.STStore?.gamepad?.bindForm(modal);
      log.info("title-custom-name-modal-open-success", "游戏信息弹窗已打开", {
        appid: source.appid,
        mode: source.mode || "detail",
        activeTab,
        hasCachedName: !!item?.name,
        path: location.pathname,
      });
      // 同次打开的名称、别名和备注读取完成后，只展示一份错误汇总
      await Promise.all([source.canName && modalAlias(source.appid, source).then(({ aliases, name, previous, category }) => {
        if (!modalLoadCurrent(modal, source.appid, loadSeq)) return;
        if (source.ownerId.startsWith("V2:")) {
          // 保留真实原值，打开期间输入的草稿和撤销操作都不能替代它
          modal._stNameBase = { custom_name: name, aliases };
          // 未建个人记录时没有可信商品分类，首次保存交由服务端核权
          const capacity = modal.querySelector('[data-title-custom-name-panel="base"] [data-capacity]');
          if (category === "dlc") {
            const { used, quota } = source.usage.dlcNames;
            modal._stDlcDenied = quota === null || quota === 0;
            capacity.textContent = modal._stDlcDenied ? i18n("steam.dlcNames.disabled", "当前权益未开放 DLC 名称")
              : i18n("steam.dlcNames.quota", "DLC 用量") + " " + used + " / " + (quota === -1 ? "∞" : quota);
            capacity.hidden = false;
          } else if (!category) capacity.hidden = true;
          const field = modal.querySelector("[data-title-custom-name-input]");
          if (!field.hasAttribute("data-title-custom-name-user-touched")) field.value = name;
          if (previous && modal.dataset.activeTab === "base") {
            setMsg(previous.status === "waiting_catalog" ? i18n("buff_catalog", "上次提交正在等待游戏资料入库")
              : ["saved", "unchanged"].includes(previous.status) ? i18n("buff_confirmed", "上次提交已确认，已读取云端名称")
              : i18n("buff_unconfirmed", "上次提交尚未确认保存，请核对云端名称"));
          }
          if (modal.dataset.activeTab === "base" && !modal._stSaving)
            modal.querySelector("[data-title-custom-name-save]").disabled = modal._stDlcDenied;
        }
        const input = modal.querySelector("[data-title-custom-name-alias]");
        if (!input || input.hasAttribute("data-title-custom-name-user-touched")) return;
        modal._stAliasesReady = true;
        if (draft?.alias) input.setAttribute("data-title-custom-name-user-touched", "1");
        setAliasList(modal, draft?.alias || aliases);
      }).catch(error => {
        root.STLoggerFactory.reportError(error, { domain, feature, event: "open-modal-failed", message: "打开名称编辑窗口失败", level: "error", phase: "openModal" });
        errors.add(error?.message || String(error));
      }), source.canNote && getNote(source.appid, source).then(note => {
        if (!modalLoadCurrent(modal, source.appid, loadSeq)) return;
        const textarea = modal.querySelector("[data-title-custom-name-note]");
        textarea.disabled = false;
        modal.querySelector("[data-title-custom-name-clear-note]").disabled = false;
        modal.querySelector("[data-note-load-status]").textContent = "";
        if (modal.dataset.activeTab === "note" && !modal._stSaving) modal.querySelector("[data-title-custom-name-save]").disabled = false;
        // 只处理本次加载所属的 V2 编辑器，并发写入未核实时不提示名额已满
        if (source.ownerId.startsWith("V2:") && note.localUsage) {
          const hint = modal.querySelector('[data-title-custom-name-panel="note"] [data-capacity]');
          hint.textContent = note.localUsage.pending ? "" : quotaText("gameNotes", note.localUsage);
          hint.hidden = !hint.textContent;
        }
        textarea.value = draft?.note ?? note.note;
        if (draft?.note !== undefined) textarea.setAttribute("data-title-custom-name-user-touched", "1");
        updateCount(modal);
      }).catch(error => {
        root.STLoggerFactory.reportError(error, { domain, feature, event: "open-modal-failed", message: "打开名称编辑窗口失败", level: "error", phase: "openModal" });
        if (modalLoadCurrent(modal, source.appid, loadSeq)) {
          modal.querySelector("[data-note-load-status]").textContent = error.message || String(error);
        }
        errors.add(error?.message || String(error));
      })]);
      if (errors.size && modalLoadCurrent(modal, source.appid, loadSeq)) void toast(Array.from(errors).join("\n"));
    }

    function closeModal() {
      modalSeq += 1;
      const prior = context;
      context = null;
      const modal = document.getElementById(MODAL_ID);
      if (modal && !modal.hidden) {
        modal.dataset.loadSeq = "";
        if (modal.open) modal.close();
        modal.hidden = true;
        if (prior?.trigger?.isConnected) prior.trigger.focus();
        log.info("title-custom-name-modal-close", "游戏信息弹窗已关闭", {
          appid: prior?.appid,
          mode: prior?.mode,
        });
      }
      onClose?.();
    }

    function discardDraft() {
      if (context) {
        const kept = lockedDraft(context);
        if (Object.keys(kept).length) context.edit.keep(kept);
        else context.edit.clear();
      }
      closeModal();
    }
    // 候选和投票仅在用户打开社区页签后读取，私人编辑不会触发公开操作
    function showCommunity(modal) {
      const ctx = context;
      const panel = modal.querySelector('[data-title-custom-name-panel="community"]');
      if (panel.childElementCount) return;
      const epoch = ctx.sessionKey ?? ctx.bound.identity.sessionKey;
      const bound = { version: "V2", epoch, ownerId: ctx.ownerId };
      const app = { appid: ctx.appid, locale: root.STBuff.locale };
      const live = () => context === ctx && modal.open;
      const el = (tag, value) => {
        const node = document.createElement(tag);
        if (value !== undefined) node.textContent = value;
        return node;
      };
      const button = (label, fn) => {
        const b = el("button", label);
        b.type = "button";
        b.addEventListener("click", fn);
        return b;
      };
      const row = () => {
        const node = el("div");
        node.className = "st-community-row";
        return node;
      };
      const list = el("div"), status = el("div");
      status.setAttribute("role", "status");
      const form = row(), kind = el("select"), input = el("input");
      kind.setAttribute("aria-label", i18n("buff_kind", "候选类型"));
      kind.append(new Option(i18n("buff_community", "社区名称"), "name"), new Option(i18n("buff_alias", "社区别名"), "alias"));
      input.type = "text";
      input.placeholder = i18n("buff_candidate", "公开候选名称");
      input.setAttribute("aria-label", input.placeholder);
      const own = modal.querySelector("[data-title-custom-name-input]");
      const copy = button(i18n("buff_mine", "使用我的名称"), () => { input.value = own.value; input.focus(); });
      const nameAction = element => {
        if (!ctx.canName) {
          element.disabled = true;
          element.title = modal.querySelector('[data-title-custom-name-tab="base"]').title;
        }
        return element;
      };
      nameAction(copy);
      const submit = button(i18n("buff_contribute", "公开提交"), () => {
        if (!input.value.trim()) { input.focus(); return; }
        void perform("contribute", { ...app, kind: kind.value, name: input.value.trim() });
      });
      form.append(kind, input, copy, submit);
      const summary = row(), tabs = row(), filters = row(), nav = row();
      const query = el("input");
      query.type = "search";
      query.placeholder = i18n("buff_findAlias", "搜索别名");
      query.setAttribute("aria-label", query.placeholder);
      const search = () => void perform("list", { view: "live", page: 1, keyword: query.value.trim() });
      filters.append(query, button(query.placeholder, search));
      query.addEventListener("keydown", event => {
        if (event.key === "Enter" && !event.isComposing) {
          event.preventDefault();
          search();
        }
      });
      const views = { name: i18n("buff_nameCandidates", "名称候选"), alias: i18n("buff_aliasCandidates", "别名候选"),
        live: i18n("buff_activeAliases", "生效别名") };
      let current = { view: "name", page: 1 }, info;
      for (const [view, title] of Object.entries(views)) {
        const tab = button(title, () => void perform("list", { view, page: 1 }));
        tab.dataset.view = view;
        tabs.append(tab);
      }
      filters.hidden = nav.hidden = summary.hidden = true;
      panel.append(summary, tabs, filters, status, list, nav, form);
      function render(result, target, focusId) {
        const { view, page } = target;
        const active = view === "live";
        const action = active ? "community/aliases" : "community/list";
        const items = root.STBuff.rows(result, action);
        root.STBuff.ensure(items.length === Math.max(0, Math.min(result.limit, result.total - (page - 1) * result.limit))
          && new Set(items.map(item => item.candidate_id)).size === items.length, action, result);
        const fragment = document.createDocumentFragment();
        if (!items.length) fragment.append(el("p", active ? i18n("buff_noAliases", "暂无匹配的别名") : i18n("buff_empty", "暂无候选")));
        for (const entry of items) {
          root.STBuff.ensure(typeof entry.name === "string" && typeof entry.candidate_id === "string"
            && Number.isSafeInteger(entry.votes) && (active || (entry.kind === view && typeof entry.supported === "boolean"
              && typeof entry.qualified === "boolean")), action, result);
          const line = row();
          line.append(el("span", entry.name), el("small", i18n("buff_votes", "$count$ 人支持", { count: entry.votes })
            + (!active && entry.qualified ? i18n("buff_qualified", " · 已达标") : "")));
          if (!active) {
            const vote = button(entry.supported ? i18n("buff_withdraw", "撤销支持") : i18n("buff_vote", "支持"), () => {
              void perform("vote", { candidate_id: entry.candidate_id, support: !entry.supported });
            });
            vote.setAttribute("aria-pressed", String(entry.supported));
            line.append(vote);
            if (entry.candidate_id === focusId) vote.dataset.refocus = "true";
          }
          if (view === "name") line.append(nameAction(button(i18n("buff_adopt", "设为我的名称"), () => {
            setTab(modal, "base");
            own.value = entry.name;
            own.dispatchEvent(new Event("input", { bubbles: true }));
            own.focus();
          })));
          fragment.append(line);
        }
        summary.replaceChildren(el("strong", info.name ?? i18n("buff_noName", "暂无社区名称")));
        if (info.aliases.length && !active) summary.append(el("span", info.aliases.join(" · ")));
        summary.hidden = false;
        for (const tab of tabs.children) {
          tab.setAttribute("aria-pressed", String(tab.dataset.view === view));
          if (tab.dataset.view === "live") tab.textContent = views.live + " (" + info.alias_count + ")";
        }
        if (active) query.value = target.keyword ?? "";
        if (!input.value) kind.value = view === "name" ? "name" : "alias";
        filters.hidden = !active;
        list.replaceChildren(fragment);
        nav.replaceChildren();
        nav.hidden = page === 1 && !result.has_more;
        if (page > 1) nav.append(button(i18n("common_previousPage", "上一页"), () => void perform("list", { ...target, page: page - 1 })));
        nav.append(el("small", page + " / " + Math.max(page, Math.ceil(result.total / result.limit))));
        if (result.has_more) nav.append(button(i18n("common_nextPage", "下一页"), () => void perform("list", { ...target, page: page + 1 })));
        current = target;
      }
      async function perform(op, data) {
        if (panel.inert) return;
        status.textContent = i18n("buff_processing", "正在处理…");
        const origin = document.activeElement;
        panel.inert = true;
        let submitted = false, contribution = "";
        const target = op === "list" ? data : op === "contribute" ? { view: data.kind, page: 1 } : current;
        try {
          const guard = () => { if (!live()) throw root.STBuff.ownerChanged(); };
          const request = (path, params) => root.STBuff.call(bound, "community/" + path, params, undefined, guard);
          const result = op === "list" ? null : await request(op, data);
          guard();
          if (op === "contribute") {
            root.STBuff.ensure(typeof result.candidate_id === "string" && typeof result.supported === "boolean", "community/contribute", result);
            submitted = true;
            contribution = result.supported ? i18n("buff_alreadySupported", "你已支持该候选") : i18n("buff_noVote", "已公开提交，尚未投票");
            input.value = "";
          } else if (op === "vote") {
            const candidate = result.candidate_id;
            root.STBuff.ensure(candidate === data.candidate_id && result.supported === data.support, "community/vote", result);
            submitted = true;
          }
          // 写入会影响主名、别名资格及票数。换页只读目标页，不自动遍历其余候选
          if (submitted || !info) {
            const value = await request("names", app);
            guard();
            root.STBuff.ensure(value.appid === app.appid && value.locale === app.locale
              && (value.name === null || typeof value.name === "string") && Array.isArray(value.aliases)
              && value.aliases.every(v => typeof v === "string") && Number.isSafeInteger(value.alias_count)
              && value.alias_count >= value.aliases.length, "community/names", value);
            info = value;
          }
          const page = await (target.view === "live"
            ? request("aliases", { ...app, page: target.page, ...(target.keyword ? { keyword: target.keyword } : {}) })
            : request("list", { ...app, kind: target.view, page: target.page }));
          guard();
          render(page, target, data.candidate_id);
          status.textContent = contribution;
        } catch (error) {
          if (!live()) return;
          // 写入成功后旧列表中的按钮方向和票数可能都已失效，只重读列表，不重复写入
          if (submitted) {
            info = undefined;
            summary.hidden = nav.hidden = true;
            list.replaceChildren();
          }
          status.textContent = (submitted ? i18n("buff_notUpdated", "已提交，列表未更新 · ") : "") + error.message;
          status.append(button(i18n("buff_refresh", "刷新列表"), () => void perform("list", target)));
          if (!["cancelled", "owner-changed"].includes(error.code)) log.error("community-name-failed", "社区名称操作失败", { error, phase: op });
        } finally {
          panel.inert = false;
          if (live() && !panel.hidden) {
            const focus = list.querySelector("[data-refocus]");
            if (focus) {
              focus.focus();
              delete focus.dataset.refocus;
            } else {
              // 翻页后原按钮随旧页移除，回到结果顶部并恢复搜索或页签焦点
              panel.closest(".st-title-custom-name-body").scrollTop = 0;
              const retry = status.querySelector("button");
              const next = retry || (origin === query && !filters.hidden ? query : tabs.querySelector('[aria-pressed="true"]'));
              if (next && (op !== "list" || panel.contains(origin) || !origin.isConnected)) next.focus({ preventScroll: true });
            }
          }
        }
      }
      void perform("list", current);
    }


    function onModalClick(event) {
      const modal = document.getElementById(MODAL_ID);
      if (!modal) return;
      const tab = event.target.closest("[data-title-custom-name-tab]");
      if (tab) {
        log.info("title-custom-name-tab-change", "游戏信息弹窗切换标签", {
          appid: Number(modal.dataset.appid) || 0,
          tab: tab.dataset.titleCustomNameTab || "base",
        });
        setTab(modal, tab.dataset.titleCustomNameTab || "base");
        if (modal.dataset.activeTab === "community") showCommunity(modal);
        return;
      }
      if (event.target.closest("[data-title-custom-name-close]")) {
        discardDraft();
        return;
      }
      if (event.target.closest("[data-title-custom-name-clear-note]")) {
        markEdit();
        const textarea = modal.querySelector("[data-title-custom-name-note]");
        if (textarea) {
          textarea.value = "";
          textarea.setAttribute("data-title-custom-name-user-touched", "1");
        }
        updateCount(modal);
        setMsg(i18n("store.titleCustomName.noteWillClear", "保存后将清空备注"));
        log.info("title-custom-name-note-clear-click", "用户点击清空游戏备注", {
          appid: Number(modal.dataset.appid) || 0,
        });
        return;
      }
      const aliasDel = event.target.closest("[data-title-custom-name-alias-del]");
      if (aliasDel) {
        markEdit();
        const next = aliasList(modal).filter((item) => item !== aliasDel.dataset.titleCustomNameAliasDel);
        setAliasList(modal, next);
        modal.querySelector("[data-title-custom-name-alias]")?.setAttribute("data-title-custom-name-user-touched", "1");
        return;
      }
      if (event.target.closest("[data-title-custom-name-save]:enabled")) {
        const appid = context?.appid;
        const loadSeq = modal.dataset.loadSeq;
        modal._stSaving = true;
        modal.querySelector("[data-title-custom-name-save]").disabled = true;
        const task = modal.dataset.activeTab === "note" ? saveNoteFromModal(false) : submitName();
        void task.catch(error => {
          root.STLoggerFactory.reportError(error, { domain, feature, event: "on-modal-click-failed", message: "处理名称编辑操作失败", level: "error", phase: "onModalClick" });
          if (!modalLoadCurrent(modal, appid, loadSeq)) return;
          if (["api_rate_limited", "quota_exhausted", "entitlement_denied", "api_disabled", "dlc_disabled", "dlc_not_configured", "dlc_quota_exhausted", "verification_required", "classification_conflict"].includes(error.code)) {
            return setMsg(error.message);
          }
          return toast(error?.message || String(error));
        }).finally(() => {
          if (!modalLoadCurrent(modal, appid, loadSeq)) return;
          modal._stSaving = false;
          updateSave(modal);
        });
      }
    }

    function onModalInput(event) {
      if (event.target.closest('[data-title-custom-name-panel="community"]')) return;
      if (event.target.matches?.("input, textarea")) {
        markEdit();
        event.target.setAttribute("data-title-custom-name-user-touched", "1");
      }
      if (event.target.matches?.("[data-title-custom-name-note]")) {
        updateCount(document.getElementById(MODAL_ID));
      }
    }

    function onModalKey(event) {
      if (!event.target.matches?.("[data-title-custom-name-alias-input]")) {
        return;
      }
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      const modal = document.getElementById(MODAL_ID);
      const ctx = currentModalContext(modal);
      if (!ctx) return;
      const saved = aliasList(modal);
      let next;
      try {
        next = root.STBuff.aliases([...saved, ...splitAliasDraft(event.target.value)], ctx.ownerId.startsWith("V2:"));
      } catch (error) {
        if (error.code !== "invalid-alias") throw error;
        setMsg(error.message);
        return;
      }
      event.target.value = "";
      if (next.length === saved.length) return;
      setMsg("");
      event.target.setAttribute("data-title-custom-name-user-touched", "1");
      modal.querySelector("[data-title-custom-name-alias]")?.setAttribute("data-title-custom-name-user-touched", "1");
      setAliasList(modal, next);
    }

    // 只清理提交时的内容，写入期间继续编辑的字段仍留在本页
    function acceptField(modal, ctx, name) {
      modal.querySelector("[data-title-custom-name-" + name + "]").removeAttribute("data-title-custom-name-user-touched");
      if (ctx.edit.value) delete ctx.edit.value[name];
      if (!modal.querySelector("[data-title-custom-name-user-touched]") && !Object.keys(lockedDraft(ctx)).length) ctx.edit.clear();
    }

    async function saveNoteFromModal(clear) {
      const modal = document.getElementById(MODAL_ID);
      const ctx = currentModalContext(modal);
      if (!ctx?.appid) return;
      const loadSeq = modal.dataset.loadSeq;
      const textarea = modal.querySelector("[data-title-custom-name-note]");
      if (textarea.disabled) return;
      const draft = textarea.value;
      const note = clear ? "" : draft.trim();
      if (note.length > NOTE_MAX) {
        toast(i18n("store.titleCustomName.noteTooLong", "备注不能超过 $limit$ 个字符", { limit: NOTE_MAX }));
        return;
      }
      setMsg(clear
        ? i18n("store.titleCustomName.noteDeleting", "正在删除备注...")
        : i18n("store.titleCustomName.noteSaving", "正在保存备注..."));
      const startedAt = Date.now();
      const operationId = root.STLoggerFactory?.createOperationId?.() || "";
      log.info("title-custom-name-note-save-start", "开始保存游戏备注", {
        operationId,
        appid: ctx.appid,
        noteLength: note.length,
        status: clear ? "deleted" : "saved",
      });
      try {
        await saveNote(ctx.appid, ctx.steamTitle, note, { operationId }, ctx);
        if (!modalLoadCurrent(modal, ctx.appid, loadSeq)) return;
        if (!note) modal.querySelector('[data-title-custom-name-panel="note"] [data-capacity]')?.remove();
        if (textarea.value === draft) {
          textarea.value = note;
          acceptField(modal, ctx, "note");
        }
        updateCount(modal);
        const successMessage = clear
          ? i18n("store.titleCustomName.noteDeleted", "备注已删除")
          : i18n("store.titleCustomName.noteSaved", "备注已保存");
        toast(successMessage);
      } catch (error) {
        log.error("title-custom-name-note-save-failed", "游戏备注保存失败", {
          operationId,
          appid: ctx.appid,
          noteLength: note.length,
          durationMs: Date.now() - startedAt,
          error,
        });
        throw error;
      }
    }

    async function modalAlias(appid, source) {
      const data = await post("names/get", { appid }, {}, source);
      if (data?.appid !== appid || !Array.isArray(data.aliases) || data.aliases.some(alias => typeof alias !== "string")) {
        throw new TypeError("游戏别名响应格式无效");
      }
      return { name: data.custom_name, aliases: data.aliases, previous: data.previous_submission, category: data.category };
    }

    async function submitName() {
      const modal = document.getElementById(MODAL_ID);
      const ctx = currentModalContext(modal);
      if (!ctx) return;
      const loadSeq = modal.dataset.loadSeq;
      const input = modal.querySelector("[data-title-custom-name-input]");
      const custom = String(input.value || "").trim();
      if (modal._stNameReadError && !custom) throw modal._stNameReadError;
      const aliasesEdited = modal.querySelector("[data-title-custom-name-alias]").hasAttribute("data-title-custom-name-user-touched");
      const aliases = modal._stAliasesReady && aliasesEdited ? aliasList(modal) : undefined;
      const device = ctx.ownerId.startsWith("V2:");
      if (device && !modal._stNameBase) throw new Error(i18n("buff_nameSyncFailed", "名称读取未完成，请重新打开"));
      const values = { appid: ctx.appid, custom_name: custom, ...(aliases ? { aliases } : {}) };
      const patch = device ? root.STBuff.namePatch(values, modal._stNameBase)
        : { type: "Game", steam_name: ctx.steamTitle, ...values };
      if (device && Object.keys(patch).length === 1) {
        setMsg(i18n("buff_unchanged", "没有需要提交的修改"));
        return;
      }
      setMsg(i18n("store.titleCustomName.baseSaving", "正在保存基础信息..."));
      const startedAt = Date.now();
      const operationId = root.STLoggerFactory?.createOperationId?.() || "";
      log.info("title-custom-name-submit-start", "开始提交游戏自定义名称", {
        operationId,
        appid: ctx.appid,
        customNameLength: custom.length,
        steamNameLength: ctx.steamTitle.length,
      });
      try {
        const receipt = await post("names/save", patch, { operationId }, ctx);
        await onNameSaved(ctx, { custom: device ? receipt.custom_name : custom, aliases: device ? receipt.aliases : aliases });
        if (!modalLoadCurrent(modal, ctx.appid, loadSeq)) return;
        if (device) {
          if (modal._stNameBase.custom_name && !receipt.custom_name)
            modal.querySelector('[data-title-custom-name-panel="base"] [data-capacity]')?.remove();
          modal._stNameBase = receipt;
        }
        if (input.value.trim() === custom) {
          if (device) input.value = receipt.custom_name;
          acceptField(modal, ctx, "input");
        }
        const aliasField = modal.querySelector("[data-title-custom-name-alias]");
        if (aliases ? JSON.stringify(aliases) === JSON.stringify(aliasList(modal))
          : device && !aliasField.hasAttribute("data-title-custom-name-user-touched")) {
          if (device) setAliasList(modal, receipt.aliases);
          acceptField(modal, ctx, "alias");
          if (!modal.querySelector("[data-title-custom-name-alias-input]").value) acceptField(modal, ctx, "alias-input");
        }
        const successMessage = i18n("store.titleCustomName.baseSaved", "基础信息已保存");
        toast(successMessage);
        log.info("title-custom-name-submit-success", "游戏自定义名称提交完成", {
          operationId,
          appid: ctx.appid,
          durationMs: Date.now() - startedAt,
        });
      } catch (error) {
        if (["waiting_catalog", "cancelled"].includes(error.code)) {
          if (modalLoadCurrent(modal, ctx.appid, loadSeq)) setMsg(error.message);
          return;
        }
        log.error("title-custom-name-submit-failed", "游戏自定义名称提交失败", {
          operationId,
          appid: ctx.appid,
          durationMs: Date.now() - startedAt,
          error,
        });
        throw error;
      }
    }

    return Object.freeze({ open: openModal, close: preserveDraft });
  }

  root.STGameInfoEditor = Object.freeze({ create });
})(typeof globalThis !== "undefined" ? globalThis : window);
