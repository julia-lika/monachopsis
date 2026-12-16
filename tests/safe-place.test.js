import test from 'node:test';
import assert from 'node:assert/strict';
import { generateQuantumMap } from '../src/js/map-generator.js';
import { isOpenBlock, pickSafePlace, safePlaceArea, safePlaceScale } from '../src/js/safe-place.js';

test('o lugar seguro cabe no bloco livre e embaixo do teto', () => {
  // Backrooms: bloco 5 x 5 de 1,05 m e teto de 2,8 m.
  const backrooms = safePlaceScale(5, 1.05, 2.8);
  assert.ok(backrooms * 4 <= 2.6 + 1e-9);
  assert.ok(backrooms * 4.82 <= 5 * 1.05);
  // Poolrooms: células de 1,8 m e paredes de 8,4 m: tamanho original.
  assert.equal(safePlaceScale(5, 1.8, 8.4), 1);
  // Bloco 3 x 3 nas Backrooms: menor, mas ainda cabe.
  assert.ok(safePlaceScale(3, 1.05, 2.8) * 4.82 <= 3 * 1.05);
});

test('todo andar tem um lugar seguro em bloco livre, longe da entrada e das portas', () => {
  for (const bits of ['010110101100', '111111111111', '000000000000', '101010101010', '011001100110', '110011001100']) {
    const map = generateQuantumMap(bits);
    const avoid = [{ x: 1, z: 1 }, { x: 2, z: 1 }, { x: 1, z: 2 }, ...map.doorCandidates];
    const place = pickSafePlace(map.maze, { seed: bits, avoid });
    assert.ok(place, `sem lugar seguro em ${bits}`);
    assert.ok(isOpenBlock(map.maze, place, Math.floor(place.span / 2)));
    const area = safePlaceArea(place, place.span);
    avoid.forEach((cell) => assert.ok(!area.some((c) => c.x === cell.x && c.z === cell.z)));
    // O mesmo andar sorteia sempre o mesmo lugar.
    assert.deepEqual(pickSafePlace(map.maze, { seed: bits, avoid }), place);
  }
});
