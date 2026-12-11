#!/usr/bin/env node
// v0.87.0～v0.87.1 旅館文字改寫 PR 3：地下＋捷徑（主人 2026-12-09 定案、2026-12-11 開工時再決定；docs/proposals/PROPOSAL_HOTEL_TEXT.md 第二、三、六、九節與 PR 3 的決定；倉庫 HANDOFF T-021、T-023）的內容快照差異分類。
// 用法：node docs/qa/hotel-text-pr3/snapshot-diff.cjs <改動前的快照.json> <改動後的快照.json>
// 寫法照 docs/qa/hotel-text-pr2/snapshot-diff.cjs（PR 2）。每一個差異都必須落在下面兩類，清單外有任何差異就失敗（exit 1）：
//   1. 文字：地下、電梯井、消防梯、頂樓節點（L 為 G、C、D、R）與三樓 AT3 的 t、l 欄位。字串改字串；getter 改 getter 時，拿掉所有字串與模板字面值之後的程式必須一字不差（只改了字）。
//   2. 逐項列出的結構改動（主人核准）：
//      GD1、GD3、GD4、PD1、PD2、PD3、P1k、C2、C2x、D1、R1、R4、RD1、RD2、CD1～CD5、DD1～DD5 各加一個選項（接在最後面，代號接在該卡最後一個號碼後面）；
//      AT3.1 的旗標從 roofno 改成 roofno＋roofwater（頂樓敲門 R1.2、R4.3 認得遞過水的人）；
//      T-023：一樓 ED5.3 從「需要手電筒」（req＋小字）改成藍色選項（blu）。
//   結局（END）、其他資料表、其他節點一律不能有差異。
const fs=require('node:fs');
const [A,B]=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f,'utf8')).表);
const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const bad=[],used={文字:0,getter只改字:0,結構:new Set()};
// 拿掉字串（'…'、"…"）與模板字面值（`…`，${} 裡的程式保留）之後的程式
function code(src){let o='',i=0;const st=[];
 while(i<src.length){const c=src[i],top=st[st.length-1];
  if(top==="'"||top==='"'){if(c==='\\'){i+=2;continue}if(c===top)st.pop();i++;continue}
  if(top==='`'){if(c==='\\'){i+=2;continue}if(c==='`'){st.pop();o+='`';i++;continue}if(c==='$'&&src[i+1]==='{'){st.push('${');o+='${';i+=2;continue}i++;continue}
  if(top==='${'&&c==='}'){st.pop();o+='}';i++;continue}
  if(c==="'"||c==='"'){st.push(c);o+=c+c;i++;continue}
  if(c==='`'){st.push('`');o+='`';i++;continue}
  if(c==='{'&&top==='${'){st.push('{')}else if(c==='}'&&top==='{')st.pop();
  o+=c;i++}
 return o}
const isGet=v=>v&&typeof v==='object'&&typeof v.get==='string';
// 逐項列出的結構改動
const STRUCT={
 'N.AT3.c[AT3.1].ok.r.flag':['roofno',['roofno','roofwater']],
 'N.ED5.c[ED5.3].req':['flashlight',undefined],
 'N.ED5.c[ED5.3].s':['需要手電筒',undefined],
 'N.ED5.c[ED5.3].blu':[undefined,{item:'flashlight'}],
};
const ADDED={GD1:'GD1.2',GD3:'GD3.2',GD4:'GD4.3',PD1:'PD1.2',PD2:'PD2.2',PD3:'PD3.3',P1k:'P1k.2',C2:'C2.2',C2x:'C2x.2',D1:'D1.2',R1:'R1.2',R4:'R4.3',RD1:'RD1.2',RD2:'RD2.3',CD1:'CD1.2',CD2:'CD2.2',CD3:'CD3.2',CD4:'CD4.2',CD5:'CD5.2',DD1:'DD1.2',DD2:'DD2.2',DD3:'DD3.2',DD4:'DD4.2',DD5:'DD5.2'};
// 字串改成 getter（主人 2026-12-10 核准，v0.86.1）：H1 本文照三樓 AW4 的旗標 chute 多一句推車（L14）。值＝getter 原始碼裡一定要有的字
const TO_GETTER=new Map();
const GETTER_CODE={};
const LAYERS=new Set(['G','C','D','R']);
// 範圍外、但這次有核准改動的節點：AT3（文字與 AT3.1 的旗標）、ED5（只有 ED5.3 的 req／s／blu）
const EXTRA_TEXT=new Set(['AT3']),EXTRA_STRUCT=new Set(['AT3','ED5']);
function leaf(p,a,b,node){
 // getter 算出來的值（.t.值.<狀態>）照 t 欄位看
 const k=(p.match(/\.([tl])\.值\.[^.]+$/)||[])[1]||p.split('.').pop();
 if(STRUCT[p]){if(eq(a,STRUCT[p][0])&&eq(b,STRUCT[p][1])){used.結構.add(p);return}bad.push(p+' 不是核准的值');return}
 if(TO_GETTER.has(p)){if(typeof a==='string'&&isGet(b)&&b.get.includes(TO_GETTER.get(p))){used.結構.add(p);return}bad.push(p+' 應該是字串改成 getter');return}
 const textField=['t','l'].includes(k)&&!!(A.N[node]&&(LAYERS.has(A.N[node].L)||EXTRA_TEXT.has(node)));
 if(textField&&typeof a==='string'&&typeof b==='string'){used.文字++;return}
 if(GETTER_CODE[p]&&isGet(a)&&isGet(b)){if(a.get.includes(GETTER_CODE[p][0])&&b.get.includes(GETTER_CODE[p][1])&&code(a.get.replace(GETTER_CODE[p][0],''))===code(b.get.replace(GETTER_CODE[p][1],''))){used.結構.add(p+'（getter 程式）');return}bad.push(p+' getter 改的不只是核准的那一句');return}
 if(textField&&isGet(a)&&isGet(b)){if(code(a.get)===code(b.get)){used.getter只改字++;return}bad.push(p+' getter 除了文字還改了程式');return}
 bad.push(p+' 不在清單裡（'+JSON.stringify(a)?.slice(0,40)+' → '+JSON.stringify(b)?.slice(0,40)+'）')}
function walk(a,b,p,node){
 if(eq(a,b))return;
 // getter 本身沒變、只有算出來的值（值）不同：往下比對值
 if(isGet(a)&&isGet(b)&&a.get===b.get&&('值' in a||'值' in b)){const ra={...a},rb={...b};delete ra.值;delete rb.值;if(!eq(ra,rb)){bad.push(p+' getter 其他欄位不同');return}return walk(a.值,b.值,p+'.值',node)}
 if(isGet(a)||isGet(b)||typeof a!=='object'||typeof b!=='object'||a===null||b===null)return leaf(p,a,b,node);
 if(Array.isArray(a)&&Array.isArray(b)&&a.every(x=>x&&x.id)&&b.every(x=>x&&x.id)){
  // 選項照代號對齊
  const ai=a.map(x=>x.id),bi=b.map(x=>x.id),add=ADDED[node];
  const exp=add?[...ai,add]:ai;
  if(!eq(bi,exp)){bad.push(p+' 選項代號或順序不同：'+ai.join(',')+' → '+bi.join(','));return}
  if(add){const nb=b.find(x=>x.id===add);if(!nb||!nb.l||!nb.t)bad.push(add+' 新選項沒有文字或時間種類');else used.結構.add(p+'['+add+'] 新增')}
  for(const x of a)walk(x,b.find(y=>y.id===x.id),p+'['+x.id+']',node);return}
 if(Array.isArray(a)!==Array.isArray(b)){bad.push(p+' 型別不同');return}
 for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],Array.isArray(a)?p+'['+k+']':p+'.'+k,node)}
for(const t of Object.keys(A))if(t!=='N'&&t!=='END'&&!eq(A[t],B[t]))bad.push('資料表 '+t+' 有差異');
if(!eq(Object.keys(A.N),Object.keys(B.N)))bad.push('N 的節點清單或順序不同');
if(!eq(Object.keys(A.END),Object.keys(B.END)))bad.push('END 的清單或順序不同');
for(const k of Object.keys(A.END))if(!eq(A.END[k],B.END[k]))bad.push('END.'+k+' 有差異');
for(const k of Object.keys(A.N)){if(!eq(A.N[k],B.N[k])&&!LAYERS.has(A.N[k].L)&&!EXTRA_STRUCT.has(k))bad.push('N.'+k+' 不在這次的範圍卻有差異');else walk(A.N[k],B.N[k],'N.'+k,k)}
for(const p of Object.keys(GETTER_CODE))if(!used.結構.has(p+'（getter 程式）'))bad.push(p+' 列在清單上卻沒有改');
for(const p of [...Object.keys(STRUCT),...TO_GETTER.keys()])if(!used.結構.has(p))bad.push(p+' 列在清單上卻沒有改');
for(const [n,id] of Object.entries(ADDED))if(![...used.結構].some(x=>x.includes('['+id+'] 新增')))bad.push(id+' 沒有新增');
console.log(`文字 ${used.文字} 處、getter 只改字 ${used.getter只改字} 處、結構改動 ${used.結構.size} 處：\n  `+[...used.結構].join('\n  '));
if(bad.length){console.error('清單外的差異：\n  '+bad.join('\n  '));process.exit(1)}
console.log('清單外的差異：沒有');
