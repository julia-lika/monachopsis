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

test('o lobby inteiro é a sala de metal: paredes, piso e teto com texturas leves', async () => {
  const { LOBBY_THEME, MAP_THEMES, mapTheme } = await import('../src/js/map-themes.js');
  assert.equal(mapTheme('lobby'), LOBBY_THEME);
  // Não aparece no menu de mapas.
  assert.ok(!Object.hasOwn(MAP_THEMES, 'lobby'));
  const html = read('src/index.html');
  [
    ['lobby-wall.jpg', 512, '#lobby-wall-texture', LOBBY_THEME.superposedTexture],
    ['lobby-floor.jpg', 512, '#lobby-floor-texture', LOBBY_THEME.floor.src],
    ['lobby-ceiling.jpg', 256, '#lobby-ceiling-texture', LOBBY_THEME.ceiling.texture],
  ].forEach(([file, side, id, used]) => {
    const jpg = readFileSync(new URL(`src/assets/textures/metal/${file}`, root));
    assert.ok(jpg.length < 48 * 1024, file);
    const sof = jpg.indexOf(Buffer.from([0xff, 0xc0]));
    assert.equal(jpg.readUInt16BE(sof + 5), side, file);
    assert.equal(jpg.readUInt16BE(sof + 7), side, file);
    assert.equal(used, id);
    assert.match(html, new RegExp(`id="${id.slice(1)}" src="assets/textures/metal/${file.replace('.', '\\.')}"`));
  });
  assert.equal(LOBBY_THEME.wallTexture, 'assets/textures/metal/lobby-wall.jpg');
});

test('canos de metal nos cantos e em cima das paredes do lobby', () => {
  const builder = read('src/js/components/lobby/lobby-builder.js');
  assert.match(builder, /addPipes\(parent, frame\);\n\}/);
  assert.match(builder, /window\.lobbyMetal\?\.ATTRIBUTE/);
});
