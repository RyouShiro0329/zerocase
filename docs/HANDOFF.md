# 《零號病例》現況與交接（2026-11-30，Asia/Taipei）

- **目前正式版本**：`v0.75.5／Build 168`（上一版 `v0.75.4／Build 167`；v0.75.5 只有技術債第 3c-2 步，內容不變）
- **架構與角色體系現況（方案 B+、第二階段工程改善、QA-10 可信度結案與三層角色能力體系第一階段皆已完成）**：
  - 唯一可編輯原始碼正本在 `src/`（`version.json`、`manifest.json`、`head.html` 與 **33 個語法獨立完整的 `.js` 模組，全專案單檔皆 ≤ 93 KB（最大是 `engine_d_combat.js` 約 89 KB，劇情檔最大是旅館三樓 `story_hotel_3f.js` 約 74 KB）、零重複頂層宣告；城市、設施、中樞、醫院、事件、旅館都已是「一個地點一個檔案」（旅館三樓太大，切成前後兩個檔），見 `docs/MODULE_MAP.md` 第三節**），43 KB 素材雜湊改由建置時自動注入。
  - 唯一建置指令：`node tools/build.cjs`（檢查一致性：`node tools/build.cjs --check`）；根目錄 `index.html`（`v0.75.5` SHA-256 `d4be4cecc17eeb9cae3ed5a747e1b7e6e75003e5c8f9e82bd7b6e5230150671e`）維持隨 PR 提交以直接服務 GitHub Pages 與既有瀏覽器測試。
  - **三層角色能力體系已上線（`v0.72.0`）**：第一層自訂倖存者（21 個通用天賦 `TALENT` × 17 個通用主動技能 `CSKILL`）、第二層七位具名劇情角色（`PRESETS`：麥琪・雷爾戈、奈勒爾・克勞德；`JOBS` 專屬 `JTAL／JSKILL`：艾琳・貝內特、漢克・霍爾、盧卡・貝里尼、艾德加・貝克、文森特・韋伯）、第三層訪客角色（`GUESTS`：妲爾）。劇情角色立繪（`v0.72.2` 起規格同妲爾）：奈勒爾、麥琪已有（`PRESETS.*.img`，選角頁詳細資料與戰鬥隊員卡片都會顯示，檔名 `img/s_<代號>.webp`、高 560 px 透明 webp）；其餘五位職業角色尚無立繪（`JOBS` 的 `charDetail` 目前有 `!J` 條件不吃 img，做職業立繪時要一併處理）。9,600 局 QA-10 配對與橫向驗證報告收錄於 `docs/BALANCE_THREE_LAYER_V0720.md`。
  - **麥琪・雷爾戈已完整重製（`v0.73.0`，`v0.73.1` 招式改名：破綻判讀、趁勝追擊［連打四下］、破勢重擊；`v0.74.0` 加「困獸之鬥」：低血量多擋 1 點傷害、破綻判讀成功回 2 點生命），是其他六位劇情角色的範本**：規格、逐條核對與「範本檢查表」在 `docs/MAGGIE_SPEC.md`；程式集中在 `src/engine_d_maggie.js`（格鬥節奏、本能反制、交涉加成、據理力爭、台詞、舊存檔遷移）。其餘六位（奈勒爾、五位職業角色）尚未比照：專屬初始裝備、屬性滿配一項、天賦力量類 +1、初始資金 $5 輪到時再做（除非主人說七位一起改）。道具圖示 `knuckles`、`lawid`、`mcoat` 已換成主人核定的正式圖（冠軍指虎、律師證、腰間外套）。質詢、「辨識供詞矛盾」、律師證 NPC 加成等地圖重製後再做。
  - 開發規則統一為 `docs/RULES.md` 與 `docs/MODULE_MAP.md`；相依與測試工具見 `tools/audit_deps.cjs`、`docs/ENGINE_DEPS.md`、`tests/data-schema.test.cjs`、`tests/talent-skill-three-layer.test.cjs` 與 `tests/balance.cjs`（`docs/QA10_RELIABILITY.md`）。

---

## 技術債整理進度（主人 2026-12-01 定案，方案在 Claude 專案 `zerocase/PROPOSAL_TECH_DEBT.md`；整理期間暫停新內容）
- **第 1 步：最終內容快照＋棘輪（2026-12-01 完成，未改遊戲）**
  - `tests/content-snapshot.test.cjs`：所有資料表（`N`、`EVPOOL`、`LV`、`END`、`ROUTE`、`XPL`、道具、武器、技能、敵人、角色等 24 張）的最終內容必須和 `tests/baselines/content/snapshot.json` 一字不差；getter 與 `tx` 在三組固定狀態（開局、旗標全開、第8天停電）各算一次。表內順序、欄位順序也鎖住（`N` 的順序會影響抽牌）。
  - 跨檔案修改棘輪：目前 **398 處**（`tests/baselines/content/patch-layers.json`；N 298、EVPOOL 58、LV 24、ROUTE 15、END 3）。只能減少；新增一處就失敗，減少了要跑 `--update-layers` 往下鎖。比盤點文件的 386 多 12：算法不同（這裡連刪除、只改函式或 getter 原始碼的修改都算；盤點時的腳本沒有留下，無法逐筆對照），以這裡的 398 為準。
  - 工具：`node tools/content-snapshot.cjs`（檢查／`--update-snapshot`／`--update-layers`／`--layers [檔名]`）、`node tools/show-node.cjs <代號>`（節點最終樣子＋每個欄位、每個選項在哪個檔案哪一行定義或修改；其他表用 `LV.A`、`EVPOOL.atm`）。**改任何節點前先跑 show-node。**
  - 內容是刻意改的（之後恢復開發新內容時）：跑 `--update-snapshot`，PR 寫原因。
  - 已知：`story4_cards_3f.js`、`story4_hotel_xpl.js` 有用選項文字找選項的檢查，改到原文會讓整個遊戲載入失敗（盤點的 3 處），第 3 步處理。
- **第 2 步：選項改用固定代號（2026-12-01 完成，`v0.75.1`）**
  - 每個選項都有固定的 `id`（`節點.編號`，例 `A4.2`；編號是第一次寫入時的位置，之後不會跟著變）。執行時產生的：繼續仔細翻＝原代號＋`+`、`$out` 不再找了、`$back`、`$dar`、`$win`／`$win2`、`$run`、選路 `>節點`、搜索點自動加的房間 `>節點`、盤問版偽裝＝原代號＋`q`。
  - 「做過了」`G.used`、快速翻 `G.sq`、搜索點 `G.rs[節點].u` 都記代號（`usedKey`＝`節點[~事件代號]|選項代號`，`chId(c)` 取代號）；投票送 `{a:'vote',k:代號}`，房主用 `chIdx` 換回位置（`a.i` 只留給舊測試相容）。察覺徵兆、上鎖提示還是用位置（同一畫面內有效，不存檔）。
  - 舊存檔：`migrateG` 把結尾是數字的舊紀錄直接清掉（主人定案不轉換）。
  - **新加選項一定要寫 `id`**（同一個節點不能重複），`tests/choice-ids.test.cjs` 會擋。`docs/RULES.md` 的「不要在中間插選項」照方案第 5 步才改。
  - 內容快照基準已更新：只多了 `id` 欄位（拿掉後和第 1 步基準逐字相同）；棘輪仍是 398。
- **第 3a 步：城市、設施、中樞、醫院、事件、地點規則的補丁合併回原處＋依地點分檔（2026-12-01 完成，`v0.75.2`）**
  - 新檔案（舊的 `story3.js`、`story4_hub.js`、`story4_hospital.js`、`story4_city.js`、`story4_infra_lab.js`、`story4_zones.js` 已拆掉）：`story_events.js`（全部隨機事件，照原順序）、`story_street.js`（J K M Q U V＋傑西 M2t＋各段搜索點）、`story_city_hub.js`（Z X Y＋回訪旅館階段）、`story_hospital.js`（O OF OB）、`story_city.js`（L S N T W）、`story_acru.js`（CA BA）、`story_infra.js`（PP WP）、`story_lab.js`（SA SB SC）、`story_blackmarket.js`（BM BQ）。
  - 合併的補丁：各地點入口（Z0 的 21 個選項）、水龍頭、進入動作（Z0、S2、W2、Y0 的 onEnter 合成一個）、黑市三任務的另一頭、盤問版偽裝選項、QTE 改檢定（J2、OE10、PP5）、救人／油槽任務標記（原 net.js）、事件的地點 at 與天數 d1 等。跨檔案修改棘輪 **398 → 340（−58）**。
  - 留給後面的：`story_hotel_patches.js`（從城市檔搬出來、原封不動的旅館補丁與 ROUTE／ZONES 宣告，3b 合併後刪掉）；`rules_sleep.js`（睡覺統一轉換，主人定案歸 3c；開頭有工具產生的節點清單，`tests/rules-sleep.test.cjs` 核對）；`engine_a.js` 音效標記、`engine_c_explore.js` 路線接線（3c）。
  - 主人定案（2026-12-01）：快照只准兩類差異——函式原文（合併包了好幾層的 onEnter）與表內順序（N、LV 的項目位置；EVPOOL 順序不動、同一地點節點的前後順序不動）。工具 `node tools/snapshot-classify.cjs <舊快照>` 分類差異；這次只有 4 個 onEnter 原文、N 與 LV 的排列。
  - 新的檢查（之後每一批都要過）：`tests/replay.test.cjs`＝30 組固定種子重播（每一步的動作、遊戲狀態、全部敘事文字、畫面選項都要和整理前一樣，共 5,742 步）＋每個節點 onEnter／tx 在 24 組狀態下的執行結果一樣（119 個函式）。基準在 `tests/baselines/replay/`，是整理前（v0.75.1）記的；內容刻意改時才用 `node tools/replay-compare.cjs --record` 重記並在 PR 寫原因。
  - manifest 的順序有意義：`story_events.js` 照原事件順序；`rules_sleep.js` 要在所有有睡覺選項的地點檔之後。
- **第 3b 步：旅館的補丁合併回原處＋依地點分檔（2026-12-01 完成，`v0.75.3`）**
  - 新檔案（舊的 `story.js`、`story2.js`、`story_hotel_patches.js`、`story4_hotel_4f.js`、`story4_cards_3f.js`、`story4_hotel_xpl.js` 已拆掉）：`story_hotel.js`（章節、`LV`／`N`／`ROUTE`／`XPL` 宣告、首次旅館 8 張隨機事件、旅館出口結局、`XPMRG`、`hGet`）、`story_hotel_3f.js`＋`story_hotel_3f_scenes.js`（三樓；放一個檔會超過 93 KB，照 N 的順序從 `AW1` 切成前後兩段）、`story_hotel_2f.js`、`story_hotel_1f.js`（一樓＋舊廚房 F、洗衣房與宿舍 H＋大廳 I）、`story_hotel_b1.js`（地下＋停車場 P）、`story_hotel_shaft_roof.js`（電梯井、消防梯、頂樓）。每層的 `LV`、`ROUTE`、`XPL` 都在該層的檔案。
  - 做法：一次性工具（不進倉庫）把整理前遊戲載入完成時每個旅館項目的樣子直接寫成一整個定義；getter、函式原文照抄，它們用到的常數（`GG`、`RM`、`t0` 等）寫在同一個檔案的區塊裡（逐一核對過新舊用到的值相同）。事後用 `Object.defineProperty` 加的 getter（原文 `get(){…}`）改用 `hGet(節點,{欄位:{get(){…}}})` 寫在定義裡；`$` 開頭的常數＝原本就在好幾處共用的同一個物件。原本補丁旁邊的說明搬到它說明的節點前面。跨檔案修改棘輪 **340 → 183（−157）**；剩下的全是 3c（`engine_a.js` 103、`engine_c_explore.js` 70、`rules_sleep.js` 9、`story_hotel_h2_after_sleep.js` 1）。
  - 快照差異：函式原文 3 處（`A6.onEnter` 拿掉包著的空殼、`AUe` 的 `t`／`c` getter 合成一個）＋N、LV、ROUTE 的表內順序；同一地點、同一牌庫 `deck`、同一 `at`、同一 `seg` 的節點先後順序都沒變。
  - 留給 3c：`story_hotel_h2_after_sleep.js`（H2 在睡覺規則轉換之後的兩處修正，必須緊接在 `rules_sleep.js` 之後；3c 把睡覺、小睡選項直接寫在 H2 時合併）；`rules_sleep.js` 檔頭「在旅館三樓以後的檔案之前」那句已過時（3c 一起改）。
  - 主人定案（2026-12-01 15:56）：地圖紀錄的樓層順序這個 PR 接受現狀（A）；改成寫死的順序排進 3c（見下面 3c 待辦）。
  - 第 4 步要量測的旅館舊實驗殘留（只合併、沒刪）：v0.60 選路翻牌的選路格 `AK1`～`AK10`、v0.62 的走廊與搜索卡 `AH`／`ASw`～`ASe`、`_hid` 標記的舊選項、原本的隨機事件格 `B3`／`E3`／`F3`／`H3`／`G3`／`P3`／`C3`／`D3`／`R3`。
- **第 3c 步的分批（主人 2026-12-01 定案）**：
  - **3c-1**：`engine_a.js` 的音效與結果標記（`ZAUD` 表等）、`rules_sleep.js` 的睡覺統一轉換、`story_hotel_h2_after_sleep.js`（H2 在睡覺規則之後的兩處修正）。
  - **3c-2（2026-12-01 完成）**：`engine_c_explore.js` 的路線接線（`buildRoute` 等）。
  - **3c 全部完成後另開一個 PR**：地圖與圖鑑的地點、樓層順序改成明確寫死的順序，不再依賴載入順序（已知 `net.js` 的 `codexState`：替沒有地圖紀錄的舊存檔補地點時照 `N` 的順序走；`mapTree` 依加入順序排地點和樓層，所以分檔後旅館樓層（3b）、城市各地點（3a）的排列都跟著變了）。同時全文搜尋其他「依載入順序決定顯示順序」的地方（走過 `N`、`LV`、`ROUTE`、`END`、`EVPOOL`、`XPL`、`ZONES`、`ITEMS` 等資料表，再拿去顯示或排序的程式），列成清單一起改。要加測試鎖住固定順序，並先截圖前後對照，PR 寫明哪些畫面的排列會變。
  - 做法原則：改成直接寫在原處的資料裡；真的屬於規則型、必須在載入時處理的，明確列為允許項目並寫說明，先給主人看清單再決定；允許項目一律用選項代號 `id` 找選項，不用選項文字比對。
- **第 3c-1 步：音效標記、睡覺轉換直接寫回各地點（2026-12-01 完成，`v0.75.4`）**
  - 音效與結果標記：一次性工具（不進倉庫）在載入時記下 `engine_a.js` 對每個劇情物件加了哪些欄位，直接寫在那個物件字面值的最後面（欄位順序和整理前一樣）：`hs` 86、`audio` 57、`audioFlag` 4、`resist` 4、`audioStop` 1，分散在 14 個地點檔。`WP5b` 的 `onEnter`（原本包一層播送水泵跳停的聲音）合成一個。`engine_a.js` 只留欄位說明（L19）；原本用選項文字、路徑找選項的程式全部拿掉，載入時不會再因為對不上而出錯。
  - 睡覺：9 個節點（`H2 K2 M2t Z2 Z4 Y0 L1 S2 T0`）的睡覺選項直接寫成睡 8 小時（`fat:4`、沒有 `night`、標籤「睡一覺」、`ok.t` 是 `get t(){return slpText(…)}`），後面接 `napC(…)`（小睡一下）。城市各地點的 `sleepC(l,t,x)` 改成直接產生這個樣子（`x`＝這個地點另外加的欄位）。`H2` 的兩處修正（小睡不留在原地、半夜敲門的文字）一起寫進 `story_hotel_1f.js`；`story_hotel_h2_after_sleep.js`、`tools/rule-targets.cjs` 刪掉。
  - `rules_sleep.js` 只剩共用寫法（`SLPING` 等狀態、`wakeLine`、`slpText`、`napC`），不改任何節點，排到所有地點檔之前。`tests/rules-sleep.test.cjs` 改成檢查所有睡覺選項（含以後新加的）都照這個寫法。小睡的代號一律是 `H2.5`（原本轉換時就這樣，代號不能改）。
  - 沒有任何「允許的規則型處理」留下。跨檔案修改棘輪 **183 → 70（−113）**，剩下的全是 `engine_c_explore.js`（3c-2）。
  - 快照差異只有函式原文 10 處（9 個睡覺選項的 `ok.t` getter、`WP5b.onEnter`），計算結果相同；表內順序沒有變。
- **第 3c-2 步：路線接線直接寫回各地點（2026-12-01 完成，`v0.75.5`）**
  - 一次性工具（不進倉庫）比對 `engine_c_explore.js` 載入前後每個節點的差別，直接寫進節點的物件字面值（新欄位接在最後、原有的 `next` 原地改值，欄位順序和整理前一樣）：路線先後的 `next` 62 處（其中 12 處原本寫的是舊的下一張，例如 `B1` 的 `next:'B2'` 改成實際的 `'BXN'`）、搜索點 `sr:1` 7 處、`OF2`（四樓病房走廊）往 401／403／405 的三個選項（代號 `>OF2a`～`>OF2c`）與三間病房的 `next:'OF2'`、上鎖選項的 `lock`／`lockT`／`door`／`nomemo` 6 處（`A4.0`、`A4d.0`、`H1.1`、`G4.1`、`P4.0`、`OF4.2`）。分散在 8 個地點檔。
  - `buildRoute` 只建 `RN`（節點 → 路線地點）對照表，不改任何節點。`ROUTE.lock` 不再套用、只留紀錄（第 4 步量測時一起看要不要拿掉）；以後新的鎖直接寫在選項上。`ROUTE` 的 `seq`、`search`、`lock` 和節點是否一致由新的 `tests/route-wiring.test.cjs` 檢查（鎖用 `lockT` 找選項，不用選項文字）；原本 `buildRoute` 載入時「找不到節點」就讓遊戲載入失敗的檢查也搬到這支測試。
  - **沒有任何「允許的規則型處理」留下。跨檔案修改棘輪 70 → 0。**
  - 快照完全沒有差異（函式原文、表內順序、其他差異都是 0）。
  - `tests/content-snapshot.test.cjs` 的 show-node 檢查：原本用「B1 被 engine_c_explore.js 修改」當例子，現在沒有任何跨檔案修改，改成檢查 `OF2` 的 `next`、`sr`、401 那個選項都列出定義在 `story_hospital.js`、沒有被其他檔案修改。
  - **附帶發現（這次沒改，排進地圖、圖鑑順序那個 PR 一起處理）**：
    - `net.js:255` 用選項文字 `c.l==='看看那扇鐵門'`（`G4`／`Gh`）判斷要不要記地圖紀錄「地下室的厚重鐵門」，選項文字一改就會默默失效；改成用選項代號。
    - `net.js:202` 的 `CODEX_ROUTES` 也是用選項文字列出各地點的出口（例如 `A6` 的「東側樓梯」），同樣會默默失效；一起看要不要改成代號。
    - `engine_c_explore.js` 的 `dkDraw`（L229）、`forkTake`（L267）在遊戲進行中改寫通用牌的 `N[代號].L`（通用牌跟著抽到它的地點）。這不是載入期修改（快照、棘輪看不到），但會改到共用的劇情資料；第 4 步或之後再看要不要改成記在 `G` 裡。
    - `buildZones`：`ZONES` 停用留空，所以不做任何事；裡面還留著用選項文字找上鎖選項的舊程式（`ZONES` 有內容時才會跑）。第 4 步量測時列進清單。
- 下一步：地圖、圖鑑的地點與樓層順序改成寫死的 PR（含上面 net.js 兩項），等主人說開始。
- 之後：第 4 步（量測用不到的內容，列清單給主人）→ 第 5 步（規則改版寫進 `docs/RULES.md`）。

## 下一步開發待辦（依主人排定順序）
1. **選擇卡／情境探索推廣**：旅館情境探索主人玩過確認節奏後，再逐步推進其他城市地點加深（長度不少於旅館）。
2. **輔助道具與天賦技能後續階段**：天賦與主動技能第一階段及三層體系已於 `v0.72.0` 完成；新增輔助道具與優勢／劣勢等機制待本階段實玩穩定後再與主人確認推進。
3. **地下研究所後半＋Boss（雷摩斯・凱德中士）＋真結局**（先與主人討論確認細節，LV 加 `boss:1`）。
4. **第 12 天空襲終局**（`goliath.mp3`／`goliath_loop.mp3` 蓋過所有背景音樂，重寫 `FIRE_END`）。
5. **三陣營未完內容**：梟首（據點先問主人）、零號病例兩階段、作戰指揮官與月台三方戰、劫匪精英；港口運柴油到電廠路線；市電恢復後夜間遭遇；碎片商店骨架、委託、初始資金（掉錢先問主人）。

## 已知擱置或待觀察事項（主人已定案暫緩，勿自行改動）
- **QA 三項既有暫緩（`todo`）**：環境相容 9 組（等地圖重做一併處理）、舊「恐懼完全不顯示數字」測試（現已定案紀錄顯示壓力實際增減 `±N`）、音效對應表缺口（之後慢慢補齊）。
- **偶發紀錄備查**：
  - CI `tests/qte-browser.cjs` 偶爾在 Q13a 結束清理戰鬥（連點普攻 60 下）時因連續未命中逾時，重跑即過。
  - 早期雙人醫院 OE11 戰鬥偶發一次 `reading 'w'` 未重現（看到時記 `e.stack`）。
- **待主人實機確認**：網站版 Google 帳號登入（手機、電腦各按一次）與 Android 實機體驗；合成音（`ng`、`fumble`、`miss`）與強光 `click` 等主人試聽後再調。

- **詳情視窗已上線（`v0.75.0`）**：`src/ui_detail.js`；列表用資料的 `s`（短說明，沒有就用 `d`），完整說明在「詳情」。新增超過 40 字的技能或道具時，要補 `s`（≤32 字），`tests/item-detail.test.cjs` 會檢查。合成頁材料格尚未加詳情。

- **基準截圖快速檢查（`.github/workflows/ui-baseline.yml`）**：改到畫面後，推 `feat/`、`fix/`、`ci/` 分支會自動跑「固定版面與基準截圖」約 1～2 分鐘；失敗時到 Actions 下載 `ui-actual`（實際截圖＋報告），確認畫面正確再換進 `tests/baselines/ui/`、更新 `manifest.json` 的 `indexSha256`，之後才等完整測試，避免整輪完整測試（約 25 分鐘）因基準失敗而重跑。不取代完整測試。
