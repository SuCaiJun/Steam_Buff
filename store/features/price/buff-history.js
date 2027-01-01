/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : Steam Buff 商店分区报价、变价记录与价格提醒
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const api = root.STBuff;
  const prices = root.STBuffPrices;
  const log = root.STLoggerFactory.createLogger("store", "buff-history");
  let active;

  function node(tag, text) {
    const value = document.createElement(tag);
    if (text !== undefined) value.textContent = text;
    return value;
  }

  function button(text, run) {
    const value = node("button", text);
    value.type = "button";
    value.addEventListener("click", run);
    return value;
  }

  const money = (amount, market) => amount === null ? root.STI18n.text("buff_noQuote", "无报价") : prices.decimal(amount, market.amount_scale) + " " + market.currency;
  const date = value => new Date(value).toLocaleString(root.STI18n.intlLocale());
  const edition = offer => (offer.edition_name ? offer.edition_name + " · " : "") + offer.item_type + " #" + offer.item_id;

  const priceSignals = {
    paid_new: () => root.STI18n.text("buff_paidNew", "付费历史新低"),
    paid_tie: () => root.STI18n.text("buff_paidTie", "持平付费史低"),
    base_new: () => root.STI18n.text("buff_baseNew", "调价后新低"),
    base_tie: () => root.STI18n.text("buff_baseTie", "持平调价后最低"),
    year_low: () => root.STI18n.text("buff_yearMatch", "近一年最低"),
    first: () => root.STI18n.text("buff_firstSale", "首次折扣"),
    base_first: () => root.STI18n.text("buff_baseFirst", "调价后首次折扣"),
    up: () => root.STI18n.text("buff_baseUp", "原价上涨"),
    down: () => root.STI18n.text("buff_baseDown", "原价下降"),
  };

  // 参考价属于同一商品和市场版本。比较结论由服务端提供，不从弹窗的局部区间推断
  function renderReference(panel, r, market) {
    panel.replaceChildren();
    const add = (label, value) => {
      const group = node("div");
      group.append(node("dt", label), node("dd", value));
      panel.append(group);
    };
    const discount = value => value ? "−" + value + "%" : root.STI18n.text("buff_noSale", "暂无折扣");
    if (r.base_price_changes) {
      add(root.STI18n.text("buff_baseChanged", "最近调价"), money(r.previous_base_price, market) + " → " + money(r.base_price, market));
      panel.lastChild.append(node("small", date(r.base_price_since)));
      if (r.base_max_discount > 0) {
        add(root.STI18n.text("buff_stageLow", "调价后最低"), money(r.base_paid_low, market));
        add(root.STI18n.text("buff_stageDiscount", "调价后最大折扣"), discount(r.base_max_discount));
      } else add(root.STI18n.text("buff_stageLow", "调价后最低"), root.STI18n.text("buff_baseNone", "调价后暂无折扣"));
    }
    if (r.paid_low !== null) {
      add(root.STI18n.text("buff_paidLow", "历史付费最低"), money(r.paid_low, market));
      add(root.STI18n.text("buff_yearLow", "近一年付费最低"), money(r.year_paid_low, market));
      add(root.STI18n.text("buff_deepest", "历史最大折扣"), discount(r.max_discount));
    }
    if (r.had_free_to_keep) add(root.STI18n.text("buff_givenAway", "最近限免"), date(r.last_free_to_keep_at));
  }

  // 价格是变价事件。观测缺口和下架时段不得由连续折线补成已确认的报价
  function plot(host, points, market, from, to, missed) {
    const svg = tag => document.createElementNS("http://www.w3.org/2000/svg", tag);
    const chart = svg("svg");
    chart.setAttribute("viewBox", "0 0 560 100");
    chart.setAttribute("aria-label", root.STI18n.text("buff_chart", "已观测变价，详细金额见下方记录"));
    chart.setAttribute("role", "img");
    const peak = points.reduce((high, p) => Math.max(high, Number(p.final_price)), 1);
    const start = Math.max(from, Date.parse(points[0].observed_at));
    const path = svg("path");
    let line = "", previous;
    const gaps = missed.map(entry => Date.parse(entry.at));
    let gap = 0;
    for (const point of points) {
      api.ensure(point.currency === market.currency && point.amount_scale === market.amount_scale, "prices/history");
      const at = Math.max(start, Date.parse(point.observed_at));
      const x = 6 + 548 * (at - start) / Math.max(to - start, 1);
      while (gap < gaps.length && gaps[gap] <= at) {
        previous = undefined;
        gap++;
      }
      if (point.final_price === null) {
        previous = undefined;
        continue;
      }
      const y = 94 - 88 * Number(point.final_price) / peak;
      const description = date(point.observed_at) + " · " + money(point.final_price, market);
      line += (previous === undefined ? "M" + x + " " : "H" + x + "V") + y;
      previous = y;
      const dot = svg("circle");
      dot.setAttribute("cx", x);
      dot.setAttribute("cy", y);
      dot.setAttribute("r", "2.5");
      dot.setAttribute("fill", "currentColor");
      const title = svg("title");
      title.textContent = description;
      dot.append(title);
      chart.append(dot);
    }
    path.setAttribute("d", line);
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("fill", "none");
    chart.prepend(path);
    host.append(chart);
  }

  // 历史报价可能随不可售或暂停的市场一起返回，不代表该版本当前可购买
  function priceStatus(item) {
    if (item.status === "paused") return root.STI18n.text("buff_marketPaused", "该市场已暂停采集");
    if (item.status === "unverified") return root.STI18n.text("buff_unverified", "当前报价待核实");
    if (item.coverage?.gap?.reason === "restricted") return root.STI18n.text("buff_restricted", "该市场不可购买");
    if (item.release_date && Date.parse(item.release_date) > Date.now()) return root.STI18n.text("buff_upcoming", "尚未发售 · ") + date(item.release_date);
    if (item.coverage?.gap?.reason === "unreleased") return root.STI18n.text("buff_unreleased", "尚未发售");
    if (item.status === "not_collected") return root.STI18n.text("buff_notCollected", "尚未采集该市场的价格");
    if (item.status === "unavailable") return root.STI18n.text("buff_restricted", "该市场不可购买");
    if (item.gap) return item.offers.length ? root.STI18n.text("buff_failed", "最近一次采集失败")
      : root.STI18n.text("buff_failedQuote", "最近一次采集失败，尚无可核实报价");
    return item.offers.length ? root.STI18n.text("buff_unverified", "当前报价待核实")
      : root.STI18n.text("buff_noEditions", "该市场暂无可核实的销售版本");
  }

  // 每种查询沿用同一组条件读到末页。关闭弹窗、改选版本或市场时中止这轮读取
  async function* pages(bound, action, params, current) {
    const seen = new Set();
    let cursor;
    while (current()) {
      const page = await api.call(bound, action, { ...params, cursor });
      if (!current()) return;
      yield page;
      if (!page.has_more) return;
      cursor = page.next_cursor;
      api.ensure(typeof cursor === "string" && cursor && !seen.has(cursor), action, page);
      seen.add(cursor);
    }
  }

  async function history(bound, market, offer, days, end, current) {
    const period = offer.valid_to;
    const start = period ? Date.parse(offer.valid_from) : days ? end - days * 86400000 : 0;
    const action = period ? "prices/app-history" : "prices/history";
    // 存档按原始关联起止时间查询，保留微秒边界，不能把停售期间其他游戏的报价接在同一条线上
    const params = period
      ? { appid: offer.appid, market_id: offer.market_id, from: offer.valid_from, to: period }
      : { product_id: offer.product_id, market_id: market.market_id, from: new Date(start).toISOString(), to: new Date(end).toISOString() };
    let first;
    const events = [];
    for await (const result of pages(bound, action, params, current)) {
      if (period) api.ensure(Array.isArray(result.series), action, result);
      for (const page of period ? result.series : [result]) {
        if (period) {
          api.ensure(page.appid === offer.appid && page.region === offer.region && page.market_id === offer.market_id
            && Array.isArray(page.association_periods) && page.association_periods.length === 1, action, result);
          const link = page.association_periods[0];
          if (page.product_id !== offer.product_id || link.valid_from !== offer.valid_from || link.valid_to !== period) continue;
        }
        const coverage = page.coverage;
        api.ensure(page.product_id === offer.product_id && page.market_id === params.market_id && Array.isArray(page.events)
          && coverage?.mode === "events_only" && typeof coverage.has_gaps === "boolean"
          && (first ? !Object.hasOwn(coverage, "missed") : Array.isArray(coverage.missed) && coverage.has_gaps === (coverage.missed.length > 0))
          && typeof coverage.initial_verified === "boolean" && api.validRevision(page.highest_revision), action, result);
        first ??= page;
        api.ensure(first.highest_revision === page.highest_revision && first.coverage.has_gaps === coverage.has_gaps, action, result);
        events.push(...page.events);
      }
    }
    if (!current()) return;
    api.ensure(first, action);
    return { first, events, start, end };
  }

  function renderHistory(host, market, { first, events, start, end }) {
    const { coverage, initial, observed_minimum } = first;
    const verifiedInitial = coverage.initial_verified && initial;
    const points = verifiedInitial ? [initial, ...events] : events;
    host.replaceChildren(node("strong", root.STI18n.text("buff_minimum", "区间已观测最低价  ") + money(observed_minimum, market)));
    if (first.first_observed_at) host.append(node("small", root.STI18n.text("buff_since", "本站开始观测于 ") + date(first.first_observed_at)));
    if (coverage.has_gaps) host.append(node("small", root.STI18n.text("buff_gap", "存在采集缺口，仅展示已记录的变化")));
    if (points.length) plot(host, points, market, start, end, coverage.missed);
    const details = node("details");
    details.append(node("summary", root.STI18n.text("buff_history", "变价记录 · ") + events.length));
    if (verifiedInitial) details.append(node("p", root.STI18n.text("buff_initial", "期初 ") + money(initial.final_price, market)));
    for (const row of events.slice().reverse())
      details.append(node("p", date(row.observed_at) + "　" + money(row.final_price, market)
        + (row.discount_pct === null ? "" : "　−" + row.discount_pct + "%")));
    host.append(details);
  }

  function close(context) {
    if (active && (!context || active.context === context)) active.dialog.close();
  }

  function open(context) {
    close();
    const bound = context.identity;
    const focus = document.activeElement;
    const dialog = node("dialog");
    const host = node("div");
    const shadow = host.attachShadow({ mode: "closed" });
    const lifetime = new AbortController();
    const { signal } = lifetime;
    active = { context, dialog };
    dialog.setAttribute("aria-label", root.STI18n.text("buff_dialog", "Steam Buff 价格历史与监控"));
    dialog.setAttribute("aria-modal", "true");
    Object.assign(dialog.style, { padding: "0", border: "1px solid var(--st-dialog-border)", borderRadius: "var(--st-dialog-radius)",
      background: "var(--st-dialog-surface)", boxShadow: "var(--st-dialog-shadow)", maxWidth: "94vw" });
    const style = node("style", `
      :host{display:block;width:min(620px,90vw);font:14px/1.5 system-ui;color:var(--st-dialog-text-color)}
      header,nav,footer,label,section{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      header{padding:14px 20px;background:var(--st-dialog-header-bg);font-size:16px;color:var(--st-dialog-title-color)}
      main{display:grid;gap:16px;padding:18px 20px;overflow:auto;max-height:68vh;overscroll-behavior:contain}
      main>*{min-width:0;overflow-wrap:anywhere}
      header,label{justify-content:space-between}
      button,input,select{border:1px solid var(--st-dialog-border);border-radius:var(--st-dialog-control-radius);color:inherit;
        background:var(--st-dialog-secondary-bg);font:inherit;max-width:100%;padding:6px 10px;box-sizing:border-box}
      input:not([type=checkbox]){width:54%}
      select,button,summary,input[type=checkbox]{cursor:pointer}
      button:hover,select:hover{background:var(--st-dialog-secondary-bg-hover)}
      button:disabled{opacity:.5;cursor:default}
      select{max-width:100%}
      option{color:CanvasText;background:Canvas}
      footer{justify-content:flex-end}footer button:last-child{background:var(--st-dialog-primary-bg);color:var(--st-dialog-title-color)}
      dl:empty{display:none}
      dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr));gap:10px 14px;margin:0;padding:12px;background:var(--st-dialog-secondary-bg);border-radius:var(--st-dialog-control-radius)}
      dt{font-size:12px;color:var(--st-dialog-muted-color)}dd{margin:2px 0 0;color:var(--st-dialog-title-color)}
      article,form{display:grid;gap:10px}form{border-top:1px solid var(--st-dialog-divider);padding-top:14px}
      strong{color:var(--st-dialog-title-color)}small{color:var(--st-dialog-muted-color)}
      p{margin:4px 0}svg{width:100%;color:var(--st-color-text-primary)}details{max-height:210px;overflow:auto}
      [hidden]{display:none}
    `);
    const header = node("header"), body = node("main"), pick = node("nav");
    const exit = button(root.STI18n.text("buff_close", "关闭"), () => dialog.close());
    header.append(node("strong", root.STI18n.text("buff_priceHistory", "Steam Buff · 价格历史")), exit);
    const markets = node("select"), editions = node("select"), range = node("select");
    markets.setAttribute("aria-label", root.STI18n.text("buff_market", "定价市场"));
    editions.setAttribute("aria-label", root.STI18n.text("buff_edition", "销售版本"));
    range.setAttribute("aria-label", root.STI18n.text("buff_range", "历史范围"));
    range.append(new Option(root.STI18n.text("buff_days", "$count$ 天", { count: 30 }), "30"), new Option(root.STI18n.text("buff_days", "$count$ 天", { count: 90 }), "90"), new Option(root.STI18n.text("buff_days", "$count$ 天", { count: 365 }), "365"), new Option(root.STI18n.text("buff_all", "全部"), "0"));
    const summary = node("section", root.STI18n.text("buff_loadingMarkets", "正在读取定价市场…")), chart = node("article"), controls = node("article");
    summary.setAttribute("role", "status");
    pick.append(markets, editions, range);
    pick.hidden = true;
    const archive = node("details");
    archive.hidden = true;
    const archiveTitle = node("summary", root.STI18n.text("buff_archivedEditions", "历史销售版本"));
    const archiveBody = node("article");
    archive.append(archiveTitle, archiveBody);
    const reference = node("dl");
    body.append(pick, summary, reference, chart, archive, controls);
    shadow.append(style, header, body);
    dialog.append(host);
    let generation = 0, graph = 0, busy = false, market, offer, current, list;
    // 每次重新取得当前报价，固定一组图表的观察终点。只复用本次弹窗完整翻页的已核实区间
    const histories = new Map();
    const visible = () => dialog.open && context.identity === bound && context.host.isConnected;
    dialog.addEventListener("cancel", event => { if (busy) event.preventDefault(); });
    dialog.addEventListener("close", () => {
      lifetime.abort();
      histories.clear();
      dialog.remove();
      if (active?.dialog === dialog) {
        active = null;
        if (focus?.isConnected) focus.focus();
      }
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
    exit.focus();
    root.STStore?.gamepad?.bindForm(dialog, shadow);

    function reportFailure(target, error, inputError = false) {
      target.textContent = error.message;
      if (!["cancelled", "owner-changed"].includes(error.code) && !inputError)
        log.warn("buff-price-unavailable", "Steam Buff 价格操作未完成", { error, requestId: error.requestId, errorCode: error.code || error.name, appid: context.appid });
    }

    // 只有展开后才请求历史商品。旧市场保留自己的币种及精度，不提供创建监控入口
    let archiveRequest = 0;
    archive.addEventListener("toggle", async () => {
      const turn = ++archiveRequest;
      if (!archive.open || archive.hidden) return;
      const valid = () => visible() && archive.open && turn === archiveRequest;
      const action = "prices/offers";
      const params = { appid: context.appid, region: market.region, include_archived: true };
      archiveBody.textContent = root.STI18n.text("buff_loadingEditions", "正在读取销售版本…");
      try {
        const archived = [];
        for await (const page of pages(bound, action, params, valid)) {
          for (const row of api.rows(page, action)) {
            api.ensure(row.appid === params.appid && row.region === params.region && api.validRevision(row.product_id)
              && Number.isInteger(row.market_id) && Number.isInteger(row.item_id) && typeof row.item_type === "string"
              && Number.isFinite(Date.parse(row.valid_from))
              && (row.valid_to === null || Number.isFinite(Date.parse(row.valid_to))), action, page);
            if (row.valid_to !== null && Date.parse(row.valid_to) <= Date.now()) archived.push(row);
          }
        }
        if (!valid()) return;
        if (!archived.length) {
          archiveBody.textContent = root.STI18n.text("buff_noArchives", "暂无历史销售版本");
          return;
        }
        const choices = node("select"), graphHost = node("article");
        choices.setAttribute("aria-label", archiveTitle.textContent);
        graphHost.setAttribute("role", "status");
        archived.sort((a, b) => Date.parse(b.valid_to) - Date.parse(a.valid_to));
        for (const row of archived) choices.append(new Option(edition(row) + " · " + date(row.valid_from) + " – " + date(row.valid_to)));
        archiveBody.replaceChildren(choices, graphHost);
        let selection = 0;
        async function showPeriod() {
          const selected = archived[choices.selectedIndex], ticket = ++selection;
          const live = () => valid() && ticket === selection;
          graphHost.textContent = root.STI18n.text("buff_loadingHistory", "正在读取变价记录…");
          try {
            const result = await history(bound, market, selected, null, Date.parse(selected.valid_to), live);
            if (!live()) return;
            const quote = result.first.initial ?? result.events[0];
            if (!quote) {
              api.ensure(result.first.observed_minimum === null, "prices/app-history");
              graphHost.textContent = result.first.coverage.has_gaps
                ? root.STI18n.text("buff_gap", "存在采集缺口，仅展示已记录的变化") : root.STI18n.text("buff_noQuote", "无报价");
              return;
            }
            api.ensure(typeof quote.currency === "string" && Number.isInteger(quote.amount_scale), "prices/app-history");
            renderHistory(graphHost, quote, result);
          } catch (error) { if (live()) reportFailure(graphHost, error); }
        }
        choices.addEventListener("change", showPeriod);
        void showPeriod();
      } catch (error) { if (valid()) reportFailure(archiveBody, error); }
    });

    async function draw() {
      const token = ++graph;
      const valid = () => visible() && token === graph;
      const days = Number(range.value);
      const key = JSON.stringify([market.market_id, offer.product_id, days, current.end]);
      const expiry = offer.price.discount_end_at;
      if (expiry !== null && Date.parse(expiry) <= Date.now() && current.end < Date.parse(expiry)) {
        await load();
        return;
      }
      chart.textContent = root.STI18n.text("buff_loadingHistory", "正在读取变价记录…");
      try {
        const result = histories.get(key) || await history(bound, market, offer, days, current.end, valid);
        if (!valid()) return;
        if (current.verified && !current.result.gap && !result.first.coverage.has_gaps
            && (expiry === null || Date.parse(expiry) > Date.now())) {
          histories.set(key, result);
        }
        renderHistory(chart, market, result);
      } catch (error) { if (valid()) reportFailure(chart, error); }
    }

    function lockedMonitor(label) {
      const action = node("button", label);
      action.type = "button";
      action.disabled = true;
      action.title = root.STI18n.t("buff_denied");
      return action;
    }

    async function monitor(token, available) {
      const valid = () => visible() && generation === token;
      if (!bound.ownerId) {
        controls.textContent = root.STI18n.text("buff_login", "登录素材君后可设置价格提醒");
        return;
      }
      if (bound.unconfigured) {
        const pending = root.STI18n.t("settings.account.device.pending");
        const create = lockedMonitor(root.STI18n.t("buff_create"));
        create.title = pending;
        controls.replaceChildren(create, node("small", pending));
        return;
      }
      controls.textContent = root.STI18n.text("buff_loadingAlerts", "正在读取价格监控…");
      try {
        const { entries: existing, channels } = await prices.lookup(bound, { market_id: market.market_id, product_id: offer.product_id });
        if (!valid()) return;
        controls.replaceChildren();
        if (!existing.length && !bound.priceMonitor) {
          controls.append(lockedMonitor(root.STI18n.t("buff_create")), node("small", root.STI18n.t("buff_denied")));
          return;
        }
        if (!existing.length && !available) return;
        if (existing.length > 1) {
          const selector = node("select");
          selector.setAttribute("aria-label", root.STI18n.text("buff_existing", "选择已有规则"));
          for (const item of existing) selector.append(new Option(item.item_type + " #" + item.item_id + root.STI18n.text("buff_rule", " · 规则 ") + item.monitor_id, item.monitor_id));
          const panel = node("article");
          controls.append(selector, panel);
          const selectRule = () => {
            panel.replaceChildren();
            renderRule(panel, existing[selector.selectedIndex], channels);
          };
          selector.addEventListener("change", selectRule);
          selectRule();
        } else renderRule(controls, existing[0], channels);
      } catch (error) { if (valid()) reportFailure(controls, error); }

      function renderRule(panel, prior, channels) {
        const row = prior || { ...market, item_type: offer.item_type, item_id: offer.item_id, product_id: offer.product_id };
        const edit = root.STAuthSession.editDraft(bound.ownerId, ["price-monitor", row.market_id, row.product_id, row.monitor_id]);
        const form = node("form"), footer = node("footer"), status = node("div");
        status.setAttribute("role", "alert");
        const heading = node("strong", prior ? (prior.enabled ? root.STI18n.text("buff_enabled", "价格监控已启用") : root.STI18n.text("buff_disabled", "价格监控已暂停")) : root.STI18n.text("buff_create", "新建价格监控"));
        panel.append(heading, form);
        const read = prices.editor(form, { ...row, channelState: channels }, signal);
        const fields = Array.from(form.querySelectorAll("select, input"));
        const draft = prices.draft(fields);
        if (!bound.priceMonitor) fields.forEach(field => { field.disabled = true; });
        else if (edit.value) {
          draft.restore(edit.value.fields);
          status.textContent = root.STI18n.text("buff_restored", "已恢复草稿，请核对后保存。");
        }
        form.addEventListener("input", () => {
          edit.mark();
          edit.keep({ fields: draft.capture() });
        });
        async function submit(remove) {
          const pause = !remove && !bound.priceMonitor;
          if (!valid() || busy) return;
          busy = true;
          pick.inert = controls.inert = exit.disabled = true;
          let readingForm = false;
          try {
            if (remove && await api.choose(root.STI18n.text("buff_deleteRule", "删除价格监控"), [edition(offer) + " · " + market.region, root.STI18n.text("buff_deleteNotice", "删除后将停止此规则的提醒。")],
              [["cancel", root.STI18n.text("buff_cancel", "取消")], ["delete", root.STI18n.text("buff_delete", "删除")]]) !== "delete") return;
            const guard = () => {
              if (!valid()) throw api.ownerChanged();
              const expiry = offer.price.discount_end_at;
              if (!remove && !pause && expiry !== null && Date.parse(expiry) <= Date.now() && current.end < Date.parse(expiry))
                throw new Error(root.STI18n.text("buff_expired", "折扣已结束，请重新获取报价后保存"));
            };
            readingForm = !remove && !pause;
            const rule = remove ? null : pause ? { pause: true } : read();
            readingForm = false;
            status.textContent = root.STI18n.text("buff_submitting", "正在提交…");
            const saved = await prices.save(bound, row, rule, guard);
            edit.clear();
            if (!valid()) return;
            const notice = prices.savedNotice(saved);
            if (saved.unchanged) {
              status.textContent = notice;
              return;
            }
            await monitor(token, available);
            if (valid()) controls.prepend(node("strong", notice));
          } catch (error) {
            if (valid()) reportFailure(status, error, readingForm && error instanceof TypeError);
          } finally {
            busy = false;
            pick.inert = controls.inert = exit.disabled = false;
          }
        }
        if (bound.priceMonitor) footer.append(button(root.STI18n.text("buff_discard", "放弃修改"), () => {
          edit.clear();
          panel.replaceChildren();
          renderRule(panel, prior, channels);
        }));
        if (prior) footer.append(button(root.STI18n.text("buff_delete", "删除"), () => submit(true)));
        if (bound.priceMonitor) footer.append(button(root.STI18n.text("buff_save", "保存监控"), () => submit(false)));
        else {
          status.textContent = root.STI18n.t("settings.account.device.monitorsReadOnly");
          if (row.enabled) footer.append(button(root.STI18n.text("common.pause", "暂停"), () => submit(false)));
          footer.append(lockedMonitor(root.STI18n.t(row.enabled ? "buff_save" : "settings.account.device.resumeMonitor")));
        }
        form.addEventListener("submit", event => {
          event.preventDefault();
          if (bound.priceMonitor) void submit(false);
        });
        form.append(status, footer);
      }
    }

    function selected() {
      const token = ++generation;
      offer = current.result.offers[editions.selectedIndex];
      const quote = offer.price;
      api.ensure(quote.currency === market.currency && quote.amount_scale === market.amount_scale, "prices/current");
      const expired = quote.discount_end_at !== null && Date.parse(quote.discount_end_at) <= Date.now();
      const available = current.verified && !expired && quote.final_price !== null && quote.sale_status !== "unavailable";
      const price = quote.sale_status === "free" ? root.STI18n.text("buff_free", "免费") : quote.sale_status === "free_to_keep" ? root.STI18n.text("buff_freeToKeep", "限时免费")
        : root.STI18n.text("buff_current", "现价  ") + money(quote.final_price, market);
      const reason = !current.verified ? priceStatus(current.result)
        : quote.sale_status === "unavailable" ? root.STI18n.text("buff_removed", "已下架或停止销售")
        : expired ? root.STI18n.text("buff_unverified", "当前报价待核实") : root.STI18n.text("buff_noPrice", "暂无报价");
      summary.replaceChildren(node("strong", available ? price : reason), node("small", root.STI18n.text("buff_lastChange", "最近变价 ") + date(quote.observed_at)));
      if (available && quote.original_price !== null) summary.append(node("span", root.STI18n.text("buff_regular", "原价 ") + money(quote.original_price, market)));
      if (available && quote.discount_pct > 0) summary.append(node("strong", "−" + quote.discount_pct + "%"));
      const r = offer.reference;
      if (available && r.signal && r.signal !== "free_to_keep") summary.append(node("strong", priceSignals[r.signal]()));
      if (current.result.coverage?.last_verified_at) summary.append(node("small", root.STI18n.text("buff_lastCheck", "最近核实 ") + date(current.result.coverage.last_verified_at)));
      renderReference(reference, r, market);
      void draw();
      void monitor(token, available);
    }

    async function load() {
      const token = ++generation;
      graph++;
      histories.clear();
      archiveRequest++;
      archive.open = false;
      archiveBody.replaceChildren();
      editions.replaceChildren();
      editions.disabled = range.disabled = true;
      controls.replaceChildren();
      chart.replaceChildren();
      reference.replaceChildren();
      market = list.find(entry => entry.region === markets.value);
      archive.hidden = !market;
      if (!market) {
        summary.textContent = root.STI18n.text("buff_pickVerified", "请选择已核实的定价市场");
        return;
      }
      summary.textContent = root.STI18n.text("buff_loadingEditions", "正在读取销售版本…");
      try {
        const response = await api.call(bound, "prices/current", { appids: [context.appid], regions: [market.region] });
        if (!visible() || generation !== token) return;
        const item = api.rows(response, "prices/current")[0];
        api.ensure(item.appid === context.appid && item.region === market.region && Array.isArray(item.offers)
          && typeof item.status === "string", "prices/current");
        if (!item.offers.length) {
          summary.textContent = priceStatus(item);
          return;
        }
        api.ensure(item.market_id === market.market_id, "prices/current");
        current = { end: Date.now(), result: item, verified: item.status === "available" };
        const validPct = n => n === null || Number.isInteger(n) && n >= 0 && n < 100;
        for (const entry of item.offers) {
          const r = entry.reference;
          api.ensure(r && Number.isInteger(r.base_price_changes) && r.base_price_changes >= 0
            && [r.paid_low, r.base_paid_low, r.year_paid_low, r.base_price, r.previous_base_price].every(n => n === null || api.validRevision(n))
            && validPct(r.max_discount) && validPct(r.base_max_discount)
            && (!r.base_price_changes || Number.isFinite(Date.parse(r.base_price_since)))
            && typeof r.had_free_to_keep === "boolean" && (!r.had_free_to_keep || Number.isFinite(Date.parse(r.last_free_to_keep_at)))
            && (r.signal === null || r.signal === "free_to_keep" || Object.hasOwn(priceSignals, r.signal)), "prices/current");
          editions.append(new Option(edition(entry), entry.product_id));
        }
        editions.disabled = range.disabled = false;
        selected();
      } catch (error) { if (visible() && generation === token) reportFailure(summary, error); }
    }

    async function start() {
      if (!bound.ownerId) {
        summary.textContent = root.STI18n.text("buff_signIn", "请在设置 → 账号登录素材君后查看价格和历史记录");
        return;
      }
      try {
        const data = await api.call(bound, "markets", {});
        if (!visible()) return;
        list = data.list;
        api.ensure(Array.isArray(list) && Array.isArray(data.unverified), "markets");
        markets.append(new Option(root.STI18n.text("buff_pickMarket", "选择市场"), ""));
        const regions = new Intl.DisplayNames(root.STI18n.intlLocale(), { type: "region" });
        for (const row of list) markets.append(new Option(row.region + " · " + regions.of(row.country_code), row.region));
        for (const region of data.unverified) {
          const option = new Option(region + root.STI18n.text("buff_verify", " · 待核实"), region);
          option.disabled = true;
          markets.append(option);
        }
        pick.hidden = false;
        const local = list.find(entry => entry.country_code === context.cc.toUpperCase());
        if (local) markets.value = local.region;
        await load();
      } catch (error) { if (visible()) reportFailure(summary, error); }
    }
    markets.addEventListener("change", load);
    editions.addEventListener("change", selected);
    range.addEventListener("change", draw);
    void start();
    return dialog;
  }

  root.STBuffHistory = Object.freeze({ open, close });
})(globalThis);
