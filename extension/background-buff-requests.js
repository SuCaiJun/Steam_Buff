/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : V2 在途查询共享、分批及按调用方拆分
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */

((root) => {
  "use strict";
  const reads = new Set(["markets", "prices/current", "prices/history", "festivals", "names/resolve",
    "names/store", "names/list", "names/get", "names/query", "notes/list", "notes/query", "community/list", "monitors/query",
    "monitors/page", "submissions/status"]);
  const writes = new Map([
    ["names/save", ["names", "submissions", "snapshot"]], ["names/delete", ["names", "submissions", "snapshot"]],
    ["submissions/submit", ["names", "submissions", "snapshot"]], ["notes/save", ["notes"]],
    ["community/vote", ["community", "names"]], ["community/contribute", ["community", "names"]],
    ["monitors/save", ["monitors"]], ["monitors/delete", ["monitors"]],
  ]);
  const exact = new Map(), batches = new Map(), versions = new Map();
  let generation = 0;
  const stale = () => Object.assign(new Error(root.STI18n.text("buff_stale", "数据已更新，请重新读取")), { code: "stale-read", buffLabel: { key: "buff_stale", suffix: "" } });

  function reset() {
    generation++;
    exact.clear();
    batches.clear();
    versions.clear();
  }

  // 写入开始和结束均淘汰旧的读取，不能让写入期间启动的读取覆盖成功回执
  function invalidate(families) {
    for (const family of families) versions.set(family, (versions.get(family) || 0) + 1);
  }

  function shared(key, send) {
    if (exact.has(key)) return exact.get(key);
    const flight = send().finally(() => {
      if (exact.get(key) === flight) exact.delete(key);
    });
    exact.set(key, flight);
    return flight;
  }

  function shape(action, data) {
    if (!Array.isArray(data.appids) || !data.appids.length ||
        !data.appids.every(id => Number.isSafeInteger(id) && id > 0 && id <= 0xffffffff)) return;
    const { appids, ...rest } = data;
    if (action === "notes/query") {
      if (data.after !== undefined || data.page_size !== 80 || appids.length > 80) return;
    } else if (action === "prices/current") {
      if (!Array.isArray(data.regions) || !data.regions.length || !data.regions.every(v => typeof v === "string")) return;
      rest.regions = [...new Set(data.regions)].sort();
    } else if (action !== "names/resolve" && action !== "names/store") return;
    return rest;
  }

  // 一个请求只能加入相同条件和相同市场集合的桶。已发出的交集按 AppID 复用，差集单独发送
  function enqueue(pool, id, send, check) {
    if (pool.byId.has(id)) return pool.byId.get(id);
    let job = pool.ready;
    if (!job || job.ids.length === pool.size) {
      job = { ids: [] };
      pool.ready = job;
      const part = job;
      job.promise = Promise.resolve().then(async () => {
        await check();
        if (pool.ready === part) pool.ready = null;
        return send(part.ids);
      }).finally(() => {
        if (pool.ready === part) pool.ready = null;
        for (const key of part.ids) pool.byId.delete(key);
        if (!pool.byId.size && batches.get(pool.key) === pool) batches.delete(pool.key);
      });
    }
    job.ids.push(id);
    pool.byId.set(id, job);
    return job;
  }

  function indexPart(action, response, ids, regions) {
    const { data, request_id: requestId } = response;
    const expected = new Set(ids);
    const byId = new Map();
    const prices = action === "prices/current", notes = action === "notes/query";
    const valid = ok => {
      if (!ok) throw Object.assign(new TypeError(root.STI18n.text("buff_batch", "批量响应不完整 · ") + action), { requestId, code: "invalid-response", buffLabel: { key: "buff_batch", suffix: action } });
    };
    valid(Array.isArray(data.items) && (prices || data.partial !== true));
    if (notes) {
      valid(data.next === null && Array.isArray(data.missing_appids));
      for (const id of data.missing_appids) valid(expected.delete(id));
    }
    for (const item of data.items) {
      if (prices) {
        valid(expected.has(item.appid) && regions.includes(item.region));
        if (!byId.has(item.appid)) byId.set(item.appid, new Map());
        const row = byId.get(item.appid);
        valid(!row.has(item.region) && ["available", "unavailable", "unknown", "unverified", "paused", "not_collected"].includes(item.status));
        row.set(item.region, item);
      } else {
        valid(expected.delete(item.appid));
        byId.set(item.appid, item);
      }
    }
    if (prices) valid(ids.every(id => byId.get(id)?.size === regions.length));
    else valid(!expected.size);
    return { response, byId };
  }

  async function batch(key, action, data, rest, send, check) {
    if (!batches.has(key)) batches.set(key, { key, byId: new Map(), size: action.startsWith("names/") ? 100 : 80 });
    const pool = batches.get(key);
    const ids = [...new Set(data.appids)];
    const load = async appids => indexPart(action, await send({ ...rest, appids }), appids, rest.regions);
    const jobs = ids.map(id => enqueue(pool, id, load, check));
    const parts = await Promise.all(jobs.map(job => job.promise));
    const items = [], missing = [], processing = {};
    const regions = action === "prices/current" ? new Set(data.regions) : null;
    for (const [i, id] of ids.entries()) {
      const row = parts[i].byId.get(id);
      if (action === "prices/current") {
        for (const region of regions) items.push(row.get(region));
      } else if (row) {
        items.push(row);
        const states = parts[i].response.data.processing;
        if (states && Object.hasOwn(states, id)) processing[id] = states[id];
      } else missing.push(id);
    }
    const result = { items };
    if (action === "notes/query") Object.assign(result, { next: null, missing_appids: missing });
    if (Object.keys(processing).length) result.processing = processing;
    const partial = action === "prices/current" && items.some(item => !["available", "unavailable"].includes(item.status));
    return { ...parts[0].response, data: { ...result, partial } };
  }

  /** 只接入后台已核对归属的动作。写入、扣量及会改变状态的查询各自保留独立回执 */
  async function run(input, profile, send, guard) {
    const { epoch, ownerId, action, data } = input;
    if (!reads.has(action)) {
      const affected = writes.get(action);
      if (!affected) return send(data);
      const start = generation;
      invalidate(affected);
      try { return await send(data); }
      finally { if (start === generation) invalidate(affected); }
    }
    const family = action.split("/")[0];
    const start = generation, before = versions.get(family);
    const check = async () => {
      await guard();
      if (start !== generation || before !== versions.get(family)) throw stale();
    };
    const rest = shape(action, data);
    const key = JSON.stringify(["V2", epoch, ownerId, profile, start, before, action, rest || data]);
    const result = rest
      ? await batch(key, action, data, rest, send, check)
      : await shared(key, () => send(data));
    await check();
    return result;
  }

  /** 同步只合并整轮请求，回执核对不可复用任务完成前发出的旧页面或其中任意单页 */
  function snapshot(bound, revision, load, afterReceipt = false) {
    const start = generation, version = versions.get("snapshot");
    const key = JSON.stringify(["snapshot", bound.epoch, bound.ownerId, revision, start, version, afterReceipt]);
    return shared(key, async () => {
      const reply = await load();
      if (generation !== start || version !== versions.get("snapshot")) throw stale();
      return reply;
    });
  }

  root.STBuffRequests = Object.freeze({ run, reset, snapshot });
})(globalThis);
