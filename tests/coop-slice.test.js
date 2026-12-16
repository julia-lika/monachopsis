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

test('slice fase 2: a jaula espera o repelente e então prende o explorador', () => {
  const world = sliceWorld(2);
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

test('slice fase 2: sem o repelente, a jaula vem depois do tempo de reserva', () => {
  const world = sliceWorld(2);
  enter(world);
  const fallback = SLICE.script[2].find((step) => step.kind === 'cage').fallbackS * 1000;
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

test('slice: a IA com aprendizado escolhe onde cortar e aprende com a jogada', () => {
  const agent = createAgent({ random: seededRandom(3), epsilon: 0 });
  const world = sliceWorld(2, null, agent);
  enter(world);
  const events = run(world, 0, 40000);
  const choices = events.filter((e) => e.type === 'decision' && e.allowed);
  assert.ok(choices.length >= 1, 'pelo menos um corte escolhido pela IA');
  choices.forEach((e) => {
    const def = RL_ACTIONS.find((a) => a.id === e.action);
    assert.ok(def?.band, e.action);
  });
  // A jaula continua no roteiro e a IA aprende com a jogada anterior.
  world.flag('repellent');
  const later = run(world, 40200, 90000);
  assert.ok([...events, ...later].some((e) => e.type === 'learned'));
  assert.ok(Object.keys(agent.table()).length > 0);
});

test('slice: o ponto de save fica no começo do caminho, protegido da IA, nas duas fases', () => {
  [1, 2].forEach((phase) => {
    const world = sliceWorld(phase);
    const { maze, doorCandidates, door, itemCells } = world.state;
    const cells = slicePathCells(maze, doorCandidates[door]);
    assert.ok(cells.save);
    const path = shortestPath(maze, { x: 1, z: 1 }, doorCandidates[door]);
    const index = path.findIndex((step) => step.x === cells.save.x && step.z === cells.save.z);
    assert.ok(index > 0 && index < path.length / 2);
    assert.ok(itemCells.some((item) => item.x === cells.save.x && item.z === cells.save.z));
    [cells.repellent, cells.water].forEach((cell) => assert.ok(cell.x !== cells.save.x || cell.z !== cells.save.z));
  });
});
