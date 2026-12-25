# 內容快照、重播與戰鬥基準的操作說明

規則在 `docs/RULES.md` 三之二（第 7、8、10、12 條）。這份只寫**怎麼做**：指令、檔案在哪、證明鏈怎麼接。各工具的完整用法寫在檔案開頭的註解。

**共同原則：不准為了讓測試通過去改基準、快照、重播紀錄。** 每一次更新基準，PR 都要逐項說明原因。

## 〇、刻意改動造成基準不同時（2026-12-07 主人定案）
1. 先停下來，逐項列出要換的基準和原因，回報主人；主人核准前不換。
2. 畫面基準（`tests/baselines/ui/`）：每一張都附舊圖、新圖給主人看。
3. 主人核准後，只換核准的那幾項，其他基準維持不動。
4. 重播、函式效果基準照本文件第二、三節逐項說明、封存、接證明鏈，不准直接重記。
5. 固定版面截圖要涵蓋 844×390、393×690、1280×720。

## 一、內容快照與跨檔案修改棘輪
- 基準檔：`tests/baselines/content/snapshot.json`（所有資料表的最終內容）、`tests/baselines/content/patch-layers.json`（跨檔案修改清單）。測試：`tests/content-snapshot.test.cjs`。
- `node tools/content-snapshot.cjs`：檢查兩者。
- 內容是**刻意改的**：`node tools/content-snapshot.cjs --update-snapshot`，PR 寫原因。
- 跨檔案修改棘輪是 0，測試的上限 `CEILING` 也是 0：新增任何一處跨檔案修改都會失敗，手改基準檔也一樣會失敗。`--update-layers` 只在搬檔、改檔名（總數不變）時用，數量變多會拒絕。
- 看某個節點的完整定義與出處：`node tools/show-node.cjs <代號>`（其他表用 `LV.A`、`EVPOOL.atm` 這種寫法）。
- **同一個檔案內「定義完再改」的補丁**（2026-12-02 起）：基準 `tests/baselines/content/same-file-patches.json`，測試 `tests/same-file-patches.test.cjs`，判定方式寫在 `tests/helpers/same-file-patches.cjs` 開頭。一筆＝「表.代號.欄位路徑 ← 檔案」；寫在定義字面值裡的 `hGet` 不算，定義完以後在同一個檔案加 getter 合法、只列出不計數。`node tools/content-snapshot.cjs --same-file [檔名]` 列出清單與行號；變少了（或只是搬檔、改檔名）跑 `--update-same-file` 往下鎖，數量變多會拒絕。2026-12-02 是 58（`chars.js` 敵人的 `weak`／`res` 28、`qte.js` 隨機意外的 `woundDt`／`st`／`dc` 30）。

### 純整理（玩家看到的內容不變）
1. 先盤點依表內順序在跑的程式：`N` 的順序影響抽牌、`EVPOOL` 的順序影響抽事件。這些由 `tests/order-lock.test.cjs` 鎖住，快照抓不到。
2. 整理前先留一份舊快照，整理後跑 `node tools/snapshot-classify.cjs <舊快照.json>`。只准兩類差異：**函式原文**（合併後原始碼寫法不同，計算結果相同）、**表內順序**（`N`、`LV`、`ROUTE`、`END` 的項目位置）。`EVPOOL` 的順序、同一個地點的節點先後、欄位順序、選項順序都不准動。
3. 通過後才 `--update-snapshot`，PR 附上分類結果。

### 刪內容
1. 先用 `node tools/reach-measure.cjs`（約 22 分鐘；`--quick` 約 5 秒）量測，列清單給主人逐項同意。要留作素材的先封存到 `docs/archive/`。
2. 被刪的路徑（和只刪掉的函式原文片段）逐項寫進 `tests/baselines/content/removals/<名稱>.json`（格式見 `tools/snapshot-classify.cjs` 開頭）。
3. `node tools/snapshot-classify.cjs <刪除前的快照.json> --removed tests/baselines/content/removals/<名稱>.json` 證明除此之外沒有其他差異，再 `--update-snapshot`。
4. 被刪的選項、事件、節點代號加一組在 `tests/baselines/retired-ids.json` 最後面（版本、刪除清單）。`tests/retired-ids.test.cjs` 會拿倉庫裡的快照基準、基準分支（`origin/main`）的快照基準和現在的遊戲比，刪了沒登記就失敗；現在的代號用到清單裡的也失敗。

## 一之二、依資料表順序在跑的遊戲行為

> 原文搬自 `docs/HANDOFF.md`（2026-12-07，commit `67c5995`）。會過時的版本號、SHA-256、檔案大小與數量已改成查詢方法；原文與當時的數字在 `docs/archive/handoff/2026-12.md`。

- **依資料表順序在跑的遊戲行為（主人 2026-12-01 要求鎖住；這次不改行為）**：`tests/order-lock.test.cjs` 把目前的順序寫死，以後搬檔案、分檔、改表順序時會失敗；真的要改順序要先問主人。**標【N】的是依 `N` 的表內順序**——內容快照把 `N`、`LV`、`ROUTE`、`END` 的表內順序列為允許的差異（`tools/snapshot-classify.cjs` 的第二類），快照抓不到，只有這支測試會擋：
  1. 【N】妲爾「靈界的橋樑」指路（`engine_c_explore.js` `restNodes`）：照 `N` 的順序列休息點（數量與清單以 `tests/order-lock.test.cjs` 為準），同一個地點有好幾個去過的休息點時挑第一個。
  2. 【N】選擇卡牌庫（`engine_c_explore.js` `dkList`）：照 `N` 的順序把有 `deck` 的牌分進牌庫（牌庫清單以 `tests/order-lock.test.cjs` 為準；旅館通用牌 hotel 在第 4 步刪除 PR（一）刪掉），抽牌時照這個順序配權重抽。
  3. 隨機事件候選（`engine_c_surv.js` `evCands`）：照 `EVPOOL` 的順序（全部在 `story_events.js`，清單以 `tests/order-lock.test.cjs` 為準；第 4 步刪除 PR（二）刪掉第一章 36 張，剩下的先後順序不變）。`EVPOOL` 順序在快照裡不是允許差異，這裡再鎖一次。存檔記事件代號，刪事件不會讓其他事件的紀錄錯位，但順序仍影響同一個種子抽到哪一張。
  4. 撿材料（天賦「拾荒者」、探索主動技能「搜索」）：`Object.keys(ITEMS)` 篩出的材料順序；`ITEMS` 由 `items.js` 定義，`story_infra.js` 另外加了 `gloves`、`diesel`、`tapraw`。
  - `LV`、`ROUTE`、`END` 目前沒有任何遊戲行為依表內順序在跑（`buildRoute` 只建對照表、`merchOk` 只收集合、`codexState` 補地點已改成固定清單）。

## 二、重播基準（`tests/baselines/replay/replay.json`）
- 30 組固定種子，每一步的動作、遊戲狀態 `G`、全部敘事文字、畫面選項都要和基準相同。測試：`tests/replay.test.cjs`。比對：`node tools/replay-compare.cjs`（`--only N` 只跑一組；`--html 檔 --dump 資料夾` 寫出每一步找差異）。
- **重記只限差異已逐項解釋清楚的情況**，步驟：
  1. 舊基準（含 `fn-effects.json`）**不再複製**（2026-12-07 起，見下面「二之二」）：用 `node tools/archive-ref.cjs <commit> tests/baselines/replay/replay.json` 產生 git 紀錄（`{commit, 路徑, sha256}`，再加 `名稱`），寫進 `chain.json`；commit 必須是目前測試版本（HEAD）的祖先（見二之二）。**不准覆蓋已有的紀錄**。前一段的新基準原本寫 `replay.json`，接新的一段時改成指向它的 git 紀錄（`archive-ref --find`），內容不變。
  2. 用 `tools/replay-diff.cjs` 對新、舊兩份 `index.html` 逐步說明差異，只接受下面四種：
     - `drop`（預設）：畫面選項清單少了看不到的選項（`--drop-choice 代號,…`）。
     - `ev-id`：`G.ev`／`G.evSeen` 從「第幾張」換成事件代號（`--ev-order`）。
     - `rain-until`：**只適用 v0.82.1**（事件雨從 90 分鐘改成 360 分鐘，主人 2026-12-07 定案；舊的一邊必須是 v0.82.0、新的一邊必須是 v0.82.1，工具擋下其他版本，`chain.json` 只能有一段、寫 `適用版本`）。步數必須相同；每一步相同，或舊紀錄的 `G.weatherOverride` 是事件雨（kind `rain`）、`until` 加 270 分鐘後雜湊完全等於新的那一步。天氣本身不寫進存檔（自然天氣全改成下雨，30 組逐步相同），所以不會有其他差異。
     - `seed`：同一份遊戲，對照組對正式版，只差在事件裡的子種子（技術債第 4 步刪除 PR（二）用過；v0.76.0 已連同對照組工具刪掉，`archive/` 的證明檔保留）。
     - `drop-field`：`G` 少了幾個欄位（`--drop-field 欄位,…`）。
     - `combat-rule`：**只適用 v0.76.0**（骰子與連擊規則，主人 2026-12-02 選 A 並收緊；工具擋下其他版本，`chain.json` 只能有一段、寫 `適用版本`）。新版裝記錄鉤子逐步記下實際觸發的規則；每一步相同、或只差死掉的敵人血量是負數（換回 0 後相同），第一個實質差異的那一步新版必須實際觸發第 2、3、4 條。以後改戰鬥規則要另外跟主人定差異說明的方式，不能沿用。
     - `hoteltext`：**旅館文字改寫 T-021 三個 PR 共用**（主人 2026-12-10 選 A），只適用 `tools/replay-diff.cjs` 的 `HT_PAIRS` 列的舊版→新版（一個 PR 一組，下一個 PR 加一組；`chain.json` 每一組版本只能一段、寫 `適用版本`，範圍要和 `HT_PAIRS` 一致）。步數相同；每一步相同，或動作、節點、遊戲狀態 `G`、畫面選項的代號與數量完全相同，只差在敘事紀錄的某幾行或選項文字，而且每一行的舊文字、新文字剛好是兩份成品**同一個內容路徑**上的字串（「文字白名單」：範圍內節點的 `t`／`l`／`n`／`peek`，以及它們的函式用到的常數字串；檢定能力、選項小字、代號、去向、敵人名稱一律不算文字）。改到選項數量、數值、旗標、旅館以外的文字一律算沒有解釋，要另外跟主人定。
       - **「動作欄」規則（v0.87.3，主人 2026-12-11 核准，只給 `HT_PAIRS` 的 v0.87.2→v0.87.3 那一組）**：測試機器人選到的選項，文字會原樣出現在動作欄（`選項 N 文字`）和劇情紀錄的選擇那一行（`▸ 文字`）。這兩處和畫面選項文字用同一條規則、同一份白名單：只認停車場 P4.3 這一對舊字新字（`N.P4.c[3].l`），同一格、整句剛好是那一對才算相同；舊的一邊綁 v0.87.2 成品的 SHA-256。存檔 `G` 照舊必須完全相同。其他組沒有這條規則（差異檔帶了就失敗）；再加一對要主人另外核准。
     - `codex-ch`：**只適用 v0.87.2**（T-024 圖鑑只記選項代號，主人 2026-12-11 定案；舊的一邊必須是 v0.87.1 的成品、SHA-256 固定在 `CXC_OLD_SHA`，新的一邊必須是 v0.87.2，工具擋下其他版本與別份成品，`chain.json` 只能有一段、寫 `適用版本`）。只換表示法、沒有任何放行：步數相同；每一步相同，或把舊紀錄 `G.codex` 的版本 3 換成 4、`places` 裡每個 `label`（抄進存檔的選項文字）換成 `ch`（選項代號）之後，雜湊完全等於新的那一步。代號從舊成品的路線表（`CODEX_ROUTES` 列的選項）找「同一個路口、同一個去向、文字一模一樣」的選項，剛好一個就用它；有兩個以上（全遊戲只有街區 `Z0.8`／`Z0.9`「到北口檢查站」）照舊紀錄那一步的畫面（第一個看得到、能選的）或出現條件對旗標判定，判定不了就算沒有解釋，不看新紀錄。差異檔每一步只記換了幾條（不准有別的欄位），每一組另外列出換過的路線。以後改存檔格式不能沿用，要另外跟主人定。
     - `fight-reading`：**只適用 v0.87.5**（開戰前先按「繼續」，主人 2026-12-11 定案；獨立工具 `tools/fight-reading-diff.cjs`，比照第六節 v0.76.2 閱讀節奏的嚴格對照；舊的一邊必須是 v0.87.4 的成品、SHA-256 固定在 `FR_OLD_SHA`，新的一邊必須是 v0.87.5，工具擋下其他版本與別份成品，`chain.json` 只能有一段、寫 `適用版本`）。沒有任何放行：新、舊用相同種子、相同決策逐步對照，每個舊步對到新版的一步，或兩步（舊版那一步直接開戰，新版先停在 `G.gw.fight`、下一步按「繼續」）；對到的最後一步，完整 `G`（只把沒有等待的 `gw` 未設／`null` 統一）、亂數狀態 `RSTATE`、畫面選項、這一步打出來的每一行敘述都必須相同；結局與錯誤相同；新版不准有尾端多出來的步驟。以後改流程不能沿用，要另外跟主人定。
     - `hotel-risk`：**只適用 v0.87.9**（T-019 旅館牌庫零風險選項加代價，主人 2026-12-11 定案並逐條收緊；獨立工具 `tools/hotel-risk-diff.cjs`；舊的一邊必須是 v0.87.8 的成品、SHA-256 固定在 `HR_OLD_SHA`，新的一邊必須是 v0.87.9，工具擋下其他版本與別份成品，`chain.json` 只能有一段、寫 `適用版本`）。只有第 21 組可以不同，其他 29 組必須逐步相同。第 21 組：步數、結局相同；每一步的動作、節點、階段、畫面選項相同；`G.alarm` 每一步只准「新＝舊」或「新＝舊＋1」；`G.zal` 區域與鍵相同，只准各區的 `v` 差 0 或 1、`w3` 舊 0 新 1（而且只在「新版提早預告的那一步」到「舊版出現預告的前一步」之間），其他鍵（`t`、`roused`、`big`、`rn`、`w6`、`qh`）必須相同；`G` 其他欄位完全相同；整份敘事紀錄逐行配對，只准 ED10.0 的舊字對新字、「警戒 N／10」新的 N 剛好是舊的 N＋1、新版多一行「警戒 1／10」；警戒到 3 的預告（`ZWARN` 三句隨機抽一句、一個區域一次）只准「提早」：新版先多出一句，舊版後來才出現的那一句新版不再出現，一對一；亂數狀態每一步相同，只有一邊出現預告的那一步可以不同，而且剛好差一次抽取（`RSTATE` 差 `0x6D2B79F5`，出現預告的那一邊多抽一次），下一步必須恢復相同；第一個不同的步驟必須是測試機器人選了 ED10.0 的那一步。以後改內容不能沿用，要另外跟主人定。
     - `hospital-1f`：**只適用 v0.88.0**（醫院 PR 1 急診改成情境探索，主人 2026-12-15 核准「新增只適用這一版的嚴格說明」；獨立工具 `tools/hospital-1f-diff.cjs`；舊的一邊必須是 v0.87.10 的成品、SHA-256 固定在 `H1_OLD_SHA`，新的一邊必須是 v0.88.0，工具擋下其他版本與別份成品，`chain.json` 只能有一段、寫 `適用版本`）。每一組在第一個不同的步驟之前逐步相同；第一個不同的步驟做完兩邊都停在急診入口 `O0`，動作、階段、亂數狀態、畫面選項、整份敘事紀錄相同，遊戲狀態 `G` 只差 `xp`（兩邊拿掉 `xp` 後完全相同；新版的 `xp` 是急診的、`L` 是 `O`、只走過 `O0`，舊版沒有急診的 `xp`）；之後內容改了，不再逐步比對。沒有走進急診入口的組必須逐步相同、結局相同。以後改內容不能沿用，要另外跟主人定。
     - `hospital-2f`：**只適用 v0.89.0**（醫院 PR 2 二樓做好、一樓樓梯往上改接二樓，主人 2026-12-15 核准「新增只適用這一版的嚴格說明」並選比 hospital-1f 更嚴的版本；獨立工具 `tools/hospital-2f-diff.cjs`；舊的一邊必須是 v0.88.0 的成品、SHA-256 固定在 `H2_OLD_SHA`，新的一邊必須是 v0.89.0，工具擋下其他版本與別份成品，`chain.json` 只能有一段、寫 `適用版本`）。每一組在第一個不同的步驟之前逐步相同；第一個不同的步驟必須是走進一樓樓梯間 `OE13` 的那一步；從那一步起到測試機器人往上走之前，舊紀錄只照白名單換四種寫法（樓梯間本文指標那一句、`OE13.0`／`OE13.1` 的選項文字、地圖紀錄從 `OE13` 看到還沒去過的出口 `O2`→`OS0`、救護車道選項最後多一格看不到的 `Orv.4`），換完的逐步雜湊必須完全等於新紀錄；往上走的那一步必須在 `OE13`／`OE14`、選的是舊版往上的 5 個選項之一，做完舊版到四樓、新版到二樓，或兩邊都還在原地、都開打；之後二樓是新內容，不再逐步比。沒有往上走的組換字後一路相同到最後、步數與結局相同。
     - `hospital-3f`（只適用 v0.90.0）、`hospital-4f`（只適用 v0.91.0）：規則見第十七、十八節與工具開頭的說明。
     - `hospital-b1`：**只適用 v0.92.0**（醫院 PR 5 地下室改成情境探索，主人 2026-12-25 核准；獨立工具 `tools/hospital-b1-diff.cjs`；舊的一邊必須是 v0.91.0 的成品、SHA-256 固定在 `B1_OLD_SHA`，新的一邊必須是 v0.92.0，工具擋下其他版本與別份成品，`chain.json` 只能有一段、寫 `適用版本`）。規則見第十九節；以後改內容不能沿用，要另外跟主人定。
     - `street-jv`：**只適用 v0.93.0**（街區 PR 1 前街、十字路口改成情境探索，主人 2026-12-25 核准；獨立工具 `tools/street-jv-diff.cjs`；舊的一邊必須是 v0.92.1 的成品、SHA-256 固定在 `JV_OLD_SHA`，新的一邊必須是 v0.93.0，工具擋下其他版本與別份成品，`chain.json` 只能有一段、寫 `適用版本`）。規則見第二十節；以後改內容不能沿用，要另外跟主人定。
     - `street-km`：**只適用 v0.94.0**（街區 PR 2 後巷、便利商店改成情境探索，主人 2026-12-25 核准；獨立工具 `tools/street-km-diff.cjs`；舊的一邊必須是 v0.93.0 的成品、SHA-256 固定在 `KM_OLD_SHA`，新的一邊必須是 v0.94.0，工具擋下其他版本與別份成品，`chain.json` 只能有一段、寫 `適用版本`）。規則見第二十一節；以後改內容不能沿用，要另外跟主人定。
     - `street-qu`：**只適用 v0.95.0**（街區 PR 3 封鎖線、地鐵站改成情境探索，主人 2026-12-25 核准；獨立工具 `tools/street-qu-diff.cjs`；舊的一邊必須是 v0.94.0 的成品、SHA-256 固定在 `QU_OLD_SHA`，新的一邊必須是 v0.95.0，工具擋下其他版本與別份成品，`chain.json` 只能有一段、寫 `適用版本`）。規則見第二十二節；以後改內容不能沿用，要另外跟主人定。
     - `hotelchoice`：**只適用 v0.86.0**（旅館文字改寫 PR 2 加選項，主人 2026-12-10 選 A；兩邊都必須是 v0.86.0，舊的一邊必須是「只改文字的那一份」成品、SHA-256 固定在 `HCH_OLD_SHA`，工具擋下其他版本與別份成品，`chain.json` 只能有一段、寫 `適用版本`）。白名單＝這次新增的 9 個選項代號（`HCH_IDS`；新的一邊每個都要有、舊的一邊都不能有）。每一步相同；或動作、節點相同，畫面選項拿掉白名單代號（徵兆提示改用代號對齊並拿掉白名單）後雜湊完全相同；第一個還是不同的步驟，兩邊都是選選項、新版上一個畫面拿掉白名單後和舊版畫面的選項代號一模一樣，而且新版選了白名單選項或兩邊選到不同的選項（畫面多了選項，測試機器人抽籤的範圍變了），之後連帶不同。以後加選項不能沿用，要另外跟主人定。
     - `window301`：**只適用 v0.78.0**（301 窗戶捷徑，主人 2026-12-06 選 A；舊的一邊必須是 v0.77.0、新的一邊必須是 v0.78.1，工具擋下其他版本，`chain.json` 只能有一段、寫 `適用版本`）。每一步相同；或動作相同、只差在 v0.78.0 白名單（新增旗標 `sawfireescape`、`rd_rwin` 0→1、四段改寫的固定文字、A6 規則提示換句、窗戶選項 `A1w.2`／`A1w.3`／`A6.3`／`A6.4`／`$win`／`$win2` 以及指向它們的徵兆提示），套用後雜湊完全相同；第一個動作不同的步驟，新版必須是在上一個畫面選了上述窗戶選項，之後連帶不同。以後的內容改動不能沿用。
  3. 結果（`--out`）用 `tools/archive-slim.cjs` 的 `slim()` 瘦身後放進 `archive/`（完整版先 commit、合併進 main，記成這一段的「差異完整版」），在 `archive/chain.json` 加一段（舊基準 → 差異說明 → 新基準）。`tests/replay.test.cjs` 檢查整條鏈接得上，最後一段的新基準就是現在的 `replay.json`。
  4. 有任何解釋不了的差異，就停下來回報，不重記。

## 二之二、封存做法：指向 git 紀錄（主人 2026-12-07 定案，HANDOFF T-013）
- **為什麼**：`archive/` 5 天內從 7.7 MB 長到 22 MB，大部分是複製的舊版 `index.html`、`replay.json`，這些本來就在 git 歷史裡；main 已禁止強制推送，歷史不會被改寫，可以當作封存。
- **紀錄格式**：`chain.json` 每一段的 `舊基準`、`新基準`、`舊成品`、`新成品`、`函式效果舊基準`、`函式效果新基準` 寫 `{"名稱":"v0.77.0/index.html","commit":"<40 碼>","路徑":"index.html","sha256":"<64 碼>"}`；現在用的寫字串 `replay.json`／`fn-effects.json`。`名稱` 是原本封存的資料夾路徑。不在鏈上、測試要用的寫在 `其他封存檔`（附 `用途`）；每個 PR 要用的列在 `每個PR要用的封存檔`。
- **產生紀錄與每個 PR 的檢查：commit 必須是目前測試版本（HEAD）的祖先**（2026-12-07 主人改，原本要求已在 main 裡）。一個 PR 可以引用本 PR 較早的 commit：**差異說明的完整版放在本 PR 較早的 commit、瘦身檔放後面的 commit**，`差異完整版` 指向較早的那個 commit；別的分支上的 commit 一律拒絕。main 只准一般 merge（不用 squash），PR 的 commit 合併後一定在 main 裡；**每週完整驗證照舊要求是 `origin/main` 的祖先**（`tests/archive-chain-full.cjs`、`archive-fetch --check-main`）。`node tools/archive-ref.cjs <commit> <路徑>` 產生紀錄，不是 HEAD 祖先就拒絕，淺層 clone 判斷不了也拒絕；`--find <檔案>` 在 main 歷史裡找內容相同的檔（優先原本的位置），並印出它來自哪個 PR 的合併。
- **取檔**：測試用 `tests/helpers/archive-git.cjs`（`AG.load([名稱…])`、`AG.json(紀錄)`）：`git cat-file` 取出、**先驗 SHA-256，不符就失敗**，寫到暫存資料夾給要檔案路徑的工具。本機缺 commit：寫「未測試」，原因寫要先跑 `node tools/archive-fetch.cjs --pr`；CI（`CI=true`）直接失敗。
- **CI 取得舊 commit**（2026-12-08 改，主人選 A）：完整測試的主體工作用完整歷史（`actions/checkout` 的 `fetch-depth: 0`；「取得比對基準」那一步的 `git fetch` 不加 `--depth`，否則完整歷史會變回淺層），再跑 `node tools/archive-fetch.cjs --pr`：被引用的 commit 都已經在，直接把每個檔取出來驗 SHA-256，接著確認整條鏈引用的每個 commit 都是 HEAD 的祖先。**不再用任何 `--filter`、`--depth` 補歷史**：原本的做法（`--depth=1 --filter=blob:none` 抓個別 commit，再 `--filter=tree:0 --unshallow` 補 commit 紀錄）在 CI 的 git 2.56.1 上當掉（`BUG: builtin/pack-objects.c … should_include_obj`），只用 `--filter=tree:0 --unshallow` 也一樣。本機淺層 clone 由 `archive-fetch` 用不加過濾的 `git fetch --no-tags --unshallow origin` 補成完整歷史，還缺的 commit 用 `git fetch --no-tags origin <sha…>` 抓（`tests/archive-fetch.test.cjs` 檢查，含反向：別的分支的 commit 一定判斷成不是 HEAD 祖先）。`tests/helpers/ci-contract.cjs` 擋「主體工作拿掉這一步或放到測試之後」「拿掉 `fetch-depth: 0`」「主體工作的 `git fetch` 加 `--depth`／`--filter`／`--unshallow`」。
- **兩層驗證**：
  - 每個 PR（`tests/replay.test.cjs`）：整條鏈的結構（`tests/helpers/archive-chain.cjs` 的 `structure()`：紀錄格式、段與段接得上、子種子前面接對照組、combat-rule／window301／rain-until 只能一段並綁版本、drop-field 欄位、每段都有完整版）＋最新一段的 `segment()`／`fnSegment()`。`tests/archive-chain.test.cjs`：最新一段的竄改案例全部擋下、取檔驗 SHA-256、`archive-ref` 與證明鏈拒絕不在 HEAD 歷史裡的 commit（反向檢查：別的分支的 commit 一定失敗；本 PR 較早的 commit 通過）、整條鏈引用的 commit 都是 HEAD 的祖先（`headAncestry`；本機淺層 clone 寫未測試、CI 失敗）、測試用到的封存檔都在 `--pr` 清單、結構反向案例。
  - 每週日台北 04:17＋手動觸發（`.github/workflows/archive-chain.yml`，完整歷史）：`node tools/archive-fetch.cjs --all --check-main`，再 `node --test tests/archive-chain-full.cjs`：每一段、瘦身檔＝從完整版推出來的、每個 commit 都是 main 的祖先、檢查力對照（`tools/archive-equivalence.cjs`）。檔名不是 `*.test.cjs`，`run_all.sh` 不會在 PR 跑它。
- **差異說明檔瘦身**（`tools/archive-slim.cjs`）：拿掉可以從基準推出來的「刪除前／刪除後逐步雜湊」、頂層「差異清單」（要看用 `node tools/archive-slim.cjs --list <差異檔>`）、函式差異的完整結果陣列（換成每個函式的總雜湊）；reading-pace 的逐步證明拿掉「舊雜湊／新雜湊」，成對雜湊兩邊相同只存一個值（不同就存兩個，測試擋下）。不同的步驟、每一步的說明、總雜湊都保留。檢查改成「基準總雜湊＝逐步雜湊接起來的 SHA-256」「差異檔總雜湊＝基準總雜湊」「從兩份基準算出哪些步驟不同，必須和差異檔列的完全一致」。
- **檢查力相同的證明**：`node tools/archive-equivalence.cjs` 把同一組 20 種竄改丟給舊檢查（PR #142 合併時的 `tests/replay.test.cjs` 原文，讀完整檔）與新檢查，7 段共 86 項兩邊都擋下、沒竄改兩邊都通過；結果在 `docs/qa/archive-git/equivalence.md`。
- **轉換紀錄**（2026-12-07）：每個 commit 都來自 PR 的合併：`d80337a` #111、`5304fdf` #117、`2451ba0` #118、`535dc37` #119、`8992d2b` #127、`92d4445` #128、`7a4a913` #129、`8b1a7ad` #135、`a0b6dec` #136、`3ff8fcd` #142（瘦身前的完整差異檔）。對應的名稱見 `chain.json`；`tests/archive-chain-full.cjs` 每週印出同一份對照。
- `archive/v0.75.7/evpool-order.json` 不是複製檔（`tools/replay-diff.cjs` 直接讀的資料），留在倉庫。

### v0.76.0 戰鬥差異工具的固定測試素材（主人 2026/12/03 定案）
- 封存名稱 `v0.76.0/index.html`（2026-12-07 起只留 git 紀錄 `8992d2b:index.html`，見二之二）；SHA-256 必須為 `567419cf6da98112b69354f1660f74702e66cf8a53e328f0684a23f1803f8b8d`。`tests/replay-diff-combat-rule.test.cjs` 載入前先驗雜湊，不對立即失敗。
- 三個歷史測試只讀這份成品，不讀目前根目錄 `index.html`。第三個「對照」的總雜湊只比既有 `archive/v0.76.0-combat-rule-diff.json` 的 `刪除後總雜湊`，不比會隨未來版本更新的 `replay.json`。
- 所有原斷言、三個測試段落、反向案例、工具「只適用 v0.76.0」限制都保留；不重記或覆蓋任何既有基準。修正與音效整合分成兩個 commit。
- 本次用目前 v0.76.1 執行三項皆通過；暫存副本實際執行 `release.py patch` 到 v0.76.2 後三項仍通過。記憶體內竄改封存一個位元組會被 SHA-256 擋下，磁碟封存沒有修改。

## 三、函式效果基準（`tests/baselines/replay/fn-effects.json`）
- 每個節點的 `onEnter`／`tx` 在 24 組固定狀態下的執行結果。由 `tests/replay.test.cjs` 檢查。
- **預設不准重記。** 主人明確允許時，用 `node tools/fn-effects-diff.cjs --old 舊.html --new 新.html --base 舊基準.json --drop-field … --save-new 新基準.json`（旗標清單沿用舊基準，測的狀態完全一樣），同樣封存舊基準、接進證明鏈。v0.78.0 301 窗戶捷徑用 `--kind window301`（只適用舊 v0.77.0／新 v0.78.1，只允許 `A6.onEnter` 不同，而且只差在 A6 規則提示換句），見第七節。
- `node tools/replay-compare.cjs --record` 只寫 `replay.json`，**拒絕寫 `fn-effects.json`**（2026-12-02 起；`tests/replay-record.test.cjs` 擋）：照現在的原始碼重抓旗標清單，刪掉程式時清單一變，所有狀態都跟著變。要重記函式效果只能用上面的 `fn-effects-diff.cjs --save-new`。

## 三之二、遊戲進行中不寫共用資料表
- `tests/runtime-tables.test.cjs`：照重播基準的 30 組一模一樣跑一次（步數要和 `replay.json` 相同），開局後、每一局跑完，共用資料表都要和剛載入時逐項相同；不同時自動逐步重跑，寫出第幾組、第幾步、哪個路徑。
- 比對哪些表：`tests/helpers/content-vm.cjs` 的 `TABLES`（和內容快照同一份）＋`tests/helpers/runtime-tables.cjs` 的 `EXTRA`。新增資料表加進 `TABLES` 就會一起涵蓋。
- 已知限制：一局之內改了又改回去的抓不到（每一步都比要多約 90 秒，所以只比開局後和跑完）。

## 四、固定種子戰鬥基準
- `tests/combat-characterization.test.cjs` 的 `GOLDEN`（6 組固定種子戰鬥）要維持；改到戰鬥或亂數、真的要改基準時，照重播的原則逐項說明。

## 五、只為證明舊版行為而存在的工具
- 目前沒有。`tools/legacy-ev-seed.cjs`、`tests/combat-characterization.test.cjs` 的 `LEGACY_SEED_GOLDEN` 和用它的那一段測試、`tools/replay-compare.cjs --legacy-ev-seed`、`tools/replay-diff.cjs` 的 `--kind seed`／`--old-legacy-ev-seed`／`--new-legacy-ev-seed`：v0.76.0 改了戰鬥規則，對照組實際跑出來和 v0.75.7 的基準對不上，照這一條在同一個 PR 刪掉（`--kind ev-id` 用的 v0.75.7 事件順序改由 `replay-diff.cjs` 直接讀 `archive/v0.75.7/evpool-order.json`）。
- 保留到它第一次因為刻意改動（例如改了 `doChoice`／`reseed`）而對不上為止，在那個 PR 一起刪掉，逐項列在 PR。`archive/` 裡的證明檔永久保留（差異說明檔已瘦身，完整版在 git，見二之二）。
- **不准為了讓它繼續通過去改它的舊基準。**

## 六、v0.76.2 閱讀節奏的嚴格對照（主人於 PR #129 開發對話核可）
- （2026-12-07 起舊檔只在 git：先用 `AG.file('v0.76.1/index.html')` 等取出到暫存檔）`node tools/exploration-reading-diff.cjs --old <v0.76.1/index.html> --new <v0.76.2/index.html> --base <v0.76.1/replay.json> --out <差異.json> [--save-new <新版紀錄.json>]`。
- 只適用這兩個歷史版本，不對未來根目錄成品綁版本。舊成品 SHA-256 固定 e95df50d9364ca89f5a8acdf4adc731c173b5639fd835c110c3dfc31223b4716；新成品雜湊見差異檔。舊 replay／fn-effects 原封保留，不覆蓋。
- 舊版先與原基準逐步雜湊相同才可對照；每個原動作對齊新增至多一次純閱讀確認，完整G、RSTATE、選項與非格式敘述必須一致。G只統一無等待的gw未設／null；內容雜湊排序物件鍵但不動陣列與值，原始完整紀錄不變。
- 30組、5446原動作＋2417閱讀確認；所有新增步驟仍完整記錄。新原始紀錄7863步與差異檔接進chain.json，replay.test.cjs逐步檢查，未說明的數值／文字／選項／亂數改動由反向測試擋下。
- 測試機器人的續命／整備不在純閱讀多做一次，原遊戲行動額度不減少；原六組戰鬥GOLDEN保留，新增確認另驗，原動作與數值仍完全符合原鎖定。

### v0.76.3 多人純分頭補齊的唯讀查核
- 同一工具另只接受old=v0.76.2、new=v0.76.3，種類reading-split；用各自歷史index及archive/v0.76.2/replay.json做唯讀對照。其他版本組合拒絕。
- 原30組7863步的完整原始雜湊全部相同，因此沒有更新任何既有重播或證明鏈；摘要在docs/qa/exploration-reading/split-regression.json。
- 原30組未走到這個獨立純分頭分支，另外使用原場景A4b，對照前一候選與新版完成閱讀後的全部G及敘述；只多閱讀提示與無等待gw未設／null，不放寬數值檢查。原歷史成品與差異檔不覆蓋。

## 七、v0.78.0 301 窗戶捷徑的基準更新（主人 2026-12-06 選 A：只補基準與證明，不改遊戲程式）
- 封存（2026-12-07 起只留 git 紀錄，路徑寫法照當時；見二之二）：`archive/v0.77.0/index.html`＝`git show 8b1a7ad:index.html`（SHA-256 `c7d80830ccc7f1c20d296f10e54d6cc7c22d067ff59c74bfa6cee067499f13c0`），`archive/v0.78.1/index.html`＝`git show a0b6dec:index.html`（SHA-256 `99205857042ecb369a495c57e49cf2eb26be8342b054adafad9af3fd1ffd54d6`）。舊 `replay.json`／`fn-effects.json` 和既有封存 `archive/v0.76.2/replay.json`、`archive/v0.75.11/fn-effects.json` 逐位元相同，`chain.json` 前兩段的路徑改指那兩份封存（內容不變），再接新的一段。
- 重播：`node tools/replay-diff.cjs --kind window301 --old tests/baselines/replay/archive/v0.77.0/index.html --new tests/baselines/replay/archive/v0.78.1/index.html --out tests/baselines/replay/archive/v0.78.0-window301-diff.json`。28 組完全相同；第 1 組前 12 步只差白名單、第 12 步選了 `$win`；第 21 組前 2 步只差白名單、第 2 步選了 `A1w.3`。v0.77.0 這一邊和舊基準逐步雜湊相同；新的 `replay.json` 用 `replay-compare.cjs --record` 記，和工具 `--save-new` 的紀錄完全相同；v0.78.0（6afdd7c）的成品對新基準重播也逐步相同。
- 函式效果：`node tools/fn-effects-diff.cjs --kind window301 --old …v0.77.0… --new …v0.78.1… --base tests/baselines/replay/archive/v0.75.11/fn-effects.json --out tests/baselines/replay/archive/v0.78.0-window301-fn-diff.json --save-new tests/baselines/replay/fn-effects.json`：119 個函式 × 24 組狀態只有 `A6.onEnter` 第 20 組不同，拿掉舊版規則提示和它寫的 `rdn_rwin` 後逐字相同；旗標清單沿用舊基準。
- 反向測試：`tests/replay-diff-window301.test.cjs`（版本拒絕、改無關文字／多一個旗標／別的節點 onEnter 都必須判定為沒有解釋的差異、白名單單元檢查）。
- 內容快照照 `--update-snapshot` 更新（31 處，全部是 v0.78.0 的窗戶改動，清單在 `docs/qa/window301/baseline-update.md`）；`GOLDEN` 的 full-maggie-s3、full-dar-s5 兩組、`hotel-xp` 的 win3 路線逐項在該行寫原因；`exploration-reading` 把 `rd_rwin` 固定成新版的 1（舊版 0.35 機率造成時好時壞）。

## 八、v0.84.0 旅館每個選擇都有代價的基準更新（主人 2026-12-09 定案 D6 選 A：新增只適用這一版的差異說明）
- 內容快照：刪掉的路徑與改寫的 76 個選項代號列在 `tests/baselines/content/removals/hotel-cost.json`。這次同時有刪除與改寫，`tools/snapshot-classify.cjs` 只能證明純刪除，所以改用 `node docs/qa/hotel-cost/snapshot-diff.cjs <v0.83.0 的快照> tests/baselines/content/snapshot.json`：選項照代號對齊，清單外有任何差異就失敗（刪掉節點 7、刪掉選項 17、改寫選項 76、XPL 拿掉 aq 7 處，清單外沒有差異）。退役代號加在 `tests/baselines/retired-ids.json` 的 v0.84.0 那一組（選項 19、節點 7）。
- 重播：`node tools/replay-diff.cjs --kind hotelcost --old <v0.83.0 index.html> --new <v0.84.0 index.html> --out …`（只適用 v0.84.0：舊 v0.83.0、新 v0.84.0，工具擋下其他版本，`chain.json` 只能有一段、寫 `適用版本`）。白名單＝`hotel-cost.json` 改寫的選項＋`retired-ids.json` v0.84.0 刪掉的選項。每一步：相同；或動作相同、畫面選項拿掉白名單代號、徵兆提示改用代號對齊並拿掉白名單後雜湊完全相同；第一個還是不同的步驟，必須是在改到的卡上做了不同的選擇（新版或舊版選的那一格是白名單選項、同一格兩邊指到不同選項，或這一步不是選選項、往回最近一次選的兩邊都是白名單選項——改成結果表後多抽一次亂數），之後連帶不同。結果：28 組完全相同；第 1 組第 2 步（A1w.0）、第 21 組第 5 步選了 D1.1、第 6 步開始不同。新的 `replay.json` 用 `replay-compare.cjs --record` 記，和工具 `--save-new` 的紀錄完全相同。差異完整版在本 PR 較早的 commit，瘦身檔接進 `chain.json`。
- 函式效果基準沒有變。反向測試：`tests/replay-diff-hotelcost.test.cjs`（版本拒絕、白名單清單和兩份清單一致、單元檢查、改一句旅館以外的文字一定擋下）；`tools/archive-equivalence.cjs` 加 hotelcost 的竄改案例 M25～M29。
- 固定種子戰鬥基準 `GOLDEN`：full-maggie-s3、full-dar-s5、full-trio-s2 三組從旅館開局，經過改寫的選項後路線不同（逐組原因寫在該行）；戰鬥程式沒改，arena 三組不變。

## 九、v0.85.0 旅館文字改寫 PR 1（三樓）的基準更新（主人 2026-12-10 逐項核准；重播差異說明選 A：新增三個 PR 共用的 hoteltext）
- 內容快照：照 `--update-snapshot` 更新，用 `node docs/qa/hotel-text-3f/snapshot-diff.cjs <v0.84.1 的快照> tests/baselines/content/snapshot.json` 證明：選項照代號對齊；三樓節點與 `END_main` 的 `t`、`l` 文字 292 處；getter 只改字 5 處（拿掉所有字串、模板字面值後程式一字不差）；逐項核准的結構改動 9 處（A3.2 的 `k` INT→PER、A4c.0 的 `k` INT→STR 與小字、A3c.0 加 `hide:'mkey'`、A3c 本文與 A3c.4 結果改成 getter、A4f 本文 getter 改用 `replace` 拿掉重複的房號、AD4.2 與 AD7.2 新增）；清單外沒有差異（反向：改一個數值、改其他資料表、改獎勵都會失敗）。
- 重播：`node tools/replay-diff.cjs --kind hoteltext --old <v0.84.1 index.html> --new <v0.85.0 index.html> --out …`。文字白名單 299 條（工具從兩份成品同一個路徑讀出，含三樓開場檔區塊裡的 HEARD、AUET、AUST、AUECS、AUSCS 等常數）。結果：29 組完全相同；第 1 組（A1 開局）216 步只差三樓文字（AO2、A1d、A1z、A1r.0、A3.1、A4d 的本文或結果），動作、狀態、選項代號都相同，步數相同。新的 `replay.json` 用 `replay-compare.cjs --record` 記，和工具 `--save-new` 的紀錄完全相同。差異完整版在本 PR 較早的 commit，瘦身檔接進 `chain.json`。
- 函式效果基準沒有變。畫面基準截圖沒有變（固定場景用 A2，選項文字沒改；GitHub「固定版面基準截圖」通過）。
- 固定種子戰鬥基準 `GOLDEN`：只有 full-trio-s2 的 traceSha 不同（A3.2 改成感知，擲骰人從 p3 換成 p2；結果與其他數值相同，原因寫在該行）；其他組實測不變。
- `tests/exploration-reading.test.cjs`：拿 302 的紀錄跟 v0.76.2 逐行比，照 v0.84.0 的寫法逐行標註 A4b.0（整段換成新版同一欄位的文字）、A4b.1（只換「吊牌編號」那一句，並檢查新版欄位剛好等於舊版換掉這一句），其他檢查不放寬。
- 反向測試：`tests/replay-diff-hoteltext.test.cjs`（白名單外的文字、只對到一半、紀錄種類、多一行、數值、旗標、多一個選項、選項代號都擋下；版本綁定；白名單欄位；區塊常數的初始值配對）；`tools/archive-equivalence.cjs` 加 hoteltext 的竄改案例 M30～M34。

## 十、v0.86.1 旅館文字改寫 PR 2（二樓＋一樓）的基準更新（主人 2026-12-10 核准；重播分三段證明）
v0.86.0 沒有單獨上線：同一個 PR 裡有兩份 v0.86.0 成品（commit `eaca7f6` 只改文字、commit `375c688` 加選項），最後上線的是 v0.86.1（修正）。加選項會讓測試機器人的路線分岔，hoteltext 解釋不了，所以照主人 P2-Q1 選 A 分段證明，三段都接進 `chain.json`：
1. **只改文字**（v0.85.0 → v0.86.0 只改文字的那一份）：`--kind hoteltext`，`HT_PAIRS` 第二組（層 B、E、I）。文字白名單 217 條；28 組完全相同；第 1 組 196 步、第 21 組 436 步只差二樓、一樓的文字，動作、狀態、選項代號、步數都相同。
2. **加選項**（v0.86.0 只改文字 → v0.86.0 加選項）：`--kind hotelchoice`（只適用這一版，見第二節）。`node tools/replay-diff.cjs --kind hotelchoice --old <eaca7f6 的 index.html> --new <375c688 的 index.html> --out …`。29 組完全相同；第 21 組第 18、19、20 步（BD6 多了 BD6.2）、第 44 步（ED3 多了 ED3.3）、第 60 步（ED8 多了 ED8.3）只差畫面上多了新選項，第 61 步在 ED8 從「從燙衣間門口走過」（ED8.2）變成選新選項 ED8.3，之後連帶不同（步數 450／449）。
3. **修正**（v0.86.0 加選項 → v0.86.1）：`--kind hoteltext`，`HT_PAIRS` 第三組。只有第 1、21 組差在 `N.H1.t`（H1 本文改成照旗標的 getter，白名單 4 條）；ED5.3 換分級標記、H2.4、E1s.2、E2x.2 的文字重播沒有走到，由內容快照分類證明。
- 中間兩份重播紀錄（工具 `--save-new` 產生）和三份差異說明的完整版放在本 PR 較早的 commit，`chain.json` 記 git 紀錄；現在的 `replay.json` 用 `replay-compare.cjs --record` 記，逐組和第三段 `--save-new` 的紀錄相同。前一段（v0.85.0）的新基準改成指向它的 git 紀錄，內容不變。
- 內容快照：照 `--update-snapshot` 更新，用 `node docs/qa/hotel-text-pr2/snapshot-diff.cjs <v0.85.0 的快照> tests/baselines/content/snapshot.json` 證明：二樓、一樓節點的 `t`、`l` 文字 214 處；getter 只改字 3 處；逐項核准的結構改動 12 處（E2s.2 的 `k` INT→STR 與小字、H1 本文字串改 getter、9 個新選項）；清單外沒有差異（反向：改一個難度就失敗）。
- 函式效果基準沒有變。
- 固定種子戰鬥基準 `GOLDEN`（主人 2026-12-11 核准只換這兩組）：full-maggie-s3 第 69 步 BD6 多了 BD6.2，機器人從選項 0 變成選項 1；full-trio-s2 第 119 步 E1 選了新選項 E1.2；之後路線不同（原因與舊值寫在該行）。只改文字的那一份和 v0.85.0 逐步相同，v0.86.1 和加選項的那一份數值相同；full-dar-s5、arena 三組實測不變。
- 反向測試：`tests/replay-diff-hotelchoice.test.cjs`（版本與 SHA-256 綁定、兩邊對調、同一份成品、少一個新選項；單元：原本的選項文字、旗標、白名單以外的選項、畫面不是只多了新選項、兩邊選同一個選項、不是選選項的步驟；整組：改原本的選項文字、改新選項代號、改分歧前的本文、改旅館以外的文字，都擋下）；`tests/helpers/archive-chain.cjs` 的 `structure()` 擋 hotelchoice 用第二次或換版本、換舊成品；`tools/archive-equivalence.cjs` 加 hotelchoice 的竄改案例。

## 十一、v0.87.1 旅館文字改寫 PR 3（地下＋捷徑）的基準更新（主人 2026-12-11 開工時定：比照 PR 2 分段證明，hotelchoice 改成查表）
v0.87.0 沒有單獨上線：同一個 PR 的第一段（commit `944b150`，只改文字）；上線的是 v0.87.1（第二段，加選項）。每一段各升一次 Build，沒有同版本兩份成品。兩段都接進 `chain.json`：
1. **只改文字**（v0.86.1 → v0.87.0）：`--kind hoteltext`，`HT_PAIRS` 第四組（層 G、C、D、R、A；層 A 只有 AT3 的文字不同）。文字白名單 198 條；28 組完全相同；第 1 組 205 步、第 21 組 444 步只差地下與捷徑的文字，動作、狀態、選項代號、步數都相同。
   - **選項文字不要改**（這次踩到的）：停車場 P4.3「丟東西引開牠們」原本要改成「它們」，但測試機器人在第 1 組剛好選了它，選項文字會出現在三個地方：重播紀錄的動作欄「選項 3 …」、圖鑑抄進存檔的路線標籤（`net.js` 的 `syncCodex`：`G.codex.places[去向].label`）、劇情紀錄的「▸ 選項文字」那一行。hoteltext 要求動作與存檔完全相同，解釋不了。主人 2026-12-11 先核准加放行，查到第三處後決定不再加：P4.3 這一句維持原文、放行整段拆掉（工具沒有留下任何放行）。以後改「機器人會選到的選項」或「圖鑑路線表 `CODEX_ROUTES` 列的選項」的文字前，先用 `replay-compare --dump` 查有沒有被選到。
2. **加選項**（v0.87.0 只改文字 → v0.87.1）：`--kind hotelchoice` 的第二組。主人 2026-12-11 核准把 hotelchoice 改成查表（`tools/replay-diff.cjs` 的 `HCH_PAIRS`：一個 PR 一組，各自綁舊版→新版、舊成品 SHA-256、新增的選項代號；`chain.json` 每一組只能一段）。第一組就是 PR 2 原本的 `HCH_VER`／`HCH_OLD_SHA`／`HCH_IDS`，數值沒變，`tests/replay-diff-hotelchoice.test.cjs` 沒有改。第二組白名單＝24 個新選項代號。`node tools/replay-diff.cjs --kind hotelchoice --old <944b150 的 index.html> --new <v0.87.1 的 index.html> --out …`：28 組完全相同；第 1 組第 13 步（D1 多了 D1.2）、第 17 步（R1 多了 R1.2）只差畫面上多了新選項，第 18 步在 R1 從「靠近坐著的那個人」（R1.0）變成「去看探照燈的方向」（R1.1），之後連帶不同；第 21 組第 4 步畫面多了 D1.2，第 5 步從「不看，專心踩穩」（D1.1）變成選新選項 D1.2，之後連帶不同。**再加第三組要主人另外核准**（`tests/replay-diff-hotelchoice-pr3.test.cjs` 鎖住表只有兩組）。
- 重播走不到的結構改動（AT3.1 多旗標 `roofwater`、T-023 的 ED5.3 `req`→`blu`）：30 組實測都沒有走到 AT3、ED5，重播沒有差異；由內容快照分類（列為核准的結構改動）與 `tests/hotel-text-pr3.test.cjs`（旗標、有沒有手電筒看不看得到）證明。
- 中間的重播紀錄（工具 `--save-new` 產生）和兩份差異說明的完整版放在本 PR 較早的 commit，`chain.json` 記 git 紀錄；現在的 `replay.json` 用 `replay-compare.cjs --record` 記，逐組和第二段 `--save-new` 的紀錄相同。前一段（v0.86.1）的新基準改成指向它的 git 紀錄，內容不變。
- 內容快照：照 `--update-snapshot` 更新，用 `node docs/qa/hotel-text-pr3/snapshot-diff.cjs <v0.86.1 的快照> tests/baselines/content/snapshot.json` 證明：地下、捷徑節點與 AT3 的 `t`、`l` 文字 199 處；getter 只改字 1 處（R4 本文）；逐項核准的結構改動 28 處（24 個新選項、AT3.1 的旗標、ED5.3 的 `req`／`s`／`blu`）；清單外沒有差異（反向：改一個難度就失敗）。
- 函式效果基準沒有變。
- 固定種子戰鬥基準 `GOLDEN`：只改文字的那一份和 v0.86.1 六組逐步相同。v0.87.1：full-maggie-s3 第 87 步在停車場 PD3 選的還是「不再停留，沿著牆直接往 B2-17 那頭走」，但 PD3 多了 PD3.3，這個選項從第 3 格變成第 4 格，花的時間抽到 11 分鐘（原本 13 分鐘），之後每一步相同、只有時鐘早 2 分鐘；full-dar-s5 第 2 步在 D1 選了新選項 D1.2，一樣在第 9 步死在 B2p，時鐘 97→103；full-trio-s2、arena 三組實測不變。主人 2026-12-11 核准只換這兩組（原因與舊值寫在該行）。
- 反向測試：`tests/replay-diff-hotelchoice-pr3.test.cjs`（第一組數值不變；第二組版本與 SHA-256 綁定、兩組混用、對調、冒充、少一個新選項；整組：改原本的選項文字、改新選項代號、改分歧前的本文、改既有選項的數值、改旅館以外的文字，都擋下）；`tests/archive-chain.test.cjs` 加第二組的結構反向案例；`tools/archive-equivalence.cjs` 的 hotelchoice、hoteltext 竄改案例自動套用到新的兩段（檢查力對照重產，228 項全部擋下）。

## 十二、v0.87.3 T-024 圖鑑只記選項代號＋D-008 選 A 的基準更新（主人 2026-12-11 開工時定：三個決定都選 A）
v0.87.2 沒有單獨上線：同一個 PR 的第一段（commit `7ecda24`，只改圖鑑存檔格式）；上線的是 v0.87.3（第二段，commit `51f7ee9`，只改兩句文字）。每一段各升一次 Build。兩段都接進 `chain.json`：
1. **只改格式**（v0.87.1 → v0.87.2）：`--kind codex-ch`（說明在第二節）。`node tools/replay-diff.cjs --kind codex-ch --old <v0.87.1 的 index.html> --new <7ecda24 的 index.html> --out …`：30 組 7,712 步每一步都不同（圖鑑版本號 3→4），換完代號後每一步的雜湊完全等於新紀錄，沒有解釋不了的差異；每一組換過的路線 6～32 條。劇情內容沒有動（這一段對內容快照零差異）。
   - 第一次跑卡在街區「到北口檢查站」：`Z0.8`（廣播後）、`Z0.9`（廣播前）文字一模一樣、去向相同。照舊紀錄那一步的畫面判定；剛走到街區、畫面還沒出現選項的那幾步，照兩個選項的出現條件（`need`／`hide` 旗標）對舊紀錄的 `G.flags` 判定。只看舊紀錄，不看新紀錄。
2. **只改文字**（v0.87.2 → v0.87.3）：`--kind hoteltext`，`HT_PAIRS` 第五組（層 G、C），加只給這一組的「動作欄」規則（第二節）。文字白名單 2 條（`N.P4.c[3].l`、`N.C4.c[0].sign.t`）；29 組完全相同；第 1 組 150 步只差 P4.3 那一對文字（第 69 步畫面選項、第 70～218 步動作欄與「▸」那一行），動作、存檔、選項代號、步數都相同。主人交代「30 組跑完還有別的地方對不上就不再加放行、改走 B」：實測沒有，維持 A。
   - C4.0 的徵兆提示 30 組都沒有顯示過（要感知檢定過 13 才看得到），重播沒有差異；由內容快照證明。
- 中間的重播紀錄（`--save-new` 產生）和兩份差異說明的完整版放在本 PR 較早的 commit（`23cf2f9`），`chain.json` 記 git 紀錄；現在的 `replay.json` 用 `replay-compare.cjs --record` 記，逐組和第二段 `--save-new` 的紀錄相同。前一段（v0.87.1）的新基準改成指向它的 git 紀錄（`8a606f0`，PR #162 的合併），內容不變。
- 內容快照：照 `--update-snapshot` 更新，用 `node docs/qa/t024/snapshot-diff.cjs <v0.87.1 的快照> tests/baselines/content/snapshot.json` 證明：只有 P4.3 的 `l`、C4.0 的 `sign.t` 兩處字串不同，清單外沒有差異。
- 函式效果基準、固定種子戰鬥基準 `GOLDEN`、畫面基準都沒有變。
- 改到的既有測試：`tests/exploration-reading.test.cjs`（和 v0.76.2 比整份存檔，預期補圖鑑版本 3→4）、`tests/hotel-text-pr3.test.cjs`（P4.3 的鎖定換成新文字）、`tests/helpers/archive-chain.cjs`（hoteltext 的「套用」欄位：有「動作欄」規則的組多准一個欄位）、`tests/archive-chain.test.cjs`（四條案例從「最後一段」改成明確找最後一段 hotelchoice）。
- 反向測試：`tests/replay-diff-codex-ch.test.cjs`（文字對不到路線表、代號不同、多改欄位、版本沒升、同文字選項判定不了、別的版本、別份成品；整組：新版記錯代號、多記欄位、還在抄文字、順便改本文、順便改別的存檔，都擋下）；`tests/replay-diff-hoteltext-act.test.cjs`（鎖住只有一組、只有一對；換了一格、別的新字、白名單裡別的選項文字、存檔不同都擋下；整組：機器人選到的另一個地下層選項也改字、P4.3 換成別的新字、圖鑑又抄文字，都擋下）；`tests/archive-chain.test.cjs` 加結構反向案例；`tools/archive-equivalence.cjs` 加 M42～M50（檢查力對照重產，271 項全部擋下）。
- **還沒解決的**：測試機器人選到的任何選項，文字仍會出現在重播的動作欄和「▸」那一行；這次的規則只認 P4.3。以後改這種選項的文字前，先用 `replay-compare --dump` 查有沒有被選到；要根治得把重播的動作欄、選擇紀錄的比對改成看選項代號（HANDOFF 待主人決定）。

## 十三、v0.87.5 開戰前先讀完文字的基準更新（主人 2026-12-11 開工時定：四個決定都選 A；HANDOFF T-026）
同一個 PR 分兩段、各升一次 Build：v0.87.4（commit `e1004e3`：310 老夫妻自我介紹、搜屍體的 `sfx` 標記）沒有單獨上線；上線的是 v0.87.5（commit `fc7c995`：開戰前先按「繼續」）。
1. **第一段（v0.87.3 → v0.87.4）重播零差異**：`node tools/replay-compare.cjs` 30 組 7,712 步每一步都和基準相同（30 組都沒有走到 310；`sfx` 欄位不進重播紀錄，音效也不進），所以不接新的一段、不用 hoteltext。內容由快照證明：`node docs/qa/explore-reading-fixes/snapshot-diff.cjs <v0.87.3 的快照> <v0.87.4 的快照>`：A4f 文字 4 處（三段結果、一個選項文字）、`sfx:'rummage'` 11 個，共 15 處，清單外沒有差異。第二段對快照零差異。
2. **第二段（v0.87.4 → v0.87.5）**：`node tools/fight-reading-diff.cjs --old <e1004e3 的 index.html> --new <fc7c995 的 index.html> --base <v0.87.3 的 replay.json> --out … --save-new …`（說明在第二節）。30 組、舊 7,712 步；新版只多 251 個按「繼續」的步驟（每組 1～18 個），新紀錄 7,963 步；按下去之後完整 `G`、亂數狀態、畫面選項、敘述每一步都和舊版相同，沒有解釋不了的差異，沒有放行任何文字或欄位。舊基準是 v0.87.3 的紀錄（第一段零差異，v0.87.4 的成品跑出來逐步等於它，工具先確認這一點才對照）。
- 差異說明完整版和新重播紀錄放在本 PR 較早的 commit（`fc7c995`），`chain.json` 記 git 紀錄；現在的 `replay.json` 用 `replay-compare.cjs --record` 記，逐組等於 `--save-new` 的紀錄。前一段（v0.87.3）的新基準改成指向它的 git 紀錄（`c6e0d9f`，PR #163 的合併），內容不變。
- 函式效果基準、畫面基準沒有變。
- **固定種子戰鬥基準**：6 組裡只有 full-trio-s2 的回合數 26→32（主人 2026-12-11 核准只換這一項；動作軌跡、時間、擊殺、受傷、傷勢都相同）。原因是測試機器人的統計：那一局有兩次「剛打完、警戒又引來一波」，以前兩場黏在同一段被算成一場、少算第二場的前幾回合；多了「繼續」那一步後算成兩場（6 場→8 場）。主人指定不改統計方式去配合舊數字。
- 改到的既有測試（只補按「繼續」，原本的檢查一項不少）：`tests/exploration-reading.test.cjs`（「立即危險不插入閱讀確認」那一句改成「戰鬥前先停一次、按了才開戰」並多查去向；主人這次改了決定）、`tests/explore.test.cjs`（三個 `applyRes` 驅動、E12 的 `doChoice` 後面補按）、`tests/hotel-xp.test.cjs`、`tests/hotel.test.cjs`（`applyRes` 驅動後面補按）、`tests/zone.test.cjs`（警戒三個階段：小波、最後一波各補一次按，並多查停在等待）、`tests/archive-chain.test.cjs`（兩條案例從「最後一段」改成明確找最後一段 hoteltext；加三條 fight-reading 結構反向案例）。`tests/runtime-tables.test.cjs` 沒有改（它照重播基準跑，基準更新後就通過）。
- 反向測試：`tests/fight-reading-diff.test.cjs`（改數值、時間、敘述、多一句提示、選項、亂數、確認換成別的動作、等待不是開戰前的、按了沒開戰、少一步、結局不同、舊版沒開戰卻多等，都擋下；版本與成品綁定）；`tests/helpers/archive-chain.cjs` 的 `fight-reading` 段落檢查（欄位固定、不准多放行欄位）；`tools/archive-equivalence.cjs` 加 M51～M57（檢查力對照重產，289 項全部擋下）。


## 十四、v0.87.9 旅館牌庫零風險選項加代價的基準更新（T-019，主人 2026-12-11 逐項核准）
1. **內容快照**：主人核准換這 11 個選項（A3c.2、A6b.1、A6b.2、AE5.1、AM3.3、AM4.0、AT4.0、BD2.0、BD4.2、ED4.0、ED10.0）。換之前用完整比對確認：21 條路徑全部在這 11 個選項裡，沒有第 12 個。
2. **重播**：v0.87.6～v0.87.8 對 v0.87.5 的重播 30 組 7,963 步完全相同，所以不另外接一段，舊基準就是 v0.87.5 的紀錄（前一段的新基準改成指向它的 git 紀錄 `8f8818b`，內容不變）。`node tools/hotel-risk-diff.cjs --old <0e6084c 的 index.html> --new <9f8e533 的 index.html> --base <v0.87.5 的 replay.json> --out … --save-new …`（規則在第二節 `hotel-risk`）。結果：29 組逐步相同；第 21 組 462 步裡 391 步不同（第 71～461 步），第 71 步是選了 ED10.0 的那一步；`alarm` 不同 20 步（都是新＝舊＋1）；`zal` 只有旅館那一區的 `v`（舊 6 新 7）、`w3`（第 78～80 步）；警戒行 2→3、6→7；新版多一行「警戒 1／10」；預告新版在第 78 步提早出現、舊版在第 81 步出現的那一句新版不再出現，這兩步的亂數狀態剛好差一次抽取；沒有解釋不了的差異。
   - 主人核准規則的經過：第一次回報漏了「舊版也有一句新版沒有的預告」和「亂數狀態有 2 步不同」（用集合比對敘事行、沒有比亂數狀態造成的）；工具照收緊後的規則實跑才發現，停下來回報後主人核准補充規則（預告只准提早、亂數剛好差一次抽取、`w3` 只在那段期間不同）。
3. 差異說明完整版和新重播紀錄放在本 PR 較早的 commit（`9f8e533`），`chain.json` 記 git 紀錄；現在的 `replay.json` 用 `replay-compare.cjs --record` 記，逐組等於 `--save-new` 的紀錄。
- 函式效果基準、固定種子戰鬥基準、畫面基準都沒有變。
- 改到的既有測試：`tests/archive-chain.test.cjs`（三條案例從「最後一段」改成明確找 fight-reading 那一段，要擋下的訊息不變；加三條 hotel-risk 結構反向案例）。其他既有測試沒有改。
- 反向測試：`tests/hotel-risk-diff.test.cjs`（35 個竄改案例＋換組號：改數值、旗標、物品、`alarm` 多加 2 或變少、`zal` 的 `v` 差 2、旗標不同、多鍵、多區、`w3` 在區間外或方向相反、警戒行差 2、別的文字、多一行、換別的新字、舊版多一句、沒提早卻少一句、提早兩句、亂數差兩次、方向相反、沒預告卻不同、下一步沒恢復、動作、選項、步數、結局、第一步不是 ED10.0，都擋下；版本與成品綁定）；`tests/helpers/archive-chain.cjs` 的 `hotelRiskGroup`（欄位固定、不准多放行欄位，逐步重新核對規則）；`tools/archive-equivalence.cjs` 加 M58～M76（最新一段 32 項全部擋下）。自我檢查：把工具的 10 條規則各改鬆一次，反向測試都失敗。

## 十五、v0.88.0 醫院 PR 1（一樓・急診＋樓梯間）的基準更新（HANDOFF T-003，主人 2026-12-15 核准三項）
1. **內容快照**：主人核准換。換之前用完整比對確認 100 處差異全部在急診（`O0`～`OE13` 拿掉 `stay`、`next`，`OE13` 改成撤出點）、救護車道 `Orv`（多一條穿過急診的路，後面的選項位置跟著移）、14 張新卡（`OXN`、`OEi`、`OEx`、`OE14`、`Ort`、`OD1`～`OD9`）、`ROUTE.O`、`XPL.O`；其他地點零差異。
2. **重播**（主人選「新增只適用這一版的嚴格說明」）：v0.87.10 對 v0.87.9 的重播 30 組完全相同（PR 0 只分檔），舊基準就是 v0.87.9 的紀錄（前一段的新基準改成指向它的 git 紀錄 `b591b4a`，內容不變）。`node tools/hospital-1f-diff.cjs --old <024a84f 的 index.html> --new <本 PR 的 index.html> --base <v0.87.9 的 replay.json> --out … --save-new …`（規則在第二節 `hospital-1f`）。結果：第 28 組逐步相同；其他 29 組的機器人都走進過急診入口，第一個不同的步驟在第 0～262 步之間，那一步只差 `G.xp`。
3. **函式效果**（主人允許重記）：`node tools/fn-effects-diff.cjs --kind hospital-1f --old … --new … --base <v0.78.1 的 fn-effects.json> --out … --save-new …`：119 個函式 × 24 組狀態，只有 `OE13.onEnter`（樓梯間進場時決定樓梯路況）、`OE13.tx`（本文多一句路況）、`Orv.onEnter`（救護車道進場時算能不能穿過急診）不同，共 72 筆；新增 6 個新卡的函式（`OD4.tx`、`OE14.onEnter`、`OE14.tx`、`OEx.tx`、`Ort.onEnter`、`Ort.tx`）。前一段（window301）的函式效果新基準改成指向它的 git 紀錄 `d2c5253`。
4. 差異說明完整版、新重播紀錄、新函式效果基準、新成品放在本 PR 較早的 commit（`f4c4a2f`；照獨立審查改完三處文字後重跑，結果和第一次 `d17b169` 相同），`chain.json` 記 git 紀錄；現在的 `replay.json` 用 `replay-compare.cjs --record` 記，逐組等於 `--save-new` 的紀錄。
- 固定種子戰鬥基準沒有變；畫面基準由 GitHub 的基準截圖檢查確認。
- 改到的既有測試：`tests/archive-chain.test.cjs`（三條案例從「最後一段」改成明確找 hotel-risk 那一段，要擋下的訊息不變；加三條 hospital-1f 結構反向案例）。
- 反向測試：`tests/hospital-1f-diff.test.cjs`（13 個竄改案例：第一步不在急診入口、`xp` 以外的旗標或時間不同、畫面選項、亂數、動作、敘事紀錄、新版 `xp` 不是急診的或多走一張、舊版已有急診的 `xp`、進急診前就不同、一邊先結束、相同的組結局不同，都擋下；版本與成品綁定）；`tests/helpers/archive-chain.cjs` 的 `hospital1fGroup`（第一步欄位固定、不准多放行）與 `fnSegment` 的 hospital-1f 分支（只准 3 個不同、新增只准 6 個）；`tools/archive-equivalence.cjs` 加 M77～M90。

## 十六、v0.89.0 醫院 PR 2（二樓・手術部與加護病房）的基準更新（HANDOFF T-003，主人 2026-12-15 核准三項）
1. **內容快照**：主人核准換。換之前用完整比對確認 61 處差異全部在一樓樓梯間 `OE13`（本文指標、往上的選項改接二樓）、逃生梯 `OE14`（往上改接二樓、記從哪座樓梯上來）、救護車道 `Orv`（進場多算一個旗標、最後多一條回二樓的路）、31 個二樓新節點、`LV.OS`、`ROUTE.OS`、`XPL.OS`；其他地點零差異。
2. **重播**（主人選「新增只適用這一版的嚴格說明」，比 PR 1 更嚴）：`node tools/hospital-2f-diff.cjs --old <fab0464 的 index.html> --new <本 PR 的 index.html> --base <v0.88.0 的 replay.json> --out … --save-new …`（規則在第二節 `hospital-2f`）。結果：10 組逐步相同；20 組在走進一樓樓梯間之前逐步相同、從那一步起換字後逐步相同，其中 11 組一路相同到最後，9 組在往上走的那一步之後不同。新的 `Orv.4` 放在救護車道選項的最後面：放在「回街區」前面會讓「回街區」的序號變動，連帶改變那一步的亂數（第 1 組的時間不同），所以改放最後。
3. **函式效果**（主人允許重記）：`node tools/fn-effects-diff.cjs --kind hospital-2f --old … --new … --base <v0.88.0 的 fn-effects.json> --out … --save-new …`：125 個舊函式 × 24 組狀態逐字相同（`Orv.onEnter` 改成沒從二樓撤出時不寫 `hrvup2`，所以結果不變），只新增二樓新卡的 14 個函式。前一段（hospital-1f）的新基準改成指向它的 git 紀錄 `fab0464`。
4. 差異完整版、新重播紀錄、新函式效果基準、新成品放在本 PR 較早的 commit（`bdd8255`；照獨立審查改完文字後重跑，結果和第一次 `be0a8f5` 相同），`chain.json` 記 git 紀錄；現在的 `replay.json` 用 `replay-compare.cjs --record` 記，逐組等於 `--save-new` 的紀錄。`--kind hospital-1f` 改成和 hospital-2f 共用一張設定表後，重跑 v0.88.0 那一段的函式效果對照，結果和封存的完整版逐字相同。
- 固定種子戰鬥基準沒有變；畫面基準由 GitHub 的基準截圖檢查確認。
- 改到的既有測試：`tests/archive-chain.test.cjs`（三條 hospital-1f 案例從「最後一段」改成明確找那一段，要擋下的訊息不變；加三條 hospital-2f 結構反向案例，舊成品那一條要連前一段的新成品一起改，才不會先撞到「兩種不同的紀錄」）。
- 反向測試：`tests/hospital-2f-diff.test.cjs`（換字只認白名單；11 個竄改案例：第一步不在樓梯間、換字範圍內多一行敘事、旗標或時間不同、畫面選項多一個、往上那一步選的不是往上的選項、去處不對、動作不同、走進樓梯間前就不同、一邊先結束、沒往上的組結局不同，都擋下；版本與成品綁定）；`tests/helpers/archive-chain.cjs` 的 `hospital2fGroup`（欄位固定、不同的步驟數＝換字步數、往上的步驟在範圍內）與 `fnSegment` 的 hospital-2f 分支（舊函式不准不同、新增只准 14 個）；`tools/archive-equivalence.cjs` 加 M91～M105。

## 十七、v0.90.0 醫院 PR 3（三樓・一般內科病房）的基準更新（HANDOFF T-003，主人 2026-12-17 核准三項）
1. **內容快照**：主人核准換。換之前用完整比對確認 52 處差異全部在二樓主樓梯間 `OSS`（往上的選項改接三樓、電梯按 3）、C 梯 `OSC`（往上改接三樓、記從 C 梯上來）、救護車道 `Orv`（進場多算 `hrvup3`、最後多一條回三樓的路）、27 個三樓新節點、`LV.OT`、`ROUTE.OT`、`XPL.OT`；其他地點零差異。
2. **重播**（比照 PR 2「新增只適用這一版的嚴格說明」）：`node tools/hospital-3f-diff.cjs --old <ca32272 的 index.html> --new <本 PR 的 index.html> --base <v0.89.0 的 replay.json> --out … --save-new …`。舊紀錄只准換三種寫法：`OSS.0`／`OSS.1` 的選項文字「上四樓→上三樓」、地圖紀錄從 `OSS`／`OSC` 看到還沒去過的出口 `O2→OT0`、救護車道最後多一格看不到的 `Orv.5`；第一個不同的步驟做完必須停在 `Orv`、`OSS` 或 `OSC`。結果：14 組逐步相同；16 組換字後逐步相同，其中 15 組一路相同到最後，第 22 組到測試機器人從二樓往上走的那一步（第 142 步）之後才不同。新的 `Orv.5` 照 PR 2 的做法放在救護車道選項的最後面（前面的序號不變）。
3. **函式效果**（主人允許重記）：`node tools/fn-effects-diff.cjs --kind hospital-3f --old … --new … --base <v0.89.0 的 fn-effects.json> --out … --save-new …`：139 個舊函式 × 24 組狀態逐字相同（`Orv.onEnter` 沒從三樓撤出時不寫 `hrvup3`，所以結果不變），只新增三樓新卡的 15 個函式。前一段（hospital-2f）的新基準改成指向它的 git 紀錄 `ca32272`。
4. 差異完整版、新重播紀錄、新函式效果基準、新成品放在本 PR 較早的 commit（`06ba321`；照獨立審查改完文字後重跑，結果和第一次 `02f6dba` 的組別、步數相同），`chain.json` 記 git 紀錄；現在的 `replay.json` 用 `replay-compare.cjs --record` 記，逐組等於 `--save-new` 的紀錄。`fn-effects-diff.cjs` 的設定表多一個 `day`（主人允許的日期），hospital-1f、hospital-2f 的輸出文字不變。
- 固定種子戰鬥基準沒有變；畫面基準由 GitHub 的基準截圖檢查確認。
- 改到的既有測試（遊戲內容那幾支）：`tests/hospital-2f.test.cjs`（二樓往上改接三樓：「上四樓」改「上三樓」、去處 `O2` 改 `OT0`）、`tests/hospital.test.cjs`（一般路線多走三樓）、`tests/codex-order.test.cjs`（樓層清單多了三樓）、`tests/events.test.cjs`（新室內區域 `OT` 照 `OS` 跳過）、`tests/hotel-xp.test.cjs`、`tests/order-lock.test.cjs`（設定與牌庫清單多了 `OT`）、`tests/run-length.test.cjs`（醫院多量 `OT`；種子 20→40，20 個種子裡隨機走法剛好沒有走到四樓，五層都要量到的檢查沒有少）。
- 改到的既有測試（證明鏈）：`tests/archive-chain.test.cjs`（四條 hospital-2f 案例從「最後一段」改成明確找那一段，要擋下的訊息不變；「只能用一次」那條改成插在那一段後面；加四條 hospital-3f 結構反向案例）。
- 反向測試：`tests/hospital-3f-diff.test.cjs`（換字只認白名單；11 個竄改案例都擋下；版本與成品綁定）；`tests/helpers/archive-chain.cjs` 的 `hospital3fGroup` 與 `fnSegment` 的 hospital-3f 分支（舊函式不准不同、新增只准 15 個）；`tools/archive-equivalence.cjs` 加 M106～M121。

## 十八、v0.91.0 醫院 PR 4（四樓・4 West 改情境探索）的基準更新（HANDOFF T-003，主人 2026-12-25 核准內容快照與函式效果兩項，並核准登記退役 `OF4.2`）
1. **內容快照**：主人核准換。換之前用完整比對確認差異只在：新增 31 個四樓節點（`OFN OF3b OFk OFw OFt OFm OFv OFc OFx`、`OFD1`～`OFD22`）、改 15 個四樓節點（`O2 OF1 OF2 OF2a OF2b OF2c OFs OF3 OF4 OF4b OF5 OF6 OF7 OF8 OF9`）、三樓撤出卡 `OTx`（用過洗窗吊籃會記 `hbask`）、`LV.OF`、`ROUTE.OF`、新增 `XPL.OF`；沒有刪除節點，其他地點零差異。
2. **重播沒有換**：`node tools/hospital-4f-diff.cjs --old <dc2f135 的 index.html> --new <本 PR 的 index.html> --base <v0.90.0 的 replay.json> --out …`。30 組 8286 步逐步相同，沒有任何換字或放行，`replay.json` 一個位元組都沒改。原因：測試機器人都沒有走進四樓，工具也檢查兩邊沒有任何一步在四樓。所以**重播不能證明四樓的內容對**，四樓靠 `tests/hospital-4f.test.cjs` 與 `tests/hospital.test.cjs` 檢查。
3. **函式效果**（主人允許重記）：`node tools/fn-effects-diff.cjs --kind hospital-4f --old … --new … --base <v0.90.0 的 fn-effects.json> --out … --save-new …`：154 個舊函式 × 24 組狀態，只有 `O2.tx`（11 組）、`OF9.tx`（5 組）不同，而且照 `tools/hospital-4f-diff.cjs` 的 `H4_TX` 換掉那三句之後逐字相同；`OF4.tx` 併進護理站本文，拿掉；新增 `OF1.tx`、`OFx.onEnter`、`OFx.tx`。這是第一次有舊函式被拿掉，工具只對 hospital-4f 開放、只准這一個；其他種類的輸出一個位元組都沒變（用 hospital-3f 重跑比對過）。
4. **退役代號**：`OF4.2`（護理站的管制藥品櫃）搬到自己的一張卡，代號改成 `OFk.0`；密碼、上鎖提示、拿到的東西不變，上鎖備忘錄照標題「4 West 的管制藥品櫃」記，舊存檔接得上。清單 `tests/baselines/content/removals/hospital-4f.json`。
5. 證明鏈加第 23 段 hospital-4f（重播沒變也要接，因為函式效果基準跟著這一段走）；前一段（hospital-3f）的新基準改成指向它的 git 紀錄 `dc2f135`。差異完整版、新成品放在本 PR 較早的 commit（`f148f8f`）。
6. **同一個 PR 換了兩次**：第一次在 `939f4c7`；PR 開好後獨立審查抓到撤出文字的來路判斷錯誤，修正後主人同日再核准一次，內容快照只再動 `OFx`、`OFD12`、`OFD18` 三張卡，函式效果只再動 `OFx.onEnter`。證明鏈只接最後的結果（v0.90.0 直接對 `f148f8f`），第 1～4 點的數字以最後的結果為準。
- 固定種子戰鬥基準沒有變；畫面基準由 GitHub 的基準截圖檢查確認。
- 改到的既有測試（遊戲內容那幾支，都是因為主人改了四樓，要擋的東西沒有變少）：`tests/hospital.test.cjs`（四樓固定走法改成照情境探索走；`OF9.1` 的文字改「撤出醫院」；病房走廊從搜索點改成只能選一件的抉擇卡；問話後到 `OF3b`；A.C.R.U. 期走完整的搬空版）、`tests/cards.test.cjs`（`OF` 改成情境探索，地下室 `OB` 仍不是）、`tests/lock-hint.test.cjs`（`OF4.2` 換成 `OFk.0`）、`tests/route-wiring.test.cjs`（管制藥品櫃換 `OFk.0`；四樓不再有搜索點式的走廊，下限 7→6，竄改案例改用 `OB5`、`OFk` 和測試房間）、`tests/order-lock.test.cjs`（加 `OF` 牌庫順序）、`tests/qte-rework.test.cjs`（加四樓新卡的掙脫）、`tests/hotel-xp.test.cjs`（情境探索設定清單多 `OF`）、`tests/content-snapshot.test.cjs`（show-node 的例子改用街區的報攤 `J2s`）。
- 改到的既有測試（證明鏈）：`tests/archive-chain.test.cjs`（四條 hospital-3f 案例從「最後一段」改成明確找那一段，要擋下的訊息不變；加四條 hospital-4f 結構反向案例）。
- 反向測試：`tests/hospital-4f-diff.test.cjs`（任何一步、步數、結局、錯誤不同，或走進四樓都失敗；版本與成品綁定）；`tests/helpers/archive-chain.cjs` 的 `hospital4fGroup` 與 `fnSegment` 的 hospital-4f 分支；`tools/archive-equivalence.cjs` 加 M122～M134。

## 十九、v0.92.0 醫院 PR 5（地下室改情境探索＋救護車道回訪）的基準更新（HANDOFF T-003，主人 2026-12-25 核准內容快照、重播、函式效果三項，並核准登記退役 7 個選項代號）
1. **內容快照**：主人核准換。換之前用完整比對確認差異只在：新增 32 個地下室節點（`OBN`、`OB2g`、`OB6b`、`OBe`、`OBl`、`OBc`、`OBn`、`OBp`、`OBz`、`OBy`、`OBD1`～`OBD22`）、改 12 個地下室節點（`O3 OBa OBk OB1 OB2 OBw OB3 OB4 OB4b OB5 OB6 OB7`）、醫院正門 `O0` 的「繞到後面」那個選項、救護車道 `Orv` 的本文與同一個選項、`LV.OB`、`ROUTE.OB`、新增 `XPL.OB`、`XPL.O` 的撤出點清單多 `OBy`；沒有刪除節點，其他地點零差異。
2. **重播**（比照 PR 3「新增只適用這一版的嚴格說明」）：`node tools/hospital-b1-diff.cjs --old <a6ee96f 的 index.html> --new <本 PR 的 index.html> --base <v0.91.0 的 replay.json> --out … --save-new …`。每一組在第一個不同的步驟之前逐步相同；從那一步起到走進地下室之前，舊紀錄只准換一種寫法（地圖紀錄裡從救護車道、醫院正門看到還沒去過的出口 `OBa`→`OBy`），換完逐步雜湊必須完全等於新紀錄。走進去的那一步只准兩種：從樓梯口 `O3` 進去的，亂數、敘事紀錄相同，遊戲狀態只差 `xp` 和新旗標 `obpre`、`obacru`；在救護車道選「繞到後面，從救護車後門進地下室」的，舊紀錄再換三處（結果文字一句、去處 `OBa`→`OBy`、拿掉舊旗標 `hback`）之後逐步雜湊完全等於新紀錄。結果：13 組逐步相同；3 組（第 6、15、27 組）只有換字、一路相同到最後；14 組走進地下室（11 組從樓梯口、3 組從救護車道），之後因為地下室是新內容才不同。地下室本身的內容對不對，靠 `tests/hospital-b1.test.cjs` 與 `tests/hospital.test.cjs`，不是靠重播。
3. **函式效果**（主人允許重記）：`node tools/fn-effects-diff.cjs --kind hospital-b1 --old … --new … --base <v0.91.0 的 fn-effects.json> --out … --save-new …`：156 個舊函式 × 24 組狀態，只有 `O3.tx`（7 組）、`OB2.tx`（8 組）、`OB6.tx`（2 組）、`OBa.tx`（24 組）不同，而且只准差在回傳的文字（遊戲狀態、輸出、錯誤逐字相同）；`OB7.tx` 併進本文，拿掉；新增 `O3.onEnter`、`OB1.tx`、`OB4.tx`、`OB5.tx`、`OBa.onEnter`、`OBl.tx`、`OBy.tx`。其他種類的輸出一個位元組都沒變（用 hospital-4f 重跑比對過）。
4. **退役代號** 7 個，功能都搬到新卡：`OBa.1`→`OBy.2`、`OB2.2`→併進 `OB2g.0`、`OB2.3`→`OB2g.1`、`OB2.4`→`OB3.3`、`OB6.2`→`OB6b.0`、`OB7.0`→`OBz` 那張卡、`OB7.5`→`OBz.0`（從後門進來）、`OB7.10`（從樓梯下來）。旗標 `hback` 不再使用（改看有沒有走過 `OBa`），舊存檔留著也沒有作用。清單 `tests/baselines/content/removals/hospital-b1.json`。
5. 證明鏈加第 24 段 hospital-b1；前一段（hospital-4f）的新基準改成指向它的 git 紀錄 `a6ee96f`。差異完整版、新基準、新成品放在本 PR 較早的 commit（`2367cf6`）。
6. **同一個 PR 換了兩次**：第一次在 `f13c46d`；PR 開好後獨立審查抓到「在入口就能上四樓，後面卻當作走過地下室」，連同文字上的建議一起修，主人同日再核准一次。內容快照只再動 `O3`、`OB2`、`OB3`、`OB7`、`OBD6`、`OBD14`、`OBD18`、`OBD20` 八張卡和 `XPL.OB` 的兩句過場；重播只有走進地下室的 12 組跟著變（第 12、13 組沒有碰到改過的卡），分類不變；函式效果一個位元組都沒變。證明鏈只接最後的結果（v0.91.0 直接對 `2367cf6`），第 1～4 點的數字以最後的結果為準。
- 固定種子戰鬥基準沒有變；畫面基準由 GitHub 的基準截圖檢查確認。
- 改到的既有測試（遊戲內容那幾支，都是因為主人改了地下室，要擋的東西沒有變少）：`tests/hospital.test.cjs`（地下室固定走法改成照情境探索走；發電機改在自己的卡 `OB2g`；回不了頭那一項改成檢查卸貨區每個出口都回街區、上四樓只有 A.C.R.U. 期；救護車道多一張停車場；A.C.R.U. 期走完整層再上四樓）、`tests/cards.test.cjs`（`OB` 改成選擇卡地點，停留檢查加上 `OB`）、`tests/route-wiring.test.cjs`（`RN` 的檢查從「總數大於 80」改成和 `ROUTE` 逐一比對、另外留下限 60，因為地下室中間的卡不再列在 `ROUTE.seq`、總數 82→73；竄改案例從 `OB5` 改用後巷 `K3`）、`tests/order-lock.test.cjs`（加 `OB` 牌庫順序）、`tests/hotel-xp.test.cjs`（情境探索設定清單多 `OB`）、`tests/qte-rework.test.cjs`（加三張新卡的掙脫）、`tests/helpers/env-compat.cjs`（停車場算室外）。
- 改到的既有測試（證明鏈）：`tests/archive-chain.test.cjs`（四條 hospital-4f 案例從「最後一段」改成明確找那一段，要擋下的訊息不變；加四條 hospital-b1 結構反向案例）。
- 反向測試：`tests/hospital-b1-diff.test.cjs`（換字只認白名單；19 個竄改案例都擋下；版本與成品綁定）；`tests/helpers/archive-chain.cjs` 的 `hospitalB1Group` 與 `fnSegment` 的 hospital-b1 分支；`tools/archive-equivalence.cjs` 加 M135～M153。

## 二十、v0.93.0 街區 PR 1（前街＋十字路口改情境探索）的基準更新（HANDOFF T-003，主人 2026-12-25 核准內容快照、重播、函式效果、固定種子戰鬥 `full-maggie-s3` 一組，共四項）
1. **內容快照**：主人核准換。換之前用完整比對確認差異只在：新增 12 個節點（`JD1`～`JD7`、`JXN`、`VD1`～`VD3`、`VXN`）、改 11 個節點（`J1 J2 J3 J4 J4b J5 J2s V1 V2 V3 V1s`）、兩張街區專用的隨機事件（`sj_mannequin`、`sv_ambulance`，改成搜一次就搜完）、`ROUTE.J`、`ROUTE.V`、新增 `XPL.J`、`XPL.V`；沒有刪除任何東西，共同項目的順序不變，其他地點零差異。沒有退役的選項代號（舊有新無 0 個），新增 37 個。
2. **重播**（比照醫院「新增只適用這一版的嚴格說明」）：`node tools/street-jv-diff.cjs --old <acb08e6 的 index.html> --new <本 PR 的 index.html> --base <v0.92.0 的 replay.json> --out … --save-new …`。每一組在走進前街 `J1` 或十字路口 `V1` 之前逐步相同，**沒有任何換字或放行**；走進去的那一步，做的動作、亂數、敘事紀錄相同，遊戲狀態只差 `xp`，畫面選項只准 `J1` 差兩處（「搜計程車」的小字補上「感知檢定」、拿掉「繼續仔細翻」那一格），`V1` 一格都不准不同。結果：16 組逐步相同；2 組（第 1、21 組）走進前街、8 組（第 4、5、6、7、24、25、26、27 組）走進十字路口；4 組（第 3、8、23、28 組）的起點就在 `J1`、`V1`，第一步就是新內容。走進去之後因為是新內容才不同；內容對不對，靠 `tests/street-jv.test.cjs`，不是靠重播。
3. **函式效果**：`node tools/fn-effects-diff.cjs --kind street-jv --old … --new … --base <v0.92.0 的 fn-effects.json> --out … --save-new …`：162 個舊函式 × 24 組狀態全部逐字相同，只新增 `V3.tx`。
4. **固定種子戰鬥** `tests/combat-characterization.test.cjs` 的 `GOLDEN['full-maggie-s3']` 只換這一組：戰鬥程式沒有改；測試機器人走到旅館門口 `J1` 之前（前 97 個動作）和 v0.92.1 逐步相同，到了 `J1` 因為少了「繼續仔細翻」那一格，從「聽擴音器在喊什麼」變成「快速離開旅館門口」，之後走的是新的前街，路線不同。舊值寫在該行；其他 5 組實測不變。
5. 證明鏈加第 25 段 street-jv；前一段（hospital-b1）的新基準改成指向它的 git 紀錄 `acb08e6`（v0.92.1 沒有換過基準，和 v0.92.0 是同一份）。差異完整版、新基準、新成品放在本 PR 較早的 commit（`8f12aad`）。
- 固定種子戰鬥其他組、畫面基準沒有變（畫面基準由 GitHub 的基準截圖檢查確認）。
- 改到的既有測試（遊戲內容那幾支，都是因為主人改了前街、十字路口，要擋的東西沒有變少）：`tests/zone.test.cjs`（前街、十字路口沒有搜索點了，搜索點的走法改用後巷 `K1s`；公車後面可能多抽一張牌；走法檢查把路線表固定住）、`tests/route-wiring.test.cjs`（搜索點從「至少 6 個」改成逐一比對 4 個，比原本嚴；竄改案例從 `J2s` 改用 `K1s`）、`tests/order-lock.test.cjs`（加前街、十字路口的牌庫順序）、`tests/hotel-xp.test.cjs`（情境探索設定清單多 `J`、`V`）、`tests/content-snapshot.test.cjs`（`show-node` 的例子從 `J2s` 改用 `K1s`）、`tests/exploration-reading.test.cjs`、`tests/exploration-reading-browser.cjs`（把前街路線表固定住，閱讀停點與版面的檢查不變）。
- 改到的既有測試（證明鏈）：`tests/archive-chain.test.cjs`（四條 hospital-b1 案例從「最後一段」改成明確找那一段，要擋下的訊息不變；加四條 street-jv 結構反向案例）。
- 反向測試：`tests/street-jv-diff.test.cjs`（24 個竄改案例都擋下；版本與成品綁定）；`tests/helpers/archive-chain.cjs` 的 `streetJvGroup` 與 `fnSegment` 的 street-jv 分支；`tools/archive-equivalence.cjs` 加 M154～M166。

## 二十一、v0.94.0 街區 PR 2（後巷＋便利商店改情境探索）的基準更新（HANDOFF T-003，主人 2026-12-25 核准內容快照、重播、函式效果、固定種子戰鬥 `full-maggie-s3` 一組，共四項）
1. **內容快照**：換之前用完整比對確認差異只在：新增 15 個節點（後巷 `KB`、`KG`、`KD1`～`KD5`、`KXN`，便利商店 `MB`、`MD1`～`MD5`、`MXN`；其中 `KXN`、`MXN` 是抽牌用的空節點，看得到的新卡是 13 張）、改 19 個節點（`K1 K1s K2 K3 K4 K5 M1 M2 M2t M3 M3s M4 M5`，前街 `J5 JD2 JD4`，十字路口 `V3 VD1 VD2`）、隨機事件 `sm_van`（搜一次就搜完）與 `sm_ding`（停電不出現）、`LV.M`（停電後自動門不響）、`ROUTE.K`、`ROUTE.M`、新增 `XPL.K`、`XPL.M`，`XPL.J`、`XPL.V` 只多舊存檔用的 `was`、旅館結局 `END_ramp`（停電換一句，主人同日核准）；沒有刪除任何東西，共同項目的順序不變。沒有退役的選項代號，新增 53 個。
2. **重播**（比照街區 PR 1「只適用這一版的嚴格說明」）：`node tools/street-km-diff.cjs --old <1822662 的 index.html> --new <本 PR 的 index.html> --base <v0.93.0 的 replay.json> --out … --save-new …`。走進後巷 `K1`、便利商店 `M1` 之前，只准有三種差異，工具把它們換回去之後，遊戲狀態、敘事、畫面選項、亂數、決策都要和舊版逐字相同：(1) `KM_TEXT` 列的 6 句換字（#183 審查的修正，30 組實際用到 3 句）；(2) 岔路 `J5` 多的一段線索；(3) 地圖上十字路口多登記的三個方向（`V3.1`～`V3.3`，只准是「還沒去過」）。走進去的那一步，亂數相同，遊戲狀態只差 `xp`，敘事只差本文，畫面只准 `M1` 多一個有電時看不到的停電選項 `M1.3`（便利商店或後巷是比較糟的那一邊時，敘事再多一段門口的線索，而且必須是本文那一種敘事）。結果：16 組逐步相同；6 組（第 6、7、8、26、27、28 組）沒有走進去，只差換字和地圖，步數、結局不變；4 組走進去（第 3、23 組後巷，第 1、21 組便利商店）；4 組（第 4、5、24、25 組）的起點就在 `K1`、`M1`，第一步就是新內容。走進去之後因為是新內容才不同；內容對不對，靠 `tests/street-km.test.cjs`。
3. **函式效果**：`node tools/fn-effects-diff.cjs --kind street-km --old … --new … --base <v0.93.0 的 fn-effects.json> --out … --save-new …`：163 個舊函式 × 24 組狀態，只有 `V3.tx` 的 6 組不同，而且只差 `KM_TX` 那一句；新增 `J5.tx`、`K1.tx`、`M1.tx`。
4. **固定種子戰鬥** `tests/combat-characterization.test.cjs` 的 `GOLDEN['full-maggie-s3']` 只換這一組：戰鬥程式沒有改；前 113 個動作和 v0.93.0 逐步相同，在後巷 `K1` 之後，下一張從固定的披薩店後門 `K1s` 變成牌庫抽到的 `KD2`，路線不同；擊殺、受傷、所在節點不變。舊值寫在該行；其他 5 組實測不變。
5. 證明鏈加第 26 段 street-km；前一段（street-jv）的新基準改成指向它的 git 紀錄 `1822662`。差異完整版、新基準、新成品放在本 PR 較早的 commit（`4ba4650`）。
- 畫面基準沒有換（由 GitHub 的基準截圖檢查確認）。
- 改到的既有測試（遊戲內容那幾支，都是因為主人改了後巷、便利商店，要擋的東西沒有變少）：`tests/zone.test.cjs`（傑西的倉庫固定路線表；搜索點的走法改用補給棧板 `Q2s`）、`tests/route-wiring.test.cjs`（搜索點剩 `Q2s`、`U2s` 兩個，逐一比對；竄改案例換成封鎖線的卡）、`tests/order-lock.test.cjs`（加後巷、便利商店的牌庫順序）、`tests/hotel-xp.test.cjs`（情境探索設定清單多 `K`、`M`）、`tests/choice-ids.test.cjs`（測試用節點換成不在這兩段的）、`tests/content-snapshot.test.cjs`（`show-node` 的例子改用 `Q2s`）、`tests/street-jv.test.cjs`（反向例子改用 `Q2s`，停電檢查多三句）、`tests/helpers/env-compat.cjs`（便利商店外面的三張新卡算戶外）。
- 改到的既有測試（證明鏈）：`tests/archive-chain.test.cjs`（四條 street-jv 案例從「最後一段」改成明確找那一段，要擋下的訊息不變；加四條 street-km 結構反向案例）。
- 反向測試：`tests/street-km-diff.test.cjs`（43 個竄改案例都擋下；版本與成品綁定；v0.95.0 照 #184 獨立審查補兩個：舊版已經去過的地點、比較糟時多的那一段不是敘事）；`tests/helpers/archive-chain.cjs` 的 `streetKmGroup` 與 `fnSegment` 的 street-km 分支；`tools/archive-equivalence.cjs` 加 M167～M186。

## 二十二、v0.95.0 街區 PR 3（封鎖線＋地鐵站改情境探索）的基準更新（HANDOFF T-003，主人 2026-12-25 核准內容快照、重播、函式效果，共三項）
1. **內容快照**：換之前用完整比對確認差異只在：新增 17 個節點（封鎖線 `QB`、`QD1`～`QD6`、`QXN`，地鐵站 `UB`、`U2c`、`UD1`～`UD6`、`UXN`；其中 `QXN`、`UXN` 是抽牌用的空節點，看得到的新卡是 15 張）、改 23 個節點（`Q1 Q2 Q2s Q3 Q4 Q5 U1 U2 U2s U3 U4 U5`；#184 獨立審查的修正 `J5 KG K5 KD1 M1 MB M5 MD1 MD3 MD4 MD5`，其中 `K5`、`M5` 也多一段岔路線索）、隨機事件 `sq_crate`、`su_vending`（搜一次就搜完）與 `sm_van`（一句話）、`ROUTE.Q`、`ROUTE.U`、新增 `XPL.Q`、`XPL.U`；沒有刪除任何東西，共同項目的順序不變。沒有退役的選項代號。
2. **重播**（比照街區 PR 2「只適用這一版的嚴格說明」）：`node tools/street-qu-diff.cjs --old <f39b5e5 的 index.html> --new <本 PR 的 index.html> --base <v0.94.0 的 replay.json> --out … --save-new …`。走進封鎖線 `Q1`、地鐵站 `U1` 之前，只准有兩種差異，工具把它們換回去之後，遊戲狀態、敘事、畫面選項、亂數、決策都要和舊版逐字相同：(1) `QU_TEXT` 列的句子（#184 審查的修正）；(2) 出口 `K5`、`M5` 多的一段線索。走進去的那一步，亂數相同，遊戲狀態只差 `xp`，敘事只差本文（這一邊比較糟時，門口再多一段，逐字列在 `QU_DOOR`），畫面只准 `Q1` 多一個聽過第七街廣播才看得到的選項 `Q1.2`（看不看得到要和旗標一致）、`U1` 的站務亭從「先快速翻、再仔細翻」改成搜一次就搜完（`QU_U1` 逐字比對）。結果：18 組逐步相同；8 組走進去（第 3、4、21、23、24、25 組封鎖線，第 1、5 組地鐵站）；4 組（第 6、7、26、27 組）的起點就在 `Q1`、`U1`，第一步就是新內容。走進去之後因為是新內容才不同；內容對不對，靠 `tests/street-qu.test.cjs`。
3. **函式效果**：`node tools/fn-effects-diff.cjs --kind street-qu --old … --new … --base <v0.94.0 的 fn-effects.json> --out … --save-new …`：166 個舊函式 × 24 組狀態，只有 `J5.tx`（5 組）、`M1.tx`（2 組）、`Q1.tx`（24 組）不同，而且只差回傳的文字；新增 `K5.tx`、`M5.tx`、`U1.tx`、`U2.tx`、`U4.tx`、`U5.tx`。
4. **固定種子戰鬥**沒有變，`GOLDEN` 沒有動。
5. 證明鏈加第 27 段 street-qu；前一段（street-km）的新基準改成指向它的 git 紀錄 `f39b5e5`。重播的差異完整版、新基準、新成品放在本 PR 較早的 commit（`064303b`），函式效果的差異完整版在 `16ba2d3`。
6. **獨立審查後重換一次**（主人 2026-12-25 另外核准，只換內容快照、重播兩項）：#185 的審查找到停電時售票亭的檯燈還亮著，連同水深、拖把柄、白天夜晚、拿到的東西沒寫到、錯字，一共改 17 句文字。內容快照 19 處不同，全部是這 17 句（其中兩句是會看停電的 getter，各多算一處），鍵與長度沒有變；重播同樣是那 12 組不同，步數都沒有變；函式效果重跑後逐位元相同，沒有換。獎勵、機率、戰鬥沒有動。
- 畫面基準沒有換（由 GitHub 的基準截圖檢查確認）。
- 改到的既有測試（遊戲內容那幾支，都是因為主人改了封鎖線、地鐵站，要擋的東西沒有變少）：遊戲裡已經沒有搜索點（`sr`）了，但是搜索點的引擎還在，所以 `tests/zone.test.cjs`、`tests/route-wiring.test.cjs` 改用只在測試裡加的搜索點與路線；`route-wiring` 另外把路線卡總數的下限從「大於 60」改成「至少 50」（兩段的固定順序各從 6 張變 3 張，總數 62 → 56；逐一比對每一張的檢查照舊）；`tests/order-lock.test.cjs`（加封鎖線、地鐵站的牌庫順序）、`tests/hotel-xp.test.cjs`（情境探索設定清單多 `Q`、`U`）、`tests/content-snapshot.test.cjs`（`show-node` 的例子改用 `U2s`）、`tests/street-jv.test.cjs`、`tests/street-km.test.cjs`（留在原地的清單多 `U2s`、`U4`；停電清單多 `MB`；新增停電線索、「他」逐一列出兩項）、`tests/combat-characterization.test.cjs`（只改註解的錯字）。
- 改到的既有測試（證明鏈）：`tests/archive-chain.test.cjs`（三條 street-km 案例從「最後一段」改成明確找那一段，要擋下的訊息不變；加三條 street-qu 結構反向案例）。
- 反向測試：`tests/street-qu-diff.test.cjs`（51 個竄改案例都擋下；版本與成品綁定）；`tests/helpers/archive-chain.cjs` 的 `streetQuGroup` 與 `fnSegment` 的 street-qu 分支；`tools/archive-equivalence.cjs` 加 M187～M209。

## 二十三、v0.95.1 #185 複查留下的小修、拆掉搜索點引擎（主人 2026-12-25 核准內容快照一項）
1. **內容快照**：換之前用完整比對確認只有 6 筆、5 處不同，都是主人核准的：`N.UD4.c[0].ok.t`（對講機先讓人報站名再報路）、`N.UD6.c[2].tb[0].t`（垃圾桶的瓶子不再排得很整齊）、`EVPOOL[1].hide`（隨機事件 `drone` 加 `hide:'dronedown'`）、`N.Q1.tm`（律師那一句「今天晚上」改「現在」）、`N.U1.t`（停電的地鐵站大廳，深夜樓梯口沒有光；getter 的函式原文和停電版的值各算一筆；#186 獨立審查後，主人 2026-12-25 重新選定這一句的寫法，這一筆重換一次）。拆搜索點引擎不影響快照（遊戲裡已經沒有節點寫 `sr`）。
2. **重播、函式效果、固定種子戰鬥都沒有變**，證明鏈沒有加新的一段。存檔的空欄位 `G.rs` 留著：拿掉的話 30 組每一步的存檔都會不同。`UD5.1` 改字會讓第 5 組不同，這次不改（見 HANDOFF）。
- 刪掉的測試（主人 2026-12-25 選「這次就拆」，測的都是被刪的搜索點引擎）：`tests/zone.test.cjs`「搜索點只能挑一件，挑完往前走」的走法；`tests/choice-ids.test.cjs`「搜索點選過的記代號」兩行（`srSt`）；`tests/street-jv.test.cjs` 用測試搜索點做的反向例子一行；`tests/route-wiring.test.cjs` 的 `ROUTE.search` 房間檢查與三個竄改案例（拿掉 `sr`、漏掉往房間的選項、漏掉房間的 `next`）。
- 只拿掉不會再成立的條件：`tests/hotel.test.cjs`、`tests/hospital.test.cjs` 的 `srOut`，`tools/reach-measure.cjs` 的 `R.search`。
- 改寫後留下的檢查：`route-wiring`、`zone` 改成「再寫 `sr`、`search`、`sn` 就失敗」，另外確認五支引擎函式都不在、每個節點在走過所有地點的狀態下也不會出現「不再找了，往前走」；「地上還有東西先停下來」改用條件不符合被跳過的卡測；「快速翻完留在原地、仔細翻完才往前」獨立成一項；`route-wiring` 加一個路線中間卡的竄改案例（`QXN`）。
