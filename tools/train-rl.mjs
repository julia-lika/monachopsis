// Pré-treino da IA de Q-learning do duo e do vertical slice.
//
// Joga partidas simuladas inteiras (os mesmos coop-world.js e coop-rl.js do
// jogo) com um explorador que segue o caminho mais curto até a porta, numa
// velocidade que muda de partida para partida (quanto ele hesita guiado pela
// voz), e um operador que às vezes varre a tempo e às vezes não. Os labirintos
// saem do banco quântico da IBM e os colapsos do banco do colapso, como no jogo.
// A IA aprende a cada decisão; a tabela final vai para src/data/rl-pretrained.json
// e é com ela que a IA chega no jogo (depois continua aprendendo no navegador).
//
// Uso: node tools/train-rl.mjs [partidas=400]
import { readFileSync, writeFileSync } from 'node:fs';

const R = new URL('../src/js/', import.meta.url).href;
const { SLICE, COOP, createCoopWorld, shortestPath } = await import(R + 'coop/coop-world.js');
const { createAgent, seededRandom } = await import(R + 'coop/coop-rl.js');
const { slicePathCells } = await import(R + 'coop/slice-path.js');
const { bankBitsDrawer } = await import(R + 'coop/coop-host.js');
const { parseBank, measureFromBank } = await import(R + 'quantum-bank.js');
const { parseCollapseBank, createCollapseSource } = await import(R + 'collapse-bank.js');

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const BANK = parseBank(read('../src/data/quantum-bank.json'));
const COLLAPSE = parseCollapseBank(read('../src/data/collapse-bank.json'));
const EPISODES = Number(process.argv[2] || 400);
const SPEED = { poolrooms: 2.0 / 1.8, backrooms: 2.2 / 1.05 }; // células/s

function episode(agent, { slice, seed }) {
  const rand = seededRandom(seed * 7 + 1);
  const draw = bankBitsDrawer(BANK, seededRandom(seed ^ 0x5bd1e995), measureFromBank);
  const collapse = createCollapseSource({ bank: COLLAPSE, random: seededRandom(seed + 11) });
  const world = createCoopWorld({ drawBits: (n) => draw(n).bitstring, random: seededRandom(seed), agent, now: 0, floor: 0, slice, collapse });
  const nav = 1.4 + rand() * 1.8; // explorador: de rápido a bem hesitante
  const skill = rand(); // operador: chance de varrer a tempo
  let t = 0;
  let learned = 0;
  for (let floor = 1; floor <= world.state.phases; floor += 1) {
    const door0 = world.state.doorCandidates[world.state.door];
    world.state.explorer = { x: door0.x, z: door0.z };
    world.nextFloor(t);
    const s = world.state;
    const door = s.doorCandidates[s.door];
    const rep = slice ? slicePathCells(s.maze, door)?.repellent : null;
    let pos = { x: 1, z: 1 };
    let sanity = 100;
    world.setExplorer({ ...pos, dirX: 1, dirZ: 0 }, null, { sanity });
    world.startClock(t);
    const start = t;
    const speed = (SPEED[s.theme] || SPEED.backrooms) / nav;
    let progress = 0;
    let scanAt = Infinity;
    while (t - start < 400000) {
      t += 200;
      if (!s.cage) progress += speed * 0.2;
      while (progress >= 1 && !s.cage) {
        progress -= 1;
        const path = shortestPath(s.maze, pos, door);
        if (!path || path.length < 2) break;
        pos = path[1];
      }
      // Sanidade cai devagar e mais rápido preso.
      sanity = Math.max(10, sanity - (s.cage ? 0.6 : 0.08));
      world.setExplorer({ ...pos, dirX: 1, dirZ: 0 }, null, { sanity });
      if (rep && pos.x === rep.x && pos.z === rep.z) world.flag('repellent');
      const events = world.update(t);
      events.forEach((e) => {
        if (e.type === 'learned') learned += 1;
        if ((e.type === 'warn' || e.type === 'trapped') && rand() < skill) scanAt = Math.min(scanAt, t + 2000 + rand() * 5000);
      });
      if (t >= scanAt) { world.scan(t); scanAt = Infinity; }
      if (pos.x === door.x && pos.z === door.z) break;
    }
    t += 5000;
  }
  return learned;
}

function train(slice) {
  const agent = createAgent({ random: seededRandom(slice ? 99 : 98) });
  let updates = 0;
  for (let i = 1; i <= EPISODES; i += 1) updates += episode(agent, { slice, seed: (slice ? 50000 : 10000) + i });
  return { table: agent.table(), updates, episodes: EPISODES };
}

const duo = train(false);
const slice = train(true);
const out = {
  version: 1,
  generated_at: new Date().toISOString().slice(0, 19) + 'Z',
  note: 'Tabela Q pré-treinada em partidas simuladas (tools/train-rl.mjs). O jogo começa por ela e continua aprendendo no navegador do operador.',
  phases: { duo: COOP.phases, slice: SLICE.phases },
  duo,
  slice,
};
const path = new URL('../src/data/rl-pretrained.json', import.meta.url);
writeFileSync(path, JSON.stringify(out) + '\n');
const best = (table) => Object.entries(table).slice(0, 6).map(([state, row]) => `${state}: ${row.map((v) => v.toFixed(2)).join(' ')}`).join('\n  ');
console.log(`duo: ${EPISODES} partidas, ${duo.updates} atualizações, ${Object.keys(duo.table).length} estados`);
console.log(`slice: ${EPISODES} partidas, ${slice.updates} atualizações, ${Object.keys(slice.table).length} estados`);
console.log(`  ${best(slice.table)}`);
