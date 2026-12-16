// Estimativa do tempo do vertical slice (fases 1 e 2): o explorador segue
// o caminho mais curto até a porta (refeito a cada parede da IA) numa
// velocidade dividida por NAV (quanto ele hesita sendo guiado pela voz) e o
// operador varre REACT ms depois de cada aviso da IA e da jaula (se a varredura tiver recarregado).
// Uso: node tools/slice-time.mjs [NAV=2] [REACT=6000]
const R = new URL('../src/js/coop/', import.meta.url).href;
const { SLICE, createCoopWorld, shortestPath } = await import(R + 'coop-world.js');
const { seededRandom } = await import(R + 'coop-rl.js');
const { slicePathCells } = await import(R + 'slice-path.js');
const { bankBitsDrawer } = await import(R + 'coop-host.js');
const { parseBank, measureFromBank } = await import(new URL('../src/js/quantum-bank.js', import.meta.url).href);
const { readFileSync } = await import('node:fs');
// Labirintos do banco quântico gravado (como no jogo; ver coop-host.js).
const { parseCollapseBank, createCollapseSource } = await import(new URL('../src/js/collapse-bank.js', import.meta.url).href);
const COLLAPSE = parseCollapseBank(JSON.parse(readFileSync(new URL('../src/data/collapse-bank.json', import.meta.url), 'utf8')));
const BANK = parseBank(JSON.parse(readFileSync(new URL('../src/data/quantum-bank.json', import.meta.url), 'utf8')));
// Tabela pré-treinada (src/data/rl-pretrained.json), se existir: a IA como ela chega no jogo.
let AGENT = null;
try {
  const { createAgent } = await import(R + 'coop-rl.js');
  const pre = JSON.parse(readFileSync(new URL('../src/data/rl-pretrained.json', import.meta.url), 'utf8'));
  AGENT = (seed) => createAgent({ random: seededRandom(seed + 2), table: pre.slice.table });
} catch { /* sem tabela: IA do zero */ }
const NAV = Number(process.argv[2] || 2);
const SPEED = { poolrooms: 2.0 / 1.8, backrooms: 2.2 / 1.05 }; // células/s
const REACT = Number(process.argv[3] || 6000); // operador: ms até varrer depois do aviso
function run(seed) {
  const draw = bankBitsDrawer(BANK, seededRandom(SLICE.seed ^ 0x5bd1e995), measureFromBank);
  const drawBits = (floor) => draw(floor).bitstring;
  const collapse = createCollapseSource({ bank: COLLAPSE, random: seededRandom(seed + 1) });
  const world = createCoopWorld({ drawBits, random: seededRandom(seed), now: 0, floor: 0, slice: true, collapse, ...(AGENT ? { agent: AGENT(seed) } : {}) });
  const times = [];
  let t = 0;
  for (let floor = 1; floor <= SLICE.phases; floor += 1) {
    // pula até a fase
    world.state.explorer = { x: world.state.doorCandidates[world.state.door].x, z: world.state.doorCandidates[world.state.door].z };
    world.nextFloor(t);
    const s = world.state;
    const door = s.doorCandidates[s.door];
    const rep = slicePathCells(s.maze, door)?.repellent;
    let pos = { x: 1, z: 1 };
    world.setExplorer({ ...pos, dirX: 1, dirZ: 0 }, null, { sanity: 100 });
    world.startClock(t);
    const start = t;
    const speed = SPEED[s.theme] / NAV;
    let progress = 0;
    let scanAt = Infinity;
    const initial = shortestPath(s.maze, pos, door).length;
    while (t - start < 600000) {
      t += 100;
      if (!s.cage) progress += speed * 0.1;
      while (progress >= 1 && !s.cage) {
        progress -= 1;
        const path = shortestPath(s.maze, pos, door);
        if (!path || path.length < 2) break;
        pos = path[1];
      }
      world.setExplorer({ ...pos, dirX: 1, dirZ: 0 }, null, { sanity: 80 });
      if (rep && pos.x === rep.x && pos.z === rep.z) world.flag('repellent');
      const ev = world.update(t);
      ev.forEach((e) => {
        if (e.type === 'warn' || e.type === 'trapped') scanAt = Math.min(scanAt, t + REACT);
      });
      if (t >= scanAt) { world.scan(t); scanAt = Infinity; }
      if (pos.x === door.x && pos.z === door.z) break;
    }
    times.push({ floor, theme: s.theme, cells: initial, s: Math.round((t - start) / 1000), walls: s.stats.collapses.wall, cages: s.stats.cages, moves: s.stats.moves });
    t += 5000; // transição
  }
  return times;
}
for (const seed of [SLICE.seed, ...(process.argv[4] ? Array.from({ length: Number(process.argv[4]) || 5 }, (_, i) => i + 1) : [])]) {
  const r = run(seed);
  console.log(seed, r.map((x) => `${x.floor}${x.theme[0]}:${x.cells}c ${x.s}s m${x.moves} w${x.walls} j${x.cages}`).join(' | '), 'total', r.reduce((a, x) => a + x.s, 0) + 15, 's');
}
