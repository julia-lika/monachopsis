// Estimativa do tempo do vertical slice (fases 1, 2 e 3): o explorador segue
// o caminho mais curto até a porta (refeito a cada parede da IA) numa
// velocidade dividida por NAV (quanto ele hesita sendo guiado pela voz) e o
// operador varre REACT ms depois do aviso da varredura e da jaula.
// Uso: node tools/slice-time.mjs [NAV=2] [REACT=6000]
const R = new URL('../src/js/coop/', import.meta.url).href;
const { SLICE, createCoopWorld, shortestPath } = await import(R + 'coop-world.js');
const { seededRandom } = await import(R + 'coop-rl.js');
const { slicePathCells } = await import(R + 'slice-path.js');
const NAV = Number(process.argv[2] || 2);
const SPEED = { poolrooms: 2.0 / 1.8, backrooms: 2.2 / 1.05 }; // células/s
const REACT = Number(process.argv[3] || 6000); // operador: ms até varrer depois do aviso
function run(seed) {
  const draw = seededRandom(SLICE.seed);
  const drawBits = () => Array.from({ length: 12 }, () => (draw() < 0.5 ? '0' : '1')).join('');
  const world = createCoopWorld({ drawBits, random: seededRandom(seed), now: 0, floor: 0, slice: true });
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
        if (e.type === 'tutorial' || e.type === 'trapped') scanAt = Math.min(scanAt, t + REACT);
      });
      if (t >= scanAt) { world.scan(t); scanAt = Infinity; }
      if (pos.x === door.x && pos.z === door.z) break;
    }
    times.push({ floor, theme: s.theme, cells: initial, s: Math.round((t - start) / 1000), walls: s.stats.collapses.wall, cages: s.stats.cages });
    t += 5000; // transição
  }
  return times;
}
for (const seed of [SLICE.seed]) {
  const r = run(seed);
  console.log(seed, r.map((x) => `${x.floor}${x.theme[0]}:${x.cells}c ${x.s}s w${x.walls} j${x.cages}`).join(' | '), 'total', r.reduce((a, x) => a + x.s, 0) + 15, 's');
}
