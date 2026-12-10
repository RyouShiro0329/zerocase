#!/usr/bin/env node
// v0.86.0～v0.86.1 旅館文字改寫 PR 2：二樓＋一樓（主人 2026-12-09 定案、2026-12-10 開工時再決定；docs/proposals/PROPOSAL_HOTEL_TEXT.md 第八、十節；倉庫 HANDOFF T-021）的內容快照差異分類。
// 用法：node docs/qa/hotel-text-pr2/snapshot-diff.cjs <改動前的快照.json> <改動後的快照.json>
// 寫法照 docs/qa/hotel-text-3f/snapshot-diff.cjs（PR 1）。每一個差異都必須落在下面兩類，清單外有任何差異就失敗（exit 1）：
//   1. 文字：二樓、一樓節點（L 為 B、E、I）的 t、l 欄位。字串改字串；getter 改 getter 時，拿掉所有字串與模板字面值之後的程式必須一字不差（只改了字）。
//   2. 逐項列出的結構改動（主人核准）：E2s.2 的檢定能力與選項小字（智力→力量，難度不變），
//      BD6、E1、E2x、E1s、ED3、ED5、ED7、ED8、ED9 各加一個選項（接在最後面，代號接在該卡最後一個號碼後面）。
//      H1 本文從字串改成 getter（v0.86.1，L14 照 AW4 的旗標 chute 多一句）。
//   結局（END）、其他資料表、其他樓層的節點一律不能有差異。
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
 'N.E2s.c[E2s.2].k':['INT','STR'],
 'N.E2s.c[E2s.2].s':['智力檢定','力量檢定'],
};
const ADDED={BD6:'BD6.2',E1:'E1.2',E2x:'E2x.2',E1s:'E1s.2',ED3:'ED3.3',ED5:'ED5.3',ED7:'ED7.3',ED8:'ED8.3',ED9:'ED9.2'};
// 字串改成 getter（主人 2026-12-10 核准，v0.86.1）：H1 本文照三樓 AW4 的旗標 chute 多一句推車（L14）。值＝getter 原始碼裡一定要有的字
const TO_GETTER=new Map([['N.H1.t','flags.chute']]);
const GETTER_CODE={};
const LAYERS=new Set(['B','E','I']);
function leaf(p,a,b,node){
 // getter 算出來的值（.t.值.<狀態>）照 t 欄位看
 const k=(p.match(/\.([tl])\.值\.[^.]+$/)||[])[1]||p.split('.').pop();
 if(STRUCT[p]){if(eq(a,STRUCT[p][0])&&eq(b,STRUCT[p][1])){used.結構.add(p);return}bad.push(p+' 不是核准的值');return}
 if(TO_GETTER.has(p)){if(typeof a==='string'&&isGet(b)&&b.get.includes(TO_GETTER.get(p))){used.結構.add(p);return}bad.push(p+' 應該是字串改成 getter');return}
 const textField=['t','l'].includes(k)&&!!(A.N[node]&&LAYERS.has(A.N[node].L));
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
for(const k of Object.keys(A.N)){if(!eq(A.N[k],B.N[k])&&!LAYERS.has(A.N[k].L))bad.push('N.'+k+' 不是二樓、一樓節點卻有差異');else walk(A.N[k],B.N[k],'N.'+k,k)}
for(const p of Object.keys(GETTER_CODE))if(!used.結構.has(p+'（getter 程式）'))bad.push(p+' 列在清單上卻沒有改');
for(const p of [...Object.keys(STRUCT),...TO_GETTER.keys()])if(!used.結構.has(p))bad.push(p+' 列在清單上卻沒有改');
for(const [n,id] of Object.entries(ADDED))if(![...used.結構].some(x=>x.includes('['+id+'] 新增')))bad.push(id+' 沒有新增');
console.log(`文字 ${used.文字} 處、getter 只改字 ${used.getter只改字} 處、結構改動 ${used.結構.size} 處：\n  `+[...used.結構].join('\n  '));
if(bad.length){console.error('清單外的差異：\n  '+bad.join('\n  '));process.exit(1)}
console.log('清單外的差異：沒有');
