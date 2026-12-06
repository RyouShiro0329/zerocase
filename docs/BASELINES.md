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
  1. 舊基準（含 `fn-effects.json`）複製到 `tests/baselines/replay/archive/<舊版本>/`，**不准覆蓋已有的封存**。
  2. 用 `tools/replay-diff.cjs` 對新、舊兩份 `index.html` 逐步說明差異，只接受下面四種：
     - `drop`（預設）：畫面選項清單少了看不到的選項（`--drop-choice 代號,…`）。
     - `ev-id`：`G.ev`／`G.evSeen` 從「第幾張」換成事件代號（`--ev-order`）。
     - `seed`：同一份遊戲，對照組對正式版，只差在事件裡的子種子（技術債第 4 步刪除 PR（二）用過；v0.76.0 已連同對照組工具刪掉，`archive/` 的證明檔保留）。
     - `drop-field`：`G` 少了幾個欄位（`--drop-field 欄位,…`）。
     - `combat-rule`：**只適用 v0.76.0**（骰子與連擊規則，主人 2026-12-02 選 A 並收緊；工具擋下其他版本，`chain.json` 只能有一段、寫 `適用版本`）。新版裝記錄鉤子逐步記下實際觸發的規則；每一步相同、或只差死掉的敵人血量是負數（換回 0 後相同），第一個實質差異的那一步新版必須實際觸發第 2、3、4 條。以後改戰鬥規則要另外跟主人定差異說明的方式，不能沿用。
     - `window301`：**只適用 v0.78.0**（301 窗戶捷徑，主人 2026-12-06 選 A；舊的一邊必須是 v0.77.0、新的一邊必須是 v0.78.1，工具擋下其他版本，`chain.json` 只能有一段、寫 `適用版本`）。每一步相同；或動作相同、只差在 v0.78.0 白名單（新增旗標 `sawfireescape`、`rd_rwin` 0→1、四段改寫的固定文字、A6 規則提示換句、窗戶選項 `A1w.2`／`A1w.3`／`A6.3`／`A6.4`／`$win`／`$win2` 以及指向它們的徵兆提示），套用後雜湊完全相同；第一個動作不同的步驟，新版必須是在上一個畫面選了上述窗戶選項，之後連帶不同。以後的內容改動不能沿用。
  3. 結果（`--out`）放進 `archive/`，在 `archive/chain.json` 加一段（舊基準 → 差異說明 → 新基準）。`tests/replay.test.cjs` 檢查整條鏈接得上，最後一段的新基準就是現在的 `replay.json`。
  4. 有任何解釋不了的差異，就停下來回報，不重記。

### v0.76.0 戰鬥差異工具的固定測試素材（主人 2026/12/03 定案）
- `tests/baselines/replay/archive/v0.76.0/index.html` 是 `git show 8992d2b:index.html` 原封封存；SHA-256 必須為 `567419cf6da98112b69354f1660f74702e66cf8a53e328f0684a23f1803f8b8d`。`tests/replay-diff-combat-rule.test.cjs` 載入前先驗雜湊，不對立即失敗。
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
- 保留到它第一次因為刻意改動（例如改了 `doChoice`／`reseed`）而對不上為止，在那個 PR 一起刪掉，逐項列在 PR。`archive/` 裡的證明檔永久保留。
- **不准為了讓它繼續通過去改它的舊基準。**

## 六、v0.76.2 閱讀節奏的嚴格對照（主人於 PR #129 開發對話核可）
- `node tools/exploration-reading-diff.cjs --old tests/baselines/replay/archive/v0.76.1/index.html --new tests/baselines/replay/archive/v0.76.2/index.html --base tests/baselines/replay/archive/v0.76.1/replay.json --out <差異.json> [--save-new <新版紀錄.json>]`。
- 只適用這兩個歷史版本，不對未來根目錄成品綁版本。舊成品 SHA-256 固定 e95df50d9364ca89f5a8acdf4adc731c173b5639fd835c110c3dfc31223b4716；新成品雜湊見差異檔。舊 replay／fn-effects 原封保留，不覆蓋。
- 舊版先與原基準逐步雜湊相同才可對照；每個原動作對齊新增至多一次純閱讀確認，完整G、RSTATE、選項與非格式敘述必須一致。G只統一無等待的gw未設／null；內容雜湊排序物件鍵但不動陣列與值，原始完整紀錄不變。
- 30組、5446原動作＋2417閱讀確認；所有新增步驟仍完整記錄。新原始紀錄7863步與差異檔接進chain.json，replay.test.cjs逐步檢查，未說明的數值／文字／選項／亂數改動由反向測試擋下。
- 測試機器人的續命／整備不在純閱讀多做一次，原遊戲行動額度不減少；原六組戰鬥GOLDEN保留，新增確認另驗，原動作與數值仍完全符合原鎖定。

### v0.76.3 多人純分頭補齊的唯讀查核
- 同一工具另只接受old=v0.76.2、new=v0.76.3，種類reading-split；用各自歷史index及archive/v0.76.2/replay.json做唯讀對照。其他版本組合拒絕。
- 原30組7863步的完整原始雜湊全部相同，因此沒有更新任何既有重播或證明鏈；摘要在docs/qa/exploration-reading/split-regression.json。
- 原30組未走到這個獨立純分頭分支，另外使用原場景A4b，對照前一候選與新版完成閱讀後的全部G及敘述；只多閱讀提示與無等待gw未設／null，不放寬數值檢查。原歷史成品與差異檔不覆蓋。

## 七、v0.78.0 301 窗戶捷徑的基準更新（主人 2026-12-06 選 A：只補基準與證明，不改遊戲程式）
- 封存：`archive/v0.77.0/index.html`＝`git show 8b1a7ad:index.html`（SHA-256 `c7d80830ccc7f1c20d296f10e54d6cc7c22d067ff59c74bfa6cee067499f13c0`），`archive/v0.78.1/index.html`＝`git show a0b6dec:index.html`（SHA-256 `99205857042ecb369a495c57e49cf2eb26be8342b054adafad9af3fd1ffd54d6`）。舊 `replay.json`／`fn-effects.json` 和既有封存 `archive/v0.76.2/replay.json`、`archive/v0.75.11/fn-effects.json` 逐位元相同，`chain.json` 前兩段的路徑改指那兩份封存（內容不變），再接新的一段。
- 重播：`node tools/replay-diff.cjs --kind window301 --old tests/baselines/replay/archive/v0.77.0/index.html --new tests/baselines/replay/archive/v0.78.1/index.html --out tests/baselines/replay/archive/v0.78.0-window301-diff.json`。28 組完全相同；第 1 組前 12 步只差白名單、第 12 步選了 `$win`；第 21 組前 2 步只差白名單、第 2 步選了 `A1w.3`。v0.77.0 這一邊和舊基準逐步雜湊相同；新的 `replay.json` 用 `replay-compare.cjs --record` 記，和工具 `--save-new` 的紀錄完全相同；v0.78.0（6afdd7c）的成品對新基準重播也逐步相同。
- 函式效果：`node tools/fn-effects-diff.cjs --kind window301 --old …v0.77.0… --new …v0.78.1… --base tests/baselines/replay/archive/v0.75.11/fn-effects.json --out tests/baselines/replay/archive/v0.78.0-window301-fn-diff.json --save-new tests/baselines/replay/fn-effects.json`：119 個函式 × 24 組狀態只有 `A6.onEnter` 第 20 組不同，拿掉舊版規則提示和它寫的 `rdn_rwin` 後逐字相同；旗標清單沿用舊基準。
- 反向測試：`tests/replay-diff-window301.test.cjs`（版本拒絕、改無關文字／多一個旗標／別的節點 onEnter 都必須判定為沒有解釋的差異、白名單單元檢查）。
- 內容快照照 `--update-snapshot` 更新（31 處，全部是 v0.78.0 的窗戶改動，清單在 `docs/qa/window301/baseline-update.md`）；`GOLDEN` 的 full-maggie-s3、full-dar-s5 兩組、`hotel-xp` 的 win3 路線逐項在該行寫原因；`exploration-reading` 把 `rd_rwin` 固定成新版的 1（舊版 0.35 機率造成時好時壞）。
