/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 大屏原生成就列表和游戏活动卡片的可见译文
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";
  const model = STAchievementTranslations;
  const LIST = "div.zzZHPq5ySQ8-";
  const selectors = [LIST + " div.mO--At6y9Bk- [data-tableindex]", ".Gx7eqwMln4w-", "._7mJocCW7zqE-"];

  /** 只订阅可见行。原生列表复用行时重验来源，隐藏、同名同说明及已失效的译文保留 Steam 原文 */
  function mount(inject, gameId, report) {
    const games = new Map(), rows = new Map();
    const updates = new BroadcastChannel(model.DISPLAY_CHANNEL);
    function restore(row) {
      row.changes.disconnect();
      for (const [node, original, value] of row.bindings) {
        if (node.textContent === value) node.textContent = original;
      }
      row.bindings = [];
    }
    function paint(row) {
      restore(row);
      const { el, panel, game } = row;
      if (!el.isConnected || gameId(panel || el) !== game.appid) return;
      const title = el.querySelector(panel ? "h1.CYJ1C2fZ7fQ-" : ".wbX1SNFc-dk-");
      const description = el.querySelector(panel ? "span.oDEFTUumdv8-" : ".ZwALGlXkFIw-");
      if (title && description && !title.childElementCount && !description.childElementCount) {
        const key = model.sourceKey({ title: title.textContent, description: description.textContent });
        const record = game.records.get(key);
        if (record) {
          for (const [node, value] of [[title, record.translatedTitle], [description, record.translatedDescription]]) {
            row.bindings.push([node, node.textContent, value]);
            node.textContent = value;
          }
        }
      }
      row.changes.observe(el, { childList: true, subtree: true, characterData: true });
    }
    async function load(game) {
      game.task?.abort();
      game.task = new AbortController();
      const { signal } = game.task;
      const isCurrent = () => !signal.aborted && games.get(game.appid) === game;
      try {
        if (!globalThis.STGamepadData) await inject("gamepad-editor");
        if (!isCurrent()) return;
        const book = await STGamepadData.achievements({ appid: game.appid, signal, isCurrent, readOnly: true }, signal, crypto.randomUUID());
        if (!isCurrent()) return;
        const records = new Map();
        for (const item of book.items) {
          const key = model.sourceKey(item);
          records.set(key, !records.has(key) && !item.hidden && book.saved(item) ? book.records.get(item.id) : null);
        }
        game.records = records;
        for (const row of game.rows) paint(row);
      } catch (error) {
        if (isCurrent()) report(STI18n.t("steam.gamepad.editorFailed"), error);
      }
    }
    updates.onmessage = ({ data }) => {
      if (data?.type !== "changed") return;
      const game = games.get(data.appId);
      if (!game) return;
      game.records.clear();
      for (const row of game.rows) restore(row);
      void load(game);
    };
    function leave(el) {
      const row = rows.get(el);
      if (!row) return;
      restore(row);
      rows.delete(el);
      const { game } = row;
      game.rows.delete(row);
      if (!game.rows.size) {
        game.task.abort();
        games.delete(game.appid);
      }
    }
    function enter(el) {
      const panel = el.closest(LIST);
      const appid = gameId(panel || el);
      if (rows.has(el)) leave(el);
      if (!appid) return;
      let game = games.get(appid);
      if (!game) {
        game = { appid, records: new Map(), rows: new Set() };
        games.set(appid, game);
        void load(game);
      }
      const row = { el, panel, game, bindings: [], changes: new MutationObserver(() => {
        if (el.isConnected && gameId(panel || el) !== appid) enter(el);
        else paint(row);
      }) };
      rows.set(el, row);
      game.rows.add(row);
      paint(row);
    }
    return { enter, leave, dispose() {
      for (const el of rows.keys()) leave(el);
      updates.close();
    } };
  }
  globalThis.STGamepadAchievements = Object.freeze({ mount, selectors });
})();
