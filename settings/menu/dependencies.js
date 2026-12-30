/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|依赖联动与功能行渲染
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  function fallback(value, name) {
    if (typeof value === "function") {
      return value;
    }
    return root.STSettingsHtml?.[name] || ((text) => String(text ?? ""));
  }

  function featureIconHtml(id) {
    const url = root.STSettingsAssets.featureIcon(id);
    const safeUrl = root.STSettingsHtml?.escAttr?.(url) || String(url);
    return `<img class="feature-icon-img" src="${safeUrl}" alt="" aria-hidden="true">`;
  }

  // getThirdPartyServices 按需返回第三方服务面板当前配置，供相应依赖读取启用值
  function create(options = {}) {
    const catalog = options.catalog || root.STSettings?.catalog || {};
    const getStates = typeof options.getStates === "function" ? options.getStates : () => ({});
    const getMembership = typeof options.getMembership === "function" ? options.getMembership : () => ({ active: false, features: {} });
    const membershipGate = root.STSettingsMembership || root.STSettings?.membership || {};
    const esc = fallback(options.esc, "esc");
    const escAttr = fallback(options.escAttr, "escAttr");
    const tipIconUrl = options.tipIconUrl;
    const helpIconUrl = options.helpIconUrl;
    let rows = null;

    function tr(key, fallback, params) {
      return root.STI18n.text(key, fallback, params);
    }

    function itemName(item) {
      return tr(item?.nameKey, item?.name || "");
    }

    function state(id) {
      return (getStates() || {})[id];
    }

    function memberState() {
      return getMembership() || membershipGate.empty?.() || { active: false, features: {}, identity: "赞助者身份" };
    }

    // 名称方案的可见性沿用运行时的有效模式，保留会员失效时回到 Steam 方案的语义
    function availableInMode(item) {
      if (!item.visibleInLibraryNameMode) return true;
      return root.STConfig.effectiveLibraryNameMode(getStates(), memberState()) === item.visibleInLibraryNameMode;
    }

    function dependency(item) {
      return catalog.dependency?.(item) || { mode: "all", ids: [] };
    }

    function depReady(id, seen) {
      // 第三方服务由配置面板保存启用值，不读取目录中的同名占位开关
      if (id === "third-party-services") {
        return options.getThirdPartyServices().enabled === true;
      }
      if (state(id) === false) {
        return false;
      }
      const item = catalog.featureById?.(id);
      if (!item || seen.has(id)) {
        return true;
      }
      return available(item, seen);
    }

    function available(item, seen = new Set()) {
      if (item?.disabled === true || !availableInMode(item)) {
        return false;
      }
      if (membershipGate.canUse?.(item, memberState()) === false) {
        return false;
      }
      const dep = dependency(item);
      if (!dep.ids.length) return true;
      const path = new Set(seen);
      if (item?.id) path.add(item.id);
      return dep.mode === "any"
        ? dep.ids.some(id => depReady(id, path))
        : dep.ids.every(id => depReady(id, path));
    }

    function depNames(item) {
      const dep = dependency(item);
      const sep = dep.mode === "any" ? tr("settings.lock.depOr", " 或 ") : tr("settings.lock.depAnd", " 和 ");
      return dep.ids.map(id => itemName(catalog.featureById?.(id) || {}) || tr("settings.lock.parentSwitch", "上级开关")).join(sep);
    }

    function lockText(item) {
      if (item?.disabled === true) {
        return tr(item.lockKey, item.lock || tr("settings.lock.disabled", "暂不可用"));
      }
      if (membershipGate.canUse?.(item, memberState()) === false) {
        const member = memberState();
        if (member.version === "V2") return membershipGate.lockText(item, member);
        return tr(item.lockKey, membershipGate.lockText?.(item, member) || item.lock || "赞助者身份可用");
      }
      // 名称方案的适用条件已常驻在功能描述里。
      if (!availableInMode(item)) return "";
      return tr(item.lockKey, item.lock || tr("settings.lock.depRequired", "需开启 $names$", { names: depNames(item) }));
    }

    function depAvailable(id) {
      const item = catalog.featureById?.(id);
      return item ? available(item) : true;
    }

    function dependentIds(id) {
      const seen = new Set([id]);
      for (const parent of seen) {
        for (const child of catalog.dependentsOf(parent)) seen.add(child);
      }
      seen.delete(id);
      return Array.from(seen);
    }

    function featureRows() {
      if (!rows) {
        rows = root.STSettingsFeatureRow?.create?.({
          esc,
          escAttr,
          tipIconUrl,
          helpIconUrl,
          available,
          depNames,
          lockText,
          state,
          deviceAccount: () => memberState().version === "V2",
          optionAvailable(option) {
            return membershipGate.canUse?.(option, memberState()) !== false;
          },
          optionLockText(option) {
            return membershipGate.lockText?.(option, memberState()) || option.lock || "";
          },
          featureIconHtml,
        }) || {};
      }
      return rows;
    }

    function switchHtml(item) {
      return featureRows().switchHtml?.(item) || "";
    }

    function sourceTipHtml(item) {
      return featureRows().sourceTipHtml?.(item) || "";
    }

    function itemHtml(cat, item) {
      return featureRows().itemHtml?.(cat, item) || "";
    }

    function masterItemHtml(item) {
      return featureRows().masterItemHtml?.(item) || "";
    }

    function helpLinkHtml(item, kind) {
      return featureRows().helpLinkHtml?.(item, kind) || "";
    }

    function orderHtml(item) {
      return featureRows().orderHtml?.(item) || "";
    }

    function featureControls(shadow, id) {
      const switches = Array.from(shadow.querySelectorAll(".switch"))
        .filter(sw => sw.dataset.feature === id);
      const modes = Array.from(shadow.querySelectorAll("[data-setting-mode-option]"))
        .filter(input => input.dataset.settingModeOption === id);
      const orders = Array.from(shadow.querySelectorAll("[data-setting-order]"))
        .filter(list => list.dataset.settingOrder === id);
      return [...switches, ...modes, ...orders];
    }

    function updateFeature(shadow, id) {
      const item = catalog.featureById?.(id);
      const controls = featureControls(shadow, id);
      const first = controls[0] || null;
      const row = first?.closest(".feature");
      if (!item || !first || !row) {
        return false;
      }

      const enabled = available(item);
      const checked = item.disabled === true ? false : state(id) !== false;
      const tip = enabled ? "" : lockText(item);
      const title = row.querySelector(".feature-title");
      let lock = title?.querySelector(".feature-lock");

      row.classList.toggle("disabled", !enabled);
      if (tip) {
        row.setAttribute("title", tip);
      } else {
        row.removeAttribute("title");
      }
      for (const control of controls) {
        if (control.classList.contains("switch")) {
          control.disabled = !enabled;
          control.setAttribute("title", tip || itemName(item));
          control.setAttribute("aria-checked", checked ? "true" : "false");
        } else if (control.matches?.("[data-setting-mode-option]")) {
          const option = (item.options || []).find((entry) => {
            const radioValue = typeof entry.value === "boolean" ? (entry.value ? "true" : "false") : String(entry.value);
            return radioValue === control.value;
          });
          const optionOn = enabled && membershipGate.canUse?.(option || {}, memberState()) !== false;
          control.disabled = !optionOn;
          control.closest(".setting-mode-option")?.classList.toggle("disabled", !optionOn);
          const current = state(id);
          const selected = typeof current === "boolean"
            ? (control.value === "true") === current
            : control.value === String(current);
          control.checked = selected;
          control.closest(".setting-mode-option")?.classList.toggle("selected", selected);
        } else if (control.matches?.("[data-setting-order]")) {
          control.setAttribute("aria-disabled", enabled ? "false" : "true");
          for (const itemNode of Array.from(control.querySelectorAll("[data-setting-order-item]"))) {
            itemNode.setAttribute("draggable", enabled ? "true" : "false");
          }
        }
      }
      row.querySelector("[data-setting-mode]")?.setAttribute("aria-disabled", enabled ? "false" : "true");

      if (tip && title) {
        if (!lock) {
          lock = document.createElement("span");
          lock.className = "feature-lock";
          title.appendChild(lock);
        }
        lock.textContent = tip;
      } else {
        lock?.remove();
      }

      return true;
    }

    return Object.freeze({
      available,
      depNames,
      lockText,
      depAvailable,
      dependentIds,
      itemHtml,
      masterItemHtml,
      sourceTipHtml,
      switchHtml,
      helpLinkHtml,
      orderHtml,
      updateFeature,
    });
  }

  const api = Object.freeze({ create });
  root.STSettingsMenuDependencies = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
