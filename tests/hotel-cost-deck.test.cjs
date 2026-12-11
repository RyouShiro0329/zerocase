// T-019（主人 2026-12-11 定案）：旅館牌庫裡零風險、但不是離開的選項 22 個，11 個加代價、11 個不改（8 個藍色選項、瓊的藥袋 3 個）
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
const g=game();
const opt=id=>JSON.parse(g.run(`(()=>{const n=N[${JSON.stringify(id.split('.')[0])}],c=n.c.find(c=>c.id===${JSON.stringify(id)});return JSON.stringify({deck:n.deck||'',l:c.l,s:c.s||'',t:c.t,k:c.k||'',need:c.need||'',blu:!!c.blu,outs:(c.tb||[c.ok,c.k?c.ng:null].filter(Boolean)).map(o=>({g:o.g||'ok',w:o.w||0,t:o.t,p:o.p||{},r:o.r||{},fight:!!o.fight,hz:!!o.hz}))})})()`));
const len=t=>String(t).replace(/\s/g,'').length;
const cost=o=>Object.values(o.p).some(Boolean)||o.fight||o.hz;
// 每個結果都有代價（拿東西、刷卡：每個結果警戒 +1）
const ALL={'A6b.1':3,'AT4.0':2,'ED4.0':1,'ED10.0':1};
// 原結果當普通（權重 3），多一個壞結果（權重 1）；壞結果照樣拿到原本的旗標或東西
const BAD={'A3c.2':{p:{alarm:1},flag:'hkroster'},'AE5.1':{p:{alarm:1},flag:'bit303'},'AM3.3':{p:{alarm:1}},'BD2.0':{p:{alarm:1}},'BD4.2':{p:{hp:-1},item:'glass'}};
const LABEL={'A3c.2':'看房務單','A6b.1':'拆開充電座的蓋子','A6b.2':'把通風窗推開一條縫，聽外面','AE5.1':'問他發生什麼事','AM3.3':'把它關掉','AM4.0':'照著箭頭走','AT4.0':'用萬用房卡刷開','BD2.0':'把手機翻過來蓋住','BD4.2':'挑一片又長又尖的玻璃帶走','ED4.0':'從手推車上抽兩瓶水','ED10.0':'翻那一格'};
const KEEP=['A4.4','A3c.4','AD2.2','AE5.3','AW1.1','AM3.2','AM5.1','AM6.1','AE3.0','AE3.1','AE3.2'];

test('11 個選項的文字、小字、檢定都沒變（只改結果）',()=>{
 for(const [id,l] of Object.entries(LABEL)){const o=opt(id);assert.equal(o.l,l,id);assert.ok(o.deck,id+' 是牌庫卡');assert.equal(o.t,'q',id)}
 assert.deepEqual([opt('A6b.2').k,opt('A6b.2').s],['PER','感知檢定']);assert.equal(opt('AT4.0').need,'mkey');
 for(const id of Object.keys(LABEL))if(id!=='A6b.2')assert.equal(opt(id).s,'',id+' 沒有小字');
});
test('拿東西、刷卡的 4 個：每個結果都至少警戒 +1，拿到的東西不變',()=>{
 for(const [id,n] of Object.entries(ALL)){const o=opt(id);assert.equal(o.outs.length,n,id);for(const x of o.outs){assert.equal(x.p.alarm,1,id+' '+x.g);assert.ok(x.r.items,id+' 照樣拿到東西')}}
 assert.match(opt('A6b.1').outs[2].t,/塑膠殼裂開的聲音/);assert.match(opt('ED10.0').outs[0].t,/^你把半開的櫃門拉開，歪掉的鉸鏈嘎地叫了一聲。/);
 assert.deepEqual(opt('ED10.0').outs[0].r.items,{cigarette:1,water:1});
});
test('看、問、處理的 5 個：普通 3：壞 1，壞結果只扣一點，照樣拿到原本的情報或東西',()=>{
 for(const [id,w] of Object.entries(BAD)){const o=opt(id);assert.deepEqual(o.outs.map(x=>[x.g,x.w]),[['mid',3],['bad',1]],id);
  assert.ok(!cost(o.outs[0]),id+' 普通結果沒有代價');assert.deepEqual(o.outs[1].p,w.p,id);assert.ok(!o.outs[1].fight,id);
  if(w.flag)for(const x of o.outs)assert.equal(x.r.flag,w.flag,id+' '+x.g+' 都拿到旗標');
  if(w.item)for(const x of o.outs)assert.equal(x.r.items[w.item],1,id+' '+x.g+' 都拿到東西')}
 assert.match(opt('A3c.2').outs[1].t,/不知道哪一扇門後面，有東西撞了一下門板。$/);assert.doesNotMatch(opt('A3c.2').outs[1].t,/307/);
 assert.ok(opt('A3c.2').outs[1].t.startsWith(opt('A3c.2').outs[0].t),'壞結果的房務單內容和原文一樣');
 assert.match(opt('AE5.1').outs[1].t,/他越說越大聲：「就一口！我沒事！」喊完他自己也嚇到，趕緊摀住嘴。$/);
});
test('A6b.2 聽外面：檢定失敗時普通、壞各半（權重各 1），成功不會抽到壞；AM4.0 照著箭頭走：好 1、普通 2、壞 1（壓力）',()=>{
 const a=opt('A6b.2');assert.deepEqual(a.outs.map(x=>[x.g,x.w]),[['good',1],['mid',1],['bad',1]]);assert.deepEqual(a.outs[2].p,{alarm:1});assert.equal(a.outs[0].r.flag,'sawwin');
 for(let s=1;s<=40;s++){assert.notEqual(g.run(`(()=>{reseed(${s},'A6b','',2,'p1');const c=N.A6b.c.find(c=>c.id==='A6b.2');return pickRes(c,'ok',2).g})()`),'bad','成功不會抽到壞（種子 '+s+'）');
  assert.notEqual(g.run(`(()=>{reseed(${s},'A6b','',2,'p1');const c=N.A6b.c.find(c=>c.id==='A6b.2');return pickRes(c,'fail',2).g})()`),'good','失敗不會抽到好')}
 const m=opt('AM4.0');assert.deepEqual(m.outs.map(x=>[x.g,x.w]),[['good',1],['mid',2],['bad',1]]);assert.deepEqual(m.outs[2].p,{fear:5});assert.ok(!m.outs[2].r.items);
});
test('新寫的結果文字 50～80 字；確定是感染者的用「它」，不寫 307',()=>{
 const NEW=[opt('A6b.1').outs[2].t,opt('A6b.2').outs[2].t,opt('AE5.1').outs[1].t,opt('AM3.3').outs[1].t,opt('AM4.0').outs[2].t,opt('BD2.0').outs[1].t,opt('BD4.2').outs[1].t,opt('ED10.0').outs[0].t,opt('A3c.2').outs[1].t.slice(opt('A3c.2').outs[0].t.length)];
 for(const t of NEW){assert.ok(len(t)>=50&&len(t)<=80,len(t)+' 字：'+t);assert.doesNotMatch(t,/牠|喪屍|殭屍|307/)}
});
test('說好不改的 11 個（8 個藍色選項、瓊的藥袋 3 個）照舊沒有壞結果',()=>{
 for(const id of KEEP){const o=opt(id);assert.ok(o.outs.every(x=>!cost(x)),id+' 不該有代價');if(!/^AE3/.test(id))assert.equal(o.blu,true,id+' 是藍色選項')}
});
