const test = require('node:test');
const assert = require('node:assert/strict');
const {load} = require('./helpers/game-vm.cjs');

function setup(kind) {
  const game = load();
  game.run(`scr=html=>{globalThis.rosterHtml=html};CB.kind=${JSON.stringify(kind)};META.unlocked=['maggie',lockId('maggie'),lockId('dar')]`);
  return game;
}

test('單一訪客預選妲爾後直接確認，從倖存者或麥琪進入都帶入妲爾', () => {
  for (const kind of ['custom', 'maggie']) {
    const game = setup(kind);
    game.run(`onScr(null,{cat:'guest'})`);
    assert.equal(game.run(`rosterHtml.includes('card on" data-rsel="dar"')`), true);
    assert.equal(game.run('CB.kind'), 'dar');
    game.run(`onScr(null,{m:'rpick'})`);
    assert.equal(game.run('SCR'), 'create');
    assert.equal(game.run('CB.kind'), 'dar');
    game.run(`onScr(null,{m:'cdone'})`);
    assert.equal(game.run('SCR'), 'play');
    assert.equal(game.run('buildOut().kind'), 'dar');
  }
});

test('未解鎖的訪客仍受解鎖限制，碎片解鎖後可以直接確認', () => {
  const game = setup('maggie');
  game.run(`META.unlocked=META.unlocked.filter(k=>k!==lockId('dar'));META.shards=GUEST_COST;onScr(null,{cat:'guest'})`);
  assert.equal(game.run(`rosterHtml.includes('data-m="rpick"')`), false);
  game.run(`onScr(null,{m:'rpick'})`);
  assert.equal(game.run('SCR'), 'roster');
  game.run(`onScr(null,{ubuy:lockId('dar')})`);
  assert.equal(game.run('META.shards'), 0);
  game.run(`onScr(null,{m:'rpick'})`);
  assert.equal(game.run('SCR'), 'create');
  assert.equal(game.run('CB.kind'), 'dar');
});

test('切換分類採該分類預選，明確選角與返回仍保留所選角色', () => {
  const game = setup('dar');
  game.run(`onScr(null,{cat:'story'})`);
  assert.equal(game.run('CB.kind'), game.run(`rosterOf('story')[0].k`));
  game.run(`onScr(null,{rsel:'maggie'});onScr(null,{m:'rpick'});onScr(null,{m:'rback'})`);
  assert.equal(game.run('CB.kind'), 'maggie');
  assert.equal(game.run('RCAT'), 'story');
  game.run(`onScr(null,{cat:'guest'});onScr(null,{m:'rpick'});onScr(null,{m:'rback'})`);
  assert.equal(game.run('CB.kind'), 'dar');
  assert.equal(game.run('RCAT'), 'guest');
});
