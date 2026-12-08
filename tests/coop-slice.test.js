import test from 'node:test';
import assert from 'node:assert/strict';
import { SLICE, createCoopWorld, phaseKind, shortestPath } from '../src/js/coop/coop-world.js';
import { seededRandom } from '../src/js/coop/coop-rl.js';
import { sliceSummary } from '../src/js/coop/coop-host.js';
import { slicePathCells } from '../src/js/coop/slice-path.js';

// Vertical slice: 2 fases, IA roteirizada, sempre a mesma semente.
function sliceWorld(floor = 1, roll = null) {
  const random = roll == null ? seededRandom(SLICE.seed) : () => roll;
  const draw = seededRandom(SLICE.seed);
  const drawBits = () => Array.from({ length: 12 }, () => (draw() < 0.5 ? '0' : '1')).join('');
  return createCoopWorld({ drawBits, random, now: 0, floor, slice: true });
}

function enter(world, at = 0) {
  world.setExplorer({ x: 1, z: 1, dirX: 1, dirZ: 0 }, null, { sanity: 100 });
  world.startClock(at);
}

function run(world, from, to, step = 200) {
  const events = [];
  for (let at = from; at <= to; at += step) events.push(...world.update(at));
  return events;
}

test('slice tem 2 fases e depois a sala do operador', () => {
  const world = sliceWorld(0);
  assert.equal(world.state.phases, 2);
  assert.equal(world.snapshot().slice, true);
  assert.equal(world.snapshot().phases, 2);
  assert.equal(phaseKind(3, 2), 'arrival');
  assert.equal(phaseKind(3), 'phase');
});

test('slice: a porta de cada fase é a de distância mais perto do alvo', () => {
  [1, 2].forEach((floor) => {
    const world = sliceWorld(floor);
    const { maze, doorCandidates, door } = world.state;
    const off = doorCandidates.map((cell) => Math.abs((shortestPath(maze, { x: 1, z: 1 }, cell)?.length ?? Infinity) - SLICE.doorTarget[floor]));
    assert.equal(off[door], Math.min(...off));
  });
});

test('slice fase 1: primeiro corte sempre vira parede, o segundo ensina a varredura', () => {
  const world = sliceWorld(1, 0.99);
  enter(world);
  assert.equal(run(world, 0, 3800).filter((e) => e.type === 'warn').length, 0);
  const first = run(world, 4000, 4000);
  assert.ok(first.some((e) => e.type === 'warn' && e.kind === 'block' && e.p === 1));
  // Mesmo com o sorteio alto (0.99), p = 1 colapsa em parede.
  const collapse = run(world, 4200, 9200);
  assert.ok(collapse.some((e) => e.type === 'collapsed' && e.outcome === 'wall'));
  const second = run(world, 9400, 12000);
  assert.ok(second.some((e) => e.type === 'tutorial' && e.kind === 'scan'));
  const scan = world.scan(13000);
  assert.ok(scan.ok);
  assert.ok(scan.events.some((e) => e.type === 'cancelled'));
  // Roteiro acabou: a IA não joga mais nesta fase.
  assert.equal(run(world, 13200, 60000, 1000).filter((e) => e.type === 'warn').length, 0);
});

test('slice fase 2: a jaula espera o repelente e então prende o explorador', () => {
  const world = sliceWorld(2);
  enter(world);
  assert.equal(run(world, 0, 10000).filter((e) => e.type === 'warn').length, 0);
  world.flag('repellent');
  const events = run(world, 10200, 16000);
  assert.ok(events.some((e) => e.type === 'warn' && e.kind === 'cage'));
  assert.ok(events.some((e) => e.type === 'trapped'));
  assert.ok(world.state.cage);
});

test('slice fase 2: sem o repelente, a jaula vem depois do tempo de reserva', () => {
  const world = sliceWorld(2);
  enter(world);
  const fallback = SLICE.script[2][0].fallbackS * 1000;
  const events = run(world, 0, fallback + 6000);
  assert.ok(events.some((e) => e.type === 'warn' && e.kind === 'cage'));
});

test('slice: o resumo soma as fases e formata o tempo', () => {
  const summary = sliceSummary([
    { moves: 2, scans: 1, cages: 0, collapses: { wall: 1, passage: 0 } },
    { moves: 2, scans: 0, cages: 1, collapses: { wall: 2, passage: 0 } },
  ], 185.4);
  assert.deepEqual(summary, { moves: 4, walls: 3, scans: 1, cages: 1, seconds: 185, time: '3:05' });
});

test('slice: a lata e a garrafa ficam no caminho e a IA não corta em cima delas', () => {
  const world = sliceWorld(2);
  const { maze, doorCandidates, door, itemCells } = world.state;
  const cells = slicePathCells(maze, doorCandidates[door]);
  assert.ok(cells);
  const path = shortestPath(maze, { x: 1, z: 1 }, doorCandidates[door]);
  [cells.repellent, cells.water].forEach((cell) => {
    assert.ok(path.some((step) => step.x === cell.x && step.z === cell.z));
    assert.ok(itemCells.some((item) => item.x === cell.x && item.z === cell.z));
  });
});

test('slice: fase 1 nas Backrooms e fase 2 nas Poolrooms', () => {
  assert.equal(sliceWorld(1).snapshot().theme, 'backrooms');
  assert.equal(sliceWorld(2).snapshot().theme, 'poolrooms');
  assert.equal(sliceWorld(0).snapshot().theme, 'backrooms');
  assert.equal(createCoopWorld({ floor: 2 }).snapshot().theme, 'backrooms');
});
