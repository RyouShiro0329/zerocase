# 開始畫面封面整合

- 主人選定紅黑色檢驗桌封面並授權開始；素材由主人提供的 Google 雲端硬碟取得。
- 起點：最新 main `c89eb81`，v0.76.5／Build180。分支：`feat/opening-case-cover`。
- 只在 `src/head.html` 原有 `#gate` 樣式換背景，置中等比例填滿。標題、說明、按鈕、帳號區與轉向沿用原版。
- `img/opening-case-cover.png` 保留下載原檔，1672×941、RGB、1,956,329 bytes；沒有重畫、重新壓縮或改色。SHA-256：`fde248cacbc5658520870d437cf4c1f3d31cdf6ffe10a3ec5eff6b1dc0d7fba0`。
- 圖片無法載入時沿用深色底。素材雜湊、索引、Service Worker 與成品由建置工具產生。

## 驗證

`CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node tests/opening-cover-browser.cjs`

- 通過：844×390、393×690、1280×720，各包含帳號區隱藏／顯示，共六組。
- 同一瀏覽器載入原版 `c89eb81:index.html` 與本版，逐項比較標題、說明、兩個入口及帳號控制項文字與實際座標，完全相同，且全部在畫面範圍內。
- 圖片解碼、CSS 背景引用與填滿方式、真實「不要全螢幕，直接進入」操作通過，必要素材與程式錯誤為零。
- 六張截圖均已親眼檢查。直向尺寸依原規則轉為橫向。
- 帳號區使用隔離的顯示情境，沒有登入 Google 或連正式 Firebase。瀏覽器測試不代表 Android 實機驗收。
- 既有 `tests/baselines/ui/` 截圖、內容快照、重播紀錄與 `tests/guard.test.cjs` 完全未改；新封面與舊開始畫面截圖會有刻意的視覺差異，須如實回報，不能當成通過。
- Android：待主人實機驗收。正式 Google 登入、Firebase 多人：未測試（本次只整合封面，測試隔離外部連線）。

原設計規則變更：沒有。沒有新增遊戲文字，不需重建字型。

版本：v0.76.6／Build181；時間：2026-12-05T15:08:01+08:00（Asia/Taipei）。成品 SHA-256：`1ca574c66bfb87a88d2dea8de9f194bdb53fec2edbad0191848f86c46d5b6c9d`。

FAST：通過693、失敗0、未測試3（既有TODO：環境相容、壓力顯示、音效缺口）。完整冒煙、長路線、生存、QTE、真實音訊、固定版面與多人模擬：未測試（FAST模式不執行，交由PR雲端測試）。
