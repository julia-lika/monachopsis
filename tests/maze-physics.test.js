import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cellToWorld,
  createMazeWorld,
  findPhaseTarget,
  findSuperposedWalls,
  isCellSolid,
  nextStepToward,
  pickFloorCells,
  resolveMove,
  worldToCell,
  isPointSolid,
} from '../src/js/maze-physics.js';
import { generateLobbyMap, generateQuantumMap } from '../src/js/map-generator.js';

const corridor = [
  '#####',
  '#.#.#',
  '#.#.#',
  '#...#',
  '#####',
].map((row) => [...row]);

test('converte células para o mundo e de volta', () => {
  const world = createMazeWorld(corridor);
  const center = cellToWorld(world, 1, 3);

  assert.deepEqual(worldToCell(world, center.x, center.z), { x: 1, z: 3 });
});

test('bloqueia o movimento contra uma parede e permite deslizar no outro eixo', () => {
  const world = createMazeWorld(corridor);
  const start = cellToWorld(world, 1, 2);
  const moved = resolveMove(world, start, { x: 0.6, z: 0.3 });

  assert.equal(moved.x, start.x);
  assert.ok(Math.abs(moved.z - (start.z + 0.3)) < 1e-9);
});

test('paredes superpostas só ficam atravessáveis depois de medidas como passagem', () => {
  const world = createMazeWorld(corridor, { superposed: [{ x: 2, z: 1, offset: 0 }] });

  assert.equal(isCellSolid(world, 2, 1, 0), true);
  world.collapsed.add('2,1');
  assert.equal(isCellSolid(world, 2, 1, 0), false);
  assert.equal(isCellSolid(world, 2, 2, 0), true);
});

test('phase shift encontra a célula livre logo após a parede', () => {
  const world = createMazeWorld(corridor);
  const target = findPhaseTarget(world, cellToWorld(world, 1, 1), { x: 1, z: 0.1 });

  assert.deepEqual(target.cell, { x: 3, z: 1 });
});

test('phase shift não dispara sem parede à frente nem através da borda', () => {
  const world = createMazeWorld(corridor);

  assert.equal(findPhaseTarget(world, cellToWorld(world, 1, 2), { x: 0, z: 1 }), null);
  assert.equal(findPhaseTarget(world, cellToWorld(world, 1, 1), { x: -1, z: 0 }), null);
});

test('o fantasma segue o caminho mais curto pelos corredores', () => {
  assert.deepEqual(nextStepToward(corridor, { x: 1, z: 1 }, { x: 3, z: 1 }), { x: 1, z: 2 });
  assert.deepEqual(nextStepToward(corridor, { x: 1, z: 1 }, { x: 1, z: 1 }), { x: 1, z: 1 });
});

test('escolhe paredes superpostas que ligam dois corredores no labirinto real', () => {
  const { maze } = generateQuantumMap('010110101100');
  const walls = findSuperposedWalls(maze, '010110101100');

  assert.ok(walls.length > 0 && walls.length <= 6);
  walls.forEach(({ x, z }) => assert.equal(maze[z][x], '#'));
  assert.deepEqual(walls, findSuperposedWalls(maze, '010110101100'));
});

test('sorteia itens em células livres sem repetir nem usar as excluídas', () => {
  const { maze } = generateQuantumMap('010110101100');
  const cells = pickFloorCells(maze, '010110101100', 4, [{ x: 1, z: 1 }]);
  const keys = new Set(cells.map(({ x, z }) => `${x},${z}`));

  assert.equal(cells.length, 4);
  assert.equal(keys.size, 4);
  assert.equal(keys.has('1,1'), false);
  cells.forEach(({ x, z }) => assert.equal(maze[z][x], '.'));
});

test('o jogador consegue sair de uma parede superposta que fechou sobre ele', () => {
  const world = createMazeWorld(corridor, { superposed: [{ x: 2, z: 1, offset: 0 }] });
  const inside = cellToWorld(world, 2, 1);
  const moved = resolveMove(world, inside, { x: 0.4, z: 0 }, 0.24, 0);

  assert.ok(moved.x > inside.x);
});

test('QPS e Almond Water sempre caem em células livres do Level 0', () => {
  ['010110101100', '000000000000', '111111111111', '101010101010', '111000111000', '001100110011'].forEach((bits) => {
    const map = generateQuantumMap(bits);
    const exclude = [{ x: 1, z: 1 }, { x: 2, z: 1 }, { x: 1, z: 2 }, map.stairs];
    const cells = pickFloorCells(map.maze, map.bitstring, 3, exclude);

    assert.equal(cells.length, 3, bits);
    cells.forEach(({ x, z }) => {
      assert.equal(map.maze[z][x], '.', `${bits} ${x},${z}`);
      assert.ok(!exclude.some((cell) => cell.x === x && cell.z === z), bits);
    });
  });
});

test('salto de fase não atravessa parede em superposição fechada', async () => {
  const { createMazeWorld, findPhaseTarget, phaseBlocker, cellToWorld } = await import('../src/js/maze-physics.js');
  const grid = () => [
    '#####',
    '#.#.#',
    '#####',
    '#####',
    '#####',
  ].map((row) => row.split(''));
  const plain = createMazeWorld(grid());
  assert.ok(findPhaseTarget(plain, cellToWorld(plain, 1, 1), { x: 1, z: 0 }));

  const quantum = createMazeWorld(grid(), { superposed: [{ x: 2, z: 1, offset: 0 }] });
  const from = cellToWorld(quantum, 1, 1);
  const closedAt = [...Array(200).keys()].map((i) => i * 0.1)
    .find((time) => phaseBlocker(quantum, from, { x: 1, z: 0 }, time) === 'superposed');
  assert.notEqual(closedAt, undefined);
  assert.equal(findPhaseTarget(quantum, from, { x: 1, z: 0 }, closedAt), null);
});

// Duo, corredor do operador: a fileira da fachada é 'F' (IA e mapas), mas para
// quem anda é chão do corredor; só a lâmina junto ao lobby é sólida.
test('o explorador chega rente à fachada do corredor e entra pela porta aberta', () => {
  const map = generateLobbyMap(undefined, { corridor: true });
  const world = createMazeWorld(map.maze);
  world.facade = { ...map.facade };
  const { wallZ, hallZ } = map.corridor;
  const doorCell = Math.round(map.corridor.doorCell);
  const facadeZ = cellToWorld(world, 0, wallZ).z - world.cellSize / 2;

  // Andando do meio do corredor em direção à porta (ainda fechada): para só na
  // lâmina da fachada, não mais a 1 m dela.
  let at = cellToWorld(world, 4, hallZ);
  for (let i = 0; i < 40; i += 1) at = resolveMove(world, at, { x: 0, z: -0.05 });
  assert.ok(at.z - facadeZ < map.facade.depth + 0.3, `parou a ${(at.z - facadeZ).toFixed(2)} m da fachada`);
  assert.equal(isPointSolid(world, cellToWorld(world, 4, wallZ).x, cellToWorld(world, 4, wallZ).z), false);
  assert.equal(isPointSolid(world, cellToWorld(world, 4, wallZ).x, facadeZ + 0.05), true);

  // Porta aberta (operator-corridor.js openDoorway): chega de lado, encosta na
  // fachada, desliza até o vão e entra no lobby.
  map.maze[wallZ][doorCell] = '.';
  const doorX = cellToWorld(world, map.corridor.doorCell, wallZ).x;
  world.passages = [{ door: true, z: wallZ, from: doorX - 0.45, to: doorX + 0.45 }];
  at = { x: doorX + 1.2, z: cellToWorld(world, 0, hallZ).z };
  for (let i = 0; i < 80; i += 1) {
    const toward = Math.sign(doorX - at.x) * Math.min(0.05, Math.abs(doorX - at.x));
    at = resolveMove(world, at, { x: toward, z: -0.05 });
  }
  assert.ok(at.z < facadeZ - 0.3, 'entrou na sala do operador');

  // Fora do vão a fachada continua fechada (sem buraco no lobby).
  at = cellToWorld(world, 3, wallZ);
  for (let i = 0; i < 40; i += 1) at = resolveMove(world, at, { x: 0, z: -0.05 });
  assert.ok(at.z > facadeZ, 'a parede ao lado da porta continua sólida');
});
