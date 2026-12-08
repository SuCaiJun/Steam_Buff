/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 微软文本翻译
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const codes = new Map(root.STConfig.translationLanguages.map(([id, , code]) => [id, code]));
  const timeoutMs = 20_000;
  // 使用 translate.js 的 Edge 单次分批规格。每批单独请求和校验，按输入位置回填
  const batchChars = 40_000;
  const batchItems = 900;

  function language(value, source) {
    if (source && value === "auto") return "";
    if (!codes.has(value)) {
      throw Object.assign(new TypeError(source ? "请选择有效的微软翻译源语言" : "请选择有效的微软翻译目标语言"), {
        code: "MICROSOFT_TRANSLATION_LANGUAGE",
      });
    }
    return codes.get(value);
  }

  async function request(url, texts, signal) {
    return root.STNetworkRequest.run(timeoutMs, async requestSignal => {
      const response = await root.fetch(url.href, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(texts),
        credentials: "omit",
        redirect: "error",
        signal: requestSignal,
      });
      if (!response.ok) {
        throw Object.assign(new Error(`微软翻译请求失败（HTTP ${response.status}）`), {
          code: "MICROSOFT_TRANSLATION_HTTP", status: response.status,
        });
      }
      const rows = await response.json();
      if (!Array.isArray(rows) || rows.length !== texts.length) {
        throw new TypeError("微软翻译返回的译文数量与原文不符");
      }
      return rows.map(row => {
        const value = Array.isArray(row?.translations) ? row.translations[0]?.text : undefined;
        if (typeof value !== "string" || !value.trim()) throw new TypeError("微软翻译返回了无效译文");
        return value;
      });
    }, signal);
  }

  function* fragments(text) {
    const size = JSON.stringify(text).length;
    if (size + 2 <= batchChars) {
      yield { text, size };
      return;
    }
    let start = 0, offset = 0, length = 2;
    // 按 Unicode 字符计算 JSON 转义后的长度，避免切断代理对或请求体超出分批规格
    for (const character of text) {
      const width = JSON.stringify(character).length - 2;
      if (length + width + 2 > batchChars) {
        yield { text: text.slice(start, offset), size: length };
        start = offset;
        length = 2;
      }
      offset += character.length;
      length += width;
    }
    yield { text: text.slice(start), size: length };
  }

  /**
   * 向 translate.js 使用的 Edge 服务发送纯文本，返回与输入等长的译文列表
   * @param {string[]} texts 空白项保留原值，其余项按顺序分批
   * @param {{from: string, to: string, signal?: AbortSignal, beforeBatch?: Function}} options
   * @returns {Promise<string[]>} 某批失败时抛出，调用方决定当前操作的失败边界
   */
  async function translate(texts, { from, to, signal, beforeBatch }) {
    const url = new URL(root.STConfig.urls.microsoftTranslate);
    url.searchParams.set("from", language(from, true));
    url.searchParams.set("to", language(to, false));
    url.searchParams.set("isEnterpriseClient", "false");
    if (!Array.isArray(texts) || Array.from(texts).some(value => typeof value !== "string")) {
      throw new TypeError("微软翻译的原文必须是文本或文本列表");
    }
    const result = [];
    let batch = [], chars = 2;
    async function flush() {
      await beforeBatch?.();
      signal?.throwIfAborted();
      const translations = await request(url, batch.map(part => part.text), signal);
      for (const [index, translation] of translations.entries()) {
        const { output, position } = batch[index];
        output[position] = translation;
      }
      batch = []; chars = 2;
    }
    for (const value of texts) {
      const output = [];
      result.push(output);
      for (const { text, size } of fragments(value)) {
        const position = output.length;
        output.push(text);
        if (!text.trim()) continue;
        if (batch.length && (batch.length >= batchItems || chars + size + 1 > batchChars)) await flush();
        chars += size + (batch.length ? 1 : 0);
        batch.push({ text, output, position });
      }
    }
    if (batch.length) await flush();
    signal?.throwIfAborted();
    return result.map(parts => parts.join(""));
  }

  root.STMicrosoftTranslate = Object.freeze({ translate });
})(globalThis);
