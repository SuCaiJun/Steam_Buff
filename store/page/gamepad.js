/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 大屏商店的 Steam 原生导航与商品标识
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

globalThis.STStartStoreNavigation = function startStoreNavigation(action) {
  "use strict";
  const html = document.documentElement;
  if (!html.classList.contains("GamepadMode") || !STClientEnvironment.isSteamClientPage() || html.hasAttribute("data-st-store-nav")) return;
  html.dataset.stStoreNav = "";
  const events = new AbortController();
  const on = (type, fn) => document.addEventListener(type, fn, { capture: true, signal: events.signal });
  const menu = "st-store-pad-menu";
  const label = "Steam Buff";
  let binding, dialog, form;
  // 商店每个轮播都有自己的树。只跟随焦点所在分区，不注册全局手柄轮询
  function release() {
    binding?.remove();
    binding = null;
    delete html.dataset.stStoreShortcut;
  }
  function available(tree, node) {
    const actions = node.GetActiveActionDescriptions();
    // 方块在视频上用于静音。只有 Steam 未声明、也没有其他处理器的按键可用
    return [3, 5].find(key => (!(key in actions) || (binding?.key === key && binding.tree === tree && actions[key] === label))
      && !tree.m_rgGlobalButtonHandlers.some(item => item.button === key && item.fnCallback !== activate));
  }
  function activate(event) {
    if (document.hidden || dialog || form || !binding || event.defaultPrevented || event.detail.is_repeat) return false;
    const { tree, owner, key } = binding;
    const node = tree.GetLastFocusedNode();
    if (!tree.BIsActive() || !node || node.Element !== event.target || available(tree, node) !== key) return false;
    return open(owner, node);
  }
  function open(owner, node) {
    const layer = document.getElementById(menu);
    if (!layer || !layer.hidden) return false;
    dialog = STGamepadNavigation.openNavigation(owner, layer, node, action);
    layer.dispatchEvent(new Event(action));
    // 设置浮栏尚未挂载且当前页没有可用操作时，不保留空的模态树
    if (layer.hidden) {
      dialog.dispose();
      dialog = null;
      return false;
    }
    return true;
  }
  // 只在有可见匹配的搜索框接收向下操作，输入、提交和返回仍由 Steam 处理
  on("st-store-suggestions", event => {
    const input = event.target;
    if (dialog || form || document.hidden || !input.matches("input:focus[data-st-pad-matches]")) return;
    let owner = input;
    while (owner && !owner.__nav_tree) owner = owner.parentElement;
    const tree = owner?.__nav_tree;
    const node = tree?.GetLastFocusedNode();
    if (node?.Element === input && tree.BIsActive() && open(owner, node)) event.preventDefault();
  });
  function sync(el) {
    if (dialog || form || events.signal.aborted) return;
    if (document.hidden || !el?.isConnected || !html.classList.contains("GamepadMode") ||
        el.closest("input,textarea,select,[contenteditable=true],.FullModalOverlay,[role=dialog]")) return release();
    let owner = el;
    while (owner && !owner.__nav_tree) owner = owner.parentElement;
    const tree = owner?.__nav_tree;
    const node = tree?.GetLastFocusedNode();
    if (!node || node.Element !== el) return release();
    const key = available(tree, node);
    if (binding?.tree === tree && binding.key === key) return;
    release();
    if (!key) return;
    binding = { tree, owner, key, remove: tree.RegisterGlobalButtonHandler(key, activate, label) };
    html.dataset.stStoreShortcut = String(key);
  }
  on("vgp_onfocus", event => queueMicrotask(() => sync(event.target)));
  on("visibilitychange", () => sync(document.activeElement));
  on("st-store-ready", () => sync(document.activeElement));
  on("st-store-render", event => {
    if (event.target.id === menu) dialog?.sync();
  });
  on("st-store-close", event => {
    if (event.target.id !== menu) return;
    dialog?.dispose();
    dialog = null;
    queueMicrotask(() => sync(document.activeElement));
  });
  // 编辑框和价格窗口仍由各自模块负责读写。使用原生模态子树隔离背景，只向当前窗口交付手柄动作
  on("st-store-form", event => {
    const target = event.composedPath()[0];
    if (!binding || !target.matches("dialog[open][data-st-pad-form]")) return;
    const { owner } = binding;
    // 价格监控确认框是第二层模态，返回时先恢复正在编辑的窗口
    const parent = form;
    const tree = parent ? parent.nav : binding.tree;
    const origin = parent ? parent.origin : tree.GetLastFocusedNode();
    const nav = tree.Controller.NewGamepadNavigationTree(tree.WindowContext, "steam-buff-form", tree, { modal: true });
    const root = nav.RegisterNavigationItem(nav.Root, target);
    const node = nav.CreateNode(nav.Root, null);
    node.SetProperties({ focusable: true, noFocusRing: true, navKey: "store-form",
      actionDescriptionMap: { 1: target.dataset.ok, 2: target.dataset.back } });
    const remove = nav.RegisterNavigationItem(node, target.querySelector(":scope > :not(style)"));
    nav.SetIsEnabled(true);
    const unregister = tree.Controller.RegisterGamepadNavigationTree(nav, window);
    const controls = new AbortController();
    function forward(input) {
      if (form?.nav !== nav || !nav.BIsActive() || !node.BHasFocus() || !target.open ||
          input.target !== node.Element || document.hidden || input.defaultPrevented) return;
      const key = input.type === "vgp_onok" ? 1 : input.type === "vgp_oncancel" ? 2 : input.detail.button;
      if (input.type === "vgp_onbuttondown" && !(key >= 9 && key <= 12)) return;
      input.preventDefault();
      input.stopPropagation();
      if (key <= 2 && input.detail.is_repeat) return;
      target.dispatchEvent(new CustomEvent(action, { detail: key }));
    }
    for (const type of ["vgp_onok", "vgp_oncancel", "vgp_onbuttondown"])
      target.addEventListener(type, forward, { capture: true, signal: controls.signal });
    target.addEventListener("close", () => {
      controls.abort();
      remove();
      unregister();
      root();
      if (form?.nav !== nav) return;
      // 权益变化可能先卸载外层价格窗口，不重新激活已注销的树
      form = parent;
      while (form && !form.target.open) form = form.parent;
      if (form) {
        form.nav.Activate();
        form.node.BTakeFocus(2);
      }
      else if (owner.isConnected && origin?.Element.isConnected && !document.hidden) {
        binding.tree.Activate();
        origin.BTakeFocus(2);
      }
    }, { once: true });
    form = { nav, target, node, parent, origin };
    nav.Activate();
    node.BTakeFocus(2);
  });
  // Steam 当前购买卡的第六层是统一价格组件，DLC 卡的第八层持有行数据
  // 仅导出 item 的数值身份，试玩、免费和测试卡不参与
  on("st-store-product", ({ target }) => {
    const dlc = target.matches(".B7-J1q1-GxM- > a.ufo-chn6zRk-");
    if (!dlc && !target.matches(".R9ByU6YMiD4- .FneGtSBNXCI-")) return;
    let fiber = target[Object.keys(target).find(key => key.startsWith("__reactFiber$"))];
    const depth = dlc ? 8 : 6;
    for (let i = 0; i < depth && fiber; i++) fiber = fiber.return;
    if (dlc) {
      const row = fiber?.memoizedProps.row;
      if (row && target.pathname.startsWith("/app/" + row.appid + "/") &&
          Number.isSafeInteger(row.packageid) && row.packageid > 0) target.dataset.stProduct = "sub:" + row.packageid;
      return;
    }
    const option = fiber?.memoizedProps.option;
    if (!option || option.type !== "item") return;
    const { packageid, bundleid } = option.data;
    if (Number.isSafeInteger(packageid) && packageid > 0) target.dataset.stProduct = "sub:" + packageid;
    else if (Number.isSafeInteger(bundleid) && bundleid > 0) target.dataset.stProduct = "bundle:" + bundleid;
  });
  // 已拥有状态只返回指定 DLC 的布尔标记，不跨域传递账号与整份所有权表
  on("st-store-owned", event => {
    const store = window.GDynamicStore;
    if (event.target.id !== menu || !store?.m_bLoadComplete || !store.s_rgOwnedApps) return;
    for (const id of event.detail) if (store.s_rgOwnedApps[id]) event.target.dispatchEvent(new CustomEvent("st-store-owned-item", { detail: id }));
    event.preventDefault();
  });
  window.addEventListener("pagehide", event => {
    if (event.persisted) return;
    events.abort();
    dialog?.dispose();
    release();
    delete html.dataset.stStoreNav;
  }, { signal: events.signal });
};
