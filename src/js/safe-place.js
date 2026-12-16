// LUGAR SEGURO (o ponto de save): um canteiro octogonal com poste, lâmpada,
// placa e banco (models/safe-place-post.glb, ~4,8 m de largura e 4 m de
// altura no tamanho original). Ele precisa de um bloco de chão livre em volta:
// fica no centro de um quadrado de 5 x 5 células abertas (ou 3 x 3, se não
// houver), e o modelo é reduzido para caber nele e embaixo do teto.
// Sem dependências: roda no solo, no explorador e no operador do duo e nos testes.

export const SAFE_PLACE = {
  // Medidas do modelo, em metros, no tamanho original.
  width: 4.82,
  height: 4,
  // Onde ficam o poste (o jogador encosta a mão nele no VR) e a lâmpada.
  post: { x: -1.25, y: 1.3, z: 0 },
  lamp: { x: 0.05, y: 2.68, z: -0.02 },
  // Quanto do quadrado livre o canteiro ocupa (o resto é folga até a parede).
  fill: 0.97,
  // Folga entre o alto do poste e o teto.
  ceilingGap: 0.2,
};

const key = (x, z) => `${x},${z}`;

// O quadrado de (2r+1) x (2r+1) células em volta de `cell` é todo chão?
export function isOpenBlock(maze, cell, radius = 1) {
  if (!cell || !maze?.length) return false;
  for (let dz = -radius; dz <= radius; dz += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (maze[cell.z + dz]?.[cell.x + dx] !== '.') return false;
    }
  }
  return true;
}

// Células que o canteiro cobre (a IA não corta, a água não alaga, os props
// e os itens não caem em cima).
export function safePlaceArea(cell, span = 3) {
  if (!cell) return [];
  const radius = Math.floor(span / 2);
  const cells = [];
  for (let dz = -radius; dz <= radius; dz += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) cells.push({ x: cell.x + dx, z: cell.z + dz });
  }
  return cells;
}

// Escala do modelo para caber em `span` células de `cellSize` m e embaixo do teto.
export function safePlaceScale(span, cellSize, wallHeight) {
  const byWidth = (span * cellSize * SAFE_PLACE.fill) / SAFE_PLACE.width;
  const byHeight = (wallHeight - SAFE_PLACE.ceilingGap) / SAFE_PLACE.height;
  return Math.max(0.05, Math.min(1, byWidth, byHeight));
}

function hashSeed(text) {
  let h = 2166136261;
  for (const char of String(text)) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return h >>> 0;
}

function seededRandom(text) {
  let state = hashSeed(text) || 1;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507) >>> 0;
    state = Math.imul(state ^ (state >>> 13), 3266489909) >>> 0;
    state ^= state >>> 16;
    return (state >>> 0) / 4294967296;
  };
}

// Solo: sorteia (pelo bitstring do andar, sempre o mesmo lugar no mesmo andar)
// o centro de um bloco livre que não encoste em nada de `avoid`. Tenta 5 x 5,
// depois 3 x 3. Devolve { x, z, span } ou null.
export function pickSafePlace(maze, { seed = '', avoid = [] } = {}) {
  if (!maze?.length) return null;
  const blocked = new Set(avoid.filter(Boolean).map((cell) => key(cell.x, cell.z)));
  const random = seededRandom(`${seed}safe`);
  for (const radius of [2, 1]) {
    const options = [];
    maze.forEach((row, z) => {
      [...row].forEach((_, x) => {
        const cell = { x, z };
        if (!isOpenBlock(maze, cell, radius)) return;
        if (safePlaceArea(cell, 2 * radius + 1).some((c) => blocked.has(key(c.x, c.z)))) return;
        options.push(cell);
      });
    });
    if (options.length) {
      const cell = options[Math.floor(random() * options.length)];
      return { ...cell, span: 2 * radius + 1 };
    }
  }
  return null;
}

// Vertical slice: o lugar seguro fica no caminho até a porta, perto de `t`
// (fração do caminho), num ponto com bloco livre em volta e sem cobrir `avoid`.
// Só 3 x 3 por padrão: um canteiro maior no começo da fase tiraria da IA os
// cortes da primeira lição (coop-world.js protege as células dele).
// Sem bloco livre no trecho, fica no próprio caminho em tamanho de uma célula.
export function pickSafePlaceOnPath(maze, path, { t = 0.2, from = 0.1, to = 0.45, avoid = [], radii = [1] } = {}) {
  if (!path?.length) return null;
  const blocked = new Set(avoid.filter(Boolean).map((cell) => key(cell.x, cell.z)));
  const last = path.length - 1;
  const target = t * last;
  for (const radius of radii) {
    let best = null;
    path.forEach((cell, index) => {
      if (index < from * last || index > to * last) return;
      if (!isOpenBlock(maze, cell, radius)) return;
      if (safePlaceArea(cell, 2 * radius + 1).some((c) => blocked.has(key(c.x, c.z)))) return;
      const distance = Math.abs(index - target);
      if (!best || distance < best.distance) best = { cell, distance };
    });
    if (best) return { ...best.cell, span: 2 * radius + 1 };
  }
  const cell = path[Math.max(1, Math.min(last - 1, Math.round(target)))];
  return blocked.has(key(cell.x, cell.z)) ? null : { ...cell, span: 1 };
}
