/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|账号权益对照与获取方式
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  // 仅用于展示的固定清单。三处独立名称和两处备注分别共用同一项额度
  const limits = { names: 500, notes: 1000, suggestions: 100 };
  const values = {
    all: ["yes", "yes", "yes"],
    donors: ["unsupported", "yes", "yes"],
    names: ["unsupported", "names", "unlimited"],
    notes: ["unsupported", "notes", "unlimited"],
    suggestions: ["unsupported", "suggestions", "unlimitedDaily"],
  };
  const groups = [
    ["library", [
      ["independent", "names"], ["sortName"], ["libraryAlias", "donors"],
      ["libraryInitials"], ["libraryPinyin", "donors"],
    ]],
    ["store", [
      ["independent", "names"], ["storeAlias", "donors"], ["storeInitials", "donors"],
      ["storePinyin", "donors"], ["gameNote", "notes"], ["storeSuggestions", "suggestions"],
    ]],
    ["wishlist", [["independent", "names"], ["gameNote", "notes"]]],
    ["otherNames", [["batchNames"], ["transferNames"], ["communityNames", "donors"], ["aiRename"]]],
    ["games", [["collections"], ["wishlists"], ["familyLibrary"], ["downloads"]]],
    ["automation", [
      ["webTranslation"], ["newsTranslation"], ["achievements"], ["chat"], ["workflows"],
      ["advanced", "donors"], ["backup"], ["cloud", "donors"],
    ]],
    ["shopping", [
      ["gameDetails"], ["reviews"], ["history"], ["compare"], ["prediction"], ["saleDates"],
      ["alerts", "donors"], ["cart"], ["checkout"], ["free"], ["wallet"], ["walletCode"], ["spending"],
    ]],
  ];
  const total = groups.reduce((count, [, rows]) => count + rows.length, 0);

  const reviewEmail = "Ricky@LiHai.La";

  // 每个视图沿用打开时的语言，其他窗口切换语言时文案与申请模板保持一致
  function translator(locale) {
    const text = root.STI18n.forLocale(locale);
    return (key, params) => text("settings.account.benefits." + key, undefined, params);
  }

  function icon(name) {
    return `<span class="benefit-icon icon-${name}" aria-hidden="true"></span>`;
  }

  // 表格和弹窗共用站点入口，外链目标与 Steam 客户端协议由设置中心统一决定
  function bindLinks(container) {
    const api = root.STSettingsAccountApi;
    for (const link of container.querySelectorAll("[data-benefit-link]")) {
      api.externalNavigation.applyToLink(link, api.urls[link.dataset.benefitLink]);
    }
  }

  /** 在设置中心的弹窗宿主内展示三种获取途径，返回关闭结果，挂载失败交给账号操作入口 */
  function showWays(shadow, ctx) {
    const tr = translator(root.STI18n.locale());
    const t = key => ctx.esc(tr(key));
    function route(symbol, title, note, arrow) {
      return `${icon(symbol)}<span><strong>${t(title)}</strong><small>${t(note)}</small></span>${icon(arrow)}`;
    }
    return ctx.dialog(shadow, {
      form: true, className: "benefit-ways", title: tr("waysTitle"), actions: [],
      initial: body => body.querySelector("a"),
      render(body) {
        const html = `
          <a data-benefit-link="vip">${route("coins", "pointsTitle", "pointsNote", "arrow-up-right")}</a>
          <button type="button" data-center-action="creator" aria-haspopup="dialog">${route("speakerphone", "creatorRoute", "creatorNote", "chevron-right")}</button>
          <a data-benefit-link="donate">${route("heart", "donateTitle", "donateNote", "arrow-up-right")}</a>`;
        root.STDomUtils.setTrustedHTML(body, root.STDomUtils.trustedHTML(html, "account-benefit-ways"));
        bindLinks(body);
      },
    });
  }

  /** 从账号页或获取方式弹窗打开创作者计划，只生成邮件草稿，关闭和失败沿用设置中心契约 */
  function showCreator(shadow, ctx) {
    const tr = translator(root.STI18n.locale());
    const t = key => ctx.esc(tr(key));
    let body;
    return ctx.dialog(shadow, {
      form: true, className: "benefit-creator", title: tr("creatorTitle"), actions: [],
      initial: node => node.querySelector('[aria-selected="true"]'),
      render(node) {
        body = node;
        const html = `
          <p class="creator-lead"></p>
          <div class="creator-tabs" role="tablist" aria-label="${t("workType")}">
            <button type="button" role="tab" id="creator-video" aria-controls="creator-rules" data-kind="video">${icon("video")}${t("videoTab")}</button>
            <button type="button" role="tab" id="creator-article" aria-controls="creator-rules" data-kind="article">${icon("article")}${t("articleTab")}</button>
          </div>
          <section id="creator-rules" role="tabpanel" tabindex="0">
            <h3>${t("requirements")}</h3>
            <ul><li class="creator-platform"></li><li class="creator-content"></li><li>${t("publicWork")}</li></ul>
            <div class="creator-reward-heading"><h3></h3><span>${t("reviewNote")}</span></div>
            <dl class="creator-rewards">
              <div><dt>${t("original")}</dt><dd><span>${t("supporter")}</span> ${t("months")}</dd></div>
              <div><dt>${t("quality")}</dt><dd><span>${t("supporter")}</span> ${t("yearPlus")}</dd></div>
              <div><dt>${t("exceptional")}</dt><dd><span>${t("donorVip")}</span> ${t("permanent")}</dd></div>
            </dl>
            <p class="creator-bonus"></p>
          </section>
          <section class="creator-review">
            <div><h3>${t("review")}</h3>
              <button type="button" class="creator-email" title="${t("copyAddress")}" aria-label="${t("copyAddress")} ${reviewEmail}">${reviewEmail}${icon("copy")}</button>
            </div>
            <p>${t("attachments")}</p>
            <label class="creator-manual" hidden>${ctx.esc(root.STI18n.t("common.copyFailedManual"))}<textarea readonly rows="5"></textarea></label>
          </section>`;
        root.STDomUtils.setTrustedHTML(node, root.STDomUtils.trustedHTML(html, "account-creator-rules"));
      },
      renderFooter(footer) {
        const html = `
          <span role="status"></span>
          <button class="dialog-btn" type="button">${icon("copy")}${t("copyTemplate")}</button>
          <a class="dialog-btn primary" title="${t("composeHint")}">${icon("mail-forward")}${t("compose")}</a>`;
        root.STDomUtils.setTrustedHTML(footer, root.STDomUtils.trustedHTML(html, "account-creator-mail"));
        bindCreator(body, footer, tr);
      },
    });
  }

  function bindCreator(body, footer, tr) {
    const tabs = Array.from(body.querySelectorAll('[role="tab"]'));
    const status = footer.querySelector('[role="status"]');
    const manual = body.querySelector(".creator-manual");
    const field = manual.querySelector("textarea");
    const compose = footer.querySelector("a");
    let template, pendingCopy;

    function select(tab) {
      const kind = tab.dataset.kind;
      for (const item of tabs) {
        item.setAttribute("aria-selected", String(item === tab));
        item.tabIndex = item === tab ? 0 : -1;
      }
      body.querySelector("#creator-rules").setAttribute("aria-labelledby", tab.id);
      body.querySelector(".creator-lead").textContent = tr(kind + "Lead");
      body.querySelector(".creator-platform").textContent = tr(kind + "Platform");
      body.querySelector(".creator-content").textContent = tr(kind + "Content");
      body.querySelector(".creator-reward-heading h3").textContent = tr(kind + "Rewards");
      body.querySelector(".creator-bonus").textContent = tr(kind + "Bonus");
      const subject = tr(kind + "Subject");
      const message = tr("mailBody", { kind: tr(kind) }).replaceAll("\n", "\r\n");
      template = tr("mailHeader", { email: reviewEmail, subject }).replaceAll("\n", "\r\n") + "\r\n\r\n" + message;
      compose.href = `mailto:${reviewEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
      pendingCopy = null;
      status.textContent = "";
      manual.hidden = true;
    }

    async function copy(value, success) {
      const request = Symbol();
      pendingCopy = request;
      manual.hidden = true;
      status.textContent = "";
      try {
        await navigator.clipboard.writeText(value);
      } catch (error) {
        root.STLoggerFactory.reportError(error, { domain: "settings", feature: "account", event: "creator-copy-failed", message: "推广申请复制失败" });
        // 权限提示期间可能已关闭弹窗、切换作品或改为复制邮箱，只反馈最后一次操作
        if (!body.isConnected || pendingCopy !== request) return;
        manual.hidden = false;
        field.value = value;
        field.focus();
        field.select();
        return;
      }
      if (body.isConnected && pendingCopy === request) status.textContent = tr(success);
    }
    body.querySelector(".creator-email").onclick = () => copy(reviewEmail, "addressCopied");
    footer.querySelector("button").onclick = () => copy(template, "templateCopied");
    tabs.forEach((tab, index) => {
      tab.onclick = () => select(tab);
      tab.onkeydown = event => {
        const next = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        tabs[next].focus();
        select(tabs[next]);
      };
    });
    select(tabs[0]);
  }

  function createCard(esc, locale) {
    const tr = translator(locale);
    const t = (key, params) => esc(tr(key, params));
    const card = document.createElement("section");
    card.className = "account-benefits";
    card.dataset.locale = locale;
    card.setAttribute("aria-labelledby", "account-benefits-title");

    function mark(key) {
      if (key === "yes") {
        return `<span class="benefit-mark" aria-hidden="true">✓</span><span class="benefit-sr">${t("yes")}</span>`;
      }
      return `<span class="benefit-${key === "unsupported" ? "unavailable" : "amount"}">${t(key, { count: limits[key] })}</span>`;
    }

    function groupTitle(name) {
      const parts = /^(.+?)\s*([(（].+[)）])$/u.exec(name);
      return parts ? `${esc(parts[1])}<span class="benefit-qualifier">${esc(parts[2])}</span>` : esc(name);
    }

    const directory = groups.map(([id, rows]) => {
      const name = tr("group." + id);
      return {
        name,
        rows: rows.map(([feature, access = "all"]) => {
          const label = tr("row." + feature);
          const note = tr("note." + feature);
          const cells = values[access];
          return { label, note, cells, differs: new Set(cells).size > 1 };
        }),
      };
    });
    const upcoming = tr("group.inventory");
    const upcomingNote = tr("upcomingNote");
    const tierHeaders = ["normal", "supporter", "sponsor"].map((tier, index) => `
      <th scope="col" class="benefit-tier-${index}" aria-label="${t(tier)}" aria-describedby="benefit-level-${tier}">
        <span class="benefit-tier-level" id="benefit-level-${tier}">${index ? "VIP" + index : t("freeAccount")}<span class="benefit-current">${t("current")}</span></span>
        <strong class="benefit-tier-name">${t(tier)}</strong>
      </th>`).join("");
    const tableBodies = directory.map(group => `
      <tbody class="benefit-features" aria-label="${esc(group.name)}">${group.rows.map((row, index) => `
        <tr>${index === 0 ? `<th class="benefit-group" scope="rowgroup" rowspan="${group.rows.length}">${groupTitle(group.name)}</th>` : ""}
          <th class="benefit-feature" scope="row" title="${esc(row.note)}" aria-description="${esc(row.note)}">${esc(row.label)}</th>
          ${row.cells.map(value => `<td>${mark(value)}</td>`).join("")}
        </tr>`).join("")}</tbody>`).join("");

    const html = `
      <header class="benefit-hero">
        <div><h2 id="account-benefits-title">${t("title")}</h2><p>${t("intro")}</p>
          <button type="button" class="benefit-more" data-center-action="benefit-ways" aria-haspopup="dialog">${t("ways")} ${icon("chevron-right")}</button>
        </div>
        <img src="../images/ui/donation-ticket.webp" width="760" height="389" alt="" draggable="false">
      </header>
      <div class="benefit-toolbar">
        <span class="benefit-count" role="status">${t("total", { total })}</span>
        <span class="benefit-legend" aria-hidden="true">✓ ${t("yes")}　${t("unsupported")}</span>
        <label class="benefit-difference"><input type="checkbox" data-benefit-input="difference">${t("different")}</label>
      </div>
      <div class="benefit-frame">
        <table class="benefit-table"><caption class="benefit-sr">${t("table")}</caption>
          <colgroup><col class="benefit-group-col"><col class="benefit-feature-col"><col><col><col></colgroup>
          <thead><tr><th scope="col">${t("category")}</th><th scope="col">${t("feature")}</th>${tierHeaders}</tr></thead>
          <tbody class="benefit-access"><tr>
            <th scope="row" colspan="2"><span>${icon("key")}${t("access")}</span></th>
            <td><span class="benefit-basic">${t("basic")}</span></td>
            <td><button type="button" data-center-action="creator" aria-haspopup="dialog">${icon("speakerphone")}${t("promotion")}</button></td>
            <td><a data-benefit-link="donate" title="${t("donateNote")}">${icon("heart")}${t("donate")}</a></td>
          </tr></tbody>
          ${tableBodies}
          <tbody class="benefit-upcoming"><tr><th class="benefit-group" scope="rowgroup">${groupTitle(upcoming)}</th><td colspan="4">${esc(upcomingNote)}</td></tr></tbody>
        </table>
      </div>
      <p class="benefit-disclaimer">${t("disclaimer")}</p>`;
    root.STDomUtils.setTrustedHTML(card, root.STDomUtils.trustedHTML(html, "account-benefits-comparison"));
    bindLinks(card);

    const difference = card.querySelector('[type="checkbox"]');
    const table = card.querySelector("table");
    const features = table.querySelectorAll(".benefit-features");
    const preview = table.querySelector(".benefit-upcoming");
    const status = card.querySelector(".benefit-count");
    // 获取入口与库存预告都不计入功能数，筛选时只移动各功能组的行标题
    function filter() {
      let visible = 0;
      directory.forEach((group, index) => {
        const body = features[index];
        const heading = body.querySelector('[scope="rowgroup"]');
        let first;
        let matches = 0;
        group.rows.forEach((row, rowIndex) => {
          const tr = body.rows[rowIndex];
          tr.hidden = difference.checked && !row.differs;
          if (!tr.hidden) {
            first ??= tr;
            matches++;
          }
        });
        body.hidden = matches === 0;
        if (first) {
          if (heading.parentNode !== first) first.prepend(heading);
          heading.rowSpan = matches;
        }
        visible += matches;
      });
      preview.hidden = difference.checked;
      status.textContent = difference.checked ? tr("showing", { count: visible, total }) : tr("total", { total });
    }
    difference.addEventListener("change", filter);
    return card;
  }

  /**
   * 账号区重绘前保留已挂载的静态表。返回的挂载函数只在登录视图的插槽中生效，
   * 同一语言下保留筛选和焦点，当前身份由新插槽提供，离开账号页后由 DOM 生命周期释放
   */
  function prepare(body, esc) {
    const previous = body.querySelector(".account-benefits");
    const active = body.getRootNode().activeElement;
    const focus = previous?.contains(active) ? active : null;
    return () => {
      const slot = body.querySelector(".account-benefits-slot");
      if (!slot) return;
      const locale = root.STI18n.locale();
      const card = previous?.dataset.locale === locale ? previous : createCard(esc, locale);
      slot.append(card);
      if (active?.matches(".key-link")) body.querySelector(".key-link").focus({ preventScroll: true });
      else if (card === previous) focus?.focus({ preventScroll: true });
      else if (focus?.dataset.centerAction) card.querySelector(`[data-center-action="${focus.dataset.centerAction}"]`).focus({ preventScroll: true });
    };
  }

  root.STSettingsAccountBenefits = Object.freeze({ prepare, showWays, showCreator });
})(globalThis);
