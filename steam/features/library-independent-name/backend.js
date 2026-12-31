/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 独立云端自定义名称后台列表
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  const ID = "library-independent-name";
  const CH = "__steam_library_independent_name_Ricky";
  const RT = "__SteamBuffLibraryIndependentNameBackend";
  const PATCHES = "__RickyStIndependentNameSearchPatches";
  const MATCHES_FLAG = "__RickyStIndependentNameSearchMatchesPatched";
  const SCORED_FLAG = "__RickyStIndependentNameSearchScoredPatched";
  const SET_SEARCH_FLAG = "__RickyStIndependentNameSearchSetterPatched";
  const SEARCH_ATTRIBUTE = "data-steam-buff-user-name-search";
  const SEARCH_START_TASK = `${ID}:search-start`;
  const SEARCH_START_TIMEOUT_MS = 30000;
  const ORIGINAL_NAME = "__RickyStOriginalName";
  const SORT_NAME_LIB = "steam/shared/native-sort-name.js";
  const METADATA_LIB = "steam/shared/name-filter-metadata.js";
  const BATCH_LIB = "steam/shared/native-sort-batch.js";
  const PAGE_MAX = 1000;
  // 单页最多 1000 条，让出间隔必须更小，否则这一页循环走不到让出
  const SCAN_YIELD = 200;

  const log = window.STLoggerFactory.createLogger("steam", ID);

  function text(value) {
    return String(value || "").trim();
  }

  function lower(value) {
    return text(value).toLocaleLowerCase();
  }

  const { prototypeOwner, restorePatches, patchMethod } = window.SteamBuff.ctx;
  const records = window[PATCHES] ??= [];

  function readSearchIndex() {
    const raw = document.documentElement.dataset.steamBuffUserNameSearch;
    const out = new Map();
    if (raw === undefined) return out;
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new TypeError("独立名称搜索索引无效");
    for (const [id, value] of Object.entries(data)) {
      const appid = Number(id) || 0;
      if (!appid || !value || typeof value !== "object" || Array.isArray(value)) {
        continue;
      }
      out.set(appid, {
        steam_name: text(value.steam_name),
        custom_name: text(value.custom_name),
        aliases: Array.isArray(value.aliases) ? value.aliases.map(text).filter(Boolean) : [],
        mnemonic: text(value.mnemonic),
        pinyin: text(value.pinyin),
      });
    }
    return out;
  }

  function searchMatches(row, app, query) {
    const needle = lower(query);
    if (!row || !needle) {
      return false;
    }
    const values = [
      row.steam_name,
      row.custom_name,
      ...(Array.isArray(row.aliases) ? row.aliases : []),
      row.mnemonic,
      row.pinyin,
      app?.[ORIGINAL_NAME],
    ];
    return values.some((value) => lower(value).includes(needle));
  }

  // 用继承代理只扩展原生文本字段；原生过滤器仍负责全部类型、状态和权限筛选。
  function searchableApp(app, query) {
    if (!app || (typeof app !== "object" && typeof app !== "function")) {
      return null;
    }
    const proxy = Object.create(app);
    const displayName = `${text(app.display_name)} ${text(query)}`.trim();
    const sortAs = `${text(app.sort_as)} ${text(query)}`.trim();
    Object.defineProperties(proxy, {
      display_name: { value: displayName, configurable: true },
      sort_as: { value: sortAs, configurable: true },
    });
    return proxy;
  }

  function filterBaseOwner(filter) {
    // 文本搜索直接使用基类，收藏筛选的派生类把文本匹配委托给同一个基类
    for (let owner = prototypeOwner(filter, "MatchesImpl"); owner; owner = prototypeOwner(owner, "MatchesImpl")) {
      if (typeof owner.MatchesImpl !== "function" || !Object.hasOwn(owner, "MatchesScoredImpl")
        || typeof owner.MatchesScoredImpl !== "function") {
        continue;
      }
      const source = String(owner.MatchesImpl);
      if (source.includes("m_filterSpec") && source.includes("filterGroups") && source.includes("strSearchText")) {
        return owner;
      }
    }
    return null;
  }

  function ensureSearchPatch(rt) {
    if (!rt?.scheduled) {
      return false;
    }
    const store = window.uiStore;
    const filter = store?.m_currentAppFilter;
    // Steam 恢复库状态前尚无当前筛选器，临时构造的收藏筛选器与文本搜索共用匹配原型
    const owner = filter
      ? filterBaseOwner(filter)
      : rt.searchOwner ?? filterBaseOwner(store?.InitializeAppFilter?.(undefined, false));
    if (!owner) {
      return false;
    }
    if (rt.searchOwner === owner
      && owner.MatchesImpl?.[MATCHES_FLAG] === true
      && owner.MatchesScoredImpl?.[SCORED_FLAG] === true) {
      return true;
    }
    if (rt.searchOwner && rt.searchOwner !== owner) {
      restorePatches(records);
      rt.searchOwner = null;
      hookSearchSetter(rt);
    }
    const matchesReady = patchMethod(records, owner, "MatchesImpl", MATCHES_FLAG, (original) => function independentMatches(...args) {
      const current = window[RT];
      if (!current?.scheduled) {
        return original.apply(this, args);
      }
      const app = args[0];
      const result = original.apply(this, args);
      if (result || !app) {
        return result;
      }
      const query = this?.m_filterSpec?.strSearchText;
      const row = current.searchIndex.get(Number(app?.appid) || 0);
      if (!searchMatches(row, app, query)) {
        return result;
      }
      const proxy = searchableApp(app, query);
      return proxy ? original.call(this, proxy, ...args.slice(1)) : result;
    });
    const scoredReady = patchMethod(records, owner, "MatchesScoredImpl", SCORED_FLAG, (original) => function independentMatchesScored(...args) {
      const current = window[RT];
      if (!current?.scheduled) {
        return original.apply(this, args);
      }
      const app = args[0];
      const result = original.apply(this, args);
      if (result > 0 || !app) {
        return result;
      }
      const query = this?.m_filterSpec?.strSearchText;
      const row = current.searchIndex.get(Number(app?.appid) || 0);
      if (!searchMatches(row, app, query)) {
        return result;
      }
      const proxy = searchableApp(app, query);
      return proxy ? original.call(this, proxy, ...args.slice(1)) : result;
    });
    if (!matchesReady || !scoredReady) {
      restorePatches(records);
      return false;
    }
    rt.searchOwner = owner;
    return true;
  }

  function hookSearchSetter(rt) {
    const owner = prototypeOwner(window.uiStore, "SetSearchText");
    if (!owner) {
      return false;
    }
    return patchMethod(records, owner, "SetSearchText", SET_SEARCH_FLAG, (original) => function independentSetSearchText(...args) {
      const result = original.apply(this, args);
      ensureSearchPatch(window[RT]);
      return result;
    });
  }

  function startSearch(rt, scope) {
    const attach = () => {
      hookSearchSetter(rt);
      ensureSearchPatch(rt);
    };
    if (window.uiStore) {
      attach();
      return null;
    }

    const scheduler = window.STScheduler;
    if (!scheduler) return null;
    const deadline = Date.now() + SEARCH_START_TIMEOUT_MS;
    let pending = true;
    let handle;
    const cancel = () => {
      if (!pending) return;
      pending = false;
      if (handle) handle.dispose();
      else scheduler.unregister(SEARCH_START_TASK);
    };
    // 等待只用于搜索挂接，批量编辑通道在此期间可以照常收取消息
    scheduler.register(SEARCH_START_TASK, () => {
      cancel();
      if (!rt.scheduled) return;
      if (window.uiStore) attach();
      else log.warn("independent-name-search-start-timeout", "等待 Steam 库搜索初始化超时");
    }, () => Boolean(window.uiStore) || Date.now() >= deadline, { intervalMs: 1000 });
    handle = scope?.schedulerTask?.("search-start", SEARCH_START_TASK);
    return cancel;
  }

  function refreshSearch() {
    const filter = window.uiStore?.m_currentAppFilter;
    if (!text(filter?.m_filterSpec?.strSearchText)) {
      return;
    }
    window.uiStore.UpdateGameListSelection();
  }

  function observeSearchIndex(rt) {
    if (!document.documentElement || typeof MutationObserver !== "function") {
      return false;
    }
    const observer = new MutationObserver(() => {
      if (!rt.scheduled) {
        return;
      }
      rt.searchIndex = readSearchIndex();
      ensureSearchPatch(rt);
      refreshSearch();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: [SEARCH_ATTRIBUTE],
    });
    rt.searchObserver = observer;
    return true;
  }

  function row(app, context) {
    const appid = Number(app?.appid);
    if (!Number.isFinite(appid) || appid <= 0) {
      return null;
    }
    const currentName=text(app.display_name);
    return {
      appid,
      official_name: text(app.__RickyStOriginalName) || currentName,
      current_name: currentName,
      app_type: app.app_type,
      metadata: window.SteamBuff.nameFilterMetadata.row(app, context),
    };
  }

  function post(ch, msg) {
    ch.postMessage({ script: ID, side: "backend", time: Date.now(), ...msg });
  }

  async function listPage(offset, rt, alive, requestId) {
    await window.SteamBuff.reg.loadScript(METADATA_LIB);
    if (!alive()) return null;
    if (Number(offset) === 0 || !rt.metadataContext) rt.metadataContext = window.SteamBuff.nameFilterMetadata.context();
    const context = rt.metadataContext;
    const list = window.SteamBuff?.ctx?.apps?.() || [];
    const start = Math.max(0, Number(offset) || 0);
    const end = Math.min(list.length, start + PAGE_MAX);
    const rows = [];
    let readError = null;
    try { await window.SteamBuff.reg.loadScript(SORT_NAME_LIB); }
    catch (error) { readError = error; log.error("native-sort-list-load-failed", "批量排序名称读取模块加载失败", { error }); }
    if (!alive()) return null;
    let failed = 0, firstReadError = null;
    for (let i = start; i < end; i += 1) {
      const item = row(list[i], context);
      if (item) {
        try {
          if (readError) throw readError;
          item.native_sort_name = window.SteamBuff.nativeSortName.read(item.appid);
        } catch (error) {
          item.native_sort_error = error.message;
          failed++;
          if (!firstReadError) {
            firstReadError = error;
            log.warn("native-sort-list-read-failed", "部分游戏的 Steam 排序名称未能读取", { error, appid: item.appid, pageCount: end - start });
          }
        }
        rows.push(item);
      }
      if ((i - start + 1) % SCAN_YIELD === 0) {
        await Promise.resolve();
      }
    }
    if (failed > 1 && !readError) log.warn("native-sort-list-read-summary", "本页 Steam 排序名称存在多项读取失败", { error: firstReadError, failed, count: rows.length });
    window.SteamBuff.nameFilterMetadata.reportFailure(context,log,requestId);
    return {
      rows,
      offset: end,
      done: end >= list.length,
      total: list.length,
      meta: { version: 1, options: window.SteamBuff.nameFilterMetadata.options(context), capabilities: context.ready },
    };
  }

  function start(api, _feature, _context, scope) {
    const old = window[RT];
    if (old?.started) {
      return { started: false, reason: "already-started", stop: old.stop };
    }
    if (typeof BroadcastChannel !== "function") {
      return { started: false, reason: "channel-unavailable" };
    }

    const rt = {
      started: true,
      scheduled: true,
      q: null, queueSeq: 0, lastDone: null,
      pendingSort: new Map(),
      searchIndex: readSearchIndex(),
      ch: new BroadcastChannel(CH),
      searchOwner: null,
      searchObserver: null,
      metadataContext: null,
    };

    // 只响应编辑器明确发来的单游戏命令；脚本加载后重新核对生命周期，不能为此启动旧名称模式。
    async function sortName(data) {
      const rid = data.rid;
      const appid = data.appid;
      const operationId = data.operationId || rid;
      try {
        await window.SteamBuff.reg.loadScript(SORT_NAME_LIB);
        if (!rt.scheduled || window[RT] !== rt) return;
        const name = await window.SteamBuff.nativeSortName.edit(data);
        if (data.type === "sort-save") {
          log.info("independent-name-sort-saved", "Steam 单游戏排序名称已保存并回读确认", { appid, operationId, requestId: rid, cleared: name === "" });
        }
        if (rt.scheduled && window[RT] === rt) {
          post(rt.ch, { type: `${data.type}-result`, rid, ok: true, appid, name });
        }
      } catch (error) {
        log.error("independent-name-sort-request-failed", "Steam 单游戏排序名称请求失败", { error, appid, operationId, requestId: rid, operation: data.type });
        if (rt.scheduled && window[RT] === rt) {
          const detail = error?.message || String(error);
          post(rt.ch, { type: `${data.type}-result`, rid, ok: false, appid, error: detail });
        }
      }
    }

    async function sortBatch(data, token) {
      try {
        await window.SteamBuff.reg.loadScript(SORT_NAME_LIB);
        await window.SteamBuff.reg.loadScript(BATCH_LIB);
        if (!rt.scheduled || window[RT] !== rt) return;
        if (token?.cancelled) {
          post(rt.ch, { type: "sort-batch-save-done", rid: data.rid, cancelled: true, items: [], stats: { processed: 0 } });
          return;
        }
        const service = rt.batchService ||= window.SteamBuff.nativeSortBatch.create({
          id: ID, raw: true, checked: true, alive: () => rt.scheduled && window[RT] === rt,
          post: message => post(rt.ch, { ...message, type: "sort-batch-" + message.type }),
        });
        if (data.type === "sort-batch-save") {
          if (!Array.isArray(data.items) || !data.items.length) throw new TypeError("批量排序名称列表无效");
          const seen = new Set();
          for (const item of data.items) {
            if (!Number.isSafeInteger(item.appid) || item.appid <= 0 || seen.has(item.appid) || typeof item.name !== "string" || typeof item.expected !== "string") throw new TypeError("批量排序名称数据格式错误");
            seen.add(item.appid);
          }
          const items = data.items.map(item => ({ appid: item.appid, name: item.name, expected: item.expected, mode: item.name === "" ? "clear" : "save" }));
          service.saveQueue(rt, data.rid, items, 0, data.operationId, token?.paused === true);
        } else if (data.type === "sort-batch-status") service.saveStatus(rt, data.rid, data);
        else if (rt.q?.rid === data.rid) service.command(rt, data.rid, data.type.slice("sort-batch-".length));
      } catch (error) {
        log.error("native-sort-batch-request-failed", "Steam 排序名称批量请求失败", { error, requestId: data.rid, operationId: data.operationId });
        const detail = error.message;
        const type = data.type === "sort-batch-save" ? "sort-batch-save-result" : data.type === "sort-batch-status" ? "sort-batch-save-status-result" : "sort-batch-cmd-result";
        post(rt.ch, { type, rid: data.rid, ok: false, error: detail });
      } finally { if (token && rt.pendingSort.get(data.rid) === token) rt.pendingSort.delete(data.rid); }
    }

    // 详情可能在注册返回前同步送达。每个窗口只订阅当前本体，首份有效详情后立即释放
    const dlcReads = new Map();
    function readDlc({ rid, appid }) {
      if (typeof rid !== "string" || !rid || dlcReads.has(rid)) return;
      let subscription;
      function release() {
        dlcReads.delete(rid);
        window.clearTimeout(timer);
        subscription?.unregister();
      }
      function fail(error) {
        release();
        log.error("independent-name-dlc-read", "读取库内 DLC 失败", { error, appid });
        post(rt.ch, { type: "dlc-read-result", rid, appid, ok: false, error: error.message });
      }
      function receive(details) {
        if (!dlcReads.has(rid) || details == null) return;
        const rows = [];
        const seen = new Set();
        try {
          if (details.unAppID !== appid || !Array.isArray(details.vecDLC)) throw new TypeError("Steam DLC 详情无效");
          for (const { unAppID: id, strName: name } of details.vecDLC) {
            if (!Number.isSafeInteger(id) || id <= 0 || id === appid || typeof name !== "string" || !name.trim()) {
              throw new TypeError("Steam DLC 编号或原名无效");
            }
            if (!seen.has(id)) rows.push({ appid: id, official: name });
            seen.add(id);
          }
        } catch (error) {
          fail(error);
          return;
        }
        release();
        post(rt.ch, { type: "dlc-read-result", rid, appid, ok: true, rows });
      }
      // UI 所在窗口被直接销毁时不会再发取消消息，按同一读取超时结束订阅
      const timer = window.setTimeout(release, 20000);
      dlcReads.set(rid, release);
      try {
        if (!Number.isSafeInteger(appid) || appid <= 0) throw new TypeError("本体 AppID 无效");
        const store = window.appDetailsStore;
        const details = store.GetAppDetails(appid);
        if (details != null) return receive(details);
        subscription = store.RegisterForAppData(appid, receive);
        if (!dlcReads.has(rid)) subscription.unregister();
      } catch (error) {
        fail(error);
      }
    }

    rt.onMessage = (event) => {
      const data = event?.data;
      if (data?.script !== ID || data.side !== "ui") {
        return;
      }
      if (["sort-batch-save", "sort-batch-status", "sort-batch-pause", "sort-batch-resume", "sort-batch-cancel"].includes(data.type)) {
        let token;
        if (data.type === "sort-batch-save") {
          if (rt.pendingSort.has(data.rid) || rt.q?.rid === data.rid) return;
          token = { cancelled: false, paused: false };
          rt.pendingSort.set(data.rid, token);
        } else {
          const pending = rt.pendingSort.get(data.rid);
          if (pending && data.type === "sort-batch-cancel") pending.cancelled = true;
          if (pending && data.type === "sort-batch-pause") pending.paused = true;
          if (pending && data.type === "sort-batch-resume") pending.paused = false;
          if (rt.q?.rid === data.rid) {
            if (data.type === "sort-batch-cancel") { rt.q.cancelled = true; rt.q.paused = false; }
            if (data.type === "sort-batch-pause") rt.q.paused = true;
            if (data.type === "sort-batch-resume") rt.q.paused = false;
          }
        }
        void sortBatch(data, token);
        return;
      }
      if (data.type === "dlc-read") return readDlc(data);
      if (data.type === "dlc-cancel") return dlcReads.get(data.rid)?.();
      if (data.type === "sort-read" || data.type === "sort-save") {
        void sortName(data);
        return;
      }
      if (data.type === "list") {
        listPage(data.offset, rt, () => rt.scheduled && window[RT] === rt, data.rid).then((page) => {
          if (!page || !rt.scheduled || window[RT] !== rt) return;
          post(rt.ch, { type: "list-result", rid: data.rid || "", ok: true, ...page });
        }).catch((error) => {
          if (!rt.scheduled || window[RT] !== rt) return;
          const detail = error?.message || String(error);
          log.error("independent-name-list-failed", "独立版名称库列表读取失败", { error });
          post(rt.ch, {
            type: "list-result",
            rid: data.rid || "",
            ok: false,
            error: detail,
          });
        });
      }
    };
    const channelListenerHandle = scope?.listener?.(
      "independent-name-channel",
      rt.ch,
      "message",
      rt.onMessage,
    ) || null;
    if (!channelListenerHandle) {
      rt.ch.addEventListener("message", rt.onMessage);
    }

    let cancelSearchStart;

    rt.stop = () => {
      for (const release of dlcReads.values()) release();
      if (rt.q) { rt.q.cancelled = true; rt.q.paused = false; }
      for (const pending of rt.pendingSort.values()) pending.cancelled = true;
      rt.pendingSort.clear();
      rt.scheduled = false;
      cancelSearchStart?.();
      rt.searchObserver?.disconnect?.();
      rt.searchObserver = null;
      rt.searchOwner = null;
      channelListenerHandle?.dispose?.();
      if (!channelListenerHandle) {
        rt.ch.removeEventListener("message", rt.onMessage);
      }
      rt.ch.close();
      if (window[RT] === rt) {
        delete window[RT];
      }
      restorePatches(records);
    };
    window[RT] = rt;
    try {
      cancelSearchStart = startSearch(rt, scope);
      observeSearchIndex(rt);
      // 热切换时主窗口可能已发出首次读取，接通后只通知尚在等待的读取方
      post(rt.ch, { type: "backend-ready" });
    } catch (error) {
      rt.stop();
      throw error;
    }
    return { started: true, stop: rt.stop };
  }

  window.SteamBuff.reg.addEntry(ID, "backend.js", start);
})();
