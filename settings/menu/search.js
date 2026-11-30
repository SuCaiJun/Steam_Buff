/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置中心搜索与结果定位
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const tr = (key, fallback) => root.STI18n.text(key, fallback);
  const fieldId = "st-settings-search-input";
  const label = () => tr("settings.search.label", "搜索设置");
  const rowSelector = ".settings-row, .form-row, .store-price-chart-field, .store-price-chart-add, .feature";
  const hit = "data-settings-search-hit";

  function comboHtml(entries) {
    const { esc } = root.STHtml;
    return root.STSearchCombo.searchComboHtml(entries, {
      id: fieldId, label: label(), placeholder: label(), action: true,
      emptyLabel: tr("settings.search.empty", "没有找到相关设置"),
      renderOption: ({ label, breadcrumb }) => {
        const path = breadcrumb === label ? "" : `<span class="settings-search-result-path">${esc(breadcrumb)}</span>`;
        return root.STDomUtils.trustedHTML(
          `<span class="settings-search-result-name">${esc(label)}</span>${path}`, "settings-search-result-label-and-path",
        );
      },
    });
  }

  /** 搜索壳与设置标题同生命周期；条目在用户展开时生成 */
  function html() {
    const { escAttr } = root.STHtml;
    const text = escAttr(label());
    const icon = escAttr(root.STSettingsAssets.searchIcon());
    return `<div class="settings-search" data-settings-search style="--st-settings-search-icon:url('${icon}')">
      <div class="settings-search-field" data-settings-search-field inert>${comboHtml([])}</div>
      <button class="settings-search-toggle" data-settings-search-toggle type="button"
        aria-controls="${fieldId}" aria-expanded="false" title="${text}" aria-label="${text}"></button>
    </div>`;
  }

  function scrollToTarget(body, target, inset = 0, height) {
    const rect = target.getBoundingClientRect();
    const top = rect.top + inset - body.getBoundingClientRect().top + body.scrollTop;
    const gap = Math.max(12, (body.clientHeight - (height ?? rect.height)) / 2);
    body.scrollTo({ top: top - gap, behavior: root.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  function reveal(body, node, openDrawer) {
    for (let parent = node; parent && parent !== body; parent = parent.parentElement) {
      if (parent.matches("details")) parent.open = true;
      if (parent.matches("[data-settings-drawer]:not(.open)")) {
        // 让滚动使用展开后的行位置，手动展开仍使用原有动效
        parent.classList.add("settings-search-revealing");
        openDrawer(parent, true);
        root.requestAnimationFrame(() => parent.classList.remove("settings-search-revealing"));
      }
    }
  }

  /** 绑定当前设置窗口的搜索，所有定位限定在其正文或原有云同步卡片 */
  function bind({ shadow, shell, navigate, openDrawer, confirmNavigation }) {
    const scope = shadow.querySelector("[data-settings-search]");
    const field = scope.querySelector("[data-settings-search-field]");
    const toggle = scope.querySelector("[data-settings-search-toggle]");
    const body = shadow.querySelector(".body");
    const overlay = shadow.querySelector(".overlay");
    const log = root.STLoggerFactory.createLogger("settings", "search");
    const lifetime = new AbortController();
    const { signal } = lifetime;
    const combo = root.STSearchCombo;
    const input = () => field.querySelector("[data-st-combo-input]");
    let entries = [];
    let highlighted;
    let selection;

    function clearHighlight() {
      highlighted?.removeAttribute(hit);
      highlighted = null;
    }

    function setOpen(open, focus = true) {
      toggle.setAttribute("aria-expanded", String(open));
      field.inert = !open;
      if (open) {
        refresh();
        if (focus) input().focus();
      } else {
        combo.closeSearchCombo(field);
        input().value = "";
        if (focus) toggle.focus();
      }
    }

    function refresh() {
      const text = label();
      toggle.setAttribute("aria-label", text);
      toggle.title = text;
      if (field.inert) return;
      const previous = input();
      const focused = shadow.activeElement === previous;
      const query = previous.value;
      const listOpen = previous.getAttribute("aria-expanded") === "true";
      entries = shell.searchEntries();
      const dom = root.STDomUtils;
      dom.setTrustedHTML(field, dom.trustedHTML(comboHtml(entries), "settings-search-combobox-template"));
      const next = input();
      next.value = query;
      if (listOpen) combo.openSearchCombo(field);
      if (focused) next.focus({ preventScroll: true });
    }

    async function locate(entry, signal) {
      if (entry.category !== shell.getActiveCat() && !await confirmNavigation(signal)) {
        if (!signal.aborted && !field.inert) combo.openSearchCombo(field);
        return;
      }
      if (signal.aborted || field.inert || !overlay.classList.contains("open")) return;
      setOpen(false, false);
      clearHighlight();
      if (entry.category !== shell.getActiveCat()) navigate(entry.category);
      const isCurrent = () => !signal.aborted && shell.getActiveCat() === entry.category && overlay.classList.contains("open");
      await shell.searchReady(entry);
      if (!isCurrent()) return;
      const content = body.querySelector(".content-swap");

      if (entry.cloud) {
        const location = await root.STSettingsCloudUi.locateSearch(shadow, entry.cloud, signal);
        if (!isCurrent() || !content?.isConnected || !location) return;
        if (location.frame) {
          scrollToTarget(body, location.frame, location.top, location.height);
          return;
        }
        focusResult(location.target);
        return;
      }

      let node = entry.selector ? content.querySelector(entry.selector) : content.querySelector(".page-title") || content;
      if (entry.tab && node?.getAttribute("aria-selected") === "false") {
        node.click();
        node = content.querySelector(entry.selector);
      }
      if (!node || node.closest("[hidden]")) {
        node = entry.fallback ? content.querySelector(entry.fallback) : null;
      }
      if (!node || node.closest("[hidden]")) throw new Error(tr("settings.search.unavailable", "暂时无法定位这项设置。"));
      const target = entry.row ? node.closest(rowSelector) || node : node;
      reveal(body, target, openDrawer);
      focusResult(target);
    }

    function focusResult(target) {
      scrollToTarget(body, target);
      target.setAttribute(hit, "");
      highlighted = target;
      const focus = target.matches(":disabled") ? target.closest("section") || body : target;
      if (focus.tabIndex < 0) focus.tabIndex = -1;
      focus.focus({ preventScroll: true });
    }

    function select(_, value) {
      const entry = entries[Number(value)];
      if (!entry) return;
      selection?.abort();
      const job = new AbortController();
      selection = job;
      void locate(entry, job.signal).catch(error => {
        if (job.signal.aborted || !overlay.classList.contains("open")) return;
        log.warn("setting-search-location-failed", "设置搜索定位失败", { categoryId: entry.category, error });
        toggle.focus({ preventScroll: true });
        void root.STSettingsDialogs.notice(shadow, { message: tr("settings.search.unavailable", "暂时无法定位这项设置。") });
      });
    }

    toggle.addEventListener("click", () => {
      selection?.abort();
      setOpen(field.inert);
    }, { signal });
    for (const type of ["click", "input", "keydown", "pointerdown"]) {
      field.addEventListener(type, event => {
        if (field.inert) return;
        if ((type === "input" || type === "click") && !input().value.trim() && event.target === input()) {
          combo.closeSearchCombo(field);
          event.stopPropagation();
          return;
        }
        const handled = combo.handleSearchCombo(event, field, select, () => {
          selection?.abort();
          setOpen(false);
        });
        if (handled || type === "pointerdown") event.stopPropagation();
      }, { signal });
    }
    field.addEventListener("focusout", event => {
      if (!scope.contains(event.relatedTarget)) combo.closeSearchCombo(field);
    }, { signal });
    scope.addEventListener("keydown", event => {
      if (event.defaultPrevented || event.key !== "Escape" || event.isComposing || field.inert) return;
      event.preventDefault();
      event.stopPropagation();
      selection?.abort();
      setOpen(false);
    }, { signal });

    function reset() {
      selection?.abort();
      setOpen(false, false);
      clearHighlight();
    }

    return Object.freeze({
      reset,
      refresh,
      cancelLocation() {
        selection?.abort();
        clearHighlight();
      },
      dismissOutside(event) {
        if (field.inert || scope.contains(event.target) || event.target.closest(".settings-dialog-layer")) return;
        selection?.abort();
        setOpen(false, false);
      },
      dispose() { reset(); lifetime.abort(); },
    });
  }

  root.STSettingsMenuSearch = Object.freeze({ html, bind });
})(globalThis);
