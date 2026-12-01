// 「對照組」用的舊事件子種子（Claude 2026-12-02，技術債第 4 步刪除 PR（二）；主人 2026-12-02 選 A）
// 只給證明用，不進遊戲程式：遊戲的 doChoice 用 reseed(步數, 節點, G.ev, 選項) 產生這一步的亂數。
// v0.75.7 以前 G.ev 是事件排第幾張（數字），現在是事件代號（字串），所以事件裡的亂數會不一樣。
// 這個工具在測試機器裡把 reseed 包一層：G.ev 是代號時換回 v0.75.7 的「第幾張」，其他參數一律不動。
// 用它跑出來的「對照組」如果和 v0.75.7 的紀錄只差在 G.ev／G.evSeen 的寫法（編號→代號），
// 就證明這次除了子種子以外，遊戲行為完全一樣；正式版和對照組的差別只來自子種子。
// 舊順序存在 tests/baselines/replay/archive/v0.75.7/evpool-order.json（從 v0.75.7 的 index.html 直接讀出來的）。
const fs=require('node:fs'),path=require('node:path');
const ORDER=path.resolve(__dirname,'../tests/baselines/replay/archive/v0.75.7/evpool-order.json');
const legacyOrder=(p=ORDER)=>JSON.parse(fs.readFileSync(p,'utf8')).ids;
// 給 deep-sim 的 onReady 用：run 是 simulate 傳進來的執行函式
const installSrc=ids=>`(()=>{const M=new Map(${JSON.stringify(ids)}.map((id,i)=>[id,i]));const R0=reseed;
 reseed=(...a)=>{if(a.length>=4&&typeof a[2]==='string'&&M.has(a[2]))a=[a[0],a[1],M.get(a[2]),...a.slice(3)];return R0(...a)}})()`;
const onReadyFor=ids=>async run=>{await run(installSrc(ids))};
module.exports={ORDER,legacyOrder,installSrc,onReadyFor};
