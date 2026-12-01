# 內容快照、重播與戰鬥基準的操作說明

規則在 `docs/RULES.md` 三之二（第 7、8、10、12 條）。這份只寫**怎麼做**：指令、檔案在哪、證明鏈怎麼接。各工具的完整用法寫在檔案開頭的註解。

**共同原則：不准為了讓測試通過去改基準、快照、重播紀錄。** 每一次更新基準，PR 都要逐項說明原因。

## 一、內容快照與跨檔案修改棘輪
- 基準檔：`tests/baselines/content/snapshot.json`（所有資料表的最終內容）、`tests/baselines/content/patch-layers.json`（跨檔案修改清單）。測試：`tests/content-snapshot.test.cjs`。
- `node tools/content-snapshot.cjs`：檢查兩者。
- 內容是**刻意改的**：`node tools/content-snapshot.cjs --update-snapshot`，PR 寫原因。
- 跨檔案修改棘輪是 0，測試的上限 `CEILING` 也是 0：新增任何一處跨檔案修改都會失敗，手改基準檔也一樣會失敗。`--update-layers` 只在搬檔、改檔名（總數不變）時用，數量變多會拒絕。
- 看某個節點的完整定義與出處：`node tools/show-node.cjs <代號>`（其他表用 `LV.A`、`EVPOOL.atm` 這種寫法）。

### 純整理（玩家看到的內容不變）
1. 先盤點依表內順序在跑的程式：`N` 的順序影響抽牌、`EVPOOL` 的順序影響抽事件。這些由 `tests/order-lock.test.cjs` 鎖住，快照抓不到。
2. 整理前先留一份舊快照，整理後跑 `node tools/snapshot-classify.cjs <舊快照.json>`。只准兩類差異：**函式原文**（合併後原始碼寫法不同，計算結果相同）、**表內順序**（`N`、`LV`、`ROUTE`、`END` 的項目位置）。`EVPOOL` 的順序、同一個地點的節點先後、欄位順序、選項順序都不准動。
3. 通過後才 `--update-snapshot`，PR 附上分類結果。

### 刪內容
1. 先用 `node tools/reach-measure.cjs`（約 22 分鐘；`--quick` 約 5 秒）量測，列清單給主人逐項同意。要留作素材的先封存到 `docs/archive/`。
2. 被刪的路徑（和只刪掉的函式原文片段）逐項寫進 `tests/baselines/content/removals/<名稱>.json`（格式見 `tools/snapshot-classify.cjs` 開頭）。
3. `node tools/snapshot-classify.cjs <刪除前的快照.json> --removed tests/baselines/content/removals/<名稱>.json` 證明除此之外沒有其他差異，再 `--update-snapshot`。

## 二、重播基準（`tests/baselines/replay/replay.json`）
- 30 組固定種子，每一步的動作、遊戲狀態 `G`、全部敘事文字、畫面選項都要和基準相同。測試：`tests/replay.test.cjs`。比對：`node tools/replay-compare.cjs`（`--only N` 只跑一組；`--html 檔 --dump 資料夾` 寫出每一步找差異）。
- **重記只限差異已逐項解釋清楚的情況**，步驟：
  1. 舊基準（含 `fn-effects.json`）複製到 `tests/baselines/replay/archive/<舊版本>/`，**不准覆蓋已有的封存**。
  2. 用 `tools/replay-diff.cjs` 對新、舊兩份 `index.html` 逐步說明差異，只接受下面四種：
     - `drop`（預設）：畫面選項清單少了看不到的選項（`--drop-choice 代號,…`）。
     - `ev-id`：`G.ev`／`G.evSeen` 從「第幾張」換成事件代號（`--ev-order`）。
     - `seed`：同一份遊戲，對照組對正式版，只差在事件裡的子種子。
     - `drop-field`：`G` 少了幾個欄位（`--drop-field 欄位,…`）。
  3. 結果（`--out`）放進 `archive/`，在 `archive/chain.json` 加一段（舊基準 → 差異說明 → 新基準）。`tests/replay.test.cjs` 檢查整條鏈接得上，最後一段的新基準就是現在的 `replay.json`。
  4. 有任何解釋不了的差異，就停下來回報，不重記。

## 三、函式效果基準（`tests/baselines/replay/fn-effects.json`）
- 每個節點的 `onEnter`／`tx` 在 24 組固定狀態下的執行結果。由 `tests/replay.test.cjs` 檢查。
- **預設不准重記。** 主人明確允許時，用 `node tools/fn-effects-diff.cjs --old 舊.html --new 新.html --base 舊基準.json --drop-field … --save-new 新基準.json`（旗標清單沿用舊基準，測的狀態完全一樣），同樣封存舊基準、接進證明鏈。
- **不要用 `node tools/replay-compare.cjs --record` 重記**：它會照現在的原始碼重抓旗標清單、重寫 `fn-effects.json`，刪掉程式時清單一變，所有狀態都跟著變。重記重播時也要確認 `fn-effects.json` 沒有被它改掉。

## 四、固定種子戰鬥基準
- `tests/combat-characterization.test.cjs` 的 `GOLDEN`（6 組固定種子戰鬥）要維持；改到戰鬥或亂數、真的要改基準時，照重播的原則逐項說明。

## 五、只為證明舊版行為而存在的工具
- 目前有：`tools/legacy-ev-seed.cjs`（事件子種子換回 v0.75.7 的「第幾張」）、`tests/combat-characterization.test.cjs` 的 `LEGACY_SEED_GOLDEN` 和用它的那一段測試、`tools/replay-compare.cjs --legacy-ev-seed`、`tools/replay-diff.cjs` 的 `--old-legacy-ev-seed`／`--new-legacy-ev-seed`。
- 保留到它第一次因為刻意改動（例如改了 `doChoice`／`reseed`）而對不上為止，在那個 PR 一起刪掉，逐項列在 PR。`archive/` 裡的證明檔永久保留。
- **不准為了讓它繼續通過去改它的舊基準。**
