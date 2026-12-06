# 旅館二樓場景背景圖（v0.81.0）

- 風格 C（3A 寫實生存恐怖冷暗調），主人逐張審核定案（2026-12-07）。`bg_2f_corridor_guard` 畫面裡有靠牆的保全屍體，這是故事原文 B1 的描寫，主人審核過；其餘 8 張沒有人物。
- **來源**：主人在對話裡親自傳來的 9 張高解析單張圖（各 1376×768 JPEG）。原圖 SHA-256 一併記在下表，方便日後比對。
- **處理**：只做縮放，沒有調色、銳利化或裁切。Lanczos 縮成 1280×720，WebP quality 85（Pillow，method 6）。原圖比例 1376:768（約 1.792）比 16:9（1.778）略寬，縮放時直接拉成 16:9（水平方向約 0.8%），和 v0.79.0 三樓做法相同；畫面顯示用 `object-fit: cover`。
- 每張都和主人給的畫面說明逐張肉眼核對過（縮圖拼成一張檢查），檔名與場景對應正確。

| 檔案 | 大小 | WebP SHA-256 | 原圖 JPEG SHA-256 | 對應節點 |
|---|---:|---|---|---|
| `img/bg_2f_corridor_guard.webp` | 87,262 bytes | `ac91543563d8b0c5b87a163b528f2fe54be5a591b262bfbad9054bd184f7f75d` | `b75147443429d9a94311290327964b77e2e149c1c010594f86998cf430edd175` | B1、B2、B1w（前段落地窗走廊＋靠牆保全屍體） |
| `img/bg_2f_corridor_mid.webp` | 61,454 bytes | `1186dccba7389550ff985a1b6de30cd9f7d00a6f0af350b8962fcd1743396903` | `e85e887c4ef56e046091ea6067c72c856e45e621313287bd6676a2abfc7145bf` | BXN、BD1、BD2、BD6（中段客房走廊＋204 敞門光帶） |
| `img/bg_2f_security.webp` | 51,984 bytes | `949897f400e140f5ecfeda3566b830a57836a1eb21d23183c49f50b4f5a8c7d4` | `e95acddf30c3b5692194a6cfa2c90d52b31e6c16427f23fc695454752dbe0d41` | B2p（保全室） |
| `img/bg_2f_maple.webp` | 74,692 bytes | `1eeb391b40c80355acea590f03c5043e303259c693c017fa10edbad1bc234570` | `3daee5003feb2a6cd47f73661a7b5587e411cfa4a82602a6c8e594cfa504f726` | B2m（楓葉廳） |
| `img/bg_2f_cloakroom.webp` | 57,672 bytes | `892615b182190d6d0fa610581246aedc8ce9f0b3abf43ac17efc9873a907ebe7` | `1e8a335850858145e099bf0353eb453fcee36553ff52e9777af689f63722f9b5` | BD3（衣帽間） |
| `img/bg_2f_bridal_door.webp` | 56,290 bytes | `2cff5384dc9cdb81e60784276b2f5d69baa9efb332149f6f631a6fdb772ec350` | `50bcf2b11971119431c9a7a79341da4dbacfcecfe08ded6bbcb84598c9fa3bf4` | BD5（新娘休息室門外） |
| `img/bg_2f_banquet.webp` | 54,922 bytes | `0a7197a1f96608645ced689f33c8dbbaf495de01b9fff7c7b2a255fc5843a0d0` | `66c076510cea9f6dd3e47f36467abace56c51406d1b5cf4a9d9f0d24898cdf1b` | B2x、B2w、BD4（婚宴散場宴會廳） |
| `img/bg_2f_bar.webp` | 43,840 bytes | `eb3e82c46ac9cfcbb8668c48f29487147d234b3fbcc90491ace2ff342d24d943` | `d3949c3c67f1871d34c8922d51587234d15b5ff21d6ba32236d965654cc81bef` | B2b（宴會廳吧台） |
| `img/bg_2f_exit.webp` | 42,672 bytes | `f79b158786906cedbff51629d672e2ef7086913d92d038ceaae3a431daab1cdc` | `39c547c2bb370c016124ad819016d1e0bce34fde65a1dd1727d1be733abec832` | B4（二樓出口） |

- 二樓 17 個節點中 16 個有背景，只有 **BXQ（二樓・繼續翻）維持暗底**。
- 顯示規則不變：只看 `G.node`，不寫存檔；9 張都是 priority 2、required false（`node tools/build_assets.cjs` 產生）。淡入淡出邏輯沒改。

## 截圖檢查（本機 Chromium／Playwright，2026-12-07）
- 844×390、393×690、1280×720 三種尺寸，各拍 B1、BD1、B2p、B2m、BD3、BD5、B2x、B2b、B4 與 BXQ（共 30 張），每張都確認 `#scbg` 顯示的是對照表那張圖、BXQ 沒有背景，沒有頁面錯誤。逐張親眼看過：敘述與選項文字清楚，沒有被裁切或擋住。393×690 是遊戲既有的直式自動轉橫向畫面。
- 截圖方式是直接設定節點後重繪（不跑完整移動流程），所以只用來檢查版面與背景，不代表那一步的遊戲流程。
- B1 的保全屍體位於選項面板正後方，透過半透明面板看得到輪廓；選項文字仍清楚。

## 全部預載的圖片記憶體（實測）
- 開場全部預載（v0.80.0）會把所有 `img/bg_` 背景先解碼。圖片解碼預算維持 48MB（50,331,648 bytes），每張 1280×720 解碼後約 3.69MB，14 張共 51,609,600 bytes，超出預算約 1.3MB。
- 本機 Chromium 實測：14 張依序解碼完，峰值 51,609,600、結束時 47,923,200；最早解碼的 `bg_2f_banquet` 被依最久未用規則放掉，其餘 13 張保留。被放掉的圖檔仍在素材快取，走進宴會廳時從本機重新解碼（不連網），再照淡入淡出顯示。預算與預載程式這次都沒改；主人 2026-12-07 決定改由 HANDOFF T-014（素材記憶體預算）處理。
