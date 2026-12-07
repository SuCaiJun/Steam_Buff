/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|账号页捐赠权益对照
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
    closed: ["unsupported", "unsupported", "unsupported"],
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
      ["advanced", "donors"], ["backup"], ["cloud", "closed"],
    ]],
    ["shopping", [
      ["gameDetails"], ["reviews"], ["history"], ["compare"], ["prediction"], ["saleDates"],
      ["alerts", "donors"], ["cart"], ["checkout"], ["free"], ["wallet"], ["walletCode"], ["spending"],
    ]],
  ];
  const total = groups.reduce((count, [, rows]) => count + rows.length, 0);

  function tr(key, params) {
    return root.STI18n.t("settings.account.benefits." + key, params);
  }

  function createCard(esc, locale) {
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
      <th scope="col" aria-label="${t(tier)}" aria-describedby="benefit-level-${tier} benefit-summary-${tier}">
        <span class="benefit-tier-level" id="benefit-level-${tier}">${index ? "VIP" + index : t("freeAccount")}</span>
        <strong class="benefit-tier-name">${t(tier)}</strong>
        <span class="benefit-tier-summary" id="benefit-summary-${tier}">${t(tier + "Summary", { count: limits.names })}</span>
      </th>`).join("");
    const tableBodies = directory.map(group => `
      <tbody aria-label="${esc(group.name)}">${group.rows.map((row, index) => `
        <tr>${index === 0 ? `<th class="benefit-group" scope="rowgroup" rowspan="${group.rows.length}">${groupTitle(group.name)}</th>` : ""}
          <th class="benefit-feature" scope="row" title="${esc(row.note)}" aria-description="${esc(row.note)}">${esc(row.label)}</th>
          ${row.cells.map(value => `<td>${mark(value)}</td>`).join("")}
        </tr>`).join("")}</tbody>`).join("");

    const html = `
      <header class="benefit-hero">
        <div><h2 id="account-benefits-title">${t("title")}</h2><p>${t("intro")}</p>
          <button type="button" class="benefit-donate" data-center-action="donate">${t("donate")} <span aria-hidden="true">↗</span></button>
        </div>
        <img src="../images/ui/donation-ticket.webp" width="760" height="389" alt="" draggable="false">
      </header>
      <div class="benefit-toolbar">
        <span class="benefit-count" role="status">${t("total", { total })}</span>
        <span class="benefit-legend" aria-hidden="true">✓ ${t("yes")}　${t("unsupported")}</span>
        <label class="benefit-difference"><input type="checkbox" data-benefit-input="difference">${t("different")}</label>
      </div>
      <div class="benefit-frame"><div class="benefit-scroll" tabindex="0" role="region" aria-label="${t("table")}">
        <table class="benefit-table"><caption class="benefit-sr">${t("table")}</caption>
          <colgroup><col class="benefit-group-col"><col class="benefit-feature-col"><col><col><col></colgroup>
          <thead><tr><th scope="col">${t("category")}</th><th scope="col">${t("feature")}</th>${tierHeaders}</tr></thead>
          ${tableBodies}
          <tbody class="benefit-upcoming"><tr><th class="benefit-group" scope="rowgroup">${groupTitle(upcoming)}</th><td colspan="4">${esc(upcomingNote)}</td></tr></tbody>
        </table>
      </div></div>
      <p class="benefit-disclaimer">${t("disclaimer")}</p>`;
    root.STDomUtils.setTrustedHTML(card, root.STDomUtils.trustedHTML(html, "account-benefits-comparison"));

    const difference = card.querySelector('[type="checkbox"]');
    const scroller = card.querySelector(".benefit-scroll");
    const table = scroller.querySelector("table");
    const preview = table.tBodies[directory.length];
    const status = card.querySelector(".benefit-count");
    // 窄屏的横向滚动区会截断原生纵向吸顶。视觉表头跟随同一份列宽、标题与横向位置，
    // 纵向吸顶及表尾退出由外层处理。辅助技术始终读取原表及其列标题。
    const pinned = document.createElement("div");
    pinned.className = "benefit-pinned";
    pinned.setAttribute("aria-hidden", "true");
    const header = table.cloneNode(false);
    header.append(table.querySelector("colgroup").cloneNode(true), table.tHead.cloneNode(true));
    header.querySelectorAll("[id]").forEach(node => node.removeAttribute("id"));
    header.querySelectorAll("[aria-describedby]").forEach(node => node.removeAttribute("aria-describedby"));
    pinned.append(header);
    scroller.before(pinned);
    scroller.addEventListener("scroll", () => { pinned.scrollLeft = scroller.scrollLeft; });
    function filter() {
      let visible = 0;
      directory.forEach((group, index) => {
        const body = table.tBodies[index];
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
   * 同一语言下复用筛选、焦点与横向滚动；离开账号页后由 DOM 生命周期释放
   */
  function prepare(body, esc) {
    const previous = body.querySelector(".account-benefits");
    const active = body.getRootNode().activeElement;
    const focus = previous?.contains(active) ? active : null;
    const scroll = previous?.querySelector(".benefit-scroll").scrollLeft || 0;
    return () => {
      const slot = body.querySelector(".account-benefits-slot");
      if (!slot) return;
      const locale = root.STI18n.locale();
      const card = previous?.dataset.locale === locale ? previous : createCard(esc, locale);
      slot.append(card);
      if (card === previous) {
        card.querySelector(".benefit-scroll").scrollLeft = scroll;
        focus?.focus({ preventScroll: true });
      }
    };
  }

  root.STSettingsAccountBenefits = Object.freeze({ prepare });
})(globalThis);
