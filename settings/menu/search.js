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
      id: fieldId, label: label(), placeholder: label(), action: true, matchAllTerms: true,
      emptyLabel: tr("settings.search.empty", "没有找到相关设置"),
      renderOption: ({ label, breadcrumb }) => {
        const path = breadcrumb === label ? "" : `<span class="settings-search-result-path">${esc(breadcrumb)}</span>`;
        return root.STDomUtils.trustedHTML(
          `<span class="settings-search-result-name">${esc(label)}</span>${path}`, "settings-search-result-label-and-path",
        );
      },
    });
  }

  function html() {
    const icon = root.STHtml.escAttr(root.STSettingsAssets.searchIcon());
    return `<div class="settings-search" data-settings-search style="--st-settings-search-icon:url('${icon}')">${comboHtml([])}</div>`;
  }

  function scrollToTarget(body, target, inset = 0, height) {
    const rect = target.getBoundingClientRect();
    const top = rect.top + inset - body.getBoundingClientRect().top + body.scrollTop;
    const gap = Math.max(12, (body.clientHeight - (height ?? rect.height)) / 2);
    body.scrollTo({ top: top - gap, behavior: root.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  /** 搜索与分类共用导航入口，定位只在当前分类正文执行 */
  function bind({ shadow, shell, navigate, confirmNavigation }) {
    const scope = shadow.querySelector("[data-settings-search]");
    const body = shadow.querySelector(".body");
    const log = root.STLoggerFactory.createLogger("settings", "search");
    const lifetime = new AbortController();
    const { signal } = lifetime;
    const combo = root.STSearchCombo;
    const input = () => scope.querySelector("[data-st-combo-input]");
    let entries = [];
    let highlighted;
    let selection;

    function clearHighlight() {
      highlighted?.removeAttribute(hit);
      highlighted = null;
    }

    function refresh() {
      const previous = input();
      const focused = shadow.activeElement === previous;
      const query = previous.value;
      const listOpen = previous.getAttribute("aria-expanded") === "true";
      entries = shell.searchEntries();
      const dom = root.STDomUtils;
      dom.setTrustedHTML(scope, dom.trustedHTML(comboHtml(entries), "settings-search-combobox-template"));
      const next = input();
      next.value = query;
      if (listOpen) combo.openSearchCombo(scope);
      if (focused) next.focus({ preventScroll: true });
    }

    async function locate(entry, signal) {
      if (entry.category !== shell.getActiveCat() && !await confirmNavigation(signal)) {
        if (!signal.aborted) combo.openSearchCombo(scope);
        return;
      }
      if (signal.aborted) return;
      combo.closeSearchCombo(scope);
      input().value = "";
      clearHighlight();
      navigate(entry.category);
      const isCurrent = () => !signal.aborted && shell.getActiveCat() === entry.category;
      await shell.searchReady(entry);
      if (!isCurrent()) return;
      const content = body.querySelector(".content-swap");

      if (entry.cloud) {
        const location = await root.STSettingsCloudUi.locateSearch(shadow, entry.cloud, signal);
        if (!isCurrent() || !content?.isConnected || !location) return;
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
      if (target.closest("details")) target.closest("details").open = true;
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

    function goTo(entry, origin) {
      if (!entry) return;
      selection?.abort();
      const job = new AbortController();
      selection = job;
      void locate(entry, job.signal).catch(error => {
        if (job.signal.aborted) return;
        log.warn("setting-search-location-failed", "设置搜索定位失败", { categoryId: entry.category, error });
        origin?.focus({ preventScroll: true });
        void root.STSettingsDialogs.notice(shadow, { message: tr("settings.search.unavailable", "暂时无法定位这项设置。") });
      });
    }

    function select(_, value) {
      goTo(entries[Number(value)], input());
    }

    for (const type of ["click", "input", "keydown", "pointerdown"]) {
      scope.addEventListener(type, event => {
        if (!input().value.trim() && event.target === input() && (type === "input" || type === "click")) {
          combo.closeSearchCombo(scope);
          return;
        }
        const handled = combo.handleSearchCombo(event, scope, select, () => {
          selection?.abort();
          combo.closeSearchCombo(scope);
        });
        if (handled) event.stopPropagation();
      }, { signal });
    }
    scope.addEventListener("focusout", event => {
      if (!scope.contains(event.relatedTarget)) combo.closeSearchCombo(scope);
    }, { signal });

    function reset() {
      selection?.abort();
      combo.closeSearchCombo(scope);
      clearHighlight();
    }

    return Object.freeze({
      reset,
      refresh,
      jump(id, origin) { goTo(entries.find(entry => entry.jump === id), origin); },
      cancelLocation() {
        selection?.abort();
        clearHighlight();
      },
      dismissOutside(event) {
        if (scope.contains(event.target) || event.target.closest(".settings-dialog-layer")) return;
        combo.closeSearchCombo(scope);
      },
      dispose() { reset(); lifetime.abort(); },
    });
  }

  root.STSettingsMenuSearch = Object.freeze({ html, bind });
})(globalThis);
