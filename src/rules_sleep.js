/* ================= 規則：睡覺統一轉換（技術債整理第 3a 步從 story4_infra_lab.js 原封不動搬過來；主人 2026-12-01 定案歸 3c） =================
   做什麼：載入時把所有地點的「睡覺」選項（t:'sleep'）改成一律睡 8 小時（fat:4，拿掉 night，標籤「睡到天亮」「過夜」改成「睡一覺」），
   睡前文字包一層 slpText（天亮那句只在清晨醒來時出現，其他時間換成照時間寫的句子），並在後面多插一個「小睡一下」（t:'nap'，4 小時）。
   所以：讀到哪個節點的睡覺選項，實際玩到的標籤、文字、多出來的小睡，都要看這裡。
   這個檔案必須排在所有有睡覺選項的地點檔之後（src/manifest.json），在旅館三樓以後的檔案之前。
   第 3c 步會優先改成在各地點直接寫好睡覺與小睡選項，不再事後轉換。
   下面這一行是工具產生的清單（照 N 的順序；tests/rules-sleep.test.cjs 會核對和實際一致，改了睡覺選項就跑 node tools/rule-targets.cjs --write 更新）：
   會改到：H2 K2 M2t Z2 Z4 Y0 L1 S2 T0 */
/* v0.42.0 睡覺（主人 2026-11-20）：一律睡 8 小時、小睡 4 小時，白天晚上都能睡，不睏不能睡；
   原本的睡前文字保留，「天亮了」那句只在清晨醒來時出現，其他時間換成照時間寫的句子；最後的轟炸警報會把人叫醒 */
let SLPING=0,SLPWAKE=0,SLP0=null,SLPM=null;
const wakeLine=()=>SLPWAKE?'你猛然驚醒，心臟跳得很快。':{dawn:'醒來的時候，天剛亮。',day:'醒來的時候，外面已經是大白天了。',dusk:'醒來的時候，天色已經開始暗了。',night:'醒來的時候，外面一片漆黑，還是半夜。'}[periodOf(hourN())];
function slpText(full){if(!SLPWAKE&&periodOf(hourN())==='dawn')return full;const ps=String(full||'').split('\n\n');return [...(SLP0==='night'||SLP0==='dusk'?ps.slice(0,-1):ps.slice(0,1)),wakeLine()].filter(Boolean).join('\n\n')}
for(const nd of Object.values(N)){const cs=nd&&nd.c;if(!Array.isArray(cs))continue;let napped=0;
  for(let i=cs.length-1;i>=0;i--){const c=cs[i];if(c.t!=='sleep')continue;
    delete c.night;c.fat=4;c.l=c.l.replace('睡到天亮','睡一覺').replace(/過夜$/,'睡一覺');
    const d=Object.getOwnPropertyDescriptor(c.ok,'t'),raw=d&&d.get?d.get:()=>d&&d.value;
    Object.defineProperty(c.ok,'t',{get(){return slpText(raw.call(this))},configurable:true,enumerable:true});
    if(!napped){napped=1;cs.splice(i+1,0,{l:'小睡一下',t:'nap',fat:2,stay:1,hide:c.hide,need:c.need,ok:{get t(){return `你靠著牆坐下，想說只閉一下眼睛。外面的聲音一直沒停。\n\n${wakeLine()}`},r:{nap:1}},id:'H2.5'})}}}
