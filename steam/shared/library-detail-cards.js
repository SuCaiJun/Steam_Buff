/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : 库详情右栏卡片的局部挂载生命周期
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";
  const api = window.SteamBuff = window.SteamBuff || {};
  const VERSION = "steam-buff-library-detail-cards-v2";
  if (api.libraryDetailCards?.version === VERSION) return;
  const TASK = "library-detail-cards";
  const BETA_COLUMN = "LcjeGTqjtIs-";
  const STABLE_CLASSES = Object.freeze({
    card: "vzLedtsu3TtTlKLEKzIhH",
    section: "_2r4TK4BAuU-J4FuF_O7v_5",
    heading: "_3A_c3YHYd4YIjA8Y-olnPl _1Q2q_tQ9_Eq8YdEHNAHS3F _3jY6xWI4URhFyYsanh9VKL",
    panel: "_31ptFGGMZrSQc5BCX1e5lm _2G5B7o_YoI__u11--EFjal _3KfxIwlXEvum7FCD_AM2_t",
  });
  const BETA_CLASSES = Object.freeze({
    card: "r-tPXWVPjIQ-",
    section: "pPDrGEY0Zu4-",
    heading: "xtBr-L5Owus- dAbleiHmMlo- OhK0egJc6q0-",
    panel: "EbDIB4Z1fD4- UYn9R04LdYY- zWuReAvfrRg-",
  });
  const entries = new Map();
  let appId = 0, routeSubscription = null;
  function currentAppId() {
    return Number(String(api.ctx.route()).match(/^\/library\/app\/(\d+)$/)?.[1]) || 0;
  }
  function target() {
    return document.querySelector(`div._2aor4XVOYzN1PBSREk0UbO, div.${BETA_COLUMN}`);
  }
  // 从已挂载的右栏选择同一版原生卡片样式，供相关链接与玩家统计共同使用。
  function classesFor(column) {
    return column.classList.contains(BETA_COLUMN) ? BETA_CLASSES : STABLE_CLASSES;
  }
  function reconcile() {
    const next = currentAppId();
    if (next !== appId) {
      for (const entry of entries.values()) { entry.stop(); entry.host = null; }
      appId = next;
    }
    if (!appId || document.hidden) return;
    const column = target();
    if (!column) return;
    for (const entry of entries.values()) {
      if (entry.host?.isConnected && entry.host.parentElement === column) continue;
      entry.host = entry.start(appId, column);
    }
  }
  // 路由通知可能早于右栏 DOM；只在可见详情页有卡片缺失时补挂载。
  function needsMount() {
    if (!appId || document.hidden || !entries.size) return false;
    for (const entry of entries.values()) if (!entry.host?.isConnected) return true;
    return false;
  }
  function register(id, controller) {
    if (entries.has(id)) throw new Error(`库详情卡片重复注册：${id}`);
    const entry = { start: controller.start, stop: controller.stop, host: null };
    entries.set(id, entry);
    if (entries.size === 1) {
      routeSubscription = api.contextRouter.subscribe(reconcile);
      document.addEventListener("visibilitychange", reconcile);
      window.STScheduler.register(TASK, reconcile, needsMount, { intervalMs: 1000 });
    }
    reconcile();
    let disposed = false;
    return Object.freeze({ dispose() {
      if (disposed) return;
      disposed = true;
      entries.delete(id);
      entry.stop();
      if (entries.size) return;
      routeSubscription.dispose();
      routeSubscription = null;
      document.removeEventListener("visibilitychange", reconcile);
      window.STScheduler.unregister(TASK);
      appId = 0;
    } });
  }
  api.libraryDetailCards = Object.freeze({ version: VERSION, currentAppId, target, register, classesFor });
})();
