import test from 'node:test';
import assert from 'node:assert/strict';
import { SLICE, createCoopWorld, doorSide, phaseKind, shortestPath, sideDoor } from '../src/js/coop/coop-world.js';
import { seededRandom } from '../src/js/coop/coop-rl.js';
import { sliceSummary } from '../src/js/coop/coop-host.js';
import { slicePathCells } from '../src/js/coop/slice-path.js';

// Vertical slice: 3 fases, IA roteirizada, sempre a mesma semente.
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

test('slice tem 3 fases (duas nas Poolrooms) e depois a sala do operador', () => {
  const world = sliceWorld(0);
  assert.equal(world.state.phases, 3);
  assert.equal(world.snapshot().slice, true);
  assert.equal(world.snapshot().phases, 3);
  assert.equal(phaseKind(4, 3), 'arrival');
  assert.equal(phaseKind(3, 3), 'phase');
  assert.deepEqual([1, 2, 3].map((floor) => sliceWorld(floor).state.theme), ['poolrooms', 'poolrooms', 'backrooms']);
});

test('slice fase 2 (Poolrooms): dois cortes da IA e nenhuma jaula', () => {
  const world = sliceWorld(2, 0.5);
  enter(world);
  const events = run(world, 0, 60000);
  const warns = events.filter((e) => e.type === 'warn');
  assert.equal(warns.length, 2, JSON.stringify(warns));
  assert.ok(warns.every((e) => e.kind === 'block'));
});

test('a saída fica do outro lado do mapa e muda de lado a cada fase', () => {
  assert.deepEqual([1, 2, 3, 4].map(doorSide), ['leste', 'sul', 'canto', 'leste']);
  // Posições de teste num mapa 23 x 23: uma de cada lado e uma perto do nascimento.
  const cells = [{ x: 3, z: 2 }, { x: 21, z: 14 }, { x: 14, z: 21 }, { x: 21, z: 21 }];
  assert.deepEqual([1, 2, 3].map((floor) => sideDoor(cells, floor, 23)), [1, 2, 3]);
  [1, 2, 3].forEach((floor) => {
    const world = sliceWorld(floor);
    const { doorCandidates, door, size } = world.state;
    const cell = doorCandidates[door];
    if (doorCandidates.some((c) => c.x + c.z >= size)) assert.ok(cell.x + cell.z >= size, `fase ${floor}: ${cell.x},${cell.z}`);
    assert.ok(shortestPath(world.state.maze, { x: 1, z: 1 }, cell).length > 20, 'longe do nascimento');
  });
});

test('slice fase 1: primeiro corte sempre vira parede, o segundo ensina a varredura', () => {
  const world = sliceWorld(1, 0.99);
  enter(world);
  assert.equal(run(world, 0, 2800).filter((e) => e.type === 'warn').length, 0);
  const first = run(world, 3000, 3000);
  assert.ok(first.some((e) => e.type === 'warn' && e.kind === 'block' && e.p === 1));
  // Mesmo com o sorteio alto (0.99), p = 1 colapsa em parede.
  const collapse = run(world, 3200, 7200);
  assert.ok(collapse.some((e) => e.type === 'collapsed' && e.outcome === 'wall'));
  const second = run(world, 7400, 9400);
  assert.ok(second.some((e) => e.type === 'tutorial' && e.kind === 'scan'));
  const scan = world.scan(11000);
  assert.ok(scan.ok);
  assert.ok(scan.events.some((e) => e.type === 'cancelled'));
  // Roteiro acabou: a IA não joga mais nesta fase.
  assert.equal(run(world, 11200, 60000, 1000).filter((e) => e.type === 'warn').length, 0);
});

test('slice fase 3: a jaula espera o repelente e então prende o explorador', () => {
  const world = sliceWorld(3);
  enter(world);
  // Antes da lata só vem o corte da entrada; a jaula espera.
  const before = run(world, 0, 14000).filter((e) => e.type === 'warn');
  assert.ok(before.every((e) => e.kind === 'block'), JSON.stringify(before));
  world.flag('repellent');
  const events = run(world, 14200, 22000);
  assert.ok(events.some((e) => e.type === 'warn' && e.kind === 'cage'));
  assert.ok(events.some((e) => e.type === 'trapped'));
  assert.ok(world.state.cage);
});

test('slice fase 3: sem o repelente, a jaula vem depois do tempo de reserva', () => {
  const world = sliceWorld(3);
  enter(world);
  const fallback = SLICE.script[3].find((step) => step.kind === 'cage').fallbackS * 1000;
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
  const world = sliceWorld(3);
  const { maze, doorCandidates, door, itemCells } = world.state;
  const cells = slicePathCells(maze, doorCandidates[door]);
  assert.ok(cells);
  const path = shortestPath(maze, { x: 1, z: 1 }, doorCandidates[door]);
  [cells.repellent, cells.water].forEach((cell) => {
    assert.ok(path.some((step) => step.x === cell.x && step.z === cell.z));
    assert.ok(itemCells.some((item) => item.x === cell.x && item.z === cell.z));
  });
});

test('slice: fases 1 e 2 nas Poolrooms e fase 3 nas Backrooms', () => {
  assert.equal(sliceWorld(1).snapshot().theme, 'poolrooms');
  assert.equal(sliceWorld(2).snapshot().theme, 'poolrooms');
  assert.equal(sliceWorld(3).snapshot().theme, 'backrooms');
  assert.equal(sliceWorld(0).snapshot().theme, 'backrooms');
  assert.equal(createCoopWorld({ floor: 2 }).snapshot().theme, 'backrooms');
});

// Trava do lobby do explorador: não abre sozinha; o operador e o explorador
// veem quais peças da sala ainda faltam examinar.
test('a trava do lobby lista as peças que o operador ainda não examinou', async () => {
  const { TUTORIAL_TEXT, EXAMINE_LABELS, missingText } = await import('../src/js/content/coop-guide-content.js');
  const { readFileSync } = await import('node:fs');
  assert.deepEqual(Object.keys(EXAMINE_LABELS), ['qps', 'desk', 'door', 'panel', 'scan', 'mic']);
  assert.equal(missingText(['scan', 'mic']), 'varredura, microfone');
  assert.match(TUTORIAL_TEXT.waitOperator({ done: 4, total: 6, missing: ['scan', 'mic'] }), /4\/6[\s\S]*Falta ele ver: varredura, microfone/);
  assert.match(TUTORIAL_TEXT.missing({ done: 5, total: 6, missing: ['panel'] }), /FALTA EXAMINAR \(5\/6\): painel da porta/);
  const host = readFileSync(new URL('../src/js/coop/coop-host.js', import.meta.url), 'utf8');
  assert.doesNotMatch(host, /LOBBY_LOCK_MAX_MS|lockSince/);
  assert.match(host, /host\.examined = \{ done, total, ok, missing: list \}/);
  const tutorial = readFileSync(new URL('../src/js/coop/coop-tutorial.js', import.meta.url), 'utf8');
  assert.match(tutorial, /host\.setExamined\(done, total, missing\)/);
  // Olhar para a peça conta: a direção vem da pose do óculos (xr-hands), não do #player-head.
  assert.match(tutorial, /components\['xr-hands'\]\?\.head/);
});

// Porta do lobby do explorador: com a sala examinada ele passa na hora (sem
// fade e com a posição enviada junto); faltando peças, o aviso diz quais.
test('a porta do lobby do explorador passa na hora ou mostra o que falta', async () => {
  const { readFileSync } = await import('node:fs');
  const phaseZero = readFileSync(new URL('../src/js/phase-zero.js', import.meta.url), 'utf8');
  assert.match(phaseZero, /if \(lobbyLocked\) elements\['backrooms-scene'\]\.emit\('coop-lobby-locked'\)/);
  assert.match(phaseZero, /coop\(\)\.sendPosition\?\.\(\);\s*coop\(\)\.send\(\{ t: 'stairs' \}\)/);
  assert.match(phaseZero, /message\.reason === 'stairs' && coop\(\)\?\.kind === 'lobby'\) \{\s*apply\(\);/);
});
