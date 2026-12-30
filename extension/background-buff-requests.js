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
  const { limits } = root.STBuff;
  const reads = new Set(["markets", "prices/current", "prices/history", "prices/offers", "prices/app-history", "festivals", "names/resolve",
    "names/store", "names/list", "names/get", "names/batch", "notes/list", "notes/get", "notes/batch", "community/list", "community/names", "community/aliases", "monitors/batch",
    "monitors/list", "names/job-result", "names/job-results"]);
  const writes = new Map([
    ["names/save", ["names", "snapshot"]], ["names/delete", ["names", "snapshot"]],
    ["names/create-job", ["names", "snapshot"]], ["notes/save", ["notes"]],
    ["community/vote", ["community", "names"]], ["community/contribute", ["community", "names"]],
    ["monitors/create", ["monitors"]], ["monitors/update", ["monitors"]], ["monitors/delete", ["monitors"]],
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
    if (action === "notes/batch") {
      if (data.cursor !== undefined || data.limit !== limits.notes || appids.length > limits.notes) return;
    } else if (action === "prices/current") {
      if (!Array.isArray(data.regions) || !data.regions.length || !data.regions.every(v => typeof v === "string")) return;
      rest.regions = [...new Set(data.regions)].sort();
      if (rest.regions.length > limits.regions) return;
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
    const prices = action === "prices/current", notes = action === "notes/batch";
    const valid = ok => {
      if (!ok) throw Object.assign(new TypeError(root.STI18n.text("buff_batch", "批量响应不完整 · ") + action), { requestId, code: "invalid-response", buffLabel: { key: "buff_batch", suffix: action } });
    };
    valid(Array.isArray(data.list) && (prices || data.partial !== true));
    if (notes) {
      valid(!data.has_more && Array.isArray(data.missing_appids));
      for (const id of data.missing_appids) valid(expected.delete(id));
    }
    for (const item of data.list) {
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
    // 相同市场集合共用一批。按组合数计算容量，大请求逐批推进，避免同时发出所有分片
    const size = action === "prices/current" ? Math.floor(limits.pricePairs / rest.regions.length)
      : action === "notes/batch" ? limits.notes : limits.appids;
    const ids = [...new Set(data.appids)];
    const load = async appids => indexPart(action, await send({ ...rest, appids }), appids, rest.regions);
    const parts = [];
    for (let start = 0; start < ids.length; start += size) {
      if (!batches.has(key)) batches.set(key, { key, byId: new Map(), size });
      const pool = batches.get(key);
      const jobs = ids.slice(start, start + size).map(id => enqueue(pool, id, load, check));
      parts.push(...await Promise.all(jobs.map(job => job.promise)));
    }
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
    const result = { list: items };
    if (action === "notes/batch") Object.assign(result, { has_more: false, limit: rest.limit, missing_appids: missing });
    if (Object.keys(processing).length) result.processing = processing;
    const partial = action === "prices/current" && items.some(item => !["available", "unavailable"].includes(item.status));
    return { ...parts[0].response, data: { ...result, partial } };
  }

  // 不同目标可能命中同一条监控。按规则编号合并，保留最后一次读取的渠道状态
  async function monitorBatch(data, send, check) {
    const rows = new Map();
    let reply;
    for (let i = 0; i < data.items.length; i += limits.monitorTargets) {
      await check();
      reply = await send({ ...data, items: data.items.slice(i, i + limits.monitorTargets) });
      root.STBuff.ensure(reply.data.partial !== true, "monitors/batch", reply.data);
      for (const row of reply.data.list) {
        root.STBuff.ensure(root.STBuff.validRevision(row.monitor_id), "monitors/batch", reply.data);
        rows.set(row.monitor_id, row);
      }
    }
    return { ...reply, data: { ...reply.data, list: [...rows.values()] } };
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
      : await shared(key, () => action === "monitors/batch" && Array.isArray(data.items) && data.items.length > limits.monitorTargets
        ? monitorBatch(data, send, check) : send(data));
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
