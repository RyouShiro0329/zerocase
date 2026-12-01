const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process');
// 在倉庫根目錄手動執行；需要完整 git 歷史。明確更新樣本後必須審查差異。
// 用法：node tests/fixtures/generate-saves.cjs [v059 v062 …]（不寫就全部重做；newRun 的房號、事件時刻等每次都會不同）。
// 技術債第 4 步（主人 2026-12-01 選 1）：AK4、AH、A1r 和它們的舊存檔轉換刪掉了，v059／v062／v065 改停在 A3、v0671 改停在 A1（還存在的節點），
// 其他（各自舊版的 newRun、額外欄位、v065 的戰鬥欄位）不變。停在已刪除節點的舊存檔怎麼處理，另外由 tests/save-fixtures.test.cjs 檢查。
const root=process.cwd(),helper=fs.readFileSync('tests/helpers/audio-game.cjs','utf8');
const cases=[['v057','d428daa','F2','F',"G.route=['A','F','H','P'];G.lvSeen=G.route.slice();",'E'],['v059','7ea1f14','A3','A',"G.dk.on.A=['AK1','AK2','AK3','AK4'];G.dk.ret='AK5';",'A'],['v062','bc41ace162310b4412d9bf5521687afafa52d8f4','A3','A',"G.ex={p:4,fresh:1,nx:null,quiet:0};",'A'],['v065','3b67625f36440d7af9cade24d5d1440f7048f656','A3','A',"G.stg={id:'old-stage',k:'fight'};",'A'],['v0671','18b7683','A1','A',"",'A']];
const only=process.argv.slice(2);
for(const row of cases.filter(r=>!only.length||only.includes(r[0]))){let [id,ref,node,lv,extra,wantLv]=row;if(!ref){const ver=id==='v062'?'0.62.0':'0.65.0';ref=execFileSync('git',['log','--format=%H','--grep=^v'+ver+'：','-1'],{encoding:'utf8'}).trim()}const sha=execFileSync('git',['rev-parse',ref],{encoding:'utf8'}).trim(),html=execFileSync('git',['show',sha+':index.html'],{maxBuffer:10e6,encoding:'utf8'});
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-fixture-'));fs.mkdirSync(path.join(tmp,'tests/helpers'),{recursive:true});fs.writeFileSync(path.join(tmp,'index.html'),html);fs.writeFileSync(path.join(tmp,'tests/helpers/audio-game.cjs'),helper);
 try{const g=require(path.join(tmp,'tests/helpers/audio-game.cjs')).game();g.run("ROLE='solo';MYPID='fixture-player';newRun([{kind:'custom',pid:MYPID,name:'存檔測試角色',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},tal:'keen',sk:'aid',load:{water:2,bandage:1,'g:knife':1}}],{diff:'normal'},'solo');G.node="+JSON.stringify(node)+";G.lv="+JSON.stringify(lv)+";G.phase='node';G.busy=0;G.clock=123;G.flags.qa_preserve=1;"+extra);
 if(id==='v065')g.run("G.fight={foes:[newFoe(0,'infected',1,false)],order:[{k:'f',id:0,init:8}],sneak:1,pend:{'fixture-player':{a:'dodge'}},round:0};delete G.fight.foes[0].fdmgTotal;");
 const G=JSON.parse(g.run('JSON.stringify(G)'));fs.writeFileSync(path.join(root,'tests/fixtures/saves',id+'.json'),JSON.stringify({provenance:{commit:sha,version:JSON.parse(html.match(/ZC_VER=(\{[^}]*\})/)[1]).v,kind:'由該版本 newRun 建立的合成存檔，非玩家資料'},expected:{node,lv:wantLv},G,LOG:[['跨版本存檔測試','sys']]},null,2)+'\n');console.log(id,sha)}finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
