/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 名称批量表格共享筛选视图与操作区
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";
  const FILTER_ICON_PATH = "images/ui/filter.svg",
    FILTER_DELETE_ICON_PATH = "images/ui/delete.svg";
  // 只管理自有筛选和操作区；字段、匹配、数据加载及保存由各版本的适配器负责。
  // state 持有条件、草稿及当前菜单；getRoot 在跨文档挂载后返回该窗口的自有根节点。
  // fields 只描述实际字段和选项，apply/change 转交所属版本的数据流程；创建工厂不注册监听。
  function create(options) {
    const { state, getRoot, i18n, esc, iconHtml, setHtml } = options;
    const {
      filterFields,
      filterGroups,
      operators,
      usesFilterOptionValues,
      displayValues,
      isRangeField,
      isDateField,
      datePresets,
      filterAvailability,
      optionList,
      gameTypes,
      newFilter,
      defaultFilterOperator,
    } = options.fields;
    const filterExpressions = options.expressions;
    const FILTER_EMPTY_OPERATORS = ["empty", "notEmpty"];
    const text = (value) => String(value ?? "").trim();
    const view = () => getRoot().ownerDocument.defaultView;
    function sortedFilterOptions(field, selected = []) {
      const selectedSet = new Set(selected.map(String));
      const collator = new Intl.Collator(undefined, {
        numeric: true,
        sensitivity: "base",
      });
      return optionList(field)
        .slice()
        .sort((left, right) => {
          const leftSelected = selectedSet.has(String(left[0])) ? 0 : 1;
          const rightSelected = selectedSet.has(String(right[0])) ? 0 : 1;
          return (
            leftSelected - rightSelected ||
            collator.compare(left[1], right[1]) ||
            collator.compare(left[0], right[0])
          );
        });
    }

    function filterValueDisplay(field, values) {
      const labels = new Map(
        (field === "app_type" ? gameTypes() : optionList(field)).map(
          ([value, label]) => [String(value), label],
        ),
      );
      const selected = values
        .map(String)
        .map((value) => labels.get(value) || value);
      const placeholder = i18n(
        "steam.independentName.filterChooseValue",
        "选择或输入",
      );
      const text =
        selected.length > 2
          ? `${selected.slice(0, 2).join("、")} +${selected.length - 2}`
          : selected.join("、");
      return {
        text: text || placeholder,
        title: selected.join("、") || placeholder,
      };
    }

    function filterOptionMenuHtml(field, filter) {
      const options =
        field === "app_type"
          ? gameTypes()
          : sortedFilterOptions(field, filter.values);
      const searchLabel = i18n(
        "steam.independentName.filterOptionSearch",
        "搜索选项",
      );
      const inputPlaceholder = i18n(
        "steam.independentName.filterChooseValue",
        "选择或输入",
      );
      const optionsHtml = options
        .map(
          ([key, label]) =>
            `<label class="st-lin-filter-option"><input type="checkbox" data-lin-filter-option="${esc(key)}" ${field === "app_type" ? `data-lin-filter-type="${esc(key)}"` : ""} data-lin-filter-search-text="${esc(`${key} ${label}`.toLocaleLowerCase())}" ${filter.values.includes(key) ? "checked" : ""}> <span>${esc(label)}</span></label>`,
        )
        .join("");
      const display = filterValueDisplay(field, filter.values);
      const valueLabel = i18n("steam.independentName.filterValue", "筛选值");
      return `<div class="st-lin-filter-value-select"><input class="st-lin-btn st-lin-filter-value-button" type="text" role="combobox" data-lin-filter-values data-lin-filter-option-search value="${filter.values.length ? esc(display.text) : ""}" placeholder="${esc(inputPlaceholder)}" autocomplete="off" aria-autocomplete="list" aria-expanded="false" aria-label="${esc(valueLabel)}" title="${esc(display.title)}"><div class="st-lin-filter-option-menu" data-lin-filter-option-menu popover="manual" hidden><div class="st-lin-filter-types">${optionsHtml}</div></div></div>`;
    }

    function renderFilterChips() {
      const modal = getRoot();
      const chips = modal?.querySelector("[data-lin-filter-chips]");
      if (!chips) return;
      setHtml(
        chips,
        state.filters
          .map((filter, index) => {
            const field =
              filterFields().find(([key]) => key === filter.field)?.[1] ||
              filter.field;
            const op = operators(filter.field).find(
              ([key]) => key === filter.op,
            )[1];
            const value = usesFilterOptionValues(filter.field, filter.op)
              ? displayValues(filter.field, filter.values).join(" / ")
              : isRangeField(filter.field)
                ? isDateField(filter.field) && filter.preset
                  ? datePresets().find(([key]) => key === filter.preset)?.[1] ||
                    filter.preset
                  : `${filter.min || filter.dateStart || "-∞"} ~ ${filter.max || filter.dateEnd || "∞"}`
                : FILTER_EMPTY_OPERATORS.includes(filter.op)
                  ? ""
                  : filter.value;
            const removeLabel = i18n(
              "steam.independentName.removeFilter",
              "移除筛选",
            );
            return `<span class="st-lin-filter-chip"><button type="button" data-lin-filter-edit>${esc(`${field} ${op} ${value}`)}</button><button class="st-lin-filter-chip-remove" type="button" data-lin-filter-remove="${index}" aria-label="${esc(removeLabel)}" title="${esc(removeLabel)}">${iconHtml(FILTER_DELETE_ICON_PATH, "st-lin-filter-delete-icon")}</button></span>`;
          })
          .join(""),
        "name-batch-filter-chips",
      );
      const clear = modal.querySelector("[data-lin-filter-clear]");
      clear.hidden = state.filters.length === 0;
      clear.disabled = state.filters.length === 0 || options.locked();
    }

    function filterOperatorHtml(filter, index, ready) {
      const label = i18n("steam.independentName.filterOperator", "筛选关系");
      const list = operators(filter.field);
      const current = list.find(([key]) => key === filter.op)[1];
      const id = `st-lin-filter-operator-${index}`;
      const options = list
        .map(
          ([key, text]) =>
            `<option value="${key}" ${key === filter.op ? "selected" : ""}>${esc(text)}</option>`,
        )
        .join("");
      const choices = list
        .map(
          ([key, text]) =>
            `<button class="st-lin-filter-operator-option" type="button" role="option" data-lin-filter-op-value="${key}" aria-selected="${key === filter.op}" tabindex="${key === filter.op ? 0 : -1}"><span>${esc(text)}</span><span aria-hidden="true">${key === filter.op ? "✓" : ""}</span></button>`,
        )
        .join("");
      return `<div class="st-lin-filter-operator"><select data-lin-filter-op hidden aria-label="${esc(label)}" ${ready ? "" : "disabled"}>${options}</select><button class="st-lin-btn st-lin-filter-operator-button" type="button" data-lin-filter-op-trigger aria-label="${esc(`${label}: ${current}`)}" aria-haspopup="listbox" aria-controls="${id}" aria-expanded="false" ${ready ? "" : "disabled"}><span>${esc(current)}</span><span aria-hidden="true">▾</span></button><div id="${id}" class="st-lin-filter-operator-menu" data-lin-filter-op-menu role="listbox" aria-label="${esc(label)}" popover="manual" hidden>${choices}</div></div>`;
    }

    function renderFilterEditor() {
      const editor = getRoot()?.querySelector("[data-lin-filter-editor]");
      if (!editor || !state.filterDraft) return;
      closeFilterPicker();
      setHtml(
        editor.querySelector("[data-lin-filter-rows]"),
        state.filterDraft
          .map((filter, index) => {
            const field =
              filterFields().find(([key]) => key === filter.field)?.[1] ||
              filter.field;
            const value = usesFilterOptionValues(filter.field, filter.op)
              ? filterOptionMenuHtml(filter.field, filter)
              : isRangeField(filter.field)
                ? isDateField(filter.field)
                  ? `<div class="st-lin-filter-date"><select data-lin-filter-date-preset aria-label="${esc(i18n("steam.independentName.filterDatePreset", "日期范围"))}" ${filter.op === "unknown" ? "hidden" : ""}>${datePresets()
                      .map(
                        ([key, label]) =>
                          `<option value="${esc(key)}" ${filter.preset === key ? "selected" : ""}>${esc(label)}</option>`,
                      )
                      .join(
                        "",
                      )}</select><div class="st-lin-filter-range" ${filter.preset !== "custom" || filter.op === "unknown" ? "hidden" : ""}><label class="st-lin-filter-date-bound"><span>${esc(i18n("steam.independentName.filterDateStart", "开始日期"))}</span><input data-lin-filter-date-start type="date" value="${esc(filter.dateStart)}"></label><label class="st-lin-filter-date-bound"><span>${esc(i18n("steam.independentName.filterDateEnd", "结束日期"))}</span><input data-lin-filter-date-end type="date" value="${esc(filter.dateEnd)}"></label></div></div>`
                  : `<div class="st-lin-filter-range"><input data-lin-filter-min type="number" value="${esc(filter.min)}" placeholder="${esc(i18n("steam.independentName.filterMin", "最小"))}" ${filter.op === "unknown" ? "hidden" : ""}><input data-lin-filter-max type="number" value="${esc(filter.max)}" placeholder="${esc(i18n("steam.independentName.filterMax", "最大"))}" ${filter.op === "unknown" ? "hidden" : ""}></div>`
                : `<input data-lin-filter-value type="${["lengthGt", "lengthLt", "countGt", "countLt"].includes(filter.op) ? "number" : "text"}" ${["lengthGt", "lengthLt", "countGt", "countLt"].includes(filter.op) ? 'min="0" step="1" inputmode="numeric"' : 'maxlength="200"'} aria-label="${esc(i18n("steam.independentName.filterValue", "筛选值"))}" value="${esc(filter.value)}" ${FILTER_EMPTY_OPERATORS.includes(filter.op) ? "hidden" : ""}>`;
            const fieldPicker = filterGroups()
              .map(
                ([group, fields]) =>
                  `<div class="st-lin-filter-picker-group"><strong>${esc(group)}</strong>${fields
                    .map(([key, label]) => {
                      const availability = filterAvailability(key);
                      const selected = key === filter.field;
                      return `<button class="st-lin-btn st-lin-filter-picker-option" type="button" data-lin-filter-field-value="${key}" aria-current="${selected ? "true" : "false"}" ${availability.ready ? "" : `disabled title="${esc(availability.message)}" aria-disabled="true"`}>${esc(label)}</button>`;
                    })
                    .join("")}</div>`,
              )
              .join("");
            const availability = filterAvailability(filter.field);
            const unavailable = availability.ready
              ? ""
              : `<p class="st-lin-filter-unavailable" data-lin-filter-unavailable role="status">${esc(availability.message)}</p>`;
            const renderedValue = availability.ready ? value : unavailable;
            const removeLabel = i18n(
              "steam.independentName.removeFilter",
              "移除筛选",
            );
            return `<div class="st-lin-filter-row" data-lin-filter-row="${index}"><div class="st-lin-filter-field"><button class="st-lin-btn st-lin-filter-field-button" type="button" data-lin-filter-field aria-expanded="false">${esc(field)} <span aria-hidden="true">▾</span></button><div class="st-lin-filter-picker" data-lin-filter-picker popover="manual" hidden><div class="st-lin-filter-picker-scroll">${fieldPicker}</div></div></div>${filterOperatorHtml(filter, index, availability.ready)}<div class="st-lin-filter-value">${renderedValue}</div><button class="st-lin-btn st-lin-filter-delete" type="button" data-lin-filter-delete="${index}" aria-label="${esc(removeLabel)}" title="${esc(removeLabel)}">${iconHtml(FILTER_DELETE_ICON_PATH, "st-lin-filter-delete-icon")}</button></div>`;
          })
          .join(""),
        "name-batch-filter-editor",
      );
      const unavailable = state.filterDraft
        .map((filter) => filterAvailability(filter.field))
        .find((result) => !result.ready);
      const message = editor.querySelector("[data-lin-filter-msg]");
      if (message) message.textContent = unavailable?.message || "";
    }

    function openFilterEditor(opener, add, removeIndex) {
      if (options.locked()) return;
      const editor = getRoot()?.querySelector("[data-lin-filter-editor]");
      if (!editor) return;
      state.filterDraft = state.filters.map((filter) => ({
        ...filter,
        values: filter.values.slice(),
      }));
      if (removeIndex !== undefined) state.filterDraft.splice(removeIndex, 1);
      else if (add || !state.filterDraft.length) state.filterDraft.push(newFilter());
      renderFilterEditor();
      editor.hidden = false;
      editor.addEventListener("scroll", closeFilterPicker, { passive: true });
      editor
        .querySelector("[data-lin-filter-editor-scroll]")
        ?.addEventListener("scroll", closeFilterPicker, { passive: true });
      state.filterSession = options.lifecycle.open({
        root: editor,
        isActive: options.isActive,
        restore: opener,
        initial: () => editor.querySelector("[data-lin-filter-field]") || editor.querySelector("[data-lin-filter-apply]"),
        onEscape: () => {
          if (state.filterPicker) closeFilterPicker();
          else closeFilterEditor();
        },
      });
      state.filterSession.focusInitial();
    }

    function closeFilterEditor() {
      const editor = getRoot()?.querySelector("[data-lin-filter-editor]");
      if (editor) {
        closeFilterPicker();
        editor.removeEventListener("scroll", closeFilterPicker);
        editor
          .querySelector("[data-lin-filter-editor-scroll]")
          ?.removeEventListener("scroll", closeFilterPicker);
        editor.hidden = true;
      }
      state.filterDraft = null;
      state.filterSession?.close();
      state.filterSession = null;
    }

    function positionFilterPicker(
      picker = state.filterPicker,
      anchorButton = state.filterPickerAnchor,
    ) {
      if (!picker || !anchorButton) return;
      const anchor = anchorButton.getBoundingClientRect();
      if (picker.matches("[data-lin-filter-option-menu]")) {
        picker.style.width = `${Math.min(Math.max(anchor.width, 220), view().innerWidth - 16)}px`;
      }
      if (picker.matches("[data-lin-filter-op-menu]")) {
        picker.style.width = `${Math.min(Math.max(anchor.width, 144), view().innerWidth - 16)}px`;
        const available = Math.max(
          anchor.top - 16,
          view().innerHeight - anchor.bottom - 16,
        );
        picker.style.maxHeight = `${Math.max(0, available)}px`;
      }
      if (picker.matches("[data-lin-actions-menu]")) {
        // 两侧都放不下整份菜单时只缩小内部滚动区，保留触发按钮和三角之间的间隙。
        const available = Math.max(
          anchor.top - 16,
          view().innerHeight - anchor.bottom - 16,
        );
        picker.querySelector(".st-lin-actions-scroll").style.maxHeight =
          `${Math.max(0, available - 2)}px`;
      }
      const rect = picker.getBoundingClientRect();
      const left = Math.max(
        8,
        Math.min(anchor.left, view().innerWidth - rect.width - 8),
      );
      picker.style.left = `${left}px`;
      if (picker.matches("[data-lin-actions-menu]"))
        picker.style.setProperty(
          "--st-lin-actions-arrow-x",
          `${Math.max(12, Math.min(anchor.left + anchor.width / 2 - left, rect.width - 12))}px`,
        );
      const below = anchor.bottom + 8 + rect.height <= view().innerHeight - 8;
      picker.dataset.linFilterPlacement = below ? "below" : "above";
      picker.style.top = `${below ? anchor.bottom + 8 : Math.max(8, anchor.top - rect.height - 8)}px`;
    }

    function onFilterResize() {
      if (state.filterPicker) positionFilterPicker(state.filterPicker);
    }

    function closeFilterPicker(restoreFocus = true) {
      const picker = state.filterPicker;
      if (!picker) return;
      const button = state.filterPickerAnchor;
      state.filterPicker = null;
      state.filterPickerAnchor = null;
      view().removeEventListener("resize", onFilterResize);
      picker.hidePopover();
      picker.hidden = true;
      button?.setAttribute("aria-expanded", "false");
      if (picker.matches("[data-lin-filter-op-menu]")) {
        for (const option of picker.querySelectorAll(
          "[data-lin-filter-op-value]",
        ))
          option.tabIndex =
            option.getAttribute("aria-selected") === "true" ? 0 : -1;
      }
      if (picker.matches("[data-lin-filter-option-menu]")) {
        for (const option of picker.querySelectorAll(
          "[data-lin-filter-option]",
        ))
          option.closest("label").hidden = false;
        const row = button?.closest("[data-lin-filter-row]");
        const filter =
          row && state.filterDraft?.[Number(row.dataset.linFilterRow)];
        if (button && filter) {
          const display = filterValueDisplay(filter.field, filter.values);
          button.value = filter.values.length ? display.text : "";
          button.title = display.title;
        }
      }
      if (restoreFocus) button?.focus({ preventScroll: true });
    }

    function toggleFilterPicker(button, picker, initialSelector) {
      if (button.disabled) return;
      if (state.filterPicker === picker) {
        closeFilterPicker(false);
        return;
      }
      closeFilterPicker(false);
      picker.hidden = false;
      picker.showPopover();
      state.filterPicker = picker;
      state.filterPickerAnchor = button;
      button.setAttribute("aria-expanded", "true");
      positionFilterPicker();
      view().addEventListener("resize", onFilterResize);
      picker.querySelector(initialSelector)?.focus({ preventScroll: true });
    }

    function onFilterOperatorKey(event) {
      const trigger = event.target.closest("[data-lin-filter-op-trigger]");
      const option = event.target.closest("[data-lin-filter-op-value]");
      if (trigger && ["ArrowDown", "ArrowUp"].includes(event.key)) {
        event.preventDefault();
        if (!trigger.disabled) {
          const picker = trigger
            .closest("[data-lin-filter-row]")
            .querySelector("[data-lin-filter-op-menu]");
          if (state.filterPicker !== picker)
            toggleFilterPicker(trigger, picker, '[aria-selected="true"]');
        }
        return true;
      }
      if (
        !option ||
        state.filterPicker !== option.closest("[data-lin-filter-op-menu]")
      )
        return false;
      if (event.key === "Tab") {
        closeFilterPicker();
        return true;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
        return false;
      event.preventDefault();
      const options = Array.from(
        state.filterPicker.querySelectorAll("[data-lin-filter-op-value]"),
      );
      const index = options.indexOf(option);
      const next =
        options[
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? options.length - 1
              : Math.max(
                  0,
                  Math.min(
                    options.length - 1,
                    index + (event.key === "ArrowDown" ? 1 : -1),
                  ),
                )
        ];
      option.tabIndex = -1;
      next.tabIndex = 0;
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: "nearest" });
      return true;
    }
    function compileFilterRegex(value) {
      try {
        return { expression: new RegExp(text(value), "i"), error: null };
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        return { expression: null, error };
      }
    }

    function validateFilterDraft(filters) {
      let regexError = null;
      const invalid = filters.some((filter) => {
        if (!filterAvailability(filter.field).ready) return true;
        if (usesFilterOptionValues(filter.field, filter.op))
          return !filter.values.length;
        if (isRangeField(filter.field)) {
          const hasRange = isDateField(filter.field)
            ? !!filter.preset ||
              !!filter.dateStart ||
              !!filter.dateEnd ||
              filter.min !== "" ||
              filter.max !== ""
            : filter.min !== "" || filter.max !== "";
          return filter.op !== "unknown" && !hasRange;
        }
        if (FILTER_EMPTY_OPERATORS.includes(filter.op)) return false;
        if (!text(filter.value)) return true;
        if (
          ["lengthGt", "lengthLt", "countGt", "countLt"].includes(filter.op)
        ) {
          return (
            !/^\d+$/.test(text(filter.value)) ||
            !Number.isSafeInteger(Number(filter.value))
          );
        }
        if (filter.op === "regex") {
          const compiled = compileFilterRegex(filter.value);
          if (compiled.error) {
            regexError = compiled.error;
            return true;
          }
          filterExpressions.set(filter, compiled.expression);
        }
        return false;
      });
      return { invalid, regexError };
    }

    function shellHtml() {
      return `<div class="st-lin-filter-shell" data-lin-filter-shell>
              <div class="st-lin-filter-bar">
                <button class="st-lin-filter-icon-button" type="button" data-lin-filter-open aria-label="${esc(i18n("steam.independentName.filter", "筛选"))}" title="${esc(i18n("steam.independentName.filter", "筛选"))}">${iconHtml(FILTER_ICON_PATH, "st-lin-filter-icon")}</button>
                <div class="st-lin-filter-chips" data-lin-filter-chips></div>
                <button class="st-lin-btn st-lin-link st-lin-filter-add" type="button" data-lin-filter-add>${esc(i18n("steam.independentName.addFilter", "+ 添加筛选"))}</button>
                <button class="st-lin-btn st-lin-link st-lin-filter-clear" type="button" data-lin-filter-clear hidden disabled>${esc(i18n("steam.independentName.clearFilters", "清空筛选"))}</button>
              </div>
              <section class="st-lin-filter-editor" data-lin-filter-editor role="dialog" aria-modal="true" aria-label="${esc(i18n("steam.independentName.filter", "筛选"))}" hidden>
                <div class="st-lin-filter-editor-scroll" data-lin-filter-editor-scroll>
                  <div data-lin-filter-rows></div>
                  <button class="st-lin-btn st-lin-link" type="button" data-lin-filter-row-add>${esc(i18n("steam.independentName.addAndFilter", "+ 添加 AND 条件"))}</button>
                  <p class="st-lin-msg" data-lin-filter-msg role="status"></p>
                  <div class="st-lin-filter-actions">
                    <button class="st-lin-btn" type="button" data-lin-filter-cancel>${esc(i18n("common.cancel", "取消"))}</button>
                    <button class="st-lin-btn st-lin-primary" type="button" data-lin-filter-apply>${esc(i18n("steam.independentName.applyFilter", "应用"))}</button>
                  </div>
                </div>
              </section>
            </div>`;
    }
    function click(event) {
      const target = event.target;
      if (state.filterDraft) {
        const editor = target.closest("[data-lin-filter-editor]");
        if (!editor || target.closest("[data-lin-filter-cancel]")) {
          closeFilterEditor();
          return true;
        }
        if (
          state.filterPicker &&
          !state.filterPicker.contains(target) &&
          !target.closest(
            "[data-lin-filter-field], [data-lin-filter-values], [data-lin-filter-op-trigger]",
          )
        )
          closeFilterPicker(false);
        if (target.closest("[data-lin-filter-apply]")) {
          options.apply();
          return true;
        }
        if (target.closest("[data-lin-filter-row-add]")) {
          state.filterDraft.push(newFilter());
          renderFilterEditor();
          return true;
        }
        const del = target.closest("[data-lin-filter-delete]");
        if (del) {
          state.filterDraft.splice(Number(del.dataset.linFilterDelete), 1);
          renderFilterEditor();
          return true;
        }
        const row = target.closest("[data-lin-filter-row]");
        if (!row) return true;
        const operator = target.closest("[data-lin-filter-op-value]");
        if (operator) {
          const select = row.querySelector("[data-lin-filter-op]");
          select.value = operator.dataset.linFilterOpValue;
          select.dispatchEvent(new (view().Event)("change", { bubbles: true }));
          return true;
        }
        const operatorTrigger = target.closest("[data-lin-filter-op-trigger]");
        if (operatorTrigger) {
          toggleFilterPicker(
            operatorTrigger,
            row.querySelector("[data-lin-filter-op-menu]"),
            '[aria-selected="true"]',
          );
          return true;
        }
        const value = target.closest("[data-lin-filter-field-value]");
        if (value) {
          if (value.disabled) return true;
          const filter = state.filterDraft[Number(row.dataset.linFilterRow)];
          filter.field = value.dataset.linFilterFieldValue;
          filter.op = defaultFilterOperator(filter.field);
          filter.value = "";
          filter.values = [];
          filter.min = "";
          filter.max = "";
          filter.preset = isDateField(filter.field) ? "30m" : "";
          filter.dateStart = "";
          filter.dateEnd = "";
          renderFilterEditor();
          editor
            .querySelector(
              `[data-lin-filter-row="${row.dataset.linFilterRow}"] [data-lin-filter-field]`,
            )
            .focus({ preventScroll: true });
          return true;
        }
        const field = target.closest("[data-lin-filter-field]");
        if (field) {
          const picker = row.querySelector("[data-lin-filter-picker]");
          toggleFilterPicker(field, picker, "button");
          return true;
        }
        const values = target.closest("[data-lin-filter-values]");
        if (values) {
          const picker = row.querySelector("[data-lin-filter-option-menu]");
          toggleFilterPicker(values, picker, null);
        }
        return true;
      }
      if (
        target.closest(
          "[data-lin-filter-open], [data-lin-filter-add], [data-lin-filter-edit]",
        )
      ) {
        openFilterEditor(
          target.closest("button"),
          !!target.closest("[data-lin-filter-add]"),
        );
        return true;
      }
      const remove = target.closest("[data-lin-filter-remove]");
      if (remove && !options.locked()) {
        openFilterEditor(remove, false, Number(remove.dataset.linFilterRemove));
        return true;
      }
      if (target.closest("[data-lin-filter-clear]") && !options.locked()) {
        state.filters = [];
        options.change();
        renderFilterChips();
        return true;
      }

      return false;
    }
    function input(event) {
      if (event.target.matches?.("[data-lin-filter-option-search]")) {
        const query = text(event.target.value).toLocaleLowerCase();
        const menu =
          event.target.closest("[data-lin-filter-option-menu]") ||
          event.target
            .closest("[data-lin-filter-row]")
            ?.querySelector("[data-lin-filter-option-menu]");
        for (const option of menu?.querySelectorAll(
          "[data-lin-filter-option]",
        ) || []) {
          option.closest("label").hidden =
            !!query &&
            !text(option.dataset.linFilterSearchText).includes(query);
        }
        return true;
      }
      if (
        event.target.matches?.("[data-lin-filter-value]") &&
        state.filterDraft
      ) {
        const index = Number(
          event.target.closest("[data-lin-filter-row]").dataset.linFilterRow,
        );
        state.filterDraft[index].value = event.target.value;
        return true;
      }
      if (
        event.target.matches?.(
          "[data-lin-filter-min], [data-lin-filter-max]",
        ) &&
        state.filterDraft
      ) {
        const index = Number(
          event.target.closest("[data-lin-filter-row]").dataset.linFilterRow,
        );
        const filter = state.filterDraft[index];
        if (event.target.matches("[data-lin-filter-min]"))
          filter.min = event.target.value;
        else filter.max = event.target.value;
        return true;
      }
      if (
        event.target.matches?.(
          "[data-lin-filter-date-start], [data-lin-filter-date-end]",
        ) &&
        state.filterDraft
      ) {
        const index = Number(
          event.target.closest("[data-lin-filter-row]").dataset.linFilterRow,
        );
        const filter = state.filterDraft[index];
        if (event.target.matches("[data-lin-filter-date-start]"))
          filter.dateStart = event.target.value;
        else filter.dateEnd = event.target.value;
        return true;
      }

      return false;
    }
    function change(event) {
      const filterRow = event.target.closest("[data-lin-filter-row]");
      if (filterRow && state.filterDraft) {
        const filter =
          state.filterDraft[Number(filterRow.dataset.linFilterRow)];
        if (event.target.matches("[data-lin-filter-op]")) {
          filter.op = event.target.value;
          const index = filterRow.dataset.linFilterRow;
          renderFilterEditor();
          getRoot()
            .querySelector(
              `[data-lin-filter-row="${index}"] [data-lin-filter-op-trigger]`,
            )
            .focus({ preventScroll: true });
        } else if (event.target.matches("[data-lin-filter-date-preset]")) {
          filter.preset = event.target.value;
          renderFilterEditor();
          getRoot()
            .querySelector(
              `[data-lin-filter-row="${filterRow.dataset.linFilterRow}"] [data-lin-filter-date-preset]`,
            )
            ?.focus({ preventScroll: true });
        } else if (
          event.target.matches(
            "[data-lin-filter-option], [data-lin-filter-type]",
          )
        ) {
          const type =
            event.target.dataset.linFilterOption ||
            event.target.dataset.linFilterType;
          filter.values = filter.values.filter((value) => value !== type);
          if (event.target.checked) filter.values.push(type);
          const input = filterRow.querySelector("[data-lin-filter-values]");
          const display = filterValueDisplay(filter.field, filter.values);
          if (input) {
            input.value = display.text;
            input.title = display.title;
            input.setAttribute(
              "aria-label",
              `${i18n("steam.independentName.filterValue", "筛选值")}: ${display.title}`,
            );
          }
        }
        return true;
      }
      return false;
    }
    return Object.freeze({
      validateFilterDraft,
      shellHtml,
      renderFilterChips,
      renderFilterEditor,
      openFilterEditor,
      closeFilterEditor,
      positionFilterPicker,
      closeFilterPicker,
      toggleFilterPicker,
      onFilterOperatorKey,
      click,
      input,
      change,
    });
  }
  /** 按 STNameTable 校验过的列顺序生成同宽的表头和表身，宽度随拖动更新 */
  // Tabler Icons 3.52.0 outline/cloud.svg、alert-triangle.svg，授权见 images/tabler/LICENSE
  const CLOUD_PATH = "M6.657 18c-2.572 0 -4.657 -2.007 -4.657 -4.483c0 -2.475 2.085 -4.482 4.657 -4.482c.393 -1.762 1.794 -3.2 3.675 -3.773c1.88 -.572 3.956 -.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.913 0 3.464 1.56 3.464 3.486c0 1.927 -1.551 3.487 -3.465 3.487h-11.878";

  const ALERT_PATH = "M12 9v4M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0M12 16h.01";

  // 两版排序名称都按 Steam 确认的原值比较。未完成的输入优先标红，修正时重新比较原值
  function sortChanges(base, current, invalid, failure) {
    const fields = {};
    for (const key of ["custom_name", "mnemonic", "pinyin", "prefix"]) {
      const id = key === "custom_name" ? "custom" : key;
      if (invalid?.[id] !== undefined) fields[id] = "error";
      else if (current[key] !== base[key]) fields[id] = failure ? "error" : "dirty";
    }
    return fields;
  }

  function sortFieldError(id, i18n) {
    if (id === "mnemonic") return i18n("nameImport.mnemonics", "助记符只能包含英文字母、数字，多个助记符用逗号分隔");
    if (id === "pinyin") return i18n("steam.libraryCustomName.invalidPinyin", "请直接填写拼音全拼，不要包含方括号。");
    return i18n("steam.libraryCustomName.invalidPrefix", "请输入排序前缀，例如 01。");
  }

  // 名称服务校验适用于名称、助记符和全拼，不用于 Steam 原生排序名
  function nameFieldError(value, field, i18n, device = false) {
    if (device ? /\p{Cc}/u.test(value) : /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value))
      return i18n("nameImport.control", "$field$包含非法控制字符", { field });
    if (/[<>]|&(?:lt|gt);|&#(?:0*(?:60|62)|x0*3[ce]);/i.test(value))
      return i18n("nameImport.angles", "$field$不能包含尖括号", { field });
    if (value.length > 200 && Array.from(value.trim().replace(/\s+/gu, " ")).length > 200)
      return i18n("nameImport.length", "$field$长度超过 $max$ 个字符", { field, max: 200 });
    return "";
  }

  function markInput(input, change, reason) {
    const invalid = String(change === "error");
    if (input.getAttribute("aria-invalid") !== invalid) input.setAttribute("aria-invalid", invalid);
    if (reason && input.title !== reason) input.title = reason;
    else if (!reason && input.title) input.removeAttribute("title");
  }

  // 单条和批量各自复用一个详情面板，调用方提供当前游戏的保存回执及可用操作
  function createRowStatus(root, i18n, esc, describe, { cloudSync }) {
    const path = cloudSync ? CLOUD_PATH : ALERT_PATH;
    const title = i18n("steam.nameBatch.statusTitle", "名称状态");
    let anchor = null, panel = null, timer = 0, restoring = false;
    function icon(appid, tone) {
      return `<button type="button" class="st-name-status" data-name-status="${tone}" data-name-id="${appid}" title="${esc(title)}" aria-label="${esc(title)} ${appid}" aria-expanded="false" aria-haspopup="dialog"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"></path></svg></button>`;
    }
    function cancelTimer() {
      window.clearTimeout(timer);
      timer = 0;
    }
    function focus(appid) {
      const trigger = root.querySelector(`[data-name-id="${appid}"]`);
      if (!trigger?.dataset.nameStatus) return;
      restoring = true;
      trigger.focus({ preventScroll: true });
      restoring = false;
    }
    function close(restore = false) {
      cancelTimer();
      if (!anchor) return false;
      const trigger = anchor;
      // 仅在窗口内操作过详情时还焦，悬停另一行后按 Esc 保持原输入框光标
      const returnFocus = restore && panel.contains(root.ownerDocument.activeElement);
      trigger.title = title;
      trigger.setAttribute("aria-expanded", "false");
      trigger.removeAttribute("aria-controls");
      anchor = null;
      panel.remove();
      panel = null;
      if (returnFocus) focus(trigger.dataset.nameId);
      return true;
    }
    function contains(target) {
      return target && (anchor.contains(target) || panel.contains(target));
    }
    function position() {
      const view = root.ownerDocument.defaultView;
      const rect = anchor.getBoundingClientRect();
      const { width, height } = panel.getBoundingClientRect();
      const left = rect.right + width <= view.innerWidth - 8 ? rect.right : rect.left - width;
      panel.style.left = Math.max(8, Math.min(left, view.innerWidth - width - 8)) + "px";
      panel.style.top = Math.max(8, Math.min(rect.top - 8, view.innerHeight - height - 8)) + "px";
    }
    function show(trigger) {
      cancelTimer();
      if (trigger === anchor) return;
      close();
      const doc = root.ownerDocument;
      anchor = trigger;
      panel = doc.createElement("section");
      panel.id = root.id + "-name-status";
      panel.className = "st-name-status-panel";
      panel.setAttribute("popover", "manual");
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-label", title);
      panel.tabIndex = -1;
      fillPanel(trigger);
      trigger.removeAttribute("title");
      trigger.setAttribute("aria-controls", panel.id);
      trigger.setAttribute("aria-expanded", "true");
      root.appendChild(panel);
      panel.showPopover();
      position();
    }
    function fillPanel(trigger) {
      const appid = Number(trigger.dataset.nameId);
      const info = describe(appid);
      const doc = root.ownerDocument;
      panel.replaceChildren();
      function append(parent, tag, text) {
        const node = doc.createElement(tag);
        node.textContent = text;
        parent.appendChild(node);
        return node;
      }
      append(panel, "strong", title);
      const list = append(panel, "dl", "");
      function item(label, value) {
        append(list, "dt", label);
        append(list, "dd", value);
      }
      item(i18n("steam.nameBatch.local", "本地保存"), info.local);
      if (cloudSync) item(i18n("steam.nameBatch.cloud", "云端同步"), info.cloud);
      item(i18n("steam.nameBatch.sort", "排序名称"), info.sort);
      // 完整保留可见的错误正文，来自云端或 Steam 的字符串只作为文本放入面板
      for (const detail of new Set(info.details.filter(Boolean))) append(panel, "p", detail);
      if (info.compare || info.reload) {
        const footer = append(panel, "footer", "");
        function action(key, label) {
          const button = append(footer, "button", label);
          button.type = "button";
          button.className = "st-lin-btn";
          button.dataset[key] = appid;
        }
        if (info.compare) action("linCompare", i18n("steam.independentName.compare", "核对名称"));
        if (info.reload) action("linNativeRetry", i18n("steam.nativeSortName.reload", "重新读取"));
      }
    }
    function enter(event) {
      if (restoring) return;
      if (panel?.contains(event.target)) { cancelTimer(); return; }
      const trigger = event.target.closest("[data-name-status]");
      if (!trigger?.dataset.nameStatus) return;
      if (event.type !== "pointerover" || anchor === trigger) {
        show(trigger);
        return;
      }
      // 横穿表格去编辑相邻字段时不挡住输入框，点击和键盘聚焦仍立即展开
      cancelTimer();
      timer = window.setTimeout(() => {
        if (trigger.matches(":hover") && trigger.dataset.nameStatus) show(trigger);
        else close();
      }, 160);
    }
    function leave(event) {
      if (!anchor) {
        if (timer && event.target.matches("[data-name-status]")) cancelTimer();
        return;
      }
      if (!contains(event.target) || contains(event.relatedTarget)) return;
      cancelTimer();
      // 给鼠标从云朵斜向移入详情留出余量，面板内部选字、滚动和按钮之间移动不会触发收起
      timer = window.setTimeout(() => {
        if (anchor && !panel.matches(":hover, :focus-visible, :has(:focus-visible)") && !anchor.matches(":hover, :focus-visible")) close();
      }, 220);
    }
    function outside(event) {
      if (anchor && !contains(event.target)) close();
    }
    function keydown(event) {
      if (!anchor || event.key !== "Tab") return;
      if (event.target === anchor && !event.shiftKey) {
        event.preventDefault();
        (panel.querySelector("button") || panel).focus({ preventScroll: true });
      } else if (event.target === panel || panel.contains(event.target)) {
        const buttons = panel.querySelectorAll("button");
        if (event.shiftKey && (event.target === panel || event.target === buttons[0])) {
          event.preventDefault();
          close(true);
        } else if (!event.shiftKey && (!buttons.length || event.target === buttons[buttons.length - 1])) close(true);
      }
    }
    // 监听与原生窗口根节点同寿命，虚拟行重建不重复绑定
    root.addEventListener("pointerover", enter);
    root.addEventListener("pointerout", leave);
    root.addEventListener("pointerdown", outside);
    root.addEventListener("focusin", enter);
    root.addEventListener("focusout", leave);
    root.addEventListener("click", enter);
    root.addEventListener("keydown", keydown);
    function update(tr, status) {
      const trigger = tr.querySelector("[data-name-status]");
      if (anchor === trigger) {
        if (!status.tone) close();
        else {
          const focused = panel.contains(root.ownerDocument.activeElement);
          fillPanel(trigger);
          position();
          if (focused) panel.focus({ preventScroll: true });
        }
      }
      if (trigger.dataset.nameStatus !== status.tone) trigger.dataset.nameStatus = status.tone;
      for (const cell of tr.querySelectorAll("[data-lin-col]")) {
        const change = status.fields[cell.dataset.linCol] || "";
        if (cell.dataset.nameChange !== change) cell.dataset.nameChange = change;
        if (status.errors) {
          const input = cell.matches("input") ? cell : cell.querySelector("input[type=text]");
          if (input) markInput(input, change, status.errors[cell.dataset.linCol]);
        }
      }
    }
    function scroll() {
      // 横向滚动把图标移到鼠标下时，scroll 事件可能晚于 pointerover
      if (!anchor) return;
      if (anchor.matches(":hover")) position();
      else close();
    }
    return { icon, update, close, scroll, focus };
  }

  function colgroupHtml(order) {
    return `<colgroup data-lin-colgroup><col>${order.map(id => `<col data-lin-col="${id}" style="width:var(--st-lin-col-${id})">`).join("")}</colgroup>`;
  }

  function toolbarHtml(o) {
    // Attr 和 menuHtml 只来自调用方固定模板；所有用户文本仍由 esc 转义。
    const { esc, i18n } = o,
      disabled = (value) => (value ? "disabled" : "");
    return `<div class="st-lin-toolbar st-lin-selection-bar">
      <button class="st-lin-btn st-lin-primary" type="button" ${o.saveAttr} ${disabled(o.saveDisabled)}>${esc(i18n("steam.independentName.saveChanges", "保存修改"))}</button>
      <span class="st-lin-msg" ${o.selectedAttr}>${esc(o.selectedText || "")}</span>
      <div class="st-lin-file-tools">
        <button class="st-lin-btn" type="button" ${o.actionsAttr} aria-controls="${esc(o.menuId)}" aria-expanded="false" ${disabled(o.locked)}>${esc(i18n("steam.independentName.bulk.menu", "批量操作"))} ▾</button>
        <div id="${esc(o.menuId)}" class="st-lin-actions-menu" ${o.menuAttr} popover="manual" hidden><div class="st-lin-actions-scroll">${o.menuHtml}</div></div>
        <input ${o.searchAttr} type="search" value="${esc(o.searchValue)}" aria-label="${esc(o.searchLabel)}" placeholder="${esc(o.searchLabel)}" ${disabled(o.searchDisabled)}>

      </div></div>`;
  }
  function operators(i18n, kind) {
    const keys =
      kind === "range"
        ? ["between", "unknown"]
        : kind === "alias"
          ? [
              "equals",
              "notEquals",
              "startsWith",
              "endsWith",
              "contains",
              "notContains",
              "empty",
              "notEmpty",
              "regex",
              "countGt",
              "countLt",
            ]
          : [
              "equals",
              "notEquals",
              "startsWith",
              "endsWith",
              "contains",
              "notContains",
              "empty",
              "notEmpty",
              "lengthGt",
              "lengthLt",
              "regex",
            ];
    const labels = {
      notEmpty: "不为空",
      empty: "为空",
      contains: "包含",
      notContains: "不包含",
      equals: "等于",
      notEquals: "不等于",
      between: "范围内",
      unknown: "未提供",
      startsWith: "以…开头",
      endsWith: "以…结尾",
      lengthGt: "长度大于",
      lengthLt: "长度小于",
      regex: "正则匹配",
      countGt: "数量大于",
      countLt: "数量小于",
    };
    return keys.map((key) => [
      key,
      i18n(
        `steam.independentName.filterOp${key[0].toUpperCase()}${key.slice(1)}`,
        labels[key],
      ),
    ]);
  }

  function matchesText(filter, candidates, expression) {
    return window.STWorkflowFields.query.matchText(filter.op, candidates, filter.value, expression);
  }
  const FILTER_GROUPS = window.STWorkflowFields.groups.map(([title,entries])=>[title,entries[0][0],entries.map(([key])=>key).filter(key=>!["official","current","sort","appid"].includes(key))]);
  const FIELD_LABELS = window.STWorkflowFields.labels;


  // 名称字段只由各版适配器读取；分类、范围和未知值规则在此共用，不读取存储或 Steam 全局对象。
  function createFilters({state,i18n,expressions:filterExpressions,nameFields,readValues,defaultField,isNameReady=()=>true}) {
    const text=value=>String(value??'').trim();
    let collectionMeta=null, collectionLabels=null;
    const groups=FILTER_GROUPS.map(([title,id,fields])=>[title,id==='official'?nameFields.filter(([key])=>key!=='appid').map(([key])=>key):id==='appid'&&nameFields.some(([key])=>key==='appid')?['appid',...fields]:fields,id]);
    function filterFields() {
      const names = new Map(nameFields);
      return groups.flatMap(([, fields]) => fields.map(field => [field, names.get(field) || (field==='app_type'?i18n('steam.independentName.gameType','游戏类型'):i18n('steam.independentName.filterField'+field, FIELD_LABELS[field]))]));
    }

    function filterGroups() {
      const labels = Object.fromEntries(filterFields());
      return groups.map(([group, fields, id]) => [i18n(`nameFilter.group.${id}`, group), fields.map(field => [field, labels[field]])]);
    }

    function gameTypes() { return window.STWorkflowFields.query.options("app_type", undefined, i18n); }

    function isDiscreteField(field) {
      return ["app_type", "sources", "original_language", "collections", "modes", "status", "privacy", "languages", "genres", "features", "tags", "hardware", "accessibility", "review_score"].includes(field);
    }

    const FILTER_SET_OPERATORS = Object.freeze(["equals", "notEquals", "contains", "notContains"]);
    const FILTER_TEXT_OPERATORS = Object.freeze(["startsWith", "endsWith", "lengthGt", "lengthLt", "regex"]);

    function isAliasField(field) {
      return field === "aliases" || field === "collection_names";
    }

    function usesFilterOptionValues(field, op) {
      return isDiscreteField(field) && FILTER_SET_OPERATORS.includes(op);
    }

    function defaultFilterOperator(field) {
      if (isRangeField(field)) return "between";
      if (isDiscreteField(field)) return "equals";
      return "notEmpty";
    }

    function isRangeField(field) {
      return ["metacritic_score", "date_added", "date_release", "date_last_played", "playtime_minutes"].includes(field);
    }

    function isDateField(field) {
      return ["date_added", "date_release", "date_last_played"].includes(field);
    }

    function operators(field) { return window.SteamBuff.nameBatch.operators(i18n, isRangeField(field) ? "range" : isAliasField(field) ? "alias" : "text"); }

    function newFilter() {
      return { field: defaultField, op: "notEmpty", value: "", values: [], min: "", max: "", preset: "", dateStart: "", dateEnd: "" };
    }

    function gameType(type) {
      if (!Number.isSafeInteger(type)) throw new TypeError(i18n("steam.independentName.typeMissing", "游戏类型数据不可用，请更新扩展后重试"));
      // Steam AppOverview 的 EProtoAppType 枚举；其余实际类型归入“其他”
      return classifyAppType(type);
    }

    function filterAvailability(field) {
      if (field === "collection_names") return filterAvailability("collections");
      if (nameFields.some(([key]) => key === field) && !isDiscreteField(field)) {
        const ready = state.rows.some(row => isNameReady(row, field));
        return { ready, message: ready ? "" : i18n("steam.independentName.metadataUnavailable", "$field$数据不可用，请更新扩展后重试", { field: filterFields().find(([key]) => key === field)?.[1] || field }) };
      }
      if (field === "app_type") {
        const ready = state.rows.length > 0 && state.rows.some(row => Number.isSafeInteger(row.app_type));
        return { ready, message: ready ? "" : i18n("steam.independentName.typeMissing", "游戏类型数据不可用，请更新扩展后重试") };
      }
      if (state.meta?.capabilities?.[field] === false) {
        const label = filterFields().find(([key]) => key === field)?.[1] || field;
        return { ready: false, message: i18n("steam.independentName.metadataUnavailable", "$field$数据不可用，请更新扩展后重试", { field: label }) };
      }
      const ready = state.rows.some(row => rowMetadata(row, field).ready);
      const label = filterFields().find(([key]) => key === field)?.[1] || field;
      return { ready, message: ready ? "" : i18n("steam.independentName.metadataUnavailable", "$field$数据不可用，请更新扩展后重试", { field: label }) };
    }

    function optionList(field) {
      const dynamic = state.meta?.options?.[field === "collections" ? "collections" : field === "tags" ? "tags" : field === "languages" ? "languages" : field === "original_language" ? "originalLanguages" : ""];
      return window.STWorkflowFields.query.options(field, Array.isArray(dynamic) && dynamic.length ? dynamic.map(({value, label}) => [value, label]) : undefined, i18n);
    }

    function datePresets() { return window.STWorkflowFields.query.datePresets(i18n); }

    function dateRange(filter, now = Date.now()) {
      if (!isDateField(filter.field)) return null;
      if (filter.preset && filter.preset !== "custom") {
        const seconds = Math.floor(now / 1000);
        const durations = { "30m": 30 * 60, "1h": 60 * 60, "6h": 6 * 60 * 60, "24h": 24 * 60 * 60, "3d": 3 * 86400, "7d": 7 * 86400, "14d": 14 * 86400, "30d": 30 * 86400 };
        if (durations[filter.preset]) return { min: seconds - durations[filter.preset], max: seconds };
        const today = new Date(now);
        today.setHours(0, 0, 0, 0);
        const start = Math.floor(today.getTime() / 1000);
        if (filter.preset === "today") return { min: start, max: seconds };
        if (filter.preset === "yesterday") return { min: start - 86400, max: start - 1 };
      }
      if (filter.preset === "custom") {
        const start = filter.dateStart ? new Date(`${filter.dateStart}T00:00:00`).getTime() : NaN;
        const end = filter.dateEnd ? new Date(`${filter.dateEnd}T23:59:59`).getTime() : NaN;
        return { min: Number.isFinite(start) ? Math.floor(start / 1000) : -Infinity, max: Number.isFinite(end) ? Math.floor(end / 1000) : Infinity };
      }
      return null;
    }

    function rowMetadata(row, field) {
      const metadata = row?.metadata;
      if (!metadata || metadata.ready?.[field] === false) return { ready: false, values: [] };
      if (field === "date_added" || field === "date_release" || field === "date_last_played") {
        const value = metadata.dates?.[{ date_added: "added", date_release: "release", date_last_played: "last_played" }[field]];
        return { ready: Number.isFinite(value), value };
      }
      if (field === "metacritic_score" || field === "playtime_minutes") {
        const value = metadata[field];
        return { ready: Number.isFinite(value), value };
      }
      const value = metadata[field];
      if (field === "privacy" && Array.isArray(value) && value.length === 0 && metadata.ready?.privacy !== false) {
        return { ready: true, values: ["normal"], empty: true };
      }
      if (field === "original_language") {
        const values = Array.isArray(value) ? value.map(String) : value == null ? [] : [String(value)];
        return { ready: value !== undefined && value !== null, values, empty: values.length === 0 };
      }
      if (field === "languages") {
        const values = Array.isArray(value) ? value.map(item => String(item) === "sc_schinese" ? "schinese" : String(item)) : [];
        return { ready: Array.isArray(value), values, empty: Array.isArray(value) && values.length === 0 };
      }
      const values = Array.isArray(value) ? value.map(String) : value === undefined || value === null ? [] : [String(value)];
      return { ready: value !== undefined && value !== null, values, empty: values.length === 0 };
    }

    function optionLabels(field) {
      return new Map((field === "app_type" ? gameTypes() : optionList(field)).map(([value, label]) => [String(value), label]));
    }

    function displayValues(field, values) {
      const labels = optionLabels(field);
      return values.filter(value => labels.has(String(value))).map(value => labels.get(String(value)));
    }


    // 仅语法错误作为输入校验结果返回；其他异常由应用筛选的责任层记录

    function matchesText(filter, candidates) { return window.SteamBuff.nameBatch.matchesText(filter, candidates, filterExpressions.get(filter)); }

    function matchesDiscrete(filter, metadata) {
      if (!metadata.ready) return false;
      if (filter.op === "empty") return metadata.empty ?? metadata.values.length === 0;
      if (filter.op === "notEmpty") return !(metadata.empty ?? metadata.values.length === 0);
      if (FILTER_TEXT_OPERATORS.includes(filter.op)) {
        const labels = optionLabels(filter.field);
        if (metadata.values.some(value => !labels.has(String(value)))) return false;
        return matchesText(filter, displayValues(filter.field, metadata.values));
      }
      const wanted = new Set(filter.values.map(String));
      const foundValues = new Set(metadata.values.map(String));
      if (filter.field === "original_language") {
        const intersects = Array.from(foundValues).some(value => wanted.has(value));
        const exact = foundValues.size === wanted.size && Array.from(foundValues).every(value => wanted.has(value));
        if (filter.op === "contains") return intersects;
        if (filter.op === "notContains") return !intersects;
        if (filter.op === "equals") return exact;
        return !exact;
      }
      const found = Array.from(foundValues).some(value => wanted.has(value));
      return filter.op === "equals" || filter.op === "contains" ? found : !found;
    }

    function matchesAppType(filter, row) {
      if (!Number.isSafeInteger(row?.app_type)) return false;
      return matchesDiscrete(filter, { ready: true, values: [gameType(row.app_type)], empty: false });
    }

    function matchesRange(filter, metadata) {
      if (filter.op === "unknown") return !metadata.ready;
      if (!metadata.ready) return false;
      const value = Number(metadata.value);
      const preset = dateRange(filter);
      const min = preset ? preset.min : (filter.min == null || filter.min === "" ? -Infinity : Number(filter.min));
      const max = preset ? preset.max : (filter.max == null || filter.max === "" ? Infinity : Number(filter.max));
      return Number.isFinite(value) && Number.isFinite(min) && Number.isFinite(max) && min <= max && value >= min && value <= max;
    }


    function matches(filter, row) {
      if (filter.field === "collection_names") {
        // 元数据由完整消息快照替换；同一轮筛选只建立一次分组 ID 到名称的映射。
        if(collectionMeta!==state.meta||!collectionLabels){collectionMeta=state.meta;collectionLabels=optionLabels("collections");}
        const metadata = rowMetadata(row, "collections"), labels = collectionLabels;
        if (!metadata.ready || metadata.values.some(id => !labels.has(id))) return false;
        const ids = new Set(metadata.values);
        if (filter.op === "countGt") return ids.size > Number(filter.value);
        if (filter.op === "countLt") return ids.size < Number(filter.value);
        if (filter.op === "empty") return ids.size === 0;
        if (filter.op === "notEmpty") return ids.size > 0;
        return matchesText(filter, Array.from(ids, id => labels.get(id)));
      }
      if (filter.field === 'app_type') return matchesAppType(filter,row);
      if (isDiscreteField(filter.field)) return matchesDiscrete(filter,rowMetadata(row,filter.field));
      if (isRangeField(filter.field)) return matchesRange(filter,rowMetadata(row,filter.field));
      if (!isNameReady(row, filter.field)) return false;
      const values=readValues(row,filter.field).map(value=>text(value).toLowerCase()).filter(Boolean);
      if (filter.op==='empty') return values.length===0;
      if (filter.op==='notEmpty') return values.length>0;
      if (filter.op==='countGt'||filter.op==='countLt') return filter.op==='countGt'?values.length>Number(filter.value):values.length<Number(filter.value);
      return matchesText(filter,values);
    }
    return Object.freeze({filterFields,filterGroups,operators,usesFilterOptionValues,displayValues,isRangeField,isDateField,datePresets,filterAvailability,optionList,gameTypes,newFilter,defaultFilterOperator,matches});
  }
  function actionGroupsHtml(groups,esc,i18n) {
    return groups.map(([key,contents])=>'<div class="st-lin-actions-group" data-lin-actions-group="'+key+'"><strong>'+esc(i18n('steam.independentName.bulk.'+key,({add:'添加',generate:'生成',clear:'清空',selection:'选择',other:'其他'})[key]))+'</strong><div>'+contents+'</div></div>').join('');
  }

  function classifyAppType(type) {
    if (!Number.isSafeInteger(type)) throw new TypeError("游戏类型数据不可用");
    return { 1: "game", 2: "software", 4: "tool", 8192: "audio", 2048: "video" }[type] || "other";
  }
  /** 打开名称批量操作的模态进度窗口。运行时的关闭请求交给调用方，结束后确认关闭并恢复焦点 */
  /** 两版保存共用的进度和结果。免费版沿用批量窗口的键盘层，捐赠版使用原生模态框。
   * 仅展示队列回执，停止和重试分别由调用方对原任务及未成功项执行
   */
  function openSaveProgress(host, i18n, { layer, heading, message, total, onCancel, onPause, restoreFocus, onRetry, clear }) {
    const doc = host.ownerDocument;
    const css = window.STComponents.css;
    const text = (key, fallback, params) => i18n("steam.nameBatch." + key, fallback, params);
    const panel = doc.createElement(layer ? "div" : "dialog");
    panel.className = "st-save-panel" + (layer ? "" : " st-name-community-progress");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-labelledby", "st-save-heading");
    function node(tag, parent, cls, label) {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (label) el.textContent = label;
      parent.append(el);
      return el;
    }
    const style = node("style", panel);
    style.textContent = css.compose(
      css.dialog({ variant: "progress", surfaceSelectors: ".st-save-panel",
        headerSelectors: ".st-save-head", titleSelectors: ".st-save-head h3",
        bodySelectors: ".st-save-body", footerSelectors: ".st-save-actions",
        surfacePadding: "0", surfaceTransform: "none" }),
      css.button(".st-save-actions button", { variant: "secondary", minWidth: "76px" }),
      css.button(".st-save-actions .primary", { variant: "primary", minWidth: "76px" }),
      css.button(".st-save-actions .stop", { variant: "danger", minWidth: "76px" }),
      `.st-save-panel{display:flex;flex-direction:column;box-sizing:border-box;font-family:var(--st-font-family-base);max-width:calc(100vw - 32px);max-height:calc(100vh - 32px)}
      .st-save-panel::backdrop,.st-save-layer:not([hidden]){background:color-mix(in srgb,var(--st-dialog-overlay-bg) 66%,transparent)!important}
      .st-save-panel [hidden]{display:none!important}
      .st-save-body{overflow:auto;font-size:14px;overflow-wrap:anywhere}
      .st-save-body p{margin:0;white-space:pre-line;outline:none;line-height:1.55}
      .st-save-body progress{inline-size:100%;height:8px;display:block;appearance:none;border:0;border-radius:var(--st-radius-pill);overflow:hidden;margin:12px 0}
      .st-save-body progress::-webkit-progress-bar{background:var(--st-color-bg-input)}
      .st-save-body progress::-webkit-progress-value{background:var(--st-gradient-primary-progress);transition:width var(--st-motion-fast)}
      .st-save-body progress.wait::-webkit-progress-value{background-size:200% 100%;animation:st-save-wait 1.5s linear infinite alternate}
      @keyframes st-save-wait{to{background-position:100% 0}}
      @media(prefers-reduced-motion:reduce){.st-save-body progress.wait::-webkit-progress-value{animation:none;transition:none}}
      .st-save-pct{float:right;margin-left:8px;color:var(--st-color-steam-blue)}
      .st-save-info,.st-save-counts{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--st-color-text-secondary);font-variant-numeric:tabular-nums}
      .st-save-counts,.st-save-body details,.st-save-clock,.st-save-confirm{margin-top:12px}
      .st-save-ok{color:var(--st-color-success)}
      .st-save-issues{color:var(--st-color-danger-text)}
      .st-save-clock,.st-save-confirm{color:var(--st-color-warning)}
      .st-save-body summary{cursor:pointer;color:var(--st-color-steam-blue)}
      .st-save-body details div{white-space:pre-line;padding:8px 0;border-bottom:1px solid var(--st-color-border-normal)}
      .st-save-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
      .st-save-actions .primary{order:1}`
    );
    const head = node("header", panel, "st-save-head");
    const title = node("h3", head, "", heading);
    title.id = "st-save-heading";
    const body = node("div", panel, "st-save-body");
    const percent = node("strong", body, "st-save-pct");
    const status = node("p", body, "", message);
    status.setAttribute("role", "status");
    status.tabIndex = -1;
    const bar = node("progress", body);
    bar.setAttribute("aria-labelledby", title.id);
    const info = node("div", body, "st-save-info");
    const processed = node("span", info);
    const remaining = node("span", info);
    const counts = node("div", body, "st-save-counts");
    const success = node("span", counts, "st-save-ok");
    const skipped = node("span", counts);
    const failed = node("span", counts);
    const clock = node("div", body, "st-save-clock");
    const details = node("details", body);
    node("summary", details, "", text("failureDetails", "查看失败详情")).tabIndex = 0;
    const confirm = node("div", body, "st-save-confirm", text("stopPrompt", "停止后已写入的内容会保留，未处理的修改留在草稿中。确定停止？"));
    const footer = node("footer", panel, "st-save-actions");
    const pause = node("button", footer, "primary");
    const stop = node("button", footer, "stop", text("stopSave", "停止保存"));
    stop.dataset.nameProgressClose = "";
    const retry = node("button", footer, "primary", text("retryFailed", "重试失败项目"));
    const back = node("button", footer, "", i18n("common.cancel", "取消"));
    const accept = node("button", footer, "stop", text("stopSave", "停止保存"));
    for (const btn of footer.children) btn.type = "button";
    let running = true, until = 0, timer = 0, paused = false;
    const cancelConfirm = show => {
      confirm.hidden = back.hidden = accept.hidden = !show;
      pause.hidden = stop.hidden = show;
      if (show) back.focus();
      else pause.focus();
    };
    function countdown(end) {
      if (until === end) return;
      until = end;
      window.clearTimeout(timer);
      clock.hidden = !end;
      if (!end) return;
      // 只在批间等待时按绝对截止时间重绘，状态查询不会把倒计时重置到 30 秒
      function tick() {
        const seconds = Math.ceil((until - Date.now()) / 1000);
        clock.hidden = seconds <= 0;
        if (seconds > 0) {
          clock.textContent = text("nextBatch", "预计 $seconds$ 秒后继续保存", { seconds });
          timer = window.setTimeout(tick, 1000);
        }
      }
      tick();
    }
    function update(stats, phase, batch, isPaused, pending = false) {
      if (!running) return;
      paused = isPaused;
      const done = stats.success + stats.failed + stats.skipped;
      const current = Math.min(stats.total, done + (batch?.notified || 0));
      if (phase !== status.textContent) status.textContent = phase;
      bar.max = stats.total;
      bar.value = current;
      percent.textContent = Math.floor(100 * current / stats.total) + "%";
      processed.textContent = text("saveCount", "已处理 $done$ / $total$", { done: current, total: stats.total });
      remaining.textContent = text("remaining", "剩余 $n$ 项", { n: stats.total - current });
      success.textContent = clear ? text("cleared", "已清空 $n$", { n: stats.success }) : text("successful", "成功 $n$", { n: stats.success });
      skipped.textContent = text("saveSkipped", "跳过 $n$", { n: stats.skipped });
      failed.textContent = text("failed", "失败 $n$", { n: stats.failed });
      failed.className = stats.failed ? "st-save-issues" : "";
      pause.textContent = isPaused ? i18n("common.continue", "继续") : i18n("common.pause", "暂停");
      pause.dataset.lcnProgress = isPaused ? "resume" : "pause";
      pause.disabled = pending;
      if (layer) stop.disabled = pending;
      const waiting = batch?.waiting && !isPaused;
      bar.classList.toggle("wait", !!waiting);
      countdown(waiting ? batch.waitUntil : 0);
    }
    function close() {
      countdown(0);
      if (!layer && panel.open) panel.close();
      panel.remove();
    }
    function dismiss() {
      if (!running) { close(); restoreFocus(); return; }
      if (stop.disabled) return;
      if (!layer) cancelConfirm(confirm.hidden);
      else onCancel();
    }
    pause.addEventListener("click", () => onPause(paused ? "resume" : "pause"));
    stop.addEventListener("click", dismiss);
    back.addEventListener("click", () => cancelConfirm(false));
    accept.addEventListener("click", () => { cancelConfirm(false); onCancel(); });
    panel.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
    retry.addEventListener("click", () => { close(); restoreFocus(); onRetry(); });
    stop.dataset.lcnProgress = "cancel";
    confirm.hidden = accept.hidden = back.hidden = retry.hidden = details.hidden = clock.hidden = true;
    host.append(panel);
    if (!layer) panel.showModal();
    update({ total, success: 0, failed: 0, skipped: 0 }, message, null, false);
    pause.focus({ preventScroll: true });
    return {
      close, update,
      setCancellable(enabled) {
        pause.hidden = !enabled;
        stop.disabled = !enabled;
        if (!enabled) status.focus({ preventScroll: true });
      },
      complete(note, errors, canRetry, resultTitle) {
        if (!running) return;
        title.textContent = resultTitle || i18n("steam.libraryCustomName.editResult", "修改结果");
        running = false;
        countdown(0);
        percent.hidden = bar.hidden = pause.hidden = confirm.hidden = accept.hidden = back.hidden = true;
        info.hidden = bar.value === bar.max;
        status.textContent = note;
        stop.hidden = stop.disabled = false;
        stop.dataset.lcnProgress = "hide";
        stop.textContent = i18n("common.confirm", "确定");
        retry.hidden = !canRetry;
        stop.className = canRetry ? "" : "primary";
        for (const item of errors) node("div", details, "", item);
        details.hidden = !errors.length;
        stop.focus({ preventScroll: true });
      },
    };
  }

  function openProgress(host, i18n, { heading, total, message, onCancel, restoreFocus, actions = [], cancelText, cancellable = true }) {
    const doc = host.ownerDocument;
    const dialog = doc.createElement("dialog");
    const style = doc.createElement("style");
    const header = doc.createElement("header");
    const title = doc.createElement("h2");
    const body = doc.createElement("div");
    const status = doc.createElement("p");
    const progress = doc.createElement("progress");
    const footer = doc.createElement("footer");
    const button = doc.createElement("button");
    const css = window.STComponents.css;
    let running = true;

    dialog.className = "st-feedback-dialog st-name-community-progress";
    dialog.setAttribute("aria-labelledby", "st-name-community-title");
    dialog.setAttribute("aria-modal", "true");
    header.className = "st-name-community-head";
    title.id = "st-name-community-title";
    title.textContent = heading;
    body.className = "st-name-community-body";
    status.setAttribute("role", "status");
    status.tabIndex = -1;
    progress.max = total;
    progress.setAttribute("aria-labelledby", title.id);
    footer.className = "st-name-community-actions";
    button.type = "button";
    button.dataset.nameProgressClose = "";
    button.autofocus = cancellable;
    button.disabled = !cancellable;
    button.textContent = cancelText || i18n("common.cancel", "取消");
    style.textContent = css.compose(
      css.dialog({ variant: "progress", surfaceSelectors: ".st-name-community-progress",
        headerSelectors: ".st-name-community-head", titleSelectors: ".st-name-community-head h2",
        bodySelectors: ".st-name-community-body", footerSelectors: ".st-name-community-actions",
        surfacePadding: "0", surfaceTransform: "none" }),
      css.button(".st-name-community-actions button", { variant: "secondary", minWidth: "76px" }),
      css.button(".st-name-community-actions [data-name-progress-close]", { variant: "primary", minWidth: "76px" }),
      `.st-name-community-progress{box-sizing:border-box;max-width:calc(100vw - 32px);overscroll-behavior:contain;font-family:var(--st-font-family-base)}
      .st-name-community-progress[open]{display:flex;flex-direction:column}
      .st-name-community-progress::backdrop{background:var(--st-dialog-overlay-bg);overflow:hidden;overscroll-behavior:contain}
      .st-name-community-actions [hidden]{display:none}
      .st-name-community-body{overflow:auto}
      .st-name-community-body p{margin:0 0 12px;white-space:pre-line;overflow-wrap:anywhere;outline:none}
      .st-name-community-body progress{display:block;inline-size:100%;block-size:8px;appearance:none;border:0;border-radius:var(--st-radius-pill);overflow:hidden;background:var(--st-color-bg-input)}
      .st-name-community-body progress::-webkit-progress-bar{background:transparent}
      .st-name-community-body progress::-webkit-progress-value{background:var(--st-color-primary);transition:inline-size var(--st-motion-fast)}
      @media (prefers-reduced-motion:reduce){.st-name-community-body progress::-webkit-progress-value{transition:none}}`,
    );

    function update(current, message, total = progress.max) {
      if (!running || !dialog.open) return;
      if (progress.max !== total) progress.max = total;
      progress.value = current;
      if (status.textContent !== message) status.textContent = message;
    }
    function close() {
      if (dialog.open) dialog.close();
      dialog.remove();
    }
    function dismiss() {
      if (running) {
        if (!button.disabled) onCancel();
        return;
      }
      close();
      restoreFocus();
    }

    progress.value = 0;
    status.textContent = message;
    header.append(title);
    body.append(status, progress);
    footer.append(...actions, button);
    dialog.append(style, header, body, footer);
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); dismiss(); });
    button.addEventListener("click", dismiss);
    host.append(dialog);
    try {
      dialog.showModal();
      if (button.disabled) status.focus({ preventScroll: true });
    }
    catch (error) { close(); throw error; }
    return { update, close, setCancellable(enabled) {
      if (!running || !dialog.open) return;
      if (!enabled && doc.activeElement === button) status.focus({ preventScroll: true });
      button.disabled = !enabled;
    }, complete(message, current = progress.value) {
      if (!dialog.open) return;
      running = false;
      progress.value = current;
      status.textContent = message;
      for (const action of actions) action.remove();
      button.disabled = false;
      button.textContent = i18n("common.confirm", "确定");
      button.focus({ preventScroll: true });
    } };
  }

  function openCommunityProgress(host, i18n, total, { onCancel, restoreFocus }) {
    const message = current => i18n("steam.libraryCustomName.fetchCloudProgress", "正在获取社区名称 $current$/$total$", { current, total });
    const progress = openProgress(host, i18n, {
      heading: i18n("steam.independentName.fetchCommunity", "获取社区名称"), total, message: message(0), restoreFocus,
      onCancel() { progress.close(); onCancel(); },
    });
    return { close: progress.close, update: current => progress.update(current, message(current)), complete: result => progress.complete(result, total) };
  }

  /** 单款与两套批量入口共用名称来源及显示顺序 */
  function nameSources(i18n) {
    return {
      ai: i18n("steam.libraryCustomName.aiGenerate", "AI生成"),
      reference: i18n("steam.independentName.fetchCommunity", "获取社区名称"),
      index: i18n("translate.index", "Index-Translate翻译"),
      microsoft: i18n("translate.microsoft", "微软翻译"),
    };
  }

  // 首次 Index 请求含现有可选站点授权窗口的五分钟等待，后续翻译沿用名称请求时间
  function translationTimeout(provider, to) {
    return provider === "index" && to === undefined ? 330000 : 30000;
  }

  /** 两版共用顺序生成、取消与结果汇总。调用方提供单款请求、当前窗口校验以及草稿写入 */
  async function runGeneratedNames(host, i18n, run, targets, { generate, apply, isCurrent, restoreFocus, log, provider }) {
    const accessAttr = "data-steam-buff-user-names-access-revision";
    const accessRevision = window.document.documentElement.getAttribute(accessAttr);
    const checkAccess = () => {
      if (window.document.documentElement.getAttribute(accessAttr) !== accessRevision) {
        throw new Error(i18n("steam.independentName.transfer.accessChanged", "账号或名称权限已变化，请重新打开名称窗口。"));
      }
    };
    const { signal } = run.controller;
    const total = targets.length;
    const message = current => i18n("steam.nameBatch.aiProgress", "已处理 $current$ / $total$ 款", { current, total });
    const progress = run.progress = openProgress(host, i18n, {
      heading: nameSources(i18n)[provider], total, message: message(0), restoreFocus,
      onCancel: () => run.controller.abort(),
    });
    const ready = targets.filter(target => target.official);
    let success = 0, failed = total - ready.length, fatalError;
    let firstError = failed ? new Error(i18n("steam.nameBatch.aiMissingOriginal", "部分游戏缺少 Steam 原名称。")) : null;
    const rejectItems = (error, count = 1) => { firstError ??= error; failed += count; };
    log.info("name-batch-" + provider + "-start", "开始批量生成名称", { provider, count: total, operationId: run.operationId });
    if (failed) progress.update(failed, message(failed));
    // 属性桥只有一个请求槽，按批串行派发。AI 保留每个游戏各自的提示词请求
    const size = provider === "microsoft" ? 50 : 1;
    for (let offset = 0; offset < ready.length; offset += size) {
      if (signal.aborted || !isCurrent()) break;
      const batch = ready.slice(offset, offset + size);
      let processed = 0;
      try {
        checkAccess();
        const names = await generate(batch, accessRevision);
        if (signal.aborted || !isCurrent()) break;
        checkAccess();
        if (!Array.isArray(names) || names.length !== batch.length) throw new TypeError("生成的名称数量与请求不一致");
        for (const [index, raw] of names.entries()) {
          if (typeof raw !== "string" || !raw.trim()) throw new TypeError("名称生成响应无效");
          const name = provider === "ai" ? raw : raw.trim();
          if (provider !== "ai" && (name.length > 200 || /[\r\n]/.test(name))) {
            rejectItems(new TypeError(i18n("steam.nameBatch.invalidName", "未返回有效的游戏名称。")));
          } else {
            const applied = apply(batch[index], name);
            if (applied instanceof Error) rejectItems(applied);
            else if (applied) success += 1;
            else rejectItems(new Error(i18n("steam.libraryCustomName.aiInputChanged", "当前名称已变化，已保留你的修改，请重新生成。")));
          }
          processed += 1;
        }
      } catch (error) {
        if (signal.aborted || !isCurrent()) break;
        if (error.code === "INDEX_PERMISSION_DENIED") {
          run.controller.abort();
          firstError = error;
          break;
        }
        rejectItems(error, batch.length - processed);
        // 只有单款输出不符合名称格式时继续。配置、账号或其他失败立即停止派发
        if (error?.code !== "AI_GAME_NAME_INVALID") {
          fatalError = error ?? new Error("AI 名称操作失败", { cause: error });
          log.error("name-batch-" + provider + "-failed", "批量名称生成失败", {
            error: fatalError, provider, success, failed, remaining: total - success - failed, count: total, operationId: run.operationId,
          });
          break;
        }
      }
      const done = success + failed;
      progress.update(done, message(done));
    }
    if (!isCurrent()) return;
    const remaining = total - success - failed;
    const result = i18n("steam.nameBatch.aiResult", "成功 $success$ 款，失败 $failed$ 款，未处理 $remaining$ 款。", { success, failed, remaining });
    const error = fatalError || firstError;
    const detail = error?.code === "AI_GAME_NAME_INVALID"
      ? i18n("steam.independentName.aiInvalidName", "AI 未返回有效的单个游戏名称，请重试。") : error?.message;
    progress.complete(detail ? `${result}\n${detail}` : result, success + failed);
    const meta = { provider, count: total, success, failed, remaining, cancelled: signal.aborted, operationId: run.operationId };
    if (!fatalError) {
      if (failed && !success) log.error("name-batch-" + provider + "-failed", "批量名称生成失败", { ...meta, error });
      else if (firstError) log.warn("name-batch-" + provider + "-partial", "部分游戏未填入生成的名称", { ...meta, error: firstError });
      else log.info("name-batch-" + provider + "-finished", "批量名称生成结束", meta);
    }
  }

  window.SteamBuff.nameBatch = Object.freeze({
    classifyAppType,
    createFilters,
    actionGroupsHtml,
    create,
    createRowStatus, markInput, sortChanges, sortFieldError, nameFieldError,
    colgroupHtml,
    toolbarHtml,
    openProgress,
    openSaveProgress,
    openCommunityProgress,
    nameSources,
    translationTimeout,
    runGeneratedNames,
    matchesText,
    operators,
  });
})();
