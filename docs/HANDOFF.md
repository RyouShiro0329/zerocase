# 《零號病例》現況與交接（2026-12-07，Asia/Taipei）

## 2026-12-07：合併前必要檢查（只改文件，不升版）
- 原因：#136 在「總結」失敗時仍被合併並部署（2026-12-05），後來由 #138 修好；網站是推上 main 就立刻部署。主人在「保護 main」規則加上：必要檢查「總結」（來源限定 GitHub Actions）、分支必須跟上最新 main、只允許一般 merge。規則寫在 AGENTS.md 第 4 條、docs/RULES.md 五之 6 和三之二第 13 條。
- 以後 PR 落後 main 時，先按 PR 頁的 Update branch，重跑完整測試，等新的「總結」通過再回報。

## 本次待審：事件音效結果出來才響、背景淡入淡出、開場全部預載（Grok Bot，v0.80.0／Build187）
- 主人說「開始」。從最新 main 023f3e6 開分支 fix/audio-dedupe-bg-fade-preload；沒有合併授權，等主人說「可以合併」。
- 音效：隨機意外與燃燒瓶／噴火改成結果出來才響、一次只響一次（qte.js hazard／applyHaz；engine_d_foes.js flameBoom）；攀爬腳步聲合一（engine_c_surv.js foleyPlay／FOLEY_STEP）。storyHz 槍聲照舊先響。設計規則見 DESIGN.md v0.80.0 條。
- 背景：ui.js sceneBgRun 淡出→換圖→淡入，最新目標為準，減少動態直接切換。
- 預載：engine_a.js fullTasks／foreground（核心先、核心好了才開始其餘；入口上限 policy.foreground 25 秒不變；auto＝核心好了自動進遊戲）；scr.js 載入畫面 MB 進度與「先進遊戲」。素材清單沒改。
- 待主人決定：貨車警報器沒有聲音（不是載入問題，是沒有汽車警報素材）。Android 待實機驗收。

## 前一版：旅館三樓場景背景 5 張（Grok Bot，v0.79.0／Build186）
- 主人說「開始」並要求刪掉原 301 背景。依交接說明從最新 main a0b6dec 開分支 feat/scene-bg-hotel-3f；已推送。沒有合併授權，等主人說「可以合併」。
- img/bg_301.webp 以風格 C 新圖覆蓋舊圖（舊圖無其他副本）；新增 bg_3f_corridor／barricade／exit／stairs。SCENE_BG 見 src/ui.js（301：10 個；走廊：31 個；AT1；A6＋A6b；A6e），獨立小空間 A4b、A4c、A4h、AUe、AUs、A3x、AE1、AM2、AW3、AT2、AT3、AT4、AQ 維持暗底。要加新背景：放 img/bg_名稱.webp、改 SCENE_BG、跑 node tools/build_assets.cjs。
- 升 minor。tests/scene-bg.test.cjs 依新決定改寫（5 張對照），guard 未動。FAST 702項：通過692／失敗7／未測試3；7項失敗與 main a0b6dec 同機器結果完全相同，非本次造成；另 tests/exploration-reading.test.cjs 有一項時好時壞（main 同樣會，14次失敗10次），有時總數變失敗8，與本次無關。
- 畫面基準：主人看過 before／after 後核准部署，只更新 6 張：tests/baselines/ui/ 的 {844x390,1280x720,393x690}-{exploration,combat}，圖片取自雲端 ui_quick（run 47645283944）實際截圖（與本機相同）。manifest.json 只同步 indexSha256 為 1aad8f17d08b0f4eed00a93d56510eb0f46d34b1e60e9e69037cf53f466ddb7c。gate 三張雲端差異 0 像素，未更新。其餘基準、快照、重播、guard 未動。A6e 左上小字「旅館　三樓・客房」這次不動。圖片來源見 docs/qa/scene-bg-hotel-3f/README.md。SHA-256：1aad8f17d08b0f4eed00a93d56510eb0f46d34b1e60e9e69037cf53f466ddb7c。Android 待主人實機驗收。

## 本次追加：v0.78.0 301 窗戶捷徑的基準與證明（Grok Bot，fix/baseline-window301，主人選 A）
- 只改測試／基準／證明工具／文件，不改遊戲程式、不升版本。內容快照 31 處、GOLDEN 2 組、hotel-xp win3、exploration-reading 固定 rd_rwin=1，逐項原因在 docs/qa/window301/baseline-update.md。
- 新的證明種類 window301（tools/replay-diff.cjs、tools/fn-effects-diff.cjs）只適用舊 v0.77.0／新 v0.78.1；chain.json 接上新的一段，既有斷言都沒放寬。詳見 docs/BASELINES.md 第七節。

## 本次追加：確認按鈕改「繼續行動」（GPT／Codex，v0.78.1／Build185，草稿PR136）
- 主人核准清單：結果閱讀／地面物品確認的「繼續往前」改「繼續行動」，移除其上方「打開背包」，頂列背包保留，單人與多人一起改。接續6afdd7c，同分支feat/301-window-escape；最新main仍8b1a7ad。尚未合併或部署。
- src/ui.js只改gw確認區；地面物品提醒用engine_b.logLineText與ui_panels.renderLog同步顯示新名稱，內部LOG與傳輸原文保留。沒有改301玩法或任何閱讀／多人結算規則。
- 三尺寸實際DOM流程通過，9張閱讀／地面物品／多人截圖均親眼看過；頂列背包可開關及撿物品，多人須全員確認。聚焦5項通過。對前一候選30／30組完整重播逐步相同，證據docs/qa/continue-action/。
- 最終FAST703項：通過693／失敗7／未測試3（既有TODO）；失敗均為PR136原有301內容與歷史基準差異。原301基準差異尚待審，全部基準、重播與guard未改。正式站操作輔助改從頂列確認背包存在，原反向檢查保留；調整原因見QA紀錄。
- SHA-256：99205857042ecb369a495c57e49cf2eb26be8342b054adafad9af3fd1ffd54d6。Android待主人實機驗收；正式Firebase未測試；雲端以PR136最新提交總結為準。


## 本次草稿：301固定卡窗與椅子破窗（GPT／Codex，v0.78.0／Build184）
- 主人已逐次核准：查看窗外發現消防梯、固定卡窗、工具或紅字椅子破窗；最後定案力量12、成功傷害5／失敗7、兩者警戒均＋3，並說「可以」開工。最新main 8b1a7ad起分支feat/301-window-escape，尚無合併授權。
- 正本修改：story_hotel_3f.js（A1看窗結果、ROUTE固定rwin、A6兩條窗路）、story_hotel_3f_scenes.js（A1w新增兩個固定ID選項、路線圖不解鎖、XP兩條折返），ui/head只加紅字選項支援。engine_c_surv增加可選alarmFixed，只有破窗精確＋3，其他聲響減免照舊。
- 新旗標sawfireescape只由A1.0親眼查看窗外取得；map保留但不再用於消防梯。沒有新節點或存檔結構轉換。ROUTE.rwin固定1仍保留亂數抽取位置，避免改到rbar；即使舊檔rwin=0也不能免費通行。
- 聚焦82項通過；兩尺寸6組DOM流程通過、10張截圖均親眼看過。FAST702：通過692／失敗7／未測試3（既有TODO）。失敗是保留中的舊內容／路線／重播／函式效果／全路線戰鬥GOLDEN／舊閱讀對照卡窗旗標；共用資料表檢查因步數前提不符中止，不是確認資料表被寫入。所有基準與guard均未動。完整證據與既有測試調整逐項清單：docs/qa/window301/README.md。
- 追加唯讀查核：28／30組重播與最新main逐步相同，差異僅從A1起步的第1、21組；6組戰鬥中3組純戰鬥與full-trio相同。獨立30局7708步共用資料表沒有改寫，但正式基準測試仍記失敗。證據均在docs/qa/window301/。
- 目前為草稿待審，不應合併。下一步先審查全部基準差異；fn-effects重記需主人明確核准，重播須逐步說明、封存並接證明鏈，不能直接覆蓋。沒有取得基準更新或合併授權。
- 成品SHA-256：352045b0d7ca04df4853b88b84ae1a972e8d6595fb63e2ad7c4faa580c81f382。Android待主人實機驗收；正式Firebase未測試。雲端完整結果以PR最新提交的總結為準。


## 本次待審：301 號房場景背景＋全遊戲半透明面板（Grok Bot，v0.77.0／Build183）
- 主人選「A＋C」並說「現在就接入遊戲」。從最新 main 3cc29be 開本機分支 feat/scene-bg-301；尚未推送、未開PR。
- A：src/ui.js 的 SCENE_BG 對照表（圖 → 場景代號），sceneBgSync 在 draw() 開頭依 G.node 顯示；301 的 10 個場景（同 HZBAN）用 img/bg_301.webp，走出到 AN 就收掉。img/bg_ 開頭的圖在 build_assets 是 priority 2，走進才載入。要加新場景背景：放 img/bg_名稱.webp，在 SCENE_BG 加一行，跑 node tools/build_assets.cjs。
- C：.panel 全遊戲改 72～76% 不透明；彈出視窗 .box 不變。
- 主人看過比對圖說「可以」，實際只更新 6 張畫面基準：{844x390,1280x720,393x690}-{exploration,combat}（固定畫面在 A2，現在有背景），並同步 manifest 的 indexSha256；雲端這 6 張差異為 0。gate 2 張原以為升版就會變，其實是本機與雲端渲染差異（雲端實際截圖與 main 基準逐位元相同），已還原不更新。其他基準、門檻、快照、重播完全未動。比對圖在 Grok Bot 機器 /workspace/bg301-impl/baseline-diff/。
- 成品SHA-256：c7d80830ccc7f1c20d296f10e54d6cc7c22d067ff59c74bfa6cee067499f13c0。Android 待主人實機驗收。

## 本次待審：封面38號圖案與刪句（GPT／Codex，v0.76.7／Build182）
- 主人選38號、核准清單並說「可以」，後續明確要求直接重畫獨立38號。從最新main c2c4d75開分支 feat/opening-zero-mark。紅黑檢驗桌封面沿用；只改封面圖案和刪除一段開場句。時間線A尚未實作，瀏覽器／Android捷徑圖示不在本次範圍。
- img/opening-zero-mark.png是依38號參考重畫的1254×1254透明PNG，米白書寫「零」＋斜向鮮紅菌絲。不是截圖放大、也不是原提案逐像素複製。桌面76px、矮畫面56px；原本手機隱藏ZC改為顯示選定圖案。兩個入口、操作說明、帳號區與橫向規則保留。
- 三尺寸各含帳號區隱藏／顯示共6組瀏覽器檢查通過；圖案載入／可見性、刪句、控制項未超界與兩個入口操作通過，六張截圖已親眼檢查。證據與重現指令見 docs/qa/opening-zero-mark/README.md。
- 刪句階段FAST曾失敗1項：舊opening-clock要求封面手機20:00。依本次明確刪句決定，該封面斷言改為舊句不存在並保留操作說明；G.t0、hourN、N.A1手機報時與其餘時間規則檢查全保留，聚焦5項通過。PR須逐項交代。guard、所有基準／快照／重播與門檻未改。
- 成品SHA-256：713e5d73ac7901e08fa5aa46d6f426bbe2af42a95b35fe6e36ef14e34d21809a；238素材索引與建置一致性通過。最終FAST696項：通過693、失敗0、未測試3（既有TODO）。三張gate舊截圖預期不同，沒有取得更新基準授權，須誠實回報雲端結果。
- 設計變更只有主人核准的封面圖案與刪句，無核心或劇情規則變更。Android待主人實機驗收；正式Google登入／Firebase多人未測試（隔離網路）。未合併或部署。


- 後續：0a4dadc雲端入口專項逾時，證實新圖進必需解碼清單使圖片峰值超48MiB。只將封面圖案在build_assets分類為priority2，原載入器與上限不改；入口專項加強到兩個入口都實際進角色選單，6組通過且截圖逐位元相同。
- 主人已明確核准只更新三張封面基準：取雲端47502434036／artifact15925092711的三張gate實圖，manifest同步成品SHA。原45項42通過／3失敗（只封面）；其他12張UI基準與所有內容／重播／guard／門檻不變。新提交須重新等完整測試，沒有合併授權。

## 本次待審：開始畫面封面（GPT／Codex，v0.76.6／Build181）
- **後續明確核准**：主人已選「核准只更新三張封面基準」。只採用雲端47492689104的三張gate實際產物，manifest同步成品SHA；其他截圖、內容快照、重播、guard與比較門檻不改。原快速檢查42通過／3失敗（只封面），新提交重新等完整測試總結；前一提交「基準未改」是當時狀態，不代表本次核准後狀態。沒有合併授權。
- 主人已選定紅黑檢驗桌圖並授權開始。從最新main c89eb81（v0.76.5／Build180）開分支 feat/opening-case-cover。
- 只改src/head.html原有#gate背景；img/opening-case-cover.png是主人提供的原始PNG，沒有重畫、改色或壓縮。來源摘要、尺寸與SHA在docs/qa/opening-case-cover/README.md。
- 標題／說明／兩個入口／帳號區實際DOM座標逐項和原版一致，三尺寸含帳號區隱藏／顯示共6組通過；圖片解碼與入口操作通過，6張截圖已親眼看過。FAST696項：通過693、失敗0、未測試3（既有TODO）。建置一致性、237素材索引與防弱化檢查通過。
- 成品SHA-256：1ca574c66bfb87a88d2dea8de9f194bdb53fec2edbad0191848f86c46d5b6c9d。沒有新增文字或變更原設計規則；guard、內容快照、重播及UI舊基準完全未改。新封面與舊開始畫面截圖有刻意差異，須保留並回報雲端結果。
- Android待主人實機驗收；正式Google登入／Firebase多人未測試（測試隔離網路）。完整雲端測試總結待本PR；尚未合併或部署。


## 本次待審：訪客選角不同步（GPT／Codex，v0.76.5／Build180）
- 主人回報訪客直接確認變麥琪，另要求單一訪客看似選中卻按確認無反應也一起修正。分支fix/guest-roster-selection，從最新main dc5c669開始（v0.76.4／Build179）。
- 原因是showRoster只用區域變數sel顯示預選，rpick卻讀舊CB.kind。src/scr.js原函式只補同步預選這一處，既有顯示、解鎖、碎片購買與確認流程共用相同角色。
- 三項Node回歸修改前都失敗、修改後通過，三尺寸真實DOM流程通過。直接確認、從倖存者／麥琪切換、返回、下一步與碎片解鎖都驗過。六張截圖親眼檢查，指定兩尺寸留在docs/qa/guest-roster-selection/。FAST696項通過693、失敗0、未測試3（既有TODO）。
- SHA-256 3ebf2aa1ef55890e1d7c3586fdcdbbb4ff0e42a7fe8c0d9278bec6d596292a8c。原設計規則沒有變更，基準／快照／重播／guard均未改。Android待主人實機驗收，正式Firebase選角與開房未測試，雲端總結待本PR。
- 前次部署已完成：PR130 eb47af7後才合併PR131 dc5c669，兩次Pages、正式站素材、傷害與Firebase實連均通過。最新驗證連結見PR130／131說明。


## 已部署：隱藏閱讀準備提示（GPT／Codex，v0.76.4／Build179）
- 主人已核可「先部署130再部署131」。本次合併main只解決三份文件衝突，保留雙方紀錄，遊戲成品雜湊不變。更新提交須重新等待雲端總結。
- 主人已說「可以」核可範圍，分支 fix/hide-reading-ready-prompt，起點為最新 main 7a4a913（v0.76.3／Build178）。
- src/engine_b.js 與 src/ui_panels.js 共用 logLineVisible，精確隱藏 sys 類別的「準備好了，再按『繼續往前』。」。內部 LOG 保留，以維持既有重播及同步資料。新增全域名稱已搜尋確認無撞名。
- 原前進／背包與多人全員確認流程沿用，地面物品提醒正常顯示。沒有改基準、快照、重播、guard或劇情節點。
- 瀏覽器回歸先失敗後通過，三尺寸通過，截圖親眼檢查。聚焦Node測試1項通過。FAST689項通過686、失敗0、未測試3（既有TODO），另新增聚焦測試1項通過。證據在 docs/qa/hide-reading-prompt/。
- SHA-256 0224da6b6216b13ebdf31223d00b2dd05c8d1f94c3d6bbca312ddf0939facfd1。Android待主人實機驗收，正式Firebase未測試。PR #130 已依主人「先部署130再部署131」授權一般merge為 eb47af7，正式站專項正在執行。



## 已部署：探索閱讀節奏（GPT／Codex，v0.76.3／Build178，PR #129）
- 分支feat/exploration-reading-pace；開工main 92d4445為v0.76.1／Build176。主人核定A＋B與【位置標題】並授權開發，再核可嚴格對照方案。v0.76.2是同PR前一候選，未部署。
- 完成既有場景標題、先腳步後抵達敘述、一般與多人分頭結果離場前沿用「繼續往前／背包」，不重複等待。保留原疲勞小睡、投票／檢定暫存、結算與警戒時序。
- v0.76.2：30組舊5446步＋2417閱讀確認＝新7863步，完整G、RSTATE、選項與非格式敘述逐步一致；舊紀錄封存後接證明鏈。六組戰鬥GOLDEN與fn-effects等基準未改。
- v0.76.3：補純分頭獨立路徑；指定實際雙人場景A4b驗證全員確認、與前候選全部G及敘述一致（只多閱讀提示）。原30組7863完整原始步驟雜湊不變，不重記基準。歷史成品與紀錄不覆蓋。
- FAST689項：通過686、失敗0、未測試3（既有TODO）。三尺寸真實瀏覽器通過，六張圖已檢查且新圖逐位元相同。細節見docs/qa/exploration-reading/README.md及split-regression.json。
- 本候選成品SHA-256：5d9a16889345b1574c7ea887df2cfe56d00418fe166c2dd990b4c5041ce6da31。需等本提交GitHub「總結」，不可用前一候選CI代替；Android待主人實機驗收，正式Firebase未測試。
- 主人已明確說「開始部署」；PR129已於本次作業一般merge為7a4a913，Pages部署及部署後唯讀冒煙通過。正式站於2026/12/03 15:37:59（Asia/Taipei）確認v0.76.3／Build178與上述SHA。原完整CI115已通過。
- 後續純測試分支fix/live-exploration-reading：live_damage_float舊腳本在正常gw期中止，現已補閱讀確認的真實按鈕操作、固定種子與原路線斷言；遊戲成品不變。FAST692項：通過689、失敗0、3項既有暫緩。三尺寸本機DOM通過；本PR #130已依主人授權合併，修正後正式站專項正在執行；細節見docs/qa/live-reading-fix/README.md。

- **目前正式版本**：`v0.76.4／Build 179`（上一正式版 `v0.76.3／Build 178`；v0.76.2是未部署候選。既有版本背景：v0.76.0 是骰子與連擊規則，搬自舊 PR #101，見下面「骰子與連擊規則」；v0.75.11 是旅館 4 個鎖改成點得下去、有上鎖音效；v0.75.10 是旅館三樓照 `N` 順序的段落重切成三個檔，只搬檔，玩家看得到的內容不變；v0.75.9 是技術債第 4 步刪除 PR（三）：刪掉停用的區域系統 ZONES）
- **架構與角色體系現況（方案 B+、第二階段工程改善、QA-10 可信度結案與三層角色能力體系第一階段皆已完成）**：
  - 唯一可編輯原始碼正本在 `src/`（`version.json`、`manifest.json`、`head.html` 與 **語法獨立完整的 `.js` 模組（清單以 `src/manifest.json` 為準），全專案單檔皆 ≤ 93 KB（最大是 `engine_d_combat.js` 約 89 KB，劇情檔最大是醫院 `story_hospital.js` 約 74 KB）、零重複頂層宣告；城市、設施、中樞、醫院、事件、旅館都已是「一個地點一個檔案」（旅館三樓太大，照 `N` 順序的連續段落切成三個檔：骨架、牌庫、開場事件與情境探索），見 `docs/MODULE_MAP.md` 第三節**），43 KB 素材雜湊改由建置時自動注入。
  - 唯一建置指令：`node tools/build.cjs`（檢查一致性：`node tools/build.cjs --check`）；根目錄 `index.html`（`v0.76.3` SHA-256 `5d9a16889345b1574c7ea887df2cfe56d00418fe166c2dd990b4c5041ce6da31`）維持隨 PR 提交以直接服務 GitHub Pages 與既有瀏覽器測試。
  - **三層角色能力體系已上線（`v0.72.0`）**：第一層自訂倖存者（21 個通用天賦 `TALENT` × 17 個通用主動技能 `CSKILL`）、第二層七位具名劇情角色（`PRESETS`：麥琪・雷爾戈、奈勒爾・克勞德；`JOBS` 專屬 `JTAL／JSKILL`：艾琳・貝內特、漢克・霍爾、盧卡・貝里尼、艾德加・貝克、文森特・韋伯）、第三層訪客角色（`GUESTS`：妲爾）。劇情角色立繪（`v0.72.2` 起規格同妲爾）：奈勒爾、麥琪已有（`PRESETS.*.img`，選角頁詳細資料與戰鬥隊員卡片都會顯示，檔名 `img/s_<代號>.webp`、高 560 px 透明 webp）；其餘五位職業角色尚無立繪（`JOBS` 的 `charDetail` 目前有 `!J` 條件不吃 img，做職業立繪時要一併處理）。9,600 局 QA-10 配對與橫向驗證報告收錄於 `docs/BALANCE_THREE_LAYER_V0720.md`。
  - **麥琪・雷爾戈已完整重製（`v0.73.0`，`v0.73.1` 招式改名：破綻判讀、趁勝追擊［連打四下］、破勢重擊；`v0.74.0` 加「困獸之鬥」：低血量多擋 1 點傷害、破綻判讀成功回 2 點生命），是其他六位劇情角色的範本**：規格、逐條核對與「範本檢查表」在 `docs/MAGGIE_SPEC.md`；程式集中在 `src/engine_d_maggie.js`（格鬥節奏、本能反制、交涉加成、據理力爭、台詞、舊存檔遷移）。其餘六位（奈勒爾、五位職業角色）尚未比照：專屬初始裝備、屬性滿配一項、天賦力量類 +1、初始資金 $5 輪到時再做（除非主人說七位一起改）。道具圖示 `knuckles`、`lawid`、`mcoat` 已換成主人核定的正式圖（冠軍指虎、律師證、腰間外套）。質詢、「辨識供詞矛盾」、律師證 NPC 加成等地圖重製後再做。
  - 開發規則統一為 `docs/RULES.md` 與 `docs/MODULE_MAP.md`；相依與測試工具見 `tools/audit_deps.cjs`、`docs/ENGINE_DEPS.md`、`tests/data-schema.test.cjs`、`tests/talent-skill-three-layer.test.cjs` 與 `tests/balance.cjs`（`docs/QA10_RELIABILITY.md`）。

---

## 本次待審 PR：三款定案音效（GPT／Codex，v0.76.1／Build 176）
- 主人已試聽定案並明確授權「開始整合」：`ng`＝Retro_Error_01 原檔、`fumble`＝同音色單聲加強版 v0.1.3、`miss`＝素材包 01 竹棒揮動（不是先前的合成候選）。
- 正本改在 `src/engine_b.js`（音效表與同名合成備援）及 `src/engine_a.js`（這三款走 WAV）；素材路徑 `sfx/ng.wav`、`sfx/fumble.wav`、`sfx/miss.wav`。所有原先共用代號的場合一起更換，原呼叫、音量級距、判定與多人事件照舊。
- 三檔與主人選定的原素材逐位元相同；來源、處理、SHA-256、音訊量測見 `docs/audio/RESULT_SFX.md`、`RESULT_SFX_MANIFEST.json`；頻譜已查看。原合成音保留作載入失敗的備援，其他槍聲等借用的合成備援不變。
- 聚焦音效／素材測試 23 項通過；首次 FAST 683 項：通過 677、失敗 3、未測試 3（既有 TODO）。失敗是 `replay-diff-combat-rule.test.cjs` 綁定目前版本。主人已明確核可六項條件，獨立第二個 commit 修正：原封封存 `8992d2b:index.html` 到 `archive/v0.76.0/index.html` 並先驗指定 SHA-256；三個測試改讀封存，第三個改比 `archive/v0.76.0-combat-rule-diff.json` 歷史雜湊。全部斷言、版本限制與反向案例保留；既有基準沒有重記或改動。三項在 v0.76.1 通過，暫存副本實際升到 v0.76.2 後也通過；記憶體內竄改封存被 SHA-256 擋下。最終 FAST 683 項：通過 680、失敗 0、未測試 3（既有 TODO），防弱化檢查通過。
- 建置一致性與素材索引通過；本版 index.html SHA-256：`e95df50d9364ca89f5a8acdf4adc731c173b5639fd835c110c3dfc31223b4716`。沒有改畫面、劇情或基準；Android 與遊戲內混音待主人實機驗收。PR #128 原整合版（98a15f3）的完整測試主體、自我驗收與總結通過（Actions #109：46938960715），固定版面檢查亦通過。主人已授權一般 merge，條件是先補本次授權查核標記、新 commit 的 CI 通過，再合併並核對正式站版本／SHA-256 與 live 兩項實際執行結果。本次文件補充不改遊戲成品；合併／部署最終結果與驗證連結見 PR #128。

## 技術債整理進度（主人 2026-12-01 定案，方案在 Claude 專案 `zerocase/PROPOSAL_TECH_DEBT.md`；整理期間暫停新內容）
- **收尾（2026-12-02 05:32 主人宣布技術債整理全部結束）**
  - **已全部完成（下面各步的細節保留作紀錄）**：第 1 步內容快照＋棘輪 #109；第 2 步選項代號 #110；第 3a 步城市等分檔 #111；第 3b 步旅館分檔 #112；第 3c-1 步音效標記、睡覺轉換 #113；第 3c-2 步路線接線 #114（棘輪歸 0）；地圖順序與選項文字比對 #115；第 4 步量測 #116；刪除 PR（一）#117、（二）#118、（三）#119；第 5 步規則改版 #120；旅館三樓照段落重切 #121（`v0.75.10`）；旅館 4 個鎖 #122（`v0.75.11`）。
  - **尚未處理、等主人決定**：
    1. 第 5 步裡「之後可以加的自動檢查」10 項：第 1、2、3、5、9、10 項已做（第 2 項 #120；其餘主人 2026-12-02 選定，見下面「自動檢查（主人 2026-12-02 選定的 5 項）」）；第 4、6、7、8 項還沒做。
    2. ~~舊 PR #101 的去留~~：主人 2026-12-02 決定在最新 main 上 cherry-pick 重新整合，`v0.76.0` 完成（見下面「骰子與連擊規則」）；新 PR 合併後在 #101 留言並關閉。
    3. 上鎖備忘錄在「鑰匙拿到但還沒用」時過時、`OF4.2` 櫃子被搬空時備忘錄停在「不知道密碼」（見下面「待辦：上鎖備忘錄……」）。
  - **下一步**：回到核心玩法與地圖設計的討論，**新內容恢復開發**（照 `docs/RULES.md` 三之二：改在原定義處、新選項與事件要寫 `id`、先跑 show-node、快照刻意改才更新）。
- **第 1 步：最終內容快照＋棘輪（2026-12-01 完成，未改遊戲）**
  - `tests/content-snapshot.test.cjs`：所有資料表（`N`、`EVPOOL`、`LV`、`END`、`ROUTE`、`XPL`、道具、武器、技能、敵人、角色等 24 張）的最終內容必須和 `tests/baselines/content/snapshot.json` 一字不差；getter 與 `tx` 在三組固定狀態（開局、旗標全開、第8天停電）各算一次。表內順序、欄位順序也鎖住（`N` 的順序會影響抽牌）。
  - 跨檔案修改棘輪：目前 **398 處**（`tests/baselines/content/patch-layers.json`；N 298、EVPOOL 58、LV 24、ROUTE 15、END 3）。只能減少；新增一處就失敗，減少了要跑 `--update-layers` 往下鎖。比盤點文件的 386 多 12：算法不同（這裡連刪除、只改函式或 getter 原始碼的修改都算；盤點時的腳本沒有留下，無法逐筆對照），以這裡的 398 為準。
  - 工具：`node tools/content-snapshot.cjs`（檢查／`--update-snapshot`／`--update-layers`／`--layers [檔名]`）、`node tools/show-node.cjs <代號>`（節點最終樣子＋每個欄位、每個選項在哪個檔案哪一行定義或修改；其他表用 `LV.A`、`EVPOOL.atm`）。**改任何節點前先跑 show-node。**
  - 內容是刻意改的（之後恢復開發新內容時）：跑 `--update-snapshot`，PR 寫原因。
  - 已知：`story4_cards_3f.js`、`story4_hotel_xpl.js` 有用選項文字找選項的檢查，改到原文會讓整個遊戲載入失敗（盤點的 3 處），第 3 步處理。
- **第 2 步：選項改用固定代號（2026-12-01 完成，`v0.75.1`）**
  - 每個選項都有固定的 `id`（`節點.編號`，例 `A4.2`；編號是第一次寫入時的位置，之後不會跟著變）。執行時產生的：繼續仔細翻＝原代號＋`+`、`$out` 不再找了、`$back`、`$dar`、`$win`／`$win2`、`$run`、選路 `>節點`、搜索點自動加的房間 `>節點`、盤問版偽裝＝原代號＋`q`。
  - 「做過了」`G.used`、快速翻 `G.sq`、搜索點 `G.rs[節點].u` 都記代號（`usedKey`＝`節點[~事件代號]|選項代號`，`chId(c)` 取代號）；投票送 `{a:'vote',k:代號}`，房主用 `chIdx` 換回位置（`a.i` 只留給舊測試相容）。察覺徵兆、上鎖提示還是用位置（同一畫面內有效，不存檔）。
  - 舊存檔：`migrateG` 把結尾是數字的舊紀錄直接清掉（主人定案不轉換）。
  - **新加選項一定要寫 `id`**（同一個節點不能重複），`tests/choice-ids.test.cjs` 會擋。`docs/RULES.md` 的「不要在中間插選項」照方案第 5 步才改。
  - 內容快照基準已更新：只多了 `id` 欄位（拿掉後和第 1 步基準逐字相同）；棘輪仍是 398。
- **第 3a 步：城市、設施、中樞、醫院、事件、地點規則的補丁合併回原處＋依地點分檔（2026-12-01 完成，`v0.75.2`）**
  - 新檔案（舊的 `story3.js`、`story4_hub.js`、`story4_hospital.js`、`story4_city.js`、`story4_infra_lab.js`、`story4_zones.js` 已拆掉）：`story_events.js`（全部隨機事件，照原順序）、`story_street.js`（J K M Q U V＋傑西 M2t＋各段搜索點）、`story_city_hub.js`（Z X Y＋回訪旅館階段）、`story_hospital.js`（O OF OB）、`story_city.js`（L S N T W）、`story_acru.js`（CA BA）、`story_infra.js`（PP WP）、`story_lab.js`（SA SB SC）、`story_blackmarket.js`（BM BQ）。
  - 合併的補丁：各地點入口（Z0 的 21 個選項）、水龍頭、進入動作（Z0、S2、W2、Y0 的 onEnter 合成一個）、黑市三任務的另一頭、盤問版偽裝選項、QTE 改檢定（J2、OE10、PP5）、救人／油槽任務標記（原 net.js）、事件的地點 at 與天數 d1 等。跨檔案修改棘輪 **398 → 340（−58）**。
  - 留給後面的：`story_hotel_patches.js`（從城市檔搬出來、原封不動的旅館補丁與 ROUTE／ZONES 宣告，3b 合併後刪掉）；`rules_sleep.js`（睡覺統一轉換，主人定案歸 3c；開頭有工具產生的節點清單，`tests/rules-sleep.test.cjs` 核對）；`engine_a.js` 音效標記、`engine_c_explore.js` 路線接線（3c）。
  - 主人定案（2026-12-01）：快照只准兩類差異——函式原文（合併包了好幾層的 onEnter）與表內順序（N、LV 的項目位置；EVPOOL 順序不動、同一地點節點的前後順序不動）。工具 `node tools/snapshot-classify.cjs <舊快照>` 分類差異；這次只有 4 個 onEnter 原文、N 與 LV 的排列。
  - 新的檢查（之後每一批都要過）：`tests/replay.test.cjs`＝30 組固定種子重播（每一步的動作、遊戲狀態、全部敘事文字、畫面選項都要和整理前一樣，共 5,742 步）＋每個節點 onEnter／tx 在 24 組狀態下的執行結果一樣（119 個函式）。基準在 `tests/baselines/replay/`，是整理前（v0.75.1）記的；內容刻意改時才用 `node tools/replay-compare.cjs --record` 重記並在 PR 寫原因。
  - manifest 的順序有意義：`story_events.js` 照原事件順序；`rules_sleep.js` 要在所有有睡覺選項的地點檔之後。
- **第 3b 步：旅館的補丁合併回原處＋依地點分檔（2026-12-01 完成，`v0.75.3`）**
  - 新檔案（舊的 `story.js`、`story2.js`、`story_hotel_patches.js`、`story4_hotel_4f.js`、`story4_cards_3f.js`、`story4_hotel_xpl.js` 已拆掉）：`story_hotel.js`（章節、`LV`／`N`／`ROUTE`／`XPL` 宣告、首次旅館 8 張隨機事件、旅館出口結局、`XPMRG`、`hGet`）、`story_hotel_3f.js`＋`story_hotel_3f_scenes.js`（三樓；放一個檔會超過 93 KB，照 N 的順序從 `AW1` 切成前後兩段；`v0.75.10` 重切成三個檔，見下面「旅館三樓照段落重切」）、`story_hotel_2f.js`、`story_hotel_1f.js`（一樓＋舊廚房 F、洗衣房與宿舍 H＋大廳 I）、`story_hotel_b1.js`（地下＋停車場 P）、`story_hotel_shaft_roof.js`（電梯井、消防梯、頂樓）。每層的 `LV`、`ROUTE`、`XPL` 都在該層的檔案。
  - 做法：一次性工具（不進倉庫）把整理前遊戲載入完成時每個旅館項目的樣子直接寫成一整個定義；getter、函式原文照抄，它們用到的常數（`GG`、`RM`、`t0` 等）寫在同一個檔案的區塊裡（逐一核對過新舊用到的值相同）。事後用 `Object.defineProperty` 加的 getter（原文 `get(){…}`）改用 `hGet(節點,{欄位:{get(){…}}})` 寫在定義裡；`$` 開頭的常數＝原本就在好幾處共用的同一個物件。原本補丁旁邊的說明搬到它說明的節點前面。跨檔案修改棘輪 **340 → 183（−157）**；剩下的全是 3c（`engine_a.js` 103、`engine_c_explore.js` 70、`rules_sleep.js` 9、`story_hotel_h2_after_sleep.js` 1）。
  - 快照差異：函式原文 3 處（`A6.onEnter` 拿掉包著的空殼、`AUe` 的 `t`／`c` getter 合成一個）＋N、LV、ROUTE 的表內順序；同一地點、同一牌庫 `deck`、同一 `at`、同一 `seg` 的節點先後順序都沒變。
  - 留給 3c：`story_hotel_h2_after_sleep.js`（H2 在睡覺規則轉換之後的兩處修正，必須緊接在 `rules_sleep.js` 之後；3c 把睡覺、小睡選項直接寫在 H2 時合併）；`rules_sleep.js` 檔頭「在旅館三樓以後的檔案之前」那句已過時（3c 一起改）。
  - 主人定案（2026-12-01 15:56）：地圖紀錄的樓層順序這個 PR 接受現狀（A）；改成寫死的順序排進 3c（見下面 3c 待辦）。
  - 第 4 步要量測的旅館舊實驗殘留（只合併、沒刪）：v0.60 選路翻牌的選路格 `AK1`～`AK10`、v0.62 的走廊與搜索卡 `AH`／`ASw`～`ASe`、`_hid` 標記的舊選項、原本的隨機事件格 `B3`／`E3`／`F3`／`H3`／`G3`／`P3`／`C3`／`D3`／`R3`。
- **第 3c 步的分批（主人 2026-12-01 定案）**：
  - **3c-1**：`engine_a.js` 的音效與結果標記（`ZAUD` 表等）、`rules_sleep.js` 的睡覺統一轉換、`story_hotel_h2_after_sleep.js`（H2 在睡覺規則之後的兩處修正）。
  - **3c-2（2026-12-01 完成）**：`engine_c_explore.js` 的路線接線（`buildRoute` 等）。
  - **3c 全部完成後另開一個 PR**（2026-12-01 完成，主人選 B：只固定舊存檔補地點的順序；見下面「地圖順序與選項文字比對」）：地圖與圖鑑的地點、樓層順序改成明確寫死的順序，不再依賴載入順序（已知 `net.js` 的 `codexState`：替沒有地圖紀錄的舊存檔補地點時照 `N` 的順序走；`mapTree` 依加入順序排地點和樓層，所以分檔後旅館樓層（3b）、城市各地點（3a）的排列都跟著變了）。同時全文搜尋其他「依載入順序決定顯示順序」的地方（走過 `N`、`LV`、`ROUTE`、`END`、`EVPOOL`、`XPL`、`ZONES`、`ITEMS` 等資料表，再拿去顯示或排序的程式），列成清單一起改。要加測試鎖住固定順序，並先截圖前後對照，PR 寫明哪些畫面的排列會變。
  - 做法原則：改成直接寫在原處的資料裡；真的屬於規則型、必須在載入時處理的，明確列為允許項目並寫說明，先給主人看清單再決定；允許項目一律用選項代號 `id` 找選項，不用選項文字比對。
- **第 3c-1 步：音效標記、睡覺轉換直接寫回各地點（2026-12-01 完成，`v0.75.4`）**
  - 音效與結果標記：一次性工具（不進倉庫）在載入時記下 `engine_a.js` 對每個劇情物件加了哪些欄位，直接寫在那個物件字面值的最後面（欄位順序和整理前一樣）：`hs` 86、`audio` 57、`audioFlag` 4、`resist` 4、`audioStop` 1，分散在 14 個地點檔。`WP5b` 的 `onEnter`（原本包一層播送水泵跳停的聲音）合成一個。`engine_a.js` 只留欄位說明（L19）；原本用選項文字、路徑找選項的程式全部拿掉，載入時不會再因為對不上而出錯。
  - 睡覺：9 個節點（`H2 K2 M2t Z2 Z4 Y0 L1 S2 T0`）的睡覺選項直接寫成睡 8 小時（`fat:4`、沒有 `night`、標籤「睡一覺」、`ok.t` 是 `get t(){return slpText(…)}`），後面接 `napC(…)`（小睡一下）。城市各地點的 `sleepC(l,t,x)` 改成直接產生這個樣子（`x`＝這個地點另外加的欄位）。`H2` 的兩處修正（小睡不留在原地、半夜敲門的文字）一起寫進 `story_hotel_1f.js`；`story_hotel_h2_after_sleep.js`、`tools/rule-targets.cjs` 刪掉。
  - `rules_sleep.js` 只剩共用寫法（`SLPING` 等狀態、`wakeLine`、`slpText`、`napC`），不改任何節點，排到所有地點檔之前。`tests/rules-sleep.test.cjs` 改成檢查所有睡覺選項（含以後新加的）都照這個寫法。小睡的代號一律是 `H2.5`（原本轉換時就這樣，代號不能改）。
  - 沒有任何「允許的規則型處理」留下。跨檔案修改棘輪 **183 → 70（−113）**，剩下的全是 `engine_c_explore.js`（3c-2）。
  - 快照差異只有函式原文 10 處（9 個睡覺選項的 `ok.t` getter、`WP5b.onEnter`），計算結果相同；表內順序沒有變。
- **第 3c-2 步：路線接線直接寫回各地點（2026-12-01 完成，`v0.75.5`）**
  - 一次性工具（不進倉庫）比對 `engine_c_explore.js` 載入前後每個節點的差別，直接寫進節點的物件字面值（新欄位接在最後、原有的 `next` 原地改值，欄位順序和整理前一樣）：路線先後的 `next` 62 處（其中 12 處原本寫的是舊的下一張，例如 `B1` 的 `next:'B2'` 改成實際的 `'BXN'`）、搜索點 `sr:1` 7 處、`OF2`（四樓病房走廊）往 401／403／405 的三個選項（代號 `>OF2a`～`>OF2c`）與三間病房的 `next:'OF2'`、上鎖選項的 `lock`／`lockT`／`door`／`nomemo` 6 處（`A4.0`、`A4d.0`、`H1.1`、`G4.1`、`P4.0`、`OF4.2`）。分散在 8 個地點檔。
  - `buildRoute` 只建 `RN`（節點 → 路線地點）對照表，不改任何節點。`ROUTE.lock` 不再套用、只留紀錄（第 4 步刪除 PR（一）已拿掉）；以後新的鎖直接寫在選項上。`ROUTE` 的 `seq`、`search`、`lock` 和節點是否一致由新的 `tests/route-wiring.test.cjs` 檢查（鎖用 `lockT` 找選項，不用選項文字）；原本 `buildRoute` 載入時「找不到節點」就讓遊戲載入失敗的檢查也搬到這支測試。
  - **沒有任何「允許的規則型處理」留下。跨檔案修改棘輪 70 → 0。**
  - 快照完全沒有差異（函式原文、表內順序、其他差異都是 0）。
  - `tests/content-snapshot.test.cjs` 的 show-node 檢查：原本用「B1 被 engine_c_explore.js 修改」當例子，現在沒有任何跨檔案修改，改成檢查 `OF2` 的 `next`、`sr`、401 那個選項都列出定義在 `story_hospital.js`、沒有被其他檔案修改。
  - **附帶發現（這次沒改，排進地圖、圖鑑順序那個 PR 一起處理）**：
    - `net.js:255` 用選項文字 `c.l==='看看那扇鐵門'`（`G4`／`Gh`）判斷要不要記地圖紀錄「地下室的厚重鐵門」，選項文字一改就會默默失效；改成用選項代號。（2026-12-01 已改，`v0.75.6`）
    - `net.js:202` 的 `CODEX_ROUTES` 也是用選項文字列出各地點的出口（例如 `A6` 的「東側樓梯」），同樣會默默失效；一起看要不要改成代號。（2026-12-01 已改，`v0.75.6`）
    - 遊戲進行中改寫共用劇情資料：見下面「遊戲進行中修改共用劇情資料」。
    - `buildZones`：`ZONES` 停用留空，所以不做任何事；裡面還留著用選項文字找上鎖選項的舊程式（`ZONES` 有內容時才會跑）。第 4 步量測時列進清單。（2026-12-02 第 4 步刪除 PR（三）已連同區域系統刪掉，`v0.75.9`）
- **遊戲進行中修改共用劇情資料（主人 2026-12-01 21:00 定案：併入第 4 步，附條件；第 4 步量測確認走不到，刪除 PR（一）已刪掉這三處）**
  - 盤點方式：全文搜尋遊戲進行中對 `N`、`LV`、`ROUTE`、`END`、`XPL`、`EVPOOL`、`ITEMS`、`FOES` 等資料表（含裡面的節點、選項）賦值、刪除、push 的程式；另外實際跑 40 局（20 個起點、單人與雙人、每局最多 400 步）比對開局前後所有資料表，40 局都沒有任何資料表被改到。
  - 找到的只有兩處，都改同一個欄位：`engine_c_explore.js` 的 `dkDraw`（L229，v0.59 選擇卡抽牌）與 `forkTake`（L267，v0.60 選路翻牌／v0.62 三樓走廊「往前走」）把抽到的牌 `N[代號].L` 改成抽到它的那個地點（通用牌 `HG*` 原本 `L:'A'`，在別的樓層抽到就變成那一層）。
  - 目前走不走得到：這兩個函式只由舊的選路格 `AK1`～`AK10`（不在任何 `ROUTE.seq` 上）與三樓走廊 `AH`（`hub:1`，v0.63 起不用）呼叫；40 局實測都沒有走到。第 4 步量測會確認。
  - 會不會殘留（假設走得到）：`N` 是整個頁面共用的，存檔 `G` 不包含它，`newRun` 也不會重設它。所以：
    - **同一個分頁開新局**：會殘留。上一局改過的牌，新局抽到前就已經是別的地點；`enterNode` 用 `nd.L` 設 `G.lv`（地點、警戒區、地圖分組、`rtView` 判斷「走過的地點從出口消失」都跟著錯）。
    - **房主重開（同一個分頁）**：同上，會殘留。
    - **重新整理頁面、讀檔**：不會殘留（`N` 重新載入），但讀檔後那張牌又變回原本的地點，和存檔前同一局看到的不一樣。
    - **連線隊友**：隊友的頁面不會跑抽牌，所以隊友的 `N` 沒有被改；`G.lv` 由房主同步，但地圖分組（`codexGroup` 讀 `N[代號].L`）房主和隊友可能不同。
  - **主人定案（2026-12-01 21:00）**：第 4 步量測時一併確認 `dkDraw`、`forkTake` 走不走得到。
    - **走得到**：必須修正，不能只列清單——把「牌被抽到哪個地點」改記在存檔 `G`（例如 `G.dk.L[代號]`），讀 `N[代號].L` 的地方改用一個函式取得，存檔、連線都會同步，不再改 `N`。
    - **走不到**：和 `AK*`、`AH` 等舊實驗一起列進刪除清單給主人決定。
- **地圖順序與選項文字比對（2026-12-01 完成，`v0.75.6`；主人 2026-12-01 20:15 選 B）**
  - 現況：正常的局，地圖的地點、樓層照「這一局先去過哪裡」排（`mapTree` 依 `G.codex.places` 的加入順序，目前所在地點放最上面），和載入順序無關。只有「沒有地圖紀錄的很舊存檔」由 `codexState` 補地點時照 `N` 的載入順序，3a、3b 分檔後旅館樓層因此變成三樓、二樓、一樓…頂樓（整理前是三樓、二樓、電梯井、外牆消防梯、一樓…）。
  - 這次（B）：只把舊存檔補地點改成固定清單 `net.js` 的 `CODEX_AREA_ORDER`（旅館 → 前街 → 後巷 → 便利商店 → 封鎖線 → 地鐵站 → 十字路口 → 街區 → 北口檢查站 → 聖瑪莉醫院 → 警察局 → 河景廣場 → 武器店 → 消防局 → 配電站 → 舊貨運場 → 陸軍後備中心 → 火力發電廠 → 淨水廠 → 地下研究所）＋`CODEX_FLOOR_ORDER`（旅館：頂樓、三樓、二樓、一樓、員工區、地下設備層、地下二樓、電梯井、外牆消防梯、客房區；醫院、河景廣場、研究所、封鎖線、地鐵站、街區各有清單），同一層照節點代號（數字照大小）。新開的局畫面不變。`tests/codex-order.test.cjs` 檢查（把 `N` 整個倒過來結果一樣；新地點、新樓層沒進清單會失敗）。
  - 待之後討論地圖方向時決定（主人 2026-12-01）：A 方案「地點、樓層一律照固定清單排（不管造訪順序），目前所在地點置頂」。
  - 選項文字比對改成代號：`CODEX_ROUTES`（85 個地點、196 個選項；每行註解是原本的選項文字）、鐵門紀錄（`G4.1`）。改之前後 1,282 個選項的分類（移動、搜尋等）與「要不要記進地圖」全部相同。
- **依資料表順序在跑的遊戲行為（主人 2026-12-01 要求鎖住；這次不改行為）**：`tests/order-lock.test.cjs` 把目前的順序寫死，以後搬檔案、分檔、改表順序時會失敗；真的要改順序要先問主人。**標【N】的是依 `N` 的表內順序**——內容快照把 `N`、`LV`、`ROUTE`、`END` 的表內順序列為允許的差異（`tools/snapshot-classify.cjs` 的第二類），快照抓不到，只有這支測試會擋：
  1. 【N】妲爾「靈界的橋樑」指路（`engine_c_explore.js` `restNodes`）：照 `N` 的順序列休息點（目前 11 個），同一個地點有好幾個去過的休息點時挑第一個。
  2. 【N】選擇卡牌庫（`engine_c_explore.js` `dkList`）：照 `N` 的順序把有 `deck` 的牌分進牌庫（A、B、E、G、C、D、R 共 7 個；旅館通用牌 hotel 在第 4 步刪除 PR（一）刪掉），抽牌時照這個順序配權重抽。
  3. 隨機事件候選（`engine_c_surv.js` `evCands`）：照 `EVPOOL` 的順序（48 個，全部在 `story_events.js`；第 4 步刪除 PR（二）刪掉第一章 36 張，剩下的先後順序不變）。`EVPOOL` 順序在快照裡不是允許差異，這裡再鎖一次。存檔記事件代號，刪事件不會讓其他事件的紀錄錯位，但順序仍影響同一個種子抽到哪一張。
  4. 撿材料（天賦「拾荒者」、探索主動技能「搜索」）：`Object.keys(ITEMS)` 篩出的材料順序；`ITEMS` 由 `items.js` 定義，`story_infra.js` 另外加了 `gloves`、`diesel`、`tapraw`。
  - `LV`、`ROUTE`、`END` 目前沒有任何遊戲行為依表內順序在跑（`buildRoute` 只建對照表、`merchOk` 只收集合、`codexState` 補地點已改成固定清單）。
- **第 4 步：量測用不到的內容（2026-12-01 量測完成，只有量測、沒刪任何東西；清單在 Claude 專案 `zerocase/MEASURE_UNUSED.md`，等主人逐項決定）**
  - 工具：`node tools/reach-measure.cjs`（約 22 分鐘；`--quick` 約 5 秒、`--seeds N`）。34 個起點 × 5 種隊伍（含職業角色、奈勒爾、妲爾，藍色選項才看得到）× 三種難度 × 一般／續命 × 3 種子＝3,060 局、569,055 步、0 局出錯。結果寫到 `test-results/reach/`（不進倉庫）。實際走訪（節點、出現過／選過的選項、抽到的事件、舊引擎函式呼叫次數、局後 `N[代號].L` 有沒有被改）和靜態參照（`go`／`next`／`ROUTE`／`XPL`／`deck` 指標＋代號字串出現的行）分開列。`tests/reach-measure.test.cjs` 跑少量種子檢查工具本身。`tests/helpers/deep-sim.cjs` 加了 `onReady`（開局後、進起點前回呼，裝記錄鉤子用，不影響模擬）。
  - 結果：節點 352 走到 312、選項 1,106 出現 1,044、隨機事件 84 抽到 48。
  - **`dkDraw`、`forkTake` 走不到**（實測 0 次、局後所有 `L` 都沒變；靜態：只從 AK* 抽牌格與 `hub:1` 節點進來，AK* 沒有路、`ROUTE.A.slots:[0,0]`、`hub:1` 的節點已經不存在）→ 照主人定案列進刪除清單，不改存檔結構。
  - 附帶發現第三處遊戲中寫 `N`：`XPL.A.draw` 的 `N[id].L='A'`（每局都跑，但抽得到的牌本來就是 `L:'A'`，值不變）。清單第 12 項，建議刪那一行。
  - 沒走到、建議刪的：AK1～AK10＋選路引擎、AH／AS*／AX*＋走廊引擎、`_hid` 選項 `A3c.3`／`A6b.3`、旅館 13 個舊事件格、**第一章 36 張旅館隨機事件（事件格走不到，所以整批抽不到；刪掉會讓 `G.ev`／`G.evSeen` 的索引位移，重播一定會變，主人要先選做法）**、一樓出口 `E4`、別名 `A1r`、通用牌 `HG1`～`HG4`（會讓 `tests/order-lock.test.cjs` 失敗）、ZONES 系統、`ROUTE.lock`。建議保留：`CXQ`／`DXQ`（共用設定要的）、條件很少成立的 `AE3`／`AE4`、要後期旗標的 26 個選項。
- **第 4 步刪除 PR（一）（2026-12-01 完成，`v0.75.7`；主人 2026-12-01 22:54 定案，清單在 Claude 專案 `zerocase/MEASURE_UNUSED.md` 第三、六節）**
  - 刪掉（都是 3,060 局實測 0 次、靜態也沒有路的）：選路格 `AK1`～`AK10`＋選路引擎（`dkDraw`、`dkFork`、`dkForkN`、`forkCs`、`forkTake`、`forkPick`、`FKC`、`dkOn`、`JT`、`NUM`、`enterNode` 的抽牌格分支、`ROUTE.A` 的 `slots`／`deck:'hotel'`、只給選路接回用的 `dsub` 與 `G.dk.ret` 接回）；走廊 `AH`、搜索卡 `ASw`～`ASe`、`AXw`～`AXe`＋走廊引擎（`exNext`、`exDraw`、`exSt`、`EXS`、`EXANC`、`applyRes` 的 `hub` 分支、`XPL.A.skip`）與三樓 40 張卡的 `next:'AH'`；`_hid` 選項 `A3c.3`、`A6b.3`；舊事件格 13 個與指到它們的 17 個 `next`（36 張事件本身留給 PR 二）；一樓出口 `E4`（`XPL.E.ex`、`CODEX_ROUTES.E4`）；別名 `A1r`（`HZBAN`）；通用牌 `HG1`～`HG4`＋`XPL.A.draw` 的補牌；`ROUTE.lock`（實際是 6 筆，清單寫 5 筆漏了 B2-17 的轎車）；`XPL.A.draw` 的 `N[id].L='A'`（**遊戲進行中不再有任何地方寫共用劇情資料 `N`**）；`migrateG` 的 v0.59～v0.63 三樓舊存檔轉換。
  - `dkPrep` 只剩路況：照種子先抽掉原本決定開格的那一個亂數，路況和刪除前一樣；`G.dk` 的 `seen`／`cc`／`ret` 欄位照舊留在存檔裡（存檔格式不變，重播比對的存檔內容也不變）。
  - 停在已刪除節點的舊存檔（主人選 1）：新增 `saveGone`（`engine_d_combat.js`），選單的「讀取存檔」停用、`resumeSolo`、多人開房讀存檔都擋下來，提示「存檔停在已經拿掉的舊內容，請重新開一局。」；`tests/save-fixtures.test.cjs` 檢查（AK4、AH、A1r、B3、E4、`G.after` 指到 AH）。跨版本存檔樣本 v059／v062／v065 改停 A3、v0671 改停 A1（產生器從各自舊版重做），只拿掉測被刪轉換的斷言。
  - 內容快照：刪掉的 107 個路徑＋函式原文 3 段逐項列在 `tests/baselines/content/removals/tech-debt-4-1.json`；`node tools/snapshot-classify.cjs <刪除前的快照> --removed 該檔` 證明除此之外沒有其他差異（新增 `--removed` 選項）。跨檔案修改棘輪仍是 0。
  - 重播比對（主人選 1）：只差在畫面選項清單裡少了看不到的 `A3c.3`（第 1、21 組第 7 步），其他 5,740 步完全相同。舊基準封存在 `tests/baselines/replay/archive/v0.75.6/`，逐步比對結果 `archive/tech-debt-4-1-diff.json`（新工具 `tools/replay-diff.cjs`），`archive/chain.json` 記錄每一次重記，`tests/replay.test.cjs` 檢查舊基準 → 差異說明 → 新基準接得上。**重記基準只限差異已逐項解釋清楚的情況**。函式效果基準沒有重記。
  - `tests/route-wiring.test.cjs` 的鎖檢查改成：所有上鎖選項都有 `lock`、`lockT`、`door:1`（`nomemo` 只能是 1），原本的 6 個鎖（用選項代號）都還在。
- **第 4 步刪除 PR（二）（2026-12-02 完成，`v0.75.8`；主人 2026-12-01 22:54 定案清單第 5 項，2026-12-02 00:13 選 A／A）**
  - 事件改記代號：存檔 `G.ev`（現在抽到的事件）、`G.evSeen`（抽過的事件）從 `EVPOOL` 的「第幾張」改記事件代號（`id`）。`evCands` 回傳代號、新增 `evById`；`curNode`、`evTag`、`enterNode` 抽事件、天氣的下雨判斷、`engine_a.js` 音效掃描跟著改。連線同步（整份 `G`）、投票（選項代號）、「做過了」（本來就記事件代號）、地圖紀錄（不記事件）不用改。**新加事件一定要寫 `id`**（不能重複、不能是純數字、不能含 `|`、`~`），`tests/event-ids.test.cjs` 會擋。
  - 事件裡的子種子（主人選 A）：`doChoice` 的 `reseed(步數, 節點, G.ev, 選項)` 現在用事件代號，所以城市、回訪旅館事件裡的擲骰結果和 v0.75.7 不同。證明用的「子種子換回第幾張」（對照組）只在測試工具 `tools/legacy-ev-seed.cjs`，不在遊戲程式裡。
  - 舊存檔（不轉換）：`migrateG` 清掉數字的 `G.evSeen`；停在事件中途、`G.ev` 是數字或事件代號已不存在的，`saveGone` 擋下（選單不給讀、讀檔與多人開房都提示開新局），`tests/save-fixtures.test.cjs` 檢查。
  - 重播證明鏈（`archive/chain.json` 第 2、3 段）：v0.75.7 基準封存在 `tests/baselines/replay/archive/v0.75.7/`（含當時的 `EVPOOL` 順序 `evpool-order.json`）。第 2 段：對照組和 v0.75.7 只差在 `G.ev`／`G.evSeen` 的寫法（4,530 步，換成代號後 5,742 步全部相同，`tech-debt-4-2-evid-diff.json`，對照組紀錄在 `archive/tech-debt-4-2-control/`）。第 3 段：同一份遊戲對照組對正式版，26 組都從「第一次在事件裡做選擇」那一步開始不同、之前逐步相同，另 4 組完全相同（`tech-debt-4-2-seed-diff.json`）。刪掉 36 張後的重播和新基準完全相同（5,489 步）。`tools/replay-diff.cjs` 新增 `--kind ev-id`／`seed`、`--save-new`；`tools/replay-compare.cjs` 新增 `--legacy-ev-seed`（只能比對、不能記基準）。函式效果基準沒有重記（注意：`replay-compare.cjs --record` 也會重寫 `fn-effects.json`，重記重播時要確認它沒變或另外說明）。
  - `tests/combat-characterization.test.cjs`：`full-maggie-s3` 會在事件裡擲骰，基準跟著子種子改；舊基準保留成 `LEGACY_SEED_GOLDEN`，新增一段測試用對照組跑、必須和舊基準完全相同。其他 5 組不變。
  - 封存：`docs/archive/hotel-events-ch1.md`（給人看，文字原封不動）＋`.json`（給程式用），由 `tools/export-events-archive.cjs` 從 commit `5304fdf`（36 張事件）、`f73f29e`（`HG1`～`HG4`）直接匯出（`--check` 檢查和重新匯出一字不差、`--spot 代號,…` 和來源 commit 的原始碼逐字比對；40 項 256 段文字全部一字不差）。這 40 項沒有 getter 或函式欄位（工具有處理：getter 列原始碼和每種狀態的結果）。工具要讀 git 歷史，CI 淺層 clone 跑不了，所以沒有放進自動測試。
  - 刪除：第一章旅館事件 36 張（走廊 14 張、電梯井／消防梯／廚房／洗衣房／地下／停車場專用牌 22 張；走廊前 8 張的選項代號沿用 `HG1.1` 等，跟著消失）；`engine_b.js` `ambientSpec` 只給 `smoke` 事件播 9 秒火警聲的分支（主人選 A）。`story_events.js` 保留「第一章：更多隨機事件」那一行標題（`tools/split_index.py` 認檔用）。內容快照：36 個路徑列在 `tests/baselines/content/removals/tech-debt-4-2.json`，`snapshot-classify --removed` 證明沒有其他差異；跨檔案修改棘輪仍是 0。
  - 測試的改動（逐項）：`order-lock` 的 `EVPOOL` 清單只拿掉這 36 個（剩下 48 個順序不變）；`hotel-stage` 拿掉測 C、D、F、H、G、P 專用牌的兩行（商人的檢查留著）；`audio` 拿掉兩段測火警聲的測試，第二段後半「載入完成前離開不會晚播」（測發電機）留下來改成獨立一段；`polish-v0670` 原本用 `lights` 的失敗結果測 `hs:'thud'`，改用同樣是扣血＋`hs:'thud'` 的 `yh2a`；`helpers/env-compat` 拿掉 36 張的分類；`choice-ids`、`zone`、`time`、`hotel-stage`、`bow-rain`、`audio` 的寫法從 `EVPOOL[i]`／`findIndex` 改成代號（檢查內容不變）。`tests/guard.test.cjs` 沒動。
- **第 4 步刪除 PR（三）（2026-12-02 完成，`v0.75.9`；主人 2026-12-01 22:54 定案清單第 9 項，2026-12-02 01:18 選 1B／2A／3A／4A／5A）**
  - 刪掉停用的區域系統（v0.24.0～v0.38，`ZONES` 從 v0.39.0 起是空表）：`story_hotel.js` 的 `ZONES`；`engine_c_explore.js` 的 `ZN`、`buildZones`（含用選項文字找上鎖選項的舊程式）、`zTo`、`zDone`、`zRoute`、`ZEVP`、`zEvPending`、`zLeave`、`zStay`、`zNoop`、`zEff`、`zView`、`zMark`、`zNote`、`zCount`、`zEvent`、`DEPN`；`engine_c_surv.js` 的 `zSeal`、`zBudget`、`zBudgetMax`、`zSpent`、`zIsSearch`、`choices()` 的三層包裝、`enterNode` 的區域畫面分支與 `G.zevGo` 接回、`doChoice` 的區域分支（`G.zb`）、`visible`／`choiceOk` 的 `_dup`；`net.js` 的 `zMapHtml` 與載入期掃描；`ui.js` 的 `ZN` 判斷與 `zst` 標籤、`head.html` 的 `.zst`（查過上鎖提示沒用到，主人選 4A 的條件）；`engine_d_combat.js` 的 `zRelocate`（`scr.js` 兩處呼叫）、`migrateG` 的 v0.24 補區域紀錄（含兩行 `g.zal`，選 3A）與 v0.39 `OLDHUB`；`newRun` 不再寫 `G.zv`、`G.zd`、`G.zc`（選 1B）。
  - **保留的 z 開頭名稱（不是區域系統，名稱是歷史遺留，不要誤刪；定義處都有一行註解）**：
    - 單向路線的上鎖提示：`zLockClick`、`zWhy`、`zPlace`（只看 `ROUTE`）、`zLockNote`、`ZLOCKT`、`zUsed`（被前三個和 `choiceOk` 呼叫；現在沒有選項同時有 `once`、`keep`，實際一律 false）。`ui_panels.js` 的 `data-lock` 點擊、`engine_d_items.js` 的 `{a:'lock'}` 照舊。
    - 警戒：`G.zal`（存檔欄位，現行警戒在用）、`ALV`、`zSwap`、`zDepth`（只看 `ROUTE`）、`zFac`、`zFoes`、`zBoss`、`ZELITE`、`ZWARN`、`ZSMALL`、`ZBIG`、`ZRAIDW`（`engine_c_surv.js`）。
    - 搜索點、選項結果留在原地：`zStayHere`（拿掉呼叫 `zEvent` 那一句）。街區的 `zTx`（`story_city_hub.js`，`Z0` 的文字）跟區域系統無關。
  - 舊存檔（選 2A，不轉換）：`zv`、`zd`、`zc`、`zb`、`zevGo`、`zmove`、旗標 `zd_*` 讀檔時直接忽略。停在區域畫面（`Ah`、`Eh`…）或 `after` 指到區域畫面的，PR（一）的 `saveGone` 本來就擋下；v0.24～v0.40 的存檔沒有 `dl`（v0.41.0 才加），讀檔本來就提示開新局。`tests/save-fixtures.test.cjs` 補一段。
  - 上鎖提示：`tests/lock-hint.test.cjs` 寫死 v0.75.8 的實際結果（A4.0、A4d.0、H1.1、G4.1、P4.0、OF4.2 的提示文字、音效、備忘錄、地點、原因）。瀏覽器截圖刪除前後逐像素相同。**附帶發現（沒改）**：A4、A4d、H1、G4 不在 `RN`，畫面上是不能按的灰色按鈕（小字寫原因），點不下去、沒有上鎖音效；只有 P4、OF4 是點得下去的上鎖按鈕。
  - 重播證明鏈第 4 段（種類 `drop-field`）：舊基準（含 `fn-effects.json`）封存在 `tests/baselines/replay/archive/v0.75.8/`。5,489 步每一步都只差在刪除前的 `G` 多了 `zv=1`、`zd={}`、`zc={}`（`tools/replay-diff.cjs --kind drop-field`）。**函式效果基準第一次重記**（主人允許，條件同重播）：119 個函式 × 24 組狀態共 2,856 筆同樣只差這三個欄位（新工具 `tools/fn-effects-diff.cjs`，旗標清單沿用舊基準）；`tests/replay.test.cjs` 檢查舊基準 → 差異 → 新基準接得上。**注意：以後要重記函式效果基準不要用 `replay-compare.cjs --record`**（它會照原始碼重抓旗標清單，刪掉程式時清單會變、所有狀態跟著變），用 `fn-effects-diff.cjs --save-new`。
  - 內容快照只少「表.ZONES」（`removals/tech-debt-4-3.json`）；`content-vm.cjs` 的 `TABLES` 拿掉 `ZONES`；棘輪 0。`reach-measure.cjs` 拿掉 `ZONES` 數量與 4 個舊函式計數。測試改動：`zone.test` 拿掉測 `zNote` 的一行、測 `OLDHUB` 轉換的斷言（同段其他檢查留成獨立一段）；`guard.test.cjs` 沒動。
- **第 5 步：規則改版（2026-12-02 完成；只改文件與一個測試上限，`index.html` 逐位元不變、不升版）**
  - `docs/RULES.md` 新增「三之二、改內容、刪內容與基準」12 條（改在原定義處、遊戲中不寫共用劇情資料、一個地點一個檔案、選項與事件代號、拆掉放棄的實驗、先跑 show-node、快照與重播基準、刪內容、刪改測試、舊存檔、證明用的舊版工具）；拿掉「不要在中間插選項、新選項一律 push 到最後」；z 開頭現行名稱清單直接寫進第三節。主人 2026-12-02 定案：D1 A（超過 93 KB 照地點內的段落切連續檔）、D2 A、D3 A、D4 A（刪掉的代號不再重複使用）。
  - 新文件 `docs/BASELINES.md`：快照、棘輪、重播、函式效果、戰鬥基準、證明用舊版工具的操作細節（規則只指向它）。
  - `AGENTS.md` 開頭加 7 條硬規則；RULES、AGENTS 的 AI 清單改成「所有 AI（Claude、GPT、Gemini、Copilot 等）」；「25 個模組」改 33（RULES、ENGINE_DEPS）；ENGINE_DEPS 拿掉 1,074 個頂層符號的數字，改寫用 `node tools/audit_deps.cjs` 查（2026-12-02 是 1,108）；FAST 時間照實測改成約 1.5 分鐘。
  - `tests/content-snapshot.test.cjs` 的棘輪上限 `CEILING` 398 → 0（主人 2026-12-02 要求；之前手改基準檔加回 398 筆以內不會被擋）。
  - **已知不符新規則第 3 條（這次沒改）**：旅館三樓 `story_hotel_3f.js`／`story_hotel_3f_scenes.js` 是照 `N` 的順序從 `AW1` 切（前段是舊骨架與牌庫卡、後段是分段新卡與情境探索），不是照三樓西段、東段切。主人 2026-12-02 03:12 選 A：另開 PR 照段落重切，`v0.75.10` 已完成（見下面）。
  - **之後可以加的自動檢查（主人決定要不要另開 PR）**：1（已做：`tests/runtime-tables.test.cjs`）重播跑完後所有劇情資料表和載入時逐項相同；2（已做：CEILING 改 0）；3（已做：`tests/same-file-patches.test.cjs`）同一檔案內「定義完再改」也計數鎖住；4（未做）每個地點的節點都在同一檔案或照段落切的連續檔；5（已做：`tests/replay-record.test.cjs`）`replay-compare.cjs --record` 拒絕寫 `fn-effects.json`；6（未做）存檔 `G.node`／`G.after` 指到不存在的節點一律被 `saveGone` 擋下；7（未做）頂層 `var`／`const`、CSS class 撞名檢查（新測試檔，不動 guard）；8（未做）測試段數變少沒有對應清單就失敗；9（已做：`tests/module-size.test.cjs`）模組 ≤ 93 KB；10（已做：`tests/retired-ids.test.cjs`）已退役代號清單，重用就失敗。
- **自動檢查（主人 2026-12-02 選定的 5 項；只加測試，遊戲不升版，`index.html` 逐位元不變）**
  - 第 1 項 `tests/runtime-tables.test.cjs`：照重播基準的 30 組（10 局多人、戰鬥 258 次、搜索 137 步、事件 317 步、28 個地點）一模一樣跑一次（步數和 `replay.json` 相同），開局後、跑完，23 張共用資料表（`content-vm.cjs` 的 `TABLES`＋`runtime-tables.cjs` 的 `EXTRA`）都要和剛載入時逐項相同；不同時寫出第幾組、第幾步、哪個路徑。2026-12-02 實測：現有程式沒有違反。已知限制：一局內改了又改回去的抓不到。
  - 第 3 項 `tests/same-file-patches.test.cjs`：同一個檔案內「定義完再改」計數（判定方式在 `tests/helpers/same-file-patches.cjs` 開頭，主人看過），基準 `tests/baselines/content/same-file-patches.json` **58 筆**：`chars.js` 第 324 行敵人 14 種的 `weak`／`res`（28）、`qte.js` 第 85、88 行隨機意外 10 筆的 `woundDt`／`st`／`dc`（30）。只能往下改；`node tools/content-snapshot.cjs --same-file`／`--update-same-file`。
  - 第 5 項 `tests/replay-record.test.cjs`：`tools/replay-compare.cjs --record` 只寫 `replay.json`（新函式 `writeRecord`），拒絕寫 `fn-effects.json`；函式效果基準只能用 `tools/fn-effects-diff.cjs --save-new` 重記。
  - 第 9 項 `tests/module-size.test.cjs`：`src/manifest.json` 列的每個模組（含 `head.html`）≤ 93 KB（93×1024＝95,232 位元組）。目前最大 `engine_d_combat.js` 90,448 位元組。
  - 第 10 項 `tests/retired-ids.test.cjs`：退役清單 `tests/baselines/retired-ids.json`（選項 84、事件 36、節點 36，從快照歷史整理、逐項對過刪除清單；主人選 A 連節點一起收）。現在的代號用到清單裡的就失敗；倉庫的快照基準、基準分支（`origin/main`）的快照基準有、現在沒有的代號沒登記就失敗（找不到基準分支時那一段寫未測試）。
  - 每一項都有永久的反向檢查段落（在記憶體或暫存檔製造違規，證明抓得到）；另外實際改 `src/`、`tools/` 各製造一次違規跑過，全部失敗，還原後 `index.html` SHA-256 和改之前相同。
  - RULES 三之二第 1、2、3、4、8 條補上「（`tests/…` 擋）」；BASELINES 補操作說明。
- **待辦：同檔案補丁之後考慮改寫進定義（主人 2026-12-02：這次先鎖成基準，不改遊戲）**：`chars.js` 第 324 行（敵人的 `weak`／`res` 從 `rd` 算）、`qte.js` 第 85、88 行（隨機意外的 `woundDt`、`st`、`dc` 用迴圈補）。改寫進定義後跑 `--update-same-file` 往下鎖，內容快照應該零差異。
- **旅館三樓照段落重切（`v0.75.10`，主人 2026-12-02 選 A）**
  - 三樓 58 個節點在 `N` 裡是西、中、東交錯排的（例如 A3、A4 在前，AW1～AW4 在第 30 個左右），同地點順序又被 `snapshot-classify` 與 `order-lock` 鎖住，所以照地理切做不到。改成照 `N` 順序的連續段落切：`story_hotel_3f.js`（`LV.A`、`ROUTE.A`、A1～A4h 骨架）→ `story_hotel_3f_deck.js`（三樓牌庫 AD1～AE5、AW1～AT5，含 AM1 用的 `$AM1_c_0_tb_2_win`）→ `story_hotel_3f_scenes.js`（`XPFIX`／`XPSEGT`／`XP_WIN`／`XP_WIN2`／`XP_RUN`、AO*、AN、AQ、AU*、A1w～A1z、`XPL.A`）。
  - 已確認沒有載入順序依賴：deck 檔沒有用到 scenes 檔的常數；用到更後面檔案宣告的名稱都在函式裡（執行時才用）。
  - 快照分類零差異（連表內順序都沒變）；跨檔案修改棘輪 0；重播、函式效果、戰鬥基準都沒重記。RULES 三之二第 3 條改成「照 `N` 順序的連續段落切」；RULES、ENGINE_DEPS、MODULE_MAP 拿掉模組數（以 `src/manifest.json` 為準）。
- **旅館 4 個鎖點了沒反應（`v0.75.11` 完成；以下是當時的待辦說明）**
  - 現況（第 4 步刪除 PR（三）查到，刪除前就是這樣）：`A4.0`（302 的房門）、`A4d.0`（303 的房門）、`H1.1`（洗衣房的布巾架）、`G4.1`（地下室的厚重鐵門）的節點不在單向路線對照表 `RN`（`ui.js` 判斷上鎖按鈕用 `!!RN[G.node]`），畫面上是**不能按的灰色按鈕＋小字寫原因**，點不下去、沒有上鎖音效、不記進備忘錄。只有 `P4.0`（B2-17 的銀色轎車）、`OF4.2`（4 West 的管制藥品櫃）是「點了變灰、有上鎖音效」的上鎖按鈕（P4 會記進備忘錄；OF4 有 `nomemo:1`，不記）。
  - 要做：讓這 4 個和 P4、OF4 一樣（主人之前定的需求：進不去的選項不能消失，點了要有上鎖音效）。修的時候 `tests/lock-hint.test.cjs` 裡這 4 個的預期結果（`route:false` 等）要跟著改，PR 寫明是刻意修正；主人要的是「記進備忘錄」。**主人 2026-12-02 03:12 定案：拿掉 `A4.0`、`A4d.0`、`G4.1` 的 `nomemo`；`OF4.2` 之後打得開（407 解開丹尼的約束帶 `OF3.1` 給旗標 `ofkey`，密碼 4719），照主人的條件也拿掉 `nomemo`**（OF4 本來就是點得下去的上鎖按鈕，這是它唯一的改動）。`H1.1` 本來就沒有 `nomemo`（鑰匙 `linenkey` 在三樓製冰機間 `A3x.0` 拉出 309 的住客、好結果才拿得到），只要修成點得下去。改到畫面要截圖。
  - **做法（`v0.75.11`）**：`ui.js` 上鎖按鈕的判斷從「節點在 `RN`」改成「節點在 `RN`，或選項本身有 `lock` 和 `door`」（`RN`、`ROUTE` 沒改）。全專案同時有 `lock` 和 `door` 的選項只有這 6 個（`tests/lock-hint.test.cjs` 鎖住清單，新增上鎖選項要補進去），行為改變的只有不在 `RN` 的 A4.0、A4d.0、H1.1、G4.1。`need` 本來就都有，沒補。拿掉 `A4.0`、`A4d.0`、`OF4.2` 的 `nomemo`；**`G4.1` 保留 `nomemo`（主人 2026-12-02 05:04 選 A）**：走進 G4 就自動記「地下室的厚重鐵門」那一筆（`hotelDoor`），拿掉會變兩筆同名備忘錄，用過後還會被標「已通過」但門沒開。鎖打開後沿用 `P4.0` 本來的做法（`recordCodexChoice` 補「已經找到辦法通過了」、狀態「已通過」）。快照刪除清單 `tests/baselines/content/removals/hotel-locks.json`；重播、函式效果、戰鬥基準沒重記。
- **待辦：上鎖備忘錄在「鑰匙拿到但還沒用」時過時（主人 2026-12-02 05:04 選 A：這次不動，另議）**
  - 上鎖備忘錄只在「成功用了那個選項」時才改成「已通過」。拿到鑰匙、密碼但還沒回去用之前，備忘錄還是寫「要找鑰匙」「不知道密碼」（6 個鎖都一樣，P4.0 本來就這樣）。
  - `OF4.2`（4 West 管制藥品櫃）有 `hide:'ofempty'`：四樓之後被搬空（影子期起 `ofempty`）時選項消失，備忘錄會一直停在「不知道密碼」。
  - 要改是新規則（拿到 `need` 旗標時補一行、或選項消失時改狀態），先和主人討論再另開 PR。

- **骰子與連擊規則（`v0.76.0`，搬自舊 PR #101；主人 2026-11-30 定案、2026-12-02 確認四條照舊）**
  - 規則（細節與「刻意設計、不是 bug」的理由在 `docs/DESIGN.md`「骰子序列演出與連擊規則」）：(1) 骰子演出統一成老虎機式，逐顆由左到右停，全部停完 1.2 秒才進攻擊動畫，不加點數列；(2) 單體連擊鎖定同一個目標，第一下打死後剩下的照樣打在屍體上、照樣疊層，敵人血量照實顯示負數（取代 v0.48.0 連發換目標；連發打群敵會變弱是預期的）；(3) 左右開弓各自判定，第一下打死目標，第二下隨機轉移到其他敵人或停止；(4) 敵人多連擊合併成一個面板。
  - 做法：從 main cherry-pick #101 的 `0e5cba3`、`2c0f896`，演出程式原封不動。衝突 5 處：`chars.js` 2 處保留 main 的 `s:`、`d:` 改用「對同一個敵人…」；`engine_d_combat.js`、`ui.js` 的雙持保留 main 的「左右開弓」名稱、兩下各算一次節奏（v0.74.4）、技能頁 `dtBtn`／`shT`，判定邏輯採 #101，按鈕小字加「第一下打倒目標時，第二下隨機轉打其他敵人」（主人選 A）；`combat-characterization` 基準照現在的程式重跑。「敵人下一次攻擊命中 −N」維持對整串連擊都有效（主人選 A，#101 原本改成只算第一擊，沒有採用）。
  - 基準：combat-characterization 3 組改（full-trio-s2、arena-v025-s9、arena-acru-hum-s11，逐組觸發規則見更新說明）；`LEGACY_SEED_GOLDEN` 實際跑出對不上，照 RULES 三之二第 12 條刪掉（`tools/legacy-ev-seed.cjs`、那段測試、`replay-compare --legacy-ev-seed`、`replay-diff` 的 `--kind seed` 與兩個 legacy 旗標）；重播基準封存在 `archive/v0.75.11/`，新種類 `tools/replay-diff.cjs --kind combat-rule`（**只適用 v0.76.0**，工具與 `tests/replay.test.cjs` 都擋其他版本）逐組說明，接進 `chain.json`；函式效果基準沒有差異、沒重記；內容快照只有 10 個技能說明加「對同一個敵人」。
  - 左右開弓的完整規則（含「第二下隨機轉打其他敵人」）也放進戰鬥的「詳情」視窗（`ui_detail.js` `dtDual`；主人 2026-12-02 要求，因為 844×390 等窄畫面的按鈕小字會被截掉）。
  - **請主人實機留意（2026-12-02 主人要求記錄）**：固定種子戰鬥基準 `arena-v025-s9`（醫院 `OE11`，獵食者＋收割者＋快槍手，廖＋保全）因第 2 條（連發鎖定同一個目標、打死後補在屍體上）從打贏變成全滅。這是規則刻意的結果，但那一場的難度請主人實機玩的時候留意，之後視情況另議平衡。

## 下一步開發待辦（依主人排定順序）
- **公開前必要查核（主人 2026/12/03 指定）**：公開遊戲前，必須查清 ng（Retro_Error_01）與 fumble 的作者、來源網址、授權；查不到就換成授權明確的素材。目前兩款均為「授權待確認」，見 `docs/audio/LICENSES_AND_ORIGINS.md`。
0. **核心玩法與地圖設計討論**（技術債整理 2026-12-02 結束後的第一步；新內容恢復開發）。
1. **選擇卡／情境探索推廣**：旅館情境探索主人玩過確認節奏後，再逐步推進其他城市地點加深（長度不少於旅館）。
2. **輔助道具與天賦技能後續階段**：天賦與主動技能第一階段及三層體系已於 `v0.72.0` 完成；新增輔助道具與優勢／劣勢等機制待本階段實玩穩定後再與主人確認推進。
3. **地下研究所後半＋Boss（雷摩斯・凱德中士）＋真結局**（先與主人討論確認細節，LV 加 `boss:1`）。
4. **第 12 天空襲終局**（`goliath.mp3`／`goliath_loop.mp3` 蓋過所有背景音樂，重寫 `FIRE_END`）。
5. **三陣營未完內容**：梟首（據點先問主人）、零號病例兩階段、作戰指揮官與月台三方戰、劫匪精英；港口運柴油到電廠路線；市電恢復後夜間遭遇；碎片商店骨架、委託、初始資金（掉錢先問主人）。

## 已知擱置或待觀察事項（主人已定案暫緩，勿自行改動）
- **火警音效 `firealarm`（主人 2026-12-02 要求記錄成「目前沒用到的素材」、先留著）**：查證後它其實還有一處在用——三樓開場 `AO3` 的 `onEnter` 會響一聲 `snd('firealarm',.6,4000)`。沒用到的只有「持續 9 秒的火警聲」這個用法：原本只有旅館事件 `smoke` 會播，第 4 步刪除 PR（二）刪掉事件和 `engine_b.js` 那段程式後，沒有地方再播持續的火警聲。音檔與音效表都保留。
- **三樓卡 `AD3`「把偵測器拆下來」關警報沒有效果（主人 2026-12-02：之後旅館重做時處理）**：選項結果有 `audioStop:'firealarm'`（`engine_b.js` 會設 `G.audioAlarmOff`），但本來就沒有任何地方為 `AD3` 播放持續的警報聲（以前只有 `smoke` 事件會播），所以「拆下來，安靜了」沒有對應的聲音變化。
- **QA 三項既有暫緩（`todo`）**：環境相容 3 組（原本 9 組，其中 6 組是一樓舊事件格 E3／E3x，第 4 步刪除 PR（一）刪掉後跟著消失；剩下的等地圖重做一併處理）、舊「恐懼完全不顯示數字」測試（現已定案紀錄顯示壓力實際增減 `±N`）、音效對應表缺口（之後慢慢補齊）。
- **偶發紀錄備查**：
  - CI `tests/qte-browser.cjs` 偶爾在 Q13a 結束清理戰鬥（連點普攻 60 下）時因連續未命中逾時，重跑即過。
  - 早期雙人醫院 OE11 戰鬥偶發一次 `reading 'w'` 未重現（看到時記 `e.stack`）。
- **待主人實機確認**：網站版 Google 帳號登入（手機、電腦各按一次）與 Android 實機體驗；強光 `click` 尚待主人試聽。`ng`、`fumble`、`miss` 已試聽定案、v0.76.1 待審 PR 接入音檔，Android 遊戲內混音待主人實機驗收。

- **詳情視窗已上線（`v0.75.0`）**：`src/ui_detail.js`；列表用資料的 `s`（短說明，沒有就用 `d`），完整說明在「詳情」。新增超過 40 字的技能或道具時，要補 `s`（≤32 字），`tests/item-detail.test.cjs` 會檢查。合成頁材料格尚未加詳情。

- **基準截圖快速檢查（`.github/workflows/ui-baseline.yml`）**：改到畫面後，推 `feat/`、`fix/`、`ci/` 分支會自動跑「固定版面與基準截圖」約 1～2 分鐘；失敗時到 Actions 下載 `ui-actual`（實際截圖＋報告），確認畫面正確再換進 `tests/baselines/ui/`、更新 `manifest.json` 的 `indexSha256`，之後才等完整測試，避免整輪完整測試（約 25 分鐘）因基準失敗而重跑。不取代完整測試。
