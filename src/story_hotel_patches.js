/* ================= 旅館：等技術債第 3b 步整理的補丁與資料（技術債整理第 3a 步從各城市檔原封不動搬過來） =================
   第 3a 步把城市、設施、中樞、醫院、事件、地點規則依地點分檔時，夾在那些檔案裡、屬於旅館的東西先集中到這裡，內容一個字都沒改：
   原本在 story3.js（章節結局與銜接、旅館各區的 ch）、story4_hub.js（二樓員工宿舍、保險箱、電梯鋼索、旅館各區 indoor）、
   story4_infra_lab.js（地下鐵門的讀卡機、首次旅館隨機事件的地點 at）、story4_zones.js（區域表 ZONES、旅館路線 ROUTE、突發節奏、備品間躲藏）。
   第 3b 步會把這些合併回旅館各檔，這個檔案就會刪掉。ROUTE、ZONES 這兩張表在這裡宣告，第 3b 步搬到 story.js 跟 N、LV 放在一起。 */
/* ================= v0.24.0 地圖重構：區域＋點位（zerocase/PROPOSAL_MAP.md） =================
   一個 LV（樓層、區塊）＝一個區域。第一次走進區域時照原本的劇情一路走（被撞門、走廊遇敵都照留），
   走到 join 節點（原本的「房間清單」「出口」節點）就換成區域畫面 hub：之後所有點位都能自己選，每個動作花時間、會出聲。
   d：深度 0 外圍／1 內部／2 深處／3 最深處（深度 2 以上，會出聲的動作警戒多 1）。
   rooms：可以重回的房間（選過的選項標成「已搜過」，不會消失）。join 節點的選項自動變成點位：去房間、就地搜尋、出口。
   ex：其他節點裡要放到 hub 的出口。bk：回到已經去過的區域（還沒去過的不顯示）。
   opens：用工具打通的出口（成功後立旗標，之後直接走）；each：靠檢定硬過的出口（每次都要檢定，工具打通後收起來）。
   lock：條件不夠時不藏起來，變灰、點了播鎖門聲並寫明缺什麼（nomemo：已有備忘錄的就不重複記）。door：點了播鎖門聲。 */
N.A2.pace='sudden';N.F2.pace='sudden';
// v0.39.0 旅館改成單向路線（下面的 ROUTE），區域畫面停用；ZONES 留空，舊的區域程式碼都不會動作
const ZONES={};
/* ================= v0.39.0 單向路線（docs/HOTEL_ROUTE_SPEC.md，主人 2026-11-19 同意先做離線版） =================
   每個地點是一串卡：seq 是卡的先後，走完一張自動接下一張；最後一張是分岔（出口），已經走過的地點不會再出現在出口。
   search：搜索點 {節點:[房間]}。房間看完回到搜索點；次數＝max(2,人數)，選過的整個消失，用完或選「不再找了」就往前。
   lock：條件不夠時不藏起來，變灰、點了說明缺什麼。節點的 cond：旗標條件，不符合就跳過這張卡（例：凱文死了才會在坡道遇到他）。
   d：深度（警戒用，同原本的區域）。其他地圖之後照這個格式加。 */
const ROUTE={
 A:{loc:'旅館',az:'hotel',d:1,seq:['A1','A2','A3','A3x','A4','A5','A6d','A6'],search:{A4:['A4b','A4c']}},
 B:{loc:'旅館',az:'hotel',d:1,seq:['B1','B3','B2','B2x','B4'],search:{B2:[]}},
 C:{loc:'旅館',az:'hotel',d:2,seq:['C1','C2','C2x','C3','C4']},
 D:{loc:'旅館',az:'hotel',d:1,seq:['D1','D2','D2x','D3','D4']},
 E:{loc:'旅館',az:'hotel',d:1,seq:['E1','E3','E2','E3d','E4'],search:{E2:['E2o','E2s','E2x']}},
 F:{loc:'旅館',az:'hotel',d:2,seq:['F1','F2','F2x','F3','F4']},
 G:{loc:'旅館',az:'hotel',d:3,seq:['G1','G2','G2x','G3','G4'],lock:{'G4|看看那扇鐵門':{t:'地下室的厚重鐵門',why:'讀卡器是熄著的，這扇門現在沒有電。',nomemo:1}}},
 H:{loc:'旅館',az:'hotel',d:2,seq:['H1','H2','H3','H4'],lock:{'H1|在布巾架翻找':{t:'洗衣房的布巾架',why:'布巾架的櫃門上了鎖，要找到鑰匙。'}}},
 I:{loc:'旅館',az:'hotel',d:0,seq:['I1','I2']},
 P:{loc:'旅館',az:'hotel',d:2,seq:['P1','P1k','P2','P3','P4'],lock:{'P4|開車衝出去':{t:'B2-17 的銀色轎車',why:'車門鎖著，沒有車鑰匙。'}}},
 R:{loc:'旅館',az:'hotel',d:2,seq:['R1','R2','R3','R4']}
};
for(const k of ['A','B','C','D','E','F','G','I'])LV[k].ch=1;
/* ---------- 章節結局與銜接 ---------- */
Object.assign(END,{
 END_car:{n:'B2-17',shards:32,next:'J4',t:`你開著那台銀色小轎車衝上街道，衝過兩個路口，撞飛了一整排垃圾桶。

然後引擎蓋開始冒煙。儀表板上的燈一個一個亮起來，最後全部熄滅。車子滑行了一段，停在一個公車站前面。

你下車。旅館已經看不見了。你還活著。`},
 END_ramp:{n:'車道出口',shards:28,next:'J1',t:`你從停車場的車道爬上地面。冷風打在臉上，你才發現自己滿身是汗。

你繞過旅館的轉角，回到正門前面的大街。那裡什麼人都沒有，只有紅綠燈還在換顏色。`},
 END_roof:{n:'隔壁屋頂',shards:34,next:'K2',t:`你走過木板，踩上隔壁大樓的屋頂。那盞亮著的燈掛在樓梯間的小屋門口，門開著，裡面沒有人。

你從那棟大樓的樓梯一路走下去，走進一條掛滿防火梯的後巷。身後的旅館頂樓，水塔上的繩子還在輕輕晃動。`}
});
END.END_main.next='J1';END.END_alley.next='K1';END.END_lab.next='J1';
for(const k of ['END_main','END_alley','END_lab'])END[k].ch=1;
// 二樓員工宿舍：休息
N.H2.rest=1;
N.H2.c.splice(N.H2.c.findIndex(c=>c.l==='不要停留'),0,{t:'l',l:'把凱文的房門鎖上，躺一下',hide:'kevin_alive',once:1,stay:1,ok:{t:`你把門鏈扣上，椅子頂住門把，在下舖躺下來。被子有洗衣粉的味道。

你沒有睡著，只是閉著眼睛聽外面的聲音。走廊盡頭有東西走過去，停了一下，又走遠了。

後來有人敲門。很輕，叫著：「有人在裡面嗎？我是凱文……拜託……」你沒有動。敲門聲越來越慢，最後停了。

再睜開眼睛的時候，手已經不抖了。`,r:{rest:{hp:6,san:3},get flag(){return G.flags.kevin_met?null:['kevin_met','kevin_dead']},get karma(){return G.flags.kevin_met?0:-1}},p:{alarm:1}},id:'H2.3'});
// v0.8.0 過夜：只在夜晚出現，睡到清晨（生命回一半、恐懼 −35）
N.H2.c.splice(N.H2.c.findIndex(c=>c.l==='不要停留'),0,{l:'鎖上門，在下舖睡到天亮',hide:'kevin_alive',t:'sleep',night:1,stay:1,ok:{t:`你把門鏈扣上，椅子頂住門把，鞋子沒脫就躺下了。

半夜醒來過一次。有人在敲門，叫著凱文的名字，又像是在叫自己的名字。然後是拖行的聲音，從這一頭慢慢拖到另一頭，又拖回來。你屏住呼吸數到三百，它才停下。

再睜開眼睛的時候，窗簾縫透進一點灰白的光。`,r:{sleep:1,get flag(){return G.flags.kevin_met?null:['kevin_met','kevin_dead']},get karma(){return G.flags.kevin_met?0:-1}}},id:'H2.4'});
/* ================= 保險箱：自己輸入密碼（線索要玩家自己記） ================= */
{const C=N.E2o.c;const okRes=C.find(c=>c.need==='csafex2').ok;
 const gi=C.findIndex(c=>c.need==='csafex2');C.splice(gi,1,{t:'q',l:'轉保險箱的密碼',stay:1,hide:'safeopen',ok:{t:'你蹲在保險箱前面，手指搭上轉盤。',code:{ans:'1987',ok:Object.assign({},okRes,{r:Object.assign({},okRes.r,{flag:'safeopen'})}),ng:{t:'最後一格轉完，保險箱沒有任何反應。轉盤喀喀地退回原位。',p:{alarm:1}}}},id:'E2o.0'});
 const li=C.findIndex(c=>c.k==='INT');if(li>=0){C[li].hide='safeopen';C[li].ok=Object.assign({},C[li].ok,{r:Object.assign({},C[li].ok.r,{flag:'safeopen'})})}}
/* ================= 劇情裡的 QTE ================= */
/* v0.65.0 抓住鋼索是力量的事：改成力量檢定（主人 2026-11-24 定案：身體對抗用能力檢定） */
N.C2.c[1].ok.hz={st:'STR',dc:12,l:'抓緊鋼索',t:'頭頂傳來一聲悶響。電梯車廂往下一沉，鋼索在你手裡猛地一抽——',
 ok:{t:'你整個人掛在鋼索上，手掌磨得發燙，但沒有鬆手。車廂停住了，離你的腳只有一個手掌寬。'},
 ng:{t:'鋼索從手裡滑出去一截。你往下掉了兩公尺才重新抓住，手掌被磨掉一層皮。',p:{hp:-3}}};
for(const k of ['A','B','C','E','F','G','H','I'])LV[k].indoor=1;
// 旅館地下那扇門：地下室發電機（power）或市電（citypower）都能讓讀卡機亮
N.G4.onEnter=function(){G.flags.labpw=G.flags.power||G.flags.citypower?1:0};
{const c=N.G4.c.find(c=>c.l==='看看那扇鐵門');c.need='labpw';c.s='讀卡機要有電'}
/* v0.38.2 首次旅館的隨機事件要符合所在的地方：at＝這張牌只會在這些區域（樓層）出現。
   例：走廊、客房門縫的事件不會出現在電梯井或外牆；沒標 at 的牌哪裡都能抽。 */
{const EVAT={lights:'ABEFGHPC',name:'ABEFGHP',floor:'ABE',blood:'ABEFGHP',radio:'ABEFH',survivor:'ABEH',body:'ABEFGHP',smell:'ABEFH'};
 for(const e of EVPOOL)if(EVAT[e.id])e.at=[...EVAT[e.id]]}
/* v0.55.0 安靜躲一陣子（主人 2026-11-23）：一個區域只能用一次、警戒 −3、30 分鐘；只放在能關門或能躲的地方 */
N.E2s.c.push({t:'qh',kind:'躲藏',l:'關上門，在裡面躲一陣子',quiet:1,stay:1,ok:{t:`你把備品間的門輕輕帶上，背靠著布巾架坐下來。走廊上有東西經過，拖著腳，在門外停了一下，又走遠了。你等到外面完全沒有聲音，才站起來。`},id:'E2s.3'});
