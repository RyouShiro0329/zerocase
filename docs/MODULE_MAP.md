# 《零號病例》原始碼模組與行號索引（`src/`）

修改前先查這張表定位檔案與行號，搭配 `grep` 局部讀取，**不要把整個大檔或根目錄生成品 `index.html` 讀進上下文**。
所有 `src/*.js` 依 `src/manifest.json` 順序串接至單一 `<script>`，共用全域範圍。

## 一、建置設定與介面外殼

| 檔案 | 行數 | 大小 | 職責與關鍵符號 |
|---|---:|---:|---|
| `src/version.json` | 5 | 68 B | 唯一版本來源（`v`、`b`、`t`），由 `tools/release.py` 更新 |
| `src/manifest.json` | 22 | 624 B | HTML 外殼前後綴與 14 個 JS 模組串接順序 |
| `src/head.html` | 733 | 71 KB | `<title>`、字型設定、全遊戲 CSS 樣式與舞台 DOM 骨架（素材雜湊由 `tools/build.cjs` 建置時注入） |

## 二、資料與角色模組

| 檔案 | 行數 | 大小 | 主要段落與關鍵符號 |
|---|---:|---:|---|
| `src/items.js` | 142 | 16 KB | L1 `ITEMS`（道具）、合成配方 `RECIPES`、L114 商店貨物表 |
| `src/chars.js` | 321 | 50 KB | L1 能力與傷害類型、L7 `WEAP`（武器）、L53 技能、L86 `FOES`（敵人）、L123 天賦與自訂技能、L166 初始配裝、L190 7 位劇情角色、L201 `GUESTS`（訪客與兌換碼雜湊 `rc`）、L264 `MOVES`（敵人招式） |

## 三、劇情與地圖模組（`N` 節點、`EVPOOL` 事件、`XPL` 情境探索）

> **注意**：後期功能常在 `story4.js` 下方對早期節點做執行期修補（覆蓋文字、加選項或音效）。查詢某節點最終行為時，請在 `src/story*.js` 用節點代號 `grep`，或透過 `tests/helpers/game-vm.cjs` 讀取執行後的 `N[id]`。

| 檔案 | 行數 | 大小 | 主要段落與行號 |
|---|---:|---:|---|
| `src/story.js` | 468 | 49 KB | 第一章旅館初版骨架：L18 三樓 `A`、L160 二樓 `B`、L197 電梯井 `C`、L227 消防梯 `D`、L261 一樓 `E`、L314 廚房 `F`、L343 地下 `G`、L390 大廳 `I`、L415 初版隨機事件、L451 結局 `END` |
| `src/story2.js` | 283 | 30 KB | 旅館延伸節點：L8 製冰機間、L22 宴會廳、L65 冷凍庫、L100 頂樓 `R`、L131 洗衣房與員工宿舍 `H`、L167 地下停車場 `P` |
| `src/story3.js` | 354 | 45 KB | L1 更多隨機事件；L32 第二章街區：L45 前街 `J`、L101 後巷 `K`、L144 便利商店 `M`、L194 封鎖線 `Q`、L237 地鐵站 `U`、L279 十字路口 `V` |
| `src/story4.js` | 3,830 | 489 KB | 城市與重製地圖總成（按段落跳讀）：<br>• L1 休息點／商人／人性值／保險箱<br>• L82 街區中樞 `Z`、回旅館 `Y`、檢查站 `X`、天數城市事件<br>• L194 消防局、L219 & L1813 **聖瑪莉醫院三層**（`O`／`OF`／`OB`）、L774 配電站<br>• L817 警察局、L867 購物中心、L914 武器店<br>• L946 A.C.R.U. 營地 `CA` 與基地、搶直升機結局<br>• L1096 火力發電廠、L1215 東岸淨水廠 `WP`、L1243 睡覺 8h／小睡 4h 統一轉換<br>• L1318 & L1520 地下研究所上篇（`S1`～`S3`）<br>• L1329 回訪旅館階段與專用隨機牌<br>• L1600 區域地圖 `ZONES`、L1611 單向路線 `ROUTE`、L1636 黑市 `BM`、L1702 街道段搜索<br>• L1837 旅館四層設定、L2229～L3160 三樓選擇卡與牌庫（`AD*`／`AE*`／`AO*`）<br>• L3161～L3830 **整座旅館情境探索 `XPL`**（L3161 三樓 `A` 與未知客房 `AU*`、L3253 301 開場、L3386 二樓 `B`、L3468 一樓 `E`、L3583 地下 `G`、L3671 電梯井 `C`、L3708 消防梯 `D`、L3751 頂樓 `R`） |

## 四、引擎、連線與介面模組

| 檔案 | 行數 | 大小 | 主要職責與關鍵函式 |
|---|---:|---:|---|
| `src/engine_a.js` | 359 | 48 KB | L1 亂數種子（`RNG`、`reseed`）、工具函式、L37 事件音效標記、L94 遊戲狀態 `G` 與 `newRun`、L204 建角、L239 難度 `DIFF`、L259 素材載入器 `ZC_ASSET_LOADER`（`ZC_ASSET_INDEX` 由 `build.cjs` 注入） |
| `src/engine_b.js` | 373 | 44 KB | L1 音效表（`SFILES`、`SFX_OFFSET`、`SYN` 合成音、`SCUE` 組合槍聲）、L122 戰鬥配樂 `beginEncounterBgm`／`BGM_MIX`、L158 `sfx`／`snd`、L220 擲骰動畫 `dice`／`check`、L344 敘事輸出 `out`／`outMe` |
| `src/engine_c.js` | 1,080 | 111 KB | L1 生存值與壓力（`loseSan`、`setFear`、`relax`）、L74 時間 `passTime`、L156 污染區與隨機意外 `HAZ`／`hazard`、L202 12 天階段 `STAGES`、L264 節點進入 `enterNode`、L413 察覺徵兆、L481 執行選項 `doChoice`／`doPlain`／`doCheck`／`applyRes`、L513 選項動作音 `optionFoley`、L677 商店、L719 區域與搜索 `canSearch`／逐步深入、L834 警戒 `addAlarm`／亂入、L899 選擇卡與 L1001 情境探索引擎 `XPL` |
| `src/engine_d.js` | 1,191 | 138 KB | L1 戰鬥核心 `startFight`／`rollInit`／`attack`／`foeHit`、L9 舊存檔轉換 **`migrateG`**、傷勢 `wound*`、抵抗 `resistCheck`、撤離 `evac*`、L929 背包物品使用與修理、L1026 合成、L1059 房主指令處理、L1102 戰鬥重拍演出、L1183 妲爾護盾 |
| `src/qte.js` | 178 | 20 KB | QTE 產生序列 `qteSeq`、本機互動 `qteLocal`、多人同步 `qte` |
| `src/net.js` | 392 | 46 KB | Firebase 幽靈／Google 帳號、雲端存檔、多人房間同步、L201 探索紀錄 |
| `src/ui.js` | 748 | 98 KB | 舞台繪製 `draw`、頂列與狀態下拉、敵人卡與傷害飄字、背包／商店／合成面板、自動存檔 `autoSave` |
| `src/scr.js` | 257 | 37 KB | 主選單、建立角色畫面、多人房間大廳、Credits、L207 強制橫向 `layout` 與啟動入口 |
