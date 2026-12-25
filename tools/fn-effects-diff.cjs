#!/usr/bin/env node
// 函式效果基準的「差異說明」（Claude 2026-12-02，技術債第 4 步刪除 PR（三）；主人 2026-12-02 選 1B：新局不再寫 G.zv、G.zd、G.zc，
// 允許這次重記函式效果基準，條件同重播的證明鏈：舊基準封存、用工具逐項證明差異只有這幾個欄位，再重記）。
// 做法：用同一份旗標清單（基準裡的，tests/helpers/fn-equivalence.cjs），刪除前／刪除後的 index.html 各執行一次每個節點的 onEnter／tx（24 組固定狀態）。
//   1. 刪除前的結果雜湊必須和舊基準（--base）完全相同（接得上舊基準）；
//   2. 每一組狀態：刪除前的遊戲狀態 G 拿掉 --drop-field 列出的欄位之後，整筆紀錄（G、輸出文字、回傳值、錯誤）必須和刪除後逐字相同；
//      拿掉前那一筆一定真的有這些欄位（記下原本的值）。有任何其他差異就失敗（結束碼 1）。
//   --save-new 路徑：把刪除後的結果寫成函式效果基準的格式（旗標清單沿用舊基準，所以測的狀態完全一樣）。
// 用法：node tools/fn-effects-diff.cjs --old 舊.html --new 新.html --base 舊基準.json --drop-field zv,zd,zc [--out 結果.json] [--save-new 新基準.json]
// --kind window301（只適用 v0.78.0 的 301 窗戶捷徑，主人 2026-12-06 選 A；舊的一邊必須是 v0.77.0、新的一邊必須是 v0.78.1，其他版本拒絕）：
//   只允許 A6.onEnter 不同，而且每一筆不同的紀錄只差在 A6 的規則提示換句——舊版那句（連同它寫的 G.flags.rdn_rwin）／新版那句各自拿掉之後，整筆紀錄必須逐字相同。
//   用法：node tools/fn-effects-diff.cjs --kind window301 --old v0.77.0.html --new v0.78.1.html --base 舊基準.json [--out 結果.json] [--save-new 新基準.json]
// --kind hospital-1f（只適用 v0.88.0 醫院 PR 1，主人 2026-12-15 允許重記；舊的一邊必須是 v0.87.10 那一份成品、新的一邊必須是 v0.88.0，其他版本拒絕）：
//   只允許 3 個舊函式不同：OE13.onEnter（樓梯間進場時決定樓梯路況）、OE13.tx（本文多一句路況）、Orv.onEnter（救護車道進場時算能不能穿過急診）；
//   新函式只准 6 個：OD4.tx、OE14.onEnter、OE14.tx、OEx.tx、Ort.onEnter、Ort.tx（新卡）；其他每個函式的每一組狀態都必須逐字相同。
//   用法：node tools/fn-effects-diff.cjs --kind hospital-1f --old v0.87.10.html --new v0.88.0.html --base 舊基準.json [--out 結果.json] [--save-new 新基準.json]
// --kind hospital-2f（只適用 v0.89.0 醫院 PR 2，主人 2026-12-15 允許重記；舊的一邊必須是 v0.88.0 那一份成品、新的一邊必須是 v0.89.0，其他版本拒絕）：
//   舊函式一個都不准不同；新函式只准二樓新卡的 14 個（H2_ADDED）；其他每個函式的每一組狀態都必須逐字相同。
//   用法：node tools/fn-effects-diff.cjs --kind hospital-2f --old v0.88.0.html --new v0.89.0.html --base 舊基準.json [--out 結果.json] [--save-new 新基準.json]
// --kind hospital-3f（只適用 v0.90.0 醫院 PR 3，主人 2026-12-17 允許重記；舊的一邊必須是 v0.89.0 那一份成品、新的一邊必須是 v0.90.0，其他版本拒絕）：
//   舊函式一個都不准不同；新函式只准三樓新卡的 15 個（H3_ADDED）；其他每個函式的每一組狀態都必須逐字相同。
//   用法：node tools/fn-effects-diff.cjs --kind hospital-3f --old v0.89.0.html --new v0.90.0.html --base 舊基準.json [--out 結果.json] [--save-new 新基準.json]
// --kind hospital-4f（只適用 v0.91.0 醫院 PR 4，主人 2026-12-25 核准重記；舊的一邊必須是 v0.90.0 那一份成品、新的一邊必須是 v0.91.0，其他版本拒絕）：
//   只允許 O2.tx、OF9.tx 不同，而且只差在 tools/hospital-4f-diff.cjs H4_TX 列的那幾句：舊版照句子換掉之後，整筆紀錄必須逐字等於新版；
//   只准少一個舊函式 OF4.tx（併進本文），新函式只准 3 個（OF1.tx、OFx.onEnter、OFx.tx）；其他每個函式的每一組狀態都必須逐字相同。
//   用法：node tools/fn-effects-diff.cjs --kind hospital-4f --old v0.90.0.html --new v0.91.0.html --base 舊基準.json [--out 結果.json] [--save-new 新基準.json]
// --kind hospital-b1（只適用 v0.92.0 醫院 PR 5，主人 2026-12-25 核准重記；舊的一邊必須是 v0.91.0 那一份成品、新的一邊必須是 v0.92.0，其他版本拒絕）：
//   只允許 O3.tx、OB2.tx、OB6.tx、OBa.tx 不同，而且只准差在回傳的文字（ret）：遊戲狀態、輸出、錯誤必須逐字相同；
//   只准少一個舊函式 OB7.tx（併進本文），新函式只准 7 個（tools/hospital-b1-diff.cjs 的 B1_ADDED）；其他每個函式的每一組狀態都必須逐字相同。
//   用法：node tools/fn-effects-diff.cjs --kind hospital-b1 --old v0.91.0.html --new v0.92.0.html --base 舊基準.json [--out 結果.json] [--save-new 新基準.json]
// --kind street-jv（只適用 v0.93.0 街區 PR 1，主人 2026-12-25 核准重記；舊的一邊必須是 v0.92.1 那一份成品、新的一邊必須是 v0.93.0，其他版本拒絕）：
//   舊函式一個都不准不同；新函式只准 V3.tx（tools/street-jv-diff.cjs 的 JV_ADDED）；其他每個函式的每一組狀態都必須逐字相同。
//   用法：node tools/fn-effects-diff.cjs --kind street-jv --old v0.92.1.html --new v0.93.0.html --base 舊基準.json [--out 結果.json] [--save-new 新基準.json]
// --kind street-km（只適用 v0.94.0 街區 PR 2；舊的一邊必須是 v0.93.0 那一份成品、新的一邊必須是 v0.94.0，其他版本拒絕）：
//   只允許 V3.tx 不同，而且只差 tools/street-km-diff.cjs KM_TX 列的那一句：舊版照句子換掉之後，整筆紀錄必須逐字等於新版；
//   新函式只准 J5.tx、K1.tx、M1.tx（KM_ADDED）；其他每個函式的每一組狀態都必須逐字相同。
//   用法：node tools/fn-effects-diff.cjs --kind street-km --old v0.93.0.html --new v0.94.0.html --base 舊基準.json [--out 結果.json] [--save-new 新基準.json]
// --kind street-qu（只適用 v0.95.0 街區 PR 3；舊的一邊必須是 v0.94.0 那一份成品、新的一邊必須是 v0.95.0，其他版本拒絕）：
//   只允許 J5.tx、M1.tx（停電時的句子）、Q1.tx（比較糟時多一段）不同，而且只准差在回傳的文字；新函式只准 K5.tx、M5.tx、U1.tx、U2.tx、U4.tx、U5.tx；
//   其他每個函式的每一組狀態都必須逐字相同。
//   用法：node tools/fn-effects-diff.cjs --kind street-qu --old v0.94.0.html --new v0.95.0.html --base 舊基準.json [--out 結果.json] [--save-new 新基準.json]
const fs=require('node:fs'),path=require('node:path');
const FE=require('../tests/helpers/fn-equivalence.cjs');
const args=process.argv.slice(2),val=k=>{const i=args.indexOf(k);return i<0?undefined:args[i+1]};
const oldHtml=val('--old'),newHtml=val('--new'),baseP=val('--base'),fields=(val('--drop-field')||'').split(',').filter(Boolean),outP=val('--out'),saveNew=val('--save-new');
const kind=val('--kind')||'drop-field';
if(!['drop-field','window301','hospital-1f','hospital-2f','hospital-3f','hospital-4f','hospital-b1','street-jv','street-km','street-qu'].includes(kind)){console.error('--kind 只能是 drop-field、window301、hospital-1f、hospital-2f、hospital-3f、hospital-4f、hospital-b1、street-jv、street-km 或 street-qu');process.exit(2)}
const H2_ADDED=['OS0.tx','OS1.tx','OS3.tx','OS4.tx','OS5.tx','OS6.tx','OSC.onEnter','OSC.tx','OSD6.tx','OSS.onEnter','OSS.tx','OSrt.onEnter','OSrt.tx','OSx.tx'];
const H3_ADDED=['OT0.tx','OT1.tx','OT2.tx','OT5.tx','OTC.onEnter','OTC.tx','OTD1.tx','OTD10.tx','OTD5.tx','OTD8.tx','OTS.onEnter','OTS.tx','OTrt.onEnter','OTrt.tx','OTx.tx'];
const HK={'hospital-1f':{tool:'./hospital-1f-diff.cjs',ch:['OE13.onEnter','OE13.tx','Orv.onEnter'],add:['OD4.tx','OE14.onEnter','OE14.tx','OEx.tx','Ort.onEnter','Ort.tx'],ver:'v0.88.0',old:'v0.87.10',pr:'醫院 PR 1',day:'2026-12-15'},
 'hospital-2f':{tool:'./hospital-2f-diff.cjs',ch:[],add:H2_ADDED,ver:'v0.89.0',old:'v0.88.0',pr:'醫院 PR 2',day:'2026-12-15'},
 'hospital-3f':{tool:'./hospital-3f-diff.cjs',ch:[],add:H3_ADDED,ver:'v0.90.0',old:'v0.89.0',pr:'醫院 PR 3',day:'2026-12-17'},
 'hospital-4f':{tool:'./hospital-4f-diff.cjs',ch:['O2.tx','OF9.tx'],add:['OF1.tx','OFx.onEnter','OFx.tx'],del:['OF4.tx'],ver:'v0.91.0',old:'v0.90.0',pr:'醫院 PR 4',day:'2026-12-25'},
 'hospital-b1':{tool:'./hospital-b1-diff.cjs',ch:['O3.tx','OB2.tx','OB6.tx','OBa.tx'],add:['O3.onEnter','OB1.tx','OB4.tx','OB5.tx','OBa.onEnter','OBl.tx','OBy.tx'],del:['OB7.tx'],txOnly:true,ver:'v0.92.0',old:'v0.91.0',pr:'醫院 PR 5',day:'2026-12-25'},
 'street-jv':{tool:'./street-jv-diff.cjs',ch:[],add:['V3.tx'],ver:'v0.93.0',old:'v0.92.1',pr:'街區 PR 1',day:'2026-12-25'},
 'street-km':{tool:'./street-km-diff.cjs',ch:['V3.tx'],add:['J5.tx','K1.tx','M1.tx'],ver:'v0.94.0',old:'v0.93.0',pr:'街區 PR 2',day:'2026-12-25'},
 'street-qu':{tool:'./street-qu-diff.cjs',ch:['J5.tx','M1.tx','Q1.tx'],add:['K5.tx','M5.tx','U1.tx','U2.tx','U4.tx','U5.tx'],txOnly:true,ver:'v0.95.0',old:'v0.94.0',pr:'街區 PR 3',day:'2026-12-25'}}[kind];
const H1=HK?require(HK.tool):null,H1_CHANGED=HK?HK.ch:[],H1_ADDED=HK?HK.add:[],H1_REMOVED=HK&&HK.del||[],H4_TX=kind==='hospital-4f'?H1.H4_TX:kind==='street-km'?H1.KM_TX:null;/* hospital-4f：允許不同的函式只准換這幾句 */
// 把一筆紀錄裡的句子照表換掉（紀錄是 JSON 字串，句子裡沒有需要跳脫的字）
const swapTx=(key,s)=>(H4_TX[key]||[]).reduce((t,[a,b])=>t.split(a).join(b),s);
// hospital-b1：允許不同的函式只准差在回傳的文字
const noRet=s=>{const o=JSON.parse(s);assertStr(o.ret);delete o.ret;return JSON.stringify(o)},assertStr=v=>{if(typeof v!=='string')throw new Error('回傳的不是文字')};
if(H1){if(fields.length){console.error('--kind '+kind+' 不能和 --drop-field 一起用');process.exit(2)}
 if(!oldHtml||!newHtml||!baseP){console.error('用法：node tools/fn-effects-diff.cjs --kind '+kind+' --old '+HK.old+'.html --new '+HK.ver+'.html --base 舊基準.json [--out 結果.json] [--save-new 新基準.json]');process.exit(2)}
 try{H1.checkVersions(path.resolve(oldHtml),path.resolve(newHtml))}catch(e){console.error(e.message);process.exit(2)}}
const W301=kind==='window301'?require('./replay-diff.cjs'):null,W301_FN=['A6.onEnter'];
if(W301){if(fields.length){console.error('--kind window301 不能和 --drop-field 一起用');process.exit(2)}
 if(!oldHtml||!newHtml||!baseP){console.error('用法：node tools/fn-effects-diff.cjs --kind window301 --old v0.77.0.html --new v0.78.1.html --base 舊基準.json [--out 結果.json] [--save-new 新基準.json]');process.exit(2)}
 try{W301.checkW301Versions(path.resolve(oldHtml),path.resolve(newHtml))}catch(e){console.error(e.message);process.exit(2)}}
else if(!H1&&(!oldHtml||!newHtml||!baseP||!fields.length)){console.error('用法：node tools/fn-effects-diff.cjs --old 舊.html --new 新.html --base 舊基準.json --drop-field zv,zd,zc [--out 結果.json] [--save-new 新基準.json]');process.exit(2)}
const base=JSON.parse(fs.readFileSync(baseP,'utf8')).結果;
const A=FE.raw(path.resolve(oldHtml),base),B=FE.raw(path.resolve(newHtml),base);
const bad=[],rows={};let same=0,diff=0;
for(const key of Object.keys(base.函式)){
 if(!A[key]){bad.push(key+'：刪除前沒有這個函式');continue}
 if(!B[key]&&H1_REMOVED.includes(key)){const oh=A[key].map(FE.sha);if(JSON.stringify(oh)!==JSON.stringify(base.函式[key].結果))bad.push(key+'：刪除前的結果和舊基準不同（接不上舊基準）');rows[key]={刪除前:oh,刪除後:null,刪除:true,差異:[]};continue}
 if(!B[key]){bad.push(key+'：刪除後沒有這個函式');continue}
 const oh=A[key].map(FE.sha),nh=B[key].map(FE.sha);
 if(JSON.stringify(oh)!==JSON.stringify(base.函式[key].結果))bad.push(key+'：刪除前的結果和舊基準不同（接不上舊基準）');
 const st=[];
 for(let i=0;i<A[key].length;i++){
  if(A[key][i]===B[key][i]){same++;continue}
  diff++;
  if(H1){const ok=H1_CHANGED.includes(key)&&(!H4_TX||swapTx(key,A[key][i])===B[key][i])&&(!HK.txOnly||noRet(A[key][i])===noRet(B[key][i]));st.push({組:i+1,允許不同:ok});if(!ok)bad.push(`${key} 第 ${i+1} 組狀態：${HK.ver} 只允許 ${H1_CHANGED.join('、')||'（沒有）'} 不同`);continue}
  if(W301){const o=JSON.parse(A[key][i]),n=JSON.parse(B[key][i]),had={};let ok=W301_FN.includes(key);
   const cut=(r,line,tag)=>{if(!Array.isArray(r.LOG))return 0;const k=r.LOG.length;r.LOG=r.LOG.filter(x=>!(Array.isArray(x)&&x[0]===line&&x[1]==='rule'));const m=k-r.LOG.length;if(m)had[tag]=m;return m};
   const mo=cut(o,W301.W301_RULE_OLD,'舊版規則提示'),mn=cut(n,W301.W301_RULE_NEW,'新版規則提示');
   const fo=o.G&&o.G.flags,fn=n.G&&n.G.flags;
   if(mo&&fo&&fo.rdn_rwin===1&&!(fn&&Object.prototype.hasOwnProperty.call(fn,'rdn_rwin'))){delete fo.rdn_rwin;had['舊版 G.flags.rdn_rwin']=1}
   if(mn&&fn&&fn.rdn_rwin===1&&!(fo&&Object.prototype.hasOwnProperty.call(fo,'rdn_rwin'))){delete fn.rdn_rwin;had['新版 G.flags.rdn_rwin']=1}
   ok=ok&&(mo+mn)>0&&JSON.stringify(o)===JSON.stringify(n);
   st.push({組:i+1,拿掉的欄位:had,一致:ok});
   if(!ok)bad.push(W301_FN.includes(key)?`${key} 第 ${i+1} 組狀態：拿掉 A6 規則提示之後還是不同`:`${key} 第 ${i+1} 組狀態：v0.78.0 只允許 A6.onEnter 不同`);
   continue}
  const o=JSON.parse(A[key][i]),had={};
  for(const f of fields)if(o.G&&Object.prototype.hasOwnProperty.call(o.G,f)){had[f]=o.G[f];delete o.G[f]}
  const ok=Object.keys(had).length>0&&JSON.stringify(o)===B[key][i];
  st.push({組:i+1,拿掉的欄位:had,一致:ok});
  if(!ok)bad.push(`${key} 第 ${i+1} 組狀態：拿掉 ${fields.join('、')} 之後還是不同`);
 }
 rows[key]={刪除前:oh,刪除後:nh,差異:st};
}
for(const key of Object.keys(B))if(!base.函式[key]){if(H1&&H1_ADDED.includes(key)){rows[key]={刪除前:null,刪除後:B[key].map(FE.sha),新增:true,差異:[]};continue}bad.push(key+'：舊基準沒有這個函式')}
if(H1){for(const k of H1_REMOVED)if(!rows[k]||!rows[k].刪除)bad.push(k+'：列為拿掉的函式，新成品卻還有');for(const k of H1_ADDED)if(!rows[k])bad.push(k+'：新成品沒有這個新函式');for(const k of H1_CHANGED)if(!rows[k]||!rows[k].差異.length)bad.push(k+'：列為允許不同，結果卻沒有不同')}
const res=H1?{說明:'tools/fn-effects-diff.cjs --kind '+kind+' 產生（只適用 '+HK.ver+' '+HK.pr+'，主人 '+HK.day+' 允許重記）：同一份旗標清單（舊基準的），'+HK.old+'／'+HK.ver+' 各執行一次每個節點的 onEnter／tx。'+HK.old+' 的結果必須等於舊基準；只允許 '+(H1_CHANGED.join('、')||'（沒有）')+(HK.txOnly?' 不同（只准差在回傳的文字）':' 不同')+'，新函式只准 '+H1_ADDED.join('、')+(H1_REMOVED.length?'，只准少 '+H1_REMOVED.join('、'):'')+'，其他函式每一組狀態逐字相同。',
 種類:kind,適用版本:HK.ver,允許不同的函式:H1_CHANGED,允許新增的函式:H1_ADDED,...(H1_REMOVED.length?{允許拿掉的函式:H1_REMOVED}:{}),...(H4_TX?{允許換的句子:H4_TX}:{}),...(HK.txOnly?{只准差回傳文字:true}:{}),允許拿掉的欄位:[],函式數:Object.keys(base.函式).length,新函式數:H1_ADDED.length,每個函式的狀態數:FE.STATES,相同:same,不同:diff,沒有解釋的差異:bad,函式:rows}:W301?{說明:'tools/fn-effects-diff.cjs --kind window301 產生（只適用 v0.78.0 的 301 窗戶捷徑，主人 2026-12-06 選 A）：同一份旗標清單（舊基準的），v0.77.0／v0.78.1 各執行一次每個節點的 onEnter／tx。v0.77.0 的結果必須等於舊基準；只允許 A6.onEnter 不同，每一筆只接受 A6 規則提示換句（舊版那句連同它寫的 G.flags.rdn_rwin、新版那句），拿掉後整筆紀錄必須逐字相同。',
 種類:'window301',適用版本:'v0.78.0',允許不同的函式:W301_FN,允許拿掉的欄位:[],舊版規則提示:W301.W301_RULE_OLD,新版規則提示:W301.W301_RULE_NEW,函式數:Object.keys(base.函式).length,每個函式的狀態數:FE.STATES,相同:same,不同:diff,沒有解釋的差異:bad,函式:rows}:{說明:'tools/fn-effects-diff.cjs 產生：同一份旗標清單（舊基準的），刪除前／刪除後各執行一次每個節點的 onEnter／tx。刪除前的結果必須等於舊基準；每一組狀態只接受「刪除前的 G 多了 --drop-field 列出的欄位」，拿掉後整筆紀錄必須和刪除後逐字相同。',
 允許拿掉的欄位:fields,函式數:Object.keys(base.函式).length,每個函式的狀態數:FE.STATES,相同:same,不同:diff,沒有解釋的差異:bad,函式:rows};
if(outP){fs.mkdirSync(path.dirname(path.resolve(outP)),{recursive:true});fs.writeFileSync(outP,JSON.stringify(res,null,1)+'\n')}
if(saveNew&&!bad.length){const fx={};for(const [k,r] of Object.entries(rows))if(!r.刪除)fx[k]={結果:r.刪除後};
 fs.writeFileSync(saveNew,JSON.stringify({說明:'函式效果基準：tools/replay-compare.cjs --record 產生，請勿手改。每個節點的 onEnter／tx 在固定狀態下執行後的結果雜湊。'+(H1?'（'+HK.ver+' '+HK.pr+' 由 tools/fn-effects-diff.cjs --kind '+kind+' --save-new 重記，主人 '+HK.day+' 允許，旗標清單沿用舊基準）':W301?'（v0.78.0 301 窗戶捷徑由 tools/fn-effects-diff.cjs --kind window301 --save-new 重記，旗標清單沿用舊基準）':'（技術債第 4 步刪除 PR（三）由 tools/fn-effects-diff.cjs --save-new 重記，旗標清單沿用舊基準）'),結果:{旗標:base.旗標,函式:fx}},null,1)+'\n')}
console.log(`${Object.keys(base.函式).length} 個函式 × ${FE.STATES} 組狀態：相同 ${same}、不同 ${diff}`);
if(bad.length){console.error('沒有解釋的差異：\n  '+bad.slice(0,30).join('\n  '));process.exit(1)}
console.log((H1?'其他差異：沒有（只有 '+(H1_CHANGED.join('、')||'（沒有舊函式）')+' 不同，新函式只有 '+H1_ADDED.join('、')+'）':W301?'其他差異：沒有（只有 A6.onEnter 不同，每一筆拿掉 A6 規則提示之後都逐字相同）':`其他差異：沒有（每一筆不同的紀錄，刪除前的 G 拿掉 ${fields.join('、')} 之後都和刪除後逐字相同）`)+(saveNew?'；已寫出新基準 '+saveNew:''));
