/*
 * @Project       : Steam Buff
 * @Description   : Steam 商店家庭库只读接口的报文契约
 */
((root) => {
  "use strict";
  const { numberField, fixed64Field, fields } = root.STSteamProtobuf;
  const { accountId } = root.STFamilyLibrary;
  const utf8 = new TextDecoder("utf-8", { fatal: true });
  const invalid = message => Object.assign(new TypeError(message), { code: "FAMILY_RESPONSE_INVALID" });
  const fixed64 = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getBigUint64(0, true);

  function single(list, tag, wire) {
    const matches = list.filter(field => field.tag === tag);
    if (matches.length > 1 || matches.length && matches[0].wire !== wire)
      throw invalid("Steam 家庭库响应字段格式无效");
    return matches[0]?.value;
  }

  function messages(list, tag) {
    return list.filter(field => field.tag === tag).map(field => {
      if (field.wire !== 2) throw invalid("Steam 家庭库响应列表无效");
      return fields(field.value);
    });
  }

  function steamId(value) {
    if (value === undefined) throw invalid("Steam 家庭库响应缺少账号");
    return accountId(String(fixed64(value)));
  }

  function ownerIds(list) {
    const ids = [];
    for (const { tag, wire, value } of list) {
      if (tag !== 2) continue;
      if (wire === 1) ids.push(steamId(value));
      else if (wire === 2 && value.byteLength % 8 === 0) {
        for (let offset = 0; offset < value.byteLength; offset += 8)
          ids.push(steamId(value.subarray(offset, offset + 8)));
      } else throw invalid("Steam 家庭库副本归属格式无效");
    }
    return ids;
  }

  // 同一服务的账号与组 ID 字段有不同 wire type，按各消息的实际定义编码。
  const groupRequest = owner => [...numberField(1, accountId(owner)), ...numberField(2, 1)];
  const appsRequest = groupId => [...fixed64Field(1, groupId), ...numberField(2, 1), ...numberField(3, 0), ...numberField(7, 0)];
  const namesRequest = ids => ids.flatMap(id => numberField(1, accountId(id)));

  function groupResponse(bytes, owner) {
    const reply = fields(bytes);
    const notMember = single(reply, 2, 0);
    if (notMember === 1n) throw Object.assign(new Error("您未加入 Steam 家庭组"), { code: "FAMILY_GROUP_MISSING" });
    const id = single(reply, 1, 0), payload = single(reply, 8, 2);
    if (notMember !== undefined && notMember !== 0n || !id || !payload)
      throw invalid("Steam 家庭组响应无效");
    const group = fields(payload);
    const name = single(group, 1, 2);
    const members = messages(group, 2).map(member => ({
      steamid: steamId(single(member, 1, 1)), role: Number(single(member, 2, 0) ?? 0n),
    }));
    if (name === undefined || !members.some(m => m.steamid === owner) || new Set(members.map(m => m.steamid)).size !== members.length)
      throw invalid("Steam 家庭组成员与当前账号不一致");
    return { id: String(id), name: utf8.decode(name), members };
  }

  function appsResponse(bytes, owner) {
    const reply = fields(bytes);
    if (steamId(single(reply, 2, 1)) !== owner)
      throw Object.assign(new Error("Steam 账号已变化，未读取家庭库"), { code: "ACCOUNT_CHANGED" });
    const appIds = new Set();
    return messages(reply, 1).map(app => {
      const appid = Number(single(app, 1, 0));
      if (!Number.isSafeInteger(appid) || appid <= 0 || appid > 0xffffffff || appIds.has(appid))
        throw invalid("Steam 家庭库游戏编号无效或重复");
      appIds.add(appid);
      const name = single(app, 6, 2);
      return { appid, name: name === undefined ? null : utf8.decode(name),
        owner_steamids: ownerIds(app), exclude_reason: Number(single(app, 10, 0) ?? 0n),
        app_type: Number(single(app, 14, 0) ?? 1n), rt_time_acquired: Number(single(app, 11, 0) ?? 0n) };
    });
  }

  function namesResponse(bytes, ids) {
    const wanted = new Set(ids), names = {};
    for (const account of messages(fields(bytes), 1)) {
      const body = single(account, 1, 2);
      if (!body) throw invalid("Steam 家庭成员昵称响应无效");
      const publicData = fields(body), id = steamId(single(publicData, 1, 1)), name = single(publicData, 10, 2);
      if (!wanted.has(id) || Object.hasOwn(names, id) || name === undefined)
        throw invalid("Steam 家庭成员昵称归属无效");
      names[id] = utf8.decode(name);
    }
    return names;
  }

  root.STFamilyProtobuf = Object.freeze({ groupRequest, appsRequest, namesRequest, groupResponse, appsResponse, namesResponse });
})(globalThis);
