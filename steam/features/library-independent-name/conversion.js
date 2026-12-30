/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 免费版名称转捐赠版预览与逐项云端确认
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";

  const LABELS = Object.freeze({
    title: "免费版转为捐赠版",
    raw: "免费版原文",
    after: "转换后排序",
    status: "状态",
    all: "全部",
    ready: "可转换",
    existing: "已有名称",
    empty: "无数据",
    invalid: "需检查",
    draft: "请先处理主表草稿",
    missing: "请填写名称",
    bad: "字段超长或含非法字符",
    error: "请重新读取排序名称",
    mode: "清空模式",
    keep: "不清空",
    prefix: "仅保留排序",
    clear: "全部清空",
    cleared: "将清空",
    overwrite: "将覆盖已有名称",
    keepExisting: "沿用捐赠版",
    quota: "预计新增占额",
    checked: "已选",
    confirm: "确认转换",
    wait: "等待云端",
    saving: "正在提交名称…",
    working: "正在处理排序名称…",
    done: "转换成功",
    failed: "未完成",
    mismatch: "名称已变化，保留原文",
    cleanFail: "已同步，排序未更新",
    retry: "重试排序处理",
    check: "检查同步",
    notice: "云端同步成功后，才会处理对应游戏的 Steam 自定义排序名称。",
    waiting: "正在等待后台同步。关闭后，尚未确认的游戏将保留原排序名称。",
    stop: "停止处理",
    paused: "同步受阻，已保留原文",
    retryHint: "同步受阻，已保留原文。请关闭预览后在主表点击“重试同步”。",
    select: "搜索名称 / AppID",
  });

  /** 预览只持有勾选行的独立副本。确认后同一份副本用于逐款核对云端，关闭即停止后续清理 */
  async function open(options) {
    const { task, current, close, esc, i18n, setHtml, log, bulkText, virtual, aliasHtml, openAliasEditor,
      makeReading, readingCell, fillGenerated, regenerateMnemonic, showReadingChoices, closeReadingPopup,
      selectReadingChoice, sameNameDraft, cloudOf, syncStatus, source, selected, snapshot, exchange, clean, nativeCommand } = options;
    const { root, controller, operationId } = task;
    const { signal } = controller;
    const view = root.ownerDocument.defaultView;
    const t = key => i18n(`steam.independentName.convert.${key}`, LABELS[key]);
    const label = (key, fallback) => i18n(`steam.independentName.${key}`, fallback);
    const core = window.SteamBuff.libraryCustomNameMnemonic;
    const grid = virtual.createVirtualWindow({ rowHeight: 76, viewportHeight: 380, overscan: 4 });
    const rows = [], index = new Map();
    const q = selector => root.querySelector(selector);
    const button = (key, text, extra = "") => `<button type="button" class="st-lin-btn" data-convert-action="${key}" ${extra}>${esc(text)}</button>`;
    const filters = ["all", "ready", "existing", "empty", "invalid"];
    const columns = [label("colOfficial", "Steam 原名称"), t("raw"), label("colCustom", "自定义名称"),
      label("colAlias", "别名"), label("colMnemonic", "助记符"), label("colPinyin", "拼音全拼"), t("status")];
    let failureMessage = "";
    let filtered, range, observer, queued = false, checking = false, cleaning = false, stopping = false;
    let mode = "prefix", category = "all", query = "", composing = false;
    const titles = ["keep", "prefix", "clear"];

    function problem(row) {
      if (row.unavailable) return t("error");
      if (row.edited) return t("draft");
      if (row.empty) return t("empty");
      if (!row.draft.custom_name.trim()) return t("missing");
      for (const field of ["custom_name", "mnemonic", "pinyin"]) {
        const value = row.draft[field];
        if (Array.from(value).length > 200 || /[<>\p{Cc}]|&(?:lt|gt);|&#(?:0*(?:60|62)|x0*3[ce]);/iu.test(value)) return t("bad");
      }
      return "";
    }

    function prepare(row) {
      const { raw, base } = row;
      row.existing = !!(base.custom_name || base.mnemonic || base.pinyin || base.mnemonic_locked || base.pinyin_locked);
      row.empty = !row.unavailable && !raw.trim();
      row.blocked = row.empty || row.unavailable || row.edited;
      row.prefix = "";
      row.draft = { ...base, aliases: base.aliases.slice() };
      if (!row.blocked) {
        const fields = core.sortFields(raw);
        row.prefix = core.sortPrefix(fields.leading);
        const reading = core.sortReadingBase(fields);
        const pair = core.readings(reading.name, reading);
        // 已有拼音、多个助记符按原文迁移。只补缺少的部分，不把用户的读音改成默认读音
        const mnemonic = fields.mnemonic || pair.mnemonic;
        const pinyin = fields.pinyin || pair.pinyin;
        Object.assign(row.draft, {
          custom_name: fields.custom_name, mnemonic, pinyin,
          mnemonic_locked: mnemonic === base.mnemonic ? base.mnemonic_locked : mnemonic !== pair.mnemonic,
          pinyin_locked: pinyin === base.pinyin ? base.pinyin_locked : pinyin !== pair.pinyin,
        });
      }
      row.issue = problem(row);
      row.checked = !row.issue && !row.existing;
      row.search = [row.appid, row.official, raw, base.custom_name, ...base.aliases].join(" ").toLowerCase();
      rows.push(row);
      index.set(row.appid, row);
    }

    // 大库按当前帧耗时让出主线程，取消时直接放弃尚未展示的副本
    let start = performance.now();
    for (const appid of selected) {
      prepare(source(appid));
      if (performance.now() - start > 8) {
        await new Promise(resolve => view.requestAnimationFrame(resolve));
        if (!current()) return;
        start = performance.now();
      }
    }
    const after = row => mode === "keep" ? row.raw : mode === "prefix" ? row.prefix : "";
    const overwrite = row => row.existing && !sameNameDraft(row.draft, row.base);
    const group = row => row.empty && !row.edited ? "empty" : row.issue ? "invalid" : row.existing ? "existing" : "ready";
    const original = value => value ? `<small title="${esc(value)}">${esc(value)}</small>` : "";
    const status = row => row.message || row.issue || (row.checked && overwrite(row) ? t("overwrite") : t(group(row)));
    const inputLabel = esc(label("colCustom", "自定义名称"));
    const selectAll = label("selectAll", "全选");
    const cancel = i18n("common.cancel", "取消");
    setHtml(root, `<div class="st-lin-bulk-dialog st-lin-convert-dialog">
      <header class="st-lin-head"><h3 id="st-lin-convert-title">Steam Buff · ${esc(t("title"))}</h3>
        <input type="text" data-convert-search placeholder="${esc(t("select"))}" aria-label="${esc(t("select"))}"></header>
      <div class="st-lin-convert-bar">
        <div class="st-lin-bulk-tabs">${filters.map(key => button(key, t(key), 'aria-pressed="false"')).join("")}</div>
        <div data-convert-selection>${button("select", selectAll)}${button("invert", label("invertSelection", "反选"))}${button("none", bulkText("cancelSelection"))}</div>
      </div>
      <div class="st-lin-convert-scroll" data-convert-scroll>
        <div class="st-lin-convert-grid st-lin-convert-head"><input type="checkbox" aria-label="${esc(selectAll)}" data-convert-all>
          ${columns.map(col => `<span title="${esc(col)}">${esc(col)}</span>`).join("")}</div>
        <div data-convert-rows></div>
      </div>
      <div class="st-lin-convert-bar"><label>${esc(t("mode"))}
        <select data-convert-mode>${titles.map(key => `<option value="${key}" ${key === mode ? "selected" : ""}>${esc(t(key))}</option>`).join("")}</select>
      </label><div data-convert-count></div></div>
      <footer class="st-lin-convert-bar"><span role="status">${esc(t("notice"))}</span><div>
        ${button("stop", t("stop"), "hidden")}${button("check", t("check"), "hidden")}${button("retry", t("retry"), "hidden")}
        ${button("cancel", cancel)}${button("confirm", t("confirm"))}</div></footer>
    </div>`, "library-independent-name-conversion");
    const scroll = q("[data-convert-scroll]"), body = q("[data-convert-rows]"), notice = q('[role="status"]');
    const action = key => q(`[data-convert-action="${key}"]`);
    const all = q("[data-convert-all]");
    const editable = row => !row.blocked && !task.submitted;
    const controlOf = row => makeReading(row.appid, { name: row.draft.custom_name, pinyin: row.draft.pinyin, mnemonic: row.draft.mnemonic });
    function rowHtml(row) {
      const { draft, base, appid, official, raw } = row;
      const disabled = !editable(row);
      const control = disabled ? { base: { name: "" } } : controlOf(row);
      const changes = row.existing && !row.blocked;
      const field = key => `<div>${readingCell(key, draft[key], control, { disabled, preview: true })}${changes ? original(base[key]) : ""}</div>`;
      const target = after(row);
      const result = !row.blocked && mode !== "keep" ? `<small data-convert-target title="${esc(target)}" ${!row.checked || row.phase === "failed" || row.phase === "cleanFail" ? "hidden" : ""}>${esc(t("after"))} · ${esc(target || (row.phase === "done" ? bulkText("unset") : t("cleared")))}</small>` : "";
      return `<div class="st-lin-convert-grid" data-convert-id="${appid}" data-state="${row.phase || group(row)}">
        <input type="checkbox" data-convert-check aria-label="${esc(official)} ${appid}" ${row.checked ? "checked" : ""} ${disabled || row.issue ? "disabled" : ""}>
        <div><b title="${esc(official)}">${esc(official)}</b>${original(String(appid))}</div>
        <div><b title="${esc(raw)}">${esc(raw)}</b>${result}</div>
        <div><input type="text" data-convert-name aria-label="${inputLabel}" value="${esc(draft.custom_name)}" ${disabled ? "disabled" : ""}>${changes ? original(base.custom_name) : ""}</div>
        <div>${disabled ? original(draft.aliases.join("、")) : aliasHtml(appid, draft.aliases)}</div>
        ${field("mnemonic")}${field("pinyin")}
        <div><span data-convert-status data-convert-pending="${!!(row.checked && !task.submitted && overwrite(row))}" title="${esc(status(row))}">${esc(status(row))}</span>${changes && base.custom_name && !disabled ? button("existingValue", t("keepExisting")) : ""}</div>
      </div>`;
    }

    function paint(force = false) {
      const next = grid.update({ scrollTop: scroll.scrollTop, viewportHeight: scroll.clientHeight }).range(filtered.length);
      if (!force && range?.start === next.start && range.end === next.end) return;
      range = next;
      const active = root.ownerDocument.activeElement;
      const input = body.contains(active) && active.matches('input[type="text"]') ? active : null;
      const appid = input?.closest("[data-convert-id]").dataset.convertId;
      const key = input?.className;
      closeReadingPopup();
      setHtml(body, `<div style="height:${next.before}px"></div>${filtered.slice(next.start, next.end).map(rowHtml).join("")}<div style="height:${next.after}px"></div>`, "library-independent-name-conversion-rows");
      if (input && !task.submitted) {
        const restored = q(`[data-convert-id="${appid}"] ${key ? "." + key : "[data-convert-name]"}`);
        restored?.focus({ preventScroll: true });
        restored?.setSelectionRange(input.selectionStart, input.selectionEnd);
      }
    }

    function refresh() {
      const counts = { all: rows.length, ready: 0, existing: 0, empty: 0, invalid: 0, checked: 0, quota: 0, overwrite: 0, cleared: 0, wait: 0, done: 0, failed: 0 };
      let retry = false;
      for (const row of rows) {
        counts[group(row)]++;
        if (!row.checked) continue;
        counts.checked++;
        if (!row.base.custom_name) counts.quota++;
        if (overwrite(row)) counts.overwrite++;
        if (!after(row)) counts.cleared++;
        if (row.phase === "done") counts.done++;
        else if (row.phase === "failed" || row.phase === "cleanFail") counts.failed++;
        else counts.wait++;
        if (row.phase === "cleanFail") retry = true;
      }
      for (const key of filters) {
        action(key).textContent = `${t(key)} ${counts[key]}`;
        action(key).setAttribute("aria-pressed", String(category === key));
      }
      const keys = task.submitted ? ["checked", "done", "wait", "failed"] : ["checked", "quota", "overwrite", "cleared"];
      const usage = snapshot.userId.startsWith("V2:") ? snapshot.used : snapshot.count;
      q("[data-convert-count]").textContent = keys.map(key => `${t(key)} ${counts[key]}` +
        (key === "quota" && snapshot.quota >= 0 ? ` (${usage + counts.quota}/${snapshot.quota})` : "")).join("  ·  ");
      const available = filtered.filter(row => !row.issue);
      const checked = available.filter(row => row.checked).length;
      all.checked = !!checked && checked === available.length;
      all.indeterminate = !!checked && checked < available.length;
      all.disabled = task.submitted || !available.length;
      q("[data-convert-selection]").hidden = task.submitted;
      q("[data-convert-mode]").disabled = task.submitted;
      action("confirm").hidden = task.submitted;
      action("confirm").disabled = !counts.checked;
      action("cancel").disabled = task.busy;
      action("cancel").textContent = task.submitted ? i18n("common.close", "关闭") : cancel;
      action("stop").hidden = !cleaning;
      action("stop").disabled = stopping;
      action("check").hidden = !task.submitted || !counts.wait || task.busy;
      action("check").disabled = checking;
      action("retry").hidden = !retry || task.busy;
      action("retry").disabled = checking;
      if (task.submitted && !task.busy) notice.textContent = failureMessage || (counts.wait ? t("waiting") : counts.failed ? t("failed") : t("done"));
    }

    function filter() {
      filtered = rows.filter(row => (category === "all" || group(row) === category) && (!query || row.search.includes(query) || row.draft.custom_name.toLowerCase().includes(query)));
      scroll.scrollTop = 0;
      paint(true);
      refresh();
    }

    function updateRow(node, row, input) {
      const previous = row.issue;
      row.issue = problem(row);
      if (row.issue) row.checked = false;
      const check = node.querySelector("[data-convert-check]");
      check.checked = row.checked;
      check.disabled = !!row.issue;
      node.dataset.state = group(row);
      const target = node.querySelector("[data-convert-target]");
      if (target) target.hidden = !row.checked;
      const message = node.querySelector("[data-convert-status]");
      const before = message.dataset.convertPending;
      message.dataset.convertPending = String(row.checked && overwrite(row));
      message.title = message.textContent = status(row);
      for (const key of ["mnemonic", "pinyin"]) {
        const cell = node.querySelector("input.st-lin-" + key);
        if (cell !== input) cell.value = row.draft[key];
      }
      if (row.issue !== previous || message.dataset.convertPending !== before) refresh();
    }

    task.aliasChanged = (row, button) => {
      updateRow(button.closest("[data-convert-id]"), row);
    };

    function edit(event) {
      const input = event.target;
      if (input.matches("[data-convert-search]")) {
        query = input.value.trim().toLowerCase();
        filter();
        return;
      }
      const node = input.closest("[data-convert-id]");
      if (!node || input.type !== "text" || event.isComposing) return;
      const row = index.get(Number(node.dataset.convertId));
      if (!editable(row)) return;
      const { draft } = row;
      if (input.hasAttribute("data-convert-name")) {
        fillGenerated(draft, draft.custom_name, input.value);
        draft.custom_name = input.value;
      } else {
        const key = input.matches(".st-lin-mnemonic") ? "mnemonic" : "pinyin";
        draft[key] = input.value;
        draft[key + "_locked"] = true;
      }
      updateRow(node, row, input);
      // 只刷新这一行的读音按钮，保留当前输入、选区及表格滚动位置
      const control = controlOf(row);
      node.querySelector("[data-lin-regen]").disabled = !control.base.name;
      setHtml(node.querySelector("[data-lin-batch-readings]"), options.readingChoices(control), "library-independent-name-readings");
    }

    function pick(kind) {
      for (const row of filtered) if (!row.issue) row.checked = kind === "select" || (kind === "invert" && !row.checked);
      paint(true);
      refresh();
    }

    function change(event) {
      if (task.submitted) return;
      const input = event.target;
      if (input === all) return pick(all.checked ? "select" : "none");
      if (input.hasAttribute("data-convert-mode")) {
        mode = input.value;
        paint(true);
      } else if (input.hasAttribute("data-convert-check")) {
        const node = input.closest("[data-convert-id]");
        const row = index.get(Number(node.dataset.convertId));
        row.checked = input.checked;
        const target = node.querySelector("[data-convert-target]");
        if (target) target.hidden = !row.checked;
        const message = node.querySelector("[data-convert-status]");
        message.dataset.convertPending = String(row.checked && overwrite(row));
        message.title = message.textContent = status(row);
      }
      refresh();
    }

    function click(event) {
      const target = event.target.closest("button");
      if (!target || target.disabled) return;
      const key = target.dataset.convertAction;
      if (filters.includes(key)) { category = key; filter(); return; }
      if (key === "cancel") return close();
      if (key === "stop") { stopping = true; nativeCommand("cancel"); refresh(); return; }
      if (key === "check" || key === "retry") { void reconcile(key === "retry"); return; }
      if (task.submitted) return;
      if (key === "confirm") { void submit(); return; }
      if (["select", "invert", "none"].includes(key)) return pick(key);
      const node = target.closest("[data-convert-id]");
      if (!node) return;
      const row = index.get(Number(node.dataset.convertId));
      if (!editable(row)) return;
      if (target.hasAttribute("data-lin-alias-edit")) return openAliasEditor(row.appid, target, row);
      if (key === "existingValue") {
        row.draft = { ...row.base, aliases: row.base.aliases.slice() };
        row.issue = problem(row);
        paint(true);
        refresh();
        return;
      }
      if (target.hasAttribute("data-lin-choices")) {
        row.control = controlOf(row);
        showReadingChoices(target);
        return;
      }
      const { draft } = row;
      const extra = draft.mnemonic.split(",").slice(1);
      if (target.hasAttribute("data-lin-regen")) {
        const control = controlOf(row);
        const generated = !control.error && regenerateMnemonic(control);
        if (!generated) {
          notice.textContent = control.error || bulkText("noGeneration");
          return;
        }
        Object.assign(draft, generated);
      } else {
        const control = row.control;
        if (target.hasAttribute("data-lin-reading-value")) {
          selectReadingChoice(control, target, node);
          if (control.model.replace) return;
        } else if (!target.hasAttribute("data-lin-reading-apply")) return;
        draft.pinyin = control.model.pinyin;
        draft.mnemonic = control.model.mnemonic;
        draft.pinyin_locked = draft.mnemonic_locked = true;
        closeReadingPopup(true);
      }
      // 只重建主助记符，保留免费版额外的搜索码
      if (extra.length) {
        draft.mnemonic = [draft.mnemonic, ...extra].join(",");
        draft.mnemonic_locked = true;
      }
      updateRow(node, row);
      setHtml(node.querySelector("[data-lin-batch-readings]"), options.readingChoices(controlOf(row)), "library-independent-name-readings");
    }

    function setResult(row, phase, message = t(phase)) {
      row.phase = phase;
      row.message = message;
    }

    function reportFailure(error, stage) {
      if (!current()) return;
      task.busy = false;
      log.error("independent-name-conversion-failed", "免费版名称转换未全部完成", { operationId, stage, error });
      paint(true);
      refresh();
      failureMessage = notice.textContent = error.message;
    }

    function watchConfirmation() {
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-steam-buff-user-names"] });
    }

    async function submit() {
      if (!current() || task.submitted) return;
      const targets = rows.filter(row => row.checked && !row.issue);
      if (!targets.length) return;
      failureMessage = "";
      let writing = false;
      task.busy = task.submitted = true;
      notice.textContent = t("saving");
      paint(true);
      refresh();
      try {
        // 同值记录只清理原文，不能凭离线缓存中的旧 confirmed 作本次授权
        const verifyCloud = targets.some(row => row.existing && after(row) !== row.raw);
        const before = await exchange("conversion-status", { verifyCloud });
        if (!current()) return;
        const items = [];
        for (const row of targets) {
          const { appid, base, raw, draft, baseRevision } = row;
          const now = source(appid);
          if (now.unavailable || now.edited || raw !== now.raw || !sameNameDraft(base, now.base)) {
            setResult(row, "failed", t("mismatch"));
            continue;
          }
          const { aliases, custom_name, mnemonic, pinyin, mnemonic_locked, pinyin_locked } = draft;
          row.expected = { appid, steam_name: row.official, aliases, custom_name: custom_name.trim(), mnemonic: mnemonic.trim(), pinyin: pinyin.trim(), mnemonic_locked, pinyin_locked };
          if (!sameNameDraft(row.expected, base)) {
            if (before.pending[appid]) {
              setResult(row, "failed", syncStatus(appid).text);
              continue;
            }
            items.push(baseRevision === undefined ? row.expected : { ...row.expected, base, baseRevision });
          }
          setResult(row, "wait");
        }
        if (items.length) {
          writing = true;
          await exchange("save-all", { items });
        }
        if (!current()) return;
        log.info("independent-name-conversion-submitted", "已提交转换，等待逐项云端确认", { operationId, count: items.length, mode });
      } catch (error) {
        if (!current()) return;
        // 预检失败尚未写入，可以留在原稿继续编辑。写入结果未知时禁止重新提交
        if (!writing) task.submitted = false;
        else for (const row of targets) if (!row.phase || row.phase === "wait") setResult(row, "failed", error.message);
        reportFailure(error, "submit");
        return;
      }
      task.busy = false;
      // 沿用名称后台同步节奏。属性更新只唤醒核对，不能把展示名称或本机保存视作云端回执
      observer = new MutationObserver(() => {
        if (cleaning && !stopping) verifyRemaining();
        else void reconcile();
      });
      watchConfirmation();
      signal.addEventListener("abort", () => observer.disconnect(), { once: true });
      await reconcile();
    }

    // 原生队列可能正在等待下一批。同一账号在等待期间再次写入时，先暂停队列并复核未完成项
    let verifying = null;
    function verifyRemaining() {
      queued = true;
      if (verifying || !rows.some(row => row.phase === "working")) return;
      nativeCommand("pause");
      verifying = verifyQueued().finally(() => { verifying = null; });
    }

    async function verifyQueued() {
      try {
        do {
          queued = false;
          const data = await exchange("conversion-status");
          if (!current() || stopping) return;
          let changed = false;
          for (const row of rows) {
            if (row.phase === "working" && !evaluate(row, data)) changed = true;
          }
          if (changed) {
            queued = true;
            nativeCommand("cancel");
            failureMessage = t("mismatch");
            return;
          }
        } while (queued);
        nativeCommand("resume");
        queued = true;
      } catch (error) {
        if (!current()) return;
        nativeCommand("cancel");
        failureMessage = error.message;
        log.error("independent-name-conversion-queue-failed", "核对未完成的排序名称时出错", { operationId, error });
      }
    }

    function evaluate(row, data) {
      const { appid, expected } = row;
      const now = source(appid);
      if (now.edited || now.unavailable || now.raw !== row.raw || !sameNameDraft(expected, cloudOf(appid, data))) {
        setResult(row, "failed", t("mismatch"));
        return;
      }
      if (data.syncHold === "read" || data.syncHold === "upload") {
        setResult(row, "failed", t("paused"));
        failureMessage = t("retryHint");
        return;
      }
      const rejected = data.syncErrors[appid];
      if (rejected) {
        setResult(row, rejected.waitingCatalog ? "wait" : "failed", syncStatus(appid).text || t("failed"));
        return;
      }
      if (data.pending[appid] || data.confirmed[appid] !== true || data.syncHold) {
        setResult(row, "wait", data.syncHold ? t("paused") : t("wait"));
        return;
      }
      if (after(row) === row.raw) {
        setResult(row, "done");
        return;
      }
      setResult(row, "working");
      return { appid, name: after(row), expected: row.raw };
    }

    async function reconcile(retry = false) {
      if (!current() || !task.submitted || stopping) return;
      if (checking) { queued = true; return; }
      checking = true;
      failureMessage = "";
      refresh();
      try {
        const data = await exchange("conversion-status", { verifyCloud: retry });
        if (!current() || (queued && !retry)) return;
        const items = [];
        for (const row of rows) {
          if (row.phase !== "wait" && !(retry && row.phase === "cleanFail")) continue;
          const item = evaluate(row, data);
          if (item) items.push(item);
        }
        if (items.length) {
          // 仅剩排序失败时已停止监听，主动重试后仍需监控跨批次的变更
          if (retry) watchConfirmation();
          await cleanup(items);
        }
        if (!current()) return;
        if (!rows.some(row => row.phase === "wait")) observer.disconnect();
        paint(true);
      } catch (error) {
        reportFailure(error, "confirm");
        return;
      } finally {
        checking = false;
        if (current()) {
          refresh();
          if (queued) { queued = false; void reconcile(); }
        }
      }
    }

    async function cleanup(items) {
      cleaning = task.busy = true;
      notice.textContent = t("working");
      paint(true);
      refresh();
      try {
        // 快速失败可能只随进度返回，不能用整批成功数反推某款游戏已写入
        const result = await clean(items, progress => {
          if (!current()) return;
          for (const receipt of progress.items || []) {
            const row = index.get(receipt.appid);
            if (row?.phase !== "working") continue;
            if (receipt.status === "success") setResult(row, "done");
            if (receipt.status === "failed") setResult(row, "cleanFail", t("cleanFail") + " · " + receipt.error);
          }
          if (progress.items?.length && progress.type === "sort-batch-save-progress" && !stopping) { paint(true); refresh(); }
        });
        if (!current()) return;
        for (const { appid } of items) {
          const row = index.get(appid);
          if (row.phase === "working") setResult(row, "cleanFail", result.error || t("cleanFail"));
        }
        if (verifying) await verifying;
        // 写盘完成后仍可能遇到刷新或上传错误，保留逐项回执并显示队列异常
        if (result.error) failureMessage = result.error;
        // 核对冲突只停止已派发的清理，其他尚在等待云端的游戏仍要继续
        if (stopping) {
          queued = false;
          observer.disconnect();
          for (const row of rows) if (row.phase === "wait") setResult(row, "failed", t("failed"));
        }
        const count = items.filter(item => index.get(item.appid).phase === "done").length;
        log.info("independent-name-conversion-sorts", "转换后排序名称处理结束", { operationId, mode, count, total: items.length });
      } catch (error) {
        if (!current()) return;
        for (const { appid } of items) {
          const row = index.get(appid);
          if (row.phase === "working") setResult(row, "cleanFail", error.message);
        }
        reportFailure(error, "cleanup");
      } finally {
        stopping = cleaning = task.busy = false;
      }
    }

    for (const [event, handler] of Object.entries({ click, change, input: edit, compositionstart: () => { composing = true; },
      compositionend: event => { composing = false; edit(event); } })) {
      root.addEventListener(event, e => { e.stopPropagation(); handler(e); }, { signal });
    }
    scroll.addEventListener("scroll", () => { if (!composing) paint(); }, { passive: true, signal });
    view.addEventListener("resize", () => paint(), { signal });
    filter();
    q("[data-convert-search]").focus({ preventScroll: true });
  }

  window.SteamBuff.nameConversion = Object.freeze({ open });
})();
