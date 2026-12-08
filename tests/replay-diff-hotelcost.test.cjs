// tools/replay-diff.cjs --kind hotelcost 的檢查（v0.84.0 旅館每個選擇都有代價、搜一次就搜完；主人 2026-12-09 定案 D6 選 A）
// 1. 只適用 v0.84.0：舊的一邊必須是 v0.83.0、新的一邊必須是 v0.84.0，其他版本一律拒絕（函式與命令列都檢查）。
// 2. 白名單本身的單元檢查：只拿掉白名單代號的選項與徵兆提示，其他差異原樣保留；分歧那一步不是在改到的卡上就不算。
// 3. 反向案例：白名單以外的差異（改一段不在旅館的探索文字）必須判定為沒有解釋的差異。
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto');
const D=require('../tools/replay-diff.cjs');
const ROOT=path.join(__dirname,'..');
// 封存成品從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.83.0/index.html','v0.84.0/index.html']);
if(!ARC.ok){require('node:test')('hotelcost 工具檢查',{skip:ARC.reason},()=>{});return}
const OLD=ARC.files['v0.83.0/index.html'],NEW=ARC.files['v0.84.0/index.html'];
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
assert.equal(sha(OLD),'5c1a4af6a416369200bad57dd23d687756b9b086cefc541726a948655f683666','v0.83.0 封存成品 SHA-256 不符');
const newHtml=fs.readFileSync(NEW,'utf8'),oldHtml=fs.readFileSync(OLD,'utf8');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-hc-'));
const put=(n,s)=>{const p=path.join(tmp,n);fs.writeFileSync(p,s);return p};
const setVer=(h,from,to)=>{const a=`const ZC_VER={"v": "${from}"`;assert.ok(h.includes(a));return h.replace(a,`const ZC_VER={"v": "${to}"`)};

test('hotelcost 只適用 v0.84.0：其他版本一律拒絕',()=>{
 assert.doesNotThrow(()=>D.checkHcVersions(OLD,NEW));
 assert.throws(()=>D.checkHcVersions(OLD,put('n841.html',setVer(newHtml,'0.84.0','0.84.1'))),/新的一邊必須是 v0\.84\.0/);
 assert.throws(()=>D.checkHcVersions(put('o821.html',setVer(oldHtml,'0.83.0','0.82.1')),NEW),/舊的一邊必須是 v0\.83\.0/);
 assert.throws(()=>D.checkHcVersions(NEW,OLD),/舊的一邊必須是 v0\.83\.0/);
 const r=cp.spawnSync(process.execPath,[path.join(ROOT,'tools/replay-diff.cjs'),'--kind','hotelcost','--old',OLD,'--new',path.join(tmp,'n841.html')],{encoding:'utf8'});
 assert.equal(r.status,2,'命令列沒有擋下 v0.84.1');assert.match(r.stderr,/只適用 v0\.84\.0/);
});

test('白名單：清單就是 hotel-cost.json 改寫的選項＋retired-ids v0.84.0 刪掉的選項，沒有多也沒有少',()=>{
 const WL=D.hcIds();
 const j=JSON.parse(fs.readFileSync(path.join(ROOT,'tests/baselines/content/removals/hotel-cost.json'),'utf8'));
 const g=JSON.parse(fs.readFileSync(path.join(ROOT,'tests/baselines/retired-ids.json'),'utf8')).清單.find(g=>g.版本==='v0.84.0');
 assert.deepEqual([...WL].sort(),[...new Set([...Object.values(j.改寫的選項).flat(),...g.選項])].sort());
 assert.equal(g.選項.length,19);assert.equal(Object.values(j.改寫的選項).flat().length,76);
});

test('單元：只拿掉白名單代號的選項與徵兆，其他差異照樣算不同；分歧那一步一定要在改到的卡上',()=>{
 const WL=new Set(['AW2.0','AW2.3']);
 const rec=(ch,hint,G={})=>({i:3,a:'選項 0 x',node:'AW2',phase:'node',state:{G:{hint:{p1:hint},...G},LOG:[['t','']],ch}});
 // 舊版多一個白名單選項（位置往後推），徵兆提示用序號當鍵：換成代號對齊後相同
 const A=rec([['AW2.0','快速翻'],['AW2.1','倒出來翻'],['AW2.3','不碰']],{1:'袋子底下有東西'}),B=rec([['AW2.1','倒出來翻'],['AW2.3','從輪椅旁邊繞過去']],{0:'袋子底下有東西'});
 const r=D.hcNorm(A,B,WL);assert.equal(r.一致,true);assert.deepEqual(r.used.選項.sort(),['AW2.0','AW2.3']);
 // 白名單以外的選項不同（AW2.1 的字），一律不同
 assert.equal(D.hcNorm(A,rec([['AW2.1','改過的字'],['AW2.3','x']],{0:'袋子底下有東西'}),WL).一致,false);
 // 遊戲狀態不同（多一個旗標）一律不同
 assert.equal(D.hcNorm(A,rec(B.state.ch,{0:'袋子底下有東西'},{flags:{x:1}}),WL).一致,false);
 // 徵兆提示的字不同一律不同
 assert.equal(D.hcNorm(A,rec(B.state.ch,{0:'別的提示'}),WL).一致,false);
 // 分歧：上一個畫面選的是白名單選項 → 解釋得了；畫面上沒有白名單 → 不算
 const scr=ch=>({a:'x',state:{ch}}),act=a=>({a,state:{ch:null}});
 const p1=D.hcPick([scr([['AW2.0','快速翻'],['AW2.1','倒出來翻']]),act('選項 0 快速翻')],[scr([['AW2.1','倒出來翻'],['AW2.3','繞過去']]),act('選項 1 繞過去')],1,WL);
 assert.equal(p1.解釋得了,true);
 const p2=D.hcPick([scr([['J2.0','a'],['J2.1','b']]),act('選項 0 a')],[scr([['J2.0','a'],['J2.1','b']]),act('選項 1 b')],1,WL);
 assert.equal(p2.解釋得了,false,'畫面上沒有改到的卡，選得不一樣也不算');
 // 不是選選項的步驟：往回找最近一次選選項，必須兩邊都選了白名單選項
 const A3=[scr([['J2.0','a']]),act('選項 0 a'),act('離開掉落物')],B3=[scr([['J2.0','a']]),act('選項 0 a'),act('離開掉落物')];
 assert.equal(D.hcPick(A3,B3,2,WL).解釋得了,false,'上一次選的不是白名單選項');
 const A4=[scr([['AW2.3','不碰']]),act('選項 0 不碰'),act('離開掉落物')],B4=[scr([['AW2.3','不碰']]),act('選項 0 不碰'),act('離開掉落物')];
 assert.equal(D.hcPick(A4,B4,2,WL).解釋得了,true);
});

test('反向：旅館以外的文字改了一句，一定判定為沒有解釋的差異',async()=>{
 // 起點 Z0 的組不經過旅館（v0.83.0／v0.84.0 逐步相同）；改中樞 Z0 的一句文字
 const R=require('../tools/replay-compare.cjs');const id=R.cases().find(c=>c.startNode==='Z0').id;
 const h=fs.readFileSync(NEW,'utf8');const m=h.match(/Z0:\{L:'Z',n:'([^']+)'/);assert.ok(m,'找不到 Z0');
 const bad=put('bad.html',h.replace(m[0],m[0].replace(m[1],m[1]+'（改）')));
 const ok=await D.hotelCostDiff({oldHtml:OLD,newHtml:NEW,only:[id]});assert.deepEqual(ok.沒有解釋的差異,[],'沒竄改時要通過');
 const r=await D.hotelCostDiff({oldHtml:OLD,newHtml:bad,only:[id]});
 assert.ok(r.沒有解釋的差異.length>0,'改了旅館以外的文字卻沒有擋下');
});
