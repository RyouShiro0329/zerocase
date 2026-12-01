/* ================= 睡覺與小睡的共用寫法（技術債第 3c-1 步起，睡覺、小睡選項都直接寫在各地點的節點裡，這個檔不再事後轉換任何節點） =================
   每個睡覺選項（t:'sleep'）：一律睡 8 小時（fat:4，沒有 night），標籤寫「睡一覺」，睡前文字包一層 slpText（天亮那句只在清晨醒來時出現，其他時間換成照時間寫的句子），
   後面緊接一個「小睡一下」（napC，t:'nap'，4 小時；hide、need 和睡覺選項相同）。城市各地點用 story_city_hub.js 的 sleepC 寫睡覺選項。
   tests/rules-sleep.test.cjs 會檢查所有睡覺選項都照這個寫法。napC 在載入時就會用到，所以這個檔排在所有地點檔之前（src/manifest.json）。 */
/* v0.42.0 睡覺（主人 2026-11-20）：一律睡 8 小時、小睡 4 小時，白天晚上都能睡，不睏不能睡；
   原本的睡前文字保留，「天亮了」那句只在清晨醒來時出現，其他時間換成照時間寫的句子；最後的轟炸警報會把人叫醒 */
let SLPING=0,SLPWAKE=0,SLP0=null,SLPM=null;
const wakeLine=()=>SLPWAKE?'你猛然驚醒，心臟跳得很快。':{dawn:'醒來的時候，天剛亮。',day:'醒來的時候，外面已經是大白天了。',dusk:'醒來的時候，天色已經開始暗了。',night:'醒來的時候，外面一片漆黑，還是半夜。'}[periodOf(hourN())];
function slpText(full){if(!SLPWAKE&&periodOf(hourN())==='dawn')return full;const ps=String(full||'').split('\n\n');return [...(SLP0==='night'||SLP0==='dusk'?ps.slice(0,-1):ps.slice(0,1)),wakeLine()].filter(Boolean).join('\n\n')}
/* 小睡一下：接在睡覺選項後面。hide、need 照抄睡覺選項的（沒有就是 undefined，欄位照樣留著）；keep＝要不要「留在原地」（情境探索的樓層傳 {}）。
   代號一律是 H2.5（原本轉換時就這樣寫，代號不能改；同一個節點只有一個小睡，不會重複）。 */
const napC=(hide,need,keep={stay:1})=>({l:'小睡一下',t:'nap',fat:2,...keep,hide,need,ok:{get t(){return `你靠著牆坐下，想說只閉一下眼睛。外面的聲音一直沒停。\n\n${wakeLine()}`},r:{nap:1}},id:'H2.5'});
