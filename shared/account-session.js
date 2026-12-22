/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置中心与本地安装向导共享的账号会话及设备申请
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const log = root.STLoggerFactory.createLogger("settings", "account-session");
  const tr = (key, label) => root.STI18n.text("settings.account." + key, label);

  /** 页面只接收公开资料和申请句柄，工作线程负责领取、保存和轮换凭据 */
  async function call(action, bound, payload = {}) {
    const request = { type: "BUFF_ACCOUNT", action, ...payload };
    if (bound) Object.assign(request, { version: bound.version, epoch: bound.epoch });
    const reply = await root.STMessageBus.request(request, { expectSuccess: false, logFailures: false });
    if (!reply.success) throw Object.assign(new Error(root.STAuthSession.replyMessage(reply)), { code: reply.code,
      status: reply.status, requestId: reply.requestId, retryAfter: reply.retryAfter, limitType: reply.limitType });
    return reply.value;
  }

  function reason(code) {
    switch (code) {
      case "expired": return tr("codeExpired", "验证码已过期");
      case "denied": return tr("denied", "已拒绝登录");
      case "cancelled": return tr("loginCancelled", "已取消登录");
      case "consumed": case "claim-unknown": return tr("claimed", "请到登录设备核对领取结果");
      case "renew-unknown": return tr("renewUnknown", "续期结果待核对，请查看登录设备后重新登录");
      case "account_banned": return tr("banned", "账号已停用");
      case "blocked": return tr("blocked", "当前账号已被禁止使用 Steam Buff");
      case "app_disabled": return tr("disabled", "Steam Buff 应用已停用");
      case "invalid_credential": case "unauthorized": case "revoked": case "invalid_token": case "session_expired":
        return tr("loginExpired", "登录已过期，请重新登录");
      case "ACCOUNT_MIGRATING": return tr("migrating", "账号正在迁移，请在新站查看进度");
      case "ACCOUNT_MIGRATED": return tr("migrated", "账号已迁移");
      case "entitlement_denied": return tr("deniedRight", "当前账号暂无此权益");
      case "account_unavailable": return tr("unavailable", "会员服务暂不可用");
      case "retired": return tr("retired", "V1接口已停用，请登录 V2接口");
      case "owner-changed": return tr("accountSwitched", "账号已切换");
      default: return "";
    }
  }

  function label(version) {
    return version === "V1" ? tr("v1", "V1接口") : tr("v2", "V2接口");
  }

  function attempt(bound, name, operationId) {
    const id = crypto.randomUUID();
    const send = action => call(action, bound, { id, operationId });
    return {
      async start() {
        const client = root.STClientEnvironment.isSteamClientRuntime() ? "steam" : "browser";
        const result = await call("start", bound, { id, name, client, operationId });
        log.info("device-login-reply-received", "已收到设备登录回复", { operationId });
        if (result.id !== id || !result.user_code || !result.verify_url_complete) throw new Error("设备登录申请无效");
        log.info("device-login-reply-parsed", "已核对设备登录信息", { operationId });
        return result;
      },
      async poll() {
        const result = await send("poll");
        if (result.status === "pending") return null;
        if (result.status !== "authorized") throw Object.assign(new Error(reason(result.status)), { code: result.status });
        return result;
      },
      cancel: () => send("cancel"),
    };
  }

  /** 仅在授权界面存活期间更新倒计时，网络轮询独立遵守站点给出的最小间隔 */
  function countdown(device, render) {
    let timer;
    const draw = () => {
      const left = Math.max(0, Math.ceil((device.expires_at - Date.now()) / 1000));
      render(Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"));
      if (left) timer = root.setTimeout(draw, 1000);
    };
    draw();
    return () => root.clearTimeout(timer);
  }

  root.STAccountSession = Object.freeze({ call, reason, label, attempt, countdown });
})(globalThis);
