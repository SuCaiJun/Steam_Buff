/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 聊天工具目录的检索与分页
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";

  const SEARCH = "search_chat_tools", LIST = "list_chat_tools";
  const PAGE_SIZE = 20;
  const offsetProperty = { type: "integer", minimum: 0, description: "Next page offset returned by the directory. Start at 0." };
  const schema = (name, description, properties, required = []) => ({
    type: "function", function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } },
  });
  const schemas = Object.freeze([
    schema(SEARCH, "Search the local AI tool directory by purpose, exact name, or ID. A unique match loads its full arguments for your next request. When several match, search again using the chosen ID. Use this again whenever a later step needs a new tool.", {
      query: { type: "string", description: "The capability you need, a tool name, or an ID. Use tool-related terms, never credentials or user data." },
      offset: offsetProperty,
    }, ["query"]),
    schema(LIST, "Browse all usable AI tools in pages of names and brief descriptions. To use a tool from the list, search for its ID.", { offset: offsetProperty }),
  ]);
  const isLookup = id => id === SEARCH || id === LIST;
  const invalid = cause => Object.assign(new TypeError("工具目录查询参数无效", { cause }), { code: "CHAT_TOOL_INVALID" });

  function argumentsFor(id, raw) {
    let input;
    try { input = JSON.parse(raw); }
    catch (error) { throw invalid(error); }
    if (!input || typeof input !== "object" || Array.isArray(input)) throw invalid();
    const { query, offset = 0 } = input;
    if (!Number.isSafeInteger(offset) || offset < 0 ||
        Object.keys(input).some(key => key !== "offset" && (id !== SEARCH || key !== "query")) ||
        id === SEARCH && (typeof query !== "string" || !query.trim())) throw invalid();
    return { query: query?.trim(), offset };
  }

  const textKey = value => value.normalize("NFKC").trim().toLowerCase();
  function searchTerms(value) {
    const terms = new Set();
    for (const word of value.match(/[\p{Script=Han}]+|[\p{L}\p{N}]+/gu) ?? []) {
      if (word.length < 2) continue;
      terms.add(word);
      if (/^\p{Script=Han}/u.test(word)) {
        for (let i = 0; i < word.length - 1; i++) terms.add(word.slice(i, i + 2));
      }
    }
    return [...terms];
  }

  function relevance(entry, key, terms) {
    const name = textKey(entry.name), description = textKey(entry.description);
    let score = name.includes(key) ? 32 : description.includes(key) ? 16 : 0;
    for (const term of terms) score += name.includes(term) ? 4 : description.includes(term) ? 1 : 0;
    return score;
  }

  function brief(entry) {
    const { id, name, description, source, unavailable } = entry;
    return unavailable ? { id, name, source, unavailable }
      : { id, name, description: description.trim().split(/\r?\n|(?<=[。！？!?])|\.\s/u, 1)[0], source };
  }

  /** 查询当前配置投影，列表仅返回摘要。搜索唯一命中后，由调用端安装该工具的 Schema */
  function lookup(entries, { query, offset }) {
    let matches;
    if (query) {
      const key = textKey(query), terms = searchTerms(key);
      const exactId = entries.find(entry => entry.id === key);
      if (exactId) matches = [exactId];
      else {
        matches = entries.filter(entry => textKey(entry.name) === key);
        if (!matches.length) matches = entries.filter(entry => !entry.unavailable)
          .map(entry => ({ entry, score: relevance(entry, key, terms) }))
          .filter(item => item.score > 0).sort((a, b) => b.score - a.score).map(item => item.entry);
      }
    } else matches = entries.filter(entry => !entry.unavailable);
    const limit = offset + PAGE_SIZE, page = matches.slice(offset, limit);
    const selected = query && matches.length === 1 && page.length && !page[0].unavailable ? page[0] : undefined;
    return { selected, result: { items: page.map(brief), total: matches.length,
      nextOffset: limit < matches.length ? limit : null } };
  }

  root.STChatToolDirectory = Object.freeze({ schemas, isLookup, argumentsFor, lookup });
})(globalThis);
