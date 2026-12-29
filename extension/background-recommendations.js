/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 三端推荐缓存与原生 Steam 聊天的一次性投递
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const TTL = 300_000;
  const TICKET_KEY = "st.ai.recommendation-selection";
  const cache = new Map();
  const inFlight = new Map();
  let ticketWrites = Promise.resolve();

  async function get(request, sender, fetchText) {
    const { surface, locale, placement = "hover" } = request;
    if (sender.id !== chrome.runtime.id || !root.STAIRecommendations.supports(surface, placement) || !root.STI18n.SUPPORTED.includes(locale)) {
      throw new Error("推荐读取参数或来源无效");
    }
    const key = surface + ":" + placement + ":" + locale;
    const existing = cache.get(key);
    if (existing?.expires > Date.now()) return existing;
    if (inFlight.has(key)) return inFlight.get(key);
    const tag = locale.replace("_", "-");
    const url = root.STConfig.urls.recommendations(surface, placement, tag);
    const task = read(url, surface, tag, placement, fetchText).then(data => {
      const record = { ...data, expires: Date.now() + TTL };
      cache.set(key, record);
      return record;
    }).finally(() => inFlight.delete(key));
    inFlight.set(key, task);
    return task;
  }

  async function read(url, surface, locale, placement, fetchText) {
    const { response, data } = await fetchText(url, { credentials: "omit", redirect: "error", cache: "no-store" }, 15_000);
    // 主站会同时返回 HTTP 状态和业务错误，网关错误页则可能根本不是 JSON
    const httpError = response.ok ? "" : "推荐接口返回 HTTP " + response.status;
    let value;
    try {
      value = root.STConfig.contentData(JSON.parse(data));
    } catch (error) {
      if (error.name === "BusinessError") {
        if (httpError) error.message = httpError + " · " + error.message;
      } else if (error instanceof SyntaxError || error instanceof TypeError) {
        error.message = httpError || "素材君内容接口返回格式异常";
        error.status = response.status;
      }
      throw error;
    }
    if (httpError) throw Object.assign(new Error(httpError), { status: response.status });
    if (value.surface !== surface || value.locale !== locale || value.placement !== placement ||
        !Number.isSafeInteger(value.revision) || value.revision < 0 || !Array.isArray(value.list)) {
      throw new Error("推荐响应与当前入口、位置或语言不匹配");
    }
    const items = value.list.map(root.STAIRecommendations.item);
    if (new Set(items.map(entry => entry.id)).size !== items.length) throw new TypeError("推荐响应包含重复条目");
    return { items };
  }

  function fromPage(sender, name) {
    if (sender.id !== chrome.runtime.id || !sender.url) return false;
    return sender.url.split("?")[0] === chrome.runtime.getURL(name);
  }

  function editTickets(edit) {
    const result = ticketWrites.then(async () => {
      const storage = chrome.storage.session;
      const saved = (await storage.get(TICKET_KEY))[TICKET_KEY] || {};
      const tickets = Object.fromEntries(Object.entries(saved).filter(([, ticket]) => ticket.expires > Date.now()));
      const selected = edit(tickets);
      if (Object.keys(tickets).length) await storage.set({ [TICKET_KEY]: tickets });
      else await storage.remove(TICKET_KEY);
      return selected;
    });
    // 当前调用收到原始拒绝，后续独立点击仍可排队。
    ticketWrites = result.then(() => undefined, () => undefined);
    return result;
  }

  /** 只有隔离推荐页能创建票据，Steam 宿主只拿到一次性引用。 */
  function select(request, sender) {
    if (!fromPage(sender, "ai/recommendations.html")) throw new Error("推荐选择来源无效");
    const entry = root.STAIRecommendations.item(request.item);
    const scope = new URL(sender.url).searchParams.get("recommendationScope");
    if (!scope || !/^[a-f0-9-]{36}$/i.test(scope)) throw new Error("推荐窗口范围无效");
    if (entry.action === "open_url") throw new Error("网页链接不进入聊天");
    return editTickets(tickets => {
      const reference = crypto.randomUUID();
      tickets[reference] = { entry, scope, expires: Date.now() + TTL };
      return reference;
    });
  }

  function take(request, sender) {
    if (!fromPage(sender, "ai/chat.html") || typeof request.reference !== "string" ||
        !/^[a-f0-9-]{36}$/i.test(request.reference)) throw new Error("推荐投递来源或引用无效");
    const params = new URL(sender.url).searchParams;
    if (params.get("layout") !== "desktop" || params.get("titlebar") !== "hosted") throw new Error("推荐投递窗口无效");
    return editTickets(tickets => {
      if (!Object.hasOwn(tickets, request.reference)) throw new Error("推荐引用已使用或过期");
      if (tickets[request.reference].scope !== params.get("recommendationScope")) throw new Error("推荐引用不属于此聊天窗口");
      const { entry } = tickets[request.reference];
      delete tickets[request.reference];
      return entry;
    });
  }

  root.STBackgroundRecommendations = Object.freeze({ get, select, take });
})(globalThis);
