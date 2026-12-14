import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('a parede de armários do Project KV31 é leve para o headset', () => {
  const glb = readFileSync(new URL('src/assets/models/lobby-lockers.glb', root));
  assert.ok(glb.length < 512 * 1024);
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
  const vertices = json.meshes.flatMap((mesh) => mesh.primitives)
    .reduce((sum, primitive) => sum + json.accessors[primitive.attributes.POSITION].count, 0);
  assert.ok(vertices < 25000, `${vertices} vértices`);
  // Sem textura, como no modelo: só as cores dele.
  assert.ok(!json.images?.length);
  assert.match(read('src/index.html'), /id="lobby-lockers-model" src="assets\/models\/lobby-lockers\.glb"/);
});

test('lobby-metal.js carrega antes das peças que usam o metal', () => {
  const html = read('src/index.html');
  const at = (name) => html.indexOf(name);
  assert.ok(at('lobby/lobby-metal.js') > 0);
  ['lobby/lobby-furniture.js', 'components/entity-tv.js', 'components/quantum-map.js', 'coop/operator-lobby.js']
    .forEach((name) => assert.ok(at('lobby/lobby-metal.js') < at(name), name));
});

test('no solo, mesa do terminal, batente da saída e TV usam o metal', () => {
  assert.match(read('src/js/components/lobby/lobby-furniture.js'), /piece === 'metalTable' && this\.el\.lobbyMetal\) window\.lobbyMetal\?\.applyToObject/);
  assert.match(read('src/js/components/entity-tv.js'), /cabinet\.setAttribute\('material', \(this\.data\.metal && window\.lobbyMetal\?\.ATTRIBUTE\)/);
  const map = read('src/js/components/quantum-map.js');
  assert.match(map, /door_yellow_casing_r/);
  assert.doesNotMatch(map, /LOBBY_DOOR_CASING = new Set\([^)]*door_yellow_leaf/);
  // No duo e no vertical slice, o lobby segue nas Backrooms: nada de metal no operador.
  assert.doesNotMatch(read('src/js/coop/operator-lobby.js'), /lobbyMetal/);
});

test('o lobby inteiro é a sala de metal: tudo no cinza do modelo, sem textura', async () => {
  const { LOBBY_THEME, MAP_THEMES, mapTheme, KV31_GREY } = await import('../src/js/map-themes.js');
  assert.equal(mapTheme('lobby'), LOBBY_THEME);
  // Não aparece no menu de mapas.
  assert.ok(!Object.hasOwn(MAP_THEMES, 'lobby'));
  assert.equal(LOBBY_THEME.wallTexture, null);
  assert.equal(LOBBY_THEME.wallColor, KV31_GREY);
  assert.equal(LOBBY_THEME.floor.color, KV31_GREY);
  assert.equal(LOBBY_THEME.floor.src, '');
  assert.equal(LOBBY_THEME.ceiling.texture, '');
  assert.equal(LOBBY_THEME.superposedTexture, '');
  // color_12568524 do modelo (0,416 linear) em sRGB.
  assert.equal(KV31_GREY, '#adabab');
  assert.match(read('src/js/components/map-theme.js'), /textured: Boolean\(theme\.ceiling\.texture\)/);
});

test('teto em grade, armários e canos de metal no lobby', () => {
  const builder = read('src/js/components/lobby/lobby-builder.js');
  assert.match(builder, /if \(!metal\) return;\n  addCeilingGrid\(parent, frame\);\n  addLockers\(parent, frame\);\n  addPipes\(parent, frame\);\n  addFeatureLights\(parent, frame\);\n\}/);
  assert.match(builder, /window\.lobbyMetal\?\.ATTRIBUTE/);
});

test('lobby na penumbra, com luz só nas partes importantes', async () => {
  const { LOBBY_THEME } = await import('../src/js/map-themes.js');
  const { LOBBY_LIGHTS } = await import('../src/js/content/lobby-content.js');
  assert.ok(LOBBY_THEME.ambient.intensity <= 0.1);
  assert.ok(LOBBY_THEME.hemisphere.intensity <= 0.1);
  assert.equal(LOBBY_THEME.fixtures.intensity, 0);
  const names = LOBBY_LIGHTS.map((light) => light.name);
  ['computador', 'estacao-qlink', 'estacao-visor', 'estacao-qps', 'parede-ciano', 'parede-roxa', 'saida', 'tv-entidade']
    .forEach((name) => assert.ok(names.includes(name), name));
  // Fita no escuro: as luzes do lobby não são da fita, então ela as apaga.
  assert.doesNotMatch(read('src/js/components/lobby/lobby-builder.js'), /userData\.training/);
});

test('só o lobby do solo é a sala de metal; duo e vertical slice seguem nas Backrooms', async () => {
  const { themeForFloor } = await import('../src/js/map-themes.js');
  assert.equal(themeForFloor({ map: 'backrooms', floor: 0, solo: true }), 'lobby');
  assert.equal(themeForFloor({ map: 'backrooms', floor: 0, solo: false }), 'backrooms');
  assert.match(read('src/js/components/quantum-map.js'), /metal: this\.theme\.id === 'lobby'/);
  assert.match(read('src/js/components/quantum-map.js'), /this\.mapInfo\?\.lobby && this\.theme\.id === 'lobby'/);
});
