/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 当前游戏成就和分组翻译导入预览、导出及草稿交接
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((api) => {
  "use strict";
  const model = window.STAchievementTranslations;
  const log = window.STLoggerFactory.createLogger("steam", model.FEATURE);

  /** 文件只操作当前管理器快照。关闭时中止解析，用户确认后由管理器复核归属、合并草稿 */
  api.achievementTransfer = function({ action, popup, body, footer, element, button, tr, uiText, current, selected,
    filtered, drafts, dirty, visible, operationId, valid, commit }) {
    const exporting = action === "export";
    const options = element("div","st-ach-file-options"), note = element("div"), preview = element("div","st-ach-file-preview");
    note.setAttribute("role","status");
    const primary = button(exporting ? uiText("common_export","导出") : tr("apply","应用到草稿"), "file-primary", true);
    body.replaceChildren(options, note, preview); footer.append(primary);
    function choice(name, values) {
      const label = element("label","",name), control = element("select");
      for (const [id,text] of Object.entries(values)) control.add(new Option(text,id));
      label.append(control); options.append(label); return control;
    }
    function flag(text, checked) {
      const label = element("label"), control = element("input");
      control.type = "checkbox"; control.checked = checked;
      label.append(control,element("span","",text)); options.append(label); return control;
    }
    const errorText = tr("fileError","文件格式或列名无效，请使用导出的成就文件");
    function ensure() {
      if (!popup.open) throw new DOMException("已关闭","AbortError");
      if (!valid()) throw new Error(tr("changedContext","游戏或目标语言已变化，请刷新后重试"));
    }
    async function processFile(job) {
      ensure();
      const url = URL.createObjectURL(new Blob([`importScripts(${JSON.stringify(api.path.url("steam/features/steam-achievement-translate/transfer-worker.js"))});`], {type:"application/javascript"}));
      let worker, cancel;
      try {
        worker = new Worker(url);
        return await new Promise((resolve,reject) => {
          cancel = () => reject(new DOMException("已关闭","AbortError"));
          popup.addEventListener("close",cancel);
          worker.onerror = e => { e.preventDefault(); reject(new Error(tr("worker","文件处理组件加载失败"),{cause:e.error})); };
          worker.onmessage = ({data}) => {
            if (data.error) reject(Object.assign(new Error(errorText), {name:data.error.name, stack:data.error.stack?.split("\n").filter(line => /^\s+at /.test(line)).join("\n")}));
            else resolve(data.result);
          };
          worker.postMessage({...job,sheetUrl:api.path.url("vendor/sheetjs/xlsx.mini.min.js")});
        });
      } finally {
        URL.revokeObjectURL(url);
        if (worker) worker.terminate();
        if (cancel) popup.removeEventListener("close",cancel);
      }
    }
    async function task(run) {
      options.inert = true; preview.inert = true; primary.disabled = true;
      note.className = ""; note.textContent = uiText("steam_independentName_transfer_working","正在处理…");
      try {
        ensure(); await run();
      } catch (error) {
        if (!popup.open && error.name === "AbortError") return;
        log.error("achievement-transfer-failed","成就文件操作失败",{error,operationId,action,appid:current.appId});
        note.className = "st-ach-file-error"; note.textContent = error.message;
      } finally {
        options.inert = false; preview.inert = false;
        primary.disabled = !exporting && !checked.size;
      }
    }
    const checked = new Set();
    if (exporting) {
      const format = choice(uiText("steam_independentName_transfer_format","格式"),{xlsx:"Excel (.xlsx)",json:"JSON"});
      const scope = choice(uiText("steam_independentName_transfer_scope","范围"),{all:uiText("common_all","全部"),filtered:tr("filtered","当前筛选结果"),selected:uiText("achievementTools_checked","已勾选")});
      scope.options[2].disabled = !selected.size;
      const include = flag(tr("includeDraft","包含未保存草稿"),false);
      const hidden = flag(tr("spoilers","包含隐藏成就详情（可能剧透）"),true);
      const groups = new Map(current.groups.map(g => [g.id,g.name]));
      const keys = () => scope.value === "all" ? current.entities.keys() : scope.value === "filtered" ? filtered : selected;
      const desc = () => {
        let n = 0;
        for (const key of keys()) if (hidden.checked || !current.entities.get(key).hidden) n++;
        note.textContent = tr("fileCount","将导出 $n$ 项",{n}); primary.disabled = !n;
      };
      options.onchange = desc; desc();
      primary.onclick = () => task(async () => {
        const rows = [];
        for (const key of keys()) {
          const item = current.entities.get(key);
          if (!hidden.checked && item.hidden) continue;
          const saved = current.records.get(key), valid = model.current(saved,item);
          const draft = include.checked && dirty.has(key) ? drafts.get(key) : null;
          const source = draft || (valid ? saved : null);
          rows.push({appId:current.appId,gameName:current.gameName,kind:item.kind,groupName:groups.get(item.groupId),
            id:item.id,title:item.title,description:item.description,
            translatedTitle:draft ? draft.title : valid ? saved.translatedTitle : "",
            translatedDescription:draft ? draft.description : valid ? saved.translatedDescription : "",
            language:!draft && valid ? saved.language : current.language,origin:source && !draft?.clear ? model.providerOf(source) ?? source.origin : ""});
        }
        const blob = await processFile({format:format.value,rows}); ensure();
        const url = URL.createObjectURL(blob);
        try {
          const link = element("a"); link.href = url; link.download = `steam-buff-achievements-${current.appId}.${format.value}`; link.click();
        } finally { URL.revokeObjectURL(url); }
        log.info("achievement-export-started","已发起成就文件下载",{operationId,appid:current.appId,count:rows.length});
        popup.close();
      });
      return;
    }

    const file = element("input"); file.type = "file"; file.accept = ".xlsx,.json"; file.setAttribute("aria-label",uiText("steam_independentName_transfer_choose","选择文件"));
    const pick = button(uiText("steam_independentName_transfer_choose","选择文件"),"choose-file"), filename = element("span","st-ach-file-name");
    file.hidden = true;
    pick.onclick = () => file.click();
    options.append(pick,filename,file);
    const policy = choice(tr("policy","导入策略"),{blank:tr("blank","仅填补未翻译"),overwrite:tr("overwrite","覆盖已有译文")});
    const navigation = element("div","st-ach-file-options");
    const prev = button(uiText("common_previousPage","上一页"),"prev"), next = button(uiText("common_nextPage","下一页"),"next"), position = element("span");
    navigation.append(prev,position,next); navigation.hidden = true; body.append(navigation);
    const pageSize = 40;
    let rows = [], page = 0;
    primary.disabled = true;
    note.textContent = tr("blankSkip","空白译文跳过，导入的修改作为手动草稿");
    function prepare(entries) {
      const seen = new Map();
      const data = entries.map(({row,invalid,line}) => {
        const reject = error => ({error,line});
        if (invalid || !row || !["achievement","group"].includes(row.kind) ||
            !["id","title","description","translatedTitle","translatedDescription","language"].every(k => typeof row[k] === "string")) return reject(errorText);
        if (row.appId !== current.appId) return reject(tr("otherGame","AppID 与当前游戏不符"));
        const key = (row.kind === "group" ? "g:" : "a:") + row.id;
        const item = current.entities.get(key);
        if (!item) return reject(tr("unknown","找不到对应 ID"));
        if (seen.has(key)) {
          const error = tr("duplicate","文件中 ID 重复");
          seen.get(key).error = error; return reject(error);
        }
        const saved = current.records.get(key), translated = model.current(saved,item);
        const before = dirty.has(key) ? drafts.get(key) : null;
        const original = item.title === row.title && item.description === row.description;
        const warnings = [];
        if (!original) warnings.push(uiText("achievementManager_changed","原文已变化"));
        if (row.language !== current.language) warnings.push(tr("languageChanged","目标语言不同"));
        if (before) warnings.push(tr("conflict","已有未保存草稿"));
        const candidate = {key,line,item,title:row.translatedTitle,description:row.translatedDescription,
          previous:before ? before.title : translated ? saved.translatedTitle : "",
          priorText:before ? before.description : translated ? saved.translatedDescription : "",
          protected:!!before || translated, warning:warnings.join(" · ")};
        seen.set(key,candidate); return candidate;
      });
      if (!data.length) throw new Error(tr("emptyFile","文件中没有成就记录"));
      return data;
    }
    // 对齐保存契约。空字段保留已有值，整条空译文不作为清除指令
    function validate(row) {
      if (row.error) return row.error;
      if (row.protected && policy.value === "blank") return row.warning || tr("preserve","保留已有译文");
      const title = row.title.trim() ? row.title : row.previous;
      const description = row.description.trim() ? row.description : row.priorText;
      if (title === row.previous && description === row.priorText) return tr("unchanged","无修改");
      if (row.item.kind === "group" && description) return tr("invalidGroup","分组不能包含说明");
      try {
        model.saveEntries([{...row.item, translatedTitle:title, translatedDescription:description, expectedRevision:0, origin:"manual"}]);
      } catch (error) {
        if (error.code !== "ACHIEVEMENT_VALUE_INVALID") throw error;
        return error.message;
      }
      row.change = {key:row.key,title,description}; return "";
    }
    function counts() {
      note.className = "";
      note.textContent = tr("counts","共 $n$ 项 · 已选 $checked$ 项 · 已跳过 $skip$ 项",{n:rows.length, checked:checked.size, skip:rows.length-checked.size});
      primary.disabled = !checked.size;
    }
    function showPage() {
      const headings = element("div","st-ach-file-columns");
      for (const label of ["",tr("originalName","原文名称"),tr("previous","修改前"),tr("after","修改后")]) headings.append(element("span","",label));
      preview.replaceChildren(headings);
      for (const row of rows.slice(page*pageSize,(page+1)*pageSize)) {
        const line = element("div"), check = element("input"), detail = element("div"), before = element("div"), after = element("div");
        check.type = "checkbox"; check.disabled = !!row.issue; check.checked = checked.has(row);
        const label = uiText("steam_independentName_transfer_line","第 $n$ 行",{n:row.line});
        check.setAttribute("aria-label",label);
        check.onchange = () => { if (check.checked) checked.add(row); else checked.delete(row); counts(); };
        detail.append(element("small","",label));
        line.append(check,detail,before,after); preview.append(line);
        if (row.error) { before.textContent = row.error; before.className = "st-ach-file-error"; continue; }
        const message = element("small","st-ach-file-warn",row.issue || row.warning);
        detail.append(element("div","",row.item.id),message);
        function reveal() {
          detail.append(element("div","",row.item.title),element("small","",row.item.description));
          before.textContent = row.previous || row.priorText ? [row.previous,row.priorText].join("\n") : "—";
          after.replaceChildren();
          for (const key of row.item.kind === "group" ? ["title"] : ["title","description"]) {
            const input = element("textarea"); input.rows = key === "title" ? 1 : 2; input.value = row[key];
            input.placeholder = key === "title" ? uiText("achievementManager_name","译文名称") : uiText("achievementManager_description","译文说明");
            input.setAttribute("aria-label",label + " " + input.placeholder);
            const previous = key === "title" ? row.previous : row.priorText;
            if (previous) input.placeholder = tr("keepPrevious","留空保留原值") + " · " + previous;
            input.disabled = row.protected && policy.value === "blank";
            input.oninput = () => {
              row[key] = input.value;
              row.issue = validate(row); message.textContent = row.issue || row.warning;
              check.disabled = !!row.issue;
              if (row.issue) checked.delete(row); else if (!row.warning) checked.add(row);
              check.checked = checked.has(row); counts();
            };
            after.append(input);
          }
        }
        if (visible(row.item)) reveal();
        else {
          const show = button(tr("reveal","查看隐藏详情"),"show"); show.onclick = reveal;
          after.append(show);
        }
      }
      preview.scrollTop = 0;
      navigation.hidden = rows.length <= pageSize;
      position.textContent = (page+1) + " / " + Math.ceil(rows.length/pageSize);
      prev.disabled = !page; next.disabled = (page+1)*pageSize >= rows.length;
      counts();
    }
    function reset() {
      checked.clear(); page = 0;
      for (const row of rows) {
        row.issue = validate(row);
        if (!row.warning && !row.issue) checked.add(row);
      }
      showPage();
    }
    policy.onchange = () => { if (rows.length) reset(); };
    prev.onclick = () => { page--; showPage(); };
    next.onclick = () => { page++; showPage(); };
    file.onchange = () => task(async () => {
      const input = file.files[0];
      checked.clear(); rows = []; preview.replaceChildren(); navigation.hidden = true;
      filename.textContent = input.name;
      const format = input.name.split(".").pop().toLowerCase();
      file.value = "";
      if (!["json","xlsx"].includes(format)) throw new Error(errorText);
      const entries = await processFile({file:input,format}); ensure();
      rows = prepare(entries); reset();
    });
    primary.onclick = () => task(async () => {
      const changes = Array.from(checked,row => row.change);
      await commit(changes);
      log.info("achievement-import-applied","成就译文已合并到草稿",{operationId,appid:current.appId,count:changes.length});
      popup.close();
    });
  };
})(window.SteamBuff);
