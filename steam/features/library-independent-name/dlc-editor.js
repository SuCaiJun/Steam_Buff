/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 库内 DLC 名称编辑与选择
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";

  // 同一弹窗保留本体表单。行节点只负责显示，编辑和勾选始终按子 AppID 保存
  window.SteamBuff.createDlcEditor = function ({ modal, game, read, baseOf, statusOf, issueOf, compare, usage, parentChanged, save, cancel,
    generate, esc, setHtml, i18n, label, virtual, log, current }) {
    const panel = document.createElement("section");
    panel.className = "st-lin-single-dialog st-lin-dlc";
    const names = window.SteamBuff.nameBatch.nameSources(i18n);
    const button = (action, text, extra = "") =>
      `<button type="button" class="st-lin-btn" data-dlc-action="${action}" ${extra}>${esc(text)}</button>`;
    const title = i18n("settings.account.device.dlcNames", "DLC 名称");
    const cancelText = i18n("common.cancel", "取消");
    const okText = i18n("common.confirm", "确定");
    const generateText = i18n("steam.independentName.bulk.generate", "生成");
    const search = label("search");
    setHtml(panel, `<header class="st-lin-head">
        ${button("back", "‹ " + label("back"))}
        <h2 id="st-lin-dlc-title">${esc(title)}</h2>
        <span class="st-dlc-parent" title="${esc(game.official_name)}">${esc(game.official_name)}</span>
        <button type="button" class="st-lin-btn" data-dlc-action="cancel" aria-label="${esc(i18n("common.close", "关闭"))}">×</button>
      </header>
      <div class="st-dlc-search">
        <input type="search" data-dlc-search placeholder="${esc(search)}" aria-label="${esc(search)}">
        <div>${["library", "blank", "named"].map(key => button(key, label(key))).join("")}</div>
      </div>
      <div class="st-dlc-tools">
        <label><input type="checkbox" data-dlc-all> ${esc(label("select"))}</label>
        <span data-dlc-selected></span>
        ${button("clear", label("clear"))}
        <div class="st-dlc-source"><select data-dlc-provider aria-label="${esc(generateText)}">${["reference","index","microsoft"].map(key =>
          `<option value="${key}">${esc(names[key])}</option>`).join("")}</select>
        ${button("generate", generateText)}</div>
      </div>
      <div class="st-dlc-confirm" hidden>${button("fill", label("fill"))}${button("replace", label("replace"))}${button("dismiss", cancelText)}</div>
      <div class="st-dlc-viewport" tabindex="0" aria-label="${esc(title)}">
        <div data-dlc-rows></div>
        <div class="st-dlc-empty" role="status"><span></span>${button("retry", i18n("common.retry", "重试"))}</div>
      </div>
      <div data-lin-comparison hidden></div>
      <footer class="st-lin-single-footer">
        <div class="st-dlc-count" role="status"></div>
        <div class="st-lin-single-actions">${button("cancel", cancelText)}${button("save", okText)}</div>
      </footer>`, "library-independent-name-dlc");
    const find = selector => panel.querySelector(selector);
    const action = key => find(`[data-dlc-action="${key}"]`);
    const field = find("[data-dlc-search]");
    const all = find("[data-dlc-all]");
    const viewport = find(".st-dlc-viewport");
    const list = find("[data-dlc-rows]");
    const empty = find(".st-dlc-empty");
    const comparison = find("[data-lin-comparison]");
    const ask = find(".st-dlc-confirm");
    const provider = find("[data-dlc-provider]");
    const selected = new Set();
    const data = new Map();
    const dirty = new Set();
    const view = virtual.createVirtualWindow({ overscan: 4 });
    let active = false, ready = false, busy = false, reading = false;
    let filtered = [], filter = "library", lastRange, scroll = 0, parentScroll = 0;
    let run, observer, composing = false;

    function selectable(row) {
      return !issueOf(row.appid)?.conflict;
    }

    function summary() {
      const visible = filtered.filter(row => selected.has(row.appid)).length;
      const available = filtered.filter(selectable).length;
      all.disabled = !available;
      all.checked = !!available && visible === available;
      all.indeterminate = !!visible && !all.checked;
      const hidden = selected.size - visible;
      find("[data-dlc-selected]").textContent = `${label("selected")} ${selected.size}` + (hidden ? ` · ${label("hidden")} ${hidden}` : "");
      action("clear").hidden = !selected.size;
      action("generate").disabled = !selected.size;
      const { used, quota } = usage();
      let delta = 0;
      for (const id of dirty) {
        const row = data.get(id);
        delta += Number(!!row.value.trim()) - Number(!!row.base.custom_name);
      }
      const change = delta ? ` (${delta > 0 ? "+" : ""}${delta})` : "";
      find(".st-dlc-count").textContent = `${label("quota")} ${used} / ${quota === -1 ? "∞" : quota}${change}   ·   ${label("changed")} ${dirty.size}`;
      const count = dirty.size + Number(parentChanged());
      action("save").textContent = count ? `${okText} (${count})` : okText;
    }

    function rowHtml(row) {
      const { appid, official, value, base } = row;
      const changed = dirty.has(appid);
      const issue = issueOf(appid);
      const info = row.issue || statusOf(appid);
      const recheck = ["verification_required", "classification_conflict", "quota_exhausted"].includes(issue?.code);
      const repair = issue?.conflict || recheck && !changed;
      const retry = issue?.conflict ? i18n("steam.independentName.compare", "核对名称") : i18n("common.retry", "重试");
      const tip = changed ? label("undo") : label("reset");
      return `<div class="st-dlc-row" data-dlc-row="${appid}" data-edited="${changed}">
        <label title="${esc(official)}"><input type="checkbox" data-dlc-pick="${appid}" ${repair && issue?.conflict ? "disabled" : ""} ${selected.has(appid) ? "checked" : ""}>
          <span><strong>${esc(official)}</strong><small>${appid} <em title="${esc(info)}">${esc(info)}</em></small></span></label>
        <div><input type="text" maxlength="200" data-dlc-name="${appid}" ${issue?.conflict ? "readonly" : ""} value="${esc(value)}" aria-label="${esc(label("name") + " " + official)}">
          ${repair ? `<button type="button" class="st-lin-btn" data-dlc-repair="${appid}" data-lin-compare="${appid}">${esc(retry)}</button>` : ""}
          <button type="button" class="st-lin-btn" data-dlc-reset="${appid}" title="${esc(tip)}" aria-label="${esc(tip)}" ${!repair && (changed || base.custom_name) ? "" : "hidden"}>↶</button></div>
      </div>`;
    }

    // 只在可视范围变化时更新节点。输入法合成期间不回收当前行
    function paint(force = false) {
      if (!active || composing) return;
      const height = parseInt(getComputedStyle(viewport).getPropertyValue("--dlc-height"), 10);
      const range = view.update({ rowHeight: height, viewportHeight: viewport.clientHeight, scrollTop: viewport.scrollTop }).range(filtered.length);
      if (!force && range.start === lastRange?.start && range.end === lastRange.end) return;
      lastRange = range;
      const input = document.activeElement;
      const key = input.dataset.dlcName;
      const start = input.selectionStart, end = input.selectionEnd;
      list.style.paddingBlock = `${range.before}px ${range.after}px`;
      setHtml(list, filtered.slice(range.start, range.end).map(rowHtml).join(""), "library-independent-name-dlc-rows");
      if (key) {
        const next = find(`[data-dlc-name="${key}"]`);
        next?.focus({ preventScroll: true });
        next?.setSelectionRange(start, end);
      }
    }

    function filterRows(reset = true) {
      const query = field.value.trim().toLowerCase();
      filtered = Array.from(data.values()).filter(row =>
        (filter === "library" || (filter === "named") === !!row.value.trim())
        && (!query || String(row.appid).includes(query) || row.official.toLowerCase().includes(query) || row.value.toLowerCase().includes(query)));
      for (const key of ["library", "blank", "named"]) action(key).setAttribute("aria-pressed", String(filter === key));
      action("library").textContent = ready ? `${label("library")} ${data.size}` : label("library");
      if (ready) {
        empty.hidden = !!filtered.length;
        empty.querySelector("span").textContent = label(data.size ? "none" : "empty");
      }
      if (reset) viewport.scrollTop = 0;
      ask.hidden = true;
      paint(true);
      summary();
    }

    function invalid(value) {
      const field = label("name");
      return window.SteamBuff.nameBatch.nameFieldError(value, field, i18n, true);
    }

    function update(row, value) {
      row.value = value;
      row.issue = invalid(value);
      if (value.trim() === row.base.custom_name) dirty.delete(row.appid);
      else dirty.add(row.appid);
      ask.hidden = true;
    }

    async function load() {
      if (reading || ready) return;
      reading = true;
      action("retry").hidden = true;
      empty.querySelector("span").textContent = i18n("steam.independentName.loading", "正在加载...");
      try {
        const rows = await read();
        if (!current()) return;
        for (const item of rows) {
          const base = baseOf(item.appid);
          data.set(item.appid, { ...item, base, value: base.custom_name });
        }
        ready = true;
        filterRows();
      } catch (error) {
        if (!current()) return;
        empty.querySelector("span").textContent = error.message;
        action("retry").hidden = false;
        log.warn("dlc-names-read-failed", "库内 DLC 读取失败", { error, appid: game.appid });
      } finally {
        reading = false;
      }
    }

    async function fill(kind) {
      const targets = Array.from(selected, id => data.get(id));
      const existing = targets.filter(row => row.value.trim()).length;
      if (kind === "generate" && existing) {
        ask.hidden = false;
        action("replace").textContent = `${label("replace")} (${existing})`;
        action("fill").disabled = existing === targets.length;
        action("dismiss").focus();
        return;
      }
      ask.hidden = true;
      const chosen = kind === "fill" ? targets.filter(row => !row.value.trim()) : targets;
      const operationId = `dlc-${provider.value}-${Date.now()}`;
      run = { operationId, controller: new AbortController() };
      lock(true);
      try {
        await generate(provider.value, run, chosen, (row, name) => {
          const error = name ? invalid(name) : label("missing");
          if (error) {
            row.issue = error;
            return new TypeError(error);
          }
          update(row, name);
          return true;
        }, () => action("generate").focus());
      } catch (error) {
        if (!current() || run.controller.signal.aborted) return;
        run.progress?.close();
        log.error("dlc-names-generation-failed", "DLC 名称生成未完成", { error, operationId });
        await window.STFeedback.show(document.body, { message: error.message });
      } finally {
        if (current()) {
          lock(false);
          filterRows(false);
          run.controller = null;
        }
      }
    }

    function lock(value) {
      busy = value;
      for (const el of panel.children) el.inert = busy;
      panel.setAttribute("aria-busy", String(busy));
    }
    function back() {
      if (busy || comparison.querySelector("[data-choice]:disabled")) return;
      if (!comparison.hidden) {
        comparison.hidden = true;
        comparison.replaceChildren();
        field.focus();
        return;
      }
      scroll = viewport.scrollTop;
      observer.disconnect();
      panel.remove();
      active = false;
      modal.setAttribute("aria-labelledby", "st-lin-single-title");
      game.showParent(parentScroll);
    }
    function open() {
      active = true;
      const parent = modal.querySelector(".st-lin-single-dialog");
      parentScroll = parent.scrollTop;
      parent.hidden = true;
      modal.appendChild(panel);
      modal.setAttribute("aria-labelledby", "st-lin-dlc-title");
      observer.observe(viewport);
      filterRows(false);
      viewport.scrollTop = scroll;
      paint();
      field.focus();
      if (!ready) void load();
    }

    panel.addEventListener("input", event => {
      event.stopPropagation();
      if (event.target === field) {
        if (!event.isComposing) filterRows();
        return;
      }
      const row = data.get(Number(event.target.dataset.dlcName));
      if (!row) return;
      update(row, event.target.value);
      event.target.setAttribute("aria-invalid", String(!!row.issue));
      const node = event.target.closest("[data-dlc-row]");
      const changed = dirty.has(row.appid);
      node.dataset.edited = String(changed);
      const reset = node.querySelector("[data-dlc-reset]");
      reset.hidden = !changed && !row.base.custom_name;
      reset.title = label(changed ? "undo" : "reset");
      reset.setAttribute("aria-label", reset.title);
      const repair = node.querySelector("[data-dlc-repair]");
      if (repair) {
        repair.hidden = changed;
        if (!changed) reset.hidden = true;
      }
      node.querySelector("em").textContent = row.issue;
      summary();
    });
    panel.addEventListener("compositionstart", () => { composing = true; });
    panel.addEventListener("compositionend", event => {
      event.stopPropagation();
      composing = false;
      if (event.target === field) filterRows();
      else paint();
    });
    panel.addEventListener("change", event => {
      ask.hidden = true;
      const input = event.target;
      if (input === provider) return;
      if (input === all) {
        for (const { appid } of filtered.filter(selectable)) {
          if (input.checked) selected.add(appid);
          else selected.delete(appid);
        }
        paint(true);
      } else if (input.dataset.dlcPick) {
        const id = Number(input.dataset.dlcPick);
        if (input.checked) selected.add(id);
        else selected.delete(id);
      }
      summary();
    });
    panel.addEventListener("click", event => {
      event.stopPropagation();
      const button = event.target.closest("button");
      if (!button || busy) return;
      if (comparison.contains(button) || comparison.querySelector("[data-choice]:disabled")) return;
      const repair = Number(button.dataset.dlcRepair);
      if (repair) {
        if (issueOf(repair)?.conflict) void compare(button, comparison);
        else {
          dirty.add(repair);
          paint(true);
          summary();
          find(`[data-dlc-name="${repair}"]`).focus();
        }
        return;
      }
      const id = Number(button.dataset.dlcReset);
      if (id) {
        const row = data.get(id);
        update(row, dirty.has(id) ? row.base.custom_name : "");
        paint(true);
        summary();
        find(`[data-dlc-name="${id}"]`).focus();
        return;
      }
      const key = button.dataset.dlcAction;
      if (key === "back") back();
      else if (key === "save") void save();
      else if (key === "cancel") cancel();
      else if (key === "retry") void load();
      else if (key === "clear") {
        selected.clear();
        filterRows(false);
        all.focus();
      } else if (key === "dismiss") {
        ask.hidden = true;
        action("generate").focus();
      } else if (["generate", "fill", "replace"].includes(key)) void fill(key);
      else if (["library", "named", "blank"].includes(key)) {
        filter = key;
        filterRows();
      }
    });
    viewport.addEventListener("scroll", () => paint(), { passive: true });
    observer = new ResizeObserver(() => paint());
    game.controller.signal.addEventListener("abort", () => {
      observer.disconnect();
      run?.controller?.abort();
      run?.progress?.close();
      panel.remove();
    }, { once: true });
    return {
      open, back, lock,
      get active() { return active; },
      get changed() { return dirty.size; },
      get count() { return ready ? data.size : undefined; },
      resolved(id) {
        const row = data.get(id);
        row.base = baseOf(id);
        update(row, row.base.custom_name);
        filterRows(false);
        field.focus();
      },
      validate() {
        for (const id of dirty) {
          const row = data.get(id);
          if (!invalid(row.value)) continue;
          if (!active) open();
          field.value = String(id);
          filter = "library";
          filterRows();
          const input = find(`[data-dlc-name="${id}"]`);
          input.setAttribute("aria-invalid", "true");
          input.focus();
          return false;
        }
        return true;
      },
      items() {
        return Array.from(dirty, appid => {
          const { base, official, value } = data.get(appid);
          return { ...base, base, appid, steam_name: official, category: "dlc", parent_appid: game.appid,
            custom_name: value.trim() };
        });
      },
      committed() {
        for (const id of dirty) {
          const row = data.get(id);
          row.base = baseOf(id);
          row.value = row.base.custom_name;
        }
        dirty.clear();
        filterRows(false);
      },
    };
  };
})();
