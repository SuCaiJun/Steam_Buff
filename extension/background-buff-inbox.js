/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 素材君客户端价格提醒入箱和确认
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";
  const { ensure, validRevision, call, rows, limits } = root.STBuff;
  const log = root.STLoggerFactory.createLogger("extension", "buff-inbox");
  const account = root.STBackgroundAccount;
  const IDLE = "st.buff.inbox.idle";
  const IDLE_MS = 10 * 60 * 1000;
  let flight, requested = false;
  let messages, nameMessages;
  // 服务工作线程不常驻语言包，只在实际产生消息时读取当前语言
  async function notificationText() {
    const locale = await root.STSettings.storage.getUiLocale({ strict: true });
    await root.STI18n.load(locale);
    const translate = root.STI18n.forLocale(locale);
    return (key, caption) => translate("buff_" + key, caption);
  }

  async function scope() {
    const view = await account.dispatch({ action: "read" });
    const ownerId = view.card ? root.STAuthSession.deviceOwner(view.card) : null;
    return { ...view, ownerId, buffEpoch: view.epoch + (ownerId ? ":member" : ":guest") };
  }

  function bind(manage) {
    nameMessages = root.STBackgroundMessages.register({
      id: "buff-names", title: "名称同步", icon: "images/features/store-title-custom-name.svg",
    });
    messages = root.STBackgroundMessages.register({
      id: "buff-prices", title: "价格提醒", icon: "images/features/price-history.svg",
      commands: {
        store(message) {
          const { type, id } = message.context;
          return { navigation: { url: root.STConfig.vendors.steamStore[type](id) } };
        },
        async manage() { await manage(); },
      },
    });
  }

  async function notification(item, owner, user, text) {
    ensure(["app", "sub", "bundle"].includes(item.item_type) && Number.isSafeInteger(item.item_id)
      && validRevision(item.notification_id) && typeof item.title === "string" && item.title.trim()
      && typeof item.body === "string" && item.body.trim(), "notifications/claim");
    return {
      id: "buff-price:" + await root.STAuthSession.hashText(user + ":" + item.notification_id),
      scope: "buff-account", buffOwner: owner, kind: "interactive", level: "success",
      title: item.title, body: item.body,
      context: { type: item.item_type, id: item.item_id },
      actions: [
        { id: "store", kind: "command", target: "store", icon: "view", label: text("store", "查看商店") },
        { id: "manage", kind: "command", target: "manage", icon: "view", label: text("manage", "管理监控") },
      ],
    };
  }

  function eligible(bound) {
    return bound.version === "V2" && bound.card?.permissions.priceMonitor && bound.card.pricesEnabled;
  }

  async function guard(bound) {
    const live = await scope();
    if (!eligible(live) || live.epoch !== bound.epoch || live.ownerId !== bound.ownerId)
      throw root.STBuff.ownerChanged();
  }

  // 提醒按账号和业务编号去重，消息正文不包含原名称、搜索词或设备凭据
  async function indexFailure(ownerId, job) {
    const id = await root.STAuthSession.hashText(ownerId + ":" + job.operation_id);
    const text = await notificationText();
    if ((await scope()).ownerId !== ownerId) throw root.STBuff.ownerChanged();
    await nameMessages.send({
      id: "buff-index:" + id, scope: "buff-account", buffOwner: ownerId, kind: "notification", level: "warning",
      title: text("indexTitle", "搜索索引未更新"),
      body: text("indexBody", "已保存的名称仍然有效，部分搜索结果可能暂时未更新。无需重新提交。"),
      details: [{ label: text("indexJob", "提交编号"), value: job.operation_id }],
    });
  }

  async function reportIncomplete(bound, failures) {
    const id = await root.STAuthSession.hashText(JSON.stringify([bound.ownerId, failures]));
    const text = await notificationText();
    const labels = {
      template_invalid: text("templateInvalid", "提醒内容生成失败"),
      not_found: text("noNotification", "提醒不存在"),
      conflict: text("ackConflict", "确认状态已变化"),
    };
    await guard(bound);
    await messages.send({
      id: "buff-incomplete:" + id, scope: "buff-account", buffOwner: bound.ownerId,
      kind: "interactive", level: "warning", title: text("partialInbox", "部分提醒接收未完成"),
      body: text("checkInbox", "请查看以下提醒的接收状态，已收到的消息会保留。"),
      details: failures.map(row => ({ label: labels[row.code], value: row.notification_id })),
      actions: [{ id: "manage", kind: "command", target: "manage", icon: "view", label: text("manage", "管理监控") }],
    });
    log.warn("buff-inbox-partial", "部分价格提醒接收未完成", { count: failures.length });
  }

  async function confirm(bound, ids) {
    const failures = [];
    for (let start = 0; start < ids.length; start += limits.notifications) {
      const notification_ids = ids.slice(start, start + limits.notifications);
      await guard(bound);
      const ack = await call(bound, "notifications/ack", { notification_ids });
      const remaining = new Set(notification_ids);
      ensure(Array.isArray(ack.received) && Array.isArray(ack.failed)
        && ack.received.every(id => remaining.delete(id))
        && ack.failed.every(row => remaining.delete(row.notification_id) && ["not_found","conflict"].includes(row.code))
        && !remaining.size, "notifications/ack", ack);
      failures.push(...ack.failed);
    }
    return failures;
  }

  async function collect(force) {
    const bound = await scope();
    if (!eligible(bound)) return;
    const key = bound.buffEpoch + ":" + bound.ownerId;
    const idle = (await chrome.storage.session.get(IDLE))[IDLE];
    if (!force && idle && idle.key === key && idle.until > Date.now()) return;
    if (idle) await chrome.storage.session.remove(IDLE);
    const cursors = new Set();
    let incomplete = 0;
    let cursor, active = false;
    const started = Date.now();
    do {
      const page = await call(bound, "notifications/claim", cursor ? { cursor } : {});
      const items = rows(page, "notifications/claim");
      ensure(Array.isArray(page.failed) && page.failed.every(item => validRevision(item.notification_id)
        && item.code === "template_invalid") && typeof page.idle === "boolean", "notifications/claim", page);
      if (page.profile_id === null) {
        ensure(bound.card.archive === null && !items.length && !page.has_more && !page.failed.length, "notifications/claim", page);
      } else {
        ensure(validRevision(page.profile_id) && page.profile_id !== "0"
          && (bound.card.archive === null || page.profile_id === bound.card.archive), "notifications/claim", page);
      }
      let failures = [];
      if (items.length) {
        const ids = items.map(item => item.notification_id);
        const unique = new Set(ids);
        ensure(unique.size === ids.length && page.failed.every(item => !unique.has(item.notification_id)), "notifications/claim", page);
        const text = await notificationText();
        const batch = await Promise.all(items.map(item => notification(item, bound.ownerId, page.profile_id, text)));
        await guard(bound);
        await messages.sendMany(batch);
        failures = await confirm(bound, ids);
        active = true;
      }
      if (page.failed.length || failures.length) {
        active = true;
        // 模板失败的消息不在确认集合中。将两种失败合成一条按账号和失败明细去重的警告
        await reportIncomplete(bound, [...page.failed, ...failures]);
        incomplete += page.failed.length + failures.length;
      }
      if (!page.has_more) {
        if (page.idle && !active && !requested) {
          await guard(bound);
          await chrome.storage.session.set({ [IDLE]: { key, until: started + IDLE_MS } });
        }
        break;
      }
      ensure(!page.idle && typeof page.next_cursor === "string" && page.next_cursor && !cursors.has(page.next_cursor), "notifications/claim", page);
      cursors.add(page.next_cursor);
      cursor = page.next_cursor;
    } while (true);
    if (incomplete) return { ok: false, reason: "partial", count: incomplete };
  }

  /** 复用名称同步闹钟。正在收件时的手动刷新或改规则合并为一次后续核对 */
  function receive(force = false) {
    if (flight) {
      if (force) requested = true;
      return flight;
    }
    flight = collect(force).catch(error => {
      if (error.code !== "disabled" && error.code !== "owner-changed")
        log.warn("buff-inbox-failed", "本次价格提醒接收未完成", { error, requestId: error.requestId });
      return { ok: false, reason: error.code, requestId: error.requestId };
    }).finally(() => {
      flight = null;
      if (requested) {
        requested = false;
        return receive(true);
      }
    });
    return flight;
  }

  root.STBuffInbox = Object.freeze({ bind, receive, scope, indexFailure });
})(globalThis);
