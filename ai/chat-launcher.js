/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : AI 对话入口和隔离聊天框
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";
  const chatNickname = root.STConfig.aiChatNickname;

  /** 显示点击的问题和可向用户披露的投递错误 */
  function suggestionIssue(suggestion, error) {
    return [suggestion.label, root.STLoggerSchema.redactText(error.message)].filter(Boolean).join("\n");
  }

  /** 创建独立扩展页面，Steam 文档只持有 AppID 和 iframe 元素 */
  function frame(doc, url, appId, nickname = root.STConfig.aiChatName) {
    const view = doc.createElement("iframe");
    const target = new URL(url);
    if (target.protocol !== "chrome-extension:") throw new TypeError("AI 对话页面地址无效");
    if (Number.isSafeInteger(appId) && appId > 0) target.searchParams.set("appId", String(appId));
    view.title = nickname;
    view.referrerPolicy = "no-referrer";
    view.allow = "clipboard-write";
    view.src = target.href;
    return view;
  }

  /** 仅接受当前隔离对话框发出的窗口信号 */
  function bindClose(view, close, ready) {
    const owner = view.ownerDocument.defaultView;
    const origin = "chrome-extension://" + new URL(view.src).host;
    const onMessage = event => {
      if (event.source !== view.contentWindow || event.origin !== origin) return;
      if (event.data?.type === "st-ai-chat-close") close(event.data.escapeAt);
      if (event.data?.type === "st-ai-chat-ready") ready?.();
    };
    owner.addEventListener("message", onMessage);
    return () => owner.removeEventListener("message", onMessage);
  }

  /** 通过当前聊天 iframe 交出的专用端口传递头像地址。 */
  function bindAvatar(view, readAvatar) {
    const owner = view.ownerDocument.defaultView;
    const origin = new URL(view.src).origin;
    let port, last;
    const update = () => {
      if (!port) return;
      const avatar = readAvatar();
      const url = typeof avatar === "string" ? avatar : null;
      if (last === url) return;
      last = url;
      port.postMessage(url);
    };
    const connect = event => {
      if (event.source !== view.contentWindow || event.origin !== origin ||
          event.data?.type !== "st-ai-chat-avatar-request" || event.ports.length !== 1) return;
      port?.close();
      [port] = event.ports;
      last = undefined;
      update();
    };
    owner.addEventListener("message", connect);
    owner.addEventListener("focus", update);
    return () => {
      owner.removeEventListener("message", connect);
      owner.removeEventListener("focus", update);
      port?.close();
    };
  }

  /** 等会话初始化完成后向本次打开的对话交付用户点击的问题 */
  function bindSuggestions(view, reportFailure, web = false) {
    const owner = view.ownerDocument.defaultView;
    const origin = new URL(view.src).origin;
    let ready = false, port, instance, disposed = false;
    const waiting = [];

    async function deliver(suggestion) {
      if (web) {
        // 网页内容脚本用扩展内部消息交付，页面脚本无法冒充消息发送方
        const accepted = await root.chrome.runtime.sendMessage({
          type: "st-ai-chat-suggestion", instance, suggestion,
        });
        if (accepted !== true) throw new Error("AI 对话未接收推荐问题");
      } else port.postMessage(suggestion);
    }

    const send = suggestion => {
      if (disposed) return;
      if (ready) void deliver(suggestion).catch(error => reportFailure(error, suggestion));
      else waiting.push(suggestion);
    };
    const connect = event => {
      if (!event.isTrusted || event.source !== view.contentWindow || event.origin !== origin ||
          event.data?.type !== "st-ai-chat-suggestions-ready" || event.ports.length !== (web ? 0 : 1) ||
          (web && typeof event.data.instance !== "string")) return;
      port?.close();
      [port] = event.ports;
      instance = event.data.instance;
      ready = true;
      for (const suggestion of waiting.splice(0)) send(suggestion);
    };
    owner.addEventListener("message", connect);
    return { send, dispose() {
      disposed = true;
      waiting.length = 0;
      owner.removeEventListener("message", connect);
      port?.close();
    } };
  }

  function mountSuggestions(doc, shadow, button, iconSrc, activate, surface, frameUrl) {
    const dock = doc.createElement("div");
    dock.className = "dock";
    button.classList.add("dock-avatar");
    const bubble = doc.createElement("div");
    bubble.className = "recommendations";
    const stack = doc.createElement("div");
    stack.className = "recommendation-stack";
    const face = doc.createElement("div");
    face.className = "recommendation-face";
    const card = doc.createElement("div");
    card.className = "recommendation-card";
    card.setAttribute("role", "group");
    card.setAttribute("aria-labelledby", "st-ai-chat-suggestions-title");
    const title = doc.createElement("div");
    title.className = "recommendation-title";
    title.id = "st-ai-chat-suggestions-title";
    title.textContent = root.STI18n.text("ai_chat_suggestions_title", "猜你想问");
    title.style.setProperty("--recommendation-icon", 'url("' + iconSrc + '")');
    const status = doc.createElement("p");
    status.className = "recommendation-status";
    status.setAttribute("role", "status");
    status.hidden = true;
    const items = doc.createElement("div");
    card.append(title, status, items);

    const avatar = button.firstElementChild;
    const owner = doc.defaultView;
    const log = root.STLoggerFactory.createLogger("settings", "chat-recommendations");
    const pick = frameUrl ? null : root.STAIRecommendations.fixedSample();
    let hovered = false, dismissed = false, expanded = false, disposed = false;
    let avatarPoint, passage;
    let isolated, loadedLocale, expires = 0, generation = 0, loadingLocale;

    function show(hasItems, hasStatus) {
      title.hidden = !hasItems;
      bubble.toggleAttribute("data-content", hasItems || hasStatus);
    }

    function report(error) {
      if (disposed) return;
      log.error("chat-recommendations-load-failed", "读取聊天推荐失败", { error });
      items.replaceChildren();
      const detail = root.STLoggerSchema.redactText(error.message);
      const label = root.STI18n.text("ai_chat_recommendation_unavailable", "推荐暂不可用");
      status.textContent = detail ? label + " · " + detail : label;
      status.hidden = false;
      show(false, true);
    }

    function fromFrame(event) {
      if (!isolated || !event.isTrusted || event.source !== isolated.contentWindow ||
          event.origin !== new URL(isolated.src).origin) return;
      const message = event.data;
      if (message?.type === "st-ai-recommendations-size" && Number.isFinite(message.height) &&
          typeof message.hasItems === "boolean" && typeof message.hasStatus === "boolean") {
        isolated.style.setProperty("--suggestions-height", Math.max(0, message.height) + "px");
        show(message.hasItems, message.hasStatus);
      } else if (message?.type === "st-ai-recommendations-dismiss") {
        if (shadow.activeElement === isolated) button.focus({ preventScroll: true });
        dismiss();
      } else if (message?.type === "st-ai-recommendations-selected" && typeof message.reference === "string") {
        dismiss();
        activate({ reference: message.reference });
      }
    }

    async function load() {
      if (frameUrl) {
        if (isolated) {
          isolated.contentWindow?.postMessage({ type: "st-ai-recommendations-refresh" }, new URL(isolated.src).origin);
        } else {
          isolated = doc.createElement("iframe");
          isolated.className = "recommendation-frame";
          isolated.title = title.textContent;
          isolated.referrerPolicy = "origin";
          isolated.src = frameUrl;
          owner.addEventListener("message", fromFrame);
          items.replaceChildren(isolated);
        }
        return;
      }
      await root.STI18n.ready();
      if (disposed) return;
      const locale = root.STI18n.locale();
      if ((loadedLocale === locale && Date.now() < expires) || loadingLocale === locale) return;
      const sequence = ++generation;
      loadingLocale = locale;
      loadedLocale = undefined;
      items.replaceChildren();
      status.textContent = root.STI18n.text("common_loading", "正在加载…");
      status.hidden = false;
      show(false, true);
      try {
        const result = await root.STAIRecommendations.load(surface, locale);
        if (!disposed && sequence === generation) {
          const visible = pick(result.items, locale);
          root.STAIRecommendations.render(items, visible, item => { dismiss(); activate(item); }, dismiss);
          status.hidden = true;
          show(visible.length > 0, false);
          loadedLocale = locale;
          expires = result.expires;
        }
      } catch (error) {
        if (sequence === generation) report(error);
      } finally {
        if (sequence === generation) loadingLocale = undefined;
      }
    }

    function localeChanged() {
      title.textContent = root.STI18n.text("ai_chat_suggestions_title", "猜你想问");
      if (expanded) void load().catch(report);
    }

    function sync() {
      if (disposed) return;
      const focus = shadow.activeElement;
      const next = !dismissed && (hovered || passage || focus?.matches(":focus-visible") || card.contains(focus));
      if (expanded === Boolean(next)) return;
      expanded = Boolean(next);
      dock.toggleAttribute("data-preview", expanded);
      if (expanded) {
        doc.addEventListener("keydown", escape, true);
        void load().catch(report);
      }
      else {
        avatarPoint = undefined;
        doc.removeEventListener("keydown", escape, true);
      }
    }
    function stopPassage() {
      passage?.abort();
      passage = undefined;
    }
    function followPassage(event) {
      if (!bubble.hasAttribute("data-content")) return;
      const { pointerId } = event;
      const image = avatar.getBoundingClientRect();
      const fromAvatar = avatarPoint?.pointerId === pointerId &&
        avatarPoint.x >= image.left && avatarPoint.x <= button.getBoundingClientRect().right &&
        avatarPoint.y >= image.top && avatarPoint.y <= image.bottom;
      const tipX = fromAvatar ? avatarPoint.x : (image.left + image.right) / 2;
      const tipY = fromAvatar ? avatarPoint.y : (image.top + image.bottom) / 2;
      const { left, right, top, bottom } = card.getBoundingClientRect();
      const width = tipX - right;
      if (width <= 0) return;
      const opening = owner.getComputedStyle(bubble).visibility !== "visible";
      // 展开动画中前卡会轻微平移，给斜向路径的边缘留出容差。
      const inset = 4;
      function inside({ clientX, clientY }) {
        // 指针可能先到达卡片，等卡片淡入后才会收到 pointerenter。
        if (opening && clientX >= left && clientX <= right && clientY >= top && clientY <= bottom) return true;
        if (clientX < right - inset || clientX > tipX + inset) return false;
        const fraction = Math.max(0, Math.min(1, (tipX - clientX) / width));
        return clientY >= tipY + (top - tipY) * fraction - inset &&
          clientY <= tipY + (bottom - tipY) * fraction + inset;
      }
      if (!inside(event)) return;

      passage = new AbortController();
      const { signal } = passage;
      const finish = () => { stopPassage(); sync(); };
      const endPointer = event => { if (event.pointerId === pointerId) finish(); };
      // 仅跟踪穿越间隙的指针，移动期间使用同一份几何快照。
      doc.addEventListener("pointermove", event => {
        if (event.pointerId === pointerId && !inside(event)) finish();
      }, { capture: true, passive: true, signal });
      doc.addEventListener("pointercancel", endPointer, { capture: true, signal });
      doc.documentElement.addEventListener("pointerleave", endPointer, { signal });
      owner.addEventListener("blur", finish, { signal });
      owner.addEventListener("resize", finish, { signal });
    }
    function dismiss() {
      dismissed = true;
      stopPassage();
      sync();
    }
    function escape(event) {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented || !bubble.hasAttribute("data-content") ||
          shadow.host.hasAttribute("data-launcher-hidden")) return;
      event.preventDefault();
      event.stopPropagation();
      if (card.contains(shadow.activeElement)) button.focus({ preventScroll: true });
      dismiss();
    }
    function rememberAvatarPoint(event) {
      if (event.pointerType === "touch") return;
      avatarPoint = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    }
    button.addEventListener("pointerenter", rememberAvatarPoint);
    button.addEventListener("pointermove", rememberAvatarPoint, { passive: true });
    button.addEventListener("pointerup", rememberAvatarPoint);
    dock.addEventListener("pointerenter", event => {
      if (event.pointerType === "touch") return;
      stopPassage();
      hovered = true;
      dismissed = false;
      sync();
    });
    dock.addEventListener("pointerleave", event => {
      if (event.pointerType === "touch") return;
      hovered = false;
      if (!shadow.activeElement) dismissed = false;
      if (expanded && !dismissed && !event.buttons && !shadow.host.hasAttribute("data-dragging")) followPassage(event);
      sync();
    });
    dock.addEventListener("focusin", event => {
      if (!dock.contains(event.relatedTarget) && event.target.matches(":focus-visible")) dismissed = false;
      sync();
    });
    dock.addEventListener("focusout", event => {
      if (dock.contains(event.relatedTarget)) return;
      if (!hovered) dismissed = false;
      // focusout 发生在新 activeElement 写入前
      queueMicrotask(sync);
    });
    owner.addEventListener(root.STI18n.CHANGE_EVENT, localeChanged);
    face.append(card);
    stack.append(face);
    bubble.append(stack);
    dock.append(button, bubble);
    shadow.append(dock);
    return () => {
      disposed = true;
      stopPassage();
      doc.removeEventListener("keydown", escape, true);
      owner.removeEventListener(root.STI18n.CHANGE_EVENT, localeChanged);
      owner.removeEventListener("message", fromFrame);
    };
  }

  function bindPosition(host, button, initialTop, saveTop) {
    const owner = host.ownerDocument.defaultView;
    const property = "--st-ai-chat-top";
    let savedTop = Number.isFinite(initialTop) && initialTop >= 0 ? initialTop : null;
    let drag = null, paint = 0, skipClick = false;
    const isOpen = () => button.getAttribute("aria-expanded") === "true";
    function place(top) {
      if (top === null) host.style.removeProperty(property);
      else host.style.setProperty(property, top + "px");
    }
    function commit(requestedTop, previousTop) {
      place(Math.round(requestedTop));
      const actualTop = Math.round(button.getBoundingClientRect().top);
      if (actualTop === Math.round(previousTop)) {
        place(savedTop);
        return;
      }
      place(actualTop);
      if (actualTop === savedTop) return;
      savedTop = actualTop;
      saveTop(actualTop);
    }
    function cancelPaint() {
      if (!paint) return;
      owner.cancelAnimationFrame(paint);
      paint = 0;
    }

    place(savedTop);
    button.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown");
    button.addEventListener("pointerdown", event => {
      if (!event.isTrusted || !event.isPrimary || event.button !== 0 || drag) return;
      skipClick = false;
      if (isOpen()) return;
      const { top } = button.getBoundingClientRect();
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: top, top, moved: false };
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", event => {
      if (!event.isTrusted || drag?.id !== event.pointerId) return;
      const dy = event.clientY - drag.y;
      if (!drag.moved) {
        if (Math.max(Math.abs(dy), Math.abs(event.clientX - drag.x)) < 6) return;
        drag.moved = true;
        host.setAttribute("data-dragging", "");
      }
      drag.top = Math.round(drag.start + dy);
      if (!paint) paint = owner.requestAnimationFrame(() => {
        paint = 0;
        place(drag.top);
      });
    });
    const finish = (event, save) => {
      if (!event.isTrusted || drag?.id !== event.pointerId) return;
      const movement = drag;
      drag = null;
      cancelPaint();
      if (!movement.moved) return;
      host.removeAttribute("data-dragging");
      skipClick = true;
      if (save) commit(movement.start + event.clientY - movement.y, movement.start);
      else place(savedTop);
    };
    button.addEventListener("pointerup", event => finish(event, true));
    button.addEventListener("pointercancel", event => finish(event, false));
    button.addEventListener("lostpointercapture", event => finish(event, false));
    button.addEventListener("keydown", event => {
      if (!event.isTrusted || drag || isOpen() || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      if (event.repeat) return;
      const { top } = button.getBoundingClientRect();
      commit(top + (event.key === "ArrowUp" ? -24 : 24), top);
    });
    return {
      ignoreClick(event) {
        if (!event.detail || !skipClick) return false;
        skipClick = false;
        return true;
      },
      dispose: cancelPaint,
    };
  }

  /** 挂载一个入口。提供 open 时由调用方拥有窗口，否则入口拥有网页面板 */
  function mount(options) {
    const { doc, parent, before = null, variant, url, appId, open, avatarSrc, initialTop, saveTop,
      initialGroupOpen = true, saveGroupOpen, recommendations = false, recommendationIconSrc, reportSuggestionFailure,
      recommendationSurface = "steam-web", recommendationFrameUrl } = options;
    const friend = variant === "friends";
    const topInset = variant === "main" ? 80 : 0;
    const bottomInset = variant === "main" ? 52 : 0;
    const defaultBottom = variant === "main" ? bottomInset : 6;
    const host = doc.createElement("div");
    host.className = "st-ai-chat-" + variant;
    host.classList.toggle("st-ai-chat-docked", recommendations);
    const shadow = host.attachShadow({ mode: "open" });
    const css = doc.createElement("style");
    css.textContent = `
      :host{--chat-avatar-size:52px;font:14px/1.4 system-ui,sans-serif;display:block}
      :host(.st-ai-chat-web),:host(.st-ai-chat-main),:host(.st-ai-chat-settings){
        position:fixed;
        right:12px;
        z-index:var(--st-z-index-sticky);
        --chat-avatar-max-top:max(0px,calc(100dvh - var(--chat-avatar-size) - ${bottomInset}px));
        --chat-anchor-top:clamp(min(${topInset}px,var(--chat-avatar-max-top)),var(--st-ai-chat-top,calc(100dvh - var(--chat-avatar-size) - ${defaultBottom}px)),var(--chat-avatar-max-top));
        top:var(--chat-anchor-top);
      }
      :host(.st-ai-chat-web[data-open]),:host([data-dragging]){z-index:var(--st-z-index-max)}
      :host(.st-ai-chat-friends){font:inherit;flex:none}
      details.friend-group{border-block-end:1px solid var(--st-color-border-normal)}
      .friend-group > summary{display:flex;align-items:center;gap:3px;min-block-size:32px;padding-inline:2px 12px;
        list-style:none;cursor:pointer;font-size:14px;color:var(--st-color-text-secondary-alt)}
      .friend-group > summary::-webkit-details-marker{display:none}
      .friend-group > summary:hover{background:var(--st-color-steam-blue-alpha-05)}
      .friend-group > summary:focus-visible{outline:2px solid var(--st-color-primary);outline-offset:-2px}
      .friend-group-icon{flex:none;inline-size:10px;text-align:center;color:var(--st-color-text-muted)}
      .friend-group-icon::before{content:"+"}
      .friend-group[open] .friend-group-icon{opacity:0}
      .friend-group[open] .friend-group-icon::before{content:"−"}
      .friend-group > summary:hover .friend-group-icon{opacity:1;color:var(--st-color-text-primary)}
      button{pointer-events:auto;cursor:pointer;font:inherit;color:var(--st-color-text-primary);background:var(--st-dialog-surface-raised);border:1px solid var(--st-dialog-border);border-radius:var(--st-control-radius);padding:7px 12px;}
      button:hover{background:var(--st-color-primary-surface-hover);border-color:var(--st-color-primary)}
      button:focus-visible{outline:2px solid var(--st-color-primary);outline-offset:2px}
      button.friend-entry{inline-size:100%;min-block-size:42px;box-sizing:border-box;display:flex;align-items:center;
        gap:6px;text-align:start;padding:2px 0 2px 12px;background:transparent;border:0;border-radius:0;color:#6dcff6}
      button.friend-entry:hover{background:rgba(36,52,64,.3)}
      button.friend-entry:focus-visible{outline-offset:-2px}
      .friend-entry img{flex:none;box-sizing:border-box;object-fit:cover;margin-inline:2px 4px;
        border:1px solid #383c43;box-shadow:2px 2px 8px 1px rgba(0,0,0,.3)}
      .friend-caption{min-inline-size:0;block-size:28px}
      .friend-caption > span,.friend-caption small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .friend-caption > span{font-size:14px;line-height:16px}
      .friend-caption small{color:#4c91ac;font-size:12px;line-height:18px;margin-block-start:-1px}
      button.avatar{position:relative;z-index:1;display:grid;place-items:center;box-sizing:border-box;
        width:var(--chat-avatar-size);height:var(--chat-avatar-size);padding:0;border:0;border-radius:50%;overflow:hidden;
        box-shadow:var(--st-dialog-panel-shadow)}
      button.avatar img{display:block;width:100%;height:100%;min-width:0;min-height:0;object-fit:cover}
      button.avatar::after{content:"";position:absolute;inset:0;box-sizing:border-box;border:1px solid var(--st-color-primary);
        border-radius:inherit;background:var(--st-color-white-alpha-06);opacity:0;pointer-events:none}
      button.avatar:hover::after{opacity:1}
      button.avatar{touch-action:none;user-select:none}
      button.avatar:not([aria-expanded="true"]){cursor:grab}
      :host([data-dragging]) button.avatar{cursor:grabbing}
      button.avatar:focus-visible{outline-offset:-2px}
      :host([data-ready]) button.avatar{visibility:hidden}
      :host([data-launcher-hidden]) :is(.dock,button.avatar){display:none}
      :host(.st-ai-chat-docked){--bubble-gap:11px;--bubble-lift:14px;--bubble-viewport-inset:18px;
        right:0;top:var(--bubble-viewport-inset);pointer-events:none}
      /* 保持商店头像的可点击区域，推荐异步载入时也避开靠上的设置栏。 */
      :host(.st-ai-chat-web.st-ai-chat-docked){--chat-dock-min-height:min(12em,calc(100dvh - var(--bubble-lift) - var(--bubble-viewport-inset)))}
      /* 前卡撑开 dock，头像随卡片一起停在最高可完整显示的位置。 */
      .dock{--dock-inset:12px;position:relative;display:flex;flex-direction:column;align-items:flex-end;justify-content:flex-end;
        inline-size:var(--chat-avatar-size);min-block-size:min-content;
        block-size:max(0px,var(--chat-dock-min-height,0px),calc(var(--chat-anchor-top) + var(--chat-avatar-size) - var(--bubble-lift) - var(--bubble-viewport-inset)))}
      button.avatar.dock-avatar{position:absolute;inset-inline-end:0;inset-block-end:calc(-1 * var(--bubble-lift));
        display:block;overflow:visible;border-radius:0;background:none;box-shadow:none;pointer-events:none;
        clip-path:inset(0 0 0 calc(-1 * var(--dock-inset)))}
      /* 裁切边界固定在窗沿，收回过程中继续保留右半边的可点击区域。 */
      button.dock-avatar::before{content:"";position:absolute;inset:0 0 0 calc(50% - 1px);pointer-events:auto}
      button.dock-avatar::after{display:none}
      button.dock-avatar:focus-visible{outline:none}
      button.dock-avatar:focus-visible img{outline:2px solid var(--st-color-primary);outline-offset:-2px;border-radius:50%}
      button.dock-avatar img{transform:translateX(50%);pointer-events:auto}
      .dock[data-preview] button.dock-avatar,:host([data-dragging]) button.dock-avatar{pointer-events:auto}
      .dock[data-preview] button.dock-avatar img,:host([data-dragging]) button.dock-avatar img{transform:translateX(calc(-1 * var(--dock-inset)))}
      .recommendations{--bubble-background:color-mix(in srgb,var(--st-color-white) 96%,var(--st-color-primary-light));
        --bubble-text:color-mix(in srgb,var(--st-color-black) 76%,var(--st-color-primary));
        --bubble-accent:color-mix(in srgb,var(--st-color-primary-accent) 76%,var(--bubble-text));
        --bubble-line:color-mix(in srgb,var(--bubble-text) 12%,var(--bubble-background));
        --bubble-tail-height:14px;
        --bubble-tail-inset:calc((var(--chat-avatar-size) - var(--bubble-tail-height)) / 2);
        position:relative;flex:none;margin-inline-end:calc(var(--chat-avatar-size) + var(--dock-inset) + var(--bubble-gap));
        inline-size:clamp(0px,calc(100dvw - var(--chat-avatar-size) - var(--dock-inset) - var(--bubble-gap) - var(--bubble-viewport-inset)),calc(230px - var(--bubble-gap)));
        pointer-events:none;visibility:hidden;opacity:0}
      .recommendations:not([data-content]){position:absolute;inset-inline-end:0;inset-block-end:0}
      .dock[data-preview] .recommendations:where([data-content]){visibility:visible;opacity:1}
      :host([data-dragging]) .recommendations,:host([data-open]) .recommendations{visibility:hidden;opacity:0}
      .recommendation-stack{position:relative}
      .recommendation-stack::before{content:"";position:absolute;inset:0;border-radius:14px;
        transform:rotate(5deg);background:linear-gradient(135deg,
          color-mix(in srgb,var(--st-color-steam-blue) 78%,var(--st-color-white)),var(--st-color-primary-accent));
        box-shadow:var(--st-shadow-panel-soft);pointer-events:none}
      .recommendation-face{position:relative;filter:drop-shadow(0 0 0.75px var(--bubble-line))}
      .recommendation-face::after{content:"";position:absolute;inset-inline-start:calc(100% - 4px);
        inset-block-end:calc(var(--bubble-tail-inset) - var(--bubble-lift));inline-size:15px;block-size:var(--bubble-tail-height);
        background:var(--bubble-background);
        clip-path:path("M0 0 H4 C4 3 8.5 4 13.6 6 C15.1 6.6 15.1 7.4 13.6 8 C8.5 10 4 11 4 14 H0 Z")}
      .recommendation-card{position:relative;max-block-size:max(0px,calc(100dvh - ${bottomInset}px - var(--bubble-lift) - var(--bubble-viewport-inset)));overflow:auto;
        box-sizing:border-box;border:1px solid transparent;border-radius:12px;background:var(--bubble-background);
        border-end-end-radius:min(12px,calc(var(--bubble-tail-inset) - var(--bubble-lift)));
        color:var(--bubble-text);pointer-events:auto}
      :host(.st-ai-chat-settings) .recommendations{--bubble-background:var(--st-dialog-surface);
        --bubble-text:var(--st-color-text-primary);--bubble-accent:var(--st-color-primary)}
      .recommendation-title{display:flex;align-items:center;gap:6px;padding:8px 12px;
        background:color-mix(in srgb,var(--st-color-primary-light) 21%,var(--bubble-background));
        color:var(--bubble-accent);font-weight:var(--st-font-weight-semibold)}
      .recommendation-title[hidden]{display:none}
      .recommendation-status{margin:0;padding:8px 12px;overflow-wrap:anywhere}
      .recommendation-title::before{content:"";flex:0 0 16px;block-size:16px;background:currentColor;
        mask:var(--recommendation-icon) center / contain no-repeat}
      .recommendation-question{display:block;
        box-sizing:border-box;width:calc(100% - 20px);margin-inline:10px;padding:8px 2px;
        border:0;border-radius:0;background:none;color:inherit;font-size:13px;text-align:start;overflow-wrap:anywhere;text-decoration:none}
      .recommendation-question + .recommendation-question{border-block-start:1px solid var(--bubble-line)}
      .recommendation-question:hover,.recommendation-question:focus-visible{background:color-mix(in srgb,var(--st-color-primary-light) 12%,var(--bubble-background));color:var(--bubble-accent)}
      .recommendation-question:focus-visible{outline-offset:-2px}
      .recommendation-preview{display:block;margin-block-start:3px;white-space:pre-wrap}
      iframe.recommendation-frame{display:block;height:min(var(--suggestions-height, 55px), max(55px, calc(100dvh - 170px)))}
      section{pointer-events:auto;position:fixed;inset:0 0 0 auto;width:min(480px,100vw);box-sizing:border-box;display:flex;border-inline-start:1px solid var(--st-dialog-border);background:var(--st-dialog-surface);box-shadow:var(--st-dialog-shadow);overflow:hidden}
      :host(.st-ai-chat-settings) section{width:var(--st-settings-chat-width,min(480px,100vw));inset-block-start:var(--st-settings-chat-top,0px)}
      iframe{width:100%;min-width:0;border:0}
      @media (prefers-reduced-motion:no-preference){
        button.avatar::after{transition:opacity var(--st-motion-fast)}
        .dock{--dock-slide-duration:${root.STTheme.durations.normal}}
        button.dock-avatar img{transition:transform var(--dock-slide-duration) ${root.STTheme.easings.standard}}
        .recommendations{transform:translateX(4px)}
        .dock[data-preview] .recommendations{transform:translateX(0);
          transition:opacity var(--st-motion-fast),transform var(--st-motion-fast),visibility 0s;
          transition-delay:var(--dock-slide-duration)}
        .dock[data-preview] button.dock-avatar:focus-visible + .recommendations,
        :host([data-dragging]) .recommendations,:host([data-open]) .recommendations{transition:none}
        .friend-group-icon{transition:opacity var(--st-motion-normal)}
        section{animation:st-ai-panel-enter 180ms ease-out}
        @keyframes st-ai-panel-enter{from{transform:translateX(100%)}}
      }
    `;
    const button = doc.createElement("button");
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    let nicknameLabel;
    if (avatarSrc) {
      button.className = friend ? "friend-entry" : "avatar";
      const image = doc.createElement("img");
      image.alt = "";
      image.width = image.height = friend ? 32 : 52;
      image.draggable = false;
      image.src = avatarSrc;
      button.append(image);
      if (friend) {
        const caption = doc.createElement("span");
        caption.className = "friend-caption";
        nicknameLabel = doc.createElement("span");
        const description = doc.createElement("small");
        description.textContent = root.STI18n.text("ai_chat_assistant", "Steam Buff AI 助手");
        caption.append(nicknameLabel, description);
        button.append(caption);
      }
    }
    let panel, view, feed, unbind, nickname, disposeSuggestions;
    let threadFocus, queuedThread, switchingView, canSelectThread = false;
    function setNickname(value) {
      nickname = chatNickname.normalize(value);
      if (nicknameLabel) {
        nicknameLabel.textContent = nickname;
        nicknameLabel.title = nickname;
      } else if (avatarSrc) {
        button.setAttribute("aria-label", nickname);
        button.title = nickname;
      } else button.textContent = nickname;
      panel?.setAttribute("aria-label", nickname);
      if (view) view.title = nickname;
    }
    setNickname(options.nickname);
    function close() {
      if (!panel) return;
      const target = threadFocus?.();
      unbind?.();
      panel.remove();
      panel = view = feed = unbind = null;
      threadFocus = queuedThread = switchingView = null;
      canSelectThread = false;
      host.removeAttribute("data-open");
      host.removeAttribute("data-ready");
      button.setAttribute("aria-expanded", "false");
      (target?.isConnected ? target : button).focus({ preventScroll: true });
      options.onClose?.();
    }
    shadow.append(css);
    if (friend) {
      const group = doc.createElement("details");
      group.className = "friend-group";
      group.open = initialGroupOpen;
      const summary = doc.createElement("summary");
      const icon = doc.createElement("span");
      icon.className = "friend-group-icon";
      icon.setAttribute("aria-hidden", "true");
      summary.append(icon, "AI");
      // Steam 的好友滚动区会把空格当成搜索输入。
      group.addEventListener("keydown", event => { if (event.key === " ") event.stopPropagation(); });
      summary.addEventListener("click", event => {
        // 在对应的点击中完成保存，关窗无需等待异步 toggle 事件。
        event.preventDefault();
        const nextOpen = !group.open;
        saveGroupOpen?.(nextOpen);
        group.open = nextOpen;
      });
      group.append(summary, button);
      shadow.append(group);
    } else if (recommendations) disposeSuggestions = mountSuggestions(
      doc, shadow, button, recommendationIconSrc, activate, recommendationSurface, recommendationFrameUrl,
    );
    else shadow.append(button);
    if (!open) button.setAttribute("aria-expanded", "false");
    const position = saveTop ? bindPosition(host, button, initialTop, saveTop) : null;
    function activate(suggestion) {
      if (open) { open(button, suggestion); return; }
      if (panel) {
        if (suggestion) { view.focus(); feed.send(suggestion); }
        else close();
        return;
      }
      showPanel(suggestion);
    }
    function showPanel(suggestion, threadId) {
      panel = doc.createElement("section");
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-label", nickname);
      panel.addEventListener("keydown", event => { if (event.key === "Escape") close(); });
      const target = new URL(url());
      if (recommendations) target.searchParams.set("recommendationSurface", recommendationSurface);
      if (threadId) target.searchParams.set("thread", threadId);
      view = frame(doc, target, appId?.(), nickname);
      if (variant === "settings") view.addEventListener("load", event => {
        if (event.currentTarget !== view) return;
        canSelectThread = true;
        selectQueuedThread();
      }, { once: true });
      const unbindClose = bindClose(view, close, () => host.setAttribute("data-ready", ""));
      const unbindAvatar = bindAvatar(view, () => {
        const avatar = doc.querySelector("#global_actions > a.user_avatar img:not(.profile_avatar_frame img)");
        return avatar?.currentSrc || avatar?.src;
      });
      feed = recommendations ? bindSuggestions(view, (error, item) => reportSuggestionFailure(error, button, item), true) : null;
      if (suggestion) feed.send(suggestion);
      unbind = () => { unbindClose(); unbindAvatar(); feed?.dispose(); };
      panel.append(view);
      shadow.append(panel);
      host.setAttribute("data-open", "");
      button.setAttribute("aria-expanded", "true");
      view.focus();
    }
    function selectQueuedThread() {
      if (!canSelectThread || switchingView || !queuedThread) return;
      const current = switchingView = view;
      const { id, focusTarget } = queuedThread;
      queuedThread = null;
      void (async () => {
        const selected = await current.contentWindow.STSettingsChat.openThread(id);
        if (!selected || view !== current) return;
        threadFocus = focusTarget;
        if (!queuedThread) current.focus({ preventScroll: true });
      })().catch(error => {
        if (view === current) options.reportThreadFailure(error);
      }).finally(() => {
        if (view !== current) return;
        switchingView = null;
        selectQueuedThread();
      });
    }
    function openThread(id, focusTarget) {
      if (!panel) {
        threadFocus = focusTarget;
        showPanel(undefined, id);
        return;
      }
      queuedThread = { id, focusTarget };
      selectQueuedThread();
    }
    button.addEventListener("click", event => {
      if (!event.isTrusted || position?.ignoreClick(event)) return;
      activate();
    });
    parent.insertBefore(host, before);
    return Object.freeze({
      host, button, setNickname,
      ...(variant === "settings" && {
        openThread,
        isOpen: () => Boolean(panel),
        setLauncherVisible: visible => host.toggleAttribute("data-launcher-hidden", !visible),
      }),
      dispose() {
        disposeSuggestions?.();
        position?.dispose();
        unbind?.();
        panel = view = feed = unbind = null;
        threadFocus = queuedThread = switchingView = null;
        canSelectThread = false;
        host.remove();
      },
    });
  }

  let webActive = false;
  /** 网页入口拥有独立生命周期，设置面板接管悬浮栏时仍保留该开关 */
  function watchWeb(runtime) {
    if (webActive ||
        !["https://store.steampowered.com", "https://steamcommunity.com"].includes(location.origin)) return;
    webActive = true;
    const key = "st.settings.ai-chat-web.enabled";
    const positionKey = "st.ai.chat.web-top";
    const owner = "settings:ai-chat-web";
    const recommendations = location.origin === root.STConfig.origin(root.STConfig.hosts.steamStore);
    const log = root.STLoggerFactory.createLogger("settings", "ai-chat-web");
    let entry, generation = 0;
    runtime.registerFeature({ domain: "settings", id: "ai-chat-web", settingsKey: "ai-chat-web",
      loadStrategy: "user-action", modes: ["web"], pageScope: ["steam-store", "steam-community"],
      dependencies: ["shared/settings-bus.js"], cost: "event-driven", dispose: true });
    async function update() {
      const request = ++generation;
      try {
        const values = await root.STSettingsBus.rawGet([key, positionKey, chatNickname.storageKey], {
          strict: true, owner, reason: "ai-chat-entry",
        });
        if (request !== generation) return;
        if (values[key] !== false) {
          if (entry) {
            entry.setNickname(values[chatNickname.storageKey]);
            return;
          }
          entry = mount({
            doc: document, parent: document.body, variant: "web",
            avatarSrc: chrome.runtime.getURL(recommendations ? "images/ai/launcher.png" : "images/ai/avatar.png"),
            recommendations,
            recommendationSurface: root.STClientEnvironment.isSteamClientPage() ? "steam-client" : "steam-web",
            recommendationIconSrc: recommendations ? chrome.runtime.getURL("images/tabler/message-question.svg") : undefined,
            reportSuggestionFailure(error, button, item) {
              log.error("chat-suggestion-delivery-failed", "推荐问题未送达聊天窗口", { error });
              if (button.isConnected) return root.STFeedback.show(button.getRootNode(), {
                message: root.STI18n.text("ai_chat_suggestion_delivery_failed", "无法确认推荐问题是否送达，请查看聊天窗口。") +
                  "\n" + suggestionIssue(item, error),
              });
            },
            nickname: values[chatNickname.storageKey],
            initialTop: values[positionKey],
            saveTop(top) {
              void root.STSettingsBus.rawSet({ [positionKey]: top }, { owner, reason: "ai-chat-entry-position" });
            },
            url: () => {
              const target = new URL(chrome.runtime.getURL("ai/chat.html?layout=web"));
              target.searchParams.set("parentOrigin", location.origin);
              return target.href;
            },
            appId: () => Number(/^\/app\/(\d+)(\/|$)/.exec(location.pathname)?.[1]),
          });
          root.STTheme.applyCssVariables(entry.host);
          runtime.markFeature({ domain: "settings", id: "ai-chat-web", status: "started" });
        } else {
          entry?.dispose();
          entry = null;
          runtime.markFeature({ domain: "settings", id: "ai-chat-web", status: "skipped", reason: "settings-disabled" });
        }
      } catch (error) {
        if (request !== generation) return;
        entry?.dispose();
        entry = null;
        runtime.markFeature({ domain: "settings", id: "ai-chat-web", status: "failed", reason: "mount-failed" });
        log.error("chat-entry-failed", "网页 AI 对话入口更新失败", { error });
      }
    }
    const subscription = root.STSettingsBus.subscribe(update, { owner, key: "setting", keys: [key, chatNickname.storageKey] });
    runtime.registerResource({ owner, key: "entry", type: "feature-lifecycle", dispose() {
      webActive = false;
      ++generation;
      subscription.dispose();
      entry?.dispose();
    } });
    if (document.body) void update();
    else runtime.listener(owner, "ready", document, "DOMContentLoaded", update, { once: true });
  }

  root.STAIChatLauncher = Object.freeze({ frame, bindClose, bindAvatar, bindSuggestions, suggestionIssue, mount, watchWeb });
})(globalThis);
