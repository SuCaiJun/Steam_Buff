/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|功能开关行
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(() => {
  "use strict";

  function fallback(value, name) {
    if (typeof value === "function") {
      return value;
    }
    return globalThis.STSettingsHtml?.[name] || ((text) => String(text ?? ""));
  }

  function create(options = {}) {
    const esc = fallback(options.esc, "esc");
    const escAttr = fallback(options.escAttr, "escAttr");
    const available = typeof options.available === "function" ? options.available : () => true;
    const visible = typeof options.visible === "function" ? options.visible : () => true;
    const depNames = typeof options.depNames === "function" ? options.depNames : () => "上级开关";
    const lockText = typeof options.lockText === "function" ? options.lockText : (item) => item.lock || `需开启 ${depNames(item)}`;
    const state = typeof options.state === "function" ? options.state : () => true;
    const optionAvailable = typeof options.optionAvailable === "function" ? options.optionAvailable : () => true;
    const optionLockText = typeof options.optionLockText === "function" ? options.optionLockText : (option) => option.lock || "";
    const tipIconUrl = options.tipIconUrl;
    const helpIconUrl = options.helpIconUrl;
    const featureIconHtml = options.featureIconHtml;
    const externalNavigation = globalThis.STConfig.externalNavigation;
    function tr(key, fallback, params) {
      return globalThis.STI18n.text(key, fallback, params);
    }

    function itemName(item) {
      return tr(item?.nameKey, item?.name || "");
    }

    function itemDesc(item) {
      if (item.id === "library-name-mode" && options.deviceAccount()) return globalThis.STI18n.t("settings.account.device.modeDesc");
      if (item.id === "library-sort-title-original-search" && options.deviceAccount()) return globalThis.STI18n.t("settings.account.device.sortDesc");
      return tr(item?.descKey, item?.desc || "");
    }

    function itemBadge(item) {
      if (item.memberFeature && options.deviceAccount()) return "";
      return tr(item?.badgeKey, item?.badge || "");
    }

    function optionLabel(option) {
      if (option.value === "independent" && options.deviceAccount()) return globalThis.STI18n.t("settings.account.device.mode");
      if (option.value === "steam-sort" && options.deviceAccount()) return globalThis.STI18n.t("settings.account.device.sortMode");
      return tr(option?.labelKey, option?.label || "");
    }

    function switchHtml(item) {
      const checked = item.disabled === true ? false : state(item.id) !== false;
      const enabled = available(item);
      const name = itemName(item);
      const tip = enabled ? name : lockText(item) || name;
      return `
        <button class="switch" type="button" role="switch" aria-checked="${checked ? "true" : "false"}" data-feature="${escAttr(item.id)}" aria-label="${escAttr(name)}" title="${escAttr(tip)}" ${enabled ? "" : "disabled"}>
          <span class="knob"></span>
        </button>
      `;
    }

    function sourceTipHtml(item) {
      const tip = String(tr(item?.sourceTipKey, item?.sourceTip || "")).trim();
      if (!tip) return "";
      return `
        <span class="source-tip" tabindex="0" aria-label="${escAttr(tip)}">
          <img class="source-tip-icon" src="${escAttr(tipIconUrl())}" alt="" aria-hidden="true">
          <span class="source-tip-popover" role="tooltip">${esc(tip)}</span>
        </span>
      `;
    }

    function helpLinkHtml(item, kind = "feature") {
      const href = globalThis.STSettingsNavigation.tutorialUrl(kind, item.id);
      if (!href) return "";
      const navigation = externalNavigation.resolve(href);
      const target = navigation.target ? ` target="${escAttr(navigation.target)}"` : "";
      const label = tr("settings.tutorial.view", "查看教程：$name$", { name: itemName(item) });
      return `
        <a class="feature-tutorial" href="${escAttr(navigation.href)}"${target} rel="${escAttr(navigation.rel)}" title="${escAttr(label)}" aria-label="${escAttr(label)}">
          <img class="feature-tutorial-icon" src="${escAttr(helpIconUrl())}" alt="" aria-hidden="true">
        </a>
      `;
    }

    function itemHtml(cat, item) {
      const enabled = available(item);
      const tip = enabled ? "" : lockText(item);
      const badgeClass = item.member === true ? "feature-badge member" : "feature-badge";
      const badge = item.badge ? itemBadge(item) : "";
      const aiServiceLink = item.aiTasks
        ? ` <button class="setting-jump" type="button" data-settings-jump="ai-service-list">${esc(tr("settings.center.aiServiceLocation", "前往 AI 服务配置"))} <span aria-hidden="true">›</span></button>`
        : "";
      return `
        <article class="feature toggle-row${enabled ? "" : " disabled"}" data-settings-search-feature="${escAttr(item.id)}"${visible(item) ? "" : " hidden"}${tip ? ` title="${escAttr(tip)}"` : ""}>
          <div class="feature-main row-info">
            <div class="feature-title row-name">
              <span>${esc(itemName(item))}</span>
              ${badge ? `<span class="${badgeClass}">${esc(badge)}</span>` : ""}
              ${helpLinkHtml(item)}
              ${tip ? `<span class="feature-lock">${esc(tip)}</span>` : ""}
            </div>
            <div class="feature-desc row-desc">${sourceTipHtml(item)}<span>${esc(itemDesc(item))}${aiServiceLink}</span></div>
            ${item.id === "game-notes" ? `<button class="setting-jump" type="button" data-settings-jump="store-title-custom-name">${esc(tr("settings.center.storeNameLocation", "前往商店自定义名称"))}</button>` : ""}
          </div>
          ${controlHtml(item)}
        </article>
      `;
    }

    function masterItemHtml(item) {
      return `
        <article class="feature master-toggle" data-settings-search-feature="${escAttr(item.id)}">
          <div class="icon-pad">${featureIconHtml(item.id)}</div>
          <div class="feature-main row-info">
            <div class="feature-title row-name"><span>${esc(itemName(item))}</span>${helpLinkHtml(item)}</div>
            <div class="feature-desc row-desc">${sourceTipHtml(item)}<span>${esc(itemDesc(item))}</span></div>
          </div>
          ${switchHtml(item)}
        </article>
      `;
    }

    function booleanMode(item) {
      const options = Array.isArray(item?.options) ? item.options : [];
      return options.length > 0 && options.every((option) => typeof option.value === "boolean");
    }

    function modeRadioValue(option) {
      return typeof option.value === "boolean" ? (option.value ? "true" : "false") : String(option.value ?? "");
    }

    function modeSelectedValue(item) {
      if (booleanMode(item)) {
        return state(item.id) === true;
      }
      const stored = String(state(item.id) || item.default || "");
      const options = Array.isArray(item.options) ? item.options : [];
      const current = options.find((option) => String(option.value) === stored);
      if (current && optionAvailable(current)) {
        return stored;
      }
      const fallback = options.find((option) => optionAvailable(option));
      return fallback ? String(fallback.value) : stored;
    }

    function modeHtml(item) {
      const enabled = available(item);
      const selected = modeSelectedValue(item);
      const asBoolean = booleanMode(item);
      const name = itemName(item);
      const options = Array.isArray(item.options) ? item.options : [];
      return `
        <div class="setting-mode" role="radiogroup" aria-label="${escAttr(name)}" data-setting-mode="${escAttr(item.id)}" aria-disabled="${enabled ? "false" : "true"}">
          ${options.map((option) => {
            const radioValue = modeRadioValue(option);
            const optionOn = enabled && optionAvailable(option);
            const checked = asBoolean ? selected === (option.value === true) : selected === String(option.value);
            const tip = optionOn ? optionLabel(option) : optionLockText(option);
            return `
              <label class="setting-mode-option${checked ? " selected" : ""}${optionOn ? "" : " disabled"}"${tip ? ` title="${escAttr(tip)}"` : ""}>
                <input type="radio" name="${escAttr(item.id)}" value="${escAttr(radioValue)}" data-setting-mode-option="${escAttr(item.id)}" ${checked ? "checked" : ""} ${optionOn ? "" : "disabled"}>
                <span>${esc(optionLabel(option))}</span>
              </label>
            `;
          }).join("")}
        </div>
      `;
    }

    function orderValues(item) {
      const stored = state(item.id);
      const fallback = Array.isArray(item.default) ? item.default.slice() : [];
      const allowed = new Set((item.options || []).map((option) => option.value));
      const out = [];
      for (const value of Array.isArray(stored) ? stored : []) {
        if (allowed.has(value) && !out.includes(value)) {
          out.push(value);
        }
      }
      for (const value of fallback) {
        if (allowed.has(value) && !out.includes(value)) {
          out.push(value);
        }
      }
      return out;
    }

    function orderHtml(item) {
      const enabled = available(item);
      const name = itemName(item);
      const labels = new Map((item.options || []).map((option) => [option.value, optionLabel(option)]));
      const values = orderValues(item);
      return `
        <ol class="setting-order" data-setting-order="${escAttr(item.id)}" aria-label="${escAttr(name)}" aria-disabled="${enabled ? "false" : "true"}">
          ${values.map((value, index) => `
            <li class="setting-order-item" draggable="${enabled ? "true" : "false"}" tabindex="0" data-setting-order-item="${escAttr(value)}" data-setting-order-index="${index}">
              <span class="setting-order-handle" aria-hidden="true"></span>
              <span class="setting-order-label">${esc(labels.get(value) || value)}</span>
              <button class="setting-order-move" type="button" data-setting-order-up="${escAttr(value)}" aria-label="${escAttr(tr("settings.order.moveUp", "上移"))}" ${index === 0 || !enabled ? "disabled" : ""}>${esc(tr("settings.order.moveUp", "上移"))}</button>
              <button class="setting-order-move" type="button" data-setting-order-down="${escAttr(value)}" aria-label="${escAttr(tr("settings.order.moveDown", "下移"))}" ${index === values.length - 1 || !enabled ? "disabled" : ""}>${esc(tr("settings.order.moveDown", "下移"))}</button>
            </li>
          `).join("")}
        </ol>
      `;
    }

    function controlHtml(item) {
      if (item?.control === "mode") {
        return modeHtml(item);
      }
      if (item?.control === "order") {
        return orderHtml(item);
      }
      return switchHtml(item);
    }

    return Object.freeze({ itemHtml, masterItemHtml, sourceTipHtml, switchHtml, modeHtml, orderHtml, controlHtml, helpLinkHtml });
  }

  const api = Object.freeze({ create });
  globalThis.STSettingsFeatureRow = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
