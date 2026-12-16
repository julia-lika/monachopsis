import test from 'node:test';
import assert from 'node:assert/strict';
import { SLICE, createCoopWorld, doorSide, phaseKind, shortestPath, sideDoor } from '../src/js/coop/coop-world.js';
import { seededRandom } from '../src/js/coop/coop-rl.js';
import { bankBitsDrawer, sliceSummary } from '../src/js/coop/coop-host.js';
import { slicePathCells } from '../src/js/coop/slice-path.js';
import { RL_ACTIONS, createAgent } from '../src/js/coop/coop-rl.js';
import { measureFromBank, parseBank } from '../src/js/quantum-bank.js';
import { readFileSync } from 'node:fs';

const BANK = parseBank(JSON.parse(readFileSync(new URL('../src/data/quantum-bank.json', import.meta.url), 'utf8')));

// Vertical slice: 2 fases (uma de cada mapa), roteiro com IA que aprende, sempre
// a mesma semente, e labirintos das medições quânticas gravadas (como no jogo).
function sliceWorld(floor = 1, roll = null, agent = undefined) {
  const random = roll == null ? seededRandom(SLICE.seed) : () => roll;
  const draw = bankBitsDrawer(BANK, seededRandom(SLICE.seed ^ 0x5bd1e995), measureFromBank);
  const drawBits = (n) => draw(n).bitstring;
  return createCoopWorld({ drawBits, random, now: 0, floor, slice: true, ...(agent ? { agent } : {}) });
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

test('slice tem 2 fases (uma de cada mapa) e depois a sala do operador', () => {
  const world = sliceWorld(0);
  assert.equal(world.state.phases, 2);
  assert.equal(world.snapshot().slice, true);
  assert.equal(world.snapshot().phases, 2);
  assert.equal(phaseKind(3, 2), 'arrival');
  assert.equal(phaseKind(2, 2), 'phase');
  assert.deepEqual([1, 2].map((floor) => sliceWorld(floor).state.theme), ['poolrooms', 'backrooms']);
});

test('a saída fica do outro lado do mapa e muda de lado a cada fase', () => {
  assert.deepEqual([1, 2, 3, 4].map(doorSide), ['leste', 'sul', 'canto', 'leste']);
  // Posições de teste num mapa 23 x 23: uma de cada lado e uma perto do nascimento.
  const cells = [{ x: 3, z: 2 }, { x: 21, z: 14 }, { x: 14, z: 21 }, { x: 21, z: 21 }];
  assert.deepEqual([1, 2, 3].map((floor) => sideDoor(cells, floor, 23)), [1, 2, 3]);
  [1, 2].forEach((floor) => {
    const world = sliceWorld(floor);
    const { doorCandidates, door, size } = world.state;
    const cell = doorCandidates[door];
    if (doorCandidates.some((c) => c.x + c.z >= size)) assert.ok(cell.x + cell.z >= size, `fase ${floor}: ${cell.x},${cell.z}`);
    assert.ok(shortestPath(world.state.maze, { x: 1, z: 1 }, cell).length > 20, 'longe do nascimento');
  });
});

test('slice fase 1: a primeira jogada é da IA, com aviso longo e a dica da varredura', () => {
  const world = sliceWorld(1);
  enter(world);
  assert.equal(run(world, 0, SLICE.firstMoveMs - 200).filter((e) => e.type === 'decision').length, 0);
  const events = run(world, SLICE.firstMoveMs, 40000);
  const warn = events.find((e) => e.type === 'warn');
  assert.ok(warn, 'a IA jogou');
  assert.equal(warn.ms, SLICE.firstWarnMs);
  assert.ok(events.some((e) => e.type === 'tutorial' && e.kind === 'scan'));
  assert.ok(events.filter((e) => e.type === 'decision').every((e) => e.allowed), 'toda decisão é da IA');
});

test('slice: a varredura desfaz a lição e a IA volta a decidir', () => {
  const world = sliceWorld(1);
  enter(world);
  let at = 0;
  let events = [];
  while (at < 40000 && !events.some((e) => e.type === 'tutorial')) { at += 200; events = world.update(at); }
  const scan = world.scan(at + 1000);
  assert.ok(scan.ok);
  assert.ok(scan.events.some((e) => e.type === 'cancelled'));
  const after = run(world, at + 1200, at + 20000);
  assert.ok(after.some((e) => e.type === 'decision' && e.allowed), 'IA decide de novo depois da lição');
});

test('slice fase 2: o único roteiro é o partygoer, quando ele pega o repelente', () => {
  const world = sliceWorld(2);
  enter(world);
  assert.equal(run(world, 0, 10000).filter((e) => e.type === 'visit').length, 0);
  world.flag('repellent');
  const events = run(world, 10200, 12000);
  const visit = events.filter((e) => e.type === 'visit');
  assert.equal(visit.length, 1);
  assert.equal(visit[0].reason, 'repellent');
  assert.equal(run(world, 12200, 60000).filter((e) => e.type === 'visit').length, 0, 'só uma vez');
  // Fase 1 (Poolrooms): sem visita.
  const pool = sliceWorld(1);
  enter(pool);
  pool.flag('repellent');
  assert.equal(run(pool, 0, 60000).filter((e) => e.type === 'visit').length, 0);
});

test('slice fase 2: sem o repelente, o partygoer vem depois do tempo de reserva', () => {
  const world = sliceWorld(2);
  enter(world);
  const events = run(world, 0, SLICE.visit.fallbackS * 1000 + 1000);
  assert.ok(events.some((e) => e.type === 'visit' && e.reason === 'tempo'));
});

test('slice: o resumo soma as fases e formata o tempo', () => {
  const summary = sliceSummary([
    { moves: 2, scans: 1, cages: 0, collapses: { wall: 1, passage: 0 }, learned: 3, quantum: 2 },
    { moves: 2, scans: 0, cages: 1, collapses: { wall: 2, passage: 0 }, learned: 4, quantum: 3 },
  ], 185.4);
  assert.deepEqual(summary, { moves: 4, walls: 3, scans: 1, cages: 1, learned: 7, quantum: 5, seconds: 185, time: '3:05' });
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

test('slice: fase 1 nas Poolrooms e fase 2 nas Backrooms', () => {
  assert.equal(sliceWorld(1).snapshot().theme, 'poolrooms');
  assert.equal(sliceWorld(2).snapshot().theme, 'backrooms');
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

// Porta do lobby do explorador: com a sala examinada ele passa (com a posição
// enviada junto) e noclipa até a fase, como entre as fases; faltando peças, o
// aviso diz quais.
test('a porta do lobby do explorador noclipa até a fase ou mostra o que falta', async () => {
  const { readFileSync } = await import('node:fs');
  const phaseZero = readFileSync(new URL('../src/js/phase-zero.js', import.meta.url), 'utf8');
  assert.match(phaseZero, /if \(lobbyLocked\) elements\['backrooms-scene'\]\.emit\('coop-lobby-locked'\)/);
  assert.match(phaseZero, /coop\(\)\.sendPosition\?\.\(\);\s*coop\(\)\.send\(\{ t: 'stairs' \}\)/);
  // Sem atalho para o lobby: toda passagem que não é game over usa o noclip.
  assert.doesNotMatch(phaseZero, /message\.reason === 'stairs' && coop\(\)\?\.kind === 'lobby'/);
  assert.match(phaseZero, /if \(!sanity\) \{\s*floorPassage\(/);
});

// Quântico + aprendizado por reforço ao mesmo tempo (duo e vertical slice).
test('labirintos do duo e do slice vêm do banco quântico gravado, com a semente', () => {
  const a = bankBitsDrawer(BANK, seededRandom(7), measureFromBank);
  const b = bankBitsDrawer(BANK, seededRandom(7), measureFromBank);
  const first = a(1);
  assert.equal(first.recorded, true);
  assert.ok(first.bitstring in BANK.entries[0].counts, 'bitstring medido de verdade no andar 1');
  assert.equal(b(1).bitstring, first.bitstring, 'mesma semente, mesmo labirinto');
  // Sem banco: plano B clássico, ainda 12 bits.
  const fallback = bankBitsDrawer(null, seededRandom(7))(1);
  assert.equal(fallback.recorded, false);
  assert.match(fallback.bitstring, /^[01]{12}$/);
});

test('slice: a IA decide quando, qual jogada e onde (jaula inclusive), e aprende', () => {
  const agent = createAgent({ random: seededRandom(3), epsilon: 0 });
  const world = sliceWorld(2, null, agent);
  enter(world);
  const events = run(world, 0, 90000);
  const choices = events.filter((e) => e.type === 'decision');
  assert.ok(choices.length >= 1);
  assert.ok(choices.every((e) => Array.isArray(e.allowed) && e.values), 'toda decisão é da IA');
  assert.ok(choices.some((e) => e.allowed.includes('cage')), 'a jaula é uma opção da IA');
  assert.ok(events.some((e) => e.type === 'learned'));
  assert.ok(world.state.stats.cages <= SLICE.maxCages);
  assert.ok(world.state.stats.learned > 0);
});

test('slice: a IA para de jogar depois do limite de jogadas da fase', () => {
  const world = sliceWorld(1, null, createAgent({ random: seededRandom(5), epsilon: 0 }));
  enter(world);
  let at = 0;
  for (; at < 200000; at += 200) {
    world.update(at);
    if (world.state.pending.length) world.scan(at); // operador perfeito: tudo vira passagem
  }
  assert.ok(world.state.freeMoves <= SLICE.maxMoves[1], `${world.state.freeMoves} jogadas`);
});

test('slice: o lugar seguro fica no caminho, antes da lata, e o canteiro todo fica protegido da IA', () => {
  [1, 2].forEach((phase) => {
    const world = sliceWorld(phase);
    const { maze, doorCandidates, door, itemCells } = world.state;
    const cells = slicePathCells(maze, doorCandidates[door]);
    assert.ok(cells.save);
    const path = shortestPath(maze, { x: 1, z: 1 }, doorCandidates[door]);
    const index = path.findIndex((step) => step.x === cells.save.x && step.z === cells.save.z);
    const repellent = path.findIndex((step) => step.x === cells.repellent.x && step.z === cells.repellent.z);
    assert.ok(index > 0 && index < repellent);
    assert.equal(cells.saveArea.length, cells.save.span * cells.save.span);
    cells.saveArea.forEach((cell) => {
      assert.equal(maze[cell.z][cell.x], '.');
      assert.ok(itemCells.some((item) => item.x === cell.x && item.z === cell.z));
      [cells.repellent, cells.water].forEach((item) => assert.ok(item.x !== cell.x || item.z !== cell.z));
    });
  });
});

test('slice agressivo: parada há mais de maxIdleMs, a IA não pode esperar', () => {
  const world = sliceWorld(1, null, createAgent({ random: seededRandom(2), epsilon: 0, table: {} }));
  enter(world);
  const events = run(world, 0, 60000);
  const forced = events.filter((e) => e.type === 'decision' && !e.allowed.includes('wait'));
  assert.ok(forced.length > 0, 'houve decisão sem a opção de esperar');
  assert.ok(forced.every((e) => e.action !== 'wait'));
});
