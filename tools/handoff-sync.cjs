#!/usr/bin/env node
// 零號病例：docs/HANDOFF.md 半自動同步（主人 2026-12-07 定案；寫法規則在 docs/RULES.md 第七節）
// 用法（在倉庫根目錄）：
//   node tools/handoff-sync.cjs           同步並寫回檔案
//   node tools/handoff-sync.cjs --check   只檢查不改；有需要同步的就失敗並列出
//   （測試用）--root <資料夾>  指定倉庫根目錄；--today YYYY-MM-DD  指定今天
// 會做的事：
//   1. 改寫「## 1. 目前版本」：版本、Build 取自 src/version.json，SHA-256 取自 index.html，main commit 取自 git 的 origin/main
//      （--check 不要求 main commit 是最新，只確認它存在、是目前分支的祖先；主人 2026-12-07 選 A）
//   2. 自動配號：第 3～5 段寫成「- **T-?**：…」（D-?、K-? 同理）的條目，換成下一個沒用過的號碼（取所有出現過的最大號碼加 1，結案過的不重用）
//   3. 結案搬移：第 3～5 段行尾標「[完成 #PR號]」或「[不做 主人 YYYY-MM-DD 原因]」的條目（連同底下縮排的行）
//      從 HANDOFF 拿掉 → docs/VERSIONS.md 結案紀錄表加一列 → 原文（去掉標記；origin/main 上寫法不同時也一起存）寫進 docs/archive/handoff/<當月>.md
//   4. 已合併的 PR（主人 2026-12-07 定案）：「## 2. 進行中的 PR」裡「- #N…」開頭的條目（連同底下縮排的行），只要 origin/main 有
//      「Merge pull request #N from …」的合併紀錄，就從 HANDOFF 拿掉，原文寫進 docs/archive/handoff/<當月>.md；
//      這次拿到一條都不剩時寫「- 目前沒有其他還開著的 PR。」（第 2 段只列其他還開著的 PR，不寫本 PR，見 docs/RULES.md 第七節）。
//      讀得到多少合併紀錄就判斷多少：淺層 clone 只看得到抓下來的那幾個合併（CLI 會警告）。
// 注意：tests/handoff.test.cjs 原有的 4 項檢查用 tests/helpers/handoff.cjs 獨立判斷，這支工具不引用它、它也不引用這支工具，
//       避免工具出錯時測試跟著一起錯（主人 2026-12-07 指定）。
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');

const SITE='https://ryoushiro0329.github.io/zerocase/';
const H_VER='## 1. 目前版本';
const SEC_PREFIX={'## 3. 待主人決定':'D','## 4. 待辦':'T','## 5. 已知問題':'K'};
const CLOSE_HEAD='## 待辦、待決定與已知問題的結案紀錄';
const ITEM=/^- \*\*([DTK])-(\d{3,}|\?)\*\*/;
const H_PR='## 2. 進行中的 PR';
const PR_ITEM=/^- #(\d+)(?!\d)/;
const NO_PR='- 目前沒有其他還開著的 PR。';
const MARK=/\s*\[(完成|不做)([^\]]*)\]\s*$/;

// 切成 [{h, lines}]；第一段（標題前）h 是 null
function split(text){
 const out=[{h:null,lines:[]}];
 for(const l of text.split('\n')){if(l.startsWith('## '))out.push({h:l.trim(),lines:[]});else out[out.length-1].lines.push(l)}
 return out;
}
const join=secs=>secs.map(s=>(s.h?[s.h]:[]).concat(s.lines).join('\n')).join('\n');

// 第 3～5 段的條目：開頭「- 」那一行＋底下縮排（以空白開頭、非空）的行
function itemsOf(lines){
 const items=[];
 lines.forEach((l,i)=>{
  if(l.startsWith('- '))items.push({start:i,end:i+1});
  else if(items.length&&items[items.length-1].end===i&&/^\s+\S/.test(l))items[items.length-1].end=i+1;
 });
 return items;
}

// 找所有用過的號碼（每個字頭的最大值）
function maxIds(texts){
 const max={D:0,T:0,K:0};
 for(const t of texts)if(t)for(const m of t.matchAll(/\b([DTK])-(\d{3,})\b/g))max[m[1]]=Math.max(max[m[1]],+m[2]);
 return max;
}

// 從 origin/main 的 HANDOFF 找某編號的條目原文
function baseItem(baseText,id){
 if(!baseText)return null;
 for(const s of split(baseText)){
  if(!SEC_PREFIX[s.h])continue;
  for(const it of itemsOf(s.lines)){
   const m=s.lines[it.start].match(ITEM);
   if(m&&m[1]+'-'+m[2]===id)return s.lines.slice(it.start,it.end);
  }
 }
 return null;
}

const pad=n=>String(n).padStart(3,'0');

/**
 * 純函式：輸入目前的文字，輸出同步後的文字與要做的事。不碰檔案、不叫 git。
 * ctx：{handoff, versions, archives:{檔名:文字}, base（origin/main 的 HANDOFF，可為 null）, ver:{v,b}, sha,
 *       main:{hash, pr}|null（null＝抓不到 git，main commit 那一行不動）, today:'YYYY-MM-DD', check:boolean,
 *       merged:[PR 號碼]（origin/main 上「Merge pull request #N」的 N；沒給＝不判斷）}
 * 回傳：{handoff, versions, archives（有改的才放）, changes:[說明], errors:[說明]}
 * check 模式不比對 main commit 是否最新（由 CLI 另外確認是祖先）。
 */
function sync(ctx){
 const changes=[],errors=[];
 const secs=split(ctx.handoff);

 // 1. 目前版本
 const vs=secs.find(s=>s.h===H_VER);
 if(!vs)errors.push('找不到「'+H_VER.slice(3)+'」段');
 else{
  const want=[
   [/^- 版本：/,'- 版本：v'+ctx.ver.v,'版本'],
   [/^- Build：/,'- Build：'+ctx.ver.b,'Build'],
   [/^- index\.html SHA-256：/,'- index.html SHA-256：`'+ctx.sha+'`','index.html SHA-256'],
  ];
  if(ctx.main&&!ctx.check)want.push([/^- main commit：/,'- main commit：`'+ctx.main.hash+'`（'+(ctx.main.pr?'PR #'+ctx.main.pr+' 合併；':'')+'正式站 '+SITE+'）','main commit']);
  for(const [re,line,name] of want){
   const i=vs.lines.findIndex(l=>re.test(l));
   if(i<0){errors.push('「目前版本」少了「'+name+'」那一行');continue}
   if(vs.lines[i]!==line){changes.push(`「目前版本」的${name}：${vs.lines[i]} → ${line}`);vs.lines[i]=line}
  }
  if(!vs.lines.some(l=>/^- main commit：`[0-9a-f]{7,40}`/.test(l)))errors.push('「目前版本」少了「- main commit：`…`」那一行');
 }

 // 2. 自動配號（先配號，同一次標了結案的也能搬）
 const max=maxIds([ctx.handoff,ctx.versions,ctx.base,...Object.values(ctx.archives)]);
 for(const s of secs){
  const p=SEC_PREFIX[s.h];if(!p)continue;
  for(let i=0;i<s.lines.length;i++){
   const m=s.lines[i].match(ITEM);
   if(!m||m[2]!=='?')continue;
   if(m[1]!==p){errors.push(`「${s.h.slice(3)}」只能放 ${p}- 條目，這一行寫成 ${m[1]}-?：${s.lines[i].slice(0,40)}`);continue}
   const id=p+'-'+pad(++max[p]);
   s.lines[i]=s.lines[i].replace(p+'-?',id);
   changes.push(`配號：${p}-? → ${id}`);
  }
 }

 // 3. 結案搬移
 const closed=[];
 for(const s of secs){
  if(!SEC_PREFIX[s.h])continue;
  const keep=[];let cut=new Set();
  for(const it of itemsOf(s.lines)){
   const first=s.lines[it.start];
   const mk=first.match(MARK);
   if(!mk)continue;
   const im=first.match(ITEM);
   if(!im||im[2]==='?'){errors.push('有結案標記但沒有編號：'+first.slice(0,40));continue}
   const id=im[1]+'-'+im[2],arg=mk[2].trim();
   let row;
   if(mk[1]==='完成'){
    const a=arg.match(/^#(\d+)$/);
    if(!a){errors.push(`${id} 的標記要寫成「[完成 #PR號]」，現在是：${mk[0].trim()}`);continue}
    row={id,result:'完成（#'+a[1]+'）',date:ctx.today,ref:'#'+a[1]};
   }else{
    const a=arg.match(/^主人 (\d{4}-\d{2}-\d{2}) (\S.*)$/);
    if(!a){errors.push(`${id} 的標記要寫成「[不做 主人 YYYY-MM-DD 原因]」，現在是：${mk[0].trim()}`);continue}
    row={id,result:'主人 '+a[1]+' 決定不做：'+a[2],date:a[1],ref:'對話'};
   }
   const orig=[first.replace(MARK,'')].concat(s.lines.slice(it.start+1,it.end));
   const b=baseItem(ctx.base,id);
   closed.push({...row,orig,base:b&&b.join('\n')!==orig.join('\n')?b:null});
   for(let i=it.start;i<it.end;i++)cut.add(i);
  }
  if(cut.size)s.lines=s.lines.filter((_,i)=>!cut.has(i));
 }

 // 4. 第 2 段：已合併的 PR 拿掉
 const gone=[];
 const ps=secs.find(s=>s.h===H_PR);
 if(!ps)errors.push('找不到「'+H_PR.slice(3)+'」段');
 else{
  const merged=new Set((ctx.merged||[]).map(Number));
  const cut=new Set();
  for(const it of itemsOf(ps.lines)){
   const m=ps.lines[it.start].match(PR_ITEM);
   if(m&&merged.has(+m[1])){gone.push({pr:+m[1],orig:ps.lines.slice(it.start,it.end)});for(let i=it.start;i<it.end;i++)cut.add(i)}
  }
  if(cut.size)ps.lines=ps.lines.filter((_,i)=>!cut.has(i));
  const items=itemsOf(ps.lines).map(it=>ps.lines[it.start]);
  if(!items.length&&gone.length){
   // 這次拿掉以後一條都不剩（本來就空的段落不動，照 RULES 第七節手寫）：放在段落開頭，後面留一個空行
   const at=ps.lines.findIndex(l=>l.trim()!=='');
   ps.lines.splice(at<0?0:at,0,NO_PR);if(ps.lines.at(-1)!=='')ps.lines.push('');
   changes.push('「進行中的 PR」沒有其他還開著的 PR，寫上「'+NO_PR.slice(2)+'」');
  }else if(items.length>1&&items.includes(NO_PR)){
   ps.lines=ps.lines.filter(l=>l!==NO_PR);changes.push('「進行中的 PR」有其他 PR，拿掉「'+NO_PR.slice(2)+'」');
  }
  for(const g of gone)changes.push(`已合併：#${g.pr} 從「進行中的 PR」拿掉（原文寫進 docs/archive/handoff/${ctx.today.slice(0,7)}.md）`);
 }

 let versions=ctx.versions;
 const archives={};
 if(closed.length&&!errors.length){
  // VERSIONS.md 結案紀錄表：接在表格最後一列後面
  const L=versions.split('\n');
  const hi=L.findIndex(l=>l.trim()===CLOSE_HEAD);
  if(hi<0)errors.push('docs/VERSIONS.md 找不到「'+CLOSE_HEAD.slice(3)+'」表');
  else{
   let ti=hi+1;while(ti<L.length&&!L[ti].startsWith('|')&&!L[ti].startsWith('## '))ti++;
   if(ti>=L.length||!L[ti].startsWith('|'))errors.push('docs/VERSIONS.md 結案紀錄段落裡找不到表格');
   else{
    let end=ti;while(end<L.length&&L[end].startsWith('|'))end++;
    L.splice(end,0,...closed.map(c=>`| ${c.id} | ${c.result} | ${c.date} | ${c.ref} |`));
    versions=L.join('\n');
   }
  }
  // 封存：docs/archive/handoff/<當月>.md
  const name=ctx.today.slice(0,7)+'.md';
  let a=ctx.archives[name];
  if(a==null)a='# HANDOFF 封存：'+ctx.today.slice(0,7)+'\n\n依搬走那天的月份分檔。現行的現況與待辦看 `docs/HANDOFF.md`；結案紀錄在 `docs/VERSIONS.md`。\n';
  if(!a.endsWith('\n'))a+='\n';
  a+='\n## '+ctx.today+' handoff-sync 結案搬出\n';
  for(const c of closed){
   a+='\n### '+c.id+'：'+c.result+'\n'+c.orig.join('\n')+'\n';
   if(c.base)a+='\n（origin/main 上的寫法）\n'+c.base.join('\n')+'\n';
  }
  archives[name]=a;
  for(const c of closed)changes.push(`結案：${c.id} ${c.result}（從 HANDOFF 拿掉、寫進 VERSIONS.md 與 docs/archive/handoff/${name}）`);
 }

 if(gone.length&&!errors.length){
  const name=ctx.today.slice(0,7)+'.md';
  let a=archives[name]!=null?archives[name]:ctx.archives[name];
  if(a==null)a='# HANDOFF 封存：'+ctx.today.slice(0,7)+'\n\n依搬走那天的月份分檔。現行的現況與待辦看 `docs/HANDOFF.md`；結案紀錄在 `docs/VERSIONS.md`。\n';
  if(!a.endsWith('\n'))a+='\n';
  a+='\n## '+ctx.today+' handoff-sync 搬出（「進行中的 PR」：'+gone.map(g=>'#'+g.pr).join('、')+' 已合併進 main）\n\n'+gone.map(g=>g.orig.join('\n')).join('\n')+'\n';
  archives[name]=a;
 }

 if(errors.length)return {handoff:ctx.handoff,versions:ctx.versions,archives:{},changes,errors};
 return {handoff:join(secs),versions,archives,changes,errors};
}

// ---- 以下是 CLI：讀檔、叫 git、寫檔 ----
function git(root,args){
 try{return cp.execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch(e){return null}
}
function inRepo(root){return git(root,['rev-parse','--show-toplevel'])===fs.realpathSync(root)}

function mainInfo(root){
 if(!inRepo(root))return null;
 const hash=git(root,['rev-parse','--short=7','origin/main']);
 if(!hash)return null;
 const subj=git(root,['log','-1','--format=%s','origin/main'])||'';
 const m=subj.match(/^Merge pull request #(\d+)/);
 return {hash,pr:m?m[1]:null};
}

// check 模式：main commit 只確認存在、是 HEAD 的祖先；淺層 clone 查不到時只警告（不算通過也不算失敗）
// origin/main 上所有「Merge pull request #N」的 N（抓得到多少歷史就看多少；淺層 clone 另外警告）
function mergedPRs(root){
 if(!inRepo(root))return null;
 const log=git(root,['log','--format=%s','origin/main']);
 if(log==null)return null;
 return [...log.matchAll(/^Merge pull request #(\d+) /gm)].map(m=>+m[1]);
}

function checkCommit(root,text,errors,warnings){
 const m=text.match(/^- main commit：`([0-9a-f]{7,40})`/m);
 if(!m)return;
 if(!inRepo(root)){warnings.push('未檢查 main commit（不在 git 倉庫裡）');return}
 const full=git(root,['rev-parse','--verify','--quiet',m[1]+'^{commit}']);
 const shallow=git(root,['rev-parse','--is-shallow-repository'])==='true';
 if(full&&git(root,['merge-base','--is-ancestor',full,'HEAD'])!==null)return;
 const why=full?`main commit ${m[1]} 不是目前分支的祖先`:`找不到 main commit ${m[1]}`;
 if(shallow)warnings.push('未檢查 main commit（淺層 clone，'+why+'）');
 else errors.push(why);
}

function taipeiToday(){return new Date(Date.now()+8*3600e3).toISOString().slice(0,10)}

function main(argv){
 const check=argv.includes('--check');
 const ri=argv.indexOf('--root'),root=path.resolve(ri>=0?argv[ri+1]:path.join(__dirname,'..'));
 const di=argv.indexOf('--today'),today=di>=0?argv[di+1]:taipeiToday();
 const P={handoff:path.join(root,'docs','HANDOFF.md'),versions:path.join(root,'docs','VERSIONS.md'),arch:path.join(root,'docs','archive','handoff'),ver:path.join(root,'src','version.json'),index:path.join(root,'index.html')};
 const archives={};
 if(fs.existsSync(P.arch))for(const f of fs.readdirSync(P.arch).filter(f=>f.endsWith('.md')).sort())archives[f]=fs.readFileSync(path.join(P.arch,f),'utf8');
 const ctx={
  handoff:fs.readFileSync(P.handoff,'utf8'),versions:fs.readFileSync(P.versions,'utf8'),archives,
  base:inRepo(root)?git(root,['show','origin/main:docs/HANDOFF.md']):null,
  ver:JSON.parse(fs.readFileSync(P.ver,'utf8')),
  sha:crypto.createHash('sha256').update(fs.readFileSync(P.index)).digest('hex'),
  main:check?null:mainInfo(root),today,check,
  merged:mergedPRs(root)||[],
 };
 const r=sync(ctx),warnings=[];
 if(!inRepo(root)||git(root,['rev-parse','--verify','--quiet','origin/main'])==null)warnings.push('抓不到 origin/main，沒有判斷「進行中的 PR」裡哪些已合併');
 else if(git(root,['rev-parse','--is-shallow-repository'])==='true')warnings.push('淺層 clone：只看得到抓下來的 '+ctx.merged.length+' 個合併紀錄，更早合併的 PR 判斷不到（需要時 git fetch --depth=100 origin main）');
 if(check)checkCommit(root,ctx.handoff,r.errors,warnings);
 else if(!ctx.main)warnings.push('抓不到 origin/main，main commit 那一行沒有更新（先 git fetch origin main）');
 for(const w of warnings)console.log('警告：'+w);
 if(r.errors.length){console.error('handoff-sync 失敗：\n'+r.errors.map(e=>'- '+e).join('\n'));return 1}
 if(check){
  if(r.changes.length){console.error('需要同步（請跑 node tools/handoff-sync.cjs）：\n'+r.changes.map(e=>'- '+e).join('\n'));return 1}
  console.log('handoff-sync --check 通過：HANDOFF 不需要同步');return 0;
 }
 if(!r.changes.length){console.log('handoff-sync：沒有需要同步的地方');return 0}
 fs.writeFileSync(P.handoff,r.handoff);
 if(r.versions!==ctx.versions)fs.writeFileSync(P.versions,r.versions);
 for(const [f,t] of Object.entries(r.archives)){fs.mkdirSync(P.arch,{recursive:true});fs.writeFileSync(path.join(P.arch,f),t)}
 console.log('handoff-sync 已同步：\n'+r.changes.map(e=>'- '+e).join('\n'));
 return 0;
}

module.exports={sync,split,itemsOf,maxIds,CLOSE_HEAD,NO_PR,mergedPRs};
if(require.main===module)process.exitCode=main(process.argv.slice(2));
