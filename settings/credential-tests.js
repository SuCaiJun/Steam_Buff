/*
 * @Author        : 顾青离
 * @Project       : Steam Buff
 * @Description   : 设置页与系统工具共用的第三方密钥测试契约
 */
((root) => {
  "use strict";

  const tr = (...args) => root.STI18n.text(...args);
  const itad = Object.freeze({
    timeoutMs: 12_000,
    url: () => root.STConfig.vendors.isthereanydeal.statsMostPopular(1, 0),
    headers: value => ({ Accept: "application/json", "ITAD-API-Key": value }),
    parse(data) {
      try {
        const payload = JSON.parse(data);
        if (!payload || typeof payload !== "object") throw new TypeError("invalid-shape");
        return payload;
      } catch (cause) {
        root.STLoggerSchema?.markJsonError?.(cause);
        throw Object.assign(new Error(tr("settings.thirdParty.invalidResponse", "ITAD 测试接口响应格式异常。"), { cause }),
          { name: "ValidationError", code: "RESPONSE_SHAPE_INVALID" });
      }
    },
  });
  root.STSettingsCredentialTests = Object.freeze({ itad });
})(globalThis);
