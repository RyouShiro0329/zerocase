// T-024（主人 2026-12-11 定案，三個決定都選 A）：圖鑑只記選項代號（ch），顯示時才查文字；舊存檔讀檔時轉換一次。
// 這份測試涵蓋：
//   1. 新格式：未探索的出口只存 {visited,ch,from}，存檔裡沒有選項文字；地圖顯示的字和選項現在的文字相同，改了選項文字地圖跟著變、存檔不變
//   2. 舊存檔轉換（主人指定三種＋補充）：找得到對應選項、找不到（只清文字）、同一路口兩個選項去同一處；另加「只有一個候選但文字改過」「轉換只做一次」「不會被擋成壞檔」
//   3. 連線（net.js）：房主送給隊友的一般同步、中途加入、斷線重連、接任房主後送出的整包，圖鑑都是新格式；房主讀舊的多人存檔後送出去的也是新格式
// 連線的部分是在 Node 裡開兩台遊戲機器、把房主送出的封包原樣餵給隊友端（走真正的 send／onEv／pump／setG）；沒有經過真的 Firebase（正式多人連線：未測試）。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
const {load}=require('./helpers/game-vm.cjs'); // 連線測試用這一台：遊戲的 E()（房主送封包）是原本的，沒有被換掉
const BUILD="[{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}]";
function setup(mk=game){const g=mk();g.run(`newRun(${BUILD},{diff:'normal'},'solo');G.node='A1';G.lv='A';G.ev=null;G.flags={v_A1:1};LOG=[]`);return g}
const at=(g,node,flags={})=>g.run(`G.node='${node}';G.lv=N['${node}'].L;G.ev=null;Object.assign(G.flags,${JSON.stringify({['v_'+node]:1,...flags})});syncCodex()`);
const places=g=>JSON.parse(g.run('JSON.stringify(G.codex.places)'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

test('新格式：未探索的出口只記選項代號與來自哪個路口，存檔裡沒有選項文字',()=>{
 const g=setup();at(g,'H4');
 const P=places(g);
 assert.deepEqual(P.I1,{visited:false,ch:'H4.0',from:'H4'});
 assert.deepEqual(P.G1,{visited:false,ch:'H4.1',from:'H4'});
 assert.equal(g.run('G.codex.v'),4);
 const save=g.run('JSON.stringify(G)');
 assert.ok(!save.includes('往大廳')&&!save.includes('往停車場'),'存檔裡不該有選項文字');
 assert.ok(!/"label"/.test(g.run('JSON.stringify(G.codex)')),'圖鑑裡不該再有 label 欄位');
 // 每一條路線表的選項都找得到（顯示時查得到文字）
 const miss=JSON.parse(g.run(`JSON.stringify(Object.entries(CODEX_ROUTES).flatMap(([f,ids])=>ids.filter(id=>!codexChoice(f,id)).map(id=>f+':'+id)))`));
 assert.deepEqual(miss,[],'路線表列的選項在那個路口找不到');
});

test('顯示：地圖上未探索出口的字＝那個選項現在的文字；走過之後改顯示地點名稱',()=>{
 const g=setup();at(g,'H4');
 let h=g.run('mapTree()');
 assert.match(h,/<span>往大廳<\/span><small>未探索<\/small>/);assert.match(h,/<span>往停車場<\/span><small>未探索<\/small>/);
 // 選項文字改了（測試機器裡直接改，模擬以後的改字）：地圖跟著變，存檔一個字都不變
 const before=g.run('JSON.stringify(G)');
 g.run("codexChoice('H4','H4.0').l='往大廳那頭走'");
 h=g.run('mapTree()');assert.match(h,/<span>往大廳那頭走<\/span><small>未探索<\/small>/);
 assert.equal(g.run('JSON.stringify(G)'),before);
 // 走過之後：顯示地點名稱、標已探索或目前位置
 at(g,'I1');h=g.run('mapTree()');
 assert.deepEqual(places(g).I1,{visited:true});
 assert.ok(h.includes(`<span>${g.run('N.I1.n')}</span><small>目前位置</small>`));
 // 選項被刪掉（查不到）：退回地點名稱，不會當掉
 g.run("G.codex.places.G1={visited:false,ch:'H4.99',from:'H4'}");
 h=g.run('mapTree()');assert.ok(h.includes(`<span>${g.run('N.G1.n')}</span><small>未探索</small>`));
 assert.equal(g.run("codexLabel({visited:false,ch:'X.0',from:'沒有這個節點'})"),'');assert.equal(g.run('codexLabel({visited:true})'),'');
});

test('同一路口兩個選項去同一處：記下當時看得到的那一個，顯示它的文字',()=>{
 const a=setup();a.run("G.players[0].gear.push(newGear('crowbar'))");at(a,'W0');
 assert.deepEqual(places(a).W1,{visited:false,ch:'W0.0',from:'W0'});assert.match(a.run('mapTree()'),/<span>用工具撬開鐵門<\/span>/);
 const b=setup();at(b,'W0',{wopen:1});
 assert.deepEqual(places(b).W1,{visited:false,ch:'W0.3',from:'W0'});assert.match(b.run('mapTree()'),/<span>從撬開的鐵門進去<\/span>/);
});

// ---- 舊存檔轉換 ----
// 舊格式（v0.87.1 以前）：G.codex.v=3，未探索的出口寫 {visited:false,label:'選項文字',from:'路口'}
const oldSave=(g,pl)=>g.run(`G.codex={v:3,rev:5,notes:{},tasks:{},places:${JSON.stringify(pl)}};G=migrateG(JSON.parse(JSON.stringify(G)))`);

test('舊存檔轉換（一）找得到對應選項：文字換成代號，地圖顯示不變',()=>{
 const g=setup();g.run("G.node='H4';G.lv='H'");
 oldSave(g,{A1:{visited:true},H4:{visited:true},I1:{visited:false,label:'往大廳',from:'H4'},G1:{visited:false,label:'往停車場',from:'H4'}});
 const P=places(g);
 assert.deepEqual(P.I1,{visited:false,from:'H4',ch:'H4.0'});assert.deepEqual(P.G1,{visited:false,from:'H4',ch:'H4.1'});
 assert.deepEqual(P.A1,{visited:true});assert.equal(g.run('G.codex.v'),4);assert.equal(g.run('G.codex.rev'),5,'轉換不算新紀錄（不會跳未讀）');
 assert.ok(!/"label"/.test(g.run('JSON.stringify(G.codex)')));
 const h=g.run('mapTree()');assert.match(h,/<span>往大廳<\/span><small>未探索<\/small>/);assert.match(h,/<span>往停車場<\/span><small>未探索<\/small>/);
 assert.equal(g.run('saveGone(G)'),false,'轉換過的舊存檔不會被當成壞檔擋下');
});

test('舊存檔轉換（二）找不到對應選項：只清掉文字，地圖改顯示地點名稱，不會當掉',()=>{
 const g=setup();g.run("G.node='H4';G.lv='H'");
 oldSave(g,{H4:{visited:true},
  Z0:{visited:false,label:'一條已經不存在的路',from:'H4'},      // 這個路口沒有去 Z0 的路線
  J1:{visited:false,label:'從某個被刪掉的路口過來',from:'XX9'},  // 路口本身不存在
  K1:{visited:false,label:'沒有記來自哪裡'}});                   // 沒有 from
 const P=places(g);
 assert.deepEqual(P.Z0,{visited:false,from:'H4'});assert.deepEqual(P.J1,{visited:false,from:'XX9'});assert.deepEqual(P.K1,{visited:false});
 let h;assert.doesNotThrow(()=>{h=g.run('mapTree()')});
 for(const id of ['Z0','J1','K1'])assert.ok(h.includes(`<span>${g.run(`N.${id}.n`)}</span><small>未探索</small>`),id+' 應該顯示地點名稱');
 assert.ok(!h.includes('已經不存在的路')&&!h.includes('被刪掉的路口'));
 assert.equal(g.run('saveGone(G)'),false);
 // 之後真的走到那個路口、看到出口，照新格式補上（已經有紀錄的不覆蓋）
 at(g,'H4');assert.deepEqual(places(g).I1,{visited:false,ch:'H4.0',from:'H4'});assert.deepEqual(places(g).Z0,{visited:false,from:'H4'});
});

test('舊存檔轉換（三）同一路口兩個選項去同一處：照舊文字挑對的那一個；文字對不上就只清文字',()=>{
 const g=setup();g.run("G.node='W0';G.lv='W'");
 oldSave(g,{W0:{visited:true},W1:{visited:false,label:'從撬開的鐵門進去',from:'W0'}});
 assert.deepEqual(places(g).W1,{visited:false,from:'W0',ch:'W0.3'});assert.match(g.run('mapTree()'),/<span>從撬開的鐵門進去<\/span>/);
 oldSave(g,{W0:{visited:true},W1:{visited:false,label:'用工具撬開鐵門',from:'W0'}});
 assert.deepEqual(places(g).W1,{visited:false,from:'W0',ch:'W0.0'});assert.match(g.run('mapTree()'),/<span>用工具撬開鐵門<\/span>/);
 // 兩個候選、舊文字和哪一個都不一樣（之後改過字）：分不出來，只清文字
 oldSave(g,{W0:{visited:true},W1:{visited:false,label:'一句兩邊都對不上的舊文字',from:'W0'}});
 assert.deepEqual(places(g).W1,{visited:false,from:'W0'});assert.ok(g.run('mapTree()').includes(`<span>${g.run('N.W1.n')}</span><small>未探索</small>`));
 // 三個候選（槍店 N0→N1）也一樣照文字挑
 g.run("G.node='N0';G.lv='N'");oldSave(g,{N0:{visited:true},N1:{visited:false,label:'從撞開的地方鑽進去',from:'N0'}});
 assert.deepEqual(places(g).N1,{visited:false,from:'N0',ch:'N0.3'});
 // 兩個候選文字一模一樣（街區「到北口檢查站」廣播前後各一個）：挑第一個，顯示的字相同
 g.run("G.node='Z0';G.lv='Z'");oldSave(g,{Z0:{visited:true},Z3:{visited:false,label:'到北口檢查站',from:'Z0'}});
 assert.equal(places(g).Z3.ch,'Z0.8');assert.match(g.run('mapTree()'),/<span>到北口檢查站<\/span>/);
});

test('舊存檔轉換（補充）：只有一個候選時文字改過也對得上；轉換只做一次；新格式的存檔不動',()=>{
 const g=setup();g.run("G.node='P4';G.lv='G'");
 // P4 去 J1 的路線表選項只有 P4.3：舊存檔抄的是改字以前的文字，照樣換成 P4.3，顯示選項現在的文字
 oldSave(g,{P4:{visited:true},J1:{visited:false,label:'某一版以前的舊文字',from:'P4'}});
 assert.deepEqual(places(g).J1,{visited:false,from:'P4',ch:'P4.3'});
 assert.ok(g.run('mapTree()').includes(`<span>${g.run("codexChoice('P4','P4.3').l")}</span><small>未探索</small>`));
 // 已經是第 4 版：就算有人塞了 label 也不再處理（轉換只在 3→4 做一次）
 const before=g.run('JSON.stringify(G.codex)');g.run('G=migrateG(JSON.parse(JSON.stringify(G)))');assert.equal(g.run('JSON.stringify(G.codex)'),before);
 // 更舊的版本（v1、v2）一路轉到第 4 版
 g.run("G.codex={v:1,rev:0,notes:{},tasks:{},places:{P4:{visited:true},J1:{visited:false,label:'丟東西引開牠們',from:'P4'}}};G=migrateG(JSON.parse(JSON.stringify(G)))");
 assert.equal(g.run('G.codex.v'),4);assert.deepEqual(places(g).J1,{visited:false,from:'P4',ch:'P4.3'});
});

// ---- 連線：房主與隊友之間的圖鑑同步 ----
// 房主端：ROLE='host'，NET.r.emit 把封包存起來；隊友端：另一台遊戲機器，ROLE='client'，把封包原樣丟進 onEv（真的走分段重組、pump、setG）。
function host(){const g=setup(load);g.run("globalThis.__sent=[];ROLE='host';NET.started=1;NET.code='T024';NET.r={emit:(e,d)=>{__sent.push(JSON.parse(JSON.stringify(d)));return Promise.resolve()}};draw=()=>{};");return g}
function client(pid='p2'){const g=load();g.run(`G=null;ROLE='client';MYPID='${pid}';NET.code='T024';NET.hostPeer='H';NET.buf={};NET.r={emit:()=>Promise.resolve()};draw=()=>{};showGame=()=>{};renderLog=()=>{};syncAmbience=()=>{};creditShards=()=>{};sendAv=()=>{}`);return g}
const take=h=>{const out=JSON.parse(h.run('JSON.stringify(__sent)'));h.run('__sent.length=0');return out};
const kinds=pk=>{const by={};for(const d of pk)(by[d.m]=by[d.m]||[])[d.i]=d.s;return Object.values(by).map(p=>JSON.parse(p.join('')))};
async function feed(c,pk){c.run(`for(const d of ${JSON.stringify(pk)})onEv({peer:'H',data:d})`);await sleep(30)}
const noLabel=(c,why)=>{const s=c.run('JSON.stringify(G.codex)');assert.ok(!/"label"/.test(s),why+'：隊友收到的圖鑑不該有 label');assert.equal(c.run('G.codex.v'),4,why)};

test('連線：一般同步（st）送出去的圖鑑是新格式，隊友端地圖顯示和房主相同',async()=>{
 const h=host(),c=client();at(h,'H4');
 h.run("E('st',snap())");const pk=take(h);assert.deepEqual(kinds(pk).map(o=>o.t),['st']);
 assert.ok(!JSON.stringify(pk).includes('往大廳'),'封包裡不該有選項文字');
 await feed(c,pk);
 assert.deepEqual(JSON.parse(c.run('JSON.stringify(G.codex.places)')),places(h));noLabel(c,'一般同步');
 assert.deepEqual(JSON.parse(c.run('JSON.stringify(G.codex.places.I1)')),{visited:false,ch:'H4.0',from:'H4'});
 assert.equal(c.run('mapTree()'),h.run('mapTree()'),'兩邊地圖顯示要一樣');assert.match(c.run('mapTree()'),/<span>往大廳<\/span><small>未探索<\/small>/);
 // 隊友端不會自己改圖鑑（只有房主寫）
 const before=c.run('JSON.stringify(G.codex)');c.run('push()');assert.equal(c.run('JSON.stringify(G.codex)'),before);
});

test('連線：中途加入的人拿到的整包（full）是新格式',async()=>{
 const h=host();at(h,'H4');take(h);
 // 有新的人連進房間：房主 600 毫秒後送整包
 h.run("onPeers({peers:[{peer:'X',presence:{pid:'p3',ready:0}}],joined:[{peer:'X'}],left:[]})");
 await sleep(750);const pk=take(h),ks=kinds(pk);
 const full=ks.find(o=>o.t==='full');assert.ok(full,'應該送出整包，實際送出：'+ks.map(o=>o.t).join('、'));
 assert.deepEqual(full.d.G.codex.places.I1,{visited:false,ch:'H4.0',from:'H4'});assert.ok(!JSON.stringify(full.d.G.codex).includes('label'));
 const c=client('p3');assert.equal(c.run('G'),null);
 await feed(c,pk);
 assert.equal(c.run('G.node'),'H4');noLabel(c,'中途加入');
 assert.deepEqual(JSON.parse(c.run('JSON.stringify(G.codex.places)')),places(h));
 assert.match(c.run('mapTree()'),/<span>往停車場<\/span><small>未探索<\/small>/);
});

test('連線：斷線重連（隊友要求重送、暫離後回來）拿到的整包是新格式',async()=>{
 const h=host();h.run(`G.players.push(makePlayer({kind:'custom',pid:'p2',name:'乙',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}},1))`);at(h,'H4');take(h);
 const me="{peer:'C',presence:{pid:'p2',ready:1,acts:[]}}";
 // 隊友斷線：房主把他標成暫離，送整包
 h.run("onPeers({peers:[],joined:[],left:[{peer:'C'}]})");assert.equal(h.run("G.players.find(p=>p.pid==='p2').away"),1);
 await sleep(450);take(h);
 // 隊伍在他離線時又走到別的路口，多記了一條未探索的出口
 at(h,'P4');h.run("G.players[0].items.cola=1;syncCodex()");assert.deepEqual(places(h).J1,{visited:false,ch:'P4.3',from:'P4'});take(h);
 // 隊友連回來：解除暫離，送整包
 h.run(`onPeers({peers:[${me}],joined:[{peer:'C'}],left:[]})`);assert.equal(h.run("G.players.find(p=>p.pid==='p2').away"),0);
 await sleep(750);let pk=take(h);assert.ok(kinds(pk).some(o=>o.t==='full'));
 const c=client('p2');await feed(c,pk);
 noLabel(c,'重連');assert.deepEqual(JSON.parse(c.run('JSON.stringify(G.codex.places)')),places(h));
 assert.deepEqual(JSON.parse(c.run('JSON.stringify(G.codex.places.J1)')),{visited:false,ch:'P4.3',from:'P4'});
 assert.ok(c.run('mapTree()').includes(`<span>${h.run("codexChoice('P4','P4.3').l")}</span><small>未探索</small>`));
 // 隊友端漏封包、主動要求重送（presence 的 need 加一）
 h.run(`onPeers({peers:[{peer:'C',presence:{pid:'p2',ready:1,acts:[],need:1}}],joined:[],left:[]})`);
 await sleep(300);pk=take(h);const full=kinds(pk).find(o=>o.t==='full');assert.ok(full,'要求重送應該送整包');
 assert.ok(!JSON.stringify(full.d.G.codex).includes('label'));assert.equal(full.d.G.codex.v,4);
});

test('連線：隊友接任房主後送出的整包、房主讀舊的多人存檔後送出的同步，都是新格式',async()=>{
 // 隊友先從房主拿到狀態，房主斷線後接任
 const h=host();h.run(`G.players.push(makePlayer({kind:'custom',pid:'p2',name:'乙',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}},1));G.host='p1'`);at(h,'H4');
 h.run('fullSync()');const c=client('p2');await feed(c,take(h));
 c.run("globalThis.__sent=[];NET.r={emit:(e,d)=>{__sent.push(JSON.parse(JSON.stringify(d)));return Promise.resolve()}};setPres=()=>{};run=()=>{};G.phase='gw'");
 c.run('becomeHost([])');assert.equal(c.run('ROLE'),'host');
 await sleep(450);const full=kinds(take(c)).find(o=>o.t==='full');assert.ok(full,'接任房主後應該送整包');
 assert.deepEqual(full.d.G.codex.places.I1,{visited:false,ch:'H4.0',from:'H4'});assert.ok(!JSON.stringify(full.d.G.codex).includes('label'));
 // 房主讀舊格式的多人存檔（讀檔一定經過 migrateG）再送出去
 const o=host();o.run("G.node='H4';G.lv='H'");
 oldSave(o,{H4:{visited:true},I1:{visited:false,label:'往大廳',from:'H4'},Z0:{visited:false,label:'對不到的舊文字',from:'H4'}});
 o.run("E('st',snap());fullSync()");const ks=kinds(take(o));assert.deepEqual(ks.map(x=>x.t),['st','full']);
 for(const k of ks){const C=k.t==='st'?k.d.codex:k.d.G.codex;assert.equal(C.v,4);assert.ok(!JSON.stringify(C).includes('label'),k.t+' 還帶著舊格式');
  assert.deepEqual(C.places.I1,{visited:false,from:'H4',ch:'H4.0'});assert.deepEqual(C.places.Z0,{visited:false,from:'H4'})}
});
