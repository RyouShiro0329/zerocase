# 《零號病例》原始碼模組與行號索引（`src/`）

修改前先查這張表定位檔案與行號，直接開啟對應單一檔案閱讀，**不要把無關模組或根目錄生成品 `index.html` 讀進上下文**。
所有 `src/*.js`（共 26 個模組，**全專案單檔皆 ≤ 94 KB、平均約 50 KB**（技術債第 2 步每個選項加上代號 `id` 後，最大的是 `story4_infra_lab.js` 約 93.4 KB；第 3 步依地點重新分檔），且各自語法獨立完整）依 `src/manifest.json` 順序串接至單一 `<script>`，共用全域範圍。
跨模組相依與狀態流見 `docs/ENGINE_DEPS.md`；單一符號或節點修補鏈可用 `node tools/audit_deps.cjs --symbol <名稱>` 或 `--node <節點代號>` 秒查。

## 一、建置設定與介面外殼

| 檔案 | 行數 | 大小 | 職責與關鍵符號 |
|---|---:|---:|---|
| `src/version.json` | 5 | 68 B | 唯一版本來源（`v`、`b`、`t`），由 `tools/release.py` 更新 |
| `src/manifest.json` | 33 | 913 B | HTML 外殼前後綴與 26 個 JS 模組串接順序 |
| `src/head.html` | 741 | 71 KB | `<title>`、字型設定、全遊戲 CSS 樣式與舞台 DOM 骨架（素材雜湊由 `tools/build.cjs` 建置時注入） |

## 二、資料與角色模組

| 檔案 | 行數 | 大小 | 主要段落與關鍵符號 |
|---|---:|---:|---|
| `src/items.js` | 142 | 16 KB | L1 `ITEMS`（道具、防具）、合成配方 `RECIPES`、L114 商店貨物表 `SHOPS` |
| `src/chars.js` | 353 | 54 KB | L1 能力與傷害類型、L7 `WEAP`（武器）、L53 技能 `SKILL`、L86 `FOES`（敵人）、L123 第一層通用天賦 `TALENT` 與主動技能 `CSKILL`、L171 第二層職業專屬 `JTAL`／`JSKILL`、L192 初始配裝 `LOADOUT`、L204 七位劇情角色 `PRESETS`／`JOBS`、L226 第三層訪客 `GUESTS`（含兌換碼雜湊 `rc`）、L288 `MOVES`（敵人招式） |

## 三、劇情與地圖模組（`N` 節點、`EVPOOL` 事件、`XPL` 情境探索）

> **注意**：後期功能常在 `story4_*.js`、`engine_a.js`、`net.js` 對早期節點做載入期修補（覆蓋文字、加選項、掛任務或音效）。查詢某節點最終行為時，請執行 `node tools/audit_deps.cjs --node <代號>`，或透過 `tests/helpers/game-vm.cjs` 讀取執行後的 `N[id]`。

| 檔案 | 行數 | 大小 | 主要段落與行號 |
|---|---:|---:|---|
| `src/story.js` | 468 | 49 KB | 第一章旅館初版骨架：L18 三樓 `A`、L160 二樓 `B`、L197 電梯井 `C`、L227 消防梯 `D`、L261 一樓 `E`、L314 廚房 `F`、L343 地下 `G`、L390 大廳 `I`、L415 初版隨機事件 `EVPOOL`、L451 結局 `END` |
| `src/story2.js` | 283 | 30 KB | 旅館延伸節點：L8 製冰機間、L22 宴會廳、L65 冷凍庫、L100 頂樓 `R`、L131 洗衣房與員工宿舍 `H`、L167 地下停車場 `P` |
| `src/story3.js` | 354 | 45 KB | L1 更多隨機事件；L32 第二章街區：L45 前街 `J`、L101 後巷 `K`、L144 便利商店 `M`、L194 封鎖線 `Q`、L237 地鐵站 `U`、L279 十字路口 `V` |
| `src/story4_hub.js` | 178 | 23 KB | L1 休息點／商人／人性值、L56 保險箱、L73 流浪商人、L82 **街區中樞 `Z`／回旅館 `Y`／北口檢查站 `X`**、L151 撤離結局、L156 天數城市事件 |
| `src/story4_hospital.js` | 617 | 79 KB | L16 消防局、L41 **聖瑪莉醫院三層（`O` 急診、L275 `OF` 四樓、L443 `OB` 地下室）**、L596 配電站 |
| `src/story4_city.js` | 300 | 50 KB | L22 警察局、L72 購物中心、L119 武器店、L151 **A.C.R.U. 營地 `CA` 與基地**、L297 結局 B（搶直升機） |
| `src/story4_infra_lab.js` | 504 | 93 KB | L1 **火力發電廠**、L120 **東岸淨水廠 `WP`**（含水龍頭與 L148 睡覺 8h／小睡 4h 統一轉換）、L223 & L425 **地下研究所（`S1` 除汙閘門、`S2` 研究層、`S3` 收容層）**、L234 回訪旅館階段與專用隨機牌 |
| `src/story4_zones.js` | 237 | 35 KB | L11 舊區域表 `ZONES`（v0.39 起停用留空）、L17 單向路線 `ROUTE`（含 L214 醫院路線）、L37 **黑市商人 `BM` 與三個黑市任務**、L103 街道段搜索、L210 安靜躲藏點接線 |
| `src/story4_hotel_4f.js` | 392 | 42 KB | 旅館四層重製節點與環境規則：L23 三樓「門」、L108 二樓「窗」、L196 一樓「瓦斯」、L290 地下「車」 |
| `src/story4_cards_3f.js` | 932 | 90 KB | 旅館三樓選擇卡牌庫：L1 骨架與一般牌 `AD*`／條件牌 `AE*`、L434 選路與 15 張分段新卡、L760 301 開場事件 `AO*` |
| `src/story4_hotel_xpl.js` | 670 | 77 KB | **整座旅館情境探索設定 `XPL`**：L45 未知客房 `AU*`、L93 301 號房開場、L160 三樓 `XPL.A`、L226 二樓 `XPL.B`、L308 一樓 `XPL.E`、L423 地下 `XPL.G`、L511 電梯井 `XPL.C`、L548 消防梯 `XPL.D`、L591 頂樓 `XPL.R` |

## 四、引擎、連線與介面模組

| 檔案 | 行數 | 大小 | 主要職責與關鍵函式 |
|---|---:|---:|---|
| `src/engine_a.js` | 363 | 48 KB | L1 亂數種子（`RNG`、`reseed`）、工具函式、L37 事件音效標記、L94 遊戲狀態 `G` 與 `newRun`、L175 屬性影響 `statEffects`／`statMod`、L209 建角 `makePlayer`、L247 難度 `DIFF`、L264 素材載入器 `ZC_ASSET_LOADER`（`ZC_ASSET_INDEX` 由 `build.cjs` 注入） |
| `src/engine_b.js` | 333 | 35 KB | L1 音效表（`SFILES`、`SFX_OFFSET`、`SYN` 合成音、`SCUE` 組合槍聲）、L122 戰鬥配樂 `beginEncounterBgm`／`BGM_MIX`、L158 `sfx`／`snd`、L220 擲骰動畫 `dice`／`check`、L306 敘事輸出 `out`／`outMe` |
| `src/engine_c_surv.js` | 724 | 70 KB | L1 生存值與壓力（`loseSan`、`setFear`、`relax`）、L28 `addAlarm`／`alarmRaid`、L74 時間 `passTime`、L156 污染區與廢氣 `toxTime`／`chlorineExposure`／`hspAir`、L207 12 天階段 `STAGES`、L286 搜索 `canSearch`／`deepSearchRes`、L314 **選項代號 `chId`／`usedKey`／`chIdx`（「做過了」記代號）**、L356 節點進入 `enterNode`、L421 察覺徵兆、L487 執行選項 `doChoice`／`doPlain`／`doCheck`／`applyRes`、L518 選項動作音 `optionFoley`、L681 商店 |
| `src/engine_c_explore.js` | 376 | 40 KB | L1 舊區域與單向路線檢視（`buildRoute`／`rtView`）、L116 區域警戒狀態與波次組態（`ALV`／`smallWave`／`bigWave`）、L139 妲爾靈界橋樑 `darBridge`、L181 選擇卡引擎 `dkDraw`、L226 探索主動技能 `exploreSense`／`exploreSearch`、L311 **情境探索引擎（`xpDraw`／`xpNext`）與 L359 多人分頭行動 `xpSplitResolve`** |
| `src/engine_d_combat.js` | 752 | 88 KB | L9 舊存檔轉換 **`migrateG`**、L135 開戰與先制 `startFight`／`rollInit`、L266 警戒亂入 `alarmJoin`、L282 回合結束 `roundEnd`、L301 敵人承傷 `applyDmg`、L321 **四部位傷勢 `wound*` 與抵抗 `resistCheck`**、L411 **玩家攻擊 `attack`／對策 `tactic`／技能 `charSkill`**、L600 指令佇列 `fightAct`／`execAct`、L692 撤離與結束 `evacuatePlayer`／`finishEvacuation`／`endFight` |
| `src/engine_d_foes.js` | 313 | 35 KB | L1 **三陣營全部敵人 AI 與招式結算**：選招與軍方名額、L32 `foeDmg`／`hitFx`／`hurt`、L64 **戰鬥 QTE 與危險檢定（`qteHit`／`hzHit`／`foeHit`）**、L140 隊長指令／索命客／軍方與主回合 `foeAct`、L224 v0.25 五種新敵人（`predAct`／`harvAct`／`qdAct`／`arsAct`／`ohAct`）、L276 陣營互打 `foeVsFoe`／擊殺掉落 `kill`／`foeLoot` |
| `src/engine_d_maggie.js` | 95 | 9 KB | **麥琪專屬機制**：L4 格鬥節奏 `rhyAdd`／`rhyHurt`／`rhySettle`、本能反制 `counterArm`／`counterTry`／`counterHit`、冠軍指虎與外套、律師證專屬鎖 `gearLocked`／`itemLocked`、交涉與談判 `negBonus`、據理力爭 `argueCan`／`argueUse`、介面 `rhyMarkup`／`maggieAbilityRows`、舊存檔 `maggieMigrate` |
| `src/engine_d_items.js` | 268 | 31 KB | L1 背包物品使用 `useItem`、防具穿脫與武器修理 `repair`、L61 失控亂打 `madAct`／復活 `revive`、L98 合成 `craft`、L132 房主多人指令分派 `handle`、L176 **v0.65.0 戰鬥重拍演出（`stgOpen`／`stgWait`）**、L257 妲爾箱中靈護盾 `darStart` |
| `src/qte.js` | 178 | 20 KB | L1 QTE 產生序列 `qteSeq`、本機互動 `qteLocal`、多人同步 `qte`、L70 **隨機意外 `HAZ`／`hazard`**、L142 劇情 QTE／危險檢定／密碼輸入 `storyQte`／`storyHz`／`askCode` |
| `src/net.js` | 392 | 46 KB | L1 Firebase 幽靈／Google 帳號、雲端存檔、多人房間同步 `push`／`pump`、L201 探索紀錄與任務掛載 `acceptCodexQuest` |
| `src/ui.js` | 502 | 63 KB | L1 **五類武器攻擊特效動畫**（`slashAttack`／`bluntAttack`／`pierceAttack`／`arrowAttack`／`gunAttack`）、L365 舞台繪製 `draw`、頂列、敵人卡與傷害飄字、L443 戰鬥選單 `fightMenu` |
| `src/ui_panels.js` | 257 | 35 KB | L1 小隊狀態下拉 `drawDD`、L24 背包／裝備修理／商店／合成／探索紀錄面板 `panel`、L148 **自動存檔 `autoSave`／`dropSave`**、L243 鍵盤快捷鍵 |
| `src/ui_detail.js` | 28 | 3 KB | L1 **詳情視窗**：`shT`（短說明取 `s` 否則 `d`）、`dtBtn`、`showDetail`／`dtBack`、`dtBody`（武器、道具、防具、戰鬥中的武器與角色技能完整說明） |
| `src/scr.js` | 257 | 37 KB | 主選單、建立角色畫面、多人房間大廳、Credits、L208 強制橫向 `layout` 與啟動入口 |
