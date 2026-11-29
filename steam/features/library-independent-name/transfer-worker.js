/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 独立名称 JSON 与 Excel 文件处理 Worker
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
"use strict";
let workbook = null, initialized = false;
// 原始异常跨 Worker 传回调用弹窗，由 UI 统一记录一次失败日志。
function failRequest(id, error) {
  self.postMessage({ id, error: { name: error.name, message: error.message, stack: error.stack } });
}
self.onmessage = async ({ data: { id, job, base, labels } }) => {
  try {
    if (!initialized) {
      self.STNameTransferLabels = labels;
      importScripts(base + "shared/user-names-snapshot.js",base+"steam/features/library-custom-name/mnemonic.js", base + "steam/features/library-independent-name/transfer.js");
      initialized = true;
    }
    const core = self.STNameTransfer.forMode(job.mode || "independent");
    if (job.format === "xlsx" && !self.XLSX) importScripts(base + "vendor/sheetjs/xlsx.mini.min.js");
    let result;
    if (job.type === "read") {
      if (job.format === "json") result = { records: core.jsonRecords(JSON.parse((await job.file.text()).replace(/^\uFEFF/, "")),job.legacyMode || core.mode) };
      else if (job.format === "xlsx") { workbook = XLSX.read(await job.file.arrayBuffer(), { type: "array", cellFormula: true, cellHTML: false, steamBuffRawText: core.mode === "independent" }); result = { sheets: workbook.SheetNames }; }
      else throw new Error(self.STNameTransfer.uiText("nameImport.fileFormat", "不支持的文件格式"));
    } else if (job.type === "sheet") {
      if (!workbook || !workbook.SheetNames.includes(job.name)) throw new Error(self.STNameTransfer.uiText("nameImport.missingSheet", "工作表不存在"));
      result = { records: core.sheetRecords(workbook.Sheets[job.name], XLSX) };
    } else if (job.type === "export") {
      if (job.format === "json") result = { blob: new Blob([JSON.stringify({ type: "steam-buff-names", version: 2, mode: core.mode, items: job.items }, null, 2)], { type: "application/json" }) };
      else if (job.format === "xlsx") {
        const fields=core.fields.filter(field=>core.mode!=="independent" || job.includeSort!==false || field!=="native_sort_name");
        const headers=["APPID",...fields.map(field=>core.headers[core.fields.indexOf(field)+1])];
        const donorSort = core.mode === "independent" && fields.includes("native_sort_name");
        let sharedStrings = false;
        const rows = [headers, ...job.items.map(item => [String(item.appid), ...fields.map(field => {
          const value = field === "aliases" ? core.quoteAliases(item.aliases) : item[field];
          if (!donorSort || typeof value !== "string" || !/[<&\r]|_x[\da-f]{4}_/i.test(value)) return value;
          // 共享字符串只解码一次；SpreadsheetML 保留字样中的下划线必须转义。
          sharedStrings = true;
          return value.replace(/_(?=x[\da-f]{4}_)/gi, "_x005F_");
        })])];
        const sheet = XLSX.utils.aoa_to_sheet(rows);
        sheet["!cols"] = headers.map((_,index)=>({wch:index?34:14}));
        const book = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(book, sheet, "自定义名称");
        result = { blob: new Blob([XLSX.write(book, { type: "array", bookType: "xlsx", compression: true, bookSST: sharedStrings })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }) };
      } else throw new Error(self.STNameTransfer.uiText("nameImport.fileFormat", "不支持的文件格式"));
    } else throw new Error(self.STNameTransfer.uiText("nameImport.unsupportedJob", "不支持的文件处理任务"));
    self.postMessage({ id, result });
  } catch (error) {
    failRequest(id, error);
  }
};
