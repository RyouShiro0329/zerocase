# 旅館三樓場景背景圖（v0.79.0）

- 風格 C，無人物、無醫療設備、無可讀文字；主人逐張審核定案（2026-12-06）。
- **來源**：主人親自傳來的 5 張高解析單張圖（各 2752×1536 JPEG），不是交接說明 `HANDOFF_3F_BG.md` 附的壓縮檔 WebP（主人 2026-12-06 指示「全部用單張的處理」）。交接說明裡的檔案大小與 SHA-256 因此作廢，以下是實測值。
- **處理**：只做縮放，沒有調色、銳利化或其他修改。Lanczos 縮成 1280×720，WebP quality 85。原圖比例 2752:1536（約 1.792）比 16:9（1.778）略寬，縮放時直接拉成 16:9（水平方向約 0.8%，肉眼看不出），沒有裁切；和交接說明的 WebP 做法相同。畫面顯示用 `object-fit: cover`，所以實際顯示也不受影響。
- 每張都已逐張比對交接說明的 WebP 縮圖，確認場景對應正確。

| 檔案 | 大小 | SHA-256 | 對應 |
|---|---:|---|---|
| `img/bg_301.webp` | 26,984 bytes | `33fd262594cefe8052a05bc28e2bee07932e5fe6967e78557b3f440d7db84d5d` | 301 號房（風格 C 門底紅光定案版，取代 v0.77.0 的舊圖） |
| `img/bg_3f_corridor.webp` | 29,908 bytes | `5cb609b3aa3fdbc0ad44347e570e4cbf8506c233817fec955c4103b7b33c41cc` | 三樓通用走廊 |
| `img/bg_3f_barricade.webp` | 34,514 bytes | `c377cddfab03f0eb1c915b303c1095caada72e01892fbd6888006a0fde01e46a` | AT1 三樓防火門路障 |
| `img/bg_3f_exit.webp` | 34,054 bytes | `62c6af303fc2b7d5255d2c4e8b99aff8513333d9228bc8c823d66cf22e1eb224` | A6／A6b 三樓出口 |
| `img/bg_3f_stairs.webp` | 67,998 bytes | `510cb96dd93bba96d1338370f61ebdc2823999db8ddf7e0400d8efc90e3cc25f` | A6e 東側樓梯間 |

- 顯示規則：只看 `G.node`，不寫存檔；走進才載入（priority 2、required false）。
- 原 v0.77.0 的 `img/bg_301.webp`（20916 bytes，SHA-256 `c5f86e06…b3dd`）已被覆蓋移除；倉庫內沒有它的其他尺寸或副本。

- 畫面基準（2026-12-06 主人核准部署）：只更新 6 張 `tests/baselines/ui/` 的 `{844x390,1280x720,393x690}-{exploration,combat}`，取自雲端 ui_quick（run 47645283944）實際截圖，與本機相同。gate 三張雲端差異 0 像素，未更新。`manifest.json` 的 `indexSha256` 同步為 `1aad8f17d08b0f4eed00a93d56510eb0f46d34b1e60e9e69037cf53f466ddb7c`。
