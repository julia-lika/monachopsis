// Entidade que persegue o jogador pelo labirinto o tempo todo, pelo caminho mais
// curto, e acelera quando chega perto: o Skin Stealer (modelo de jake25916, CC BY,
// com a corrida de zumbi que vem no arquivo). O Visor Zeta acende um brilho
// violeta nele e mostra a silhueta dela através das paredes, de qualquer
// distância (raio-x: desenhada por cima de tudo, sem névoa).
// Uma célula por intervalo: ~1,2 m/s de longe e ~1,6 m/s perto. O jogador anda a
// ~2,2 m/s, então ainda dá para fugir, mas parar é perigoso.
const CHASE_INTERVAL_MS = 900;
const HUNT_INTERVAL_MS = 650;
const HUNT_RADIUS_CELLS = 5;
const ENRAGED_HOLD_MS = 3500;
// Volta do limbo: a quantos passos (pelo labirinto) ela reaparece e quanto espera.
const LIMBO_RETURN_CELLS = 10;
const LIMBO_RETURN_HOLD_MS = 3000;
const MAX_GHOST_MESH_EXTENT = 30;
// O GLB tem 1,77 m de pé com a origem nos pés, mas a corrida curvada encolhe
// para ~1,5 m. Com 1,7x ele corre com ~2,5 m (3 m de pé): bem mais alto que o
// jogador (olhos a ~1,6 m). As paredes das Backrooms têm 3,6 m (map-themes.js).
const SKIN_STEALER_SCALE = 1.7;
// Troca de ritmo (longe/caçando, parada/andando) sem solavanco: a velocidade
// chega na nova em ~0,35 s.
const SPEED_SMOOTH_MS = 350;
// Backrooms 30% mais rápidas para os dois (mesmo fator de player-locomotion.js):
// os intervalos de cada ritmo (campaign.js) ficam divididos por ele.
const GHOST_BACKROOMS_SPEED = 1.3;
// Skin Stealer como um gigante: passos lentos e pesados no ritmo antigo da
// entidade (~1,5 m/s de longe, ~2,1 m/s caçando nas Backrooms). Com os pés
// colados no chão, a corrida roda a ~0,2x: uma passada a cada ~1 s.
const GHOST_RUN_FACTOR = 1;
const VIEW_HALF_ANGLE = THREE.MathUtils.degToRad(37.5);
// Exploração livre: a quantos passos do jogador a entidade paralisada aparece.
const FROZEN_SPAWN_CELLS = 8;
// Silhueta do Visor Zeta através das paredes: lilás, pulsando devagar, um
// pouco mais fraca de longe (mas nunca some).
const XRAY_COLOR = '#c44dff';
const XRAY_PULSE_MS = 1400;
const XRAY_NEAR_OPACITY = 0.6;
const XRAY_FAR_OPACITY = 0.45;
const XRAY_FADE_CELLS = 20;

AFRAME.registerComponent('quantum-ghost', {
  schema: {
    player: { type: 'selector' },
    rig: { type: 'selector' },
  },

  init() {
    this.cell = null;
    this.previousCell = null;
    this.lastStep = 0;
    this.target = new THREE.Vector3();
    this.toGhost = new THREE.Vector3();

    const model = document.createElement('a-entity');
    model.setAttribute('gltf-model', '#skin-stealer-model');
    model.setAttribute('scale', `${SKIN_STEALER_SCALE} ${SKIN_STEALER_SCALE} ${SKIN_STEALER_SCALE}`);
    model.addEventListener('model-loaded', () => {
      this.parts = [];
      this.xrayMeshes = [];
      const mesh = model.getObject3D('mesh');
      const clip = mesh?.animations?.[0];
      if (clip) {
        this.mixer = new THREE.AnimationMixer(mesh);
        this.mixer.clipAction(clip).play();
      }
      const xrayTargets = [];
      model.object3D.traverse((object) => {
        if (!object.isMesh || object.userData.xray) return;
        // Malha com esqueleto: a caixa da pose de repouso não acompanha a corrida.
        object.frustumCulled = false;
        object.geometry.computeBoundingBox();
        const bounds = object.geometry.boundingBox;
        const size = bounds?.getSize(new THREE.Vector3());
        if (size && Math.max(size.x, size.y, size.z) > MAX_GHOST_MESH_EXTENT) {
          // Proteção contra malhas fora de escala (o modelo antigo tinha um Torus assim).
          object.visible = false;
          return;
        }

        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];
        materials.forEach((material) => {
          if (!material) return;
          material.transparent = false;
          material.depthWrite = true;
          material.blending = THREE.NormalBlending;
          this.parts.push(material);
        });
        xrayTargets.push(object);
      });
      // Cópia da malha (mesmo esqueleto, então corre junto) que o Visor Zeta
      // desenha por cima das paredes.
      xrayTargets.forEach((object) => this.addXray(object));
      this.lookKey = null;
      this.updateLook(0, window.quantumPlayer?.visor, Infinity);
    });
    this.parts = [];
    this.xrayMeshes = [];
    this.xrayMaterial = new THREE.MeshBasicMaterial({
      color: XRAY_COLOR,
      transparent: true,
      opacity: XRAY_NEAR_OPACITY,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    // Corpo: pivô no chão que gira para onde anda e faz o andar assustador.
    this.body = document.createElement('a-entity');
    this.body.appendChild(model);
    this.el.appendChild(this.body);
    this.gait = window.creepyGait?.create(0);
    // Velocidade atual em m/ms (suavizada).
    this.speed = 0;

    // Exploração livre (window.quantumPlayer.frozen): ela nasce a meio caminho,
    // para o jogador cruzar com ela parada no corredor.
    this.respawn = () => {
      if (window.quantumPlayer?.frozen) this.spawnNearPlayer(FROZEN_SPAWN_CELLS);
      else this.spawnFarFromPlayer();
    };
    this.onWorldUpdated = () => this.respawn();
    this.onStrike = () => this.spawnFarFromPlayer();
    // Achar a agente acorda a entidade a uma distância média: perto o bastante
    // para assustar, longe o bastante para dar tempo de correr. Ela fica parada
    // alguns segundos (o tempo de ler a frase) e então arranca.
    this.holdUntil = 0;
    this.onEnraged = () => {
      this.spawnNearPlayer(12);
      this.holdUntil = this.el.sceneEl.time + ENRAGED_HOLD_MS;
    };
    this.el.sceneEl.addEventListener('entity-enraged', this.onEnraged);
    // Voltou do limbo (duo): ela recua para uns passos de distância e espera
    // um pouco antes de voltar a caçar, para dar tempo de fugir.
    this.onLimboReturn = () => {
      this.spawnNearPlayer(LIMBO_RETURN_CELLS);
      this.holdUntil = this.el.sceneEl.time + LIMBO_RETURN_HOLD_MS;
    };
    this.el.sceneEl.addEventListener('limbo-returned', this.onLimboReturn);
    this.el.sceneEl.addEventListener('maze-world-updated', this.onWorldUpdated);
    this.el.sceneEl.addEventListener('ghost-strike', this.onStrike);
    // Se um trecho se reorganizou e a entidade ficou dentro de parede, ela reaparece longe.
    this.onShift = () => {
      const world = window.quantumWorld;
      const position = this.el.object3D.position;
      if (!world) return;
      const cell = window.quantumPhysics.worldToCell(world, position.x, position.z);
      if (world.maze[cell.z]?.[cell.x] !== '.') this.respawn();
    };
    this.el.sceneEl.addEventListener('maze-region-shifted', this.onShift);
  },

  remove() {
    this.el.sceneEl.removeEventListener('maze-world-updated', this.onWorldUpdated);
    this.el.sceneEl.removeEventListener('ghost-strike', this.onStrike);
    this.el.sceneEl.removeEventListener('entity-enraged', this.onEnraged);
    this.el.sceneEl.removeEventListener('limbo-returned', this.onLimboReturn);
    this.el.sceneEl.removeEventListener('maze-region-shifted', this.onShift);
    this.xrayMaterial?.dispose();
  },

  addXray(object) {
    const xray = object.isSkinnedMesh
      ? new THREE.SkinnedMesh(object.geometry, this.xrayMaterial)
      : new THREE.Mesh(object.geometry, this.xrayMaterial);
    if (object.isSkinnedMesh) xray.bind(object.skeleton, object.bindMatrix);
    xray.userData.xray = true;
    xray.position.copy(object.position);
    xray.quaternion.copy(object.quaternion);
    xray.scale.copy(object.scale);
    xray.frustumCulled = false;
    xray.renderOrder = 999;
    xray.visible = false;
    object.parent.add(xray);
    this.xrayMeshes.push(xray);
  },

  updateXray(time, visor, distance) {
    const on = Boolean(visor);
    this.xrayMeshes.forEach((xray) => { xray.visible = on; });
    if (!on) return;
    const far = Number.isFinite(distance) ? Math.min(1, distance / XRAY_FADE_CELLS) : 1;
    const base = XRAY_NEAR_OPACITY + (XRAY_FAR_OPACITY - XRAY_NEAR_OPACITY) * far;
    const pulse = 0.8 + 0.2 * Math.sin((time / XRAY_PULSE_MS) * Math.PI * 2);
    this.xrayMaterial.opacity = base * pulse;
  },

  playerCell() {
    const world = window.quantumWorld;
    const position = this.data.player?.object3D.position;
    return world && position
      ? window.quantumPhysics.worldToCell(world, position.x, position.z)
      : null;
  },

  spawnFarFromPlayer() {
    const world = window.quantumWorld;
    const player = this.playerCell();
    if (!world || !player) return;

    let farthest = null;
    world.maze.forEach((row, z) => {
      row.forEach((cell, x) => {
        if (cell !== '.' || window.quantumSafePlace?.cells.has(`${x},${z}`)) return;
        // Longe do jogador e também da entrada: no primeiro andar a cabeça
        // ainda pode estar na origem quando o mapa é desenhado.
        const distance = Math.min(
          window.quantumPhysics.cellDistance(player, { x, z }),
          window.quantumPhysics.cellDistance(window.quantumPhysics.START_CELL || { x: 1, z: 1 }, { x, z })
        );
        if (!farthest || distance > farthest.distance) farthest = { x, z, distance };
      });
    });

    if (!farthest) return;
    this.cell = { x: farthest.x, z: farthest.z };
    this.previousCell = null;
    const position = window.quantumPhysics.cellToWorld(world, this.cell.x, this.cell.z);
    this.el.object3D.position.set(position.x, 0, position.z);
  },

  // Reaparece numa célula livre a cerca de `cells` passos do jogador (pelo
  // caminho do labirinto), para a perseguição começar já.
  spawnNearPlayer(cells) {
    const world = window.quantumWorld;
    const player = this.playerCell();
    if (!world || !player) return;

    const seen = new Set([`${player.x},${player.z}`]);
    let frontier = [player];
    let best = player;
    for (let depth = 0; depth < cells && frontier.length; depth += 1) {
      const next = [];
      frontier.forEach((cell) => {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
          const x = cell.x + dx;
          const z = cell.z + dz;
          const key = `${x},${z}`;
          if (seen.has(key) || world.maze[z]?.[x] !== '.') return;
          seen.add(key);
          next.push({ x, z });
          // Não reaparece dentro do lugar seguro (mas atravessa a busca por ele).
          if (window.quantumSafePlace?.cells.has(key)) next[next.length - 1].sheltered = true;
        });
      });
      const outside = next.filter((cell) => !cell.sheltered);
      if (outside.length) best = outside[Math.floor(Math.random() * outside.length)];
      frontier = next;
    }

    if (best === player) {
      this.spawnFarFromPlayer();
      return;
    }
    this.cell = { x: best.x, z: best.z };
    this.previousCell = null;
    this.lastStep = this.el.sceneEl.time;
    const position = window.quantumPhysics.cellToWorld(world, this.cell.x, this.cell.z);
    this.el.object3D.position.set(position.x, 0, position.z);
  },

  step(player) {
    const world = window.quantumWorld;
    this.previousCell = this.cell;
    const safe = window.quantumSafePlace;
    this.cell = safe
      ? this.stepAroundSafePlace(world.maze, this.cell, player, safe.cells)
      : window.quantumPhysics.nextStepToward(world.maze, this.cell, player);
  },

  // LUGAR SEGURO (save-point.js): ela não pisa nas células do canteiro. Com o
  // jogador lá dentro, vai até a célula livre mais perto dele e fica rondando
  // a borda. Se nasceu dentro (antes do canteiro existir), sai pelo caminho mais curto.
  stepAroundSafePlace(maze, from, player, blocked) {
    const key = (c) => `${c.x},${c.z}`;
    const escaping = blocked.has(key(from));
    const parent = new Map([[key(from), null]]);
    const queue = [from];
    const score = (c) => (c.x - player.x) ** 2 + (c.z - player.z) ** 2;
    let best = null;
    for (let i = 0; i < queue.length; i += 1) {
      const cell = queue[i];
      if (!blocked.has(key(cell))) {
        if (escaping) { best = cell; break; }
        if (!best || score(cell) < score(best)) best = cell;
      }
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
        const next = { x: cell.x + dx, z: cell.z + dz };
        const k = key(next);
        if (parent.has(k) || maze[next.z]?.[next.x] !== '.') return;
        if (!escaping && blocked.has(k)) return;
        parent.set(k, cell);
        queue.push(next);
      });
    }
    if (!best || key(best) === key(from)) return from;
    let step = best;
    while (parent.get(key(step)) && key(parent.get(key(step))) !== key(from)) step = parent.get(key(step));
    return step;
  },

  // Linha de visão simples: amostra o segmento e para em paredes sólidas.
  hasLineOfSight(from, to) {
    const world = window.quantumWorld;
    const physics = window.quantumPhysics;
    const samples = Math.ceil(from.distanceTo(to) / 0.25);
    const time = this.el.sceneEl.time / 1000;

    for (let index = 1; index < samples; index += 1) {
      const t = index / samples;
      const cell = physics.worldToCell(world, from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t);
      if (physics.isCellSolid(world, cell.x, cell.z, time)) return false;
    }
    return true;
  },

  tick(time, delta) {
    const world = window.quantumWorld;
    const player = this.playerCell();
    const tracker = this.data.rig?.components['xr-hands'];
    const shared = window.quantumPlayer;
    if (!world || !player || !shared) return;
    // No lobby (andar 0) e nas Poolrooms (lá quem caça é o umibozu) a entidade não existe.
    const inLobby = shared.floor === 0 || shared.mapTheme === 'poolrooms';
    this.el.object3D.visible = !inLobby;
    if (inLobby) {
      shared.ghost = { distance: Infinity, inView: false, hunting: false };
      return;
    }
    if (!this.cell) this.respawn();
    if (!this.cell) return;

    // Exploração livre: paralisada onde está, sem andar, sem animar e sem
    // tirar sanidade (para o jogo ela está infinitamente longe).
    if (shared.frozen) {
      shared.ghost = { distance: Infinity, inView: false, hunting: false };
      this.updateLook(time, shared.visor, Infinity);
      return;
    }

    // Campanha solo: depois que a agente morta é achada a entidade fica furiosa
    // (anda mais rápido e caça de mais longe). phase-zero.js define o ritmo.
    const pace = shared.difficulty || {};
    const hunting = window.quantumPhysics.cellDistance(this.cell, player) <= (pace.huntRadius ?? HUNT_RADIUS_CELLS);
    const interval = (hunting ? (pace.huntMs ?? HUNT_INTERVAL_MS) : (pace.chaseMs ?? CHASE_INTERVAL_MS)) / (GHOST_BACKROOMS_SPEED * GHOST_RUN_FACTOR);
    // Anda sem parar de célula em célula: a velocidade média é a de sempre
    // (uma célula por intervalo), mas constante. Ao chegar no centro de uma
    // célula ela já escolhe a próxima e segue com o que sobrou do passo, em vez
    // de esperar o próximo intervalo parada.
    const dt = Math.min(100, delta);
    const canMove = shared.active && time > this.holdUntil;
    const targetSpeed = canMove ? world.cellSize / interval : 0;
    this.speed += (targetSpeed - this.speed) * (1 - Math.exp(-dt / SPEED_SMOOTH_MS));
    const position = this.el.object3D.position;
    const before = this.toGhost.copy(position);
    let travel = this.speed * dt;
    for (let guard = 0; travel > 0 && guard < 4; guard += 1) {
      const goal = window.quantumPhysics.cellToWorld(world, this.cell.x, this.cell.z);
      this.target.set(goal.x, 0, goal.z);
      const remaining = position.distanceTo(this.target);
      if (remaining > travel) {
        position.lerp(this.target, travel / remaining);
        break;
      }
      position.copy(this.target);
      travel -= remaining;
      if (!canMove) break;
      const from = this.cell;
      this.lastStep = time;
      this.step(player);
      if (this.cell.x === from.x && this.cell.z === from.z) break;
    }
    const moved = position.distanceTo(before);
    const moving = moved > 1e-4;
    // Vira o corpo para onde anda; parada, encara o jogador.
    const look = moving ? this.target : this.data.player.object3D.position;
    const targetYaw = Math.atan2(look.x - position.x, look.z - position.z);
    const pose = this.gait
      ? window.creepyGait.update(this.gait, dt, { speed: dt > 0 ? (moved / dt) * 1000 : 0, targetYaw })
      : null;
    if (pose) window.creepyGait.apply(this.body.object3D, pose);
    // A corrida avança no ritmo do deslocamento; parada, desacelera até parar.
    if (this.mixer && pose) this.mixer.update(pose.animSeconds);

    const headWorld = this.data.player.object3D.position;
    const ghostEyes = this.el.object3D.position.clone().setY(headWorld.y);
    this.toGhost.subVectors(ghostEyes, headWorld);
    const distance = this.toGhost.length() / world.cellSize;
    const forward = tracker?.head.forward;
    const angle = forward ? this.toGhost.angleTo(forward) : Math.PI;
    const inView = angle < VIEW_HALF_ANGLE && this.hasLineOfSight(headWorld, ghostEyes);

    // Jogador dentro do lugar seguro: ela não o alcança (nem pelo olhar).
    const sheltered = Boolean(window.quantumSafePlace?.contains(headWorld.x, headWorld.z, 0.15));
    shared.ghost = sheltered
      ? { distance: Infinity, inView: false, hunting: false, sheltered: true }
      : { distance, inView, hunting };
    this.updateLook(time, shared.visor, distance);
  },

  updateLook(time, visor, distance) {
    this.updateXray(time, visor, distance);
    // Mantém a pele do modelo (textura); o visor soma o brilho violeta.
    const tint = '#ffffff';
    const emissive = visor ? 0.6 : 0;
    const key = `skin:${emissive}`;
    if (key === this.lookKey) return;

    this.lookKey = key;
    this.parts.forEach((material) => {
      material.transparent = false;
      material.opacity = 1;
      material.depthWrite = true;
      material.blending = THREE.NormalBlending;
      if (material.color) material.color.set(tint);
      if (material.emissive) material.emissive.set('#c44dff');
      material.emissiveIntensity = emissive;
      material.needsUpdate = true;
    });
  },
});
