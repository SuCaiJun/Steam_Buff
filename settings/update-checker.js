/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 更新检查公共客户端
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";
  if (root.STUpdateChecker) return;
  const CFG = root.STConfig;
  const CACHE_KEY = "steam_buff_update_check_cache";
  const MUTE_KEY = "steam_buff_update_prompt_state";
  const PLAN_KEY = "steam_buff_update_schedule";
  const PORT = "steam-buff-update-prompt";
  const UPDATE_PAGE = CFG.urls.updatePage;
  const detailCache = new Map();
  const loading = new Map();
  const log = root.STLoggerFactory.createLogger("settings", "update-reminder");
  function text(key, fallback, params) { return root.STI18n.text(key, fallback, params); }
  function verText(value) { return CFG.versions.text(value); }
  function cmpVer(left, right) { return CFG.versions.compare(left, right); }
  function verLabel(value, fallback = null) {
    const valueText = verText(value);
    return valueText ? `v${valueText}` : String(value || (fallback ?? text("about.common.unknownVersion", "未知版本")));
  }
  function version() { return root.chrome.runtime.getManifest().version; }
  function isStoreVersion() { return CFG.distribution.isStoreVersion(); }
  async function storageGet(keys) { return root.chrome.storage.local.get(keys); }

  async function send(message) {
    const response = root.STMessageBus?.ready
      ? await root.STMessageBus.send(message, { timeoutMs: 12_000 })
      : await root.chrome.runtime.sendMessage(message);
    if (!response?.success) throw new Error(response?.error || text("about.update.checkFailedTitle", "更新检查失败"));
    return response.data;
  }
  async function check(options = {}) { return send({ type: "UPDATE_CHECK", manual: options.manual === true }); }
  async function checkStatus() { return check(); }
  async function cached() {
    const data = await storageGet([CACHE_KEY]); const box = data[CACHE_KEY];
    if (!box || box.installedVersion !== version() || box.channel !== CFG.distribution.channel()) return null;
    return box.result && Object.hasOwn(box.result, "currentLog") ? { ...box.result, fromCache: true } : null;
  }

  async function mute(info, kind) {
    return send({ type: "UPDATE_CHECK", action: kind === "version" ? "mute-version" : "mute-cycle", version: info.remote, cycleId: info.cycleId });
  }

  function updateAction(info) {
    const labels = {
      opensource: ["updateReminder.openDownload", "打开官网下载"],
      chrome: ["updateReminder.openChrome", "打开 Chrome 商店"],
      edge: ["updateReminder.openEdge", "打开 Edge 商店"],
    };
    const label = labels[info?.channel];
    if (!label || typeof info.link !== "string" || !info.link) return null;
    const url = new URL(info.link);
    if (url.protocol !== "https:" || (info.channel === "chrome" && url.hostname !== "chromewebstore.google.com")
        || (info.channel === "edge" && url.hostname !== "microsoftedge.microsoft.com")) throw new TypeError("更新页面与渠道不匹配");
    return { label: text(...label), url: url.href };
  }
  function openUpdate(info) {
    const action = updateAction(info);
    if (!action) throw new Error("更新页面尚未配置");
    log.info("update-prompt-open-page", "用户打开对应渠道更新页面", { channel: info.channel, version: info.remote });
    return CFG.externalNavigation.open(action.url);
  }
  // 保留已有公共调用名，目标校验与导航只由 openUpdate 维护
  function openDownload(url, meta = {}) { return openUpdate({ link: url, channel: CFG.distribution.channel(), remote: meta.version }); }

  /** Port 只持有当前弹窗展示权；拒绝或断开时调用方必须释放本地弹窗 */
  function claim() {
    return new Promise((resolve, reject) => {
      const port = root.chrome.runtime.connect({ name: PORT });
      let settled = false;
      const finish = (value, error) => {
        if (settled) return;
        settled = true; root.clearTimeout(timer);
        port.onMessage.removeListener(onMessage); port.onDisconnect.removeListener(onDisconnect);
        if (error) { port.disconnect(); reject(error); } else resolve(value);
      };
      const onMessage = message => {
        if (message?.granted === true) finish({ port, info: message.info });
        else if (message?.granted === false) { finish(null); port.disconnect(); }
        else finish(null, new TypeError("更新弹窗展示权响应无效"));
      };
      const onDisconnect = () => {
        const failure = root.chrome.runtime.lastError;
        finish(null, failure ? new Error(failure.message) : undefined);
      };
      const timer = root.setTimeout(() => finish(null, new Error("更新弹窗展示权请求超时")), 5000);
      port.onMessage.addListener(onMessage); port.onDisconnect.addListener(onDisconnect);
    });
  }

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cleanText(value) {
    return String(value || "")
      .replace(/\r\n?/g, "\n")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function latestHtml(item) {
    if (item?.content) return root.STUpdateLogRenderer.markdown(item.content);
    return esc(cleanText(item?.summary || item?.title || item?.desc || text("about.update.noLog", "无更新日志")));
  }

  function normalizeDetail(row, version, ref) {
    if (row.software !== "steam-buff" || CFG.versions.compare(CFG.versions.release(row.version), version) !== 0 ||
        !Number.isSafeInteger(row.id) || row.id <= 0 || (ref && ref.id !== row.id) ||
        !Number.isSafeInteger(row.revision) || row.revision <= 0 || (ref && row.revision < ref.revision) ||
        ![row.content, row.summary, row.title, row.release_date].every(field => typeof field === "string")) {
      throw new TypeError("官网更新日志与请求的正式版本不匹配");
    }
    return { ...row, version, desc: cleanText(row.summary || row.title || row.content), releaseDate: row.release_date };
  }

  // 只有检查摘要给出了修订号才复用已读正文。单独按版本打开时向服务器核实当前正式记录
  function cachedDetail(value, ref) {
    const entry = detailCache.get(value);
    return ref && entry && entry.id === ref.id && entry.revision === ref.revision ? entry : null;
  }

  /** 同一正式记录共享在途请求。失败不写入缓存，由打开详情的界面提供重试 */
  function detail(value, ref) {
    const version = CFG.versions.release(value);
    const hit = cachedDetail(version, ref);
    if (hit) return Promise.resolve(hit);
    const key = JSON.stringify([version, ref?.id, ref?.revision]);
    if (loading.has(key)) return loading.get(key);
    const task = root.STSettingsApiRequest.getJson(CFG.urls.updateLog(version, ref?.id), {
      label: "官网更新日志详情", allowHttpError: false, endpointKey: "changelog-detail",
      parseSiteContent: row => normalizeDetail(row, version, ref),
    }).then(item => {
      if (ref && item.revision === ref.revision) detailCache.set(version, item);
      return item;
    }).finally(() => loading.delete(key));
    loading.set(key, task);
    return task;
  }

  /** 三个弹窗先显示摘要。用户关闭后丢弃迟到的结果，失败保留下载和手动重试入口 */
  async function showDetail(body, version, ref, onRendered) {
    body.setAttribute("aria-busy", "true");
    let item;
    try {
      item = await detail(version, ref);
      if (!body.isConnected) return;
      const dom = root.STDomUtils;
      dom.setTrustedHTML(body, dom.trustedHTML(latestHtml(item), "update-log-sanitized-markdown"));
    } catch (error) {
      // 读取错误已由请求层记录，渲染错误只在弹窗边界记录
      if (item) log.error("update-log-render-failed", "更新日志渲染失败", { version, error });
      if (!body.isConnected) return;
      const retry = body.ownerDocument.createElement("button");
      retry.type = "button";
      retry.className = "action";
      retry.textContent = text("about.update.logLoadFailed", "日志详情加载失败") + " · " + text("common.retry", "重试");
      retry.addEventListener("click", () => {
        retry.remove();
        if (!ref) body.textContent = text("common.loading", "正在加载");
        void showDetail(body, version, ref, onRendered);
      }, { once: true });
      if (ref) body.append(retry);
      else body.replaceChildren(retry);
    } finally {
      body.removeAttribute("aria-busy");
    }
    if (body.isConnected && onRendered) onRendered();
  }
  root.STUpdateChecker = Object.freeze({
    CACHE_KEY, MUTE_KEY, PLAN_KEY, UPDATE_PAGE,
    verText, verLabel, cmpVer, version, check, checkStatus, isStoreVersion,
    cached, mute, claim, updateAction, openUpdate, openDownload,
    cachedDetail, latestHtml, detail, showDetail, esc, cleanText,
  });
})(globalThis);
