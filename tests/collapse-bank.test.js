import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCollapseSource, parseCollapseBank, collapseOrigin } from '../src/js/collapse-bank.js';
import { createCoopWorld } from '../src/js/coop/coop-world.js';
import { seededRandom } from '../src/js/coop/coop-rl.js';

const BANK = parseCollapseBank(JSON.parse(readFileSync(new URL('../src/data/collapse-bank.json', import.meta.url), 'utf8')));

test('o banco do colapso tem os 8 circuitos com um resultado por shot', () => {
  assert.deepEqual(Object.keys(BANK.circuits).sort(), ['coin', 'split-85', 'split-90', 'split-95', 'wall-80', 'wall-85', 'wall-90', 'wall-95']);
  Object.values(BANK.circuits).forEach((c) => assert.ok(c.shots >= 1000, c.id));
  assert.throws(() => parseCollapseBank({ version: 1, bit_order: 'qubit0-first', circuits: [] }));
});

test('cada colapso consome o próximo resultado medido, na ordem do banco', () => {
  const source = createCollapseSource({ bank: BANK, random: () => 0 });
  const seq = BANK.circuits['wall-85'].outcomes;
  const got = Array.from({ length: 20 }, () => source.single(0.85));
  got.forEach((out, index) => {
    assert.equal(out.quantum.shot, index);
    assert.equal(out.wall, seq[index] === '1');
  });
  // Chance arredondada para o nível gravado mais perto (0.87 -> wall-85, 0.93 -> wall-95).
  assert.equal(source.single(0.87).quantum.circuit, 'wall-85');
  assert.equal(source.single(0.93).quantum.circuit, 'wall-95');
  // Parede certa (p = 1): sem superposição, nada a medir.
  assert.deepEqual(source.single(1), { wall: true, quantum: null });
});

test('parede dividida: 2 qubits emaranhados escolhem A, B ou passagem, nunca os dois', () => {
  const source = createCollapseSource({ bank: BANK, random: () => 0 });
  const places = Array.from({ length: 400 }, () => source.split(0.95));
  places.forEach((out) => {
    assert.ok(['10', '01', '00'].includes(out.quantum.bits));
    assert.equal(out.place, { 10: 0, '01': 1, '00': -1 }[out.quantum.bits]);
  });
  const a = places.filter((o) => o.place === 0).length;
  const b = places.filter((o) => o.place === 1).length;
  assert.ok(a > 100 && b > 100, `A ${a}, B ${b}`);
  // Parede certa entre dois lugares: só o qubit em H decide o lado.
  assert.equal(source.split(1).quantum.circuit, 'coin');
});

test('sem banco, o plano B clássico usa as mesmas chances', () => {
  const source = createCollapseSource({ random: () => 0.9 });
  assert.equal(source.single(0.85).wall, false);
  assert.equal(source.split(0.95).place, 1);
  assert.equal(collapseOrigin(null), 'sorteio clássico');
  assert.equal(source.stats.classical, 2);
});

test('no duo, o colapso da parede da IA sai do banco quântico', () => {
  const collapse = createCollapseSource({ bank: BANK, random: seededRandom(4) });
  const world = createCoopWorld({ random: seededRandom(4), now: 0, floor: 1, collapse });
  world.setExplorer({ x: 1, z: 1, dirX: 1, dirZ: 0 }, null, { sanity: 100 });
  world.startClock(0);
  const events = [];
  for (let at = 0; at <= 60000; at += 200) events.push(...world.update(at));
  const collapsed = events.filter((e) => e.type === 'collapsed');
  assert.ok(collapsed.length > 0);
  collapsed.forEach((e) => assert.ok(e.quantum?.circuit, JSON.stringify(e)));
  assert.equal(world.state.stats.quantum, collapsed.length);
});
