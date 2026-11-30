/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|评论过滤业务面板
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const REVIEW_RULE_INLINE_LIMIT = 5;

  function fallback(value, name) {
    if (typeof value === "function") {
      return value;
    }
    return globalThis.STSettingsHtml?.[name] || ((text) => String(text ?? ""));
  }

  function uiText(key, fallbackText, params) {
    return globalThis.STI18n.text(key, fallbackText, params);
  }

  function reviewRuleId(type, value) {
    let hash = 0;
    const src = `${type}:${value}:${Date.now()}:${Math.random()}`;
    for (let i = 0; i < src.length; i += 1) {
      hash = ((hash << 5) - hash + src.charCodeAt(i)) | 0;
    }
    return `rule-${type}-${Math.abs(hash).toString(36)}`;
  }

  function reviewRuleLabel(type) {
    if (type === "regex") {
      return uiText("settings.reviewFilter.rule.regex", "正则");
    }
    if (type === "nickname") {
      return uiText("settings.reviewFilter.rule.nickname", "昵称");
    }
    return uiText("settings.reviewFilter.rule.keyword", "关键词");
  }

  function reviewRuleTypes() {
    return [
      { value: "all", label: uiText("common.all", "全部") },
      ...globalThis.STSettings.catalog.reviewRuleTypes.map(value => ({ value, label: reviewRuleLabel(value) })),
    ];
  }

  function normalizeReviewRules(conf = {}) {
    const src = Array.isArray(conf.rules) ? conf.rules : [];
    return src.map((rule) => {
      const type = String(rule?.type || "");
      const value = String(rule?.value || "").replace(/\r\n?/g, "\n").trim();
      if (!value || !globalThis.STSettings.catalog.reviewRuleTypes.includes(type)) {
        return null;
      }
      return {
        id: String(rule.id || reviewRuleId(type, value)),
        type,
        value,
        enabled: rule.enabled !== false,
      };
    }).filter(Boolean);
  }

  function normalizeReviewFilter(conf = {}) {
    const current = normalizeReviewRules(conf);
    return { ...conf, rules: current };
  }

  async function validateReviewRule(type, value) {
    const text = String(value || "").trim();
    if (!text) {
      return uiText("settings.reviewFilter.rule.enterContent", "请先输入屏蔽内容。");
    }
    if (type !== "regex") {
      return "";
    }
    let failure = null;
    const session = globalThis.STReviewRegex.createSession({
      urlFor: file => chrome.runtime.getURL(file),
      onIssue: issue => { if (issue.reason === "unavailable") failure = issue.error; },
    });
    session.configure([{ id: "validation", value: text }]);
    try {
      const result = await session.match([]);
      if (result.unavailable) throw failure;
      if (result.issues.some(issue => issue.reason === "timeout")) {
        return uiText("settings.reviewFilter.rule.regexTimeout", "正则校验超时，请简化规则后重试。");
      }
      if (result.errors.length) {
        return uiText("settings.reviewFilter.rule.invalidRegex", "正则表达式无效：$message$", { message: result.errors[0].error.message });
      }
      return "";
    } finally {
      session.cancel();
    }
  }

  function reviewRuleWindow(rules, all = false) {
    const src = Array.isArray(rules) ? rules : [];
    const total = src.length;
    const items = all ? src : src.slice(0, REVIEW_RULE_INLINE_LIMIT);
    return {
      items,
      total,
      more: Math.max(0, total - items.length),
      limited: !all && total > items.length,
    };
  }

  function persistReviewRules(rules, storage = globalThis.STSettings?.storage, diagnostics = {}) {
    if (!storage?.setReviewFilter) {
      return Promise.resolve(false);
    }
    try {
      return Promise.resolve(storage.setReviewFilter({ rules }, diagnostics));
    } catch (error) {
      return Promise.reject(error);
    }
  }

  function reviewReasonBadge(item) {
    const value = item.value == null ? "" : ` ${item.value}`;
    return `${item.reasonText || uiText("settings.reviewFilter.rule.matched", "规则命中")}${value}`;
  }

  function reviewPreview(text, fallbackText) {
    const value = String(text || "").trim();
    return value || fallbackText || uiText("settings.reviewFilter.noReviewContent", "无评论内容");
  }

  function reviewPreviewParts(text, fallbackText) {
    const full = reviewPreview(text, fallbackText);
    const lines = full.replace(/\r\n?/g, "\n").split("\n");
    const linePreview = lines.length > 2 ? lines.slice(0, 2).join("\n") : full;
    return {
      full,
      text: linePreview,
      more: lines.length > 2 || full.length > 96,
    };
  }

  function reviewCountBadge(count) {
    const num = Math.max(0, Math.floor(Number(count) || 0));
    return num > 99 ? "99+" : String(num);
  }

  function create(options = {}) {
    const esc = fallback(options.esc, "esc");
    const escAttr = fallback(options.escAttr, "escAttr");
    const dialog = typeof options.dialog === "function" ? options.dialog : () => Promise.resolve("");
    const savePrompt = typeof options.savePrompt === "function" ? options.savePrompt : () => Promise.resolve();
    const fieldInput = typeof options.fieldInput === "function"
      ? options.fieldInput
      : (...args) => globalThis.STSettingsFields?.fieldInput?.(...args) || "";
    const masterItemHtml = typeof options.masterItemHtml === "function" ? options.masterItemHtml : () => "";
    const getFields = typeof options.getFields === "function"
      ? options.getFields
      : () => options.catalog?.reviewFilterFields?.() || globalThis.STSettings?.catalog?.reviewFilterFields?.() || [];
    const storage = options.storage || globalThis.STSettings?.storage || {};
    const log = globalThis.STLoggerFactory?.createLogger?.("settings", "review-filter-panel") || {
      info() {},
      warn() {},
      error() {},
    };
    const onConfigChange = typeof options.onConfigChange === "function" ? options.onConfigChange : () => {};
    let conf = normalizeReviewFilter(options.config || {});
    let hiddenReviews = [];
    let activeRuleType = "all";
    let savePending = false;

    // 接收容器回填的配置并返回规范化结果；保存成功后的通知由保存入口发出，避免回填再次通知容器
    function setConfig(next) {
      conf = normalizeReviewFilter(next || {});
      return conf;
    }

    function getConfig() {
      return conf;
    }

    function setSavePending(shadow, pending) {
      savePending = pending;
      shadow.querySelectorAll([
        ".review-filter-save",
        ".review-rule-add-btn",
        ".review-rule-toggle",
        ".review-rule-edit",
        ".review-rule-delete",
        "[data-review-filter]",
        "[data-review-rule-type]",
        "[data-review-rule-value]",
        ".review-rule-dialog-type",
        ".review-rule-dialog-value",
        ".review-rule-dialog [data-dialog-action='save']",
        ".review-rule-dialog [data-dialog-action='cancel']",
      ].join(", ")).forEach((control) => {
        control.disabled = pending;
      });
    }

    function restoreFilterInputs(shadow, source = conf) {
      shadow.querySelectorAll("[data-review-filter]").forEach((input) => {
        const id = input.dataset.reviewFilter;
        if (!id) return;
        if (input.type === "checkbox") {
          input.checked = source[id] === true;
          return;
        }
        input.value = String(source[id] ?? "");
      });
    }

    function showSavePrompt(status, signal, operationId) {
      void Promise.resolve()
        .then(() => savePrompt(status, signal))
        .catch((error) => {
          log.warn("review-filter-settings-save-prompt-failed", "评测过滤设置已保存，但成功提示显示失败", {
            operationId,
            error,
          });
        });
    }

    function setHiddenReviews(items) {
      hiddenReviews = Array.isArray(items) ? items : [];
      return hiddenReviews;
    }

    function reviewFilterInput(field) {
      if (field.type === "number") {
        const value = String(conf[field.key] ?? "");
        return fieldInput({
          field: { ...field, min: field.min ?? "", step: field.step ?? "1" },
          value,
          dataset: "data-review-filter",
          className: "settings-control",
        }) || "";
      }
      const checked = conf[field.key] === true;
      return fieldInput({
        field,
        value: checked,
        dataset: "data-review-filter",
        checkClass: "settings-check",
      }) || "";
    }

    function clearNode(node) {
      if (!node) return;
      if (typeof node.replaceChildren === "function") {
        node.replaceChildren();
        return;
      }
      while (node.firstChild) {
        node.removeChild(node.firstChild);
      }
    }

    function el(tag, className = "", text = "") {
      const node = document.createElement(tag);
      if (className) {
        node.className = className;
      }
      if (text !== "") {
        node.textContent = String(text);
      }
      return node;
    }

    function button(className, text) {
      const node = el("button", className, text);
      node.type = "button";
      return node;
    }

    function setTrustedTemplate(element, html, reason) {
      const utils = globalThis.STDomUtils;
      utils.setTrustedHTML(element, utils.trustedHTML(html, reason));
    }

    function ruleFiltersHtml() {
      return `<div class="review-rule-tabs" role="tablist" aria-label="${escAttr(uiText("settings.reviewFilter.rule.filterType", "评论过滤规则类型"))}"></div>`;
    }

    function renderRuleTabs(tabs) {
      if (!tabs) return;
      clearNode(tabs);
      reviewRuleTypes().forEach((type) => {
        const active = activeRuleType === type.value;
        const tab = button(`review-rule-tab${active ? " active" : ""}`, type.label);
        tab.dataset.reviewRuleFilter = type.value;
        tab.setAttribute("aria-selected", active ? "true" : "false");
        tabs.appendChild(tab);
      });
    }

    function createRuleRow(rule) {
      const row = el("article", `review-rule-row${rule.enabled ? "" : " disabled"}`);
      row.dataset.reviewRuleId = String(rule.id || "");

      const main = el("div", "review-rule-main");
      const meta = el("div", "review-rule-meta");
      meta.appendChild(el("span", "review-rule-type", reviewRuleLabel(rule.type)));
      meta.appendChild(el("span", "review-rule-state", rule.enabled ? uiText("common.enabled", "启用") : uiText("common.disabled", "停用")));
      const preview = el("pre", "review-rule-preview", rule.value);
      main.appendChild(meta);
      main.appendChild(preview);

      const actions = el("div", "review-rule-actions");
      actions.appendChild(button("btn btn-secondary review-rule-toggle", rule.enabled ? uiText("common.disable", "停用") : uiText("common.enable", "启用")));
      actions.appendChild(button("btn btn-secondary review-rule-edit", uiText("common.edit", "编辑")));
      actions.appendChild(button("btn btn-secondary review-rule-delete", uiText("common.delete", "删除")));

      row.appendChild(main);
      row.appendChild(actions);
      return row;
    }

    function renderRuleRows(target, rules) {
      if (!target) return;
      clearNode(target);
      if (!rules.length) {
        target.appendChild(el("div", "review-rule-empty", uiText("settings.reviewFilter.rule.empty", "暂无屏蔽规则")));
        return;
      }
      rules.forEach(rule => target.appendChild(createRuleRow(rule)));
    }

    function currentRules() {
      const rules = normalizeReviewRules(conf);
      return activeRuleType === "all"
        ? rules
        : rules.filter(rule => rule.type === activeRuleType);
    }

    function renderRuleList(target, all = false) {
      if (!target) return;
      const win = reviewRuleWindow(currentRules(), all);
      renderRuleRows(target, win.items);
      if (win.limited) {
        const more = el("div", "review-rule-more");
        more.appendChild(button("btn btn-secondary review-rule-more-btn", uiText("settings.reviewFilter.rule.viewAll", "查看更多（共 $count$ 条）", { count: win.total })));
        target.appendChild(more);
      }
    }

    function syncRuleList(shadow) {
      const list = shadow.querySelector(".review-rule-list");
      const tabs = shadow.querySelector(".review-rule-tabs");
      renderRuleList(list);
      const dialogList = shadow.querySelector(".review-rule-full-list");
      const dialogCount = shadow.querySelector(".review-rule-full-count");
      if (dialogList) {
        const rules = currentRules();
        renderRuleRows(dialogList, rules);
        if (dialogCount) {
          dialogCount.textContent = String(rules.length);
        }
      }
      renderRuleTabs(tabs);
    }

    function openRuleList(shadow) {
      const panel = shadow.querySelector(".panel");
      if (!panel) {
        return;
      }

      const rules = currentRules();
      panel.querySelector(".settings-dialog-layer")?.remove();
      const layer = document.createElement("div");
      layer.className = "settings-dialog-layer";
      layer.tabIndex = -1;
      setTrustedTemplate(layer, `
      <div class="settings-dialog review-rule-full-dialog" role="dialog" aria-modal="true" aria-label="${escAttr(uiText("settings.reviewFilter.rule.listTitle", "屏蔽规则列表"))}">
        <div class="filtered-review-head">
          <div>
            <div class="settings-dialog-title">${esc(uiText("settings.reviewFilter.rule.listTitle", "屏蔽规则列表"))}</div>
            <div class="filtered-review-subtitle">${esc(uiText("settings.reviewFilter.rule.currentCategoryPrefix", "当前分类共有"))} <span class="review-rule-full-count"></span> ${esc(uiText("settings.reviewFilter.rule.countSuffix", "条规则"))}</div>
          </div>
          <button class="dialog-btn review-rule-full-close" type="button" data-dialog-action="close">${esc(uiText("common.close", "关闭"))}</button>
        </div>
        <div class="review-rule-full-list"></div>
      </div>
    `, "settings-review-filter-rule-list-template");
      panel.appendChild(layer);
      renderRuleRows(layer.querySelector(".review-rule-full-list"), rules);
      const count = layer.querySelector(".review-rule-full-count");
      if (count) {
        count.textContent = String(rules.length);
      }

      const close = () => {
        layer.classList.remove("show");
        window.setTimeout(() => layer.remove(), 120);
      };
      layer.addEventListener("click", (event) => {
        const closeBtn = event.target.closest("[data-dialog-action='close']");
        if (!closeBtn) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        close();
      });
      layer.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      });
      window.requestAnimationFrame(() => {
        layer.classList.add("show");
        layer.querySelector(".review-rule-full-close, .review-rule-toggle")?.focus();
      });
    }

    async function setRules(shadow, rules, { activeType = "" } = {}) {
      if (savePending) {
        return false;
      }
      const next = normalizeReviewRules({ rules });
      const startedAt = Date.now();
      const operationId = globalThis.STLoggerFactory?.createOperationId?.() || "";
      log.info("review-filter-rules-save-start", "开始保存评测过滤规则", {
        operationId,
        ruleCount: next.length,
      });
      setSavePending(shadow, true);
      try {
        const ok = await persistReviewRules(next, storage, { operationId });
        if (ok !== true) {
          log.warn("review-filter-rules-save-failed", "评测过滤规则保存失败", {
            operationId,
            ruleCount: next.length,
            durationMs: Date.now() - startedAt,
            errorCode: ok === false ? "STORAGE_REJECTED" : "STORAGE_RESULT_UNCONFIRMED",
          });
          dialog(shadow, { title: uiText("common.saveFailed", "保存失败"), message: uiText("settings.reviewFilter.rule.saveFailed", "屏蔽规则未能保存，请稍后重试。") });
          return false;
        }
        conf = { ...conf, rules: next };
        if (activeType) {
          activeRuleType = activeType;
        }
        onConfigChange(conf);
        syncRuleList(shadow);
        log.info("review-filter-rules-save-success", "评测过滤规则保存成功", {
          operationId,
          ruleCount: next.length,
          durationMs: Date.now() - startedAt,
        });
        return true;
      } catch (error) {
        log.error("review-filter-rules-save-failed", "评测过滤规则保存异常", {
          operationId,
          ruleCount: next.length,
          durationMs: Date.now() - startedAt,
          error,
        });
        dialog(shadow, { title: uiText("common.saveFailed", "保存失败"), message: uiText("settings.reviewFilter.rule.saveFailed", "屏蔽规则未能保存，请稍后重试。") });
        return false;
      } finally {
        setSavePending(shadow, false);
      }
    }

    // 校验期间复用保存禁用态；隔离宿主失败由本次用户操作统一记录
    async function checkRule(shadow, type, value) {
      if (savePending) return null;
      setSavePending(shadow, true);
      try {
        return await validateReviewRule(type, value);
      } catch (error) {
        log.error("review-filter-rule-validation-failed", "评测正则规则校验失败", { error });
        return uiText("settings.reviewFilter.rule.regexUnavailable", "正则校验暂不可用，请重新打开页面后重试。");
      } finally {
        setSavePending(shadow, false);
      }
    }

    async function addRule(shadow) {
      const typeControl = shadow.querySelector("[data-review-rule-type]");
      const type = typeControl?.value || "keyword";
      const input = shadow.querySelector("[data-review-rule-value]");
      const value = String(input?.value || "").replace(/\r\n?/g, "\n").trim();
      const error = await checkRule(shadow, type, value);
      if (error === null || !shadow.host.isConnected) return;
      if (error) {
        dialog(shadow, { title: uiText("settings.reviewFilter.rule.addFailed", "无法添加规则"), message: error });
        return;
      }
      const rules = normalizeReviewRules(conf);
      rules.unshift({
        id: reviewRuleId(type, value),
        type,
        value,
        enabled: true,
      });
      const saved = await setRules(shadow, rules, { activeType: type });
      if (saved && input) {
        input.value = "";
        globalThis.STSettingsFields.acceptEdit(input);
        if (typeControl?.value === type) globalThis.STSettingsFields.acceptEdit(typeControl);
        input.focus();
      }
    }

    function updateRule(shadow, id, patch) {
      const rules = normalizeReviewRules(conf).map(rule => (
        rule.id === id ? { ...rule, ...patch } : rule
      ));
      return setRules(shadow, rules);
    }

    function removeRule(shadow, id) {
      return setRules(shadow, normalizeReviewRules(conf).filter(rule => rule.id !== id));
    }

    function editRule(shadow, id) {
      const rule = normalizeReviewRules(conf).find(item => item.id === id);
      const panel = shadow.querySelector(".panel");
      if (!rule || !panel) {
        return;
      }

      panel.querySelector(".settings-dialog-layer")?.remove();
      const layer = document.createElement("div");
      layer.className = "settings-dialog-layer";
      layer.tabIndex = -1;
      setTrustedTemplate(layer, `
      <div class="settings-dialog review-rule-dialog" role="dialog" aria-modal="true" aria-label="${escAttr(uiText("settings.reviewFilter.rule.editTitle", "编辑屏蔽规则"))}">
        <div class="settings-dialog-title">${esc(uiText("settings.reviewFilter.rule.editTitle", "编辑屏蔽规则"))}</div>
        <div class="review-rule-dialog-body">
          <label class="review-rule-dialog-label">
            <span>${esc(uiText("common.type", "类型"))}</span>
            <select class="settings-control review-rule-dialog-type">
              <option value="keyword">${esc(uiText("settings.reviewFilter.rule.keyword", "关键词"))}</option>
              <option value="regex">${esc(uiText("settings.reviewFilter.rule.regex", "正则"))}</option>
              <option value="nickname">${esc(uiText("settings.reviewFilter.rule.nickname", "昵称"))}</option>
            </select>
          </label>
          <label class="review-rule-dialog-label">
            <span>${esc(uiText("common.content", "内容"))}</span>
            <textarea class="settings-control review-rule-dialog-value"></textarea>
          </label>
          <div class="review-rule-dialog-error" hidden></div>
        </div>
        <div class="settings-dialog-actions">
          <button class="dialog-btn" type="button" data-dialog-action="cancel">${esc(uiText("common.cancel", "取消"))}</button>
          <button class="dialog-btn primary" type="button" data-dialog-action="save">${esc(uiText("common.save", "保存"))}</button>
        </div>
      </div>
    `, "settings-review-filter-rule-editor-template");
      panel.appendChild(layer);
      const typeInput = layer.querySelector(".review-rule-dialog-type");
      if (typeInput) {
        typeInput.value = rule.type || "keyword";
      }
      const textarea = layer.querySelector(".review-rule-dialog-value");
      if (textarea) {
        textarea.value = String(rule.value || "");
      }

      const close = () => {
        if (savePending) {
          return;
        }
        layer.classList.remove("show");
        window.setTimeout(() => layer.remove(), 120);
      };
      layer.addEventListener("click", async (event) => {
        const action = event.target.closest("[data-dialog-action]")?.dataset.dialogAction;
        if (!action) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (action === "cancel") {
          close();
          return;
        }
        const type = layer.querySelector(".review-rule-dialog-type")?.value || rule.type;
        const value = String(layer.querySelector(".review-rule-dialog-value")?.value || "").replace(/\r\n?/g, "\n").trim();
        const error = await checkRule(shadow, type, value);
        if (error === null || !layer.isConnected) return;
        if (error) {
          void root.STSettingsDialogs.notice(shadow, { message: error, focus: textarea });
          return;
        }
        if (await updateRule(shadow, id, { type, value })) close();
      });
      layer.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      });
      window.requestAnimationFrame(() => {
        layer.classList.add("show");
        layer.querySelector(".review-rule-dialog-value")?.focus();
      });
    }

    function readFilter(shadow) {
      const fields = getFields();
      const map = new Map(fields.map((field) => [field.key, field]));
      const next = {
        rules: normalizeReviewRules(conf),
      };
      shadow.querySelectorAll("[data-review-filter]").forEach((input) => {
        const id = input.dataset.reviewFilter;
        if (!id) return;
        const field = map.get(id) || {};
        if (input.type === "checkbox") {
          next[id] = input.checked;
          return;
        }
        if (input.type === "number") {
          const raw = String(input.value ?? "").trim();
          const fallbackValue = String(conf[id] ?? field.min ?? "0");
          let num = Number(raw || fallbackValue);
          if (!Number.isFinite(num)) {
            num = Number(field.min ?? 0);
          }
          if (Number.isFinite(Number(field.min))) {
            num = Math.max(Number(field.min), num);
          }
          next[id] = String(Number.isFinite(num) ? num : fallbackValue);
          input.value = next[id];
          return;
        }
        next[id] = input.value;
      });
      return next;
    }

    function createFilteredRow(item) {
      const body = reviewPreviewParts(item.reviewText, item.authorText);
      const row = el("article", `filtered-review-row${body.more ? " collapsed" : ""}`);
      row.dataset.filteredReviewId = String(item.id || "");

      const main = el("div", "filtered-review-main");
      const meta = el("div", "filtered-review-meta");
      meta.appendChild(el("span", "filtered-review-user", item.nickname || uiText("common.unknownUser", "未知用户")));
      meta.appendChild(el("span", "filtered-review-reason", reviewReasonBadge(item)));
      meta.appendChild(el("span", "filtered-review-time", item.playtimeText || ""));
      main.appendChild(meta);
      main.appendChild(el("pre", "filtered-review-text", body.text));
      if (body.more) {
        main.appendChild(button("filtered-review-more", uiText("common.more", "更多")));
      }
      row.appendChild(main);
      return row;
    }

    function renderFilteredRows(target) {
      if (!target) return;
      clearNode(target);
      if (!hiddenReviews.length) {
        target.appendChild(el("div", "filtered-review-empty", uiText("settings.reviewFilter.filtered.empty", "当前页面暂无被过滤的评论")));
        return;
      }
      hiddenReviews.forEach(item => target.appendChild(createFilteredRow(item)));
    }

    function updateButton(shadow) {
      const btn = shadow.querySelector(".comment-filter");
      const count = shadow.querySelector(".comment-filter-count");
      const total = hiddenReviews.length;
      if (!btn) {
        return;
      }
      btn.hidden = total === 0;
      btn.title = total
        ? uiText("settings.reviewFilter.filtered.viewCount", "查看已过滤评论（$count$）", { count: total })
        : uiText("settings.shell.filteredReviewsButton", "查看已过滤评论");
      btn.setAttribute("aria-label", btn.title);
      if (count) {
        count.textContent = reviewCountBadge(total);
        count.hidden = total === 0;
      }
    }

    function syncFilteredDialog(shadow) {
      const list = shadow.querySelector(".filtered-review-list");
      const count = shadow.querySelector(".filtered-review-count");
      renderFilteredRows(list);
      if (count) {
        count.textContent = String(hiddenReviews.length);
      }
    }

    function openFilteredReviews(shadow) {
      const root = shadow.querySelector(".overlay");
      if (!root) {
        return;
      }

      root.hidden = false;
      root.classList.remove("open");
      root.classList.add("dialog-only");
      root.querySelector(".settings-dialog-layer")?.remove();
      const layer = document.createElement("div");
      layer.className = "settings-dialog-layer";
      layer.tabIndex = -1;
      setTrustedTemplate(layer, `
      <div class="settings-dialog filtered-review-dialog" role="dialog" aria-modal="true" aria-label="${escAttr(uiText("settings.reviewFilter.filtered.title", "已过滤评论"))}">
        <div class="filtered-review-head">
          <div>
            <div class="settings-dialog-title">${esc(uiText("settings.reviewFilter.filtered.title", "已过滤评论"))}</div>
            <div class="filtered-review-subtitle">${esc(uiText("settings.reviewFilter.filtered.hiddenPrefix", "当前页面已隐藏"))} <span class="filtered-review-count"></span> ${esc(uiText("settings.reviewFilter.filtered.countSuffix", "条评论"))}</div>
          </div>
          <button class="dialog-btn filtered-review-close" type="button" data-dialog-action="close">${esc(uiText("common.close", "关闭"))}</button>
        </div>
        <div class="filtered-review-list"></div>
      </div>
    `, "settings-review-filter-filtered-reviews-template");
      root.appendChild(layer);
      renderFilteredRows(layer.querySelector(".filtered-review-list"));
      const count = layer.querySelector(".filtered-review-count");
      if (count) {
        count.textContent = String(hiddenReviews.length);
      }

      const close = () => {
        layer.classList.remove("show");
        window.setTimeout(() => {
          layer.remove();
          if (!root.querySelector(".settings-dialog-layer")) {
            root.classList.remove("dialog-only");
            root.hidden = !root.classList.contains("open");
          }
        }, 120);
      };
      layer.addEventListener("click", (event) => {
        const closeBtn = event.target.closest("[data-dialog-action='close']");
        if (closeBtn) {
          event.preventDefault();
          event.stopPropagation();
          close();
          return;
        }
        const more = event.target.closest(".filtered-review-more");
        if (more) {
          event.preventDefault();
          event.stopPropagation();
          const row = more.closest(".filtered-review-row");
          const textNode = row?.querySelector(".filtered-review-text");
          if (!row || !textNode) {
            return;
          }
          const expanded = row.classList.toggle("expanded");
          row.classList.toggle("collapsed", !expanded);
          const item = hiddenReviews.find(review => review.id === row.dataset.filteredReviewId);
          const body = reviewPreviewParts(item?.reviewText, item?.authorText);
          textNode.textContent = expanded ? body.full : body.text;
          more.textContent = expanded ? uiText("common.collapse", "收起") : uiText("common.more", "更多");
        }
      });
      layer.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      });
      window.requestAnimationFrame(() => {
        layer.classList.add("show");
        layer.querySelector(".filtered-review-close")?.focus();
      });
    }

    function html(cat) {
      if (conf.unavailable) {
        return `<p role="alert">${esc(uiText("settings.reviewFilter.readFailed", "读取评论过滤规则失败。"))}</p><button type="button" class="btn btn-blue" data-review-reload>${esc(uiText("common.retry", "重试"))}</button>`;
      }
      const fields = getFields();
      return `
      ${cat.items.map((item) => masterItemHtml(item)).join("")}
      <div class="settings-form">
        <section class="settings-card section-card review-rule-card">
          <div class="section-header">
            <div class="dot"></div>
            <div class="title">${esc(uiText("settings.reviewFilter.rule.title", "过滤规则"))}</div>
            <div class="hint">${esc(uiText("settings.reviewFilter.rule.hint", "换行会作为同一条规则保存"))}</div>
          </div>
          <div class="review-rule-add">
            <select class="settings-control review-rule-type-select" data-review-rule-type aria-label="${escAttr(uiText("settings.reviewFilter.rule.type", "规则类型"))}">
              <option value="keyword">${esc(uiText("settings.reviewFilter.rule.keyword", "关键词"))}</option>
              <option value="regex">${esc(uiText("settings.reviewFilter.rule.regex", "正则"))}</option>
              <option value="nickname">${esc(uiText("settings.reviewFilter.rule.nickname", "昵称"))}</option>
            </select>
            <textarea class="settings-control review-rule-input" data-review-rule-value placeholder="${escAttr(uiText("settings.reviewFilter.rule.placeholder", "输入要屏蔽的内容；可包含多行，点击添加后作为一条规则保存"))}" aria-label="${escAttr(uiText("settings.reviewFilter.rule.content", "屏蔽内容"))}"></textarea>
            <button class="settings-save btn btn-blue review-rule-add-btn" type="button">${esc(uiText("common.add", "添加"))}</button>
          </div>
          <div class="review-rule-toolbar">
            ${ruleFiltersHtml()}
          </div>
          <div class="review-rule-list"></div>
        </section>
        <section class="settings-card section-card">
          <div class="section-header">
            <div class="dot"></div>
            <div class="title">${esc(uiText("settings.reviewFilter.conditions.title", "附加条件"))}</div>
            <div class="hint">${esc(uiText("settings.reviewFilter.conditions.hint", "0 表示不启用该数字条件"))}</div>
          </div>
          <div class="settings-grid">
            ${fields.map((field) => `
              <div class="settings-row form-row">
                <span class="settings-label label">${esc(globalThis.STSettingsFields?.label?.(field) || field.label)}</span>
                <span class="settings-value control">${reviewFilterInput(field)}</span>
              </div>
            `).join("")}
          </div>
          <div class="settings-actions form-footer">
            <span class="settings-action-status is-brief" data-save-status role="status"></span>
            <button class="settings-save review-filter-save btn btn-blue" type="button">${esc(uiText("common.saveSettings", "保存设置"))}</button>
          </div>
        </section>
      </div>
    `;
    }

    function handleClick(event, shadow) {
      const reload = event.target.closest("[data-review-reload]");
      if (reload) {
        if (reload.disabled) return true;
        reload.disabled = true;
        storage.getReviewFilter().then(value => {
          onConfigChange(setConfig(value));
          if (reload.isConnected) options.render(shadow);
        }).catch(error => {
          log.error("review-filter-reload-failed", "重新读取评论过滤规则失败", { error });
          reload.disabled = false;
        });
        return true;
      }
      if (conf.unavailable) return false;
      const ruleFilter = event.target.closest("[data-review-rule-filter]");
      if (ruleFilter) {
        activeRuleType = ruleFilter.dataset.reviewRuleFilter || "all";
        syncRuleList(shadow);
        return true;
      }

      const ruleAdd = event.target.closest(".review-rule-add-btn");
      if (ruleAdd) {
        addRule(shadow);
        return true;
      }

      const ruleMore = event.target.closest(".review-rule-more-btn");
      if (ruleMore) {
        openRuleList(shadow);
        return true;
      }

      const ruleRow = event.target.closest("[data-review-rule-id]");
      const ruleId = ruleRow?.dataset.reviewRuleId || "";
      if (ruleId && event.target.closest(".review-rule-toggle")) {
        const rule = normalizeReviewRules(conf).find(item => item.id === ruleId);
        if (rule) {
          updateRule(shadow, ruleId, { enabled: !rule.enabled });
        }
        return true;
      }
      if (ruleId && event.target.closest(".review-rule-edit")) {
        editRule(shadow, ruleId);
        return true;
      }
      if (ruleId && event.target.closest(".review-rule-delete")) {
        removeRule(shadow, ruleId);
        return true;
      }

      const save = event.target.closest(".review-filter-save");
      if (save) {
        if (save.disabled || savePending) {
          return true;
        }
        const status = save.parentElement?.querySelector("[data-save-status]");
        const signal = globalThis.STSettingsToast.capture(shadow);
        const hadFocus = shadow.activeElement === save;
        globalThis.STSettingsToast.setStatus(status);
        const previous = conf;
        const next = readFilter(shadow);
        const savedConfig = normalizeReviewFilter({ ...conf, ...next });
        const startedAt = Date.now();
        const operationId = globalThis.STLoggerFactory?.createOperationId?.() || "";
        log.info("review-filter-settings-save-start", "开始保存评测过滤设置", { operationId });
        const oldText = save.textContent || "";
        setSavePending(shadow, true);
        save.textContent = uiText("common.saving", "保存中...");
        Promise.resolve()
          .then(() => typeof storage.setReviewFilter === "function"
            ? storage.setReviewFilter(next, { operationId })
            : false)
          .then((ok) => {
            if (ok !== true) {
              log.warn("review-filter-settings-save-failed", "评测过滤设置保存失败", {
                operationId,
                durationMs: Date.now() - startedAt,
                errorCode: ok === false ? "STORAGE_REJECTED" : "STORAGE_RESULT_UNCONFIRMED",
              });
              restoreFilterInputs(shadow, previous);
              dialog(shadow, { title: uiText("common.saveFailed", "保存失败"), message: uiText("settings.reviewFilter.saveFailed", "评测过滤设置未能保存，请稍后重试。") });
              return;
            }
            conf = savedConfig;
            onConfigChange(conf);
            log.info("review-filter-settings-save-success", "评测过滤设置保存成功", {
              operationId,
              durationMs: Date.now() - startedAt,
            });
            showSavePrompt(status, signal, operationId);
          })
          .catch((error) => {
            log.error("review-filter-settings-save-failed", "评测过滤设置保存异常", {
              operationId,
              durationMs: Date.now() - startedAt,
              error,
            });
            restoreFilterInputs(shadow, previous);
            dialog(shadow, { title: uiText("common.saveFailed", "保存失败"), message: uiText("settings.reviewFilter.saveError", "评测过滤设置保存异常，请稍后重试。") });
          })
          .finally(() => {
            shadow.querySelectorAll("[data-review-filter]").forEach(globalThis.STSettingsFields.acceptEdit);
            setSavePending(shadow, false);
            save.textContent = oldText;
          if (hadFocus) globalThis.STSettingsToast.restoreFocus(save, signal);
          });
        return true;
      }

      return false;
    }

    function handleKeydown(event, shadow) {
      const input = event.target.closest("[data-review-rule-value]");
      if (!input || event.key !== "Enter" || !event.ctrlKey) {
        return false;
      }
      event.preventDefault();
      addRule(shadow);
      return true;
    }

    return Object.freeze({
      getConfig,
      handleClick,
      handleKeydown,
      html,
      openFilteredReviews,
      renderDynamicLists: syncRuleList,
      setConfig,
      setHiddenReviews,
      syncFilteredDialog,
      updateButton,
    });
  }

  const api = Object.freeze({
    REVIEW_RULE_INLINE_LIMIT,
    create,
    normalizeReviewFilter,
    normalizeReviewRules,
    persistReviewRules,
    reviewCountBadge,
    reviewPreviewParts,
    reviewRuleWindow,
    validateReviewRule,
  });
  globalThis.STSettingsReviewFilterPanel = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
