#!/usr/bin/env node
// v0.85.0 旅館文字改寫 PR 1：三樓（主人 2026-12-09 定案，Claude 專案 zerocase/PROPOSAL_HOTEL_TEXT.md；倉庫 HANDOFF T-021）的內容快照差異分類。
// 用法：node docs/qa/hotel-text-3f/snapshot-diff.cjs <改動前的快照.json> <改動後的快照.json>
// 每一個差異都必須落在下面兩類，清單外有任何差異就失敗（exit 1）：
//   1. 文字：三樓節點（L 為 A）與 END_main 的 t、l 欄位。字串改字串；getter 改 getter 時，拿掉所有字串與模板字面值之後的程式必須一字不差（只改了字）。
//   2. 逐項列出的結構改動（主人核准）：A3.2、A4c.0 的檢定能力，A4c.0 的選項小字，A3c.0 加 hide:'mkey'，A3c 本文與 A3c.4 結果改成 getter（已有房卡時套子是空的），
//      AD4、AD7 各加一個選項（AD4.2、AD7.2，接在最後面）。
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
 'N.A3.c[A3.2].k':['INT','PER'],
 'N.A4c.c[A4c.0].k':['INT','STR'],
 'N.A4c.c[A4c.0].s':['智力檢定','力量檢定'],
 'N.A3c.c[A3c.0].hide':[undefined,'mkey'],
};
const ADDED={AD4:'AD4.2',AD7:'AD7.2'};
const TO_GETTER=new Set(['N.A3c.t','N.A3c.c[A3c.4].ok.t']);
// getter 程式本身改了（逐項核准）：A4f 本文「你走到 310 門口的時候，310 的門後面」重複（第三節 A4f），改成用 replace 換掉開頭那句
const GETTER_CODE={'N.A4f.t':['`你走到 310 門口的時候，${p1}`',"t0.replace('310 的'+p1,'你走到 310 門口的時候，'+p1)"]};
function leaf(p,a,b,node){
 // getter 算出來的值（.t.值.<狀態>）照 t 欄位看
 const k=(p.match(/\.([tl])\.值\.[^.]+$/)||[])[1]||p.split('.').pop();
 if(STRUCT[p]){if(eq(a,STRUCT[p][0])&&eq(b,STRUCT[p][1])){used.結構.add(p);return}bad.push(p+' 不是核准的值');return}
 if(TO_GETTER.has(p)){if(typeof a==='string'&&isGet(b)&&b.get.includes('套')){used.結構.add(p);return}bad.push(p+' 應該是字串改成 getter');return}
 const textField=['t','l'].includes(k)&&(node==='END_main'||(A.N[node]&&A.N[node].L==='A'));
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
for(const k of Object.keys(A.END))if(!eq(A.END[k],B.END[k])){if(k!=='END_main')bad.push('END.'+k+' 有差異');else walk(A.END[k],B.END[k],'END.'+k,k)}
for(const k of Object.keys(A.N)){if(!eq(A.N[k],B.N[k])&&A.N[k].L!=='A')bad.push('N.'+k+' 不是三樓節點卻有差異');else walk(A.N[k],B.N[k],'N.'+k,k)}
for(const p of Object.keys(GETTER_CODE))if(!used.結構.has(p+'（getter 程式）'))bad.push(p+' 列在清單上卻沒有改');
for(const p of [...Object.keys(STRUCT),...TO_GETTER])if(!used.結構.has(p))bad.push(p+' 列在清單上卻沒有改');
for(const [n,id] of Object.entries(ADDED))if(![...used.結構].some(x=>x.includes('['+id+'] 新增')))bad.push(id+' 沒有新增');
console.log(`文字 ${used.文字} 處、getter 只改字 ${used.getter只改字} 處、結構改動 ${used.結構.size} 處：\n  `+[...used.結構].join('\n  '));
if(bad.length){console.error('清單外的差異：\n  '+bad.join('\n  '));process.exit(1)}
console.log('清單外的差異：沒有');
