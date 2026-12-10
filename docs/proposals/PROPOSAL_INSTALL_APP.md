# 零號病例：加入主畫面、全螢幕按鈕、強制載完素材（定案，待正式實作）

2026-12-08（Asia/Taipei）主人與露涅希亞討論定案。**排在三欄介面 PR（feat/ui-three-col，v0.83.0）合併之後**，另開一個小 PR（patch）。正式實作時把結論寫進倉庫 `docs/DESIGN.md`，HANDOFF 加一條 T 編號指向本文件。

## 一、結論
1. **支援「加入主畫面」（Android、iPhone 都要）**
   - 加網頁 App 設定檔（web manifest）：名稱「零號病例」、`display: fullscreen`、`orientation: landscape`、深色背景與主題色、`start_url`／`scope` 對到 `/zerocase/`。
   - iPhone 專用標籤：`apple-mobile-web-app-capable`、`apple-mobile-web-app-status-bar-style`（black-translucent）、`apple-mobile-web-app-title`、`apple-touch-icon`。
   - 圖示用主人自己的開場「零」字標 `img/opening-zero-mark.png`（1254×1254）縮成 512、192（manifest）與 180（apple-touch-icon），不另外生成新圖。
   - 從主畫面打開（`display-mode: fullscreen／standalone`，或 iOS 的 `navigator.standalone`）時，跳過「進入遊戲」要求全螢幕這一步。
2. **「不要全螢幕，直接進入」只在電腦顯示**。判斷：主要輸入是滑鼠且沒有觸控（`matchMedia('(pointer:fine)')` 且 `maxTouchPoints===0`）。手機、平板一律走全螢幕，失敗時沿用既有的 `.r90` 轉 90 度。
3. **提醒 iPhone 存檔分開**：iOS 的主畫面 App 和 Safari 是不同的儲存空間，存檔互相看不到。從 iPhone 主畫面 App 開啟（或在 iPhone Safari 開啟）時，在適當位置提示，並引導綁定 Google 雲端同步。Android 沒有這個問題。
4. **強制全部素材載完才能進遊戲**（取代 v0.80.0「網路慢時核心素材好了 6 秒後出現『先進遊戲（其餘素材在背景下載）』」與「最多等 25 秒」）：
   - 拿掉「先進遊戲」按鈕，以及「最多等 25 秒、沒載完的在背景繼續」等說明文字。
   - 保留「重新載入資源」，載入失敗時顯示是哪個檔案失敗，不能卡死在載入畫面。
   - **配樂（media）只要「可以開始播放」就算載好**（主人選 A），不要求整首下載完（串流格式瀏覽器不保證整首先下載）。
   - 第二次開啟從手機快取讀取，行為不變。

## 二、已確認的現況（v0.82.1 程式）
- `sw.js` 會攔截網路請求，符合 Android 安裝條件；`index.html` 的導覽請求一律 `fetch(r,{cache:'no-cache'})`，素材用雜湊碼鍵快取。
- **升版後主畫面 App 會自動更新**：下次重新開啟就是新版、只重抓改過的素材，不用重新安裝。例外：App 留在背景時切回去仍是舊版（要滑掉再開）；沒有網路打不開（主程式沒有存進快取，和現在網站版一樣）；圖示／名稱改了 Android 約一天內更新、iPhone 要重新加入。這些不改。
- 倉庫目前沒有 manifest，也沒有 iOS 的 apple-mobile-web-app 標籤。

## 三、風險與待測
- iPhone 主畫面 App 無法鎖定橫向，玩家要自己橫拿；直拿時照舊轉 90 度。
- iPhone 主畫面 App 的 Google 登入流程可能和 Safari 不同，需要 iPhone 實測（露涅希亞沒有 iPhone，請主人的朋友協助）。
- 強制載完：第一次約 26 MB，訊號差時可能要一兩分鐘以上。
- 有觸控螢幕的筆電會被判成觸控裝置、看不到「不要全螢幕」，影響小、可接受。
- 開場（gate）與載入畫面會變：`tests/baselines/ui/` 的 gate 三種尺寸等基準要先列舊圖新圖給主人核准；說明文字相關測試要逐項說明。

## 四、待測清單（實作 PR）
- 自動：manifest 能解析、欄位正確；圖示尺寸正確；電腦／觸控裝置的按鈕顯示判斷；standalone 時不要求全螢幕；載入失敗時不出現「先進遊戲」、出現重試與失敗檔名；配樂可播放即算完成。
- 截圖：844×390、393×690、1280×720 的開場與載入畫面。
- 實機：Android 加入主畫面後全螢幕橫向（待主人實機驗收）；iPhone（待朋友協助）。
