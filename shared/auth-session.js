/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : 跨运行域共享登录令牌契约
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const DEFAULT_EXPIRY_SKEW_MS = 60 * 1000;
  const DEFAULT_ACCESS_TTL_SECONDS = 600;

  function accessSeq(value) {
    const seq = Number(value);
    return Number.isSafeInteger(seq) && seq > 0 ? seq : 0;
  }

  function cleanAuth(value) {
    if (!value || typeof value !== "object") {
      return null;
    }
    const access = String(value.access_token || "");
    const refresh = String(value.refresh_token || "");
    if (!access && !refresh) {
      return null;
    }
    return {
      access_token: access,
      refresh_token: refresh,
      expires_at: Number(value.expires_at) || 0,
      last_used_at: Number(value.last_used_at) || 0,
      access_seq: accessSeq(value.access_seq),
      ...(value.activation && { activation: value.activation }),
    };
  }

  function expired(auth, skewMs = DEFAULT_EXPIRY_SKEW_MS) {
    const time = Number(auth?.expires_at) || 0;
    return !time || Date.now() + Math.max(0, Number(skewMs) || 0) >= time;
  }

  // V1 的 refresh 在同一会话内稳定。每次切回另发本机代次，阻止上轮请求迟到写回
  // 保留已有 V2 本地键后缀，首次建档前后均按同一个 LightSNS UID 读取待办
  function deviceOwner(card) {
    return card.owner + ":new";
  }

  /** 返回调用身份，V2 不向页面复制应用凭据 */
  function businessAuth(member, legacy) {
    if (member?.version !== "V2") return legacy;
    if (!member.current || !member.epoch || !(member.validUntil > Date.now())) return null;
    return { version: "V2", ownerId: deviceOwner(member.current), epoch: member.epoch };
  }

  function authKey(value) {
    if (value?.version === "V2") return value.epoch;
    const key = value?.refresh_token || value?.access_token || "";
    return key && value.activation ? value.activation + ":" + key : key;
  }

  /** 用登录会话的摘要绑定权益快照，存储中不重复保存令牌 */
  function fingerprint(value) {
    return hashText(authKey(value));
  }

  async function hashText(key) {
    if (!key) return "";
    const bytes = await root.crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
  }

  // 刷新接口只在令牌不存在、已撤销或已过期时返回 401
  function refreshRejected(code) {
    return Number(code) === 401;
  }

  function nextAuth(body, old = {}) {
    const now = Date.now();
    return cleanAuth({
      access_token: body?.access_token || old.access_token || "",
      refresh_token: body?.refresh_token || old.refresh_token || "",
      expires_at: now + Math.max(1, Number(body?.expires_in) || DEFAULT_ACCESS_TTL_SECONDS) * 1000,
      last_used_at: now,
      access_seq: body?.access_seq,
      activation: old.activation,
    });
  }

  function sameLogin(left, right) {
    const key = authKey(left);
    return key !== "" && key === authKey(right);
  }

  // 写回前比较刚读到的存储和这次请求
  // refresh / reject：会话已变则不写、不清除，也不返回新会话凭据
  // 同一枚 refresh 下存储序号更大则留下存储里的 access
  // touch：只改同一登录的 last_used_at，access、refresh 和序号用刚读到的值
  // replace：登录写入整份凭据。clear：只清除仍是这次会话的存储
  // 两边序号都是 0 时无法判断先后，refresh 仍写回
  // 有 ownerId 且用户或登录已变时返回 owner-changed
  function commitAuth(input = {}) {
    const kind = input.kind;
    const stored = cleanAuth(input.stored);
    const sent = cleanAuth(input.sent);
    const ownerId = String(input.ownerId || "").trim();
    const storedUserId = String(input.storedUserId || "").trim();
    if (ownerId && (storedUserId !== ownerId || !sameLogin(stored, sent))) {
      return { action: "owner-changed" };
    }
    if (kind === "replace") {
      const incoming = cleanAuth(input.incoming);
      if (!incoming) return { action: "clear" };
      return { action: "write", auth: incoming };
    }
    if (kind === "clear") {
      if (!stored) return { action: "keep", auth: null };
      if (sent && !sameLogin(stored, sent)) return { action: "session-changed" };
      return { action: "clear" };
    }
    if (kind === "touch") {
      if (!stored || !sameLogin(stored, sent)) return { action: "session-changed" };
      return {
        action: "write",
        auth: cleanAuth({
          ...stored,
          last_used_at: Number(input.lastUsedAt) || Date.now(),
        }),
      };
    }
    const sentRefresh = String(sent?.refresh_token || "");
    const storedRefresh = String(stored?.refresh_token || "");
    if (!stored || storedRefresh === "" || storedRefresh !== sentRefresh || !sameLogin(stored, sent)) {
      return { action: "session-changed" };
    }
    if (kind === "reject") {
      if ((stored.access_seq || 0) > (sent?.access_seq || 0)) {
        return { action: "keep", auth: stored };
      }
      return { action: "clear" };
    }
    const incoming = cleanAuth(input.incoming);
    const incomingRefresh = String(incoming?.refresh_token || "");
    if (!incoming || incomingRefresh !== storedRefresh) {
      return { action: "keep", auth: stored };
    }
    if ((stored.access_seq || 0) > (incoming.access_seq || 0)) {
      return { action: "keep", auth: stored };
    }
    return { action: "write", auth: incoming };
  }

  // 仅在本页暂存当前账号中断的编辑。端口只带业务归属，关闭页面即释放，正文不写入扩展存储
  const drafts = new Map();
  function editDraft(userId, record) {
    const key = JSON.stringify([userId, record]);
    const draft = drafts.get(key) || { value: null };
    return {
      get value() { return draft.value; },
      get dirty() { return !!draft.port; },
      mark() {
        if (!draft.port) draft.port = root.chrome.runtime.connect({ name: "buff-edit:" + (String(userId).startsWith("V2:") ? userId : "V1:" + userId) });
        drafts.set(key, draft);
      },
      keep(value) {
        draft.value = value;
      },
      clear() {
        draft.port?.disconnect();
        draft.port = null;
        draft.value = null;
        drafts.delete(key);
      },
    };
  }

  // 工作线程没有页面语言快照。只传输固定词条与数值，当前页面按自己的显示语言渲染
  function replyMessage(reply) {
    if (!reply.buffLabel) return reply.error;
    const { key, params, suffix } = reply.buffLabel;
    return root.STI18n.has(key) ? root.STI18n.t(key, params) + suffix : reply.error;
  }

  const api = Object.freeze({
    replyMessage,
    DEFAULT_EXPIRY_SKEW_MS,
    DEFAULT_ACCESS_TTL_SECONDS,
    cleanAuth,
    expired,
    authKey,
    businessAuth,
    deviceOwner,
    editDraft,
    fingerprint,
    hashText,
    // 云通道绑定的是原登录，短暂切换接口不更换备份通道的归属
    cloudFingerprint: value => fingerprint({ ...value, activation: undefined }),
    refreshRejected,
    nextAuth,
    commitAuth,
  });

  root.STAuthSession = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
