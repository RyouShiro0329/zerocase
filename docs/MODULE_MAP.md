# 《零號病例》原始碼模組與行號索引（`src/`）

修改前先查這張表定位檔案與行號，直接開啟對應單一檔案閱讀，**不要把無關模組或根目錄生成品 `index.html` 讀進上下文**。
所有 `src/*.js`（模組清單以 `src/manifest.json` 為準，**全專案單檔皆 ≤ 93 KB**（技術債第 3b 步旅館依地點重新分檔後，最大的是 `engine_d_combat.js` 約 89 KB，劇情檔最大是醫院 `story_hospital.js` 約 74 KB；旅館三樓 2026-12-02 照 `N` 順序的段落重切成三個檔，最大的是牌庫 `story_hotel_3f_deck.js` 約 49 KB），且各自語法獨立完整）依 `src/manifest.json` 順序串接至單一 `<script>`，共用全域範圍。
跨模組相依與狀態流見 `docs/ENGINE_DEPS.md`；單一符號或節點修補鏈可用 `node tools/audit_deps.cjs --symbol <名稱>` 或 `--node <節點代號>` 秒查。哪些節點、選項、隨機事件實際走不到，用 `node tools/reach-measure.cjs` 量（技術債第 4 步；結果清單在 Claude 專案 `zerocase/MEASURE_UNUSED.md`）。第 4 步的刪除：PR（一）刪掉的內容逐項列在 `tests/baselines/content/removals/tech-debt-4-1.json`（`node tools/snapshot-classify.cjs <刪除前的快照> --removed 該檔` 驗證除了這些之外沒有其他差異）；重播比對的差異說明用 `node tools/replay-diff.cjs`。

## 零、架構現況

> 原文搬自 `docs/HANDOFF.md`（2026-12-07，commit `67c5995`）。會過時的版本號、SHA-256、檔案大小與數量已改成查詢方法；原文與當時的數字在 `docs/archive/handoff/2026-12.md`。

- **架構與角色體系現況（方案 B+、第二階段工程改善、QA-10 可信度結案與三層角色能力體系第一階段皆已完成）**：
  - 唯一可編輯原始碼正本在 `src/`（`version.json`、`manifest.json`、`head.html` 與 **語法獨立完整的 `.js` 模組（清單以 `src/manifest.json` 為準），全專案單檔皆 ≤ 93 KB（各檔大小用 `wc -c src/*.js` 查）、零重複頂層宣告；城市、設施、中樞、醫院、事件、旅館都已是「一個地點一個檔案」（旅館三樓太大，照 `N` 順序的連續段落切成三個檔：骨架、牌庫、開場事件與情境探索），見 `docs/MODULE_MAP.md` 第三節**），素材雜湊改由建置時從 `assets-manifest.json` 自動注入。
  - 唯一建置指令：`node tools/build.cjs`（檢查一致性：`node tools/build.cjs --check`）；根目錄 `index.html`（版本查 `src/version.json`，SHA-256 用 `node tools/build.cjs --check` 或 `sha256sum index.html` 查）維持隨 PR 提交以直接服務 GitHub Pages 與既有瀏覽器測試。
  - 開發規則統一為 `docs/RULES.md` 與 `docs/MODULE_MAP.md`；相依與測試工具見 `tools/audit_deps.cjs`、`docs/ENGINE_DEPS.md`、`tests/data-schema.test.cjs`、`tests/talent-skill-three-layer.test.cjs` 與 `tests/balance.cjs`（`docs/QA10_RELIABILITY.md`）。

## 一、建置設定與介面外殼

| 檔案 | 行數 | 大小 | 職責與關鍵符號 |
|---|---:|---:|---|
| `src/version.json` | 5 | 68 B | 唯一版本來源（`v`、`b`、`t`），由 `tools/release.py` 更新 |
| `src/manifest.json` | 42 | 1158 B | HTML 外殼前後綴與 JS 模組串接順序（**地點檔的順序有意義**：見下方第三節的說明） |
| `src/head.html` | 759 | 71 KB | `<title>`、字型設定、全遊戲 CSS 樣式與舞台 DOM 骨架（素材雜湊由 `tools/build.cjs` 建置時注入）；v0.77.0 起 `#scbg` 場景背景圖層（在 `#app` 底下）、`.panel` 半透明 |

## 二、資料與角色模組

| 檔案 | 行數 | 大小 | 主要段落與關鍵符號 |
|---|---:|---:|---|
| `src/items.js` | 142 | 16 KB | L1 `ITEMS`（道具、防具）、合成配方 `RECIPES`、L114 商店貨物表 `SHOPS` |
| `src/chars.js` | 353 | 54 KB | L1 能力與傷害類型、L7 `WEAP`（武器）、L53 技能 `SKILL`、L86 `FOES`（敵人）、L123 第一層通用天賦 `TALENT` 與主動技能 `CSKILL`、L171 第二層職業專屬 `JTAL`／`JSKILL`、L192 初始配裝 `LOADOUT`、L204 七位劇情角色 `PRESETS`／`JOBS`、L226 第三層訪客 `GUESTS`（含兌換碼雜湊 `rc`）、L288 `MOVES`（敵人招式） |
| `src/rules_sleep.js` | 12 | 2 KB | **睡覺與小睡的共用寫法**（排在所有地點檔之前）：`SLPING`／`SLPWAKE` 等睡眠狀態、`wakeLine`、`slpText`（睡前文字照醒來的時間改寫）、`napC`（接在睡覺選項後面的「小睡一下」）。第 3c-1 步起不再事後轉換任何節點 |


### 三層角色現況

> 原文搬自 `docs/HANDOFF.md`（2026-12-07，commit `67c5995`）。會過時的版本號、SHA-256、檔案大小與數量已改成查詢方法；原文與當時的數字在 `docs/archive/handoff/2026-12.md`。

  - **三層角色能力體系已上線（`v0.72.0`）**：第一層自訂倖存者（通用天賦 `TALENT` × 通用主動技能 `CSKILL`，數量看 `src/chars.js`）、第二層七位具名劇情角色（`PRESETS`：麥琪・雷爾戈、奈勒爾・克勞德；`JOBS` 專屬 `JTAL／JSKILL`：艾琳・貝內特、漢克・霍爾、盧卡・貝里尼、艾德加・貝克、文森特・韋伯）、第三層訪客角色（`GUESTS`：妲爾）。劇情角色立繪（`v0.72.2` 起規格同妲爾）：奈勒爾、麥琪已有（`PRESETS.*.img`，選角頁詳細資料與戰鬥隊員卡片都會顯示，檔名 `img/s_<代號>.webp`、高 560 px 透明 webp）；其餘五位職業角色尚無立繪（`JOBS` 的 `charDetail` 目前有 `!J` 條件不吃 img，做職業立繪時要一併處理）。9,600 局 QA-10 配對與橫向驗證報告收錄於 `docs/BALANCE_THREE_LAYER_V0720.md`。

## 三、劇情與地圖模組（`N` 節點、`EVPOOL` 事件、`XPL` 情境探索）

> **一個地點的完整定義只在一個檔案**（技術債整理第 3a 步：城市、設施、中樞、醫院、事件、地點規則；第 3b 步：旅館。2026-12-01）。旅館三樓太大，照 `N` 順序的連續段落切成三個檔（`story_hotel_3f.js` 骨架、`story_hotel_3f_deck.js` 牌庫、`story_hotel_3f_scenes.js` 開場事件與情境探索；2026-12-02 重切，`N` 的先後和切檔前完全相同）。
> 改節點前先跑 `node tools/show-node.cjs <代號>`，看完整定義與出處；跨檔案修改第 3c-2 步起已歸零（棘輪 0；`node tools/content-snapshot.cjs --layers` 會列出新增的，新增一處測試就失敗）。單向路線的接線（`next`、搜索點 `sr`、搜索點的房間選項、上鎖選項的 `lock`／`lockT`／`door`／`nomemo`）都直接寫在各地點檔的節點裡，和 `ROUTE` 一致由 `tests/route-wiring.test.cjs` 檢查。
> 第 3c-1 步起，劇情的音效與結果標記（`audio`、`audioFlag`、`audioStop`、`hs`、`resist`）直接寫在各地點檔的節點、選項、結果裡（欄位說明在 `engine_a.js` L19）；睡覺、小睡選項也直接寫好（寫法見 `rules_sleep.js`，`tests/rules-sleep.test.cjs` 檢查）。
> **manifest 的順序有意義**：`rules_sleep.js` 在所有地點檔之前（`napC` 載入時就要用）；`story_hotel.js` 是第一個地點檔（宣告 `LV`、`N`、`ROUTE`、`XPL`、`EVPOOL`、`END`）；`story_events.js` 照原本的事件順序（影響抽事件）；同一個地點的節點在 `N` 裡的前後順序不能變（休息點、選擇卡牌庫 `dkList`、地圖紀錄照順序走）。
> 旅館各檔：每個節點寫成一整個定義。原本事後用 `Object.defineProperty` 加上的 getter（原文是 `get(){…}`）用 `hGet(節點,{欄位:{get(){…}}})` 直接寫在定義裡；`$` 開頭的常數是原本就在好幾處共用的同一個物件；節點的 getter、函式要用的常數寫在檔案開頭的區塊裡（只有那個節點用、值不同的，寫在節點自己的小區塊）。

| 檔案 | 行數 | 大小 | 主要段落與行號 |
|---|---:|---:|---|
| `src/story_hotel.js` | 87 | 10 KB | **旅館共用**（第一行是 split_index.py 認檔的固定標題）：L42 `CHAPTER`、L45 `XPMRG`（合併選項結果、保留 getter）、L52 資料表宣告（`LV`、`N`、`ROUTE`、`XPL`）、L56 隨機事件表 `EVPOOL` 宣告（空陣列；首次旅館的 8 張在技術債第 4 步刪除 PR（二）刪掉，事件都在 `story_events.js`）、L59 旅館出口結局 `END`（`END_main`～`END_roof`）、L87 `hGet` |
| `src/story_hotel_3f.js` | 498 | 48 KB | **旅館三樓 A（一）骨架**：L24 地點規則 `LV.A`、L29 路線 `ROUTE.A`（`seq` 301 → 情境探索 `AN` → 出口；路況 `road`）、L51 301 `A1`、走廊與房間、出口、東側樓梯、L280 製冰機間 `A3x`、轉角的馬可、L332 四層重製的房務推車 `A3c`／303／307～310、L451 盡頭的窗戶 `A6b`、L480 `A4h`（技術債第 4 步刪掉了選路格 AK1～AK10、旅館通用牌 HG1～HG4、舊事件格 A5／A5x、_hid 選項；三樓卡片不再寫 `next`） |
| `src/story_hotel_3f_deck.js` | 558 | 49 KB | **旅館三樓 A（二）牌庫（接在骨架之後）**：L7 AM1 的共用結果常數、L9 三樓牌庫 `AD*`、L142 條件牌 `AE*`、L241 分段新卡 `AW*`（西）、L345 `AM*`（中）、L461 `AT*`（東）。牌庫照節點的載入順序抽，檔內先後不能動（`tests/order-lock.test.cjs`）；沒有用到情境檔的常數 |
| `src/story_hotel_3f_scenes.js` | 281 | 29 KB | **旅館三樓 A（三）開場事件與情境探索（接在牌庫之後）**：L10 `XPFIX`／`XPSEGT`／`XP_WIN`／`XP_WIN2`／`XP_RUN`、L111 301 開場事件 `AO*`、L200 記號節點 `AN`、L202 繼續翻 `AQ`、L205 未知客房 `AU`／`AUl`／`AUe`／`AUs`、L216 301 開場房間 `A1w`／`A1m`／`A1d`／`A1z`、L249 情境探索設定 `XPL.A`（技術債第 4 步刪掉了 v0.62 的走廊 AH 與搜索卡、別名 A1r） |
| `src/story_hotel_2f.js` | 245 | 28 KB | **旅館二樓 B**：L12 `LV.B`、L15 `ROUTE.B`、L20 走廊 `B1`～`B4`、L59 宴會廳 `B2x`、L72 窗邊、保全室、楓葉廳、落地窗、吧台（`B1w`、`B2p`、`B2m`、`B2w`、`B2b`）、L168 牌庫 `BD*`、L239 `XPL.B` |
| `src/story_hotel_1f.js` | 458 | 50 KB | **旅館一樓 E＋接待大廳 I**（舊的廚房 F、洗衣房與員工宿舍 H 的節點 `L` 都是 E）：L16 `LV.E`／`LV.F`／`LV.I`／`LV.H`、L22 `ROUTE.E`／`ROUTE.I`、L28 一樓 `E1`～`E2s`、L70 廚房 `F1`～`F4`、L99 大廳 `I1`／`I2`、L128 行李寄放間 `E2x`、L161 洗衣房與宿舍 `H1`～`H4`（`H2` 的睡覺、小睡選項直接寫好；小睡不留在原地）、L238 員工樓梯底、員工通道（`E1s`、`E1g`、`E5`～`E7`、`F2y`、`H5`）、L336 牌庫 `ED*`、L449 `XPL.E`（一樓出口是 `F4`、`H4`；舊的 E4 在技術債第 4 步刪掉了） |
| `src/story_hotel_b1.js` | 260 | 30 KB | **旅館地下 G**（舊的停車場 P 的節點 `L` 是 G）：L17 `LV.G`／`LV.P`、L21 `ROUTE.G`、L27 設備層 `G1`～`G4`、L92 停車場 `P1`～`P4`、L189 配電室 `G2g` 等情境卡、L256 `XPL.G` |
| `src/story_hotel_shaft_roof.js` | 231 | 26 KB | **旅館捷徑**：L10 `LV.C`／`LV.D`／`LV.R`、L15 路線、L22 電梯井 `C1`～`C4`、L48 消防梯 `D1`～`D4`、L96 頂樓 `R1`～`R4`、L133 各自的繼續翻與牌庫（`CD*`、`DD*`、`RD*`）、L226 `XPL.C`／`XPL.D`／`XPL.R` |
| `src/story_events.js` | 185 | 38 KB | **全部隨機事件**（EVPOOL）：L8 split_index.py 認檔用的「第一章：更多隨機事件」標題（第一章旅館的 36 張事件在技術債第 4 步刪除 PR（二）刪掉，封存在 `docs/archive/hotel-events-ch1.md`）、L10 街區、L42 流浪商人、L51 天數事件（劫匪、影子、滅菌）、L74 賣水、L78 回訪旅館（yh1a～yh4c）、L136 黑市傳聞、L141 街道段專用牌。**順序會影響抽事件，新增一律加在最後** |
| `src/story_street.js` | 386 | 46 KB | **街區**：L7 `CHAPTERS`、L8 地點規則、L17 路線、L27 前街 `J`（L83 搜索點）、L92 後巷 `K`、L150 便利商店 `M`（L207 員工休息室 `M2t`）、L242 封鎖線 `Q`、L299 地鐵站 `U`、L351 十字路口 `V` |
| `src/story_city_hub.js` | 161 | 24 KB | **街區中樞 `Z`、北口檢查站 `X`、回訪的旅館 `Y`**：L15 `zTx`、L18 睡覺選項 `sleepC`、L24 旅館階段 `hotelStage`／`hotelTx`／`YD`／`hotelDecision`、L40 `Z0`（各地點入口）、L77 檢查站、L108 旅館大廳 `Y0`、L125 決定牌、L144 地下室鐵門、L158 撤離結局 |
| `src/story_hospital.js` | 586 | 74 KB | **聖瑪莉醫院**：L5 地點規則（`O`、`OF`、`OB`）、L16 急診、L249 四樓、L421 地下室、L563 救護車道 `Orv`、L582 三層路線 |
| `src/story_city.js` | 214 | 37 KB | **城市**：L13 `pwNow`、L24 警察局 `L`、L77 購物中心 `S`、L130 武器店 `N`、L161 消防局 `T`、L192 配電站 `W` |
| `src/story_acru.js` | 149 | 26 KB | **A.C.R.U.**：L19 `acruDisg`／`campFt`／`gateFt`、L24 舊貨運場營地 `CA`（盤問版偽裝選項直接寫在原本的偽裝選項後面）、L78 陸軍後備中心 `BA`、L147 結局 `END_heli` |
| `src/story_infra.js` | 190 | 37 KB | **南岸電廠 `PP`、東岸淨水廠 `WP`**：L14 `ppFt`、L17 電廠、L125 `wpGang`／`wpTap`、L128 淨水廠 |
| `src/story_lab.js` | 94 | 16 KB | **地下研究所**：L7 `truthN`、L16 S1 除汙閘門、L37 S2 研究層、L69 S3 收容層 |
| `src/story_blackmarket.js` | 48 | 7 KB | **黑市**：L13 `bmEffect`／`bmCapFal`、L18 地鐵站維修通道 `BM0`、L39 封鎖線探照燈塔 `BQ0` |

## 四、引擎、連線與介面模組

| 檔案 | 行數 | 大小 | 主要職責與關鍵函式 |
|---|---:|---:|---|
| `src/engine_a.js` | 416 | 57 KB | L1 亂數種子（`RNG`、`reseed`）、工具函式、L19 劇情音效與結果標記的欄位說明（標記本身寫在各地點檔）、L41 遊戲狀態 `G` 與 `newRun`、L120 屬性影響 `statEffects`／`statMod`、L154 建角 `makePlayer`、L193 難度 `DIFF`、L210 素材載入器 `ZC_ASSET_LOADER`（`ZC_ASSET_INDEX` 由 `build.cjs` 注入；v0.80.0 起 `fullTasks`／`foreground` 開場全部下載、`skip` 先進遊戲；v0.82.0 起一本 80 MB 解碼預算 `policy.budget`、`reserve`／`victims`／`drop` 分層＋LRU 淘汰、常駐短音效 `isShort`、資料算出的預載範圍 `plan`／`prepare`（`buildGraph`），見 `docs/DESIGN.md`「素材記憶體預算」） |
| `src/engine_b.js` | 376 | 40 KB | L1 音效表（`SFILES`、`SFX_OFFSET`、`SYN` 合成音、`SCUE` 組合槍聲）、L38 雨聲 `rainSpec`、事件雨 `EVENT_RAIN_MIN`／`beginRainAudio`、遠雷 `syncThunder`、L58 環境音 `ambientSpec`（v0.82.1 雨聲 key 不含節點、移動中雨聲不停 `AMBIENT_SPEC`；換環境音時遠雷播完 `stopAmbience(keepThunder)`），v0.82.0 判斷抽成 `ambientKind`，預載用 `ambientAt`、L118 戰鬥配樂 `beginEncounterBgm`／`BGM_MIX`、L154 `sfx`／`snd`、L216 擲骰序列演出（v0.76.0 老虎機式：L229 `DICE_FIRST`／`DICE_GAP`／`DICE_LAST`／`DICE_HOLD` 停骰時間、`dieSeq`、`showDice`、每顆骰的結果 `dieOf`）、`dice`／`check`、L320 敘事輸出 `out`／`outMe` |
| `src/engine_c_surv.js` | 749 | 71 KB | L1 生存值與壓力（`loseSan`、`setFear`、`relax`）、L28 `addAlarm`／`alarmRaid`、L74 時間 `passTime`、L100 天氣 `weatherNatural`（v0.82.1 乾段、雨段輪流）／`weatherState`（事件雨）、L156 污染區與廢氣 `toxTime`／`chlorineExposure`／`hspAir`、L207 12 天階段 `STAGES`、L222 **隨機事件 `evById`（用事件代號取事件）／`evCands`（回傳事件代號）**、L279 搜索 `canSearch`／`deepSearchRes`、L305 **選項代號 `chId`／`usedKey`／`chIdx`（「做過了」記代號）、`evTag`**、L349 節點進入 `enterNode`（抽事件：`G.ev`、`G.evSeen` 記事件代號）、L404 察覺徵兆、L474 執行選項 `doChoice`／`doPlain`／`doCheck`／`applyRes`、L508 選項動作音 `optionFoley`、L666 商店 |
| `src/engine_c_explore.js` | 273 | 29 KB | L1 單向路線檢視（停用的區域系統在技術債第 4 步刪除 PR（三）刪掉了；留下的 z 開頭名稱是上鎖提示 `zLockClick`／`zWhy`／`zPlace`／`zLockNote`／`ZLOCKT`／`zUsed`、警戒 `zSwap`／`zDepth`／`zFac` 等，名稱是歷史遺留）（L12 `buildRoute` 只建對照表 `RN`、不改節點／`rtView`）、L64 警戒狀態與波次組態（`ALV`／`smallWave`／`bigWave`）、L107 妲爾靈界橋樑 `darBridge`、L129 選擇卡共用（結果表 `pickRes`、藍色選項 `bluWho`、路況 `dkPrep`、牌庫 `dkList`／`dkOk`／`dkW`；v0.59～v0.62 的抽牌格、選路翻牌、走廊行動卡在技術債第 4 步刪掉了）、L166 探索主動技能 `exploreSense`／`exploreSearch`、L193 **情境探索引擎（`xpDraw`／`xpNext`）與 L262 多人分頭行動 `xpSplitResolve`** |
| `src/engine_d_combat.js` | 749 | 89 KB | L9 存檔停在已刪除的節點或事件中途的舊格式 `saveGone`（讀檔、開房前擋下來）、L13 舊存檔轉換 **`migrateG`**、L151 開戰與先制 `startFight`／`rollInit`、L263 警戒亂入 `alarmJoin`、L279 回合結束 `roundEnd`、L298 敵人承傷 `applyDmg`、L318 **四部位傷勢 `wound*` 與抵抗 `resistCheck`**、L415 **玩家攻擊 `attack`（v0.76.0 單體連擊鎖定同一個目標：骰子一次擲完 `preJ`）／對策 `tactic`／技能 `charSkill`**、L607 指令佇列 `fightAct`／`execAct`（左右開弓 `dual`：第一下打死目標，第二下隨機轉移）、L699 撤離與結束 `evacuatePlayer`／`finishEvacuation`／`endFight` |
| `src/engine_d_foes.js` | 327 | 40 KB | L1 **三陣營全部敵人 AI 與招式結算**：選招與軍方名額、L32 `foeDmg`／`hitFx`、L57 燃燒瓶／噴火爆炸聲一次攻擊只響一次 `flameBoom`（v0.80.0）、L61 `hurt`、L69 **戰鬥 QTE 與危險檢定（`qteHit`／`hzHit`／`foeHit`；v0.76.0 敵人多連擊一次擲完、一個面板）**、L147 隊長指令／索命客／軍方與主回合 `foeAct`、L231 v0.25 五種新敵人（`predAct`／`harvAct`／`qdAct`／`arsAct`／`ohAct`）、L283 陣營互打 `foeVsFoe`／擊殺掉落 `kill`／`foeLoot` |
| `src/engine_d_maggie.js` | 95 | 9 KB | **麥琪專屬機制**：L4 格鬥節奏 `rhyAdd`／`rhyHurt`／`rhySettle`、本能反制 `counterArm`／`counterTry`／`counterHit`、冠軍指虎與外套、律師證專屬鎖 `gearLocked`／`itemLocked`、交涉與談判 `negBonus`、據理力爭 `argueCan`／`argueUse`、介面 `rhyMarkup`／`maggieAbilityRows`、舊存檔 `maggieMigrate` |
| `src/engine_d_items.js` | 268 | 31 KB | L1 背包物品使用 `useItem`、防具穿脫與武器修理 `repair`、L61 失控亂打 `madAct`／復活 `revive`、L98 合成 `craft`、L132 房主多人指令分派 `handle`、L176 **v0.65.0 戰鬥重拍演出（`stgOpen`／`stgWait`）**、L257 妲爾箱中靈護盾 `darStart` |
| `src/qte.js` | 178 | 20 KB | L1 QTE 產生序列 `qteSeq`、本機互動 `qteLocal`、多人同步 `qte`、L70 **隨機意外 `HAZ`／`hazard`**、L142 劇情 QTE／危險檢定／密碼輸入 `storyQte`／`storyHz`／`askCode` |
| `src/net.js` | 472 | 47 KB | L1 Firebase 幽靈／Google 帳號、雲端存檔、多人房間同步 `push`／`pump`、L201 探索紀錄：L204 地圖出口表 `CODEX_ROUTES`（用選項代號）、L304 任務掛載 `acceptCodexQuest`、L309 選項分類 `choiceKind`、L325 舊存檔補地點的固定順序 `CODEX_AREA_ORDER`／`codexFixedOrder`、L332 `codexState`、L386 `syncCodex`、L418 `codexGroup`、L431 地圖 `mapTree` |
| `src/ui.js` | 551 | 68 KB | L1 **五類武器攻擊特效動畫**（`slashAttack`／`bluntAttack`／`pierceAttack`／`arrowAttack`／`gunAttack`）（特效圖在 `fx/`，照 4 欄格子讀；槍械圖 4×4 格由 `tools/gun-vfx-sheets.py` 產生；讀不到的面積由 `tests/fx-sheet-area.test.cjs` 檢查，畫面比對用 `tools/fx-render-proof.cjs`，見 `docs/DESIGN.md`「特效圖的記憶體與空白」）、L367 **場景背景對照表 `SCENE_BG`**（v0.77.0 起；v0.79.0 擴為三樓 5 張；v0.81.0 加二樓 9 張共 14 張；`sceneBgOf`、`sceneBgSync`；v0.80.0 淡出→換圖→淡入 `sceneBgRun`）、L413 舞台繪製 `draw`、頂列、敵人卡與傷害飄字、L506 戰鬥選單 `fightMenu` |
| `src/ui_panels.js` | 257 | 35 KB | L1 小隊狀態下拉 `drawDD`、L24 背包／裝備修理／商店／合成／探索紀錄面板 `panel`、L148 **自動存檔 `autoSave`／`dropSave`**、L243 鍵盤快捷鍵 |
| `src/ui_detail.js` | 31 | 3 KB | L1 **詳情視窗**：`shT`（短說明取 `s` 否則 `d`）、`dtBtn`、`showDetail`／`dtBack`、`dtDual`（v0.76.0 左右開弓完整規則）、`dtBody`（武器、道具、防具、戰鬥中的武器與角色技能完整說明） |
| `src/scr.js` | 265 | 40 KB | 主選單、建立角色畫面、多人房間大廳、Credits、開場素材載入畫面 `zcAssetEntry`、L209 強制橫向 `layout` 與啟動入口 |
