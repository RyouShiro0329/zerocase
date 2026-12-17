// 地圖：舊存檔補地點的固定順序（Claude 2026-12-01，主人選 B）
// 沒有地圖紀錄的很舊存檔，codexState 會把去過的地點補進地圖。原本照 N 的載入順序補，分檔後旅館樓層的排列跟著變；
// 現在照 net.js 的 CODEX_AREA_ORDER／CODEX_FLOOR_ORDER（同一層照節點代號）。正常的局仍照「這一局先去過哪裡」排，不受影響。
const test=require('node:test'),assert=require('node:assert');
const {load}=require('./helpers/game-vm.cjs');

const AREAS=['旅館','前街','後巷','便利商店','封鎖線','地鐵站','十字路口','街區','北口檢查站','聖瑪莉醫院','警察局','河景廣場','武器店','消防局','配電站','舊貨運場','陸軍後備中心','火力發電廠','淨水廠','地下研究所'];
const HOTEL=['頂樓','三樓','二樓','一樓','員工區','地下設備層','地下二樓','電梯井','外牆消防梯'];

// 去過所有（非事件、非牌庫）節點的舊存檔：補完後的地點順序、地點與樓層的分組順序
const BACKFILL=`(()=>{const g={flags:{}};for(const id of Object.keys(N))if(!N[id].ev&&!N[id].deck)g.flags['v_'+id]=1;const C=codexState(g);
 const ids=Object.keys(C.places),m=new Map();for(const id of ids){const [a,f]=codexGroup(id);if(!m.has(a))m.set(a,[]);if(!m.get(a).includes(f))m.get(a).push(f)}
 return {ids,groups:[...m]}})()`;
const run=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));

test('舊存檔補地點：地點、旅館樓層照固定清單排',()=>{
 const r=run(load(),BACKFILL);
 assert.deepEqual(r.groups.map(x=>x[0]),AREAS);
 assert.deepEqual(r.groups.find(x=>x[0]==='旅館')[1],HOTEL);
 assert.deepEqual(r.groups.find(x=>x[0]==='聖瑪莉醫院')[1],['一樓・急診','二樓・手術部與加護病房','三樓・一般內科病房','四樓','地下室']);/* 醫院 PR 2（主人 2026-12-12 定案五個樓層）：多了二樓；PR 3（2026-12-17）：多了三樓 */
 assert.deepEqual(r.groups.find(x=>x[0]==='地下研究所')[1],['S1・除汙閘門','S2・研究層','S3・收容層']);
 // 同一層照節點代號，數字照大小（OE2 在 OE10 前面）
 const er=r.ids.filter(id=>/^OE\d+$/.test(id));
 assert.deepEqual(er,[...er].sort((a,b)=>+a.slice(2)-+b.slice(2)));
});

test('舊存檔補地點：和 N 的載入順序無關（把 N 整個倒過來，結果一樣）',()=>{
 const a=run(load(),BACKFILL);
 const g=load();g.run("(()=>{const ks=Object.keys(N).reverse(),v={};for(const k of ks){v[k]=N[k];delete N[k]}for(const k of ks)N[k]=v[k]})()");
 assert.notEqual(run(g,'Object.keys(N)[0]'),run(load(),'Object.keys(N)[0]'),'N 沒有倒過來');
 assert.deepEqual(run(g,BACKFILL).ids,a.ids);
});

test('每個地點、樓層都在固定清單裡（新增地點時要補清單）',()=>{
 const r=run(load(),`(()=>{const miss=[];for(const id of Object.keys(N)){const [a,f]=codexGroup(id);if(!CODEX_AREA_ORDER.includes(a))miss.push(id+'：地點 '+a);else if(CODEX_FLOOR_ORDER[a]&&!CODEX_FLOOR_ORDER[a].includes(f))miss.push(id+'：'+a+' 的樓層 '+f)}
  for(const [a,fs] of Object.entries(CODEX_FLOOR_ORDER))if(!CODEX_AREA_ORDER.includes(a))miss.push('樓層清單的地點 '+a+' 不在地點清單');
  const multi=[...new Set(Object.keys(N).map(id=>codexGroup(id)[0]))].filter(a=>new Set(Object.keys(N).filter(id=>codexGroup(id)[0]===a).map(id=>codexGroup(id)[1])).size>1&&!CODEX_FLOOR_ORDER[a]);
  for(const a of multi)miss.push(a+' 有好幾層，但沒有樓層清單');
  return miss})()`);
 assert.deepEqual(r,[]);
});

test('正常的局不受影響：已經有地圖紀錄時，仍照造訪順序',()=>{
 const g=load();
 const r=run(g,"(()=>{const g={flags:{v_A1:1,v_B1:1,v_J1:1},codex:{v:3,rev:0,notes:{},tasks:{},places:{J1:{visited:true},B1:{visited:true},A1:{visited:true}}}};codexState(g);return Object.keys(g.codex.places)})()");
 assert.deepEqual(r,['J1','B1','A1']);
});
