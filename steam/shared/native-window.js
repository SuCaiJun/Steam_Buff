/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : Steam 原生窗口创建、挂载及释放
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";
  // 从已注册的 Notifications Menu 获取通用 Popup 构造器
  const WINDOW_HIDDEN = 2;
  const WINDOW_RESIZABLE = 16;
  const resizeHandlesCss = `
    [data-st-native-gesture] iframe { pointer-events: none; }
    [data-st-native-resize] { position: absolute; z-index: 20; touch-action: none; -webkit-app-region: no-drag; }
    [data-st-native-resize="n"], [data-st-native-resize="s"] { left: 12px; right: 12px; height: 6px; cursor: ns-resize; }
    [data-st-native-resize="n"] { top: 0; }
    [data-st-native-resize="s"] { bottom: 0; }
    [data-st-native-resize="w"], [data-st-native-resize="e"] { top: 12px; bottom: 12px; width: 6px; cursor: ew-resize; }
    [data-st-native-resize="w"] { left: 0; }
    [data-st-native-resize="e"] { right: 0; }
    :is([data-st-native-resize="nw"], [data-st-native-resize="ne"], [data-st-native-resize="sw"], [data-st-native-resize="se"]) { width: 12px; height: 12px; }
    [data-st-native-resize="nw"] { left: 0; top: 0; cursor: nwse-resize; }
    [data-st-native-resize="ne"] { right: 0; top: 0; cursor: nesw-resize; }
    [data-st-native-resize="sw"] { left: 0; bottom: 0; cursor: nesw-resize; }
    [data-st-native-resize="se"] { right: 0; bottom: 0; cursor: nwse-resize; }
  `;
  /**
   * 每个宿主最多管理一个窗口。params(kind) 提供标题、modal 与 dimensions；geometry(state)
   * 提供相对入口窗口的 x/y/width/height。follow 仅用于需要持续跟随的消息菜单。
   * standalone 使用 Steam 可缩放窗口及 minWidth/minHeight，默认沿用菜单窗口参数。
   * mainPopup 只在属性入口中选择已注册的 Steam 主 Popup，入口 Popup 仍负责焦点恢复。
   * resizable 配合 canResize 启用八方向手柄，onBoundsChanged 仅在操作完成后回传尺寸。
   * draggable 允许以 data-st-native-drag 标记移动区，canStartGesture(win) 可在首次原生调用前阻止手势。
   * resize(width,height) 为恢复布局调整当前窗口大小，不改变窗口位置或自行保存配置。
   * open 返回挂载、定位完成的 Promise；close/stop 在销毁文档前回收自有 DOM 与订阅。
   */
  function uiText(key, fallback, params) {
    return window.STI18n?.text(key, fallback, params) ?? fallback.replace(/\$(\w+)\$/g, (_, name) => params[name]);
  }
  function create(options) {
    const { trigger, onClosed, reportFailure, onEscape, log } = options;
    const parking = document.createDocumentFragment();
    let template = null, active = null, disposed = false;

    function contract() {
      if (template) return { value: template };
      const manager = window.opener?.g_PopupManager;
      if (typeof manager?.GetPopups !== "function" || typeof manager.GetPopupForWindow !== "function" || typeof manager.RemoveTrackedPopup !== "function") throw new Error(uiText("nativeWindow.popup", "Steam 原生弹窗入口不可用"));
      const owner = manager.GetPopupForWindow(window);
      const main = options.mainPopup ? options.mainPopup(manager) : owner;
      const menu = Array.from(manager.GetPopups()).find(item => item.title === "Notifications Menu");
      const missing = [];
      if (!main) missing.push(uiText("nativeWindow.main", "Steam 主窗口"));
      if (!owner) missing.push(uiText("nativeWindow.owner", "入口所在窗口"));
      if (!menu) missing.push("Notifications Menu");
      if (menu && !Number.isInteger(menu.params.eCreationFlags)) missing.push(uiText("nativeWindow.params", "通知菜单创建参数"));
      if (main && !main.params.target_browser) missing.push(uiText("nativeWindow.browser", "Steam 主窗口浏览器"));
      if (missing.length) return { manager, missing };
      if (typeof SteamClient.Window.GetWindowRestoreDetails !== "function") throw new Error(uiText("nativeWindow.position", "Steam 主窗口定位接口不可用"));
      template = { manager, main, owner, Popup: menu.constructor, flags: menu.params.eCreationFlags, bodyClass: menu.params.body_class, browser: main.params.target_browser, openerId: SteamClient.Browser.GetBrowserID() };
      return { value: template };
    }

    // 冷启动只等待已有 Popup 注册事件；完成、取消或超时后立即注销，不轮询运行时。
    function waitForContract(state) {
      const initial = contract();
      if (initial.value) return Promise.resolve(initial.value);
      if (typeof initial.manager.AddPopupCreatedCallback !== "function") throw new Error(uiText("nativeWindow.callback", "Steam 弹窗创建通知接口不可用"));
      state.waitingFor = initial.missing;
      const startedAt = performance.now();
      log.info("native-window-waiting", "等待 Steam 原生窗口就绪", { kind: state.kind, missing: initial.missing });
      return new Promise((resolve, reject) => {
        let done = false;
        const cleanup = () => { subscription.Unregister(); state.cancelContract = null; };
        const cancel = () => {
          if (done) return;
          done = true; cleanup(); reject(new DOMException("原生窗口已关闭", "AbortError"));
        };
        const check = () => {
          if (done || state.closed || disposed) return;
          try {
            const result = contract();
            state.waitingFor = result.missing;
            if (!result.value) return;
            done = true; cleanup();
            log.info("native-window-ready", "Steam 原生窗口已就绪", { kind: state.kind, durationMs: Math.round(performance.now() - startedAt) });
            resolve(result.value);
          } catch (error) { done = true; cleanup(); reject(error); }
        };
        const subscription = initial.manager.AddPopupCreatedCallback(popup => {
          if (popup.title === "Steam" || popup.title === "Notifications Menu") check();
        });
        state.cancelContract = cancel;
        check();
      });
    }

    function finish(state, reason) {
      if (state.closed) return;
      state.closed = true;
      state.resizer?.stop();
      if (active === state) active = null;
      clearTimeout(state.timer);
      state.cancelContract?.();
      if (state.frame && !state.win?.closed) state.win.cancelAnimationFrame(state.frame);
      state.frame = 0;
      state.doc?.removeEventListener("keydown", state.keydown, true);
      state.win?.removeEventListener("resize", state.resize);
      options.beforeClose?.(state);
      state.content.querySelectorAll("dialog[open]").forEach(item => item.close());
      parking.appendChild(state.content);
      if (!state.ready) state.reject(new DOMException("原生窗口已关闭", "AbortError"));
      onClosed(state.kind, reason);
    }

    function close(reason = "close", restoreFocus = false) {
      const state = active;
      if (!state) return;
      finish(state, reason);
      if (state.item) {
        if (state.item.BIsValid() && !state.item.BIsClosed()) state.item.Close();
        else template.manager.RemoveTrackedPopup(state.item);
      }
      if (restoreFocus && !disposed && !window.closed) {
        template.owner.Focus(); trigger?.focus({ preventScroll: true });
      }
    }

    async function position(state) {
      const restore = await SteamClient.Window.GetWindowRestoreDetails();
      if (state.closed || active !== state || state.win.closed) return;
      if (typeof restore !== "string") throw new TypeError(uiText("nativeWindow.badPosition", "Steam 窗口位置格式无效"));
      const { x, y, width, height } = options.geometry(state);
      const signature = JSON.stringify([restore, x, y, width, height]);
      if (signature !== state.geometry) {
        await state.win.SteamClient.Window.PositionWindowRelative(restore, x, y, width, height);
        state.geometry = signature;
      }
    }

    // 移动和缩放以自有窗口的 restore 字符串为原点；不依赖 CEF 未同步更新的窗口坐标。
    // 指针移动只改常数个数值，rAF 合并且最多一个原生调用在途；只在松手后保存最终尺寸。
    function attachResize(state) {
      const win = state.win, content = state.content;
      if (typeof win.SteamClient.Window.GetWindowRestoreDetails !== "function") throw new Error(uiText("nativeWindow.resize", "Steam 原生窗口缩放接口不可用"));
      let gesture = null, frame = 0, stopped = false, resetting = false;
      let lastGesture;
      const time = event => win.performance.timeOrigin + (event?.timeStamp ?? win.performance.now());
      const handles = ["n", "s", "w", "e", "nw", "ne", "sw", "se"].map(edge => {
        const handle = state.doc.createElement("span");
        handle.dataset.stNativeResize = edge; handle.setAttribute("aria-hidden", "true");
        content.appendChild(handle); return handle;
      });
      function release(g) {
        content.removeAttribute("data-st-native-gesture");
        if (g.target?.hasPointerCapture(g.pointerId)) g.target.releasePointerCapture(g.pointerId);
      }
      function finishGesture(g) {
        g.endedAt ??= time();
        gesture = null;
        release(g);
      }
      function saveBounds(g) {
        const bounds = g.applied;
        if (g.edge && !g.cancelled && bounds && (g.width !== bounds.width || g.height !== bounds.height)) {
          options.onBoundsChanged?.({ width: bounds.width, height: bounds.height });
        }
      }
      async function flush(g) {
        if (stopped || state.closed || gesture !== g || g.running) return;
        g.running = true;
        try {
          if (g.restore === null) {
            if (options.canStartGesture && !await options.canStartGesture(win)) {
              if (gesture === g) finishGesture(g);
              return;
            }
            if (stopped || state.closed || gesture !== g || g.discarded) return;
            g.restore = await win.SteamClient.Window.GetWindowRestoreDetails();
          }
          const restore = g.restore;
          if (stopped || state.closed || gesture !== g || g.discarded) return;
          if (typeof restore !== "string") throw new TypeError(uiText("nativeWindow.badPosition", "Steam 窗口位置格式无效"));
          const next = g.next; g.next = null;
          if (next) {
            await win.SteamClient.Window.PositionWindowRelative(restore, next.x, next.y, next.width, next.height);
            g.applied = next;
          }
          if (stopped || state.closed || gesture !== g || g.discarded) return;
          if (!g.next && g.ended) {
            finishGesture(g);
            saveBounds(g);
          }
        } finally {
          g.running = false;
          if (g.discarded && gesture === g) finishGesture(g);
        }
        if (gesture === g && g.next) schedule(g);
      }
      function schedule(g) {
        if (g.running || stopped || state.closed) return;
        const run = () => {
          frame = 0;
          void flush(g).catch(error => {
            if (stopped || state.closed) return;
            if (gesture === g) finishGesture(g);
            reportFailure(error, g.edge ? "window-resize" : "window-drag");
          });
        };
        // 松手时独立归还 iframe 输入，并提交最后一次坐标；隐藏窗口可能没有下一帧
        if (g.ended) { win.cancelAnimationFrame(frame); run(); }
        else if (!frame) frame = win.requestAnimationFrame(run);
      }
      function discardGesture() {
        if (!gesture) return;
        win.cancelAnimationFrame(frame);
        frame = 0;
        const g = gesture;
        g.next = null;
        g.discarded = g.cancelled = g.ended = true;
        g.endedAt ??= time();
        if (g.running) release(g);
        else finishGesture(g);
      }
      function visibilityChanged() { if (state.doc.hidden) discardGesture(); }
      function begin(target, event) {
        if (gesture || resetting || stopped || !state.ready || !options.canResize()) return null;
        const g = { target, pointerId: event?.pointerId, startX: event?.screenX, startY: event?.screenY,
          width: win.innerWidth, height: win.innerHeight, restore: null,
          edge: target?.dataset.stNativeResize, next: null, ended: false, startedAt: time(event) };
        gesture = lastGesture = g;
        return g;
      }
      function cancel(escapeAt) {
        const fromFrame = Number.isFinite(escapeAt);
        const g = fromFrame ? lastGesture : gesture;
        if (!g) return false;
        if (fromFrame) {
          // iframe 的 Escape 可能在松手之后才送达，以按键时刻判断它是否属于窗口手势。
          if (escapeAt < g.startedAt || escapeAt > (g.endedAt ?? Infinity)) return false;
          if (g !== gesture || g.cancelled) return true;
        } else if (g.ended) return false;
        g.cancelled = true; g.ended = true;
        g.endedAt ??= time();
        g.next = { x: 0, y: 0, width: g.width, height: g.height };
        release(g); schedule(g); return true;
      }
      function pointer(event) {
        if (event.type === "pointerdown") {
          const target = event.target.closest("[data-st-native-resize]") ??
            (options.draggable ? event.target.closest("[data-st-native-drag]") : null);
          if (!target || event.button !== 0 || !event.isPrimary || state.doc.hidden) return;
          event.preventDefault();
          const g = begin(target, event);
          if (g) {
            if (options.draggable) {
              // 跨源聊天 iframe 不能在拖动途中接管指针。
              content.setAttribute("data-st-native-gesture", "");
            }
            target.setPointerCapture(event.pointerId);
            schedule(g);
          }
          return;
        }
        const g = gesture;
        if (!g || g.ended || event.pointerId !== g.pointerId) return;
        if (event.type === "pointercancel" || event.type === "lostpointercapture") { cancel(); return; }
        const dx = event.screenX - g.startX, dy = event.screenY - g.startY;
        if (!g.edge) g.next = { x: Math.round(dx), y: Math.round(dy), width: g.width, height: g.height };
        else {
          const west = g.edge.includes("w"), east = g.edge.includes("e"), north = g.edge.includes("n"), south = g.edge.includes("s");
          const width = Math.round(Math.max(Math.min(state.minWidth, win.screen.availWidth), Math.min(win.screen.availWidth, g.width + (west ? -dx : east ? dx : 0))));
          const height = Math.round(Math.max(Math.min(state.minHeight, win.screen.availHeight), Math.min(win.screen.availHeight, g.height + (north ? -dy : south ? dy : 0))));
          g.next = { x: west ? g.width - width : 0, y: north ? g.height - height : 0, width, height };
        }
        if (event.type === "pointerup") { g.ended = true; g.endedAt = time(event); release(g); }
        schedule(g);
      }
      for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "lostpointercapture"]) content.addEventListener(type, pointer);
      state.doc.addEventListener("visibilitychange", visibilityChanged);
      win.addEventListener("blur", discardGesture);
      return {
        cancel,
        async resize(width, height) {
          if (gesture || resetting) throw new Error(uiText("nativeWindow.endResize", "请先结束当前窗口缩放"));
          const nextWidth = Math.min(width, win.screen.availWidth), nextHeight = Math.min(height, win.screen.availHeight);
          if (win.innerWidth === nextWidth && win.innerHeight === nextHeight) return;
          resetting = true;
          try {
            const restore = await win.SteamClient.Window.GetWindowRestoreDetails();
            if (stopped || state.closed) return;
            if (typeof restore !== "string") throw new TypeError(uiText("nativeWindow.badPosition", "Steam 窗口位置格式无效"));
            await win.SteamClient.Window.PositionWindowRelative(restore, 0, 0, nextWidth, nextHeight);
          } finally { resetting = false; }
        },
        stop() {
          state.doc.removeEventListener("visibilitychange", visibilityChanged);
          win.removeEventListener("blur", discardGesture);
          stopped = true; win.cancelAnimationFrame(frame); frame = 0;
          content.removeAttribute("data-st-native-gesture");
          const g = gesture; gesture = null; if (g) release(g);
          for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "lostpointercapture"]) content.removeEventListener(type, pointer);
          handles.forEach(handle => handle.remove());
          if (g?.ended) {
            try { saveBounds(g); }
            catch (error) { reportFailure(error, "window-resize"); }
          }
        },
      };
    }

    function layout() {
      const state = active;
      if (!state?.ready || state.closed || state.win.closed || state.frame) return;
      if (state.positioning) { state.positionAgain = true; return; }
      state.frame = state.win.requestAnimationFrame(async () => {
        state.frame = 0; state.positioning = true; state.positionAgain = false;
        try {
          await position(state);
        } catch (error) {
          if (!state.closed && !disposed) { reportFailure(error, "window-position"); close("error"); }
        } finally {
          state.positioning = false;
          if (state.positionAgain && active === state && !state.closed) layout();
        }
      });
    }

    function open(kind, content, prepareContent) {
      if (disposed) return Promise.reject(new DOMException("原生窗口宿主已停止", "AbortError"));
      if (active?.kind === kind) { if (active.ready) active.item.Focus(); return active.promise; }
      close("replace");
      const state = { kind, content, closed: false, ready: false, frame: 0, win: null, item: null };
      state.promise = new Promise((resolve, reject) => { state.resolve = resolve; state.reject = reject; });
      active = state;
      const fail = error => { if (!state.closed) { state.reject(error); close("error"); } };
      state.timer = window.setTimeout(() => {
        if (state.ready || state.closed) return;
        const message = state.waitingFor?.length
          ? uiText("nativeWindow.timeoutMissing", "Steam 原生窗口打开超时，尚未就绪：$missing$，请重试", {
            missing: new Intl.ListFormat(window.STI18n?.intlLocale?.() || "zh-CN").format(state.waitingFor),
          })
          : uiText("nativeWindow.timeout", "Steam 原生窗口打开超时，请重试");
        state.reject(new Error(message)); close("timeout");
      }, 12000);
      state.keydown = event => {
        if (event.composedPath().some(node => node.classList?.contains("st-feedback-dialog"))) return;
        if (event.key !== "Escape") return;
        event.preventDefault(); event.stopPropagation();
        if (state.resizer?.cancel()) return;
        if (!onEscape(event)) close("escape", true);
      };
      state.resize = options.follow ? layout : () => options.onResize?.(state);
      async function mount(target) {
        if (state.closed || disposed || active !== state) return;
        const doc = target.ownerDocument;
        state.doc = doc;
        state.win = doc.defaultView;
        if (typeof state.win.SteamClient.Window.PositionWindowRelative !== "function") throw new Error("Steam 原生窗口定位接口不可用");
        window.STTheme.applyCssVariables(doc.documentElement);
        options.prepareDocument?.(state);
        const sheet = doc.createElement("style");
        sheet.textContent = options.css(kind) + (options.resizable ? resizeHandlesCss : "");
        doc.head.appendChild(sheet); target.appendChild(content);
        prepareContent(state);
        doc.addEventListener("keydown", state.keydown, true);
        state.win.addEventListener("resize", state.resize);
        // 隐藏窗口没有稳定的 rAF；直接测量完整内容并完成首次定位，再显示原生窗口。
        await position(state);
        if (state.closed || disposed || active !== state || state.win.closed) return;
        state.ready = true;
        if (options.resizable) state.resizer = attachResize(state);
        clearTimeout(state.timer); state.item.Focus();
        // 初始焦点留在内容区域；Tab 再进入操作按钮。
        content.focus({ preventScroll: true });
        state.resolve();
      }
      async function prepare() {
        const config = await waitForContract(state);
        if (state.closed || disposed || active !== state) return;
        const spec = options.params(kind);
        state.minWidth = spec.minWidth ?? 640;
        state.minHeight = spec.minHeight ?? 400;
        const params = {
          title: spec.title, eCreationFlags: (options.standalone ? WINDOW_RESIZABLE : config.flags) | WINDOW_HIDDEN,
          target_browser: config.browser, window_opener_id: config.openerId,
          body_class: options.standalone ? "fullheight" : config.bodyClass,
          bModal: spec.modal, dimensions: spec.dimensions,
          minWidth: spec.minWidth, minHeight: spec.minHeight,
        };
        state.item = new config.Popup(`${options.id}_${kind}_${config.openerId}`, params, target => { void mount(target).catch(fail); });
        state.item.m_callbacks = {
          onClose() { finish(state, "native-close"); },
          onBlur() { if (active === state && state.ready && options.closeOnBlur?.(state.kind)) close("blur"); },
        };
        state.item.Show();
        if (!state.item.BIsValid()) throw new Error(uiText("nativeWindow.create", "Steam 未能创建原生窗口，请重试"));
        state.win = state.item.window;
      }
      void prepare().catch(fail);
      return state.promise;
    }

    return Object.freeze({
      open, close, layout,
      cancelGesture(escapeAt) { return active?.resizer?.cancel(escapeAt) ?? false; },
      resize(width, height) {
        if (!active?.ready || !active.resizer) return Promise.reject(new Error("原生窗口尚未就绪"));
        return active.resizer.resize(width, height);
      },
      kind() { return active?.kind || null; },
      ready() { return active?.ready === true; },
      stop() { if (disposed) return; disposed = true; close("stop"); },
    });
  }
  window.SteamBuff.nativeWindow = Object.freeze({ create });
})();
