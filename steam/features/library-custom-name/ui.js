/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 库列表自定义排序名称界面
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  function i18n(key, fallback, params) {
    return globalThis.STI18n.text(key, fallback, params);
  }

  const ID = "library-custom-name";
  const SETTING_ID = "library-sort-title";
  const CH = "__steam_library_custom_name_Ricky";
  const ONE = "__RickyLibraryCustomNameOne";
  const MODAL = "__RickyLibraryCustomNameModal";
  const PROGRESS = "__RickyLibraryCustomNameProgress";
  const REQ_ATTR = "data-steam-buff-name-request";
  const RES_ATTR = "data-steam-buff-name-response";
  const SETTINGS_ATTR = "data-steam-buff-settings";
  const RESP_MS = 12000;
  const SAVE_STATUS_MS = 3000;
  const SAVE_STATUS_MAX_MISSES = 3;
  const QUERY_MAX = 100;
  const VIRTUAL_ROW_HEIGHT = 44;
  const VIRTUAL_VIEWPORT_HEIGHT = 360;
  const VIRTUAL_OVERSCAN = 12;
  const VIRTUAL_REBUFFER = 4;
  const SELECTION_SCAN_YIELD = 2000;
  const BACKEND_PAGE_SIZE = 1000;
  const BACKEND_PAGE_RETRY = 1;
  const BACKEND_RECOVER_READS = new Set(["prepare-list"]);
  const APP_SCAN_YIELD = 2000;
  const SEARCH_DEBOUNCE_MS = 180;
  const SEARCH_SCAN_YIELD = 5000;
  const STEAM_CUSTOM_LIMIT = 10000;
  const STEAM_CUSTOM_BYTES = 3145728;
  const PINYIN_LIB = "vendor/pinyin-pro/index.js";
  const MNEMONIC_CORE = "steam/features/library-custom-name/mnemonic.js";
  const TABLE = window.STNameTable.steam;

  function storageLimitTipText() {
    return i18n("steam.libraryCustomName.storageLimitTip", "存储上限和容量上限为 Steam 官方对自定义排序名称的限制，超过后的自定义排序名称可能无法保存成功或无法保存至 steam 云端！");
  }

  const root = window.SteamBuff.state = window.SteamBuff.state || {};
  const s = root[ID] = root[ID] || {};
  const pend = new Map();
  const qpend = new Map();
  let backendRecovery = null;
  const styles = window.SteamBuff?.styles;
  const DATA_INDEX = window.SteamBuff?.dataIndex || window.STDataIndex;
  const VIRTUAL_LIST = window.SteamBuff?.virtualList || window.STVirtualList;
  let rowStatus = null;
  const batch = {
    element: null,
    progressElement: null,
    nameRun: null,
    host: null,
    opening: null,
    windowSeq: 0,
    tableControl: null,
    mode: "simple",
    layouts: { simple: TABLE.simple.defaults(), advanced: TABLE.advanced.defaults() },
    get tablePrefs() { return this.layouts[this.mode]; },
    set tablePrefs(value) { this.layouts[this.mode] = value; },
    tableReady: false,
    tableLoading: false,
    tableMessage: "",
    prefsQueued: null,
    prefsSaving: null,
    viewRows: null,
    bulk: null,
    filters: [], filterDraft: null, filterSession: null, filterPicker: null, filterPickerAnchor: null, filterView: null,
    filterAppids: null,
    pendingFilters: null,
    localRows: [],
    meta: { options: {}, capabilities: {} },
    localMap: new Map(),
    cloudMap: new Map(),
    cloudSourceMap: new Map(),
    syncMap: new Map(),
    syncingCount: 0,
    stateMap: new Map(),
    drafts: new Map(),
    rows: [],
    rowMap: new Map(),
    searchQuery: "",
    searchNeedle: "",
    searchRows: [],
    searchIndex: null,
    searchSeq: 0,
    searchTimer: 0,
    searchComposing: false,
    searchScanned: 0,
    searching: false,
    virtualScrollTop: 0,
    virtualViewportHeight: VIRTUAL_VIEWPORT_HEIGHT,
    virtualRange: emptyVirtualRange(),
    virtualWindow: VIRTUAL_LIST?.createVirtualWindow?.({
      rowHeight: VIRTUAL_ROW_HEIGHT,
      viewportHeight: VIRTUAL_VIEWPORT_HEIGHT,
      overscan: VIRTUAL_OVERSCAN,
    }) || null,
    virtualFrame: 0,
    selecting: false,
    selectedCount: 0,
    querySelection: false,
    writeCount: 0,
    mnemonicEligibleCount: 0,
    mnemonicPresentCount: 0,
    storageCapacity: emptyCapacity(),
    capacitySeq: 0,
    capacityTimer: 0,
    stats: emptyStats(),
    busy: false,
    saving: false,
    paused: false,
    cancelled: false,
    waitCmd: "",
    steamBatch: null,
    saveAction: "save",
    saveRid: "",
    operationId: "",
    saveWatchTimer: 0,
    saveStatusMisses: 0,
    // 本地加载和云端获取可能跨多次异步请求，关闭弹窗后用序号让旧结果失效，避免回头重绘。
    previewSeq: 0,
    summary: false,
    progressClosed: false,
    progressRenderAt: 0,
    progressTimer: 0,
    restoreFocus: null,
    progressRestoreFocus: null,
    progressNeedsFocus: false,
    message: "",
  };

  function now() {
    return Date.now();
  }

  function rid() {
    return `${now()}-${Math.random().toString(16).slice(2)}`;
  }

  function bringDialogToFront(el) {
    if (el && el !== batch.element) {
      const doc = dialogDocument();
      (doc === document ? doc.body : batch.element).appendChild(el);
    }
    return el;
  }

  function dialogDocument() {
    return batch.host?.ready() ? batch.element.ownerDocument : document;
  }

  function dialogElement(id) {
    if (id === MODAL) return batch.element;
    if (id === PROGRESS) return batch.progressElement;
    if (id === ONE) return s.oneElement || null;
    return document.getElementById(id);
  }

  function focusElement(element) {
    if (!element?.isConnected || typeof element.focus !== "function") {
      return false;
    }
    try {
      element.focus({ preventScroll: true });
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "focus-element-failed", message: "恢复界面焦点失败", level: "warn", phase: "focusElement" });
      element.focus();
    }
    return true;
  }

  function restoreDialogFocus(target, fallbackRoot = null) {
    if (focusElement(target)) {
      return;
    }
    focusElement(fallbackRoot?.querySelector?.("button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex='-1'])"));
  }

  function focusKey(root, element) {
    if (!root?.contains?.(element)) {
      return null;
    }
    const attrs = [
      "data-lcn-close",
      "data-lcn-action",
      "data-lcn-select",
      "data-lcn-search",
      "data-lcn-check",
      "data-lcn-name",
      "data-lcn-cell",
      "data-lcn-view",
      "data-lcn-readings",
      "data-lcn-regenerate",
      "data-lcn-progress",
      "data-lcn-one",
    ];
    for (const name of attrs) {
      if (element.hasAttribute?.(name)) {
        return { name, value: element.getAttribute(name) || "" };
      }
    }
    return null;
  }

  function focusByKey(root, key) {
    if (!root || !key) {
      return false;
    }
    const candidates = Array.from(root.querySelectorAll(`[${key.name}]`));
    const next = candidates.find((element) => {
      if ((element.getAttribute(key.name) || "") !== key.value) {
        return false;
      }
      return key.option === undefined || element.value === key.option;
    });
    return focusElement(next);
  }

  function trapDialogTab(root, event) {
    if (event.key !== "Tab") {
      return;
    }
    const controls = Array.from(root.querySelectorAll("button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])"))
      .filter((element) => element.getClientRects().length > 0);
    if (!controls.length) {
      event.preventDefault();
      return;
    }
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && event.target === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function visibleDialog(id) {
    const dialog = dialogElement(id);
    return dialog && !dialog.hidden ? dialog : null;
  }

  function text(value) {
    return String(value || "").trim();
  }

  function searchText(value) {
    return text(value).toLocaleLowerCase();
  }

  function esc(value) {
    const div = document.createElement("div");
    div.textContent = String(value ?? "");
    return div.innerHTML;
  }

  function attr(value) {
    return esc(value)
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function trustedHtml(html, reason) {
    return window.STDomUtils.trustedHTML(html, reason);
  }

  function setTrustedTemplate(element, html, reason) {
    window.STDomUtils.setTrustedHTML(element, trustedHtml(html, reason));
  }

  function tipHtml(label, tip, extraClass = "") {
    const cls = extraClass ? `st-lcn-tip ${extraClass}` : "st-lcn-tip";
    return `<span class="${cls}" tabindex="0" role="button" aria-label="${attr(tip)}" aria-expanded="false"><span class="st-lcn-tip-text">${esc(label)}</span><span class="st-lcn-tip-mark" data-lcn-tip-toggle aria-hidden="true">?</span><span class="st-lcn-tip-popover" role="tooltip">${esc(tip)}</span></span>`;
  }

  /* CEF 点击态提示 */
  function setTipOpen(tip, open) {
    if (!tip) {
      return;
    }
    tip.classList.toggle("is-open", !!open);
    tip.setAttribute("aria-expanded", open ? "true" : "false");
  }

  function closeTips(scope = document, keep = null) {
    let blurActive = false;
    let active = null;
    try {
      active = (scope.ownerDocument || scope).activeElement;
      (scope || document).querySelectorAll?.(".st-lcn-tip.is-open").forEach((tip) => {
        if (tip !== keep) {
          if (active === tip || active?.closest?.(".st-lcn-tip") === tip) {
            blurActive = true;
          }
          setTipOpen(tip, false);
        }
      });
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "close-tips-failed", message: "客户端功能处理失败", level: "error", phase: "closeTips" });
    }
    if (blurActive) {
      try {
        active?.blur?.();
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "close-tips-failed", message: "客户端功能处理失败", level: "error", phase: "closeTips" });
      }
    }
  }

  function toggleTip(tip) {
    const open = !tip.classList.contains("is-open");
    closeTips(tip.ownerDocument, tip);
    setTipOpen(tip, open);
    if (open) {
      try {
        tip.focus({ preventScroll: true });
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "toggle-tip-failed", message: "客户端功能处理失败", level: "warn", phase: "toggleTip" });
        tip.focus?.();
      }
    }
  }

  function onTipClick(event) {
    const tip = event.target?.closest?.(".st-lcn-tip");
    if (!tip || (!tip.classList.contains("st-lcn-limit-tip") && !event.target?.closest?.("[data-lcn-tip-toggle]"))) {
      return false;
    }
    event.preventDefault();
    event.stopPropagation();
    toggleTip(tip);
    return true;
  }

  function onTipKeydown(event) {
    const tip = event.target?.closest?.(".st-lcn-tip");
    if (!tip) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeTips(event.target?.ownerDocument || document);
      tip.blur?.();
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      toggleTip(tip);
    }
  }

  function onDocumentClick(event) {
    if (event.target?.closest?.(`#${MODAL} .st-lcn-tip`)) {
      return;
    }
    closeTips(event.target?.ownerDocument || document);
  }

  function onDocumentKeydown(event) {
    if (event.target?.closest?.(".st-name-community-progress")) return;
    const readings = event.target?.closest?.(".st-lcn-readings");
    if (readings) {
      // 宿主在捕获阶段接管 Escape，需在这里关闭当前读音面板
      if (event.key === "Escape") readings.close();
      return;
    }
    if (event.key === "Escape" && rowStatus?.close(true)) { event.preventDefault(); event.stopPropagation(); return; }
    if(event.key==="Escape"&&batch.tableControl?.cancelGesture()){event.preventDefault();event.stopPropagation();return;}
    if(batch.transfer){if(event.key==="Escape"){event.preventDefault();event.stopPropagation();transferUI?.close();}return;}
    const one = visibleDialog(ONE);
    const progress = visibleDialog(PROGRESS);
    const modal = visibleDialog(MODAL);
    const owner = event.target?.ownerDocument;
    const activeDialog = [batch.bulk?.dialog, one, progress, modal].find(node => node?.ownerDocument === owner);
    if (activeDialog === modal && batch.filterView && !event.isComposing && filterUI().onFilterOperatorKey(event)) return;
    if (activeDialog === modal && batch.filterDraft && event.key === "Escape") {
      event.preventDefault(); event.stopPropagation();
      if (batch.filterPicker) filterUI().closeFilterPicker(); else filterUI().closeFilterEditor();
      return;
    }
    if (activeDialog) {
      trapDialogTab(activeDialog, event);
    }
    if (event.key !== "Escape") {
      return;
    }
    closeTips(event.target?.ownerDocument || document);
    if (batch.bulk && batch.bulk.dialog.ownerDocument === owner) {
      event.preventDefault(); event.stopPropagation(); if (!batch.bulk.applying) closeBulkEditor(); return;
    }
    if (one?.ownerDocument === owner) {
      event.preventDefault();
      event.stopPropagation();
      dismissOne();
      return;
    }
    if (progress?.ownerDocument === owner) {
      event.preventDefault();
      event.stopPropagation();
      closeProgressAsk().catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "on-document-keydown-failed", message: "客户端功能处理失败", level: "error", phase: "onDocumentKeydown" });});
      return;
    }
    if (modal?.ownerDocument === owner) {
      event.preventDefault();
      event.stopPropagation();
      closeBatchAsk().catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "on-document-keydown-failed", message: "客户端功能处理失败", level: "error", phase: "onDocumentKeydown" });});
    }
  }

  function emptyStats() {
    return {
      total: 0,
      processed: 0,
      success: 0,
      failed: 0,
      skipped: 0,
      uploadOk: 0,
      uploadFail: 0,
    };
  }

  const log = window.STLoggerFactory.createLogger("steam", ID);

  function logByLevel(level, event, message, meta = {}) {
    const method = level === "error" ? "error" : level === "warn" ? "warn" : "info";
    log[method](event, message, meta);
  }

  function statsMeta() {
    return {
      total: batch.stats.total,
      processed: batch.stats.processed,
      success: batch.stats.success,
      failed: batch.stats.failed,
      skipped: batch.stats.skipped,
    };
  }

  function logCommandStart(action) {
    log.info("library-custom-name-command-start", "库自定义名称保存队列命令已触发", {
      operationId: batch.operationId || "",
      action,
      saving: !!batch.saving,
      paused: !!batch.paused,
      waitCmd: batch.waitCmd || "",
      ...statsMeta(),
    });
  }

  function yieldUI() {
    const owner=batch.host?.ready()?batch.element.ownerDocument.defaultView:window;
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) {
          return;
        }
        done = true;
        resolve();
      };
      if (typeof owner.requestAnimationFrame === "function") {
        owner.requestAnimationFrame(finish);
        window.setTimeout(finish, 50);
      } else {
        window.setTimeout(finish, 0);
      }
    });
  }

  function sleep(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  function chan() {
    if (s.ch) {
      return s.ch;
    }
    if (typeof BroadcastChannel !== "function") {
      return null;
    }
    s.ch = new BroadcastChannel(CH);
    s.channelHandle = s.scope?.listener?.("backend-channel-message", s.ch, "message", onBackend) || null;
    if (!s.channelHandle) {
      s.ch.addEventListener("message", onBackend);
    }
    return s.ch;
  }

  function backendTimeoutError() {
    const error = new Error(i18n("steam.libraryCustomName.backendTimeout", "Steam 客户端后端没有响应"));
    error.code = "steam-backend-timeout";
    return error;
  }

  function isBackendTimeout(error) {
    return error?.code === "steam-backend-timeout"
      || error?.message === i18n("steam.libraryCustomName.backendTimeout", "Steam 客户端后端没有响应");
  }

  function resetBackendChannel() {
    const ch = s.ch;
    s.ch = null;
    try {
      if (s.channelHandle) {
        const handle = s.channelHandle;
        s.channelHandle = null;
        handle.dispose();
      } else {
        ch?.removeEventListener?.("message", onBackend);
      }
      ch?.close?.();
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "reset-backend-channel-failed", message: "客户端功能处理失败", level: "error", phase: "resetBackendChannel" });
    }
  }

  function clearRuntimeTimer(container, timerKey, handleKey) {
    const handle = container[handleKey];
    if (handle) {
      container[handleKey] = null;
      handle.dispose();
      return;
    }
    if (container[timerKey]) {
      window.clearTimeout(container[timerKey]);
      container[timerKey] = 0;
    }
  }

  function rejectPendingRequests(map, message) {
    const error = new Error(message || "feature stopped");
    for (const wait of Array.from(map.values())) {
      if (wait?.timer) {
        window.clearTimeout(wait.timer);
      }
      try {
        wait?.reject?.(error);
      } catch (error) {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "reject-pending-requests-failed", message: "客户端功能处理失败", level: "warn", phase: "rejectPendingRequests" });
      }
    }
    map.clear();
  }

  function clearBatchAsyncState() {
    closeNameRun();
    cancelVirtualFrame();
    rejectPendingRequests(pend, "feature stopped");
    rejectPendingRequests(qpend, "feature stopped");
    batch.previewSeq += 1;
    batch.searchSeq += 1;
    batch.capacitySeq += 1;
    batch.cancelled = true;
    batch.busy = false;
    batch.saving = false;
    batch.paused = false;
    batch.waitCmd = "";
    batch.steamBatch = null;
    batch.saveRid = "";
    batch.operationId = "";
    batch.saveStatusMisses = 0;
    batch.localRows = [];
    batch.meta = { options: {}, capabilities: {} };
    batch.localMap = new Map();
    batch.cloudMap = new Map();
    batch.cloudSourceMap = new Map();
    batch.syncMap = new Map();
    batch.syncingCount = 0;
    batch.stateMap = new Map();
    batch.rows = [];
    batch.rowMap = new Map();
    batch.searchRows = [];
    batch.viewRows = null;
    batch.searchIndex = null;
    batch.searchScanned = 0;
    batch.searching = false;
    batch.filters = [];
    batch.filterAppids = null;
    batch.pendingFilters = null;
    batch.selectedCount = 0;
    batch.querySelection = false;
    batch.writeCount = 0;
    batch.storageCapacity = emptyCapacity();
    batch.stats = emptyStats();
    batch.selecting = false;
    resetVirtualScroll();
  }

  function backendOnce(type, data) {
    const ch = chan();
    if (!ch) {
      return Promise.reject(new Error(i18n("steam.libraryCustomName.channelUnavailable", "通信通道不可用")));
    }
    // 保存请求的 rid 也是后续进度所属的队列编号，发送前由调用方确定
    const id = type === "save-queue" ? data.rid : rid();
    const message = { script: ID, side: "ui", type, rid: id, ...data };
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        pend.delete(id);
        reject(backendTimeoutError());
      }, RESP_MS);
      pend.set(id, { resolve, reject, timer, message, scope: s.scope, readyRetried: false });
      ch.postMessage(message);
    });
  }

  // 同一挂载实例的并发只读超时共用一次恢复和通道重建，避免相互关闭新通道
  function recoverBackendRead(phase) {
    if (backendRecovery?.scope === s.scope) return backendRecovery.promise;
    const recovery = { scope: s.scope, promise: null };
    recovery.promise = (async () => {
      log.warn("library-custom-name-backend-retry", "名称只读请求超时，开始定向恢复客户端后台", { phase });
      await window.SteamBuff.ctx.recoverNameBackend(ID);
      if (!s.started || s.scope !== recovery.scope) throw new Error("名称功能已停止，恢复结果已取消");
      resetBackendChannel();
    })().finally(() => {
      if (backendRecovery === recovery) backendRecovery = null;
    });
    backendRecovery = recovery;
    return recovery.promise;
  }

  async function backend(type, data, opt = {}) {
    const retry = Math.max(0, Number(opt.retry) || 0);
    const scope = s.scope;
    for (let attempt = 0; attempt <= retry; attempt += 1) {
      try {
        return await backendOnce(type, data);
      } catch (error) {
        if (isBackendTimeout(error) && BACKEND_RECOVER_READS.has(type)) {
          if (!s.started || s.scope !== scope) throw new Error("名称功能已停止，恢复请求已取消");
          try {
            await recoverBackendRead(type);
          } catch (recoveryError) {
            if (!s.started || s.scope !== scope) throw recoveryError;
            error.cause = recoveryError;
            throw error;
          }
          if (!s.started || s.scope !== scope) throw new Error("名称功能已停止，恢复结果已取消");
          const result = await backendOnce(type, data);
          log.warn("library-custom-name-backend-recovered", "名称后台通道已恢复并重新取得只读结果", { phase: type });
          return result;
        }
        if (attempt >= retry || !isBackendTimeout(error)) {
          throw error;
        }
        /* BroadcastChannel 偶发丢响应时只恢复只读请求，避免保存类命令被重复执行。 */
        resetBackendChannel();
        await sleep(0);
      }
    }
    throw backendTimeoutError();
  }

  function clearSaveWatch() {
    clearRuntimeTimer(batch, "saveWatchTimer", "saveWatchHandle");
  }

  function scheduleSaveWatch(delay = SAVE_STATUS_MS) {
    clearSaveWatch();
    if (!batch.saving || batch.cancelled || !batch.saveRid) {
      return;
    }
    batch.saveWatchTimer = window.setTimeout(() => {
      const handle = batch.saveWatchHandle;
      batch.saveWatchHandle = null;
      batch.saveWatchTimer = 0;
      handle?.dispose?.();
      pollSaveStatus().catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "schedule-save-watch-failed", message: "客户端功能处理失败", level: "error", phase: "scheduleSaveWatch" });});
    }, Math.max(0, delay));
    batch.saveWatchHandle = s.scope?.resource?.({
      key: "save-watch",
      type: "timer",
      dispose() {
        if (batch.saveWatchTimer) {
          window.clearTimeout(batch.saveWatchTimer);
          batch.saveWatchTimer = 0;
        }
        batch.saveWatchHandle = null;
      },
    }) || null;
  }

  function refreshSavedRows() {
    if (!batch.stats.success) return;
    // 当前名称随成功回执变化，队列结束时统一恢复排序，避免每批重排表格
    if (batch.tablePrefs.sort?.id === "current") batch.viewRows = null;
    refreshStorageCapacitySoon();
  }

  function currentSave(queueRid) {
    return batch.saving && !batch.cancelled && queueRid === batch.saveRid;
  }

  async function pollSaveStatus() {
    if (!batch.saving || batch.cancelled || !batch.saveRid) {
      return;
    }
    const queueRid = batch.saveRid;
    try {
      const data = await backend("save-status", { queueRid }, { retry: 1 });
      if (!currentSave(queueRid)) return;
      // 状态回复的 rid 属于查询请求，queueRid 才属于保存队列
      if (data.queueRid !== queueRid) throw new TypeError("Unexpected sort-name save queue");
      batch.saveStatusMisses = 0;
      if (data.done || data.running === false) {
        applyProgress({
          ...data,
          rid: queueRid,
          type: "save-done",
          running: false,
        });
        return;
      }
      applyProgress({
        ...data,
        rid: queueRid,
        type: "save-progress",
      });
    } catch (error) {
      if (!currentSave(queueRid)) return;
      batch.saveStatusMisses += 1;
      if (batch.saveStatusMisses >= SAVE_STATUS_MAX_MISSES) {
        clearSaveWatch();
        batch.saving = false;
        batch.paused = false;
        batch.waitCmd = "";
        batch.summary = true;
        refreshSavedRows();
        setMessage(i18n("steam.libraryCustomName.saveStatusTimeout", "Steam 保存队列状态没有响应，请重新打开批量窗口确认结果"), "result");
        log.warn("library-custom-name-save-status-timeout", "库自定义名称保存队列状态查询超时", {
          operationId: batch.operationId || "",
          rid: batch.saveRid || "",
          misses: batch.saveStatusMisses,
          error,
          ...statsMeta(),
        });
        renderModal();
        renderProgressSoon(true);
        return;
      }
    }
    scheduleSaveWatch();
  }

  function onBackend(event) {
    const data = event.data || {};
    if (data.script !== ID || data.side !== "backend") {
      return;
    }

    if (data.type === "backend-ready") {
      if (!s.started || !s.ch) return;
      // 后台晚到时只补发仍在等待的只读请求，每个请求最多一次，不重放保存命令
      for (const [id, wait] of pend) {
        if (wait.scope !== s.scope || wait.readyRetried || !BACKEND_RECOVER_READS.has(wait.message.type)) continue;
        wait.readyRetried = true;
        try {
          s.ch.postMessage(wait.message);
        } catch (error) {
          window.clearTimeout(wait.timer);
          pend.delete(id);
          wait.reject(error);
        }
      }
      return;
    }

    if (data.type === "save-progress" || data.type === "save-done") {
      applyProgress(data);
      return;
    }

    const wait = pend.get(data.rid);
    if (!wait) {
      return;
    }
    window.clearTimeout(wait.timer);
    pend.delete(data.rid);
    if (data.ok === false) {
      wait.reject(new Error(data.error || i18n("common.operationFailed", "操作失败")));
    } else {
      wait.resolve(data);
    }
  }

  // 名称查询和 AI 生成通过既有属性桥转发；可取消请求在完成、超时和关闭时统一释放。
  function contentReq(type, data, options = {}) {
    const id = options.requestId || rid();
    const msg = { script: ID, side: "page", type, rid: id, ...data };
    return new Promise((resolve, reject) => {
      let timer = 0;
      let sent = false;
      const cleanup = () => { qpend.delete(id); window.clearTimeout(timer); options.signal?.removeEventListener("abort", abort); };
      const pending = { resolve(value) { cleanup(); resolve(value); }, reject(error) { cleanup(); reject(error); }, timer: 0 };
      function cancelTranslation() {
        if (sent && (type === "microsoft-translate" || type === "index-translate")) {
          document.documentElement.setAttribute(REQ_ATTR, JSON.stringify({ ...msg, names: undefined, type: "cancel-" + type }));
        }
      }
      function abort() {
        pending.reject(new DOMException("名称请求已取消", "AbortError"));
        cancelTranslation();
      }
      timer = window.setTimeout(() => {
        const message = type === "index-translate" ? i18n("steam.independentName.timeout", "名称服务响应超时")
          : type === "microsoft-translate" ? i18n("translate.microsoftTimeout", "微软翻译超时，请稍后重试。")
          : type === "ai-generate" ? i18n("steam.libraryCustomName.aiTimeout", "AI生成超时，请稍后重试。")
          : i18n("steam.libraryCustomName.cloudApiTimeout", "社区名称接口没有响应");
        pending.reject(new Error(message));
        cancelTranslation();
      }, options.timeoutMs ?? RESP_MS);
      pending.timer = timer;
      qpend.set(id, pending);
      options.signal?.addEventListener("abort", abort, { once: true });
      if (options.signal?.aborted) { abort(); return; }
      try { document.documentElement.setAttribute(REQ_ATTR, JSON.stringify(msg)); sent = true; }
      catch (error) { pending.reject(error); }
    });
  }

  function queryNames(appids, signal) {
    ensureCloudFetch();
    const ids = Array.isArray(appids) ? appids : [appids];
    return contentReq("community", { appids: ids }, { signal });
  }

  async function openAccountCenter() {
    try {
      const result = await contentReq("open-account", {});
      if (result?.opened !== true) {
        throw new Error("account-center-not-opened");
      }
      return result;
    } catch (error) {
      const failure = new Error(i18n(
        "steam.libraryCustomName.accountCenterOpenFailed",
        "用户中心打开失败",
      ));
      failure.cause = error;
      throw failure;
    }
  }

  function cloudFetchAllowed() {
    return window.SteamBuff.ctx.settings().cloudNameFetchAllowed === true;
  }

  function cloudFetchHint() {
    const allowed = window.SteamBuff.ctx.settings().cloudNameFetchAllowed;
    if (typeof allowed !== "boolean") {
      return i18n("steam.libraryCustomName.fetchPermissionMissing", "获取社区名称权限尚未同步，请更新后端并刷新用户中心");
    }
    return allowed
      ? i18n("steam.libraryCustomName.querySelectedCloudTitle", "只获取已勾选游戏的社区名称")
      : i18n("steam.libraryCustomName.fetchPermissionDenied", "当前权益未开通获取社区名称");
  }

  function ensureCloudFetch() {
    if (!cloudFetchAllowed()) {
      throw new Error(cloudFetchHint());
    }
  }

  // 云端权益只更新批量获取按钮；AI 生成使用独立的配置与账号校验。
  function refreshCloudAccess() { refreshQueryState(); }

  function ensureOn() {
    if (!window.SteamBuff.ctx.settingOn(SETTING_ID)) {
      throw new Error(i18n("steam.libraryCustomName.disabled", "库列表显示自定义名称已关闭"));
    }
  }

  // content.js 将名称请求结果写回属性；rid 只结算对应请求，迟到或重复响应不再回填。
  function onQuery(event) {
    if (event && event.attributeName && event.attributeName !== RES_ATTR) {
      return;
    }

    let data = {};
    try {
      data = JSON.parse(document.documentElement?.getAttribute(RES_ATTR) || "{}");
    } catch (error) {
      globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "on-query-failed", message: "客户端功能处理失败", level: "warn", phase: "onQuery" });
      data = {};
    }
    if (data.script !== ID || data.side !== "content"
        || !["query-result", "community-result", "ai-generate-result", "microsoft-translate-result", "index-translate-result", "open-account-result", "table-settings-get-result", "table-settings-save-result"].includes(data.type)) {
      return;
    }
    const wait = qpend.get(data.rid);
    if (!wait) {
      return;
    }
    window.clearTimeout(wait.timer);
    qpend.delete(data.rid);
    if (data.ok === false) {
      const error = new Error(data.error || i18n("common.queryFailed", "查询失败"));
      error.code = data.type === "microsoft-translate-result" || data.type === "index-translate-result" ? data.code :
        data.type === "ai-generate-result" && data.invalidName === true ? "AI_GAME_NAME_INVALID" : Number(data.code) || 0;
      wait.reject(error);
    } else {
      wait.resolve(data.data || {});
    }
  }
  function css() {
    styles?.ensureFeatureStyle?.(ID);
  }

  function apiRows(data) { if (!Array.isArray(data?.data)) throw new TypeError(i18n('common.backgroundResponseInvalid','后台响应格式异常')); return data.data; }

  function mergeQueryResult(data, { names, statuses }) {
    for (const row of apiRows(data)) {
      if (!Number.isSafeInteger(row.appid) || row.appid <= 0 || typeof row.name !== "string" || !["community", "none"].includes(row.source)
        || (row.source === "none" && row.name !== "") || (row.source === "community" && !row.name.trim())) {
        throw new TypeError(i18n("common.backgroundResponseInvalid", "后台响应格式异常"));
      }
      if (row.source === "community") names.set(row.appid, row);
      else statuses.set(row.appid, "none");
    }
  }

  function loadLib(path) {
    s.libs = s.libs || {};
    const url = window.SteamBuff?.path?.url ? window.SteamBuff.path.url(path) : path;
    if (s.libs[url]) {
      return s.libs[url];
    }

    s.libs[url] = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.async = false;
      script.onload = () => {
        script.remove();
        resolve();
      };
      script.onerror = () => {
        script.remove();
        reject(new Error(i18n("steam.libraryCustomName.dependencyFailed", "依赖加载失败：$path$", { path })));
      };
      (document.documentElement || document.head || document.body).appendChild(script);
    }).finally(() => {
      delete s.libs[url];
    });
    return s.libs[url];
  }

  // 助记符只在批量开关确认后加载，避免平时打开自定义页就解析拼音词库。
  async function ensureMnemonic() {
    if (!window.pinyinPro?.pinyin) {
      await loadLib(PINYIN_LIB);
    }
    if (!window.SteamBuff?.libraryCustomNameMnemonic?.withMnemonic) {
      if (!window.SteamBuff.libraryCustomNameMnemonic?.mnemonicCodes) await loadLib(MNEMONIC_CORE);
      if (!window.SteamBuff.libraryCustomNameMnemonic?.mnemonicCodes) throw new TypeError(i18n("steam.libraryCustomName.mnemonicLoadFailed", "助记符工具加载失败"));
    }
    const core = window.SteamBuff?.libraryCustomNameMnemonic;
    if (!core?.mnemonic || !core?.withMnemonic || !core?.rebuildMnemonic || !core?.stripMnemonic) {
      throw new Error(i18n("steam.libraryCustomName.mnemonicLoadFailed", "助记符工具加载失败"));
    }
    return core;
  }

  // 社区名称按 100 个 AppID 分片，和后端 /names/resolve 的批量限制保持一致。
  async function queryMap(appids, signal, onProgress) {
    const result = { names: new Map(), statuses: new Map() };
    for (let i = 0; i < appids.length; i += QUERY_MAX) {
      const ids = appids.slice(i, i + QUERY_MAX);
      mergeQueryResult(await queryNames(ids, signal), result);
      onProgress(i + ids.length);
    }
    return result;
  }

  function syncStatusText(status) {
    if (status === "none") {
      return i18n("steam.libraryCustomName.cloudNameMissing", "云端没有找到当前游戏名称");
    }
    return "";
  }

  function setSyncStatus(appid, status) {
    const previous = batch.syncMap.get(appid) || "";
    if (previous === status) {
      return;
    }
    if (previous === "syncing") {
      batch.syncingCount = Math.max(0, batch.syncingCount - 1);
    }
    if (status === "syncing") {
      batch.syncingCount += 1;
    }
    if (status) {
      batch.syncMap.set(appid, status);
    } else {
      batch.syncMap.delete(appid);
    }
  }

  function syncingSummary() {
    if (batch.syncingCount <= 0) {
      return "";
    }
    return i18n(
      "steam.libraryCustomName.officialSyncSummary",
      "；有 $count$ 个游戏正在同步 Steam 官方数据，请稍后重新获取",
      { count: batch.syncingCount },
    );
  }

  function itemType(app) {
    const type = Number(app?.app_type);
    if (type === 1) return "Game";
    if (type === 4) return "Tool";
    return "App";
  }

  function prepareList() { return backend("prepare-list", {}); }

  const filterExpressions = new WeakMap();
  function batchLocked() { return batch.busy || batch.saving || batch.selecting || !!batch.pendingFilters; }
  function batchOverlayOpen() {
    if(batch.transfer) return true;
    const doc = batch.element?.ownerDocument;
    return [s.oneElement, batch.progressElement, batch.bulk?.dialog].some(node => node && !node.hidden && node.ownerDocument === doc);
  }
  function filterUI() {
    if (!batch.filterView) batch.filterView = window.SteamBuff.nameBatch.create({
      state: batch, getRoot: () => batch.element, i18n, esc: attr, setHtml: setTrustedTemplate,
      iconHtml: (path, className) => `<img class="${className}" src="${attr(window.SteamBuff.path.url(path))}" alt="" aria-hidden="true" draggable="false">`,
       expressions: filterExpressions, lifecycle: window.STDialogLifecycle, locked: () => batchLocked() || !!batch.bulk,
      isActive: () => !batchOverlayOpen(),
      fields: filters(),
       apply: applyFilters, change() {
         batch.pendingFilters = null;
         batch.filterAppids = null;
         applyFiltersToRows();
       },
    });
    return batch.filterView;
  }

  let filterModel = null;
  function filters() {
    if (!filterModel) filterModel = window.SteamBuff.nameBatch.createFilters({state:batch,i18n,expressions:filterExpressions,defaultField:'sort',
      nameFields:[...Array.from(new Set([...TABLE.advanced.columns, ...TABLE.simple.columns].map(column => column.id)), id => [id, columnTitle(id)]),
        ['original_language',i18n('steam.independentName.filterFieldoriginal_language','原名称语言')]],
      readValues(row,field) {
        if (field==='mnemonic') return window.SteamBuff.libraryCustomNameMnemonic.mnemonicCodes(row.want);
        return [String(columnValue(row, field))];
      }});
    return filterModel;
  }

  function applyFilters() {
    const draft = batch.filterDraft;
    if (!draft) return;
    try {
      const { invalid, regexError } = filterUI().validateFilterDraft(draft);
      const unavailable = draft.map(filter=>filters().filterAvailability(filter.field)).find(result=>!result.ready);
      if (unavailable) { batch.element.querySelector("[data-lin-filter-msg]").textContent=unavailable.message; return; }
      if (invalid) {
        batch.element.querySelector("[data-lin-filter-msg]").textContent = regexError
          ? i18n("steam.independentName.filterRegexInvalid", "正则表达式格式错误，请修改后重试")
          : i18n("steam.independentName.filterIncomplete", "请填写筛选值或选择游戏类型");
        return;
      }
      if (draft.length) batch.pendingFilters = draft;
      else { batch.pendingFilters = null; batch.filters = []; batch.filterAppids = null; }
      filterUI().closeFilterEditor();
      applyFiltersToRows();
    } catch (error) {
      log.error("steam-name-filter-apply-failed", "应用 Steam 排序名称筛选失败", { error });
      tableNotice(i18n("common.operationFailed", "操作失败"));
    }
  }

  function applyFiltersToRows() {
    batch.searchSeq += 1;
    resetVirtualScroll();
    scheduleSearch(false);
    if (batch.pendingFilters) renderVisibleRows();
    filterUI().renderFilterChips();
  }

  function listPage(sid, offset) {
    return backend("list-page", {
      sid,
      offset,
      limit: BACKEND_PAGE_SIZE,
    }, {
      retry: BACKEND_PAGE_RETRY,
    });
  }

  function storageCapacity(items) {
    return backend("storage-capacity", {
      items: Array.isArray(items) ? items : [],
    });
  }

  async function collectAppids(apps, seq) {
    const ids = [];
    for (let i = 0; i < apps.length; i += 1) {
      const id = Number(apps[i]?.appid);
      if (Number.isFinite(id) && id > 0) {
        ids.push(id);
      }
      if (i > 0 && i % APP_SCAN_YIELD === 0) {
        setMessage(i18n("steam.libraryCustomName.preparingQueryQueue", "正在整理查询队列 $current$/$total$", {
          current: i,
          total: apps.length,
        }));
        refreshMessage();
        await yieldUI();
        if (seq !== batch.previewSeq) {
          return null;
        }
      }
    }
    return ids;
  }

  function hasCustom(app) {
    return app?.has_custom_sort_as === true || !!text(app?.current_custom_name);
  }

  function hasStoredState(old) {
    return !!old && Object.prototype.hasOwnProperty.call(old, "checked");
  }

  function makeRow(app, old) {
    const appid = Number(app.appid), custom = text(app.current_custom_name);
    const cloud = batch.cloudMap.get(appid) || "";
    const syncStatus = batch.syncMap.get(appid) || "";
    const stored = hasStoredState(old), manual = !!old?.manual;
    const mnemonicTouched = !!old?.mnemonicTouched;
    const want = stored ? text(old.want) : custom;
    const source = stored ? old.cloudSource : "local";
    return {
      appid, app_type: app.app_type, metadata: app.metadata, itemType: itemType(app), official: text(app.official_name), custom,
      apiName: cloud,
      syncStatus,
      invalid: old?.invalid,
      want, checked: stored ? !!old.checked : false, manual, clearDraft: stored && old.clearDraft === true,
      mnemonicTouched, cloudSource: source,
      state: old?.state || "", error: old?.error || "",
      conflict: stored && (old.conflict || old.custom !== custom) && want !== custom,
    };
  }

  function keepRowState(row) {
    if (!row) {
      return;
    }
    const stored = {
      checked: !!row.checked,
      want: text(row.want),
      invalid: row.invalid,
      manual: !!row.manual,
      clearDraft: row.clearDraft === true,
      cloudSource: row.cloudSource || "",
      mnemonicTouched: !!row.mnemonicTouched,
      state: row.state || "",
      error: row.error || "",
      custom: row.custom,
      conflict: row.conflict,
    };
    batch.stateMap.set(row.appid, stored);
    // 只接续真正改过的排序名，不在切换方案时复制或遍历全库
    if (stored.want !== row.custom || stored.invalid) batch.drafts.set(row.appid, stored);
    else batch.drafts.delete(row.appid);
  }

  /* 保存成功后缓存同步：筛选和导出都以本地缓存为准，必须立即更新。 */
  function updateLocalCustomName(appid, name) {
    const id = Number(appid);
    if (!Number.isFinite(id) || id <= 0) {
      return;
    }
    const next = text(name);
    const app = batch.localMap.get(id);
    if (app) {
      app.current_custom_name = next;
      app.has_custom_sort_as = !!next;
    }
  }

  // 单款保存只同步该游戏。批量草稿若与新值不同，仍留给用户在批量窗口核对
  function acceptSaved(appid, name) {
    updateLocalCustomName(appid, name);
    const row = batch.rowMap.get(appid);
    if (!row || row.custom === text(name)) return;
    updateRowWrite(row, () => {
      const dirty = row.invalid || text(row.want) !== row.custom;
      row.custom = text(name);
      if (!dirty) row.want = row.custom;
      row.conflict = text(row.want) !== row.custom;
      if (!row.conflict) row.editor = undefined;
      row.state = "";
      row.error = "";
      refreshRowSearch(row);
    }, false);
    keepRowState(row);
    if (batch.element && !batch.element.hidden) {
      refreshProgressRow(row);
      refreshLive(row);
    }
  }

  function rebuildRows(options = {}) {
    const currentScrollTop = batch.virtualScrollTop;
    for (const row of batch.rows) {
      keepRowState(row);
    }
    const rows = [];
    for (const app of batch.localRows) {
      const appid = Number(app.appid);
      const old = batch.stateMap.get(appid) || batch.drafts.get(appid);
      rows.push(makeRow(app, old));
    }
    setRows(rows);
    if (options.preserveScroll === true) {
      setVirtualScrollTop(currentScrollTop);
    }
    setMessage(previewMessage(), "preview");
  }

  function hasDirtyRows() {
    return batch.rows.some(row => row.manual || row.mnemonicTouched);
  }

  async function loadLocalRows() {
    const seq = batch.previewSeq + 1;
    const startedAt = now();
    batch.previewSeq = seq;
    batch.busy = true;
    batch.loadingLocal = true;
    clearLocalRows();
    batch.stats = emptyStats();
    setMessage(i18n("steam.libraryCustomName.readingLibrary", "正在读取 Steam 客户端库列表"));
    renderModal();
    log.info("library-custom-name-preview-start", "开始加载库自定义名称本地列表");
    try {
      ensureOn();
      await loadLib(MNEMONIC_CORE);
      if (seq !== batch.previewSeq) return;
      const prepared = await prepareList();
      if (seq !== batch.previewSeq) {
        return;
      }
      const sid = text(prepared.sid);
      const total = Number(prepared.total) || 0;
      for (let offset = 0; offset < total;) {
        const page = await listPage(sid, offset);
        if (page.meta) batch.meta = page.meta;
        const apps = Array.isArray(page.apps) ? page.apps : [];
        for (const app of apps) {
          const appid = Number(app?.appid);
          if (Number.isFinite(appid) && appid > 0) {
            const local = {
              appid,
              official_name: text(app.official_name),
              current_custom_name: text(app.current_custom_name),
              has_custom_sort_as: app?.has_custom_sort_as === true || !!text(app.current_custom_name),
              app_type: Number(app.app_type) || 0,
              metadata: app.metadata,
            };
            batch.localRows.push(local);
            batch.localMap.set(appid, local);
          }
        }
        offset = Number(page.nextOffset) || (offset + apps.length);
        rebuildRows();
        setMessage(i18n("steam.libraryCustomName.loadingLocalList", "正在加载本地列表 $current$/$total$", {
          current: Math.min(offset, total),
          total,
        }));
        renderVisibleRows();
        await yieldUI();
        if (seq !== batch.previewSeq) {
          return;
        }
      }
      setMessage(previewMessage(), "preview");
      log.info("library-custom-name-preview-success", "库自定义名称本地列表加载完成", {
        ...statsMeta(),
        durationMs: now() - startedAt,
      });
    } catch (error) {
      if (seq !== batch.previewSeq) {
        return;
      }
      setMessage(error?.message || String(error), "result");
      log.error("library-custom-name-preview-failed", "库自定义名称本地列表加载失败", {
        durationMs: now() - startedAt,
        error,
      });
    } finally {
      if (seq === batch.previewSeq) {
        batch.busy = false;
        batch.loadingLocal = false;
        renderModal();
      }
    }
  }

  function canWrite(row) { return !!row.checked && (!!text(row.want) || row.clearDraft === true) && text(row.want) !== text(row.custom); }

  function mnemonicEligible(row) {
    return !!row?.checked && !!text(row?.want);
  }

  function mnemonicPresent(row) {
    return mnemonicEligible(row) && window.SteamBuff.libraryCustomNameMnemonic.mnemonicCodes(row.want).length > 0;
  }

  function mnemonicRows() {
    return batch.rows.filter(mnemonicEligible);
  }

  // 助记符是逐行结果，不是弹窗模式；混合勾选时优先补齐尚未生成的行。


  function refreshRowSearch(row) {
    if (!row) {
      return "";
    }
    row.searchText = searchText(`${row.appid} ${row.official} ${row.apiName} ${syncStatusText(row.syncStatus)} ${row.custom} ${row.want}`);
    return row.searchText;
  }

  function searchActive() { return !!batch.searchNeedle || batch.filters.length > 0; }

  function activeRows() {
    if (batch.viewRows) return batch.viewRows;
    const rows = (searchActive() ? batch.searchRows : batch.rows).slice();
    const sort = batch.tablePrefs.sort;
    if (sort) {
      const compare = new Intl.Collator(document.documentElement.lang || undefined, { numeric: true, sensitivity: "base" });
      const value = row => columnValue(row, sort.id);
      rows.sort((a, b) => {
        const av = value(a), bv = value(b);
        const emptyA = av === "", emptyB = bv === "";
        if (emptyA !== emptyB) return emptyA ? 1 : -1;
        const result = sort.id === "appid" ? av - bv : compare.compare(av, bv);
        return result ? result * (sort.direction === "asc" ? 1 : -1) : a.appid - b.appid;
      });
    }
    batch.viewSelected = 0;
    batch.viewEligible = 0;
    batch.viewIds = new Set();
    rows.forEach((row, index) => {
      row.viewIndex = index;
      batch.viewIds.add(row.appid);
      if (row.checked) batch.viewSelected++;
      if (mnemonicEligible(row)) batch.viewEligible++;
    });
    batch.viewRows = rows;
    return rows;
  }

  function emptyVirtualRange() {
    return { start: 0, end: 0, before: 0, after: 0, total: 0 };
  }

  function virtualWindow() {
    if (!batch.virtualWindow && VIRTUAL_LIST?.createVirtualWindow) {
      batch.virtualWindow = VIRTUAL_LIST.createVirtualWindow({
        rowHeight: VIRTUAL_ROW_HEIGHT,
        viewportHeight: batch.virtualViewportHeight,
        overscan: VIRTUAL_OVERSCAN,
      });
    }
    return batch.virtualWindow;
  }

  function invalidateVirtualRange() {
    batch.virtualRange = emptyVirtualRange();
  }

  function setVirtualScrollTop(value) {
    batch.virtualScrollTop = Math.max(0, Number(value) || 0);
    virtualWindow()?.update?.({ scrollTop: batch.virtualScrollTop });
    invalidateVirtualRange();
  }

  function resetVirtualScroll() {
    setVirtualScrollTop(0);
  }

  function virtualRange(rows = activeRows()) {
    const list = Array.isArray(rows) ? rows : [];
    const controller = virtualWindow();
    if (!controller) {
      throw new Error("STVirtualList.createVirtualWindow unavailable");
    }
    controller.update({
      rowHeight: VIRTUAL_ROW_HEIGHT,
      viewportHeight: batch.virtualViewportHeight,
      overscan: VIRTUAL_OVERSCAN,
      scrollTop: batch.virtualScrollTop,
    });
    batch.virtualRange = controller.range(list.length);
    return batch.virtualRange;
  }

  function rowMatchesSearch(row, needle, filterAppids) {
    return (!filterAppids || filterAppids.has(row.appid)) && (!needle || (row.searchText || refreshRowSearch(row)).includes(needle));
  }

  function selectedRows() {
    return activeRows().filter(row => row.checked);
  }

  function canQueryCloud() {
    batch.querySelection = searchActive()
      ? activeRows().some(row => row.checked)
      : batch.selectedCount > 0;
    return cloudFetchAllowed() && batch.querySelection && !batch.searching;
  }

  function refreshQueryState(selectable = batch.querySelection) {
    const btn = batch.element?.querySelector("[data-lcn-action='query']");
    if (btn) {
      btn.disabled = batch.busy || batch.saving || batch.selecting || batch.searching || !cloudFetchAllowed() || !selectable;
      btn.title = cloudFetchHint();
    }
  }

  function visibleRows(rows = activeRows(), range = virtualRange(rows)) {
    return rows.slice(range.start, range.end);
  }

  function emptyCapacity() {
    return {
      ok: false,
      count: 0,
      pendingCount: 0,
      currentBytes: 0,
      pendingBytes: 0,
      projectedBytes: 0,
      limit: STEAM_CUSTOM_LIMIT,
      limitBytes: STEAM_CUSTOM_BYTES,
      reason: "",
    };
  }

  function capacityItems() {
    const items = [];
    for (const row of batch.rows) {
      if (canWrite(row)) {
        items.push({ appid: row.appid, name: row.want, ...(!text(row.want) ? { mode: "clear" } : {}) });
      }
    }
    return items;
  }

  function normalizeCapacity(data) {
    const base = emptyCapacity();
    return {
      ...base,
      ...data,
      ok: data?.ok === true,
      count: Math.max(0, Number(data?.count) || 0),
      pendingCount: Math.max(0, Number(data?.pendingCount) || 0),
      currentBytes: Math.max(0, Number(data?.currentBytes) || 0),
      pendingBytes: Math.max(0, Number(data?.pendingBytes) || 0),
      projectedBytes: Math.max(0, Number(data?.projectedBytes) || 0),
      limit: Math.max(1, Number(data?.limit) || STEAM_CUSTOM_LIMIT),
      limitBytes: Math.max(1, Number(data?.limitBytes) || STEAM_CUSTOM_BYTES),
      reason: text(data?.reason),
    };
  }

  function formatMb(bytes, fixed = true) {
    const mb = Math.max(0, Number(bytes) || 0) / 1048576;
    if (!fixed && Math.abs(mb - Math.round(mb)) < 0.0001) {
      return String(Math.round(mb));
    }
    return mb.toFixed(4);
  }

  function customLimitLine() {
    const meta = customLimitMeta(batch.writeCount);
    const current = batch.storageCapacity?.ok ? batch.storageCapacity.count : meta.current;
    return `${meta.pending}/${current}/${meta.limit}`;
  }

  function capacityLine() {
    const cap = batch.storageCapacity || emptyCapacity();
    return `${formatMb(cap.pendingBytes)}/${formatMb(cap.currentBytes)}/${formatMb(cap.limitBytes, false)}MB`;
  }

  function storageLimitTipHtml() {
    return tipHtml("", storageLimitTipText(), "st-lcn-limit-tip");
  }

  function previewSummaryText() {
    return i18n("steam.libraryCustomName.batchSummary", "总 $total$ 款 · 筛选后 $filtered$ 款 · 已选 $selected$ 项 · 待写入 $write$ 项 · 跳过 $skipped$ 项 · 上限 $limit$ 项 · 容量 $capacity$", {
      total: batch.localRows.length, filtered: activeRows().length, selected: batch.selectedCount,
      write: batch.writeCount, skipped: Math.max(0, batch.rows.length - batch.writeCount),
      limit: customLimitLine(), capacity: capacityLine(),
    });
  }

  function previewMessageHtml() {
    const summary = previewSummaryText();
    return `${esc(summary + syncingSummary())}${storageLimitTipHtml()}`;
  }

  function setMessage(value, kind = "status") {
    if (kind === "result") {
      if (batch.summary && batch.progressElement && !batch.progressElement.hidden) {
        batch.message = value; batch.messageKind = "status";
        return;
      }
      batch.message = "";
      void window.STFeedback.show(dialogDocument().body, { message: value });
      return;
    }
    batch.message = value; batch.messageKind = kind;
  }

  function messageHtml() {
    const summary = previewMessageHtml();
    return batch.summary || batch.messageKind === "preview" || !batch.message ? summary : summary + `<div class="st-lcn-status-note">${esc(batch.message)}</div>`;
  }

  function refreshStorageCapacitySoon(delay = 180) {
    clearRuntimeTimer(batch, "capacityTimer", "capacityHandle");
    const seq = batch.capacitySeq + 1;
    batch.capacitySeq = seq;
    batch.capacityTimer = window.setTimeout(() => {
      const handle = batch.capacityHandle;
      batch.capacityHandle = null;
      batch.capacityTimer = 0;
      handle?.dispose?.();
      refreshStorageCapacity(seq).catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "refresh-storage-capacity-soon-failed", message: "客户端功能处理失败", level: "error", phase: "refreshStorageCapacitySoon" });});
    }, Math.max(0, delay));
    batch.capacityHandle = s.scope?.resource?.({
      key: "capacity-refresh",
      type: "timer",
      dispose() {
        if (batch.capacityTimer) {
          window.clearTimeout(batch.capacityTimer);
          batch.capacityTimer = 0;
        }
        batch.capacityHandle = null;
      },
    }) || null;
  }

  async function refreshStorageCapacity(seq = batch.capacitySeq + 1) {
    batch.capacitySeq = seq;
    const data = await storageCapacity(capacityItems());
    if (seq !== batch.capacitySeq) {
      return;
    }
    batch.storageCapacity = normalizeCapacity(data);
    if (!batch.busy && !batch.saving && batch.rows.length) {
      setMessage(previewMessage(), "preview");
      refreshMessage();
    }
  }

  function refreshSkip() {
    batch.stats = {
      ...batch.stats,
      total: batch.rows.length,
      skipped: Math.max(0, batch.rows.length - batch.writeCount),
    };
  }

  function refreshCounts() {
    let write = 0;
    let selected = 0;
    let mnemonicEligibleRows = 0;
    let mnemonicPresentRows = 0;
    const map = new Map();
    for (let i = 0; i < batch.rows.length; i += 1) {
      const row = batch.rows[i];
      row.index = i;
      row.viewIndex = i;
      refreshRowSearch(row);
      map.set(Number(row.appid), row);
      if (row.checked) {
        selected += 1;
      }
      if (canWrite(row)) {
        write += 1;
      }
      if (mnemonicEligible(row)) {
        mnemonicEligibleRows += 1;
      }
      if (mnemonicPresent(row)) {
        mnemonicPresentRows += 1;
      }
    }
    batch.rowMap = map;
    batch.viewRows = null;
    batch.searchIndex = { rows: batch.rows, byKey: map, total: batch.rows.length };
    batch.selectedCount = selected;
    batch.writeCount = write;
    batch.mnemonicEligibleCount = mnemonicEligibleRows;
    batch.mnemonicPresentCount = mnemonicPresentRows;
    invalidateVirtualRange();
    refreshSkip();
    refreshStorageCapacitySoon();
  }

  function clearRows() {
    batch.rows = [];
    batch.rowMap = new Map();
    batch.searchRows = [];
    batch.viewRows = null;
    batch.searchIndex = null;
    batch.searchScanned = 0;
    batch.searching = false;
    resetVirtualScroll();
    batch.selectedCount = 0;
    batch.querySelection = false;
    batch.writeCount = 0;
    batch.mnemonicEligibleCount = 0;
    batch.mnemonicPresentCount = 0;
    refreshSkip();
  }

  function clearLocalRows() {
    batch.localRows = [];
    batch.localMap = new Map();
    batch.cloudMap = new Map();
    batch.cloudSourceMap = new Map();
    batch.syncMap = new Map();
    batch.syncingCount = 0;
    batch.stateMap = new Map();
    batch.searchQuery = "";
    batch.searchNeedle = "";
    batch.searchSeq += 1;
    batch.storageCapacity = emptyCapacity();
    resetSearchState();
    clearRows();
  }

  function setRows(rows) {
    batch.rows = Array.isArray(rows) ? rows : [];
    batch.viewRows = null;
    resetVirtualScroll();
    refreshCounts();
    if (batch.searching || batch.pendingFilters) {
      batch.searchSeq += 1;
      scheduleSearch(false);
    } else if (searchActive()) {
      // 复用本次筛选或搜索命中的 AppID，替换行对象后仍保留表格成员和勾选
      const matched = batch.searchNeedle ? batch.searchRows.map(row => batch.rowMap.get(row.appid)).filter(Boolean)
        : batch.rows.filter(row => batch.filterAppids.has(row.appid));
      setSearchRows(matched, batch.rows.length, false);
    }
  }

  function clearSearchTimer() {
    clearRuntimeTimer(batch, "searchTimer", "searchHandle");
  }

  function resetSearchState() {
    clearSearchTimer();
    batch.searchRows = [];
    batch.viewRows = null;
    batch.searchScanned = 0;
    batch.searching = false;
  }

  function setSearchRows(rows, scanned, searching) {
    const list = Array.isArray(rows) ? rows : [];
    batch.searchRows = list;
    batch.viewRows = null;
    batch.searchScanned = Math.max(0, Number(scanned) || 0);
    batch.searching = !!searching;
    invalidateVirtualRange();
  }

  async function runSearch(seq) {
    const needle = batch.searchNeedle;
    const rows = batch.rows;
    const applying = batch.pendingFilters;
    if (!applying && !searchActive()) {
      resetSearchState();
      renderVisibleRows();
      return;
    }
    const filterAppids = applying ? new Set() : batch.filterAppids;
    const matched = [];
    function collect(row) {
      if (applying && applying.every(filter => filters().matches(filter, row))) filterAppids.add(row.appid);
      if (rowMatchesSearch(row, needle, filterAppids)) {
        row.viewIndex = matched.length;
        matched.push(row);
      }
    }
    batch.searching = true;
    const signal = {
      get aborted() {
        return seq !== batch.searchSeq || needle !== batch.searchNeedle;
      },
    };
    const scan = DATA_INDEX?.scanChunks;
    if (typeof scan === "function") {
      const result = await scan(rows, {
        chunkSize: SEARCH_SCAN_YIELD,
        signal,
        yieldFn: yieldUI,
        onItem: collect,
        onChunk(_chunk, meta) {
          if (applying) return;
          setSearchRows(matched, meta.processed, !meta.done);
          renderVisibleRows();
        },
      });
      if (result.cancelled) {
        return;
      }
    } else {
      for (let i = 0; i < rows.length; i += 1) {
        if (seq !== batch.searchSeq || needle !== batch.searchNeedle) {
          return;
        }
        collect(rows[i]);
        if (i > 0 && i % SEARCH_SCAN_YIELD === 0) {
          if (!applying) { setSearchRows(matched, i, true); renderVisibleRows(); }
          await yieldUI();
        }
      }
    }
    if (seq !== batch.searchSeq || needle !== batch.searchNeedle) {
      return;
    }
    if (applying) {
      batch.filters = applying;
      batch.filterAppids = filterAppids;
      batch.pendingFilters = null;
      filterUI().renderFilterChips();
    }
    setSearchRows(matched, rows.length, false);
    resetVirtualScroll();
    renderVisibleRows();
  }

  function scheduleSearch(debounce = true) {
    clearSearchTimer();
    const seq = batch.searchSeq;
    if (!batch.pendingFilters && !searchActive()) {
      resetSearchState();
      renderVisibleRows();
      return;
    }
    if (!batch.pendingFilters) batch.searchRows = [];
    batch.viewRows = null;
    batch.searchScanned = 0;
    batch.searching = true;
    const start = () => runSearch(seq).catch((error) => {
      globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "schedule-search-failed", message: "客户端功能处理失败", level: "error", phase: "scheduleSearch" });
      if (seq === batch.searchSeq) {
        batch.searching = false;
        batch.pendingFilters = null;
        setMessage(error?.message || String(error), "result");
        renderVisibleRows();
      }
    });
    if (debounce) {
      batch.searchTimer = window.setTimeout(() => {
        const handle = batch.searchHandle;
        batch.searchHandle = null;
        batch.searchTimer = 0;
        handle?.dispose?.();
        start();
      }, SEARCH_DEBOUNCE_MS);
      batch.searchHandle = s.scope?.resource?.({
        key: "search-debounce",
        type: "timer",
        dispose() {
          if (batch.searchTimer) {
            window.clearTimeout(batch.searchTimer);
            batch.searchTimer = 0;
          }
          batch.searchHandle = null;
        },
      }) || null;
    } else {
      start();
    }
  }

  function setSearchQuery(value) {
    batch.searchComposing = false;
    batch.searchQuery = String(value || "");
    batch.searchNeedle = searchText(batch.searchQuery);
    batch.searchSeq += 1;
    resetVirtualScroll();
    if (!batch.pendingFilters && !searchActive()) {
      resetSearchState();
      renderVisibleRows();
      return;
    }
    scheduleSearch(true);
  }

  let transferUI=null;
  const transferBase=appid=>{const row=batch.rowMap.get(appid);return {native_sort_name:row.want,mnemonic:window.SteamBuff.libraryCustomNameMnemonic.mnemonicCodes(row.want).join(","),native_sort_initial:row.custom,native_sort_ready:true};};
  const sameTransfer=(left,right)=>left.native_sort_name===right.native_sort_name&&left.native_sort_initial===right.native_sort_initial;
  async function openTransfer(kind) {
    try {
      if(!window.SteamBuff.nameTransferUI)await loadLib("steam/shared/name-transfer-ui.js");
      const modal=batch.element;
      if(!transferUI||transferUI.root!==modal){
        transferUI?.stop();
        let layer=modal.querySelector("[data-lin-transfer]");if(!layer){layer=modal.ownerDocument.createElement("dialog");layer.className="st-lin-transfer-layer";layer.dataset.linTransfer="";layer.setAttribute("aria-labelledby","st-lin-transfer-title");modal.appendChild(layer);}
        const editor=window.SteamBuff.nameTransferUI.create({
          mode:"steam-sort",root:layer,esc:attr,i18n,setHtml:setTrustedTemplate,log,url:window.SteamBuff.path.url,virtual:VIRTUAL_LIST,
          locked:()=>batch.busy||batch.saving||batch.selecting||batch.bulk,
          beforeOpen:closeBatchMenu,getRows:()=>batch.rows,getRow:id=>batch.rowMap.get(id),hasSelected:()=>batch.selectedCount>0,getSelected:()=>new Set(batch.rows.filter(row=>row.checked).map(row=>row.appid)),official:row=>row?.official||"",
          capture(){const scope=s.scope,seq=batch.previewSeq;return()=>s.started&&s.scope===scope&&batch.previewSeq===seq;},
          getBase:transferBase,same:sameTransfer,emptyBase:()=>({native_sort_name:"",mnemonic:"",native_sort_initial:"",native_sort_ready:false}),
          captureSaved(rows){
            const names=new Map(rows.map(row=>[row.appid,row.custom]));
            return row=>{
              const name=names.get(row.appid);
              return {native_sort_name:name,mnemonic:window.SteamBuff.libraryCustomNameMnemonic.mnemonicCodes(name).join(",")};
            };
          },
          hasDrafts:hasDirtyRows,onState(io){batch.transfer=io;refreshSaveState();},onError(error){setMessage(error.message, "result");renderModal();},
          onApplied(message){batch.viewRows=null;refreshCounts();setMessage(message, "result");renderModal();},
          async commit(rows,valid,yieldUI){
            const prepared=[];
            for(let index=0;index<rows.length;index++){
              const row=rows[index];if(!valid()||!sameTransfer(transferBase(row.appid),row.before))throw new Error(i18n("steam.independentName.transfer.updated","目标游戏的内容已更新，请重新选择文件预览。"));
              prepared.push({row:batch.rowMap.get(row.appid),next:row.next.native_sort_name});if((index+1)%16===0)await yieldUI();
            }
            if(!valid()||rows.some(row=>!sameTransfer(transferBase(row.appid),row.before)))throw new Error(i18n("steam.independentName.transfer.updated","目标游戏的内容已更新，请重新选择文件预览。"));
            const ids=new Set(rows.map(row=>row.appid));
            for(const row of batch.rows){row.checked=ids.has(row.appid);}
            for(const item of prepared){const row=item.row;row.want=item.next;row.clearDraft=!item.next&&!!row.custom;row.manual=true;row.mnemonicTouched=true;row.state="";row.error="";refreshRowSearch(row);keepRowState(row);}
          },
        });
        transferUI={...editor,root:modal};
      }
      await transferUI.open(kind);
    } catch(error){log.error("name-transfer-open-failed","排序名称文件窗口打开失败",{error});setMessage(error.message, "result");renderModal();}
  }

  function updateRowWrite(row, apply, refreshCapacity = true) {
    const beforeSelected = !!row.checked;
    const before = canWrite(row);
    const beforeMnemonicEligible = mnemonicEligible(row);
    const beforeMnemonicPresent = mnemonicPresent(row);
    apply();
    const afterSelected = !!row.checked;
    const after = canWrite(row);
    const afterMnemonicEligible = mnemonicEligible(row);
    const afterMnemonicPresent = mnemonicPresent(row);
    if (beforeSelected !== afterSelected) {
      batch.selectedCount += afterSelected ? 1 : -1;
      if (batch.viewRows && batch.viewIds.has(row.appid)) batch.viewSelected += afterSelected ? 1 : -1;
    }
    if (before !== after) {
      batch.writeCount += after ? 1 : -1;
      refreshSkip();
    }
    if (beforeMnemonicEligible !== afterMnemonicEligible) {
      batch.mnemonicEligibleCount += afterMnemonicEligible ? 1 : -1;
      if (batch.viewRows && batch.viewIds.has(row.appid)) batch.viewEligible += afterMnemonicEligible ? 1 : -1;
    }
    if (beforeMnemonicPresent !== afterMnemonicPresent) {
      batch.mnemonicPresentCount += afterMnemonicPresent ? 1 : -1;
    }
    if (refreshCapacity) refreshStorageCapacitySoon();
  }

  function previewMessage() {
    return previewSummaryText() + syncingSummary();
  }

  function customLimitMeta(pending) {
    let current = batch.storageCapacity?.ok ? Number(batch.storageCapacity.count) || 0 : 0;
    if (!batch.storageCapacity?.ok) {
      for (const row of batch.localRows) {
        if (hasCustom(row)) {
          current += 1;
        }
      }
    }
    const count = Math.max(0, Number(pending) || 0);
    return {
      current,
      pending: count,
      projected: current + count,
      limit: STEAM_CUSTOM_LIMIT,
    };
  }

  async function confirmSteamLimit(pending) {
    const meta = customLimitMeta(pending);
    if (meta.projected <= meta.limit) {
      return true;
    }
    log.warn("library-custom-name-save-limit-warning", "库自定义名称保存可能超过 Steam 云端存储数量限制", meta);
    return oneConfirm(i18n(
      "steam.libraryCustomName.limitWarning",
      "当前自定义名称数量超过1万，无法存储到 Steam 云端，是否继续？当前已有 $current$ 项，本次待写入 $pending$ 项，合计 $projected$ 项。",
      meta,
    ), {
      title: i18n("steam.libraryCustomName.limitWarningTitle", "Steam 云端存储风险"),
      cancel: i18n("common.cancel", "取消"),
      confirm: i18n("steam.libraryCustomName.continueSave", "继续保存"),
    });
  }

  function openOneDialog() {
    css();
    let box = (s.oneElement || null);
    const opening = !box || box.hidden;
    if (opening) {
      s.oneRestoreFocus = dialogDocument().activeElement;
    }
    if (!box) {
      box = document.createElement("section");
      box.id = ONE;
      s.oneElement = box;
      box.addEventListener("click", onOneClick);
      bringDialogToFront(box);
    }
    bringDialogToFront(box);
    box.hidden = false;
    return box;
  }

  function oneBox(title, message, done) {
    const box = openOneDialog();
    setTrustedTemplate(box, `
      <div class="st-lcn-one-panel" role="dialog" aria-modal="true" aria-labelledby="st-lcn-one-title" tabindex="-1">
        <div class="st-lcn-one-head"><h3 id="st-lcn-one-title">${esc(title)}</h3></div>
        <div class="st-lcn-one-body"><div class="st-lcn-one-message">${esc(message)}</div></div>
        ${done ? `<div class="st-lcn-one-actions"><button class="st-lcn-btn primary" type="button" data-lcn-one="ok">${esc(i18n("common.confirm", "确认"))}</button></div>` : ""}
      </div>
    `, "library-custom-name-one-dialog-template");
    focusElement(box.querySelector("[data-lcn-one='ok']") || box.querySelector(".st-lcn-one-panel"));
  }

  function oneLoginRequired(message, title = i18n("steam.libraryCustomName.fetchFailed", "获取失败")) {
    const box = openOneDialog();
    setTrustedTemplate(box, `
      <div class="st-lcn-one-panel" role="dialog" aria-modal="true" aria-labelledby="st-lcn-one-title" tabindex="-1">
        <div class="st-lcn-one-head"><h3 id="st-lcn-one-title">${esc(title)}</h3></div>
        <div class="st-lcn-one-body"><div class="st-lcn-one-message">${esc(message)}</div></div>
        <div class="st-lcn-one-actions">
          <button class="st-lcn-btn" type="button" data-lcn-one="later">${esc(i18n("steam.libraryCustomName.loginLater", "稍后"))}</button>
          <button class="st-lcn-btn primary" type="button" data-lcn-one="login">${esc(i18n("steam.libraryCustomName.loginAction", "登录"))}</button>
        </div>
      </div>
    `, "library-custom-name-login-dialog-template");
    focusElement(box.querySelector("[data-lcn-one='later']"));
  }

  function oneConfirm(message, opt = {}) {
    const box = openOneDialog();
    const title = opt.title || i18n("steam.libraryCustomName.confirmOverwrite", "确认覆盖");
    const cancel = opt.cancel || i18n("common.cancel", "取消");
    const confirm = opt.confirm || i18n("common.continue", "继续");
    const note = text(opt.note);
    const noteClass = opt.dangerNote ? " danger" : "";
    return new Promise((resolve) => {
      if (s.oneResolve) {
        s.oneResolve(false);
      }
      s.oneResolve = resolve;
      setTrustedTemplate(box, `
        <div class="st-lcn-one-panel" role="dialog" aria-modal="true" aria-labelledby="st-lcn-one-title" tabindex="-1">
          <div class="st-lcn-one-head"><h3 id="st-lcn-one-title">${esc(title)}</h3></div>
          <div class="st-lcn-one-body"><div class="st-lcn-one-message">${esc(message)}${note ? `<div class="st-lcn-one-note${noteClass}">${esc(note)}</div>` : ""}</div></div>
          <div class="st-lcn-one-actions">
            <button class="st-lcn-btn" type="button" data-lcn-one="cancel">${esc(cancel)}</button>
            <button class="st-lcn-btn primary" type="button" data-lcn-one="confirm">${esc(confirm)}</button>
          </div>
        </div>
      `, "library-custom-name-confirm-dialog-template");
      focusElement(box.querySelector("[data-lcn-one='cancel']"));
    });
  }

  function closeOne() {
    const box = (s.oneElement || null);
    const wasOpen = !!box && !box.hidden;
    if (box) {
      box.hidden = true;
    }
    if (wasOpen) {
      const modal = visibleDialog(PROGRESS) || visibleDialog(MODAL);
      restoreDialogFocus(s.oneRestoreFocus, modal);
      s.oneRestoreFocus = null;
    }
  }

  function dismissOne() {
    const resolve = s.oneResolve;
    s.oneResolve = null;
    closeOne();
    resolve?.(false);
  }

  function oneFail(error, title = i18n("steam.libraryCustomName.fetchFailed", "获取失败"), diagnostics = {}) {
    globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "single-name-operation-failed", message: "单个游戏名称操作失败", ...diagnostics });
    const message = error?.message || String(error || "") || i18n("common.operationFailed", "操作失败");
    if (Number(error?.code) === 401) {
      oneLoginRequired(message, title);
      return;
    }
    oneBox(
      title,
      message,
      true,
    );
  }

  function onOneClick(event) {
    const action = event.target.closest?.("[data-lcn-one]")?.dataset?.lcnOne;
    if (!action) {
      return;
    }
    if (action === "later") {
      closeOne();
      return;
    }
    if (action === "login") {
      closeOne();
      openAccountCenter().catch((error) => {
        log.error(
          "library-custom-name-account-center-open-failed",
          "库自定义名称登录入口打开用户中心失败",
          { error },
        );
        oneFail(error);
      });
      return;
    }
    if (action === "confirm" || action === "cancel") {
      const resolve = s.oneResolve;
      s.oneResolve = null;
      closeOne();
      if (resolve) {
        resolve(action === "confirm");
      }
      return;
    }
    if (action === "ok") {
      closeOne();
      return;
    }
  }

  function progressLine() {
    const st = batch.stats;
    if (batch.saveAction === "clear") {
      return i18n("steam.libraryCustomName.clearProgressLine", "总计:$total$，已清空:$success$，跳过:$skipped$，失败:$failed$", st);
    }
    return i18n("steam.libraryCustomName.saveProgressLine", "总计:$total$，处理:$processed$，跳过:$skipped$，失败:$failed$", st);
  }

  function progressPct() {
    const total = Number(batch.stats.total) || 0;
    if (!total) {
      return 0;
    }
    const done = (Number(batch.stats.processed) || 0) + (Number(batch.stats.skipped) || 0);
    return Math.max(0, Math.min(100, Math.round(done * 100 / total)));
  }

  function progressHtml() {
    const pct = progressPct();
    const summary = batch.summary || !batch.saving;
    const clear = batch.saveAction === "clear";
    const title = summary
      ? (clear ? i18n("steam.libraryCustomName.clearResult", "清空结果") : i18n("steam.libraryCustomName.editResult", "修改结果"))
      : clear
          ? i18n("steam.libraryCustomName.clearProgress", "清空进度")
          : i18n("steam.libraryCustomName.saveProgress", "保存进度");
    const doneMessage = clear
      ? i18n("steam.libraryCustomName.clearDone", "清空完成")
      : i18n("steam.libraryCustomName.editDone", "修改完成");
    const paused = !!batch.paused;
    const action = paused ? "resume" : "pause";
    const cls = paused ? "success" : "danger";
    const text = batch.waitCmd
      ? `<span class="st-lcn-spinner" aria-hidden="true"></span>`
      : esc(paused ? i18n("common.continue", "继续") : i18n("common.pause", "暂停"));
    const disabled = batch.waitCmd ? " disabled" : "";
    const label = batch.waitCmd
      ? (paused ? i18n("steam.libraryCustomName.resuming", "继续中") : i18n("steam.libraryCustomName.pausing", "暂停中"))
      : (paused ? i18n("common.continue", "继续") : i18n("common.pause", "暂停"));
    const progressLabel = clear
      ? i18n("steam.libraryCustomName.clearProgress", "清空进度")
      : i18n("steam.libraryCustomName.saveProgress", "保存进度");
    return `
      <div class="st-lcn-progress-panel" role="dialog" aria-modal="true" aria-labelledby="st-lcn-progress-title">
        <div class="st-lcn-progress-head">
          <h3 id="st-lcn-progress-title">${esc(title)}</h3>
        </div>
        <div class="st-lcn-progress-body">
          <div class="st-lcn-progress-msg">${esc(summary ? (batch.messageKind !== "preview" && batch.message ? batch.message : doneMessage) : batch.message)}</div>
          <div class="st-lcn-progress-bar" role="progressbar" aria-label="${attr(progressLabel)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${attr(pct)}">
            <div class="st-lcn-progress-fill" data-lcn-progress-value="${attr(pct)}"></div>
          </div>
          <div class="st-lcn-progress-line">${esc(progressLine())}</div>
          <div class="st-lcn-progress-actions">
            ${summary
              ? `<button class="st-lcn-btn" type="button" data-lcn-progress="hide">${esc(i18n("common.confirm", "确定"))}</button>`
              : `
                <button class="st-lcn-btn" type="button" data-lcn-progress="cancel">${esc(i18n("common.close", "关闭"))}</button>
                <button class="st-lcn-btn ${cls}" type="button" data-lcn-progress="${attr(action)}" aria-label="${attr(label)}" title="${attr(label)}"${disabled}>${text}</button>
              `}
          </div>
        </div>
      </div>
    `;
  }

  function currentName(row) {
    return text(row?.custom) || text(row?.official);
  }

  function selectedCountText() {
    return i18n("steam.libraryCustomName.selectedCount", "已选 $count$ 项", {
      count: batch.selectedCount,
    });
  }

  function virtualSpacerHtml(position, height) {
    if (height <= 0) {
      return "";
    }
    return `
      <tr class="st-lcn-virtual-spacer" data-lcn-virtual-spacer="${attr(position)}" data-lcn-virtual-size="${attr(height)}" aria-hidden="true">
        <td colspan="${batch.tablePrefs.order.length + 1}"></td>
      </tr>
    `;
  }

  function columnTitle(id) {
    if (id === "appid") return "AppID";
    const keys = { official: "steamOriginalName", current: "currentName", sort: "customSortName", prefix: "sortPrefix" };
    const shared = { custom: "colCustom", mnemonic: "colMnemonic", pinyin: "colPinyin" };
    const column = (shared[id] || id === "prefix" ? TABLE.simple : TABLE.advanced).columns.find(item => item.id === id);
    return i18n(shared[id] ? `steam.independentName.${shared[id]}` : `steam.libraryCustomName.${keys[id]}`, column.title);
  }

  // 仅解析需要展示、筛选或排序的行。批量生成、导入和高级模式均直接更新 want
  function splitFields(row) {
    if (row.split?.raw !== row.want) {
      row.split = { raw: row.want, fields: window.SteamBuff.libraryCustomNameMnemonic.sortFields(row.want) };
    }
    return row.split.fields;
  }

  function columnValue(row, id) {
    if (id === "appid") return row.appid;
    if (id === "official") return row.official;
    if (id === "current") return currentName(row);
    if (id === "sort") return row.want;
    return splitFields(row)[id === "custom" ? "custom_name" : id];
  }

  function tableHeaders() {
    const view = activeRows();
    const selected = view.length && batch.viewSelected === view.length;
    const disabled = !batch.tableReady || batch.busy || batch.saving || batch.selecting;
    batch.headerLocked = disabled;
    return `<th scope="col"><input type="checkbox" data-lcn-select-all aria-label="${attr(i18n("common.selectAll", "全选"))}" ${selected ? "checked" : ""} ${batch.busy || batch.saving || batch.selecting ? "disabled" : ""}></th>` + batch.tablePrefs.order.map(id => {
      const title = columnTitle(id);
      const sort = batch.tablePrefs.sort;
      const direction = sort?.id === id ? ` aria-sort="${sort.direction === "asc" ? "ascending" : "descending"}"` : "";
      const label = i18n("steam.independentName.table.sortCycle", "$name$：点击循环升序、降序、不排序", { name: title });
      return `<th scope="col" data-lin-col="${id}"${direction}><div class="st-lin-column-header"><button type="button" ${disabled ? "disabled" : ""} data-lin-col-sort="${id}" title="${attr(i18n("steam.independentName.table.headerHint", "点击排序；拖动更换列位置；Alt + 左右键移动列"))}"><span>${esc(title)}</span></button><span data-lin-sort-mark><button type="button" ${disabled ? "disabled" : ""} data-lin-sort-toggle="${id}" aria-label="${attr(label)}" title="${attr(label)}"><svg viewBox="224 0 576 1024" aria-hidden="true" focusable="false"><path data-lin-sort-indicator="asc" fill="currentColor" d="${window.STNameTable.icons.sort.asc}"></path><path data-lin-sort-indicator="desc" fill="currentColor" d="${window.STNameTable.icons.sort.desc}"></path></svg></button></span></div><span data-lin-col-resize="${id}" tabindex="${disabled ? -1 : 0}" aria-disabled="${disabled}" role="separator" aria-orientation="vertical" aria-label="${attr(i18n("steam.independentName.table.resizeColumn", "调整 $name$ 列宽", { name: title }))}"></span></th>`;
    }).join("");
  }

  function fieldError(id) {
    if (id === "mnemonic") return i18n("nameImport.mnemonics", "助记符只能包含英文字母、数字，多个助记符用逗号分隔");
    if (id === "pinyin") return i18n("steam.libraryCustomName.invalidPinyin", "请直接填写拼音全拼，不要包含方括号。");
    return i18n("steam.libraryCustomName.invalidPrefix", "请输入排序前缀，例如 01。");
  }

  function rowError(row) {
    if (!row.invalid) return row.error;
    const field = Object.keys(row.invalid)[0];
    return i18n("steam.libraryCustomName.simpleMode", "简单模式") + " · " + fieldError(field);
  }

  // 候选读音只在虚拟表格的可见行解析，列排序和筛选只读取原有的标签
  function rowReading(row) {
    const fields = splitFields(row);
    if (!row.split.reading) {
      const core = window.SteamBuff.libraryCustomNameMnemonic;
      const base = core.sortReadingBase(fields);
      try {
        row.split.reading = core.readings(base.name, base);
      } catch (error) {
        log.error("steam-name-readings-failed", "解析排序名称读音失败", { error, appid: row.appid });
        row.split.reading = { error: i18n("steam.independentName.readingFailed", "读音候选加载失败，请重新打开名称设置") };
      }
    }
    return row.split.reading;
  }

  // 简单与高级视图都以 Steam 上一次确认的完整排序名称为基准，校验失败的输入另行保留
  function rowState(row) {
    const fields = {};
    const changed = text(row.want) !== row.custom;
    const failed = row.state === "failed";
    if (row.invalid) fields.sort = "error";
    else if (changed) fields.sort = "dirty";
    if (batch.mode === "simple") {
      if (changed) {
        const base = window.SteamBuff.libraryCustomNameMnemonic.sortFields(row.custom);
        for (const id of ["custom", "mnemonic", "pinyin", "prefix"]) {
          if (columnValue(row, id) !== base[id === "custom" ? "custom_name" : id]) fields[id] = "dirty";
        }
      }
      for (const id of Object.keys(row.invalid || {})) fields[id] = "error";
    }
    // Steam 写入没有素材君云端回执。普通草稿仅用边框提示，查询无结果不覆盖后续编辑或保存
    const missing = row.syncStatus === "none" && !changed && !row.custom && row.state !== "success";
    let tone = "";
    if (failed) tone = "error";
    else if (row.invalid || row.conflict || row.state === "skipped" || missing) tone = "warning";
    return { tone, fields };
  }

  function describeRow(appid) {
    const row = batch.rowMap.get(appid);
    const details = Object.keys(row.invalid || {}).map(fieldError);
    if (row.conflict) details.push(i18n("steam.nativeSortName.conflict", "Steam 排序名称已在其他位置修改，请重新读取后再保存。"));
    details.push(row.error);
    if (row.syncStatus === "none") details.push(i18n("steam.independentName.noReference", "未找到社区名称"));
    const local = row.state === "failed" ? i18n("steam.nameBatch.saveFailed", "保存失败")
      : row.state === "skipped" ? i18n("steam.nameBatch.skipped", "已跳过")
      : row.invalid || text(row.want) !== row.custom ? i18n("steam.nameBatch.unsaved", "未保存")
      : row.custom || row.state === "success" ? i18n("steam.nameBatch.steamSaved", "已写入 Steam") : "—";
    const sort = row.invalid || row.conflict || row.state === "failed" ? i18n("steam.nameBatch.abnormal", "异常")
      : i18n("steam.nameBatch.normal", "正常");
    return { local, sort, details };
  }

  function simpleCell(row, id, disabled, status) {
    const invalid = row.invalid?.[id] !== undefined;
    const value = row.invalid?.[id] ?? columnValue(row, id);
    const title = invalid ? fieldError(id) : value;
    const label = id === "mnemonic" ? i18n("steam.libraryCustomName.regenerate", "重新生成") : i18n("steam.independentName.readingPreview", "拼音预览");
    let control = "";
    if (id === "mnemonic" || id === "pinyin") {
      const reading = rowReading(row);
      const regenerate = id === "mnemonic";
      const hidden = !regenerate && !reading.error && !reading.groups.length;
      const icon = regenerate ? "M20 11a8 8 0 1 0-2.3 6.6M20 4v7h-7" : "M6 9l6 6 6-6";
      control = `<button type="button" class="st-lcn-cell-action" data-lcn-${regenerate ? "regenerate" : "readings"}="${row.appid}" aria-label="${attr(label)} ${row.appid}" title="${attr(reading.error || label)}" ${hidden ? "hidden" : ""} ${regenerate && !reading.error && !reading.mnemonic ? "disabled" : disabled}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon}"></path></svg></button>`;
    }
    return `<td data-lin-col="${id}" data-name-change="${status.fields[id] || ""}"><div class="st-lcn-field"><input class="st-lcn-input" data-lcn-cell="${row.appid}-${id}" data-lcn-field="${id}" aria-label="${row.appid} ${attr(columnTitle(id))}" title="${attr(title)}" aria-invalid="${invalid}" value="${attr(value)}" ${disabled}>${control}</div></td>`;
  }

  function virtualRowHtml(row) {
    const status = rowState(row);
    const disabled = batchLocked() ? "disabled" : "";
    const cells = {
      appid: `<td data-lin-col="appid"><span>${row.appid}</span></td>`,
      official: `<td data-lin-col="official" class="st-lcn-name-cell"><div class="st-name-original"><span class="st-lcn-cell-text" title="${attr(row.official)}">${esc(row.official)}</span>${rowStatus.icon(row.appid, status.tone)}</div></td>`,
      current: `<td data-lin-col="current" class="st-lcn-name-cell" data-lcn-current-name title="${attr(currentName(row))}"><span class="st-lcn-cell-text">${esc(currentName(row))}</span></td>`,
      sort: `<td data-lin-col="sort" data-name-change="${status.fields.sort || ""}"><input class="st-lcn-input" data-lcn-name="${row.appid}" aria-label="${row.appid} ${attr(columnTitle("sort"))}" value="${attr(row.want)}" ${disabled}></td>`,
    };
    return `<tr data-appid="${row.appid}" class="st-lcn-data-row"><td><input type="checkbox" data-lcn-check="${row.appid}" aria-label="${attr(i18n("common.select", "选择"))} ${row.appid}" ${row.checked ? "checked" : ""} ${disabled}></td>${batch.tablePrefs.order.map(id => cells[id] ?? simpleCell(row, id, disabled, status)).join("")}</tr>`;
  }

  function virtualRowsHtml(rows, range) {
    return `${virtualSpacerHtml("before", range.before)}${visibleRows(rows, range).map(virtualRowHtml).join("")}${virtualSpacerHtml("after", range.after)}`;
  }

  function rowsHtml() {
    const rows = activeRows();
    const range = virtualRange(rows);
    const empty = batch.loadingLocal ? i18n("steam.libraryCustomName.localListLoading", "正在加载本地库列表...") : batch.localRows.length ? i18n("steam.libraryCustomName.noMatches", "没有匹配的游戏") : i18n("steam.libraryCustomName.localListEmpty", "暂无本地列表数据");
    return `<div class="st-lin-cols"><table>${window.SteamBuff.nameBatch.colgroupHtml(batch.tablePrefs.order)}<thead><tr data-lin-header>${tableHeaders()}</tr></thead></table></div><div class="st-lcn-table-wrap" data-lin-scroll tabindex="0" role="region" aria-label="${attr(i18n("steam.libraryCustomName.batchTitle", "Steam Buff · 批量设置自定义排序名称"))}"><table aria-rowcount="${rows.length}">${window.SteamBuff.nameBatch.colgroupHtml(batch.tablePrefs.order)}<tbody data-lcn-virtual-body>${virtualRowsHtml(rows, range)}</tbody></table>${!rows.length ? `<div class="st-lcn-empty">${esc(empty)}</div>` : ""}</div>`;
  }

  function editTitle(kind) {
    if (kind === "custom") return i18n("steam.libraryCustomName.editCustom", "修改自定义名称");
    if (kind === "prefix") return i18n("steam.libraryCustomName.editPrefix", "修改显示排序");
    if (kind === "mnemonic") return bulkText("mnemonic", "添加助记符");
    if (kind === "pinyin") return bulkText("pinyin", "添加拼音全拼");
    return i18n("steam.libraryCustomName.editSortNames", "修改自定义排序名称");
  }

  function batchActionsHtml() {
    const locked=batchLocked();activeRows();
    const selected=batch.viewSelected>0, mnemonicCount=batch.mnemonicEligibleCount;
    const action=(key,label,disabled=locked)=>'<button class="st-lcn-btn st-lin-btn" type="button" data-lcn-action="'+key+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
    const bulk=(key,fallback)=>bulkText(key,fallback);
    const simple = batch.mode === "simple";
    const fields = simple ? ["custom", "prefix"] : ["sort"];
    const add = fields.map(id => action("edit-" + id, editTitle(id), locked || !selected)).join("")
      + action("add-mnemonic", editTitle("mnemonic"), locked || !batch.viewEligible)
      + (simple ? action("add-pinyin", editTitle("pinyin"), locked || !batch.viewEligible) : "");
    return window.SteamBuff.nameBatch.actionGroupsHtml([
      ['add',add],
      ['generate',Object.entries(window.SteamBuff.nameBatch.nameSources(i18n)).map(([key, label]) => {
        if (key === "reference") return action("query", label, locked || !canQueryCloud());
        return action(key === "ai" ? "ai-generate" : key + "-translate", label, locked || batch.searching || !selected);
      }).join("")+action('mnemonic',bulk('generate-mnemonic','生成助记符'),locked||!mnemonicCount)
        +action('pinyin',bulk('generate-pinyin','生成拼音全拼'),locked||!mnemonicCount)],
      ['clear',action('clear-selected',i18n('steam.libraryCustomName.clearAllParts','清空'),locked||!batch.selectedCount)+action('clear-name',i18n('steam.libraryCustomName.clearOnlyName','只清名称'),locked||!batch.selectedCount)+action('clear-mnemonic',i18n('steam.libraryCustomName.clearOnlyMnemonic','只清助记符'),locked||!batch.mnemonicPresentCount)
        +action('clear-pinyin',bulk('clear-pinyin','清空拼音全拼'),locked||!mnemonicCount)
        +(simple ? action('clear-prefix',i18n('steam.libraryCustomName.clearPrefix','清空显示排序'),locked||!batch.selectedCount) : '')],
      ['selection',[['all','common.selectAll','全选'],['invert','common.invertSelection','反选'],['none','common.clearSelection','取消全选']].map(([value,key,label])=>'<button class="st-lcn-btn st-lin-btn" type="button" data-lcn-select="'+value+'" '+(locked?'disabled':'')+'>'+esc(i18n(key,label))+'</button>').join('')],
      ['other',action('import',i18n('common.import','导入'),locked||!batch.localRows.length)+action('export',i18n('common.export','导出'),locked||!batch.localRows.length)]
    ],esc,i18n);
  }

  function modalHtml() {
    const locked = batchLocked();
    const resetLabel = i18n("steam.independentName.table.reset", "恢复默认表格"), closeLabel = i18n("common.close", "关闭");
    const reset = '<svg viewBox="0 0 1024 1024" fill="currentColor" aria-hidden="true" focusable="false">' + window.STNameTable.icons.reset.map(path => '<path d="' + path + '"></path>').join('') + '</svg>';
    const views = [["simple", i18n("steam.libraryCustomName.simpleMode", "简单模式")], ["advanced", i18n("steam.libraryCustomName.advancedMode", "高级模式")]]
      .map(([mode, title]) => `<button type="button" data-lcn-view="${mode}" aria-pressed="${mode === batch.mode}" ${!batch.tableReady || locked ? "disabled" : ""}>${esc(title)}</button>`).join("");
    const toolbar = window.SteamBuff.nameBatch.toolbarHtml({ esc:attr,i18n,saveAttr:'data-lcn-action="save"',saveDisabled:locked || !batch.writeCount,
      selectedAttr:'data-lcn-selected-count',selectedText:selectedCountText(),actionsAttr:'data-lcn-action="menu" data-lin-actions-toggle',
      menuId:MODAL+'Actions',menuAttr:'data-lcn-menu data-lin-actions-menu',menuHtml:batchActionsHtml(),locked,
      searchAttr:'data-lcn-search',searchValue:batch.searchQuery,searchLabel:i18n("steam.libraryCustomName.searchPlaceholder","搜索名称 / AppID / 排序名称"),
      searchDisabled:batch.saving || batch.loadingLocal || !batch.localRows.length,fileAttr:'data-lcn-import-file' });
    return `<div class="st-lcn-panel st-lin-dialog" role="dialog" aria-labelledby="st-lcn-modal-title">
      <header class="st-lcn-head"><h2 id="st-lcn-modal-title">${esc(i18n("steam.libraryCustomName.batchTitle", "Steam Buff · 批量设置自定义排序名称"))}</h2><div class="st-lcn-window-actions"><div class="st-lcn-views">${views}</div><button class="st-lcn-close" type="button" data-lcn-table-reset aria-label="${attr(resetLabel)}" title="${attr(resetLabel)}" ${batch.tableLoading || !window.SteamBuff.nameTable ? "disabled" : ""}>${reset}</button><button class="st-lcn-close" type="button" data-lcn-close aria-label="${attr(closeLabel)}" title="${attr(closeLabel)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M2.5 2.5l19 19M21.5 2.5l-19 19"></path></svg></button></div></header>
      <div class="st-lcn-body"><div class="st-lin-top">${filterUI().shellHtml()}<div class="st-lcn-msg st-lin-msg st-lin-filter-stats" role="status">${messageHtml()}</div>${toolbar}<p class="st-lcn-table-notice" data-lcn-table-notice role="status" ${batch.tableMessage ? "" : "hidden"}>${esc(batch.tableMessage)}</p></div>${rowsHtml()}</div></div>`;
  }

  function tableNotice(message) {
    batch.tableMessage = message;
    const node = batch.element?.querySelector("[data-lcn-table-notice]");
    if (node) { node.textContent = message; node.hidden = !message; }
  }

  function saveTablePrefs() {
    const { dialogWidth, dialogHeight } = batch.tablePrefs;
    batch.prefsQueued = TABLE.parse({ ...batch.layouts.advanced, mode: batch.mode, simple: batch.layouts.simple, dialogWidth, dialogHeight });
    if (batch.prefsSaving) return;
    batch.prefsSaving = (async () => {
      while (batch.prefsQueued) {
        const value = batch.prefsQueued;
        batch.prefsQueued = null;
        const operationId = `steam-name-table-${rid()}`;
        try {
          await contentReq("table-settings-save", { value, operationId });
          tableNotice("");
          log.info("steam-name-table-saved", "Steam 名称表格展示配置已保存至本地", { operationId, mode: value.mode, columns: value.mode === "simple" ? value.simple.order.length : value.order.length });
        } catch (error) {
          if (!s.started || s.stopping) { batch.prefsQueued = null; return; }
          const detail = error.message;
          tableNotice(i18n("steam.independentName.table.saveFailed", "表格设置未能保存：$error$", { error: detail }));
          log.error("steam-name-table-save-failed", "Steam 名称表格展示配置保存失败", { error, operationId });
        }
      }
    })().finally(() => { batch.prefsSaving = null; });
  }

  async function resizeBatchWindow() {
    const windowSeq = batch.windowSeq, host = batch.host;
    try {
      await host.resize(batch.tablePrefs.dialogWidth, batch.tablePrefs.dialogHeight);
    } catch (error) {
      if (windowSeq !== batch.windowSeq || host !== batch.host) return;
      log.error("steam-name-window-resize-failed", "调整 Steam 批量窗口大小失败", { error });
      tableNotice(i18n("steam.libraryCustomName.windowResizeFailed", "调整窗口大小失败，请重试。"));
    }
  }

  function attachTable(modal) {
    batch.tableControl?.stop();
    batch.tableControl = null;
    if (!batch.tableReady || !batch.host?.ready()) return;
    batch.tableControl = window.SteamBuff.nameTable.create({
      root: modal, model: TABLE[batch.mode], prefs: batch.tablePrefs,
      enabled: () => !batch.busy && !batch.saving && !batch.selecting && !batch.bulk,
      onChange(value) { batch.tablePrefs = value; saveTablePrefs(); },
      onSort(id) {
        batch.tablePrefs.sort = window.STNameTable.nextSort(batch.tablePrefs.sort, id);
        batch.viewRows = null;
        resetVirtualScroll(); renderModal(); saveTablePrefs();
      },
      reportError(error) {
        tableNotice(error.message);
        log.error("steam-name-table-gesture-failed", "Steam 名称表格交互失败", { error });
      },
    });
  }

  function closeBatchMenu() { batch.filterView?.closeFilterPicker(false); }

  function toggleBatchMenu(button) {
    filterUI().toggleFilterPicker(button, batch.element.querySelector("[data-lcn-menu]"), "button:not(:disabled)");
  }

  function bulkText(key, fallback, params) {
    return i18n(`steam.independentName.bulk.${key}`, fallback, params);
  }

  function closeBulkEditor(force = false) {
    const bulk = batch.bulk;
    if (!bulk || (bulk.applying && !force)) return;
    batch.bulk = null; bulk.revision++; bulk.dialog.ownerDocument.defaultView.clearTimeout(bulk.timer);
    if (bulk.dialog.open) bulk.dialog.close();
    bulk.dialog.remove();
    if (batch.host?.ready()) focusElement(batch.element.querySelector('[data-lcn-action="menu"]'));
  }

  function bulkParameters() {
    const bulk = batch.bulk;
    const params = bulk.params[bulk.tab];
    const labels = { find: ["find", "查找关键词"], value: [bulk.tab === "replace" ? "replacement" : "value", bulk.tab === "replace" ? "替换为" : "新增内容"], start: ["start", "起始序号"], prefix: ["prefix", "前缀"], suffix: ["suffix", "后缀"] };
    const field = key => `<label><span>${esc(bulk.valueOnly ? columnTitle(bulk.kind) : bulkText(...labels[key]))}</span><input data-lcn-bulk-param="${key}" ${key === "start" ? (bulk.kind === "prefix" ? 'type="text" inputmode="numeric"' : 'type="number" min="1" step="1"') : 'type="text"'} value="${attr(params[key])}"></label>`;
    const select = (key, options) => `<label><span>${esc(bulkText(key === "position" ? "position" : key === "insertType" ? "insertType" : "type", key === "position" ? "新增位置" : key === "insertType" ? "新增类型" : "序号类型"))}</span><select data-lcn-bulk-param="${key}">${options.map(([value, label]) => `<option value="${value}" ${params[key] === value ? "selected" : ""}>${esc(bulkText(value, label))}</option>`).join("")}</select></label>`;
    const numbering = () => select("type", [["number", "数字"], ["chinese", "中文数字"], ["lower", "英文小写"], ["upper", "英文大写"]]) + field("start") + field("prefix") + field("suffix");
    const html = bulk.valueOnly ? field("value") : bulk.tab === "replace" ? field("find") + field("value") : bulk.tab === "sequence" ? numbering() : bulk.tab === "insert" ? select("insertType", [["text", "文本"], ["sequence", "序号格式"]]) + select("position", [["before", "名称前"], ["after", "名称后"]]) + (params.insertType === "text" ? field("value") : numbering()) : "";
    setTrustedTemplate(bulk.dialog.querySelector("[data-lcn-bulk-params]"), html, "steam-sort-bulk-params");
    for (const tab of bulk.dialog.querySelectorAll("[data-lcn-bulk-tab]")) {
      const selected = tab.dataset.lcnBulkTab === bulk.tab;
      tab.setAttribute("aria-selected", String(selected)); tab.tabIndex = selected ? 0 : -1;
    }
    if (!bulk.valueOnly) bulk.dialog.querySelector("[data-lcn-bulk-panel]").setAttribute("aria-labelledby", `${MODAL}BulkTab-${bulk.tab}`);
  }

  function openBulkEditor(kind) {
    if (batch.busy || batch.saving || batch.selecting || batch.bulk || !window.STNameEdit) return;
    const valueOnly = kind === "mnemonic" || kind === "pinyin";
    const simple = batch.mode === "simple";
    const rows = activeRows().filter(row => row.checked && (!valueOnly || text(row.want)));
    if (!rows.length) return;
    closeBatchMenu();
    const doc = batch.element.ownerDocument, dialog = doc.createElement("dialog");
    dialog.className = "st-lcn-bulk";
    dialog.setAttribute("aria-labelledby", `${MODAL}BulkTitle`);
    const bulk = {
      dialog, kind, simple, valueOnly, tab: valueOnly ? "value" : kind === "prefix" ? "sequence" : "replace", useOriginal: false, manual: new Map(), preview: [], revision: 0, running: false, timer: 0,
      rows: rows.map(row => ({ row, before: row.want, previous: simple ? columnValue(row, kind) : row.want, appid: row.appid, official: row.official })),
      params: { replace: { find: "", value: "" }, sequence: { type: "number", start: kind === "prefix" ? "001" : "1", prefix: "", suffix: "" }, insert: { insertType: "text", position: "before", value: "", type: "number", start: "1", prefix: "", suffix: "" }, manual: {}, value: { value: "" } },
      virtual: VIRTUAL_LIST.createVirtualWindow({ rowHeight: 80, viewportHeight: 320, overscan: 4 }),
    };
    batch.bulk = bulk;
    const tabs = valueOnly ? [] : [["replace", "查找替换"], ["sequence", "序号格式"], ["insert", "新增内容"], ["manual", "手动编辑"]];
    setTrustedTemplate(dialog, `<header><h3 id="${MODAL}BulkTitle">${esc(editTitle(kind))}</h3><button type="button" class="st-lcn-btn" data-lcn-bulk-cancel>${esc(i18n("common.close", "关闭"))}</button></header><div role="tablist" class="st-lcn-bulk-tabs" ${valueOnly ? "hidden" : ""}>${tabs.map(([id, title]) => `<button type="button" class="st-lcn-btn" role="tab" id="${MODAL}BulkTab-${id}" aria-controls="${MODAL}BulkPanel" data-lcn-bulk-tab="${id}">${esc(bulkText(id, title))}</button>`).join("")}</div><section id="${MODAL}BulkPanel" data-lcn-bulk-panel ${valueOnly ? "" : 'role="tabpanel"'}><div class="st-lcn-bulk-params" data-lcn-bulk-params></div><label class="st-lcn-bulk-original" ${valueOnly || kind === "prefix" ? "hidden" : ""}><input type="checkbox" data-lcn-bulk-original>${esc(simple ? bulkText("original", "自定义名称为空时使用原名称") : i18n("steam.libraryCustomName.sortUseOriginal", "待写入排序名称为空时使用 Steam 原名称"))}</label><div class="st-lcn-bulk-columns"><span>AppID · ${esc(columnTitle("official"))}</span><span>${esc(bulkText("old", "修改前"))}</span><span>${esc(bulkText("next", "修改后"))}</span></div><div class="st-lcn-bulk-scroll" data-lcn-bulk-scroll><div data-lcn-bulk-rows></div></div></section><p role="status" data-lcn-bulk-status></p><footer><button type="button" class="st-lcn-btn" data-lcn-bulk-cancel>${esc(i18n("common.cancel", "取消"))}</button><button type="button" class="st-lcn-btn primary" data-lcn-bulk-apply disabled>${esc(bulkText("apply", "应用修改"))}</button></footer>`, "steam-sort-bulk-editor");
    batch.element.appendChild(dialog);
    dialog.addEventListener("cancel", event => { event.preventDefault(); closeBulkEditor(); });
    dialog.addEventListener("click", onBulkClick);
    dialog.addEventListener("input", onBulkInput); dialog.addEventListener("change", onBulkInput);
    dialog.addEventListener("compositionstart", () => { bulk.composing = true; bulk.revision++; bulk.dialog.ownerDocument.defaultView.clearTimeout(bulk.timer); bulk.dialog.querySelector("[data-lcn-bulk-apply]").disabled = true; });
    dialog.addEventListener("compositionend", event => { bulk.composing = false; onBulkInput(event); });
    dialog.addEventListener("keydown", event => {
      const tab = event.target.closest("[data-lcn-bulk-tab]");
      if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const index = tabs.findIndex(([id]) => id === bulk.tab);
      const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      bulk.tab = tabs[next][0]; bulkParameters(); scheduleBulkPreview();
      dialog.querySelector(`[data-lcn-bulk-tab="${bulk.tab}"]`).focus();
    });
    dialog.querySelector("[data-lcn-bulk-scroll]").addEventListener("scroll", () => { if (!bulk.composing) renderBulkRows(bulk); }, { passive: true });
    bulkParameters(); dialog.showModal(); scheduleBulkPreview();
  }

  function renderBulkRows(bulk) {
    if (batch.bulk !== bulk) return;
    const scroll = bulk.dialog.querySelector("[data-lcn-bulk-scroll]");
    bulk.virtual.update({ scrollTop: scroll.scrollTop, viewportHeight: scroll.clientHeight || 320 });
    const range = bulk.virtual.range(bulk.preview.length);
    const active = bulk.dialog.ownerDocument.activeElement;
    const key = active?.dataset.lcnBulkManual;
    const selection = key ? [active.selectionStart, active.selectionEnd] : null;
    setTrustedTemplate(bulk.dialog.querySelector("[data-lcn-bulk-rows]"), `<div style="height:${range.before}px"></div>${bulk.preview.slice(range.start, range.end).map(item => `<div class="st-lcn-bulk-row" ${item.changed ? 'data-changed="true"' : ""}><span><b>${item.appid}</b><small title="${attr(item.official)}">${esc(item.official)}</small></span><span title="${attr(item.previous)}">${esc(item.previous || bulkText("unset", "未设置"))}</span><span>${bulk.tab === "manual" ? `<input data-lcn-bulk-manual="${item.appid}" value="${attr(bulk.manual.has(item.appid) ? bulk.manual.get(item.appid) : item.source)}" aria-label="${item.appid} ${attr(bulkText("next", "修改后"))}">` : `<span title="${attr(item.display)}">${esc(item.display || bulkText("unset", "未设置"))}</span>`}<small class="st-lcn-row-error">${esc(item.error)}</small></span></div>`).join("")}<div style="height:${range.after}px"></div>`, "steam-sort-bulk-preview");
    if (key) {
      const next = bulk.dialog.querySelector(`[data-lcn-bulk-manual="${key}"]`);
      if (next) { next.focus({ preventScroll: true }); next.setSelectionRange(...selection); }
    }
  }

  function scheduleBulkPreview() {
    const bulk = batch.bulk;
    if (!bulk) return;
    bulk.dialog.ownerDocument.defaultView.clearTimeout(bulk.timer); const revision = ++bulk.revision;
    bulk.running = true; bulk.dialog.querySelector("[data-lcn-bulk-apply]").disabled = true;
    bulk.dialog.querySelector("[data-lcn-bulk-status]").textContent = bulkText("calculating", "正在计算预览…");
    bulk.timer = bulk.dialog.ownerDocument.defaultView.setTimeout(() => { void previewBulk(bulk, revision); }, 180);
  }

  function bulkChange(bulk, row, index, numbered) {
    let params = bulk.params[bulk.tab];
    const source = row.previous || (bulk.useOriginal ? row.official : "");
    const core = window.SteamBuff.libraryCustomNameMnemonic;
    let next = row.before, display = row.previous, error = "";
    if (bulk.valueOnly && !bulk.simple) {
      if (params.value.trim()) display = next = core.setMnemonic(source, params.value);
    } else {
      // 数字排序沿用输入位数，跨过 009、099 等边界时按当前序号补零
      if (numbered && bulk.kind === "prefix" && params.type === "number") {
        const digits = String(Number(params.start) + index).length;
        params = { ...params, prefix: params.prefix + "0".repeat(Math.max(0, params.start.length - digits)) };
      }
      const value = bulk.valueOnly ? params.value.trim() || undefined
        : window.STNameEdit.transform({ source, tab: bulk.tab, params, index, manual: bulk.manual.get(row.appid) });
      if (value !== undefined && text(value) !== row.previous) {
        display = text(value);
        if (!display) error = i18n("steam.libraryCustomName.sortClearUseAction", "清空名称请使用“清空”或“只清名称”操作。");
        else if (!bulk.simple) next = display;
        else {
          const editor = core.sortDraft(row.before);
          // 自动首码可能与旧的附加码相同，添加时只检查新码，不合并原有标签
          if (bulk.kind === "mnemonic" && source) display = source.split(",").includes(display) ? source : source + "," + display;
          if (!setField(editor, bulk.kind, display)) error = fieldError(bulk.kind);
          else {
            next = editor.value;
            display = editor.fields[bulk.kind === "custom" ? "custom_name" : bulk.kind];
          }
        }
      }
    }
    return { ...row, source, display, next, changed: next !== row.before, error };
  }

  async function previewBulk(bulk, revision) {
    try {
      const params = bulk.params[bulk.tab];
      if (bulk.kind === "mnemonic" && params.value.trim() && !/^[A-Za-z0-9]+$/.test(params.value.trim())) throw new RangeError(i18n("steam.libraryCustomName.invalidMnemonic", "助记符只能包含英文字母和数字。"));
      const numbered = bulk.tab === "sequence" || (bulk.tab === "insert" && params.insertType === "sequence");
      if (numbered && ((bulk.kind === "prefix" && !/^\d+$/.test(params.start)) || !Number.isSafeInteger(Number(params.start)) || Number(params.start) < 1 || !Number.isSafeInteger(Number(params.start) + bulk.rows.length - 1))) throw new RangeError(bulkText("invalidSequence", "起始序号必须是正整数，且整个序号范围不能超出精确整数范围。"));
      const preview = []; let changed = 0, invalid = 0;
      for (let index = 0; index < bulk.rows.length; index++) {
        if (batch.bulk !== bulk || revision !== bulk.revision || bulk.composing) return;
        const item = bulkChange(bulk, bulk.rows[index], index, numbered);
        preview.push(item);
        if (item.changed) changed++;
        if (item.error) invalid++;
        if (index && index % SELECTION_SCAN_YIELD === 0) await yieldUI();
      }
      if (batch.bulk !== bulk || revision !== bulk.revision) return;
      bulk.preview = preview; bulk.running = false;
      bulk.dialog.querySelector("[data-lcn-bulk-status]").textContent = bulkText("summary", "已选 $total$ 款 · 修改 $changed$ 款 · 无变化 $unchanged$ 款 · 无效 $invalid$ 款", { total: preview.length, changed, unchanged: preview.length - changed, invalid });
      bulk.dialog.querySelector("[data-lcn-bulk-apply]").disabled = !changed || invalid > 0;
      renderBulkRows(bulk);
    } catch (error) {
      if (batch.bulk !== bulk || revision !== bulk.revision) return;
      bulk.running = false; bulk.dialog.querySelector("[data-lcn-bulk-status]").textContent = error.message;
      if (!(error instanceof RangeError)) log.error("steam-sort-bulk-preview-failed", "预览排序名称批量修改失败", { error });
    }
  }

  function onBulkInput(event) {
    const bulk = batch.bulk;
    if (!bulk || bulk.composing || event.isComposing) return;
    const field = event.target;
    if (field.matches("[data-lcn-bulk-param]")) {
      if (bulk.params[bulk.tab][field.dataset.lcnBulkParam] === field.value) return;
      bulk.params[bulk.tab][field.dataset.lcnBulkParam] = field.value;
      if (field.dataset.lcnBulkParam === "insertType") { bulkParameters(); bulk.dialog.querySelector('[data-lcn-bulk-param="insertType"]').focus(); }
    } else if (field.matches("[data-lcn-bulk-original]")) {
      if (bulk.useOriginal === field.checked) return;
      bulk.useOriginal = field.checked;
    } else if (field.matches("[data-lcn-bulk-manual]")) {
      const appid = Number(field.dataset.lcnBulkManual);
      if (bulk.manual.has(appid) && bulk.manual.get(appid) === field.value) return;
      bulk.manual.set(appid, field.value);
    }
    else return;
    scheduleBulkPreview();
  }

  async function applyBulkEditor() {
    const bulk = batch.bulk;
    if (!bulk || bulk.running || bulk.composing || bulk.applying) return;
    const changed = bulk.preview.filter(item => item.changed);
    if (!changed.length || bulk.preview.some(item => item.error)) return;
    if (bulk.rows.some(item => batch.rowMap.get(item.appid) !== item.row || item.row.want !== item.before)) {
      void window.STFeedback.show(bulk.dialog, { message: bulkText("updated", "目标内容已更新，请关闭后重新打开操作窗。") }); return;
    }
    bulk.applying = true;
    for (const control of bulk.dialog.querySelectorAll("button,input,select")) control.disabled = true;
    const operationId = `steam-sort-edit-${rid()}`;
    let applied = 0;
    for (const item of changed) {
      if (batch.bulk !== bulk || !s.started) break;
      const row = item.row;
      row.want = item.next; row.clearDraft = !text(row.want) && !!row.custom; row.manual = true; row.checked = true; row.mnemonicTouched = false; row.state = ""; row.error = "";
      if (bulk.simple || bulk.kind === "mnemonic") clearInvalid(row, bulk.kind);
      else row.invalid = undefined;
      keepRowState(row);
      applied++;
      if (applied % SELECTION_SCAN_YIELD === 0) await yieldUI();
    }
    bulk.applying = false;
    if (!s.started || s.stopping) return;
    refreshCounts(); setMessage(previewMessage(), "preview");
    if (batch.bulk === bulk) { closeBulkEditor(); renderModal(); }
    log[applied === changed.length ? "info" : "warn"]("steam-sort-bulk-draft-applied", "排序名称批量修改已应用至待保存草稿", { operationId, operation: bulk.kind, selected: bulk.rows.length, changed: applied, cancelled: applied !== changed.length });
  }

  function onBulkClick(event) {
    if (event.target.closest("[data-lcn-bulk-cancel]")) { closeBulkEditor(); return; }
    const tab = event.target.closest("[data-lcn-bulk-tab]");
    if (tab) { batch.bulk.tab = tab.dataset.lcnBulkTab; bulkParameters(); scheduleBulkPreview(); return; }
    if (event.target.closest("[data-lcn-bulk-apply]")) void applyBulkEditor().catch(error => {
      if (batch.bulk) {
        batch.bulk.applying = false;
        for (const control of batch.bulk.dialog.querySelectorAll("button,input,select")) control.disabled = false;
        void window.STFeedback.show(batch.bulk.dialog, { message: error.message });
      }
      log.error("steam-sort-bulk-apply-failed", "应用排序名称批量修改失败", { error });
    });
  }

  function renderModal(options = {}) {
    const modal = batch.element;
    if (modal) {
      const table = modal.querySelector(".st-lcn-table-wrap");
      const tableScroll = {
        left: table ? table.scrollLeft : 0,
        top: batch.virtualScrollTop,
      };
      const active = dialogDocument().activeElement;
      if (batch.searchComposing && active?.matches?.("[data-lcn-search]")) {
        batch.searchQuery = String(active.value || "");
        return;
      }
      const keepSearch = active?.matches?.("[data-lcn-search]");
      const searchStart = keepSearch ? active.selectionStart : 0;
      const searchEnd = keepSearch ? active.selectionEnd : 0;
      const key = focusKey(modal, active);
      cancelVirtualFrame();
      batch.filterView?.closeFilterEditor();
      closeBatchMenu();
      batch.tableControl?.stop(); batch.tableControl = null;
      rowStatus.close();
      setTrustedTemplate(modal.querySelector("[data-lcn-content]"), modalHtml(), "library-custom-name-batch-modal-template");
      if (keepSearch) {
        const next = modal.querySelector("[data-lcn-search]");
        if (next) {
          next.focus();
          try {
            next.setSelectionRange(searchStart, searchEnd);
          } catch (error) {
            globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "render-modal-failed", message: "渲染批量名称窗口失败", level: "warn", phase: "renderModal" });
          }
        }
      } else if (key) {
        focusByKey(modal, key);
      }
      const nextTable = modal.querySelector(".st-lcn-table-wrap");
      if (nextTable) {
        // 先还原虚拟占位高度，否则浏览器会按当前几行的高度截断深处的滚动位置
        applyVirtualSpacerSizes(nextTable);
        nextTable.scrollTop = tableScroll.top;
        batch.virtualScrollTop = nextTable.scrollTop;
      }
      bindModalControls(modal);
      if (nextTable) nextTable.scrollLeft = tableScroll.left;
    }
  }

  function renderVisibleRows(options = {}) {
    renderModal(options);
  }

  function refreshMessage() {
    const msg = batch.element?.querySelector(".st-lcn-msg");
    if (msg) {
      setTrustedTemplate(msg, messageHtml(), "library-custom-name-status-message-template");
    }
  }

  function refreshSaveState() {
    const modal = batch.element;
    if (!modal) {
      return;
    }
    const rows = activeRows();
    const locked = batchLocked();
    const headerLocked = !batch.tableReady || locked;
    for (const button of modal.querySelectorAll("[data-lcn-view]")) button.disabled = headerLocked;
    if (batch.headerLocked !== headerLocked) {
      batch.headerLocked = headerLocked;
      for (const button of modal.querySelectorAll("[data-lin-col-sort],[data-lin-sort-toggle]")) button.disabled = headerLocked;
      for (const handle of modal.querySelectorAll("[data-lin-col-resize]")) {
        handle.tabIndex = headerLocked ? -1 : 0;
        handle.setAttribute("aria-disabled", String(headerLocked));
      }
    }
    const selectAll = modal.querySelector("[data-lcn-select-all]");
    if (selectAll) {
      selectAll.disabled = locked;
      selectAll.checked = rows.length > 0 && batch.viewSelected === rows.length;
      selectAll.indeterminate = batch.viewSelected > 0 && batch.viewSelected < rows.length;
    }
    for (const edit of modal.querySelectorAll('[data-lcn-action^="edit-"]')) edit.disabled = locked || !batch.viewSelected;
    for (const button of modal.querySelectorAll('[data-lcn-action="ai-generate"], [data-lcn-action$="-translate"]')) {
      button.disabled = locked || batch.searching || !batch.viewSelected;
    }
    const menu = modal.querySelector('[data-lcn-action="menu"]');
    if (menu) menu.disabled = locked;
    refreshQueryState(canQueryCloud());
    for (const button of modal.querySelectorAll('[data-lcn-action^="add-"]')) button.disabled = locked || !batch.viewEligible;
    for (const key of ['mnemonic','clear-mnemonic','pinyin','clear-pinyin']) {
      const button=modal.querySelector('[data-lcn-action="'+key+'"]');
      if (button) button.disabled=locked||!(key==='clear-mnemonic'?batch.mnemonicPresentCount:batch.mnemonicEligibleCount);
    }
    const saveBtn = modal.querySelector("[data-lcn-action='save']");
    if (saveBtn) {
      saveBtn.disabled = locked || !batch.writeCount;
    }
    const clearBtn = modal.querySelector("[data-lcn-action='clear-selected']");
    if (clearBtn) {
      clearBtn.disabled = locked || !batch.selectedCount;
    }
    for (const button of modal.querySelectorAll('[data-lcn-action="clear-name"],[data-lcn-action="clear-prefix"]')) {
      button.disabled = locked || !batch.selectedCount;
    }
  }

  function cancelVirtualFrame() {
    if (!batch.virtualFrame) {
      return;
    }
    batch.virtualFrameWindow.cancelAnimationFrame(batch.virtualFrame);
    batch.virtualFrame = 0;
  }

  function sameVirtualRange(left, right) {
    return left?.start === right?.start
      && left?.end === right?.end
      && left?.total === right?.total;
  }

  function applyVirtualSpacerSizes(root) {
    for (const spacer of root?.querySelectorAll?.("[data-lcn-virtual-size]") || []) {
      const height = Math.max(0, Number(spacer.dataset.lcnVirtualSize) || 0);
      spacer.style.setProperty("--st-lcn-virtual-size", `${height}px`);
    }
  }

  function updateVirtualMetrics(table) {
    const headerHeight = Math.max(0, Number(table?.querySelector?.("thead")?.offsetHeight) || 0);
    batch.virtualViewportHeight = Math.max(VIRTUAL_ROW_HEIGHT, (Number(table?.clientHeight) || VIRTUAL_VIEWPORT_HEIGHT) - headerHeight);
    batch.virtualScrollTop = Math.max(0, Number(table?.scrollTop) || 0);
    virtualWindow()?.update?.({
      rowHeight: VIRTUAL_ROW_HEIGHT,
      viewportHeight: batch.virtualViewportHeight,
      overscan: VIRTUAL_OVERSCAN,
      scrollTop: batch.virtualScrollTop,
    });
  }

  function virtualRangeNeedsRender(total) {
    const current = batch.virtualRange;
    if (current.total !== total || current.end <= current.start) {
      return true;
    }
    const first = Math.floor(batch.virtualScrollTop / VIRTUAL_ROW_HEIGHT);
    const visible = Math.ceil(batch.virtualViewportHeight / VIRTUAL_ROW_HEIGHT);
    const last = Math.min(total, first + visible);
    if (first < current.start || last > current.end) {
      return true;
    }
    const nearTop = current.start > 0 && first - current.start < VIRTUAL_REBUFFER;
    const nearBottom = current.end < total && current.end - last < VIRTUAL_REBUFFER;
    return nearTop || nearBottom;
  }

  /* 优化: 滚动只替换虚拟窗口内的 tbody，不能触发完整弹窗重绘 */
  function renderVirtualRows(table, force = false) {
    if (!table?.isConnected) {
      return;
    }
    updateVirtualMetrics(table);
    const rows = activeRows();
    if (!force && !virtualRangeNeedsRender(rows.length)) {
      return;
    }
    const controller = virtualWindow();
    if (!controller) {
      return;
    }
    const nextRange = controller.range(rows.length);
    if (sameVirtualRange(nextRange, batch.virtualRange)) {
      return;
    }
    const body = table.querySelector("[data-lcn-virtual-body]");
    if (!body) {
      return;
    }
    const active = dialogDocument().activeElement;
    const key = focusKey(body, active);
    const selectionStart = key && "selectionStart" in active ? active.selectionStart : null;
    const selectionEnd = key && "selectionEnd" in active ? active.selectionEnd : null;
    batch.virtualRange = nextRange;
    rowStatus.close();
    setTrustedTemplate(body, virtualRowsHtml(rows, nextRange), "library-custom-name-virtual-rows-template");
    applyVirtualSpacerSizes(body);
    batch.tableControl?.update(batch.tablePrefs);
    if (key && focusByKey(body, key)) {
      const next = dialogDocument().activeElement;
      if (selectionStart !== null && typeof next?.setSelectionRange === "function") {
        try {
          next.setSelectionRange(selectionStart, selectionEnd);
        } catch (error) {
          globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "render-virtual-rows-failed", message: "渲染名称列表失败", level: "warn", phase: "renderVirtualRows" });
        }
      }
    }
  }

  function scheduleVirtualRows(table) {
    if (batch.virtualFrame) {
      return;
    }
    batch.virtualFrameWindow=batch.element.ownerDocument.defaultView;
    batch.virtualFrame = batch.virtualFrameWindow.requestAnimationFrame(() => {
      batch.virtualFrame = 0;
      const current = batch.element?.querySelector(".st-lcn-table-wrap");
      if (current === table) {
        renderVirtualRows(table);
      }
    });
  }

  function onVirtualTableScroll(event) {
    rowStatus.scroll();
    const table = event.currentTarget;
    batch.virtualScrollTop = Math.max(0, Number(table?.scrollTop) || 0);
    virtualWindow()?.update?.({ scrollTop: batch.virtualScrollTop });
    scheduleVirtualRows(table);
  }

  async function setSelection(mode) {
    const rows = activeRows();
    if (batch.busy || batch.saving || batch.selecting || !rows.length) {
      return;
    }
    batch.selecting = true;
    renderModal();
    try {
      let selectedDelta = 0;
      let writeDelta = 0;
      let mnemonicEligibleDelta = 0;
      let mnemonicPresentDelta = 0;
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        const beforeSelected = !!row.checked;
        const beforeWrite = canWrite(row);
        const beforeMnemonicEligible = mnemonicEligible(row);
        const beforeMnemonicPresent = mnemonicPresent(row);
        if (mode === "all") {
          row.checked = true;
        } else if (mode === "none") {
          row.checked = false;
        } else if (mode === "invert") {
          row.checked = !row.checked;
        }
        const afterSelected = !!row.checked;
        const afterWrite = canWrite(row);
        const afterMnemonicEligible = mnemonicEligible(row);
        const afterMnemonicPresent = mnemonicPresent(row);
        selectedDelta += Number(afterSelected) - Number(beforeSelected);
        writeDelta += Number(afterWrite) - Number(beforeWrite);
        mnemonicEligibleDelta += Number(afterMnemonicEligible) - Number(beforeMnemonicEligible);
        mnemonicPresentDelta += Number(afterMnemonicPresent) - Number(beforeMnemonicPresent);
        keepRowState(row);
        if (index > 0 && index % SELECTION_SCAN_YIELD === 0) {
          await yieldUI();
        }
      }
      batch.selectedCount += selectedDelta;
      batch.viewSelected += selectedDelta;
      batch.viewEligible += mnemonicEligibleDelta;
      batch.writeCount += writeDelta;
      batch.mnemonicEligibleCount += mnemonicEligibleDelta;
      batch.mnemonicPresentCount += mnemonicPresentDelta;
      refreshSkip();
      refreshStorageCapacitySoon();
      setMessage(previewMessage(), "preview");
    } catch (error) {
      refreshCounts();
      setMessage(error?.message || String(error), "result");
      log.error("library-custom-name-selection-failed", "库自定义名称批量选择失败", { error, mode });
    } finally {
      batch.selecting = false;
      renderVisibleRows();
    }
  }

  function rowVisible(row) {
    const index = Number(row?.viewIndex);
    if (!Number.isFinite(index)) {
      return false;
    }
    return index >= batch.virtualRange.start && index < batch.virtualRange.end;
  }

  function refreshProgressRow(row) {
    if (!row || !rowVisible(row)) {
      return;
    }
    const tr = batch.element?.querySelector(`tr[data-appid="${row.appid}"]`);
    if (!tr) {
      return;
    }
    syncRowFields(tr, row);
    const currentCell = tr.querySelector("[data-lcn-current-name]");
    if (currentCell) {
      const current = currentName(row);
      currentCell.title = current;
      const textCell = currentCell.querySelector(".st-lcn-cell-text");
      if (textCell) {
        textCell.textContent = current;
      }
    }
    const input = tr.querySelector("[data-lcn-name]");
    if (input && input.value !== text(row.want)) {
      input.value = text(row.want);
    }
  }

  function syncRowFields(tr, row, active) {
    rowStatus.update(tr, rowState(row));
    if (batch.mode !== "simple") return;
    for (const input of tr.querySelectorAll("[data-lcn-field]")) {
      const id = input.dataset.lcnField;
      const invalid = row.invalid?.[id] !== undefined;
      if (input !== active) input.value = row.invalid?.[id] ?? columnValue(row, id);
      input.title = invalid ? fieldError(id) : input.value;
      input.setAttribute("aria-invalid", String(invalid));
    }
    const reading = rowReading(row);
    tr.querySelector("[data-lcn-readings]").hidden = !reading.error && !reading.groups.length;
    tr.querySelector("[data-lcn-regenerate]").disabled = batchLocked() || (!reading.error && !reading.mnemonic);
  }

  function onModalCloseClick(event) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    closeBatchAsk().catch((error) => {
      globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "on-modal-close-click-failed", message: "客户端功能处理失败", level: "error", phase: "onModalCloseClick" });});
  }

  function bindModalControls(modal) {
    const menu = modal.querySelector("[data-lcn-menu]");
    menu?.addEventListener("toggle", () => modal.querySelector('[data-lcn-action="menu"]')?.setAttribute("aria-expanded", String(menu.matches(":popover-open"))));
    const table = modal.querySelector(".st-lcn-table-wrap");
    if (table) {
      table.addEventListener("scroll", onVirtualTableScroll, { passive: true });
      renderVirtualRows(table, true);
    }
    attachTable(modal);
    filterUI().renderFilterChips();
  }

  function onModalCompositionStart(event) {
    const search = event.target.closest("[data-lcn-search]");
    if (!search) {
      return;
    }
    /* IME 组合输入期间不能触发搜索重绘，否则 Steam CEF 会打断中文候选词上屏。 */
    batch.searchComposing = true;
    batch.searchQuery = String(search.value || "");
    batch.searchSeq += 1;
    clearSearchTimer();
    batch.searching = false;
  }

  function onModalCompositionEnd(event) {
    if (event.target.matches("[data-lcn-field]")) { onModalInput(event); return; }
    const search = event.target.closest("[data-lcn-search]");
    if (!search) {
      return;
    }
    batch.searchComposing = false;
    setSearchQuery(search.value);
  }

  function renderProgress() {
    const modal = batch.progressElement;
    if (modal) {
      const key = focusKey(modal, modal.ownerDocument.activeElement);
      setTrustedTemplate(modal, progressHtml(), "library-custom-name-progress-template");
      const fill = modal.querySelector(".st-lcn-progress-fill[data-lcn-progress-value]");
      if (fill) {
        fill.style.setProperty("--st-lcn-progress", `${fill.dataset.lcnProgressValue || 0}%`);
      }
      if (!focusByKey(modal, key) && batch.progressNeedsFocus) {
        focusElement(modal.querySelector("[data-lcn-progress]"));
      }
      batch.progressNeedsFocus = false;
      batch.progressRenderAt = now();
    }
  }

  function renderProgressSoon(force) {
    if (force) {
      clearRuntimeTimer(batch, "progressTimer", "progressHandle");
      renderProgress();
      return;
    }
    if (now() - batch.progressRenderAt > 250) {
      renderProgress();
      return;
    }
    if (!batch.progressTimer) {
      batch.progressTimer = window.setTimeout(() => {
        const handle = batch.progressHandle;
        batch.progressHandle = null;
        batch.progressTimer = 0;
        handle?.dispose?.();
        renderProgress();
      }, 250);
      batch.progressHandle = s.scope?.resource?.({
        key: "progress-render",
        type: "timer",
        dispose() {
          if (batch.progressTimer) {
            window.clearTimeout(batch.progressTimer);
            batch.progressTimer = 0;
          }
          batch.progressHandle = null;
        },
      }) || null;
    }
  }

  function openProgress(summary, render = true) {
    let modal = batch.progressElement;
    const opening = !modal || modal.hidden;
    if (opening) {
      batch.progressRestoreFocus = dialogDocument().activeElement;
      batch.progressNeedsFocus = true;
    }
    if (!modal) {
      modal = document.createElement("section");
      modal.id = PROGRESS;
      batch.progressElement = modal;
      modal.addEventListener("click", onProgressClick);
      bringDialogToFront(modal);
    }
    bringDialogToFront(modal);
    batch.summary = !!summary;
    modal.hidden = false;
    if (render) {
      renderProgress();
    }
  }

  function closeProgress() {
    const modal = batch.progressElement;
    const wasOpen = !!modal && !modal.hidden;
    batch.progressClosed = true;
    if (modal) {
      modal.hidden = true;
    }
    clearRuntimeTimer(batch, "progressTimer", "progressHandle");
    if (wasOpen) {
      restoreDialogFocus(batch.progressRestoreFocus, visibleDialog(MODAL));
      batch.progressRestoreFocus = null;
      batch.progressNeedsFocus = false;
    }
  }

  function cancelSave() {
    logCommandStart("cancel");
    const hadSaving = !!batch.saving;
    clearSaveWatch();
    batch.cancelled = true;
    batch.saving = false;
    batch.paused = false;
    batch.waitCmd = "";
    setMessage(i18n("steam.libraryCustomName.saveCancelled", "保存队列已取消"));
    closeProgress();
    // 取消后忽略终态回执，已成功的部分仍需更新容量
    if (hadSaving) refreshSavedRows();
    renderModal();
    if (hadSaving) {
      backend("cancel").catch((error) => {
        log.error("library-custom-name-command-failed", "库自定义名称保存队列取消命令失败", {
          operationId: batch.operationId || "",
          action: "cancel",
          ...statsMeta(),
          error,
        });
      });
    }
  }

  function askStop() {
    return oneConfirm(i18n("steam.libraryCustomName.interruptPrompt", "当前任务正在进行中，是否中断？"), {
      title: i18n("steam.libraryCustomName.interruptTitle", "确认中断"),
      cancel: i18n("common.no", "否"),
      confirm: i18n("common.yes", "是"),
    });
  }

  async function closeBatchAsk() {
    if (batch.saving && !batch.cancelled && !(await askStop())) {
      return;
    }
    if (batch.saving && !batch.cancelled) {
      cancelSave();
    }
    closeBatch();
  }

  async function closeProgressAsk() {
    if (batch.saving && !batch.cancelled && !(await askStop())) {
      return;
    }
    if (batch.saving && !batch.cancelled) {
      cancelSave();
      return;
    }
    closeProgress();
  }

  function refreshLive(row) {
    refreshSkip();
    const modal = batch.element;
    if (!modal) {
      return;
    }
    refreshSaveState();
    if (!batch.busy && !batch.saving && batch.rows.length) {
      setMessage(previewMessage(), "preview");
      refreshMessage();
    }
    const selected = modal.querySelector("[data-lcn-selected-count]");
    if (selected) {
      selected.textContent = selectedCountText();
    }
    const tr = modal.querySelector(`tr[data-appid="${row.appid}"]`);
    const check = tr?.querySelector("[data-lcn-check]");
    if (check) {
      check.checked = !!row.checked;
    }
  }

  function createBatchHost(trigger) {
    const geometry = () => {
      const width = Math.min(batch.tablePrefs.dialogWidth, screen.availWidth - 48);
      const height = Math.min(batch.tablePrefs.dialogHeight, screen.availHeight - 64);
      return { width, height, x: Math.round((innerWidth - width) / 2), y: Math.round((innerHeight - height) / 2) };
    };
    return window.SteamBuff.nativeWindow.create({
      id: "SteamBuffNativeSortBatch", trigger, log, follow: false, resizable: true,
      canResize: () => batch.tableReady,
      onBoundsChanged({width, height}) {
        batch.tablePrefs.dialogWidth = width; batch.tablePrefs.dialogHeight = height;
        batch.tableControl?.update(batch.tablePrefs);
        saveTablePrefs();
      },
      // 属性 Popup 没有 target_browser；已验证的 Steam 主 Popup 提供创建参数，入口窗口负责恢复焦点。
      mainPopup: manager => Array.from(manager.GetPopups()).find(popup => popup.title === "Steam"),
      css: () => "html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:var(--st-color-steam-property-window)}#popup_target{width:100%;height:100%}",
      prepareDocument(state) {
        state.doc.documentElement.dataset.steamNameBatchWindow = "true";
        styles.ensureFeatureStyle(ID, { target: state.doc.head });
      },
      geometry,
      params() {
        const size = geometry();
        return { title: i18n("steam.libraryCustomName.batchTitle", "Steam Buff · 批量设置自定义排序名称"), modal: false, dimensions: { width: size.width, height: size.height, left: screenX + size.x, top: screenY + size.y } };
      },
      onResize() {
        rowStatus.close();
        batch.tableControl?.beforeRender();
        const table = batch.element.querySelector(".st-lcn-table-wrap");
        if (table) scheduleVirtualRows(table);
        closeBatchMenu();
      },
      onEscape(event) { onDocumentKeydown(event); return true; },
      beforeClose(state) {
        batch.filterView?.closeFilterEditor();
        transferUI?.stop();transferUI=null;
        closeBulkEditor(true); closeBatchMenu(); batch.tableControl?.stop(); batch.tableControl = null;
        state.doc?.removeEventListener("keydown", onDocumentKeydown);
        state.doc?.removeEventListener("click", onDocumentClick, true);
      },
      onClosed(_kind, reason) {
        // 系统直接关闭已销毁窗口；未开始的队列请求取消，已提交的写入不能回滚。
        if (reason === "native-close" && batch.saving && !batch.cancelled) cancelSave();
        finishBatchClose();
        if (reason === "native-close") log.info("steam-name-window-closed", "Steam 排序名称批量窗口已关闭", { saving: batch.saving });
      },
      reportFailure(error, phase) {
        log.error("steam-name-window-failed", "Steam 排序名称批量窗口不可用", { error, phase });
        oneBox(i18n("common.error", "错误"), phase === "window-resize"
          ? i18n("steam.libraryCustomName.windowResizeFailed", "调整窗口大小失败，请重试。") : error.message, true);
      },
    });
  }

  function openBatch() {
    css();
    if (batch.host?.ready()) { void batch.host.open("batch", batch.element, () => {}); return; }
    if (batch.opening) return batch.opening;
    batch.restoreFocus = document.activeElement;
    if (!batch.element) {
      const modal = document.createElement("section");
      modal.id = MODAL; modal.tabIndex = -1;
      const content = document.createElement("div"); content.dataset.lcnContent = ""; modal.appendChild(content);
      modal.addEventListener("click", onModalClick);
      modal.addEventListener("keydown", onTipKeydown);
      modal.addEventListener("change", onModalChange);
      modal.addEventListener("input", onModalInput);
      modal.addEventListener("compositionstart", onModalCompositionStart);
      modal.addEventListener("compositionend", onModalCompositionEnd);
      batch.element = modal;
      rowStatus = window.SteamBuff.nameBatch.createRowStatus(modal, i18n, attr, describeRow, { cloudSync: false });
    }
    batch.element.hidden = false;
    // 旧布局读完以前不能用两个默认值覆盖本地配置，读取失败后仍提供手动恢复入口
    batch.tableLoading = !batch.tableReady;
    renderModal();
    const windowSeq = ++batch.windowSeq, ownerScope = s.scope;
    batch.opening = (async () => {
      try {
        if (!window.SteamBuff.nativeWindow) throw new Error("Steam 原生窗口模块未加载");
        const libs = [
          ensureMnemonic(),
          !window.SteamBuff.nameTable && loadLib("steam/shared/name-table.js"),
          !window.STNameEdit && loadLib("shared/name-edit.js"),
        ];
        await Promise.all(libs);
        if (!s.started || s.scope !== ownerScope || windowSeq !== batch.windowSeq) return;
        if (!batch.host) batch.host = createBatchHost(batch.restoreFocus);
        await batch.host.open("batch", batch.element, state => {
          state.doc.addEventListener("keydown", onDocumentKeydown);
          state.doc.addEventListener("click", onDocumentClick, true);
        });
        if (!s.started || s.scope !== ownerScope || windowSeq !== batch.windowSeq || !batch.host.ready()) return;
        renderModal();
        focusElement(batch.element.querySelector("[data-lcn-close]"));
        if (!batch.tableReady) {
          try {
            const result = await contentReq("table-settings-get", {});
            if (windowSeq !== batch.windowSeq || !s.started || s.scope !== ownerScope) return;
            const { mode, simple, ...advanced } = TABLE.fromResponse(result);
            batch.layouts = { simple, advanced };
            batch.mode = mode;
            batch.tableReady = true; batch.viewRows = null; tableNotice("");
          } catch (error) {
            if (windowSeq !== batch.windowSeq || !s.started || s.scope !== ownerScope) return;
            const detail = error.message;
            tableNotice(i18n("steam.independentName.table.loadFailed", "表格设置读取失败：$error$", { error: detail }));
            log.error("steam-name-table-load-failed", "Steam 名称表格展示配置读取失败", { error });
          }
          batch.tableLoading = false;
        }
        if (batch.host.ready()) {
          if (batch.tableReady) await resizeBatchWindow();
          if (!s.started || s.scope !== ownerScope || windowSeq !== batch.windowSeq || !batch.host.ready()) return;
          renderModal();
          if (!batch.localRows.length && !batch.busy) await loadLocalRows();
          else if (batch.searching || batch.pendingFilters) scheduleSearch(false);
        }
      } catch (error) {
        if (!s.started || s.stopping || s.scope !== ownerScope) return;
        if (error.name !== "AbortError") {
          log.error("steam-name-window-open-failed", "打开 Steam 排序名称批量窗口失败", { error });
          batch.host?.close("error");
          oneBox(i18n("common.error", "错误"), error.message, true);
        }
      }
    })().finally(() => { if (windowSeq === batch.windowSeq) batch.opening = null; });
    return batch.opening;
  }

  function finishBatchClose() {
    rowStatus?.close();
    const wasLoadingLocal = batch.loadingLocal;
    const wasBusy = batch.busy;
    batch.filterView?.closeFilterEditor();
    batch.windowSeq++; batch.opening = null;
    batch.previewSeq += 1; batch.busy = false; batch.loadingLocal = false;
    closeNameRun();
    if (batch.pendingFilters) {
      batch.pendingFilters = null;
      batch.searching = false;
    }
    if (wasLoadingLocal) clearLocalRows();
    batch.searchSeq += 1; clearSearchTimer(); batch.searchComposing = false;
    cancelVirtualFrame(); closeProgress(); closeOne();
    if (batch.element) batch.element.hidden = true;
    if (s.stopping) return;
    if (wasBusy && !batch.cancelled) setMessage(previewMessage(), "preview");
    backend("cancel-preview").catch(error => {
      log.error("steam-name-preview-close-failed", "关闭 Steam 排序名称预览失败", { error });
    });
  }

  function closeBatch() {
    closeBulkEditor(); closeBatchMenu();
    batch.host?.close("button", true);
    batch.restoreFocus = null;
  }

  function closeNameRun() {
    const run = batch.nameRun;
    if (!run) return;
    batch.nameRun = null;
    run.controller.abort();
    run.progress?.close();
  }

  // 与单款共用同一套排序名编解码，批量生成的中文名也同步首个助记符和全拼
  function generatedSortName(row, name) {
    const editor = window.SteamBuff.libraryCustomNameMnemonic.sortDraft(row.want);
    editor.setName(name, true);
    return editor.value;
  }

  async function generateBatchNames(provider) {
    if (batchLocked() || batch.searching) return;
    const targets = selectedRows().map(({ appid, official, want, custom }) => ({ appid, official, want, custom }));
    if (!targets.length) return;
    closeNameRun();
    const run = { controller: new AbortController(), operationId: `batch-name-${provider}-${rid()}` };
    batch.nameRun = run;
    batch.busy = true;
    let changed = false;
    const isCurrent = () => s.started && batch.nameRun === run;
    try {
      renderModal();
      await ensureMnemonic();
      if (!isCurrent()) return;
      let to;
      await window.SteamBuff.nameBatch.runGeneratedNames(dialogDocument().body, i18n, run, targets, {
        isCurrent, log, provider,
        restoreFocus: () => focusElement(batch.element?.querySelector('[data-lcn-action="menu"]')),
        async generate(items, accessRevision) {
          ensureOn();
          if (provider !== "ai") {
            const data = await contentReq(provider + "-translate", {
              names: items.map(target => target.official), to, accessRevision, operationId: run.operationId,
            }, { timeoutMs: window.SteamBuff.nameBatch.translationTimeout(provider, to), signal: run.controller.signal });
            to = data.to;
            return data.names;
          }
          const [{ appid, official }] = items;
          const result = await contentReq("ai-generate", { appid, name: official, accessRevision, operationId: run.operationId },
            { timeoutMs: 30000, signal: run.controller.signal });
          return [result.name];
        },
        apply(target, name) {
          const row = batch.rowMap.get(target.appid);
          if (!row?.checked || row.official !== target.official || row.want !== target.want || row.custom !== target.custom) return false;
          const next = generatedSortName(row, name);
          if (next === row.want) return true;
          updateRowWrite(row, () => {
            row.want = next;
            row.manual = true;
            row.clearDraft = false;
            row.mnemonicTouched = false;
            row.state = "";
            row.error = "";
          }, false);
          refreshRowSearch(row);
          keepRowState(row);
          changed = true;
          return true;
        },
      });
    } catch (error) {
      if (!isCurrent()) return;
      run.progress?.close();
      setMessage(error.message, "result");
      log.error("name-batch-" + provider + "-failed", "批量名称生成未完成", { error, operationId: run.operationId });
    } finally {
      if (isCurrent()) {
        batch.busy = false;
        // AI 回执只更新单行计数，结束后一次读取完整待写入列表的容量
        if (changed) refreshStorageCapacitySoon();
        renderModal();
      }
    }
  }

  async function fetchCommunityNames() {
    if (batch.busy || batch.searching) return;
    ensureCloudFetch();
    const windowSeq = batch.windowSeq;
    const seq = batch.previewSeq + 1;
    const startedAt = now();
    if (!batch.localRows.length) {
      await loadLocalRows();
      if (seq !== batch.previewSeq || !batch.localRows.length) {
        return;
      }
    }
    const targets = selectedRows().filter(row => Number(row.appid) > 0);
    if (!targets.length) {
      setMessage(i18n("steam.libraryCustomName.selectCloudTargets", "请先勾选需要获取社区名称的游戏"), "result");
      renderModal();
      return;
    }
    if (hasDirtyRows()) {
      const ok = await oneConfirm(i18n("steam.libraryCustomName.refreshCloudPrompt", "当前待写入数据已调整，重新获取社区名称将只刷新已勾选且未手动锁定的待写入数据，是否继续？"), {
        title: i18n("steam.libraryCustomName.refreshCloudTitle", "确认获取社区名称"),
        cancel: i18n("common.no", "否"),
        confirm: i18n("common.yes", "是"),
      });
      if (!ok) {
        renderModal();
        return;
      }
    }
    if (!s.started || windowSeq !== batch.windowSeq || batch.busy) return;
    closeNameRun();
    const run = { controller: new AbortController(), progress: null };
    batch.nameRun = run;
    const { signal } = run.controller;
    batch.previewSeq = seq;
    batch.busy = true;
    const restoreFocus = () => batch.element.querySelector('[data-lcn-action="menu"]').focus({ preventScroll: true });
    setMessage(i18n("steam.libraryCustomName.preparingCloudRequest", "正在整理社区名称请求"));
    renderModal();
    log.info("library-custom-name-preview-start", "开始获取库自定义名称社区名称", {
      selected: batch.selectedCount,
      count: targets.length,
    });
    try {
      ensureOn();
      ensureCloudFetch();
      await ensureMnemonic();
      if (signal.aborted || seq !== batch.previewSeq) return;
      const total = targets.length;
      run.progress = window.SteamBuff.nameBatch.openCommunityProgress(dialogDocument().body, i18n, total, {
        onCancel: () => run.controller.abort(),
        restoreFocus,
      });
      let filled = 0, missing = 0, preserved = 0;
      for (let offset = 0; offset < total; offset += BACKEND_PAGE_SIZE) {
        const part = targets.slice(offset, offset + BACKEND_PAGE_SIZE);
        const ids = await collectAppids(part, seq);
        if (!ids || signal.aborted || seq !== batch.previewSeq) {
          return;
        }
        const result = await queryMap(ids, signal, completed => run.progress.update(offset + completed));
        if (signal.aborted || seq !== batch.previewSeq) {
          return;
        }
        for (const appid of ids) {
          const id = Number(appid);
          const got = result.names.get(id);
          batch.cloudMap.delete(id);
          batch.cloudSourceMap.delete(id);
          const name = text(got?.name);
          if (name) {
            batch.cloudMap.set(id, name);
            batch.cloudSourceMap.set(id, got.source);
            const row = batch.rowMap.get(id);
            if (row && !row.manual) {
              row.want = generatedSortName(row, name);
              row.cloudSource = batch.cloudSourceMap.get(id) || "api";
              row.mnemonicTouched = false;
              row.state = ""; row.error = "";
              keepRowState(row);
              filled += 1;
            } else preserved += 1;
          }
          if (got) {
            setSyncStatus(id, "");
          } else {
            missing += 1;
            const status = result.statuses.get(id) || "";
            setSyncStatus(id, status);
          }
        }
        rebuildRows({ preserveScroll: true });
        renderVisibleRows();
        await yieldUI();
      }
      if (signal.aborted || seq !== batch.previewSeq) return;
      setMessage(previewMessage(), "preview");
      run.progress.complete(i18n("steam.independentName.communityFilled", "已填入 $filled$ 款，无社区名称 $missing$ 款，保留新修改 $preserved$ 款；请点击保存修改。", { filled, missing, preserved }));
      log.info("library-custom-name-preview-success", "库自定义名称社区名称获取完成", {
        ...statsMeta(),
        durationMs: now() - startedAt,
      });
    } catch (error) {
      if (signal.aborted || seq !== batch.previewSeq) {
        return;
      }
      run.progress?.close();
      batch.nameRun = null;
      if (Number(error?.code) === 401) {
        setMessage(previewMessage(), "preview");
        oneFail(error);
      } else {
        setMessage(error?.message || String(error), "result");
      }
      log.error("library-custom-name-preview-failed", "库自定义名称社区名称获取失败", {
        durationMs: now() - startedAt,
        error,
      });
    } finally {
      if (seq === batch.previewSeq) {
        if (signal.aborted && batch.nameRun === run) closeNameRun();
        batch.busy = false;
        if (signal.aborted) setMessage(previewMessage(), "preview");
        renderModal();
        if (signal.aborted) restoreFocus();
      }
    }
  }

  async function applyMnemonicToRows(field, operationId) {
    const seq = batch.previewSeq;
    const core = await ensureMnemonic();
    if (!s.started || seq !== batch.previewSeq) return;
    const pinyin = field === "pinyin";
    const title = pinyin ? bulkText("generate-pinyin", "生成拼音全拼") : i18n("steam.libraryCustomName.generateMnemonicTitle", "确认生成助记符");
    const generate = pinyin ? core.rebuildPinyin : core.rebuildMnemonic;
    const rows = mnemonicRows();
    if (!rows.length) {
      setMessage(pinyin ? bulkText("noGeneration", "未生成内容，保留原值。") : i18n("steam.libraryCustomName.noMnemonicItems", "没有可处理的助记符条目"), "result");
      renderModal();
      return;
    }
    const ok = await oneConfirm(i18n("steam.libraryCustomName.mnemonicPrompt", "该操作将刷新待写入数据，是否继续？"), {
      title,
      cancel: i18n("common.no", "否"),
      confirm: i18n("common.yes", "是"),
    });
    if (!ok || !s.started || seq !== batch.previewSeq) {
      renderModal();
      return;
    }

    const total = rows.length;
    const action = pinyin ? "generate-pinyin" : "generate";
    log.info("steam-sort-mnemonic-draft-start", "开始批量生成排序名称搜索标签", { operationId, action, count: total });
    batch.busy = true;
    batch.saveAction = "mnemonic";
    batch.summary = false;
    batch.progressClosed = false;
    batch.stats = {
      ...emptyStats(),
      total,
    };
    let changed = 0;
    setMessage(pinyin ? title : i18n("steam.libraryCustomName.generatingMnemonic", "正在生成助记符"));
    openProgress(false);
    renderModal();
    try {
      for (let i = 0; i < total; i += 1) {
        if (!s.started || seq !== batch.previewSeq) return;
        // 确认期间单款窗口仍可保存，按处理时的最新草稿逐行生成，避免旧预览覆盖新名称
        const row = rows[i];
        const next = generate(row.want);
        // 显式生成可以覆盖该字段未输完的值。生成结果与旧标签相同时也要恢复有效回显
        if (next !== row.want || (row.invalid?.[field] !== undefined && rowReading(row)[field])) {
          clearInvalid(row, field);
          updateRowWrite(row, () => {
            row.want = next;
            row.manual = text(row.want) !== text(row.apiName);
            row.mnemonicTouched = true;
            row.state = "";
            row.error = "";
            refreshRowSearch(row);
          });
          keepRowState(row);
          changed++;
        }
        batch.stats.processed = i + 1;
        if (i % 100 === 0) {
          setMessage(pinyin ? `${title} ${i + 1}/${total}` : i18n(
            "steam.libraryCustomName.generateMnemonicProgress", "正在生成助记符 $current$/$total$",
            { current: i + 1, total },
          ));
          renderProgressSoon();
          await yieldUI();
        }
      }
      if (changed) setMessage(previewMessage(), "preview");
      else setMessage(bulkText("noGeneration", "未生成内容，保留原值。"));
      log.info("steam-sort-mnemonic-draft-applied", "排序名称搜索标签已更新至待保存草稿", { operationId, action, count: changed });
    } finally {
      if (seq === batch.previewSeq) {
        batch.busy = false;
        batch.summary = true;
        renderVisibleRows();
        renderProgressSoon(true);
      }
    }
  }

  function runMnemonic(field) {
    const seq = batch.previewSeq;
    const operationId = "steam-mnemonic-" + rid();
    applyMnemonicToRows(field, operationId).catch(error=>{
      if (!s.started || seq !== batch.previewSeq) return;
      log.error('steam-sort-mnemonic-draft-failed','批量生成 Steam 排序名称搜索标签失败',{error,operationId,action:field});
      batch.busy=false;setMessage(error.message, "result");renderModal();
    });
  }

  async function runSaveQueue(items, skipped, opt = {}) {
    const action = opt.action || "save";
    const operationId = window.STLoggerFactory?.createOperationId?.() || "";
    batch.operationId = operationId;
    const emptyMessage = opt.emptyMessage || i18n("steam.libraryCustomName.noWritableItems", "没有可写入的条目");
    const startMessage = opt.startMessage || i18n("steam.libraryCustomName.startSaveQueue", "正在启动保存队列，预计写入 $count$ 项，跳过 $skipped$ 项", {
      count: items.length,
      skipped,
    });
    const progressMessage = opt.progressMessage || i18n("steam.libraryCustomName.writingSteamItems", "正在逐条写入 Steam");
    if (!items.length) {
      setMessage(emptyMessage, "result");
      renderModal();
      log.warn("library-custom-name-save-failed", "库自定义名称保存缺少可写入条目", {
        operationId,
        chosen: Number(opt.chosen) || 0,
        skipped,
        action,
        reason: "empty",
      });
      return;
    }
    try {
      ensureOn();
    } catch (error) {
      setMessage(error?.message || String(error), "result");
      renderModal();
      log.error("library-custom-name-save-failed", "库自定义名称保存未启用", {
        operationId,
        count: items.length,
        skipped,
        action,
        error,
      });
      return;
    }
    if (action !== "clear" && !(await confirmSteamLimit(items.length))) {
      setMessage(previewMessage(), "preview");
      renderModal();
      return;
    }
    clearSaveWatch();
    batch.saving = true;
    batch.saveAction = action;
    batch.saveStartedAt = now();
    const queueRid = rid();
    batch.saveRid = queueRid;
    batch.saveStatusMisses = 0;
    batch.paused = false;
    batch.waitCmd = "";
    batch.steamBatch = null;
    batch.summary = false;
    batch.cancelled = false;
    batch.progressClosed = false;
    batch.stats = {
      ...emptyStats(),
      total: items.length + skipped,
      processed: 0,
      skipped,
    };
    setMessage(startMessage);
    renderModal();
    openProgress(false);
    log.info("library-custom-name-save-start", "开始保存库自定义名称", {
      operationId,
      count: items.length,
      skipped,
      action,
    });
    try {
      const started = await backend("save-queue", { rid: queueRid, items, skipped, operationId });
      if (!currentSave(started.rid)) return;
      batch.saveStatusMisses = 0;
      scheduleSaveWatch();
      setMessage(progressMessage);
    } catch (error) {
      if (!currentSave(queueRid)) return;
      clearSaveWatch();
      batch.saving = false;
      batch.summary = true;
      setMessage(error?.message || String(error), "result");
      log.error("library-custom-name-save-failed", "库自定义名称保存队列启动失败", {
        operationId,
        count: items.length,
        skipped,
        action,
        durationMs: now() - (batch.saveStartedAt || now()),
        error,
      });
    }
    renderModal();
    renderProgress();
  }

  async function save() {
    refreshCounts();
    const items = [];
    let chosen = 0;
    for (const row of batch.rows) {
      if (!row.checked) {
        continue;
      }
      // 不把未输完的标签当成上一份有效值提交，切换视图也保留未完成的输入
      if (row.invalid) {
        setMessage(`${row.appid} · ${rowError(row)}`, "result");
        refreshMessage();
        return;
      }
      chosen += 1;
      if (canWrite(row)) {
        items.push({ appid: row.appid, name: row.want, ...(!text(row.want) ? { mode: "clear" } : {}) });
      }
    }
    // 仅在另一窗口改过相同游戏时，提醒用户本次保存将覆盖新的 Steam 值
    const conflicts = items.filter(item => batch.rowMap.get(item.appid).conflict);
    if (conflicts.length && !await oneConfirm(i18n("steam.libraryCustomName.confirmConflicts",
      "以下游戏的排序名称已在其他位置修改，是否用批量草稿覆盖？$games$", {
        games: conflicts.map(item => batch.rowMap.get(item.appid).official).join("、"),
      }))) return;
    const allClear=items.length>0&&items.every(item=>item.mode==="clear");
    await runSaveQueue(items, Math.max(0, chosen - items.length), { chosen, action:allClear?"clear":"save" });
  }

  // 各项清空统一更新草稿，写入仍由主窗口保存队列负责
  async function clearSelectedNames(part = "all") {
    if (batch.busy || batch.saving || batch.selecting) return;
    const seq = batch.previewSeq, core = window.SteamBuff.libraryCustomNameMnemonic;
    const rows = batch.rows.filter(row => row.checked);
    const operationId = window.STLoggerFactory.createOperationId();
    let changed = 0;
    batch.busy = true; renderModal();
    log.info("steam-sort-clear-draft-start", "开始清空选中排序名称草稿", { operationId, action: part, count: rows.length });
    try {
      for (let index = 0; index < rows.length; index++) {
        if (!s.started || seq !== batch.previewSeq) return;
        const row = rows[index];
        let next;
        if (batch.mode === "simple" && (part === "name" || part === "prefix")) {
          const editor = core.sortDraft(row.want);
          setField(editor, part === "name" ? "custom" : "prefix", "");
          next = editor.value;
        } else {
          next = part === "name" ? core.clearName(row.want) : part === "mnemonic" ? core.stripMnemonic(row.want)
            : part === "pinyin" ? core.stripPinyin(row.want) : "";
        }
        if (next !== row.want || (part === "all" ? row.invalid : row.invalid?.[part] !== undefined)) {
          if (part === "all") row.invalid = undefined;
          else clearInvalid(row, part);
          updateRowWrite(row, () => {
            // 逐列清空后可能只剩原标签间的空格，与单元格和保存队列按相同规则判断
            row.want = text(next) ? next : "";
            row.manual = true;
            row.clearDraft = !row.want && !!row.custom;
            row.mnemonicTouched = true; row.state = ""; row.error = "";
          });
          refreshRowSearch(row); keepRowState(row); changed++;
        }
        if ((index + 1) % 100 === 0) await yieldUI();
      }
      batch.viewRows = null;
      setMessage(i18n("steam.libraryCustomName.clearDraftApplied", "已更新 $count$ 项草稿，点击“保存修改”后写入 Steam。", { count: changed }), "result");
      log.info("steam-sort-clear-draft-applied", "选中排序名称已清空至草稿", { operationId, action: part, count: changed });
    } catch (error) {
      log.error("steam-sort-clear-draft-failed", "清空排序名称草稿失败", { error, operationId, action: part });
      setMessage(error.message, "result");
    } finally {
      if (seq === batch.previewSeq) { batch.busy = false; refreshCounts(); renderModal(); }
    }
  }

  async function cmd(action) {
    if (action === "pause" || action === "resume") {
      if (batch.waitCmd) {
        return;
      }
      logCommandStart(action);
      batch.waitCmd = action;
      setMessage(action === "pause"
        ? i18n("steam.libraryCustomName.pausingSaveQueue", "正在暂停保存队列")
        : i18n("steam.libraryCustomName.resumingSaveQueue", "正在继续保存队列"));
      renderProgress();
    } else if (action === "cancel") {
      logCommandStart(action);
      const hadSaving = !!batch.saving;
      clearSaveWatch();
      batch.cancelled = true;
      batch.saving = false;
      batch.paused = false;
      batch.waitCmd = "";
      setMessage(i18n("steam.libraryCustomName.saveCancelled", "保存队列已取消"));
      if (!hadSaving) {
        renderProgress();
        return;
      }
    }
    try {
      await backend(action);
      if (action === "pause" || action === "resume") {
        batch.waitCmd = "";
        batch.paused = action === "pause";
        setMessage(batch.paused
          ? i18n("steam.libraryCustomName.savePaused", "保存队列已暂停")
          : i18n("steam.libraryCustomName.saveResumed", "保存队列继续执行"));
        renderProgress();
      }
    } catch (error) {
      if (action === "pause" || action === "resume") {
        batch.waitCmd = "";
      }
      setMessage(error?.message || String(error), "result");
      log.error("library-custom-name-command-failed", "库自定义名称保存队列命令失败", {
        operationId: batch.operationId || "",
        action,
        ...statsMeta(),
        error,
      });
      renderProgress();
    }
  }

  function applyProgress(data) {
    // 取消后仍可能收到旧队列的成功明细，不能把用户刚编辑的草稿标记成已保存
    if (!currentSave(data.rid)) return;
    if (data.stats) {
      batch.stats = { ...batch.stats, ...data.stats };
    }
    if (data.batch) {
      batch.steamBatch = data.batch;
    }
    if (data.action === "pause" || data.action === "resume" || data.type === "save-done") {
      batch.waitCmd = "";
    }
    const done = data.type === "save-done";
    batch.saving = !done && data.running !== false;
    batch.paused = !!data.paused;
    batch.summary = done ? true : batch.summary;
    if (done) {
      clearSaveWatch();
      const hasError = !!data.error || batch.stats.failed > 0 || batch.stats.uploadFail > 0;
      logByLevel(hasError ? "warn" : "info", hasError ? "library-custom-name-save-failed" : "library-custom-name-save-success", hasError ? "库自定义名称保存完成但存在失败项" : "库自定义名称保存完成", {
        operationId: batch.operationId || "",
        ...statsMeta(),
        durationMs: now() - (batch.saveStartedAt || now()),
        error: data.error || "",
      });
    }
    const b = data.batch || batch.steamBatch || {};
    const clear = batch.saveAction === "clear";
    if (done) {
      setMessage(data.error || (clear
          ? i18n("steam.libraryCustomName.clearQueueCompleted", "清空队列已完成")
          : i18n("steam.libraryCustomName.saveCompleted", "保存队列已完成")));
    } else if (data.action === "pause") {
      setMessage(clear
        ? i18n("steam.libraryCustomName.clearQueuePaused", "清空队列已暂停")
        : i18n("steam.libraryCustomName.savePaused", "保存队列已暂停"));
    } else if (data.action === "resume") {
      setMessage(clear
        ? i18n("steam.libraryCustomName.clearQueueResumed", "清空队列继续执行")
        : i18n("steam.libraryCustomName.saveResumed", "保存队列继续执行"));
    } else if (data.batchAction === "fast-unavailable") {
      setMessage(data.error || i18n("steam.libraryCustomName.fastWriteUnavailable", "Steam CloudStorage 快速写入不可用，保存队列已安全中止"));
    } else if (data.batchAction === "wait" || b.waiting) {
      setMessage(i18n(
        clear ? "steam.libraryCustomName.clearBatchWaiting" : "steam.libraryCustomName.writeBatchWaiting",
        clear
          ? "第 $batch$ 批清空完成，等待 Steam 云同步 $seconds$ 秒"
          : "第 $batch$ 批写入完成，等待 Steam 云同步 $seconds$ 秒",
        {
          batch: b.index || 1,
          seconds: Math.ceil((Number(b.waitMs) || 0) / 1000),
        },
      ));
    } else if (b.index) {
      setMessage(i18n(
        clear ? "steam.libraryCustomName.clearingBatch" : "steam.libraryCustomName.writingBatch",
        clear
          ? "正在清空 Steam 第 $batch$ 批 $written$/$max$"
          : "正在写入 Steam 第 $batch$ 批 $written$/$max$",
        {
          batch: b.index,
          written: b.written || 0,
          max: b.max || 500,
        },
      ));

    } else {
      setMessage(clear
        ? i18n("steam.libraryCustomName.clearingSteam", "正在清空 Steam 自定义排序名称")
        : i18n("steam.libraryCustomName.writingSteam", "正在写入 Steam"));
    }

    const items = Array.isArray(data.items) ? data.items : (data.item ? [data.item] : []);
    // 只更新成功回执对应行的待写入计数。预览跳过数不能覆盖保存队列自己的进度
    const queueStats = batch.stats;
    for (const item of items) {
      const row = batch.rowMap.get(Number(item.appid));
      if (row) {
        row.state = item.status || row.state;
        row.error = item.error || "";
        if (item.status === "success") {
          const next = item.mode === "clear" ? "" : text(row.want);
          updateLocalCustomName(row.appid, next);
          updateRowWrite(row, () => {
            row.custom = next;
            // 新一轮输入须以保存后的标签为基准，不能带回保存前的手工读音
            row.editor = undefined;
            row.conflict = false;
            if (item.mode === "clear") row.want = "";
            row.clearDraft = false;
            row.manual = false;
            row.mnemonicTouched = false;
            refreshRowSearch(row);
          }, false);
          keepRowState(row);
        }
        refreshProgressRow(row);
      }
    }
    batch.stats = queueStats;
    if (done) {
      refreshSavedRows();
      renderVisibleRows();
    } else {
      refreshSaveState();
    }
    if (!batch.progressClosed) {
      openProgress(batch.summary, false);
      renderProgressSoon(done);
    }
    if (!done) {
      scheduleSaveWatch();
    }
  }

  function useReading(row, pair) {
    const editor = editDraft(row);
    editor.setReading(pair);
    clearInvalid(row, "mnemonic");
    clearInvalid(row, "pinyin");
    editRow(row, editor.value);
  }

  function openReadings(button) {
    const row = batch.rowMap.get(Number(button.closest("tr").dataset.appid));
    let pair = rowReading(row);
    if (pair.error) { tableNotice(pair.error); return; }
    if (button.hasAttribute("data-lcn-regenerate")) { useReading(row, pair); return; }
    const doc = button.ownerDocument;
    const dialog = doc.createElement("dialog");
    const before = row.want;
    dialog.className = "st-lcn-readings";
    dialog.setAttribute("aria-label", i18n("steam.independentName.readingPreview", "拼音预览"));
    const groups = pair.groups.map(group => {
      const context = i18n("steam.independentName.readingPosition", "第 $n$ 个字：$context$", { n: group.index + 1, context: group.context });
      const options = group.options.map(option =>
        `<button type="button" data-lcn-index="${group.index}" value="${attr(option.value)}" aria-label="${attr(context + " · " + option.label)}" aria-pressed="${pair.parts[group.index] === option.value}">${esc(option.label)}</button>`
      ).join("");
      return `<div class="st-lcn-reading-options"><strong title="${attr(context)}">${esc(group.char)}</strong>${options}</div>`;
    }).join("");
    setTrustedTemplate(dialog, `<strong>${esc(pair.body)}</strong>${groups}<output>${esc(pair.mnemonic)} · ${esc(pair.pinyin)}</output>
      <footer><button type="button" class="st-lcn-btn" data-lcn-dismiss>${esc(i18n("common.cancel", "取消"))}</button>
      <button type="button" class="st-lcn-btn primary" data-lcn-apply>${esc(i18n("steam.independentName.readingApply", "替换全拼和助记符"))}</button></footer>`, "steam-sort-reading-preview");
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.addEventListener("click", event => {
      event.stopPropagation();
      const choice = event.target.closest("[data-lcn-index]");
      if (choice) {
        pair = window.SteamBuff.libraryCustomNameMnemonic.selectReading(pair, Number(choice.dataset.lcnIndex), choice.value);
        for (const option of dialog.querySelectorAll("[data-lcn-index]")) {
          option.setAttribute("aria-pressed", String(pair.parts[Number(option.dataset.lcnIndex)] === option.value));
        }
        dialog.querySelector("output").textContent = pair.mnemonic + " · " + pair.pinyin;
      } else if (event.target.closest("[data-lcn-apply]")) {
        dialog.close();
        if (row.want === before) useReading(row, pair);
        else tableNotice(bulkText("updated", "目标内容已更新，请关闭后重新打开操作窗。"));
      } else if (event.target === dialog || event.target.closest("[data-lcn-dismiss]")) dialog.close();
    });
    // 原生对话框置于表格滚动区域外，避免候选列表挤高虚拟行
    batch.element.querySelector("[data-lcn-content]").appendChild(dialog);
    dialog.showModal();
    const rect = button.getBoundingClientRect();
    const { innerHeight, innerWidth } = doc.defaultView;
    dialog.style.left = Math.max(8, Math.min(rect.right - dialog.offsetWidth, innerWidth - dialog.offsetWidth - 8)) + "px";
    const top = rect.bottom + dialog.offsetHeight + 12 < innerHeight ? rect.bottom + 4 : rect.top - dialog.offsetHeight - 4;
    dialog.style.top = Math.max(8, top) + "px";
  }

  function onModalClick(event) {
    if (event.target.closest(`#${ONE}, #${PROGRESS}, .st-lcn-bulk`)) return;
    if (batchOverlayOpen()) return;
    if (onTipClick(event)) {
      return;
    }
    closeTips(event.currentTarget);
    if (filterUI().click(event)) return;
    if (event.target.id === MODAL) {
      return;
    }
    if (event.target.closest("[data-lcn-close]")) {
      onModalCloseClick(event);
      return;
    }
    const readingButton = event.target.closest("[data-lcn-readings], [data-lcn-regenerate]");
    if (readingButton) { openReadings(readingButton); return; }
    const view = event.target.closest("[data-lcn-view]");
    if (view) {
      if (view.dataset.lcnView === batch.mode) return;
      // 两种视图只切换列配置和排序，共用同一份游戏草稿、勾选和筛选结果
      const { dialogWidth, dialogHeight, sort } = batch.tablePrefs;
      batch.mode = view.dataset.lcnView;
      Object.assign(batch.tablePrefs, { dialogWidth, dialogHeight });
      if (sort || batch.tablePrefs.sort) batch.viewRows = null;
      renderModal();
      saveTablePrefs();
      return;
    }
    if (event.target.closest("[data-lcn-table-reset]")) {
      batch.tablePrefs = TABLE[batch.mode].defaults(); batch.tableReady = true; batch.viewRows = null;
      resetVirtualScroll(); tableNotice(""); renderModal(); saveTablePrefs();
      void resizeBatchWindow(); return;
    }
    const menuButton = event.target.closest('[data-lcn-action="menu"]');
    if (menuButton) { toggleBatchMenu(menuButton); return; }
    if (event.target.closest("[data-lcn-action], [data-lcn-select]")) closeBatchMenu();
    const select = event.target.closest("[data-lcn-select]")?.dataset?.lcnSelect;
    if (select) {
      event.preventDefault();
      setSelection(select).catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "on-modal-click-failed", message: "处理名称编辑操作失败", level: "error", phase: "onModalClick" });});
      return;
    }
    const action = event.target.closest("[data-lcn-action]")?.dataset?.lcnAction;
    if (action === "edit-sort" || action === "edit-custom" || action === "edit-prefix") {
      openBulkEditor(action.slice(5));
    } else if (action === "query") {
      fetchCommunityNames().catch(error => {
        setMessage(error.message, "result");
        log.error("library-custom-name-preview-failed", "准备获取社区名称失败", { error });
      });
    } else if (action === "ai-generate" || action === "index-translate" || action === "microsoft-translate") {
      void generateBatchNames(action.split("-")[0]);
    } else if (action === "mnemonic" || action === "pinyin") {
      runMnemonic(action);
    } else if (action === "add-mnemonic" || action === "add-pinyin") {
      openBulkEditor(action.slice(4));
    } else if (action === "clear-prefix") {
      void clearSelectedNames("prefix");
    } else if (action === "clear-name") {
      void clearSelectedNames("name");
    } else if (action === "clear-mnemonic") {
      void clearSelectedNames("mnemonic");
    } else if (action === "clear-pinyin") {
      void clearSelectedNames("pinyin");
    } else if (action === "save") {
      save();
    } else if (action === "clear-selected") {
      clearSelectedNames();
    } else if (action === "import") {
      event.preventDefault();
      void openTransfer("import");
    } else if (action === "export") {
      event.preventDefault();
      void openTransfer("export");
    }
  }

  function onProgressClick(event) {
    const action = event.target.closest("[data-lcn-progress]")?.dataset?.lcnProgress;
    if (!action) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (action === "hide") {
      closeProgress();
      return;
    }
    if (action === "cancel") {
      closeProgressAsk().catch((error) => {
        globalThis.STLoggerFactory.reportError(error, { domain: "steam", feature: "library-custom-name", event: "on-progress-click-failed", message: "处理批量进度操作失败", level: "error", phase: "onProgressClick" });});
      return;
    }
    if (action === "pause" || action === "resume") {
      cmd(action);
    }
  }

  async function onModalChange(event) {
    if (event.target.closest(".st-lcn-bulk, [data-lin-transfer]")) return;
    if (filterUI().change(event)) return;
    if (event.target.matches("[data-lcn-select-all]")) { await setSelection(event.target.checked ? "all" : "none"); return; }
    const check = event.target.closest("[data-lcn-check]");
    if (check) {
      const appid = Number(check.dataset.lcnCheck);
      const row = batch.rowMap.get(appid);
      if (row) {
        updateRowWrite(row, () => {
          row.checked = !!check.checked;
        });
        keepRowState(row);
        refreshLive(row);
      }
      return;
    }

  }

  function onModalInput(event) {
    if (event.target.closest(".st-lcn-bulk, [data-lin-transfer]")) return;
    if (filterUI().input(event)) return;
    const search = event.target.closest("[data-lcn-search]");
    if (search) {
      batch.searchQuery = String(search.value || "");
      if (event.isComposing || batch.searchComposing) {
        return;
      }
      setSearchQuery(search.value);
      return;
    }
    const input = event.target.closest("[data-lcn-name], [data-lcn-field]");
    if (!input || (input.dataset.lcnField && event.isComposing)) return;
    const row = batch.rowMap.get(Number(input.closest("tr").dataset.appid));
    const id = input.dataset.lcnField;
    if (!id) {
      row.invalid = row.editor = undefined;
      editRow(row, input.value, input);
      return;
    }
    const editor = editDraft(row);
    const valid = setField(editor, id, input.value);
    if (!valid) row.invalid = { ...row.invalid, [id]: input.value };
    else clearInvalid(row, id);
    editRow(row, editor.value, input);
  }

  function clearInvalid(row, id) {
    if (!row.invalid) return;
    delete row.invalid[id];
    if (!Object.keys(row.invalid).length) row.invalid = undefined;
  }

  function editDraft(row) {
    // 连续输入沿用单款编辑器的标签位置，外部改写原文后才重新解析
    if (row.editor?.value !== row.want) row.editor = window.SteamBuff.libraryCustomNameMnemonic.sortDraft(row.want);
    return row.editor;
  }

  function setField(editor, id, value) {
    if (id === "prefix") return editor.setPrefix(value);
    if (id === "pinyin") return editor.setPinyin(value);
    if (id === "mnemonic") {
      const codes = window.SteamBuff.libraryCustomNameMnemonic.parseCodes(value);
      if (codes === null) return false;
      editor.setCodes(codes);
    } else editor.setName(value);
    return true;
  }

  function editRow(row, value, input) {
    updateRowWrite(row, () => {
      row.want = value;
      row.clearDraft = !text(row.want) && !!row.custom;
      const base = text(row.custom);
      row.manual = !!row.invalid || text(row.want) !== base;
      if (!row.manual) row.conflict = false;
      row.mnemonicTouched = false;

      row.state = "";
      row.error = "";
      refreshRowSearch(row);
    });
    keepRowState(row);
    refreshLive(row);
    const tr = batch.element.querySelector(`tr[data-appid="${row.appid}"]`);
    if (tr) syncRowFields(tr, row, input);
  }

  function onOwnerPagehide() { s.stop?.(); }

  function start(_api, _feature, _context, scope, drafts = new Map()) {
    if (s.started) {
      return { started: false, reason: "already-started" };
    }
    s.started = true;
    batch.drafts = drafts;
    s.scope = scope || null;
    s.resObs = new MutationObserver((items) => {
      for (const item of items) {
        if (item.attributeName === SETTINGS_ATTR) {
          refreshCloudAccess();
        } else {
          onQuery(item);
        }
      }
    });
    // 只监听响应和权益设置属性，不观察 DOM 子树。
    s.resObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: [RES_ATTR, SETTINGS_ATTR],
    });
    scope?.observer?.("response-attribute", s.resObs);
    onQuery();
    window.addEventListener("pagehide", onOwnerPagehide);
    s.stop = () => {
      if (!s.started || s.stopping) return;
      s.stopping = true;
      batch.windowSeq++; batch.opening = null; batch.prefsQueued = null;
      window.removeEventListener("pagehide", onOwnerPagehide);
      closeBulkEditor(true);
      batch.host?.stop(); batch.host = null;
      if (s.resObs) {
        s.resObs.disconnect();
        s.resObs = null;
      }
      if (s.ch && typeof s.ch.close === "function") {
        if (s.channelHandle) {
          const handle = s.channelHandle;
          s.channelHandle = null;
          handle.dispose();
        } else {
          s.ch.removeEventListener?.("message", onBackend);
        }
        s.ch.close();
        s.ch = null;
      }
      clearRuntimeTimer(batch, "progressTimer", "progressHandle");
      clearSaveWatch();
      clearRuntimeTimer(batch, "capacityTimer", "capacityHandle");
      clearSearchTimer();
      clearBatchAsyncState();
      batch.drafts = new Map();
      if (s.oneResolve) {
        s.oneResolve(false);
        s.oneResolve = null;
      }
      (s.oneElement || null)?.remove();
      s.oneElement = null;
      batch.element?.remove(); batch.element = null;
      batch.progressElement?.remove(); batch.progressElement = null;
      s.started = false;
      s.stopping = false;
      s.scope = null;
    };
    return { started: true, stop: s.stop, drafts, acceptSaved };
  }

  // 批量窗口归当前免费版菜单实例所有，关闭功能或切换版本时由同一作用域释放
  window.SteamBuff.steamSortBatch = Object.freeze({ start, open: openBatch });
})();
