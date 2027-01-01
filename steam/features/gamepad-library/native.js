/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 大屏原生游戏标识、焦点树与虚拟键盘
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";
  if (globalThis.STGamepadNavigation) return;
  const ROOT = "GamepadUI_Full_Root";
  const BUTTON = ".st-pad-entry";
  const LAYER = ".st-pad-dialog";
  const APPLICATION = 2;
  const props = el => el[Object.keys(el).find(key => key.startsWith("__reactProps$"))];

  // 只读取当前窗口键盘 Provider，输入目标的有效期跟随当前输入框
  function keyboardFor(root, input) {
    let fiber = root[Object.keys(root).find(key => key.startsWith("__reactFiber$"))];
    while (fiber && !fiber.memoizedProps?.factory?.CreateVirtualKeyboardRef) fiber = fiber.return;
    if (!fiber) throw new Error("Steam 虚拟键盘未就绪");
    return fiber.memoizedProps.factory.CreateVirtualKeyboardRef({
      BIsElementValidForInput: () => input.isConnected && document.activeElement === input,
    });
  }

  // 原生导航树跳过纯布局节点。每层只沿包含目标元素的分支下降
  function toolbarNode(tree, bar) {
    let node = tree.Root;
    while (node && node.Element !== bar) {
      node = node.GetChildren()[0].find(child => child.Element?.contains(bar));
    }
    if (!node) throw new Error("Steam 游戏操作栏未就绪");
    return node;
  }

  function identify(el) {
    if (el.matches("div.zzZHPq5ySQ8-, .Gx7eqwMln4w-, ._7mJocCW7zqE-")) {
      const panel = el.matches("div.zzZHPq5ySQ8-");
      // 原生大屏成就页由 asPanel 组件持有 appid，活动和详情卡由 achievement 组件持有
      const fiber = el[Object.keys(el).find(key => key.startsWith("__reactFiber$"))];
      for (let current = fiber, depth = 0; current && depth < 8; current = current.return, depth++) {
        const owner = current.memoizedProps;
        if (!owner || !Object.hasOwn(owner, "appid")) continue;
        if (panel ? owner.asPanel === true : !!owner.achievement) {
          if (current.alternate && current.alternate.memoizedProps.appid !== owner.appid) return null;
          return owner.appid;
        }
      }
      return null;
    }
    if (el.matches(".XsaXvMN2zqk-")) {
      return props(el).children[1].props.overview.appid;
    }
    if (el.matches(".EDmN9MUMVkg-")) {
      // 搜索混排好友、标签和游戏。库游戏持有 app，商店游戏持有 appid，分类图使用另一种图片组件
      const image = el.querySelector(".QNxOM2pwDjk- > div > .w2q7Bd4cs-o-:not(.jlmH9AdM3-w-)");
      if (!image) return null;
      const source = props(image.parentElement).children[0].props;
      return source.app ? source.app.appid : source.appid;
    }
    // 首页横图和库竖图共用同一个原生 LibraryItemBox
    return props(el.parentElement).children[0].props.children[0].props.children.props.children[0].props.app.appid;
  }

  function stopEvent(event) {
    event.preventDefault();
    event.stopPropagation();
  }

  function openNavigation(root, layer, origin, storeAction) {
    const owner = root.__nav_tree;
    const id = storeAction ? "steam-buff-store" : "steam-buff-library";
    const tree = owner.Controller.NewGamepadNavigationTree(owner.WindowContext, id, owner, { modal: true });
    const removeRoot = tree.RegisterNavigationItem(tree.Root, layer);
    const events = new AbortController();
    const listen = (type, fn) => layer.addEventListener(type, fn, { signal: events.signal });
    const controls = new Map();
    let keyboard, unregister;
    function reset() {
      if (keyboard?.BIsActive()) keyboard.HideVirtualKeyboard();
      keyboard = null;
      for (const { remove } of controls.values()) remove();
      controls.clear();
    }
    function sync() {
      reset();
      for (const el of layer.querySelectorAll("button:enabled,input:enabled,[aria-busy=true]")) {
        const node = tree.CreateNode(tree.Root, null);
        const actions = {};
        if (el.dataset.ok) actions[1] = el.dataset.ok;
        if (layer.dataset.back) actions[2] = layer.dataset.back;
        if (el.dataset.secondary) actions[3] = el.dataset.secondary;
        if (layer.dataset.save) actions[4] = layer.dataset.save;
        if (layer.dataset.prev) actions[5] = layer.dataset.prev;
        if (layer.dataset.next) actions[6] = layer.dataset.next;
        node.SetProperties({ focusable: true, navKey: el.dataset.key, noFocusRing: true, actionDescriptionMap: actions });
        controls.set(el, { node, remove: tree.RegisterNavigationItem(node, el) });
        if (el.tagName === "INPUT") keyboard = keyboardFor(root, el);
      }
      if (!unregister) {
        tree.SetIsEnabled(true);
        unregister = owner.Controller.RegisterGamepadNavigationTree(tree, window);
        tree.Activate();
      }
      const focus = layer.querySelector("[data-initial]");
      controls.get(focus).node.BTakeFocus(APPLICATION);
      if (focus.tagName === "INPUT") keyboard.ShowVirtualKeyboard();
    }
    listen("vgp_onok", event => {
      if (!controls.has(event.target)) return;
      stopEvent(event);
      if (event.detail.is_repeat || !event.target.dataset.ok) return;
      if (event.target.tagName === "INPUT") keyboard.ShowVirtualKeyboard();
      else if (storeAction) {
        if (tree.BIsActive() && controls.get(event.target).node.BHasFocus()) event.target.dispatchEvent(new Event(storeAction));
      }
      else event.target.click();
    });
    listen("vgp_oncancel", event => {
      stopEvent(event);
      if (!event.detail.is_repeat) layer.dispatchEvent(new Event("st-pad-back"));
    });
    // 方向交给原生树，左右选择器和快捷键由弹窗按当前可用操作消费
    function forward(event) {
      const button = event.detail.button;
      const target = event.target;
      if (!(button === 3 && target.dataset.secondary || button === 4 && layer.dataset.save ||
        button === 5 && layer.dataset.prev || button === 6 && layer.dataset.next ||
        (button === 11 || button === 12) && target.dataset.step)) return;
      stopEvent(event);
      if (!event.detail.is_repeat) target.dispatchEvent(new CustomEvent("st-pad-action", { bubbles: true, detail: button }));
    }
    listen("vgp_onbuttondown", forward);
    listen("focusout", event => {
      if (event.target.tagName === "INPUT" && keyboard?.BIsActive()) keyboard.DelayHideVirtualKeyboard();
    });
    return { sync, dispose() {
      events.abort();
      reset();
      unregister?.();
      removeRoot();
      if (origin?.Element?.isConnected) {
        owner.Activate();
        origin.BTakeFocus(APPLICATION);
      }
    } };
  }

  let instance;
  /** 由内容脚本的页面准入调用。仅大屏主树就绪时绑定，销毁时释放所有原生导航注册 */
  function start() {
    const root = document.getElementById(ROOT);
    if (!root?.__nav_tree || !root.hasAttribute("data-st-pad-host")) return false;
    if (instance) return true;
    const events = new AbortController();
    const buttons = new Map();
    let dialog;
    const on = (name, callback) => root.addEventListener(name, event => {
      try { callback(event.target); }
      catch (error) {
        event.preventDefault();
        root.dispatchEvent(new CustomEvent("st-pad-native-error", { detail: error.message }));
        throw error;
      }
    }, { signal: events.signal });
    on("st-pad-identify", el => {
      const id = identify(el);
      if (id === null) return;
      if (!Number.isSafeInteger(id) || id <= 0) throw new TypeError("Steam 游戏标识无效");
      el.dataset.stPadId = String(id);
    });
    on("st-pad-official", el => {
      if (!el.matches(".XsaXvMN2zqk-")) return;
      const overview = props(el).children[1].props.overview;
      if (typeof overview.display_name === "string") el.dataset.stPadOfficial = overview.display_name;
    });
    on("st-pad-bind", el => {
      if (!el.matches(BUTTON) || buttons.has(el)) return;
      const tree = root.__nav_tree;
      const node = tree.CreateNode(el.parentElement === root ? tree.Root : toolbarNode(tree, el.parentElement), null);
      node.SetProperties({ focusable: true, navKey: "steam-buff", noFocusRing: true, actionDescriptionMap: { 1: el.title } });
      const remove = tree.RegisterNavigationItem(node, el);
      const activate = event => {
        if (!node.BHasFocus() || !tree.BIsActive()) return;
        stopEvent(event);
        if (!event.detail.is_repeat) el.click();
      };
      el.addEventListener("vgp_onok", activate);
      buttons.set(el, { node, remove() { el.removeEventListener("vgp_onok", activate); remove(); } });
    });
    on("st-pad-prune", () => {
      for (const [el, record] of buttons) if (!el.isConnected) {
        record.remove();
        buttons.delete(el);
      }
    });
    on("st-pad-render", el => {
      if (!el.matches(LAYER)) return;
      dialog ??= openNavigation(root, el, buttons.get(root.querySelector(BUTTON + "[aria-expanded=true]")).node);
      dialog.sync();
    });
    on("st-pad-close", () => { dialog?.dispose(); dialog = null; });
    on("st-pad-stop", () => {
      events.abort();
      dialog?.dispose();
      for (const record of buttons.values()) record.remove();
      buttons.clear();
      instance = null;
    });
    instance = events;
    return true;
  }
  globalThis.STGamepadNavigation = Object.freeze({ start, openNavigation });
})();
