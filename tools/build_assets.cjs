// 由實際資料表及既有動態路徑掃描產生；更新 assets-manifest.json、sw.js，再由 tools/build.cjs 建置 index.html。
// 不取遊戲 RNG、不改測試。--check 唯讀核對素材索引、sw.js 與 index.html 是否同步。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const {buildHtml,checkBuild,writeBuild}=require('./build.cjs');
const {scan}=require('../tests/helpers/assets.cjs');
const {decodedOf,readRecord}=require('./decoded-size.cjs');

function computeAssets(){
  const scanned=scan(root);
  if(!scanned.ok)throw Error(JSON.stringify({missing:scanned.missing,unknown:scanned.unknownKeys}));
  const record=readRecord();
  return scanned.files.filter(p=>/\.(webp|png|jpe?g|svg|mp3|ogg|wav|woff2?)$/.test(p)).sort().map(url=>{
    const data=fs.readFileSync(path.join(root,url));
    const type=/sfx\/bgm/.test(url)?'media':url.startsWith('sfx/')?'audio':url.startsWith('fonts/')?'font':'image';
    return {
      id:url,url,type,
      // 封面圖案由HTML顯示，不加入開局必需解碼清單，以免擠掉48MiB預算內的戰鬥圖片。場景背景（img/bg_）只在走進該場景時載入，也不進開局清單。
      priority:type==='font'||/cat_/.test(url)?0:type==='image'?(url==='img/opening-zero-mark.png'||url.startsWith('img/item/')||/^img\/bg_/.test(url)?2:(url.startsWith('img/')||/fx\/(slash|blunt)-/.test(url)?1:2)):type==='audio'?(/radio|gen|pump|waterpipe/.test(url)?3:2):2,
      required:type==='font',
      hash:crypto.createHash('sha256').update(data).digest('hex'),
      size:data.length
    };
  }).map(row=>{
    // v0.82.0（T-014）：解碼後大小（圖片讀檔頭、音效讀 tools/assets-decoded.json 的實測紀錄），載入器用來算預算與分常駐短音效
    const decoded=decodedOf(row,record);return decoded==null?row:{...row,decoded};
  });
}

if(process.argv.includes('--check')){
  checkBuild(root);
  const rows=computeAssets();
  const manifest=JSON.stringify({schema:1,cache:'zc-assets-content-v1',assets:rows},null,2)+'\n';
  const swOk=fs.readFileSync(path.join(root,'sw.js'),'utf8').includes('const ZC_SW_FILES='+JSON.stringify(rows)+';');
  const mfOk=fs.readFileSync(path.join(root,'assets-manifest.json'),'utf8')===manifest;
  const htmlOk=fs.readFileSync(path.join(root,'index.html')).equals(buildHtml(root).bytes);
  if(!swOk||!mfOk||!htmlOk)throw Error('素材索引或 index.html 過期（請執行 node tools/build_assets.cjs）');
  console.log(`${rows.length} 個素材，${rows.reduce((a,x)=>a+x.size,0)} bytes；已核對動態路徑、內容雜湊與 src/ 建置一致`);
}else{
  // 先由目前 src/ 建出暫存 index.html 供動態掃描器擷取最新引用，再寫入最新素材雜湊並正式建置。
  writeBuild(root);
  const rows=computeAssets();
  const manifest=JSON.stringify({schema:1,cache:'zc-assets-content-v1',assets:rows},null,2)+'\n';
  const swPath=path.join(root,'sw.js');
  const sw=fs.readFileSync(swPath,'utf8').replace(/^const ZC_SW_FILES=.*; \/\/ tools\/build_assets\.cjs 產生$/m,'const ZC_SW_FILES='+JSON.stringify(rows)+'; // tools/build_assets.cjs 產生');
  fs.writeFileSync(swPath,sw);
  fs.writeFileSync(path.join(root,'assets-manifest.json'),manifest);
  writeBuild(root);
  console.log(`${rows.length} 個素材，${rows.reduce((a,x)=>a+x.size,0)} bytes；已核對動態路徑及內容雜湊`);
}
