const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {game}=require('./helpers/audio-game.cjs');
const names=['ng','fumble','miss'];

test('三款結果音效預載 WAV，播放核可音檔並沿用音量與完整尾音',async()=>{
  const g=game();await g.run('loadSounds()');
  for(const k of names){
    assert.ok(g.requests.includes(`sfx/${k}.wav`));
    assert.ok(!g.requests.includes(`sfx/${k}.mp3`));
    const before=g.sources.length,buffer=g.run(`BUF.${k}`);
    assert.ok(buffer);
    assert.equal(g.run(`sfx('${k}',.5)`),buffer.duration*1000);
    assert.equal(g.sources.length,before+1,'只播放一個音檔，不疊加舊合成聲');
    assert.equal(g.sources.at(-1).buffer,buffer);
    assert.equal(g.sources.at(-1).stopAt,buffer.duration);
    assert.equal(g.gains.at(-1).gain.value,.4,'沿用 system .8 × 呼叫音量 .5');
  }
});

test('結果音檔載入失敗有合成備援，靜音與背景分頁仍不出聲',async()=>{
  for(const k of names){
    const g=game();g.requests.fail=`sfx/${k}.wav`;await g.run('loadSounds()');
    assert.equal(g.run(`BUF.${k}`),undefined);
    assert.ok(g.run(`sfx('${k}',.5)`)>0);
    assert.ok(g.sources.length>0,'載入失敗仍有備援音源');
    assert.ok(g.run(`ZC_ASSET_LOADER.history.some(h=>h.id==='${k}'&&h.phase==='fallback')`));
    const before=g.sources.length;
    g.run('UI.snd=0');assert.equal(g.run(`sfx('${k}',1)`),0);
    g.run('UI.snd=1;document.hidden=true');assert.equal(g.run(`sfx('${k}',1)`),0);
    assert.equal(g.sources.length,before);
  }
});

test('三個正式 WAV 與主人定案素材逐位元一致',()=>{
  const approved={
    ng:'46e31b292c877ba30bb2c30cc22a9c70fcbf01b7485d9580d0ea0f80f3eea587',
    fumble:'27cf6e4c0f3c2028be379046005919aac5ec1f6ae7f4ea56210742caea53445b',
    miss:'c16b610a602650f4e88f7fc095231605fe9ca66d2efeb7cfe450a4120327c0bd'
  };
  for(const [k,hash] of Object.entries(approved)){
    const bytes=fs.readFileSync(path.join(__dirname,'../sfx',`${k}.wav`));
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WAVE');
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),hash);
  }
});
