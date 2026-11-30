const ITEMS={
 // 醫療
 bandage:{n:'繃帶',t:'med',d:'止住流血，感染 −3，生命 +3。',stop:1,inf:3,hp:3,snd:'heal'},
 sbandage:{n:'消毒繃帶',t:'med',d:'浸過酒精的布條。止血，感染 −10，生命 +3。',stop:1,inf:10,hp:3,snd:'heal'},
 med:{n:'急救敷料包',t:'med',d:'止血，生命 +6。',stop:1,hp:6,snd:'heal'},
 iodine:{n:'優碘',t:'med',d:'清洗傷口。感染 −12。',inf:12,snd:'pill'},
 alcohol:{n:'外用酒精',t:'med',d:'消毒傷口，感染 −8。也是合成材料，而且很易燃。',inf:8,snd:'pill'},
 suture:{n:'簡易縫合包',s:'自己縫合（智力 11）：成功止血、生命 +4',t:'med',d:'自己縫合傷口（智力 11）。成功：止血、感染 −15、生命 +4；失敗：感染 −5、生命 −1。',suture:1,snd:'heal'},
 surgkit:{n:'手術包',t:'med',d:'外科包：縫線、持針器、無菌紗布與消毒液。止血、感染 −30、生命 +8。',stop:1,inf:30,hp:8,snd:'heal'},
 antibiotic:{n:'抗生素',t:'med',d:'一板密封抗生素。感染 −30。',inf:30,snd:'pill'},
 painkiller:{n:'止痛藥',t:'med',d:'生命 +2，稍微緩解壓力，3 步內壓下骨折的影響。',hp:2,san:1,pk:3,snd:'pill'},
 sedative:{n:'鎮定劑',t:'med',d:'大幅降低壓力。有隊友失控時，改成替他打一針：解除失控，但他仍在崩潰邊緣。',san:5,calm:1,snd:'pill'},
 aed:{n:'AED 去顫器',t:'med',d:'只能用在倒地的隊友身上：把他救回來，生命回到 40%。',revive:.4,snd:'heal'},
 adrenaline:{n:'腎上腺素注射筆',t:'med',d:'只能用在倒地的隊友身上：把他扎醒，生命回到 4。',revive:4,snd:'pill'},
 splint:{n:'夾板',t:'med',d:'固定手臂或腿部傷勢，解除骨折的影響；固定後仍需要休養。',frac:1,snd:'heal'},
 // 食物與飲水
 water:{n:'礦泉水',t:'food',d:'口渴 +4。',thi:4},
 cola:{n:'可樂',t:'food',d:'口渴 +2，飢餓 +1，減輕一點疲勞。',thi:2,hun:1,fat:-1},
 coffee:{n:'罐裝咖啡',t:'food',d:'口渴 +2，稍微緩解壓力，減輕疲勞。',thi:2,san:2,fat:-2},
 whiskey:{n:'迷你瓶威士忌',t:'food',d:'緩解壓力，口渴 −1，喝完留下空瓶。也能拿來消毒布條。',san:3,thi:-1,leaves:'bottle'},
 cigarette:{n:'香菸',t:'food',d:'需要打火機。緩解壓力。',san:3,needs:'lighter',verb:'抽了一根'},
 bar:{n:'能量棒',t:'food',d:'飢餓 +3。',hun:3},
 mre:{n:'軍糧',t:'food',d:'飢餓 +5。鋁箔袋裝的一餐，有主菜、餅乾和一包即溶飲料粉。',hun:5},
 chips:{n:'洋芋片',t:'food',d:'飢餓 +2，口渴 −1。',hun:2,thi:-1},
 nuts:{n:'綜合堅果',t:'food',d:'飢餓 +2。',hun:2},
 cookie:{n:'蘇打餅乾',t:'food',d:'飢餓 +2，口渴 −1。',hun:2,thi:-1},
 noodle:{n:'泡麵',t:'food',d:'直接乾吃。飢餓 +3，口渴 −1。',hun:3,thi:-1},
 photo:{n:'家人的照片',s:'稍微緩解壓力；每區域只有第一次有效',t:'misc',d:'看一眼就能想起自己為什麼要活下去。稍微緩解壓力；不會用掉，但每個區域只有第一次有效。',san:2,keep:1,verb:'看著'},
 lawid:{n:'律師證',s:'麥琪專用。每區域第一次交涉失敗可「據理力爭」重擲',t:'tool',d:'麥琪的律師執業證。只有她能用，不會用掉，也不能轉給別人。帶著它，每個區域第一次交涉檢定失敗時，她可以「據理力爭」，重擲一次。'},
 // 戰鬥用
 molotov:{n:'燃燒瓶',t:'throw',d:'需要打火機。對所有敵人造成 2d6 火焰傷害，並燃燒 2 回合。'},
 extinguisher:{n:'滅火器',s:'裝特殊欄位：每場噴一次，敵人下次命中 −2',t:'throw',d:'裝在特殊欄位時，每場戰鬥可以噴一次：乾粉噴成一大片，所有敵人下一次攻擊命中 −2。每噴一次用掉一個。'},
 // 穿著
 bracer:{n:'雜誌護臂',t:'wear',slot:'arm',d:'手臂。雜誌纏在前臂上。受到的傷害 −1，耐久 6。',armor:1,dur:6},
 jacket:{n:'皮外套',t:'wear',slot:'body',d:'身體。厚實的騎士皮外套。受到的傷害 −1。',armor:1},
 mcoat:{n:'麥琪的外套',s:'身體。受到的傷害 −1。只有麥琪能穿',t:'wear',slot:'body',d:'身體。腰間綁著的那件舊外套，她出門處理案子時穿的。受到的傷害 −1。只有麥琪能穿。',armor:1},
 motoarm:{n:'重機護肘',t:'wear',slot:'arm',d:'手臂。硬殼護肘。受到的傷害 −1，耐久 15。',armor:1,dur:15},
 motoleg:{n:'重機護膝',t:'wear',slot:'leg',d:'腿。硬殼護膝。受到的傷害 −1，耐久 15。',armor:1,dur:15},
 hardhat:{n:'工地安全帽',t:'wear',slot:'head',d:'頭。白色的工地安全帽。受到的傷害 −1，耐久 10。',armor:1,dur:10},
 motohelmet:{n:'機車安全帽',t:'wear',slot:'head',d:'頭。全罩式安全帽，視線差了一點但很耐打。受到的傷害 −1，耐久 20。',armor:1,dur:20},
 riotvest:{n:'防爆背心',t:'wear',slot:'body',d:'身體。從防爆警衛身上扒下來的。受到的傷害 −2。',armor:2},
 acruuni:{n:'A.C.R.U. 制服',s:'身體。受到的傷害 −1。全隊穿齊看起來像他們',t:'wear',slot:'body',d:'身體。黑色的戰術服，右上臂縫著一圈紅底的徽章。受到的傷害 −1。全隊都穿上它、戴上防毒面具，遠遠看起來就跟他們一樣。',armor:1},
 gasmask:{n:'防毒面具',s:'臉。裝濾罐後擋污染空氣，不擋傷害',t:'wear',slot:'face',d:'臉。全罩式防毒面具，不擋傷害，可以和安全帽一起戴。裝上濾毒罐之後，污染區的空氣就進不來；濾罐用完會自動換上背包裡的下一個。',armor:0,wd:'裝上濾毒罐就不怕污染的空氣'},
 // 彈藥
 ammo9:{n:'9×19mm 子彈',t:'ammo',d:'貝瑞塔與 MP5 用。非常稀少。'},
 ammo38:{n:'.38 特殊彈',t:'ammo',d:'Model 10 左輪用。非常稀少。'},
 shell:{n:'12 號霰彈',t:'ammo',d:'雷明頓 870 用。非常稀少。'},
 ammo500:{n:'.500 S&W 子彈',t:'ammo',d:'Model 500 用。'},
 ammo762:{n:'7.62×51mm 子彈',t:'ammo',d:'FN FAL 用。'},
 ammo308:{n:'.308 步槍彈',t:'ammo',d:'Model 70、雷明頓 700 用。'},
 arrow:{n:'自製箭',t:'ammo',d:'弓用。射出去就收不回來了。'},
 bolt:{n:'弩箭',t:'ammo',d:'手弩與十字弓用。'},
 shot:{n:'鋼珠與螺帽',t:'ammo',d:'彈弓用。'},
 // 修理
 whetstone:{n:'磨刀石',t:'fix',d:'刃器（刀類、斧）耐久 +8。',fix:8,fixFor:'blade'},
 superglue:{n:'強力膠',t:'fix',d:'任何近戰武器耐久 +4。',fix:4,fixFor:'melee'},
 repairkit:{n:'修理工具組',t:'fix',d:'任何近戰武器耐久 +15。',fix:15,fixFor:'any'},
 gunoil:{n:'槍油',t:'fix',d:'排除卡彈；接下來 3 場戰鬥大失敗不會卡彈。',fixFor:'gun'},
 // 工具
 lighter:{n:'打火機',t:'tool',d:'合成工具，不會消耗。點燃燃燒瓶、香菸要用，帶在身上就行。'},
 flashlight:{n:'手電筒',s:'裝特殊欄位：黑暗中感知不受罰；每場一次強光照射',t:'tool',d:'裝在特殊欄位時，在黑暗的地方感知檢定不會受罰（只照亮自己）。戰鬥技能「強光照射」：每場一次，一名敵人下一次攻擊命中 −4，不會用掉。'},
 spreader:{n:'液壓破拆工具',t:'tool',d:'消防隊用的油壓擴張器，很重。撐得開卡死的鐵門和壓扁的車殼。不會消耗。'},
 filter:{n:'濾毒罐',t:'tool',d:'防毒面具用的濾罐。在污染區裡大約撐 6 小時；只有在污染區才會消耗。'},
 pliers:{n:'鉗子',t:'tool',d:'合成工具，不會消耗。能彎鐵絲和衣架。'},
 // 材料
 cloth:{n:'布料',t:'mat',d:'床單、毛巾、制服內襯撕下來的布。'},
 fuse:{n:'高壓保險絲',t:'mat',d:'一根手臂長的陶瓷管，配電站用的。'},
 tape:{n:'膠帶',t:'mat',d:'寬版布膠帶。綁、黏、修都靠它：鈍器與長柄武器耐久 +6。',fix:6,fixFor:'pole'},
 rope:{n:'尼龍繩',t:'mat',d:'細而結實的繩子，可以當弓弦。'},
 nails:{n:'釘子',t:'mat',d:'一小盒長鐵釘。'},
 pvc:{n:'PVC 水管',t:'mat',d:'一公尺長的硬質水管，加熱後可以彎曲。'},
 pipe:{n:'鐵管',t:'mat',d:'一截生鏽的鍍鋅鐵管，很沉。'},
 glass:{n:'碎玻璃',t:'mat',d:'大片的碎玻璃，邊緣很利。'},
 bottle:{n:'空玻璃瓶',t:'mat',d:'可以裝液體的玻璃瓶。'},
 sock:{n:'長襪',t:'mat',d:'一隻厚棉長襪。'},
 coin:{n:'一把硬幣',t:'mat',d:'一把二十五分和十分的硬幣，沉甸甸的。'},
 blade:{n:'裁紙機刀片',t:'mat',d:'從辦公室裁紙機上拆下來的長刀片，很利。'},
 tableleg:{n:'桌腳',t:'mat',d:'實木桌腳，拆下來剛好一手長。'},
 board:{n:'木板',t:'mat',d:'一塊厚木板。'},
 mop:{n:'拖把柄',t:'mat',d:'塑膠包鐵管的拖把柄。'},
 hanger:{n:'鐵衣架',t:'mat',d:'客房衣櫃的鐵衣架。'},
 tourniquet:{n:'止血帶',t:'mat',d:'有彈性的橡膠管，也能拿來當彈弓的皮筋。'},
 chopsticks:{n:'竹筷',t:'mat',d:'一把免洗竹筷，可以當箭桿。'},
 hairspray:{n:'髮膠噴罐',t:'mat',d:'易燃的噴罐。'},
 magazine:{n:'雜誌',t:'mat',d:'厚厚一本時尚雜誌。'},
 battery:{n:'三號電池',t:'mat',d:'從遙控器裡拆出來的電池。'},
 deadlight:{n:'手電筒（沒電池）',t:'mat',d:'電池被拿走了，燈泡還是好的。'},
 sewing:{n:'針線包',t:'mat',d:'旅館盥洗包裡附的針線包。'},
 fuel:{n:'燃料小瓶',t:'mat',d:'野營用的液體燃料，非常易燃。'}
};
const CATN={med:'醫療',food:'食物與飲水',misc:'個人物品',throw:'戰鬥用品',wear:'穿著',ammo:'彈藥',fix:'修理',tool:'工具',mat:'材料'};
// 合成：in 會消耗、tools 保留；g: 開頭代表武器
const RECIPES=[
 {id:'bandage',in:['cloth','cloth'],out:{bandage:2},why:'把布撕成長條，就是最簡單的繃帶。'},
 {id:'sbandage',in:['cloth','alcohol'],out:{sbandage:2},why:'布條浸過酒精再包紮，比較不容易感染。'},
 {id:'sbandage2',in:['cloth','whiskey'],out:{sbandage:1},why:'烈酒也能消毒布條。'},
 {id:'suture',in:['sewing','alcohol','cloth'],out:{suture:1},why:'針線泡過酒精消毒，布當紗布。'},
 {id:'molotov',in:['bottle','fuel','cloth'],out:{molotov:1},why:'瓶子裝燃料，塞上布條當引信。'},
 {id:'molotov2',in:['bottle','alcohol','cloth'],out:{molotov:1},why:'外用酒精也燒得起來。'},
 {id:'sockmace',in:['sock','coin'],out:{gear:'sockmace'},why:'把硬幣全塞進襪子底部，打個結。'},
 {id:'pipeclub',in:['pipe','tape'],out:{gear:'pipeclub'},why:'鐵管一端纏上膠帶當握把。'},
 {id:'shiv',in:['glass','cloth'],out:{gear:'shiv'},why:'挑一片長的碎玻璃，用布纏住一端當握把。'},
 {id:'cutter',in:['blade','cloth','tape'],out:{gear:'cutter'},why:'刀片一端用布包好，再用膠帶纏緊。'},
 {id:'stake',in:['tableleg'],tools:['g:knife'],out:{gear:'stake'},why:'用小刀把桌腳一端削尖。'},
 {id:'nailbat',in:['g:bat','nails'],tools:['g:hammer'],out:{gear:'nailbat'},why:'用鐵鎚把釘子從棒頭敲穿出來。'},
 {id:'nailboard',in:['board','nails'],tools:['g:hammer'],out:{gear:'nailboard'},why:'把整盒釘子敲進木板。'},
 {id:'mopspear',in:['mop','g:knife','tape'],out:{gear:'mopspear'},why:'把小刀用膠帶緊緊纏在拖把柄前端。'},
 {id:'pipespear',in:['pipe','g:kitchenknife','tape'],out:{gear:'pipespear'},why:'菜刀刀柄塞進鐵管，膠帶纏死。'},
 {id:'slingshot',in:['hanger','tourniquet'],tools:['pliers'],out:{gear:'slingshot'},why:'用鉗子把衣架彎成 Y 字，綁上止血帶。'},
 {id:'pvcbow',in:['pvc','rope'],tools:['lighter'],out:{gear:'pvcbow'},why:'用火烤軟水管兩端彎成弓臂，繩子當弦。'},
 {id:'arrow',in:['chopsticks','nails','tape'],out:{arrow:3},why:'竹筷前端綁上釘子，尾端貼膠帶當箭羽。'},
 {id:'flamer',in:['hairspray'],tools:['lighter'],out:{gear:'flamer'},why:'打火機放在噴嘴前面。'},
 {id:'bracer',in:['magazine','magazine','tape'],out:{bracer:1},why:'雜誌捲在前臂上，用膠帶纏緊。牙齒咬不穿。'},
 {id:'flashlight',in:['deadlight','battery'],out:{flashlight:1},why:'把電池裝回去。'}
];
/* ============ 商店 ============
 PRICE 基準價（美金）；商店每次出現從自己的商品池抽 6～8 樣，價格在基準價 ±30% 之間浮動。
 賣東西給商店：基準價的 1/3，無條件捨去，最少 $1。沒有砍價（之後由「談判」類初始能力處理）。 */
const PRICE={mre:4,acruuni:6,ammo762:6,ammo308:8,adrenaline:20,water:3,cola:2,coffee:3,whiskey:4,cigarette:2,bar:2,chips:2,nuts:2,cookie:2,noodle:2,
 bandage:3,sbandage:5,med:8,iodine:4,alcohol:3,painkiller:4,antibiotic:25,sedative:6,splint:6,suture:8,surgkit:30,
 ammo9:4,ammo38:4,shell:5,arrow:1,bolt:2,shot:1,molotov:6,extinguisher:5,
 lighter:3,flashlight:6,pliers:4,cloth:1,tape:2,rope:2,nails:2,battery:1,pipe:2,glass:1,bottle:1,sock:1,coin:1,hanger:1,magazine:1,hairspray:2,fuel:3,tourniquet:2,chopsticks:1,board:1,mop:1,pvc:2,tableleg:1,blade:3,deadlight:2,sewing:2,
 whetstone:4,superglue:3,repairkit:15,gunoil:5,
 bracer:4,jacket:15,motoarm:8,motoleg:8,hardhat:10,motohelmet:12,riotvest:30,gasmask:20,filter:8,fuse:6,spreader:40};
const SHOPS={
 jesse:{nice:'傑西看見是你們，手按在櫃台底下沒有拿出來。「我聽說過你們做的事。」他把貨架推回去，「今天不賣了。」',rf:'傑西看了一眼，往後退了半步。「拿走。這種東西放在我店裡，我會被那些人一起帶走。」',n:'便利商店・傑西',d:'傑西站在收銀機後面，把能賣的東西一樣一樣擺上櫃台。「現金就好。價錢……我也是照感覺開的，別跟我殺價。」',n0:6,n1:7,
  pool:['water','cola','coffee','bar','chips','nuts','cookie','noodle','cigarette','bandage','sbandage','painkiller','iodine','lighter','battery','tape','flashlight','ammo38','sedative','antibiotic']},
 wander:{guns:1,rf:'他把那把槍推回來，連碰都不想多碰一下。「這種東西我不收。被那些穿黑衣服的看到，我這台車就沒了。」',n:'流浪商人',d:'一個推著購物車的男人攔住你。車上用防水布蓋著一大堆東西，車把上掛著一面寫著「只收現金」的紙牌。「別問我這些是從哪裡來的，」他說，「要不要看看？」',n0:6,n1:8,
  pool:['water','bar','noodle','whiskey','bandage','sbandage','med','iodine','painkiller','antibiotic','splint','suture','ammo9','ammo38','shell','arrow','molotov','lighter','flashlight','rope','nails','tape','whetstone','superglue','gunoil','repairkit','bracer','motoarm','motoleg','hardhat','motohelmet','jacket','filter']},
 mall:{nice:'蘿絲把折疊桌上的紙箱收了起來。「有人跟我說過你們。」她沒有看你們，「這裡有小孩。請你們走。」',rf:'蘿絲搖頭。「我們這裡有小孩。那種東西，別拿進來。」',n:'美食街・蘿絲',d:'蘿絲把能賣的東西擺在一張折疊桌上，每一樣都用奇異筆寫了價錢。「現金就好。這些錢是要拿去跟外面的人換藥的。」',n0:6,n1:8,
  pool:['water','cola','coffee','bar','noodle','cookie','nuts','bandage','sbandage','iodine','painkiller','filter','battery','flashlight','lighter','tape','rope']},
 raider:{guns:1,rf:'德克笑了一聲，把東西推回來。「你想害死我？那些黑衣服的會順著編號找上門。這我不收。」',n:'劫匪・德克',d:'德克把搶來的東西攤在桌上，旁邊站著兩個拿槍的人。「看上什麼就付錢。價錢我說了算。」',n0:5,n1:7,
  pool:['ammo9','ammo38','shell','molotov','whiskey','cigarette','med','antibiotic','sedative','painkiller','filter','bracer','jacket','motohelmet','fuel']},
 black:{guns:1,hot:1,mk:1.6,box:1,n:'黑市商人',d:'他把幾個軍用彈藥箱拼成一張桌子，東西一樣一樣擺上來，每一樣都比外面貴。「只收現金。你們拿來的東西，我也收——什麼都收。」',n0:6,n1:8,
  pool:['ammo9','ammo762','ammo308','shell','surgkit','antibiotic','filter','riotvest','adrenaline','gasmask','suture','med']}
};
/* v0.26.0 賣武器：[一般商人收購價, 黑市商人收購價]；燙手貨（滅菌部隊身上搜到的槍）一般商人不收。沒列的近戰、遠程武器照 [2,3] */
const WSELL={beretta:[8,10],model10:[6,10],model500:[10,14],r870:[12,15],sbshot:[10,15],model70:[12,18],mp5:[12,25],fal:[14,35],r700:[14,30],
 armyknife:[4,4],knuckles:[3,4],compbow:[6,8],crossbow:[8,10],handxbow:[5,6],flamer:[0,0]};
const HOTITEM=k=>k==='acruuni';
/* v0.40.0 收購價降到售價的五分之一；一般商人只收自己也在賣的那類東西，黑市什麼都收（主人 2026-11-20：錢不能太好賺） */
const sellPrice=k=>PRICE[k]?Math.max(1,Math.floor(PRICE[k]/5)):0;
const CRAFT_SLOTS=3;/* v0.31.0 合成三格；每個配方（材料＋工具）最多三樣（主人 2026-11-18 01:42） */
const START_KNOWN=['bandage'];
