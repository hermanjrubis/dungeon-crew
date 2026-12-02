const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const TOWN = path.join(__dirname, '..', 'client', 'town');

test('the town page loads every shared file its code uses', () => {
  const html = fs.readFileSync(path.join(TOWN, 'index.html'), 'utf8');
  const code = fs.readFileSync(path.join(TOWN, 'town.js'), 'utf8');
  const loaded = [...html.matchAll(/<script src="\.\.\/shared\/([\w-]+)\.js"/g)].map((m) => m[1]);
  // DC.avatar comes from shared/avatar.js, DC.skillIcons from shared/skillicons.js
  const FILE = { avatar: 'avatar', skillIcons: 'skillicons' };
  for (const used of new Set([...code.matchAll(/DC\.(\w+)/g)].map((m) => m[1]))) {
    assert.ok(FILE[used], 'unknown shared module DC.' + used);
    assert.ok(loaded.includes(FILE[used]), `town.js uses DC.${used} but index.html doesn't load shared/${FILE[used]}.js`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'shared', FILE[used] + '.js')));
  }
});
