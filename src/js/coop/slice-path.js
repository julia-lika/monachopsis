import { pickSafePlaceOnPath, safePlaceArea } from '../safe-place.js?v=lugar1';

// Vertical slice do duo (coop-world.js SLICE): células do caminho mais curto
// da entrada da fase (1,1) até a porta, em frações do caminho. A lata do
// repelente fica a ~45%, uma garrafa de Água de Amêndoa a ~75% e o ponto de
// save (o LUGAR SEGURO, safe-place.js) perto dos ~30%, num bloco livre em volta
// do caminho (quantum-map.js); a IA não corta em cima deles (coop-world.js). Sem dependências: roda no
// operador, no explorador e nos testes, com a mesma busca nos dois lados.
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function slicePathCells(maze, door) {
  if (!door || !maze?.length) return null;
  const size = maze.length;
  const key = (x, z) => `${x},${z}`;
  const open = (x, z) => x > 0 && z > 0 && x < size - 1 && z < size - 1 && maze[z][x] !== '#';
  const previous = new Map([[key(1, 1), null]]);
  const queue = [{ x: 1, z: 1 }];
  while (queue.length) {
    const cell = queue.shift();
    if (cell.x === door.x && cell.z === door.z) break;
    DIRECTIONS.forEach(([dx, dz]) => {
      const x = cell.x + dx;
      const z = cell.z + dz;
      if (!open(x, z) || previous.has(key(x, z))) return;
      previous.set(key(x, z), key(cell.x, cell.z));
      queue.push({ x, z });
    });
  }
  if (!previous.has(key(door.x, door.z))) return null;
  const path = [];
  for (let at = key(door.x, door.z); at; at = previous.get(at)) {
    const [x, z] = at.split(',').map(Number);
    path.unshift({ x, z });
  }
  if (path.length < 6) return null;
  const pick = (t) => path[Math.max(2, Math.min(path.length - 3, Math.round(t * (path.length - 1))))];
  const repellent = pick(0.45);
  const water = pick(0.75);
  const save = pickSafePlaceOnPath(maze, path, { t: 0.3, from: 0.25, to: 0.4, avoid: [repellent, water, path[0], door] });
  return { repellent, water, save, saveArea: save ? safePlaceArea(save, save.span) : [] };
}
