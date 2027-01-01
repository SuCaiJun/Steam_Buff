/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 商店和客服 DLC 列表的按页名称读取与还原
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const names = root.STAppTitleNames;

  /**
   * 每个页面实例绑定一个账号与来源组合。rows 由页面根据真实商品链接提供，
   * 同一 AppID 可以出现多次。实例销毁后不再发后续批次或改动原页面
   */
  function create({ domain, getDevice, sources, container, current }) {
    const log = root.STLoggerFactory.createLogger(domain, "dlc-title-names");
    const results = new Map();
    const decorated = new Map();
    let rows = [];
    let loading = false;
    let disposed = false;
    let retry;
    let style;

    function active() {
      return !disposed && container.isConnected && current();
    }

    function restore(title) {
      const { tooltip } = decorated.get(title);
      if (tooltip && title.title === tooltip) title.removeAttribute("title");
      title.removeAttribute("data-st-dlc-name");
      decorated.delete(title);
    }

    function paint() {
      for (const { appid, title, original } of rows) {
        const item = results.get(appid);
        if (!names.shouldShowName(item, original) || !container.contains(title)) continue;
        const value = `[${item.name}]`;
        if (title.dataset.stDlcName === value) continue;
        // 与商店原生文字分离，免费领取读取 textContent 时不会读到个人名
        if (!style) {
          style = document.createElement("style");
          style.textContent = `
            [data-st-dlc-name]::after {
              content: attr(data-st-dlc-name); margin-inline: .45em .65em;
              color: var(--st-color-text-secondary); font-weight: normal;
              overflow-wrap: anywhere; text-wrap: pretty;
            }
            .game_area_dlc_name[data-st-dlc-name]:has(.es_dlc_label)::after {
              flex-shrink: 0; max-inline-size: 45%;
            }`;
          document.head.append(style);
        }
        const tooltip = title.hasAttribute("title") ? null : `${original} ${value}`;
        decorated.set(title, { appid, original, tooltip });
        if (tooltip) title.title = tooltip;
        title.dataset.stDlcName = value;
      }
    }

    function missing() {
      return [...new Set(rows.map(row => row.appid).filter(id => !results.has(id)))];
    }

    async function query(device, appids) {
      const result = await root.STBuff.invoke(device, "names/store", { sources, body: { appids } });
      if (!active()) return;
      for (const row of result.list) results.set(row.appid, names.decorateName(row));
    }

    // 完整目录和轮播共用当前游戏的身份、来源与译名结果。目录关闭后停止后续分批
    async function page(appids, visible) {
      const ids = appids.filter(id => !results.has(id));
      if (ids.length && active()) {
        const device = await getDevice();
        while (ids.length && active() && visible()) await query(device, ids.splice(0, root.STBuff.limits.appids));
      }
      const translated = new Map();
      if (active() && visible()) for (const id of appids) {
        const value = results.get(id);
        if (names.shouldShowName(value, "")) translated.set(id, value.name);
      }
      return translated;
    }

    async function load() {
      if (loading || retry || !active() || !missing().length) return;
      loading = true;
      try {
        const device = await getDevice();
        // 分批之间重新取当前页面缺项，翻页新增的行继续处理，已移除的行不再排队
        while (active() && !document.hidden) {
          const appids = missing().slice(0, root.STBuff.limits.appids);
          if (!appids.length) break;
          await query(device, appids);
          if (!active()) return;
          if (!document.hidden) paint();
        }
      } catch (error) {
        if (!active()) return;
        if (error.code === "owner-changed") {
          stop();
          return;
        }
        log.warn("dlc-names-load-failed", "DLC 名称读取失败", { error });
        retry = document.createElement("button");
        retry.type = "button";
        retry.className = "st-title-custom-name-btn";
        retry.textContent = "DLC · " + root.STI18n.text("store.titleCustomName.readRetry", "名称读取失败，重试");
        retry.title = error.message;
        retry.onclick = () => {
          retry.remove();
          retry = null;
          void load();
        };
        container.before(retry);
      } finally {
        loading = false;
      }
    }

    function resume() {
      if (document.hidden || !active()) return;
      paint();
      void load();
    }

    function update(next) {
      if (!active()) return;
      const keep = new Map(next.map(row => [row.title, row]));
      for (const [title, previous] of decorated) {
        const match = keep.get(title);
        if (!match || match.appid !== previous.appid || match.original !== previous.original) restore(title);
      }
      rows = next;
      resume();
    }

    function stop() {
      disposed = true;
      for (const title of decorated.keys()) restore(title);
      style?.remove();
      retry?.remove();
      results.clear();
      rows = [];
    }

    return { update, resume, stop, page };
  }

  root.STDlcTitleNames = Object.freeze({ create });
})(globalThis);
