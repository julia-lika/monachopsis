import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { frameParts, boxesToArrays, DOOR_BOX, WINDOW_BOX } from '../src/js/coop/operator-frame.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('o batente do operador é próprio: nada do modelo antigo no jogo', () => {
  assert.ok(!existsSync(new URL('src/assets/models/operator-doorframe.glb', root)));
  ['src/js/coop/operator-corridor.js', 'src/js/vr-performance.js', 'src/assets/README.md',
    'docs/semanas/semana-3/assets.mdx', 'docs/static/interativos/assets-3d.html'].forEach((file) => {
    const text = read(file);
    assert.doesNotMatch(text, /operator-doorframe|ENV_MOD_Office|fnaf-3-windows|manielp68/, file);
  });
  assert.match(read('src/js/coop/operator-corridor.js'), /buildOperatorFrame\(\)/);
});

test('as peças do batente ficam dentro das caixas que recortam a parede (com trilhos e caixa da guilhotina do lado do corredor)', () => {
  const parts = frameParts();
  assert.ok(parts.some((p) => p.part === 'door') && parts.some((p) => p.part === 'window'));
  parts.forEach(({ part, min, max }) => {
    for (let i = 0; i < 3; i += 1) assert.ok(max[i] > min[i], `${part} ${i}`);
    if (part !== 'window') return;
    // Janela: só o parapeito e as mãos-francesas saem um pouco da caixa.
    assert.ok(min[0] >= WINDOW_BOX.min[0] - 0.05 && max[0] <= WINDOW_BOX.max[0] + 0.05);
    assert.ok(min[1] >= WINDOW_BOX.min[1] - 0.21 && max[1] <= WINDOW_BOX.max[1] + 0.001);
  });
  // Vão da porta (caixa menos 4 cm) livre para passar: nada do batente no meio.
  const free = parts.filter((p) => p.part === 'door' && p.max[1] < 2 && p.min[0] < 0.6 && p.max[0] > -0.6);
  assert.deepEqual(free, []);
  assert.ok(DOOR_BOX.max[1] > 2.1 && DOOR_BOX.max[0] - DOOR_BOX.min[0] > 1.4);
});

test('a geometria do batente é leve (poucos vértices, uma malha por material)', () => {
  const { position, index } = boxesToArrays(frameParts());
  assert.ok(position.length / 3 < 6000, `${position.length / 3} vértices`);
  assert.equal(index.length % 3, 0);
});
