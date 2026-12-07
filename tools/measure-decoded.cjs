#!/usr/bin/env node
// 用 Chromium 實際解碼每個音效（48 kHz），把解碼後大小寫進 tools/assets-decoded.json（v0.82.0，T-014 素材記憶體預算）。
// 解碼後大小＝AudioBuffer.length×numberOfChannels×4。新增或換掉音檔後要跑一次，再跑 node tools/build_assets.cjs。
// 用法：
//   NODE_PATH=$(npm root -g) node tools/measure-decoded.cjs           量測並寫入
//   NODE_PATH=$(npm root -g) node tools/measure-decoded.cjs --check   只量測、和紀錄比對（不一致就失敗），qa/asset-loading/browser.cjs AL-17 也會跑同一段
//   CHROME=/path/to/chrome 可以指定瀏覽器（預設用 playwright 內建的 Chromium）
const fs=require('node:fs'),path=require('node:path');
const {RECORD,SAMPLE_RATE,readRecord}=require('./decoded-size.cjs');
const ROOT=path.resolve(__dirname,'..');

async function measure(rows,{chromium}=require('playwright')){
  const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
  try{const page=await browser.newPage();await page.goto('about:blank');const out={};
    for(const row of rows){const b64=fs.readFileSync(path.join(ROOT,row.url)).toString('base64');
      out[row.url]=await page.evaluate(async([b64,rate])=>{const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const ctx=new OfflineAudioContext(1,1,rate);const b=await ctx.decodeAudioData(bin.buffer);return {decoded:b.length*b.numberOfChannels*4,frames:b.length,channels:b.numberOfChannels}},[b64,SAMPLE_RATE]);
      out[row.url].hash=row.hash}
    return out}finally{await browser.close()}
}
async function main(){
  const rows=JSON.parse(fs.readFileSync(path.join(ROOT,'assets-manifest.json'),'utf8')).assets.filter(a=>a.type==='audio');
  const got=await measure(rows),old=readRecord();
  if(process.argv.includes('--check')){
    // 不同版本的 Chromium 解 mp3 頭尾可能差幾個取樣，容許 1%（預算測試另外留 25% 空間）
    const bad=rows.filter(r=>{const a=got[r.url],b=old.audio[r.url];return !b||b.hash!==r.hash||Math.abs(b.decoded-a.decoded)>b.decoded*.01});
    if(bad.length){console.error('解碼大小和紀錄不一致：\n'+bad.map(r=>`  ${r.url} 實測 ${got[r.url].decoded}／紀錄 ${old.audio[r.url]?.decoded??'沒有'}`).join('\n'));process.exit(1)}
    console.log(`${rows.length} 個音效的解碼大小和紀錄一致（${SAMPLE_RATE} Hz）`);return}
  const audio={};for(const r of rows.sort((a,b)=>a.url.localeCompare(b.url))){const x=got[r.url];audio[r.url]={hash:r.hash,decoded:x.decoded,frames:x.frames,channels:x.channels}}
  fs.writeFileSync(RECORD,JSON.stringify({schema:1,sampleRate:SAMPLE_RATE,note:'tools/measure-decoded.cjs 用 Chromium 實測；解碼後位元組＝frames×channels×4',audio},null,1)+'\n');
  console.log(`已寫入 ${rows.length} 個音效：${path.relative(ROOT,RECORD)}`);
}
if(require.main===module)main().catch(e=>{console.error(e);process.exit(1)});
module.exports={measure};
