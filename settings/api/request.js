/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置中心请求封装
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  if (root.STSettingsApiRequest) {
    return;
  }

  const DEFAULT_TIMEOUT_MS = 12_000;
  const DEFAULT_RETRY_DELAY_MS = 500;
  const FINAL_FAILURE_LOGGED = Symbol("settings-api-final-failure-logged");
  const SUCCESS_ATTEMPT_RECORDED = Symbol("settings-api-success-attempt-recorded");
  const RETRY_ELIGIBILITY = Symbol("settings-api-retry-eligibility");

  function text(key, fallback, params) {
    return root.STI18n?.text?.(key, fallback, params) ?? fallback;
  }

  function requestLogger(options = {}) {
    return root.STLoggerFactory?.createLogger?.("settings", "api-request", {
      requestUrlPolicy: options.requestUrlPolicy,
    }) || { info() {}, warn() {}, error() {} };
  }

  function safeLogUrl(url, policy = {}) {
    return root.STLoggerFactory?.safeLogUrl?.(url, policy) || "";
  }

  function responseErrorMessage(response, translate) {
    if (response?.errorName === "TimeoutError" || response?.errorCode === "REQUEST_TIMEOUT") {
      return translate("common.requestTimedOut", "请求超时，请稍后重试。");
    }
    if (response?.errorKind === "transport") {
      return translate("common.backgroundRequestFailed", "后台请求失败");
    }
    return String(response?.error || "").trim()
      || translate("common.backgroundRequestFailed", "后台请求失败");
  }

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, Math.max(0, Number(ms) || 0)));
  }

  function parseJson(source, message = "") {
    try {
      return JSON.parse(source);
    } catch (error) {
      root.STLoggerSchema?.markJsonError?.(error);
      const err = new Error(message || text("settings.api.parseFailed", "官网接口返回解析失败"));
      err.name = "ParseError";
      err.cause = error;
      throw err;
    }
  }

  function normalizeTimeout(options = {}) {
    const timeout = Number(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    return Number.isFinite(timeout) && timeout > 0 ? timeout : 0;
  }

  function normalizeRetries(options = {}) {
    const retries = Number(options.retries ?? 0);
    return Number.isFinite(retries) && retries > 0 ? Math.floor(retries) : 0;
  }

  function isRetryable(error, response) {
    if (typeof error?.[RETRY_ELIGIBILITY] === "boolean") return error[RETRY_ELIGIBILITY];
    const status = Number(response?.status) || Number(error?.status) || 0;
    if (status === 429 || status >= 500) {
      return true;
    }
    const name = String(error?.name || "");
    const code = String(error?.code || "");
    if (name === "AbortError" || name === "TimeoutError" || name === "RequestError" || name === "MessageError" || code === "REQUEST_TIMEOUT") {
      return true;
    }
    return false;
  }

  function sendMessageOnce(payload, timeoutMs, translate) {
    return new Promise((resolve, reject) => {
      let done = false;
      let timerId = 0;

      const finish = (fn, value) => {
        if (done) {
          return;
        }
        done = true;
        if (timerId) {
          clearTimeout(timerId);
        }
        fn(value);
      };

      if (timeoutMs > 0) {
        timerId = setTimeout(() => {
          const error = new Error(translate("common.requestTimedOutMs", "请求超时（$timeout$ms）", {
            timeout: Math.round(timeoutMs),
          }));
          error.name = "TimeoutError";
          error.code = "REQUEST_TIMEOUT";
          finish(reject, error);
        }, timeoutMs);
      }

      try {
        if (root.STMessageBus?.ready && root.STMessageBus?.send) {
          root.STMessageBus.send({
            type: "STORE_FETCH",
            ...payload,
          }, {
            timeoutMs,
            logFailures: false,
          }).then((response) => {
            finish(resolve, response || null);
          }).catch((error) => {
            const isErrorObject = root.STLoggerSchema?.isErrorObject?.(error) === true;
            if (isErrorObject) {
              finish(reject, error);
              return;
            }
            const requestError = new Error(typeof error === "string"
              ? error
              : translate("common.backgroundRequestFailed", "后台请求失败"));
            requestError.name = "RequestError";
            finish(reject, requestError);
          });
          return;
        }
        root.chrome.runtime.sendMessage({
          type: "STORE_FETCH",
          ...payload,
        }, (response) => {
          const error = root.chrome?.runtime?.lastError;
          if (error) {
            const err = new Error(error.message || translate("common.backgroundRequestFailed", "后台请求失败"));
            err.name = "RequestError";
            finish(reject, err);
            return;
          }
          finish(resolve, response || null);
        });
      } catch (error) {
        finish(reject, error);
      }
    });
  }

  function request(options = {}) {
    const translate = options.translate ?? text;
    const url = String(options.url || "");
    const method = String(options.method || "GET").toUpperCase();
    const label = String(options.label || translate("settings.api.endpoint", "官网接口"));
    const timeoutMs = normalizeTimeout(options);
    const retries = normalizeRetries(options);
    const allowHttpError = options.allowHttpError !== false;
    const validateResponse = typeof options.validateResponse === "function" ? options.validateResponse : null;
    const deferSuccessLog = options.deferSuccessLog === true;
    const retryDelayMs = Math.max(0, Number(options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS));
    const maxAttempts = retries + 1;
    const headers = options.headers || { Accept: "application/json" };
    const startedAt = Date.now();
    const log = requestLogger(options);
    const operationId = String(options.operationId || "").trim()
      || root.STLoggerFactory?.createOperationId?.()
      || root.STLoggerSchema?.createId?.("operation")
      || "";
    const requestId = String(options.requestId || "").trim()
      || root.STLoggerFactory?.createRequestId?.()
      || root.STLoggerSchema?.createId?.("request")
      || "";
    const requestDetails = {
      service: options.service,
      operationId,
      requestId,
      request: root.STLoggerSchema?.requestFacts?.({ ...options, method, url, headers, timeoutMs, endpointKey: options.endpointKey || "settings-api" }),
    };

    return (async () => {
      let lastError = null;
      if (options.traceRequest === true) log.info("api-request-start", "设置中心已发起关键 API 请求", requestDetails);
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        let phase = "message-response";
        let siteFailure;
        try {
          const response = await sendMessageOnce({
            url,
            method,
            headers,
            data: options.data,
            body: options.body,
            allowHttpError,
            timeoutMs,
            operationId,
            requestId,
            endpointKey: options.endpointKey || "settings-api",
            service: options.service,
            traceRequest: options.traceRequest === true,
          }, timeoutMs, translate);
          if (options.traceRequest === true) log.info("api-response-received", "设置中心已收到关键 API 消息回复", { ...requestDetails, response: root.STLoggerSchema?.responseFacts?.(response), durationMs: Date.now() - startedAt });
          // 官网非 2xx 回执在代理层已标为失败。先读 JSON 错误码和请求号，网关错误页只保留 HTTP 状态
          if (options.parseSiteContent && !allowHttpError && response?.ok === false && response.status > 0) {
            phase = "http";
            siteFailure = response;
            if (response.headers?.["content-type"]?.toLowerCase().includes("application/json")) {
              root.STConfig.contentData(parseJson(response.data, options.parseMessage));
            }
          }
          if (!response?.success) {
            const error = new Error(responseErrorMessage(response, translate));
            error.status = Number(response?.status) || 0;
            error.data = response?.data;
            error.response = response;
            // 补充原始错误名称/代码只用于诊断，沿用原有重试判定结果。
            error[RETRY_ELIGIBILITY] = isRetryable(error, response);
            if (response?.errorName) error.name = response.errorName;
            if (response?.errorCode) error.code = response.errorCode;
            if (response?.errorKind === "transport") phase = "network";
            throw error;
          }
          phase = "http";
          if (response.ok === false && allowHttpError === false) {
            const error = new Error(translate("settings.api.statusCode", "$label$返回状态码 $status$", {
              label,
              status: response.status || 0,
            }));
            error.status = Number(response?.status) || 0;
            error.data = response?.data;
            error.response = response;
            throw error;
          }
          phase = "validate";
          if (validateResponse && !validateResponse(response)) {
            const error = new Error(options.validateMessage || translate("settings.api.responseInvalid", "$label$返回格式异常", { label }));
            error.name = "ValidationError";
            error.status = Number(response?.status) || 0;
            error.data = response?.data;
            error.response = response;
            throw error;
          }
          options[SUCCESS_ATTEMPT_RECORDED]?.(attempt + 1);
          if (!deferSuccessLog) {
            log.info("settings-api-request-success", "设置中心接口请求成功", {
              ...requestDetails,
              response: root.STLoggerSchema?.responseFacts?.(response),
              retry: attempt > 0 ? { attempt: attempt + 1, maxAttempts } : undefined,
              durationMs: Date.now() - startedAt,
            });
          }
          return response;
        } catch (error) {
          lastError = error;
          if (siteFailure) error.status = siteFailure.status;
          const response = siteFailure || error?.response || null;
          if (attempt < maxAttempts - 1 && isRetryable(error, response)) {
            const delayMs = retryDelayMs * Math.pow(2, attempt);
            log.warn("settings-api-request-retry", "设置中心接口请求重试", {
              ...requestDetails,
              phase,
              response: root.STLoggerSchema?.responseFacts?.(response),
              retry: { attempt: attempt + 1, maxAttempts, delayMs },
              error,
            });
            await sleep(delayMs);
            continue;
          }
          options[FINAL_FAILURE_LOGGED]?.();
          log.error("settings-api-request-failed", "设置中心接口请求失败", {
            ...requestDetails,
            phase,
            response: root.STLoggerSchema?.responseFacts?.(response),
            retry: attempt > 0 ? { attempt: attempt + 1, maxAttempts } : undefined,
            durationMs: Date.now() - startedAt,
            error,
          });
          throw error;
        }
      }
      throw lastError || new Error("后台请求失败");
    })();
  }

  async function getJson(url, options = {}) {
    const label = String(options.label || text("settings.api.endpoint", "官网接口"));
    const requestId = String(options.requestId || "").trim()
      || root.STLoggerFactory?.createRequestId?.()
      || root.STLoggerSchema?.createId?.("request")
      || "";
    const operationId = String(options.operationId || "").trim()
      || root.STLoggerFactory?.createOperationId?.()
      || root.STLoggerSchema?.createId?.("operation")
      || "";
    const startedAt = Date.now();
    const log = requestLogger(options);
    const requestDetails = {
      service: options.service,
      operationId,
      requestId,
      request: root.STLoggerSchema?.requestFacts?.({ ...options, url, method: "GET", headers: options.headers || { Accept: "application/json" }, endpointKey: options.endpointKey || "settings-api", timeoutMs: normalizeTimeout(options) }),
    };
    let response;
    let requestFailureLogged = false;
    let successAttempt = 1;
    let phase = "message-response";
    let payload;
    try {
      response = await request({
        ...options,
        url,
        method: "GET",
        label,
        requestId,
        operationId,
        deferSuccessLog: true,
        headers: options.headers || { Accept: "application/json" },
        validateResponse: options.validateResponse,
        [FINAL_FAILURE_LOGGED]() {
          requestFailureLogged = true;
        },
        [SUCCESS_ATTEMPT_RECORDED](attempt) {
          successAttempt = attempt;
        },
      });
      phase = "parse";
      payload = parseJson(response.data, options.parseMessage || text("settings.api.parseFailed", "官网接口返回解析失败"));
      phase = "validate";
      // 站点内容先解包并校验业务字段，全部成功后才记成功日志
      const result = options.parseSiteContent ? options.parseSiteContent(root.STConfig.contentData(payload)) : payload;
      if (options.validate && !options.validate(result, response)) {
        const error = new Error(options.validateMessage || text("settings.api.responseInvalid", "$label$返回格式异常", { label }));
        error.name = "ValidationError";
        error.status = Number(response?.status) || 0;
        throw error;
      }
      phase = "business";
      if (!options.parseSiteContent && payload?.code && Number(payload.code) !== 200) {
        const error = new Error(payload.message || text("settings.api.requestFailed", "$label$请求失败", { label }));
        error.name = "BusinessError";
        error.status = Number(response?.status) || 0;
        throw error;
      }
      log.info("settings-api-request-success", "设置中心接口请求成功", {
        ...requestDetails,
        response: { ...root.STLoggerSchema?.responseFacts?.(response), ...root.STLoggerSchema?.resultFacts?.(payload), businessCode: payload?.code, message: payload?.message },
        retry: successAttempt > 1 ? { attempt: successAttempt, maxAttempts: normalizeRetries(options) + 1 } : undefined,
        durationMs: Date.now() - startedAt,
      });
      return result;
    } catch (error) {
      if (!requestFailureLogged) {
        log.error("settings-api-request-failed", "设置中心接口请求失败", {
          ...requestDetails,
          phase,
          response: { ...root.STLoggerSchema?.responseFacts?.(response), ...root.STLoggerSchema?.resultFacts?.(payload), businessCode: payload?.code, message: payload?.message },
          durationMs: Date.now() - startedAt,
          error,
        });
      }
      throw error;
    }
  }

  root.STSettingsApiRequest = Object.freeze({
    parseJson,
    request,
    getJson,
    safeLogUrl,
  });

  if (typeof module === "object" && module.exports) {
    module.exports = root.STSettingsApiRequest;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
