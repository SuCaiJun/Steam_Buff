/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 大屏手柄菜单、名称预览和成就翻译草稿
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

(() => {
  "use strict";
  const t = STI18n.t;
  const label = id => t("steam.gamepad." + id);
  const log = STLoggerFactory.createLogger("steam", "gamepad-library");
  const PAGE = 8;
  const CSS = `
    .st-pad-box { width: min(36em, 85vw); background: var(--st-dialog-surface); padding: 1.1em 1.4em;
      box-sizing: border-box; display: flex; flex-direction: column; max-height: 82vh; box-shadow: var(--st-dialog-shadow);
      border-radius: var(--st-radius-sm); animation: st-pad-slide var(--st-motion-entrance); }
    .st-pad-box h2 { font: inherit; font-size: 1.4em; font-weight: 700; margin: 0 0 .45em; }
    .st-pad-box p { font: inherit; margin: .25em 0 .6em; line-height: 1.35; overflow-wrap: anywhere; white-space: pre-line; }
    .st-pad-box [role=status] { color: var(--st-color-text-secondary); }
    .st-pad-box [role=status], .st-pad-box [role=alert] { max-height: 20vh; overflow-y: auto }
    .st-pad-box [role=alert] { color: var(--st-color-warning); }
    .st-pad-box progress { width: 100%; margin-bottom: .6em; height: .4em; accent-color: var(--st-color-steam-blue); }
    .st-pad-list { overflow-y: auto; overscroll-behavior: contain; padding: .35em; margin: -.35em;
      display: flex; flex-direction: column; gap: .23em; }
    .st-pad-list > :is(button,input) {
      box-sizing: border-box; font: inherit; text-align: start; cursor: pointer; border: none; margin: 0;
      border-radius: var(--st-radius-xs); flex-shrink: 0; display: flex; align-items: center; justify-content: space-between;
      padding: .55em .72em; min-height: 2.55em; gap: .6em; background: var(--st-color-white-alpha-08);
      color: inherit; transition: background-color var(--st-motion-fast), color var(--st-motion-fast), transform var(--st-motion-fast);
    }
    .st-pad-list span { min-width: 0; overflow-wrap: anywhere; white-space: pre-line; }
    .st-pad-list small { font-size: .9em; opacity: .85; max-width: 65%; overflow-wrap: anywhere; text-align: right; }
    .st-pad-list button:disabled { opacity: .55; cursor: default }
    .st-pad-list button:hover:enabled { background: var(--st-color-white-alpha-14) }
    .st-pad-list button[data-primary] { background: var(--st-color-primary-dark) }
    .st-pad-list > :is(button,input):focus:enabled { background: var(--st-color-white); color: var(--st-color-bg-body);
      transform: scale(1.012); outline: none }
    .st-pad-list button:active:enabled { transform: scale(.99) }
    .st-pad-list img { align-self: center; width: min(34vh, 100%); height: auto }
    .st-pad-list svg { width: 100%; height: 14vh; flex: none; color: var(--st-color-steam-blue) }
    .st-pad-list .st-pad-metrics { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: .5em 1.2em; margin: .3em 0 .6em }
    .st-pad-metrics div { display: flex; align-items: baseline; gap: .45em; justify-content: space-between }
    .st-pad-metrics span { color: var(--st-color-text-secondary); font-size: .92em }
    .st-pad-metrics strong { font-variant-numeric: tabular-nums }
    .st-pad-stop { font: inherit; border: 0; color: inherit; cursor: pointer; padding: .65em;
      margin-bottom: .6em; background: var(--st-color-primary-dark) }
    .st-pad-stop:focus { background: var(--st-color-white); color: var(--st-color-bg-body) }
    @keyframes st-pad-slide { from { opacity: 0; transform: translateY(.5em) } }
    @media (prefers-reduced-motion: reduce) {
      .st-pad-box, .st-pad-list > :is(button,input) { animation: none; transition: none; transform: none !important }
    }
  `;
  function node(tag, text) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  }

  /** 仅在大屏会话内挂载，手柄快捷键与鼠标、键盘使用相同行操作。退出取消读取，不重放写入 */
  function open(layer, ctx) {
    const NAME = t("steam.independentName.open");
    const ACH = t("settings.feature.steam-achievement-translate.name");
    const box = node("div"), heading = node("h2"), status = node("p"), list = node("div"), meter = node("progress");
    box.className = "st-pad-box";
    heading.id = "st-pad-heading";
    list.className = "st-pad-list";
    box.append(heading, status, meter, list);
    layer.append(node("style", CSS), box);
    const candidates = new Map();
    let back, save, prev, next, task, game, book, manual, page = 0, reference;
    const actions = new Map();
    const backLabel = t("onboarding.back");
    function message(value, error = false) {
      status.hidden = !value;
      status.setAttribute("role", error ? "alert" : "status");
      status.textContent = value;
    }
    function progress(n, total) {
      meter.hidden = false;
      meter.max = total;
      meter.value = n;
      meter.setAttribute("aria-label", heading.textContent);
      message(n + " / " + total);
    }
    function render(title, text, rows, onBack, focus, shortcuts = {}) {
      if (ctx.signal.aborted) return;
      const scroll = title === heading.textContent ? list.scrollTop : 0;
      heading.textContent = title;
      message(text);
      meter.hidden = true;
      back = onBack;
      if (onBack) layer.dataset.back = backLabel;
      else delete layer.dataset.back;
      ({ save, prev, next } = shortcuts);
      for (const [key, value, name] of [["save", save, "save"], ["prev", prev, "previousPage"], ["next", next, "nextPage"]]) {
        if (value) layer.dataset[key] = t("common." + name);
        else delete layer.dataset[key];
      }
      actions.clear();
      const fields = rows.map(row => {
        if (row.busy) {
          const busy = node("p", row.title);
          busy.setAttribute("aria-busy", "true");
          busy.tabIndex = -1;
          busy.dataset.key = row.key;
          actions.set(busy, row);
          return busy;
        }
        const el = node(row.input ? "input" : "button");
        el.dataset.key = row.key;
        el.dataset.ok = t("common.select");
        if (row.input) {
          el.type = "text";
          el.value = manual;
          el.setAttribute("aria-label", NAME);
          el.oninput = () => { manual = el.value; };
        } else {
          el.type = "button";
          el.append(node("span", row.title));
          if (row.value) el.append(node("small", row.value));
          if (row.primary) el.dataset.primary = "";
          el.disabled = !row.run;
          el.onclick = row.run ? () => row.run() : null;
        }
        if (row.step) el.dataset.step = "true";
        if (row.secondary) el.dataset.secondary = t("steam.libraryCustomName.regenerate");
        actions.set(el, row);
        return el;
      });
      list.replaceChildren(...fields);
      list.scrollTop = scroll;
      syncCountdown();
      const initial = fields.find(el => el.dataset.key === focus && !el.disabled) || fields.find(el => !el.disabled);
      initial.dataset.initial = "";
      if (!ctx.notify(layer, "render")) return ctx.close();
      initial.scrollIntoView({ block: "nearest" });
    }
    const row = (key, title, run, value) => ({ key, title, run, value });
    const backRow = fn => row("back", backLabel, fn);
    const primary = (title, run) => ({ ...row("save", title, run), primary: true });
    const listen = (type, fn) => layer.addEventListener(type, fn, { signal: ctx.signal });
    listen("st-pad-back", () => back?.());
    listen("st-pad-action", event => {
      const action = actions.get(event.target);
      switch (event.detail) {
        case 3: return action.secondary();
        case 4: return save();
        case 5: return prev();
        case 6: return next();
        case 11: return action.step(-1);
        case 12: return action.step(1);
      }
    });
    listen("keydown", event => {
      event.stopPropagation();
      if (event.isComposing) return;
      const input = event.target.tagName === "INPUT";
      const current = actions.get(event.target);
      if (event.key === "Escape") { event.preventDefault(); if (!event.repeat) back?.(); return; }
      if (input && event.key === "Enter") { event.preventDefault(); if (!event.repeat) current.run(); return; }
      if (current?.step && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        current.step(event.key === "ArrowLeft" ? -1 : 1);
      } else if (["Tab", "ArrowUp", "ArrowDown"].includes(event.key)) {
        event.preventDefault();
        const fields = [...actions.keys()].filter(el => !el.disabled);
        const delta = event.key === "ArrowUp" || event.shiftKey ? -1 : 1;
        fields[(fields.indexOf(event.target) + delta + fields.length) % fields.length].focus();
      }
    });
    ctx.signal.addEventListener("abort", () => {
      task?.abort();
      reference?.abort();
    }, { once: true });

    // 操作失败回到原菜单，保留候选、未保存草稿与已提交的批次结果
    async function run(phase, title, work, resume, write = false) {
      if (task) return;
      if (!ctx.isCurrent()) return ctx.close();
      const operationId = crypto.randomUUID();
      const details = { operationId, appid: ctx.appid, phase };
      const controller = new AbortController();
      task = controller;
      // 本地同步和社区查询可能与其他入口共用在途请求。取消时立即退出等待，旧请求无权更新新界面
      const cancel = () => {
        if (task !== controller) return;
        controller.abort();
        task = null;
        const count = meter.hidden ? "" : meter.value + " / " + meter.max + " · ";
        resume(null);
        message(count + t("achievementManager.stopped"));
      };
      if (write) render(title, "", [{ key: "saving", busy: true, title: t("steam.independentName.saving") }], null);
      else render(title, t("common.loading"), [row("cancel", t("common.cancel"), cancel)], cancel);
      log.info("gamepad-action-start", "开始大屏游戏操作", details);
      try {
        const result = await work(controller.signal, operationId);
        if (controller.signal.aborted) return;
        if (!ctx.isCurrent()) return ctx.close();
        log.info("gamepad-action-success", "完成大屏游戏操作", details);
        resume(result);
      } catch (error) {
        if (controller.signal.aborted) return;
        if (!ctx.isCurrent()) return ctx.close();
        if (!error.reported) log.error("gamepad-action-failed", "大屏游戏操作未完成", { ...details, error });
        const count = meter.hidden ? "" : meter.value + " / " + meter.max + " · ";
        resume(null);
        message(count + error.message, true);
      } finally {
        if (task === controller) task = null;
      }
    }

    function menu(focus, notice) {
      delete layer.dataset.quickFocus;
      if (ctx.downloads) return downloadMenu(focus);
      reference?.abort();
      const rows = [];
      if (ctx.display) rows.push(row("name", NAME, loadName, "›"));
      if (ctx.achievements) rows.push(row("ach", ACH, loadAchievements, "›"));
      if (ctx.dlc) rows.push(row("dlc", label("dlc"), loadDlc, "›"));
      if (ctx.stats || ctx.links || ctx.groups) rows.push(row("info", label("info"), () => info(), "›"));
      rows.push(row("quick", label("quick"), () => quick(), "›"));
      render("Steam Buff", notice, rows, ctx.close, focus);
    }
    async function tools() {
      if (!globalThis.STGamepadSettings) await ctx.inject("gamepad-tools");
    }
    function quick(item, focus) {
      const leave = () => menu("quick");
      if (item) layer.dataset.quickFocus = item.id;
      run("quick", label("quickTitle"), async (signal, id) => {
        await tools();
        signal.throwIfAborted();
        if (item) await item.toggle(id);
        return STGamepadSettings.read();
      }, options => {
        if (!options) return leave();
        const rows = options.map(option => row(option.id, option.title, () => quick(option), option.value));
        render(label("quickTitle"), "", [...rows, backRow(leave)], leave, item?.id || focus);
      }, !!item);
    }

    let downloadView = false;
    function downloadMenu(focus) {
      const { batch, shutdown, notice, label: title } = ctx.downloads;
      const rows = [], messages = [notice];
      const confirm = (key, text, action) => {
        downloadView = false;
        const cancel = () => downloadMenu(key);
        render(title, text, [row("cancel", t("common.cancel"), cancel), row("confirm", t("common.confirm"), () => {
          if (!ctx.isCurrent()) return ctx.close();
          action();
          downloadMenu(key);
        })], cancel, "cancel");
      };
      if (batch) for (const [key, control] of batch.buttons) {
        const activate = () => control.click();
        const apply = key === "remove-all" ? () => confirm(key, label("removeDownloads") + " " + control.title, activate) : activate;
        rows.push(row(key, control.textContent, control.disabled ? null : apply, control.title));
      }
      if (shutdown) {
        const { toggle, message, summary, seconds, cancel } = shutdown;
        messages.push(message.textContent, summary.textContent);
        if (!seconds.hidden) messages.push(seconds.textContent);
        if (!cancel.hidden) rows.unshift(row("cancel-shutdown", cancel.textContent, cancel.disabled ? null : () => cancel.click()));
        else {
          const change = () => {
            if (toggle.checked) shutdown.setEnabled(false);
            else confirm("plan", label("shutdownConfirm"), () => {
              if (!toggle.checked && !toggle.disabled) shutdown.setEnabled(true);
            });
          };
          rows.push(row("plan", t("steam.downloadShutdown.shortLabel"), toggle.disabled ? null : change,
            t(toggle.checked ? "common.enabled" : "common.disabled")));
        }
      }
      rows.push(row("quick", label("quick"), () => { downloadView = false; quick(); }, "›"), backRow(ctx.close));
      const detail = messages.filter(Boolean).join(" · ");
      // 倒计时和队列状态回执不重建导航树。只有可操作项发生变化时才重绑焦点
      const fields = [...actions.keys()];
      if (downloadView && fields.length === rows.length && rows.every((entry, index) =>
        entry.key === fields[index].dataset.key && fields[index].disabled === !entry.run)) {
        message(detail);
        rows.forEach((entry, index) => {
          const value = fields[index].querySelector("small");
          if (value && value.textContent !== entry.value) value.textContent = entry.value;
        });
        return;
      }
      downloadView = true;
      render(title, detail, rows, ctx.close, focus);
    }
    // 关机可能在其他子页或编辑过程中进入倒计时，取消入口必须属于当前模态树
    const stop = node("button");
    stop.className = "st-pad-stop";
    stop.dataset.key = "stop-shutdown";
    function syncCountdown() {
      const plan = ctx.shutdown;
      if (!plan || downloadView || plan.cancel.hidden) {
        if (!stop.isConnected) return false;
        stop.remove();
        return true;
      }
      stop.textContent = [plan.message.textContent, plan.seconds.hidden ? "" : plan.seconds.textContent,
        plan.cancel.textContent].filter(Boolean).join(" · ");
      stop.dataset.ok = plan.cancel.textContent;
      stop.onclick = () => plan.cancel.click();
      if (stop.isConnected) return false;
      list.before(stop);
      return true;
    }
    listen("st-pad-downloads", () => {
      if (downloadView) return downloadMenu(document.activeElement?.dataset.key);
      if (!syncCountdown()) return;
      const active = document.activeElement;
      if (actions.has(active)) {
        list.querySelector("[data-initial]").removeAttribute("data-initial");
        active.dataset.initial = "";
      }
      if (!ctx.notify(layer, "render")) ctx.close();
    });

    function info(focus) {
      const leave = () => menu("info");
      const rows = [];
      if (ctx.stats) rows.push(row("stats", t("settings.feature.steam-player-stats.name"), stats, "›"));
      if (ctx.links) rows.push(row("links", t("settings.feature.steam-game-links.name"), links, "›"));
      const entry = ctx.info();
      const tags = ctx.groups && entry?.groupTags?.length ? entry.groupTags.join(" · ") : "";
      render(label("info"), [entry.officialName, "AppID " + ctx.appid, tags].filter(Boolean).join(" · "), [...rows, backRow(leave)], leave, focus);
    }
    function links() {
      const title = t("settings.feature.steam-game-links.name"), leave = () => info("links");
      run("links", title, async signal => {
        await tools();
        const config = await STSettings.storage.getGameLinks();
        signal.throwIfAborted();
        if (ctx.groups || ctx.display) await ctx.official(signal);
        const entry = ctx.info();
        return config.items.filter(item => STGameLinks.visible(item, "library")).map(item => {
          try {
            return STGameLinks.resolve(item, { appId: ctx.appid, gameName: entry?.officialName, customName: entry?.customName });
          } catch (error) {
            if (error.code !== "GAME_NAME_REQUIRED") throw error;
            return { id: item.id, name: STGameLinks.definition(item).name, unavailable: true };
          }
        });
      }, items => {
        if (!items) return leave();
        function showLinks(focus) {
          const rows = items.map(item => item.unavailable ? row(item.id, item.name, null, t("gameLinks.linkUnavailable")) : row(item.id, item.name, () => {
            const resume = () => showLinks(item.id);
            run("qr", item.name, () => STQRCode.image(item.url, { alt: item.name, size: 480 }), image => {
              if (!image) return resume();
              const link = node("a");
              STConfig.externalNavigation.applyToLink(link, item.url);
              const options = [backRow(resume)];
              if (item.type !== "qrcode") options.unshift(row("open", label("openLink"), () => link.click()));
              render(item.name, new URL(item.url).host, options, resume);
              list.prepend(image);
            }, false);
          }, "›"));
          render(title, "", [...rows, backRow(leave)], leave, focus);
        }
        showLinks();
      });
    }
    function stats() {
      const title = t("settings.feature.steam-player-stats.name"), leave = () => info("stats");
      run("stats", title, async signal => {
        await tools();
        signal.throwIfAborted();
        const responses = await Promise.allSettled(["gmcharts", "steam-current", "augmented-peak"].map(async part => {
          const result = await ctx.playerStats(part, ctx.appid);
          if (!result.success) throw new Error(result.error);
          if (part === "gmcharts") return STPlayerStats.buildStats(JSON.parse(result.data));
          const value = part === "steam-current" ? result.currentPlayers : result.historicalPeak;
          if (!Number.isFinite(value) || value < 0) throw new TypeError(t("common.backgroundResponseInvalid"));
          return value;
        }));
        return responses;
      }, results => {
        if (!results) return leave();
        const [chart, current, peak] = results, metric = chart.value?.metrics;
        const metrics = node("div");
        metrics.className = "st-pad-metrics";
        for (const [name, value] of [["playing", current.value ?? metric?.current], ["today", metric?.todayPeak],
          ["yesterday", metric?.yesterdayPeak], ["month", metric?.monthlyPeak], ["lastMonth", metric?.lastMonthPeak], ["allTime", peak.value]]) {
          if (value == null) continue;
          const field = node("div");
          field.dataset.key = name;
          field.append(node("span", t("playerStats." + name)), node("strong", value.toLocaleString()));
          metrics.append(field);
        }
        const errors = results.filter(result => result.status === "rejected").map(result => result.reason.message);
        const samples = chart.value?.ranges["7d"];
        render(title, errors.join(" · "), [backRow(leave)], leave);
        if (!metrics.childElementCount && !errors.length) message(t("playerStats.noData"));
        if (samples?.length > 1 && samples.at(-1).timestamp > samples[0].timestamp) {
          const width = samples.at(-1).timestamp - samples[0].timestamp;
          const max = samples.reduce((n, item) => Math.max(n, item.players), 0);
          const min = samples.reduce((n, item) => Math.min(n, item.players), max);
          const y = n => max === min ? 50 : 96 - (n - min) * 92 / (max - min);
          const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          const line = document.createElementNS(svg.namespaceURI, "polyline");
          svg.setAttribute("viewBox", "0 -2 500 104");
          svg.setAttribute("aria-label", label("trend"));
          line.setAttribute("fill", "none");
          line.setAttribute("stroke", "currentColor");
          line.setAttribute("stroke-width", "2");
          line.setAttribute("points", samples.map(s => ((s.timestamp - samples[0].timestamp) * 500 / width) + "," + y(s.players)).join(" "));
          svg.append(line);
          list.prepend(node("span", label("trend") + "  ·  " + min.toLocaleString() + " – " + max.toLocaleString()), svg);
        }
        list.prepend(metrics);
      });
    }
    function loadName() {
      run("name-load", NAME, (signal, id) => STGamepadData.names(ctx, signal, id), result => {
        if (!result) return menu("name");
        game = result;
        manual = game.current || game.official;
        candidates.clear();
        if (ctx.canFetch) fetchReference();
        nameList();
      });
    }
    async function fetchReference() {
      const operationId = crypto.randomUUID();
      const controller = new AbortController();
      reference = controller;
      try {
        const value = await ctx.candidate("reference", ctx.appid, game.official, operationId, controller.signal);
        if (controller.signal.aborted) return;
        candidates.set("reference", value);
        const control = list.querySelector('[data-key="reference"] small');
        if (control) control.textContent = value || t("steam.independentName.noReference");
      } catch (error) {
        if (controller.signal.aborted) return;
        const control = list.querySelector('[data-key="reference"] small');
        if (control) control.textContent = error.message;
        log.error("gamepad-reference-failed", "大屏社区名称读取失败", { error, operationId, appid: ctx.appid });
      } finally {
        if (controller === reference) reference = null;
      }
    }
    function generate(provider) {
      if (provider === "reference" && reference) return;
      run("name-" + provider, NAME, (signal, id) => ctx.candidate(provider, ctx.appid, game.official, id, signal), value => {
        if (value) candidates.set(provider, value);
        nameList(provider);
        if (value === "") message(t("steam.independentName.noReference"));
      });
    }
    function nameList(focus) {
      const rows = [];
      for (const [key, title] of [["reference", "steam.libraryCustomName.cloudName"], ["ai", "steam.libraryCustomName.aiGenerate"],
        ["microsoft", "translate.microsoft"], ["index", "translate.index"]]) {
        const value = candidates.get(key);
        const item = row(key, t(title), () => value ? confirmName(value, key) : generate(key), value || "›");
        if (key === "reference") {
          if (!ctx.canFetch) { item.run = null; item.value = t("steam.libraryCustomName.fetchPermissionDenied"); }
          else if (!value) item.value = candidates.has(key) ? t("steam.independentName.noReference") : reference ? t("common.loading") : t("common.retry");
          item.run = ctx.canFetch ? () => candidates.get(key) ? confirmName(candidates.get(key), key) : generate(key) : null;
        }
        if (value) item.secondary = () => generate(key);
        rows.push(item);
      }
      rows.push(row("manual", label("manual"), edit, "›"));
      if (game.current) rows.push(row("reset", t("steam.dlcNames.reset"), () => confirmName("", "reset")));
      const summary = t("steam.independentName.colOfficial") + "  " + game.official +
        (game.current ? "\n" + t("steam.libraryCustomName.currentName") + "  " + game.current : "");
      render(NAME, game.readError ? summary + "\n" + game.readError : summary, rows, () => menu("name"), focus);
    }
    function edit() {
      const preview = () => {
        const name = manual.trim();
        if (!name || /[\r\n]/.test(name)) return message(t("steam.nameBatch.invalidName"), true);
        confirmName(name, "manual");
      };
      render(NAME, game.official, [{ key: "manual", input: true, run: preview }, primary(t("common.confirm"), preview)],
        () => nameList("manual"), "manual");
    }
    function confirmName(value, source) {
      const cancel = () => source === "manual" ? edit() : nameList(source);
      const accept = () => run("name-save", NAME, (_, id) => game.save(value, id), receipt => {
        if (!receipt) return nameList(source);
        ctx.refresh();
        menu("name", receipt);
      }, true);
      const summary = (value ? "" : label(ctx.independent ? "clearCloud" : "clearSteam") + "\n") +
        (game.current || game.official) + "\n→  " + (value || game.official);
      render(NAME, summary, [primary(t("common.save"), accept), row("cancel", t("common.cancel"), cancel)],
        cancel, value ? "save" : "cancel", value ? { save: accept } : {});
    }

    function loadDlc() {
      const title = label("dlc");
      const text = key => t("steam.dlcNames." + key);
      run("dlc-load", title, (signal, id) => STGamepadData.dlc(ctx, signal, id), session => {
        if (!session) return menu("dlc");
        const { items, current, usage, drafts, errors } = session;
        if (!items.length) return menu("dlc", text("empty"));
        let offset = 0;
        function leave() {
          if (!drafts.size) return menu("dlc");
          render(title, label("discard"), [row("stay", t("common.cancel"), home),
            row("discard", label("discardAction"), () => menu("dlc"))], home);
        }
        function home(focus) {
          const blank = items.filter(item => !current(item) && !drafts.has(item.appid));
          const rows = [];
          if (drafts.size) rows.push(primary(label("saveAll") + "  ·  " + drafts.size, confirm));
          if (blank.length) rows.push(row("fill", text("fill"), () => sources(blank, home), String(blank.length)));
          rows.push(row("all", label("dlcAll"), () => sources(items, home), String(items.length)),
            row("review", label("review"), review, errors.size ? text("check") + " " + errors.size : "›"));
          const quota = text("quota") + "  " + usage.used + " / " + (usage.quota === -1 ? "∞" : usage.quota);
          render(title, [session.readError, quota].filter(Boolean).join("\n"), rows, leave, focus,
            { save: drafts.size ? confirm : null });
        }
        function sources(selected, back) {
          const replace = selected.filter(item => current(item) || drafts.has(item.appid)).length;
          const choose = () => render(title, selected.length === 1 ? selected[0].official : String(selected.length),
            [["reference", "steam.libraryCustomName.cloudName"], ["microsoft", "translate.microsoft"], ["index", "translate.index"]]
              .map(([provider, key]) => row(provider, t(key), () => run("dlc-" + provider, title,
                (signal, id) => session.generate(provider, selected, signal, id, progress), () => back()))), back);
          if (!replace) return choose();
          render(title, text("replace") + " · " + replace, [row("cancel", t("common.cancel"), back),
            row("replace", text("replace"), choose)], back);
        }
        function review(focus) {
          const rows = items.slice(offset, offset + PAGE).map(item => {
            const key = String(item.appid);
            const resume = () => review(key);
            const redo = () => sources([item], resume);
            const value = drafts.get(item.appid) ?? current(item);
            const detail = () => {
              const actions = [row("redo", t("steam.libraryCustomName.regenerate"), redo)];
              if (drafts.has(item.appid)) actions.push(row("undo", text("undo"), () => {
                drafts.delete(item.appid);
                errors.delete(item.appid);
                resume();
              }));
              render(title, [item.official, current(item), drafts.get(item.appid), errors.get(item.appid)]
                .filter(Boolean).join("\n"), actions, resume);
            };
            return { ...row(key, value || item.official, detail, errors.has(item.appid) ? text("check") :
              drafts.has(item.appid) ? text("changed") : value ? "›" : text("blank")), secondary: redo };
          });
          const shortcuts = { save: drafts.size ? confirm : null };
          if (offset) {
            shortcuts.prev = () => { offset -= PAGE; review(); };
            rows.push(row("prev", t("common.previousPage"), shortcuts.prev));
          }
          if (offset + PAGE < items.length) {
            shortcuts.next = () => { offset += PAGE; review(); };
            rows.push(row("next", t("common.nextPage"), shortcuts.next));
          }
          render(title + "  " + (offset / PAGE + 1) + " / " + Math.ceil(items.length / PAGE), "", rows,
            () => home("review"), focus, shortcuts);
        }
        function confirm() {
          const replace = items.filter(item => drafts.has(item.appid) && current(item)).length;
          const accept = () => run("dlc-save", title, (_, id) => session.save(id), receipt => {
            if (!receipt) return home("save");
            ctx.refresh();
            menu("dlc", receipt);
          }, true);
          const info = [text("changed") + " " + drafts.size, text("replace") + " " + replace];
          if (errors.size) info.push(text("check") + " " + errors.size);
          render(title, info.join(" · "), [primary(t("common.save"), accept), row("review", label("review"), review),
            backRow(home)], home, replace ? "review" : "save", { save: accept });
        }
        home();
      });
    }

    function loadAchievements() {
      run("achievement-load", ACH, (signal, id) => STGamepadData.achievements(ctx, signal, id), result => {
        if (!result) return menu("ach");
        book = result;
        page = 0;
        summary();
      });
    }
    function discard(nextScreen, stay) {
      if (!book.drafts.size) return nextScreen();
      render(ACH, label("discard"), [row("stay", t("common.cancel"), stay),
        row("discard", label("discardAction"), () => { book.drafts.clear(); book.conflicts.clear(); nextScreen(); })], stay);
    }
    function summary(focus) {
      const { items, drafts, saved } = book;
      const missing = items.filter(item => !saved(item) && !drafts.has(item.id));
      const count = items.filter(saved).length;
      const language = STConfig.translationLanguages.find(([id]) => id === book.language);
      if (!language) throw new Error(t("common.backgroundResponseInvalid"));
      const rows = [];
      if (book.conflicts.size) rows.push(row("resolve", label("resolve"), conflict, String(book.conflicts.size)));
      if (drafts.size) rows.push(primary(label("saveAll") + "  ·  " + drafts.size, confirmSave));
      if (missing.length) rows.push(row("remaining", label("remaining"), () => translate(missing), String(missing.length)));
      if (items.length) {
        rows.push(row("all", label("all"), () => translate(items), String(items.length)));
        rows.push(row("view", label("review"), () => review(), "›"));
        const service = () => {
          if (book.aiError) return message(book.aiError, true);
          book.provider = book.provider === "ai" ? "microsoft" : "ai";
          summary("service");
        };
        const choose = delta => discard(() => {
          const langs = STConfig.translationLanguages;
          book.language = langs[(langs.indexOf(language) + delta + langs.length) % langs.length][0];
          summary("language");
        }, () => summary("language"));
        rows.push({ ...row("service", t("settings.field.translate.service.label"), service,
          "‹  " + t(book.provider === "ai" ? "achievementManager.aiTranslate" : "translate.microsoft") + "  ›"), step: service });
        rows.push({ ...row("language", t("settings.field.translate.to.label"), () => choose(1),
          "‹  " + t("settings.field.translate.to.option." + book.language) + "  ›"), step: choose });
      } else rows.push(backRow(() => menu("ach")));
      const leave = () => discard(() => menu("ach"), () => summary(focus));
      render(ACH, book.gameName, rows, leave, focus, { save: drafts.size ? confirmSave : null });
      if (items.length) {
        progress(count, items.length);
        message(book.gameName + "   ·   " + label("translated") + "  " + count + " / " + items.length);
      } else message(label("empty"));
    }
    function translate(selected) {
      const start = () => run("achievement-translate", t("achievementManager.progressTitle", { total: selected.length }),
        async (signal, id) => {
          progress(0, selected.length);
          await book.translate(selected, id, signal, progress);
          return true;
        }, () => summary());
      if (!selected.some(item => book.drafts.has(item.id))) return start();
      const cancel = () => summary();
      render(ACH, label("replaceDraft"), [row("cancel", t("common.cancel"), cancel), row("start", label("redo"), start)], cancel);
    }
    function conflict(reveal = false) {
      const id = book.conflicts.values().next().value;
      const item = book.items.find(row => row.id === id);
      const back = () => summary("resolve");
      if (item.hidden && !reveal) {
        render(t("achievementManager.hiddenOne"), t("achievementManager.hiddenHint"),
          [backRow(back), row("reveal", label("reveal"), () => conflict(true))], back);
        return;
      }
      run("achievement-conflict", label("resolve"), (signal, operation) => book.latest(item, operation, signal), latest => {
        if (!latest) return back();
        const draft = book.drafts.get(id);
        const decide = keepDraft => {
          book.records.set(id, latest);
          book.conflicts.delete(id);
          if (keepDraft) draft.expectedRevision = latest.revision;
          else book.drafts.delete(id);
          summary();
        };
        const current = latest.cleared ? t("achievementManager.untranslated") : latest.translatedTitle + "\n" + latest.translatedDescription;
        render(label("resolve"), item.title, [backRow(back),
          row("latest", label("keepLatest"), () => decide(false), current),
          row("draft", label("keepDraft"), () => decide(true), draft.translatedTitle + "\n" + draft.translatedDescription)], back);
      });
    }
    function confirmSave() {
      if (book.conflicts.size) return conflict();
      const total = book.drafts.size;
      const accept = () => run("achievement-save", label("saveAll"), async (_, id) => {
        progress(0, book.drafts.size);
        await book.save(id, progress);
        return true;
      }, ok => {
        summary();
        if (ok) message(t("achievementManager.saved", { count: total }));
      }, true);
      const overwrite = [...book.drafts.keys()].filter(id => {
        const existing = book.records.get(id);
        return existing && !existing.cleared;
      }).length;
      if (!overwrite) return accept();
      const cancel = () => summary();
      render(ACH, label("overwrite") + "  ·  " + overwrite, [
        row("cancel", t("common.cancel"), cancel), primary(t("common.save"), accept),
      ], cancel);
    }
    function review(focus) {
      const { items, drafts, records, saved } = book;
      const start = page * PAGE;
      const rows = items.slice(start, start + PAGE).map((item, index) => {
        const draft = drafts.get(item.id);
        const active = draft || (saved(item) && records.get(item.id));
        const title = item.hidden ? t("achievementManager.hidden") : active ? active.translatedTitle : item.title;
        const key = "item-" + (start + index);
        return { ...row(key, title, () => detail(item, key), draft ? t("achievementManager.draft") :
          active ? "›" : t("achievementManager.untranslated")), secondary: () => translate([item]) };
      });
      const shortcuts = { save: drafts.size ? confirmSave : null };
      if (page > 0) {
        shortcuts.prev = () => { page--; review(); };
        rows.push(row("prev", t("common.previousPage"), shortcuts.prev));
      }
      if (start + PAGE < items.length) {
        shortcuts.next = () => { page++; review(); };
        rows.push(row("next", t("common.nextPage"), shortcuts.next));
      }
      render(label("review") + "  " + (page + 1) + " / " + Math.ceil(items.length / PAGE), "", rows, () => summary("view"), focus, shortcuts);
    }
    function detail(item, key, reveal = false) {
      const cancel = () => review(key);
      if (item.hidden && !reveal) {
        render(t("achievementManager.hiddenOne"), t("achievementManager.hiddenHint"),
          [backRow(cancel), row("reveal", label("reveal"), () => detail(item, key, true))], cancel);
        return;
      }
      const current = book.drafts.get(item.id) || (book.saved(item) && book.records.get(item.id));
      const text = current ? [current.translatedTitle, current.translatedDescription, "", item.title, item.description]
        : [item.title, item.description];
      render(ACH, "", [{ ...row("content", text.join("\n"), cancel) }, row("redo", label("redo"), () => translate([item]))],
        cancel, "redo", { save: book.drafts.size ? confirmSave : null });
    }
    if (ctx.quickFocus) quick(null, ctx.quickFocus);
    else menu();
  }
  globalThis.STGamepadEditor = Object.freeze({ open });
})();
