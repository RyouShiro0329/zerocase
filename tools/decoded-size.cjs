// 素材解碼後大小（v0.82.0，主人 2026-12-07 定案 T-014 素材記憶體預算）。
// 圖片：從檔頭讀寬高，解碼後＝寬×高×4 位元組（RGBA），不需要瀏覽器。
// 音效：要真的解碼才知道（取樣數×聲道數×4），由 tools/measure-decoded.cjs 用 Chromium 以 48 kHz 實測，存在 tools/assets-decoded.json；
//       這裡只讀那份紀錄，並用 hash 確認紀錄對的是目前這個檔案。
const fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
const RECORD=path.join(__dirname,'assets-decoded.json');
const SAMPLE_RATE=48000;// Android Chrome 的 AudioContext 通常是 48 kHz；比 44.1 kHz 大，取大的估比較保守

function imageSize(buf,url=''){
  if(buf.slice(0,4).toString('latin1')==='RIFF'&&buf.slice(8,12).toString('latin1')==='WEBP'){
    const kind=buf.slice(12,16).toString('latin1');
    if(kind==='VP8 '){if(buf[23]!==0x9d||buf[24]!==0x01||buf[25]!==0x2a)throw Error('WebP 檔頭不對：'+url);return {w:buf.readUInt16LE(26)&0x3fff,h:buf.readUInt16LE(28)&0x3fff}}
    if(kind==='VP8L'){if(buf[20]!==0x2f)throw Error('WebP 檔頭不對：'+url);const b=buf.slice(21,25);return {w:1+(b[0]|((b[1]&0x3f)<<8)),h:1+((b[1]>>6)|(b[2]<<2)|((b[3]&0x0f)<<10))}}
    if(kind==='VP8X')return {w:1+buf.readUIntLE(24,3),h:1+buf.readUIntLE(27,3)};
    throw Error('不認得的 WebP 格式：'+url);
  }
  if(buf.slice(1,4).toString('latin1')==='PNG')return {w:buf.readUInt32BE(16),h:buf.readUInt32BE(20)};
  throw Error('不認得的圖片格式：'+url);
}
function readRecord(){try{return JSON.parse(fs.readFileSync(RECORD,'utf8'))}catch(e){return {schema:1,sampleRate:SAMPLE_RATE,audio:{}}}}
// row：assets-manifest 的一列（url、type、hash）。回傳解碼後位元組；media（串流配樂）、字型不算，回傳 null
function decodedOf(row,record=readRecord()){
  if(row.type==='image'){const {w,h}=imageSize(fs.readFileSync(path.join(ROOT,row.url)),row.url);return w*h*4}
  if(row.type==='audio'){const r=record.audio[row.url];if(!r||r.hash!==row.hash)throw Error('音效解碼大小沒有紀錄或已過期：'+row.url+'（請執行 node tools/measure-decoded.cjs）');return r.decoded}
  return null;
}
module.exports={imageSize,decodedOf,readRecord,RECORD,SAMPLE_RATE};
