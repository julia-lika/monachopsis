import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('a textura de metal do lobby é leve para o headset', () => {
  const texture = new URL('src/assets/textures/metal/lobby-metal.jpg', root);
  assert.ok(existsSync(texture));
  assert.ok(statSync(texture).size < 32 * 1024);
  // JPEG 256 x 256 (potência de 2, para repetir com mipmaps).
  const jpg = readFileSync(texture);
  const sof = jpg.indexOf(Buffer.from([0xff, 0xc0]));
  assert.ok(sof > 0);
  assert.equal(jpg.readUInt16BE(sof + 5), 256);
  assert.equal(jpg.readUInt16BE(sof + 7), 256);
});

test('lobby-metal.js carrega antes das peças que usam o metal', () => {
  const html = read('src/index.html');
  const at = (name) => html.indexOf(name);
  assert.ok(at('lobby/lobby-metal.js') > 0);
  ['lobby/lobby-furniture.js', 'components/entity-tv.js', 'components/quantum-map.js', 'coop/operator-lobby.js']
    .forEach((name) => assert.ok(at('lobby/lobby-metal.js') < at(name), name));
});

test('mesa do terminal, batente da saída, TV e postes do operador usam o metal', () => {
  assert.match(read('src/js/components/lobby/lobby-furniture.js'), /piece === 'metalTable'\) window\.lobbyMetal\?\.applyToObject/);
  assert.match(read('src/js/components/entity-tv.js'), /cabinet\.setAttribute\('material', window\.lobbyMetal\?\.ATTRIBUTE/);
  const map = read('src/js/components/quantum-map.js');
  assert.match(map, /door_yellow_casing_r/);
  assert.doesNotMatch(map, /LOBBY_DOOR_CASING = new Set\([^)]*door_yellow_leaf/);
  const operator = read('src/js/coop/operator-lobby.js');
  ['post', 'plate', 'frame', 'stand', 'pedestal'].forEach((part) => {
    assert.match(operator, new RegExp(`${part}\\.setAttribute\\('material', metal\\(`), part);
  });
});
