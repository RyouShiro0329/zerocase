const test = require('node:test');
const assert = require('node:assert/strict');
const {load} = require('./helpers/game-vm.cjs');

test('閱讀準備提示只隱藏畫面，內部紀錄與其他敘述保留', () => {
  const game = load();
  const prompt = '準備好了，再按「繼續往前」。';
  assert.equal(game.run(`logLineVisible(${JSON.stringify(prompt)},'sys')`), false);
  assert.equal(game.run(`logLineVisible('地上還有東西。要撿的打開背包撿起來，好了再按「繼續往前」。','sys')`), true);
  assert.equal(game.run(`logLineVisible('你：壓力 +3。','bad')`), true);
  game.run(`LOG=[];L_out(${JSON.stringify(prompt)},'sys',true)`);
  assert.deepEqual(JSON.parse(game.run('JSON.stringify(LOG)')), [[prompt, 'sys']]);
});

test('地面物品提醒顯示繼續行動，內部原文與其他類別不變', () => {
  const game = load();
  const old = '地上還有東西。要撿的打開背包撿起來，好了再按「繼續往前」。';
  const shown = old.replace('繼續往前', '繼續行動');
  assert.equal(game.run(`logLineText(${JSON.stringify(old)},'sys')`), shown);
  assert.equal(game.run(`logLineText(${JSON.stringify(old)},'bad')`), old);
  assert.equal(game.run(`logLineText('你繼續往前走。','sys')`), '你繼續往前走。');
  game.run(`LOG=[];L_out(${JSON.stringify(old)},'sys',true)`);
  assert.deepEqual(JSON.parse(game.run('JSON.stringify(LOG)')), [[old, 'sys']]);
});
