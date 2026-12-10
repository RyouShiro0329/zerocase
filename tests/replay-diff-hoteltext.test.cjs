// 重播差異說明 --kind hoteltext（旅館文字改寫 T-021 三個 PR 共用，主人 2026-12-10 選 A）的反向檢查：
// 只改白名單裡的文字可以；改到白名單以外的文字、數值、旗標、選項多一個少一個、檢定能力，一律擋下。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const RD=require('../tools/replay-diff.cjs');

const step=(log,ch,G={flags:{a:1},hp:10})=>({i:3,a:'選項 0 往前走',node:'A3',phase:'node',state:{G,LOG:log,ch}});
const PAIRS=[{路徑:'N.A3.c[1].ok.t',舊:'他看著你。',新:'它看著你。'},{路徑:'const.AUSCS[0][2].l',舊:'叫對方把門鎖好',新:'叫她把門鎖好'}];

test('只差在白名單裡的文字：套用後雜湊相同，記下用到的路徑',()=>{
 const A=step([['你醒了。',''],['他看著你。','']],[['A3.0','叫對方把門鎖好']]),B=step([['你醒了。',''],['它看著你。','']],[['A3.0','叫她把門鎖好']]);
 const r=RD.htNorm(A,B,PAIRS);
 assert.equal(r.一致,true);assert.deepEqual(r.used,{文字:['N.A3.c[1].ok.t'],選項文字:['const.AUSCS[0][2].l']});
});

test('反向：白名單以外的文字、只對到一半、種類不同、數值、旗標、選項數量都擋下',()=>{
 const base=()=>step([['你醒了。',''],['他看著你。','']],[['A3.0','往前走']]);
 const cases={
  '改了白名單以外的一行':B=>{B.state.LOG[0][0]='你醒來了。'},
  '舊文字對到、新文字不是白名單的新文字':B=>{B.state.LOG[1][0]='它盯著你。'},
  '紀錄種類不同':B=>{B.state.LOG[1]=['它看著你。','sys']},
  '多一行紀錄':B=>{B.state.LOG.push(['它看著你。',''])},
  '數值不同':B=>{B.state.LOG[1][0]='它看著你。';B.state.G.hp=9},
  '旗標不同':B=>{B.state.LOG[1][0]='它看著你。';B.state.G.flags.b=1},
  '多一個選項':B=>{B.state.LOG[1][0]='它看著你。';B.state.ch.push(['A3.9','新選項'])},
  '選項代號不同':B=>{B.state.LOG[1][0]='它看著你。';B.state.ch[0][0]='A3.1'},
 };
 for(const [k,f] of Object.entries(cases)){const A=base(),B=base();f(B);assert.equal(RD.htNorm(A,B,PAIRS).一致,false,k+' 應該擋下')}
});

test('版本綁定：只接受 HT_PAIRS 列的舊版→新版',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zc-ht-'));const mk=v=>{const f=path.join(dir,v+'.html');fs.writeFileSync(f,`<script>const ZC_VER={"v": "${v}"};</script>`);return f};
 for(const p of RD.HT_PAIRS)assert.doesNotThrow(()=>RD.checkHtVersions(mk(p.舊),mk(p.新)));
 assert.throws(()=>RD.checkHtVersions(mk('0.84.0'),mk('0.85.0')),/只適用/);
 assert.throws(()=>RD.checkHtVersions(mk('0.84.1'),mk('0.86.0')),/只適用/);
 assert.ok(RD.HT_PAIRS.every(p=>p.層.length&&Array.isArray(p.結局)&&Array.isArray(p.探索)));
 assert.deepEqual(RD.HT_PAIRS[0],{舊:'0.84.1',新:'0.85.0',層:['A'],結局:['END_main'],探索:['A'],說明:'T-021 PR 1：三樓'});
});

test('白名單只收顯示文字：檢定能力、選項小字、代號、去向、敵人名稱不算文字',()=>{
 for(const p of ['N.A3.c[1].ok.t','N.AD4.c[2].l','N.AU.n','N.A4.peek','END.END_main.t','const.HEARD.foe','const.AUET[1]'])assert.equal(RD.htTextPath(p),true,p);
 for(const p of ['N.A3.c[2].k','N.A4c.c[0].s','N.A3.c[0].id','N.A3.c[0].ok.go','const.FOEW[0].r.flag','const.X.names','N.A3.L'])assert.equal(RD.htTextPath(p),false,p);
});

test('區塊裡的常數：照括號與字串配對取出初始值（字串裡的括號、分號、${} 不會截錯）',()=>{
 const src="{const A={a:'x;(y',b:`z${1+2}}`},B=[1,2];\nconst C=`p\\`q`;}";
 assert.equal(RD.htInit(src,'A'),"{a:'x;(y',b:`z${1+2}}`}");
 assert.equal(RD.htInit(src,'C'),'`p\\`q`');
 assert.equal(RD.htInit(src,'Z'),null);
});
