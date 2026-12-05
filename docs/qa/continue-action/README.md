# 確認按鈕「繼續行動」（v0.78.1／Build185）

主人核准：結果閱讀／地面物品確認畫面的「繼續往前」改為「繼續行動」，移除它上方的「打開背包」按鈕，頂列背包保留；單人與多人一起套用。沿用草稿PR #136，起點6afdd7c（v0.78.0／Build184）；最新main仍8b1a7ad。

## 修改範圍

- `src/ui.js` 既有gw分支只保留data-gwgo；原多人ready、死亡／失控不可操作條件、物品提示保留。
- 地面物品提醒的可見按鈕名稱同步為「繼續行動」。`src/engine_b.js` 的logLineText只轉換那一句sys提醒，L_out先記錄原文再轉顯示文字；`src/ui_panels.js`重繪使用相同轉換。其他類別、劇情句子與內部LOG原文不變。
- 沒有修改劇情資料、閱讀停點、結算、時間、警戒、投票與多人前進規則；沒有更新任何基準、快照、重播或guard。

## 驗證

- 建置一致性：通過。SHA-256：`99205857042ecb369a495c57e49cf2eb26be8342b054adafad9af3fd1ffd54d6`。
- `node --test tests/reading-prompt-display.test.cjs`：2項通過，原隱藏提示檢查完整保留；新增精確轉換、其他類別／敘述不變與內部原文保留檢查。
- `node --test tests/live-reading.test.cjs tests/reading-prompt-display.test.cjs`：5項通過；正式站操作輔助的反向案例仍驗種子、等待、目的地、按鈕重複、背包缺少與實際前進。
- `CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node tests/exploration-reading-browser.cjs`：三尺寸通過。每尺寸實際驗證空地閱讀、頂列背包可開關、物品可撿取、確認後到下一場景、多人成員確認與等待；原有移動至少900ms、版面不超界、無undefined／NaN與必要資源錯誤檢查保留。
- browser-results.json保留實際報告。每尺寸閱讀、地面物品、多人各1張，共9張截圖均親眼檢查（844×390、393×690、1280×720）；另有既有抵達場景檢查，不列入這9張。
- replay-unchanged.json：與前一候選v0.78.0逐步唯讀對照，30／30組的完整狀態、敘述與選項雜湊相同；本次沒有新增遊戲行為差異。
- 最終FAST703項：通過693／失敗7／未測試3（既有TODO）；失敗均為PR136原有301內容與歷史基準差異；實際結果見fast-summary.json。PR136先前301玩法改動造成的舊基準差異仍保留，不能宣稱整份PR測試全數通過。
- Android：待主人實機驗收。正式Firebase：未測試（瀏覽器測試使用模擬傳輸）。

## 既有測試調整

`tests/exploration-reading-browser.cjs`兩處打開背包的操作改從頂列按鈕進入，保留原本開關與撿取驗證；新增確認區只有1個按鈕、正確名稱、地面提示即時／重繪一致、多人全員確認檢查。沒有刪掉原斷言或降低門檻。

正式站操作輔助 `tests/helpers/live-reading.cjs` 隨本次UI改驗確認區沒有背包、頂列背包存在；`tests/live-reading.test.cjs`保留全部原反向情境並加上重複背包的反向案例。正式站專項只在main部署後比對同一成品，本次未假稱已完成正式站實測。
