import { buildFloorQuads, buildLightPanels, buildPoolCoping, buildPoolPit, buildSlabs, buildWallGeometry } from './level-geometry.js?v=20261207-swim2';
import { mapTheme, planFlood, waterShade } from '../map-themes.js?v=teto36';
import { buildLobby } from './lobby/lobby-builder.js?v=luz2';
import { slicePathCells } from '../coop/slice-path.js?v=lugar2';
import { SAFE_PLACE, pickSafePlace, safePlaceArea, safePlaceScale } from '../safe-place.js?v=lugar2';

// Altura da superfície da água nas Poolrooms (piscina funda e lâmina rasa).
const POOL_WATER_LEVEL = 0.15;
// Profundidade do fosso debaixo da água funda.
const POOL_DEPTH = 8;

const LOBBY_RESPAWN_MS = 10000;
// Peças do door-yellow.glb que formam o batente (a folha fica de fora).
const LOBBY_DOOR_CASING = new Set(['door_yellow', 'door_yellow_casing_r', 'door_yellow_casing_top']);

// ---------- água das Poolrooms: ondas e ondulações que se espalham ----------
// Tudo no shader (sem geometria extra, leve para o Quest): umas ondas fracas
// sempre balançando e até RIPPLE_COUNT anéis que nascem onde o jogador nada
// ou anda na água e se abrem em círculo. As ondas só mexem na normal da
// superfície, que distorce o reflexo do teto e as luzes.
const RIPPLE_COUNT = 10;
const RIPPLE_LIFE = 4.5;
const WATER_UNIFORMS = {
  uWaterTime: { value: 0 },
  uWaterCeil: { value: 8.4 },
  uRipples: { value: Array.from({ length: RIPPLE_COUNT }, () => new THREE.Vector4(0, 0, -100, 0)) },
};
let rippleNext = 0;

export function addWaterRipple(x, z, strength = 1) {
  const slot = WATER_UNIFORMS.uRipples.value[rippleNext];
  slot.set(x, z, WATER_UNIFORMS.uWaterTime.value, strength);
  rippleNext = (rippleNext + 1) % RIPPLE_COUNT;
}

// Outros scripts (monstro da água, testes) também podem fazer ondas.
window.quantumWaterRipple = addWaterRipple;

// ---------- respingos: gotas que sobem e caem de volta na água ----------
// Um único THREE.Points com SPLASH_COUNT gotas reaproveitadas (uma draw call),
// com gravidade; ao cair na água cada gota some.
const SPLASH_COUNT = 120;
const splash = {
  points: null,
  velocity: new Float32Array(SPLASH_COUNT * 3),
  life: new Float32Array(SPLASH_COUNT),
  next: 0,
};

function splashPoints(scene) {
  if (splash.points) {
    if (splash.points.parent !== scene) scene.add(splash.points);
    return splash.points;
  }
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(SPLASH_COUNT * 3).fill(-1000);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(235, 245, 255, 1)');
  g.addColorStop(0.5, 'rgba(190, 215, 255, 0.6)');
  g.addColorStop(1, 'rgba(190, 215, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const material = new THREE.PointsMaterial({
    size: 0.07, map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, color: '#cfe2ff',
  });
  splash.points = new THREE.Points(geometry, material);
  splash.points.frustumCulled = false;
  scene.add(splash.points);
  return splash.points;
}

// Respingo em (x, z) na superfície; strength ~0,3 (mão) a 2 (cair na água).
export function addWaterSplash(scene, x, z, strength = 1) {
  const points = splashPoints(scene);
  const pos = points.geometry.attributes.position.array;
  const count = Math.round(6 + strength * 14);
  for (let n = 0; n < count; n += 1) {
    const i = splash.next;
    splash.next = (splash.next + 1) % SPLASH_COUNT;
    const angle = Math.random() * Math.PI * 2;
    const out = (0.35 + Math.random() * 0.9) * Math.sqrt(strength);
    pos[i * 3] = x + Math.cos(angle) * 0.08;
    pos[i * 3 + 1] = POOL_WATER_LEVEL + 0.02;
    pos[i * 3 + 2] = z + Math.sin(angle) * 0.08;
    splash.velocity[i * 3] = Math.cos(angle) * out;
    splash.velocity[i * 3 + 1] = (1.2 + Math.random() * 1.6) * Math.sqrt(strength);
    splash.velocity[i * 3 + 2] = Math.sin(angle) * out;
    splash.life[i] = 1;
  }
  points.geometry.attributes.position.needsUpdate = true;
}

window.quantumWaterSplash = (x, z, strength) => addWaterSplash(document.querySelector('a-scene').object3D, x, z, strength);

function updateSplashes(dt) {
  if (!splash.points) return;
  const pos = splash.points.geometry.attributes.position.array;
  let alive = false;
  for (let i = 0; i < SPLASH_COUNT; i += 1) {
    if (splash.life[i] <= 0) continue;
    alive = true;
    splash.velocity[i * 3 + 1] -= 9.8 * dt;
    pos[i * 3] += splash.velocity[i * 3] * dt;
    pos[i * 3 + 1] += splash.velocity[i * 3 + 1] * dt;
    pos[i * 3 + 2] += splash.velocity[i * 3 + 2] * dt;
    if (pos[i * 3 + 1] < POOL_WATER_LEVEL && splash.velocity[i * 3 + 1] < 0) {
      splash.life[i] = 0;
      pos[i * 3 + 1] = -1000;
    }
  }
  if (alive) splash.points.geometry.attributes.position.needsUpdate = true;
}

const WATER_GLSL = `
  uniform float uWaterTime;
  uniform float uWaterCeil;
  uniform vec4 uRipples[${RIPPLE_COUNT}];
  varying vec3 vWaterPos;
  vec2 waterWave(vec2 p, vec2 dir, float k, float speed, float amp) {
    return dir * (amp * k * cos(dot(dir, p) * k + uWaterTime * speed));
  }
  vec2 waterRippleG;
  // Gradiente da altura da água (dh/dx, dh/dz) no ponto p (mundo, xz).
  vec2 waterGrad(vec2 p) {
    waterRippleG = vec2(0.0);
    vec2 g = waterWave(p, vec2(0.8, 0.6), 1.6, 1.0, 0.010);
    g += waterWave(p, vec2(-0.55, 0.83), 2.7, 1.5, 0.005);
    g += waterWave(p, vec2(0.12, -0.99), 4.4, 2.1, 0.0022);
    for (int i = 0; i < ${RIPPLE_COUNT}; i++) {
      vec4 r = uRipples[i];
      float age = uWaterTime - r.z;
      if (age < 0.0 || age > ${RIPPLE_LIFE.toFixed(1)} || r.w <= 0.0) continue;
      vec2 d = p - r.xy;
      float dist = length(d) + 0.0001;
      float front = dist - age * 0.85;
      float env = exp(-front * front * 2.2) * exp(-age * 0.9) * r.w / (1.0 + dist * 1.5);
      waterRippleG += (d / dist) * (cos(front * 17.0) * 0.26 * env);
    }
    return g + waterRippleG;
  }
`;

// Liga as ondas num material da água (piscina funda e lâmina rasa).
function waterShader(shader, extraOutput) {
  Object.assign(shader.uniforms, WATER_UNIFORMS);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  const hook = shader.fragmentShader.includes('#include <opaque_fragment>')
    ? '#include <opaque_fragment>'
    : '#include <output_fragment>';
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${WATER_GLSL}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec2 waterG = waterGrad(vWaterPos.xz);
      vec3 waterN = normalize(vec3(-waterG.x, 1.0, -waterG.y));
      normal = normalize((viewMatrix * vec4(waterN, 0.0)).xyz) * (gl_FrontFacing ? 1.0 : -1.0);`)
    .replace(hook, `
      // Reflexo do teto claro (com as placas de luz) distorcido pelas ondas.
      if (gl_FrontFacing) {
        vec3 waterView = normalize(vWaterPos - cameraPosition);
        vec3 waterR = reflect(waterView, waterN);
        float waterUp = max(waterR.y, 0.0);
        float waterSchlick = 0.14 + 0.86 * pow(1.0 - clamp(-waterView.y, 0.0, 1.0), 5.0);
        float waterRefl = smoothstep(0.05, 0.5, waterUp) * 0.45 * waterSchlick;
        outgoingLight += vec3(0.55, 0.72, 0.95) * waterRefl;
        // Anéis: a crista virada para a luz do teto brilha, o outro lado escurece.
        float ringShade = dot(waterRippleG, normalize(vec2(0.35, 0.75)));
        float ringLight = clamp(ringShade * 1.5, -0.22, 0.45) + clamp(length(waterRippleG) * 0.5, 0.0, 0.2);
        outgoingLight = max(outgoingLight + vec3(0.45, 0.62, 0.9) * ringLight, vec3(0.0));
      }
      ${extraOutput}
      ${hook}`);
}

AFRAME.registerComponent('quantum-map', {
  schema: {
    bitstring: { type: 'string', default: '010110101100' },
    stairsVisible: { type: 'boolean', default: false },
    // Posição medida da porta (índice em doorCandidates); -1 = ainda indefinida.
    door: { type: 'number', default: -1 },
    floor: { type: 'number', default: 1 },
    // Visual do andar (js/map-themes.js): backrooms ou poolrooms. O labirinto é o mesmo.
    theme: { type: 'string', default: 'backrooms' },
  },

  init() {
    this.theme = mapTheme(this.data.theme);
    this.materials = this.createMaterials(this.theme);
    this.consumed = new Set();
    this.respawnTimers = new Map();
    this.onItemConsumed = ({ detail }) => {
      this.consumed.add(detail.id);
      this.scheduleLobbyRespawn(detail.id);
      this.reportItems();
    };
    this.el.sceneEl.addEventListener('qps-collected', this.onItemConsumed);
    this.el.sceneEl.addEventListener('almond-water-drunk', this.onItemConsumed);
    this.el.sceneEl.addEventListener('repellent-collected', this.onItemConsumed);
    this.onGeneratorReady = () => this.renderMap();
    window.addEventListener('quantum-generator-ready', this.onGeneratorReady);
    this.renderMap();
  },

  remove() {
    this.clearStaticMeshes();
    this.disposeMaterials();
    window.removeEventListener('quantum-generator-ready', this.onGeneratorReady);
    this.el.sceneEl.removeEventListener('qps-collected', this.onItemConsumed);
    this.el.sceneEl.removeEventListener('almond-water-drunk', this.onItemConsumed);
    this.el.sceneEl.removeEventListener('repellent-collected', this.onItemConsumed);
    this.clearRespawnTimers();
  },

  clearRespawnTimers() {
    this.respawnTimers.forEach((timer) => window.clearTimeout(timer));
    this.respawnTimers.clear();
  },

  // No lobby, os itens de treino voltam LOBBY_RESPAWN_MS depois de usados.
  scheduleLobbyRespawn(id) {
    const def = this.lobbyItems?.find((item) => item.id === id);
    if (this.data.floor !== 0 || !def || def.persistent || this.respawnTimers.has(id)) return;

    this.respawnTimers.set(id, window.setTimeout(() => {
      this.respawnTimers.delete(id);
      this.consumed.delete(id);
      if (this.data.floor !== 0 || this.el.querySelector(`[data-item-id="${id}"]:not([data-consumed])`)) return;
      this.spawnLobbyItem(def);
    }, LOBBY_RESPAWN_MS));
  },

  disposeMaterials() {
    Object.values(this.materials || {}).forEach((material) => {
      material.map?.dispose();
      material.normalMap?.dispose();
      material.dispose();
    });
  },

  update(oldData) {
    if (oldData.floor !== undefined && oldData.floor !== this.data.floor) {
      this.consumed.clear();
      this.clearRespawnTimers();
    }

    const themeChanged = oldData.theme !== undefined && oldData.theme !== this.data.theme;
    if (themeChanged) {
      this.clearStaticMeshes();
      this.disposeMaterials();
      this.theme = mapTheme(this.data.theme);
      this.materials = this.createMaterials(this.theme);
    }

    const sameMap = !themeChanged && oldData.floor === this.data.floor && oldData.bitstring === this.data.bitstring;
    const doorChanged = oldData.stairsVisible !== this.data.stairsVisible || oldData.door !== this.data.door;
    if (sameMap && doorChanged && this.mapInfo) {
      // Medir com o QPS colapsa a porta numa das posições possíveis: o
      // labirinto (inclusive os trechos que já se reorganizaram) continua igual.
      this.mapInfo.stairs = this.doorCell(this.mapInfo.doorCandidates, this.mapInfo.stairs);
      this.el.querySelector('#stairs')?.remove();
      this.rebuildWalls();
      if (this.data.stairsVisible && !this.el.querySelector('#stairs')) {
        this.addStairs(this.mapInfo.stairs, this.mapInfo.origin, this.mapInfo.cellSize);
      }
      return;
    }
    if (!sameMap || doorChanged) {
      this.renderMap();
    }
  },

  doorCell(candidates, fallback) {
    const cell = candidates?.[this.data.door];
    return cell ? { ...cell, visible: this.data.stairsVisible } : fallback;
  },

  renderMap() {
    const physics = window.quantumPhysics;
    if (typeof window.generateQuantumMap !== 'function' || !physics) return;

    this.el.replaceChildren();
    this.clearStaticMeshes();
    // O lugar seguro do andar anterior deixa de valer (addSavePoint publica o novo).
    window.quantumSafePlace = null;
    // Andar 0 = lobby de treinamento (sala fixa); os outros vêm do bitstring.
    const lobby = this.data.floor === 0 && typeof window.generateLobbyMap === 'function';
    // Duo: o lobby do operador tem a porta do corredor no lugar da sala de treino.
    // O corredor do operador: no lobby dele e, quando o explorador chega à sala
    // do operador, no lobby do explorador também (os dois ficam na mesma sala).
    const coop = window.quantumCoop;
    // Exploração livre do duo (phase-zero.js): a porta da fase 5 leva ao corredor do operador.
    const corridor = Boolean(window.quantumPlayer?.freeRoamCorridor) || Boolean(coop?.active && (coop.role === 'operator' || (coop.role === 'explorer' && (coop.floor?.kind === 'arrival' || coop.kind === 'arrival'))));
    const map = lobby ? window.generateLobbyMap(undefined, { corridor }) : window.generateQuantumMap(this.data.bitstring);
    // Poolrooms: células maiores (salas mais amplas); lobby e Backrooms, 1,05 m.
    const cellSize = (!lobby && this.theme?.cellSize) || physics.CELL_SIZE;
    const size = map.maze.length;
    // Poolrooms: paredes de 8,4 m (theme.wallHeight); lobby e Backrooms, 2,8 m.
    const height = (!lobby && this.theme?.wallHeight) || physics.WALL_HEIGHT;
    const origin = -((cellSize * size) / 2) + cellSize / 2;
    const superposed = lobby
      ? (map.superposed ?? window.LOBBY_LAYOUT.superposed).map((wall) => ({ ...wall }))
      : this.withHardwareAmplitudes(physics.findSuperposedWalls(map.maze, map.bitstring), map);

    window.quantumWorld = physics.createMazeWorld(map.maze, { cellSize, superposed });
    if (lobby) window.quantumWorld.lobbyMaxZ = map.lobbyMaxZ;
    if (lobby && map.facade) window.quantumWorld.facade = { ...map.facade };
    if (!lobby) this.prepareDoorSuperposition(map);

    if (!lobby) map.stairs = this.doorCell(map.doorCandidates, map.stairs);
    this.mapInfo = {
      stairs: map.stairs, doorCandidates: map.doorCandidates || [], origin, cellSize, height, lobby, bitstring: map.bitstring, corridor: map.corridor || null,
      // Qual qubit gerou cada região (mini-quadro do HUD); a decoerência atualiza o bit.
      regions: (map.regions || []).map((region) => ({ ...region })),
    };
    this.superposedEls = new Map();
    this.rebuildWalls();

    const { panels, fixtures } = buildLightPanels(map.maze, {
      origin,
      cellSize,
      height,
      random: this.seededRandom(map.bitstring),
      offChance: lobby ? 0 : 0.3,
    });
    this.addStaticMesh('light-panels', panels, this.materials.lightPanel);
    window.quantumLightFixtures = fixtures;
    // Teto e luzes na altura real das paredes deste mapa: o tema das Backrooms
    // tem 3,6 m, mas o lobby (inclusive o do duo, com o tema das Backrooms)
    // continua com 2,8 m. Sem isso o teto subia e sobrava um vão escuro.
    const ceiling = document.getElementById('backrooms-ceiling');
    if (ceiling) ceiling.object3D.position.y = height;
    const rig = document.querySelector('[fixture-lights]');
    const lightY = height - 0.2;
    if (rig?.components['fixture-lights']) rig.setAttribute('fixture-lights', 'height', lightY);
    rig?.querySelectorAll('[light]').forEach((light) => { light.object3D.position.y = lightY; });


    // Paredes em superposição continuam separadas porque mudam de material.
    superposed.forEach((wall) => this.addSuperposedWall(wall));

    if (lobby) buildLobby(this.el, origin, cellSize, { maxZ: map.lobbyMaxZ, metal: this.theme.id === 'lobby' });

    // Lobby do operador no duo: sem porta amarela (a porta do corredor fica no lugar).
    if ((this.data.stairsVisible || lobby) && !map.corridor) {
      this.addStairs(map.stairs, origin, cellSize);
    }

    if (lobby) this.addLobbyItems(origin, cellSize);
    else this.addItems(map, origin, cellSize);
    // Poolrooms: o andar alaga depois dos itens, que viram ilhas secas de descanso.
    if (!lobby && this.theme.water) this.rebuildWater([map.stairs]);
    this.reportItems();
    this.el.setAttribute('data-map-state', map.state);
    window.quantumMapStats = {
      renders: (window.quantumMapStats?.renders ?? 0) + 1,
      bitstring: map.bitstring,
      stairsVisible: this.data.stairsVisible,
      stairs: `${map.stairs.x},${map.stairs.z}`,
      doorModel: Boolean(document.querySelector('#door-yellow-model')?.data),
    };
    this.el.sceneEl.emit('maze-world-updated', { stairs: map.stairs, items: this.itemCells, lobby, corridor: map.corridor || null });
  },

  // Água "sem fundo" das Poolrooms: quase o andar todo (planFlood). O jogador
  // nada nela (swim-controller.js) e o monstro da água só anda nela. Opaca, para o chão não aparecer: perto da
  // borda tem um tom verde-água e escurece até o preto no meio (cor por vértice).
  // Refeita quando a decoerência reorganiza um trecho do andar.
  rebuildWater(keepDry = []) {
    const world = window.quantumWorld;
    const info = this.mapInfo;
    if (!world || !info || info.lobby || !this.theme.water) return;
    const name = 'water';
    [name, 'shallow', 'bridges', 'coping', 'pool-floor', 'pool-pit', 'pool-bottom'].forEach((entry) => {
      const old = this.el.getObject3D(entry);
      if (!old) return;
      old.geometry.dispose();
      this.el.removeObject3D(entry);
      this.staticMeshes = (this.staticMeshes || []).filter((other) => other !== entry);
    });
    const head = document.getElementById('player-head')?.object3D.position;
    const playerCell = head && window.quantumPhysics?.worldToCell(world, head.x, head.z);
    world.water = planFlood(world.maze, {
      keepDry: [...keepDry, ...(info.doorCandidates || []), info.stairs, ...(this.itemCells || []),
        // Quem está em terra continua em terra; quem está nadando segue na água.
        ...(window.quantumPlayer?.swimming ? [] : [playerCell])],
    });
    // Pontes: o jogador anda por cima; para o monstro continuam sendo água.
    world.bridges = world.water.bridges || new Set();
    const toCell = (cell) => {
      const [x, z] = cell.split(',').map(Number);
      return { x, z };
    };
    const bridges = [...world.bridges].map(toCell);
    const cells = [...world.water].map(toCell).concat(bridges);
    const shade = waterShade(cells, { falloff: 1.4 });
    const water = buildFloorQuads(cells, {
      origin: info.origin, cellSize: info.cellSize, y: POOL_WATER_LEVEL,
      colorAt: (x, z, sx, sz) => {
        const t = shade(x, z, sx, sz);
        return [0.005 + 0.45 * t, 0.012 + 0.75 * t, 0.018 + 0.75 * t];
      },
    });
    this.addStaticMesh(name, water, this.materials.water);
    const mesh = this.el.getObject3D(name);
    if (mesh) mesh.renderOrder = 2;
    this.addStaticMesh('bridges', buildSlabs(bridges, { origin: info.origin, cellSize: info.cellSize }), this.materials.wall);
    const swim = new Set([...world.water, ...world.bridges]);
    this.addStaticMesh('coping', buildPoolCoping(swim, { origin: info.origin, cellSize: info.cellSize }), this.materials.baseboard);
    // Piscina funda de verdade: o plano do chão some nas Poolrooms (map-theme)
    // e o chão de azulejo só existe fora da água; na água há um fosso de
    // POOL_DEPTH metros com paredões de azulejo e fundo preto.
    const dryFloor = [];
    world.maze.forEach((row, z) => row.forEach((_, x) => {
      if (!world.water.has(`${x},${z}`)) dryFloor.push({ x, z });
    }));
    this.addStaticMesh('pool-floor', buildFloorQuads(dryFloor, {
      origin: info.origin, cellSize: info.cellSize, y: 0, uvScale: this.theme.wallTile || 1,
    }), this.materials.wall);
    this.addStaticMesh('pool-pit', buildPoolPit(world.water, {
      origin: info.origin, cellSize: info.cellSize, depth: POOL_DEPTH, tile: this.theme.wallTile || 1,
    }), this.materials.wall);
    this.addStaticMesh('pool-bottom', buildFloorQuads(cells, {
      origin: info.origin, cellSize: info.cellSize, y: -POOL_DEPTH,
    }), this.materials.poolBottom);
    // O resto do andar fica alagado: lâmina rasa e transparente na mesma altura
    // da piscina funda (a superfície é contínua). O jogador anda por ela; o
    // chão, a borda das piscinas e as pontes aparecem por baixo da água.
    const shallow = [];
    world.maze.forEach((row, z) => row.forEach((_, x) => {
      if (!world.water.has(`${x},${z}`)) shallow.push({ x, z });
    }));
    this.addStaticMesh('shallow', buildFloorQuads(shallow, {
      origin: info.origin, cellSize: info.cellSize, y: POOL_WATER_LEVEL,
    }), this.materials.shallow);
    const shallowMesh = this.el.getObject3D('shallow');
    if (shallowMesh) shallowMesh.renderOrder = 3;
    this.el.sceneEl.emit('pool-water-updated', { cells, bridges });
  },

  // Paredes fixas viram um único mesh (poucas draw calls no Quest). Refeito
  // quando um trecho fora da vista se reorganiza (decoerência) ou a porta abre.
  rebuildWalls() {
    const world = window.quantumWorld;
    const info = this.mapInfo;
    if (!world || !info) return;
    ['walls', 'baseboards'].forEach((name) => {
      const mesh = this.el.getObject3D(name);
      if (!mesh) return;
      mesh.geometry.dispose();
      this.el.removeObject3D(name);
      this.staticMeshes = (this.staticMeshes || []).filter((entry) => entry !== name);
    });
    const { walls, baseboards } = buildWallGeometry(world.maze, {
      origin: info.origin,
      cellSize: info.cellSize,
      height: info.height,
      tile: this.theme.wallTile,
      isStatic: (x, z) => !world.superposed.has(`${x},${z}`),
      doorway: (this.data.stairsVisible || info.lobby) && !info.corridor ? info.stairs : null,
    });
    this.addStaticMesh('walls', walls, this.materials.wall);
    this.addStaticMesh('baseboards', baseboards, this.materials.baseboard);
  },

  // HÍBRIDO COM O HARDWARE. As medições do computador quântico da IBM para este
  // andar (banco gravado) dão a chance de cada qubit valer 1. Cada parede em
  // superposição nasce com essa chance de ser passagem: o ângulo RY é escolhido
  // para que sin²(θ/2) = P(qubit da região dela = 1).
  hardwareEntry() {
    const bank = window.quantumBank?.data;
    return bank ? window.quantumBank.pickEntry(bank, this.data.floor) : null;
  },

  withHardwareAmplitudes(walls, map) {
    const entry = this.hardwareEntry();
    const regions = map.regions || [];
    if (!entry || !regions.length || !window.quantumBank?.qubitMarginals) return walls;
    const marginals = window.quantumBank.qubitMarginals(entry.counts);
    const inside = (x, z) => regions.find((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
    return walls.map((wall) => {
      // Parede na fronteira: usa a região vizinha.
      const region = inside(wall.x, wall.z) || inside(wall.x - 1, wall.z) || inside(wall.x + 1, wall.z)
        || inside(wall.x, wall.z - 1) || inside(wall.x, wall.z + 1);
      if (!region) return wall;
      const p = marginals[region.qubit];
      return { ...wall, offset: Number((2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, p))))).toFixed(4)), qubit: region.qubit };
    });
  },

  // A porta vira 2 qubits no simulador, com as amplitudes iniciais tiradas das
  // frequências do hardware (mesma regra do sorteio: valor do bitstring módulo
  // o número de posições). Ela só colapsa quando o QPS mede.
  prepareDoorSuperposition(map) {
    const physics = window.quantumPhysics;
    const n = map.doorCandidates?.length || 0;
    if (!n || !physics?.setDoorSuperposition) return;
    const entry = this.hardwareEntry();
    const probs = Array(n).fill(0);
    let total = 0;
    Object.entries(entry?.counts || {}).forEach(([bits, count]) => {
      probs[(Number.parseInt(bits, 2) || 0) % n] += count;
      total += count;
    });
    const door = physics.setDoorSuperposition(window.quantumWorld, total ? probs.map((c) => c / total) : Array(n).fill(1 / n));
    door.source = entry?.source || 'uniforme';
    door.backend = entry?.backend || null;
    // Porta já medida (andar retomado do salvamento): estado colapsado nela.
    if (this.data.door >= 0) {
      door.reg.re.fill(0);
      door.reg.im.fill(0);
      door.reg.re[this.data.door] = 1;
      door.measured = this.data.door;
    }
  },

  addSuperposedWall({ x, z, offset }) {
    const { origin, cellSize, height } = this.mapInfo;
    const wall = document.createElement('a-box');
    wall.setAttribute('superposed-wall', { offset, x, z });
    wall.setAttribute('width', cellSize + 0.01);
    wall.setAttribute('height', height);
    wall.setAttribute('depth', cellSize + 0.01);
    wall.setAttribute('position', `${origin + x * cellSize} ${height / 2} ${origin + z * cellSize}`);
    wall.setAttribute('backrooms-wall', `texture: ${this.theme.superposedTexture || '#wall-texture'}; textured: ${Boolean(this.theme.superposedTexture)}; color: ${this.theme.wallColor || '#ffffff'}; repeat: 1 1; offset: 0 0; textureScale: ${this.theme.wallTile}`);
    this.el.appendChild(wall);
    this.superposedEls.set(`${x},${z}`, wall);
    window.quantumWorld?.superposed.set(`${x},${z}`, offset);
  },

  // Chamado pela decoerência depois de reorganizar um setor (já mudado em
  // quantumWorld.maze): troca as paredes em superposição do setor e refaz o mesh.
  applySectorChange(sector, superposed = []) {
    const world = window.quantumWorld;
    if (!world || !this.mapInfo) return;
    superposed = this.withHardwareAmplitudes(superposed, { regions: this.mapInfo.regions, maze: world.maze });
    [...this.superposedEls.entries()].forEach(([key, el]) => {
      const [x, z] = key.split(',').map(Number);
      if (x < sector.minX || x > sector.maxX || z < sector.minZ || z > sector.maxZ) return;
      el.parentNode?.removeChild(el);
      this.superposedEls.delete(key);
      world.superposed.delete(key);
      world.collapsed.delete(key);
    });
    superposed.forEach((wall) => this.addSuperposedWall(wall));
    // Refazer paredes e água no mesmo quadro (mais as paredes novas em
    // superposição) passava do tempo de um quadro no Quest e a imagem
    // engasgava a cada reorganização. O trecho está fora da vista: cada parte
    // é refeita num quadro seguinte. A colisão já usa o labirinto novo.
    this.deferredRebuilds = ['walls', 'water'];
  },

  // Uma reconstrução adiada por quadro (ver applySectorChange).
  runDeferredRebuild() {
    const job = this.deferredRebuilds?.shift();
    if (job === 'walls') this.rebuildWalls();
    else if (job === 'water') this.rebuildWater();
  },

  // Modo cooperativo: o operador manda o labirinto inteiro (uma linha de texto
  // por fileira) e as paredes em superposição. Só o que mudou é refeito.
  applyWorldState(rows, superposed = [], regionBits = '') {
    const world = window.quantumWorld;
    if (!world || !this.mapInfo || this.mapInfo.lobby || rows?.length !== world.size) return false;
    let changed = false;
    rows.forEach((row, z) => {
      for (let x = 0; x < world.size; x += 1) {
        const value = row[x] === '#' ? '#' : '.';
        if (world.maze[z][x] !== value) {
          world.maze[z][x] = value;
          changed = true;
        }
      }
    });
    const next = new Map(superposed.map((wall) => [`${wall.x},${wall.z}`, wall]));
    [...this.superposedEls.entries()].forEach(([key, el]) => {
      if (next.has(key) && next.get(key).offset === world.superposed.get(key)) return;
      el.parentNode?.removeChild(el);
      this.superposedEls.delete(key);
      world.superposed.delete(key);
      world.collapsed.delete(key);
      changed = true;
    });
    next.forEach((wall, key) => {
      if (this.superposedEls.has(key)) return;
      this.addSuperposedWall(wall);
      changed = true;
    });
    [...String(regionBits)].forEach((bit, qubit) => {
      const region = this.mapInfo.regions?.[qubit];
      if (!region || region.bit === bit) return;
      region.bit = bit;
      region.type = bit === '1' ? 'sala aberta' : 'corredores';
    });
    if (changed) this.rebuildWalls();
    return changed;
  },

  // Um QPS por andar (até ser coletado) e garrafas de Água de Amêndoa espalhadas.
  addItems(map, origin, cellSize) {
    // Itens nunca caem na água das Poolrooms (no render ela ainda não existe:
    // o andar alaga depois e os itens ficam em ilhas secas).
    const water = [...(window.quantumWorld?.water || []), ...(window.quantumWorld?.bridges || [])].map((cell) => {
      const [x, z] = cell.split(',').map(Number);
      return { x, z };
    });
    const exclude = [
      ...water,
      { x: 1, z: 1 }, { x: 2, z: 1 }, { x: 1, z: 2 },
      { x: map.stairs.x, z: map.stairs.z },
    ];
    const cells = window.quantumPhysics.pickFloorCells(map.maze, map.bitstring, 3, exclude);
    // Os props evitam estas células para não esconder as garrafas. O QPS não
    // fica mais nos andares: o jogador pega no lobby e leva consigo.
    this.itemCells = cells.slice(1);
    const items = [
      { type: 'almond-water', cell: cells[1] },
      { type: 'almond-water', cell: cells[2] },
    ];
    // Duo: na última fase do explorador fica o REPELENTE DE SORRISOS (a última
    // porta só abre com ele; é o que afasta os partygoers do operador).
    const coop = window.quantumCoop;
    const lastPhase = coop?.active && coop.role === 'explorer' && coop.kind === 'phase' &&
      coop.phase >= (coop.floor?.phases ?? 5);
    // Vertical slice: a lata fica no caminho até a porta (a ~45%) e uma garrafa
    // mais adiante, para caber em 3 min 30 s sem caça ao tesouro.
    const onPath = coop?.floor?.slice && coop.kind === 'phase' ? slicePathCells(map.maze, map.doorCandidates?.[coop.floor.door]) : null;
    if (onPath && lastPhase) cells[0] = onPath.repellent;
    if (onPath) {
      items[0].cell = onPath.water;
      this.itemCells.push(onPath.water);
    }
    if (lastPhase && !window.quantumPlayer?.repellent && cells[0]) {
      items.push({ type: 'repellent', cell: cells[0] });
      this.itemCells.push(cells[0]);
    }
    // Ponto de save (o LUGAR SEGURO, safe-place.js): no solo (andares 1 a 10),
    // no centro de um bloco livre sorteado pelo bitstring, longe da entrada,
    // das portas e das garrafas; no vertical slice, no caminho até a porta.
    // O canteiro todo entra em itemCells: props, a agente, a água e a IA ficam fora.
    const safe = !window.quantumPlayer?.savePoints ? null
      : (onPath ? onPath.save
        : (!coop?.active ? pickSafePlace(map.maze, {
          seed: map.bitstring,
          avoid: [...exclude, ...(map.doorCandidates || []), ...this.itemCells],
        }) : null));
    if (safe) {
      this.addSavePoint(safe, origin, cellSize);
      this.itemCells.push(...safePlaceArea(safe, safe.span));
    }

    items.forEach(({ type, cell }, index) => {
      const id = `${this.data.floor}-${type}-${index + 1}`;
      if (!cell || this.consumed.has(id)) return;

      let item;
      if (type === 'qps') item = this.createQps();
      else if (type === 'repellent') item = this.createGear('repellent');
      else item = this.createAlmondWater();
      const y = type === 'repellent' ? 0.9 : 1.05;
      item.setAttribute('position', `${origin + cell.x * cellSize} ${y} ${origin + cell.z * cellSize}`);
      item.dataset.item = type;
      item.dataset.itemId = id;
      item.dataset.cellX = cell.x;
      item.dataset.cellZ = cell.z;
      this.el.appendChild(item);
    });
  },

  // LUGAR SEGURO (save-point.js): no centro do bloco livre, girado pelo
  // bitstring (cada andar mostra o banco e a placa de um lado).
  addSavePoint(cell, origin, cellSize) {
    const turn = (cell.x * 7 + cell.z * 3) % 4;
    const point = document.createElement('a-entity');
    point.setAttribute('position', `${origin + cell.x * cellSize} 0 ${origin + cell.z * cellSize}`);
    point.setAttribute('rotation', `0 ${turn * 90} 0`);
    const wallHeight = this.mapInfo?.height || 2.8;
    point.setAttribute('save-point', { span: cell.span || 1, cellSize, wallHeight });
    // As entidades não entram no canteiro (quantum-ghost.js, water-monster.js)
    // e, com o jogador dentro dele, não tiram sanidade.
    const span = cell.span || 1;
    const radius = (SAFE_PLACE.width / 2) * safePlaceScale(span, cellSize, wallHeight);
    const center = { x: origin + cell.x * cellSize, z: origin + cell.z * cellSize };
    window.quantumSafePlace = {
      center,
      radius,
      cells: new Set(safePlaceArea(cell, span).map((c) => `${c.x},${c.z}`)),
      contains: (x, z, margin = 0) => Math.hypot(x - center.x, z - center.z) <= radius + margin,
    };
    point.dataset.savePoint = `${cell.x},${cell.z}`;
    point.id = 'save-point';
    this.el.appendChild(point);
  },

  // Duo: o explorador conta ao operador onde estão as garrafas e o repelente
  // deste andar (o operador mostra no mapa dele). No lobby manda lista vazia.
  reportItems() {
    const coop = window.quantumCoop;
    if (!coop?.active || coop.role !== 'explorer' || typeof coop.send !== 'function') return;
    const items = this.data.floor === 0 ? [] : [...this.el.querySelectorAll('[data-item][data-cell-x]')]
      .filter((el) => !el.dataset.consumed && !this.consumed.has(el.dataset.itemId))
      .map((el) => ({ type: el.dataset.item, x: Number(el.dataset.cellX), z: Number(el.dataset.cellZ) }));
    coop.send({ t: 'items', items });
  },

  // Lobby: os três equipamentos (cada um na mesa da sua estação; ficam com o
  // jogador o jogo todo) e uma Água de Amêndoa de treino.
  addLobbyItems(origin, cellSize) {
    const { almondWater, qps, qlink, visor } = window.LOBBY_LAYOUT.items;
    this.itemCells = [almondWater];
    this.lobbyItems = [
      { type: 'almond-water', cell: almondWater, id: '0-almond-water-0', origin, cellSize },
    ];
    const gear = window.quantumPlayer?.gear || {};
    [['qlink', qlink], ['visor', visor], ['qps', qps]].forEach(([type, cell]) => {
      if (!gear[type]) this.lobbyItems.push({ type, cell, id: `0-${type}`, origin, cellSize, persistent: true });
    });
    this.lobbyItems.forEach((def) => {
      if (!this.consumed.has(def.id)) this.spawnLobbyItem(def);
    });
  },

  spawnLobbyItem({ type, cell, id, origin, cellSize, persistent }) {
    const item = type === 'almond-water' ? this.createAlmondWater() : this.createGear(type);
    const y = cell.y ?? 1.05;
    item.setAttribute('position', `${origin + cell.x * cellSize} ${y} ${origin + cell.z * cellSize}`);
    item.dataset.item = type;
    item.dataset.itemId = id;
    // O QPS do lobby é o de verdade (persistente); a garrafa é de treino.
    item.dataset.training = persistent ? 'false' : 'true';
    this.el.appendChild(item);
  },

  // Equipamentos: relógio (Q-LINK), óculos (Visor Zeta) e chip (QPS). Os
  // modelos são pequenos de verdade (o chip tem 4 cm), então vêm ampliados.
  createGear(type) {
    const config = {
      qps: { model: '#chip-qps-model', scale: 4, color: '#44ffcc' },
      qlink: { model: '#relogio-qlink-model', scale: 1.6, color: '#ff9a3c' },
      visor: { model: '#oculos-zeta-model', scale: 1.6, color: '#b46bff' },
      // Lata do REPELENTE DE SORRISOS (~27 cm).
      repellent: { model: 'url(assets/models/smiler-repellent.glb)', scale: 1, color: '#ff9628', size: 0.27 },
    }[type];
    const gear = document.createElement('a-entity');
    const model = document.createElement('a-entity');
    model.setAttribute('gltf-model', config.model);
    model.setAttribute('scale', `${config.scale} ${config.scale} ${config.scale}`);
    // Apoia o modelo no tampo: a base fica na altura do item e o centro no eixo
    // do giro (os modelos do pack não vêm centralizados).
    model.addEventListener('model-loaded', () => {
      gear.object3D.updateMatrixWorld(true);
      if (config.size) {
        const raw = new THREE.Box3().setFromObject(model.object3D).getSize(new THREE.Vector3());
        const largest = Math.max(raw.x, raw.y, raw.z);
        if (largest > 0) model.object3D.scale.multiplyScalar(config.size / largest);
        gear.object3D.updateMatrixWorld(true);
      }
      const box = new THREE.Box3().setFromObject(model.object3D);
      if (box.isEmpty()) return;
      const center = gear.object3D.worldToLocal(box.getCenter(new THREE.Vector3()));
      const base = gear.object3D.worldToLocal(new THREE.Vector3(0, box.min.y, 0).setX(box.getCenter(new THREE.Vector3()).x).setZ(box.getCenter(new THREE.Vector3()).z));
      model.object3D.position.x -= center.x;
      model.object3D.position.z -= center.z;
      model.object3D.position.y -= base.y;
    });
    const glow = document.createElement('a-entity');
    glow.setAttribute('light', `type: point; color: ${config.color}; intensity: 0.5; distance: 1.6`);
    glow.setAttribute('position', '0 0.15 0');
    gear.append(model, glow);
    gear.classList.add('clickable');
    gear.dataset.gear = type;
    gear.setAttribute('animation', 'property: rotation; to: 0 360 0; loop: true; dur: 16000; easing: linear');
    return gear;
  },

  createAlmondWater() {
    const bottle = document.createElement('a-entity');
    // Modelo "Almond Water [Backrooms]" (CrZ, CC BY 4.0): ~4,3 unidades de altura,
    // já centralizado na origem. Escala para ~22 cm no ponto do item.
    const model = document.createElement('a-entity');
    model.setAttribute('gltf-model', '#almond-water-model');
    model.setAttribute('scale', '0.0515 0.0515 0.0515');
    bottle.appendChild(model);
    // Brilho próprio (emissive) para a garrafa não sumir no escuro, sem luz extra.
    model.addEventListener('model-loaded', () => {
      model.object3D.traverse((object) => {
        if (!object.isMesh || !object.material) return;
        object.material.emissive?.set('#6b5a30');
        object.material.emissiveIntensity = 0.6;
      });
    });
    bottle.setAttribute('animation', 'property: rotation; to: 0 360 0; loop: true; dur: 9000; easing: linear');
    return bottle;
  },

  // Porta amarela (PSX Liminal Kit) embutida na parede, com escuridão atrás.
  addStairs(stairsCell, origin, cellSize) {
    const wall = stairsCell.wall || { dx: 0, dz: 1 };
    const half = cellSize / 2;
    const faceX = origin + stairsCell.x * cellSize + wall.dx * half;
    const faceZ = origin + stairsCell.z * cellSize + wall.dz * half;
    const stairs = document.createElement('a-entity');

    stairs.setAttribute('id', 'stairs');
    stairs.setAttribute('position', `${faceX} 0 ${faceZ}`);
    // A frente da porta (+Z do modelo) fica virada para dentro da sala.
    stairs.setAttribute('rotation', `0 ${THREE.MathUtils.radToDeg(Math.atan2(-wall.dx, -wall.dz))} 0`);
    stairs.setAttribute('data-stairs', 'true');

    const door = document.createElement('a-entity');
    door.setAttribute('gltf-model', '#door-yellow-model');
    door.setAttribute('door-proximity-animation', 'target: #player-head; radius: 2.5');
    door.setAttribute('class', 'door-yellow');
    // No lobby, o batente da porta de saída é de metal (lobby-metal.js); a
    // folha amarela continua a mesma.
    if (this.mapInfo?.lobby && this.theme.id === 'lobby') {
      door.addEventListener('model-loaded', () => {
        window.lobbyMetal?.applyToObject(door.getObject3D('mesh'), { filter: (node) => LOBBY_DOOR_CASING.has(node.name) });
      }, { once: true });
    }
    stairs.appendChild(door);

    // Escuridão: uma caixa preta por dentro, no vão da parede atrás da porta.
    const darkness = document.createElement('a-entity');
    darkness.setAttribute('geometry', 'primitive: box; width: 0.98; height: 2.19; depth: 1.2');
    darkness.setAttribute('material', 'shader: flat; color: #000000; side: back; fog: false');
    // Fundo 4 mm acima do carpete para cobrir o chão dentro do vão.
    darkness.setAttribute('position', '0 1.099 -0.6');
    stairs.appendChild(darkness);

    // Brilho ciano pulsando na frente da porta para ela ser achada no escuro.
    const glow = document.createElement('a-entity');
    glow.setAttribute('light', 'type: point; color: #44ffcc; intensity: 0.6; distance: 3.5');
    glow.setAttribute('position', '0 2.0 0.5');
    glow.setAttribute('animation', 'property: light.intensity; from: 0.25; to: 0.8; dir: alternate; loop: true; dur: 900');
    stairs.appendChild(glow);

    const trigger = document.createElement('a-box');
    trigger.setAttribute('id', 'stairs-trigger');
    trigger.setAttribute('visible', 'false');
    trigger.setAttribute('width', '1');
    trigger.setAttribute('height', '2.2');
    trigger.setAttribute('depth', '0.4');
    trigger.setAttribute('position', '0 1 0');
    trigger.setAttribute('class', 'stairs-collider');
    trigger.setAttribute('floor-transition', 'target: #player-head; radius: 0.75');
    stairs.appendChild(trigger);

    // Último andar do modo história: a porta é a SAÍDA. Placa verde acesa em
    // cima e luz branca forte, para dar para achar de longe mesmo na névoa vermelha.
    if (window.quantumPlayer?.finalExit && this.data.floor > 0) {
      glow.setAttribute('light', 'type: point; color: #ffffff; intensity: 1.6; distance: 7');
      glow.setAttribute('animation', 'property: light.intensity; from: 1.0; to: 2.2; dir: alternate; loop: true; dur: 700');
      const sign = document.createElement('a-entity');
      sign.setAttribute('position', '0 2.45 0.06');
      // O texto do canvas-text tem fonte fixa: a placa fica grande pela escala.
      sign.setAttribute('scale', '2.4 2.4 1');
      sign.setAttribute('canvas-text', { value: 'SAÍDA', align: 'center', color: '#3dff7a', width: 0.32, overlay: false, style: 'terminal' });
      sign.setAttribute('id', 'exit-sign');
      stairs.appendChild(sign);
      // Do outro lado da porta, em vez de escuridão, luz forte.
      darkness.setAttribute('material', 'shader: flat; color: #fff6dc; side: back; fog: false');
    }

    this.el.appendChild(stairs);
  },

  createMaterials(theme = mapTheme('backrooms')) {
    const loader = new THREE.TextureLoader();
    const texture = (src, color = true) => {
      const map = loader.load(src);
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = 4;
      if (color && 'colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
      return map;
    };
    const pool = theme.id === 'poolrooms';

    const materials = {
      wall: new THREE.MeshStandardMaterial({
        map: theme.wallTexture ? texture(theme.wallTexture) : null,
        color: theme.wallColor || '#ffffff',
        normalMap: pool ? texture('assets/textures/poolrooms/tile-normal.png', false) : null,
        // Azulejo brilha um pouco; o papel de parede é fosco; as chapas do
        // lobby têm o valor do próprio tema.
        roughness: theme.wallRoughness ?? (pool ? 0.4 : 0.95),
        metalness: theme.wallMetalness ?? 0,
      }),
      baseboard: new THREE.MeshStandardMaterial({
        color: theme.baseboardColor, roughness: pool ? 0.5 : 0.8, metalness: theme.wallMetalness ?? 0,
      }),
      lightPanel: new THREE.MeshBasicMaterial({
        map: theme.lightPanel.texture ? texture(theme.lightPanel.texture) : null,
        vertexColors: true,
        color: theme.lightPanel.color,
      }),
    };
    if (theme.water) {
      materials.water = this.createWaterMaterial();
      materials.shallow = this.createShallowWaterMaterial(materials.water.map);
      materials.poolBottom = new THREE.MeshBasicMaterial({ color: '#010a0b' });
    }
    return materials;
  },

  // Água das Poolrooms, "sem fundo": opaca e escura, só com ondulações fracas
  // na superfície (canvas que desliza devagar no tick). Olhando para baixo é um
  // poço preto; de lado (ângulo rasante) a superfície reflete um verde-água
  // frio, como água muito funda. As luzes do teto viram brilhos (pouca rugosidade).
  createWaterMaterial() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    // Azul da água do modelo "VR-Animation water cube" (hantaro1917, CC BY
    // 4.0): cor lisa com variações bem suaves e largas (sem células nem
    // pontos que se repetem), para o brilho vir das ondas e das luzes.
    const img = ctx.createImageData(256, 256);
    const waves = [[1, 2, 0.3], [3, 1, 1.7], [2, -3, 4.1], [-4, 1, 2.6]];
    for (let y = 0; y < 256; y += 1) {
      for (let x = 0; x < 256; x += 1) {
        let v = 0;
        waves.forEach(([kx, ky, ph]) => { v += Math.sin(((kx * x + ky * y) / 256) * Math.PI * 2 + ph); });
        v /= waves.length;
        const i = (y * 256 + x) * 4;
        img.data[i] = 82 + v * 10;
        img.data[i + 1] = 133 + v * 14;
        img.data[i + 2] = 222 + v * 14;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    if ('colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({
      map,
      color: '#ffffff',
      vertexColors: true,
      // Dupla face: quem afunda vê a superfície escura por baixo.
      side: THREE.DoubleSide,
      roughness: 0.06,
      metalness: 0,
    });
    material.onBeforeCompile = (shader) => waterShader(shader, `
        // Fresnel: de cima, abismo; de lado, reflexo frio da superfície.
        float deepFacing = clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
        float deepFresnel = pow(1.0 - deepFacing, 4.0);
        outgoingLight = outgoingLight * (0.3 + 0.7 * deepFresnel) + vec3(0.02, 0.06, 0.16) * deepFresnel;`);
    return material;
  },

  // Água rasa que cobre o andar inteiro das Poolrooms: transparente e
  // esverdeada, com as mesmas ondulações da piscina funda (mesma textura, que
  // desliza no tick). De lado reflete mais (fresnel), de cima mostra o azulejo.
  createShallowWaterMaterial(map) {
    const material = new THREE.MeshStandardMaterial({
      map,
      color: '#7fa6e8',
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
      roughness: 0.05,
      metalness: 0,
    });
    material.onBeforeCompile = (shader) => waterShader(shader, `
        float shallowFacing = clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
        float shallowFresnel = pow(1.0 - shallowFacing, 3.0);
        diffuseColor.a = mix(diffuseColor.a, 0.9, shallowFresnel);
        // Onde a onda inclina, a lâmina fica mais visível (brilho das cristas).
        diffuseColor.a = min(1.0, diffuseColor.a + length(waterG) * 0.9);
        outgoingLight += vec3(0.03, 0.07, 0.18) * shallowFresnel;`);
    return material;
  },

  tick(time, delta) {
    if (this.deferredRebuilds?.length) this.runDeferredRebuild();
    const map = this.materials?.water?.map;
    if (!map) return;
    updateSplashes(Math.min(0.05, (delta || 16) / 1000));
    map.offset.set((time * 0.000012) % 1, (time * 0.000007) % 1);
    WATER_UNIFORMS.uWaterTime.value = time / 1000;
    WATER_UNIFORMS.uWaterCeil.value = this.theme?.wallHeight || 8.4;
    this.spawnRipples(time);
  },

  // Anéis na água onde o jogador se mexe (nadando ou andando na lâmina rasa)
  // e onde as mãos batem na superfície no VR.
  spawnRipples(time) {
    const player = window.quantumPlayer;
    const tracker = document.getElementById('player')?.components['xr-hands'];
    if (!tracker || !player?.active || window.quantumLimbo?.active) return;
    const head = tracker.head.world;
    this.rippleState = this.rippleState || { x: head.x, z: head.z, at: 0, swimming: false, hands: {} };
    const state = this.rippleState;
    const moved = Math.hypot(head.x - state.x, head.z - state.z);
    // Caiu na água funda: um splash maior.
    const scene = this.el.sceneEl.object3D;
    if (player.swimming && !state.swimming) {
      addWaterRipple(head.x, head.z, 2.2);
      addWaterSplash(scene, head.x, head.z, 2);
      state.at = time;
    }
    // Braçada no PC (ESPAÇO): espirra água na frente.
    const swim = document.getElementById('player')?.components['swim-controller'];
    if (player.swimming && swim && swim.strokeAt !== state.strokeAt) {
      if (state.strokeAt !== undefined) {
        const dir = this.el.sceneEl.camera?.getWorldDirection(new THREE.Vector3()) || new THREE.Vector3(0, 0, -1);
        const flat = Math.hypot(dir.x, dir.z) || 1;
        addWaterSplash(scene, head.x + (dir.x / flat) * 0.45, head.z + (dir.z / flat) * 0.45, 0.45);
      }
      state.strokeAt = swim.strokeAt;
    }
    state.swimming = Boolean(player.swimming);
    const gap = player.swimming ? 260 : 380;
    if (moved > 0.22 && time - state.at > gap) {
      addWaterRipple(head.x, head.z, player.swimming ? 1.2 : 0.7);
      state.x = head.x;
      state.z = head.z;
      state.at = time;
    } else if (time - state.at > 1600 && player.swimming) {
      // Boiando parado: anel fraquinho de vez em quando.
      addWaterRipple(head.x, head.z, 0.35);
      state.at = time;
    }
    if (!tracker.inVr) return;
    ['left', 'right'].forEach((side) => {
      const hand = tracker.hands?.[side];
      const last = state.hands[side] || (state.hands[side] = { at: 0, x: 0, z: 0 });
      if (!hand?.tracked || Math.abs(hand.world.y - POOL_WATER_LEVEL) > 0.12) return;
      if (Math.hypot(hand.world.x - last.x, hand.world.z - last.z) < 0.12 || time - last.at < 200) return;
      addWaterRipple(hand.world.x, hand.world.z, 0.8);
      // Mão batendo rápido na água: respingo proporcional à velocidade.
      const speed = hand.velocity?.length?.() || 0;
      if (speed > 0.9) addWaterSplash(scene, hand.world.x, hand.world.z, Math.min(1.2, speed * 0.35));
      last.x = hand.world.x;
      last.z = hand.world.z;
      last.at = time;
    });
  },

  addStaticMesh(name, buffers, material) {
    if (buffers.indices.length === 0) return;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(buffers.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(buffers.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(buffers.uvs, 2));
    if (buffers.colors.length > 0) {
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(buffers.colors, 3));
    }
    geometry.setIndex(buffers.indices);
    geometry.computeBoundingSphere();
    this.el.setObject3D(name, new THREE.Mesh(geometry, material));
    this.staticMeshes = [...(this.staticMeshes || []), name];
  },

  clearStaticMeshes() {
    // Andar novo: reconstruções pendentes do andar anterior não valem mais.
    this.deferredRebuilds = [];
    (this.staticMeshes || []).forEach((name) => {
      const mesh = this.el.getObject3D(name);
      if (!mesh) return;
      mesh.geometry.dispose();
      this.el.removeObject3D(name);
    });
    this.staticMeshes = [];
  },

  seededRandom(bitstring) {
    let seed = Number.parseInt(bitstring, 2) + 7 || 7;
    return () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
  },
});
