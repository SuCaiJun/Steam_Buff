/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设备账号概览、当前权益与官方成长档位对比
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const log = root.STLoggerFactory.createLogger("settings", "account");
  const account = key => root.STI18n.t("settings.account." + key);
  const tr = (key, params) => root.STI18n.t("settings.account.device." + key, params);
  const labels = {
    customNames: "device.gameNames", dlcNames: "device.dlcNames", gameNotes: "feature.gameNotes.name",
    searchSuggestions: "feature.searchSuggestions.name", priceMonitor: "feature.priceAlerts.name",
    cloudNameFetch: "fetchNames", workflowAdvanced: "advanced", settingsCloud: "cloud",
  };

  function node(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function icon(name) {
    const el = node("span", "db-icon");
    el.setAttribute("aria-hidden", "true");
    el.style.maskImage = 'url("' + root.chrome.runtime.getURL("images/tabler/" + name + ".svg") + '")';
    return el;
  }

  function button(label, cls, glyph) {
    const el = node("button", cls, label);
    el.type = "button";
    if (glyph) el.prepend(icon(glyph));
    return el;
  }

  function action(key, text, cls = "db-link", glyph) {
    const el = button(text, cls, glyph);
    el.dataset.authAction = key;
    return el;
  }

  const tiered = card => card.membership !== null && card.membership.count > 1;
  const number = n => n.toLocaleString(root.STI18n.intlLocale());
  const digits = n => number(BigInt(n));
  const source = card => card.profile === null ? tr("pending") : !card.vip ? card.profile
    : tr(card.independent ? "independent" : "base");

  function validity(kind, end) {
    if (kind !== "limited") return tr(kind);
    const time = new Date(end * 1000).toLocaleString(root.STI18n.intlLocale(), {
      year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    });
    return tr("expires", { time });
  }

  function badges(card) {
    const line = node("span", "db-badges");
    const m = card.membership;
    const tag = node("span", m ? "db-buff" : "db-ordinary", m ? m.name : account("normalUser"));
    if (m) tag.prepend(icon("tag-star"));
    line.append(tag);
    if (tiered(card) && m.tier) line.append(node("span", "db-tier", m.tier.name));
    return line;
  }

  function identity(card) {
    const area = node("div", "db-identity");
    const avatar = node("div", "db-avatar");
    if (card.user.avatar) {
      const image = node("img");
      image.alt = "";
      image.referrerPolicy = "no-referrer";
      image.src = card.user.avatar;
      avatar.append(image);
    } else avatar.textContent = Array.from(card.user.name.trim())[0] || "S";
    const user = node("div", "db-person");
    const head = node("div", "db-name");
    head.append(node("strong", "", card.user.name), badges(card));
    const uid = button("UID " + card.user.id, "db-copy");
    uid.dataset.userCopy = card.user.id;
    uid.title = account("copyUserId");
    uid.setAttribute("aria-label", uid.title + " " + card.user.id);
    uid.append(icon("copy"));
    const meta = node("div", "db-meta");
    meta.append(uid, node("span", "", root.STAccountSession.label("V2")));
    user.append(head, meta);
    const state = node("div", "db-state");
    if (card.vip) {
      state.append(node("span", "", card.profile + " · " + source(card)),
        node("span", "db-expiry", validity(card.membership.validity, card.expires)));
    } else if (source(card) !== account("normalUser")) state.append(node("span", "", source(card)));
    area.append(avatar, user, state);
    return area;
  }

  function bar(name, value, max) {
    const el = node("progress", "db-bar");
    el.max = max;
    el.value = value;
    el.setAttribute("aria-label", name);
    return el;
  }

  function progress(m) {
    const row = node("div", "db-growth");
    const head = node("div", "db-line");
    head.append(node("span", "", tr("growth")), node("b", "", digits(m.growth)));
    const view = action("current-tiers", tr("viewTiers"));
    view.append(icon("chevron-right"));
    head.append(view);
    row.append(head);
    // 非连续区间没有可解释的升级百分比，保留下档距离
    if (m.tier && m.next && m.tier.to === m.next.from) {
      const start = BigInt(m.tier.from);
      const pct = (BigInt(m.growth) - start) * 10000n / (BigInt(m.next.from) - start);
      row.append(bar(tr("growth"), Number(pct), 10000));
    }
    const detail = m.next ? tr("gap", { next: m.next.name, amount: number(BigInt(m.next.from) - BigInt(m.growth)) })
      : tr(m.tier ? "highest" : "outside");
    row.append(node("small", "", detail));
    return row;
  }

  const counted = { customNames: "tag", dlcNames: "tags", gameNotes: "notebook", searchSuggestions: "search" };
  const switches = ["priceMonitor", "cloudNameFetch", "workflowAdvanced", "settingsCloud"];
  const feeds = ["api", "catalog", "priceFeed"];

  // 展示状态和业务门禁分离，首页、当前权益、档位对比共用一套状态与文案
  function stateOf(key, plan, prices) {
    if (key === "settingsCloud") return "unsupported";
    if (!plan) return "unknown";
    if ((key === "priceMonitor" || key === "priceFeed") && prices === false) return "servicePaused";
    if (feeds.includes(key)) {
      const { api } = plan;
      if (!api) return "unconfigured";
      if (!api.enabled) return "paused";
      return key === "api" || (key === "priceFeed" ? api.prices : api.catalog) ? "enabled" : "locked";
    }
    if (!plan.permissions || key === "dlcNames" && plan.dlcNames === null) return "unconfigured";
    return plan.permissions[key] ? "enabled" : "locked";
  }

  const labelOf = key => key === "priceMonitor" || key === "workflowAdvanced" || !Object.hasOwn(labels, key)
    ? tr(key) : account(labels[key]);
  const statusText = state => state === "locked" ? account("notEnabled") : tr(state);
  const tone = state => state === "enabled" ? "db-yes" : state === "locked" ? "db-no" : "db-muted";

  function badge(key, state) {
    if (state === "locked") {
      const link = action("feature-ways", statusText(state), "db-link db-lock", "lock");
      link.dataset.benefit = key;
      link.title = account("benefits.ways");
      link.setAttribute("aria-label", [labelOf(key), statusText(state), link.title].join(" · "));
      return link;
    }
    const value = node("span", "db-status " + tone(state), statusText(state));
    if (state === "enabled") value.prepend(icon("circle-check"));
    return value;
  }

  function permissions(keys, plan, prices) {
    const list = node("div", "db-options");
    for (const key of keys) {
      const item = node("div", "db-option");
      item.append(node("span", "", labelOf(key)), badge(key, stateOf(key, plan, prices)));
      list.append(item);
    }
    return list;
  }

  function usageCell(key, card, plan) {
    const daily = key === "searchSuggestions";
    const name = daily ? account("dailySearch") : labelOf(key);
    const cell = node("div", "db-cell");
    cell.dataset.counter = key;
    const title = node("div", "db-line", name);
    title.prepend(icon(counted[key]));
    const total = node("div", "db-total");
    cell.append(title, total);
    const state = stateOf(key, plan, card?.pricesEnabled);
    if (state !== "enabled") {
      total.append(badge(key, state));
      if (!daily && card && card.usage && (card.usage[key].used || card.usage[key].pending)) {
        const retained = node("small", "", card.usage[key].pending
          ? tr("usagePending") : tr("retained", { amount: number(card.usage[key].used) }));
        if (key === "gameNotes") {
          const view = node("a", "db-link", tr("viewNotes"));
          view.href = "?category=my-notes";
          view.dataset.centerAction = "open-cat";
          view.dataset.target = "my-notes";
          retained.append(" · ", view);
        }
        cell.append(retained);
      }
      return cell;
    }
    const item = card.usage[key];
    if (item.pending) {
      cell.append(node("small", "", tr("usagePending")));
      return cell;
    }
    const used = daily ? item.dailyUsed : item.used;
    const max = plan[key];
    total.append(node("strong", "", number(used)), " / " + (max < 0 ? account("benefits.unlimited") : number(max)));
    if (max > 0) cell.append(bar(name, Math.min(used, max), max));
    if (max >= 0 && used >= max) {
      cell.classList.add("db-spent");
      cell.append(node("small", "db-warning", used > max && !daily
        ? tr("exceeded", { amount: number(used - max) }) : tr(daily ? "dailyFull" : "full")));
    }
    return cell;
  }

  function usage(card, verifiedAt) {
    const section = node("section", "db-section db-features");
    const head = node("div", "db-line db-quota-head");
    head.append(node("h2", "", tr("featureUsage")));
    if (card) head.append(node("span", "db-updated", tr("lastChecked", { time: clock(verifiedAt) })));
    const cells = node("div", "db-grid");
    const plan = card && currentPlan(card);
    for (const key of Object.keys(counted)) cells.append(usageCell(key, card, plan));
    section.append(head, cells, permissions(switches, plan, card?.pricesEnabled));
    return section;
  }

  function clock(value, date = false, zone) {
    return new Date(value).toLocaleString(root.STI18n.intlLocale(), {
      ...(date && { month: "short", day: "numeric", timeZoneName: "short" }), timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    });
  }

  function meterOf(scope) {
    if (scope.meter) return scope.meter;
    return scope.card && { at: scope.verifiedAt, balance: scope.card.apiQuota };
  }

  function balanceCell(name, limit, left, used, hint) {
    const cell = node("div", "db-cell");
    const header = node("div", "db-line", name);
    const remaining = node("span", "db-left", tr("left", { amount: number(left) }));
    header.append(remaining);
    const total = node("div", "db-total");
    total.append(node("strong", "", used === null ? tr("full") : number(used)), " / " + number(limit));
    cell.append(header, total);
    if (limit > 0) cell.append(bar(name, limit - left, limit));
    if (!left) cell.classList.add("db-spent");
    else if (left <= limit * 0.2) cell.classList.add("db-near");
    if (used > limit) cell.append(node("small", "db-over", tr("overCalls", { amount: number(used - limit) })));
    if (hint) cell.append(node("small", "", hint));
    return cell;
  }

  // 限流恢复由服务器给出的可重试时间决定。释放一条占位不代表两个窗口都已可用
  function retryDelay(meter) {
    return meter.at + Date.parse(meter.retryAt) - meter.serverTime * 1000 - Date.now();
  }

  function paintMeter(host, meter) {
    const body = host.querySelector(".db-meter-body");
    const time = host.querySelector(".db-updated");
    time.textContent = meter?.interrupted ? tr("interrupted") : meter?.at ? tr("updated", { time: clock(meter.at) }) : "";
    const notice = host.querySelector(".db-limit");
    const reason = !meter ? tr("unavailable") : meter.disabled ? root.STI18n.t("buff_apiDisabled") :
      !meter.limitType ? "" : retryDelay(meter) <= 0 ? tr("retryReady")
        : tr("limit_" + meter.limitType, { time: clock(meter.retryAt, true) });
    if (notice.textContent !== reason) notice.textContent = reason;
    if (!meter?.balance) {
      body.replaceChildren();
      return;
    }
    const q = meter.balance;
    // 到时提示重绘时沿用服务端时钟偏差，不再把已过的释放时刻标成下一次
    const now = Date.now() + (meter.serverTime ? meter.serverTime * 1000 - meter.at : 0);
    const release = q.nextReleaseAt && Date.parse(q.nextReleaseAt) > now
      ? tr("release", { time: clock(q.nextReleaseAt) }) : "";
    const reset = Date.parse(q.resetAt) > now ? tr("reset", { time: clock(q.resetAt, true, "Asia/Shanghai") }) : "";
    body.replaceChildren(balanceCell(tr("window"), q.window, q.windowLeft, q.windowUsed, release),
      balanceCell(tr("daily"), q.daily, q.dailyLeft, q.dailyUsed, reset));
  }

  function meterPanel(scope, compact = false) {
    const panel = node("section", compact ? "db-quota db-compact" : "db-section db-quota");
    const head = node("div", "db-line db-quota-head");
    head.append(node(compact ? "h3" : "h2", "", tr("quota")), node("span", "db-updated"));
    if (!compact) {
      const details = action("buffUsage", tr("details"));
      details.append(icon("arrow-up-right"));
      head.append(details);
    }
    const status = node("div", "db-limit");
    status.setAttribute("role", "status");
    panel.append(head, status, node("div", "db-grid db-meter-body"));
    paintMeter(panel, meterOf(scope));
    return panel;
  }

  // 只更新额度区域，避免重绘导致丢失对比选择、滚动位置或编辑焦点
  function subscribe(panel, features, rt) {
    const epoch = rt.scope.epoch;
    const port = root.chrome.runtime.connect({ name: "buff-quota:" + epoch });
    let timer;
    function schedule(meter) {
      clearTimeout(timer);
      if (!meter?.limitType) return;
      const delay = retryDelay(meter);
      if (delay <= 0) return;
      // 仅改变到时提示，余额与业务重试仍由用户下一次请求确认
      timer = setTimeout(() => {
        if (!panel.isConnected || rt.scope.epoch !== epoch) return;
        paintMeter(panel, meter);
        rt.onQuota?.(meter);
      }, delay);
    }
    schedule(rt.scope.meter);
    port.onMessage.addListener(meter => {
      if (!panel.isConnected || rt.scope.epoch !== epoch || meter.epoch !== epoch) return;
      if (meter.feature) {
        const key = meter.feature;
        const card = rt.center;
        if (!card?.usage || rt.scope.verifiedAt !== meter.verifiedAt) return;
        const plan = currentPlan(card);
        if (plan[key] !== meter.quota) return;
        const cell = features.querySelector('[data-counter="' + key + '"]');
        const item = key === "searchSuggestions" ? { dailyUsed: meter.used } : meter;
        const updated = usageCell(key, { usage: { [key]: item } }, plan);
        // 保留未开通时的可聚焦入口，只替换已保留条数
        if (cell.querySelector(".db-lock")) {
          const retained = cell.querySelector("small");
          const next = updated.querySelector("small");
          if (retained && next) retained.firstChild.textContent = next.firstChild.textContent;
          else if (next) cell.append(next);
          else if (retained) {
            if (retained.contains(panel.getRootNode().activeElement)) cell.querySelector(".db-lock").focus();
            retained.remove();
          }
        } else cell.replaceWith(updated);
        return;
      }
      // API 已明确停用时，旧用量通知不能把停用提示改回限流倒计时
      if ((!rt.scope.card && rt.scope.meter?.disabled) || rt.scope.meter?.at > meter.at) return;
      schedule(meter);
      rt.scope.meter = meter;
      paintMeter(panel, meter);
      rt.onQuota?.(meter);
    });
    // 后台休眠或重启后不主动唤醒，保留上次读数，用户可用原位刷新重新订阅
    port.onDisconnect.addListener(() => {
      if (!panel.isConnected || rt.scope.epoch !== epoch) return;
      const stopped = { ...meterOf(rt.scope), interrupted: true };
      rt.scope.meter = stopped;
      schedule(stopped);
      paintMeter(panel, stopped);
      rt.onQuota?.(stopped);
    });
    return () => { clearTimeout(timer); port.disconnect(); };
  }

  /** 使用设置中心的挂载与释放时机，仅已登录的 V2 账号页订阅后台回执 */
  function prepare(body, rt) {
    const previous = body.getRootNode().activeElement;
    const restore = previous?.closest(".v2-account") ? previous : null;
    return () => {
      const host = body.querySelector(".v2-account");
      const card = rt.center;
      const section = node("section", "db-section db-profile");
      const controls = node("div", "db-buttons");
      const sync = button(account(rt.centerBusy ? "syncing" : "refresh"), "db-secondary", "refresh");
      sync.dataset.centerAction = "refresh-center";
      sync.disabled = rt.centerBusy;
      const portal = action("buffAccount", tr("portal"));
      portal.append(icon("arrow-up-right"));
      if (card) {
        section.append(identity(card));
        if (tiered(card)) section.append(progress(card.membership));
        controls.append(action("current-rights", tr("rights"), "db-primary", "shield-check"));
      } else {
        section.append(node("div", "db-message", rt.centerBusy ? account("syncing") : tr("unverified")));
      }
      controls.append(sync);
      if (card) controls.append(action("current-ways", account("benefits.ways")));
      controls.append(portal);
      section.append(controls);
      host.append(section);
      const features = usage(card, rt.scope.verifiedAt);
      host.append(features);
      const quota = meterPanel(rt.scope);
      const access = rt.scope.meter?.disabled ? { api: { enabled: false } } : card && currentPlan(card);
      quota.append(permissions(feeds, access, card ? card.pricesEnabled : undefined));
      host.append(quota);
      const manage = node("section", "db-section");
      const head = node("div", "db-line db-manage");
      head.append(node("h2", "", tr("manage")), action("logout", account("logout"), "db-exit", "logout"));
      const links = node("div", "db-links");
      for (const [key, glyph] of [["devices", "device-gamepad-2"], ["authEvents", "clock"], ["grants", "shield"], ["migration", "arrows-join"]]) {
        const link = action(key, account(key === "authEvents" ? "events" : key), "db-nav", glyph);
        link.append(icon("arrow-up-right"));
        links.append(link);
      }
      manage.append(head, links);
      host.append(manage);
      if (restore) {
        const action = restore.dataset.authAction;
        const target = restore.dataset.benefit ? host.querySelector('[data-benefit="' + restore.dataset.benefit + '"]')
          : action ? host.querySelector('[data-auth-action="' + action + '"]')
          : restore.hasAttribute("data-user-copy") ? host.querySelector("[data-user-copy]") : sync;
        target?.focus({ preventScroll: true });
      }
      return subscribe(quota, features, rt);
    };
  }

  function currentPlan(card) {
    if (card.usage === null) return { permissions: null, api: card.apiQuota };
    return { permissions: card.permissions, customNames: card.usage.customNames.quota, dlcNames: card.usage.dlcNames.quota,
      gameNotes: card.usage.gameNotes.quota, searchSuggestions: card.usage.searchSuggestions.dailyQuota, api: card.apiQuota };
  }

  function rowValues(p, prices) {
    const rows = [];
    for (const key of [...Object.keys(labels), ...feeds]) {
      const state = stateOf(key, p, prices);
      let value = statusText(state);
      if (state === "enabled" && Object.hasOwn(counted, key)) {
        value = p[key] < 0 ? account("benefits.unlimited")
          : tr(key === "searchSuggestions" ? "perDay" : "items", { amount: number(p[key]) });
      }
      rows.push([labelOf(key), value, state]);
      if (key === "api") {
        for (const field of ["window", "daily"]) {
          rows.push([tr(field), p.api ? tr("calls", { amount: number(p.api[field]) }) : "—", "amount"]);
        }
      }
    }
    return rows;
  }

  function currentRights(card, scope) {
    const area = node("div", "account-rights");
    const heading = node("div", "db-caption");
    heading.append(badges(card));
    if (card.vip || source(card) !== account("normalUser")) heading.append(node("span", "", source(card)));
    if (card.vip) heading.append(node("span", "", validity(card.membership.validity, card.expires)));
    area.append(heading);
    const grid = node("div", "db-perks");
    const features = node("section"), api = node("section");
    features.append(node("h3", "", tr("features")));
    api.append(node("h3", "", tr("apiRights")));
    const rows = rowValues(currentPlan(card), card.pricesEnabled);
    for (const [i, [name, value, state]] of rows.entries()) {
      const row = node("div", "db-perk");
      row.append(node("span", "", name), node("strong", tone(state), value));
      (i < Object.keys(labels).length ? features : api).append(row);
    }
    grid.append(features, api);
    area.append(grid, meterPanel(scope, true));
    return area;
  }

  function range(tier) {
    if (!tier) return "—";
    return tier.to === null ? tr("from", { amount: digits(tier.from) })
      : digits(tier.from) + " – " + number(BigInt(tier.to) - 1n);
  }

  function comparisonTable(card, info) {
    const area = node("div", "db-comparison");
    const bar = node("div", "db-toolbar");
    const select = node("select", "db-select");
    const base = tr("base");
    select.add(new Option(base, "-1"));
    info.tiers.forEach((item, i) => {
      if (i !== info.current) select.add(new Option(item.name, String(i)));
    });
    select.value = String(info.next);
    const check = node("input");
    check.type = "checkbox";
    const target = node("label", "", tr("target"));
    target.append(select);
    const different = node("label", "", account("benefits.different"));
    different.prepend(check);
    bar.append(target, different);
    const table = node("table", "db-table");
    const head = table.createTHead(), body = table.createTBody();
    const m = card.membership;
    const fixed = [rowValues(info.ordinary, card.pricesEnabled), rowValues(currentPlan(card), card.pricesEnabled)];
    function redraw() {
      const i = Number(select.value);
      const tier = i < 0 ? null : info.tiers[i];
      const override = tier !== null && tier.benefits !== null;
      const chosen = override ? tier.benefits : info.base;
      const title = node("tr");
      for (const name of [tr("item"), account("normalUser"), m.tier ? m.tier.name : m.name, tier ? tier.name : base]) {
        const th = node("th", "", name);
        th.scope = "col";
        title.append(th);
      }
      title.children[2].append(node("small", "", tr("current")));
      head.replaceChildren(title);
      const rows = node("tbody");
      function add(label, values, states) {
        const row = node("tr");
        const th = node("th", "", label);
        th.scope = "row";
        row.append(th);
        values.forEach((text, i) => row.append(node("td", states ? tone(states[i]) : "", text)));
        rows.append(row);
      }
      add(tr("range"), ["—", range(m.tier), range(tier)]);
      add(tr("source"), [tr("normal"), source(card), override ? tr("independent") : base]);
      const compared = rowValues(chosen, card.pricesEnabled);
      // 普通用户仅作参照，差异以当前档和所选档的实际权益计算
      let count = 0;
      compared.forEach(([name, value], index) => {
        const now = fixed[1][index][1];
        if (check.checked && now === value) return;
        add(name, [fixed[0][index][1], now, value], [fixed[0][index][2], fixed[1][index][2], compared[index][2]]);
        count++;
      });
      if (!count) {
        const cell = rows.insertRow().insertCell();
        cell.colSpan = 4;
        cell.textContent = tr("same");
      }
      body.replaceChildren(...rows.children);
    }
    select.addEventListener("change", redraw);
    check.addEventListener("change", redraw);
    redraw();
    area.append(bar, table);
    return area;
  }

  function otherGroups(items) {
    const list = node("section", "db-others");
    list.append(node("h3", "", tr("others")));
    for (const item of items) {
      const row = node("div", "db-perk");
      row.append(node("strong", "", item.name), node("span", "", validity(item.validity, item.expires)));
      list.append(row);
    }
    return list;
  }

  async function ways(shadow, ctx, rt, feature) {
    const line = node("div", "db-line");
    function update(card) {
      line.replaceChildren();
      line.hidden = !card;
      if (!card) return;
      line.append(badges(card));
      if (card.vip) line.append(node("span", "", validity(card.membership.validity, card.expires)));
    }
    update(rt.center);
    rt.onDeviceCard = update;
    try {
      return await ctx.dialog(shadow, {
        native: true, className: "db-ways", title: account("benefits.ways"),
        render(body) {
          if (feature) body.append(node("h3", "", labelOf(feature)));
          body.append(line, node("p", "", tr("waysHint")));
        },
        actions: [{ id: "donate", label: tr("donate") }, { id: "buffAccount", label: tr("portal"), primary: true }],
      });
    } finally {
      rt.onDeviceCard = null;
    }
  }

  /** 当前权益直接读取已核验快照。仅用户要求对比或查看其他组时发起一次本人查询 */
  async function show(shadow, ctx, rt, action, feature) {
    let card = rt.center;
    if (action === "current-ways" || action === "feature-ways") return ways(shadow, ctx, rt, feature);
    const bound = rt.scope;
    let verifiedAt = bound.verifiedAt;
    const tabs = node("div", "db-tabs");
    const selected = button(tr("currentRights"), "db-tab");
    const compare = button(tr("compare"), "db-tab");
    tabs.append(selected, compare);
    const panel = node("div", "db-panel");
    const status = node("div", "db-message");
    status.setAttribute("role", "status");
    const others = button(tr("loadOthers"), "db-link");
    const retry = button(root.STI18n.t("common.retry"), "db-secondary");
    let info = null, loading = false, failed = false, comparing = action === "current-tiers";
    let table;
    function render() {
      const multi = tiered(card);
      if (!multi) comparing = false;
      tabs.hidden = !multi || failed;
      // 对比暂时不可用时展示已核验的权益，重试成功后回到用户选择的对比页
      const showComparison = comparing && (loading || info !== null);
      selected.setAttribute("aria-pressed", String(!showComparison));
      compare.setAttribute("aria-pressed", String(showComparison));
      if (comparing && info && !table) table = comparisonTable(card, info);
      panel.replaceChildren();
      if (failed) return;
      if (!showComparison) panel.append(currentRights(card, rt.scope));
      else if (table) panel.append(table);
      if (info && info.other.length) panel.append(otherGroups(info.other));
      else if (!comparing && card.hasOtherGroups && !loading && !info) panel.append(others);
    }
    async function load() {
      if (loading || info) return;
      loading = true;
      retry.hidden = true;
      status.textContent = root.STI18n.t("common.loading");
      render();
      const operationId = root.STLoggerFactory.createOperationId();
      try {
        const fresh = await root.STAccountSession.call("comparison", bound, { operationId });
        if (!panel.isConnected || bound.epoch !== rt.scope.epoch) return;
        if (fresh.epoch !== bound.epoch || !fresh.card || fresh.card.owner !== card.owner) throw new Error(account("accountSwitched"));
        info = fresh.comparison;
        delete fresh.comparison;
        verifiedAt = fresh.verifiedAt;
        rt.scope = fresh;
        rt.center = card = fresh.card;
        rt.centerError = "";
        failed = false;
        status.textContent = "";
      } catch (error) {
        if (!panel.isConnected || bound.epoch !== rt.scope.epoch) return;
        log.error("account-comparison-failed", "获取档位对比失败", { error, operationId, requestId: error.requestId });
        status.textContent = root.STAccountSession.reason(error.code) || error.message;
        // 账号页的存储通知负责更新和撤下快照，查询失败本身不改变当前权益
        failed = !rt.center;
        if (failed) rt.centerError = status.textContent;
        else card = rt.center;
        retry.hidden = false;
      } finally {
        loading = false;
        if (panel.isConnected && bound.epoch === rt.scope.epoch) render();
      }
    }
    retry.hidden = true;
    retry.addEventListener("click", load);
    others.addEventListener("click", load);
    selected.addEventListener("click", () => { comparing = false; render(); });
    compare.addEventListener("click", () => {
      comparing = true;
      render();
      void load();
    });
    const dialog = ctx.dialog(shadow, {
      native: true, title: tr("rights"), className: "db-dialog",
      render(body) { body.append(tabs, panel, status, retry); render(); },
      initial: () => tabs.hidden ? null : comparing ? compare : selected,
      actions: [{ id: "ways", label: account("benefits.ways") },
        { id: "close", label: root.STI18n.t("common.close"), primary: true }],
    });
    // 在当前弹窗复用设置页的账号存储通知。有效期结束立即收起，重新核验后不沿用之前的对比表
    rt.onDeviceCard = next => {
      if (loading || !panel.isConnected || bound.epoch !== rt.scope.epoch) return;
      if (!next) {
        if (!failed) root.STSettingsDialogs.cancel();
        return;
      }
      // 当前请求的存储通知可能晚于接口响应，不能因此清掉刚刚取回的对比
      if (!failed && rt.scope.verifiedAt === verifiedAt) return;
      verifiedAt = rt.scope.verifiedAt;
      card = next;
      info = table = null;
      comparing = failed = false;
      status.textContent = rt.centerError = "";
      retry.hidden = true;
      render();
    };
    rt.onQuota = meter => {
      const host = panel.querySelector(".db-quota");
      if (host) paintMeter(host, meter);
    };
    let answer;
    try {
      if (comparing) void load();
      answer = await dialog;
    } finally {
      rt.onDeviceCard = null;
      rt.onQuota = null;
    }
    if (answer === "ways" && rt.scope.epoch === bound.epoch) return ways(shadow, ctx, rt);
    return answer;
  }

  root.STDeviceBenefits = Object.freeze({ prepare, show });
})(globalThis);
