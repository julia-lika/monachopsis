// Modo duo (cooperativo assimétrico): o estado do mundo que o OPERADOR (host)
// controla e manda para o EXPLORADOR (VR ou desktop).
//
// História: o explorador sai do lobby dele (FASE 0, só com o Visor Zeta para
// pegar), atravessa 5 FASES e chega à SALA DO OPERADOR. Em cada fase o
// labirinto o encurrala: uma IA com aprendizado por reforço (coop-rl.js)
// escolhe as jogadas, e cada jogada é QUÂNTICA. O labirinto de cada fase nasce
// de uma medição gravada num computador quântico da IBM (drawBits, coop-host.js): as paredes ficam em
// superposição (às vezes entre dois lugares) e colapsam pela regra de Born em
// parede ou passagem. O operador vê as jogadas antes e pode gastar a VARREDURA,
// que mede antes da hora (colapsa em passagem) e desfaz a jaula. Sempre sobra
// um caminho até a porta e as jaulas se desfazem sozinhas: é invasivo, mas
// nunca impossível.
//
// Nada aqui toca no DOM: o mesmo código roda no operador e nos testes.
import { generateLobbyMap, generateQuantumMap } from '../map-generator.js';
import { RL_ACTIONS, createAgent, rlReward, rlState } from './coop-rl.js?v=ia3';
import { pickFloorCells } from '../maze-physics.js';
import { distanceToSector } from '../decoherence.js';
import { listRegions } from '../qubit-regions.js';
import { slicePathCells } from './slice-path.js?v=fita1';

export const COOP = {
  // Fases do labirinto (depois da última vem a sala do operador).
  phases: 5,
  // Primeira jogada da IA depois que o explorador entra na fase.
  firstMoveMs: 5000,
  // Intervalo entre jogadas: aperta a cada fase (IA agressiva: o operador
  // precisa varrer com frequência). Nunca abaixo de moveFloorMs.
  moveMinGapMs: 9500,
  moveGapStepMs: 1200,
  moveGapSpreadMs: 4000,
  moveFloorMs: 5500,
  // Jaula: some sozinha depois deste tempo (o explorador do duo não tem Salto de Fase).
  cageLifeMs: 17000,
  // Tempo esperado por fase (s): base + por fase. Passar muito disso faz a IA aliviar.
  targetBaseSeconds: 90,
  targetPerPhaseSeconds: 30,
  // Aviso (só para o operador) antes de a IA fechar um corredor.
  blockWarnMs: 5000,
  // Aviso antes de um cerco (jaula em volta do explorador).
  cageWarnMs: 6000,
  // A cada quantas jogadas a IA tenta um cerco.
  cageEvery: 2,
  // Paredes da IA se desfazem sozinhas depois de um tempo (o andar não trava).
  wallLifeMs: 60000,
  // Quantas paredes da IA podem ficar de pé ao mesmo tempo: fase + este extra
  // (até maxAiWalls). Com mais paredes o explorador fica encurralado.
  extraWalls: 1,
  maxAiWalls: 4,
  // Onde a IA corta o caminho: entre estes passos à frente do explorador.
  cutMinSteps: 3,
  cutMaxSteps: 9,
  scanCooldownMs: 14000,
  // IA adaptativa: quanto a dupla está indo bem (0 = começo, até skillMax).
  // Sobe quando a dupla passa rápido de fase com sanidade alta e desce quando
  // sofre. Com mais habilidade: jogadas mais frequentes, aviso mais curto para
  // o operador, colapsos mais certeiros, uma parede a mais, cerco desde a fase 1
  // e contra-ataque logo depois de uma varredura (enquanto ela recarrega).
  skillMax: 1.5,
  skillUp: 0.35,
  skillDown: 0.3,
  counterAfterScanMs: 3000,
  // A partir de que pressão a IA contra-ataca logo depois de uma varredura.
  counterPressure: 0.3,
  // Quanto tempo o explorador precisa ficar fora da jaula para ela sumir.
  escapeReleaseMs: 1500,
  // Na hora de descer, o explorador precisa estar perto da porta.
  stairsRadius: 2.5,
};

const COLUMN_LETTERS = 'ABC';
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function regionLabel(region) {
  return `${COLUMN_LETTERS[region.col] ?? '?'}${region.row + 1}`;
}

function key(x, z) {
  return `${x},${z}`;
}

// Região onde a célula está; numa linha de fronteira, a região mais próxima.
export function nearestRegion(regions, x, z) {
  let best = null;
  regions.forEach((region) => {
    const distance = distanceToSector(region, x, z);
    if (!best || distance < best.distance) best = { region, distance };
  });
  return best?.region || null;
}

// Caminho mais curto (BFS em 4 direções) de `from` até `to`; null se não houver.
export function shortestPath(maze, from, to) {
  const size = maze.length;
  const open = (x, z) => x > 0 && z > 0 && x < size - 1 && z < size - 1 && maze[z][x] !== '#';
  if (!open(from.x, from.z) || !open(to.x, to.z)) return null;
  const previous = new Map([[key(from.x, from.z), null]]);
  const queue = [from];
  while (queue.length) {
    const cell = queue.shift();
    if (cell.x === to.x && cell.z === to.z) {
      const path = [];
      for (let at = key(to.x, to.z); at; at = previous.get(at)) {
        const [x, z] = at.split(',').map(Number);
        path.unshift({ x, z });
      }
      return path;
    }
    DIRECTIONS.forEach(([dx, dz]) => {
      const next = { x: cell.x + dx, z: cell.z + dz };
      const id = key(next.x, next.z);
      if (!open(next.x, next.z) || previous.has(id)) return;
      previous.set(id, key(cell.x, cell.z));
      queue.push(next);
    });
  }
  return null;
}

// A IA escolhe onde cortar: um ponto do caminho entre cutMinSteps e cutMaxSteps
// à frente, fechado de parede a parede na perpendicular. Só vale um corte que
// ainda deixa outro caminho até a porta (a IA força desvio, não tranca o andar).
export function planBlock(maze, from, door, { protectedCells = [], band = [COOP.cutMinSteps, COOP.cutMaxSteps], all = false } = {}) {
  const path = shortestPath(maze, from, door);
  if (!path || path.length < band[0] + 3) return all ? [] : null;
  const banned = new Set(protectedCells.map((cell) => key(cell.x, cell.z)));
  const last = Math.min(band[1], path.length - 3);
  const options = [];
  for (let step = band[0]; step <= last; step += 1) {
    const cell = path[step];
    const next = path[step + 1];
    const along = { x: next.x - cell.x, z: next.z - cell.z };
    const across = { x: along.z, z: along.x };
    // Parede perpendicular ao caminho, até 2 células para cada lado.
    const cells = [cell];
    [1, -1].forEach((sign) => {
      for (let reach = 1; reach <= 2; reach += 1) {
        const x = cell.x + across.x * sign * reach;
        const z = cell.z + across.z * sign * reach;
        if (maze[z]?.[x] !== '.') break;
        cells.push({ x, z });
      }
    });
    if (cells.some((c) => banned.has(key(c.x, c.z)))) continue;
    const test = maze.map((row) => [...row]);
    cells.forEach((c) => { test[c.z][c.x] = '#'; });
    const detour = shortestPath(test, from, door);
    if (!detour) continue;
    // Prefere cortes estreitos que mais alongam o caminho.
    options.push({ cells, step, detour: detour.length - path.length, width: cells.length });
  }
  options.sort((a, b) => (b.detour - b.width) - (a.detour - a.width));
  return all ? options : options[0] || null;
}

// Caminho até a porta quando várias paredes entram juntas (as duas opções de
// uma superposição, por exemplo): só vale se ainda houver saída.
function stillOpen(maze, cells, from, door) {
  const test = maze.map((row) => [...row]);
  cells.forEach((c) => { test[c.z][c.x] = '#'; });
  return Boolean(shortestPath(test, from, door));
}

// Lado da saída em cada fase: 1 = leste (borda direita, abaixo do meio),
// 2 = sul (borda de baixo, à direita do meio), 3 = canto oposto ao do
// nascimento; da 4 em diante repete. O explorador nasce no canto (1, 1), então
// só valem as posições do outro lado da diagonal (x + z >= tamanho); entre
// elas vence a mais perto do ponto-alvo do lado da fase.
export const DOOR_SIDES = ['leste', 'sul', 'canto'];

export function doorSide(floor) {
  return DOOR_SIDES[(Math.max(1, floor) - 1) % DOOR_SIDES.length];
}

function sideTarget(side, size) {
  const edge = size - 2;
  const past = Math.round(size * 0.65);
  if (side === 'leste') return { x: edge, z: past };
  if (side === 'sul') return { x: past, z: edge };
  return { x: edge, z: edge };
}

export function sideDoor(candidates, floor, size = 23) {
  if (!candidates?.length) return 0;
  const target = sideTarget(doorSide(floor), size);
  const far = candidates.map((cell, index) => ({ cell, index })).filter(({ cell }) => cell.x + cell.z >= size);
  const pool = far.length ? far : candidates.map((cell, index) => ({ cell, index }));
  const gap = ({ cell }) => Math.hypot(cell.x - target.x, cell.z - target.z);
  return pool.reduce((best, item) => (gap(item) < gap(best) ? item : best)).index;
}

export function phaseKind(floor, phases = COOP.phases) {
  if (floor <= 0) return 'lobby';
  if (floor > phases) return 'arrival';
  return 'phase';
}

// VERTICAL SLICE (para quem joga o duo pela primeira vez; tempo em tools/slice-time.mjs):
// 2 fases, uma de cada mapa, e o final. O roteiro marca o tempo de cada
// momento (para cair na hora) e a IA com aprendizado por reforço escolhe onde
// cortar em cada corte comum (scriptedMove); o corte da varredura e a jaula
// ficam fixos:
//   fase 1 (Poolrooms): um corte que sempre colapsa em parede (o labirinto fecha) e, logo
//           depois, um corte com aviso longo para o operador aprender a VARREDURA;
//   fase 2 (Backrooms): o repelente está no caminho; pegou a lata (ou passou o tempo), a IA
//           cerca o explorador numa jaula e um partygoer vem pelo corredor do
//           operador ao mesmo tempo (operator-corridor.js). Depois, um último corte.
// `delayMs`: espera desde a entrada na fase (1ª jogada) ou desde o colapso anterior.
export const SLICE = {
  phases: 2,
  seed: 20261208,
  // A saída segue a mesma regra do duo normal (sideDoor): do outro lado do
  // mapa, mudando de lado a cada fase.
  // Uma fase de cada mapa: Poolrooms (nado e umibozu) e Backrooms, o pico (o
  // explorador desenha o tema; a IA e o labirinto são os mesmos).
  themes: { 1: 'poolrooms', 2: 'backrooms' },
  script: {
    1: [
      { kind: 'block', band: [4, 8], p: 1, warnMs: 4000, delayMs: 3000 },
      { kind: 'block', band: [3, 7], p: 1, warnMs: 10000, delayMs: 2000, tutorial: 'scan' },
    ],
    2: [
      // Logo na entrada, antes da lata: um corte que sempre fecha (desvio).
      { kind: 'block', band: [6, 10], p: 1, warnMs: 5000, delayMs: 2500 },
      { kind: 'cage', p: 1, warnMs: 5000, delayMs: 2000, after: 'repellent', fallbackS: 28 },
      { kind: 'block', band: [7, 11], p: 0.85, warnMs: 5000, delayMs: 2500 },
      // Nas Backrooms ele anda rápido (células de 1,05 m): os cortes miram mais à
      // frente para cair antes de ele passar.
      { kind: 'block', band: [6, 10], p: 0.85, warnMs: 5000, delayMs: 2500 },
    ],
  },
};

export function createCoopWorld({
  drawBits = () => '010110101100',
  random = Math.random,
  now = 0,
  floor = 0,
  agent = createAgent({ random }),
  slice = false,
} = {}) {
  const phaseCount = slice ? SLICE.phases : COOP.phases;
  const kindOf = (value) => phaseKind(value, phaseCount);
  const world = {
    slice,
    phases: phaseCount,
    // Slice: em que passo do roteiro a fase está e o que já aconteceu.
    script: [],
    scriptIndex: 0,
    theme: 'backrooms',
    flags: {},
    floor: 0,
    kind: 'lobby',
    bitstring: '',
    maze: [],
    size: 0,
    superposed: new Map(),
    regions: [],
    doorCandidates: [],
    itemCells: [],
    door: -1,
    measured: true,
    explorer: null,
    ghost: null,
    sanity: 100,
    pending: [],
    aiWalls: [],
    cage: null,
    moves: 0,
    nextMoveAt: now + COOP.firstMoveMs,
    lastScanAt: -Infinity,
    lastNow: now,
    phaseStartAt: null,
    pathLength: null,
    bestPath: null,
    progressAt: now,
    lastDecision: null,
    stats: null,
    skill: 0,
    version: 0,
  };

  function bump() {
    world.version += 1;
  }

  // Pressão da IA agora: a habilidade da dupla mais um bônus se esta fase está
  // indo rápido e com sanidade alta. Zero quando a dupla está sofrendo.
  function pressure(at = world.lastNow) {
    if (stuckSeconds(at) > 45 || world.sanity < 35) return 0;
    const seconds = phaseSeconds(at);
    const fast = seconds > 20 && seconds < targetSeconds() * 0.6 && world.sanity > 70 ? 0.3 : 0;
    return Math.max(0, Math.min(COOP.skillMax, world.skill + fast));
  }

  function gap() {
    const phase = Math.max(1, world.floor);
    const min = Math.max(COOP.moveFloorMs, COOP.moveMinGapMs - COOP.moveGapStepMs * (phase - 1));
    return (min + random() * COOP.moveGapSpreadMs) * (1 - 0.3 * Math.min(1, pressure()));
  }

  // Aviso para o operador: encurta com a pressão (menos tempo para reagir).
  function warnMs(base, at) {
    return Math.round(base * (1 - 0.35 * Math.min(1, pressure(at))));
  }

  // Habilidade da dupla, atualizada ao fim de cada fase.
  function rateFloor(at) {
    if (world.kind !== 'phase') return;
    const seconds = phaseSeconds(at);
    const target = targetSeconds();
    if (seconds > 0 && seconds < target * 0.8 && world.sanity > 50) world.skill += COOP.skillUp;
    else if (seconds > target * 1.5 || world.sanity < 30) world.skill -= COOP.skillDown;
    world.skill = Math.max(0, Math.min(COOP.skillMax, world.skill));
  }

  function targetSeconds() {
    return COOP.targetBaseSeconds + COOP.targetPerPhaseSeconds * Math.max(1, world.floor);
  }

  function freshStats() {
    return { moves: 0, collapses: { wall: 0, passage: 0 }, cages: 0, scans: 0, dodged: 0, rewards: 0 };
  }

  function loadFloor(nextFloor, bits, at) {
    const kind = kindOf(nextFloor);
    const map = kind === 'phase' ? generateQuantumMap(bits) : generateLobbyMap();
    world.floor = nextFloor;
    world.kind = kind;
    world.bitstring = map.bitstring;
    // No lobby o 'F' (móveis) e a parede de treino contam como parede para a IA.
    world.maze = map.maze.map((row) => [...row]);
    world.size = world.maze.length;
    world.superposed = new Map();
    world.regions = listRegions(world.size).map((region) => ({ ...region, label: regionLabel(region) }));
    world.doorCandidates = kind === 'phase' ? (map.doorCandidates || []) : [map.stairs];
    world.itemCells = kind === 'phase'
      ? pickFloorCells(map.maze, map.bitstring, 3, [{ x: 1, z: 1 }, { x: 2, z: 1 }, { x: 1, z: 2 }, map.stairs]).slice(1)
      : [];
    // A saída fica do outro lado do mapa (o explorador nasce no canto (1, 1)) e
    // muda de lado a cada fase: leste, sul, canto oposto (e de novo).
    world.door = kind === 'phase' ? sideDoor(world.doorCandidates, nextFloor, world.size) : 0;
    if (slice && kind === 'phase') {
      const onPath = slicePathCells(world.maze, world.doorCandidates[world.door]);
      if (onPath) world.itemCells.push(...[onPath.repellent, onPath.water, onPath.save].filter(Boolean));
    }
    world.theme = slice && kind === 'phase' ? (SLICE.themes[nextFloor] || 'backrooms') : 'backrooms';
    world.script = slice && kind === 'phase' ? (SLICE.script[nextFloor] || []) : [];
    world.scriptIndex = 0;
    world.flags = {};
    world.measured = true;
    world.pending = [];
    world.aiWalls = [];
    world.cage = null;
    world.moves = 0;
    world.nextMoveAt = at + COOP.firstMoveMs;
    world.lastScanAt = -Infinity;
    world.phaseStartAt = null;
    world.pathLength = null;
    world.bestPath = null;
    world.progressAt = at;
    world.lastDecision = null;
    world.stats = freshStats();
    bump();
  }

  function doorCell() {
    return world.doorCandidates[world.door];
  }


  // Quando vem a próxima jogada: no slice, a do roteiro (ou nunca, se acabou).
  function scheduleNext(at, fallback) {
    if (!slice) return fallback;
    const step = world.script[world.scriptIndex];
    return step ? at + step.delayMs : Infinity;
  }

  function explorerCell() {
    if (!world.explorer) return null;
    return { x: Math.round(world.explorer.x), z: Math.round(world.explorer.z) };
  }

  function nearExplorer(cells, radius = 1) {
    const here = explorerCell();
    if (!here) return false;
    return cells.some((cell) => Math.max(Math.abs(cell.x - here.x), Math.abs(cell.z - here.z)) <= radius);
  }

  function protectedCells() {
    const cells = [];
    const door = doorCell();
    if (door) cells.push(door);
    world.itemCells.forEach((cell) => cell && cells.push(cell));
    const here = explorerCell();
    if (here) {
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) cells.push({ x: here.x + dx, z: here.z + dz });
      }
    }
    return cells;
  }

  function labelAt(cell) {
    return nearestRegion(world.regions, cell.x, cell.z)?.label || '?';
  }

  function pathNow() {
    const here = explorerCell();
    const door = doorCell();
    if (!here || !door) return null;
    return shortestPath(world.maze, here, door)?.length ?? null;
  }

  function stuckSeconds(at) {
    return (at - world.progressAt) / 1000;
  }

  function phaseSeconds(at) {
    return world.phaseStartAt == null ? 0 : (at - world.phaseStartAt) / 1000;
  }

  function currentState(at) {
    return rlState({
      phase: world.floor,
      pathLength: world.pathLength,
      phaseSeconds: phaseSeconds(at),
      targetSeconds: targetSeconds(),
      stuckSeconds: stuckSeconds(at),
    });
  }

  // Jaula 3x3 em volta do explorador: o anel a 2 células vira parede.
  function buildCage(center) {
    const door = doorCell();
    const cells = [];
    for (let dz = -2; dz <= 2; dz += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        const x = center.x + dx;
        const z = center.z + dz;
        if (x <= 0 || z <= 0 || x >= world.size - 1 || z >= world.size - 1) continue;
        const ring = Math.max(Math.abs(dx), Math.abs(dz)) === 2;
        if (ring && door && door.x === x && door.z === z) continue;
        const value = ring ? '#' : '.';
        cells.push({ x, z, prev: world.maze[z][x], value });
        world.maze[z][x] = value;
      }
    }
    bump();
    return cells;
  }

  function restore(cells) {
    cells.forEach(({ x, z, prev, value }) => {
      if (world.maze[z][x] === value) world.maze[z][x] = prev;
    });
    bump();
  }

  function releaseCage() {
    if (!world.cage) return false;
    restore(world.cage.cells);
    world.cage = null;
    world.nextMoveAt = slice ? scheduleNext(world.lastNow) : Math.max(world.nextMoveAt, world.lastNow + gap());
    return true;
  }

  // Jogadas possíveis agora (índices de RL_ACTIONS) e o plano de cada uma.
  function options(at) {
    const here = explorerCell();
    const door = doorCell();
    const plans = new Map();
    const allowed = [0];
    if (!here || !door) return { allowed, plans };
    // Misericórdia: travado há muito tempo ou sanidade baixa, a IA só espera.
    if (stuckSeconds(at) > 60 || world.sanity < 25) return { allowed, plans };
    const push = pressure(at);
    const maxWalls = Math.min(COOP.maxAiWalls, world.floor + COOP.extraWalls) + (push >= 1 ? 1 : 0);
    RL_ACTIONS.forEach((action, index) => {
      if (!action.band) return;
      if (world.aiWalls.length >= maxWalls) return;
      const found = planBlock(world.maze, here, door, { protectedCells: protectedCells(), band: action.band, all: true });
      if (!found.length) return;
      // Com pressão, prevê a rota: prefere cortar onde o explorador está olhando.
      if (push > 0.3) aheadFirst(found, here);
      if (action.split) {
        const second = found.find((option) => option.step !== found[0].step &&
          !option.cells.some((c) => found[0].cells.some((d) => d.x === c.x && d.z === c.z)) &&
          stillOpen(world.maze, [...found[0].cells, ...option.cells], here, door));
        if (!second) return;
        plans.set(index, [found[0], second]);
      } else {
        plans.set(index, [found[0]]);
      }
      allowed.push(index);
    });
    const cageIndex = RL_ACTIONS.findIndex((action) => action.id === 'cage');
    // Cerco desde a fase 1 (uma jaula só na fase 1; mais nas seguintes).
    const cageFloor = 1;
    const cageLimit = world.floor + 1 + (push >= 1 ? 1 : 0) - (world.floor === 1 ? 1 : 0);
    if (world.floor >= cageFloor && world.sanity > 40 && world.stats.cages < cageLimit) allowed.push(cageIndex);
    return { allowed, plans };
  }

  // Reordena os cortes: primeiro os que ficam à frente do olhar do explorador.
  function aheadFirst(found, here) {
    const dx = world.explorer?.dirX || 0;
    const dz = world.explorer?.dirZ || 0;
    const length = Math.hypot(dx, dz);
    if (length < 0.1) return;
    const score = (option) => {
      const cell = option.cells[0];
      const vx = cell.x - here.x;
      const vz = cell.z - here.z;
      const ahead = (vx * dx + vz * dz) / (length * Math.max(1, Math.hypot(vx, vz)));
      return (option.detour - option.width) + ahead * 3;
    };
    found.sort((a, b) => score(b) - score(a));
  }

  // A IA aprende com a jogada anterior (recompensa de rlReward) antes de escolher outra.
  function learnFromLast(state, at, events) {
    const last = world.lastDecision;
    if (last) {
      const reward = rlReward({
        pathBefore: last.pathBefore,
        pathAfter: world.pathLength,
        collapsedOnPath: last.collapsedOnPath,
        caged: last.caged,
        stuckSeconds: stuckSeconds(at),
        sanity: world.sanity,
        phaseSeconds: phaseSeconds(at),
        targetSeconds: targetSeconds(),
      });
      const value = agent.learn(last.state, last.action, reward, state);
      world.stats.rewards += reward;
      events.push({ type: 'learned', action: RL_ACTIONS[last.action].id, state: last.state, reward, value });
    }
    world.lastDecision = null;
  }

  // Próxima jogada: a IA aprende com a anterior e escolhe outra.
  function planMove(at, events) {
    const here = explorerCell();
    if (!here || !doorCell()) return;
    const state = currentState(at);
    learnFromLast(state, at, events);
    const { allowed, plans } = options(at);
    const action = agent.choose(state, allowed);
    const def = RL_ACTIONS[action];
    world.lastDecision = { state, action, pathBefore: world.pathLength, collapsedOnPath: false, caged: false };
    world.moves += 1;
    world.stats.moves += 1;
    events.push({ type: 'decision', action: def.id, state, allowed: allowed.map((i) => RL_ACTIONS[i].id) });
    if (def.id === 'wait') {
      world.nextMoveAt = at + gap() / 3;
      return;
    }
    const boost = 0.05 * pressure(at);
    const p = Math.min(0.95, def.p + boost);
    if (def.id === 'cage') {
      const ms = warnMs(COOP.cageWarnMs, at);
      world.pending.push({ kind: 'cage', action: def.id, p, label: labelAt(here), at: at + ms, since: at, options: [], cells: [] });
      events.push({ type: 'warn', kind: 'cage', label: labelAt(here), ms, p });
      bump();
      return;
    }
    const chosen = plans.get(action);
    const share = def.split ? p / chosen.length : p;
    const opts = chosen.map((plan) => ({ cells: plan.cells, p: share, label: labelAt(plan.cells[0]), detour: plan.detour }));
    const label = opts.map((o) => o.label).join(' ou ');
    const ms = warnMs(COOP.blockWarnMs, at);
    world.pending.push({
      kind: 'block', action: def.id, label, options: opts, cells: opts.flatMap((o) => o.cells), at: at + ms, since: at,
    });
    events.push({ type: 'warn', kind: 'block', label, ms, split: Boolean(def.split), p });
    bump();
  }

  // Slice: o roteiro diz QUANDO e QUE TIPO de jogada vem (o tempo de cada
  // momento não muda), e a IA com aprendizado por reforço escolhe ONDE cortar:
  // perto ou longe, num lugar só ou em superposição entre dois. Ela aprende com
  // a jogada anterior como no duo (tabela própria do slice, coop-host.js).
  // Só jogadas que cortam pelo menos tão à frente quanto o roteiro pede.
  function sliceChoices(step, here, door) {
    const plans = new Map();
    RL_ACTIONS.forEach((action, index) => {
      if (!action.band || action.band[1] <= step.band[0]) return;
      const found = planBlock(world.maze, here, door, { protectedCells: protectedCells(), band: action.band, all: true });
      if (!found.length) return;
      aheadFirst(found, here);
      plans.set(index, action.split ? found.slice(0, 2) : [found[0]]);
    });
    return plans;
  }

  function scriptedMove(at, events) {
    const here = explorerCell();
    const door = doorCell();
    const step = world.script[world.scriptIndex];
    if (!here || !door || !step) return;
    if (step.after && !world.flags[step.after] && phaseSeconds(at) < (step.fallbackS ?? 0)) return;
    // Explorador muito mal: o roteiro espera (sem jaula com a sanidade baixa).
    if (world.sanity < 25 || (step.kind === 'cage' && world.sanity < 35)) {
      world.nextMoveAt = at + 3000;
      return;
    }
    world.scriptIndex += 1;
    world.moves += 1;
    world.stats.moves += 1;
    const state = currentState(at);
    learnFromLast(state, at, events);
    const learning = { state, pathBefore: world.pathLength, collapsedOnPath: false, caged: false };
    if (step.kind === 'block' && !step.tutorial) {
      const plans = sliceChoices(step, here, door);
      const allowed = [...plans.keys()];
      if (allowed.length) {
        const action = agent.choose(state, allowed);
        const def = RL_ACTIONS[action];
        const chosen = plans.get(action);
        const share = def.split && chosen.length > 1 ? step.p / chosen.length : step.p;
        const opts = chosen.map((plan) => ({ cells: plan.cells, p: share, label: labelAt(plan.cells[0]), detour: plan.detour }));
        const label = opts.map((o) => o.label).join(' ou ');
        world.lastDecision = { ...learning, action };
        events.push({ type: 'decision', action: def.id, state, allowed: allowed.map((i) => RL_ACTIONS[i].id), scripted: true });
        world.pending.push({
          kind: 'block', action: def.id, label, options: opts, cells: opts.flatMap((o) => o.cells), at: at + step.warnMs, since: at,
        });
        events.push({ type: 'warn', kind: 'block', label, ms: step.warnMs, split: opts.length > 1, p: step.p });
        bump();
        return;
      }
    }
    events.push({ type: 'decision', action: step.kind, scripted: true });
    if (step.kind === 'cage') {
      // A jaula também ensina a IA (a recompensa do cerco vem na próxima jogada).
      world.lastDecision = { ...learning, action: RL_ACTIONS.findIndex((a) => a.id === 'cage') };
      world.pending.push({ kind: 'cage', action: 'cage', p: step.p, label: labelAt(here), at: at + step.warnMs, since: at, options: [], cells: [] });
      events.push({ type: 'warn', kind: 'cage', label: labelAt(here), ms: step.warnMs, p: step.p });
      bump();
      return;
    }
    const found = planBlock(world.maze, here, door, { protectedCells: protectedCells(), band: step.band, all: true });
    if (!found.length) {
      // Perto demais da porta para cortar: pula para o próximo passo.
      world.nextMoveAt = scheduleNext(at);
      return;
    }
    aheadFirst(found, here);
    const plan = found[0];
    const option = { cells: plan.cells, p: step.p, label: labelAt(plan.cells[0]), detour: plan.detour };
    world.pending.push({
      kind: 'block', action: 'scripted', label: option.label, options: [option], cells: option.cells, at: at + step.warnMs, since: at,
    });
    events.push({ type: 'warn', kind: 'block', label: option.label, ms: step.warnMs, split: false, p: step.p });
    // Depois do aviso (o último texto na tela do operador é o da varredura).
    if (step.tutorial) events.push({ type: 'tutorial', kind: step.tutorial });
    bump();
  }

  // Colapso (regra de Born): a superposição vira parede num dos lugares ou passagem.
  function resolve(item, at, events) {
    const roll = random();
    if (item.kind === 'cage') {
      if (roll >= item.p) {
        world.stats.collapses.passage += 1;
        events.push({ type: 'collapsed', kind: 'cage', outcome: 'passage', label: item.label, p: item.p, roll });
        bump();
        return;
      }
      const center = explorerCell();
      world.cage = { cells: buildCage(center), center, label: labelAt(center), since: at, outsideSince: null };
      world.stats.cages += 1;
      world.stats.collapses.wall += 1;
      if (world.lastDecision) world.lastDecision.caged = true;
      events.push({ type: 'collapsed', kind: 'cage', outcome: 'wall', label: labelAt(center), p: item.p, roll });
      events.push({ type: 'trapped', label: labelAt(center) });
      return;
    }
    let acc = 0;
    const picked = item.options.find((option) => {
      acc += option.p;
      return roll < acc;
    });
    if (!picked) {
      world.stats.collapses.passage += 1;
      events.push({ type: 'collapsed', kind: 'block', outcome: 'passage', label: item.label, p: acc, roll });
      bump();
      return;
    }
    // Não fecha em cima do explorador e nunca tranca o caminho até a porta.
    const cells = picked.cells.filter((cell) => world.maze[cell.z][cell.x] === '.');
    const here = explorerCell();
    if (!cells.length || nearExplorer(cells, 0) || (here && !stillOpen(world.maze, cells, here, doorCell()))) {
      world.stats.dodged += 1;
      events.push({ type: 'dodged', label: picked.label });
      bump();
      return;
    }
    const before = pathNow();
    const placed = cells.map(({ x, z }) => ({ x, z, prev: '.', value: '#' }));
    placed.forEach(({ x, z }) => { world.maze[z][x] = '#'; });
    world.aiWalls.push({ cells: placed, since: at, until: at + COOP.wallLifeMs, label: picked.label });
    world.stats.collapses.wall += 1;
    const after = pathNow();
    if (world.lastDecision && after != null && before != null && after > before) world.lastDecision.collapsedOnPath = true;
    bump();
    events.push({ type: 'collapsed', kind: 'block', outcome: 'wall', label: picked.label, p: picked.p, roll, of: item.options.length });
    events.push({ type: 'blocked', label: picked.label, cells: placed.length });
  }

  loadFloor(floor, kindOf(floor) === 'phase' ? (drawBits(floor) || '010110101100') : '000000000000', now);

  const api = {
    get state() {
      return world;
    },

    get agent() {
      return agent;
    },

    setExplorer(explorer, ghost = null, extra = {}) {
      world.explorer = explorer;
      world.ghost = ghost;
      if (Number.isFinite(extra.sanity)) world.sanity = extra.sanity;
    },

    // O explorador entrou (ou voltou) na fase: a IA espera um pouco antes de agir.
    startClock(at) {
      world.pending = [];
      if (world.phaseStartAt == null) world.phaseStartAt = at;
      world.progressAt = at;
      if (!world.cage) world.nextMoveAt = slice ? scheduleNext(at) : at + COOP.firstMoveMs;
    },

    // Slice: algo que o roteiro espera (ex.: 'repellent', o explorador pegou a lata).
    flag(name) {
      world.flags[name] = true;
    },

    phaseSeconds(at) {
      return phaseSeconds(at);
    },

    pressure(at) {
      return pressure(at);
    },

    update(at) {
      world.lastNow = at;
      const events = [];
      if (!world.explorer || world.kind !== 'phase') return events;

      // Progresso: o caminho até a porta encurtou?
      world.pathLength = pathNow();
      if (world.pathLength != null && (world.bestPath == null || world.pathLength < world.bestPath)) {
        world.bestPath = world.pathLength;
        world.progressAt = at;
      }

      world.pending.filter((item) => item.at <= at).forEach((item) => {
        world.pending = world.pending.filter((other) => other !== item);
        resolve(item, at, events);
        world.nextMoveAt = scheduleNext(at, at + gap());
      });

      // Paredes antigas da IA se desfazem (se o explorador não estiver nelas).
      world.aiWalls = world.aiWalls.filter((wall) => {
        if (wall.until > at || nearExplorer(wall.cells, 0)) return true;
        restore(wall.cells);
        events.push({ type: 'expired', label: wall.label });
        return false;
      });

      if (world.cage) {
        const here = explorerCell();
        const out = Math.max(Math.abs(here.x - world.cage.center.x), Math.abs(here.z - world.cage.center.z)) >= 2;
        if (at - world.cage.since >= COOP.cageLifeMs) {
          releaseCage();
          events.push({ type: 'released', reason: 'timeout' });
        } else if (!out) {
          world.cage.outsideSince = null;
        } else if (world.cage.outsideSince == null) {
          world.cage.outsideSince = at;
        } else if (at - world.cage.outsideSince >= COOP.escapeReleaseMs) {
          releaseCage();
          events.push({ type: 'released', reason: 'escaped' });
        }
      }

      if (!world.cage && !world.pending.length && at >= world.nextMoveAt) {
        if (slice) scriptedMove(at, events);
        else planMove(at, events);
      }
      return events;
    },

    scanCooldown(at) {
      return Math.max(0, COOP.scanCooldownMs - (at - world.lastScanAt));
    },

    // VARREDURA do operador: mede antes da hora (tudo colapsa em passagem) e
    // desfaz a jaula.
    scan(at) {
      const events = [];
      if (!world.explorer || world.kind !== 'phase' || api.scanCooldown(at) > 0) return { ok: false, events };
      world.lastScanAt = at;
      world.lastNow = at;
      world.stats.scans += 1;
      world.pending.forEach((item) => events.push({ type: 'cancelled', kind: item.kind, label: item.label }));
      if (world.pending.length) bump();
      world.pending = [];
      if (releaseCage()) events.push({ type: 'released', reason: 'scan' });
      world.nextMoveAt = slice ? scheduleNext(at) : Math.max(world.nextMoveAt, at + gap());
      // IA esperta: a varredura vai ficar recarregando, então ela ataca logo.
      if (!slice && pressure(at) >= COOP.counterPressure) {
        world.nextMoveAt = at + COOP.counterAfterScanMs + random() * 2000;
        events.push({ type: 'counter' });
      }
      events.push({ type: 'scanned' });
      return { ok: true, events };
    },

    nextFloor(at) {
      const door = doorCell();
      if (world.kind === 'arrival' || !door || !world.explorer) return false;
      if (Math.hypot(world.explorer.x - door.x, world.explorer.z - door.z) > COOP.stairsRadius) return false;
      rateFloor(at);
      const next = world.floor + 1;
      loadFloor(next, kindOf(next) === 'phase' ? (drawBits(next) || '010110101100') : '000000000000', at);
      world.explorer = null;
      return true;
    },

    // Sanidade zerada: volta ao começo da fase atual (mesmo labirinto).
    restart(at) {
      world.skill = Math.max(0, world.skill - COOP.skillDown);
      const bits = world.bitstring;
      loadFloor(world.floor, bits, at);
      world.explorer = null;
    },

    // O labirinto inteiro (23 x 23 caracteres) vai a cada mudança. `quantum`:
    // células em superposição (o explorador as vê tremeluzindo).
    snapshot() {
      return {
        floor: world.floor,
        kind: world.kind,
        phases: phaseCount,
        slice,
        theme: world.theme,
        bits: world.bitstring,
        maze: world.maze.map((row) => row.join('')),
        superposed: [],
        regionBits: '',
        door: world.door,
        doorBits: null,
        caged: Boolean(world.cage),
        quantum: world.pending.flatMap((item) => item.options.flatMap((option) => option.cells.map((c) => ({ x: c.x, z: c.z, p: option.p })))),
        version: world.version,
      };
    },
  };
  return api;
}
