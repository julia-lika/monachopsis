// Monta o lobby (fase 0) a partir de js/content/lobby-content.js: móveis,
// notebook do briefing, telão de slides, TV da entidade, paredes de treino e placas.
import {
  LOBBY_COMPUTER,
  LOBBY_FURNITURE,
  LOBBY_LIGHTS,
  LOBBY_SIGNS,
  LOBBY_SLIDES,
  LOBBY_TRAINING_WALLS,
  LOBBY_TV,
} from '../../content/lobby-content.js?v=luz2';

// Tamanho do salão (map-generator.js publica o layout em window.LOBBY_LAYOUT).
const LOBBY_SIZE = () => window.LOBBY_LAYOUT || { maxX: 7, maxZ: 11 };

// Rotação de uma peça presa a cada parede, com a frente virada para o salão.
const WALL_ROTATION = { left: 90, right: -90, far: 180 };

function lobbyFrame(origin, cellSize, maxZ = LOBBY_SIZE().maxZ) {
  const at = (cell) => origin + cell * cellSize;
  const half = cellSize / 2;
  return {
    at,
    cellSize,
    maxZ,
    // No lobby curto do operador, o que ficava além do fundo não é montado.
    fits: (item) => item.wall === 'far' || item.cellZ == null || item.cellZ < maxZ + 0.5,
    walls: {
      left: at(0) + half + 0.02,
      right: at(LOBBY_SIZE().maxX) + half - 0.02,
      far: at(maxZ) + half - 0.02,
    },
  };
}

// Converte { wall, cellX, cellZ, inset } em posição no mundo.
function place(frame, { wall, cellX, cellZ, inset = 0 }) {
  const { at, walls } = frame;
  if (wall === 'left') return { x: walls.left + inset, z: at(cellZ) };
  if (wall === 'right') return { x: walls.right - inset, z: at(cellZ) };
  if (wall === 'far') return { x: at(cellX), z: walls.far - inset };
  return { x: at(cellX), z: at(cellZ) };
}

function append(parent, attributes) {
  const entity = document.createElement('a-entity');
  Object.entries(attributes).forEach(([name, value]) => entity.setAttribute(name, value));
  parent.appendChild(entity);
  return entity;
}

function addFurniture(parent, frame) {
  const furniture = document.createElement('a-entity');
  furniture.lobbyLayout = LOBBY_FURNITURE.filter(frame.fits).map((item) => ({ ...item, ...place(frame, item) }));
  furniture.lobbyMetal = frame.metal;
  furniture.setAttribute('lobby-furniture', '');
  parent.appendChild(furniture);
}

function addComputer(parent, frame) {
  const { cellX, cellZ, edgeOffset = 0, y, rotation } = LOBBY_COMPUTER;
  append(parent, {
    position: `${frame.at(cellX)} ${y} ${frame.at(cellZ) + edgeOffset}`,
    rotation: `0 ${rotation} 0`,
    'lobby-computer': '',
  });
}

function addSlides(parent, frame) {
  const { x, z } = place(frame, LOBBY_SLIDES);
  append(parent, {
    // Um pouco à frente da parede, para não brigar com ela.
    position: LOBBY_SLIDES.wall === 'far'
      ? `${x} ${LOBBY_SLIDES.y} ${z - 0.03}`
      : `${x + 0.03} ${LOBBY_SLIDES.y} ${z}`,
    rotation: `0 ${WALL_ROTATION[LOBBY_SLIDES.wall]} 0`,
    'quantum-slides': { width: LOBBY_SLIDES.width },
  });
}

// No lobby curto do operador a TV é montada mesmo assim: operator-lobby.js a
// leva para perto do balcão.
function addTv(parent, frame) {
  const { x, z } = place(frame, LOBBY_TV);
  append(parent, {
    position: `${x} ${LOBBY_TV.y} ${z}`,
    rotation: `0 ${WALL_ROTATION[LOBBY_TV.wall]} 0`,
    'entity-tv': frame.metal ? 'metal: true' : '',
  });
}

function addTrainingWalls(parent, frame) {
  LOBBY_TRAINING_WALLS.filter(frame.fits).forEach(({ cellZ, cells, roomSide, ...config }) => {
    append(parent, {
      position: `${frame.walls.right - 0.01} 0 ${frame.at(cellZ)}`,
      rotation: '0 -90 0',
      'training-wall': { ...config, width: frame.cellSize * cells - 0.1 },
    });
    // A mesma parede vista de dentro da sala de treino (a face do outro lado
    // da coluna de parede): quem entrou pela parede roxa acha o caminho de volta.
    if (roomSide) {
      append(parent, {
        position: `${frame.walls.right + frame.cellSize + 0.03} 0 ${frame.at(cellZ)}`,
        rotation: '0 90 0',
        'training-wall': { ...config, ...roomSide, width: frame.cellSize * cells - 0.1 },
      });
    }
  });
}

function addSigns(parent, frame) {
  LOBBY_SIGNS.filter(frame.fits).forEach((sign) => {
    const { x, z } = place(frame, sign);
    append(parent, {
      position: `${x} ${sign.y ?? 1.65} ${z}`,
      rotation: `0 ${sign.rotation ?? WALL_ROTATION[sign.wall]} 0`,
      'terminal-panel': {
        title: sign.title,
        subtitle: sign.subtitle,
        body: sign.body.replace(/\n/g, '\\n'),
        width: 1.35,
        height: sign.height ?? 0.9,
        fontSize: 40,
      },
    });
  });
}

// Sala de metal do Project KV31 (The Backrooms, LC_3D, CC BY 4.0) no lobby.
const KV31_GREY = '#adabab';
const ROOM_HEIGHT = 2.8;

// Teto em grade como o da sala do modelo: perfis do mesmo cinza pendurados no
// teto liso, a cada GRID m. Uma InstancedMesh só (1 draw call).
const GRID = { step: 0.5, width: 0.045, depth: 0.08 };

function addCeilingGrid(parent, frame) {
  const near = frame.at(0) + frame.cellSize / 2;
  const { left, right, far } = frame.walls;
  const bars = [];
  for (let x = left + GRID.step; x < right - 0.05; x += GRID.step) bars.push({ x, z: (near + far) / 2, sx: GRID.width, sz: far - near });
  for (let z = near + GRID.step; z < far - 0.05; z += GRID.step) bars.push({ x: (left + right) / 2, z, sx: right - left, sz: GRID.width });
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: KV31_GREY, roughness: 1, metalness: 0 }),
    bars.length,
  );
  const matrix = new THREE.Matrix4();
  bars.forEach(({ x, z, sx, sz }, i) => {
    matrix.compose(
      new THREE.Vector3(x, ROOM_HEIGHT - GRID.depth / 2, z),
      new THREE.Quaternion(),
      new THREE.Vector3(sx, GRID.depth, sz),
    );
    mesh.setMatrixAt(i, matrix);
  });
  mesh.name = 'lobby-ceiling-grid';
  const holder = append(parent, { class: 'lobby-ceiling-grid' });
  holder.setObject3D('mesh', mesh);
}

// A parede de armários cinza-claro da sala do modelo (models/lobby-lockers.glb,
// 17 mil vértices), na parede de trás do spawn, do chão ao teto.
const LOCKERS = { height: 6.67, scale: ROOM_HEIGHT / 6.67 };

function addLockers(parent, frame) {
  const near = frame.at(0) + frame.cellSize / 2;
  const { left, right } = frame.walls;
  append(parent, {
    'gltf-model': '#lobby-lockers-model',
    position: `${(left + right) / 2} 0 ${near + 0.005}`,
    scale: `${LOCKERS.scale} ${LOCKERS.scale} ${LOCKERS.scale}`,
    class: 'lobby-lockers',
  });
}

// Canos cinza-claro (como a coluna da sala do modelo): um em cada canto, do
// chão ao teto, e um conduíte em cima das paredes compridas, acima das placas.
// São só 6 cilindros com o material único do lobby-metal.js; não colidem.
const PIPE = { radius: 0.055, inset: 0.09, conduitY: 2.68, conduitRadius: 0.04, height: ROOM_HEIGHT };

function addPipes(parent, frame) {
  const metal = window.lobbyMetal?.ATTRIBUTE || 'color: #f2f1f1; metalness: 0; roughness: 0.15';
  const near = frame.at(0) + frame.cellSize / 2;
  const { left, right, far } = frame.walls;
  const corners = [[left + PIPE.inset, near + PIPE.inset], [right - PIPE.inset, near + PIPE.inset],
    [left + PIPE.inset, far - PIPE.inset], [right - PIPE.inset, far - PIPE.inset]];
  corners.forEach(([x, z]) => append(parent, {
    geometry: `primitive: cylinder; radius: ${PIPE.radius}; height: ${PIPE.height}; segmentsRadial: 10`,
    material: metal,
    position: `${x} ${PIPE.height / 2} ${z}`,
    class: 'lobby-pipe',
  }));
  const length = far - near;
  [left + PIPE.inset, right - PIPE.inset].forEach((x) => append(parent, {
    geometry: `primitive: cylinder; radius: ${PIPE.conduitRadius}; height: ${length}; segmentsRadial: 8`,
    material: metal,
    position: `${x} ${PIPE.conduitY} ${(near + far) / 2}`,
    rotation: '90 0 0',
    class: 'lobby-pipe',
  }));
}

// Luz baixa no lobby: a luz geral do tema é fraca (LOBBY_THEME) e só as partes
// importantes acendem (LOBBY_LIGHTS). Cada uma é uma luz pontual curta (o
// orçamento de luzes do vr-performance.js acende só as mais próximas) e uma
// luminária acesa no teto; todas as luminárias são uma InstancedMesh só.
// Na fita de treinamento no escuro, a fita apaga estas luzes e as luminárias
// e acende as dela, peça por peça; no fim da fita, estas voltam.
const SPOT = { color: '#fff3dc', intensity: 2.2, distance: 3.2, decay: 1.4, height: 2.45, panel: 0.62 };

function addFeatureLights(parent, frame) {
  const lights = LOBBY_LIGHTS
    .filter((light) => frame.fits(light) && (!light.training || frame.maxZ >= 10))
    .map((light) => ({ ...light, ...(light.wall || light.cellX == null ? place(frame, light) : { x: frame.at(light.cellX), z: frame.at(light.cellZ) }) }));
  const holder = append(parent, { class: 'lobby-feature-lights' });
  lights.forEach(({ x, z, color, name }) => {
    const light = new THREE.PointLight(color || SPOT.color, SPOT.intensity, SPOT.distance, SPOT.decay);
    light.position.set(x, SPOT.height, z);
    light.name = `lobby-luz-${name}`;
    holder.object3D.add(light);
  });
  const panels = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(SPOT.panel, SPOT.panel).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#fffaf0', side: THREE.DoubleSide }),
    lights.length,
  );
  const matrix = new THREE.Matrix4();
  lights.forEach(({ x, z }, i) => panels.setMatrixAt(i, matrix.makeTranslation(x, ROOM_HEIGHT - GRID.depth - 0.005, z)));
  panels.name = 'lobby-luminarias';
  holder.setObject3D('mesh', panels);
}

// `metal`: lobby do solo, a sala de metal do Project KV31 (teto em grade,
// armários, canos, peças de metal e luz só nas partes importantes). No duo e
// no vertical slice o lobby fica como antes, nas Backrooms.
export function buildLobby(parent, origin, cellSize, { maxZ, metal = false } = {}) {
  const frame = lobbyFrame(origin, cellSize, maxZ);
  frame.metal = metal;
  addFurniture(parent, frame);
  addComputer(parent, frame);
  addSlides(parent, frame);
  addTv(parent, frame);
  addTrainingWalls(parent, frame);
  addSigns(parent, frame);
  if (!metal) return;
  addCeilingGrid(parent, frame);
  addLockers(parent, frame);
  addPipes(parent, frame);
  addFeatureLights(parent, frame);
}
