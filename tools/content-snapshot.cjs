#!/usr/bin/env node
// 最終內容快照＋跨檔案修改棘輪（Claude 2026-12-01，技術債整理第 1 步；只讀遊戲，不改遊戲）
// 用法：
//   node tools/content-snapshot.cjs                    檢查：最終內容和基準一字不差、跨檔案修改沒有增加
//   node tools/content-snapshot.cjs --update-snapshot  內容是刻意改的：重寫內容基準（PR 要寫原因）
//   node tools/content-snapshot.cjs --update-layers    跨檔案修改變少了（或只是換檔名）：重寫棘輪基準；數量變多會拒絕
//   node tools/content-snapshot.cjs --layers [檔名]     列出目前的跨檔案修改（可只看某個檔案改了誰）
//   node tools/content-snapshot.cjs --same-file [檔名]  列出同一個檔案內「定義完再改」的補丁（含行號、合法的 getter 補丁）
//   node tools/content-snapshot.cjs --update-same-file  同檔案補丁變少了（或只是換檔名）：重寫基準；數量變多會拒絕
// 基準檔：tests/baselines/content/snapshot.json、tests/baselines/content/patch-layers.json、tests/baselines/content/same-file-patches.json
// 每個節點的完整樣子與出處：node tools/show-node.cjs <代號>
const fs=require('node:fs'),path=require('node:path');
const S=require('../tests/helpers/content-snapshot.cjs');
const L=require('../tests/helpers/content-vm.cjs');
const SF=require('../tests/helpers/same-file-patches.cjs');

const args=process.argv.slice(2);
const readJson=p=>fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):null;

function layersJson(rep){
 return {說明:'跨檔案修改清單（棘輪）：數量只能減少、不能增加。由 tools/content-snapshot.cjs --update-layers 產生，請勿手改。一筆＝某個檔案改了別的檔案定義的一項資料（同一個檔案改同一項只算一筆）。',
  總數:rep.總數,依表:rep.依表,依檔案:rep.依檔案,清單:rep.清單};
}

// 回傳 {ok, msgs}
function checkLayers(){
 const base=readJson(L.LAYERS_BASELINE);
 const rep=L.layerReport();
 const msgs=[];
 if(!base)return {ok:false,msgs:['找不到棘輪基準 '+path.relative(process.cwd(),L.LAYERS_BASELINE)],rep};
 const old=new Set(base.清單);
 const added=rep.清單.filter(x=>!old.has(x));
 const now=new Set(rep.清單);
 const gone=base.清單.filter(x=>!now.has(x));
 if(added.length)msgs.push(`新增了 ${added.length} 處跨檔案修改（不允許）：\n  `+added.slice(0,30).join('\n  ')+(added.length>30?`\n  …還有 ${added.length-30} 處`:'')+
  '\n  → 請改在原本定義它的檔案裡；如果只是搬檔或改檔名、總數沒有變多，跑 node tools/content-snapshot.cjs --update-layers。');
 if(rep.總數>base.總數)msgs.push(`跨檔案修改從 ${base.總數} 增加到 ${rep.總數}（只能減少）`);
 if(!added.length&&gone.length)msgs.push(`跨檔案修改少了 ${gone.length} 處（${base.總數} → ${rep.總數}），請跑 node tools/content-snapshot.cjs --update-layers 把棘輪往下鎖`);
 return {ok:!msgs.length,msgs,rep,base};
}

// 同一個檔案內「定義完再改」的補丁（棘輪，做法同跨檔案）。回傳 {ok, msgs, rep, base}
function compareSameFile(base,rep){
 const msgs=[];
 if(!base)return ['找不到同檔案補丁基準 '+path.relative(process.cwd(),SF.BASELINE)];
 const old=new Set(base.清單);
 const added=rep.清單.filter(x=>!old.has(x));
 const now=new Set(rep.清單);
 const gone=base.清單.filter(x=>!now.has(x));
 if(added.length)msgs.push(`同一個檔案內新增了 ${added.length} 處「定義完再改」（不允許）：\n  `+added.slice(0,30).map(x=>x+(rep.位置&&rep.位置[x]?'（'+rep.位置[x].join('、')+'）':'')).join('\n  ')+(added.length>30?`\n  …還有 ${added.length-30} 處`:'')+
  '\n  → 請直接寫進原本的定義；執行時才決定的內容用 getter（hGet）。如果只是搬檔或改檔名、總數沒有變多，跑 node tools/content-snapshot.cjs --update-same-file。');
 if(rep.總數>base.總數)msgs.push(`同檔案補丁從 ${base.總數} 增加到 ${rep.總數}（只能減少）`);
 if(!added.length&&gone.length)msgs.push(`同檔案補丁少了 ${gone.length} 處（${base.總數} → ${rep.總數}），請跑 node tools/content-snapshot.cjs --update-same-file 把棘輪往下鎖`);
 return msgs;
}
function checkSameFile(opts={}){
 const base=readJson(SF.BASELINE);
 const rep=SF.report(opts);
 const msgs=compareSameFile(base,rep);
 const diff=SF.sameAsNormal(rep.m,opts);
 if(diff.length)msgs.push('量測環境載入的最終內容和一般載入不同（量測方法本身出錯）：'+diff.join('、'));
 return {ok:!msgs.length,msgs,rep,base};
}

function checkSnapshot(){
 const base=readJson(S.BASELINE);
 if(!base)return {ok:false,msgs:['找不到內容基準 '+path.relative(process.cwd(),S.BASELINE)]};
 const cur=S.snapshot();
 if(S.text(cur)===S.text(base))return {ok:true,msgs:[]};
 const d=S.diff(base,cur,20);
 return {ok:false,msgs:['最終內容和基準不同（前 '+d.length+' 處）：\n'+d.map(x=>`  ${x.路徑}\n    基準：${x.基準}\n    現在：${x.現在}`).join('\n')+
  '\n  → 如果是整理補丁，內容不該變，請找出原因；如果是刻意改內容，跑 node tools/content-snapshot.cjs --update-snapshot 並在 PR 寫原因。']};
}

if(require.main===module){
 try{
  if(args.includes('--update-snapshot')){
   fs.mkdirSync(path.dirname(S.BASELINE),{recursive:true});
   fs.writeFileSync(S.BASELINE,S.text(S.snapshot()));
   console.log('已更新內容基準：'+path.relative(process.cwd(),S.BASELINE));
  }else if(args.includes('--update-layers')){
   const base=readJson(L.LAYERS_BASELINE);
   const rep=L.layerReport();
   if(base&&rep.總數>base.總數){console.error(`拒絕更新：跨檔案修改從 ${base.總數} 增加到 ${rep.總數}（只能減少）`);process.exit(1)}
   fs.mkdirSync(path.dirname(L.LAYERS_BASELINE),{recursive:true});
   fs.writeFileSync(L.LAYERS_BASELINE,JSON.stringify(layersJson(rep),null,1)+'\n');
   console.log(`已更新棘輪基準：跨檔案修改 ${base?base.總數+' → ':''}${rep.總數}`);
  }else if(args.includes('--update-same-file')){
   const base=readJson(SF.BASELINE);
   const rep=SF.report();
   if(base&&rep.總數>base.總數){console.error(`拒絕更新：同檔案補丁從 ${base.總數} 增加到 ${rep.總數}（只能減少）`);process.exit(1)}
   const diff=SF.sameAsNormal(rep.m);
   if(diff.length){console.error('拒絕更新：量測環境載入的最終內容和一般載入不同：'+diff.join('、'));process.exit(1)}
   fs.mkdirSync(path.dirname(SF.BASELINE),{recursive:true});
   fs.writeFileSync(SF.BASELINE,JSON.stringify(SF.baselineJson(rep),null,1)+'\n');
   console.log(`已更新同檔案補丁基準：${base?base.總數+' → ':''}${rep.總數}`);
  }else if(args.includes('--same-file')){
   const f=args[args.indexOf('--same-file')+1];
   const rep=SF.report();
   const list=f?rep.清單.filter(x=>x.endsWith('← '+f)):rep.清單;
   console.log(list.map(x=>x+'（'+(rep.位置[x]||['?']).join('、')+'）').join('\n'));
   console.log(`\n共 ${list.length} 處（全部 ${rep.總數}）`);
   console.log('依表：'+JSON.stringify(rep.依表));
   console.log('依檔案：'+JSON.stringify(rep.依檔案));
   console.log('合法的 getter 補丁（不計數）：'+(rep.getter補丁.length?'\n  '+rep.getter補丁.join('\n  '):'沒有'));
  }else if(args.includes('--layers')){
   const f=args[args.indexOf('--layers')+1];
   const rep=L.layerReport();
   const list=f?rep.清單.filter(x=>x.includes('← '+f)):rep.清單;
   console.log(list.join('\n'));
   console.log(`\n共 ${list.length} 處（全部 ${rep.總數}）`);
   console.log('依表：'+JSON.stringify(rep.依表));
   console.log('依檔案：'+JSON.stringify(rep.依檔案));
  }else{
   const a=checkSnapshot(),b=checkLayers(),c=checkSameFile();
   for(const m of [...a.msgs,...b.msgs,...c.msgs])console.error(m);
   if(a.ok&&b.ok&&c.ok)console.log(`最終內容和基準一致；跨檔案修改 ${b.rep.總數} 處、同檔案補丁 ${c.rep.總數} 處，都沒有增加`);
   process.exit(a.ok&&b.ok&&c.ok?0:1);
  }
 }catch(e){console.error('工具出錯：'+(e&&e.stack||e));process.exit(2)}
}
module.exports={checkSnapshot,checkLayers,layersJson,checkSameFile,compareSameFile};
