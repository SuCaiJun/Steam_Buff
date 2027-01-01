/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 大屏游戏详情入口与可见游戏名称
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";
  const BAR = ".wQlggxDDlMM- > .XsaXvMN2zqk-";
  const DOWNLOAD = ".kBw3oxuz7a0-._56uyDt9g8cs-";
  const PORTRAIT = ".E6FHi-jyiIw- > ._8yMpZzQWXLQ-";
  const CARD = ".mZ-HBoqhfHg- " + PORTRAIT;
  const HOME = ".UkS643S252c- .wClSnbWsCHk- > ._7binBMtXv2E-";
  const RESULT = "._19TfI4I6l-k- .EDmN9MUMVkg-";
  const DISPLAY = "library-sort-title";
  const CHANNEL = "__steam_library_display_model_Ricky";
  const log = STLoggerFactory.createLogger("steam", "gamepad-library");

  function styles(options, animation) {
    // 空伪元素只报告新节点，不覆盖原生卡片的聚焦动画
    const selector = options.display ? [BAR, CARD, HOME, RESULT] : [BAR];
    if (options.achievements) selector.push(...STGamepadAchievements.selectors);
    if (options.downloads) selector.push(DOWNLOAD);
    return `
      @keyframes ${animation} { from { opacity: 0 } to { opacity: 1 } }
      ${selector.map(item => "#GamepadUI_Full_Root " + item + "::before").join(",")} {
        content: ""; position: absolute; pointer-events: none; animation: ${animation} 1ms;
      }
      .st-pad-entry { font: inherit; font-size: .85em; font-weight: 800; letter-spacing: -.035em; }
      .st-pad-entry:focus { background: var(--st-color-white); color: var(--st-color-bg-body) }
      .st-pad-download { position: absolute; inset: 1em 3vw auto auto; z-index: 2; padding: .45em .9em;
        background: var(--st-dialog-surface); color: var(--st-color-white); cursor: pointer }
      .st-pad-countdown { position: fixed; inset: auto 3vw 8vh auto; z-index: var(--st-z-index-dialog); }
      .st-pad-dialog {
        position: fixed; inset: 0 0 5.5vh; z-index: var(--st-z-index-dialog); display: flex;
        align-items: center; justify-content: center; background: var(--st-color-black-alpha-72); color: var(--st-color-white);
        font-size: clamp(15px, 2.55vh, 32px);
      }
      .st-pad-issue, .st-pad-loading {
        position: fixed; inset: 35% auto auto 50%; transform: translateX(-50%); padding: 1rem 2rem;
        background: var(--st-dialog-surface); color: var(--st-color-white); z-index: var(--st-z-index-dialog);
      }
      .st-pad-issue { animation: st-pad-notice 5s forwards }
      @keyframes st-pad-notice { 0%, 96% { opacity: 1 } to { opacity: 0 } }
      .st-pad-title { align-self: center; margin-inline: auto .8em; max-width: 24vw; min-width: 0; font-weight: 650; }
      .st-pad-title, [data-st-pad-name]::after { overflow: hidden; white-space: nowrap; text-overflow: ellipsis }
      [data-st-pad-name]::after { content: attr(data-st-pad-name); display: block; pointer-events: none }
      ${CARD}[data-st-pad-name]::after, .QNxOM2pwDjk-[data-st-pad-name]::after {
        position: absolute; inset: auto 0 0; padding: .28em .48em; background: var(--st-color-black-alpha-72);
        color: var(--st-color-white); font-size: .92rem; font-weight: 600; text-align: center;
      }
      .QNxOM2pwDjk-[data-st-pad-name] { position: relative }
      ._7binBMtXv2E-[data-st-pad-name] > .NbIMWHffcxM- { display: none }
    `;
  }

  /** 隔离域持有可见卡片、快照和编辑会话。主树就绪后 start，设置失效或离页 dispose */
  function mount(options) {
    const root = document.getElementById("GamepadUI_Full_Root");
    const lifetime = new AbortController();
    const { signal } = lifetime;
    const style = document.createElement("style");
    const visible = new Map(), dirty = new Set();
    const clientId = crypto.randomUUID();
    // 设置变化可能在同一帧内卸载再挂载，使用本次会话标识让原有可见节点重新报告
    const animation = "st-pad-enter-" + clientId;
    const channel = options.display || options.groups ? new BroadcastChannel(CHANNEL) : null;
    const achievements = options.achievements ? STGamepadAchievements.mount(options.inject, gameId, reportFailure) : null;
    const downloads = options.downloads && window.SteamBuff.downloadToolbar.gamepad(options.downloads, updateDownloads);
    let countdown;
    function updateDownloads() {
      const shutdown = downloads.shutdown;
      if (shutdown && !shutdown.cancel.hidden && !editor) {
        if (!countdown) {
          countdown = document.createElement("button");
          countdown.type = "button";
          countdown.className = "Focusable st-pad-entry st-pad-download st-pad-countdown";
          countdown.title = shutdown.cancel.textContent;
          countdown.onclick = () => shutdown.cancel.click();
          root.append(countdown);
          notify(countdown, "bind");
        }
        countdown.textContent = [shutdown.message.textContent, shutdown.seconds.hidden ? "" : shutdown.seconds.textContent,
          shutdown.cancel.textContent].filter(Boolean).join(" · ");
        countdown.disabled = shutdown.cancel.disabled;
      } else if (countdown) {
        countdown.remove();
        countdown = null;
        notify(root, "prune");
      }
      if (editor) editor.layer.dispatchEvent(new Event("st-pad-downloads"));
    }
    let frame, editor, started = false;
    root.dataset.stPadHost = clientId;

    function notify(target, type) {
      return target.dispatchEvent(new Event("st-pad-" + type, { bubbles: true, cancelable: true }));
    }
    function reportFailure(message, error) {
      log.error("gamepad-library-failed", message, { error });
      const notice = document.createElement("div");
      notice.className = "st-pad-issue";
      notice.setAttribute("role", "alert");
      notice.textContent = message;
      const clear = () => notice.remove();
      notice.addEventListener("animationend", clear, { once: true });
      root.append(notice);
    }
    function gameId(el) {
      if (el.matches(DOWNLOAD)) return "downloads";
      // 横排轮播在标签进入可显示范围后才创建标题，游戏标识仍来自同卡片的肖像
      if (el.matches(HOME)) el = el.closest(".UkS643S252c-").querySelector(PORTRAIT);
      if (!el) return null;
      if (!notify(el, "identify")) return null;
      const value = el.dataset.stPadId;
      delete el.dataset.stPadId;
      return value ? Number(value) : null;
    }
    function schedule(item) {
      if (!channel || document.hidden || item.download || (!options.display && !item.button)) return;
      item.rid = null;
      dirty.add(item);
      if (!frame) frame = requestAnimationFrame(request);
    }
    function request() {
      frame = 0;
      const rid = crypto.randomUUID(), ids = new Set();
      for (const item of dirty) {
        item.rid = rid;
        ids.add(item.id);
      }
      dirty.clear();
      if (ids.size) channel.postMessage({ script: DISPLAY, side: "ui", type: "snapshot-request", clientId, rid, appids: [...ids] });
    }
    function paint(item, row) {
      const name = row && (options.groups && item.button ? row.finalDisplayName : row.baseDisplayName);
      const value = name && name !== row.officialName ? name : "";
      if (item.button) {
        item.official = row?.officialName;
        item.info = row;
        item.resolve?.(item.official);
        item.title.textContent = value;
        item.title.hidden = !value;
        item.title.title = value;
      } else if (value) item.title.dataset.stPadName = value;
      else delete item.title.dataset.stPadName;
    }
    function receive({ data }) {
      if (data?.script !== DISPLAY || data.side !== "backend") return;
      if (data.type === "invalidate" || data.type === "backend-ready") {
        const ids = data.type === "invalidate" && data.appids.length ? new Set(data.appids) : null;
        for (const item of visible.values()) if (!ids || ids.has(item.id)) schedule(item);
        return;
      }
      if (data.clientId !== clientId) return;
      if (data.type === "snapshot-error") {
        for (const item of visible.values()) if (item.rid === data.rid) item.resolve?.();
        reportFailure(STI18n.t("steam.gamepad.nameFailed"), new Error(data.detail));
        return;
      }
      if (data.type !== "snapshot") return;
      if (!Array.isArray(data.entries) || data.entries.some(row => !Number.isSafeInteger(row?.appid) ||
        typeof row.officialName !== "string" || typeof row.baseDisplayName !== "string" ||
        (options.groups && (typeof row.finalDisplayName !== "string" || !Array.isArray(row.groupTags) ||
          row.groupTags.some(tag => typeof tag !== "string"))))) {
        reportFailure(STI18n.t("steam.gamepad.nameFailed"), new TypeError("大屏游戏名称快照无效"));
        return;
      }
      const rows = new Map(data.entries.map(row => [row.appid, row]));
      for (const [el, item] of visible) {
        if (item.rid === data.rid && el.isConnected) paint(item, rows.get(item.id));
      }
    }
    // 首次进入时快照可能还在路上。仅对当前游戏补发用户请求，等待时间与桌面库一致
    async function official(item, cancel) {
      if (item.official) return item.official;
      let timeout, abort;
      try {
        return await new Promise((resolve, reject) => {
          item.resolve = resolve;
          abort = () => reject(cancel.reason);
          cancel.addEventListener("abort", abort, { once: true });
          timeout = setTimeout(() => reject(new Error(STI18n.t("steam.gamepad.nameFailed"))), 3000);
          schedule(item);
        });
      } finally {
        clearTimeout(timeout);
        delete item.resolve;
        cancel.removeEventListener("abort", abort);
      }
    }
    async function open(item, quickFocus) {
      if (editor || !item.button.isConnected || gameId(item.button.parentElement) !== item.id) return;
      const button = item.button;
      const session = new AbortController();
      button.setAttribute("aria-expanded", "true");
      const close = () => {
        if (session.signal.aborted) return;
        session.abort();
        notify(root, "close");
        layer.remove();
        button.setAttribute("aria-expanded", "false");
        editor = null;
        if (downloads) updateDownloads();
      };
      const layer = document.createElement("section");
      layer.className = "st-pad-dialog";
      layer.setAttribute("role", "dialog");
      layer.setAttribute("aria-modal", "true");
      layer.setAttribute("aria-labelledby", "st-pad-heading");
      root.append(layer);
      editor = { item, close, layer };
      if (downloads) updateDownloads();
      try {
        if (!globalThis.STGamepadEditor) {
          const loading = document.createElement("div");
          loading.id = "st-pad-heading";
          loading.className = "st-pad-loading";
          loading.textContent = STI18n.t("common.loading");
          loading.tabIndex = -1;
          loading.setAttribute("aria-busy", "true");
          loading.dataset.key = "loading";
          loading.dataset.initial = "";
          layer.dataset.back = STI18n.t("onboarding.back");
          layer.append(loading);
          const escape = event => {
            event.stopPropagation();
            if (event.key === "Escape") close();
          };
          layer.addEventListener("st-pad-back", close);
          layer.addEventListener("keydown", escape);
          if (!notify(layer, "render")) return close();
          await options.inject("gamepad-editor");
          layer.removeEventListener("st-pad-back", close);
          layer.removeEventListener("keydown", escape);
        }
        if (session.signal.aborted) return;
        if (!button.isConnected || gameId(button.parentElement) !== item.id) return close();
        layer.replaceChildren();
        globalThis.STGamepadEditor.open(layer, {
          ...options, signal: session.signal, close, notify, quickFocus,
          appid: item.id, official: cancel => official(item, cancel),
          info() {
            if (item.info) return item.info;
            const bar = button.parentElement;
            notify(bar, "official");
            const officialName = bar.dataset.stPadOfficial;
            delete bar.dataset.stPadOfficial;
            return { officialName };
          },
          downloads: item.download ? downloads : null,
          shutdown: downloads && downloads.shutdown,
          isCurrent: () => !session.signal.aborted && button.isConnected && gameId(button.parentElement) === item.id,
          refresh: () => schedule(item),
        });
      } catch (error) {
        if (session.signal.aborted) return;
        close();
        reportFailure(STI18n.t("steam.gamepad.editorFailed"), error);
      }
    }
    function leave(el) {
      achievements?.leave(el);
      const item = visible.get(el);
      if (!item) return;
      if (editor?.item === item) editor.close();
      visible.delete(el);
      dirty.delete(item);
      if (item.button) {
        if (item.download) downloads.setRoute(false);
        item.button.remove();
        item.title?.remove();
        notify(root, "prune");
      } else delete item.title.dataset.stPadName;
    }
    function enter(el) {
      if (achievements && el.matches(STGamepadAchievements.selectors.join(","))) return achievements.enter(el);
      const id = gameId(el);
      const old = visible.get(el);
      if (old && old.id === id) return;
      if (old) leave(el);
      if (!id) return;
      const item = { id, download: id === "downloads" };
      if (item.download || el.matches(BAR)) {
        const button = document.createElement("div");
        button.className = "_9bDYflwE-1c- Focusable st-pad-entry";
        button.tabIndex = 0;
        button.title = item.download ? downloads.label : "Steam Buff";
        button.setAttribute("aria-label", button.title);
        button.setAttribute("role", "button");
        button.setAttribute("aria-haspopup", "dialog");
        button.setAttribute("aria-expanded", "false");
        button.textContent = item.download ? downloads.label : "Buff";
        el.prepend(button);
        if (!notify(button, "bind")) { button.remove(); return; }
        item.button = button;
        if (item.download) {
          button.classList.add("st-pad-download");
          downloads.setRoute(true);
        } else {
          item.title = document.createElement("div");
          item.title.className = "st-pad-title";
          item.title.hidden = true;
          el.before(item.title);
        }
        button.addEventListener("click", () => open(item));
        button.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (!event.repeat) button.click();
          }
        });
      } else {
        item.title = el.matches(RESULT) ? el.querySelector(".QNxOM2pwDjk-") : el;
      }
      visible.set(el, item);
      schedule(item);
      if (options.resume?.el === el && options.resume.id === id) {
        const { focus } = options.resume;
        options.resume = null;
        void open(item, focus);
      }
    }

    const observer = new IntersectionObserver(entries => {
      // 成就表格一次滚动可替换整屏，先接纳新行再移除旧行，避免同游戏重复加载
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting && target.isConnected) enter(target);
      }
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !target.isConnected) leave(target);
        if (!target.isConnected) observer.unobserve(target);
      }
    });
    function start() {
      if (started || signal.aborted) return;
      started = true;
      root.addEventListener("st-pad-native-error", event => {
        reportFailure(STI18n.t("steam.gamepad.editorFailed"), new Error(event.detail));
      }, { signal });
      root.addEventListener("animationstart", event => {
        if (event.animationName === animation) observer.observe(event.target);
      }, { signal });
      // Steam 复用库格子时，已挂载的节点可能切换游戏
      root.addEventListener("focusin", event => {
        const el = event.target.closest(".XsaXvMN2zqk-, ._8yMpZzQWXLQ-, .EDmN9MUMVkg-");
        if (el && visible.has(el)) enter(el);
      }, { signal });
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) for (const item of visible.values()) schedule(item);
      }, { signal });
      if (channel) channel.onmessage = receive;
      style.textContent = styles(options, animation);
      document.head.append(style);
    }
    function dispose() {
      lifetime.abort();
      observer.disconnect();
      channel?.close();
      cancelAnimationFrame(frame);
      for (const el of visible.keys()) leave(el);
      achievements?.dispose();
      if (downloads) downloads.stop();
      countdown?.remove();
      notify(root, "stop");
      delete root.dataset.stPadHost;
      style.remove();
    }
    window.addEventListener("pagehide", dispose, { once: true, signal });
    function quickTarget() {
      const focus = editor?.layer.dataset.quickFocus;
      if (focus) return { el: editor.item.button.parentElement, id: editor.item.id, focus };
    }
    return { start, dispose, quickTarget };
  }
  globalThis.STGamepadLibrary = Object.freeze({ mount });
})();
