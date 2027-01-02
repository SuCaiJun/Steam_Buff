/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 成就文件编解码，单次导入或导出独占 Worker
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
"use strict";

const fields = {
  appId:"APPID", gameName:"Steam 原名称", kind:"条目类型", groupName:"分组名称", id:"成就／分组 ID",
  title:"原文名称", description:"原文说明", translatedTitle:"译文名称", translatedDescription:"译文说明",
  language:"目标语言", origin:"翻译来源",
};
const required = ["appId","kind","id","title","description","translatedTitle","translatedDescription","language"];
const marker = "steam-buff-achievements";

function write(rows, format) {
  if (format === "json") return new Blob([JSON.stringify({ type:marker, version:1, items:rows }, null, 2)], {type:"application/json"});
  const book = XLSX.utils.book_new();
  // 全部按文本写入，保留前导零、公式样式的原文及 SpreadsheetML 保留字样
  const data = rows.map(row => Object.keys(fields).map(key => {
    const value = key === "kind" ? (row.kind === "group" ? "分组名称" : "成就") : String(row[key]);
    return value.replace(/_(?=x[\da-f]{4}_)/gi,"_x005F_");
  }));
  const sheet = XLSX.utils.aoa_to_sheet([Object.values(fields), ...data]);
  sheet["!cols"] = [14,30,14,20,26,34,48,34,48,22,18].map(wch => ({wch}));
  XLSX.utils.book_append_sheet(book,sheet,"成就翻译");
  return new Blob([XLSX.write(book,{type:"array",bookType:"xlsx",bookSST:true,compression:true})],
    {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}

async function read(file, format) {
  if (format === "json") {
    const data = JSON.parse((await file.text()).replace(/^\uFEFF/,""));
    if (data?.type !== marker || data.version !== 1 || !Array.isArray(data.items)) throw new TypeError("成就 JSON 文件格式无效");
    return data.items.map((row,index) => ({ row, line:index + 1 }));
  }
  const book = XLSX.read(await file.arrayBuffer(),{type:"array",cellFormula:true,cellHTML:false,steamBuffRawText:true});
  const result = [];
  for (const name of book.SheetNames) {
    const sheet = book.Sheets[name];
    if (!sheet["!ref"]) continue;
    const range = XLSX.utils.decode_range(sheet["!ref"]), columns = new Map();
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = sheet[XLSX.utils.encode_cell({r:0,c})];
      const key = required.find(key => fields[key] === cell?.v);
      if (!key) continue;
      if (columns.has(key) || cell.f) throw new TypeError("成就表格列名重复或不是纯文本");
      columns.set(key,c);
    }
    if (columns.size !== required.length) throw new TypeError("工作表缺少成就列，请使用导出的 Excel 文件");
    for (let r = 1; r <= range.e.r; r++) {
      const row = {};
      let invalid = false;
      for (const [key,c] of columns) {
        const cell = sheet[XLSX.utils.encode_cell({r,c})];
        if (cell && (cell.f || !["n","s","z"].includes(cell.t))) invalid = true;
        row[key] = String(cell?.steamBuffRawText ?? cell?.v ?? "");
      }
      if (!invalid && Object.values(row).every(value => value === "")) continue;
      row.appId = Number(row.appId);
      row.kind = row.kind === "成就" ? "achievement" : row.kind === "分组名称" ? "group" : row.kind;
      result.push({ row, invalid, line:r+1 });
    }
  }
  return result;
}
// Worker 转交异常，最终文件操作入口统一显示失败并记录脱敏堆栈
function reportFailure(error) {
  self.postMessage({error});
}
self.onmessage = async ({data}) => {
  try {
    if (data.format === "xlsx") importScripts(data.sheetUrl);
    const result = data.file ? await read(data.file,data.format) : write(data.rows,data.format);
    self.postMessage({result});
  } catch (error) {
    reportFailure(error);
  }
};
