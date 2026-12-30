/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 库列表自定义排序名称助记符
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root, factory) => {
  "use strict";

  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.SteamBuff = root.SteamBuff || {};
  root.SteamBuff.libraryCustomNameMnemonic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, (root) => {
  "use strict";

  const TAG_TOKEN_RE = /\[[^\[\]\r\n]*\]\s*/g;
  const MNEMONIC_TAG_RE = /^\[#([A-Za-z0-9]+)\]$/;
  // 全拼允许 ü、数字和原名中的标点，结尾额外的 # 与旧助记符区分
  const PINYIN_TAG_RE = /^\[#([^\[\]\r\n]+)#\]$/;
  const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/u;
  const DIGIT_RE = /[0-9]/;

  function text(value) {
    return String(value || "").trim();
  }

  function tagText(value) {
    return String(value || "").replace(/\s+$/g, "");
  }

  function cleanText(value) {
    return text(value).replace(/\s{2,}/g, " ");
  }

  function stripTags(name) {
    return cleanText(text(name).replace(TAG_TOKEN_RE, ""));
  }

  function stripMnemonic(name) {
    return cleanText(text(name).replace(TAG_TOKEN_RE, (tag) => {
      return MNEMONIC_TAG_RE.test(tagText(tag)) ? "" : tagText(tag);
    }));
  }

  function pinyinFn(fn) {
    if (typeof fn === "function") {
      return fn;
    }
    return root.pinyinPro?.pinyin;
  }

  function pinyinParts(name, fn) {
    const py = pinyinFn(fn);
    if (typeof py !== "function") {
      return [];
    }
    try {
      const out = py(name, {
        pattern: "first",
        toneType: "none",
        type: "array",
      });
      return Array.isArray(out) ? out : [];
    } catch {
      return [];
    }
  }

  function firstLetter(value) {
    const letter = String(value || "").match(/[a-z]/i)?.[0] || "";
    return letter ? letter.toUpperCase() : "";
  }

  function fullFromParts(parts) {
    return parts.map((part) => {
      const syllable = String(part || "").replace(/\s+/g, "").toLowerCase();
      return syllable ? syllable.charAt(0).toUpperCase() + syllable.slice(1) : "";
    }).join("");
  }

  function mnemonicFromParts(chars, parts) {
    let hasCjk = false;
    const out = chars.map((ch, index) => {
      if (DIGIT_RE.test(ch)) return ch;
      if (!CJK_RE.test(ch)) return "";
      hasCjk = true;
      return firstLetter(parts[index]);
    });
    return hasCjk ? out.join("") : "";
  }

  function mnemonic(name, fn) {
    const body = stripTags(name);
    if (!body) {
      return "";
    }

    const chars = Array.from(body);
    const parts = pinyinParts(body, fn);
    return mnemonicFromParts(chars, parts);
  }

  function pinyinFull(name, fn) {
    const body = stripTags(name);
    if (!body || !CJK_RE.test(body)) {
      return "";
    }
    const py = pinyinFn(fn);
    if (typeof py !== "function") {
      return "";
    }
    try {
      const out = py(body, {
        toneType: "none",
        type: "array",
      });
      if (!Array.isArray(out)) {
        return "";
      }
      return fullFromParts(out);
    } catch {
      return "";
    }
  }

  // 只接受完整且唯一的逐字匹配；任意手工字符串不会按长度或首字母猜测位置
  function matchParts(value, variants) {
    let states = new Map([[0, { count: 1, path: null }]]);
    for (const options of variants) {
      const next = new Map();
      for (const [offset, state] of states) {
        for (const part of options) {
          const segment = fullFromParts([part]);
          if (!value.startsWith(segment, offset)) continue;
          const end = offset + segment.length;
          const old = next.get(end);
          next.set(end, {
            count: Math.min(2, (old?.count || 0) + state.count),
            path: { prev: state.path, part },
          });
        }
      }
      states = next;
      if (!states.size) return null;
    }
    const result = states.get(value.length);
    if (result?.count !== 1) return null;
    const parts = [];
    for (let node = result.path; node; node = node.prev) parts.push(node.part);
    return parts.reverse();
  }

  function readingPair(model, parts) {
    return {
      ...model,
      parts,
      pinyin: fullFromParts(parts),
      mnemonic: mnemonicFromParts(model.chars, parts),
    };
  }

  // readings 解析一个名称及现有两字段，返回逐字候选和同源的全拼/助记符预览
  // replace 表示现有内容不能安全定位，调用方必须等用户明确应用整组预览；不修改传入字段
  // pinyinMatches 只表示名称与全拼能逐字对应，不受手工助记符影响。
  // selectReading 只接受该位置的真实候选并返回新模型；库缺失或返回契约失效时抛出异常
  function readings(name, fields = {}, lib = root.pinyinPro) {
    const body = stripTags(name);
    const chars = Array.from(body);
    if (!body || !CJK_RE.test(body)) {
      return { body, chars, parts: [], groups: [], replace: false, pinyinMatches: false, pinyin: "", mnemonic: "" };
    }
    if (typeof lib?.pinyin !== "function" || typeof lib?.polyphonic !== "function" || typeof lib?.convert !== "function") {
      throw new TypeError("Pinyin reading API unavailable");
    }
    const defaults = lib.pinyin(body, { type: "array", toneType: "none" });
    const all = lib.polyphonic(body, { type: "all", toneType: "symbol" });
    if (!Array.isArray(defaults) || !Array.isArray(all) || defaults.length !== chars.length || all.length !== chars.length) {
      throw new TypeError("Pinyin character alignment failed");
    }
    const groups = [];
    const variants = chars.map((char, index) => {
      const options = new Map();
      if (typeof defaults[index] !== "string" || !Array.isArray(all[index]) || !all[index].length) {
        throw new TypeError("Invalid pinyin reading result");
      }
      for (const reading of all[index]) {
        if (reading.origin !== char || typeof reading.pinyin !== "string" || typeof reading.isZh !== "boolean") {
          throw new TypeError("Invalid pinyin character result");
        }
        if (!CJK_RE.test(char) || !reading.isZh) continue;
        const value = lib.convert(reading.pinyin, { format: "toneNone" });
        if (typeof value !== "string" || !value) throw new TypeError("Invalid pinyin conversion result");
        if (!options.has(value)) options.set(value, []);
        if (!options.get(value).includes(reading.pinyin)) options.get(value).push(reading.pinyin);
      }
      if (!options.size) return [defaults[index]];
      if (!options.has(defaults[index])) throw new TypeError("Default reading missing from candidates");
      if (options.size > 1) {
        groups.push({ index, char, context: chars.slice(Math.max(0, index - 2), index + 3).join(""), options: Array.from(options, ([value, labels]) => ({ value, label: labels.join("/") })) });
      }
      return Array.from(options.keys());
    });
    const current = String(fields.pinyin || "");
    // 完整全拼优先。只有助记符的旧排序名按可唯一定位的首字母回显读音
    if (fields.sortCode && !current) {
      let offset = 0;
      for (const [index, char] of chars.entries()) {
        if (!CJK_RE.test(char) && !DIGIT_RE.test(char)) continue;
        const letter = fields.sortCode[offset++]?.toUpperCase();
        if (letter && firstLetter(defaults[index]) !== letter) {
          const matches = variants[index].filter(part => firstLetter(part) === letter);
          if (matches.length === 1) defaults[index] = matches[0];
        }
      }
    }
    const matched = current ? matchParts(current, variants) : defaults;
    const parts = matched || defaults;
    const pair = readingPair({ body, chars, groups }, parts);
    pair.pinyinMatches = !!current && !!matched;
    pair.replace = !matched || (!!fields.mnemonic && fields.mnemonic !== pair.mnemonic);
    return pair;
  }

  function selectReading(model, index, value) {
    const group = model.groups.find((item) => item.index === index);
    if (!group?.options.some((option) => option.value === value)) throw new TypeError("Unknown pinyin candidate");
    const parts = model.parts.slice();
    parts[index] = value;
    return readingPair(model, parts);
  }

  function rebuildMnemonic(name, fn) {
    const raw = text(name);
    const body = stripTags(raw);
    const base = stripMnemonic(raw);
    const current = sortReadingBase(splitSort(raw));
    const code = current.pinyin ? readings(current.name, current).mnemonic : mnemonic(raw, fn);
    if (!raw || !body || !base || !code) {
      return raw;
    }
    return appendCodes(base, [code, ...mnemonicCodes(raw).slice(1)]);
  }

  function withMnemonic(name, fn) {
    return rebuildMnemonic(name, fn);
  }

  // 手工值与生成值使用相同的既有标签格式；只替换助记符，保留其他方括号标签。
  function mnemonicCodes(name) {
    return Array.from(text(name).matchAll(TAG_TOKEN_RE), match => MNEMONIC_TAG_RE.exec(tagText(match[0]))?.[1]).filter(Boolean);
  }

  function isReadingTag(token) {
    const tag = tagText(token);
    return MNEMONIC_TAG_RE.test(tag) || PINYIN_TAG_RE.test(tag);
  }

  // 只清名称时保留搜索用的助记符和全拼，库显示层使用 Steam 原名
  function clearName(name) {
    return (name.match(TAG_TOKEN_RE) || []).filter(isReadingTag).map(tagText).join("");
  }

  // 新增的助记符排在尾部全拼前，已有前置标签不因其他字段的编辑而迁移
  function appendCodes(name, codes) {
    if (!codes.length) return name;
    const tags = codes.map(code => `[#${code}]`).join("");
    const suffix = name.match(/(?:\[#[^\[\]\r\n]+#\]\s*)+$/);
    return suffix ? name.slice(0, suffix.index) + tags + suffix[0] : name + tags;
  }

  function pinyinTag(raw) {
    return raw.match(/\[#([^\[\]\r\n]+)#\]/)?.[1] || "";
  }

  function editPinyin(raw, value) {
    let found = false;
    const tag = value ? `[#${value}#]` : "";
    const result = raw.replace(TAG_TOKEN_RE, token => {
      const old = tagText(token);
      if (found || !PINYIN_TAG_RE.test(old)) return token;
      found = true;
      return tag + token.slice(old.length);
    });
    return found ? result : result + tag;
  }

  function stripPinyin(raw) {
    return raw.replace(TAG_TOKEN_RE, token => PINYIN_TAG_RE.test(tagText(token)) ? "" : token);
  }

  // 括号属于标签分隔符，输入过程中尚未配对的括号留在标题内，不参与生成读音
  function sortReadingBase(fields) {
    return {
      name: stripTags(fields.custom_name).replace(/[\[\]]/g, ""),
      sortCode: fields.mnemonic.split(",")[0],
      pinyin: fields.pinyin,
    };
  }

  function rebuildPinyin(raw) {
    // 单独补全拼沿用用户已选读音，旧排序名没有全拼时才从首个助记符还原
    const base = sortReadingBase(splitSort(raw));
    const pair = readings(base.name, base);
    return pair.pinyin ? editPinyin(raw, pair.pinyin) : raw;
  }

  // 文件导入与手工编辑共用既有标签编码，空数组仅移除助记符，不改其他名称文本。
  function replaceMnemonics(name, codes) {
    if(!Array.isArray(codes)||codes.some(code=>typeof code!=="string"||!/^[A-Za-z0-9]+$/.test(code)))throw new TypeError("助记符列表格式无效");
    return appendCodes(stripMnemonic(name), codes);
  }

  /** 手工编辑与导入共用助记符语法。空串表示清除，null 表示输入尚不完整或非法 */
  function parseCodes(value) {
    const codes = value.trim();
    if (!codes) return [];
    if (!/^[A-Za-z0-9]+(?:\s*[,，]\s*[A-Za-z0-9]+)*$/.test(codes)) return null;
    return codes.split(/[,，]/).map(code => code.trim());
  }

  // 保留原始排序标签及相邻间隔，不能从去掉方括号的“显示排序”反向拼接
  function sortPrefix(leading) {
    return leading.replace(TAG_TOKEN_RE, token => isReadingTag(token) ? "" : token).trim();
  }

  // 原文始终是 Steam 排序字段。识别连续前缀和完整的 [#...]，其余字符不推断为排序码
  function splitSort(raw) {
    const leading = raw.match(/^\s*(?:\[[^\[\]\r\n]*\]\s*)*/)[0];
    // 弹窗只回显标签内容，相邻前缀用空格区分，Steam 原文仍由 leading 保留
    const prefix = sortPrefix(leading).replace(/\]\[/g, " ").replace(/[\[\]]/g, "");
    const body = raw.slice(leading.length);
    const custom_name = body.replace(TAG_TOKEN_RE, tag => isReadingTag(tag) ? "" : tag).trim();
    const pinyin = pinyinTag(raw);
    return { leading, prefix, custom_name, mnemonic: mnemonicCodes(raw).join(","), pinyin };
  }

  // 只替换正文，前置和后置的搜索标签保留原有位置及顺序
  function replaceSortTitle(raw, name) {
    const { leading, custom_name } = splitSort(raw);
    if (custom_name === name) return raw;
    // 先填搜索标签再填名称时没有原正文可定位，统一按排序、名称、搜索标签的顺序组合
    if (!custom_name) {
      const prefix = leading.replace(TAG_TOKEN_RE, tag => isReadingTag(tag) ? "" : tag);
      return prefix + name + clearName(raw);
    }
    const body = raw.slice(leading.length);
    const suffix = body.match(/(?:\s*\[#(?:[A-Za-z0-9]+|[^\[\]\r\n]+#)\])*\s*$/)[0];
    const middle = body.slice(0, body.length - suffix.length);
    const tags = Array.from(middle.matchAll(TAG_TOKEN_RE), match => match[0])
      .filter(isReadingTag);
    return leading + name + tags.join("") + suffix;
  }

  // 原位修改助记符，避免修改另一个字段时规范化排序前缀、空格或其他标签
  function editSortCodes(raw, codes) {
    let index = 0;
    const updated = raw.replace(TAG_TOKEN_RE, token => {
      const tag = tagText(token);
      if (!MNEMONIC_TAG_RE.test(tag)) return token;
      const code = codes[index++];
      return (code ? `[#${code}]` : "") + token.slice(tag.length);
    });
    return appendCodes(updated, codes.slice(index));
  }

  // 显示排序只接受普通前缀，纯文本用一对方括号编码。原有前置助记符不属于该输入框
  function replacePrefix(raw, value) {
    const { leading, prefix } = splitSort(raw);
    let next = value.trim();
    if (next === prefix) return raw;
    const old = (leading.match(TAG_TOKEN_RE) || []).filter(token => !isReadingTag(token));
    if (next && !/[\[\]]/.test(next)) {
      // 多段前缀仍按原有分段和间距写回，单段中的空格属于排序内容
      const parts = next.split(/\s+/);
      next = old.length > 1 && parts.length === old.length
        ? old.map((token, i) => `[${parts[i]}]` + token.slice(tagText(token).length)).join("").trimEnd()
        : `[${next}]`;
    }
    if (!/^(?:\[[^\[\]\r\n]*\]\s*)*$/.test(next) || (next.match(TAG_TOKEN_RE) || []).some(isReadingTag)) return null;
    if (!old.length) return next + raw;
    // 替换普通标签，保留穿插的助记符、首尾空格以及正文和后缀
    const tags = next.match(TAG_TOKEN_RE) || [];
    let index = 0;
    const updated = leading.replace(TAG_TOKEN_RE, token => {
      if (isReadingTag(token)) return token;
      const tag = tags[index++] || "";
      if (index !== old.length) return tag;
      return tag + tags.slice(index).join("") + token.slice(tagText(token).length);
    });
    return updated + raw.slice(leading.length);
  }

  /** Steam 原文只在保存时提交。改名同步首个助记符和全拼，手工编辑独立字段时不重算其他字段 */
  function sortDraft(raw) {
    let value = raw;
    let fields = splitSort(raw);
    // 连续输入使用同一份标签布局。中间清空名称时，后缀不会被下一次输入误认作前缀
    let base = raw;
    function update(next) {
      value = next;
      fields = splitSort(next);
    }
    function applyReading(next, pair) {
      const [, ...others] = mnemonicCodes(next);
      return editPinyin(editSortCodes(next, [pair.mnemonic, ...others]), pair.pinyin);
    }
    return {
      get value() { return value; },
      get fields() { return fields; },
      setPrefix(next) {
        const updated = replacePrefix(value, next);
        if (updated === null) return false;
        update(updated);
        base = value;
        return true;
      },
      setName(name, generate = false) {
        const next = replaceSortTitle(base, name);
        const body = stripTags(name).replace(/[\[\]]/g, "");
        if (!CJK_RE.test(body) || (!generate && next === base)) return update(next);
        if (next === base) {
          const current = sortReadingBase(splitSort(base));
          const pair = readings(body, current);
          return update(applyReading(next, pair));
        }
        // 输入联动只查一次默认读音，多音字候选仍由弹窗在输入结束后计算
        const parts = root.pinyinPro.pinyin(body, { type: "array", toneType: "none" });
        const pair = readingPair({ chars: Array.from(body) }, parts);
        update(applyReading(next, pair));
      },
      setCodes(codes) {
        update(editSortCodes(value, codes));
        base = value;
      },
      setPinyin(next) {
        if (/[\[\]\r\n]/.test(next)) return false;
        update(editPinyin(value, next.trim()));
        base = value;
        return true;
      },
      setReading(pair) {
        update(applyReading(value, pair));
        base = value;
      },
    };
  }

  function setMnemonic(name, code) {
    const value = text(code), base = stripMnemonic(name);
    if (!/^[A-Za-z0-9]+$/.test(value)) throw new RangeError("助记符只能包含英文字母和数字");
    if (!stripTags(base)) throw new RangeError("请先填写自定义排序名称");
    return replaceMnemonics(base,[value]);
  }

  return {
    mnemonic,
    pinyinFull,
    readings,
    selectReading,
    rebuildMnemonic,
    rebuildPinyin,
    stripPinyin,
    stripMnemonic,
    stripTags,
    withMnemonic,
    mnemonicCodes,
    parseCodes,
    sortDraft,
    sortFields: splitSort,
    sortPrefix,
    sortReadingBase,
    clearName,
    replaceMnemonics,
    setMnemonic,
  };
});
