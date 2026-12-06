// docs/HANDOFF.md 的檢查（主人 2026-12-07 定案；規則在 docs/RULES.md 第七節）。
// 這裡只放純函式（輸入文字、輸出錯誤清單），tests/handoff.test.cjs 拿真的檔案和故意違規的版本各跑一次。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const ROOT=path.join(__dirname,'..','..');
const HANDOFF=path.join(ROOT,'docs','HANDOFF.md');
const VERSIONS=path.join(ROOT,'docs','VERSIONS.md');
const ARCHIVE_DIR=path.join(ROOT,'docs','archive','handoff');
const SECTIONS=['## 1. 目前版本','## 2. 進行中的 PR','## 3. 待主人決定','## 4. 待辦','## 5. 已知問題'];
const SECTION_PREFIX={'## 3. 待主人決定':'D','## 4. 待辦':'T','## 5. 已知問題':'K'};
const WARN_BYTES=30*1024;
const CLOSE_HEAD='## 待辦、待決定與已知問題的結案紀錄';
const ID_AT_BULLET=/^- \*\*([DTK]-\d{3})\*\*/;

// 依「## 」標題切段；回傳 [{h, lines}]，第一段（標題前）的 h 是 null
function sections(text){
 const out=[{h:null,lines:[]}];
 for(const l of text.split('\n')){if(l.startsWith('## '))out.push({h:l.trim(),lines:[]});else out[out.length-1].lines.push(l)}
 return out;
}

// 1. 五段固定標題＋目前版本和 src/version.json、index.html 一致
function checkStructure(text,ver,sha){
 const err=[],sec=sections(text);
 const hs=sec.filter(s=>s.h).map(s=>s.h);
 if(JSON.stringify(hs)!==JSON.stringify(SECTIONS))err.push('標題必須剛好是這 5 段、照這個順序：'+SECTIONS.join('、')+'；現在是：'+(hs.join('、')||'（沒有）'));
 const cur=sec.find(s=>s.h===SECTIONS[0]);
 if(cur){
  const body=cur.lines.join('\n');
  const m1=body.match(/^- 版本：v(\d+\.\d+\.\d+)\s*$/m),m2=body.match(/^- Build：(\d+)\s*$/m),m3=body.match(/^- index\.html SHA-256：`([0-9a-f]{64})`\s*$/m),m4=body.match(/^- main commit：`[0-9a-f]{7,40}`/m);
  if(!m1)err.push('「目前版本」少了「- 版本：v…」那一行');else if(m1[1]!==ver.v)err.push(`「目前版本」寫 v${m1[1]}，src/version.json 是 v${ver.v}`);
  if(!m2)err.push('「目前版本」少了「- Build：…」那一行');else if(+m2[1]!==+ver.b)err.push(`「目前版本」寫 Build ${m2[1]}，src/version.json 是 ${ver.b}`);
  if(!m3)err.push('「目前版本」少了「- index.html SHA-256：`…`」那一行');else if(m3[1]!==sha)err.push(`「目前版本」寫 SHA-256 ${m3[1]}，index.html 實際是 ${sha}`);
  if(!m4)err.push('「目前版本」少了「- main commit：`…`」那一行');
 }
 // 第 3～5 段：每一條最上層項目都要有對應字頭的編號，不能重複
 const seen=new Set();
 for(const s of sec){
  const p=SECTION_PREFIX[s.h];if(!p)continue;
  for(const l of s.lines){
   if(!l.startsWith('- '))continue;
   const m=l.match(ID_AT_BULLET);
   if(!m){err.push(`「${s.h.slice(3)}」的項目沒有編號（要用「- **${p}-001**：…」開頭）：${l.slice(0,40)}`);continue}
   if(m[1][0]!==p)err.push(`${m[1]} 放錯段落：「${s.h.slice(3)}」只能放 ${p}- 編號`);
   if(seen.has(m[1]))err.push(m[1]+' 重複');
   seen.add(m[1]);
  }
 }
 return err;
}

function idsOf(text){
 const ids=new Set();
 for(const s of sections(text))if(SECTION_PREFIX[s.h])for(const l of s.lines){const m=l.match(ID_AT_BULLET);if(m)ids.add(m[1])}
 return ids;
}

// 會被比對的行：空行、分隔線不算；新格式的「目前版本」整段不算（主人 2026-12-07 選 A：由第 1 項核對，歷史在 VERSIONS）
function comparableLines(text){
 const out=[];
 for(const s of sections(text)){
  if(s.h===SECTIONS[0])continue;
  if(s.h)out.push(s.h);
  for(const l of s.lines){if(!l.trim()||/^\s*-{3,}\s*$/.test(l))continue;out.push(l)}
 }
 return out;
}

// 2. 基準版有、新版沒有的每一行，必須一字不差出現在封存檔或 VERSIONS.md
function checkRemovedLines(baseText,newText,keepTexts){
 const now=new Set(newText.split('\n'));
 const kept=new Set();for(const t of keepTexts)for(const l of t.split('\n'))kept.add(l);
 const missing=[];
 for(const l of comparableLines(baseText))if(!now.has(l)&&!kept.has(l))missing.push(l);
 return [...new Set(missing)];
}

// VERSIONS.md 結案紀錄表：| 編號 | 結果 | 日期 | PR／依據 |
function closures(versionsText){
 const i=versionsText.indexOf('\n'+CLOSE_HEAD);
 if(i<0)return null;
 const rest=versionsText.slice(i+1).split('\n').slice(1);
 const rows=new Map();
 for(const l of rest){
  if(l.startsWith('## '))break;
  const c=l.split('|').map(x=>x.trim());
  if(c.length<6||!/^[DTK]-\d{3}$/.test(c[1]))continue;
  rows.set(c[1],{result:c[2],date:c[3],ref:c[4]});
 }
 return rows;
}
const closeOk=r=>!!r&&(/完成（#\d+）/.test(r.result)||/^主人 \d{4}-\d{2}-\d{2} 決定\S/.test(r.result));

// 3. 拿掉的編號要有結案紀錄；結案過的編號不能再出現
function checkIds(baseText,newText,versionsText){
 const err=[],rows=closures(versionsText);
 if(!rows)return ['docs/VERSIONS.md 少了「'+CLOSE_HEAD.slice(3)+'」表'];
 const now=idsOf(newText);
 for(const id of idsOf(baseText))if(!now.has(id)){
  const r=rows.get(id);
  if(!r)err.push(`${id} 從 HANDOFF 拿掉了，但 VERSIONS.md 結案紀錄沒有這一列`);
  else if(!closeOk(r))err.push(`${id} 的結案紀錄要寫「完成（#PR 號碼）」或「主人 年-月-日 決定…」，現在是：${r.result}`);
 }
 for(const id of now)if(rows.has(id))err.push(`${id} 已經結案，不能再用在 HANDOFF（換新編號）`);
 return err;
}

// 4. 超過 30 KB 只警告
const sizeWarning=bytes=>bytes>WARN_BYTES?`docs/HANDOFF.md 有 ${bytes} 位元組，超過 30 KB（${WARN_BYTES}）：可能又把歷史或參考寫進來了，請搬到 VERSIONS.md 或正式文件`:null;

function readArchive(){
 if(!fs.existsSync(ARCHIVE_DIR))return [];
 return fs.readdirSync(ARCHIVE_DIR).filter(f=>f.endsWith('.md')).sort().map(f=>fs.readFileSync(path.join(ARCHIVE_DIR,f),'utf8'));
}
function baseHandoff(){
 const ref=process.env.QA_BASE||'origin/main';
 try{return {ref,text:cp.execFileSync('git',['show',ref+':docs/HANDOFF.md'],{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','ignore']})}}catch(e){return {ref,text:null}}
}
function current(){
 const html=fs.readFileSync(path.join(ROOT,'index.html'));
 return {
  text:fs.readFileSync(HANDOFF,'utf8'),bytes:fs.statSync(HANDOFF).size,
  ver:JSON.parse(fs.readFileSync(path.join(ROOT,'src','version.json'),'utf8')),
  sha:crypto.createHash('sha256').update(html).digest('hex'),
  versions:fs.readFileSync(VERSIONS,'utf8'),
 };
}
// 把警告交給 tests/helpers/test-reporter.cjs（Node 測試那一段的「警告」）
function reportWarning(msg){
 const out=path.resolve(ROOT,process.env.QA_OUT||'test-results');
 try{fs.mkdirSync(out,{recursive:true});fs.appendFileSync(path.join(out,'node-warnings.txt'),msg+'\n')}catch(e){}
}
module.exports={SECTIONS,WARN_BYTES,CLOSE_HEAD,sections,checkStructure,idsOf,comparableLines,checkRemovedLines,closures,checkIds,sizeWarning,readArchive,baseHandoff,current,reportWarning};
