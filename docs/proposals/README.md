# 提案文件（docs/proposals/）

這裡放提案與審查報告：新提案直接寫在這裡（2026-12-12 主人定案）；以前從 claude.ai 專案搬進來的，原文不改字。**已定案的內容以 `docs/DESIGN.md` 為準**；這裡的文件只是當時的討論與逐項清單。新提案的寫法見 `docs/RULES.md`「對話流程」。

| 檔案 | 狀態 |
|---|---|
| `PROPOSAL_HOTEL_COST.md` | 已定案、已實作（v0.84.0；定案內容以 `docs/DESIGN.md`「旅館每個選擇都有代價」為準） |
| `PROPOSAL_UI_LAYOUT.md` | 已定案、已實作（v0.83.0；定案內容以 `docs/DESIGN.md`「三欄介面」為準） |
| `PROPOSAL_INSTALL_APP.md` | 定案、還沒做（加入主畫面、全螢幕按鈕、強制載完素材） |
| `PROPOSAL_HOTEL_TEXT.md` | 已做完（T-021：PR 1 三樓 v0.85.0、PR 2 二樓＋一樓 v0.86.1、PR 3 地下＋捷徑 v0.87.1）；定案在 `docs/DESIGN.md`「旅館文字」 |
| `PROPOSAL_CORE_DIRECTION.md` | 討論中、未定案（HANDOFF D-007） |
| `PROPOSAL_HOSPITAL_TEXT.md` | 方向已定（醫院改情境探索、層與層之間有撤出點；定案在 `docs/DESIGN.md`「醫院情境探索與撤出點」），第三節已回答；PR 0（v0.87.10）、PR 1（v0.88.0，一樓・急診）、PR 2（v0.89.0，二樓・手術部與加護病房）、PR 3（v0.90.0，三樓・一般內科病房）、PR 4（v0.91.0，四樓・4 West）、PR 5（v0.92.0，地下室＋救護車道回訪）都做完了，經過在第七～十一節（HANDOFF T-003） |
| `PROPOSAL_STREET_TEXT.md` | 已定案（醫院之後做街區，主人 2026-12-25；定案在 `docs/DESIGN.md`「街區情境探索」，第三節三題都選 A）；PR 0 分檔 v0.92.1、PR 1 前街＋十字路口 v0.93.0、PR 2 後巷＋便利商店 v0.94.0、PR 3 封鎖線＋地鐵站 v0.95.0，全部做完，等主人實機玩（HANDOFF T-003） |
| `REVIEW_CORE_GAMEPLAY.md` | 討論中、未定案（核心玩法審查報告） |
| `PROPOSAL_EXPEDITION.md` | 討論中、未定案（出門搜刮與城市循環） |

這些文件裡寫的 `zerocase/…` 路徑是 claude.ai 專案裡的位置；上面 9 份在倉庫裡請看本資料夾。

世界觀（WORLD_DESIGN、ENEMY_ROSTER、DATA_SHEET、三陣營設計）和其他舊提案還在 claude.ai 專案，Claude Code 讀不到；需要時請主人在專案對話請露涅希亞搬進來。
