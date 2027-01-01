/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 大屏单游戏名称与成就翻译的操作会话
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";
  const model = STAchievementTranslations;
  const t = STI18n.t;
  const invalid = () => new TypeError(t("common.backgroundResponseInvalid"));
  const nativeName = "__steam_library_custom_name_Ricky";
  const independentName = "__steam_library_independent_name_Ricky";

  // 与桌面单项原生请求保持相同的等待边界。只接收当前游戏、操作和请求的回执，不重放写入
  async function exchange(channelName, payload, reply, signal) {
    signal.throwIfAborted();
    const channel = new BroadcastChannel(channelName);
    const rid = crypto.randomUUID();
    let timer, abort, completed = false;
    const dlc = channelName === independentName;
    try {
      return await new Promise((resolve, reject) => {
        abort = () => reject(signal.reason);
        signal.addEventListener("abort", abort, { once: true });
        timer = setTimeout(() => reject(new Error(t(dlc || channelName === nativeName
          ? "steam.libraryCustomName.backendTimeout" : "achievementManager.timeout"))), 20000);
        channel.onmessage = ({ data }) => {
          if (data?.rid !== rid || data.type !== reply) return;
          if (dlc || channelName === nativeName) {
            if (data.script !== payload.script || data.side !== "backend" || data.appid !== payload.appid) return;
            completed = true;
            if (dlc && data.ok === true) {
              if (!Array.isArray(data.rows) || data.rows.some(row => !Number.isSafeInteger(row?.appid) ||
                row.appid <= 0 || row.appid === payload.appid || typeof row.official !== "string" || !row.official.trim()))
                return reject(new TypeError(t("steam.dlcNames.invalid")));
              return resolve(data.rows);
            }
            if (!dlc && data.ok === true && typeof data.name === "string") return resolve(data.name);
          } else {
            if (data.appId !== payload.appId) return;
            if (data.success === true) return resolve(data);
          }
          reject(typeof data.error === "string" ? Object.assign(new Error(data.error), { reported: true }) : invalid());
        };
        channel.postMessage({ ...payload, rid });
      });
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      if (dlc && !completed) channel.postMessage({ ...payload, type: "dlc-cancel", rid });
      channel.close();
    }
  }

  function requireCurrent(ctx) {
    ctx.signal.throwIfAborted();
    if (!ctx.isCurrent()) throw new Error(t("steam.gamepad.contextChanged"));
  }

  async function names(ctx, signal, operationId) {
    if (!globalThis.SteamBuff?.libraryCustomNameMnemonic || ctx.independent && !SteamBuff.nameBatch) {
      await ctx.inject("gamepad-names", { independent: ctx.independent });
    }
    signal.throwIfAborted();
    requireCurrent(ctx);
    const { appid } = ctx;
    const api = SteamBuff.libraryCustomNameMnemonic;
    const official = await ctx.official(signal);
    signal.throwIfAborted();
    if (!official) throw new Error(t("steam.independentName.bulk.originalMissing"));
    const sort = { script: "library-custom-name", side: "ui", appid };
    if (!ctx.independent) {
      const expected = await exchange(nativeName, { ...sort, type: "sort-read" }, "sort-read-result", signal);
      return {
        official, current: api.sortFields(expected).custom_name,
        async save(name, operationId) {
          requireCurrent(ctx);
          const draft = api.sortDraft(expected);
          if (name) draft.setName(name, true);
          const value = name ? draft.value : api.clearName(expected);
          const result = await exchange(nativeName, { ...sort, type: "sort-save", name: value, expected, operationId },
            "sort-save-result", ctx.signal);
          if (result !== value) throw new Error(t("steam.nativeSortName.unverified"));
          return t("steam.gamepad.nameSaved");
        },
      };
    }

    const snapshot = await ctx.editorNameSnapshot({ operationId, requestId: operationId });
    signal.throwIfAborted();
    const owner = snapshot.userId;
    const base = nameBase(snapshot, appid);
    return {
      official, current: base.custom_name, readError: snapshot.readError,
      async save(name, operationId) {
        requireCurrent(ctx);
        const pair = name ? api.readings(name, {}, globalThis.pinyinPro) : null;
        // 原样保留别名和已锁读音。恢复原名按单游戏编辑规则同时清除读音和锁
        const item = { appid, steam_name: official, custom_name: name, aliases: base.aliases,
          mnemonic: name && (base.mnemonic_locked || !pair.mnemonic ? base.mnemonic : pair.mnemonic),
          pinyin: name && (base.pinyin_locked || !pair.pinyin ? base.pinyin : pair.pinyin),
          mnemonic_locked: !!name && base.mnemonic_locked, pinyin_locked: !!name && base.pinyin_locked };
        const device = owner.startsWith("V2:");
        for (const [key, label] of [["custom_name", "colCustom"], ["mnemonic", "colMnemonic"], ["pinyin", "colPinyin"]]) {
          if (item[key] === base[key]) continue;
          const error = SteamBuff.nameBatch.nameFieldError(item[key], t("steam.independentName." + label), STI18n.text, device);
          if (error) throw new TypeError(error);
        }
        if (device) item.baseRevision = String(snapshot.revision);
        const next = await ctx.saveIndependentName(item, { operationId, requestId: operationId }, owner, undefined, base);
        if (next.syncErrors[appid]) return t("steam.independentName.syncUploadPaused");
        return next.pending[appid] ? t("steam.gamepad.pending") : t("steam.independentName.saved");
      },
    };
  }

  function nameBase(snapshot, appid) {
    return snapshot.items[appid] ?? {
      custom_name: "", aliases: [], mnemonic: "", pinyin: "", mnemonic_locked: false, pinyin_locked: false,
    };
  }

  async function dlc(ctx, signal, operationId) {
    if (!globalThis.SteamBuff?.nameBatch) await ctx.inject("gamepad-names", { independent: true });
    signal.throwIfAborted();
    const snapshot = await ctx.editorNameSnapshot({ operationId, requestId: operationId });
    const owner = snapshot.userId;
    await ctx.checkDlcAccess(owner);
    if (!snapshot.dlc || snapshot.dlc.quota === null || snapshot.dlc.quota === 0 || snapshot.quota === 0)
      throw new Error(t("steam.dlcNames.disabled"));
    requireCurrent(ctx);
    const items = await exchange(independentName, { script: "library-independent-name", side: "ui",
      type: "dlc-read", appid: ctx.appid }, "dlc-read-result", signal);
    const drafts = new Map();
    const errors = new Map();
    const current = item => nameBase(snapshot, item.appid).custom_name;
    return {
      items, drafts, errors, current, usage: snapshot.dlc, readError: snapshot.readError,
      async generate(provider, selected, cancel, id, progress) {
        await ctx.checkDlcAccess(owner);
        // 使用名称服务已有的批量规格。首次选定的翻译语言用于后续批次，完成一批即保留草稿
        const size = provider === "reference" ? 100 : provider === "microsoft" ? 50 : 1;
        let to;
        for (let i = 0; i < selected.length; i += size) {
          cancel.throwIfAborted();
          requireCurrent(ctx);
          const batch = selected.slice(i, i + size);
          const result = await ctx.dlcCandidates(provider, batch, id, cancel, to);
          cancel.throwIfAborted();
          requireCurrent(ctx);
          to = result.to;
          batch.forEach((item, index) => {
            const name = result.names[index].trim();
            const error = name ? SteamBuff.nameBatch.nameFieldError(name, t("steam.dlcNames.name"), STI18n.text, true)
              : t("steam.dlcNames.missing");
            if (error) return errors.set(item.appid, error);
            errors.delete(item.appid);
            if (current(item) === name) drafts.delete(item.appid);
            else drafts.set(item.appid, name);
          });
          progress(i + batch.length, selected.length);
        }
        return true;
      },
      async save(id) {
        await ctx.checkDlcAccess(owner);
        requireCurrent(ctx);
        const changes = items.filter(item => drafts.has(item.appid)).map(({ appid, official }) => {
          const base = { ...nameBase(snapshot, appid), baseRevision: String(snapshot.revision) };
          return { ...base, base, appid, steam_name: official, custom_name: drafts.get(appid),
            category: "dlc", parent_appid: ctx.appid };
        });
        const saved = await ctx.saveIndependentNames(changes, { operationId: id, requestId: id }, owner);
        if (saved.userId !== owner || !saved.dlc) throw invalid();
        const pending = changes.filter(item => saved.pending[item.appid]);
        const blocked = pending.filter(({ appid }) => saved.syncErrors[appid] && !saved.syncErrors[appid].waitingCatalog);
        const lines = [t("steam.dlcNames.saved") + " " + (changes.length - pending.length)];
        if (pending.length > blocked.length) lines.push(t("steam.dlcNames.pending") + " " + (pending.length - blocked.length));
        for (const item of blocked) lines.push(item.steam_name + " · " + saved.syncErrors[item.appid].message);
        return lines.join("\n");
      },
    };
  }

  async function achievements(ctx, signal, operationId) {
    const appId = ctx.appid;
    let gamepadScope;
    const native = (type, id, cancel) => exchange(model.CHANNEL,
      { type, appId, operationId: id, surface: ctx.readOnly ? "gamepad-display" : "gamepad-library" }, type === "load" ? "loaded" : "checked", cancel);
    async function request(action, id, fields, cancel) {
      requireCurrent(ctx);
      const response = await STMessageBus.send({ type: model.MESSAGE, action, appId, operationId: id, surface: "gamepad-library", gamepadScope,
        requestId: crypto.randomUUID(), ...fields }, { timeoutMs: 90000, logFailures: false, signal: cancel });
      if (response.success !== true) throw Object.assign(new Error(response.error), { reported: response.reported });
      return response.data;
    }
    requireCurrent(ctx);
    const source = await native("load", operationId, signal);
    signal.throwIfAborted();
    if (!Array.isArray(source.items) || typeof source.gameName !== "string") throw invalid();
    const items = source.items;
    const data = await request("load", operationId, {});
    signal.throwIfAborted();
    if (typeof data.gamepadScope !== "string" || !data.gamepadScope) throw invalid();
    gamepadScope = data.gamepadScope;
    const records = new Map(model.records(data.records, appId, data.language).map(row => [row.id, row]));
    const drafts = new Map();
    const conflicts = new Set();
    const saved = item => model.current(records.get(item.id), item);
    const languageFields = () => session.language === data.language ? { language: data.language }
      : { language: session.language, gamepadLanguage: session.language };
    const session = {
      items, records, drafts, conflicts, saved, language: data.language, provider: data.aiReadyByKind.achievement ? "ai" : "microsoft",
      aiError: data.aiErrors.achievement, gameName: source.gameName,
      async latest(item, id, cancel) {
        await native("check", id, cancel);
        const result = await request("lookup", id, { items: [model.source(item)] });
        const rows = model.records(result.records, appId, result.language);
        if (rows.length !== 1 || rows[0].id !== item.id) throw invalid();
        return rows[0];
      },
      async translate(selected, id, cancel, progress) {
        const microsoft = session.provider === "microsoft";
        let done = 0;
        for (const batch of model.batches(selected)) {
          await native("check", id, cancel);
          const result = await request("translate", id, { ...languageFields(),
            gameName: source.gameName, items: batch.map(model.source), ...(microsoft && { provider: "microsoft" }) }, cancel);
          await native("check", id, cancel);
          requireCurrent(ctx);
          cancel.throwIfAborted();
          // 先核对整批再换入草稿。取消或失败保留之前完成的批次
          if (result.items.length !== batch.length || result.items.some((row, i) => row.id !== batch[i].id)) throw invalid();
          for (const row of result.items) drafts.set(row.id, { ...row, origin: "ai",
            expectedRevision: records.get(row.id)?.revision ?? 0, ...(microsoft && { provider: "microsoft" }) });
          done += batch.length;
          progress(done, selected.length);
        }
      },
      async save(id, progress) {
        const total = drafts.size;
        let done = 0;
        try {
          for (const batch of model.batches([...drafts.values()])) {
            await native("check", id, ctx.signal);
            const result = await request("save", id, { ...languageFields(),
              entries: model.saveEntries(batch) });
            const rows = model.records(result.saved, appId, session.language);
            const ids = new Set(batch.map(item => item.id));
            if (rows.some(row => !ids.delete(row.id)) || result.conflicts.some(key => !ids.delete(key)) || ids.size) throw invalid();
            for (const record of rows) {
              records.set(record.id, record);
              drafts.delete(record.id);
            }
            done += rows.length;
            for (const key of result.conflicts) conflicts.add(key);
            progress(done, total);
          }
          if (conflicts.size) throw new Error(t("achievementManager.conflict", { count: done, conflicts: conflicts.size }));
        } finally {
          // 后续批次失败时也要通知其他窗口刷新已经提交的记录
          if (done) {
            const updates = new BroadcastChannel(model.DISPLAY_CHANNEL);
            updates.postMessage({ type: "changed", appId });
            updates.close();
          }
        }
      },
    };
    return session;
  }

  /** 每个弹窗独立持有原值、版本、候选和草稿。关闭后信号失效，错误交由当前操作入口展示 */
  globalThis.STGamepadData = Object.freeze({ names, achievements, dlc });
})();
