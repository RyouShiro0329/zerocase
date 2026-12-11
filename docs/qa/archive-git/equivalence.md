# 差異說明檔瘦身＋舊檔改指向 git：檢查力對照（HANDOFF T-013）

由 `node tools/archive-equivalence.cjs --md docs/qa/archive-git/equivalence.md` 產生（2026-12-11 16:22 台北時間）。

- 舊檢查：`3ff8fcd`（PR #142 合併）`tests/replay.test.cjs`「重記過的重播基準接得上舊基準」原文，讀完整差異檔與原本的複製檔（從 git 取出、驗過 SHA-256）。
- 新檢查：`tests/helpers/archive-chain.cjs`，讀瘦身檔與 git 紀錄。
- 只有舊格式才有的欄位（逐步雜湊清單、成對雜湊的第二份、函式結果陣列）新格式不存，沒有對應案例；它們能推出來的東西改由新檢查從基準直接算（見 `tests/helpers/archive-chain.cjs` 開頭）。

| 案例 | 竄改 | 哪一段 | 舊檢查（完整檔） | 新檢查（瘦身＋git） |
|---|---|---|---|---|
| M00 | 沒有竄改 | 全部 | 通過 | 通過 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 1 段（drop） | 擋下 | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 1 段（drop） | 擋下 | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 1 段（drop） | 擋下 | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 1 段（drop） | 擋下 | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 1 段（drop） | 擋下 | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 1 段（drop） | 擋下 | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 1 段（drop） | 擋下 | 擋下 |
| M08 | 差異檔「種類」被改 | 第 1 段（drop） | 擋下 | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 1 段（drop） | 擋下 | 擋下 |
| M10 | 舊基準少一組 | 第 1 段（drop） | 擋下 | 擋下 |
| M11 | 差異檔多列一筆不存在的不同步驟 | 第 1 段（drop） | 擋下 | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 2 段（ev-id） | 擋下 | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 2 段（ev-id） | 擋下 | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 2 段（ev-id） | 擋下 | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 2 段（ev-id） | 擋下 | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 2 段（ev-id） | 擋下 | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 2 段（ev-id） | 擋下 | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 2 段（ev-id） | 擋下 | 擋下 |
| M08 | 差異檔「種類」被改 | 第 2 段（ev-id） | 擋下 | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 2 段（ev-id） | 擋下 | 擋下 |
| M10 | 舊基準少一組 | 第 2 段（ev-id） | 擋下 | 擋下 |
| M11 | 差異檔多列一筆不存在的不同步驟 | 第 2 段（ev-id） | 擋下 | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 3 段（seed） | 擋下 | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 3 段（seed） | 擋下 | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 3 段（seed） | 擋下 | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 3 段（seed） | 擋下 | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 3 段（seed） | 擋下 | 擋下 |
| M08 | 差異檔「種類」被改 | 第 3 段（seed） | 擋下 | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 3 段（seed） | 擋下 | 擋下 |
| M10 | 舊基準少一組 | 第 3 段（seed） | 擋下 | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 4 段（drop-field） | 擋下 | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 4 段（drop-field） | 擋下 | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M08 | 差異檔「種類」被改 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M10 | 舊基準少一組 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M11 | 差異檔多列一筆不存在的不同步驟 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M17 | 函式效果舊基準某個函式改一筆結果 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M18 | 函式效果差異少列一筆 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M19 | 函式效果差異某一筆標成「不一致」 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M20 | 函式效果新基準的旗標清單改掉 | 第 4 段（drop-field） | 擋下 | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 5 段（combat-rule） | 擋下 | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 5 段（combat-rule） | 擋下 | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 5 段（combat-rule） | 擋下 | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 5 段（combat-rule） | 擋下 | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 5 段（combat-rule） | 擋下 | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 5 段（combat-rule） | 擋下 | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 5 段（combat-rule） | 擋下 | 擋下 |
| M08 | 差異檔「種類」被改 | 第 5 段（combat-rule） | 擋下 | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 5 段（combat-rule） | 擋下 | 擋下 |
| M10 | 舊基準少一組 | 第 5 段（combat-rule） | 擋下 | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M08 | 差異檔「種類」被改 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M10 | 舊基準少一組 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M12 | reading-pace：某一步的狀態雜湊兩邊不同 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M13 | reading-pace：亂數狀態兩邊不同 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M14 | reading-pace：把閱讀確認拿掉一筆 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 6 段（reading-pace） | 擋下 | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 7 段（window301） | 擋下 | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 7 段（window301） | 擋下 | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 7 段（window301） | 擋下 | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 7 段（window301） | 擋下 | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 7 段（window301） | 擋下 | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 7 段（window301） | 擋下 | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 7 段（window301） | 擋下 | 擋下 |
| M08 | 差異檔「種類」被改 | 第 7 段（window301） | 擋下 | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 7 段（window301） | 擋下 | 擋下 |
| M10 | 舊基準少一組 | 第 7 段（window301） | 擋下 | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 7 段（window301） | 擋下 | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 7 段（window301） | 擋下 | 擋下 |
| M17 | 函式效果舊基準某個函式改一筆結果 | 第 7 段（window301） | 擋下 | 擋下 |
| M18 | 函式效果差異少列一筆 | 第 7 段（window301） | 擋下 | 擋下 |
| M19 | 函式效果差異某一筆標成「不一致」 | 第 7 段（window301） | 擋下 | 擋下 |
| M20 | 函式效果新基準的旗標清單改掉 | 第 7 段（window301） | 擋下 | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M08 | 差異檔「種類」被改 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M10 | 舊基準少一組 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M11 | 差異檔多列一筆不存在的不同步驟 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M21 | rain-until：某一步的事件雨晚結束分鐘數被改 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M22 | rain-until：差異檔「延長分鐘」被改 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M23 | rain-until：差異檔「適用版本」被改 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M24 | rain-until：某一步的事件雨清單被清空 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 8 段（rain-until） | —（3ff8fcd 之後新增） | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M08 | 差異檔「種類」被改 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M10 | 舊基準少一組 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M25 | hotelcost：差異檔「適用版本」被改 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M26 | hotelcost：允許的選項代號少一個 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M27 | hotelcost：分歧標成「解釋不了」 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M28 | hotelcost：分歧那一步選的換成白名單以外的選項 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M29 | hotelcost：分歧的步驟往後挪一步 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 9 段（hotelcost） | —（3ff8fcd 之後新增） | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M08 | 差異檔「種類」被改 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M10 | 舊基準少一組 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M11 | 差異檔多列一筆不存在的不同步驟 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M30 | hoteltext：差異檔「適用版本」被改 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M31 | hoteltext：文字白名單少掉實際用到的一條 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M32 | hoteltext：某一步套用的文字換成白名單以外的路徑 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M33 | hoteltext：範圍被放寬 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M34 | hoteltext：文字白名單混進檢定能力欄位 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M44 | hoteltext：沒有動作欄規則的版本，某一步卻套用了動作欄規則 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 10 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M08 | 差異檔「種類」被改 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M10 | 舊基準少一組 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M11 | 差異檔多列一筆不存在的不同步驟 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M30 | hoteltext：差異檔「適用版本」被改 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M31 | hoteltext：文字白名單少掉實際用到的一條 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M32 | hoteltext：某一步套用的文字換成白名單以外的路徑 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M33 | hoteltext：範圍被放寬 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M34 | hoteltext：文字白名單混進檢定能力欄位 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M44 | hoteltext：沒有動作欄規則的版本，某一步卻套用了動作欄規則 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 11 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M08 | 差異檔「種類」被改 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M10 | 舊基準少一組 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M35 | hotelchoice：差異檔「適用版本」被改 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M36 | hotelchoice：允許的選項代號少一個 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M37 | hotelchoice：分歧標成「解釋不了」 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M38 | hotelchoice：分歧那個畫面新增的選項換成白名單以外的 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M39 | hotelchoice：分歧的步驟往後挪一步 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M40 | hotelchoice：分歧那一步兩邊其實選了同一個舊選項 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M41 | hotelchoice：白名單步驟套用了白名單以外的選項 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 12 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M08 | 差異檔「種類」被改 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M10 | 舊基準少一組 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M11 | 差異檔多列一筆不存在的不同步驟 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M30 | hoteltext：差異檔「適用版本」被改 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M31 | hoteltext：文字白名單少掉實際用到的一條 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M32 | hoteltext：某一步套用的文字換成白名單以外的路徑 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M33 | hoteltext：範圍被放寬 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M34 | hoteltext：文字白名單混進檢定能力欄位 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M44 | hoteltext：沒有動作欄規則的版本，某一步卻套用了動作欄規則 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 13 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M08 | 差異檔「種類」被改 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M10 | 舊基準少一組 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M11 | 差異檔多列一筆不存在的不同步驟 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M30 | hoteltext：差異檔「適用版本」被改 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M31 | hoteltext：文字白名單少掉實際用到的一條 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M32 | hoteltext：某一步套用的文字換成白名單以外的路徑 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M33 | hoteltext：範圍被放寬 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M34 | hoteltext：文字白名單混進檢定能力欄位 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M44 | hoteltext：沒有動作欄規則的版本，某一步卻套用了動作欄規則 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 14 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M08 | 差異檔「種類」被改 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M10 | 舊基準少一組 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M35 | hotelchoice：差異檔「適用版本」被改 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M36 | hotelchoice：允許的選項代號少一個 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M37 | hotelchoice：分歧標成「解釋不了」 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M38 | hotelchoice：分歧那個畫面新增的選項換成白名單以外的 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M39 | hotelchoice：分歧的步驟往後挪一步 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M40 | hotelchoice：分歧那一步兩邊其實選了同一個舊選項 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M41 | hotelchoice：白名單步驟套用了白名單以外的選項 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 15 段（hotelchoice） | —（3ff8fcd 之後新增） | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M08 | 差異檔「種類」被改 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M10 | 舊基準少一組 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M11 | 差異檔多列一筆不存在的不同步驟 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M46 | codex-ch：差異檔「適用版本」被改 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M47 | codex-ch：某一步多了別的欄位（想塞放行） | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M48 | codex-ch：某一步的「換成代號」不是條數 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M49 | codex-ch：圖鑑版本被改 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M50 | codex-ch：換過的路線被清空 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 16 段（codex-ch） | —（3ff8fcd 之後新增） | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M07 | 差異檔某一步標成「不一致」 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M08 | 差異檔「種類」被改 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M10 | 舊基準少一組 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M11 | 差異檔多列一筆不存在的不同步驟 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M30 | hoteltext：差異檔「適用版本」被改 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M31 | hoteltext：文字白名單少掉實際用到的一條 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M32 | hoteltext：某一步套用的文字換成白名單以外的路徑 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M33 | hoteltext：範圍被放寬 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M34 | hoteltext：文字白名單混進檢定能力欄位 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M42 | hoteltext：動作欄白名單的舊字被改 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M43 | hoteltext：某一步的動作欄規則換成別條文字 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M45 | hoteltext：動作欄白名單整個被拿掉 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 17 段（hoteltext） | —（3ff8fcd 之後新增） | 擋下 |
| M01 | 舊基準某一組改一步（總雜湊照著重算） | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M02 | 新基準某一組改一步（總雜湊照著重算） | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M03 | 舊基準某一組的總雜湊被改 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M04 | 差異檔某一組「刪除前總雜湊」被改 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M05 | 差異檔某一組「刪除後總雜湊」被改 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M06 | 差異檔少列一筆不同的步驟 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M08 | 差異檔「種類」被改 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M09 | 差異檔「沒有解釋的差異」多一筆 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M10 | 舊基準少一組 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M51 | fight-reading：差異檔「適用版本」被改 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M52 | fight-reading：某一步多了別的欄位（想塞放行） | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M53 | fight-reading：把開戰確認拿掉一筆 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M54 | fight-reading：某一步的狀態雜湊兩邊不同 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M55 | fight-reading：亂數狀態兩邊不同 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M56 | fight-reading：沒多一步的地方硬標成開戰確認 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M57 | fight-reading：舊成品 SHA-256 被換成別份 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M15 | 舊成品內容改一個位元組 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |
| M16 | 新成品內容改一個位元組 | 第 18 段（fight-reading） | —（3ff8fcd 之後新增） | 擋下 |

共 289 項：兩邊結果相同，竄改全部擋下、沒竄改全部通過。
