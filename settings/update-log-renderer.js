/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置面板|更新日志安全渲染
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  if (root.STUpdateLogRenderer) {
    return;
  }

  function escHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // LightSNS 正文为 Markdown。扩展多个运行域共用轻量渲染器，不再解析 WordPress HTML
  // 先识别标记，再转义所有文本和属性。原始 HTML、图片与非网页协议不能成为活动内容
  function markdown(source) {
    function inline(line) {
      const tokens = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`|~~([^~\n]+)~~/g;
      let result = "", cursor = 0;
      for (const match of line.matchAll(tokens)) {
        const [raw, label, href, bold, code, removed] = match;
        result += escHtml(line.slice(cursor, match.index));
        if (href) {
          result += URL.canParse(href)
            ? `<a href="${escHtml(href)}" target="_blank" rel="noopener noreferrer">${escHtml(label)}</a>`
            : escHtml(raw);
        } else {
          const tag = bold ? "strong" : code ? "code" : "s";
          result += `<${tag}>${escHtml(bold || code || removed)}</${tag}>`;
        }
        cursor = match.index + raw.length;
      }
      return result + escHtml(line.slice(cursor));
    }
    const rows = [];
    let list = "", fenced = false;
    for (const line of source.split(/\r?\n/)) {
      const item = !fenced && /^\s*([-*+]|\d+\.)\s+(.+)$/.exec(line);
      const next = item ? (item[1].endsWith(".") ? "ol" : "ul") : "";
      if (list !== next) {
        if (list) rows.push(`</${list}>`);
        if (next) rows.push(`<${next}>`);
        list = next;
      }
      if (line.startsWith("```")) {
        rows.push(fenced ? "</code></pre>" : "<pre><code>");
        fenced = !fenced;
      } else if (fenced) rows.push(escHtml(line) + "\n");
      else if (item) rows.push(`<li>${inline(item[2])}</li>`);
      else if (/^#{1,6} /.test(line)) rows.push(`<h4>${inline(line.replace(/^#+ /, ""))}</h4>`);
      else if (line.startsWith("> ")) rows.push(`<blockquote>${inline(line.slice(2))}</blockquote>`);
      else if (line.trim()) rows.push(`<p>${inline(line)}</p>`);
    }
    if (list) rows.push(`</${list}>`);
    if (fenced) rows.push("</code></pre>");
    return rows.join("");
  }

  root.STUpdateLogRenderer = Object.freeze({ markdown });
})(typeof globalThis !== "undefined" ? globalThis : window);
