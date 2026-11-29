// Every song is well-formed, and Eldmere has its own day and night songs.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadMusic() {
  const window = {};
  const localStorage = { getItem: () => null, setItem: () => {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../client/js/music.js'), 'utf8'), { window, localStorage });
  return window.Music;
}
const NOTE = /^[A-G][b#]?-?\d$/;

test('every song has one melody bar of 8 steps per chord, and 16-step drums', () => {
  const { SONGS } = loadMusic();
  for (const [name, s] of Object.entries(SONGS)) {
    const bars = s.melody.split('|').map((b) => b.trim().split(/\s+/));
    assert.strictEqual(bars.length, s.chords.length, `${name}: bars vs chords`);
    for (const b of bars) {
      assert.strictEqual(b.length, 8, `${name}: a bar of ${b.length} steps`);
      for (const t of b) assert.ok(t === '-' || t === '.' || NOTE.test(t), `${name}: bad token ${t}`);
    }
    for (const c of s.chords) assert.match(c, /^[A-G][b#]?(m|dim)?$/, `${name}: bad chord ${c}`);
    for (const [k, row] of Object.entries(s.drums || {})) assert.strictEqual(row.length, 16, `${name}: drum ${k}`);
    assert.ok(s.bpm >= 60 && s.bpm <= 180, `${name}: tempo`);
  }
});

test('Eldmere has a day song and a night song', () => {
  const { SONGS } = loadMusic();
  assert.ok(SONGS.eldmere, 'day song');
  assert.ok(SONGS['eldmere-night'], 'night song');
  assert.ok(SONGS['eldmere-night'].bpm < SONGS.eldmere.bpm, 'night is calmer');
});
