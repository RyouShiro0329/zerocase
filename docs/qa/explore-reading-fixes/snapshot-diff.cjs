#!/usr/bin/env node
// v0.87.4：探索三項修正第一段（主人 2026-12-11 定案）的內容快照差異分類。
// 用法：node docs/qa/explore-reading-fixes/snapshot-diff.cjs <改動前的快照.json> <改動後的快照.json>
// 這次內容只准下面兩類不同；清單外有任何差異（別的節點、別的欄位、別的資料表）就失敗（exit 1）：
//   1. 310 老夫妻自我介紹：A4f 的四處字串改字串（三段結果文字、一個選項文字）
//   2. 搜屍體、翻人身上的 11 個選項多一個欄位 sfx:'rummage'（結構改動：只多這個欄位，別的不動）
const fs=require('node:fs');
const [A,B]=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f,'utf8')));
const TEXT={
 '門開了。瓊・哈蒙穿好了外套，已經把兩個人的護照和藥袋都裝進手提包。她先生華特拄著一根拐杖，臉色發灰，可是自己站得起來。':'門開了。老太太穿好了外套，已經把兩個人的護照和藥袋都裝進手提包。「我是瓊，」她說，「這是我先生華特。」華特拄著一根拐杖，臉色發灰，可是自己站得起來。',
 '門後面安靜了一下。「好。」瓊說，「你也小心。」毛巾被塞得更緊了。':'門後面安靜了一下。「好。」老太太說，「我叫瓊，我先生叫華特。要是有人來，跟他們說 310 還有兩個人。」她停了一下，「你也小心。」毛巾被塞得更緊了。',
 '先看華特的腿':'先看她先生的腿',
 '門開了。你先蹲下來看華特的腿：':'門開了。「我是瓊，這是我先生華特。」老太太說。你先蹲下來看華特的腿：',
};
const SFX=['A4c.0','A4c.3','AD6.1','AD6.2','B2.0','BD3.1','ED8.1','GD3.0','GD3.2','OF7.0','OB5.2'];
const diffs=[];
(function walk(a,b,p,par){
 if(JSON.stringify(a)===JSON.stringify(b))return;
 if(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],p+(Array.isArray(a)?'['+k+']':'.'+k),b);return}
 diffs.push({路徑:p,舊:a,新:b,上層:par})})(A,B,'',null);
const hitT=new Set(),hitS=new Set(),bad=[];
for(const d of diffs){let ok=false;
 if(typeof d.舊==='string'&&typeof d.新==='string'){/* 字串改字串：整段文字只差清單裡的那一句 */
  for(const [o,n] of Object.entries(TEXT))if(d.舊.includes(o)&&d.舊.split(o).length===2&&d.舊.replace(o,n)===d.新){ok=true;hitT.add(o)}}
 else if(d.舊===undefined&&d.新==='rummage'&&/\.sfx$/.test(d.路徑)&&d.上層&&SFX.includes(d.上層.id)){ok=true;hitS.add(d.上層.id)}
 if(!ok)bad.push(d);
 console.log((ok?'✓ ':'✗ ')+d.路徑+(d.上層&&d.上層.id?'（'+d.上層.id+'）':'')+'：'+JSON.stringify(d.舊)+' → '+JSON.stringify(d.新))}
for(const k of Object.keys(TEXT))if(!hitT.has(k)){bad.push(k);console.log('✗ 清單列的這一處文字沒有改到：'+k)}
for(const k of SFX)if(!hitS.has(k)){bad.push(k);console.log('✗ 清單列的這個選項沒有標 sfx：'+k)}
console.log(`共 ${diffs.length} 處不同（文字 ${hitT.size} 處、sfx 標記 ${hitS.size} 個）；清單外 ${bad.length} 處`);
process.exit(bad.length||diffs.length!==15?1:0);
