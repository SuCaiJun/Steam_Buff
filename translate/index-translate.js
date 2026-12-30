/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : Index-Translate 游戏原名称翻译
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const languages = new Map(root.STConfig.translationLanguages.map(([id, label]) => [id, label]));

  /**
   * 使用官方公网模型逐款翻译，目标语言沿用翻译设置。只发送原名称，不转发 AI 配置或账号
   * 返回一条完整译文，取消、网络错误及不完整的生成结果由名称任务结算
   */
  async function translate(name, { to, signal }) {
    if (typeof name !== "string" || !name.trim() || !languages.has(to)) throw new TypeError("游戏原名称或目标语言无效");
    const content = `请将以下游戏名称翻译成${languages.get(to)}，只输出译名，不要解释。\n\n${name}`;
    return root.STNetworkRequest.run(20000, async requestSignal => {
      const response = await root.fetch(root.STConfig.urls.indexTranslate, {
        method: "POST", credentials: "omit", redirect: "error", signal: requestSignal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "Index-Translate-35B-A3B", messages: [{ role: "user", content }],
          temperature: 0, stream: false, chat_template_kwargs: { enable_thinking: false },
        }),
      });
      if (!response.ok) {
        throw Object.assign(new Error(`Index-Translate 翻译失败（HTTP ${response.status}）`), { status: response.status });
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
      if (!result || /[\r\n]/.test(result) || result.startsWith("<think>")) {
        throw new TypeError("Index-Translate 未返回有效的游戏名称");
      }
      return result;
    }, signal);
  }

  root.STIndexTranslate = Object.freeze({ translate });
})(globalThis);
