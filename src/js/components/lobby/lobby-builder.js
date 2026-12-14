// Monta o lobby (fase 0) a partir de js/content/lobby-content.js: móveis,
// notebook do briefing, telão de slides, TV da entidade, paredes de treino e placas.
import {
  LOBBY_COMPUTER,
  LOBBY_FURNITURE,
  LOBBY_SIGNS,
  LOBBY_SLIDES,
  LOBBY_TRAINING_WALLS,
  LOBBY_TV,
} from '../../content/lobby-content.js?v=20261214-ciano1';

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
    'entity-tv': '',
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

// Canos de metal da sala de metal (Project KV31): um em cada canto, do chão ao
// teto, e um conduíte em cima das paredes compridas, acima das placas. São só
// 6 cilindros com o material único do lobby-metal.js; não colidem.
const PIPE = { radius: 0.055, inset: 0.09, conduitY: 2.71, conduitRadius: 0.04, height: 2.8 };

function addPipes(parent, frame) {
  const metal = window.lobbyMetal?.ATTRIBUTE || 'color: #5d5f61; metalness: 0.45; roughness: 0.42';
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

export function buildLobby(parent, origin, cellSize, { maxZ } = {}) {
  const frame = lobbyFrame(origin, cellSize, maxZ);
  addFurniture(parent, frame);
  addComputer(parent, frame);
  addSlides(parent, frame);
  addTv(parent, frame);
  addTrainingWalls(parent, frame);
  addSigns(parent, frame);
  addPipes(parent, frame);
}
