/* ============ 能力 ============ */
const STN={STR:'力量',AGI:'敏捷',CON:'體質',PER:'感知',INT:'智力',CHA:'統帥'};
const STS={STR:'力',AGI:'敏',CON:'體',PER:'感',INT:'智',CHA:'統'};
const STD={STR:'看武器（鈍器、斧頭等）的命中與傷害；近戰被打中時格擋（每 3 點減傷 1）；重武器與後座力的門檻；撬開東西；每點背包 +1 格',AGI:'看武器（刀、匕首等）的命中與傷害；防禦（10＋敏捷÷2）、先攻、潛行、逃跑',CON:'每點生命 +3（基礎 10）；憋氣、忍痛、抵抗毒素',PER:'弓、弩、彈弓與槍的命中；察覺、搜索',INT:'醫療、機關、看懂文件；噴火器的命中與傷害',CHA:'跟人交涉、說服、周旋；驚嚇檢定；隊上統帥最高的人讓全隊壓力累積變慢（每點 4%，單人加倍）；重傷的人類敵人更容易逃走'};
/* ============ 傷害類型 ============ */
const DT={blunt:'鈍擊',slash:'斬擊',pierce:'穿刺',ballistic:'槍擊',fire:'火焰',shock:'電擊'};
/* ============ 武器 ============
 hands 1/2（2＝只能雙手拿，v0.32.0 拿掉單手拿）；dt 傷害類型（一把武器只有一種）；st 命中能力（一項）；hit 命中修正；dd 傷害骰 [顆數,面數]；
 ds 傷害再加 該能力÷2（槍沒有）；等級命中每 2 級 +1、傷害不隨等級；dur 耐久；kind melee/ranged/gun/spray；sig 角色專武；pole/blade 修理用分類；src found/craft */
const WEAP={
 fist:{n:'拳頭',hands:1,dt:['blunt'],st:['STR'],hit:0,dd:[1,2],ds:'STR',kind:'melee',sk:['shove'],d:'空手。'},
 knuckles:{n:'冠軍指虎',hands:1,dt:['blunt'],st:['STR'],hit:1,dd:[1,6],ds:'STR',dur:50,sig:1,kind:'melee',sk:['m_flurry','m_break'],d:'麥琪在地下擂台贏來的黃銅指虎。只有麥琪能用，壞了就修不回來，也不會再有第二副。'},
 darcase:{n:'古怪的手提箱',hands:2,dt:['blunt'],st:['PER'],hit:0,dd:[1,8],ds:'PER',dur:50,sig:1,kind:'melee',sk:['dclaw','dbite'],d:'妲爾的手提箱。明明看起來像一般的手提箱，卻散發著不祥的氣息，偶爾還會莫名地抽動。'},
 armyknife:{n:'野戰軍刀',hands:1,dt:['slash'],st:['AGI'],hit:1,dd:[1,8],ds:'AGI',dur:80,sig:1,blade:1,kind:'melee',sk:['throat','double'],d:'奈勒爾的隨身軍刀。'},
 knife:{n:'折疊小刀',hands:1,dt:['slash'],st:['AGI'],hit:1,dd:[1,4],ds:'AGI',dur:15,blade:1,kind:'melee',sk:['throat'],d:'刀刃短，靠速度找縫隙。也是合成工具。'},
 screwdriver:{n:'螺絲起子',hands:1,dt:['pierce'],st:['AGI'],hit:0,dd:[1,4],ds:'AGI',dur:12,kind:'melee',sk:['stab'],d:'一字起子。也能拆東西。'},
 scissors:{n:'剪刀',hands:1,dt:['slash'],st:['AGI'],hit:0,dd:[1,3],ds:'AGI',dur:8,blade:1,kind:'melee',sk:['stab'],d:'辦公用剪刀，當武器很勉強。'},
 icepick:{n:'冰鑿',hands:1,dt:['pierce'],st:['AGI'],hit:0,dd:[1,6],ds:'AGI',dur:20,kind:'melee',sk:['pierce'],d:'吧台用來鑿冰的細長鐵錐。'},
 kitchenknife:{n:'菜刀',hands:1,dt:['slash'],st:['AGI'],hit:0,dd:[1,8],ds:'STR',dur:14,blade:1,kind:'melee',sk:['chop'],d:'廚房的菜刀，刀背很厚。'},
 baton:{n:'警棍',hands:1,dt:['blunt'],st:['AGI'],hit:1,dd:[1,4],ds:'STR',dur:30,kind:'melee',sk:['knock'],d:'保全的伸縮警棍。'},
 hammer:{n:'鐵鎚',hands:1,dt:['blunt'],st:['STR'],hit:0,dd:[1,4],ds:'STR',dur:28,kind:'melee',sk:['crush'],d:'羊角鎚。也是釘東西的工具。'},
 sockmace:{n:'襪子錘',hands:1,dt:['blunt'],st:['STR'],hit:0,dd:[1,3],ds:'STR',dur:6,pole:1,kind:'melee',sk:['swing'],d:'襪子裡塞滿硬幣，甩起來很沉。不太耐用。'},
 pipeclub:{n:'水管棍',hands:1,dt:['blunt'],st:['STR'],hit:0,dd:[1,4],ds:'STR',dur:20,pole:1,kind:'melee',sk:['swing'],d:'鐵管纏上膠帶當握把。'},
 shiv:{n:'玻璃匕首',hands:1,dt:['slash'],st:['AGI'],hit:1,dd:[1,6],ds:'AGI',dur:4,blade:1,kind:'melee',sk:['frenzy'],d:'碎玻璃纏上布。很利，但幾下就碎。'},
 cutter:{n:'裁刀片砍刀',hands:1,dt:['slash'],st:['AGI'],hit:0,dd:[1,8],ds:'STR',dur:16,blade:1,kind:'melee',sk:['chop','throat'],d:'裁紙機的長刀片，握把用布和膠帶纏起來。'},
 stake:{n:'削尖桌腳',hands:1,dt:['pierce'],st:['AGI'],hit:0,dd:[1,4],ds:'AGI',dur:10,pole:1,kind:'melee',sk:['stab'],d:'用小刀把桌腳削出尖端。'},
 mopspear:{n:'拖把長矛',hands:2,dt:['pierce'],st:['AGI'],hit:0,dd:[1,8],ds:'STR',dur:12,pole:1,kind:'melee',sk:['keep','pierce'],d:'雙手。小刀綁在拖把柄前端，能把敵人擋在外面。'},
 pipespear:{n:'鐵管長矛',hands:2,dt:['pierce'],st:['AGI'],hit:0,dd:[1,10],ds:'STR',dur:18,pole:1,kind:'melee',sk:['keep','pierce'],d:'雙手。菜刀綁在鐵管上，比拖把結實。'},
 firehook:{n:'消防鉤',hands:2,dt:['pierce'],st:['AGI'],hit:-1,dd:[1,8],ds:'STR',dur:30,pole:1,kind:'melee',sk:['keep','hook'],d:'雙手。消防栓箱裡的長柄鉤，能把東西拖倒。'},
 bat:{n:'金屬球棒',hands:2,dt:['blunt'],st:['STR'],hit:0,dd:[1,6],ds:'STR',dur:25,kind:'melee',sk:['swing','sweep'],d:'鋁合金球棒。'},
 nailbat:{n:'釘刺球棒',hands:2,dt:['blunt'],st:['STR'],hit:0,dd:[1,8],ds:'STR',dur:20,kind:'melee',sk:['swing','sweep'],d:'釘子從棒頭穿出來，打下去連皮帶肉扯開。'},
 nailboard:{n:'釘刺木板',hands:2,dt:['blunt'],st:['STR'],hit:-1,dd:[1,6],ds:'STR',dur:12,pole:1,kind:'melee',sk:['swing','sweep'],d:'木板釘滿釘子。'},
 crowbar:{n:'鐵撬',hands:2,dt:['blunt'],st:['STR'],hit:0,dd:[1,6],ds:'STR',dur:30,kind:'melee',sk:['pry','down','sweep'],d:'沉重耐用，能撬開卡住的門。'},
 fireaxe:{n:'消防斧',hands:2,dt:['slash'],st:['STR'],hit:-2,dd:[2,6],ds:'STR',dur:25,blade:1,kind:'melee',sk:['cleave','sweep'],d:'很重，一下就能劈開骨頭。'},
 sledge:{n:'大鐵鎚',hands:2,dt:['blunt'],st:['STR'],hit:-3,dd:[2,8],ds:'STR',dur:30,kind:'melee',sk:['crush','sweep'],d:'雙手。拆牆用的大鎚。'},
 slingshot:{n:'衣架彈弓',hands:2,dt:['blunt'],st:['PER'],hit:0,dd:[1,4],ds:'PER',kind:'ranged',ammo:'shot',sk:['double2'],d:'衣架彎成 Y 字，綁上止血帶。打鋼珠或螺帽，完全安靜。'},
 pvcbow:{n:'PVC 弓',hands:2,dt:['pierce'],st:['PER'],hit:0,dd:[1,8],ds:'STR',kind:'ranged',ammo:'arrow',sk:['aimed','double2'],d:'用水管烤彎做成的弓。完全安靜。箭射出去就收不回來了。'},
 compbow:{n:'複合弓',hands:2,dt:['pierce'],st:['PER'],hit:1,dd:[2,6],ds:'STR',heavy:2,kind:'ranged',ammo:'arrow',sk:['aimed','double2'],d:'運動用品店的複合弓。力量 2 以下命中 −2。'},
 handxbow:{n:'手弩',hands:1,dt:['pierce'],st:['PER'],hit:1,dd:[1,8],ds:'PER',cock:1,kind:'ranged',ammo:'bolt',sk:['aimed'],d:'單手。射完要花一回合上弦。'},
 crossbow:{n:'十字弓',hands:2,dt:['pierce'],st:['PER'],hit:2,dd:[2,10],ds:'PER',cock:1,kind:'ranged',ammo:'bolt',sk:['aimed','pierce'],d:'雙手。一發很重，射完要花一回合上弦。'},
 flamer:{n:'自製噴火器',hands:2,dt:['fire'],st:['INT'],hit:2,dd:[1,6],ds:'INT',dur:3,kind:'spray',sk:[],d:'髮膠噴罐加打火機。噴向所有敵人，罐子只夠噴 3 次。'},
 beretta:{n:'貝瑞塔 92F',hands:1,dt:['ballistic'],st:['PER'],hit:0,dd:[2,6],kind:'gun',ammo:'ammo9',mag:15,noise:2,snd:'beretta',rl:'berettaReload',cs:1,sk:['burst','precise'],d:'9×19mm 半自動手槍，彈匣 15 發。'},
 model10:{n:'S&W Model 10',hands:1,dt:['ballistic'],st:['PER'],hit:0,dd:[2,6],kind:'gun',ammo:'ammo38',mag:6,noise:2,nojam:1,snd:'revolver',rl:'revshell',rlEach:1,bo:'revopen',ej:'reveject',bc:'revclose',sk:['precise','fan'],d:'.38 特殊彈左輪，彈巢 6 發。不會卡彈，只會啞彈。'},
 mp5:{n:'HK MP5',hands:2,dt:['ballistic'],st:['PER'],hit:0,dd:[2,6],kind:'gun',ammo:'ammo9',mag:30,noise:3,snd:'mp5',rl:'mp5Reload',uj:'mp5Reload',cs:1,sk:['auto5','precise'],d:'衝鋒槍，與貝瑞塔共用 9mm 彈藥。'},
 model500:{n:'S&W Model 500',hands:1,dt:['ballistic'],st:['PER'],hit:-2,dd:[4,10],heavy:2,kind:'gun',ammo:'ammo500',mag:5,noise:4,nojam:1,snd:'m500',rl:'revshell',rlEach:1,bo:'revopen',ej:'reveject',bc:'revclose',sk:['precise','pierce'],d:'.500 大口徑左輪。力量 2 以下命中再 −2。'},
 r870:{n:'雷明頓 870',hands:2,dt:['ballistic'],st:['PER'],heavy:1,hit:2,dd:[2,12],kind:'gun',ammo:'shell',mag:8,load:2,noise:4,snd:'shotgun',rl:'sgshell',rlEach:1,uj:'sgpump',cy:'sgpump',cyt:500,sk:['scatter'],d:'泵動霰彈槍。一次只裝 2 發。'},
 sbshot:{n:'單管霰彈槍',hands:2,dt:['ballistic'],st:['PER'],heavy:1,hit:2,dd:[2,12],kind:'gun',ammo:'shell',mag:1,load:1,noise:4,snd:'shotgun',rl:'sgshellbr',rlEach:1,bo:'sgopen',bc:'sgclose',uj:'sgopen',sk:['scatter'],d:'劫匪手上那種單管霰彈槍。開一槍就要重裝一發。'},
 fal:{n:'FN FAL',hands:2,dt:['ballistic'],st:['PER'],heavy:1,hit:-1,dd:[2,12],ap:1,kind:'gun',ammo:'ammo762',mag:20,noise:4,snd:'fal',rl:'falReload',uj:'falReload',cs:1,sk:['burst3','precise'],d:'戰鬥步槍。穿甲：不吃槍擊抗性。'},
 model70:{n:'溫徹斯特 Model 70',hands:2,dt:['ballistic'],st:['PER'],hit:-2,dd:[6,10],ap:1,kind:'gun',ammo:'ammo308',mag:5,load:1,noise:4,snd:'rifle',rl:'bolt',uj:'bolt',cy:'bolt',sk:['aim'],d:'栓動步槍。穿甲；一次只裝 1 發。'},
 r700:{n:'雷明頓 700',hands:2,dt:['ballistic'],st:['PER'],hit:-1,dd:[6,10],ap:1,kind:'gun',ammo:'ammo308',mag:5,load:1,noise:4,snd:'rifle',rl:'bolt',uj:'bolt',cy:'bolt',sk:['aim'],d:'裝著瞄準鏡的栓動步槍。穿甲；一次只裝 1 發。'}
};
const KINDN={melee:'近戰',ranged:'遠程',gun:'槍械',spray:'噴射'};
/* ============ 技能 ============
 沒寫 per 的不限次數（靠命中、耐久、破綻等代價平衡）；per:'fight' 每場戰鬥一次（讓敵人暈眩、倒地這類控制） */
const SKILL={
 shove:{n:'推開',hit:2,d:'命中 +2，不造成傷害；對方下一次攻擊 −4（1 回合）。'},
 // v0.73.0 麥琪專武技能：rhy＝消耗的格鬥節奏層數（不夠就不能用）；rhyMiss＝完全落空時額外失去的層數；weak＝命中後敵人下一次攻擊的命中減值
 m_flurry:{n:'趁勝追擊',s:'限指虎。耗 2 層，連打 4 下，各下命中 −2',shots:4,hit:-2,rhy:2,rhyMiss:1,d:'限冠軍指虎。消耗 2 層格鬥節奏，對同一個敵人連打四下，各命中 −2；每下各耗 1 點耐久。四下都落空時，再失去 1 層節奏。這一招不會增加節奏。'},
 m_break:{n:'破勢重擊',s:'限指虎。耗 1 層；命中 +1、傷害 −2，敵人下次命中 −4',hit:1,dmg:-2,rhy:1,rhyMiss:1,weak:4,d:'限冠軍指虎。消耗 1 層格鬥節奏：命中 +1、傷害 −2；命中時敵人下一次攻擊命中 −4，不會讓牠暈眩或倒地。落空時再失去 1 層節奏。這一招不會增加節奏。'},
 combo:{n:'連打',shots:2,hit:-2,d:'對同一個敵人攻擊兩次，各命中 −2。'},
 double:{n:'二連擊',shots:2,hit:-2,d:'對同一個敵人攻擊兩次，各命中 −2。'},
 throat:{n:'割喉',hit:-2,d:'命中 −2；命中時重度流血（每回合 −2）。'},
 stab:{n:'刺眼',hit:-3,dmg:3,d:'命中 −3；傷害 +3。'},
 pierce:{n:'貫穿',hit:-1,d:'命中 −1；無視抗性。槍和弩可以再打穿後面一個敵人。'},
 chop:{n:'劈砍',hit:-1,d:'命中 −1；命中必定流血。'},
 frenzy:{n:'亂刺',shots:2,hit:-1,dur:1,d:'對同一個敵人攻擊兩次，各命中 −1；每下多耗 1 耐久。'},
 // v0.33.0 訪客妲爾的手提箱：uses＝每場可用次數（沒寫就是一次）；dd、dt 是這個技能自己的傷害骰與傷害類型
 dclaw:{n:'箱中靈・利爪',per:'fight',uses:2,dd:[1,10],dt:['slash'],dar:1,d:'打開手提箱，伸出一隻黑色的巨爪：單體斬擊 1d10＋感知÷2。每場兩次。'},
 dbite:{n:'箱中靈・撕咬',s:'穿刺 1d10＋感知÷2；打倒敵人回復護盾。每場一次',per:'fight',uses:1,dd:[1,10],dt:['pierce'],dar:1,d:'打開手提箱，露出一排鋒利的牙齒：單體穿刺 1d10＋感知÷2；這一擊打倒敵人時，箱中靈的護盾回復一半（已經被打破的話，重新給感知×1）。每場一次。'},
 knock:{n:'敲頭',hit:-2,per:'fight',d:'控制。命中 −2；命中時對方暈眩，跳過下次行動。每場戰鬥一次。'},
 down:{n:'擊倒',s:'控制。命中 −1，打倒對方跳過下次行動。每場一次',hit:-1,per:'fight',d:'控制。命中 −1；命中時把對方打倒，跳過下次行動；對大體型的敵人無效。每場戰鬥一次。'},
 pry:{n:'撬擊',hit:4,dmg:-1,dur:1,d:'找縫隙撬下去：命中 +4、傷害 −1、多耗 1 耐久。'},
 cleave:{n:'重劈',hit:-2,dmg:4,open:2,d:'命中 −2、傷害 +4；露出破綻，防禦 −2 到你下次行動。'},
 swing:{n:'全力揮擊',dmg:3,open:2,d:'傷害 +3；露出破綻，防禦 −2 到你下次行動。'},
 crush:{n:'粉碎',hit:-2,dur:1,d:'命中 −2，多耗 1 耐久；命中時對方防禦 −3，維持 1 回合。'},
 sweep:{n:'橫掃',hit:-2,all:1,d:'對所有敵人各判定一次，命中 −2；每打到一個敵人耗 2 耐久。'},
 keep:{n:'保持距離',d:'命中時，對方下一次攻擊 −3（1 回合）。'},
 hook:{n:'勾倒',s:'控制。命中 −1，勾倒對方跳過下次行動。每場一次',hit:-1,per:'fight',d:'控制。命中 −1；命中時把對方勾倒，跳過下次行動；對大體型的敵人無效。每場戰鬥一次。'},
 aimed:{n:'瞄準射擊',hit:3,dmg:1,d:'命中 +3、傷害 +1。'},
 precise:{n:'精準射擊',hit:3,dmg:1,d:'命中 +3、傷害 +1。'},
 double2:{n:'二連射',shots:2,hit:-2,d:'對同一個敵人射兩次，各命中 −2。'},
 burst:{n:'連射',shots:2,hit:-3,noise:2,d:'對同一個敵人開兩槍，各命中 −3；警戒再 +2。'},
 fan:{n:'扇擊',shots:3,hit:-4,d:'對同一個敵人開三槍，各命中 −4。'},
 auto5:{n:'五連發',shots:5,hit:-3,noise:2,d:'對同一個敵人開五槍，各命中 −3。'},
 burst3:{n:'三連發',shots:3,hit:-2,noise:1,d:'對同一個敵人開三槍，各命中 −2。'},
 scatter:{n:'散射',d:'目標全額，另一個敵人受一半傷害。'},
 aim:{n:'瞄準',prep:1,d:'花這一回合瞄準；下一槍命中 +5。'}
};
/* ============ 敵人 ============ */
// fac：陣營（inf 感染者、hum 人類、acru 滅菌部隊）。立繪與名稱照原專案設定；招式是為文字戰鬥重新設計的
const FOES={
 infected:{n:'感染者',fac:'inf',hp:10,def:10,hit:4,dmg:5,xp:3,rd:{blunt:1.5,slash:1,pierce:.5,ballistic:1,fire:1.5},san:1,tdc:11,ter:1,init:2,weak:['fire'],res:[],inf:[3,3],hear:1,d:'感染初期、還沒有太多變異的感染者。身體還活著，但已經不能算是人了。聽到槍聲會撲向開槍的人；不會逃跑，也不會防禦。'},
 incubator:{n:'孵化者',fac:'inf',hp:12,def:9,hit:3,dmg:2,xp:4,rd:{blunt:.5,slash:1,pierce:1.5,ballistic:1,fire:1.5},san:1,tdc:12,ter:2,init:0,weak:['fire','pierce'],res:['blunt'],inf:[3,6],splash:4,d:'全身長滿囊泡。牠不急著撲上來，而是把囊泡扯下來丟向你；被沾到的地方會一直發癢、發燙。近身打死會噴濺。'},
 devourer:{n:'巨噬者',fac:'inf',hp:22,def:11,hit:4,dmg:4,xp:8,rd:{blunt:1,slash:.5,pierce:1,ballistic:1,fire:1.5},san:2,tdc:13,ter:2,init:0,weak:['fire'],res:[],inf:[2,5],shell:2,big:1,d:'血肉一層層堆上去的龐大感染者。身上有兩層硬化組織：打在上面的傷害最多只剩一半，每打中一下少一層；火焰不受硬化影響，還會燒掉一層。'},
 predator:{n:'獵食者',fac:'inf',hp:14,def:13,hit:5,dmg:3,xp:6,rd:{blunt:1,slash:.5,pierce:1.5,ballistic:1,fire:1.5},san:1,tdc:13,ter:1.6,init:5,weak:[],res:[],inf:[2,4],hear:1,hide:1,lurk:1,duo:1,d:'四肢著地、高度變異的感染者。一開始躲在暗處，沒被找到之前打不到；第一次出手只撲一下，之後每一回合都會連續動兩次。飛撲之後會露出破綻。'},
 harvester:{n:'收割者',fac:'inf',hp:24,def:12,hit:6,dmg:5,xp:10,rd:{blunt:.5,slash:1.5,pierce:1,ballistic:1,fire:1.5},san:2,tdc:14,ter:2.14,init:3,weak:[],res:[],inf:[2,3],hear:1,reap:1,d:'手臂和指骨異常拉長、末端硬化成鉤狀的感染者。抓中多半會見血；只要有人在流血、著火、骨折、失去平衡或被抓住，牠同一回合就會再動一次。對流血的人會高舉手臂準備劈下，止血就能讓牠落空。'},
 cutter:{n:'割喉者',fac:'hum',hp:11,def:12,hit:5,dmg:4,xp:4,rd:{blunt:1.5,slash:.5,pierce:1,ballistic:1,fire:1},san:0,tdc:0,ter:0,init:4,weak:[],res:[],inf:[0,0],human:1,loot:{gear:'armyknife'},d:'拿獵刀的劫匪。動作快，專挑流血的人下手。重傷時可能逃跑；打倒之後可以搜他身上的刀。'},
 // v0.25.0 三陣營第一批（主人 2026-11-16）：生命用回復後比例換算的基礎值，多人照 foeHp 的比例加
 quickdraw:{n:'快槍手',fac:'hum',hp:10,def:13,hit:6,dmg:5,xp:6,rd:{blunt:1,slash:1.5,pierce:.5,ballistic:1,fire:1},san:0,tdc:0,ter:0,init:5,weak:[],res:[],inf:[0,0],human:1,shooter:1,mag:6,rl:'revshell',bo:'revopen',ej:'reveject',bc:'revclose',loot:{gear:'model10',items:{ammo38:[0,3]}},d:'拿 Model 10 左輪的劫匪，出手比誰都快。平常直接開槍；停下來把準星壓穩、或是拇指扣住擊鎚的時候，下一次就是重的。六發打完要花一次行動裝填。貼身打中他能打斷準備。'},
 arsonist:{n:'縱火客',fac:'hum',hp:11,def:11,hit:4,dmg:3,xp:5,rd:{blunt:1,slash:1,pierce:1.5,ballistic:1,fire:.5},san:0,tdc:0,ter:0,init:2,weak:[],res:[],inf:[0,0],human:1,loot:{items:{molotov:[1,2]}},d:'提著一袋燃燒瓶的劫匪，外衣耐燒。先點燃瓶口，下一次才丟；丟出去的瓶子最多燒到兩個人，被燒到要花一次行動拍熄。點著的時候貼身打中他，那瓶就廢了。'},
 oldhunter:{n:'老獵人',fac:'hum',hp:11,def:12,hit:6,dmg:6,xp:7,rd:{blunt:1.5,slash:1,pierce:.5,ballistic:1,fire:1},san:0,tdc:0,ter:0,init:2,weak:[],res:[],inf:[0,0],human:1,shooter:1,mag:1,rl:'bolt',hcov:1,loot:{gear:'model70',items:{ammo308:[0,2]}},d:'拿獵槍的老手，一直躲在掩體後面：遠程打他比較難打中，近身就沒有這個好處。瞄準、開槍、裝填，一發一發來；開過槍之後會露出來，直到裝好下一發。'},
 collector:{n:'索命客',fac:'hum',hp:13,def:10,hit:4,dmg:5,xp:5,rd:{blunt:.5,slash:1,pierce:1.5,ballistic:1,fire:1},san:0,tdc:0,ter:0,init:1,weak:[],res:[],inf:[0,0],human:1,shooter:1,loot:{gear:'sbshot',items:{shell:[1,3]}},d:'扛著單管霰彈槍的劫匪。先舉槍瞄準，下一次才開火，開一槍就要重裝一次。貼上去打他能打斷瞄準。'},
 // 滅菌部隊（v0.12.0，主人 2026-11-13 定的數值）：shooter 共用同時開火上限；mag 彈匣；loot 打倒後的裝備（v0.25.1 主人取消戰鬥零掉落，照 PROPOSAL_MAP 第十一節）
 acru_trooper:{n:'隊員',fac:'acru',hp:14,def:12,hit:6,dmg:4,xp:6,rd:{blunt:1.5,slash:1,pierce:1,ballistic:.5,fire:1},san:0,tdc:0,ter:0,init:3,weak:[],res:[],inf:[0,0],human:1,shooter:1,mag:30,rl:'mp5Reload',loot:{gear:'mp5',items:{ammo9:[4,8]}},d:'A.C.R.U. 的一般隊員，HK MP5A5。不說話、不談條件，兩三人一組同步行動。防彈背心擋得住大部分子彈（槍擊只有一半效果），但被重物砸中容易失去平衡。30 發打完才換彈匣。'},
 acru_captain:{n:'隊長',fac:'acru',hp:28,def:13,hit:7,dmg:6,xp:14,rd:{blunt:1,slash:1.5,pierce:1,ballistic:.5,fire:1},san:0,tdc:0,ter:0,init:4,weak:[],res:[],inf:[0,0],human:1,shooter:1,lead:1,boss:1,mag:20,rl:'falReload',loot:{gear:'fal',items:{ammo762:6}},d:'戴紅色貝雷帽的帶隊者，FN FAL。在場時其他隊員命中 +1；會下令集火、一槍精準射擊就能要人命。20 發打完才換彈匣。'},
 acru_flamer:{n:'噴火兵',fac:'acru',hp:18,def:11,hit:4,dmg:5,xp:9,rd:{blunt:1,slash:1,pierce:1.5,ballistic:.5,fire:.5},san:0,tdc:0,ter:0,init:0,weak:[],res:[],inf:[0,0],human:1,shooter:1,flame:1,loot:{items:{gasmask:1,filter:1}},d:'背著三瓶式噴火器的隊員，沒有副武器。先推進，才噴得到人；噴火打全體、掩蔽擋不住，連噴兩次要加壓一回合。被槍打死時燃料罐會爆炸，炸傷他的同伴。'},
 acru_sniper:{n:'狙擊手',fac:'acru',hp:12,def:12,hit:9,dmg:22,xp:10,rd:{blunt:1,slash:1.5,pierce:1,ballistic:.5,fire:1},san:0,tdc:0,ter:0,init:2,weak:[],res:[],inf:[0,0],human:1,shooter:1,hide:1,mag:5,rl:'bolt',loot:{gear:'r700',items:{ammo308:3}},d:'雷明頓 700。躲在遠處，沒被找到之前打不到他。先用紅點鎖定狀態最差的人，下一次才開槍；穿甲，要靠掩體避開。'}
};
const FAC_N={inf:'感染者',hum:'人類',acru:'A.C.R.U.'};
// 劇情裡寫的描述名只用來判斷類型；畫面上一律顯示類型名稱
const FOE_BY_NAME=[[/索命客|霰彈槍/,'collector'],[/快槍手|左輪/,'quickdraw'],[/縱火|燃燒瓶/,'arsonist'],[/老獵人|獵槍/,'oldhunter'],[/獵食者/,'predator'],[/收割者/,'harvester'],[/割喉者|獵刀|劫匪|掠奪者/,'cutter'],[/冷凍庫|沙發|廚師|網裡|帳篷裡|水裡|培養槽/,'incubator'],[/滅菌隊長|紅色貝雷/,'acru_captain'],[/噴火|燃料罐/,'acru_flamer'],[/狙擊/,'acru_sniper'],[/A\.C\.R\.U|滅菌部隊|滅菌隊員/,'acru_trooper'],[/警衛|防爆|防護衣|大個子/,'devourer']];
const LV_POOL={A:['infected'],B:['infected'],C:['infected'],D:['infected'],E:['infected','devourer'],F:['incubator','infected'],G:['incubator','infected'],I:['devourer','infected'],R:['infected'],H:['infected','incubator'],P:['infected'],J:['infected'],K:['infected','cutter'],M:['infected','cutter','collector'],Q:['devourer','infected'],U:['incubator','infected'],V:['infected','devourer','collector']};
/* ============ 對策 ============ */
const TACT={
 trip:{n:'把牠絆倒',d:'用推車或椅子絆倒牠：跳過下次行動，倒地時下一擊必中。',st:'AGI',dc:12,foes:['infected'],lv:['A','B','E','I'],one:1},
 door:{n:'用門夾住手臂',d:'把牠的手臂夾在門縫裡：跳過下次行動。',st:'STR',dc:13,foes:['infected','incubator'],lv:['A','B','E'],one:1},
 corner:{n:'站到牆角讓牠撲空',d:'讓牠撞上牆：受 3 傷害並跳過下次行動。',st:'PER',dc:12,foes:['infected'],one:1},
 distance:{n:'退開，讓牠在遠處爆開',d:'和孵化者拉開距離：牠死時的噴濺不會感染任何人，牠丟出的囊泡命中 −3。',st:'INT',dc:12,foes:['incubator'],one:1},
 seam:{n:'敲碎硬化組織的接縫',d:'找到兩層硬化組織之間的縫：巨噬者的硬化層 −2。',st:'PER',dc:14,foes:['devourer'],one:1},
 extmask:{n:'把乾粉噴進牠的嘴',d:'巨噬者眼睛睜不開：下一次攻擊命中 −4。需要滅火器。',st:'PER',dc:10,foes:['devourer'],item:'extinguisher',one:1},
 cart:{n:'推倒餐車擋路',d:'所有敵人下一次攻擊 −5（1 回合）。',st:'STR',dc:12,lv:['B']},
 gas:{n:'點燃外洩的瓦斯',d:'所有敵人受 8 火焰傷害；失敗自己也會被燒到。需要打火機。',st:'INT',dc:13,lv:['F'],item:'lighter',flagNot:'gasoff'},
 feed:{n:'丟食物引開',d:'把吃的丟出去：飢餓的感染者一定會分心，牠的下一次攻擊 −5。需要食物。',st:'INT',dc:10,aff:'hungry',itemAny:['bar','cookie','noodle','chips','nuts']},
 shock:{n:'拉電閘電擊積水',d:'所有敵人受 6 電擊傷害，並跳過下次行動。需要先恢復電力。',st:'INT',dc:12,lv:['G'],flag:'power'}
};
/* ============ 第一層：通用天賦（自訂角色選一個：能力 +1＋被動） ============ */
const TALENT={
 boxer:{n:'拳擊底子',st:{STR:1},d:'空手傷害 +2；雙手皆空時防禦 +1；抵抗抓住與失衡檢定 +2。'},
 heavy:{n:'蠻力',st:{STR:1},d:'非專武的近戰鈍器或雙手近戰武器傷害 +1；近戰攻擊有三成五機率不消耗基礎耐久。'},
 bastion:{n:'鐵肩',st:{STR:1},d:'近戰有效格擋時額外減傷 1；穿戴護具被打中時，有三成五機率不扣護具耐久。'},
 blade:{n:'刀工',st:{AGI:1},d:'刀類武器傷害 +1；左手單手攻擊沒有命中懲罰。'},
 legs:{n:'腳程快',st:{AGI:1},d:'敏捷逃跑檢定 +4；探索意外與戰鬥危險檢定的敏捷閃避豁免 +2。'},
 reflex:{n:'身手俐落',st:{AGI:1},d:'先攻 +3；每場戰鬥敵人對你的第一次近戰命中判定時，你的防禦 +2。'},
 tough:{n:'底子好',st:{CON:1},d:'生命 +4；已穩定的部位傷勢在休息時恢復速度 +50%。'},
 immune:{n:'抗體',st:{CON:1},d:'感染累積 −30%。代價：壓力累積快 10%。'},
 hardy:{n:'耐受體質',st:{CON:1},d:'所有體質抵抗檢定 +2；自身承受流血時持續回合少 1 回合。'},
 gunner:{n:'槍械訓練',st:{PER:1},d:'槍械命中 +1；卡彈機率減半。'},
 archer:{n:'弓弩好手',st:{PER:1},d:'弓與弩命中 +2、傷害 +1。'},
 nightowl:{n:'夜貓子',st:{PER:1},d:'黑暗中感知不受罰；每次增加警戒時少 1。'},
 keen:{n:'觀察入微',st:{PER:1},d:'主動感知檢定 +2；被動察覺周圍徵兆的能力大幅提升。'},
 scav:{n:'拾荒者',st:{PER:1},d:'背包 +2 格；找到東西時，有三成五機率多撿到一份常見材料。'},
 firstaid:{n:'急救訓練',st:{INT:1},d:'醫療用品回復量 +50%；替隊友使用醫療用品時多回 2 點生命。'},
 medic:{n:'醫學背景',st:{INT:1},d:'縫合包一定成功；手術包與抗生素效果 +50%；用醫療品處理部位傷勢時清除惡化負荷並推進休養。'},
 handy:{n:'巧手',st:{INT:1},d:'修理近戰武器多回 50% 耐久；合成消耗兩件以上基礎材料時，有二成五機率保留一件。'},
 tactician:{n:'臨場機智',st:{INT:1},d:'場地對策檢定 +3，且更容易發現可利用的環境對策；燃燒瓶與自製噴火器直接傷害 +2。'},
 calm:{n:'冷靜',st:{CHA:1},d:'壓力累積再慢 20%；驚嚇檢定 +3。'},
 talker:{n:'好口才',st:{CHA:1},d:'非戰鬥交涉檢定 +2、戰鬥統帥檢定 +1；商店買東西便宜 20%。'},
 anchor:{n:'主心骨',st:{CHA:1},d:'清醒在場時，自己與同場隊友在崩潰邊緣失去回合的機率減半；戰鬥安撫隊友檢定 +3。'}
};
const TRAITS=TALENT;
/* ============ 第一層：通用主動技能（自訂角色選一個） ============
   per：fight 每場戰鬥一次、area 每區域一次、free 不限次數；ctl 是控制技能（只有 1 回合、單一敵人）
   atk：做為攻擊使用（need 限定武器：gun 槍械、bow 弓弩、blade 刀類、blunt 近戰鈍器、melee 近戰） */
const CSKILL={
 steady:{n:'精準點射',per:'fight',atk:1,need:'gun',hit:2,ap:1,d:'限槍械。命中 +2、無視槍擊抗性；命中時壓制目標，下一次攻擊命中 −2。'},
 vital:{n:'瞄準要害',per:'fight',atk:1,need:'bow',hit:-2,dmg:4,d:'限弓弩。命中 −2；命中時傷害 +4，並造成流血。'},
 quick:{n:'連斬',per:'fight',atk:1,need:'blade',shots:2,hit:-1,d:'限刀類。對同一個敵人連續攻擊兩次，各命中 −1。'},
 smash:{n:'破防重擊',s:'限鈍器。傷害 +3，目標防禦 −2、下次命中 −2',per:'fight',atk:1,need:'blunt',dmg:3,d:'限近戰鈍器（不含空手）。傷害 +3；命中時目標防禦 −2、下次攻擊命中 −2，若有硬化層額外敲裂一層。'},
 flank:{n:'伺機背刺',s:'限近戰。命中 +2、傷害 +1；目標失衡時傷害 +4',per:'fight',atk:1,need:'melee',hit:2,dmg:1,d:'限近戰。命中 +2、傷害 +1；若目標正處於倒地、暈眩、降防、目眩、破綻或腿傷狀態，傷害加值改為 +4。'},
 legsweep:{n:'破勢',per:'fight',ctl:1,atk:1,need:'melee',d:'控制。近戰命中時，令單一非大體型敵人倒地並跳過下次行動。'},
 awe:{n:'震懾',s:'統帥 13：令一名敵人跳過下次行動',per:'fight',ctl:1,d:'控制。統帥檢定難度 13：令一名敵人跳過下次行動；對痛覺喪失或嗑藥者無效，但失敗或免疫時仍令其下次攻擊命中 −2。'},
 guardian:{n:'警戒架勢',s:'替隊友接下單體攻擊；對自己用則死守格擋',per:'free',d:'消耗行動。對隊友用：替其接下單體攻擊並獲強化格擋；對自己用：進入死守格擋（減傷 +1、抗控 +2），首次近戰打你的敵人下次命中 −2。'},
 soothe:{n:'穩定心神',s:'每區域一次：讓自己或隊友平靜下來',per:'area',d:'每區域一次（戰內耗行動）：讓自己或一名隊友平靜下來（失控者恢復意識，未失控者大幅降壓並獲本區下一戰驚嚇檢定 +2）。'},
 aid:{n:'緊急處置',per:'fight',d:'替自己或一名隊友止血，生命 +（4＋智力÷2），並穩定一處未包紮的部位開放傷。'},
 grit:{n:'咬牙撐住',s:'不耗回合，只限自己。回復生命並忽略傷勢減值',per:'fight',free:1,d:'不用掉回合，只能對自己用。生命 +（2＋體質÷2，最多 +4），本回合忽略部位傷勢的命中與檢定減值。'},
 evacroute:{n:'撤離路線',s:'統帥代替敏捷：成功時帶全隊撤離。每場一次',per:'fight',d:'擲統帥代替敏捷：成功時帶全隊撤離，也能帶走瀕死隊友。每場一次，失敗仍會用掉行動與次數。'},
 retreat:{n:'緊急撤退',s:'只讓自己撤離，逃跑 +5；被抓住也能強行脫身',per:'fight',d:'只讓自己撤離：敏捷逃跑 +5；即使被抓住也能強行掙脫撤離（此時加值改為 +2），成功時不增加撤離壓力。'},
 brew:{n:'臨場調配',s:'每區域一次：把酒精或燃料做成燃燒瓶或繃帶',per:'area',d:'每區域一次（在背包使用）：把一份外用酒精、威士忌或燃料做成燃燒瓶，或把酒精／威士忌做成兩捲消毒繃帶。'},
 patch:{n:'臨時修補',s:'不耗回合。補一把受損武器耐久 +5，或護具 +3',per:'fight',free:1,d:'戰鬥中不用掉回合。手上一把受損近戰武器耐久 +5；若武器未受損，改補身上一件受損護具耐久 +3。'},
 sense:{n:'凝神察看',s:'每區域一次：探索時降警戒、搶先；戰鬥中找出隱藏敵人',per:'area',free:1,d:'每區域一次。探索時使用：警戒 −1，本區下一場一般遭遇轉為我方先制且隱藏敵人現身；戰鬥中使用（不耗回合）：找出隱藏敵人並使本回合命中 +2。'},
 search:{n:'翻箱倒櫃',s:'每區域一次：翻出 1～2 份額外材料',per:'area',d:'每區域一次（非戰鬥在背包使用，花少許時間）：主動翻找角落，額外搜出 1～2 份材料、繃帶或零錢。'}
};
/* ============ 第二層：劇情角色職業專屬天賦與技能（不開放自訂角色選取） ============ */
const JTAL={
 j_nurse:{n:'急診檢傷',st:{INT:1},d:'醫療用品回復量 +50%、替隊友用藥多回 2 點生命；使用具止血效果的醫療品時，額外降感染 4 並清除該部位惡化負荷。'},
 j_guard:{n:'夜巡老手',st:{PER:1},d:'黑暗中感知不受罰、每次增加警戒少 1；單手鈍器命中 +1，手電筒強光照射額外令目標失衡（防禦 −2）。'},
 j_cook:{n:'庖丁解牛',st:{AGI:1},d:'刀類傷害 +1、左手單手攻擊無命中懲罰；刀類攻擊流血目標時命中 +2；進食時飢餓多回 1 並稍微緩解壓力。'},
 j_veteran:{n:'老兵本色',st:{PER:1},d:'弓與弩命中 +2、傷害 +1，驚嚇檢定 +2；每場戰鬥第一次射出需上弦的弩後，順勢完成快速上弦。'},
 j_chem:{n:'實驗室常識',st:{INT:1},d:'燃燒瓶與自製噴火器直接傷害 +3；毒氣與廢氣抵抗檢定 +3；合成消耗兩件以上基礎材料時，有三成五機率保留一件。'}
};
const JSKILL={
 j_triage:{n:'臨床處置',per:'area',d:'每區域一次（戰內耗行動）：替自己或一名隊友解除失控或大幅降壓，同時止血並穩定一處未包紮的部位開放傷。'},
 j_patrol:{n:'防暴壓制',per:'free',d:'消耗行動。對隊友用：替其接下單體攻擊並獲強化格擋；對自己用：格擋減傷 +1、抗控 +3，第一個近戰攻向你的敵人被封擋，下次命中 −3。'},
 j_cleave:{n:'快刀斬亂',per:'fight',atk:1,need:'blade',shots:2,hit:-1,d:'限刀類。對同一個敵人連續劈砍兩次，各命中 −1；至少命中一刀必定造成流血，且本次最多只扣 1 點武器耐久。'},
 j_hamstring:{n:'斷筋射擊',per:'fight',atk:1,need:'bow',hit:-1,dmg:3,d:'限弓弩。命中 −1；命中時傷害 +3，同時造成流血與腿傷（目標命中 −2，全場腿傷時逃跑 +4）。'},
 j_synth:{n:'化學調配',per:'area',d:'每區域一次（在背包使用）：用酒精／威士忌／燃料做燃燒瓶，或用酒精／威士忌做兩捲消毒繃帶，或用繃帶配優碘／止痛藥做成急救敷料包。'}
};
const talDef=k=>TALENT[k]||JTAL[k];
const cskDef=k=>CSKILL[k]||JSKILL[k];
// 舊存檔：舊背景與舊能力換成新天賦
const OLD_TAL={keen:'keen',firstaid:'firstaid',legs:'legs',nightvision:'nightowl',bigstomach:'tough',handy:'handy',tough:'tough',quiet:'nightowl',packrat:'scav',ambi:'blade',brave:'calm',scavenger:'scav',boxer:'boxer',hunter:'archer',immune:'immune',
 office:'calm',guard:'tough',nurse:'firstaid',cook:'blade',student:'keen',courier:'legs',sales:'talker',veteran:'gunner',doctor:'medic'};
/* ============ 初始物品（10 點，每件 1～3 點，不能帶槍） ============ */
// c 點數、q 一次拿到的數量；同一項最多選 3 次。v0.12.1 起每次只給 1 個（主人 2026-11-13），箭、鋼珠維持一捆
const LOADOUT={
 water:{c:1,q:1},bar:{c:1,q:1},bandage:{c:1,q:1},cloth:{c:1,q:1},tape:{c:1,q:1},lighter:{c:1,q:1},arrow:{c:1,q:6},shot:{c:1,q:10},cigarette:{c:1,q:1},coffee:{c:1,q:1},painkiller:{c:1,q:1},
 'g:knife':{c:2,q:1},'g:screwdriver':{c:2,q:1},'g:baton':{c:2,q:1},'g:pipeclub':{c:2,q:1},'g:slingshot':{c:2,q:1},med:{c:2,q:1},flashlight:{c:2,q:1},sedative:{c:2,q:1},bracer:{c:2,q:1},sbandage:{c:2,q:1},
 'g:pvcbow':{c:3,q:1},'g:hammer':{c:3,q:1},'g:kitchenknife':{c:3,q:1},jacket:{c:3,q:1},
 'g:bat':{c:3,q:1},antibiotic:{c:3,q:1},surgkit:{c:3,q:1}
};
const LOADOUT_PTS=10;
// 建角 12 點、每項 0～5；升級沒有上限：自己配的點數 0～4 每 +1 花 1 點、5～9 花 2 點、10～14 花 3 點，依此類推
const STAT_PTS=8,STAT_MAX=5;
// 升級門檻（累計）：20、50、90、140、200……每級多 10
const XPT=[20,50,90,140,200,270,350,440,540];
/* ============ 第二層：劇情角色（共 7 位現役角色） ============ */
const PRESETS={
 maggie:{n:'麥琪・雷爾戈',role:'律師',img:'s_maggie',lock:75,st:{STR:5,AGI:1,CON:2,PER:0,INT:0,CHA:0},bon:{STR:1},
  core:'格鬥節奏',cored:'戰鬥中連續打中會「找到節奏」，最多三層：找到節奏、掌握節奏、格鬥優勢。近戰或徒手打中並造成傷害 +1 層；近戰完全落空 −1 層；只要實際受傷 −1 層。只在戰鬥中有效，每場新戰鬥從零開始，不會自己衰減。用槍、用道具、格擋、閃避都不會增減。',
  p:'纏鬥',pd:'力量 +1（可超過上限 5）。依格鬥節奏加成近戰與徒手：一層命中 +1、兩層命中 +2、三層命中 +2 且傷害 +1。槍械、遠程、投擲與噴火器不吃加成。受傷會立刻掉兩層，滿節奏也不會讓你免疫任何傷害或異常。',
  act:'counter',actn:'破綻判讀',acts:'耗 1 層，不耗回合：70% 閃開並反擊',actd:'消耗 1 層節奏，不用掉回合：擺出反制架勢，到你下次行動前，第一次被單體近戰普通攻擊時有 70% 閃開並用近戰或空手反擊一次。反擊不增加節奏、不能再反制；槍擊、弓弩、火焰、範圍、蓄力與要靠反應的攻擊無效。沒被攻擊或失敗，節奏不退；失敗而受傷，照樣 −1 層。',cnn:'困獸之鬥',cnnd:'戰鬥中生命降到上限 40% 以下時啟動：多擋 1 點傷害（像護甲，穿透護甲的攻擊擋不掉），而且破綻判讀成功時恢復 2 點生命。啟動時節奏列會出現「困獸之鬥」標籤。',
  wd:'冠軍指虎只有麥琪能用，耐久上限 50，壞了就永久消失，修不回來也買不到；可以用膠帶、強力膠或修理工具組維修。專屬技能「趁勝追擊」「破勢重擊」要花節奏，用的人也要承擔落空與耐久的代價。',
  idesc:'律師證：只有麥琪能用，不會用掉。帶著它，每個區域第一次交涉檢定失敗時可以「據理力爭」，重擲一次。外套：腰間那件，受到的傷害 −1。',
  ex:'交涉與談判',exd:'律師的專長。與人說理、說服、談條件、請求協助這類非戰鬥的人際交涉，魅力檢定 +4，只有麥琪本人擲骰時有效，不保證成功，也不減免價錢或代價。',
  gear:[['knuckles','R']],items:{med:1,lawid:1},wear:['mcoat'],usd:5,
  d:'26 歲的律師，個性直來直往，口頭禪是「我醜話說在前」。私下會在地下格鬥場打擂台，「冠軍指虎」是她在一次擂台賽中贏來的。她受被害人家屬委託，進城處理一宗傷人案，委託人就住在那間旅館等開庭。她沒有理由知道自己正走進疫情中心。'},
 liao:{n:'奈勒爾・克勞德',role:'事件調查員',img:'s_liao',lock:75,st:{STR:1,AGI:1,CON:1,PER:4,INT:1,CHA:0},
  p:'射擊專精',pd:'槍械命中 +2，傷害 +1。',act:'brace',actn:'架槍',actd:'每場一次，不用掉回合：下一槍命中 +2、傷害 +2。',
  gear:[['beretta','R',8],['armyknife','L']],items:{med:1,cigarette:1,lighter:1},
  d:'退伍之後自己接案的調查員，習慣先確認出口、距離和視線，再決定要不要靠近。這一次沒有人委託他。他循著一批互相矛盾的失蹤紀錄，一個人查到這座城市，住進了好幾個失蹤者最後登記入住的那間旅館。那批紀錄裡，有一個名字是他在部隊時的中士。'}
};
/* ============ 劇情角色（5 位職業角色）：能力點、專屬天賦與招牌技能、初始物品固定，另可帶 3 點物品 ============ */
const JOBS={
 nurse:{n:'艾琳・貝內特',role:'急診護理師',st:{STR:0,AGI:1,CON:1,PER:1,INT:3,CHA:2},tal:'j_nurse',sk:'j_triage',gear:[],items:{med:2},d:'市立醫院急診室的護理師。這幾天送進來的病人，一個比一個不對勁。連值三班之後，在醫院附近的旅館開了一間房補眠。'},
 guard:{n:'漢克・霍爾',role:'夜班保全',st:{STR:3,AGI:1,CON:2,PER:1,INT:0,CHA:1},tal:'j_guard',sk:'j_patrol',gear:[['baton','R']],items:{flashlight:1},d:'旅館的夜班保全，習慣一個人巡黑漆漆的走廊。'},
 courier:{n:'外送員',role:'外送員',st:{STR:0,AGI:4,CON:1,PER:2,INT:0,CHA:1},tal:'legs',sk:'search',gear:[['screwdriver','R']],items:{bar:2},d:'送最後一單的時候，整條街被封了起來。這座城市的捷徑，沒有人比他熟。'},
 cook:{n:'盧卡・貝里尼',role:'廚師',st:{STR:2,AGI:2,CON:2,PER:1,INT:0,CHA:1},tal:'j_cook',sk:'j_cleave',gear:[['kitchenknife','R']],items:{noodle:2},d:'旅館廚房的廚師，今天值晚班。刀在手上的時候，手從來不抖。'},
 veteran:{n:'艾德加・貝克',role:'退伍軍人',st:{STR:1,AGI:1,CON:1,PER:3,INT:0,CHA:2},tal:'j_veteran',sk:'j_hamstring',gear:[['handxbow','R']],items:{bolt:6},d:'退伍好幾年了，進城看診，住在旅館。打獵用的手弩一直放在車上，今天終於派上用場。'},
 chem:{n:'文森特・韋伯',role:'高中化學老師',st:{STR:0,AGI:0,CON:1,PER:1,INT:4,CHA:2},tal:'j_chem',sk:'j_synth',gear:[],items:{molotov:1,lighter:1,tape:1},d:'進城參加研習的高中化學老師，住在研習會安排的旅館。知道哪些東西混在一起會燒起來。'},
 sales:{n:'保險業務',role:'保險業務',st:{STR:0,AGI:1,CON:1,PER:2,INT:2,CHA:2},tal:'talker',sk:'sense',gear:[],items:{},usd:15,d:'來談保單的業務員，客戶一直沒有出現。口袋裡還有一點現金。'}
};
/* ============ 第三層：訪客（朋友自創的角色，各 100 碎片） ============
   格式和 PRESETS 一樣（n 名字、role、st、gear、items、p/pd 被動、act/actn/actd 招牌技能、d 介紹）；專屬效果要另外寫進程式。 */
const GUESTS={
 // v0.33.0 第一位訪客（主人朋友設計，主人 2026-11-18 定案；方案 zerocase/PROPOSAL_GUEST_DAR.md）。bon＝專屬能力給的加成（另外記，升級花費照自己配的點數算）
 dar:{n:'妲爾',role:'靈媒',img:'g_dar',rc:'786312aac5c8a191d62a7e8d74f7f5fc8798a0cbe00235c9314b6a1ab095ee60',st:{STR:0,AGI:0,CON:0,PER:5,INT:2,CHA:1},bon:{PER:1},usd:5,
  p:'不祥的守護',pd:'手上拿著古怪的手提箱時：每場戰鬥開始，「箱中靈」給妲爾感知×2 的護盾，敵人的傷害先扣護盾、扣不完才扣生命。護盾還在的時候，敵人的攻擊不會讓她流血、暈眩、被抓住、倒地、燃燒或沾上腐殖物；被護盾整個擋下的攻擊也不會感染。',
  actn:'靈界的橋樑',actd:'不在戰鬥中時，在背包的角色頁使用（感知 +1）。擲感知，成功時「祂」會指出這個地點裡去過的休息點，跟著走比較快，路上不會遇到隨機遭遇；真的走到才算用掉，之後要等兩天才能再用。失敗不算用掉，到下一步才能再試；首領所在的地方不能用。妲爾的壓力累積只有一般人的一半。',
  xd:'代價：身體能力差，力量、敏捷、體質自己配的點數最多 3。',
  gear:[['darcase','R']],items:{},
  d:'神秘的靈媒。平常不太說話，看不出在想什麼，卻好像察覺得到周圍的一切。她除靈的方式，是讓手提箱裡的「箱中靈」把惡靈吞掉。受邀進城除靈，還沒見到雇主，就遇上了這場災難。'}
};
const JOB_COST=75,GUEST_COST=100;
/* v0.34.0 兌換碼（主人 2026-11-18 14:20）：朋友輸入自己角色的代碼就直接解鎖，不花碎片；碎片解鎖照舊保留。
   訪客的 rc＝SHA-256('zc-guest:'＋代碼大寫、只留英數字)，程式裡不放代碼本身。代碼記在專案文件 zerocase/GUEST_CODES.md。 */
const rcNorm=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
async function rcHash(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('zc-guest:'+s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function redeem(raw){const c=rcNorm(raw);if(c.length<6){toast('請輸入完整的兌換碼。');return false}
  if(!(window.crypto&&crypto.subtle)){toast('這個瀏覽器沒辦法兌換，請換一個瀏覽器試試。');return false}
  const h=await rcHash(c);const hit=Object.entries(GUESTS).find(([,g])=>g.rc===h);
  if(!hit){toast('兌換碼不正確。');return false}
  const id=lockId(hit[0]);if(unlocked(id)){toast(`${hit[1].n}已經解鎖過了。`);return false}
  META.unlocked.push(id);saveMeta();sfx('ok');toast(`已解鎖訪客：${hit[1].n}`);return true}
// 廢案資料只供舊遊戲存檔辨識，不再出現在選角與解鎖目錄。
const RETIRED_JOBS=new Set(['courier','sales']);
const selectableJobs=()=>Object.entries(JOBS).filter(([k])=>!RETIRED_JOBS.has(k));
function normalizeBuild(b){
  if(!b||!RETIRED_JOBS.has(b.kind))return b;
  const j=JOBS[b.kind];
  return {...b,kind:'custom',st:{...j.st},tal:j.tal,sk:j.sk};
}
// 角色鍵 → 解鎖用的 id
const lockId=k=>RETIRED_JOBS.has(k)?null:PRESETS[k]?k:JOBS[k]?'job_'+k:GUESTS[k]?'guest_'+k:null;
const UNLOCKS=[
 ...selectableJobs().map(([k,j])=>({id:'job_'+k,n:`劇情角色：${j.n}（${j.role}）`,cost:JOB_COST})),
 {id:'maggie',n:`劇情角色：${PRESETS.maggie.n}（${PRESETS.maggie.role}）`,cost:75},{id:'liao',n:`劇情角色：${PRESETS.liao.n}（${PRESETS.liao.role}）`,cost:75},
 ...Object.entries(GUESTS).map(([k,g])=>({id:'guest_'+k,n:'訪客：'+g.n,cost:GUEST_COST})),
 {id:'pack1',n:'初始物品點數 +1',cost:30},{id:'pack2',n:'初始物品點數 +1（第二級）',cost:60,need:'pack1'}
];
/* ============ 詞綴（每隻敵人最多一個，加在名字前面；每個都有實際效果，卡片上用紫色標籤顯示） ============
   fac：哪個陣營會出現。acru（滅菌部隊）目前還沒有敵人，先把詞綴定好，之後加敵人時直接用。 */
const FOE_SHORT={predator:'獵食者',harvester:'收割者',quickdraw:'快槍手',arsonist:'縱火客',oldhunter:'老獵人',infected:'感染者',incubator:'孵化者',devourer:'巨噬者',cutter:'割喉者',collector:'索命客',acru_trooper:'隊員',acru_captain:'隊長',acru_flamer:'噴火兵',acru_sniper:'狙擊手'};
const AFF={
 // 感染者陣營：宿主經歷了什麼，EDEN 就把牠修成什麼樣子
 hard:{n:'硬化的',fac:'inf',d:'纖維化組織像一層殼：鈍擊以外的傷害 −2；被鈍擊打中 3 次後硬殼碎掉，詞綴消失。'},
 regen:{n:'過度修復的',fac:'inf',d:'傷口在眼前合起來：每次行動前回 2 點生命，整場最多回到生命上限的一半；燃燒或流血時不會回。'},
 numb:{n:'痛覺喪失的',fac:'inf',d:'感覺不到痛：不會暈眩、倒地或失衡；但流血時每次多掉 1 點。'},
 carrier:{n:'帶原的',fac:'inf',d:'體液裡的東西特別多：打中人時感染加倍；近身打死牠會被噴得一身。'},
 hungry:{n:'飢餓的',fac:'inf',d:'宿主餓了很久：命中 +2，優先撲向流血的人；丟食物一定引得開。'},
 spiked:{n:'骨刺的',fac:'inf',d:'骨頭從皮膚底下刺出來：近身打牠的人受 1 點傷害；被牠打中一定流血。'},
 caller:{n:'群聚的',fac:'inf',d:'喉嚨一直在鼓動：生命剩一半時會叫來一隻感染者（一次）。'},
 lame:{n:'舊傷的',fac:'inf',d:'腿骨折了沒長好：先攻 −4，逃跑 +4。'},
 blind:{n:'視力退化的',fac:'inf',d:'眼睛被纖維蓋住，只靠聲音：不攻擊正在防禦的人；誰開槍就鎖定誰。'},
 fresh:{n:'剛發病的',fac:'inf',d:'還很像人：生命 −2；每次行動有三成機率愣住不動。'},
 // 人類陣營
 drugged:{n:'嗑藥的',fac:'hum',d:'不知道吃了什麼：生命 +3，不會暈眩或失衡；命中 −1。'},
 wounded:{n:'負傷的',fac:'hum',d:'身上已經帶傷：生命 −4。'},
 veteran:{n:'老練的',fac:'hum',d:'不是第一次幹這種事：命中 +1、先攻 +2，專挑生命最低的人。'},
 shaken:{n:'慌張的',fac:'hum',d:'一開始就在動搖：重傷時比較容易逃走。'},
 // 滅菌部隊陣營（未來的敵人用）
 heavy:{n:'重裝的',fac:'acru',d:'全套防護與防彈板：受到的傷害 −2，先攻 −2。'},
 squad:{n:'帶隊的',fac:'acru',d:'其他隊員命中 +1；他倒下後，其他人照樣作戰，只是少了這份加成。'},
 burner:{n:'噴火的',fac:'acru',d:'背著燃料罐：攻擊會讓人燃燒；被火焰或槍擊打中時可能爆炸。'}
};
/* ============ 敵人招式（tele：先蓄力一回合，下一次輪到牠才出手；蓄力時防禦可以減半傷害）============
   dm 傷害加減、hits 連續次數、bleed 流血機率、stun 讓人暈眩、all 全體、inf/san 全體招式的感染與恐懼（san 為舊理智點數，1 約等於恐懼 8）、
   grab 抓住目標（不能逃跑、防禦 −2，直到掙脫或隊友打中這隻）、humus 讓目標沾上腐殖物（每回合感染 +1）、heal 打中後自己回血、need/pref 需要／優先流血的目標、hit 命中加減 */
const MOVES={
 // v0.20.0 三陣營設計包 v1.0.0：d＝原始傷害、h＝總命中（沒寫就用本體）、inf＝固定感染、cd＝冷卻回合、qte＝預告後純反應 QTE（成功 0 傷害，失敗直接受傷）
 infected:[{n:'撲咬',dt:'pierce',w:5,d:5,h:4,inf:3,hs:'bite'},{n:'亂抓',dt:'slash',w:3,d:4,h:4,inf:2,hs:'claw',t:'牠的指甲抓過皮膚，留下幾道火辣辣的傷口。'},{n:'抓住',dt:'blunt',save:{st:'STR',dc:12},w:2,d:1,h:4,inf:0,cd:3,hs:'claw',grab:1,t:'牠一把抓住手臂，指頭陷進肉裡，怎麼甩都甩不掉。'},{n:'撲倒',dt:'blunt',save:{st:'STR',dc:12},qguard:'block',w:2,d:8,inf:5,cd:3,hs:'thud',qte:1,unbal:1,cue:'弓起背，喉嚨裡一聲低吼，猛然撲了上來——',qw:['閃避','後退','側身','站穩'],t:'牠整個撲了上來，把人壓倒在地上亂咬。'}],
 incubator:[{n:'丟擲囊泡',dt:'blunt',exposure:1,qguard:'cover',w:4,d:2,inf:4,humus:2,hs:'splat',pre:'spit',ws:'squish',tele:1,qte:1,rng:1,qw:['閃避','側身','低頭','閃避'],warn:'從背上扯下一顆鼓脹的囊泡，高高舉起，對準',t:'囊泡砸在身上破開，黏稠的腐殖物糊了一片，又熱又癢。'},{n:'噴吐',dt:null,exposure:1,w:2,d:2,inf:4,cd:4,hs:'splat',pre:'spit',ws:'squish',tele:1,qte:1,all:1,rng:1,qw:['閃避','後退','低頭','遮臉'],warn:'的肚子一陣一陣鼓起來，嘴巴慢慢張大，對著',t:'一大口黃綠色的液體噴了出來。'},{n:'推撞',dt:'blunt',exposure:1,w:3,d:1,h:3,inf:2,near:1,hs:'squish',t:'牠用整個身體撞過來，濕黏的皮膚貼在臉上。'}],
 devourer:[{n:'揮擊',dt:'blunt',w:4,d:4,h:4,inf:2,hs:'smash',t:'那隻腫大的手臂橫掃過來，砸在肋骨上。'},{n:'震盪重擊',dt:'blunt',save:{st:'CON',dc:14},qguard:'block',w:2,d:7,inf:2,cd:3,hs:'smash',tele:1,qte:1,stun:1,qw:['閃避','後退','側身','閃避'],warn:'把那隻腫大的手臂往後拉，整個身體跟著擰過去，對準',t:'整隻手臂砸下來，人被打得撞上牆，眼前一黑。'},{n:'吞咬',dt:'pierce',w:2,d:4,h:3,inf:5,cd:3,hs:'bite',heal:2,healMax:4,t:'牠一把抓住，把人往嘴邊拉，咬下一塊肉。'}],
 cutter:[{n:'刺擊',dt:'pierce',w:4,d:4,h:5,hs:'knife',t:'獵刀從下往上捅過來。'},{n:'劃開',dt:'slash',w:3,d:3,h:5,hs:'knife',bleed:.7,t:'刀鋒一掠而過，傷口過了一秒才開始冒血。'},{n:'割喉',dt:'slash',qguard:'block',w:2,d:8,cd:4,hs:'knife',tele:1,qte:1,need:'bleed',pref:'bleed',after:'open',qw:['後仰','格開','閃避','後退'],warn:'盯著那道還在流血的傷口，刀子反手握著，慢慢貼近',t:'他貼上來，刀子往脖子上抹。'}],
 // v0.25.0：pounce 飛撲（當下 QTE、不蓄力）；sweep 橫斬（兩人以上）；need2 雙響要兩發；lit 縱火客的瓶子；tmax 目標上限
 predator:[{n:'爪擊',dt:'slash',w:6,d:3,h:5,inf:2,hs:'claw',t:'牠的前爪從低處掃上來，在腿上撕開幾道口子。'},{n:'咬噬',dt:'pierce',w:3,d:4,h:4,inf:4,cd:3,hs:'bite',t:'牠一口咬住，頭一甩，扯下一塊肉。'},{n:'飛撲',dt:'blunt',save:{st:'STR',dc:12},qguard:'block',w:1,d:6,inf:4,cd:3,hs:'thud',qte:1,unbal:1,pounce:1,after:'open',cue:'後腿一縮，整個身體壓低，下一瞬間就彈了起來——',qw:['閃避','側身','翻滾','閃避'],t:'牠整個撲了上來，把人撞倒在地上。'}],
 harvester:[{n:'撕裂',dt:'slash',w:5,d:5,h:6,inf:2,bleed:.7,hs:'claw',t:'那條拉得過長的手臂甩了過來，末端硬化的指骨像鉤子一樣，在皮肉上撕開一道深口。'},{n:'橫掃',dt:'slash',w:2,d:5,h:5,inf:2,bleed:.5,cd:3,sweep:1,tmax:2,hs:'claw',t:'牠把長得不像話的手臂橫著掃過來，指骨刮過了不只一個人。'},{n:'收割',dt:'slash',qguard:'block',w:3,d:9,inf:3,cd:4,tele:1,qte:1,need:'bleed',pref:'bleed',after:'open',hs:'claw',qw:['後仰','閃避','側身','後退'],warn:'把那條過長的手臂高高舉起，指骨收攏成一把，盯著那道還在流血的傷口，對準',t:'整條手臂像鞭子一樣劈下來，正落在那道傷口上。'}],
 quickdraw:[{n:'快射',dt:'ballistic',w:5,d:5,h:6,gun:1,rng:1,snd:'revolver',t:'左輪一響，子彈幾乎是同時打到。'},{n:'雙響',dt:'ballistic',w:2,d:5,h:4,hits:2,cd:4,tele:1,gun:1,rng:1,need2:1,snd:'revolver',each:1,warn:'的拇指壓住擊鎚，槍口穩穩跟著',t:'兩聲槍響連成一聲。'},{n:'穩槍射擊',dt:'ballistic',w:2,d:7,h:7,cd:3,tele:1,gun:1,rng:1,snd:'revolver',warn:'停下晃動，把準星緩緩壓向',t:'這一槍等得很久，打得很準。'}],
 arsonist:[{n:'投擲燃燒瓶',dt:'fire',w:1,d:4,qte:1,flame:1,lit:1,tmax:2,rng:1,qw:['撲倒','翻滾','遮臉','後退'],warn:'點燃瓶口的布條，火光映在他臉上。他盯著',t:'瓶子砸碎在腳邊，火一下子竄上了身。'}],
 oldhunter:[{n:'獵槍射擊',dt:'ballistic',w:1,tele:1,d:12,h:8,gun:1,rng:1,snd:'rifle',warn:'從掩體後面慢慢探出槍管，準星停在',t:'一聲沉悶的槍響，子彈把人打得往後一退。'}],
 collector:[{n:'開火',dt:'ballistic',w:1,tele:1,d:10,h:6,gun:1,shot:1,rng:1,warn:'把霰彈槍抵在肩上，槍口對準',t:'槍口噴出一團火，彈丸打得人往後一仰。'}],
 // 滅菌部隊：gun 開槍（吃彈匣、算軍方名額）、ap 穿甲（忽略護甲）、big 高傷錯峰、snipe 挑生命比例最低的人、tmax 掃射目標上限
 acru_trooper:[{n:'點射',dt:'ballistic',w:4,tele:1,rng:1,gun:1,d:4,h:6,hits:2,snd:'mp5',warn:'舉槍抵肩，紅色的鏡片轉向',t:'MP5 短促地吼了一串，子彈打在身上。'},{n:'掃射',dt:'ballistic',w:2,cd:3,tele:1,rng:1,gun:1,all:1,tmax:3,d:4,h:4,hits:1,snd:'mp5',warn:'把槍口壓低，準備掃向',t:'槍口橫著掃過來，子彈在牆上、地上、人身上濺開。'}],
 acru_captain:[{n:'點射',dt:'ballistic',w:3,tele:1,rng:1,gun:1,ap:1,d:6,h:7,hits:2,snd:'fal',each:1,warn:'把選擇鈕往下一撥，槍口對準',t:'FAL 沉重的槍聲，子彈打穿了皮肉。'},{n:'精準射擊',dt:'ballistic',w:2,cd:4,tele:1,rng:1,gun:1,ap:1,big:1,d:14,h:9,snd:'fal',warn:'單膝跪下，FAL 的準星穩穩停在',t:'一聲槍響。子彈直接穿了過去。'}],
 acru_flamer:[{n:'噴火',dt:'fire',w:1,all:1,flame:1,qte:1,d:5,qw:['撲倒','翻滾','遮臉','後退'],t:'一道火舌橫掃過來，整片空氣都燒了起來。'}],
 acru_sniper:[{n:'狙擊',dt:'ballistic',w:1,tele:1,rng:1,gun:1,ap:1,snipe:1,big:1,cover:1,d:22,h:9,snd:'rifle',qw:['臥倒','掩蔽','翻滾','臥倒'],warn:'在遠處瞄準。一點紅光落在',t:'遠處傳來一聲悶響，子彈幾乎同時就到了。'}]
};
const BUTT={dt:'blunt',n:'槍托',hs:'fist',d:3,h:5,melee:1,t:'他倒轉槍身，用槍托砸過來。'};
const BUTT4={dt:'blunt',n:'槍托',hs:'fist',d:4,h:5,melee:1,t:'他倒轉槍身，用槍托狠狠砸過來。'};
const GRIP={dt:'blunt',n:'槍柄敲擊',hs:'fist',d:3,h:5,melee:1,t:'他倒轉左輪，用槍柄砸過來。'};
const SWAT={dt:'blunt',n:'揮打',hs:'fist',d:3,h:4,melee:1,t:'他抄起裝瓶子的袋子，狠狠甩過來。'};
const HKNIFE={dt:'pierce',n:'獵刀刺擊',hs:'knife',d:4,h:4,melee:1,t:'他拔出腰上的獵刀，往前一捅。'};
const SHOVE={dt:'blunt',n:'推撞',hs:'fist',d:3,h:4,melee:1,t:'他用肩膀和噴火器的鋼瓶把人撞開。'};
// v0.20.0：弱點／抗性名單由承傷倍率 rd 推出（>1 弱點、<1 抗性），畫面與圖鑑照舊使用
for(const k in FOES){const F=FOES[k];if(F.rd){F.weak=Object.keys(F.rd).filter(t=>F.rd[t]>1);F.res=Object.keys(F.rd).filter(t=>F.rd[t]<1)}}
const INF_N=[[1,1],[1,2],[2,2],[2,2],[2,3],[2,3],[3,3],[3,3]],INF_CAP=[2,2,3,3,4,4,5,5];
const ELITE=['devourer','predator','harvester'];
/* rng：遠程攻擊（掩蔽有效、格擋無效）；hs：被打中時的音效（v0.12.1 每種敵人各自的聲音；槍擊命中是 bhit） */
/* v0.16.0：pre＝出手時先播的蓄力聲（播完約三分之二才擲骰）；ws＝準備（蓄力）時的聲音，沒寫就是 zstep */
/* 狀態（敵人卡上的標籤）：蓄力、燃燒、暈眩、倒地、流血、失衡、致盲、腿傷、濕透、鎖定、硬化層、動搖、未裝填；玩家另有「腐殖」 */
/* 敵人立繪（原專案美術）；沒有對應立繪的類型只顯示文字 */
const FOE_IMG={predator:['pred'],harvester:['harv'],quickdraw:['quick'],arsonist:['arson'],oldhunter:['oldh'],infected:['inf_m','inf_f'],incubator:['bloat'],devourer:['riot'],cutter:['loot_a'],collector:['loot_b'],acru_trooper:['acru_trp'],acru_captain:['acru_cap'],acru_flamer:['acru_flm'],acru_sniper:['acru_snp']};
/* ============ 敵人建檔（原專案全部敵人；live 代表已經會在遊戲裡出現） ============
   還沒登場的只記名字、陣營、立繪和原專案的說明，能力等輪到牠時再設計；哪一區出現由 LV_POOL 決定。 */
const ROSTER={
 infected:{n:'感染者',fac:'inf',img:['inf_m','inf_f'],live:1,d:'原專案：受未知病原感染後失去理智的感染者。沒有特殊能力，會持續逼近並以近戰攻擊獵物。'},
 predator:{n:'獵食者',fac:'inf',img:['pred'],live:1,d:'高度異變的四足感染者。開場躲在暗處，要先搜尋才打得到；第二回合起每回合連續行動兩次。'},
 devourer:{n:'巨噬者',fac:'inf',img:['riot'],live:1,d:'原專案：重型異變感染者。巨大的異變手臂能在兩格距離內發動震盪重擊，三層硬化護甲可削弱受到的傷害。'},
 harvester:{n:'收割者',fac:'inf',img:['harv'],live:1,d:'手臂和指骨異常拉長、末端硬化成鉤狀的感染者。抓中多半會流血；有人帶著流血、燃燒、骨折、失衡或被抓住時，同一回合會再動一次。'},
 incubator:{n:'孵化者',fac:'inf',img:['bloat'],live:1,d:'原專案：先鎖定目標位置並顯示警戒，下一次行動才投擲、落地並觸發腐殖擴散；投出後不因施放者死亡而取消。'},
 cutter:{n:'割喉者',fac:'hum',img:['loot_a'],live:1,d:'原專案：持獵刀的武裝劫匪。第一刀撕開傷口，對已有異常狀態的目標會造成雙倍傷害。'},
 quickdraw:{n:'快槍手',fac:'hum',img:['quick'],live:1,d:'持 Model 10 左輪的劫匪。平常直接快射；預告之後可以連開兩槍或穩穩打一槍。六發打空要花一回合裝填。'},
 collector:{n:'索命客',fac:'hum',img:['loot_b'],live:1,d:'原專案：持單管霰彈槍的索命客。每次射擊後需花一回合裝填，命中可能造成手部或腳部重傷。'},
 arsonist:{n:'縱火客',fac:'hum',img:['arson'],live:1,d:'先點燃瓶口，下一次行動才丟出燃燒瓶；最多燒到兩個人，被燒到的人可以拍熄。'},
 oldhunter:{n:'老獵人',fac:'hum',img:['oldh'],live:1,d:'躲在掩體後面的老獵槍手。瞄準、開槍、裝填三拍一輪；開槍之後到裝好下一發之前會露出來。'},
 owlchief:{n:'梟首',fac:'hum',img:['owl'],boss:1,d:'原專案：首領。以對講機指揮劫匪、組織火力；每次射擊兩發，生命掉到一半以下時會叫來三名劫匪（還沒登場）。'},
 // 滅菌部隊（v0.11.1 建檔、v0.12.0 登場；立繪由主人用 GPT 生成，數值與招式在 FOES、MOVES）
 acru_trooper:{n:'隊員',fac:'acru',live:1,img:['acru_trp'],d:'A.C.R.U. 的一般隊員。黑色鋼盔、透出紅光的防毒面具、防彈背心，HK MP5A5。不說話、不談條件，兩三人一組同步行動。'},
 acru_captain:{n:'隊長',fac:'acru',live:1,img:['acru_cap'],boss:1,d:'戴紅色貝雷帽的帶隊者，長皮大衣罩在戰術背心外，FN FAL。下令集火、精準射擊；他倒下後，其他人照樣作戰，只是少了他的命中加成。'},
 acru_flamer:{n:'噴火兵',fac:'acru',live:1,img:['acru_flm'],d:'背著三瓶式背負噴火器的隊員，沒有帶副武器。噴出的火會越過掩體；背上的燃料罐被打穿時會爆炸。'},
 acru_sniper:{n:'狙擊手',fac:'acru',live:1,img:['acru_snp'],d:'披著迷彩披肩、拿雷明頓 700 的狙擊手。待在打不到的遠處，開槍前會先有一點紅光落在目標身上。'}
};
const foeImg=f=>f&&f.img?`img/${f.img}.webp`:'';
