/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 库自定义名称共用右键入口、单款弹窗及捐赠版批量编辑
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const ID = "library-independent-name";
  const CH = "__steam_library_independent_name_Ricky";
  const MODAL = "__RickyLibraryIndependentNameModal";
  const BATCH_MODAL = "__RickyLibraryIndependentNameBatchModal";
  // Steam 稳定版与新版的 FocusNavigationRoot、ContextMenuPosition 均由同一主窗口持有
  const MENU_HOST = "div._27qasW5wLU4h4nUgawpo1q, div.WNvEFTxTLLs-";
  const MENU_POSITION = "div._2yAm5LY_eu-Vg_52l0HFlM, div.vBujnFG7jC4-";
  const MENU_ENTRY_ATTR = "data-steam-buff-independent-name-entry";
  const REQ_ATTR = "data-steam-buff-user-names-request";
  const EDIT_ATTR = "data-steam-buff-user-names-edit";
  const RES_ATTR = "data-steam-buff-user-names-response";
  const PROGRESS_ATTR = "data-steam-buff-user-names-reference-progress";
  const SYNC_HOLD_ATTR = "data-steam-buff-user-names-sync-hold";
  const ACCESS_ATTR = "data-steam-buff-user-names-access-revision";
  const SYNC_STATUS_EVENT = "steam-buff-user-name-sync-status";
  const PINYIN_LIB = "vendor/pinyin-pro/index.js";
  const MNEMONIC_CORE = "steam/features/library-custom-name/mnemonic.js";
  const TABLE_LIB = "steam/shared/name-table.js";
  const TABLE = window.STNameTable;
  const ROW_HEIGHT = 44;
  const VIEWPORT_HEIGHT = 420;
  const OVERSCAN = 8;
  const V1_ALIAS_MAX = 10;
  const SEARCH_MS = 180;
  const READINGS_MS = 300;
  const BULK_LABELS = Object.freeze({
    menu: "批量操作", add: "添加", generate: "生成", clear: "清空", selection: "选择", other: "其他",
    name: "修改名称", aliases: "添加别名", mnemonic: "添加助记符", pinyin: "添加拼音全拼",
    "generate-mnemonic": "生成助记符", "generate-pinyin": "生成拼音全拼",
    "clear-name": "清空自定义名称", "clear-sort": "清空自定义排序名称", "clear-aliases": "清空别名", "clear-mnemonic": "清空助记符", "clear-pinyin": "清空拼音全拼",
    cancelSelection: "取消全选", selectFirst: "请先勾选游戏", replace: "查找替换", sequence: "序号格式", insert: "新增内容", manual: "手动编辑",
    find: "查找关键词", value: "新增内容", replacement: "替换为", type: "序号类型", start: "起始序号", prefix: "前缀", suffix: "后缀",
    number: "数字", chinese: "中文数字", lower: "英文小写", upper: "英文大写", insertType: "新增类型", text: "文本", position: "新增位置", before: "名称前", after: "名称后",
    original: "自定义名称为空时使用原名称", old: "修改前", next: "修改后", unset: "未设置", apply: "应用修改", calculating: "正在计算预览…",
    summary: "已选 $total$ 款 · 修改 $changed$ 款 · 无变化 $unchanged$ 款 · 无效 $invalid$ 款",
    applied: "已修改 $n$ 款，请点击保存修改。", updated: "目标内容已更新，请关闭后重新打开操作窗。",
    invalidSequence: "起始序号必须是正整数，且整个序号范围不能超出精确整数范围。", tooLong: "内容超过输入长度上限。",
    aliasLimit: "每个游戏最多 10 个别名，请先处理满额游戏。", nameRequired: "请先设置自定义名称，再保存助记符或拼音。",
    sortClearWarning: "保存后将清空 Steam 自定义排序名称，保留云端名称、别名和读音。",
    originalMissing: "Steam 原名称不可用。", clearWarning: "清空自定义名称会同时清空助记符、拼音及其锁状态，保留别名。",
    overwriteWarning: "请核对修改后内容；应用会替换已有目标字段，包括手工锁定的内容。", noGeneration: "未生成内容，保留原值。",
    failed: "批量操作失败，请重试。", clearedLock: "清空后锁定该辅助字段，名称变化时不自动补回。",
  });

  function bulkText(key, params) {
    if (key === "clear-sort") return i18n("steam.libraryCustomName.clearAllParts", BULK_LABELS[key]);
    if(key === "sort") return i18n("steam.libraryCustomName.editSortNames","修改自定义排序名称");
    return i18n(`steam.independentName.bulk.${key}`, BULK_LABELS[key], params);
  }

  function i18n(key, fallback, params) {
    return globalThis.STI18n.text(key, fallback, params);
  }

  const log = window.STLoggerFactory.createLogger("steam", ID);
  const dom = window.STDomUtils || {};
  const VIRTUAL = window.SteamBuff?.virtualList || window.STVirtualList;

  function text(value) {
    return String(value || "").trim();
  }

  function assetUrl(path) {
    return window.SteamBuff?.path?.url ? window.SteamBuff.path.url(path) : path;
  }

  function iconHtml(path, className, label = "") {
    return `<img class="${className}" src="${esc(assetUrl(path))}" alt="${esc(label)}" aria-hidden="${label ? "false" : "true"}" draggable="false">`;
  }

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setHtml(el, html, reason) {
    if (dom.setTrustedHTML && dom.trustedHTML) {
      dom.setTrustedHTML(el, dom.trustedHTML(html, reason));
      return;
    }
    el.textContent = "";
  }

  function postReq(data) {
    document.documentElement?.setAttribute(data.type === "table-settings-get" || data.type === "table-settings-save" ? TABLE.REQUEST : REQ_ATTR, JSON.stringify({
      script: ID,
      side: "page",
      rid: data.rid || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      ...data,
      time: Date.now(),
    }));
  }

  function sameAliases(left, right) {
    const aliases = (value) => JSON.stringify(Array.isArray(value?.aliases) ? value.aliases.slice().sort() : []);
    return aliases(left) === aliases(right);
  }

  function sameNameDraft(left, right) {
    return String(left?.custom_name || "") === String(right?.custom_name || "")
      && String(left?.mnemonic || "") === String(right?.mnemonic || "")
      && String(left?.pinyin || "") === String(right?.pinyin || "")
      && (left?.mnemonic_locked === true) === (right?.mnemonic_locked === true)
      && (left?.pinyin_locked === true) === (right?.pinyin_locked === true)
      && sameAliases(left, right);
  }

  const aliasKey = value => value.replace(/\p{White_Space}/gu, "").toLowerCase();
  function aliasError(value) {
    if (Array.from(value).length > 100 || Array.from(aliasKey(value)).length > 128 || /[<>\p{Cc}]/u.test(value))
      return i18n("buff.aliasInvalid", "别名最多 100 个字符，不能含尖括号或控制字符");
    return "";
  }

  function hasAlias(aliases, value, except = -1) {
    const key = aliasKey(value);
    return aliases.some((item, index) => index !== except && aliasKey(item) === key);
  }

  function adoptDrafts(drafts, cloudFor) {
    const next = new Map();
    for (const [appid, draft] of drafts) {
      if (!draft?.edited) {
        continue;
      }
      next.set(appid, {
        ...draft,
        conflict: !sameNameDraft(draft.base, cloudFor(appid)),
      });
    }
    return next;
  }

  let bridgeTail = Promise.resolve();
  // 布局使用独立属性槽，只串行化布局读写，不阻塞原有名称查询或 AI 生成。
  function request(type, extra = {}, timeoutMs = type === "snapshot" ? 52_000 : 20_000, signal, onProgress) {
    if (type !== "table-settings-get" && type !== "table-settings-save") return sendRequest(type, extra, timeoutMs, signal, onProgress);
    const task = bridgeTail.then(() => sendRequest(type, extra, timeoutMs, signal));
    bridgeTail = Promise.allSettled([task]);
    return task;
  }
  function sendRequest(type, extra = {}, timeoutMs = 20000, signal, onProgress) {
    const responseAttribute = type === "table-settings-get" || type === "table-settings-save" ? TABLE.RESPONSE : RES_ATTR;
    const rid = extra.rid || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return new Promise((resolve, reject) => {
      let observer = null;
      let sent = false;
      const cancelTranslation = () => {
        if (sent && (type === "microsoft-translate" || type === "index-translate")) postReq({ type: "cancel-" + type, rid });
      };
      const timer = window.setTimeout(() => {
        finish(false, { error: i18n("steam.independentName.timeout", "名称服务响应超时") });
        cancelTranslation();
      }, timeoutMs);
      const onAbort = () => {
        finish(false, { error: i18n("common.cancel", "取消") });
        cancelTranslation();
      };
      function finish(ok, payload) {
        window.clearTimeout(timer);
        observer?.disconnect();
        signal?.removeEventListener("abort", onAbort);
        if (ok) resolve(payload);
        else reject(Object.assign(new Error(payload?.error || i18n("steam.independentName.requestFailed", "名称请求失败")), {
          code: type === "ai-generate" && payload?.invalidName === true ? "AI_GAME_NAME_INVALID" : payload?.code,
          requestId: payload?.requestId, errorCode: payload?.errorCode,
          ...(type === "resolve-name" && payload?.resolutionConfirmed === true && { resolutionConfirmed: true }),
        }));
      }
      function read(attribute) {
        try {
          return JSON.parse(document.documentElement?.getAttribute(attribute) || "{}");
        } catch {
          return {};
        }
      }
      let completed = 0;
      const isReply = body => body.script === ID && body.side === "content" && body.rid === rid;
      observer = new MutationObserver((records) => {
        if (records.some(record => record.attributeName === responseAttribute)) {
          const body = read(responseAttribute);
          if (isReply(body)) { finish(body.ok === true, body); return; }
        }
        if (!onProgress || !records.some(record => record.attributeName === PROGRESS_ATTR)) return;
        const progress = read(PROGRESS_ATTR);
        if (isReply(progress) && Number.isSafeInteger(progress.completed) && progress.completed > completed && progress.completed <= extra.appids.length) {
          completed = progress.completed;
          onProgress(completed);
        }
      });
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: onProgress ? [responseAttribute, PROGRESS_ATTR] : [responseAttribute],
      });
      if (signal?.aborted) { onAbort(); return; }
      signal?.addEventListener("abort", onAbort, { once: true });
      postReq({ type, rid, ...extra });
      sent = true;
    });
  }

  // 未保存的编辑只在本页面内按账号暂存，重新启用权益或切回原账号时可以继续编辑。
  const accountDrafts = window.SteamBuff.nameAccountDrafts ??= new Map();
  function start(api, _feature, _context, scope, free = false) {
    const sortChannelId = free ? "library-custom-name" : ID;
    const modes = window.STConfig.libraryNameMode.values;
    const mode = free ? modes.STEAM_SORT : modes.INDEPENDENT;
    let freeBatch;
    // 只在同一主窗口的显式切换中接续未保存的批量排序草稿，账号或权限变更后不接续
    let parkedSorts;
    let parkedAccess;
    const old = window.__SteamBuffLibraryIndependentNameUi;
    if (old?.started) {
      return { started: false, reason: "already-started", stop: old.stop };
    }

    // 编译结果归属规则对象，编辑副本不会覆盖已生效规则
    const filterExpressions = new WeakMap();
    const state = {
      started: true,
      ch: typeof BroadcastChannel === "function" ? new BroadcastChannel(free ? "__steam_library_custom_name_Ricky" : CH) : null,
      rows: [],
      rowsByAppid: new Map(),
      filtered: [],
      filteredIds: new Set(),
      filteredSelected: 0,
      snapshot: { items: {}, count: 0, quota: -1 },
      syncRetry: null,
      meta: { options: {}, capabilities: {} },
      drafts: new Map(),
      search: "",
      searchNeedle: "",
      searchAppids: null,
      searchTimer: 0,
      selected: new Set(),
      selectedDrafts: new Set(),
      filters: [],
      filterAppids: null,
      filterDraft: null,
      filterSession: null,
      filterPicker: null,
      filterPickerAnchor: null,
      nameRun: null,
      nameProgress: null,
      referencePending: null,
      referenceSession: null,
      virtual: VIRTUAL?.createVirtualWindow?.({
        rowHeight: ROW_HEIGHT,
        viewportHeight: VIEWPORT_HEIGHT,
        overscan: OVERSCAN,
      }) || null,
      scrollTop: 0,
      busy: false,
      message: "",
      transfer: null,
      importSelection: new Set(),
      singleSession: null,
      currentGame: null,
      singleAiRun: null,
      singleBusy: false,
      singleMessage: "",
      opener: null,
      aliasPending: new Map(),
      aliasEditor: null,
      aliasSession: null,
      singleReading: null,
      singleReadingPreview: null,
      singleReadingSession: null,
      batchReadings: new Map(),
      batchReadingTimer: 0,
      batchSaving: false,
      nativeSort: new Map(),
      nativeDirty: new Set(),
      dirtyRows: new Set(),
      nativeJob: null,
      nativeReads: new Map(),
      batchGeneration: 0,
      tablePrefs: TABLE.defaults(),
      tableReady: false,
      tableControl: null,
      tableMessage: "",
      sortBlocked: false,
      readingTimer: 0,
      actionsMenu: null,
      bulk: null,
      bulkSession: null,
      contextMenu: null,
      contextMenuGeneration: 0,
      menuObserver: null,
      menuHost: null,
      menuLabels: null,
      menuFrame: 0,
      menuErrorReported: false,
      closedMenuBox: null,
    };
    let painted = null;
    let syncHoldObserver = null, syncHoldText = "", rowStatus = null, singleStatus = null;
    let conversion = null, readingPopup = null;
    let batchAccess = null, batchOwner = "", draftOwner = "", batchRefresh = null;
    let libsTask = null;
    let tableTask = null, prefsQueued = null, prefsSaving = null;

    const tableText = (key, fallback, params) => i18n(`steam.independentName.table.${key}`, fallback, params);
    function resultNotice(message, single = false) {
      if (!state.started) return;
      if (single) state.singleMessage = "";
      else state.message = "";
      const host = single ? document.body : batchDocument().body;
      void window.STFeedback.show(host, { message });
    }

    function tableNotice(message, progress = false) {
      if (!state.started) return;
      if (message && !progress) resultNotice(message);
      state.tableMessage = progress ? message : "";
      const notice = state.batchElement?.querySelector("[data-lin-table-status]");
      if (notice) { notice.textContent = state.tableMessage; notice.hidden = !state.tableMessage; }
    }
    function saveTablePrefs() {
      prefsQueued = { value: TABLE.parse(state.tablePrefs), operationId: `name-table-${Date.now()}-${Math.random().toString(36).slice(2)}` };
      if (prefsSaving) return;
      prefsSaving = (async () => {
        while (prefsQueued) {
          const { value, operationId } = prefsQueued;
          prefsQueued = null;
          try {
            await request("table-settings-save", { value, operationId });
            tableNotice("");
            log.info("independent-name-table-saved", "名称表格展示配置已保存至本地", { operationId, columns: value.order.length });
          } catch (error) {
            const detail = error.message;
            tableNotice(tableText("saveFailed", "表格设置未能保存：$error$", { error: detail }));
            log.error("independent-name-table-save-failed", "名称表格本地展示配置保存失败", { error, operationId });
          }
        }
      })().finally(() => { prefsSaving = null; });
    }
    async function loadTableLib() {
      if (window.SteamBuff.nameTable && window.SteamBuff.nativeWindow && window.STNameEdit) return;
      if (!tableTask) tableTask=(async()=>{
        for (const path of [TABLE_LIB,"steam/shared/native-window.js","shared/name-edit.js"]) {
          await new Promise((resolve,reject)=>{
            const script=document.createElement("script"); script.src=api.path.url(path);
            script.onload=()=>{script.remove();resolve();};
            script.onerror=()=>{script.remove();reject(new Error(path));};
            document.documentElement.appendChild(script);
          });
        }
      })();
      try { await tableTask; } finally { tableTask=null; }
    }
    function attachTable(modal) {
      state.tableControl?.stop();
      if (!window.SteamBuff.nameTable) return;
      state.tableControl = window.SteamBuff.nameTable.create({
        root: modal, model: TABLE, prefs: state.tablePrefs,
        enabled: () => state.tableReady && !state.busy && !state.batchSaving,
        onChange(value) { state.tablePrefs = value; saveTablePrefs(); },
        onSort(id) {
          const next = TABLE.nextSort(state.tablePrefs.sort, id);
          if (next?.id === "sort" && state.filtered.some(row => !state.nativeSort.get(row.appid)?.ready)) {
            tableNotice(tableText("sortUnavailable", "部分 Steam 排序名称尚未读取成功，请先重新读取。"));
            return;
          }
          state.tablePrefs.sort = next;
          state.tableControl?.update(state.tablePrefs);
          sortRows();
          modal.querySelector("[data-lin-scroll]").scrollTop = 0;
          renderTable(); refreshTableHeaders(); saveTablePrefs();
        },
        reportError(error) {
          tableNotice(tableText("actionFailed", "表格操作失败：$error$", { error: error.message }));
          log.error("independent-name-table-action-failed", "名称表格拖拽收尾失败", { error });
        },
      });
      refreshTableHeaders();
    }
    function headersHtml() {
      return `<th scope="col" class="st-lin-check"><input type="checkbox" data-lin-select-all aria-label="${esc(i18n("steam.independentName.selectAll", "全选"))}"></th>${state.tablePrefs.order.map(id => {
        const column = TABLE.columns.find(column => column.id === id);
        const title = i18n(`steam.independentName.${column.label}`, column.title);
        const label = tableText("sortCycle", "$name$：点击循环升序、降序、不排序", { name: title });
        const icon = `<svg viewBox="224 0 576 1024" aria-hidden="true" focusable="false"><path data-lin-sort-indicator="asc" fill="currentColor" d="${TABLE.icons.sort.asc}"></path><path data-lin-sort-indicator="desc" fill="currentColor" d="${TABLE.icons.sort.desc}"></path></svg>`;
        return `<th scope="col" data-lin-col="${id}"><div class="st-lin-column-header"><button type="button" data-lin-col-sort="${id}" title="${esc(tableText("headerHint", "点击排序；拖动更换列位置；Alt + 左右键移动列"))}"><span>${esc(title)}</span></button><span data-lin-sort-mark><button type="button" data-lin-sort-toggle="${id}" aria-label="${esc(label)}" title="${esc(label)}">${icon}</button></span></div><span data-lin-col-resize="${id}" tabindex="0" role="separator" aria-orientation="vertical" aria-label="${esc(tableText("resizeColumn", "调整 $name$ 列宽", { name: title }))}"></span></th>`;
      }).join("")}`;
    }
    function refreshTableHeaders() {
      const modal = state.batchElement;
      if (!modal) return;
      const sorted = state.tablePrefs.sort;
      for (const th of modal.querySelectorAll("th[data-lin-col]")) {
        const active = !state.sortBlocked && sorted?.id === th.dataset.linCol;
        if (active) th.setAttribute("aria-sort", sorted.direction === "asc" ? "ascending" : "descending");
        else th.removeAttribute("aria-sort");
      }
    }
    function sortRows() {
      const order = state.tablePrefs.sort;
      state.sortBlocked = false;
      if (order?.id === "sort" && state.filtered.some(row => !state.nativeSort.get(row.appid)?.ready)) {
        state.sortBlocked = true;
        tableNotice(tableText("sortUnavailable", "部分 Steam 排序名称尚未读取成功，请先重新读取。"), true);
        state.filtered.sort((a, b) => a.tableIndex - b.tableIndex);
        return;
      }
      if (!order) { state.filtered.sort((a, b) => a.tableIndex - b.tableIndex); return; }
      const compare = new Intl.Collator(document.documentElement.lang || undefined, { numeric: true, sensitivity: "base" });
      const value = row => {
        if (order.id === "appid") return row.appid;
        if (order.id === "official") return row.official_name;
        if (order.id === "sort") return state.nativeSort.get(row.appid)?.value;
        const draft = draftOf(row.appid);
        return order.id === "alias" ? draft.aliases : draft[{ custom: "custom_name", mnemonic: "mnemonic", pinyin: "pinyin" }[order.id]];
      };
      const values = new Map(state.filtered.map(row => [row.appid, value(row)]));
      state.filtered.sort((a, b) => {
        const left = values.get(a.appid), right = values.get(b.appid);
        const emptyLeft = left === "" || left === undefined || (order.id === "alias" && !left.length), emptyRight = right === "" || right === undefined || (order.id === "alias" && !right.length);
        if (emptyLeft !== emptyRight) return emptyLeft ? 1 : -1;
        let result = 0;
        if (!emptyLeft && order.id === "alias") {
          for (let index = 0; index < Math.min(left.length, right.length); index++) {
            result = compare.compare(left[index], right[index]);
            if (result) break;
          }
          if (!result) result = left.length - right.length;
        } else if (!emptyLeft) result = order.id === "appid" ? left - right : compare.compare(left, right);
        return result ? result * (order.direction === "asc" ? 1 : -1) : a.appid - b.appid;
      });
    }
    function syncNativeDirty(appid) {
      const value = state.nativeSort.get(appid);
      if (value?.edited) state.nativeDirty.add(appid); else state.nativeDirty.delete(appid);
      syncSelectedDraft(appid);
    }
    function adoptNative(row) {
      const previous = state.nativeSort.get(row.appid);
      if (typeof row.native_sort_name !== "string") {
        state.nativeSort.set(row.appid, { ...previous, ready: false, error: row.native_sort_error || tableText("missing", "Steam 排序名称数据不可用，请重新读取。") });
        return;
      }
      if (previous?.edited && previous.value !== row.native_sort_name) {
        previous.ready = true;
        if (previous.initial !== row.native_sort_name) previous.error = i18n("steam.nativeSortName.conflict", "Steam 排序名称已在其他位置修改，请重新读取后再保存。");
      } else state.nativeSort.set(row.appid, { initial: row.native_sort_name, value: row.native_sort_name, ready: true, edited: false, error: "" });
      syncNativeDirty(row.appid);
    }
    function nativeCell(appid) {
      const sort = state.nativeSort.get(appid);
      return `<input class="st-lin-native-sort" aria-invalid="${!!sort?.error}" title="${esc(sort?.error)}" data-lin-native-sort type="text" value="${esc(sort?.value ?? "")}" ${sort?.ready && !sort.loading ? "" : "disabled"}>`;
    }
    async function reloadNative(appid) {
      const sort = state.nativeSort.get(appid), generation = state.batchGeneration;
      if (!sort || sort.loading) return;
      const controller = new AbortController();
      state.nativeReads.set(appid, controller);
      sort.loading = true;
      renderTable();
      try {
        const result = await sortRequest("sort-read", { appid }, controller.signal);
        if (generation !== state.batchGeneration || !state.started) return;
        sort.initial = result.name;
        if (!sort.edited) sort.value = result.name;
        sort.edited = sort.value !== sort.initial;
        sort.ready = true; sort.error = "";
        syncNativeDirty(appid);
        sortRows();
      } catch (error) {
        if (generation !== state.batchGeneration || !state.started || controller.signal.aborted) return;
        sort.ready = false; sort.error = error.message;
        resultNotice(error.message);
        log.error("native-sort-table-reread-failed", "批量表格重新读取排序名称失败", { error, appid });
      } finally {
        if (state.nativeReads.get(appid) === controller) { state.nativeReads.delete(appid); sort.loading = false; }
        if (generation === state.batchGeneration && state.started) renderTable();
      }
    }
    function nativeCommand(action) {
      const job = state.nativeJob;
      if (job) state.ch.postMessage({ script: ID, side: "ui", type: "sort-batch-" + action, rid: job.rid });
    }

    function saveNativeBatch(items, operationId, onProgress, converting = false) {
      const rid = `sort-batch-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const controller = new AbortController();
      const targets = new Map(items.map(item => [item.appid, item]));
      state.nativeJob = { rid, controller, paused: false };
      return new Promise((resolve, reject) => {
        let remainingMs = 20000 + Math.ceil(items.length / 500) * 42000;
        let startedAt = performance.now();
        const timeout = () => finish(new Error(tableText("batchTimeout", "Steam 批量保存结果未确认，请重新读取后确认。")));
        let timer = window.setTimeout(timeout, remainingMs);
        const abort = () => finish(new DOMException(i18n("common.cancel", "取消"), "AbortError"));
        // 暂停回执冻结剩余等待额度；重复进度不重置计时，恢复仍受原超时约束。
        function updatePaused(paused) {
          const job = state.nativeJob;
          if (job?.rid !== rid || job.paused === paused) return;
          job.paused = paused;
          if (paused) {
            window.clearTimeout(timer);
            remainingMs = Math.max(0, remainingMs - (performance.now() - startedAt));
          } else {
            startedAt = performance.now();
            timer = window.setTimeout(timeout, remainingMs);
          }
        }
        function cleanup() {
          window.clearTimeout(timer); state.ch.removeEventListener("message", receive); controller.signal.removeEventListener("abort", abort);
          if (state.nativeJob?.rid === rid) state.nativeJob = null;
        }
        function markFailure(error) {
          if (error.name === "AbortError") return;
          for (const appid of targets.keys()) {
            const sort = state.nativeSort.get(appid);
            if (sort?.edited && !sort.error) sort.error = error.message;
          }
        }
        function finish(error, value) {
          if (error) markFailure(error);
          cleanup();
          if (error) reject(error); else resolve(value);
        }
        function receive(event) {
          const data = event.data;
          if (data?.script !== ID || data.side !== "backend" || data.rid !== rid) return;
          if (data.type === "sort-batch-save-result" && data.ok !== true) { finish(new Error(data.error)); return; }
          if (data.type !== "sort-batch-save-progress" && data.type !== "sort-batch-save-done") return;
          for (const result of data.items || []) {
            const target = targets.get(result.appid), sort = state.nativeSort.get(result.appid);
            if (!target || !sort) continue;
            if (result.status === "success") {
              // 转换清理不预先写主表草稿，逐项收到成功回执才更新输入框
              if (converting && !sort.edited && sort.value === target.expected) sort.value = target.name;
              sort.initial = target.name;
              sort.edited = sort.value !== sort.initial;
              sort.error = "";
            } else if (result.status === "failed" && !converting) sort.error = result.error;
            syncNativeDirty(result.appid);
          }
          updatePaused(data.paused === true);
          onProgress(data);
          if (data.type === "sort-batch-save-done") finish(null, data);
        }
        state.ch.addEventListener("message", receive); controller.signal.addEventListener("abort", abort, { once: true });
        try { state.ch.postMessage({ script: ID, side: "ui", type: "sort-batch-save", rid, items, operationId }); }
        catch (error) { markFailure(error); cleanup(); reject(error); }
      });
    }

    function cloudOf(appid, snapshot = state.snapshot) {
      const row = snapshot.items?.[String(appid)] || snapshot.items?.[appid] || {};
      return {
        custom_name: text(row.custom_name),
        aliases: Array.isArray(row.aliases) ? row.aliases.slice() : [],
        mnemonic: text(row.mnemonic),
        pinyin: text(row.pinyin),
        mnemonic_locked: row.mnemonic_locked === true,
        pinyin_locked: row.pinyin_locked === true,
      };
    }

    function aliasLimitReached(aliases) {
      return !state.snapshot.userId.startsWith("V2:") && aliases.length >= V1_ALIAS_MAX;
    }

    function draftOf(appid) {
      const draft = state.drafts.get(appid);
      if (draft?.edited) {
        return draft;
      }
      return cloudOf(appid);
    }

    // 记录用户开始编辑时看到的版本。其他窗口后来推进账号同步进度时不能替换它
    function draftBase(appid) {
      if (!state.snapshot.userId?.startsWith("V2:")) return {};
      return { baseRevision: state.drafts.get(appid)?.baseRevision ?? String(state.snapshot.revision) };
    }

    function ensureEdited(appid) {
      const current = state.drafts.get(appid);
      if (current?.edited) {
        return current;
      }
      const cloud = cloudOf(appid);
      const draft = {
        ...cloud,
        aliases: cloud.aliases.slice(),
        edited: true,
        conflict: false,
        base: cloud,
        ...draftBase(appid),
      };
      state.drafts.set(appid, draft);
      reportEdits();
      syncSelectedDraft(appid);
      return draft;
    }

    // 维护勾选与草稿的交集，输入时只更新当前 AppID，避免逐字遍历勾选集合
    function syncSelectedDraft(appid) {
      const draft = state.drafts.get(appid);
      const edited = draft?.edited || state.nativeSort.get(appid)?.edited;
      if (edited) state.dirtyRows.add(appid); else state.dirtyRows.delete(appid);
      if (state.selected.has(appid) && edited) {
        state.selectedDrafts.add(appid);
        return draft?.edited ? draft : null;
      }
      state.selectedDrafts.delete(appid);
      return null;
    }

    function syncSelectedDrafts() {
      state.selectedDrafts.clear();
      for (const appid of state.selected) syncSelectedDraft(appid);
    }

    // 只在独立名称草稿从无到有或全部清除时通知隔离上下文，不传递编辑内容
    let editing = false;
    function reportEdits() {
      const next = state.drafts.size > 0;
      if (!draftOwner || editing === next) return;
      editing = next;
      document.documentElement.setAttribute(EDIT_ATTR, JSON.stringify({ owner: draftOwner, editing }));
    }

    function parkDrafts() {
      if (!draftOwner) return;
      if (state.drafts.size || state.nativeDirty.size) {
        const sorts = new Map();
        for (const id of state.nativeDirty) sorts.set(id, { ...state.nativeSort.get(id), loading: false });
        accountDrafts.set(draftOwner, { names: state.drafts, sorts, selected: new Set(state.selectedDrafts) });
      } else accountDrafts.delete(draftOwner);
    }

    function adoptSnapshot(snapshot) {
      if (snapshot) {
        const owner = snapshot.userId || "";
        if (owner !== draftOwner) {
          parkDrafts();
          const edits = accountDrafts.get(owner);
          accountDrafts.delete(owner);
          state.drafts = edits?.names || new Map();
          state.nativeSort = edits?.sorts || new Map();
          state.nativeDirty = new Set(state.nativeSort.keys());
          state.selected = edits?.selected || new Set();
          state.importSelection.clear();
          draftOwner = owner;
          editing = state.drafts.size > 0;
        }
        state.snapshot = snapshot;
        if (snapshot.meta && typeof snapshot.meta === "object") state.meta = snapshot.meta;
      }
      state.drafts = adoptDrafts(state.drafts, cloudOf);
      reportEdits();
      state.dirtyRows = new Set([...state.drafts.keys(), ...state.nativeDirty]);
      syncSelectedDrafts();
      refreshSyncHold();
    }

    function captureBatchAccess() {
      const owner = batchOwner, generation = state.batchGeneration, access = batchAccess;
      return () => !!owner && state.started && generation === state.batchGeneration && owner === batchOwner && owner === state.snapshot.userId
        && state.snapshot.allowed === true && access === document.documentElement.getAttribute(ACCESS_ATTR);
    }
    const accessMessage = () => i18n("steam.independentName.transfer.accessChanged", "账号或名称权限已变化，请重新打开名称窗口。");
    function endBatchAccess() {
      closeBatchModal();
      void window.STFeedback.show(document.body, { message: accessMessage() });
    }

    function css() {
      api.styles?.ensureFeatureStyle?.(ID);
    }

    function batchDocument() { return state.batchElement?.ownerDocument || document; }
    function batchWindow() { return batchDocument().defaultView; }
    function closeBatchModal() {
      if (state.batchHost?.kind()) state.batchHost.close("close", true);
      else finishBatchClose();
    }
    function finishBatchClose() {
      rowStatus?.close();
      state.batchGeneration++;
      state.batchOpening=false;
      batchOwner = "";
      batchRefresh = null;
      state.batchSaving = false;
      syncHoldObserver?.disconnect();
      syncHoldObserver = null;
      syncHoldText = "";
      state.syncRetry?.abort();
      state.syncRetry = null;
      state.tableControl?.stop(); state.tableControl = null;
      for (const [appid, controller] of state.nativeReads) {
        controller.abort();
        const sort = state.nativeSort.get(appid);
        if (sort) sort.loading = false;
      }
      state.nativeReads.clear();
      if (state.nativeJob) {
        nativeCommand("cancel");
        state.nativeJob.controller.abort();
      }
      closeTransfer();
      transferUI?.stop(); transferUI=null;
      closeActionsMenu(false);
      closeBulkEditor();
      closeFilterEditor();
      closeReferenceConfirm();
      if (state.nameRun) {
        if (state.nameRun.rid) postReq({ type: "cancel-reference", rid: state.nameRun.rid });
        state.nameRun.controller.abort();
        state.nameRun = null;
      }
      state.nameProgress?.close();
      state.nameProgress = null;
      window.clearTimeout(state.batchReadingTimer);
      state.batchReadings.clear();
      closeAliasEditor();
      closeReadingPopup();
      closeConversion(true);
      state.aliasPending.clear();
      state.filters = [];
      state.filterAppids = null;
      state.filterDraft = null;
      state.search = "";
      state.searchNeedle = "";
      state.searchAppids = null;
      state.meta = { options: {}, capabilities: {} };
      painted = null;
      const modal = state.batchElement;
      if (modal) {
        modal.hidden = true;
      }
    }

    function escapeBatch() {
      if (rowStatus?.close(true)) return true;
      if(state.tableControl?.cancelGesture())return true;
      if (readingPopup) closeReadingPopup(true);
      else if (state.aliasEditor) closeAliasEditor();
      else if (conversion) closeConversion();
      else if (state.transfer) closeTransfer();
      else if (state.bulk) closeBulkEditor();
      else if (state.filterPicker) closeFilterPicker();
      else if (state.filterDraft) closeFilterEditor();
      else if (state.actionsMenu) closeActionsMenu();
      else if (state.referencePending) closeReferenceConfirm();
      else closeBatchModal();
      return true;
    }

    function createBatchHost(trigger) {
      const geometry = () => {
        const width = Math.min(state.tablePrefs.dialogWidth, screen.availWidth - 48);
        const height = Math.min(state.tablePrefs.dialogHeight, screen.availHeight - 64);
        return { width, height, x: Math.round((innerWidth-width)/2), y: Math.round((innerHeight-height)/2) };
      };
      return window.SteamBuff.nativeWindow.create({
        id: "SteamBuffIndependentNameBatch", trigger, log, follow: false, resizable: true,
        canResize: () => state.tableReady && !state.batchSaving,
        onBoundsChanged({width,height}) {
          state.tablePrefs.dialogWidth=width; state.tablePrefs.dialogHeight=height;
          state.tableControl?.update(state.tablePrefs); saveTablePrefs();
        },
        mainPopup: manager => Array.from(manager.GetPopups()).find(popup => popup.title === "Steam"),
        css: () => "html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:var(--st-color-steam-property-window)}#popup_target{width:100%;height:100%}",
        prepareDocument(host) {
          host.doc.documentElement.dataset.steamNameBatchWindow="true";
          api.styles.ensureFeatureStyle(ID,{target:host.doc.head});
        },
        geometry,
        params() { const size=geometry(); return {title:i18n("steam.independentName.batchTitle","Steam Buff · 批量设置自定义名称"),modal:false,dimensions:{width:size.width,height:size.height,left:screenX+size.x,top:screenY+size.y}}; },
        onResize() { rowStatus?.close(); state.tableControl?.beforeRender(); closeActionsMenu(false); renderTable("scroll"); },
        onEscape: escapeBatch,
        beforeClose: finishBatchClose,
        onClosed(_kind,reason) { if(reason==='native-close'&&state.batchSaving) log.info("independent-name-window-closed","名称批量原生窗口已关闭",{saving:state.batchSaving}); },
        reportFailure(error,phase) {
          log.error("independent-name-window-failed","名称批量原生窗口操作失败",{error,phase});
          resultNotice(error.message, false); renderTable();
        },
      });
    }

    // 只撤回当前游戏本次改动，保留弹窗打开前该账号已有的批量草稿
    function discardSingle(game) {
      if (free || !game.owner || game.owner !== state.snapshot.userId) return;
      if (game.before) state.drafts.set(game.appid, game.before);
      else state.drafts.delete(game.appid);
      syncSelectedDraft(game.appid);
      reportEdits();
    }

    async function cancelSingleModal() {
      const game = state.currentGame;
      if (game?.dlc?.changed && !state.singleBusy) {
        const choice = await confirmLeave(game, null, true);
        if (state.currentGame !== game || choice === "cancel") return;
        if (choice === "continue") return saveSingle();
      }
      if (!state.singleBusy || state.singleAiRun) discardSingle(state.currentGame);
      closeSingleModal();
    }

    function closeSingleModal() {
      singleStatus?.close();
      state.currentGame?.prompt?.close();
      state.currentGame?.accessObserver.disconnect();
      state.currentGame?.controller.abort();
      closeSingleReadingPreview();
      const run = state.singleAiRun;
      state.singleAiRun = null;
      run?.controller.abort();
      window.clearTimeout(state.readingTimer);
      state.singleReading = null;
      const session = state.singleSession;
      state.singleSession = null;
      session?.close?.();
      state.currentGame = null;
      state.singleBusy = false;
      state.singleMessage = "";
      state.aliasPending.clear();
      const modal = document.getElementById(MODAL);
      if (modal) {
        modal.hidden = true;
      }
    }

    function bindSingleModal(modal) {
      state.singleSession?.close?.();
      state.singleSession = null;
      const life = window.STDialogLifecycle;
      if (!modal || typeof life?.open !== "function") {
        return;
      }
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "st-lin-single-title");
      state.singleSession = life.open({
        root: modal,
        restore: state.opener,
        initial: () => modal.querySelector("[data-lin-single-name]:enabled") || modal.querySelector("[data-lin-single-close]"),
        isActive: () => !state.currentGame?.prompt && !modal.querySelector("dialog[open], .st-lin-edit-menu:popover-open"),
        onEscape() {
          const dlc = state.currentGame?.dlc;
          if (dlc?.active) return dlc.back();
          if (!singleStatus.close(true) && !hideSources(true)) void cancelSingleModal();
        },
      });
      state.singleSession.focusInitial?.();
    }

    function officialNameOf(item) {
      return text(item?.__RickyStOriginalName) || text(item?.display_name);
    }

    function singleAliasHtml(appid, aliases) {
      const chips = (aliases || []).map((alias) => `
        <button class="st-lin-chip" type="button" data-lin-single-alias-del="${esc(alias)}">${esc(alias)} ×</button>
      `).join("");
      const pending = state.aliasPending.get(appid) || "";
      return `
        <div class="st-lin-single-aliases">
          ${chips}
          <input data-lin-single-alias data-lin-col="alias" type="text" value="${esc(pending)}" placeholder="${esc(i18n("steam.independentName.aliasHint", "回车或空格添加"))}" ${state.singleBusy || !state.currentGame.owner || aliasLimitReached(aliases) ? "disabled" : ""}>
        </div>
      `;
    }

    // 摘要和错误详情共用同一版本的回执，过期消息不覆盖新快照
    function singleCloud(game) {
      const live = game.syncStatus;
      if (!live || BigInt(live.revision) < BigInt(state.snapshot.revision ?? 0)) return cloudState(game.appid);
      const saved = live.saved || (!live.pending && !!state.snapshot.pending?.[game.appid]);
      return {
        status: nameSyncStatus(live.pending, live, saved, live.quota),
        issue: live.pending && (live.message || live.conflict || live.waitingCatalog) ? live : null,
      };
    }

    function singleState(game) {
      const { appid, sort } = game;
      if (!free) {
        if (!game.owner || game.owner !== state.snapshot.userId) return { fields: {}, errors: {}, tone: "" };
        return nameState(draftOf(appid), sort, singleCloud(game), text(state.aliasPending.get(appid)));
      }
      const errors = {}, fields = {};
      if (game.editor) {
        const invalid = { mnemonic: game.invalidCodes, pinyin: game.invalidPinyin, prefix: game.invalidPrefix };
        Object.assign(fields, api.nameBatch.sortChanges(game.baseFields, game.editor.fields, invalid, sort.writeError));
        for (const key of Object.keys(invalid)) {
          if (invalid[key] !== undefined) errors[key] = api.nameBatch.sortFieldError(key, i18n);
        }
      }
      const invalid = Object.keys(errors)[0];
      if (sort.error || sort.writeError) {
        for (const key of Object.keys(fields)) {
          if (!errors[key]) errors[key] = sort.writeError || sort.error;
        }
        if (sort.error || !Object.keys(fields).length) {
          fields.prefix = "error";
          errors.prefix = sort.error || sort.writeError;
        }
      }
      const tone = sort.error || sort.writeError ? "error" : invalid ? "warning" : "";
      return { fields, errors, tone, sort, invalid };
    }

    function describeSingle() {
      const game = state.currentGame;
      const current = singleState(game);
      if (!free) return describeName(draftOf(game.appid), current);
      const failed = game.sort.error || game.sort.writeError;
      const local = game.sort.error ? "—" : failed ? i18n("steam.nameBatch.saveFailed", "保存失败") : i18n("steam.nameBatch.unsaved", "未保存");
      return { local, sort: i18n("steam.nameBatch.abnormal", "异常"), details: Object.values(current.errors), reload: !!failed && !game.sort.loading };
    }

    function refreshSingleState() {
      const modal = document.getElementById(MODAL);
      const status = singleState(state.currentGame);
      singleStatus.update(modal, status);
      modal.querySelector("[data-lin-compare]").hidden = !status.status?.conflict;
    }

    function onSingleSyncStatus(event) {
      const game = state.currentGame;
      const change = event.detail;
      if (!game || !change || change.appid !== game.appid || change.access !== game.access
        || game.access !== document.documentElement.getAttribute(ACCESS_ATTR)
        || !(Number.isSafeInteger(change.revision) && change.revision >= 0
            || typeof change.revision === "string" && /^(0|[1-9]\d*)$/.test(change.revision))) return;
      // 新窗口在身份回执前还持有上个账号的快照，两个账号的版本号不能比较
      const revision = game.owner && game.owner === state.snapshot.userId ? state.snapshot.revision || 0 : 0;
      if (BigInt(change.revision) < BigInt(revision) || BigInt(change.revision) < BigInt(game.syncStatus?.revision ?? 0)) return;

      const pending = change.pending === true;
      game.syncStatus = {
        revision: change.revision,
        pending,
        message: typeof change.rejection === "string" ? change.rejection : "",
        code: change.rejectionCode,
        quota: change.quota,
        waitingCatalog: change.waitingCatalog === true,
        conflict: change.conflict === true,
        saved: !pending && (change.saved === true || game.syncStatus?.saved || game.syncStatus?.pending),
      };
      // 回执只更新图标与详情，不替换输入节点或光标
      if (game.owner) refreshSingleState();
    }

    function modeButtons() {
      const choices = [
        [modes.STEAM_SORT, i18n("settings.feature.library.name.mode.option.steam.sort", "免费版")],
        [modes.INDEPENDENT, i18n("settings.feature.library.name.mode.option.independent", "捐赠版")],
      ];
      return `<div class="st-lin-modes" role="group" aria-label="${esc(i18n("settings.libraryNameMode.restartConfirmTitle", "切换自定义名称方案"))}">${choices.map(([id, label]) =>
        `<button type="button" data-lin-mode="${id}" aria-pressed="${id === mode}" ${state.singleBusy || id === mode ? "disabled" : ""}>${esc(label)}</button>`
      ).join("")}</div>`;
    }

    function sourceButtons(disabled) {
      return `<button class="st-lin-btn st-lin-single-generate" type="button" data-lin-generate ${disabled} aria-expanded="false" aria-controls="st-lin-sources" aria-busy="${!!state.singleAiRun}">${esc(state.singleAiRun ? i18n("steam.independentName.aiGenerating", "生成中…") : i18n("steam.independentName.bulk.generate", "生成"))}</button>`;
    }

    function sourceMenu() {
      return `<span class="st-lin-sources" id="st-lin-sources" hidden>${Object.entries(api.nameBatch.nameSources(i18n)).map(([provider, label]) =>
          `<button type="button" data-lin-provider="${provider}">${esc(label)}</button>`
        ).join("")}</span>`;
    }

    function dlcLabel(key) {
      const fallback = {
        "back": "返回本体",
        "search": "搜索原名、自定义名称或 AppID",
        "library": "库中",
        "named": "已改名",
        "blank": "未改名",
        "selected": "已选",
        "hidden": "筛选外",
        "select": "全选筛选结果",
        "clear": "取消选择",
        "empty": "库中暂无 DLC",
        "none": "没有匹配项",
        "changed": "已修改",
        "reset": "恢复 Steam 原名",
        "undo": "撤销修改",
        "disabled": "当前权益未开放 DLC 名称",
        "replace": "替换已有名称",
        "fill": "只填空项",
        "pending": "已保存到本地，等待同步",
        "missing": "未找到社区名称",
        "invalid": "DLC 数据格式错误",
        "saved": "已同步",
        "check": "待核对",
        "name": "自定义名称",
        "quota": "DLC 用量"
      };
      return i18n("steam.dlcNames." + key, fallback[key]);
    }

    function dlcEntry(game) {
      if (free || !game.owner?.startsWith("V2:")) return "";
      const { dlc, quota } = state.snapshot;
      const enabled = quota !== 0 && dlc && dlc.quota !== null && dlc.quota !== 0;
      const count = game.dlc?.count;
      const suffix = !enabled ? dlcLabel("disabled") : game.dlc?.changed
        ? `${dlcLabel("changed")} ${game.dlc.changed}` : count === undefined ? "" : `${dlcLabel("library")} ${count}`;
      return `<button type="button" class="st-lin-btn st-dlc-open" data-dlc-open ${!enabled || state.singleBusy ? "disabled" : ""}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4 5h5a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v5h-6a3 3 0 1 0-6 0H4v-6a3 3 0 1 0 0-6z"/></svg>
        ${esc(i18n("settings.account.device.dlcNames", "DLC 名称"))}${suffix ? `<small>${esc(suffix)}</small>` : ""} ›</button>`;
    }

    async function openDlc(game, trigger) {
      if (state.singleBusy || trigger.disabled || game.dlcLoading) return;
      const modal = document.getElementById(MODAL);
      const current = () => state.currentGame === game && state.started && game.owner === state.snapshot.userId
        && game.access === document.documentElement.getAttribute(ACCESS_ATTR);
      if (!current() || state.singleBusy || game.prompt) return;
      game.dlcLoading = true;
      trigger.setAttribute("aria-busy", "true");
      trigger.disabled = true;
      try {
        await request("dlc-access", { ownerId: game.owner }, 20000, game.controller.signal);
        if (!current() || state.singleBusy || game.prompt) return;
        if (game.dlc) return game.dlc.open();
        if (!window.SteamBuff.createDlcEditor) await loadEditorScript("steam/features/library-independent-name/dlc-editor.js");
        if (!current() || state.singleBusy || game.prompt) return;
        game.showParent = scroll => {
          renderSingleModal();
          modal.querySelector(".st-lin-single-dialog").scrollTop = scroll;
          modal.querySelector("[data-dlc-open]").focus({ preventScroll: true });
        };
        game.dlc = window.SteamBuff.createDlcEditor({
          game, modal, current, virtual: VIRTUAL, esc, setHtml, i18n, label: dlcLabel, log,
          read: async () => (await sortRequest("dlc-read", { appid: game.appid }, game.controller.signal)).rows,
          baseOf: id => ({ ...cloudOf(id), ...draftBase(id) }),
          issueOf: id => state.snapshot.syncErrors[id],
          compare: (button, panel) => compareName(button, true, panel),
          statusOf: id => state.snapshot.syncErrors[id]?.message || (state.snapshot.pending[id] ? syncStatus(id).text : ""),
          usage: () => state.snapshot.dlc,
          parentChanged: () => game.sort.edited || state.aliasPending.has(game.appid)
            || !sameNameDraft(draftOf(game.appid), cloudOf(game.appid)),
          save: () => saveSingle(), cancel: cancelSingleModal,
          async generate(provider, run, rows, apply, restoreFocus) {
            if (!current()) throw new Error(accessMessage());
            if (provider === "reference") {
              const ids = rows.map(row => row.appid);
              const progress = run.progress = api.nameBatch.openCommunityProgress(modal, i18n, ids.length, {
                restoreFocus, onCancel() {
                  postReq({ type: "cancel-reference", rid: run.operationId });
                  run.controller.abort();
                },
              });
              try {
                const results = await communityRows(ids, run.operationId, run.controller.signal, progress.update);
                if (!current()) return;
                const names = new Map(results.map(row => [row.appid, text(row.name)]));
                for (const row of rows) apply(row, names.get(row.appid));
              } finally {
                progress.close();
                if (current()) restoreFocus();
              }
              return;
            }
            await api.nameBatch.runGeneratedNames(modal, i18n, run, rows, {
              provider, log, isCurrent: current, restoreFocus, generate: translator(provider, run),
              apply,
            });
          },
        });
        game.dlc.open();
      } catch (error) {
        if (!current()) return;
        log.error("dlc-editor-open-failed", "DLC 名称窗口打开失败", { error, appid: game.appid });
        resultNotice(error.message, true);
      } finally {
        game.dlcLoading = false;
        trigger.removeAttribute("aria-busy");
        trigger.disabled = false;
      }
    }

    // 库内游戏与 DLC 共用翻译服务的语言绑定、请求时限和社区结果校验
    function translator(provider, run) {
      let to;
      return async (batch, accessRevision) => {
        const { data } = await request(provider + "-translate", {
          names: batch.map(target => target.official), to, accessRevision, operationId: run.operationId,
        }, api.nameBatch.translationTimeout(provider, to), run.controller.signal);
        to = data.to;
        return data.names;
      };
    }

    async function communityRows(appids, rid, signal, onProgress) {
      const result = await request("reference-many", { appids, rid }, Math.max(20000, Math.ceil(appids.length / 100) * 20000), signal, onProgress);
      const expected = new Set(appids);
      if (!Array.isArray(result.rows) || result.rows.length !== appids.length || result.rows.some(row => !row || !expected.delete(row.appid) || typeof row.name !== "string")) throw new TypeError("社区名称响应格式错误");
      return result.rows;
    }

    async function saveWithDlc(game, includeParent, operationId) {
      const items = game.dlc.items();
      if (includeParent) items.unshift({ ...savedItem(game.appid), base: state.drafts.get(game.appid).base });
      const { data } = await request("save-all", { items, operationId, ownerId: game.owner, accessRevision: game.access });
      if (state.currentGame !== game || game.access !== document.documentElement.getAttribute(ACCESS_ATTR)) return;
      if (!data?.items || data.userId !== game.owner || !data.dlc) throw new TypeError(dlcLabel("invalid"));
      if (includeParent) {
        state.drafts.delete(game.appid);
        state.importSelection.delete(game.appid);
        game.before = undefined;
      }
      adoptSnapshot(data);
      game.dlc.committed();
      // 队列回执只代表本地写入。各行仍能区分待同步、拒绝和已确认
      const pending = items.filter(({ appid }) => data.pending[appid]);
      const saved = items.length - pending.length;
      const blocked = pending.filter(({ appid }) => data.syncErrors[appid] && !data.syncErrors[appid].waitingCatalog);
      const waiting = pending.length - blocked.length;
      game.receipt = `${dlcLabel("saved")} ${saved}` + (waiting ? " · " + dlcLabel("pending") + " " + waiting : "");
      if (blocked.length) game.receipt += " · " + dlcLabel("check") + " " + blocked.length + "\n"
        + blocked.map(({ appid }) => appid + " · " + data.syncErrors[appid].message).join("\n");
    }

    function singleModalHtml() {
      const game = state.currentGame || {};
      const appid = Number(game.appid) || 0;
      const draft = free ? game.editor?.fields || {} : game.owner ? draftOf(appid) : {};
      const message = state.singleMessage;
      const disabled = state.singleBusy || !appid || (free && (!game.sort.ready || game.sort.loading)) ? "disabled" : "";
      const original = Array.from(game.official_name || "");
      const last = original.pop() || "";
      const sort = game.sort;
      return `
        <div class="st-lin-single-dialog">
          <header class="st-lin-head">
            <div class="st-lin-heading"><h2 id="st-lin-single-title">${esc(i18n("steam.independentName.title", "Steam Buff · 自定义名称"))}</h2>${singleStatus.icon(appid, "")}</div>
            ${modeButtons()}
            <button class="st-lin-close" type="button" data-lin-single-close aria-label="${esc(i18n("common.close", "关闭"))}">×</button>
          </header>
          <div class="st-lin-single-form" data-appid="${appid}">
            <span class="st-lin-label">${esc(i18n("steam.independentName.colAppid", "AppID"))}</span>
            <output>${appid || ""}</output>
            <span class="st-lin-label st-lin-single-official-label">${esc(i18n("steam.independentName.colOfficial", "Steam 原名称"))}</span>
            <div class="st-lin-single-official"><span title="${esc(game.official_name)}">${esc(original.join(""))}<span class="st-lin-single-official-tail"><span data-lin-single-original-end>${esc(last)}</span>${sourceButtons(disabled)}</span></span></div>
            ${sourceMenu()}
            <label for="st-lin-single-name">${esc(i18n("steam.independentName.colCustom", "自定义名称"))}</label>
            <div class="st-lin-single-name-field">
              <input id="st-lin-single-name" data-lin-single-name data-lin-col="custom" type="text" ${free ? "" : `maxlength="200"`} value="${esc(draft.custom_name)}" ${disabled}>
              <div class="st-lin-single-reference" data-lin-single-reference ${game.reference_name ? "" : "hidden"}>
                <span>${esc(i18n("steam.independentName.referenceName", "参考名称："))}</span>
                <button type="button" data-lin-single-use-reference aria-controls="st-lin-single-name" title="${esc(i18n("steam.independentName.referenceHint", "点击填入自定义名称"))}" ${disabled}>${esc(game.reference_name || "")}</button>
              </div>
            </div>
            ${free ? "" : `<span class="st-lin-label">${esc(i18n("steam.independentName.colAlias", "别名"))}</span>
            ${singleAliasHtml(appid, draft.aliases || [])}`}
            <label for="st-lin-single-mnemonic">${esc(i18n("steam.independentName.colMnemonic", "助记符"))}</label>
            <div class="st-lin-code-row">
              <input id="st-lin-single-mnemonic" data-lin-single-mnemonic data-lin-col="mnemonic" type="text" ${free ? "" : `maxlength="200"`} value="${esc(game.invalidCodes ?? draft.mnemonic)}" ${disabled}>
              <button type="button" class="st-lin-btn" data-lin-regenerate ${disabled}>${esc(i18n("steam.libraryCustomName.regenerate", "重新生成"))}</button>
            </div>
            <label for="st-lin-single-pinyin">${esc(i18n("steam.independentName.colPinyin", "拼音全拼"))}</label>
            <input id="st-lin-single-pinyin" data-lin-single-pinyin data-lin-col="pinyin" type="text" ${free ? "" : `maxlength="200"`} value="${esc(game.invalidPinyin ?? draft.pinyin)}" ${disabled}>
            <div class="st-lin-readings st-lin-single-readings" data-lin-single-readings>${state.singleBusy ? "" : readingsHtml(singleReading(appid), "inline")}</div>
            <label for="st-lin-single-sort">${esc(free ? i18n("steam.libraryCustomName.sortPrefix", "显示排序") : i18n("steam.libraryCustomName.customSortName", "自定义排序名称"))}</label>
            <div class="st-lin-single-sort-field">
              <input id="st-lin-single-sort" data-lin-single-sort data-lin-col="${free ? "prefix" : "sort"}" type="text" value="${esc(free ? game.invalidPrefix ?? draft.prefix : sort.value)}" aria-describedby="st-lin-single-sort-status" ${state.singleBusy || !sort.ready || sort.loading ? "disabled" : ""}>
              <small id="st-lin-single-sort-status" data-lin-single-sort-status role="status">${esc(sortStatus(sort))}</small>
              <button class="st-lin-btn" type="button" data-lin-single-sort-retry ${sort.error || sort.reload ? "" : "hidden"} ${state.singleBusy || sort.loading ? "disabled" : ""}>${esc(i18n("steam.nativeSortName.reload", "重新读取"))}</button>
            </div>
          </div>
          <div class="st-dlc-status"><p class="st-lin-msg" data-lin-single-msg role="status">${esc(message)}</p>${dlcEntry(game)}</div>
          <button class="st-lin-btn" type="button" data-lin-compare="${appid}" hidden>${esc(i18n("steam.independentName.compare", "核对名称"))}</button>
          <div data-lin-comparison hidden></div>
          <footer class="st-lin-single-footer">
            <div class="st-lin-single-actions">
              <button class="st-lin-btn" type="button" data-lin-open-batch ${state.singleBusy ? "disabled" : ""}>${esc(i18n("steam.independentName.batch", "批量设置"))}</button>
            </div>
            <div class="st-lin-single-actions">
              <button class="st-lin-btn" type="button" data-lin-single-cancel>${esc(i18n("common.cancel", "取消"))}</button>
              <button class="st-lin-btn st-lin-primary" type="button" data-lin-single-confirm ${disabled}>${esc(i18n("common.confirm", "确认"))}</button>
            </div>
          </footer>
        </div>
        <section class="st-lin-reading-layer" data-lin-reading-dialog role="dialog" aria-modal="true" aria-labelledby="st-lin-reading-title" tabindex="-1" hidden></section>
      `;
    }

    function renderSingleModal(options = {}) {
      if (state.currentGame?.dlc?.active) return;
      const modal = document.getElementById(MODAL);
      if (!modal || !state.currentGame) {
        return;
      }
      closeSingleReadingPreview();
      const active = document.activeElement;
      const focusKey = active?.dataset ? Object.keys(active.dataset).find((key) => key.startsWith("linSingle")) : "";
      const start = active?.selectionStart;
      const end = active?.selectionEnd;
      singleStatus.close();
      setHtml(modal, singleModalHtml(), "library-independent-name-single-modal");
      refreshSingleState();
      if (!options.preserveFocus || !focusKey) {
        return;
      }
      const attr = focusKey.replace(/[A-Z]/g, (value) => `-${value.toLowerCase()}`);
      const input = modal.querySelector(`[data-${attr}]`);
      input?.focus?.({ preventScroll: true });
      if (input?.setSelectionRange && typeof start === "number" && typeof end === "number") {
        input.setSelectionRange(start, end);
      }
    }

    async function loadSingleReference(game) {
      try {
        const result = await request("reference", { mode, appid: game.appid }, 20000, game.controller.signal);
        if (state.currentGame !== game || !state.started) return;
        if (typeof result.name !== "string") {
          throw new TypeError("社区参考名称响应格式错误");
        }
        game.reference_name = text(result.name);
        const modal = document.getElementById(MODAL);
        const reference = modal?.querySelector("[data-lin-single-reference]");
        const button = reference?.querySelector("[data-lin-single-use-reference]");
        if (!reference || !button) return;
        button.textContent = game.reference_name;
        button.disabled = state.singleBusy || (free && !game.sort.ready);
        reference.hidden = !game.reference_name;
      } catch (error) {
        if (state.currentGame !== game || !state.started) return;
        log.warn("independent-name-reference-failed", "社区参考名称读取失败", { error, appid: game.appid });
      }
    }

    // 排序命令只走现有 SharedJSContext 通道，和素材君名称快照的请求、保存协议相互独立。
    function sortRequest(type, data, signal) {
      if (!state.ch) return Promise.reject(new Error(i18n("steam.independentName.channelMissing", "名称列表通道不可用")));
      const rid = `sort-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      return new Promise((resolve, reject) => {
        let settled = false;
        const timer = window.setTimeout(() => finish(new Error(i18n("steam.independentName.timeout", "名称服务响应超时"))), 20000);
        const abort = () => finish(new Error(i18n("common.cancel", "取消")));
        let resent = false;
        const onMessage = (event) => {
          const body = event.data;
          if (body?.script !== sortChannelId || body.side !== "backend") return;
          // 两个上下文各自加载新方案。只补发一次先于后台监听发出的读取，绝不重放写入
          if (body.type === "backend-ready" && (type === "sort-read" || type === "dlc-read") && !resent) {
            resent = true;
            send();
            return;
          }
          if (body.rid !== rid || body.type !== `${type}-result`) return;
          if (body.ok === false && typeof body.error === "string" && body.error) finish(new Error(body.error));
          else if (type === "dlc-read") {
            if (body.ok !== true || body.appid !== data.appid || !Array.isArray(body.rows)
              || body.rows.some(row => !Number.isSafeInteger(row?.appid) || row.appid <= 0 || row.appid === data.appid
                || typeof row.official !== "string" || !row.official.trim())) finish(new TypeError(dlcLabel("invalid")));
            else finish(null, body);
          } else if (body.ok !== true || body.appid !== data.appid || typeof body.name !== "string") finish(new TypeError(i18n("steam.nativeSortName.invalid", "Steam 排序名称数据格式错误。")));
          else finish(null, body);
        };
        function cleanup() {
          window.clearTimeout(timer);
          state.ch.removeEventListener("message", onMessage);
          signal.removeEventListener("abort", abort);
        }
        function finish(error, body) {
          if (settled) return;
          settled = true;
          cleanup();
          if (error && type === "dlc-read") state.ch.postMessage({ script: sortChannelId, side: "ui", type: "dlc-cancel", rid });
          if (error) reject(error);
          else resolve(body);
        }
        state.ch.addEventListener("message", onMessage);
        if (signal.aborted) { abort(); return; }
        signal.addEventListener("abort", abort, { once: true });
        function send() {
          try {
            state.ch.postMessage({ script: sortChannelId, side: "ui", type, rid, ...data });
          } catch (error) {
            cleanup();
            reject(error);
          }
        }
        send();
      });
    }

    function sortStatus(sort) {
      if (sort.loading) return i18n("steam.nativeSortName.loading", "正在读取 Steam 排序名称…");
      if (sort.error) return i18n("steam.nativeSortName.readFailed", "读取 Steam 排序名称失败：$error$", { error: sort.error });
      if (free) return "";
      return i18n("steam.nativeSortName.hint", "自定义排序名称填写后，点击“确定”会自动保存至 Steam 的“属性 → 自定义 → 自定义排序名称”中。");
    }

    function refreshSingleSort(game) {
      if (state.currentGame !== game || !state.started) return;
      const modal = document.getElementById(MODAL);
      const input = modal?.querySelector("[data-lin-single-sort]");
      if (!input) return;
      const sort = game.sort;
      input.value = free ? game.invalidPrefix ?? game.editor?.fields.prefix ?? "" : sort.value;
      input.disabled = state.singleBusy || !sort.ready || sort.loading;
      modal.querySelector("[data-lin-single-sort-status]").textContent = sortStatus(sort);
      const retry = modal.querySelector("[data-lin-single-sort-retry]");
      retry.hidden = !sort.error && !sort.reload;
      retry.disabled = state.singleBusy || sort.loading;
      refreshSingleState();
    }

    async function loadSingleSort(game) {
      const sort = game.sort;
      if (sort.loading) return;
      sort.loading = true;
      refreshSingleSort(game);
      try {
        const result = await sortRequest("sort-read", { appid: game.appid }, game.controller.signal);
        if (state.currentGame !== game || !state.started) return;
        sort.initial = result.name;
        if (free) game.baseFields = api.libraryCustomNameMnemonic.sortFields(result.name);
        sort.writeError = "";
        if (!sort.edited) {
          sort.value = result.name;
          if (free) game.editor = api.libraryCustomNameMnemonic.sortDraft(result.name);
        }
        sort.edited = sort.value !== sort.initial;
        sort.ready = true;
        sort.error = "";
        sort.reload = false;
      } catch (error) {
        if (state.currentGame !== game || !state.started) return;
        sort.ready = false;
        sort.error = error.message || String(error);
        resultNotice(error.message, true);
        log.error("independent-name-sort-read-failed", "单游戏弹窗读取 Steam 排序名称失败", { error, appid: game.appid });
      } finally {
        sort.loading = false;
        if (free && state.currentGame === game && !state.singleBusy) renderSingleModal({ preserveFocus: true });
        else refreshSingleSort(game);
      }
    }

    // 一次生成绑定当前弹窗对象；结果和两项读音全部校验后才改草稿，关闭后不回填
    async function generateSingleName(provider) {
      const game = state.currentGame;
      if (!game || state.singleBusy || state.singleAiRun) return;
      const run = {
        rid: `${provider}-name-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        controller: new AbortController(),
        started: performance.now(),
      };
      state.singleAiRun = run;
      state.singleBusy = true;
      state.singleMessage = i18n("steam.independentName.aiGenerating", "生成中…");
      renderSingleModal();
      const event = "independent-name-" + provider;
      const meta = { appid: game.appid, provider, operationId: run.rid, requestId: run.rid };
      log.info(event + "-started", "开始生成当前游戏名称", meta);
      try {
        const params = { mode, accessRevision: game.access, rid: run.rid, operationId: run.rid };
        let value;
        if (provider === "ai") {
          const result = await request("ai-generate", { ...params, appid: game.appid, name: game.official_name }, 30000, run.controller.signal);
          value = result.name;
        } else if (provider === "reference") {
          value = game.reference_name || (await request("reference", { ...params, appid: game.appid }, 20000, run.controller.signal)).name;
          if (!value) throw new Error(i18n("steam.independentName.noReference", "未找到社区名称"));
        } else {
          const result = await request(provider + "-translate", { ...params, names: [game.official_name] },
            api.nameBatch.translationTimeout(provider), run.controller.signal);
          value = result.data.names[0];
        }
        if (state.singleAiRun !== run || state.currentGame !== game || !state.started) return;
        const name = typeof value === "string" && value.trim();
        if (!name || (!free && name.length > 200) || /[\r\n]/.test(name)) {
          throw new TypeError(provider === "ai" ? i18n("steam.independentName.aiInvalidName", "AI 未返回有效的单个游戏名称，请重试。")
            : i18n("steam.nameBatch.invalidName", "未返回有效的游戏名称。"));
        }
        if (free) {
          game.editor.setName(name, true);
          syncSortFields(game);
        } else {
          const generated = api.libraryCustomNameMnemonic.readings(name, {}, window.pinyinPro);
          if (typeof generated.pinyin !== "string" || typeof generated.mnemonic !== "string" || (provider === "ai" && (!generated.pinyin || !generated.mnemonic)) || generated.pinyin.length > 200 || generated.mnemonic.length > 200) {
            throw new TypeError(i18n("steam.independentName.aiInvalidReadings", "生成名称无法生成有效的拼音和助记符，或结果超过长度上限，请重试。"));
          }
          const draft = ensureEdited(game.appid);
          draft.custom_name = name;
          if (!draft.mnemonic_locked && generated.mnemonic) draft.mnemonic = generated.mnemonic;
          if (!draft.pinyin_locked && generated.pinyin) draft.pinyin = generated.pinyin;
          draft.readingsPrepared = true;
          state.singleReading = null;
        }
        state.singleMessage = "";
        log.info(event + "-generated", "生成结果已填入当前游戏草稿", { ...meta, durationMs: Math.round(performance.now() - run.started) });
      } catch (error) {
        if (run.controller.signal.aborted || state.singleAiRun !== run || state.currentGame !== game || !state.started) return;
        const detail = error.message || String(error);
        resultNotice(provider === "ai" ? i18n("steam.independentName.aiFailed", "Ai生成失败：$error$", { error: detail }) : detail, true);
        if (error.code !== "INDEX_PERMISSION_DENIED") log.error(event + "-failed", "当前游戏名称生成失败", { error, ...meta, durationMs: Math.round(performance.now() - run.started) });
      } finally {
        if (state.singleAiRun === run && state.currentGame === game && state.started) {
          state.singleAiRun = null;
          state.singleBusy = false;
          renderSingleModal();
          state.singleSession?.focusInitial?.();
        }
      }
    }

    async function openSingleModal(game) {
      const appid = Number(game?.appid) || 0;
      const officialName = text(game?.official_name);
      if (!appid || !officialName) {
        return;
      }
      closeSingleModal();
      css();
      closeBatchModal();
      let modal = document.getElementById(MODAL);
      if (!modal) {
        modal = document.createElement("section");
        modal.id = MODAL;
        singleStatus = api.nameBatch.createRowStatus(modal, i18n, esc, describeSingle, { cloudSync: !free });
        modal.addEventListener("click", onSingleClick);
        modal.addEventListener("contextmenu", singleContext);
        modal.addEventListener("keydown", onSingleKey);
        modal.addEventListener("input", onSingleInput);
        modal.addEventListener("compositionend", free ? onSingleInput : scheduleSingleReadings);
        if (!free) modal.addEventListener(SYNC_STATUS_EVENT, onSingleSyncStatus);
        document.body.appendChild(modal);
      }
      if (!free) modal.dataset.linSyncAppid = String(appid);
      state.opener = document.activeElement;
      // 排序草稿只属于本次窗口，不进入独立名称快照；关闭会丢弃它并取消尚未完成的回填。
      state.currentGame = {
        appid, official_name: officialName, controller: new AbortController(),
        owner: "", access: document.documentElement.getAttribute(ACCESS_ATTR),
        accessObserver: new MutationObserver(() => {
          if (state.currentGame !== currentGame) return;
          if (currentGame.access !== document.documentElement.getAttribute(ACCESS_ATTR)) {
            if (switchApplied(currentGame)) return;
            closeSingleModal();
            void window.STFeedback.show(document.body, { message: accessMessage() });
          } else if (currentGame.owner) refreshSingleState();
        }),
        sort: { initial: null, value: "", edited: false, ready: false, loading: false, error: "", reload: false },
      };
      const currentGame = state.currentGame;
      currentGame.accessObserver.observe(document.documentElement, { attributes: true, attributeFilter: free ? [ACCESS_ATTR] : [ACCESS_ATTR, SYNC_HOLD_ATTR] });
      state.singleBusy = true;
      state.singleMessage = i18n("steam.independentName.loading", "正在加载...");
      state.aliasPending.delete(appid);
      renderSingleModal();
      modal.hidden = false;
      bindSingleModal(modal);
      try {
        if (free) {
          if (api.ctx.settings().cloudNameFetchAllowed === true) void loadSingleReference(currentGame);
          await loadLibs();
          if (state.currentGame !== currentGame) return;
          await loadSingleSort(currentGame);
          if (state.currentGame !== currentGame) return;
          state.singleBusy = false;
          state.singleMessage = "";
          renderSingleModal();
          state.singleSession?.focusInitial?.();
          return;
        }
        void loadSingleSort(currentGame);
        const [snap] = await Promise.all([request("snapshot"), loadLibs()]);
        if (state.currentGame !== currentGame) {
          return;
        }
        if (!snap.data?.userId || snap.data.allowed !== true || currentGame.access !== document.documentElement.getAttribute(ACCESS_ATTR)) throw new Error(accessMessage());
        currentGame.owner = snap.data.userId;
        adoptSnapshot(snap.data);
        const draft = state.drafts.get(appid);
        if (draft) currentGame.before = { ...draft, aliases: draft.aliases.slice() };
        state.singleBusy = false;
        state.singleMessage = snap.data.readError || "";
        renderSingleModal();
        state.singleSession?.focusInitial?.();
        void loadSingleReference(currentGame);
      } catch (error) {
        if (state.currentGame !== currentGame) return;
        closeSingleModal();
        resultNotice(error?.message || String(error), true);
        log.warn("independent-name-open-failed", "独立版单游戏名称弹窗打开失败", { error, appid });
      }
    }

    let filterView = null;
    function filterUI() {
      if (!filterView) filterView = window.SteamBuff.nameBatch.create({
        state, getRoot: () => state.batchElement, i18n, esc, iconHtml, setHtml,
        expressions: filterExpressions, lifecycle: window.STDialogLifecycle, locked: () => !!state.nameRun || state.busy,
        fields: filters(),
        apply: applyFilters, change() { state.filterAppids = null; applySearch(); renderTable(); },
      });
      return filterView;
    }

    let filterModel = null;
    function filters() {
      if (!filterModel) filterModel=window.SteamBuff.nameBatch.createFilters({state,i18n,expressions:filterExpressions,defaultField:'custom_name',
        nameFields:[['appid','AppID'],['official',i18n('steam.independentName.colOfficial','Steam 原名称')],['current',i18n('steam.libraryCustomName.colCurrent','当前名称')],['custom_name',i18n('steam.independentName.colCustom','自定义名称')],['sort',i18n('steam.independentName.colSort','自定义排序名称')],['aliases',i18n('steam.independentName.colAlias','别名')],['mnemonic',i18n('steam.independentName.colMnemonic','助记符')],['pinyin',i18n('steam.independentName.colPinyin','拼音全拼')],['original_language',i18n('steam.independentName.filterFieldoriginal_language','原名称语言')]],
        isNameReady(row,field){return field==='sort'?state.nativeSort.get(row.appid)?.ready===true:field==='current'?typeof row.current_name==='string':true;},
        readValues(row,field){
          if(field==='appid') return [String(row.appid)];
          if(field==='official') return [row.official_name];
          if(field==='current') return [row.current_name];
          if(field==='sort') return [state.nativeSort.get(row.appid).value];
          const draft=draftOf(row.appid);return field==='aliases'?draft.aliases:[draft[field]];
        }});
      return filterModel;
    }
    function matchesSearch(row, needle) {
      const draft = draftOf(row.appid);
      const sort = state.nativeSort.get(row.appid);
      return [row.official_name, row.current_name, String(row.appid), draft.custom_name, draft.mnemonic,
        draft.pinyin, ...draft.aliases, ...(sort?.ready ? [sort.value] : [])].join(" ").toLowerCase().includes(needle);
    }

    // 渲染和保存使用上次应用时的 AppID 集合，草稿值变化不会改变成员
    function applySearch(refreshSearch = false) {
      const needle = text(state.search).toLowerCase();
      if (refreshSearch || needle !== state.searchNeedle) {
        state.searchNeedle = needle;
        state.searchAppids = needle ? new Set(state.rows.filter(row => matchesSearch(row, needle)).map(row => row.appid)) : null;
      }
      const { filterAppids, searchAppids } = state;
      state.filtered = state.rows.filter(({ appid }) => (!filterAppids || filterAppids.has(appid)) && (!searchAppids || searchAppids.has(appid)));
      sortRows();
      const visible = state.filteredIds = new Set(state.filtered.map(row => row.appid));
      state.filteredSelected = 0;
      for (const appid of state.selected) {
        if (visible.has(appid)) state.filteredSelected += 1;
        else if (!state.importSelection.has(appid)) {
          state.selected.delete(appid);
          state.selectedDrafts.delete(appid);
        }
      }
    }

    function renderFilterChips(...args) { return filterUI().renderFilterChips(...args); }

    // 原 select 保留值、options 和 change 契约；弹层从同一运算符目录生成，不维护第二套筛选规则

    function closeFilterEditor(...args) { return filterView?.closeFilterEditor(...args); }

    // 菜单进入 top layer，避免条件列表滚动容器裁剪；展开和视口调整只计算当前菜单

    function positionFilterPicker(...args) { return filterUI().positionFilterPicker(...args); }
    function closeFilterPicker(...args) { return filterView?.closeFilterPicker(...args); }

    function toggleFilterPicker(...args) { return filterUI().toggleFilterPicker(...args); }

    // 校验与编译共用一条路径；失败只返回原因，不替换已生效筛选
    function validateFilterDraft(filters) { return filterUI().validateFilterDraft(filters); }

    function applyFilters() {
      if (!state.filterDraft) return;
      const editor = state.batchElement.querySelector("[data-lin-filter-editor]");
      let validation;
      try {
        validation = validateFilterDraft(state.filterDraft);
      } catch (error) {
        log.error("independent-name-filter-apply-failed", "应用独立名称筛选失败", { error });
        editor.querySelector("[data-lin-filter-msg]").textContent = i18n("common.operationFailed", "操作失败");
        return;
      }
      if (validation.invalid) {
        const unavailable = state.filterDraft.map(filter => filters().filterAvailability(filter.field)).find(result => !result.ready);
        const regexMessage = validation.regexError ? i18n("steam.independentName.filterRegexInvalid", "正则表达式格式错误，请修改后重试") : "";
        editor.querySelector("[data-lin-filter-msg]").textContent = unavailable?.message || regexMessage || i18n("steam.independentName.filterIncomplete", "请填写筛选值或选择游戏类型");
        return;
      }
      if (state.filterDraft.some(filter => filter.field === "app_type") && state.rows.some(row => !Number.isSafeInteger(row.app_type))) {
        editor.querySelector("[data-lin-filter-msg]").textContent = i18n("steam.independentName.typeMissing", "游戏类型数据不可用，请更新扩展后重试");
        return;
      }
      const draft = state.filterDraft;
      state.filterAppids = draft.length ? new Set(state.rows.filter(row => draft.every(filter => filters().matches(filter, row))).map(row => row.appid)) : null;
      state.filters = draft;
      window.clearTimeout(state.searchTimer);
      closeFilterEditor();
      applySearch(true);
      renderFilterChips();
      renderTable();
    }

    function changeSelection(mode) {
      if (state.nameRun || state.busy) return;
      if (mode === "clear") { state.selected.clear(); state.importSelection.clear(); }
      else for (const row of state.filtered) {
        if (mode === "clear-filtered" || (mode === "invert" && state.selected.has(row.appid))) { state.selected.delete(row.appid); state.importSelection.delete(row.appid); }
        else state.selected.add(row.appid);
      }
      state.filteredSelected = mode === "clear" || mode === "clear-filtered" ? 0
        : mode === "invert" ? state.filtered.length - state.filteredSelected : state.filtered.length;
      syncSelectedDrafts();
      const modal = state.batchElement;
      for (const input of modal.querySelectorAll("[data-lin-select]")) input.checked = state.selected.has(Number(input.dataset.linSelect));
      refreshBatchSave();
    }

    function aliasHtml(appid, aliases) {
      return `
        <button class="st-lin-alias-summary" type="button" data-lin-alias-edit="${appid}" title="${esc(i18n("steam.independentName.aliasEdit", "编辑别名"))}">
          ${aliasSummaryHtml(aliases)}
        </button>
      `;
    }

    function aliasSummaryHtml(aliases) {
      const summary = aliases.length ? aliases.join("、") : i18n("steam.independentName.aliasAdd", "添加别名");
      return `<span class="st-lin-alias-text">${esc(summary)}</span><span class="st-lin-alias-count">${state.snapshot.userId.startsWith('V2:') ? aliases.length : aliases.length + '/' + V1_ALIAS_MAX}</span>`;
    }

    function readingBase(appid) {
      if (free) {
        const fields = state.currentGame.editor?.fields;
        return fields ? api.libraryCustomNameMnemonic.sortReadingBase(fields) : { name: "" };
      }
      const draft = draftOf(appid);
      return { name: draft.custom_name, pinyin: draft.pinyin, mnemonic: draft.mnemonic };
    }

    function sameReadingBase(left, right) {
      return left.name === right.name && left.sortCode === right.sortCode && left.pinyin === right.pinyin && left.mnemonic === right.mnemonic;
    }

    function makeReading(appid, base = readingBase(appid)) {
      const control = { appid, base, model: null, error: "" };
      if (!text(base.name) || (!free && !text(base.pinyin))) return control;
      try {
        control.model = window.SteamBuff.libraryCustomNameMnemonic.readings(base.name, base, window.pinyinPro);
      } catch (error) {
        control.error = i18n("steam.independentName.readingFailed", "读音候选加载失败，请重新打开名称设置");
        log.error("independent-name-readings-failed", "名称读音候选解析失败", { error, appid });
      }
      return control;
    }

    function singleReading(appid) {
      if (state.singleReading?.appid === appid && state.singleReading.error) return state.singleReading;
      if (!state.singleReading || state.singleReading.appid !== appid || !sameReadingBase(state.singleReading.base, readingBase(appid))) {
        state.singleReading = makeReading(appid);
      }
      return state.singleReading;
    }

    function readingsHtml(control, mode = "batch") {
      if (control?.error) return `<p class="st-lin-msg" role="status">${esc(control.error)}</p>`;
      const model = control?.model;
      if (!model) return "";
      if (!model.groups.length) return "";
      const groups = model.groups.map((group) => {
        const context = i18n("steam.independentName.readingPosition", "第 $n$ 个字：$context$", { n: group.index + 1, context: group.context });
        return `<div class="st-lin-reading-group" role="group" aria-label="${esc(`${group.char} · ${context}`)}">
          <span title="${esc(context)}">${esc(group.char)}：</span>
          ${group.options.map((option) => `<button class="st-lin-reading-option" type="button" data-lin-reading-index="${group.index}" data-lin-reading-value="${esc(option.value)}" aria-pressed="${model.parts[group.index] === option.value}" aria-label="${esc(`${group.char} · ${context} · ${option.label}`)}">${esc(option.label)}</button>`).join("")}
        </div>`;
      }).join("");
      if (mode === "inline") return `<div class="st-lin-reading-groups">${groups}</div>`;
      const preview = mode === "dialog";
      const hint = i18n("steam.independentName.readingPreviewHint", "现有内容无法逐字对应。下方是生成预览，应用后将替换全拼和助记符。");
      const apply = `<button class="st-lin-btn" type="button" data-lin-reading-apply>${esc(i18n("steam.independentName.readingApply", "替换全拼和助记符"))}</button>`;
      return `<div class="st-lin-reading-groups">${groups}</div>
        <div class="st-lin-reading-preview" data-lin-reading-preview ${model.replace || preview ? "" : "hidden"}>
          <p class="st-lin-msg">${esc(hint)}</p>
          <span>${esc(i18n("steam.independentName.colPinyin", "拼音全拼"))}</span><output data-lin-reading-full>${esc(model.pinyin)}</output>
          <span>${esc(i18n("steam.independentName.colMnemonic", "助记符"))}</span><output data-lin-reading-mnemonic>${esc(model.mnemonic)}</output>
          ${preview ? `<footer class="st-lin-reading-actions"><button class="st-lin-btn" type="button" data-lin-reading-cancel>${esc(i18n("common.cancel", "取消"))}</button>${apply}</footer>` : apply}
        </div>`;
    }

    function closeSingleReadingPreview() {
      const session = state.singleReadingSession;
      state.singleReadingSession = null;
      state.singleReadingPreview = null;
      const layer = document.getElementById(MODAL)?.querySelector("[data-lin-reading-dialog]");
      if (layer) layer.hidden = true;
      session?.close?.();
    }

    function stopReadingKeyPropagation(event) {
      event.stopPropagation();
    }

    function openSingleReadingPreview(opener, control) {
      if (!state.currentGame || state.singleBusy) return;
      const layer = document.getElementById(MODAL)?.querySelector("[data-lin-reading-dialog]");
      if (!layer || control.error || !control.model?.groups.length) return;
      window.clearTimeout(state.readingTimer);
      state.readingTimer = 0;
      state.singleReadingPreview = {
        ...control,
        model: window.SteamBuff.libraryCustomNameMnemonic.selectReading(control.model, Number(opener.dataset.linReadingIndex), opener.dataset.linReadingValue),
      };
      setHtml(layer, `
        <div class="st-lin-reading-dialog">
          <header class="st-lin-head">
            <h3 id="st-lin-reading-title">${esc(i18n("steam.independentName.readingPreview", "拼音预览"))}</h3>
            <button class="st-lin-close" type="button" data-lin-reading-cancel aria-label="${esc(i18n("common.close", "关闭"))}">×</button>
          </header>
          <p class="st-lin-reading-name">${esc(control.base.name)}</p>
          ${readingsHtml(state.singleReadingPreview, "dialog")}
        </div>
      `, "library-independent-name-reading-preview");
      layer.hidden = false;
      // 子弹窗独立处理 Tab 和 Escape，避免父弹窗再次处理同一按键。
      layer.addEventListener("keydown", stopReadingKeyPropagation);
      state.singleReadingSession = window.STDialogLifecycle.open({
        root: layer,
        restore: opener,
        initial: () => layer.querySelector('[data-lin-reading-value][aria-pressed="true"]') || layer.querySelector("[data-lin-reading-cancel]"),
        onEscape: closeSingleReadingPreview,
      });
      state.singleReadingSession.focusInitial();
    }

    function onSingleReadingPreviewClick(event) {
      const control = state.singleReadingPreview;
      if (!control) return false;
      if (event.target.matches("[data-lin-reading-dialog]") || event.target.closest("[data-lin-reading-cancel]")) {
        closeSingleReadingPreview();
        return true;
      }
      const choice = event.target.closest("[data-lin-reading-value]");
      const apply = event.target.closest("[data-lin-reading-apply]");
      if (!choice && !apply) return true;
      if (state.currentGame?.appid !== control.appid || !sameReadingBase(control.base, readingBase(control.appid))) {
        resultNotice(i18n("steam.independentName.draftConflict", "名称内容已更新，请重新打开后编辑。"), true);
        renderSingleModal();
        return true;
      }
      const layer = document.getElementById(MODAL).querySelector("[data-lin-reading-dialog]");
      if (choice) selectReadingChoice(control, choice, layer);
      if (apply) {
        applyReading(control);
        closeSingleReadingPreview();
        state.singleReading = null;
        const current = singleReading(control.appid);
        const panel = document.getElementById(MODAL).querySelector("[data-lin-single-readings]");
        for (const button of panel.querySelectorAll("[data-lin-reading-value]")) {
          button.setAttribute("aria-pressed", String(current.model.parts[Number(button.dataset.linReadingIndex)] === button.dataset.linReadingValue));
        }
      }
      return true;
    }

    function onSingleReadingClick(event) {
      const choice = event.target.closest("[data-lin-reading-value]");
      if (!choice) return false;
      const control = state.singleReading;
      if (state.singleBusy || !control?.model || control.error) return true;
      const panel = document.getElementById(MODAL).querySelector("[data-lin-single-readings]");
      if (!sameReadingBase(control.base, readingBase(control.appid))) {
        setHtml(panel, readingsHtml(singleReading(control.appid), "inline"), "library-independent-name-readings");
        return true;
      }
      if (free) {
        selectReadingChoice(control, choice, panel, false);
        state.currentGame.editor.setReading(control.model);
        syncSortFields(state.currentGame);
        control.base = readingBase(control.appid);
      } else if (control.model.pinyinMatches) {
        selectReadingChoice(control, choice, panel, false);
        applyReading(control);
      } else openSingleReadingPreview(choice, control);
      return true;
    }

    // 单游戏只解析当前名称，输入法完成后合并输入变化；候选点击不重建输入框或候选按钮
    function scheduleSingleReadings(event) {
      if (event && !event.target.matches("[data-lin-single-name], [data-lin-single-pinyin], [data-lin-single-mnemonic]")) return;
      window.clearTimeout(state.readingTimer);
      state.readingTimer = window.setTimeout(() => {
        state.readingTimer = 0;
        if (!state.currentGame || state.singleBusy) return;
        const panel = document.getElementById(MODAL)?.querySelector("[data-lin-single-readings]");
        if (panel) setHtml(panel, readingsHtml(singleReading(state.currentGame.appid), "inline"), "library-independent-name-readings");
      }, READINGS_MS);
    }

    function batchReading(appid) {
      const cached = state.batchReadings.get(appid);
      if (!cached || !sameReadingBase(cached.base, readingBase(appid))) {
        state.batchReadings.set(appid, makeReading(appid));
      }
      return state.batchReadings.get(appid);
    }

    function readingButton(regenerate, disabled = false) {
      const label = esc(regenerate ? i18n("steam.libraryCustomName.regenerate", "重新生成") : i18n("steam.independentName.readingPreview", "拼音预览"));
      const path = regenerate ? "M20 11a8 8 0 1 0-2.3 6.6M20 4v7h-7" : "M6 9l6 6 6-6";
      return `<button class="st-lin-cell-action" type="button" data-lin-${regenerate ? "regen" : "choices"} aria-label="${label}" title="${label}" ${disabled ? "disabled" : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg></button>`;
    }

    function readingChoices(control) {
      const content = readingsHtml(control);
      if (!content) return "";
      return readingButton(false) + `<div class="st-lin-pronunciation" popover="auto">${content}</div>`;
    }

    function readingCell(field, value, control, { disabled = false, preview = false, attributes = "" } = {}) {
      const suffix = field === "mnemonic" ? readingButton(true, disabled || !control.base.name)
        : `<div class="st-lin-batch-readings" data-lin-batch-readings>${disabled ? "" : readingChoices(control)}</div>`;
      const label = field === "mnemonic" ? i18n("steam.independentName.colMnemonic", "助记符") : i18n("steam.independentName.colPinyin", "拼音全拼");
      return `<div class="st-lin-cell-edit"><input class="st-lin-${field}" ${attributes} type="text" ${preview ? "" : 'maxlength="200"'} aria-label="${esc(label)}" value="${esc(value)}" ${disabled ? "disabled" : ""}>${suffix}</div>`;
    }

    function closeReadingPopup(restore = false) {
      if (!readingPopup) return;
      const popup = readingPopup;
      readingPopup = null;
      if (popup.isConnected) {
        popup.hidePopover();
        if (restore) popup.previousElementSibling.focus({ preventScroll: true });
      }
    }

    function showReadingChoices(button) {
      const popup = button.nextElementSibling;
      if (readingPopup === popup) { closeReadingPopup(true); return; }
      closeReadingPopup();
      readingPopup = popup;
      popup.onbeforetoggle = event => {
        if (event.newState === "closed" && readingPopup === popup) readingPopup = null;
      };
      popup.showPopover({ source: button });
      positionFilterPicker(popup, button);
      popup.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    }

    function regenerateMnemonic(control) {
      const code = control.model?.mnemonic || window.SteamBuff.libraryCustomNameMnemonic.mnemonic(control.base.name);
      return code ? { mnemonic: code, mnemonic_locked: false, readingsPrepared: true } : null;
    }

    function refreshBatchReading(appid) {
      const row = state.batchElement?.querySelector(`tr[data-appid="${appid}"]`);
      const panel = row?.querySelector("[data-lin-batch-readings]");
      if (!panel) return;
      const control = batchReading(appid);
      row.querySelector("[data-lin-regen]").disabled = !control.base.name;
      setHtml(panel, readingChoices(control), "library-independent-name-readings");
    }

    function scheduleBatchReadings(event) {
      const target = event.target;
      if (!target.matches(".st-lin-name, .st-lin-pinyin, .st-lin-mnemonic")) return;
      window.clearTimeout(state.batchReadingTimer);
      state.batchReadingTimer = 0;
      if (event.isComposing) return;
      const appid = Number(target.closest("tr[data-appid]")?.dataset.appid) || 0;
      state.batchReadingTimer = window.setTimeout(() => {
        state.batchReadingTimer = 0;
        if (state.started && appid) {
          refreshBatchReading(appid);
        }
      }, READINGS_MS);
    }

    function actionsMenuHtml() {
      const action = key => `<button class="st-lin-btn" type="button" data-lin-bulk-action="${key}" disabled>${esc(bulkText(key))}</button>`;
      const group = (key,contents) => window.SteamBuff.nameBatch.actionGroupsHtml([[key,contents]],esc,i18n);
      return group("add", ["name", "sort", "aliases", "mnemonic", "pinyin"].map(action).join(""))
        + group("generate", Object.entries(api.nameBatch.nameSources(i18n)).map(([key, label]) =>
          `<button class="st-lin-btn" type="button" data-lin-${key}-many disabled>${esc(label)}</button>`).join("") + ["generate-mnemonic", "generate-pinyin"].map(action).join(""))
        + group("clear", ["clear-name", "clear-sort", "clear-aliases", "clear-mnemonic", "clear-pinyin"].map(action).join(""))
        + group("selection", `<button class="st-lin-btn" type="button" data-lin-selection="all">${esc(i18n("steam.independentName.selectAll", "全选"))}</button><button class="st-lin-btn" type="button" data-lin-selection="invert">${esc(i18n("steam.independentName.invertSelection", "反选"))}</button><button class="st-lin-btn" type="button" data-lin-selection="clear">${esc(bulkText("cancelSelection"))}</button>`)
        + group("other", `<button class="st-lin-btn" type="button" data-lin-import>${esc(i18n("steam.independentName.import", "导入"))}</button><button class="st-lin-btn" type="button" data-lin-export disabled>${esc(i18n("steam.independentName.export", "导出"))}</button><button class="st-lin-btn" type="button" data-lin-convert disabled>${esc(i18n("steam.independentName.convert.title", "免费版转为捐赠版"))}</button>`);
    }

    function closeActionsMenu(restore = true) {
      const menu = state.actionsMenu;
      if (!menu) return;
      state.actionsMenu = null;
      menu.hidePopover();
      menu.hidden = true;
      batchDocument().removeEventListener("pointerdown", onActionsOutside, true);
      batchWindow().removeEventListener("resize", onActionsResize);
      const button = state.batchElement?.querySelector("[data-lin-actions-toggle]");
      button?.setAttribute("aria-expanded", "false");
      if (restore) button?.focus({ preventScroll: true });
    }

    function onActionsOutside(event) {
      if (!state.actionsMenu?.contains(event.target) && !event.target.closest("[data-lin-actions-toggle]")) closeActionsMenu(false);
    }

    function onActionsResize() {
      positionFilterPicker(state.actionsMenu, state.batchElement?.querySelector("[data-lin-actions-toggle]"));
    }

    function toggleActionsMenu(button) {
      if (state.actionsMenu) { closeActionsMenu(false); return; }
      if (state.busy || state.batchSaving || state.nameRun || state.bulk) return;
      const menu = state.batchElement.querySelector("[data-lin-actions-menu]");
      menu.hidden = false;
      menu.showPopover();
      state.actionsMenu = menu;
      button.setAttribute("aria-expanded", "true");
      onActionsResize();
      batchDocument().addEventListener("pointerdown", onActionsOutside, true);
      batchWindow().addEventListener("resize", onActionsResize);
      menu.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
    }

    function bulkRoot() {
      return state.batchElement?.querySelector("[data-lin-bulk-editor]");
    }

    function closeBulkEditor(reason = "cancel") {
      const bulk = state.bulk;
      if (bulk?.frame) batchWindow().cancelAnimationFrame(bulk.frame);
      if (bulk?.commitFrame) {
        batchWindow().cancelAnimationFrame(bulk.commitFrame.id);
        bulk.commitFrame.resolve();
      }
      state.bulk = null;
      const root = bulkRoot();
      if (root) root.hidden = true;
      refreshBatchSave();
      state.bulkSession?.close();
      state.bulkSession = null;
    }

    function bulkParameters() {
      const bulk = state.bulk;
      const params = bulk.params[bulk.tab];
      const input = (key, type = "text") => `<label><span>${esc(bulkText(key === "value" && bulk.tab === "replace" ? "replacement" : key))}</span><input data-lin-bulk-param="${key}" type="${type}" value="${esc(params[key])}" ${type === "number" ? 'min="1" step="1"' : 'maxlength="200"'}></label>`;
      const select = (key, values) => `<label><span>${esc(bulkText(key))}</span><select data-lin-bulk-param="${key}">${values.map(value => `<option value="${value}" ${params[key] === value ? "selected" : ""}>${esc(bulkText(value))}</option>`).join("")}</select></label>`;
      const numbering = () => select("type", ["number", "chinese", "lower", "upper"]) + input("start", "number") + input("prefix") + input("suffix");
      let html = "";
      if (["name","sort"].includes(bulk.kind)) {
        if (bulk.tab === "replace") html = input("find") + input("value");
        if (bulk.tab === "sequence") html = numbering();
        if (bulk.tab === "insert") html = select("insertType", ["text", "sequence"]) + select("position", ["before", "after"]) + (params.insertType === "text" ? input("value") : numbering());
      } else if (["aliases", "mnemonic", "pinyin"].includes(bulk.kind)) html = input("value");
      setHtml(bulkRoot().querySelector("[data-lin-bulk-params]"), html, "library-independent-name-bulk-params");
    }

    async function openBulkEditor(kind) {
      if (!state.selected.size || state.busy || state.nameRun || state.batchSaving || state.bulk) return;
      window.clearTimeout(state.searchTimer);
      applySearch();
      const rows = state.filtered.filter(row => state.selected.has(row.appid));
      if(rows.length<state.selected.size){const included=new Set(rows.map(row=>row.appid));for(const row of state.rows)if(state.selected.has(row.appid)&&!included.has(row.appid))rows.push(row);}
      if(bulkField(kind) === "native_sort_name" && rows.some(row => !state.nativeSort.get(row.appid)?.ready || state.nativeSort.get(row.appid).error)) throw new Error(tableText("sortUnavailable","部分 Steam 排序名称尚未读取成功，请先重新读取。"));
      if (!rows.length) { refreshBatchSave(); return; }
      if (typeof state.snapshot.userId !== "string" || !state.snapshot.userId) throw new TypeError("名称快照缺少当前账号");
      closeActionsMenu(false);
      const root = bulkRoot();
      const bulk = {
        kind, tab: ["name","sort"].includes(kind) ? "replace" : "value", valid: captureBatchAccess(),
        operationId: `bulk-${Date.now()}-${Math.random().toString(36).slice(2)}`, startedAt: performance.now(),
        rows: rows.map(row => ({ appid: row.appid, official_name: row.official_name, base: transferBase(row.appid) })),
        params: { replace: { find: "", value: "" }, sequence: { type: "number", start: "1", prefix: "", suffix: "" }, insert: { insertType: "text", position: "before", value: "", type: "number", start: "1", prefix: "", suffix: "" }, manual: {}, value: { value: "" } },
        manual: new Map(), useOriginal: false, preview: [], revision: 0, frame: 0, ready: false, running: true, error: "", changed: 0, invalid: 0, clearedNames: 0,
        virtual: VIRTUAL.createVirtualWindow({ rowHeight: 80, viewportHeight: 320, overscan: 4 }),
      };
      bulk.index = new Map(bulk.rows.map((row, index) => [row.appid, index]));
      state.bulk = bulk;
      const tabs = ["name","sort"].includes(kind) ? `<div class="st-lin-bulk-tabs" role="tablist">${["replace", "sequence", "insert", "manual"].map(tab => `<button class="st-lin-btn" type="button" role="tab" id="st-lin-bulk-tab-${tab}" aria-controls="st-lin-bulk-panel" aria-selected="${tab === bulk.tab}" tabindex="${tab === bulk.tab ? 0 : -1}" data-lin-bulk-tab="${tab}">${esc(bulkText(tab))}</button>`).join("")}</div>` : "";
      setHtml(root, `<div class="st-lin-bulk-dialog"><header class="st-lin-head"><h3 id="st-lin-bulk-title">Steam Buff · ${esc(bulkText(kind))}</h3><button class="st-lin-btn" type="button" data-lin-bulk-cancel>${esc(i18n("common.close", "关闭"))}</button></header>${tabs}<div id="st-lin-bulk-panel" ${["name","sort"].includes(kind) ? 'role="tabpanel" aria-labelledby="st-lin-bulk-tab-replace"' : ""}><div class="st-lin-bulk-params" data-lin-bulk-params></div>${["name","sort"].includes(kind) ? `<label class="st-lin-bulk-original"><input type="checkbox" data-lin-bulk-original>${esc(bulkText("original"))}</label>` : ""}<div class="st-lin-bulk-columns"><span>AppID · ${esc(i18n("steam.independentName.colOfficial", "Steam 原名称"))}</span><span>${esc(bulkText("old"))}</span><span>${esc(bulkText("next"))}</span></div><div class="st-lin-bulk-scroll" data-lin-bulk-scroll><div data-lin-bulk-rows></div></div></div><p class="st-lin-msg" data-lin-bulk-warning></p><p class="st-lin-msg" role="status" data-lin-bulk-status></p><footer class="st-lin-filter-actions"><button class="st-lin-btn" type="button" data-lin-bulk-cancel>${esc(i18n("common.cancel", "取消"))}</button><button class="st-lin-btn st-lin-primary" type="button" data-lin-bulk-apply disabled>${esc(bulkText("apply"))}</button></footer></div>`, "library-independent-name-bulk-editor");
      root.hidden = false;
      bulkParameters();
      root.querySelector("[data-lin-bulk-scroll]").addEventListener("scroll", () => { if (state.bulk === bulk && !bulk.composing) renderBulkRows(); }, { passive: true });
      state.bulkSession = window.STDialogLifecycle.open({ root, restore: state.batchElement.querySelector("[data-lin-actions-toggle]"), initial: () => root.querySelector("input") || root.querySelector("[data-lin-bulk-cancel]"), onEscape: closeBulkEditor });
      state.bulkSession.focusInitial();
      refreshBulkStatus();
      refreshBatchSave();
      log.info("independent-name-bulk-start", "已打开选中游戏批量操作", { operation: kind, operationId: bulk.operationId, count: rows.length });
      await loadLibs();
      if (state.bulk !== bulk || !state.started) return;
      bulk.ready = true;
      scheduleBulkPreview();
    }

    function bulkField(kind) {
      return kind === "sort" || kind === "clear-sort" ? "native_sort_name" : kind === "name" || kind === "clear-name" ? "custom_name" : kind.replace(/^(generate|clear)-/, "");
    }

    // 只产生目标字段补丁。名称派生字段复用 fillGenerated，并先用既有读音契约校验生成结果。
    function bulkRow(row, index) {
      const bulk = state.bulk;
      const base = row.base;
      const field = bulkField(bulk.kind);
      const params = bulk.params[bulk.tab];
      const source = base[field] || (bulk.useOriginal && typeof row.official_name === "string" ? row.official_name : "");
      let patch = {};
      let value;
      let error = "";
      let note = "";
      if (["name","sort"].includes(bulk.kind)) {
        if (!base[field] && bulk.useOriginal && !source) error = bulkText("originalMissing");
        value = window.STNameEdit.transform({ source, tab: bulk.tab, params, index, manual: bulk.manual.get(row.appid) });
        if (value !== undefined && !error) {
          value = text(value);
          if (!base[field] && bulk.useOriginal && bulk.tab !== "sequence" && value === source) value = undefined;
        }
        if (value !== undefined && !error) {
          patch[field] = value;
          if (field === "custom_name" && value !== base.custom_name) {
            const next = { ...base, custom_name: value };
            const pair = value && (!base.mnemonic_locked || !base.pinyin_locked) ? window.SteamBuff.libraryCustomNameMnemonic.readings(value, {}, window.pinyinPro) : null;
            fillGenerated(next, base.custom_name, value, pair);
            for (const key of ["mnemonic", "pinyin", "mnemonic_locked", "pinyin_locked"]) if (next[key] !== base[key]) patch[key] = next[key];
          }
        }
      } else if (bulk.kind.startsWith("clear-")) {
        patch[field] = field === "aliases" ? [] : "";
        if (field === "custom_name") Object.assign(patch, { mnemonic: "", pinyin: "", mnemonic_locked: false, pinyin_locked: false });
        if (field === "mnemonic" || field === "pinyin") patch[`${field}_locked`] = true;
      } else {
        value = text(params.value);
        if (field !== "aliases" && !base.custom_name) error = bulkText("nameRequired");
        if (bulk.kind.startsWith("generate-") && !error) {
          value = window.SteamBuff.libraryCustomNameMnemonic.readings(base.custom_name, {}, window.pinyinPro)[field];
          if (!value) note = bulkText("noGeneration");
        }
        if (value && !error) {
          if (field === "aliases") {
            error = aliasError(value);
            if (!error && !hasAlias(base.aliases, value)) {
              if (aliasLimitReached(base.aliases)) error = bulkText("aliasLimit");
              else patch.aliases = [...base.aliases, value];
            }
          } else { patch[field] = value; patch[`${field}_locked`] = true; }
        }
      }
      if (Object.values(patch).some(value => typeof value === "string" && value.length > 200)) error = bulkText("tooLong");
      if (!error && field !== "native_sort_name" && field !== "aliases" && Object.hasOwn(patch, field)) {
        const errors = fieldErrors({ ...base, ...patch, base });
        error = Object.values(errors)[0] || "";
      }
      const changed = !error && Object.keys(patch).some(key => JSON.stringify(base[key]) !== JSON.stringify(patch[key]));
      return { appid: row.appid, original: row.official_name, before: ["name","sort"].includes(bulk.kind) ? source : base[field], next: patch[field] ?? (["name","sort"].includes(bulk.kind) ? source : base[field]), source, patch, changed, error, note };
    }

    function refreshBulkStatus() {
      const bulk = state.bulk;
      if (!bulk) return;
      const root = bulkRoot();
      root.querySelector("[data-lin-bulk-status]").textContent = (!bulk.errorShown && bulk.error) || (bulk.running ? bulkText("calculating") : bulkText("summary", { total: bulk.rows.length, changed: bulk.changed, unchanged: bulk.rows.length - bulk.changed - bulk.invalid, invalid: bulk.invalid }));
      root.querySelector("[data-lin-bulk-apply]").disabled = bulk.running || bulk.composing || !!bulk.error || bulk.invalid > 0 || !bulk.changed;
      for (const field of root.querySelectorAll("input, select, [data-lin-bulk-tab]")) field.disabled = bulk.committing === true;
      const clearsName = bulk.kind === "clear-name" || bulk.clearedNames > 0;
      const warning = bulk.kind === "clear-sort" ? bulkText("sortClearWarning") : clearsName ? bulkText("clearWarning") : ["clear-mnemonic", "clear-pinyin"].includes(bulk.kind) ? bulkText("clearedLock") : bulk.kind !== "name" && bulk.kind !== "aliases" ? bulkText("overwriteWarning") : "";
      root.querySelector("[data-lin-bulk-warning]").textContent = warning;
    }

    function renderBulkRows() {
      const bulk = state.bulk;
      if (!bulk) return;
      const root = bulkRoot();
      const scroller = root.querySelector("[data-lin-bulk-scroll]");
      const range = bulk.virtual.update({ scrollTop: scroller.scrollTop, viewportHeight: scroller.clientHeight || 320 }).range(bulk.preview.length);
      const display = value => Array.isArray(value) ? value.join(" · ") : value || bulkText("unset");
      const active = batchDocument().activeElement;
      const focus = active?.matches("[data-lin-bulk-manual]") ? { appid: active.dataset.linBulkManual, start: active.selectionStart, end: active.selectionEnd } : null;
      setHtml(root.querySelector("[data-lin-bulk-rows]"), `<div style="height:${range.before}px"></div>${bulk.preview.slice(range.start, range.end).map(row => `<div class="st-lin-bulk-row" ${row.changed ? 'data-changed="true"' : ""}><span title="${esc(row.original)}"><b>${row.appid}</b><small>${esc(row.original)}</small></span><span title="${esc(display(row.before))}">${esc(display(row.before))}</span><span>${["name","sort"].includes(bulk.kind) && bulk.tab === "manual" ? `<input type="text" maxlength="200" data-lin-bulk-manual="${row.appid}" aria-invalid="${!!row.error}" title="${esc(row.error)}" value="${esc(bulk.manual.has(row.appid) ? bulk.manual.get(row.appid) : row.source)}" aria-label="${row.appid} ${esc(bulkText("next"))}">` : `<span title="${esc(display(row.next))}">${esc(display(row.next))}</span>`}<small class="st-lin-bulk-error">${esc(row.error || row.note)}</small></span></div>`).join("")}<div style="height:${range.after}px"></div>`, "library-independent-name-bulk-preview");
      if (focus) {
        const input = root.querySelector(`[data-lin-bulk-manual="${focus.appid}"]`);
        input?.focus({ preventScroll: true });
        input?.setSelectionRange(focus.start, focus.end);
      }
    }

    // 输入只作废旧批次；每帧最多计算 16 个选中项，不注册轮询或逐次预览日志。
    function scheduleBulkPreview() {
      const bulk = state.bulk;
      if (!bulk) return;
      if (bulk.frame) batchWindow().cancelAnimationFrame(bulk.frame);
      const revision = ++bulk.revision;
      bulk.running = true;
      bulk.error = ""; bulk.errorShown = false;
      refreshBulkStatus();
      if (!bulk.ready || bulk.composing) return;
      const params = bulk.params[bulk.tab];
      if (bulk.kind !== "sort") {
        for (const input of bulkRoot().querySelectorAll('input[data-lin-bulk-param]:not([data-lin-bulk-param="find"]):not([data-lin-bulk-param="start"])')) {
          const reason = bulk.kind === "aliases" ? aliasError(text(input.value))
            : api.nameBatch.nameFieldError(input.value, bulkText(input.dataset.linBulkParam), i18n);
          api.nameBatch.markInput(input, reason ? "error" : "", reason);
        }
      }
      if (["name","sort"].includes(bulk.kind) && (bulk.tab === "sequence" || bulk.tab === "insert" && params.insertType === "sequence") && (!/^[1-9]\d*$/.test(params.start) || !Number.isSafeInteger(Number(params.start) + bulk.rows.length - 1))) {
        bulk.running = false; bulk.error = bulkText("invalidSequence");
        api.nameBatch.markInput(bulkRoot().querySelector('[data-lin-bulk-param="start"]'), "error", bulk.error);
        refreshBulkStatus(); return;
      }
      const results = [];
      const step = () => {
        bulk.frame = 0;
        if (state.bulk !== bulk || !state.started || revision !== bulk.revision) return;
        if (!bulk.valid()) { bulk.running = false; bulk.error = accessMessage(); refreshBulkStatus(); return; }
        try {
          const end = Math.min(results.length + 16, bulk.rows.length);
          while (results.length < end) results.push(bulkRow(bulk.rows[results.length], results.length));
          if (results.length < bulk.rows.length) { bulk.frame = batchWindow().requestAnimationFrame(step); return; }
          bulk.preview = results;
          bulk.changed = results.filter(row => row.changed).length;
          bulk.invalid = results.filter(row => row.error).length;
          bulk.clearedNames = results.filter(row => row.changed && row.patch.custom_name === "").length;
          bulk.running = false;
          renderBulkRows();
          refreshBulkStatus();
        } catch (error) { bulk.running = false; bulk.error = bulkText("failed"); refreshBulkStatus(); log.error("independent-name-bulk-preview-failed", "批量名称预览失败", { error, operation: bulk.kind, operationId: bulk.operationId, count: bulk.rows.length, durationMs: Math.round(performance.now() - bulk.startedAt) }); }
      };
      bulk.frame = batchWindow().requestAnimationFrame(step);
    }

    function switchBulkTab(tab) {
      const bulk = state.bulk;
      if (!bulk || bulk.running && bulk.committing) return;
      bulk.tab = tab;
      for (const button of bulkRoot().querySelectorAll("[data-lin-bulk-tab]")) {
        const selected = button.dataset.linBulkTab === tab;
        button.setAttribute("aria-selected", String(selected));
        button.tabIndex = selected ? 0 : -1;
      }
      bulkRoot().querySelector("#st-lin-bulk-panel").setAttribute("aria-labelledby", `st-lin-bulk-tab-${tab}`);
      bulkParameters();
      scheduleBulkPreview();
    }

    function onBulkInput(event) {
      const bulk = state.bulk;
      if (!bulk || bulk.committing || !event.target.closest("[data-lin-bulk-editor]")) return false;
      bulk.composing = event.isComposing === true;
      const field = event.target;
      if (bulk.composing) {
        if (bulk.frame) batchWindow().cancelAnimationFrame(bulk.frame);
        bulk.frame = 0;
        bulk.revision += 1;
        if (!field.matches("[data-lin-bulk-manual]")) bulk.running = true;
        refreshBulkStatus();
      }
      if (field.matches("[data-lin-bulk-param]")) {
        if (field.dataset.linBulkParam === "start") api.nameBatch.markInput(field, "", "");
        bulk.params[bulk.tab][field.dataset.linBulkParam] = field.value;
        if (field.dataset.linBulkParam === "insertType") { bulkParameters(); bulkRoot().querySelector('[data-lin-bulk-param="insertType"]').focus(); }
        if (!bulk.composing) scheduleBulkPreview();
      } else if (field.matches("[data-lin-bulk-original]")) {
        bulk.useOriginal = field.checked; scheduleBulkPreview();
      } else if (field.matches("[data-lin-bulk-manual]")) {
        const appid = Number(field.dataset.linBulkManual);
        bulk.manual.set(appid, field.value);
        if (bulk.composing) return true;
        if (bulk.running) { if (!bulk.composing) scheduleBulkPreview(); return true; }
        const index = bulk.index.get(appid);
        const previous = bulk.preview[index];
        const next = bulkRow(bulk.rows[index], index);
        bulk.preview[index] = next;
        bulk.changed += Number(next.changed) - Number(previous.changed);
        bulk.invalid += Number(!!next.error) - Number(!!previous.error);
        bulk.clearedNames += Number(next.changed && next.patch.custom_name === "") - Number(previous.changed && previous.patch.custom_name === "");
        field.closest(".st-lin-bulk-row").dataset.changed = String(next.changed);
        api.nameBatch.markInput(field, next.error ? "error" : "", next.error);
        field.parentElement.querySelector("small").textContent = next.error;
        refreshBulkStatus();
      }
      return true;
    }

    function reportFailure(error, bulk = state.bulk) {
      if (!state.started || state.bulk !== bulk) return;
      if (bulk) { bulk.running = false; bulk.committing = false; bulk.error = error.message || bulkText("failed"); bulk.errorShown = true; refreshBulkStatus(); }
      else renderTable();
      resultNotice(error.message || bulkText("failed"));
      log.error("independent-name-bulk-failed", "选中游戏批量操作失败", { error, operation: bulk?.kind, operationId: bulk?.operationId, count: bulk?.rows.length, durationMs: bulk ? Math.round(performance.now() - bulk.startedAt) : undefined });
    }

    // 分批准备目标补丁。最后复核目标，再合入最新草稿，等价刷新和无关编辑均可保留。
    async function applyBulkEditor() {
      const bulk = state.bulk;
      if (!bulk || bulk.running || bulk.composing || bulk.error || bulk.invalid || !bulk.changed) return;
      bulk.running = true;
      bulk.committing = true;
      refreshBulkStatus();
      if(bulkField(bulk.kind) === "native_sort_name") { await applySortBulk(bulk); return; }
      const prepared = [];
      const unchanged = (appid, base) => sameNameDraft(draftOf(appid), base) && sameNameDraft(cloudOf(appid), base.saved);
      for (let index = 0; index < bulk.preview.length; index += 1) {
        if (state.bulk !== bulk || !state.started) return;
        if (!bulk.valid()) throw new Error(accessMessage());
        const row = bulk.preview[index];
        if (row.changed) {
          const base = bulk.rows[index].base;
          if (!unchanged(row.appid, base)) throw new Error(bulkText("updated"));
          prepared.push({ row, base });
        }
        if ((index + 1) % 16 === 0) await new Promise(resolve => { bulk.commitFrame = { resolve, id: batchWindow().requestAnimationFrame(() => { bulk.commitFrame = null; resolve(); }) }; });
      }
      if (state.bulk !== bulk || !state.started) return;
      if (batchRefresh) await batchRefresh;
      if (state.bulk !== bulk || !state.started) return;
      if (!bulk.valid()) throw new Error(accessMessage());
      if (prepared.some(({row, base}) => !unchanged(row.appid, base))) throw new Error(bulkText("updated"));
      for (const {row, base} of prepared) {
        const current = draftOf(row.appid);
        state.drafts.set(row.appid, { ...current, aliases: current.aliases.slice(), edited: true, base: current.base || base.saved, ...row.patch, ...draftBase(row.appid) });
        finishNameEdit(row.appid);
      }
      syncSelectedDrafts();
      resultNotice(bulkText("applied", { n: bulk.changed }), false);
      log.info("independent-name-bulk-applied", "选中游戏批量修改已应用到草稿", { operation: bulk.kind, operationId: bulk.operationId, count: bulk.rows.length, changed: bulk.changed, durationMs: Math.round(performance.now() - bulk.startedAt) });
      closeBulkEditor("applied");
      renderTable();
    }

    // 排序名称与云端名称是不同目标；预览只提交此 Map，绝不触发名称派生字段。
    async function applySortBulk(bulk) {
      const prepared = new Map();
      const unchanged = row => {
        const current=state.nativeSort.get(row.appid), base=bulk.rows[bulk.index.get(row.appid)].base;
        return current?.ready && !current.error && current.value===base.native_sort_name && current.initial===base.native_sort_initial;
      };
      for(let index=0;index<bulk.preview.length;index++) {
        if(state.bulk!==bulk || !state.started) return;
        if(!bulk.valid()) throw new Error(accessMessage());
        const row=bulk.preview[index];
        if(row.changed) {
          if(!unchanged(row)) throw new Error(bulkText("updated"));
          const current=state.nativeSort.get(row.appid);
          prepared.set(row.appid,{...current,value:row.patch.native_sort_name,edited:row.patch.native_sort_name!==current.initial});
        }
        if((index+1)%16===0) await new Promise(resolve=>{bulk.commitFrame={resolve,id:batchWindow().requestAnimationFrame(()=>{bulk.commitFrame=null;resolve();})};});
      }
      if(state.bulk!==bulk || !state.started) return;
      if(!bulk.valid()) throw new Error(accessMessage());
      if(bulk.preview.some(row=>row.changed&&!unchanged(row))) throw new Error(bulkText("updated"));
      for(const [appid,value] of prepared) { state.nativeSort.set(appid,value); syncNativeDirty(appid); }
      resultNotice(bulkText("applied",{n:prepared.size}), false);
      log.info("independent-name-sort-bulk-applied","Steam 排序名称批量修改已应用到草稿",{operationId:bulk.operationId,count:prepared.size});
      closeBulkEditor("applied"); applySearch(); renderTable();
    }

    function refreshSyncHold() {
      const panel = state.batchElement?.querySelector("[data-lin-sync-hold]");
      if (!panel) return;
      const text = syncPauseReason();
      panel.hidden = !text;
      const message = panel.querySelector("[data-lin-sync-message]");
      if (message.textContent !== text) message.textContent = text;
      // 仅更新当前账号已挂载的待同步行，不重绘表格或打断正在选取的错误正文
      if (syncHoldText !== text) {
        syncHoldText = text;
        for (const tr of state.batchElement.querySelectorAll("[data-lin-body] tr[data-appid]")) {
          const appid = Number(tr.dataset.appid);
          if (state.snapshot.pending?.[appid]) tr.querySelector("[data-name-status]").dataset.nameStatus = rowState(appid, draftOf(appid)).tone;
        }
      }
      panel.querySelector("[data-lin-sync-retry]").disabled = state.busy || !!state.syncRetry;
    }

    function syncPauseReason() {
      const owner = state.snapshot.userId;
      const hold = document.documentElement.getAttribute(SYNC_HOLD_ATTR);
      const upload = owner && hold === `${owner}:upload`;
      const read = owner && hold === `${owner}:read`;
      return upload ? i18n("steam.independentName.syncUploadPaused", "名称已保存在本机，云端同步受阻")
        : read ? i18n("steam.independentName.syncReadPaused", "云端名称读取受阻") : "";
    }

    async function retryNameSync() {
      if (state.syncRetry || state.busy) return;
      const ownerId = state.snapshot.userId;
      const controller = new AbortController();
      state.syncRetry = controller;
      refreshSyncHold();
      try {
        const { data } = await request("retry-sync", { ownerId }, 122_000, controller.signal);
        if (controller.signal.aborted || ownerId !== state.snapshot.userId) return;
        adoptSnapshot(data);
        state.message = "";
        applySearch();
        renderTable();
      } catch (error) {
        if (controller.signal.aborted) return;
        state.message = i18n("steam.independentName.syncRetryFailed", "重试同步未完成");
        log.warn("independent-name-retry-failed", "独立名称手动重试未完成", { error });
        renderTable();
      } finally {
        if (state.syncRetry === controller) {
          state.syncRetry = null;
          refreshSyncHold();
        }
      }
    }

    function refreshBatchSave() {
      const modal = state.batchElement;
      const button = modal?.querySelector("[data-lin-save-all]");
      if (!button) return;
      const locked = !batchOwner || state.busy || !!state.nameRun || !!state.bulk || !!state.transfer || !!conversion;
      // 输入和滚动复用已维护的筛选内计数，三态同步不遍历整库或重建列表
      const selectAll = modal.querySelector("[data-lin-select-all]");
      selectAll.checked = state.filtered.length > 0 && state.filteredSelected === state.filtered.length;
      selectAll.indeterminate = state.filteredSelected > 0 && state.filteredSelected < state.filtered.length;
      selectAll.disabled = locked || state.filtered.length === 0;
      selectAll.title = selectAll.checked ? bulkText("cancelSelection") : i18n("steam.independentName.selectAll", "全选");
      button.disabled = state.batchSaving || locked || state.selectedDrafts.size === 0;
      button.textContent = state.batchSaving
        ? i18n("steam.independentName.saving", "正在保存...")
        : i18n("steam.independentName.saveChanges", "保存修改");
      const reset = modal.querySelector("[data-lin-table-reset]");
      if (reset) reset.disabled = !state.tableReady || state.busy || state.batchSaving;
      const quota = Number(state.snapshot.quota);
      const quotaText = quota === -1 ? i18n("steam.independentName.quotaUnlimited", "额度不限") : i18n("steam.independentName.quotaUsed", "已用 $count$ / $quota$", { count: state.snapshot.userId.startsWith("V2:") ? state.snapshot.used : state.snapshot.count, quota });
      modal.querySelector("[data-lin-stats]").textContent = batchOwner ? `${i18n("steam.independentName.batchStats", "总 $total$ 款 · 筛选后 $filtered$ 款 · 已勾选 $selected$ 款 · 未保存修改 $dirty$ 款", { total: state.rows.length, filtered: state.filtered.length, selected: state.selected.size, dirty: state.dirtyRows.size })} · ${i18n("steam.independentName.nameQuota", "名称额度：")} ${quotaText}` : "";
      modal.querySelector("[data-lin-selected-count]").textContent = batchOwner ? i18n("steam.independentName.selectedCount", "已选 $n$ 款", { n: state.selected.size }) : "";
      modal.querySelector("[data-lin-export]").disabled = locked || state.batchSaving;
      const reference = modal.querySelector("[data-lin-reference-many]");
      reference.disabled = locked || state.batchSaving || !state.selected.size;
      reference.textContent = state.nameRun?.rid ? i18n("steam.independentName.fetchingCommunity", "正在获取社区名称...") : i18n("steam.independentName.fetchCommunity", "获取社区名称");
      modal.querySelector("[data-lin-convert]").disabled = reference.disabled;
      modal.querySelector("[data-lin-ai-many]").disabled = reference.disabled;
      modal.querySelector("[data-lin-index-many]").disabled = reference.disabled;
      modal.querySelector("[data-lin-microsoft-many]").disabled = reference.disabled;
      for (const control of modal.querySelectorAll("[data-lin-selection], [data-lin-select], [data-lin-search], [data-lin-filter-open], [data-lin-filter-add], [data-lin-import]")) control.disabled = locked;
      modal.querySelector("[data-lin-actions-toggle]").disabled = locked || state.batchSaving;
      for (const control of modal.querySelectorAll("[data-lin-bulk-action]")) {
        control.disabled = locked || state.batchSaving || !state.selected.size;
        control.title = state.selected.size ? "" : bulkText("selectFirst");
      }
      modal.querySelector("[data-lin-filter-clear]").disabled = locked || !state.filters.length;
      modal.querySelector("[data-lin-filter-chips]").inert = locked;
    }

    function selectReadingChoice(control, choice, root, preview = true) {
      control.model = window.SteamBuff.libraryCustomNameMnemonic.selectReading(control.model, Number(choice.dataset.linReadingIndex), choice.dataset.linReadingValue);
      const group = choice.closest(".st-lin-reading-group");
      for (const button of group.querySelectorAll("[data-lin-reading-value]")) button.setAttribute("aria-pressed", String(button === choice));
      if (preview) {
        root.querySelector("[data-lin-reading-full]").textContent = control.model.pinyin;
        root.querySelector("[data-lin-reading-mnemonic]").textContent = control.model.mnemonic;
      }
    }

    function applyReading(control) {
      const draft = ensureEdited(control.appid);
      draft.pinyin = control.model.pinyin;
      draft.mnemonic = control.model.mnemonic;
      draft.pinyin_locked = true;
      draft.mnemonic_locked = true;
      control.model.replace = false;
      control.base = readingBase(control.appid);
      const root = control.root || document.getElementById(MODAL);
      const pinyin = control.root
        ? state.batchElement?.querySelector(`tr[data-appid="${control.appid}"] input.st-lin-pinyin`)
        : root.querySelector("[data-lin-single-pinyin]");
      const mnemonic = control.root
        ? state.batchElement?.querySelector(`tr[data-appid="${control.appid}"] input.st-lin-mnemonic`)
        : root.querySelector("[data-lin-single-mnemonic]");
      if (pinyin) pinyin.value = draft.pinyin;
      if (mnemonic) mnemonic.value = draft.mnemonic;
      if (control.root) {
        control.root.querySelector("[data-lin-reading-preview]").hidden = true;
        finishNameEdit(control.appid);
        refreshRowState(pinyin?.closest("tr"), control.appid);
      } else refreshSingleState();
      refreshBatchSave();
    }

    function onReadingClick(event, control) {
      const choice = event.target.closest("[data-lin-reading-value]");
      const apply = event.target.closest("[data-lin-reading-apply]");
      if (!choice && !apply) return false;
      if (!control?.model || control.error) return true;
      if (!sameReadingBase(control.base, readingBase(control.appid))) {
        refreshBatchReading(control.appid);
        return true;
      }
      if (choice) {
        selectReadingChoice(control, choice, control.root);
      }
      if (apply || !control.model.replace) applyReading(control);
      if (apply) closeReadingPopup(true);
      return true;
    }

    function closeAliasEditor() {
      if (!state.aliasEditor && !state.aliasSession) return;
      const appid = state.aliasEditor?.appid;
      const session = state.aliasSession;
      state.aliasSession = null;
      state.aliasEditor = null;
      const modal = state.batchElement;
      const editor = modal?.querySelector("[data-lin-alias-editor]");
      if (editor) {
        editor.hidden = true;
        if (conversion) editor.inert = true;
      }
      session?.close?.();
      if (appid && !conversion) modal?.querySelector(`tr[data-appid="${appid}"] [data-lin-alias-edit]`)?.focus?.({ preventScroll: true });
    }

    // 编辑区只维护当前游戏的别名副本，确认后写回待统一保存的草稿。
    function openAliasEditor(appid, opener, preview = null) {
      const modal = state.batchElement;
      const editor = modal?.querySelector("[data-lin-alias-editor]");
      if (!editor || !appid) return;
      const aliases = (preview ? preview.draft : draftOf(appid)).aliases.slice();
      state.aliasEditor = { appid, preview, aliases, base: aliases.slice(), editing: -1, input: "", message: "" };
      const official = preview ? preview.official : opener.closest("tr")?.querySelector(".st-lin-official .st-lin-clip")?.textContent || "";
      setHtml(editor, `
        <div class="st-lin-alias-dialog">
          <header class="st-lin-head">
            <h3 id="st-lin-alias-title">${esc(i18n("steam.independentName.aliasEdit", "编辑别名"))}</h3>
            <button class="st-lin-close" type="button" data-lin-alias-cancel aria-label="${esc(i18n("common.close", "关闭"))}">×</button>
          </header>
          <p class="st-lin-alias-game">${esc(official)} <span>AppID ${appid}</span></p>
          <div class="st-lin-alias-tags" data-lin-alias-tags></div>
          <div class="st-lin-alias-entry">
            <input data-lin-alias-editor-input type="text" aria-label="${esc(i18n("steam.independentName.colAlias", "别名"))}" placeholder="${esc(i18n("steam.independentName.aliasHint", "回车或空格添加"))}">
            <button class="st-lin-btn" type="button" data-lin-alias-commit></button>
            <button class="st-lin-btn" type="button" data-lin-alias-edit-cancel hidden>${esc(i18n("common.cancel", "取消"))}</button>
          </div>
          <p class="st-lin-alias-hint">${esc(i18n("steam.independentName.aliasEditorHint", "点击标签修改，确认后点击该行保存。"))}</p>
          <p class="st-lin-msg" data-lin-alias-msg role="status"></p>
          <footer class="st-lin-alias-actions">
            <button class="st-lin-btn" type="button" data-lin-alias-cancel>${esc(i18n("common.cancel", "取消"))}</button>
            <button class="st-lin-btn st-lin-primary" type="button" data-lin-alias-confirm>${esc(i18n("common.confirm", "确认"))}</button>
          </footer>
        </div>
      `, "library-independent-name-alias-editor");
      // 转换层打开时同级面板已被置为 inert，进入别名子弹窗时将焦点交给它
      if (preview) editor.inert = false;
      editor.hidden = false;
      renderAliasEditor();
      const life = window.STDialogLifecycle;
      state.aliasSession = life.open({
        root: editor,
        restore: opener,
        initial: () => editor.querySelector("[data-lin-alias-editor-input]:not(:disabled)") || editor.querySelector("[data-lin-alias-confirm]"),
        onEscape: closeAliasEditor,
      });
      state.aliasSession.focusInitial();
    }

    function renderAliasEditor() {
      const draft = state.aliasEditor;
      const editor = state.batchElement?.querySelector("[data-lin-alias-editor]");
      if (!draft || !editor) return;
      setHtml(editor.querySelector("[data-lin-alias-tags]"), draft.aliases.map((alias, index) => `
        <span class="st-lin-alias-tag">
          <button type="button" data-lin-alias-item="${index}" aria-pressed="${draft.editing === index}">${esc(alias)}</button>
          <button type="button" data-lin-alias-remove="${index}" aria-label="${esc(i18n("steam.independentName.aliasRemove", "删除别名：$alias$", { alias }))}">×</button>
        </span>
      `).join(""), "library-independent-name-alias-tags");
      const input = editor.querySelector("[data-lin-alias-editor-input]");
      input.value = draft.input;
      input.disabled = draft.editing < 0 && aliasLimitReached(draft.aliases);
      const commit = editor.querySelector("[data-lin-alias-commit]");
      commit.textContent = i18n(draft.editing < 0 ? "common.add" : "common.save", draft.editing < 0 ? "添加" : "保存");
      commit.disabled = input.disabled || !text(draft.input);
      editor.querySelector("[data-lin-alias-confirm]").disabled = draft.editing >= 0 && !text(draft.input);
      editor.querySelector("[data-lin-alias-edit-cancel]").hidden = draft.editing < 0;
      refreshAliasInput(editor, draft);
    }

    function refreshAliasInput(editor, draft) {
      const input = editor.querySelector("[data-lin-alias-editor-input]");
      const reason = pendingAliasError(draft.aliases, text(draft.input), draft.editing);
      const changed = draft.input !== (draft.editing < 0 ? "" : draft.aliases[draft.editing]);
      input.dataset.nameChange = reason ? "error" : changed ? "dirty" : "";
      api.nameBatch.markInput(input, input.dataset.nameChange, reason);
      editor.querySelector("[data-lin-alias-msg]").textContent = draft.message && reason;
    }

    function commitAliasInput() {
      const draft = state.aliasEditor;
      if (!draft) return false;
      const alias = text(draft.input);
      if (!alias) return draft.editing < 0;
      draft.message = aliasError(alias);
      if (draft.message) {
        renderAliasEditor();
        return false;
      }
      if (hasAlias(draft.aliases, alias, draft.editing)) {
        resultNotice(i18n("steam.independentName.aliasDuplicate", "这个别名已存在"));
        renderAliasEditor();
        return false;
      }
      if (draft.editing < 0 && aliasLimitReached(draft.aliases)) return false;
      if (draft.editing < 0) draft.aliases.push(alias);
      else draft.aliases[draft.editing] = alias;
      draft.input = "";
      draft.editing = -1;
      draft.message = "";
      renderAliasEditor();
      const editor = state.batchElement?.querySelector("[data-lin-alias-editor]");
      (editor?.querySelector("[data-lin-alias-editor-input]:not(:disabled)") || editor?.querySelector("[data-lin-alias-confirm]"))?.focus({ preventScroll: true });
      return true;
    }

    function onAliasClick(event) {
      const draft = state.aliasEditor;
      if (!draft || !event.target.closest("[data-lin-alias-editor]")) return false;
      if (event.target.closest("[data-lin-alias-cancel]")) {
        closeAliasEditor();
      } else if (event.target.closest("[data-lin-alias-confirm]")) {
        if (!commitAliasInput()) return true;
        if (draft.preview) {
          draft.preview.draft.aliases = draft.aliases.slice();
          const button = conversion.root.querySelector(`[data-convert-id="${draft.appid}"] [data-lin-alias-edit]`);
          setHtml(button, aliasSummaryHtml(draft.aliases), "library-independent-name-alias-summary");
          conversion.aliasChanged(draft.preview, button);
          closeAliasEditor();
          return true;
        }
        const current = draftOf(draft.appid).aliases;
        if (JSON.stringify(current) !== JSON.stringify(draft.base)) {
          resultNotice(i18n("steam.independentName.aliasChanged", "别名已更新，请关闭后重新打开编辑区"));
          renderAliasEditor();
          return true;
        }
        if (JSON.stringify(draft.aliases) !== JSON.stringify(current)) {
          ensureEdited(draft.appid).aliases = draft.aliases.slice();
          const summary = state.batchElement?.querySelector(`tr[data-appid="${draft.appid}"] [data-lin-alias-edit]`);
          if (summary) setHtml(summary, aliasSummaryHtml(draft.aliases), "library-independent-name-alias-summary");
          finishNameEdit(draft.appid);
          refreshRowState(summary?.closest("tr"), draft.appid);
          refreshBatchSave();
        }
        closeAliasEditor();
      } else if (event.target.closest("[data-lin-alias-commit]")) {
        commitAliasInput();
      } else {
        const item = event.target.closest("[data-lin-alias-item]");
        const remove = event.target.closest("[data-lin-alias-remove]");
        if (item) {
          draft.editing = Number(item.dataset.linAliasItem);
          draft.input = draft.aliases[draft.editing];
        } else if (remove) {
          const index = Number(remove.dataset.linAliasRemove);
          draft.aliases.splice(index, 1);
          if (draft.editing === index) { draft.editing = -1; draft.input = ""; }
          else if (draft.editing > index) draft.editing -= 1;
        } else if (event.target.closest("[data-lin-alias-edit-cancel]")) {
          draft.editing = -1;
          draft.input = "";
        } else return true;
        draft.message = "";
        renderAliasEditor();
        state.batchElement?.querySelector("[data-lin-alias-editor-input]:not(:disabled)")?.focus({ preventScroll: true });
      }
      return true;
    }

    // 只读快照模块留下的 syncErrors。指纹对不上的旧错误已在 normalize 丢掉
    function syncStatus(appid) {
      return cloudState(appid).status;
    }

    function cloudState(appid) {
      const key = String(appid);
      const result = state.snapshot.syncErrors?.[key];
      const pending = !!state.snapshot.pending?.[key];
      return { status: nameSyncStatus(pending, result, !!state.snapshot.items?.[key], state.snapshot.quota), issue: pending && result };
    }

    function nameSyncStatus(pending, result, saved, quota) {
      if (pending && result?.conflict) return { kind: "rejected", conflict: true, text: i18n("buff_nameConflict", "云端名称已变化") };
      if (pending && result?.waitingCatalog) {
        const text = result.code === "catalog_unavailable"
          ? i18n("buff_nameCatalogUnavailable", "暂未获取到游戏资料，等待入库")
          : i18n("buff_waiting", "等待游戏资料入库，已保留提交");
        return { kind: "waiting", text };
      }
      if (pending && result?.message) {
        // 本地预留名额暂满时尚未提交，不能显示为云端拒绝
        if (result.code === "quota_local" || result.code === "quota_exhausted" || result.code === "not_allowed") {
          const text = quota === 0 || result.code === "not_allowed"
            ? i18n("buff_nameQuotaDenied", "当前权益不包含自定义名称")
            : i18n("buff_nameQuotaFull", "自定义名称额度已用完");
          return { kind: "rejected", text };
        }
        const message = result.code ? i18n("buff_nameRejected", "名称未保存，请核对云端记录后编辑") : result.message;
        return { kind: "rejected", text: i18n("steam.independentName.syncBlocked", "云端拒绝：$message$", { message }) };
      }
      if (pending) {
        return {
          kind: "waiting",
          text: i18n("steam.independentName.waitingCloud", "等待云端处理"),
        };
      }
      if (saved) {
        return {
          kind: "saved",
          text: i18n("steam.independentName.saved", "已同步到云端"),
        };
      }
      return { kind: "", text: "" };
    }

    function slot(html) {
      return `<div class="st-lin-slot">${html}</div>`;
    }

    // 独立名称和 Steam 排序名称分开确认，只有对应字段收到回执才撤销改动标记
    function rowState(appid, draft) {
      const sort = state.nativeSort.get(appid);
      const result = nameState(draft, sort, cloudState(appid), "");
      // 批量表格同时显示独立排序的处理进度，单条标题只标记名称同步和异常
      if (!result.tone || result.tone === "saved") {
        if (sort?.edited || sort?.loading) result.tone = "pending";
        else if (sort?.value) result.tone = "saved";
      }
      return result;
    }

    function fieldErrors(draft) {
      const errors = {};
      for (const key of ["custom_name", "mnemonic", "pinyin"]) {
        if (draft[key] === draft.base[key]) continue;
        const label = key === "custom_name" ? i18n("steam.independentName.colCustom", "自定义名称")
          : key === "mnemonic" ? i18n("steam.independentName.colMnemonic", "助记符") : i18n("steam.independentName.colPinyin", "拼音全拼");
        const error = api.nameBatch.nameFieldError(draft[key], label, i18n, state.snapshot.userId.startsWith("V2:"));
        if (error) errors[key === "custom_name" ? "custom" : key] = error;
      }
      return errors;
    }

    function nameState(draft, sort, { status, issue }, pendingAlias) {
      const fields = {}, errors = draft.edited ? fieldErrors(draft) : {};
      if (draft.edited) {
        const base = draft.base;
        if (draft.custom_name !== base.custom_name) fields.custom = "dirty";
        if (!sameAliases(draft, base)) fields.alias = "dirty";
        for (const key of ["mnemonic", "pinyin"]) {
          if (draft[key] !== base[key] || draft[key + "_locked"] !== base[key + "_locked"]) fields[key] = "dirty";
        }
      }
      if (pendingAlias) {
        fields.alias = "dirty";
        const error = pendingAliasError(draft.aliases, pendingAlias);
        if (error) errors.alias = error;
      }
      const edited = Object.keys(fields).length > 0;
      const invalid = Object.keys(errors)[0];
      if (sort?.error || sort?.writeError) errors.sort = sort.error || sort.writeError;
      else if (sort?.edited) fields.sort = "dirty";
      for (const key of Object.keys(errors)) fields[key] = "error";
      const waiting = issue?.waitingCatalog || issue?.code === "quota_local";
      const held = status.kind === "waiting" && (state.currentGame ? syncPauseReason() : syncHoldText);
      let tone = "";
      if (draft.conflict || draft.saveError || errors.sort || (status.kind === "rejected" && !waiting)) tone = "error";
      else if (invalid || waiting || held) tone = "warning";
      else if (edited || status.kind === "waiting") tone = "pending";
      else if (status.kind === "saved") tone = "saved";
      return { fields, errors, tone, sort, status, issue, edited, invalid, held };
    }

    function describeRow(appid) {
      const draft = draftOf(appid);
      return describeName(draft, rowState(appid, draft));
    }

    function describeName(draft, { sort, status, issue, errors, edited, held }) {
      const unsaved = i18n("steam.nameBatch.unsaved", "未保存");
      const failed = i18n("steam.nameBatch.saveFailed", "保存失败");
      const local = draft.saveError ? failed : edited ? unsaved
        : status.kind ? i18n("steam.nameBatch.saved", "已保存")
        : sort?.initial ? i18n("steam.nameBatch.steamSaved", "已写入 Steam") : "—";
      const details = [draft.saveError];
      let cloud = held || status.text || "—";
      if (issue) {
        const quotaLocal = issue.code === "quota_local";
        cloud = status.conflict ? i18n("buff_nameConflict", "云端名称已变化")
          : quotaLocal ? i18n("steam.nameBatch.notSubmitted", "未提交")
          : issue.waitingCatalog ? i18n("steam.nameBatch.waitingCatalog", "等待入库")
          : i18n("steam.nameBatch.syncFailed", "同步失败");
        // 部分回执只有错误码，快照中的 message 此时与本地化摘要相同
        const summary = status.text;
        const reason = summary.endsWith(issue.message) ? issue.code : issue.message;
        const message = issue.code && reason
          ? i18n("steam.nameBatch.reason", "$summary$，原因：$reason$", { summary, reason })
          : issue.message;
        details.push(issue.code && reason !== issue.code ? `${message}\n${issue.code}` : message);
        if (held) details.push(held);
      }
      // 新草稿尚未提交，待办和拒绝回执只代表上一次本地保存
      if (edited) cloud = status.kind
        ? i18n("steam.nameBatch.previous", "上次保存 · $status$", { status: cloud })
        : i18n("steam.nameBatch.notSubmitted", "未提交");
      if (draft.conflict) details.push(i18n("steam.independentName.draftConflict", "云端名称已更新，这行还有未保存的修改"));
      details.push(...Object.values(errors));
      const sortText = sort?.loading ? i18n("steam.independentName.loading", "正在加载...")
        : errors.sort ? i18n("steam.nameBatch.abnormal", "异常") : sort?.edited ? unsaved
        : sort?.ready ? i18n("steam.nameBatch.normal", "正常") : "—";
      return { local, cloud, sort: sortText, details, compare: status.conflict, reload: !!errors.sort && !sort.loading };
    }

    // 名称变更后手填旧读音或主动清空也属于手工选择，保存时不能再自动覆盖
    function editReading(draft, key, value) {
      draft[key] = value;
      const lock = key + "_locked";
      draft[lock] = draft.custom_name !== draft.base.custom_name || value !== draft.base[key] || draft.base[lock];
    }

    function finishNameEdit(appid) {
      const draft = state.drafts.get(appid);
      if (!draft) return;
      delete draft.saveError;
      if (!state.batchSaving && !draft.conflict && sameNameDraft(draft, draft.base)) {
        state.drafts.delete(appid);
        reportEdits();
        syncSelectedDraft(appid);
      }
    }

    function refreshRowState(tr, appid) {
      if (tr) rowStatus.update(tr, rowState(appid, draftOf(appid)));
    }

    function rowsHtml(range) {
      const list = state.filtered.slice(range.start, range.end);
      const visible = new Set(list.map(row => row.appid));
      for (const appid of state.batchReadings.keys()) {
        if (!visible.has(appid)) state.batchReadings.delete(appid);
      }
      return list.map((row) => {
        const draft = draftOf(row.appid);
        const status = rowState(row.appid, draft);
        const official = esc(row.official_name);
        const errorAttr = key => status.errors[key] ? `aria-invalid="true" title="${esc(status.errors[key])}"` : "";
        const cells = {
          appid: slot(String(row.appid)),
          official: slot(`<div class="st-name-original"><span class="st-lin-clip" title="${official}">${official}</span>${rowStatus.icon(row.appid, status.tone)}</div>`),
          custom: slot(`<input ${errorAttr("custom")} class="st-lin-name" type="text" maxlength="200" value="${esc(draft.custom_name)}">`),
          alias: slot(aliasHtml(row.appid, draft.aliases)),
          mnemonic: slot(readingCell("mnemonic", draft.mnemonic, batchReading(row.appid), { attributes: errorAttr("mnemonic") })),
          pinyin: slot(readingCell("pinyin", draft.pinyin, batchReading(row.appid), { attributes: errorAttr("pinyin") })),
          sort: slot(nativeCell(row.appid)),
        };
        return `<tr data-appid="${row.appid}"><td class="st-lin-check">${slot(`<input type="checkbox" data-lin-select="${row.appid}" aria-label="${esc(i18n("steam.independentName.selectGame", "勾选 $name$", { name: row.official_name }))}" ${state.selected.has(row.appid) ? "checked" : ""} ${state.nameRun ? "disabled" : ""}>`)}</td>${state.tablePrefs.order.map(id => `<td class="st-lin-${id}" data-lin-col="${id}" data-name-change="${status.fields[id] || ""}">${cells[id]}</td>`).join("")}</tr>`;
      }).join("");
    }

    function fieldKind(input) {
      if (input.classList?.contains("st-lin-native-sort")) return "sort";
      if (input.classList?.contains("st-lin-name")) return "name";
      if (input.classList?.contains("st-lin-mnemonic")) return "mnemonic";
      if (input.classList?.contains("st-lin-pinyin")) return "pinyin";
      return "";
    }

    // 名称类字段只抄当前焦点，避免把上一帧画面写回已更新的草稿
    function rememberEditing(body) {
      const active = batchDocument().activeElement;
      let focus = null;
      const inputs = typeof body.querySelectorAll === "function" ? body.querySelectorAll("input") : [];
      for (const input of inputs) {
        const appid = Number(input.closest("tr")?.dataset.appid) || 0;
        const kind = fieldKind(input);
        if (!appid || !kind) {
          continue;
        }
        if (kind === "sort") {
          const sort = state.nativeSort.get(appid);
          if (input === active && sort?.ready) {
            sort.value = input.value; sort.edited = sort.value !== sort.initial; syncNativeDirty(appid);
            focus = { appid, kind, start: input.selectionStart, end: input.selectionEnd };
          }
          continue;
        }
        if (input === active) {
          const key = kind === "name" ? "custom_name" : kind;
          if (input.value !== draftOf(appid)[key]) {
            const edited = ensureEdited(appid);
            if (kind === "name") edited.custom_name = input.value;
            else editReading(edited, key, input.value);
          }
        }
        if (input === active) {
          focus = { appid, kind, start: input.selectionStart, end: input.selectionEnd };
        }
      }
      return focus;
    }

    function restoreFocus(body, focus) {
      if (!focus || typeof body.querySelector !== "function") {
        return;
      }
      const selector = {
        name: ".st-lin-name",
        mnemonic: ".st-lin-mnemonic",
        pinyin: ".st-lin-pinyin",
        sort: ".st-lin-native-sort",
      }[focus.kind];
      const input = body.querySelector(`tr[data-appid="${focus.appid}"] ${selector}`);
      if (!input || input.disabled) {
        return;
      }
      input.focus({ preventScroll: true });
      if (typeof focus.start === "number" && typeof focus.end === "number") {
        input.setSelectionRange(focus.start, focus.end);
      }
    }

    function sameWindow(range) {
      return painted
        && painted.start === range.start
        && painted.end === range.end
        && painted.before === range.before
        && painted.after === range.after;
    }

    function renderTable(reason) {
      const modal = state.batchElement;
      const body = modal?.querySelector("[data-lin-body]");
      const scroller = modal?.querySelector("[data-lin-scroll]");
      if (!body || !scroller) {
        return;
      }
      const total = state.filtered.length;
      const range = state.virtual
        ? state.virtual.update({ scrollTop: scroller.scrollTop, viewportHeight: scroller.clientHeight || VIEWPORT_HEIGHT }).range(total)
        : { start: 0, end: total, before: 0, after: 0 };
      // 可见窗口未变时保留现有输入节点，滚动不重建表格
      if (reason === "scroll" && sameWindow(range)) {
        return;
      }
      state.tableControl?.beforeRender();
      window.clearTimeout(state.batchReadingTimer);
      rowStatus.close();
      const focus = rememberEditing(body);
      setHtml(body, `
        <div style="height:${range.before}px"></div>
        <table class="st-lin-table">${window.SteamBuff.nameBatch.colgroupHtml(state.tablePrefs.order)}
          <tbody>${rowsHtml(range)}</tbody>
        </table>
        <div style="height:${range.after}px"></div>
      `, "library-independent-name-rows");
      painted = { start: range.start, end: range.end, before: range.before, after: range.after };
      refreshTableHeaders();
      restoreFocus(body, focus);
      refreshBatchSave();
      const msg = modal.querySelector("[data-lin-msg]");
      if (msg) {
        let rejectedText = "";
        for (const id of Object.keys(state.snapshot.syncErrors || {})) {
          const status = syncStatus(id);
          if (status.kind === "rejected") {
            rejectedText = status.text;
            break;
          }
        }
        msg.textContent = state.message || rejectedText;
        msg.hidden = !msg.textContent;
      }
    }

    function batchModalHtml() {
      const resetLabel = esc(tableText("reset", "恢复默认表格"));
      const closeLabel = esc(i18n("common.close", "关闭"));
      const resetIcon = `<svg viewBox="0 0 1024 1024" fill="currentColor" aria-hidden="true" focusable="false">${TABLE.icons.reset.map(path => `<path d="${path}"></path>`).join("")}</svg>`;
      return `
        <div class="st-lin-dialog">

          <header class="st-lin-head">
            <h2 id="st-lin-batch-title">${esc(i18n("steam.independentName.batchTitle", "Steam Buff · 批量设置自定义名称"))}</h2>
            <button class="st-lin-close" type="button" data-lin-table-reset aria-label="${resetLabel}" title="${resetLabel}">${resetIcon}</button>
            <button class="st-lin-close" type="button" data-lin-close aria-label="${closeLabel}" title="${closeLabel}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M2.5 2.5l19 19M21.5 2.5l-19 19"></path></svg></button>
          </header>
          <div class="st-lin-top">
            ${filterUI().shellHtml()}
            <p class="st-lin-msg st-lin-filter-stats" data-lin-stats></p>
            ${window.SteamBuff.nameBatch.toolbarHtml({esc,i18n,saveAttr:"data-lin-save-all",saveDisabled:true,selectedAttr:"data-lin-selected-count",actionsAttr:"data-lin-actions-toggle",menuId:"st-lin-actions-menu",menuAttr:"data-lin-actions-menu",menuHtml:actionsMenuHtml(),searchAttr:"data-lin-search",searchValue:state.search,searchLabel:i18n("steam.independentName.search","搜索名称 / AppID / 别名"),fileAttr:"data-lin-file"})}
            <p class="st-lin-msg" data-lin-msg role="status" hidden></p>
            <div data-lin-comparison hidden></div>
            <div data-lin-sync-hold hidden>
              <p class="st-lin-msg" data-lin-sync-message role="status"></p>
              <button class="st-lin-btn" type="button" data-lin-sync-retry>${esc(i18n("steam.independentName.retrySync", "重试同步"))}</button>
            </div>
            <p class="st-lin-msg" data-lin-table-status role="status" hidden></p>
          </div>
          <div class="st-lin-cols">
            <table class="st-lin-table">${window.SteamBuff.nameBatch.colgroupHtml(state.tablePrefs.order)}
              <thead>
                <tr data-lin-header>${headersHtml()}</tr>
              </thead>
            </table>
          </div>
          <div class="st-lin-scroll" data-lin-scroll>
            <div data-lin-body></div>
          </div>
        </div>
        <section class="st-lin-alias-layer" data-lin-reference-confirm role="dialog" aria-modal="true" aria-labelledby="st-lin-reference-title" hidden>
          <div class="st-lin-reference-dialog">
            <h3 id="st-lin-reference-title">${esc(i18n("steam.independentName.replaceCommunityTitle", "替换已勾选游戏的名称？"))}</h3>
            <p data-lin-reference-confirm-msg></p>
            <div class="st-lin-filter-actions">
              <button class="st-lin-btn" type="button" data-lin-reference-cancel>${esc(i18n("common.cancel", "取消"))}</button>
              <button class="st-lin-btn st-lin-primary" type="button" data-lin-reference-accept>${esc(i18n("common.confirm", "确认"))}</button>
            </div>
          </div>
        </section>
        <section class="st-lin-alias-layer" data-lin-conversion role="dialog" aria-modal="true" aria-labelledby="st-lin-convert-title" hidden></section>
        <section class="st-lin-alias-layer" data-lin-alias-editor role="dialog" aria-modal="true" aria-labelledby="st-lin-alias-title" hidden></section>
        <section class="st-lin-alias-layer" data-lin-bulk-editor role="dialog" aria-modal="true" aria-labelledby="st-lin-bulk-title" hidden></section>
        <dialog class="st-lin-transfer-layer" data-lin-transfer aria-labelledby="st-lin-transfer-title"></dialog>
      `;
    }

    const loadEditorScript = path => new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = api.path.url(path);
      script.onload = () => { script.remove(); resolve(); };
      script.onerror = () => { script.remove(); reject(new Error(path)); };
      document.documentElement.appendChild(script);
    });

    async function loadLibs() {
      if (libsTask) return libsTask;
      const load = async path => {
        if (path === MNEMONIC_CORE && window.SteamBuff?.libraryCustomNameMnemonic) return;
        if (path === PINYIN_LIB && window.pinyinPro?.pinyin) return;
        await loadEditorScript(path);
      };
      // 名称编辑共用正在加载的依赖，失败后允许下一次主动打开重试
      libsTask = (async () => {
        await load(PINYIN_LIB);
        await load(MNEMONIC_CORE);
      })();
      try {
        await libsTask;
      } finally {
        libsTask = null;
      }
    }

    function fillGenerated(draft, prevName, nextName, generated) {
      if (!nextName) {
        draft.mnemonic = "";
        draft.pinyin = "";
        draft.mnemonic_locked = false;
        draft.pinyin_locked = false;
        return;
      }
      if (prevName === nextName) {
        return;
      }
      const core = window.SteamBuff?.libraryCustomNameMnemonic;
      // 锁定表示用户改过，默认生成才套用大写助记符和音节首字母大写的拼音
      if (!draft.mnemonic_locked) {
        draft.mnemonic = (generated ? generated.mnemonic : core?.mnemonic?.(nextName, window.pinyinPro?.pinyin)) || draft.mnemonic;
      }
      if (!draft.pinyin_locked) {
        draft.pinyin = (generated ? generated.pinyin : core?.pinyinFull?.(nextName, window.pinyinPro?.pinyin)) || draft.pinyin;
      }
    }

    async function loadRows(generation) {
      if (!state.ch) {
        throw new Error(i18n("steam.independentName.channelMissing", "名称列表通道不可用"));
      }
      state.meta = { options: {}, capabilities: {} };
      let offset = 0;
      let done = false;
      while (!done) {
        const page = await new Promise((resolve, reject) => {
          const rid = `${Date.now()}-${generation}-${offset}`;
          const channel = state.ch;
          const timer = window.setTimeout(() => {
            channel.removeEventListener("message", onMsg);
            reject(new Error(i18n("steam.independentName.listTimeout", "名称列表读取超时")));
          }, 15000);
          const onMsg = (event) => {
            const data = event.data;
            if (data?.script !== ID || data.type !== "list-result" || data.rid !== rid) {
              return;
            }
            window.clearTimeout(timer);
            channel.removeEventListener("message", onMsg);
            if (data.ok !== true) {
              reject(new Error(data.error || i18n("steam.independentName.listFailed", "名称列表读取失败")));
              return;
            }
            resolve(data);
          };
          channel.addEventListener("message", onMsg);
          channel.postMessage({ script: ID, side: "ui", type: "list", rid, offset });
        });
        if (generation !== state.batchGeneration || !state.started) return;
        for (const row of page.rows || []) { row.tableIndex = state.rows.length; adoptNative(row); state.rows.push(row); }
        for (const row of page.rows || []) state.rowsByAppid.set(row.appid, row);
        if (page.meta && typeof page.meta === "object") {
          state.meta = {
            ...state.meta,
            ...page.meta,
            options: { ...(state.meta?.options || {}), ...(page.meta.options || {}) },
            capabilities: { ...(state.meta?.capabilities || {}), ...(page.meta.capabilities || {}) },
          };
        }
        offset = Number(page.offset) || state.rows.length;
        done = page.done === true;
      }
    }

    async function openBatchModal() {
      if (state.batchHost?.ready()) { await state.batchHost.open("batch",state.batchElement,()=>{}); return; }
      if (state.batchOpening) return;
      state.batchOpening=true;
      const generation = ++state.batchGeneration;
      batchAccess = document.documentElement.getAttribute(ACCESS_ATTR);
      batchOwner = "";
      state.rows = []; state.rowsByAppid.clear();
      state.filtered = []; state.filteredIds.clear(); state.filteredSelected = 0;
      state.tableControl?.stop(); state.tableControl = null; state.tableReady = false;
      css();
      let modal = state.batchElement;
      if (!modal) {
        modal = document.createElement("section");
        modal.id = BATCH_MODAL;
        modal.tabIndex=-1;modal.setAttribute("role","main");modal.setAttribute("aria-labelledby","st-lin-batch-title");
        modal.addEventListener("click", onBatchClick);
        modal.addEventListener("keydown", onBatchKey);
        modal.addEventListener("input", onBatchInput);
        modal.addEventListener("change", onBatchChange);
        modal.addEventListener("compositionend", onBatchInput);
        modal.addEventListener("compositionend", scheduleBatchReadings);
        state.batchElement=modal;
        rowStatus = api.nameBatch.createRowStatus(modal, i18n, esc, describeRow, { cloudSync: true });
      }
      const trigger=document.activeElement;
      state.aliasPending.clear();
      state.busy = true;
      painted = null;
      setHtml(modal, batchModalHtml(), "library-independent-name-batch-modal");
      renderFilterChips();
      modal.hidden = false;
      syncHoldObserver?.disconnect();
      syncHoldObserver = new MutationObserver(() => {
        if (batchAccess !== document.documentElement.getAttribute(ACCESS_ATTR)) endBatchAccess();
        else refreshSyncHold();
      });
      syncHoldObserver.observe(document.documentElement, { attributes: true, attributeFilter: [SYNC_HOLD_ATTR, ACCESS_ATTR] });

      const scroller = modal.querySelector("[data-lin-scroll]");
      scroller?.addEventListener("scroll", () => {
        rowStatus.scroll();
        closeReadingPopup();
        state.scrollTop = scroller.scrollTop;
        renderTable("scroll");
      }, { passive: true });
      state.message = i18n("steam.independentName.loading", "正在加载...");
      renderTable();
      try {
        const layout = Promise.all([loadTableLib(), request("table-settings-get")]).then(([, result]) => {
          if (generation !== state.batchGeneration || !state.started) return;
          if (!result.value) throw new TypeError(tableText("invalidResponse", "表格配置响应缺少有效数据。"));
          state.tablePrefs = TABLE.fromResponse(result); state.tableReady = true;
        }).catch(error => {
          if (generation !== state.batchGeneration || !state.started) return;
          state.tableReady = true;
          const detail = error.message;
          tableNotice(tableText("loadFailed", "表格设置读取失败：$error$", { error: detail }));
          log.error("independent-name-table-load-failed", "名称表格本地展示配置读取失败", { error });
        });
        const snapshotTask=Promise.allSettled([request("snapshot")]);
        // Create the native window with loading controls before the library/snapshot requests finish.
        await loadTableLib();
        if (generation !== state.batchGeneration || !state.started) return;
        if (!state.batchHost) state.batchHost=createBatchHost(trigger);
        await state.batchHost.open("batch",modal,()=>{attachTable(modal);});
        const [snap] = await Promise.all([snapshotTask, loadLibs(), layout]);
        if (generation !== state.batchGeneration || !state.started) return;
        if (state.tableReady && state.batchHost.ready()) { state.tableControl?.update(state.tablePrefs); await state.batchHost.resize(state.tablePrefs.dialogWidth,state.tablePrefs.dialogHeight); }
        if (generation !== state.batchGeneration || !state.started) return;
        if(snap[0].status!=="fulfilled") throw snap[0].reason;
        const snapshot = snap[0].value.data;
        if (!snapshot?.userId || snapshot.allowed !== true || batchAccess !== document.documentElement.getAttribute(ACCESS_ATTR)) { endBatchAccess(); return; }
        adoptSnapshot(snapshot);
        await loadRows(generation);
        if (generation !== state.batchGeneration || !state.started) return;
        if (batchAccess !== document.documentElement.getAttribute(ACCESS_ATTR) || snapshot.userId !== state.snapshot.userId || state.snapshot.allowed !== true) { endBatchAccess(); return; }
        batchOwner = snapshot.userId;
        applySearch();
        state.message = snapshot.readError || "";
        state.busy = false;
        refreshSyncHold();
        renderTable();
      } catch (error) {
        if (generation !== state.batchGeneration || !state.started) return;
        state.busy = false;
        closeBatchModal();
        void window.STFeedback.show(document.body, { message: error.message });
        log.warn("independent-name-open-failed", "独立版名称页打开失败", { error });
      } finally { if (generation === state.batchGeneration) state.batchOpening=false; }
    }

    function savedItem(appid, value = draftOf(appid)) {
      const row = state.rowsByAppid.get(appid)
        || (state.currentGame?.appid === appid ? state.currentGame : null);
      const draft = { ...value, aliases: value.aliases.slice() };
      const cloud = value.base ?? cloudOf(appid);
      // 导入或显式生成的读音已经就绪；保存不能覆盖结果，也不把同名的新读音误判为手工输入
      const prepared = value.importPrepared || value.readingsPrepared;
      if (!prepared) fillGenerated(draft, cloud.custom_name, draft.custom_name);
      if (!prepared && text(draft.mnemonic) && text(draft.mnemonic) !== text(cloud.mnemonic) && cloud.custom_name === draft.custom_name) {
        draft.mnemonic_locked = true;
      }
      if (!prepared && text(draft.pinyin) && text(draft.pinyin) !== text(cloud.pinyin) && cloud.custom_name === draft.custom_name) {
        draft.pinyin_locked = true;
      }
      return {
        appid,
        steam_name: row?.official_name || "",
        ...(draft.baseRevision !== undefined && { baseRevision: draft.baseRevision }),
        custom_name: draft.custom_name,
        aliases: Array.isArray(draft.aliases) ? draft.aliases.slice() : [],
        mnemonic: draft.mnemonic,
        pinyin: draft.pinyin,
        mnemonic_locked: draft.mnemonic_locked === true,
        pinyin_locked: draft.pinyin_locked === true,
      };
    }

    async function saveRow(appid) {
      const game = state.currentGame;
      await loadLibs();
      if (state.currentGame !== game || !game?.owner || game.owner !== state.snapshot.userId || game.access !== document.documentElement.getAttribute(ACCESS_ATTR)) throw new Error(accessMessage());
      const saved = savedItem(appid);
      const base = state.drafts.get(appid).base;
      const result = await request("save", { item: saved, ownerId: game.owner, accessRevision: game.access,
        ...(game.owner.startsWith("V2:") && { base }) });
      if (state.currentGame !== game || game.access !== document.documentElement.getAttribute(ACCESS_ATTR)) return;
      if (!result.data?.items || typeof result.data.items !== "object" || Array.isArray(result.data.items)) {
        throw new TypeError(i18n("steam.independentName.saveSnapshotMissing", "名称保存结果异常，请重新打开确认。"));
      }
      // 只清掉这次已经发出的内容，保存期间又改过的同一行草稿要留下
      const current = state.drafts.get(appid);
      if (current?.edited && sameNameDraft(current, saved)) {
        state.drafts.delete(appid);
        state.importSelection.delete(appid);
      }
      adoptSnapshot(result.data);
      state.message = syncStatus(appid).text;
      if (state.currentGame === game && game?.appid === appid) {
        state.singleMessage = "";
        renderSingleModal();
      }
      log.info("independent-name-save-success", "独立版自定义名称已保存", { appid });
      renderTable();
    }

    // 两处存储分别提交；名称成功后仅重试仍未保存的排序草稿，不能把部分成功当成全部失败。
    async function saveSingle(close = true) {
      const game = state.currentGame;
      if (!game || state.singleBusy) return;
      const appid = game.appid;
      const sort = game.sort;
      const pending = text(state.aliasPending.get(appid));
      if (pending) {
        addSingleAlias(appid, pending);
        if (state.aliasPending.has(appid)) {
          if (game.dlc?.active) game.dlc.back();
          document.getElementById(MODAL).querySelector("[data-lin-single-alias]").focus();
          return false;
        }
      }
      const draft = state.drafts.get(appid);
      const nameChanged = draft?.edited === true && !sameNameDraft(draft, cloudOf(appid));
      const sortChanged = sort.edited && sort.value !== sort.initial;
      // Steam 读写问题仍走原有重试流程，仅阻止格式错误的输入
      const { errors, invalid } = singleState(game);
      if (invalid) {
        if (game.dlc?.active) game.dlc.back();
        resultNotice(errors[invalid], true);
        document.getElementById(MODAL).querySelector(`[data-lin-col="${invalid}"]`).focus();
        return false;
      }
      const dlcChanged = !!game.dlc?.changed;
      if (dlcChanged && !game.dlc.validate()) return false;
      if (!nameChanged && !sortChanged && !dlcChanged) {
        if (close) closeSingleModal();
        return true;
      }
      if (sortChanged && (!sort.ready || sort.loading)) {
        resultNotice(sortStatus(sort), true);
        renderSingleModal();
        return;
      }
      state.singleBusy = true;
      state.singleMessage = i18n("steam.independentName.saving", "正在保存...");
      renderSingleModal();
      let nameSaved = false;
      let sortStarted = false;
      const operationId = `single-name-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      try {
        if (game.dlc?.active) game.dlc.lock(true);
        if (dlcChanged) {
          await saveWithDlc(game, nameChanged, operationId);
          nameSaved = true;
        } else if (nameChanged) {
          await saveRow(appid);
          game.before = undefined;
          nameSaved = true;
        }
        if (state.currentGame !== game || !state.started) return;
        if (sortChanged) {
          const value = sort.value;
          sortStarted = true;
          const result = await sortRequest("sort-save", { appid, name: value, expected: sort.initial, operationId }, game.controller.signal);
          if (state.currentGame !== game || !state.started) return;
          if (result.name !== value) throw new TypeError(i18n("steam.nativeSortName.unverified", "Steam 排序名称保存结果未确认，请重新读取后再试。"));
          sort.initial = result.name;
          if (free) game.baseFields = game.editor.fields;
          sort.writeError = "";
          freeBatch?.acceptSaved(appid, value);
          sort.edited = false;
          sort.reload = false;
        }
        if (dlcChanged) resultNotice(game.receipt, true);
        if (nameSaved && state.snapshot.syncErrors[appid]?.waitingCatalog) {
          state.singleMessage = "";
          return;
        }
        if (close) closeSingleModal();
        else state.singleMessage = "";
        return true;
      } catch (error) {
        if (state.currentGame !== game || !state.started) return;
        const detail = error.message || String(error);
        if (sortStarted) {
          sort.reload = true;
          sort.writeError = detail;
        } else if (draft) draft.saveError = detail;
        resultNotice(nameSaved
          ? i18n("steam.nativeSortName.partial", "自定义名称已保存，Steam 排序名称保存失败：$error$", { error: detail })
          : detail, true);
        if (nameSaved) log.warn("independent-name-save-partial", "单游戏名称已保存但 Steam 排序名称未完成", { error, appid, operationId });
        else log.error("independent-name-save-failed", "单游戏名称保存失败", { error, appid, operationId });
      } finally {
        if (state.currentGame === game && state.started) {
          state.singleBusy = false;
          if (game.dlc?.active) game.dlc.lock(false);
          renderSingleModal();
        }
      }
    }

    async function saveAllDrafts(retryIds) {
      if (state.batchSaving || state.nameRun || state.busy || !state.selectedDrafts.size) return;
      const valid = captureBatchAccess(), ownerId = state.snapshot.userId;
      if (!valid()) { endBatchAccess(); return; }
      const generation = state.batchGeneration;
      const items = [], native = [];
      for (const appid of state.selected) {
        // 重试仅重新核对并提交明确失败的排序项，不重放本地名称请求
        if (retryIds && !retryIds.has(appid)) continue;
        const draft = retryIds ? null : syncSelectedDraft(appid);
        if (draft) {
          const errors = fieldErrors(draft);
          const field = Object.keys(errors)[0];
          if (field) {
            const index = state.filtered.findIndex(row => row.appid === appid);
            if (index >= 0) {
              const root = state.batchElement;
              root.querySelector("[data-lin-scroll]").scrollTop = index * ROW_HEIGHT;
              renderTable("scroll");
              root.querySelector(`tr[data-appid="${appid}"] [data-lin-col="${field}"] input`)?.focus();
            }
            resultNotice(`${appid} · ${errors[field]}`);
            return;
          }
          const item = savedItem(appid, draft);
          if (ownerId.startsWith("V2:") && !draft.importPrepared) {
            if (sameNameDraft(item, draft.base)) {
              state.drafts.delete(appid);
              syncSelectedDraft(appid);
            } else {
              items.push({ ...item, base: draft.base });
            }
          } else {
            items.push(item);
          }
        }
        const sort = state.nativeSort.get(appid);
        if (sort?.edited) {
          if (!sort.ready || sort.loading) { resultNotice(sort.error, false); renderTable(); return; }
          native.push({ appid, name: sort.value, expected: sort.initial });
        }
      }
      if (!items.length && !native.length) { reportEdits(); renderTable(); return; }
      const total = new Set([...items, ...native].map(item => item.appid)).size;
      const operationId = `batch-names-${Date.now()}`;
      let namesSaved = false, sortSaved = 0, sortFailed = 0, stopping = false;
      let progress;
      const localStatus = i18n("steam.nameBatch.savingLocal", "正在保存 $n$ 款自定义名称…", { n: items.length });
      const localSaved = i18n("steam.nameBatch.savedLocal", "已保存 $n$ 款自定义名称。", { n: items.length });
      const sortStatus = phase => [namesSaved && localSaved, phase || i18n("steam.libraryCustomName.writingSteam", "正在写入 Steam")].filter(Boolean).join("\n");
      const failures = new Map();
      function updateProgress(phase, batch, paused = false) {
        progress.update({ total: native.length || items.length, success: native.length ? sortSaved : namesSaved ? items.length : 0,
          failed: sortFailed, skipped: 0 }, phase, batch, paused, stopping);
      }
      function finishPartial(message) {
        const detail = [message];
        if (namesSaved) detail.push(localSaved);
        if (native.length) detail.push(i18n("steam.nameBatch.sortSaveResult", "排序名称已保存 $saved$ 款，失败 $failed$ 款，未确认 $remaining$ 款。", {
          saved: sortSaved, failed: sortFailed, remaining: native.length - sortSaved - sortFailed,
        }));
        if (progress) {
          const errors = Array.from(failures, ([id, error]) => `${id} · ${state.rowsByAppid.get(id).official_name}\n${error}`);
          updateProgress(message);
          progress.complete(detail.join("\n"), errors, !stopping && errors.length > 0);
        }
        else resultNotice(detail.join("\n"));
      }
      state.batchSaving = true;
      refreshBatchSave();
      try {
        state.nameProgress?.close();
        progress = state.nameProgress = window.SteamBuff.nameBatch.openSaveProgress(batchDocument().body, i18n, {
          heading: i18n("steam.libraryCustomName.saveProgress", "保存进度"),
          total: items.length || native.length,
          message: items.length ? localStatus : sortStatus(),
          onPause: nativeCommand,
          onRetry: () => { void saveAllDrafts(new Set(failures.keys())); },
          restoreFocus: () => {
            const button = state.batchElement?.querySelector("[data-lin-save-all]");
            (button?.disabled ? state.batchElement.querySelector("[data-lin-actions-toggle]") : button)?.focus({ preventScroll: true });
          },
          onCancel() {
            stopping = true;
            nativeCommand("cancel");
            progress.setCancellable(false);
            updateProgress( i18n("steam.nameBatch.stoppingSave", "正在停止保存…"));
          },
        });
        if (items.length) {
          progress.setCancellable(false);
          const result = await request("save-all", { items, operationId, ownerId, accessRevision: batchAccess });
          if (!valid()) return;
          if (!result.data?.items || typeof result.data.items !== "object" || Array.isArray(result.data.items)) throw new TypeError("批量保存响应缺少名称快照");
          for (const item of items) {
            const current = state.drafts.get(item.appid);
            if (current?.edited && sameNameDraft(current, item)) {
              state.drafts.delete(item.appid); state.importSelection.delete(item.appid);
            }
          }
          adoptSnapshot(result.data);
          namesSaved = true;
        }
        if (!valid()) return;
        if (native.length) {
          progress.setCancellable(true);
          updateProgress(sortStatus());
          const result = await saveNativeBatch(native, operationId, data => {
            sortSaved = data.stats?.success ?? sortSaved;
            sortFailed = data.stats?.failed ?? sortFailed;
            for (const item of data.items || []) {
              if (item.status === "failed") failures.set(item.appid, item.error);
            }
            const phase = data.paused ? tableText("batchPaused", "已暂停") : data.batch?.waiting ? tableText("batchWaiting", "等待下一批")
              : data.batch?.notifying ? i18n("steam.nameBatch.refreshing", "正在刷新 Steam 游戏库") : "";
            updateProgress(stopping ? i18n("steam.nameBatch.stoppingSave", "正在停止保存…") : sortStatus(phase), stopping ? null : data.batch, data.paused);
          });
          if (!valid()) return;
          const success = new Set((result.items || []).filter(item => item.status === "success").map(item => item.appid));
          sortSaved = result.stats?.success ?? native.filter(item => success.has(item.appid)).length;
          // 快速写入失败的逐项回执可能只出现在进度事件，最终计数以队列统计为准
          sortFailed = result.stats?.failed ?? (result.items || []).filter(item => item.status === "failed").length;
          if (result.cancelled) {
            finishPartial([tableText("batchCancelled", "已停止保存，已成功的内容已保留。"), result.error].filter(Boolean).join("\n"));
            return;
          }
          const remaining = native.length - sortSaved;
          if (result.error || remaining) throw new Error(result.error || tableText("batchIncomplete", "$n$ 款 Steam 排序名称未保存，已成功的内容已保留。", { n: remaining }));
        }
        applySearch();
        const message = i18n("steam.independentName.savedAll", "已保存 $n$ 款游戏", { n: total });
        updateProgress(message);
        const summary = namesSaved && native.length
          ? [message, localSaved, tableText("batchProgress", "Steam 排序名称：已处理 $done$ / $total$", { done: sortSaved, total: native.length })].join("\n")
          : message;
        progress.complete(summary, []);
        log.info("independent-name-save-all-success", "独立版自定义名称批量已保存", { count: total, nativeCount: native.length, operationId });
      } catch (error) {
        if (error.name === "AbortError" && generation !== state.batchGeneration) return;
        const detail = error.message;
        if (generation === state.batchGeneration) {
          // 整批本地提交未确认时只标记仍是本次提交内容的草稿，不把排序写入失败归到名称
          if (!namesSaved && valid()) {
            const codes = [...new Set([error.code, error.errorCode, error.requestId].filter(Boolean))];
            const message = [detail, ...codes].join("\n");
            for (const item of items) {
              const draft = state.drafts.get(item.appid);
              if (draft && sameNameDraft(draft, item)) draft.saveError = message;
            }
          }
          finishPartial(detail);
        }
        log.error("independent-name-save-all-failed", "独立版自定义名称批量保存未全部完成", { error, count: total, namesSaved, nativeCount: native.length, operationId });
      } finally {
        if (state.started && generation === state.batchGeneration) { state.batchSaving = false; renderTable(); }
      }
    }

    async function generateBatchNames(provider) {
      if (!state.selected.size || state.nameRun || state.batchSaving || state.busy) return;
      const valid = captureBatchAccess();
      if (!valid()) { endBatchAccess(); return; }
      if (state.searchTimer) {
        window.clearTimeout(state.searchTimer);
        state.searchTimer = 0;
        applySearch();
        if (!state.selected.size) { renderTable(); return; }
      }
      const targets = Array.from(state.selected, appid => {
        const draft = draftOf(appid);
        return { appid, official: text(state.rowsByAppid.get(appid)?.official_name), before: { ...draft, aliases: draft.aliases.slice() } };
      });
      const run = { controller: new AbortController(), operationId: `batch-name-${provider}-${Date.now()}` };
      state.nameRun = run;
      state.nameProgress?.close();
      refreshBatchSave();
      const isCurrent = () => state.started && state.nameRun === run;
      try {
        const translate = translator(provider, run);
        const task = window.SteamBuff.nameBatch.runGeneratedNames(batchDocument().body, i18n, run, targets, {
          isCurrent, log, provider,
          restoreFocus: () => state.batchElement?.querySelector("[data-lin-actions-toggle]")?.focus({ preventScroll: true }),
          async generate(batch, accessRevision) {
            if (!valid()) throw new Error(accessMessage());
            if (provider !== "ai") return translate(batch, accessRevision);
            const [{ appid, official }] = batch;
            const result = await request("ai-generate", { appid, name: official, accessRevision, operationId: run.operationId }, 30000, run.controller.signal);
            return [result.name];
          },
          apply({ appid, official, before }, name) {
            if (!valid()) throw new Error(accessMessage());
            const current = draftOf(appid);
            if (!state.selected.has(appid) || text(state.rowsByAppid.get(appid)?.official_name) !== official || !sameNameDraft(current, before)) return false;
            if (name === current.custom_name) return true;
            const next = { ...current, custom_name: name };
            fillGenerated(next, current.custom_name, name);
            Object.assign(ensureEdited(appid), next);
            finishNameEdit(appid);
            return true;
          },
        });
        state.nameProgress = run.progress;
        await task;
      } catch (error) {
        if (!isCurrent()) return;
        run.progress?.close();
        resultNotice(error.message);
        log.error("name-batch-generation-failed", "批量名称生成未完成", { error, operationId: run.operationId });
      } finally {
        if (isCurrent()) {
          state.nameRun = null;
          renderTable();
        }
      }
    }

    function closeReferenceConfirm() {
      const box = state.batchElement?.querySelector("[data-lin-reference-confirm]");
      if (box) box.hidden = true;
      state.referencePending = null;
      state.referenceSession?.close();
      state.referenceSession = null;
    }

    function fetchSelectedCommunity(opener) {
      if (!state.selected.size || state.nameRun || state.batchSaving || state.busy) return;
      window.clearTimeout(state.searchTimer);
      state.searchTimer = 0;
      applySearch();
      if (!state.selected.size) { refreshBatchSave(); return; }
      const appids = Array.from(state.selected);
      const existing = appids.filter(appid => !!text(draftOf(appid).custom_name)).length;
      if (!existing) {
        void fetchCommunity(appids);
        return;
      }
      const box = state.batchElement.querySelector("[data-lin-reference-confirm]");
      state.referencePending = appids;
      box.querySelector("[data-lin-reference-confirm-msg]").textContent = i18n("steam.independentName.replaceCommunityPrompt", "已勾选 $n$ 款，其中 $existing$ 款已有自定义名称。确认后获取社区名称并替换；没有社区名称的游戏保留原内容。", { n: appids.length, existing });
      box.hidden = false;
      state.referenceSession = window.STDialogLifecycle.open({ root: box, restore: opener, initial: () => box.querySelector("[data-lin-reference-cancel]"), onEscape: closeReferenceConfirm });
      state.referenceSession.focusInitial();
    }

    // 查询结果先全部校验再填入草稿；用户在等待期间改过的行保留较新的内容
    async function fetchCommunity(appids) {
      if (state.nameRun || !appids.length) return;
      const before = new Map(appids.map(appid => { const draft = draftOf(appid); return [appid, { ...draft, aliases: draft.aliases.slice() }]; }));
      const run = { rid: `${Date.now()}-${Math.random().toString(36).slice(2)}`, controller: new AbortController() };
      state.nameRun = run;
      state.message = "";
      state.nameProgress?.close();
      state.nameProgress = null;
      refreshBatchSave();
      const restoreFocus = () => state.batchElement.querySelector("[data-lin-actions-toggle]").focus({ preventScroll: true });
      log.info("independent-name-community-start", "已开始获取勾选游戏的社区名称", { count: appids.length, requestId: run.rid });
      try {
        const progress = window.SteamBuff.nameBatch.openCommunityProgress(batchDocument().body, i18n, appids.length, {
          onCancel() {
            postReq({ type: "cancel-reference", rid: run.rid });
            run.controller.abort();
          },
          restoreFocus,
        });
        state.nameProgress = progress;
        const rows = await communityRows(appids, run.rid, run.controller.signal, progress.update);
        if (state.nameRun !== run || !state.started) return;
        let filled = 0;
        let missing = 0;
        let preserved = 0;
        for (let index = 0; index < rows.length; index += 1) {
          if (state.nameRun !== run || run.controller.signal.aborted || !state.started) return;
          const row = rows[index];
          const name = text(row.name);
          if (!name) missing += 1;
          else if (!state.selected.has(row.appid) || !sameNameDraft(draftOf(row.appid), before.get(row.appid))) preserved += 1;
          else {
            const draft = ensureEdited(row.appid);
            const previous = draft.custom_name;
            draft.custom_name = name;
            fillGenerated(draft, previous, name);
            finishNameEdit(row.appid);
            filled += 1;
          }
          if ((index + 1) % 100 === 0) await new Promise(resolve => window.setTimeout(resolve, 0));
        }
        if (state.nameRun !== run || run.controller.signal.aborted || !state.started) return;
        progress.complete(i18n("steam.independentName.communityFilled", "已填入 $filled$ 款，无社区名称 $missing$ 款，保留新修改 $preserved$ 款；请点击保存修改。", { filled, missing, preserved }));
        log.info("independent-name-community-success", "社区名称已填入待保存草稿", { count: appids.length, filled, missing, preserved, requestId: run.rid });
      } catch (error) {
        if (state.nameRun !== run || run.controller.signal.aborted || !state.started) return;
        postReq({ type: "cancel-reference", rid: run.rid });
        state.nameProgress?.close();
        state.nameProgress = null;
        resultNotice(error?.message || i18n("steam.independentName.requestFailed", "名称请求失败"), false);
        log.error("independent-name-community-failed", "勾选游戏的社区名称获取失败", { error, count: appids.length, requestId: run.rid });
      } finally {
        if (state.nameRun === run) {
          state.nameRun = null;
          if (run.controller.signal.aborted) state.nameProgress = null;
          if (state.started) {
            renderTable();
            if (run.controller.signal.aborted) restoreFocus();
          }
        }
      }
    }

    function closeConversion(force = false) {
      const task = conversion;
      if (!task || (!force && task.busy)) return;
      conversion = null;
      closeReadingPopup();
      task.controller.abort();
      task.root.hidden = true;
      task.root.replaceChildren();
      if (!force) {
        if (task.submitted) { applySearch(); renderTable(); }
        refreshBatchSave();
      }
      task.session.close();
    }

    function openConversion() {
      if (conversion || !state.selected.size || state.busy || state.nameRun || state.batchSaving) return;
      closeActionsMenu(false);
      const root = state.batchElement.querySelector("[data-lin-conversion]");
      const task = conversion = {
        root, controller: new AbortController(), busy: false, submitted: false,
        operationId: `convert-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      };
      const valid = captureBatchAccess();
      const current = () => conversion === task && valid();
      const close = () => closeConversion();
      const cancel = () => {
        if (readingPopup) closeReadingPopup(true);
        else close();
      };
      setHtml(root, `<div class="st-lin-bulk-dialog"><header class="st-lin-head"><h3 id="st-lin-convert-title">${esc(i18n("steam.independentName.convert.title", "免费版转为捐赠版"))}</h3><button class="st-lin-btn" type="button">${esc(i18n("common.close", "关闭"))}</button></header><p role="status">${esc(bulkText("calculating"))}</p></div>`, "library-independent-name-conversion");
      root.hidden = false;
      root.querySelector("button").onclick = close;
      task.session = window.STDialogLifecycle.open({
        root, restore: state.batchElement.querySelector("[data-lin-actions-toggle]"),
        initial: () => root.querySelector("button"), onEscape: cancel, isActive: () => !state.aliasEditor,
      });
      task.session.focusInitial();
      refreshBatchSave();
      void prepareConversion(task, current, close).catch(error => {
        log.error("independent-name-conversion-open-failed", "生成转换预览失败", { error, operationId: task.operationId });
        if (current()) root.querySelector('[role="status"]').textContent = error.message;
      });
    }

    async function prepareConversion(task, current, close) {
      if (!window.SteamBuff.nameConversion) await loadEditorScript("steam/features/library-independent-name/conversion.js");
      if (batchRefresh) await batchRefresh;
      if (!current()) return;
      const ownerId = batchOwner, accessRevision = batchAccess;
      const { operationId, controller } = task;
      const source = appid => {
        const sort = state.nativeSort.get(appid);
        return {
          appid, official: state.rowsByAppid.get(appid).official_name, base: cloudOf(appid),
          raw: sort?.initial, unavailable: !sort?.ready || sort.loading || !!sort.error,
          edited: state.drafts.has(appid) || sort?.edited, ...draftBase(appid),
        };
      };
      // 本机保存回执只更新表格。是否允许清理一律由随后读取的账号快照逐款判定
      const exchange = async (type, extra) => {
        const { data } = await request(type, { ...extra, ownerId, accessRevision, operationId }, extra?.verifyCloud ? 52_000 : undefined, controller.signal);
        if (!current()) return;
        if (data.userId !== ownerId || data.allowed !== true) { endBatchAccess(); return; }
        if (!data.items || !data.pending || !data.syncErrors || !data.confirmed) throw new TypeError("名称同步快照不完整");
        adoptSnapshot(data);
        return data;
      };
      await window.SteamBuff.nameConversion.open({
        task, current, close, esc, i18n, setHtml, log, bulkText, virtual: VIRTUAL,
        aliasHtml, openAliasEditor, makeReading, readingCell, readingChoices, fillGenerated, regenerateMnemonic,
        showReadingChoices, closeReadingPopup, selectReadingChoice, sameNameDraft, cloudOf, syncStatus,
        source, selected: state.selected, snapshot: state.snapshot, exchange,
        clean: (items, progress) => saveNativeBatch(items, operationId, progress, true),
        nativeCommand,
      });
    }

    let transferUI=null, transferUITask=null;
    const transferBase=appid=>{
      const sort=state.nativeSort.get(appid);
      const draft=draftOf(appid);
      return {...draft,aliases:draft.aliases.slice(),saved:cloudOf(appid),native_sort_name:sort?.value,native_sort_initial:sort?.initial,native_sort_ready:sort?.ready===true};
    };
    const sameTransfer=(left,right)=>sameNameDraft(left,right)&&sameNameDraft(left.saved,right.saved)&&left.native_sort_name===right.native_sort_name&&left.native_sort_initial===right.native_sort_initial&&left.native_sort_ready===right.native_sort_ready;
    function closeTransfer(reason) { transferUI?.close(reason); }
    async function openTransfer(kind) {
      if(!window.SteamBuff.nameTransferUI) {
        if(!transferUITask)transferUITask=new Promise((resolve,reject)=>{
          const script=document.createElement("script");script.src=api.path.url("steam/shared/name-transfer-ui.js");
          script.onload=()=>{script.remove();resolve();};script.onerror=()=>{script.remove();reject(new Error("名称文件组件加载失败"));};document.documentElement.appendChild(script);
        });
        try{await transferUITask;}finally{transferUITask=null;}
      }
      if(!transferUI || transferUI.root!==state.batchElement) {
        transferUI?.stop();
        const editor=window.SteamBuff.nameTransferUI.create({
          mode:"independent",root:state.batchElement.querySelector("[data-lin-transfer]"),esc,i18n,setHtml,log,url:api.path.url,virtual:VIRTUAL,
          locked:()=>state.busy||state.batchSaving||state.nameRun||state.bulk,
          beforeOpen(){window.clearTimeout(state.searchTimer);applySearch();closeActionsMenu(false);},
          getRows:()=>state.rows,getRow:id=>state.rowsByAppid.get(id),hasSelected:()=>state.selected.size>0,getSelected:()=>state.selected,official:row=>row?.official_name||"",
          capture:captureBatchAccess,
          getBase:transferBase,same:sameTransfer,
          emptyBase:()=>({custom_name:"",aliases:[],mnemonic:"",pinyin:"",mnemonic_locked:false,pinyin_locked:false,native_sort_name:"",native_sort_initial:"",native_sort_ready:false}),
          captureSaved(rows,includeSort){
            const snapshot=state.snapshot;
            if(!includeSort)return row=>cloudOf(row.appid,snapshot);
            const names=new Map();
            for(const row of rows){
              const sort=state.nativeSort.get(row.appid);
              if(!sort?.ready||sort.error)throw new Error(tableText("sortUnavailable","部分 Steam 排序名称尚未读取成功，请先重新读取。"));
              names.set(row.appid,sort.initial);
            }
            return row=>({...cloudOf(row.appid,snapshot),native_sort_name:names.get(row.appid)});
          },
          hasDrafts:()=>state.drafts.size>0||state.nativeDirty.size>0,
          onState(io){state.transfer=io;refreshBatchSave();},
          onError(error){resultNotice(error.message, false);renderTable();},
          onApplied(message){resultNotice(message, false);applySearch();renderTable();},
          loadReadings:loadLibs,
          async commit(rows,valid,yieldUI){
            const names=new Map(),sorts=new Map(),selected=new Set();
            for(let index=0;index<rows.length;index++){
              if(!valid()||!sameTransfer(transferBase(rows[index].appid),rows[index].before))throw new Error(i18n("steam.independentName.transfer.updated","目标游戏的内容已更新，请重新选择文件预览。"));
              const row=rows[index],{native_sort_name,native_sort_ready,native_sort_initial,saved,...name}=row.next;
              if (!state.snapshot.userId.startsWith("V2:") && name.aliases.length > V1_ALIAS_MAX)
                throw new Error(i18n("nameImport.limit", "每个游戏最多 10 个别名"));
              if(!sameNameDraft(name,draftOf(row.appid)))names.set(row.appid,{...name,aliases:name.aliases.slice(),edited:true,importPrepared:true,base:state.drafts.get(row.appid)?.base||saved,...draftBase(row.appid)});
              if(native_sort_name!==row.before.native_sort_name){const current=state.nativeSort.get(row.appid);sorts.set(row.appid,{...current,value:native_sort_name,edited:native_sort_name!==current.initial});}
              selected.add(row.appid);if((index+1)%16===0)await yieldUI();
            }
            if(batchRefresh)await batchRefresh;
            if(!valid()||rows.some(row=>!sameTransfer(transferBase(row.appid),row.before)))throw new Error(i18n("steam.independentName.transfer.updated","目标游戏的内容已更新，请重新选择文件预览。"));
            const next=new Map(state.drafts);for(const [appid,draft]of names)next.set(appid,draft);state.drafts=next;
            for(const [appid,sort]of sorts){state.nativeSort.set(appid,sort);syncNativeDirty(appid);}
            state.selected=selected;state.importSelection=new Set(selected);syncSelectedDrafts();
          },
        });
        transferUI={...editor,root:state.batchElement};
      }
      await transferUI.open(kind);
    }
    function reportError(error,io=state.transfer){if(transferUI)transferUI.report(error,io);else{resultNotice(error.message, false);log.error("name-transfer-open-failed","名称文件弹窗打开失败",{error});renderTable();}}

    function pendingAliasError(aliases, alias, editing = -1) {
      if (!alias) return "";
      return aliasError(alias) || (editing < 0 && aliasLimitReached(aliases) ? bulkText("aliasLimit")
        : hasAlias(aliases, alias, editing) ? i18n("steam.independentName.aliasDuplicate", "这个别名已存在") : "");
    }

    function addSingleAlias(appid, value) {
      const alias = text(value);
      if (!alias) return;
      const aliases = draftOf(appid).aliases;
      const message = pendingAliasError(aliases, alias);
      if (message) return resultNotice(message, true);
      state.aliasPending.delete(appid);
      ensureEdited(appid).aliases.push(alias);
      renderSingleModal();
    }

    function cancelMenuFrame() {
      if (state.menuFrame) window.cancelAnimationFrame(state.menuFrame);
      state.menuFrame = 0;
    }

    // 关闭当前已取证的游戏菜单实例，菜单和遮罩仍由 Steam 卸载。
    function closeContextMenu() {
      const record = state.contextMenu;
      state.contextMenu = null;
      if (!record) return;
      if (record.instance?.visible !== true) {
        record.entry.remove();
        return;
      }
      try {
        record.instance.Hide();
      } catch (error) {
        log.error("independent-name-native-menu-hide-failed", "Steam 原生游戏菜单关闭失败", { error, appid: record.game.appid });
      }
      record.entry.remove();
    }

    function selectContextMenu(record, event) {
      if (state.started !== true || window.__SteamBuffLibraryIndependentNameUi !== state || document.hidden
        || state.contextMenu !== record || record.selected || record.instance?.visible !== true || !record.entry.isConnected
        || state.contextMenuGeneration !== record.generation) return;
      event.preventDefault();
      event.stopPropagation();
      record.selected = true;
      cancelMenuFrame();
      // 禁止已关闭菜单在 React 卸载前因相邻行上移而误开收藏分组子菜单。
      record.box.style.pointerEvents = "none";
      try {
        record.close();
      } catch (error) {
        record.box.style.pointerEvents = record.pointerEvents;
        record.selected = false;
        log.error("independent-name-native-menu-hide-failed", "Steam 原生游戏菜单关闭失败", { error, appid: record.game.appid });
        return;
      }
      state.closedMenuBox = { box: record.box, pointerEvents: record.pointerEvents };
      record.entry.remove();
      state.menuFrame = window.requestAnimationFrame(() => {
        state.menuFrame = 0;
        if (state.started !== true || window.__SteamBuffLibraryIndependentNameUi !== state || document.hidden
          || state.contextMenuGeneration !== record.generation) return;
        state.contextMenu = null;
        openSingleModal(record.game).catch((error) => {
          log.warn("independent-name-open-failed", "独立版单游戏名称弹窗打开失败", { error, appid: record.game.appid });
        });
      });
    }

    function favoriteLabels() {
      if (state.menuLabels) return state.menuLabels;
      const localization = window.opener?.LocalizationManager;
      const localize = localization?.LocalizeString;
      if (typeof localize !== "function") throw new TypeError("Steam 收藏菜单本地化契约不可用");
      const add = localize.call(localization, "#GameAction_AddToFavorites");
      const remove = localize.call(localization, "#GameAction_RemoveFromFavorites");
      if (typeof add !== "string" || !add.trim() || typeof remove !== "string" || !remove.trim()) {
        throw new TypeError("Steam 收藏菜单文案不可用");
      }
      state.menuLabels = new Set([add.trim(), remove.trim()]);
      return state.menuLabels;
    }

    // 只沿真实收藏行的 React Fiber 父链读取游戏和菜单关闭契约，不枚举模块表。
    function gameMenuOwner(favorite) {
      const key = Object.keys(favorite).find(name => name.startsWith("__reactFiber$"));
      if (!key) return null;
      let overview = null;
      let selected = null;
      let instance = null;
      for (let fiber = favorite[key], depth = 0; fiber && depth < 14; fiber = fiber.return, depth += 1) {
        const props = fiber.memoizedProps;
        if (!overview && props?.overview) overview = props.overview;
        if (!selected && typeof props?.fnOnMenuItemSelected === "function" && props.instance?.visible === true
          && typeof props.instance.Hide === "function") {
          selected = props.fnOnMenuItemSelected;
          instance = props.instance;
        }
      }
      const appid = Number(overview?.appid);
      if (!Number.isSafeInteger(appid) || appid <= 0 || !officialNameOf(overview) || !selected
        || Number(instance.ReactElement?.props?.overview?.appid) !== appid) return null;
      return { game: { appid, official_name: officialNameOf(overview) }, close: selected, instance };
    }

    function addMenuEntry(favorite) {
      const box = favorite.parentElement;
      if (!box) return;
      const existing = box.querySelector("[" + MENU_ENTRY_ATTR + "]");
      if (existing) {
        if (state.contextMenu?.entry !== existing || state.contextMenu.favorite === favorite) return;
        existing.remove();
        state.contextMenu = null;
      }
      const owner = gameMenuOwner(favorite);
      if (!owner) throw new TypeError("Steam 游戏菜单归属契约不可用");
      const propsKey = Object.keys(favorite).find(name => name.startsWith("__reactProps$"));
      const hover = propsKey && favorite[propsKey]?.onMouseEnter;
      if (typeof hover !== "function") throw new TypeError("Steam 游戏菜单悬停契约不可用");
      if (state.contextMenu?.entry) state.contextMenu.entry.remove();
      if (state.closedMenuBox?.box === box) {
        box.style.pointerEvents = state.closedMenuBox.pointerEvents;
        state.closedMenuBox = null;
      }
      const entry = favorite.cloneNode(true);
      entry.textContent = i18n("steam.independentName.open", "自定义名称");
      entry.setAttribute(MENU_ENTRY_ATTR, "");
      const record = { ...owner, box, favorite, entry, pointerEvents: box.style.pointerEvents,
        generation: state.contextMenuGeneration, selected: false, hoverFailed: false };
      entry.addEventListener("mouseenter", event => {
        if (state.contextMenu !== record || record.selected || record.instance.visible !== true) return;
        try {
          favorite[propsKey].onMouseEnter(event);
        } catch (error) {
          if (record.hoverFailed) return;
          record.hoverFailed = true;
          log.error("independent-name-native-menu-hover-failed", "自定义名称菜单悬停收起失败", { error, appid: record.game.appid });
        }
      });
      entry.addEventListener("click", event => selectContextMenu(record, event));
      favorite.after(entry);
      state.contextMenu = record;
      state.menuErrorReported = false;
    }

    function observeMenus() {
      if (document.hidden || !state.started || state.menuHost?.isConnected) return;
      state.menuObserver.disconnect();
      state.menuHost = document.getElementById("popup_target")?.querySelector(MENU_HOST);
      if (state.menuHost) state.menuObserver.observe(state.menuHost, { childList: true });
    }

    function onMenuMutations(mutations) {
      if (state.started !== true || document.hidden) return;
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes || []) {
          if (node.nodeType !== 1 || !node.matches(MENU_POSITION)) continue;
          const items = node.querySelectorAll('[role="menuitem"].contextMenuItem');
          if (!items.length) continue;
          let labels;
          try {
            labels = favoriteLabels();
          } catch (error) {
            if (!state.menuErrorReported) {
              state.menuErrorReported = true;
              log.error("independent-name-menu-contract-unavailable", "Steam 游戏右键菜单契约不可用", { error });
            }
            return;
          }
          for (const item of items) {
            if (item.hasAttribute(MENU_ENTRY_ATTR) || !labels.has(item.textContent.trim())) continue;
            try {
              addMenuEntry(item);
            } catch (error) {
              if (state.menuErrorReported) continue;
              state.menuErrorReported = true;
              log.error("independent-name-menu-contract-unavailable", "Steam 游戏右键菜单契约不可用", { error });
            }
          }
        }
      }
    }

    function onLibraryContextMenu(event) {
      if (event.target.closest?.("#" + MODAL)) return;
      observeMenus();
      state.contextMenuGeneration += 1;
      cancelMenuFrame();
      closeContextMenu();
      if (state.closedMenuBox) {
        if (state.closedMenuBox.box.isConnected) state.closedMenuBox.box.style.pointerEvents = state.closedMenuBox.pointerEvents;
        state.closedMenuBox = null;
      }
    }

    // 双方内容只在用户点击核对后读取。确认时后台仍按原待办指纹核实，稍后处理保留输入
    async function compareName(button, single, dlcPanel) {
      const game = state.currentGame;
      const modal = single ? document.getElementById(MODAL) : state.batchElement;
      const panel = dlcPanel || modal.querySelector("[data-lin-comparison]");
      const ownerId = state.snapshot.userId;
      const accessRevision = single ? game.access : batchAccess;
      if (panel.querySelector("[data-choice]:disabled")) return;
      const appid = Number(button.dataset.linCompare);
      const generation = state.batchGeneration;
      const sameEditor = () => modal.isConnected && !modal.hidden && state.snapshot.userId === ownerId &&
        accessRevision === document.documentElement.getAttribute(ACCESS_ATTR) &&
        (single ? game === state.currentGame : generation === state.batchGeneration);
      const current = () => panel.isConnected && sameEditor();
      const target = { ownerId, appid, accessRevision };
      panel.hidden = false;
      panel.textContent = i18n("steam.independentName.loading", "正在加载...");
      const marker = panel.firstChild;
      const dismiss = () => {
        panel.hidden = true;
        panel.replaceChildren();
        if (!single) rowStatus.focus(appid);
        else if (button.isConnected) button.focus();
        else if (!dlcPanel) singleStatus.focus(appid);
      };
      // 结果不确定时撤下写操作，保留双方内容。重新核对只读待办和云端，不能沿用之前的指纹
      function recovery(error, resolving) {
        panel.querySelector("footer")?.remove();
        const doc = panel.ownerDocument;
        const title = resolving ? i18n("steam.independentName.resolveUnknown", "处理结果尚未确认，请重新核对") :
          i18n("steam.independentName.compareFailed", "读取名称差异失败");
        const notice = doc.createElement("p");
        notice.setAttribute("role", "alert");
        notice.textContent = [title, error.message, error.requestId].filter(Boolean).join(" · ");
        const footer = doc.createElement("footer");
        const close = doc.createElement("button");
        const retry = doc.createElement("button");
        close.type = retry.type = "button";
        close.className = "st-lin-btn";
        retry.className = "st-lin-btn st-lin-primary";
        close.textContent = resolving ? i18n("steam.independentName.later", "稍后处理") : i18n("common.close", "关闭");
        retry.textContent = resolving ? i18n("steam.independentName.recheck", "重新核对") :
          i18n("steam.independentName.reread", "重新读取");
        close.addEventListener("click", dismiss);
        retry.addEventListener("click", () => {
          if (current() && retry.isConnected) void compareName(button, single, dlcPanel);
        });
        footer.append(close, retry);
        if (!resolving) panel.textContent = "AppID " + appid;
        panel.append(notice, footer);
        retry.focus();
      }
      try {
        const result = await request("compare-name", target);
        if (!current() || panel.firstChild !== marker) return;
        const field = (label, value, locked) => `<div>${esc(label)} · ${esc(value || "—")}${locked ? " 🔒" : ""}</div>`;
        const side = (title, value) => `<section><strong>${esc(title)}</strong>
          ${field(i18n("steam.independentName.colCustom", "自定义名称"), value.custom_name)}
          ${field(i18n("steam.independentName.colAlias", "别名"), value.aliases.join("、"))}
          ${field(i18n("steam.independentName.colMnemonic", "助记符"), value.mnemonic, value.mnemonic_locked)}
          ${field(i18n("steam.independentName.colPinyin", "拼音全拼"), value.pinyin, value.pinyin_locked)}</section>`;
        setHtml(panel, `<strong>AppID ${appid}</strong><div>${side(i18n("buff_proposed", "将提交的修改"), result.pending)}
          ${side(i18n("buff_cloud", "云端内容"), result.cloud)}</div>
          <footer><button type="button" class="st-lin-btn" data-choice="later">${esc(i18n("steam.independentName.later", "稍后处理"))}</button>
          <button type="button" class="st-lin-btn" data-choice="cloud">${esc(i18n("steam.independentName.useCloud", "放弃本地修改，使用云端"))}</button>
          <button type="button" class="st-lin-btn st-lin-primary" data-choice="local">${esc(i18n("steam.independentName.useLocal", "用本地修改覆盖云端"))}</button></footer>`, "library-independent-name-compare");
        const choices = panel.querySelectorAll("[data-choice]");
        choices[0].focus();
        for (const control of choices) control.addEventListener("click", async () => {
          if (!current() || !control.isConnected) return;
          if (control.dataset.choice === "later") return dismiss();
          for (const item of choices) item.disabled = true;
          let confirmed = false;
          try {
            const { data } = await request("resolve-name", { ...target, choice: control.dataset.choice,
              fingerprint: result.fingerprint, remote: result.remote }, 52_000);
            confirmed = true;
            if (!current() || !control.isConnected) return;
            if (dlcPanel) {
              // 单条核对的回执不推进同步游标，续编前取得已包含该次决议的新版本
              const synced = await request("snapshot");
              if (!current() || !control.isConnected) return;
              if (synced.data.userId !== ownerId || synced.data.readError) throw new Error(synced.data.readError || accessMessage());
              adoptSnapshot(synced.data);
              game.dlc.resolved(appid);
              dismiss();
              return;
            }
            adoptSnapshot(data);
            if (single) {
              game.syncStatus = null;
              state.singleMessage = "";
              renderSingleModal({ preserveFocus: true });
            } else {
              state.message = "";
              applySearch();
              renderTable();
            }
            if (panel.isConnected) dismiss();
          } catch (error) {
            confirmed ||= error.resolutionConfirmed === true;
            log.error("independent-name-resolve-failed", confirmed ? "名称差异已处理，刷新失败" : "名称差异处理未确认",
              { error, appid, confirmed, requestId: error.requestId });
            if (confirmed) {
              // 单游戏重绘会替换整个面板，仍需让当前编辑窗口收到已确认的结果
              if (!sameEditor()) return;
              if (control.isConnected) dismiss();
              resultNotice(i18n("steam.independentName.resolvedRefreshFailed", "名称差异已处理，显示刷新失败，请重新打开"), single);
            } else if (current() && control.isConnected) recovery(error, true);
          }
        });
      } catch (error) {
        log.error("independent-name-comparison-failed", "读取名称差异失败", { error, appid, requestId: error.requestId });
        if (current() && panel.firstChild === marker) recovery(error, false);
      }
    }

    // 编辑时不重绘整窗，尤其不能重置输入法组合文本、光标和用户刚输入的分隔符
    function syncSortFields(game, input) {
      const { editor, sort } = game;
      sort.value = editor.value;
      sort.edited = sort.value !== sort.initial;
      const modal = document.getElementById(MODAL);
      const name = modal.querySelector("[data-lin-single-name]");
      const codes = modal.querySelector("[data-lin-single-mnemonic]");
      const pinyin = modal.querySelector("[data-lin-single-pinyin]");
      const prefix = modal.querySelector("[data-lin-single-sort]");
      if (input !== name) name.value = editor.fields.custom_name;
      if (input !== prefix && game.invalidPrefix === undefined) prefix.value = editor.fields.prefix;
      if (input !== codes && game.invalidCodes === undefined) codes.value = editor.fields.mnemonic;
      if (input !== pinyin && game.invalidPinyin === undefined) pinyin.value = editor.fields.pinyin;
      sort.writeError = "";
      refreshSingleState();
    }

    function editSortField(game, input) {
      if (!game.sort.ready || game.sort.loading) return;
      if (input.matches("[data-lin-single-sort]")) {
        game.invalidPrefix = game.editor.setPrefix(input.value) ? undefined : input.value;
      } else if (input.matches("[data-lin-single-name]")) game.editor.setName(input.value);
      else if (input.matches("[data-lin-single-mnemonic]")) {
        const codes = api.libraryCustomNameMnemonic.parseCodes(input.value);
        game.invalidCodes = codes === null ? input.value : undefined;
        if (codes !== null) game.editor.setCodes(codes);
      } else if (input.matches("[data-lin-single-pinyin]")) {
        game.invalidPinyin = game.editor.setPinyin(input.value) ? undefined : input.value;
      } else return;
      syncSortFields(game, input);
      scheduleSingleReadings();
    }

    function hideSources(restore) {
      const modal = document.getElementById(MODAL);
      const menu = modal.querySelector("#st-lin-sources");
      if (!menu || menu.hidden) return false;
      menu.hidden = true;
      const button = modal.querySelector("[data-lin-generate]");
      button.setAttribute("aria-expanded", "false");
      if (restore) button.focus({ preventScroll: true });
      return true;
    }

    function toggleSources(button) {
      if (hideSources(false)) return;
      const dialog = button.closest(".st-lin-single-dialog");
      const menu = dialog.querySelector("#st-lin-sources");
      button.setAttribute("aria-expanded", "true");
      menu.hidden = false;
      const box = dialog.getBoundingClientRect();
      const anchor = button.getBoundingClientRect();
      menu.style.left = Math.max(0, Math.min(anchor.left - box.left, dialog.clientWidth - menu.offsetWidth - 8)) + "px";
      menu.style.top = (anchor.bottom - box.top + dialog.scrollTop + 4) + "px";
      menu.firstElementChild.focus({ preventScroll: true });
    }

    function switchApplied(game) {
      return game.switching && window.STConfig.effectiveLibraryNameMode(api.ctx.settings()) === game.switching;
    }

    function confirmLeave(game, target, dirty) {
      const layer = document.createElement("section");
      layer.className = "st-lin-reading-layer";
      layer.setAttribute("role", "dialog");
      layer.setAttribute("aria-modal", "true");
      layer.setAttribute("aria-labelledby", "st-lin-switch-title");
      const title = target ? i18n("settings.libraryNameMode.restartConfirmTitle", "切换自定义名称方案")
        : i18n("settings.search.unsavedTitle", "有未保存的更改");
      const donor = target === modes.INDEPENDENT;
      const question = dirty
        ? donor ? i18n("settings.libraryNameMode.unsavedDonor", "当前有未保存内容，是否切换到捐赠版自定义名称？")
          : i18n("settings.libraryNameMode.unsavedFree", "当前有未保存内容，是否切换到免费版自定义名称？")
        : donor ? i18n("settings.libraryNameMode.switchDonor", "是否切换到捐赠版自定义名称？")
          : i18n("settings.libraryNameMode.switchFree", "是否切换到免费版自定义名称？");
      const ok = !dirty ? i18n("settings.libraryNameMode.confirmSwitch", "确认切换") : target
        ? i18n("steam.independentName.saveSwitch", "保存并切换") : i18n("onboarding.saveAndContinue", "保存并继续");
      const discard = target ? i18n("settings.libraryNameMode.discardSwitch", "放弃并切换") : i18n("steam.independentName.discard", "放弃修改");
      const closeLabel = esc(i18n("common.close", "关闭"));
      singleStatus.close();
      setHtml(layer, `<div class="st-lin-switch" data-lin-switch>
        <header><h3 id="st-lin-switch-title">${esc(title)}</h3>
          <button type="button" class="st-lin-switch-close" data-choice="cancel" title="${closeLabel}" aria-label="${closeLabel}"></button>
        </header>
        ${target ? `<div class="st-lin-switch-body"><span>${esc(question)}</span>
          <strong>${esc(i18n("settings.libraryNameMode.restartHint", "切换后如果不正常可重启steam解决"))}</strong></div>` : ""}
        <footer>
          <button type="button" data-choice="cancel">${esc(i18n("common.cancel", "取消"))}</button>
          ${dirty ? `<button type="button" data-choice="discard">${esc(discard)}</button>` : ""}
          <button type="button" data-choice="continue">${esc(ok)}</button>
        </footer></div>`, "library-name-confirm");
      document.getElementById(MODAL).appendChild(layer);
      layer.addEventListener("keydown", stopReadingKeyPropagation);
      return new Promise(resolve => {
        const close = (choice = "cancel") => {
          game.prompt = null;
          session.close();
          layer.remove();
          resolve(choice);
        };
        const session = window.STDialogLifecycle.open({ root: layer, initial: () => layer.querySelector("footer [data-choice]"), onEscape: close });
        game.prompt = { close };
        layer.addEventListener("click", event => {
          event.stopPropagation();
          const button = event.target.closest("[data-choice]");
          if (button) close(button.dataset.choice);
        });
        session.focusInitial();
      });
    }

    async function leaveSingle(target) {
      const game = state.currentGame;
      if (!game || game.prompt || state.singleBusy) return;
      if (target === modes.INDEPENDENT && !api.ctx.settings().customNamesAllowed) {
        resultNotice(i18n("steam.independentName.donorOnly", "捐赠版需要自定义名称权益，请在设置中心查看账号权益。"), true);
        return;
      }
      const dirty = !!game.dlc?.changed || game.sort.edited || game.invalidCodes !== undefined || game.invalidPinyin !== undefined || game.invalidPrefix !== undefined || (!free && (
        state.aliasPending.has(game.appid) || !sameNameDraft(draftOf(game.appid), cloudOf(game.appid))));
      try {
        if (target || dirty) {
          const choice = await confirmLeave(game, target, dirty);
          if (choice === "cancel" || state.currentGame !== game) return;
          if (choice === "discard") discardSingle(game);
          if (choice === "continue" && dirty && !await saveSingle(false)) return;
        }
        if (state.currentGame !== game || !state.started) return;
        if (target) {
          game.switching = target;
          state.singleBusy = true;
          state.singleMessage = i18n("steam.independentName.saving", "正在保存...");
          renderSingleModal();
          // 设置落盘触发原有的模块热停与启动，接续窗口只在目标方案实际生效时恢复
          await request("switch-name-mode", { previous: mode, target, accessRevision: game.access }, 20000, game.controller.signal);
          // 落盘回执不代表两个上下文已经完成切换，在等待旧模块热停时仍允许关闭
          if (state.currentGame === game && state.started) {
            state.singleMessage = i18n("settings.libraryNameMode.restartHint", "切换后如果不正常可重启steam解决");
            renderSingleModal();
          }
          return;
        }
        if (free) {
          if (!freeBatch) {
            await api.reg.loadScript("steam/features/library-custom-name/ui.js");
            if (state.currentGame !== game || !state.started) return;
            freeBatch = api.steamSortBatch.start(api, _feature, _context, scope, game.access === parkedAccess ? parkedSorts : undefined);
            parkedSorts = null;
          }
          closeSingleModal();
          await api.steamSortBatch.open();
        } else {
          closeSingleModal();
          await openBatchModal();
        }
      } catch (error) {
        if (!state.started || (target && state.currentGame !== game)) return;
        log.error("library-name-navigation-failed", "名称方案或批量编辑器打开失败", { error, target });
        resultNotice(error.message, true);
        if (state.currentGame === game) {
          game.switching = null;
          state.singleBusy = false;
          renderSingleModal();
        }
      }
    }

    // 菜单只属于当前表单。保留右键时的选区，编辑仍由浏览器触发 input 和撤销记录
    function singleContext(event) {
      const game = state.currentGame, modal = event.currentTarget;
      const target = event.target.closest("input[data-lin-col], output, .st-lin-single-official, [data-lin-single-alias-del]");
      if (!target?.closest(".st-lin-single-form") || event.target.closest("[data-lin-generate]") || !game || game.prompt || game.switching) return;
      event.preventDefault();
      hideSources(false);
      modal.querySelector(".st-lin-edit-menu")?.remove();
      const menu = document.createElement("div");
      menu.className = "st-lin-sources st-lin-edit-menu";
      menu.popover = "auto";
      menu.addEventListener("toggle", () => { if (!menu.matches(":popover-open")) menu.remove(); });
      menu.addEventListener("mousedown", e => { if (e.target.closest("button")) e.preventDefault(); });
      menu.addEventListener("keydown", e => {
        if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
        e.preventDefault();
        const items = [...menu.querySelectorAll("button:enabled")];
        const index = items.indexOf(document.activeElement);
        items[(index + items.length + (e.key === "ArrowDown" ? 1 : -1)) % items.length].focus();
      });
      const t = (key, fallback) => i18n("steam.nameMenu." + key, fallback);
      const add = (label, run, shortcut, disabled = false) => {
        const button = document.createElement("button");
        button.type = "button"; button.disabled = disabled; button.textContent = label;
        if (shortcut) {
          const key = document.createElement("kbd"); key.textContent = "Ctrl+" + shortcut;
          button.append(key);
        }
        button.onclick = async e => {
          e.stopPropagation();
          menu.hidePopover();
          if (state.currentGame !== game || !target.isConnected) return;
          target.focus({ preventScroll: true });
          try {
            await run();
          } catch (error) {
            log.error("single-name-command-failed", "名称右键操作失败", { error, appid: game.appid });
            if (state.currentGame === game) resultNotice(error.message, true);
          }
        };
        menu.append(button);
      };
      const divider = () => menu.append(document.createElement("hr"));
      const copy = value => navigator.clipboard.writeText(value);
      const replace = (input, value) => {
        input.focus({ preventScroll: true }); input.select();
        if (input.value !== value && !document.execCommand(value ? "insertText" : "delete", false, value)) throw new Error(t("failed", "编辑操作失败"));
      };
      if (target.matches("input")) {
        const { selectionStart: start, selectionEnd: end, value } = target;
        const locked = target.disabled || state.singleBusy;
        if (target.matches("[data-lin-single-name]")) {
          for (const [id, label] of [["ai", t("ai", "AI 生成名称")], ["reference", api.nameBatch.nameSources(i18n).reference],
            ["microsoft", t("microsoft", "微软翻译生成名称")], ["index", t("index", "Index-Translate 生成名称")]]) {
            add(label, () => generateSingleName(id), "", locked);
          }
          divider();
        }
        for (const [id, name, key] of [["cut","剪切","X"], ["copy","复制","C"], ["paste","粘贴","V"], ["select","全选","A"], ["undo","撤销","Z"], ["redo","重做","Y"]]) {
          add(t(id, name), async () => {
            if (id === "select") return target.select();
            if (id === "copy") return copy(value.slice(start, end));
            if (id === "paste") {
              const text = await navigator.clipboard.readText();
              if (!text || !target.isConnected || state.currentGame !== game || target.disabled || document.activeElement !== target ||
                target.value !== value || target.selectionStart !== start || target.selectionEnd !== end) return;
              if (!document.execCommand("insertText", false, text)) throw new Error(t("failed", "编辑操作失败"));
              return;
            }
            target.setSelectionRange(start, end);
            if (!document.execCommand(id)) throw new Error(t("failed", "编辑操作失败"));
          }, key, (id !== "copy" && id !== "select" && locked) || (["cut","copy"].includes(id) && start === end) ||
            (["undo","redo"].includes(id) && !document.queryCommandEnabled(id)));
        }
        divider();
        add(t("fill", "填入 Steam 原名称"), () => replace(target, game.official_name), "", locked || !["custom","alias","sort"].includes(target.dataset.linCol));
        add(t("clear", "清空当前字段"), () => replace(target, ""), "", locked || !value);
      } else if (target.hasAttribute("data-lin-single-alias-del")) {
        const alias = target.dataset.linSingleAliasDel;
        add(t("copyAlias", "复制别名"), () => copy(alias));
        add(t("useAlias", "设为自定义名称"), () => replace(modal.querySelector("[data-lin-single-name]"), alias), "", state.singleBusy);
        add(t("editAlias", "编辑别名"), () => {
          const editor = document.createElement("dialog");
          editor.className = "st-lin-switch";
          editor.setAttribute("aria-labelledby", "st-lin-rename-title");
          setHtml(editor, `<header><h3 id="st-lin-rename-title">${esc(t("editAlias", "编辑别名"))}</h3></header>
            <form><div class="st-lin-switch-body"><input type="text" required aria-labelledby="st-lin-rename-title"></div>
            <footer><button type="button">${esc(i18n("common.cancel","取消"))}</button>
            <button type="submit" data-choice="continue">${esc(i18n("common.confirm","确认"))}</button></footer></form>`, "library-name-alias-rename");
          const input = editor.querySelector("input");
          input.value = alias;
          input.oninput = e => { e.stopPropagation(); input.setCustomValidity(""); };
          editor.querySelector("button").onclick = () => editor.close();
          editor.onclose = () => editor.remove();
          editor.querySelector("form").onsubmit = e => {
            e.preventDefault();
            const aliases = draftOf(game.appid).aliases, index = aliases.indexOf(alias), next = text(input.value);
            const error = pendingAliasError(aliases, next, index);
            if (!next || error) { input.setCustomValidity(error || t("empty", "请输入别名")); input.reportValidity(); return; }
            editor.close();
            if (next === alias) return;
            ensureEdited(game.appid).aliases[index] = next;
            renderSingleModal();
            modal.querySelectorAll("[data-lin-single-alias-del]")[index].focus();
          };
          modal.append(editor); editor.showModal(); input.select();
        }, "", state.singleBusy);
        add(t("removeAlias", "移除别名"), () => target.click(), "", state.singleBusy);
      } else {
        add(t("appid", "复制 AppID"), () => copy(String(game.appid)));
        add(t("original", "复制 Steam 原名称"), () => copy(game.official_name));
        add(t("both", "复制 AppID 和原名称"), () => copy(game.appid + "\t" + game.official_name));
      }
      modal.append(menu); menu.showPopover();
      const rect = target.getBoundingClientRect();
      menu.style.left = Math.max(4, Math.min(event.clientX || rect.left, innerWidth - menu.offsetWidth - 4)) + "px";
      menu.style.top = Math.max(4, Math.min(event.clientY || rect.bottom, innerHeight - menu.offsetHeight - 4)) + "px";
      if (!event.clientX && !event.clientY) menu.querySelector("button:enabled")?.focus();
    }

    function onSingleClick(event) {
      const game = state.currentGame;
      if (!game || game.prompt) return;
      if (game.switching) {
        if (event.target.closest("[data-lin-single-close], [data-lin-single-cancel]")) closeSingleModal();
        return;
      }
      const dlc = event.target.closest("[data-dlc-open]");
      if (dlc) { hideSources(false); void openDlc(game, dlc); return; }
      const trigger = event.target.closest("[data-lin-generate]");
      if (trigger) { toggleSources(trigger); return; }
      hideSources(false);
      const source = event.target.closest("[data-lin-provider]");
      if (source) { void generateSingleName(source.dataset.linProvider); return; }
      const option = event.target.closest("[data-lin-mode]");
      if (option) { void leaveSingle(option.dataset.linMode); return; }
      if (event.target.closest("[data-lin-regenerate]")) {
        const current = singleReading(game.appid);
        if (current.error) return resultNotice(current.error, true);
        const generated = regenerateMnemonic(current);
        if (!generated) return resultNotice(bulkText("noGeneration"), true);
        if (free) {
          game.invalidCodes = game.invalidPinyin = undefined;
          game.editor.setReading(current.model);
          syncSortFields(game);
        } else {
          Object.assign(ensureEdited(game.appid), generated);
          document.getElementById(MODAL).querySelector("[data-lin-single-mnemonic]").value = generated.mnemonic;
          refreshSingleState();
        }
        current.base = readingBase(game.appid);
        scheduleSingleReadings();
        return;
      }
      const compare = event.target.closest("[data-lin-compare]");
      if (compare) { singleStatus.close(true); void compareName(compare, true); return; }
      if (onSingleReadingPreviewClick(event)) return;
      if (onSingleReadingClick(event)) return;
      if (event.target.closest("[data-lin-single-close], [data-lin-single-cancel]")) {
        cancelSingleModal();
        return;
      }
      if (event.target.closest("[data-lin-open-batch]")) {
        void leaveSingle();
        return;
      }
      if (state.singleAiRun) return;
      if (event.target.closest("[data-lin-single-sort-retry], [data-lin-native-retry]") && state.currentGame && !state.singleBusy) {
        singleStatus.close(true);
        void loadSingleSort(state.currentGame);
        return;
      }
      if (event.target.closest("[data-lin-single-use-reference]") && state.currentGame && !state.singleBusy) {
        const name = state.currentGame.reference_name;
        const input = document.getElementById(MODAL)?.querySelector("[data-lin-single-name]");
        if (!name || !input) return;
        input.value = name;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.focus({ preventScroll: true });
        return;
      }
      const del = event.target.closest("[data-lin-single-alias-del]");
      if (del && state.currentGame) {
        const draft = ensureEdited(state.currentGame.appid);
        draft.aliases = draft.aliases.filter((item) => item !== del.dataset.linSingleAliasDel);
        renderSingleModal();
        return;
      }
      if (event.target.closest("[data-lin-single-confirm]") && state.currentGame && !state.singleBusy) {
        void saveSingle();
      }
    }

    function onSingleKey(event) {
      const item = event.target.closest("[data-lin-provider]");
      if (item && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        event.preventDefault();
        const next = event.key === "ArrowDown" ? item.nextElementSibling || item.parentElement.firstElementChild
          : item.previousElementSibling || item.parentElement.lastElementChild;
        next.focus();
      }
      if (item && event.key === "Tab") hideSources(true);
      const input = event.target.closest("[data-lin-single-alias]");
      if (!input || (event.key !== "Enter" && event.key !== " ") || !state.currentGame) {
        return;
      }
      if (event.isComposing || event.keyCode === 229) {
        return;
      }
      event.preventDefault();
      addSingleAlias(state.currentGame.appid, input.value);
    }

    function onSingleInput(event) {
      const appid = Number(state.currentGame?.appid) || 0;
      if (!appid || state.singleBusy) {
        return;
      }
      if (free) {
        if (!event.isComposing) editSortField(state.currentGame, event.target);
        return;
      }
      if (event.target.matches("[data-lin-single-sort]")) {
        const sort = state.currentGame.sort;
        if (!sort.ready || sort.loading) return;
        sort.value = event.target.value;
        sort.edited = sort.value !== sort.initial;
        sort.writeError = "";
        refreshSingleState();
        return;
      }
      if (event.target.matches("[data-lin-single-alias]")) {
        if (event.target.value) state.aliasPending.set(appid, event.target.value);
        else state.aliasPending.delete(appid);
        refreshSingleState();
        return;
      }
      const draft = ensureEdited(appid);
      if (event.target.matches("[data-lin-single-name]")) {
        const previous = draft.custom_name;
        draft.custom_name = event.target.value;
        fillGenerated(draft, previous, draft.custom_name);
        const modal = document.getElementById(MODAL);
        const mnemonic = modal?.querySelector("[data-lin-single-mnemonic]");
        const pinyin = modal?.querySelector("[data-lin-single-pinyin]");
        if (mnemonic && mnemonic !== document.activeElement) mnemonic.value = draft.mnemonic;
        if (pinyin && pinyin !== document.activeElement) pinyin.value = draft.pinyin;
      } else if (event.target.matches("[data-lin-single-mnemonic]")) {
        editReading(draft, "mnemonic", event.target.value);
      } else if (event.target.matches("[data-lin-single-pinyin]")) {
        editReading(draft, "pinyin", event.target.value);
      }
      delete draft.saveError;
      refreshSingleState();
      if (event.isComposing) {
        window.clearTimeout(state.readingTimer);
        state.readingTimer = 0;
      } else scheduleSingleReadings(event);
    }

    function onBatchClick(event) {
      const compare = event.target.closest("[data-lin-compare]");
      if (compare) { rowStatus.close(true); void compareName(compare, false); return; }
      if (event.target.closest("[data-lin-table-reset]")) {
        if (!state.tableReady || state.busy || state.batchSaving) return;
        state.tablePrefs = TABLE.defaults(); state.tableControl?.update(state.tablePrefs);
        void state.batchHost.resize(state.tablePrefs.dialogWidth,state.tablePrefs.dialogHeight).catch(error=>{log.error("independent-name-window-reset-failed","恢复批量窗口尺寸失败",{error});tableNotice(error.message);});
        state.batchElement.querySelector("[data-lin-scroll]").scrollLeft = 0;
        sortRows(); renderTable(); refreshTableHeaders(); saveTablePrefs(); return;
      }
      const reload = event.target.closest("[data-lin-native-retry]");
      if (reload) { rowStatus.close(true); void reloadNative(Number(reload.dataset.linNativeRetry)); return; }
      if (state.transfer) return;
      const target = event.target;
      if (state.bulk) {
        if (!target.closest("[data-lin-bulk-editor]")) return;
        if (target.closest("[data-lin-bulk-cancel]")) { closeBulkEditor(); return; }
        const tab = target.closest("[data-lin-bulk-tab]");
        if (tab) { switchBulkTab(tab.dataset.linBulkTab); return; }
        if (target.closest("[data-lin-bulk-apply]")) {
          const bulk = state.bulk;
          void applyBulkEditor().catch(error => reportFailure(error, bulk));
        }
        return;
      }
      const toggle = target.closest("[data-lin-actions-toggle]");
      if (toggle) { toggleActionsMenu(toggle); return; }
      if (target.closest("[data-lin-convert]")) { openConversion(); return; }
      const action = target.closest("[data-lin-bulk-action]");
      if (action) {
        if (action.disabled) return;
        const task = openBulkEditor(action.dataset.linBulkAction);
        const bulk = state.bulk;
        void task.catch(error => reportFailure(error, bulk));
        return;
      }
      if (filterUI().click(event)) return;
      if (target.closest("[data-lin-reference-cancel]")) { closeReferenceConfirm(); return; }
      if (target.closest("[data-lin-reference-accept]")) {
        const appids = state.referencePending;
        closeReferenceConfirm();
        if (appids) void fetchCommunity(appids);
        return;
      }
      const selection = target.closest("[data-lin-selection]");
      if (selection) { changeSelection(selection.dataset.linSelection); return; }
      const community = target.closest("[data-lin-reference-many]");
      if (community) {
        if (community.disabled) return;
        closeActionsMenu();
        fetchSelectedCommunity(state.batchElement.querySelector("[data-lin-actions-toggle]"));
        return;
      }
      const generate = target.closest("[data-lin-ai-many], [data-lin-index-many], [data-lin-microsoft-many]");
      if (generate) {
        if (generate.disabled) return;
        closeActionsMenu();
        void generateBatchNames(generate.hasAttribute("data-lin-ai-many") ? "ai" : generate.hasAttribute("data-lin-index-many") ? "index" : "microsoft");
        return;
      }
      const regen = target.closest("[data-lin-regen]");
      if (regen) {
        const tr = regen.closest("tr"), appid = Number(tr.dataset.appid);
        const control = batchReading(appid);
        if (control.error) return resultNotice(control.error);
        const generated = regenerateMnemonic(control);
        if (!generated) return resultNotice(bulkText("noGeneration"));
        Object.assign(ensureEdited(appid), generated);
        tr.querySelector("input.st-lin-mnemonic").value = generated.mnemonic;
        finishNameEdit(appid);
        refreshRowState(tr, appid);
        refreshBatchReading(appid);
        refreshBatchSave();
        return;
      }
      const choices = target.closest("[data-lin-choices]");
      if (choices) { showReadingChoices(choices); return; }
      const panel = event.target.closest("[data-lin-batch-readings]");
      if (panel) {
        const appid = Number(panel.closest("tr")?.dataset.appid) || 0;
        const control = state.batchReadings.get(appid);
        if (control) control.root = panel;
        if (onReadingClick(event, control)) return;
      }
      if (onAliasClick(event)) return;
      const alias = event.target.closest("[data-lin-alias-edit]");
      if (alias) {
        openAliasEditor(Number(alias.dataset.linAliasEdit), alias);
        return;
      }
      if (event.target.closest("[data-lin-close]")) {
        closeBatchModal();
        return;
      }
      const save = event.target.closest("[data-lin-save-all]");
      if (save) {
        void saveAllDrafts();
        return;
      }
      const retry = event.target.closest("[data-lin-sync-retry]");
      if (retry) {
        if (!retry.disabled && !retry.parentElement.hidden) void retryNameSync();
        return;
      }
      if (event.target.closest("[data-lin-export]")) {
        void openTransfer("export").catch(error => reportError(error, state.transfer));
        return;
      }
      if (event.target.closest("[data-lin-import]")) {
        void openTransfer("import").catch(error => reportError(error, state.transfer));
      }
    }

    function onBatchKey(event) {
      if (state.transfer) return;
      if (!event.isComposing && onFilterOperatorKey(event)) return;
      if (state.bulk) {
        const tab = event.target.closest("[data-lin-bulk-tab]");
        if (!tab || event.isComposing || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const tabs = Array.from(bulkRoot().querySelectorAll("[data-lin-bulk-tab]"));
        const index = tabs.indexOf(tab);
        const next = tabs[event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
        switchBulkTab(next.dataset.linBulkTab);
        next.focus();
        return;
      }
      if (event.key === "Escape" && state.filterPicker && event.target.closest?.("[data-lin-filter-option-search]")) {
        event.preventDefault();
        closeFilterPicker();
        return;
      }
      const input = event.target.closest("[data-lin-alias-editor-input]");
      if (!input || (event.key !== "Enter" && event.key !== " ")) {
        return;
      }
      if (event.isComposing || event.keyCode === 229) {
        return;
      }
      event.preventDefault();
      commitAliasInput();
    }

    // 单选弹层只在明确选择时修改运算符，方向键仅移动焦点；Tab 返回触发器后继续正常导航
    function onFilterOperatorKey(...args) { return filterUI().onFilterOperatorKey(...args); }

    function onBatchInput(event) {
      if (state.transfer) return;
      if (state.bulk) {
        try { onBulkInput(event); } catch (error) { reportFailure(error); }
        return;
      }
      if (event.target.matches?.("[data-lin-select], [data-lin-select-all]")) return;
      if (filterUI().input(event)) return;
      if (event.target.matches?.("[data-lin-alias-editor-input]") && state.aliasEditor) {
        state.aliasEditor.input = event.target.value;
        state.aliasEditor.message = "";
        const editor = event.target.closest("[data-lin-alias-editor]");
        refreshAliasInput(editor, state.aliasEditor);
        const hasValue = !!text(event.target.value);
        editor.querySelector("[data-lin-alias-commit]").disabled = !hasValue;
        editor.querySelector("[data-lin-alias-confirm]").disabled = state.aliasEditor.editing >= 0 && !hasValue;
        return;
      }
      const search = event.target.closest("[data-lin-search]");
      if (search) {
        if (state.nameRun || state.busy) return;
        state.search = search.value;
        window.clearTimeout(state.searchTimer);
        state.searchTimer = window.setTimeout(() => {
          state.searchTimer = 0;
          applySearch(true);
          renderTable();
        }, SEARCH_MS);
        return;
      }
      if (event.target.matches("[data-lin-native-sort]")) {
        const appid = Number(event.target.closest("tr[data-appid]")?.dataset.appid), sort = state.nativeSort.get(appid);
        if (!sort?.ready || sort.loading) return;
        sort.value = event.target.value; sort.edited = sort.value !== sort.initial;
        syncNativeDirty(appid);
        refreshRowState(event.target.closest("tr"), appid);
        refreshBatchSave(); return;
      }
      const tr = event.target.closest("tr[data-appid]");
      const appid = Number(tr?.dataset.appid) || 0;
      if (!appid) {
        return;
      }
      const draft = ensureEdited(appid);
      if (event.target.classList.contains("st-lin-name")) {
        const previous = draft.custom_name;
        draft.custom_name = event.target.value;
        fillGenerated(draft, previous, draft.custom_name);
        const mnemonic = tr.querySelector("input.st-lin-mnemonic");
        const pinyin = tr.querySelector("input.st-lin-pinyin");
        if (mnemonic) mnemonic.value = draft.mnemonic;
        if (pinyin) pinyin.value = draft.pinyin;
      } else if (event.target.classList.contains("st-lin-mnemonic")) {
        editReading(draft, "mnemonic", event.target.value);
      } else if (event.target.classList.contains("st-lin-pinyin")) {
        editReading(draft, "pinyin", event.target.value);
      }
      finishNameEdit(appid);
      refreshRowState(tr, appid);
      refreshBatchSave();
      scheduleBatchReadings(event);
    }

    function onBatchChange(event) {
      if (state.transfer) return;
      if (state.bulk) {
        if (event.target.matches("select, [data-lin-bulk-original]")) {
          try { onBulkInput(event); } catch (error) { reportFailure(error); }
        }
        return;
      }
      const selectAll = event.target.closest("[data-lin-select-all]");
      if (selectAll) {
        if (!selectAll.disabled) changeSelection(selectAll.checked ? "all" : "clear-filtered");
        return;
      }
      const selection = event.target.closest("[data-lin-select]");
      if (selection) {
        if (state.nameRun || state.busy) return;
        const appid = Number(selection.dataset.linSelect);
        const wasSelected = state.selected.has(appid);
        if (selection.checked) state.selected.add(appid);
        else { state.selected.delete(appid); state.importSelection.delete(appid); }
        if (state.filteredIds.has(appid) && wasSelected !== selection.checked) state.filteredSelected += selection.checked ? 1 : -1;
        syncSelectedDraft(appid);
        refreshBatchSave();
        return;
      }
      filterUI().change(event);
    }

    function onVisibility() {
      if (document.hidden) {
        state.menuObserver?.disconnect();
        state.menuHost = null;
        state.contextMenuGeneration += 1;
        cancelMenuFrame();
        closeContextMenu();
        if (state.closedMenuBox) {
          state.closedMenuBox.box.style.pointerEvents = state.closedMenuBox.pointerEvents;
          state.closedMenuBox = null;
        }
        return;
      }
      observeMenus();
      // modal 不存在时 hidden 是 undefined，不能把它当成窗口仍打开
      if (state.started !== true || window.__SteamBuffLibraryIndependentNameUi !== state || document.hidden) {
        return;
      }
      const modal = state.batchElement;
      if (!modal || modal.hidden !== false || state.busy || batchRefresh || conversion) {
        return;
      }
      const generation = state.batchGeneration, before = state.snapshot;
      const current = () => state.started && generation === state.batchGeneration && before === state.snapshot;
      const refresh = request("snapshot").then((snap) => {
        if (!current() || state.busy) return;
        if (before.userId !== snap.data.userId || snap.data.allowed !== true) { endBatchAccess(); return; }
        adoptSnapshot(snap.data);
        // 新快照到达后丢掉上一次操作提示，横幅改看当前拒绝或额度
        state.message = snap.data.readError || "";
        renderTable();
      });
      batchRefresh = refresh;
      refresh.catch(error => {
        if (!current()) return;
        if (error.code === 401 || error.code === 403 || error.code === "owner-changed") endBatchAccess();
        else resultNotice(error.message);
        log.warn("independent-name-refresh-failed", "重新读取名称快照失败", { error });
      }).finally(() => { if (batchRefresh === refresh) batchRefresh = null; });
    }

    css();
    state.menuObserver = new MutationObserver(onMenuMutations);
    observeMenus();
    scope?.listener?.("library-context-menu", document, "contextmenu", onLibraryContextMenu, true);
    if (!scope?.listener) {
      document.addEventListener("contextmenu", onLibraryContextMenu, true);
    }
    document.addEventListener("visibilitychange", onVisibility);

    const stop = () => {
      state.started = false;
      state.menuObserver?.disconnect();
      state.menuObserver = null;
      state.menuHost = null;
      state.contextMenuGeneration += 1;
      cancelMenuFrame();
      closeContextMenu();
      if (state.closedMenuBox) {
        state.closedMenuBox.box.style.pointerEvents = state.closedMenuBox.pointerEvents;
        state.closedMenuBox = null;
      }
      const game = state.currentGame;
      // 仅本窗口确认的切换接续同一游戏，不在两套存储之间传递名称或草稿
      if (game && switchApplied(game)) {
        api.reopenName = { appid: game.appid, official_name: game.official_name, mode: game.switching,
          access: document.documentElement.getAttribute(ACCESS_ATTR),
          sorts: freeBatch?.drafts ?? (game.access === parkedAccess ? parkedSorts : undefined) };
      }
      freeBatch?.stop();
      closeSingleModal();
      closeBatchModal();
      parkDrafts();
      if (!scope?.listener) {
        document.removeEventListener("contextmenu", onLibraryContextMenu, true);
      }
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearTimeout(state.searchTimer);
      window.clearTimeout(state.readingTimer);
      window.clearTimeout(state.batchReadingTimer);
      state.ch?.close?.();
      document.getElementById(MODAL)?.remove();
      state.batchHost?.stop();
      state.batchElement?.remove();
      if (window.__SteamBuffLibraryIndependentNameUi === state) {
        delete window.__SteamBuffLibraryIndependentNameUi;
      }
    };
    state.stop = stop;
    window.__SteamBuffLibraryIndependentNameUi = state;
    const reopen = api.reopenName;
    delete api.reopenName;
    if (reopen?.mode === mode && reopen.access === document.documentElement.getAttribute(ACCESS_ATTR)) {
      parkedSorts = reopen.sorts;
      parkedAccess = reopen.access;
      void openSingleModal(reopen);
    }
    return { started: true, stop };
  }

  window.SteamBuff.reg.addEntry("library-custom-name", "steam/features/library-independent-name/ui.js",
    (api, feature, context, scope) => start(api, feature, context, scope, true));
  window.SteamBuff.reg.addEntry(ID, "ui.js", start);
})();
