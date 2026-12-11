// 重播差異說明 --kind codex-ch（只適用 v0.87.2；T-024 第一段，主人 2026-12-11 定案：圖鑑只記選項代號）的工具檢查。
// 這一種只「換表示法」，沒有任何放行：舊紀錄的圖鑑版本 3→4、label（抄進存檔的選項文字）換成 ch（選項代號），換完雜湊要完全等於新紀錄。
// 反向：文字對不到路線表、代號不對、多改一個欄位、版本沒升、別的版本、別份成品，一律擋下；整組重播裡新成品只要多改一點東西也擋下。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const D=require('../tools/replay-diff.cjs');
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const TABLE=[['H4','I1','往大廳','H4.0',null,null],['H4','G1','往停車場','H4.1',null,null],['W0','W1','用工具撬開鐵門','W0.0',null,'wopen'],['W0','W1','從撬開的鐵門進去','W0.3','wopen',null],
 ['Z0','Z3','到北口檢查站','Z0.8','evacinfo','evacgone'],['Z0','Z3','到北口檢查站','Z0.9','busnews','evacinfo']];
const st=(places,{v=3,node='H4',flags={},ch=null,extra={}}={})=>({G:{node,flags,hp:10,codex:{v,rev:2,notes:{},tasks:{},places},...extra},LOG:[['你醒了。','']],ch});
const hash=s=>crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex');

test('換表示法：版本 3→4，label 換成 ch，欄位順序和新版存檔一樣；其他東西一個字都不動',()=>{
 const A=st({H4:{visited:true},I1:{visited:false,label:'往大廳',from:'H4'},G1:{visited:false,label:'往停車場',from:'H4'}});
 const B=st({H4:{visited:true},I1:{visited:false,ch:'H4.0',from:'H4'},G1:{visited:false,ch:'H4.1',from:'H4'}},{v:4});
 const r=D.codexToCh(A,TABLE);
 assert.equal(r.有圖鑑,true);assert.equal(r.n,2);assert.deepEqual(r.bad,[]);
 assert.equal(JSON.stringify(r.st),JSON.stringify(B),'換完要和新版存檔逐字相同（含欄位順序）');
 assert.deepEqual(r.路線,['H4→I1 H4.0「往大廳」','H4→G1 H4.1「往停車場」']);
 assert.equal(JSON.stringify(A.G.codex.places.I1),'{"visited":false,"label":"往大廳","from":"H4"}','不改到傳進來的舊紀錄');
 assert.deepEqual(D.CXC_V,[3,4]);
});

test('反向：對不到路線表、代號不同、多改欄位、版本沒升、沒有圖鑑，都不會被當成相同',()=>{
 const base=()=>st({I1:{visited:false,label:'往大廳',from:'H4'}});
 const good=st({I1:{visited:false,ch:'H4.0',from:'H4'}},{v:4});
 assert.equal(hash(D.codexToCh(base(),TABLE).st),hash(good));
 // 舊紀錄這一邊的問題：對不到就列進 bad（工具記成沒有解釋）
 const badOld={
  '文字不在路線表':s=>{s.G.codex.places.I1.label='往大廳那頭'},
  '路口不對':s=>{s.G.codex.places.I1.from='W0'},
  '去向不對':s=>{s.G.codex.places.Z0=s.G.codex.places.I1;delete s.G.codex.places.I1},
  '沒有記路口':s=>{delete s.G.codex.places.I1.from}};
 for(const [k,f] of Object.entries(badOld)){const s=base();f(s);const r=D.codexToCh(s,TABLE);assert.equal(r.bad.length,1,k+' 應該對不到');assert.equal(r.n,0)}
 // 新紀錄這一邊的問題：換完的雜湊不會相等
 const badNew={
  '代號不同':s=>{s.G.codex.places.I1.ch='H4.1'},
  '還留著 label':s=>{s.G.codex.places.I1.label='往大廳'},
  '版本沒升':s=>{s.G.codex.v=3},
  '版本升過頭':s=>{s.G.codex.v=5},
  '少了來自哪裡':s=>{delete s.G.codex.places.I1.from},
  '欄位順序不同':s=>{s.G.codex.places.I1={visited:false,from:'H4',ch:'H4.0'}},
  '旗標不同':s=>{s.G.flags.x=1},
  '數值不同':s=>{s.G.hp=9},
  '紀錄多一行':s=>{s.LOG.push(['多的','sys'])},
  '圖鑑其他欄位不同':s=>{s.G.codex.rev=3}};
 for(const [k,f] of Object.entries(badNew)){const s=JSON.parse(JSON.stringify(good));f(s);assert.notEqual(hash(D.codexToCh(base(),TABLE).st),hash(s),k+' 應該不相等')}
 // 舊紀錄沒有第 3 版的圖鑑：什麼都不換（工具遇到不同的步驟會記成沒有解釋）
 for(const s of [{G:{node:'A1',flags:{}},LOG:[],ch:null},st({},{v:4}),st({},{v:2}),{G:null,LOG:[],ch:null}]){const r=D.codexToCh(s,TABLE);assert.equal(r.有圖鑑,false);assert.equal(r.st,s)}
});

test('兩個選項文字一模一樣（街區「到北口檢查站」）：只看舊紀錄那一步的畫面或旗標判定，判定不了就算對不到',()=>{
 const P={Z3:{visited:false,label:'到北口檢查站',from:'Z0'}};
 const scr=(a,b)=>[['Z0.1','去消防局','','',true,true,''],['Z0.8','到北口檢查站','','',a,a,''],['Z0.9','到北口檢查站','','',b,b,'']];
 // 有畫面：第一個看得到、能選的
 let r=D.codexToCh(st(P,{node:'Z0',ch:scr(false,true)}),TABLE,new Map());assert.equal(r.st.G.codex.places.Z3.ch,'Z0.9');assert.match(r.路線[0],/2 個同文字的選項/);
 r=D.codexToCh(st(P,{node:'Z0',ch:scr(true,false)}),TABLE,new Map());assert.equal(r.st.G.codex.places.Z3.ch,'Z0.8');
 // 沒有畫面（剛走到）：照出現條件對舊紀錄的旗標
 r=D.codexToCh(st(P,{node:'Z0',flags:{busnews:1}}),TABLE,new Map());assert.equal(r.st.G.codex.places.Z3.ch,'Z0.9');
 r=D.codexToCh(st(P,{node:'Z0',flags:{busnews:1,evacinfo:1}}),TABLE,new Map());assert.equal(r.st.G.codex.places.Z3.ch,'Z0.8');
 // 判定不了：兩個都看不到、兩個條件都不成立、隊伍不在那個路口、畫面上那一格不能選
 for(const s of [st(P,{node:'Z0',ch:scr(false,false)}),st(P,{node:'Z0',flags:{}}),st(P,{node:'Z0',flags:{evacinfo:1,evacgone:1}}),st(P,{node:'A1',flags:{busnews:1}}),st(P,{node:'A1',ch:scr(true,false)})]){
  const x=D.codexToCh(s,TABLE,new Map());assert.equal(x.bad.length,1);assert.equal(x.n,0);assert.ok('label' in x.st.G.codex.places.Z3)}
 // 同一局沿用第一次的判定（之後旗標變了也不改）；不同局各判各的
 const memo=new Map();D.codexToCh(st(P,{node:'Z0',flags:{busnews:1}}),TABLE,memo);
 r=D.codexToCh(st(P,{node:'Q1',flags:{busnews:1,evacinfo:1}}),TABLE,memo);assert.equal(r.st.G.codex.places.Z3.ch,'Z0.9');
 // 出現條件不是單純旗標（看不懂）就不用旗標判定
 const T2=TABLE.map(x=>x[3]==='Z0.9'?[...x.slice(0,4),false,null]:x);
 assert.equal(D.codexToCh(st(P,{node:'Z0',flags:{busnews:1}}),T2,new Map()).bad.length,1);
});

test('版本綁定：只適用 v0.87.1（成品 SHA-256 固定）→ v0.87.2',()=>{
 assert.deepEqual([D.CXC_OLD,D.CXC_NEW],['0.87.1','0.87.2']);
 assert.equal(D.CXC_OLD_SHA,'8682d420dfae86998152e8b5882db2b934ab1d6e4dbd4aa7b6c727965b4012b8','綁定的 SHA-256 不准改');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zc-cxc-'));const mk=(v,x='')=>{const f=path.join(dir,v+x+'.html');fs.writeFileSync(f,`<script>const ZC_VER={"v": "${v}"};${x}</script>`);return f};
 assert.throws(()=>D.checkCxcVersions(mk('0.87.0'),mk('0.87.2')),/舊的一邊必須是 v0\.87\.1/);
 assert.throws(()=>D.checkCxcVersions(mk('0.87.1'),mk('0.87.3')),/新的一邊必須是 v0\.87\.2/);
 assert.throws(()=>D.checkCxcVersions(mk('0.87.2'),mk('0.87.1')),/只適用/);
 assert.throws(()=>D.checkCxcVersions(mk('0.87.1'),mk('0.87.2')),/舊的一邊必須是 v0\.87\.1 的成品（SHA-256/,'版本對、但不是那一份成品也擋下');
 fs.rmSync(dir,{recursive:true,force:true});
});

// ---- 用真的成品跑：v0.87.1（origin/main 的成品）對 v0.87.2 ----
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.87.1/index.html','v0.87.2/index.html']);
if(!ARC.ok){test('codex-ch 用真的成品跑',{skip:ARC.reason},()=>{});return}
const OLD=ARC.files['v0.87.1/index.html'],NEW=ARC.files['v0.87.2/index.html'];
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-cxc2-'));
const put=(n,s)=>{const p=path.join(tmp,n);fs.writeFileSync(p,s);return p};
const rep=(h,a,b)=>{assert.equal(h.split(a).length,2,'要換的字串必須剛好出現一次：'+a.slice(0,30));return h.replace(a,b)};

test('舊成品的路線表：每一條都是路線表列的選項；綁定的兩份成品通過版本檢查',()=>{
 assert.equal(sha(OLD),D.CXC_OLD_SHA);assert.doesNotThrow(()=>D.checkCxcVersions(OLD,NEW));
 assert.throws(()=>D.checkCxcVersions(OLD,OLD),/新的一邊必須是 v0\.87\.2/);
 const t=D.cxcTable(OLD);assert.ok(t.length>100,'路線表太短：'+t.length);
 assert.ok(t.some(r=>r[0]==='P4'&&r[1]==='J1'&&r[2]==='丟東西引開牠們'&&r[3]==='P4.3'),'路線表要有 P4.3');
 // 同一個路口、同一個去向、同一句文字對到兩個以上選項的，全遊戲只有街區「到北口檢查站」，而且兩個的出現條件都是單純旗標
 const dup={};for(const r of t){const k=r.slice(0,3).join('|');(dup[k]=dup[k]||[]).push(r)}
 const multi=Object.entries(dup).filter(([,v])=>v.length>1);
 assert.deepEqual(multi.map(([k])=>k),['Z0|Z3|到北口檢查站']);assert.deepEqual(multi[0][1].map(r=>r.slice(3)),[['Z0.8','evacinfo','evacgone'],['Z0.9','busnews','evacinfo']]);
});

test('正向與反向：真的跑兩組，每一步換完代號後雜湊相同；新成品多改一點東西就擋下',async()=>{
 const R=require('../tools/replay-compare.cjs');const ids=[R.cases().find(c=>c.startNode==='Z0').id,R.cases().find(c=>c.startNode==='Y0').id];
 const ok=await D.codexChDiff({oldHtml:OLD,newHtml:NEW,only:ids});
 assert.deepEqual(ok.沒有解釋的差異,[],'沒竄改時要通過');assert.equal(ok.組.length,2);
 for(const g of ok.組){assert.equal(g.步數[0],g.步數[1]);assert.equal(g.相同步數+g.差異步驟.length,g.步數[0]);assert.ok(g.差異步驟.length>0&&g.差異步驟.every(s=>s.一致===true));
  assert.ok(g.差異步驟.some(s=>s.換成代號>0));assert.ok(g.換過的路線.length>0);assert.notEqual(g.刪除前總雜湊,g.刪除後總雜湊)}
 const newHtml=fs.readFileSync(NEW,'utf8');
 const bads={
  '新版記的代號不對':rep(newHtml,"ch:chId(c),from:g.node","ch:chId(c)+'x',from:g.node"),
  '新版多記一個欄位':rep(newHtml,"ch:chId(c),from:g.node","ch:chId(c),from:g.node,extra:1"),
  '新版還在抄選項文字':rep(newHtml,"ch:chId(c),from:g.node","ch:chId(c),label:c.l,from:g.node"),
  '新版順便改了一句街區的本文':(()=>{const m=newHtml.match(/Z0:\{L:'Z',n:'([^']+)'/);assert.ok(m,'找不到 Z0');return newHtml.replace(m[0],m[0].replace(m[1],m[1]+'（改）'))})(),
  '新版順便改了圖鑑以外的存檔（開局多一個旗標）':rep(newHtml,"if(!g.codex){g.codex={v:4,","if(!g.codex){(g.flags||{}).t024x=1;g.codex={v:4,")};
 for(const [name,h] of Object.entries(bads)){const p=put('bad-'+Object.keys(bads).indexOf(name)+'.html',h);
  D.checkCxcVersions(OLD,p);const r=await D.codexChDiff({oldHtml:OLD,newHtml:p,only:ids});
  assert.ok(r.沒有解釋的差異.length>0,'竄改「'+name+'」卻沒有擋下')}
 fs.rmSync(tmp,{recursive:true,force:true});
});
