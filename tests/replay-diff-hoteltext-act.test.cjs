// 重播差異說明 --kind hoteltext 的「動作欄」規則（T-024 第二段，主人 2026-12-11 核准）的工具檢查。
// 規則：測試機器人選到的選項，文字會原樣出現在重播紀錄的動作欄（「選項 N 文字」）和劇情紀錄的選擇那一行（「▸ 文字」）。
//       這兩處和畫面選項文字用同一條規則、同一份白名單；只給 HT_PAIRS 的 v0.87.2→v0.87.3 那一組，只認停車場 P4.3 這一對舊字新字，綁舊成品 SHA-256。
// 主人交代：30 組跑完還有別的地方對不上就不再加放行（改走 B，P4.3 不改）。所以這裡鎖住「只有一組、只有一對」，再加要主人另外核准。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const D=require('../tools/replay-diff.cjs');
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const ACT={路徑:'N.P4.c[3].l',舊:'丟東西引開牠們',新:'丟東西引開它們'};
const PAIRS=[{...ACT},{路徑:'N.P1.c[1].l',舊:'靠著柱子慢慢走',新:'靠著柱子慢慢地走'},{路徑:'N.C4.c[0].sign.t',舊:'門後有機器低低的運轉聲，是地下設備層。',新:'門後沒有機器的聲音。'}];
const ME=t=>`<span class="me">▸ ${t}</span>`;

test('鎖定：只有 v0.87.2→v0.87.3 那一組有「動作欄」規則，只認 P4.3 這一對；綁定的 SHA-256 不准改（再加要主人另外核准）',()=>{
 const withAct=D.HT_PAIRS.filter(p=>p.動作欄);
 assert.equal(withAct.length,1,'「動作欄」規則只能有一組');
 const p=withAct[0];assert.deepEqual([p.舊,p.新,p.層,p.結局,p.探索],['0.87.2','0.87.3',['G','C'],[],[]]);
 assert.deepEqual(p.動作欄,{舊成品SHA256:'eecd7b1cc9ef4146233efc11f6512da2ca474ff845e2b0a544e647a1c5d50bc3',...ACT});
 assert.equal(D.HT_PAIRS.at(-1),p);assert.equal(D.HT_PAIRS.length,5,'HT_PAIRS 再加一組要主人另外核准');
 // 前四組原樣不動
 assert.deepEqual(D.HT_PAIRS.slice(0,4).map(x=>[x.舊,x.新,x.層.join('')]),[['0.84.1','0.85.0','A'],['0.85.0','0.86.0','BEI'],['0.86.0','0.86.1','BEI'],['0.86.1','0.87.0','GCDRA']]);
});

test('htActSwap：只換「選項 N 舊字」和「▸ 舊字」這兩種寫法，而且整句剛好是那一對的舊字',()=>{
 const sw=x=>D.htActSwap(x,ACT);
 assert.equal(sw('選項 3 丟東西引開牠們'),'選項 3 丟東西引開它們');assert.equal(sw('選項 0 丟東西引開牠們'),'選項 0 丟東西引開它們');
 assert.equal(sw(ME('丟東西引開牠們')),ME('丟東西引開它們'));
 assert.equal(sw(ME('丟東西引開牠們')+'<small class="who">　甲帶頭</small>'),ME('丟東西引開它們')+'<small class="who">　甲帶頭</small>');
 // 不換：多字少字、別的寫法、別的文字、不是字串
 for(const x of ['選項 3 丟東西引開牠們啊','選項 3 先丟東西引開牠們','丟東西引開牠們','選項 丟東西引開牠們','選項 x 丟東西引開牠們',ME('丟東西引開牠們啊'),'▸ 丟東西引開牠們','<span class="sys">▸ 丟東西引開牠們</span>',
  '大家分頭動手：甲丟東西引開牠們。','你丟東西引開牠們。','選項 1 靠著柱子慢慢走',ME('靠著柱子慢慢走')])assert.equal(sw(x),x,x);
 assert.equal(sw(null),null);assert.equal(sw(3),3);assert.equal(D.htActSwap('選項 3 丟東西引開牠們',null),'選項 3 丟東西引開牠們');
});

const step=(a,log,ch,G={flags:{a:1},hp:10})=>({i:70,a,node:'P4',phase:'node',state:{G,LOG:log,ch}});
test('htNorm：動作欄與選擇紀錄只差 P4.3 那一對時相同，並記下用了這條規則；沒給規則（其他版本）就不相同',()=>{
 const A=step('選項 3 丟東西引開牠們',[['停車場。',''],[ME('丟東西引開牠們'),'act']],[['P4.3','丟東西引開牠們','需要可以丟的東西','',true,true,'']]);
 const B=step('選項 3 丟東西引開它們',[['停車場。',''],[ME('丟東西引開它們'),'act']],[['P4.3','丟東西引開它們','需要可以丟的東西','',true,true,'']]);
 const r=D.htNorm(A,B,PAIRS,ACT);
 assert.equal(r.一致,true);assert.deepEqual(r.used,{文字:[],選項文字:['N.P4.c[3].l'],動作欄與選擇紀錄:['N.P4.c[3].l']});
 assert.equal(D.htNorm(A,B,PAIRS).一致,false,'沒有「動作欄」規則的版本不能這樣解釋');assert.ok(!('動作欄與選擇紀錄' in D.htNorm(A,B,PAIRS).used));
 // 沒用到規則時不多記欄位（舊的差異檔格式不變）
 const C=step('選項 0 往前走',[['他看著你。','']],null),E=step('選項 0 往前走',[['它看著你。','']],null);
 assert.deepEqual(D.htNorm(C,E,[{路徑:'N.G1.t',舊:'他看著你。',新:'它看著你。'}],ACT).used,{文字:['N.G1.t'],選項文字:[]});
});

test('反向：別的選項文字、換了一格、別種紀錄、存檔或數值不同，「動作欄」規則一律不放行',()=>{
 const base=()=>[step('選項 3 丟東西引開牠們',[[ME('丟東西引開牠們'),'act']],null),step('選項 3 丟東西引開它們',[[ME('丟東西引開它們'),'act']],null)];
 assert.equal(D.htNorm(...base(),PAIRS,ACT).一致,true);
 const cases={
  '動作欄換了一格':(A,B)=>{B.a='選項 2 丟東西引開它們'},
  '動作欄的新字不是那一對的新字':(A,B)=>{B.a='選項 3 丟東西引開他們'},
  '選擇紀錄的新字不是那一對的新字':(A,B)=>{B.state.LOG[0][0]=ME('丟東西引開他們')},
  '選擇紀錄的種類不同':(A,B)=>{B.state.LOG[0][1]='sys'},
  '選擇紀錄後面多了字':(A,B)=>{B.state.LOG[0][0]=ME('丟東西引開它們')+'多的'},
  '白名單裡別的選項文字出現在動作欄（只認 P4.3）':(A,B)=>{A.a='選項 1 靠著柱子慢慢走';B.a='選項 1 靠著柱子慢慢地走'},
  '白名單裡別的選項文字出現在選擇紀錄（只認 P4.3）':(A,B)=>{A.state.LOG[0][0]=ME('靠著柱子慢慢走');B.state.LOG[0][0]=ME('靠著柱子慢慢地走')},
  '存檔不同（例如圖鑑又抄了文字）':(A,B)=>{B.state.G.codex={places:{J1:{label:'丟東西引開它們'}}}},
  '數值不同':(A,B)=>{B.state.G.hp=9},
  '旗標不同':(A,B)=>{B.state.G.flags.b=1},
  '紀錄多一行':(A,B)=>{B.state.LOG.push(['多的',''])},
  '節點不同':(A,B)=>{B.node='P3'}};
 for(const [k,f] of Object.entries(cases)){const [A,B]=base();f(A,B);assert.equal(D.htNorm(A,B,PAIRS,ACT).一致,false,k+' 應該擋下')}
});

test('綁定：舊成品不是那一份、那一對文字不在兩份成品的文字白名單裡，工具直接拒絕；沒有規則的組不受影響',()=>{
 const p=D.HT_PAIRS.at(-1),dir=fs.mkdtempSync(path.join(os.tmpdir(),'zc-hta-'));const f=path.join(dir,'x.html');fs.writeFileSync(f,'<script>const ZC_VER={"v": "0.87.2"};</script>');
 assert.throws(()=>D.htAct(p,PAIRS,f),/舊的一邊必須是 v0\.87\.2 的成品（SHA-256/);
 assert.equal(D.htAct(D.HT_PAIRS[0],PAIRS,f),null);assert.equal(D.htAct(null,PAIRS,f),null);
 const fake={...p,動作欄:{...p.動作欄,舊成品SHA256:sha(f)}};
 assert.deepEqual(D.htAct(fake,PAIRS,f),ACT);
 assert.throws(()=>D.htAct(fake,PAIRS.slice(1),f),/不在兩份成品的文字白名單裡/);
 assert.throws(()=>D.htAct(fake,[{...ACT,新:'丟東西引開他們'}],f),/不在兩份成品的文字白名單裡/);
 assert.throws(()=>D.htAct(fake,[{...ACT,路徑:'N.P4.c[2].l'}],f),/不在兩份成品的文字白名單裡/);
 fs.rmSync(dir,{recursive:true,force:true});
});

// ---- 用真的成品跑：v0.87.2 對 v0.87.3（第 1 組在停車場 P4 選了 P4.3） ----
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.87.2/index.html','v0.87.3/index.html']);
if(!ARC.ok){test('「動作欄」規則用真的成品跑',{skip:ARC.reason},()=>{});return}
const OLD=ARC.files['v0.87.2/index.html'],NEW=ARC.files['v0.87.3/index.html'];
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-hta2-'));
const put=(n,s)=>{const p=path.join(tmp,n);fs.writeFileSync(p,s);return p};
const rep=(h,a,b)=>{assert.equal(h.split(a).length,2,'要換的字串必須剛好出現一次：'+a.slice(0,30));return h.replace(a,b)};

test('正向與反向：第 1 組只差 P4.3 那一對（畫面選項 1 步＋動作欄與選擇紀錄）；別的選項文字、別的新字、存檔多抄一份都擋下',async()=>{
 assert.equal(sha(OLD),D.HT_PAIRS.at(-1).動作欄.舊成品SHA256);
 const ok=await D.hotelTextDiff({oldHtml:OLD,newHtml:NEW,only:[1]});
 assert.deepEqual(ok.沒有解釋的差異,[],'沒竄改時要通過');assert.deepEqual(ok.文字白名單,['N.P4.c[3].l','N.C4.c[0].sign.t']);assert.deepEqual(ok.動作欄白名單,ACT);
 const g=ok.組[0],use=s=>JSON.stringify(s.套用);
 assert.ok(g.差異步驟.every(s=>s.一致));assert.equal(g.步數[0],g.步數[1]);
 const scr=g.差異步驟.filter(s=>use(s)==='{"文字":[],"選項文字":["N.P4.c[3].l"]}'),act=g.差異步驟.filter(s=>use(s)==='{"文字":[],"選項文字":[],"動作欄與選擇紀錄":["N.P4.c[3].l"]}');
 assert.equal(scr.length,1,'畫面上出現 P4.3 的那一步');assert.equal(scr.length+act.length,g.差異步驟.length,'只有這兩種解釋');assert.equal(act[0].步,scr[0].步+1,'下一步就是選了它');
 assert.equal(act.at(-1).步,g.步數[0]-1,'選擇紀錄留在劇情紀錄裡，一路到這一局結束');
 const newHtml=fs.readFileSync(NEW,'utf8');
 const bads={
  // 第 1 組在 P1 也選了「靠著柱子慢慢走」：它在文字白名單裡（地下層的選項文字），但「動作欄」規則只認 P4.3，動作欄對不上
  '機器人選到的另一個地下層選項也改字':rep(newHtml,"l:'靠著柱子慢慢走'","l:'靠著柱子慢慢地走'"),
  'P4.3 的新字不是核准的那一句':rep(newHtml,"l:'丟東西引開它們'","l:'丟東西引開他們'"),
  'P4.3 沒有改（那一對文字不存在）':rep(newHtml,"l:'丟東西引開它們'","l:'丟東西引開牠們'"),
  '圖鑑又把選項文字抄進存檔':rep(newHtml,"ch:chId(c),from:g.node","ch:chId(c),label:c.l,from:g.node"),
  '順便改了 P4.3 的結果數值':rep(newHtml,"l:'丟東西引開它們',req:['cola','water','bottle','coin'],reqAny:1,s:'需要可以丟的東西'","l:'丟東西引開它們',req:['cola','water','bottle','coin'],reqAny:1,s:'需要能丟的東西'")};
 for(const [name,h] of Object.entries(bads)){const p=put('bad-'+Object.keys(bads).indexOf(name)+'.html',h);
  let blocked=false;
  try{const r=await D.hotelTextDiff({oldHtml:OLD,newHtml:p,only:[1]});blocked=r.沒有解釋的差異.length>0}catch(e){blocked=/hoteltext/.test(e.message)}
  assert.ok(blocked,'竄改「'+name+'」卻沒有擋下')}
 // 舊的一邊換成別份成品（版本號一樣、內容不同）：綁 SHA-256，直接拒絕
 const old2=put('old2.html',fs.readFileSync(OLD,'utf8')+'\n');
 await assert.rejects(()=>D.hotelTextDiff({oldHtml:old2,newHtml:NEW,only:[1]}),/舊的一邊必須是 v0\.87\.2 的成品/);
 fs.rmSync(tmp,{recursive:true,force:true});
});
