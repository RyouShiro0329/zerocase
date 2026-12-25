# 《零號病例》原始碼模組索引：函式在哪個檔案（`src/`）

修改前先查這張表找到函式、資料、劇情代號在哪個檔案，直接開啟那一個檔案閱讀，**不要把無關模組或根目錄生成品 `index.html` 讀進上下文**。
**這份不寫行號、行數、檔案大小**（2026-12-07 主人定案：寫死的數字一改程式就過時）。要看行號：`node tools/audit_deps.cjs --symbol <名稱>`（函式、常數）、`node tools/show-node.cjs <代號>`（節點、地點）或 `grep -n`；行數、大小用 `wc -l`、`wc -c`。
所有 `src/*.js`（模組清單以 `src/manifest.json` 為準，**每個檔案 ≤ 93 KB**，`tests/module-size.test.cjs` 檢查，且各自語法獨立完整）依 `src/manifest.json` 順序串接至單一 `<script>`，共用全域範圍。
跨模組相依與狀態流見 `docs/ENGINE_DEPS.md`；單一符號或節點修補鏈可用 `node tools/audit_deps.cjs --symbol <名稱>` 或 `--node <節點代號>` 秒查。哪些節點、選項、隨機事件實際走不到，用 `node tools/reach-measure.cjs` 量（技術債第 4 步；結果清單在 Claude 專案 `zerocase/MEASURE_UNUSED.md`）。第 4 步的刪除：PR（一）刪掉的內容逐項列在 `tests/baselines/content/removals/tech-debt-4-1.json`（`node tools/snapshot-classify.cjs <刪除前的快照> --removed 該檔` 驗證除了這些之外沒有其他差異）；重播比對的差異說明用 `node tools/replay-diff.cjs`。

**寫法（`tests/module-map.test.cjs`、`tests/data-schema.test.cjs` 用 `node tools/audit_deps.cjs --check-map` 檢查，對不上就失敗）**：
- 檔案表固定三欄：檔案／用途與主要函式、資料／節點與地點。`src/manifest.json` 的每個檔案都要有一列。
- 第二欄反引號裡的名稱（例如 `ambientSpec`）必須是**那個檔案的頂層宣告**（function、const、let、var、class）；`前綴*`（例如 `wound*`）表示有以它開頭的頂層宣告。物件裡的方法、存檔欄位、資料欄位用文字描述，不加反引號。不用全列，挑主要的。
- 第三欄只放劇情代號：節點、地點、結局（例如 `A1`、`L1`、`END_heli`），或 `表.代號`（例如 `LV.A`、`ROUTE.A`、`XPL.A`），或 `前綴*`（例如 `AD*`），必須是在那個檔案第一次定義的。沒有定義任何節點、地點、結局的檔案（非劇情檔、`story_events.js`）寫「—」。
- 第三欄以外不准寫行號（例如 L 加數字、`檔名:數字`）；遊戲代號 `L0`～`L3`（警察局）寫在第三欄或反引號裡不會被當成行號。

## 零、架構現況

> 原文搬自 `docs/HANDOFF.md`（2026-12-07，commit `67c5995`）。會過時的版本號、SHA-256、檔案大小與數量已改成查詢方法；原文與當時的數字在 `docs/archive/handoff/2026-12.md`。

- **架構與角色體系現況（方案 B+、第二階段工程改善、QA-10 可信度結案與三層角色能力體系第一階段皆已完成）**：
  - 唯一可編輯原始碼正本在 `src/`（`version.json`、`manifest.json`、`head.html` 與 **語法獨立完整的 `.js` 模組（清單以 `src/manifest.json` 為準），全專案單檔皆 ≤ 93 KB（各檔大小用 `wc -c src/*.js` 查）、零重複頂層宣告；城市、設施、中樞、醫院、事件、旅館都已是「一個地點一個檔案」（旅館三樓太大，照 `N` 順序的連續段落切成三個檔：骨架、牌庫、開場事件與情境探索；醫院照層切成急診、四樓、地下室三個連續檔），見 `docs/MODULE_MAP.md` 第三節**），素材雜湊改由建置時從 `assets-manifest.json` 自動注入。
  - 唯一建置指令：`node tools/build.cjs`（檢查一致性：`node tools/build.cjs --check`）；根目錄 `index.html`（版本查 `src/version.json`，SHA-256 用 `node tools/build.cjs --check` 或 `sha256sum index.html` 查）維持隨 PR 提交以直接服務 GitHub Pages 與既有瀏覽器測試。
  - 開發規則統一為 `docs/RULES.md` 與 `docs/MODULE_MAP.md`；相依與測試工具見 `tools/audit_deps.cjs`、`docs/ENGINE_DEPS.md`、`tests/data-schema.test.cjs`、`tests/talent-skill-three-layer.test.cjs` 與 `tests/balance.cjs`（`docs/QA10_RELIABILITY.md`）。

## 一、建置設定與介面外殼

| 檔案 | 用途與主要函式、資料 | 節點與地點 |
|---|---|---|
| `src/version.json` | 唯一版本來源（版本、Build、時間三個欄位），由 `tools/release.py` 更新 | — |
| `src/manifest.json` | HTML 外殼前後綴與 JS 模組串接順序（**地點檔的順序有意義**：見下方第三節的說明） | — |
| `src/head.html` | 標題、字型設定、全遊戲 CSS 樣式與舞台 DOM 骨架（素材雜湊由 `tools/build.cjs` 建置時注入）；v0.77.0 起 `#scbg` 場景背景圖層（在 `#app` 底下）、`.panel` 半透明 | — |

## 二、資料與角色模組

| 檔案 | 用途與主要函式、資料 | 節點與地點 |
|---|---|---|
| `src/items.js` | `ITEMS`（道具、防具）、合成配方 `RECIPES`、商店貨物表 `SHOPS` | — |
| `src/chars.js` | 能力與傷害類型（`STN`、`DT`）、`WEAP`（武器）、技能 `SKILL`、`FOES`（敵人）、第一層通用天賦 `TALENT` 與主動技能 `CSKILL`、第二層職業專屬 `JTAL`／`JSKILL`、初始配裝 `LOADOUT`、七位劇情角色 `PRESETS`／`JOBS`、第三層訪客 `GUESTS`（含兌換碼雜湊）、`MOVES`（敵人招式） | — |
| `src/rules_sleep.js` | **睡覺與小睡的共用寫法**（排在所有地點檔之前）：`SLPING`／`SLPWAKE` 等睡眠狀態、`wakeLine`、`slpText`（睡前文字照醒來的時間改寫）、`napC`（接在睡覺選項後面的「小睡一下」）。第 3c-1 步起不再事後轉換任何節點 | — |

### 三層角色現況

> 原文搬自 `docs/HANDOFF.md`（2026-12-07，commit `67c5995`）。會過時的版本號、SHA-256、檔案大小與數量已改成查詢方法；原文與當時的數字在 `docs/archive/handoff/2026-12.md`。

  - **三層角色能力體系已上線（`v0.72.0`）**：第一層自訂倖存者（通用天賦 `TALENT` × 通用主動技能 `CSKILL`，數量看 `src/chars.js`）、第二層七位具名劇情角色（`PRESETS`：麥琪・雷爾戈、奈勒爾・克勞德；`JOBS` 專屬 `JTAL／JSKILL`：艾琳・貝內特、漢克・霍爾、盧卡・貝里尼、艾德加・貝克、文森特・韋伯）、第三層訪客角色（`GUESTS`：妲爾）。劇情角色立繪（`v0.72.2` 起規格同妲爾）：奈勒爾、麥琪已有（`PRESETS.*.img`，選角頁詳細資料與戰鬥隊員卡片都會顯示，檔名 `img/s_<代號>.webp`、高 560 px 透明 webp）；其餘五位職業角色尚無立繪（`JOBS` 的 `charDetail` 目前有 `!J` 條件不吃 img，做職業立繪時要一併處理）。9,600 局 QA-10 配對與橫向驗證報告收錄於 `docs/BALANCE_THREE_LAYER_V0720.md`。

## 三、劇情與地圖模組（`N` 節點、`EVPOOL` 事件、`XPL` 情境探索）

> **一個地點的完整定義只在一個檔案**（技術債整理第 3a 步：城市、設施、中樞、醫院、事件、地點規則；第 3b 步：旅館。2026-12-01）。旅館三樓太大，照 `N` 順序的連續段落切成三個檔（`story_hotel_3f.js` 骨架、`story_hotel_3f_deck.js` 牌庫、`story_hotel_3f_scenes.js` 開場事件與情境探索；2026-12-02 重切，`N` 的先後和切檔前完全相同）。
> 改節點前先跑 `node tools/show-node.cjs <代號>`，看完整定義與出處；跨檔案修改第 3c-2 步起已歸零（棘輪 0；`node tools/content-snapshot.cjs --layers` 會列出新增的，新增一處測試就失敗）。單向路線的接線（`next`、搜索點 `sr`、搜索點的房間選項、上鎖選項的 `lock`／`lockT`／`door`／`nomemo`）都直接寫在各地點檔的節點裡，和 `ROUTE` 一致由 `tests/route-wiring.test.cjs` 檢查。
> 第 3c-1 步起，劇情的音效與結果標記（`audio`、`audioFlag`、`audioStop`、`hs`、`resist`）直接寫在各地點檔的節點、選項、結果裡（欄位說明在 `engine_a.js` 開頭「劇情音效與結果標記」那段註解）；睡覺、小睡選項也直接寫好（寫法見 `rules_sleep.js`，`tests/rules-sleep.test.cjs` 檢查）。
> **manifest 的順序有意義**：`rules_sleep.js` 在所有地點檔之前（`napC` 載入時就要用）；`story_hotel.js` 是第一個地點檔（宣告 `LV`、`N`、`ROUTE`、`XPL`、`EVPOOL`、`END`）；`story_events.js` 照原本的事件順序（影響抽事件）；同一個地點的節點在 `N` 裡的前後順序不能變（休息點、選擇卡牌庫 `dkList`、地圖紀錄照順序走）。
> 旅館各檔：每個節點寫成一整個定義。原本事後用 `Object.defineProperty` 加上的 getter（原文是 `get(){…}`）用 `hGet(節點,{欄位:{get(){…}}})` 直接寫在定義裡；`$` 開頭的常數是原本就在好幾處共用的同一個物件；節點的 getter、函式要用的常數寫在檔案開頭的區塊裡（只有那個節點用、值不同的，寫在節點自己的小區塊）。

| 檔案 | 用途與主要函式、資料 | 節點與地點 |
|---|---|---|
| `src/story_hotel.js` | **旅館共用**（第一行是 split_index.py 認檔的固定標題）：`CHAPTER`、`XPMRG`（合併選項結果、保留 getter）、資料表宣告（`LV`、`N`、`ROUTE`、`XPL`）、隨機事件表 `EVPOOL` 宣告（空陣列；事件都在 `story_events.js`）、結局表 `END`、`hGet` | 旅館出口結局 `END_main`、`END_roof` |
| `src/story_hotel_3f.js` | **旅館三樓 A（一）骨架**：地點規則、路線（301 → 情境探索記號節點 → 出口；路況）、301、走廊與房間、出口、東側樓梯、製冰機間、轉角的馬可、四層重製的房務推車與 303／307～310、盡頭的窗戶（技術債第 4 步刪掉了選路格 AK1～AK10、旅館通用牌 HG1～HG4、舊事件格 A5／A5x、_hid 選項；三樓卡片不再寫下一格） | `LV.A`、`ROUTE.A`、`A1`、`A3x`、`A3c`、`A6b`、`A4h` |
| `src/story_hotel_3f_deck.js` | **旅館三樓 A（二）牌庫（接在骨架之後）**：AM1 的共用結果常數、三樓牌庫、條件牌、分段新卡（西、中、東）。牌庫照節點的載入順序抽，檔內先後不能動（`tests/order-lock.test.cjs`）；沒有用到情境檔的常數 | `AD*`、`AE*`、`AW*`、`AM*`、`AT*` |
| `src/story_hotel_3f_scenes.js` | **旅館三樓 A（三）開場事件與情境探索（接在牌庫之後）**：`XPFIX`／`XPSEGT`／`XP_WIN`／`XP_WIN2`／`XP_RUN`、301 開場事件、記號節點、未知客房、301 開場房間、情境探索設定（技術債第 4 步刪掉了 v0.62 的走廊 AH 與搜索卡、別名 A1r；v0.84.0 刪掉繼續翻卡 AQ） | `AO*`、`AN`、`AU`、`AUl`、`AUe`、`AUs`、`A1w`、`A1m`、`A1d`、`A1z`、`XPL.A` |
| `src/story_hotel_2f.js` | **旅館二樓 B**：地點規則、路線、走廊、宴會廳、窗邊、保全室、楓葉廳、落地窗、吧台、牌庫、情境探索設定 | `LV.B`、`ROUTE.B`、`B1`、`B4`、`B2x`、`B1w`、`B2p`、`B2m`、`B2w`、`B2b`、`BD*`、`XPL.B` |
| `src/story_hotel_1f.js` | **旅館一樓 E＋接待大廳 I**（舊的廚房 F、洗衣房與員工宿舍 H 的節點都屬於地點 E）：地點規則、路線、一樓、廚房、大廳、行李寄放間、洗衣房與宿舍（H2 的睡覺、小睡選項直接寫好；小睡不留在原地）、員工樓梯底、員工通道、牌庫、情境探索設定（一樓出口是 F4、H4；舊的 E4 在技術債第 4 步刪掉了） | `LV.E`、`LV.F`、`LV.I`、`LV.H`、`ROUTE.E`、`ROUTE.I`、`E1`、`E2s`、`F1`、`F4`、`I1`、`I2`、`E2x`、`H1`、`H2`、`H4`、`E1s`、`E1g`、`E5`、`E7`、`F2y`、`H5`、`ED*`、`XPL.E` |
| `src/story_hotel_b1.js` | **旅館地下 G**（舊的停車場 P 的節點屬於地點 G）：地點規則、路線、設備層、停車場、配電室等情境卡、情境探索設定 | `LV.G`、`LV.P`、`ROUTE.G`、`G1`、`G4`、`P1`、`P4`、`G2g`、`XPL.G` |
| `src/story_hotel_shaft_roof.js` | **旅館捷徑**：地點規則、路線、電梯井、消防梯、頂樓、各自的牌庫、情境探索設定（v0.84.0 刪掉各自的繼續翻卡） | `LV.C`、`LV.D`、`LV.R`、`C1`、`C4`、`D1`、`D4`、`R1`、`R4`、`CD*`、`DD*`、`RD*`、`XPL.C`、`XPL.D`、`XPL.R` |
| `src/story_events.js` | **全部隨機事件**（填進 `story_hotel.js` 宣告的 EVPOOL）：split_index.py 認檔用的「第一章：更多隨機事件」標題（第一章旅館的 36 張事件在技術債第 4 步刪除 PR（二）刪掉，封存在 `docs/archive/hotel-events-ch1.md`）、街區、流浪商人、天數事件（劫匪、影子、滅菌）、賣水、回訪旅館（yh1a～yh4c）、黑市傳聞、街道段專用牌。**順序會影響抽事件，新增一律加在最後**；事件用代號找，看內容用 `node tools/show-node.cjs EVPOOL.<代號>` | — |
| `src/story_street.js` | **街區（一）前街**（2026-12-25 街區 PR 0 照 N 的順序切成三個連續檔，內容不變）：三個檔的說明註解、`CHAPTERS`、前街的地點規則與路線、前街；2026-12-25 街區 PR 1 改成情境探索：牌庫 8 張（報攤與 7 張新卡，照節點順序）、隨機事件 J3 用條件卡放進路線表、情境探索設定 | `J`、`JD*`、`JXN`、`LV.J`、`ROUTE.J`、`XPL.J` |
| `src/story_street_mid.js` | **街區（二）後巷、便利商店**（2026-12-25 街區 PR 0 切出來，`src/manifest.json` 裡接在前街後面）：兩段的地點規則與路線、後巷、便利商店（含傑西的員工休息室）；2026-12-25 街區 PR 2 改成情境探索：後巷牌庫 6 張、便利商店店裡 2 張＋店外 3 張（照節點順序）、比較糟那一邊才有的 KB 與 MB、每局都在的修車行 KG、隨機事件 K3 與 M3 用條件卡放進路線表 | `K`、`KB`、`KG`、`KD*`、`KXN`、`M`、`MB`、`MD*`、`MXN`、`M2t`、`LV.K`、`LV.M`、`ROUTE.K`、`ROUTE.M`、`XPL.K`、`XPL.M` |
| `src/story_street_end.js` | **街區（三）封鎖線、地鐵站、十字路口**（2026-12-25 街區 PR 0 切出來，接在後巷、便利商店後面）：三段的地點規則與路線、封鎖線（含臨時檢疫站）、地鐵站（含腐殖核心）、十字路口（2026-12-25 街區 PR 1 改成情境探索：牌庫 4 張（熱狗餐車與 3 張新卡）、隨機事件 V2 用條件卡放進路線表）；街區 PR 3 把封鎖線、地鐵站也改成情境探索：封鎖線牌庫 7 張、地鐵站大廳 3 張＋月台 3 張（照節點順序）、比較糟那一邊才有的 QB 與 UB、白目點第一節車廂 U2c、隨機事件 Q3 與 U3 用條件卡放進路線表 | `Q`、`QB`、`QD*`、`QXN`、`U`、`UB`、`U2c`、`UD*`、`UXN`、`V`、`VD*`、`VXN`、`LV.Q`、`LV.U`、`LV.V`、`ROUTE.Q`、`ROUTE.U`、`ROUTE.V`、`XPL.Q`、`XPL.U`、`XPL.V` |
| `src/story_city_hub.js` | **街區中樞、北口檢查站、回訪的旅館**：`zTx`、睡覺選項 `sleepC`、旅館階段 `hotelStage`／`hotelTx`／`YD`／`hotelDecision`、各地點入口、檢查站、旅館大廳、決定牌、地下室鐵門、撤離結局 | `Z`、`X`、`Y`、`Z0`、`Y0` |
| `src/story_hospital.js` | **聖瑪莉醫院（一）一樓・急診**（2026-12-12 醫院 PR 0 照 N 的順序切成三個連續檔，內容不變；2026-12-15 PR 1 改成情境探索）：三層的說明註解、急診的地點規則、急診、樓梯間撤出點、負壓隔離室、員工走廊的逃生梯、撤出後回來穿過急診的卡、急診牌庫、急診路線、情境探索設定、樓梯路況 `hStair1` | `O`、`LV.O`、`ROUTE.O`、`O0`、`OE13`、`OXN`、`OEi`、`OEx`、`OE14`、`Ort`、`OD*`、`XPL.O` |
| `src/story_hospital_2f.js` | **聖瑪莉醫院（一之二）二樓・手術部與加護病房**（2026-12-15 醫院 PR 2 新寫，`src/manifest.json` 裡接在急診後面）：二樓的地點規則、電梯廳（三樓以上封樓的鐵柵門）、家屬等候區、術前準備區、手術室走廊、3 號手術室（白目點）、控制台、恢復室、加護病房、管制站、主樓梯間撤出點、加護病房後面的逃生梯、撤出點、撤出後回來穿過急診和二樓的卡、二樓牌庫、二樓路線、情境探索設定、樓梯路況 `hStair2` | `OS`、`LV.OS`、`ROUTE.OS`、`OS0`、`OSi`、`OS7`、`OSS`、`OSC`、`OSx`、`OSrt`、`OSN`、`OSD*`、`XPL.OS` |
| `src/story_hospital_3f.js` | **聖瑪莉醫院（一之三）三樓・一般內科病房**（2026-12-17 醫院 PR 3 新寫，`src/manifest.json` 裡接在二樓後面）：三樓的地點規則、主樓梯平台（四樓的 ARC 鐵柵門）、東側病房走廊、護理站、護理長辦公室、送餐車、315 六人房（白目點）、交誼廳、被吵醒的病人、西側走廊的窗邊（洗窗吊籃）、家屬登記處、西側樓梯間撤出點、交誼廳後面的 D 梯、撤出點、撤出後回來穿過急診、二樓和三樓的卡、三樓牌庫、三樓路線、情境探索設定、樓梯路況 `hStair3` | `OT`、`LV.OT`、`ROUTE.OT`、`OT0`、`OTi`、`OT6`、`OTS`、`OTC`、`OTx`、`OTrt`、`OTN`、`OTD*`、`XPL.OT` |
| `src/story_hospital_4f.js` | **聖瑪莉醫院（二）四樓・4 West**（2026-12-25 醫院 PR 4 改成情境探索，兩個版本：有病人、被搬空，看 `ofGone()`）：地點規則、玻璃門、家屬休息區、病房走廊（401／403／405 只能選一間）、407 的丹尼、護理站、管制藥品櫃、呼叫鈴、被服間、輪床、扯斷約束帶的病人、ARC 的電梯、站在門前的女人；搬空版的空病房、407 的空床、床底下的老太太、上來查看的手電筒、黑色箱子；E 梯樓梯間撤出點、撤出、四樓牌庫、四樓路線、情境探索設定 | `OF`、`LV.OF`、`ROUTE.OF`、`O2`、`OF2`、`OF3`、`OF3b`、`OFk`、`OFw`、`OFv`、`OF9`、`OFx`、`OFN`、`OFD*`、`XPL.OF` |
| `src/story_hospital_b1.js` | **聖瑪莉醫院（三）地下室＋救護車道**（2026-12-25 醫院 PR 5 改成情境探索，兩個版本：停電前後、A.C.R.U. 期，看 `obAcru()`；兩個方向：從樓梯下來、從救護車後門進來，看 `obBack()`）：地點規則、樓梯口、平面圖、機房、發電機、漏電的水、供應室、醫療廢棄物間、員工休息室、太平間、會響的那一格、卸貨區；從後門進來的終點（防火門與折回去的路）；A.C.R.U. 期接滿電纜的機房、排好的輪床、塑膠布帳篷；吵兩次以上找上門的人；後面的停車場、救護車道回訪 | `OB`、`LV.OB`、`O3`、`OBa`、`OB1`、`OB2`、`OB2g`、`OB7`、`OBe`、`OBl`、`OBc`、`OBy`、`OBz`、`OBN`、`Orv` |
| `src/story_hospital_b1_deck.js` | **聖瑪莉醫院（三）地下室牌庫與路線**（2026-12-25 醫院 PR 5）：22 張牌庫卡（1～7 兩個版本共用、8～14 停電前後、15～22 A.C.R.U. 期）、地下室路線、情境探索設定（四種路線表與過場） | `OBD*`、`ROUTE.OB`、`XPL.OB` |
| `src/story_city.js` | **城市**：`pwNow`、警察局、購物中心、武器店、消防局、配電站 | `L`、`L0`、`L1`、`L2`、`L3`、`S`、`N`、`T`、`W` |
| `src/story_acru.js` | **A.C.R.U.**：`acruDisg`／`campFt`／`gateFt`、舊貨運場營地（盤問版偽裝選項直接寫在原本的偽裝選項後面）、陸軍後備中心、結局 | `CA`、`BA`、`END_heli` |
| `src/story_infra.js` | **南岸電廠、東岸淨水廠**：`ppFt`、電廠、`wpGang`／`wpTap`、淨水廠 | `PP`、`WP` |
| `src/story_lab.js` | **地下研究所**：`truthN`、S1 除汙閘門、S2 研究層、S3 收容層 | `SA`、`SB`、`SC` |
| `src/story_blackmarket.js` | **黑市**：`bmEffect`／`bmCapFal`、地鐵站維修通道、封鎖線探照燈塔 | `BM0`、`BQ0` |

## 四、引擎、連線與介面模組

| 檔案 | 用途與主要函式、資料 | 節點與地點 |
|---|---|---|
| `src/engine_a.js` | 亂數種子（`RNG`、`reseed`）、工具函式、劇情音效與結果標記的欄位說明（開頭的註解；標記本身寫在各地點檔）、遊戲狀態 `G` 與 `newRun`、屬性影響 `statEffects`／`statMod`、建角 `makePlayer`、難度 `DIFF`、素材載入器 `ZC_ASSET_LOADER`（`ZC_ASSET_INDEX` 由 `build.cjs` 注入；v0.80.0 起開場全部下載、可以先進遊戲；v0.82.0 起一本 80 MB 解碼預算、分層＋LRU 淘汰、常駐短音效、資料算出的預載範圍，都是載入器裡的方法，見 `docs/DESIGN.md`「素材記憶體預算」） | — |
| `src/engine_b.js` | 音效表（`SFILES`、`SFX_OFFSET`、`SYN` 合成音、`SCUE` 組合槍聲）、雨聲 `rainSpec`、事件雨 `EVENT_RAIN_MIN`／`beginRainAudio`、遠雷 `syncThunder`、環境音 `ambientSpec`（v0.82.1 雨聲 key 不含節點、移動中雨聲不停；換環境音時遠雷播完 `stopAmbience`）、`syncAmbience`，v0.82.0 判斷抽成 `ambientKind`，預載用 `ambientAt`、戰鬥配樂 `beginEncounterBgm`／`BGM_MIX`、`sfx`／`snd`、劇情音效 `resultAudio`（v0.84.0 `AUDIO_MAX` 指定播多久、`stopSfxOf` 停掉某個正在響的音效：AD3 煙霧偵測器）、擲骰序列演出（v0.76.0 老虎機式：`DICE_FIRST`／`DICE_GAP`／`DICE_LAST`／`DICE_HOLD` 停骰時間、`dieSeq`、`showDice`、每顆骰的結果 `dieOf`）、`dice`／`check`、敘事輸出 `out`／`outMe`（打字效果 `typeInto`、速度 `typeDelay`，v0.84.1 點一下只跳過一段） | — |
| `src/engine_c_surv.js` | 生存值與壓力（`loseSan`、`setFear`、`relax`）、`addAlarm`／`alarmRaid`、時間 `passTime`、天氣 `weatherNatural`（v0.82.1 乾段、雨段輪流）／`weatherState`（事件雨）／`weatherMarkup`、污染區與廢氣 `toxTime`／`chlorineExposure`／`hspAir`、12 天階段 `STAGES`、**隨機事件 `evById`（用事件代號取事件）／`evCands`（回傳事件代號）**、搜索 `canSearch`／`deepSearchRes`、**選項代號 `chId`／`usedKey`／`chIdx`（「做過了」記代號）、`evTag`**、節點進入 `enterNode`（抽事件時存檔記事件代號）、察覺徵兆、執行選項 `doChoice`／`doPlain`／`doCheck`／`applyRes`、選項動作音 `optionFoley`（選項資料標的音效優先）、離場前的等待 `groundWait`／`groundGo`、開戰前先等「繼續」`fightStart`／`fightBegin`、商店 | — |
| `src/engine_c_explore.js` | 單向路線檢視（停用的區域系統在技術債第 4 步刪除 PR（三）刪掉了；留下的 z 開頭名稱是上鎖提示 `zLockClick`／`zWhy`／`zPlace`／`zLockNote`／`ZLOCKT`／`zUsed`、警戒 `zSwap`／`zDepth`／`zFac` 等，名稱是歷史遺留）（`buildRoute` 只建對照表 `RN`、不改節點／`rtView`）、警戒狀態與波次組態（`ALV`／`smallWave`／`bigWave`）、妲爾靈界橋樑 `darBridge`、選擇卡共用（結果表 `pickRes`、藍色選項 `bluWho`、路況 `dkPrep`、牌庫 `dkList`／`dkOk`／`dkW`；v0.59～v0.62 的抽牌格、選路翻牌、走廊行動卡在技術債第 4 步刪掉了）、探索主動技能 `exploreSense`／`exploreSearch`、**情境探索引擎（`xpDraw`／`xpNext`）與多人分頭行動 `xpSplitResolve`**（v0.87.7 分頭做的選項動作音 `xpSoloFoley`）（v0.84.0 刪掉旅館的搜索深挖：搜一次就搜完） | — |
| `src/engine_d_combat.js` | 存檔停在已刪除的節點或事件中途的舊格式 `saveGone`（讀檔、開房前擋下來）、舊存檔轉換 **`migrateG`**、開戰與先制 `startFight`／`rollInit`、警戒亂入 `alarmJoin`、回合結束 `roundEnd`、敵人承傷 `applyDmg`、**四部位傷勢 `wound*` 與抵抗 `resistCheck`**、**玩家攻擊 `attack`（v0.76.0 單體連擊鎖定同一個目標：骰子一次擲完）／對策 `tactic`／技能 `charSkill`**、指令佇列 `fightAct`／`execAct`（左右開弓：第一下打死目標，第二下隨機轉移）、撤離與結束 `evacuatePlayer`／`finishEvacuation`／`endFight` | — |
| `src/engine_d_foes.js` | **三陣營全部敵人 AI 與招式結算**：選招與軍方名額、`foeDmg`／`hitFx`、燃燒瓶／噴火爆炸聲一次攻擊只響一次 `flameBoom`（v0.80.0）、`hurt`、**戰鬥 QTE 與危險檢定（`qteHit`／`hzHit`／`foeHit`；v0.76.0 敵人多連擊一次擲完、一個面板）**、隊長指令／索命客／軍方與主回合 `foeAct`、v0.25 五種新敵人（`predAct`／`harvAct`／`qdAct`／`arsAct`／`ohAct`）、陣營互打 `foeVsFoe`／擊殺掉落 `kill`／`foeLoot` | — |
| `src/engine_d_maggie.js` | **麥琪專屬機制**：格鬥節奏 `rhyAdd`／`rhyHurt`／`rhySettle`、本能反制 `counterArm`／`counterTry`／`counterHit`、冠軍指虎與外套、律師證專屬鎖 `gearLocked`／`itemLocked`、交涉與談判 `negBonus`、據理力爭 `argueCan`／`argueUse`、介面 `rhyMarkup`／`maggieAbilityRows`、舊存檔 `maggieMigrate`、趁勝追擊的連打演出 `FLURRY`／`flurryPreload`／`flurryBegin`／`flurryBeat`／`playFlurryBeat`／`flurryRender`／`flurryDraw`／`flurryEnd`／`flurryLive`／`flurryRemoteLive` | — |
| `src/engine_d_items.js` | 背包物品使用 `useItem`、防具穿脫與武器修理 `repair`、失控亂打 `madAct`／復活 `revive`、合成 `craft`、房主多人指令分派 `handle`、**v0.65.0 戰鬥重拍演出（`stgOpen`／`stgWait`）**、妲爾箱中靈護盾 `darStart` | — |
| `src/qte.js` | QTE 產生序列 `qteSeq`、本機互動 `qteLocal`、多人同步 `qte`、**隨機意外 `HAZ`／`hazard`**、劇情 QTE／危險檢定／密碼輸入 `storyQte`／`storyHz`／`askCode` | — |
| `src/net.js` | Firebase 幽靈／Google 帳號、雲端存檔、多人房間同步 `push`／`pump`、探索紀錄：地圖出口表 `CODEX_ROUTES`（用選項代號）、任務掛載 `acceptCodexQuest`、選項分類 `choiceKind`、舊存檔補地點的固定順序 `CODEX_AREA_ORDER`／`codexFixedOrder`、`codexState`（含舊存檔轉換）、`syncCodex`、照選項代號查文字 `codexChoice`／`codexChoiceText`／`codexLabel`、`codexGroup`、地圖 `mapTree` | — |
| `src/ui.js` | **五類武器攻擊特效動畫**（`slashAttack`／`bluntAttack`／`pierceAttack`／`arrowAttack`／`gunAttack`）（特效圖在 `fx/`，照 4 欄格子讀；槍械圖 4×4 格由 `tools/gun-vfx-sheets.py` 產生；讀不到的面積由 `tests/fx-sheet-area.test.cjs` 檢查，畫面比對用 `tools/fx-render-proof.cjs`，見 `docs/DESIGN.md`「特效圖的記憶體與空白」）、**場景背景對照表 `SCENE_BG`**（v0.77.0 起；v0.79.0 擴為三樓 5 張；v0.81.0 加二樓 9 張共 14 張；`sceneBgOf`、`sceneBgSync`；v0.80.0 淡出→換圖→淡入 `sceneBgRun`）、舞台繪製 `draw`（v0.83.0 三欄介面：戰鬥時 #app 加 infight class）、頂列、隊伍角色卡 `battlePlayerCards`（探索、戰鬥都顯示）、敵人卡與傷害飄字、戰鬥選單 `fightMenu` | — |
| `src/ui_panels.js` | 小隊狀態下拉 `drawDD`、背包／裝備修理／商店／合成／探索紀錄面板 `panel`、**自動存檔 `autoSave`／`dropSave`**、鍵盤快捷鍵 | — |
| `src/ui_detail.js` | **詳情視窗**：`shT`（短說明取資料的短說明欄，沒有就用說明欄）、`dtBtn`、`showDetail`／`dtBack`、`dtDual`（v0.76.0 左右開弓完整規則）、`dtBody`（武器、道具、防具、戰鬥中的武器與角色技能完整說明） | — |
| `src/scr.js` | 主選單、建立角色畫面、多人房間大廳、Credits、開場素材載入畫面 `zcAssetEntry`、強制橫向 `layout`、轉向時的觸控拖曳捲動（`r90TouchStart`／`r90TouchMove`／`r90Click`，v0.83.0）與啟動入口 | — |
