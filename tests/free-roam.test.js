import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FREE_ROAM_KEY,
  FREE_ROAM_MAPS,
  anyUnlocked,
  nextFreeRoamFloor,
  parseUnlocks,
  readUnlocks,
  unlockFreeRoam,
} from '../src/js/free-roam.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); },
    data,
  };
}

test('a exploração livre começa toda bloqueada e ignora lixo salvo', () => {
  assert.deepEqual(parseUnlocks(null), { backrooms: false, poolrooms: false, coop: false });
  assert.deepEqual(parseUnlocks('{nada'), { backrooms: false, poolrooms: false, coop: false });
  assert.deepEqual(parseUnlocks('{"backrooms":"sim","coop":true}'), { backrooms: false, poolrooms: false, coop: true });
  assert.equal(anyUnlocked(readUnlocks(memoryStorage())), false);
});

test('vencer libera o mapa jogado e fica salvo', () => {
  const storage = memoryStorage();
  unlockFreeRoam('poolrooms', storage);
  assert.deepEqual(readUnlocks(storage), { backrooms: false, poolrooms: true, coop: false });
  unlockFreeRoam('coop', storage);
  unlockFreeRoam('mapa-que-nao-existe', storage);
  assert.deepEqual(JSON.parse(storage.data[FREE_ROAM_KEY]), { backrooms: false, poolrooms: true, coop: true });
});

test('a porta do último andar volta para o primeiro', () => {
  assert.equal(FREE_ROAM_MAPS.backrooms.floors, 10);
  assert.equal(FREE_ROAM_MAPS.coop.floors, 5);
  assert.equal(nextFreeRoamFloor('backrooms', 1), 2);
  assert.equal(nextFreeRoamFloor('backrooms', 10), 1);
  // Duo: a fase 5 leva ao corredor do operador (andar 0), que volta à fase 1.
  assert.equal(nextFreeRoamFloor('coop', 5), 0);
  assert.equal(nextFreeRoamFloor('coop', 0), 1);
});

test('as vitórias do solo e do duo liberam a exploração e as criaturas ficam paralisadas', () => {
  const phaseZero = read('src/js/phase-zero.js');
  assert.match(phaseZero, /function escapeBackrooms\(\) \{[\s\S]*?unlockFreeRoam\(wonMap\)/);
  assert.match(read('src/js/coop/repellent-spray.js'), /coop\.sprayed = true;[\s\S]*?unlockFreeRoam\('coop'\)/);
  assert.match(read('src/js/coop/coop-host.js'), /host\.sprayed = true;[\s\S]*?unlockFreeRoam\('coop'\)/);
  assert.match(phaseZero, /window\.quantumPlayer\.frozen = free/);
  assert.match(read('src/js/components/quantum-ghost.js'), /if \(shared\.frozen\)/);
  assert.match(read('src/js/components/water-monster.js'), /window\.quantumPlayer\?\.frozen/);
  const html = read('src/index.html');
  ['backrooms', 'poolrooms', 'coop'].forEach((id) => assert.match(html, new RegExp(`data-explore="${id}"`)));
  assert.match(read('src/js/components/vr-start-menu.js'), /step === 'explore'/);
  // Corredor do operador na exploração do duo: partygoers paralisados.
  assert.match(phaseZero, /'operator-corridor', 'guest: true; frozen: true'/);
  assert.match(read('src/js/coop/operator-corridor.js'), /if \(this\.data\.frozen\) return \{ arrival: true, sprayed: false \}/);
  assert.match(read('src/js/components/quantum-map.js'), /window\.quantumPlayer\?\.freeRoamCorridor/);
});
