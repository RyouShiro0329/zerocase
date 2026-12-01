/* ================= 黑市：BM 地鐵站維修通道、BQ 封鎖線探照燈塔 =================
   技術債整理第 3a 步（2026-12-01）：原本在 story4_zones.js。三個黑市任務的另一頭都寫回各自的地點了：
   入口與藏貨車庫在 story_city_hub.js 的 Z0、德克的帳本在 story_city.js 的 S2、街上的傳聞在 story_events.js（bmrumor）；
   盤問版偽裝選項在 story_acru.js。 */
/* ================= v0.26.0 黑市商人、燙手貨、三個黑市任務 =================
   主人 2026-11-16 22:13／11-17 00:00：不報名字的黑市商人，是唯一收燙手貨（滅菌部隊身上搜到的槍、他們的制服）的人；任務很難、報酬豐厚。
   地點：地鐵站維修通道（BM0）。找到的方法：一般商人拒收燙手貨時給線索（shopRefuse），或第 3 天起的街上事件 bmrumor。
   帶著燙手貨又全隊穿制服：偽裝選項換成「準備被盤問」的統帥檢定（難度 +2），失敗就開戰；選項上的 hot 由 visible() 判斷。 */
Object.assign(LV,{
 BM:{n:'地鐵站',sub:'維修通道',en:'MAINTENANCE TUNNEL',rule:'這裡什麼都買得到，只是都比外面貴。',fx:{},ch:2},
 BQ:{n:'封鎖線',sub:'探照燈塔',en:'SEARCHLIGHT TOWER',rule:'塔上的人看得到整條街。',fx:{},ch:2}
});
function bmEffect(k,actor){
  if(k==='know'){if(!G.flags.bmknown)bmKnow('rumor','街上一個背登山包的男人說：地鐵站大廳旁邊那扇寫著「設備重地」的鐵門進去，有個什麼都收的人。');return}
  if(k==='fal'){for(const p of G.players){if(!teamHere(p))continue;const g=p.gear.find(x=>x.id==='fal'&&x.hot==='acru_captain'&&!x.drop);if(g){rmGear(p,g.u);out(`${MP()?nm(p)+'把':'你把'}那把 FN FAL 交了出去。`,'sys',true);return}}}}
const bmCapFal=()=>G.players.some(p=>!p.dead&&teamHere(p)&&p.gear.some(g=>g.id==='fal'&&g.hot==='acru_captain'&&!g.drop));
Object.assign(N,{
BM0:{L:'BM',n:'地鐵站・維修通道',
 onEnter(){const F=G.flags;F.bmseen=1;F.bmq1ok=F.bmq1?0:1;F.bmq1give=F.bmq1&&!F.bmq1done&&bmCapFal()?1:0;F.bmq2ok=F.acru&&!F.bmq2?1:0;F.bmq2give=F.bmbox&&!F.bmq2done?1:0;
  F.bmq3ok=F.raiders&&!F.acru&&!F.mclear&&!F.bmq3?1:0;F.bmq3give=F.bmledger&&!F.bmq3done?1:0},
 tx:()=>G.flags.acru?'他腳邊的箱子比上次又多了幾個。「那些穿黑衣服的封了一半的出口，」他說，「出去的路越少，東西就越值錢。」':'',
 t:`大廳旁邊那扇寫著「設備重地　非請勿入」的鐵門沒有鎖。門後是一段乾的維修步道，積水的聲音被擋在門外。

步道盡頭是一間配電室，門口掛著一盞電池式露營燈。一個戴毛線帽的男人坐在軍用彈藥箱上，腳邊一字排開都是箱子。他沒有站起來，只是抬了抬下巴。

「錢、貨，或是消息。」他說，「三樣都沒有的話，門在你們後面。」`,
 c:[
  {t:'q',l:'跟他做買賣',stay:1,ok:{t:`他把箱蓋一個一個掀開。`,r:{shop:'black'}},id:'BM0.0'},
  {t:'q',l:'問他叫什麼名字',once:1,stay:1,ok:{t:`「名字不值錢。」他說，「在這裡，值錢的是你手上的東西。」

他說他在封城之前就在做這一行：把城裡拿得到的東西帶出去，賣給外面的人。現在城被封了，生意反而更好。`},id:'BM0.1'},
  {t:'q',l:'接下他的活：帶紅帽子的那把',need:'bmq1ok',hide:'bmq1',quest:'bmFal',stay:1,s:'報酬是 $60 和一套手術包',ok:{t:`他從口袋裡掏出一張拍立得，上面是一個戴紅色貝雷帽的人，背著一把長槍。「那些黑衣服的，帶隊的都戴這種帽子。我要他手上那一把——不是隨便一把，是他的。」他把照片收回去，「外面有人出很高的價錢。」`,r:{flag:'bmq1'}},id:'BM0.2'},
  {t:'q',l:'把紅帽子的那把交給他',quest:'bmFal',need:'bmq1give',hide:'bmq1done',stay:1,ok:{t:`他接過槍，把槍身翻過來，用拇指擦了擦機匣上的編號，點點頭。「就是這把。」他數了錢，又從箱子裡拿出一套還封著膜的手術包。`,r:{bm:'fal',flag:'bmq1done',usd:60,items:{surgkit:1}},questDone:'bmFal'},id:'BM0.3'},
  {t:'q',l:'接下他的活：封鎖線底下的箱子',need:'bmq2ok',hide:'bmq2',quest:'bmBox',stay:1,s:'報酬是 $50、一盒步槍子彈和一件防爆背心',ok:{t:`「封鎖線西段那座探照燈塔，」他說，「塔腳的水泥墩子後面，我塞了一個鐵箱。那些人來得太快，我沒來得及拿。現在塔下天天有人巡，塔上還趴著一個。」他看著你們，「箱子不要打開。」`,r:{flag:'bmq2'}},id:'BM0.4'},
  {t:'q',l:'把鐵箱交給他',quest:'bmBox',need:'bmq2give',hide:'bmq2done',stay:1,ok:{t:`他接過箱子，掂了掂重量，沒有打開。「沒人碰過，很好。」他從身後拖出一件防爆背心和一盒步槍子彈。`,r:{flag:'bmq2done',usd:50,items:{ammo308:10,riotvest:1}},questDone:'bmBox'},id:'BM0.5'},
  {t:'q',l:'接下他的活：德克的帳本',need:'bmq3ok',hide:'bmq3',quest:'bmLedger',stay:1,s:'報酬是 $40 和一個藏貨的地方',ok:{t:`「河景廣場二樓那個叫德克的，」他說，「什麼都記在一本黑色的帳本裡：誰欠他、貨藏在哪。我要那本帳本。」他頓了一下，「拿到之後，他不會再跟你們做生意。你們自己想清楚。」`,r:{flag:'bmq3'}},id:'BM0.6'},
  {t:'q',l:'把德克的帳本交給他',quest:'bmLedger',need:'bmq3give',hide:'bmq3done',stay:1,ok:{t:`他翻了幾頁，笑了一聲，撕下其中一頁遞給你們。「這一頁我用不到。上面寫的是他在街區裡藏貨的車庫，鑰匙在門口第三個花盆底下。算你們的。」`,r:{flag:['bmq3done','dkstash'],usd:40},questDone:'bmLedger'},id:'BM0.7'},
  {t:'c',l:'回街區',ok:{t:`你們沿著維修步道走回大廳，避開積水，爬上樓梯回到街上。`,go:'Z0'},id:'BM0.8'}]},
BQ0:{L:'BQ',n:'封鎖線・探照燈塔',
 t:`封鎖線西段的探照燈塔是用鷹架臨時搭起來的，塔腳壓著四個水泥墩子。燈一直在轉，每轉一圈，白光就從你們藏身的那台公車上掃過去一次。

塔下有兩個穿黑色制服的人來回走，步伐一致。塔頂的平台上有一點反光，一下一下，像是鏡片。`,
 c:[
  {l:'等燈轉開，摸到塔底下拿箱子',k:'AGI',d:15,t:'m',ok:{t:`你們數著燈轉的圈數，在白光離開的那幾秒裡衝過去，趴進水泥墩子的影子裡。鐵箱就塞在墩子後面，用帆布蓋著。你們把它拖出來，再等下一個空檔退回去。`,r:{flag:'bmbox'},go:'Z0'},
   ng:{t:`白光停在你們身上。塔頂傳來一聲很短的口令，塔下的兩個人同時轉身，舉槍。`,fight:{n:3,names:['A.C.R.U. 隊員','A.C.R.U. 隊員','哨塔上的狙擊手']},win:{t:`你們從水泥墩子後面把鐵箱拖了出來。`,r:{flag:'bmbox'}},go:'Z0'},id:'BQ0.0'},
  {t:'c',l:'直接動手',ok:{t:`你們趁燈轉開的時候衝了出去。`,fight:{n:3,mode:'first',names:['A.C.R.U. 隊員','A.C.R.U. 隊員','哨塔上的狙擊手']},win:{t:`你們從水泥墩子後面把鐵箱拖了出來。`,r:{flag:'bmbox'}},go:'Z0'},id:'BQ0.1'},
  {t:'c',l:'回街區',ok:{t:`你們退回公車後面，繞原路回去。`,go:'Z0'},id:'BQ0.2'}]}
});
