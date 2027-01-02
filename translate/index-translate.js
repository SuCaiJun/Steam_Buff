/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : Index-Translate 游戏原名称与成就翻译
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const languages = new Map(root.STConfig.translationLanguages.map(([id, label]) => [id, label]));

  /** 游戏原名和成就共用授权后的公网翻译。只发送单条原文与目标语言，不转发账号或 AI 配置 */
  async function translate(name, { to, signal, field = "游戏名称" }) {
    if (typeof name !== "string" || !name.trim() || !languages.has(to)) throw new TypeError("翻译原文或目标语言无效");
    const content = `请将以下${field}翻译成${languages.get(to)}，只输出译文，不要解释。\n\n${name}`;
    return root.STNetworkRequest.run(20000, async requestSignal => {
      const response = await root.fetch(root.STConfig.urls.indexTranslate, {
        method: "POST", credentials: "omit", redirect: "error", signal: requestSignal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "Index-Translate-35B-A3B", messages: [{ role: "user", content }],
          temperature: 0, stream: false, chat_template_kwargs: { enable_thinking: false },
        }),
      }).catch(error => {
        if (error instanceof TypeError && !requestSignal.aborted) {
          throw Object.assign(new Error("无法连接 Index-Translate，请检查网络或代理能否访问 index-translate.bilibili.com", { cause: error }), { code: "INDEX_CONNECTION_FAILED" });
        }
        throw error;
      });
      if (!response.ok) {
        const message = response.status === 412 ? "Index-Translate 拒绝了本次请求（HTTP 412），请稍后再试或手动选择其他翻译服务"
          : `Index-Translate 翻译失败（HTTP ${response.status}）`;
        throw Object.assign(new Error(message), { status: response.status });
      }
      let body;
      try {
        body = await response.json();
      } catch (error) {
        if (error instanceof SyntaxError) throw root.STLoggerSchema.markJsonError(error);
        throw error;
      }
      const choice = Array.isArray(body?.choices) && body.choices[0];
      if (choice?.finish_reason !== "stop" || typeof choice.message?.content !== "string") {
        throw new TypeError("Index-Translate 未返回完整译文");
      }
      // 官方客户端在响应包含思考段时只保留结束标记后的译文
      const result = choice.message.content.split("</think>").at(-1).trim();
      if (!result || (field === "游戏名称" && /[\r\n]/.test(result)) || result.startsWith("<think>")) {
        throw new TypeError(`Index-Translate 未返回有效的${field}`);
      }
      return result;
    }, signal);
  }

  root.STIndexTranslate = Object.freeze({ translate });
})(globalThis);
