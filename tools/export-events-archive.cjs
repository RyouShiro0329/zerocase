#!/usr/bin/env node
// 封存匯出（Claude 2026-12-02，技術債第 4 步刪除 PR（二）；主人 2026-12-01 定案：刪之前把內容完整匯出到 docs/archive/，留作之後旅館重做的素材）
// 主人要求：用程式直接從原始資料匯出，不准手抄或改寫；註明來源 commit；依狀態會變的文字（getter）要把每種狀態都列出來。
// 做法：用 git archive 把指定 commit 的 src/、index.html、assets-manifest.json 拿出來，照 tests/helpers/content-vm.cjs 逐檔載入
//   （載入前會核對 src/ 串起來和那個 commit 的 index.html 一字不差），再把指定的資料原樣寫出：
//   - .md：給人看的版本，所有文字原封不動放在 ```text 區塊裡，其他欄位一律原樣寫成 JSON，不翻譯、不刪減。
//   - .json：給程式用的版本（同 tests/helpers/content-snapshot.cjs 的序列化：函式寫原始碼、getter 寫原始碼和各狀態的結果）。
//   getter：列出原始碼，並在「開局、旗標全開、第8天停電」三組固定狀態，以及 getter 原始碼裡提到的每個旗標全部開／關組合下各算一次，
//   相同結果合併列出是哪些狀態。函式欄位（例如 onEnter）列原始碼。
// 用法：node tools/export-events-archive.cjs --check 檢查 docs/archive/ 裡的檔案和重新匯出的結果一字不差（測試用）
//       node tools/export-events-archive.cjs         重新匯出（覆寫 docs/archive/hotel-events-ch1.md、.json）
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const {loadStaged}=require('../tests/helpers/content-vm.cjs');
const CS=require('../tests/helpers/content-snapshot.cjs');
const ROOT=path.resolve(__dirname,'..');
const OUT_MD=path.join(ROOT,'docs/archive/hotel-events-ch1.md'),OUT_JSON=path.join(ROOT,'docs/archive/hotel-events-ch1.json');

// 要封存的內容（主人 2026-12-01 定案的清單，zerocase/MEASURE_UNUSED.md 第三節第 5、8 項）
const SOURCES=[
 {commit:'5304fdf6931dbbf4f1e00fa1b03d4deffca0bfdf',版本:'v0.75.7（Build 170）',說明:'第一章旅館隨機事件 36 張（EVPOOL）：走廊 14 張＋各區專用牌 22 張。技術債第 4 步刪除 PR（二）刪除。',table:'EVPOOL',
  keys:['lights','name','floor','blood','radio','survivor','body','smell','tv','kid','phone','smoke','mirror','roomservice',
   'c_cable','c_breath','c_relic','c_oil','c_drop','d_figure','d_curtain','d_ladder','d_pack','d_siren','f_grease','f_pantry','f_bell',
   'h_dryer','h_sheets','h_locker','g_pipe','g_fiber','g_worker','p_alarm','p_crawl','p_trunk']},
 {commit:'f73f29e49b5f476baefc3a193cdf9625f61a0d17',版本:'v0.75.6（Build 169）',說明:'旅館通用牌 HG1～HG4（節點 N，牌庫 hotel）：第 1 項事件前 4 張的牌庫版。技術債第 4 步刪除 PR（一）（v0.75.7）已刪除。',table:'N',
  keys:['HG1','HG2','HG3','HG4']}
];

function extract(commit){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zc-archive-'));
 const tar=cp.execFileSync('git',['-C',ROOT,'archive',commit,'src','index.html','assets-manifest.json'],{maxBuffer:256*1024*1024});
 cp.execFileSync('tar',['-x','-C',dir],{input:tar});
 return dir;
}
function fullSha(c){return cp.execFileSync('git',['-C',ROOT,'rev-parse',c+'^{commit}']).toString().trim()}

// getter 的每種狀態：三組固定狀態＋原始碼裡提到的旗標全部組合（以開局為底）
function getterStates(src){
 const flags=[...new Set([...src.matchAll(/flags\.([A-Za-z_$][\w$]*)|flags\[['"]([^'"]+)['"]\]|flagOk\(['"]([^'"]+)['"]\)/g)].map(m=>m[1]||m[2]||m[3]))];
 if(flags.length>8)throw new Error('getter 提到的旗標太多（'+flags.length+' 個），請改工具列舉方式：'+flags.join(','));
 const st=CS.STATES.map(([n,c])=>[n,c]);
 for(let m=0;m<(1<<flags.length);m++){
  const on=flags.filter((f,i)=>m&(1<<i));
  st.push(['開局＋旗標 '+(on.length?on.join('、')+' 開':'全部關')+(flags.length?'（'+flags.join('、')+'）':''),"G=JSON.parse(__SNAP_G);G.flags={"+on.map(f=>JSON.stringify(f)+':1').join(',')+"};"]);
 }
 return st;
}

function load(commit){
 const dir=extract(commit);
 try{
  const L=loadStaged(dir);
  const g={run:L.run};
  // 開局狀態（同 content-snapshot.cjs 的 prepare）
  const orig=Math.random;let s=20381201;Math.random=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648};
  try{g.run("UI.snd=0;UI.bgm=0;ROLE='solo';MYPID='p1';newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.rid='snap';G.sd=1;G.node='A1';G.lv='A';var __SNAP_G=JSON.stringify(G);")}
  finally{Math.random=orig}
  return {g,dir,L};
 }catch(e){fs.rmSync(dir,{recursive:true,force:true});throw e}
}

// 序列化：保留欄位順序；getter 列原始碼與每種狀態的結果；函式列原始碼
function ser(g,v,stack=[]){
 const src=f=>Function.prototype.toString.call(f);
 if(v===undefined)return {undefined:1};
 if(v===null||typeof v!=='object'&&typeof v!=='function')return v;
 if(typeof v==='function')return {'ƒ':src(v)};
 if(stack.includes(v))return {'↺':1};
 stack.push(v);let out;
 if(Array.isArray(v))out=v.map(x=>ser(g,x,stack));
 else{out={};const d=Object.getOwnPropertyDescriptors(v);
  for(const k of Object.keys(d)){const x=d[k];
   if(x.get){const code=src(x.get),groups=[];
    for(const [name,set] of getterStates(code)){let r;try{g.run(set);r=JSON.stringify(ser(g,x.get.call(v),stack))}catch(e){r=JSON.stringify({錯誤:String(e&&e.message||e)})}
     const hit=groups.find(q=>q.r===r);if(hit)hit.狀態.push(name);else groups.push({r,狀態:[name]})}
    out[k]={getter:code,各狀態:groups.map(q=>({狀態:q.狀態,值:JSON.parse(q.r)}))}}
   else out[k]=ser(g,x.value,stack)}}
 stack.pop();return out;
}

// ---- Markdown ----
const isGetter=v=>v&&typeof v==='object'&&!Array.isArray(v)&&'getter' in v&&'各狀態' in v;
const fence=t=>'```text\n'+t+'\n```';
const J=v=>'`'+JSON.stringify(v)+'`';
function textBlock(label,v){
 if(typeof v==='string')return `${label}：\n\n${fence(v)}\n`;
 if(isGetter(v))return `${label}（依狀態變化，getter）：\n\n原始碼：\n\n\`\`\`js\n${v.getter}\n\`\`\`\n\n`+v.各狀態.map(s=>`- 狀態：${s.狀態.join('；')}\n\n${typeof s.值==='string'?fence(s.值):'  值：'+J(s.值)}\n`).join('\n');
 return `${label}：${J(v)}\n`;
}
function fields(o,skip,names,lines){
 for(const k of Object.keys(o)){if(skip.includes(k))continue;const v=o[k];
  if(isGetter(v)){lines.push(textBlock('- `'+k+'`',v));continue}
  lines.push(`- \`${k}\`${names[k]?'（'+names[k]+'）':''}：${J(v)}`)}
}
const TOP={id:'代號',at:'出現地點（LV 代號）',ch:'章節',z:'只在這個地點抽',need:'需要旗標',hide:'旗標成立時不出現',d0:'第幾天起',d1:'第幾天前',stg:'回訪旅館階段',audio:'抽到時播放的音效',L:'地點（LV 代號）',n:'標題',deck:'牌庫',peek:'翻開前看到的文字'};
const CHO={id:'選項代號',t:'時間種類',l:'選項文字',k:'檢定能力',d:'檢定難度',req:'需要道具',reqAny:'需要其中一樣道具',s:'選項小字'};
const RES={t:'結果文字',p:'代價（p）',r:'獎勵（r）',fight:'戰鬥',hs:'受傷音效',resist:'抵抗',audioStop:'停止音效',go:'前往'};
function md(data){
 const L=[];
 L.push('# 封存：第一章旅館隨機事件 36 張＋旅館通用牌 HG1～HG4','');
 L.push('> 由 `tools/export-events-archive.cjs` 從原始資料直接匯出，**沒有手抄或改寫**（主人 2026-12-01 定案）。遊戲不載入這個檔案；之後旅館重做時當素材用。','> 文字原封不動放在 ```text 區塊裡；其他欄位原樣寫成 JSON（欄位名稱後面括號是說明）。完整的機器可讀版本是同資料夾的 `hotel-events-ch1.json`。','> 重新產生或檢查：`node tools/export-events-archive.cjs`／`--check`。','');
 L.push('## 來源','');
 for(const s of data.來源)L.push(`- ${s.說明}`,`  - commit \`${s.commit}\`（${s.版本}），\`index.html\` SHA-256 \`${s.indexSha256}\`；載入前已核對 \`src/\` 串起來和那一版的 \`index.html\` 一字不差。`,`  - 資料表 \`${s.table}\`，共 ${s.項目數} 項。`);
 L.push('',`依狀態變化的文字（getter）：${data.getter數?'共 '+data.getter數+' 處，每一處列出原始碼與每種狀態的結果。':'這 '+data.項目數+' 項都沒有（工具逐欄檢查過；有的話會列出原始碼與每種狀態的結果）。'}函式欄位：${data.函式數?'共 '+data.函式數+' 處，列原始碼。':'沒有。'}`,'');
 L.push('能力代號：STR 力量、AGI 敏捷、CON 體質、PER 感知、INT 智力、CHA 魅力。地點代號：'+Object.entries(data.地點名稱).map(([k,v])=>k+' '+v).join('、')+'。','');
 for(const sec of data.項目){
  L.push(`## ${sec.說明}`,'');
  for(const it of sec.內容){const v=it.值;
   L.push(`### ${it.代號}${typeof v.n==='string'?'・'+v.n:''}`,'');
   if('t' in v)L.push(textBlock('描寫',v.t));
   if('peek' in v)L.push(textBlock('翻開前看到的文字（peek）',v.peek));
   const top=[];fields(v,['t','c','peek'],TOP,top);if(top.length)L.push('其他欄位與出現條件：','',...top,'');
   (v.c||[]).forEach((c,i)=>{
    L.push(`#### 選項 ${i+1}：${typeof c.l==='string'?c.l:J(c.l)}`,'');
    const o=[];fields(c,['ok','ng'],CHO,o);L.push(...o,'');
    for(const [key,lab] of [['ok',c.k?'檢定成功':'結果'],['ng','檢定失敗']]){if(!(key in c))continue;const r=c[key];
     if(r&&typeof r==='object'&&!Array.isArray(r)&&!isGetter(r)){L.push(`**${lab}（${key}）**`,'');if('t' in r)L.push(textBlock('結果文字',r.t));const x=[];fields(r,['t'],RES,x);if(x.length)L.push(...x,'')}
     else L.push(textBlock(`**${lab}（${key}）**`,r))}
   });
  }
 }
 return L.join('\n').replace(/\n{3,}/g,'\n\n')+'\n';
}

function build(){
 const data={來源:[],項目:[],項目數:0,getter數:0,函式數:0,地點名稱:{}};
 for(const s of SOURCES){
  const sha=fullSha(s.commit);if(sha!==s.commit)throw new Error('commit 對不上：'+s.commit);
  const {g,dir}=load(sha);
  try{
   const idx=fs.readFileSync(path.join(dir,'index.html'));const indexSha256=require('node:crypto').createHash('sha256').update(idx).digest('hex');
   const items=s.keys.map(k=>{const v=g.run(s.table==='EVPOOL'?`EVPOOL.find(e=>e.id===${JSON.stringify(k)})`:`N[${JSON.stringify(k)}]`);if(!v)throw new Error(s.table+' 找不到 '+k+'（commit '+sha+'）');return {代號:k,值:ser(g,v)}});
   for(const [k,n] of Object.entries(g.run('Object.fromEntries(Object.entries(LV).map(([k,v])=>[k,v.n]))')))if(!data.地點名稱[k])data.地點名稱[k]=n;
   const cnt=x=>{if(!x||typeof x!=='object')return;if(isGetter(x)){data.getter數++;return}if('ƒ' in x&&Object.keys(x).length===1){data.函式數++;return}for(const y of Object.values(x))cnt(y)};items.forEach(i=>cnt(i.值));
   data.來源.push({commit:sha,版本:s.版本,indexSha256,說明:s.說明,table:s.table,項目數:items.length});
   data.項目.push({說明:s.說明,table:s.table,commit:sha,內容:items});data.項目數+=items.length;
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
 }
 // 只留用到的地點名稱
 const used=new Set();for(const sec of data.項目)for(const it of sec.內容){for(const a of it.值.at||[])used.add(a);if(it.值.L)used.add(it.值.L)}
 data.地點名稱=Object.fromEntries(Object.entries(data.地點名稱).filter(([k])=>used.has(k)));
 return data;
}

// 抽查：封存檔（.md 的 ```text 區塊、.json）裡的文字，和來源 commit 的原始碼檔案逐字比對
//   每一段文字（描寫、選項文字、結果文字）要：.md 裡找得到一模一樣的 ```text 區塊（選項文字在標題列）、.json 裡的值一樣、
//   而且在來源 commit 的 src/*.js 原始碼裡原封不動出現（直接字串比對，不經過遊戲載入）。
function spot(ids){
 const mdText=fs.readFileSync(OUT_MD,'utf8'),js=JSON.parse(fs.readFileSync(OUT_JSON,'utf8'));const rows=[];
 for(const sec of js.項目){const srcAll=cp.execFileSync('git',['-C',ROOT,'ls-tree','--name-only',sec.commit,'src/']).toString().trim().split('\n').filter(f=>f.endsWith('.js')).map(f=>[f,cp.execFileSync('git',['-C',ROOT,'show',sec.commit+':'+f],{maxBuffer:64*1024*1024}).toString()]);
  for(const it of sec.內容){if(!ids.includes(it.代號))continue;const v=it.值,texts=[];
   if(typeof v.t==='string')texts.push(['描寫',v.t,'block']);if(typeof v.peek==='string')texts.push(['peek',v.peek,'block']);
   (v.c||[]).forEach((c,i)=>{texts.push([`選項${i+1}文字`,c.l,'head']);for(const k of ['ok','ng'])if(c[k]&&typeof c[k].t==='string')texts.push([`選項${i+1} ${k} 結果`,c[k].t,'block'])});
   for(const [what,t,kind] of texts){
    const inMd=kind==='block'?mdText.includes('```text\n'+t+'\n```'):mdText.includes('：'+t+'\n');
    const hits=srcAll.filter(([f,c])=>c.includes(t)).map(([f])=>f);
    rows.push({代號:it.代號,commit:sec.commit.slice(0,7),欄位:what,字數:[...t].length,md一致:inMd,原始碼一字不差:hits.length>0,原始碼檔案:hits.join('、')})}}}
 return rows;
}

if(require.main===module&&process.argv.includes('--spot')){
 const ids=process.argv[process.argv.indexOf('--spot')+1].split(',');const rows=spot(ids);
 for(const r of rows)console.log(`${r.代號}\t${r.commit}\t${r.欄位}\t${r.字數} 字\tmd ${r.md一致?'一致':'不一致'}\t原始碼 ${r.原始碼一字不差?'一字不差（'+r.原始碼檔案+'）':'找不到'}`);
 const bad=rows.filter(r=>!r.md一致||!r.原始碼一字不差);console.log(`抽查 ${ids.length} 項、${rows.length} 段文字：${bad.length?'不一致 '+bad.length+' 段':'全部一字不差'}`);process.exit(bad.length?1:0);
}
if(require.main===module&&!process.argv.includes('--spot')){
 const data=build();
 const json=JSON.stringify({說明:'tools/export-events-archive.cjs 從原始資料直接匯出（遊戲不載入）。值的格式：函式＝{"ƒ":原始碼}，getter＝{getter:原始碼,各狀態:[{狀態,值}]}，undefined＝{"undefined":1}。',...data},null,1)+'\n',text=md(data);
 if(process.argv.includes('--check')){
  const bad=[[OUT_MD,text],[OUT_JSON,json]].filter(([p,t])=>!fs.existsSync(p)||fs.readFileSync(p,'utf8')!==t).map(([p])=>path.relative(ROOT,p));
  if(bad.length){console.error('封存檔和重新匯出的結果不同：'+bad.join('、'));process.exit(1)}
  console.log(`封存檔和重新匯出的結果一字不差（${data.項目數} 項）`);
 }else{
  fs.mkdirSync(path.dirname(OUT_MD),{recursive:true});fs.writeFileSync(OUT_MD,text);fs.writeFileSync(OUT_JSON,json);
  console.log(`已匯出 ${data.項目數} 項到 ${path.relative(ROOT,OUT_MD)}、${path.relative(ROOT,OUT_JSON)}（getter ${data.getter數}、函式 ${data.函式數}）`);
 }
}
module.exports={build,md,SOURCES,ser,getterStates};
