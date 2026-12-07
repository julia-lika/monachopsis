// Limbo do anjo (modo duo, no navegador do EXPLORADOR). Quando a sanidade zera,
// em vez de voltar ao começo da fase o explorador acorda num quarto dreamcore
// fora do labirinto. Na parede da frente há uma janela recortada em labirinto:
// ele precisa levar o ANJO (olho com asas) até a FLOR, sem encostar nas paredes.
//   - VR: pegue o anjo com a pinça (polegar e indicador, ou o gatilho), como um
//     inseto; ele vai atrás dos dedos enquanto a pinça segurar.
//   - Desktop: clique no anjo e arraste com o mouse; soltar o botão o deixa parado.
// As paredes longe do anjo ficam apagadas. O operador não vê o labirinto: o
// telão dele fica em estática e uma flor enorme vem pelo corredor no mesmo minuto.
// Encostou na parede: jumpscare do anjo e GAME OVER (volta ao começo da fase,
// como antes). Chegou na flor: a janela abre e, ao atravessá-la, o explorador
// volta para onde estava, com um pouco de sanidade.
const ANGEL_MODEL = 'url(assets/models/limbo-angel.glb)';
const FLOWER_MODEL = 'url(assets/models/limbo-flower.glb)';
const SCARE_SOUND = 'assets/audio/sanity-jumpscare.mp3';

// O quarto fica longe do labirinto do jogo, fora do mapa.
const ROOM_OFFSET = 220;
const ROOM_HALF_W = 2.6;
const ROOM_BACK = 2.4;
const ROOM_HEIGHT = 3.2;
const FRONT = -1.05; // parede da frente (z local), onde está a janela
// Janela-labirinto: N x N células, centrada na altura do peito.
export const LIMBO_N = 5;
const BOARD = 1.4;
const CELL = BOARD / LIMBO_N;
const BOARD_Y = 1.32;
const WALL_T = 0.034;
const WALL_DEPTH = 0.07;
const ANGEL_R = 0.055;
const ANGEL_SCALE = 0.11;
const FLOWER_SCALE = 0.12;
const GRAB_R = 0.11;
const MOUSE_GRAB_R = 0.15;
const LET_GO_R = 0.34;
const SPEED = 0.5;
const SEND_MS = 100;
const SCARE_MS = 3600;
// Tempo para levar o anjo até a flor. Enquanto isso, um anjo gigante (o mesmo
// olho com asas, enorme e escurecido) vem do fundo do quarto atrás do jogador;
// quando o tempo acaba, ele alcança e dá o jumpscare.
const LIMIT_MS = 60000;
const CHASER_SCALE = 0.75;

const $ = (id) => document.getElementById(id);

function hint(text) {
  document.querySelector('a-scene')?.emit('interaction-hint', { text });
}

function effect(detail) {
  document.querySelector('a-scene')?.emit('screen-effect', detail);
}

// Labirinto perfeito (backtracker) em N x N. Devolve os retângulos das paredes
// em células (u para a direita, v para cima), com a borda inteira fechada.
export function buildLimboMaze(n = LIMBO_N, random = Math.random) {
  const open = Array.from({ length: n }, () => Array.from({ length: n }, () => ({ e: false, n: false })));
  const seen = Array.from({ length: n }, () => Array(n).fill(false));
  const stack = [[0, 0]];
  seen[0][0] = true;
  while (stack.length) {
    const [u, v] = stack[stack.length - 1];
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([du, dv]) => [u + du, v + dv, du, dv])
      .filter(([nu, nv]) => nu >= 0 && nv >= 0 && nu < n && nv < n && !seen[nv][nu]);
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [nu, nv, du, dv] = options[Math.floor(random() * options.length)];
    if (du === 1) open[v][u].e = true;
    if (du === -1) open[v][nu].e = true;
    if (dv === 1) open[v][u].n = true;
    if (dv === -1) open[nv][u].n = true;
    seen[nv][nu] = true;
    stack.push([nu, nv]);
  }
  const t = WALL_T / CELL / 2;
  const walls = [[-t, -t, n + t, t], [-t, n - t, n + t, n + t], [-t, -t, t, n + t], [n - t, -t, n + t, n + t]];
  for (let v = 0; v < n; v += 1) {
    for (let u = 0; u < n; u += 1) {
      if (u < n - 1 && !open[v][u].e) walls.push([u + 1 - t, v - t, u + 1 + t, v + 1 + t]);
      if (v < n - 1 && !open[v][u].n) walls.push([u - t, v + 1 - t, u + 1 + t, v + 1 + t]);
    }
  }
  return { n, walls, start: { u: 0.5, v: 0.5 }, goal: { u: n - 0.5, v: n - 0.5 } };
}

// O círculo (em células) encosta em alguma parede?
export function touchesWall(maze, u, v, radius) {
  return maze.walls.some(([u0, v0, u1, v1]) => {
    const du = Math.max(u0 - u, 0, u - u1);
    const dv = Math.max(v0 - v, 0, v - v1);
    return du * du + dv * dv < radius * radius;
  });
}

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Azulejos claros, meio azulados, de piscina vazia à noite.
function tileTexture() {
  const texture = canvasTexture(256, 256, (ctx, w) => {
    ctx.fillStyle = '#5d6585';
    ctx.fillRect(0, 0, w, w);
    const s = w / 4;
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        const shade = 150 + Math.floor(Math.random() * 14);
        ctx.fillStyle = `rgb(${shade - 22}, ${shade - 12}, ${shade + 22})`;
        ctx.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function checkerTexture() {
  const texture = canvasTexture(128, 128, (ctx, w) => {
    ctx.fillStyle = '#2a2440';
    ctx.fillRect(0, 0, w, w);
    ctx.fillStyle = '#8c84ad';
    ctx.fillRect(0, 0, w / 2, w / 2);
    ctx.fillRect(w / 2, w / 2, w / 2, w / 2);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Céu noturno lilás com nuvens e estrelas, visto pela janela.
function skyTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1b1636');
    grad.addColorStop(0.55, '#5a4b8c');
    grad.addColorStop(1, '#e3b9d6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i += 1) {
      ctx.fillStyle = `rgba(255, 245, 255, ${0.3 + Math.random() * 0.6})`;
      ctx.fillRect(Math.random() * w, Math.random() * h * 0.6, 2, 2);
    }
    for (let i = 0; i < 14; i += 1) {
      const x = Math.random() * w;
      const y = h * (0.45 + Math.random() * 0.5);
      const r = 40 + Math.random() * 70;
      const cloud = ctx.createRadialGradient(x, y, 4, x, y, r);
      cloud.addColorStop(0, 'rgba(255, 236, 248, 0.55)');
      cloud.addColorStop(1, 'rgba(255, 236, 248, 0)');
      ctx.fillStyle = cloud;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
}

// Chiado agudo do jumpscare (sem arquivo), somado ao som de susto do jogo.
let audio = null;
function screech() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(1900, t + 0.5);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.35, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 1.2);
  } catch (error) {
    // Sem áudio: o susto continua visual.
  }
}

// Sininhos suaves (entrar no limbo e abrir a janela).
function chime(notes = [660, 880, 1320]) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    notes.forEach((freq, index) => {
      const t = audio.currentTime + index * 0.18;
      const osc = audio.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 1.7);
    });
  } catch (error) {
    // Sem áudio.
  }
}

// Batida de coração, cada vez mais rápida conforme o tempo acaba.
function heartbeat(strength) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    [0, 0.22].forEach((offset, index) => {
      const t = audio.currentTime + offset;
      const osc = audio.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(index ? 52 : 62, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.16);
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime((0.25 + 0.45 * strength) * (index ? 0.7 : 1), t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  } catch (error) {
    // Sem áudio.
  }
}

function playScare() {
  if (window.quantumSfx) window.quantumSfx.play(SCARE_SOUND, 1);
  else new Audio(SCARE_SOUND).play().catch(() => {});
  screech();
}

class AngelLimbo {
  constructor() {
    this.active = false;
    this.state = 'off';
    this.root = null;
    this.tmp = new THREE.Vector3();
    this.tmp2 = new THREE.Vector3();
    this.ray = new THREE.Ray();
    this.plane = new THREE.Plane();
  }

  scene() {
    return document.querySelector('a-scene');
  }

  tracker() {
    return $('player')?.components['xr-hands'];
  }

  send(message) {
    window.quantumCoop?.send?.({ t: 'limbo', ...message });
  }

  // ---------- montagem do quarto ----------
  build() {
    if (this.root) return;
    const root = document.createElement('a-entity');
    root.id = 'angel-limbo';
    root.object3D.visible = false;
    this.scene().appendChild(root);
    this.root = root;
    const group = root.object3D;

    const tiles = tileTexture();
    const wallMat = (repeatX, repeatY) => {
      const map = tiles.clone();
      map.needsUpdate = true;
      map.repeat.set(repeatX, repeatY);
      return new THREE.MeshLambertMaterial({ map, color: 0xd8d4f0 });
    };
    const plane = (w, h, material, x, y, z, ry = 0, rx = 0) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, 0);
      group.add(mesh);
      return mesh;
    };

    const width = ROOM_HALF_W * 2;
    const depth = ROOM_BACK - FRONT;
    const midZ = (ROOM_BACK + FRONT) / 2;
    const floorMap = checkerTexture();
    floorMap.repeat.set(width / 0.6, depth / 0.6);
    plane(width, depth, new THREE.MeshLambertMaterial({ map: floorMap }), 0, 0, midZ, 0, -Math.PI / 2);
    plane(width, depth, new THREE.MeshLambertMaterial({ color: 0x3a3456 }), 0, ROOM_HEIGHT, midZ, 0, Math.PI / 2);
    plane(depth, ROOM_HEIGHT, wallMat(depth / 0.8, ROOM_HEIGHT / 0.8), -ROOM_HALF_W, ROOM_HEIGHT / 2, midZ, Math.PI / 2);
    plane(depth, ROOM_HEIGHT, wallMat(depth / 0.8, ROOM_HEIGHT / 0.8), ROOM_HALF_W, ROOM_HEIGHT / 2, midZ, -Math.PI / 2);
    plane(width, ROOM_HEIGHT, wallMat(width / 0.8, ROOM_HEIGHT / 0.8), 0, ROOM_HEIGHT / 2, ROOM_BACK, Math.PI);

    // Parede da frente em quatro pedaços, com o vão da janela no meio.
    const half = BOARD / 2 + 0.03;
    const bottom = BOARD_Y - half;
    const top = BOARD_Y + half;
    const side = ROOM_HALF_W - half;
    plane(width, bottom, wallMat(width / 0.8, bottom / 0.8), 0, bottom / 2, FRONT);
    plane(width, ROOM_HEIGHT - top, wallMat(width / 0.8, (ROOM_HEIGHT - top) / 0.8), 0, (ROOM_HEIGHT + top) / 2, FRONT);
    plane(side, top - bottom, wallMat(side / 0.8, (top - bottom) / 0.8), -(half + side / 2), BOARD_Y, FRONT);
    plane(side, top - bottom, wallMat(side / 0.8, (top - bottom) / 0.8), half + side / 2, BOARD_Y, FRONT);

    // Moldura branca da janela.
    const frameMat = new THREE.MeshLambertMaterial({ color: 0xf1ecff, emissive: 0x2c2448 });
    [[0, top, BOARD + 0.12, 0.06], [0, bottom, BOARD + 0.12, 0.06]].forEach(([x, y, w, h]) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), frameMat);
      bar.position.set(x, y, FRONT + 0.02);
      group.add(bar);
    });
    [-half, half].forEach((x) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, BOARD + 0.12, 0.1), frameMat);
      bar.position.set(x, BOARD_Y, FRONT + 0.02);
      group.add(bar);
    });

    // Céu atrás da janela (e um chão de nuvens para quem atravessar).
    this.skyMat = new THREE.MeshBasicMaterial({ map: skyTexture(), fog: false });
    plane(8, 6, this.skyMat, 0, BOARD_Y + 0.6, FRONT - 3.2);
    plane(8, 3.2, new THREE.MeshBasicMaterial({ color: 0x2c2650, fog: false }), 0, 0, FRONT - 1.6, 0, -Math.PI / 2);

    // Luzes do quarto: só existem enquanto o limbo está visível.
    const hemi = new THREE.HemisphereLight(0xe6dcff, 0x2a2240, 0.9);
    group.add(hemi);
    const lamp = new THREE.PointLight(0xffe4f4, 1.4, 6, 1.6);
    lamp.position.set(0, ROOM_HEIGHT - 0.3, 0.6);
    group.add(lamp);
    this.windowLight = new THREE.PointLight(0xcab8ff, 0.8, 3.5, 1.5);
    this.windowLight.position.set(0, BOARD_Y, FRONT + 0.6);
    group.add(this.windowLight);

    // Paredes do labirinto (recriadas a cada ida ao limbo).
    this.mazeGroup = new THREE.Group();
    this.mazeGroup.position.set(-BOARD / 2, BOARD_Y - BOARD / 2, FRONT);
    group.add(this.mazeGroup);

    this.angel = document.createElement('a-entity');
    this.angel.setAttribute('gltf-model', ANGEL_MODEL);
    this.angel.object3D.scale.setScalar(ANGEL_SCALE);
    this.angel.addEventListener('model-loaded', () => {
      this.wings = this.angel.getObject3D('mesh')?.getObjectByName('asas') || null;
    });
    root.appendChild(this.angel);
    this.flower = document.createElement('a-entity');
    this.flower.setAttribute('gltf-model', FLOWER_MODEL);
    this.flower.object3D.scale.setScalar(FLOWER_SCALE);
    root.appendChild(this.flower);
    // Brilho do anjo: ilumina as paredes por perto.
    this.angelLight = new THREE.PointLight(0xfff0ff, 0.9, 0.7, 1.4);
    group.add(this.angelLight);

    // O perseguidor: o anjo enorme e escuro que vem do fundo do quarto.
    this.chaser = document.createElement('a-entity');
    this.chaser.setAttribute('gltf-model', ANGEL_MODEL);
    this.chaser.object3D.scale.setScalar(CHASER_SCALE);
    this.chaser.addEventListener('model-loaded', () => {
      const mesh = this.chaser.getObject3D('mesh');
      this.chaserWings = mesh?.getObjectByName('asas') || null;
      mesh?.traverse((node) => {
        if (!node.isMesh) return;
        node.material = node.material.clone();
        node.material.color?.setRGB(0.32, 0.26, 0.38);
        node.frustumCulled = false;
      });
    });
    root.appendChild(this.chaser);
    this.lamp = lamp;

    // Relógio sobre a janela.
    this.clockCanvas = document.createElement('canvas');
    this.clockCanvas.width = 256;
    this.clockCanvas.height = 96;
    this.clockTexture = new THREE.CanvasTexture(this.clockCanvas);
    if ('colorSpace' in this.clockTexture) this.clockTexture.colorSpace = THREE.SRGBColorSpace;
    this.clock = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), new THREE.MeshBasicMaterial({ map: this.clockTexture, transparent: true, fog: false }));
    this.clock.position.set(0, BOARD_Y + BOARD / 2 + 0.24, FRONT + 0.06);
    group.add(this.clock);

    // GAME OVER preso à câmera.
    this.gameOver = document.createElement('a-entity');
    this.gameOver.object3D.position.set(0, 0, -0.8);
    this.gameOver.object3D.visible = false;
    const dark = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 3),
      new THREE.MeshBasicMaterial({ color: 0x050008, transparent: true, opacity: 0.88, depthTest: false, depthWrite: false, fog: false }),
    );
    dark.renderOrder = 998;
    dark.position.z = -0.05;
    this.gameOver.object3D.add(dark);
    const words = document.createElement('a-entity');
    words.setAttribute('canvas-text', 'value: GAME OVER; style: horror; color: #ff2b3d; width: 1.4');
    words.object3D.scale.setScalar(2.6);
    this.gameOver.appendChild(words);
    $('head')?.appendChild(this.gameOver);
  }

  buildMaze() {
    while (this.mazeGroup.children.length) {
      const child = this.mazeGroup.children.pop();
      child.material?.dispose();
      child.geometry?.dispose();
    }
    this.walls = this.maze.walls.map(([u0, v0, u1, v1]) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry((u1 - u0) * CELL, (v1 - v0) * CELL, WALL_DEPTH),
        new THREE.MeshLambertMaterial({ color: 0xf6d7ea, emissive: 0x6b4a7a, transparent: true, opacity: 0.2 }),
      );
      mesh.position.set(((u0 + u1) / 2) * CELL, ((v0 + v1) / 2) * CELL, 0);
      mesh.userData.center = { u: (u0 + u1) / 2, v: (v0 + v1) / 2 };
      this.mazeGroup.add(mesh);
      return mesh;
    });
  }

  boardPoint(u, v, out = this.tmp) {
    return out.set(-BOARD / 2 + u * CELL, BOARD_Y - BOARD / 2 + v * CELL, FRONT + 0.05);
  }

  // ---------- entrar / sair ----------
  enter(callbacks = {}) {
    const tracker = this.tracker();
    const world = window.quantumWorld;
    if (!tracker || !world || this.active) return false;
    this.build();
    this.callbacks = callbacks;
    const head = tracker.head.world;
    this.back = { x: head.x, z: head.z, fx: tracker.head.forward.x, fz: tracker.head.forward.z };
    this.origin = { x: world.origin - ROOM_OFFSET, z: world.origin - ROOM_OFFSET };
    this.root.object3D.position.set(this.origin.x, 0, this.origin.z);
    this.maze = buildLimboMaze();
    this.buildMaze();
    this.angelPos = { ...this.maze.start };
    this.held = false;
    this.heldSide = null;
    this.prevPinch = {};
    this.mouse = null;
    this.bindMouse();
    this.grabbedOnce = false;
    this.open = 0;
    this.windowLight.intensity = 0.8;
    this.flower.object3D.position.copy(this.boardPoint(this.maze.goal.u, this.maze.goal.v));
    this.flower.object3D.scale.setScalar(FLOWER_SCALE);
    this.angel.object3D.visible = true;
    this.chaser.object3D.visible = true;
    this.chaser.object3D.position.set(0, 1.7, ROOM_BACK - 0.35);
    this.chaser.object3D.scale.setScalar(CHASER_SCALE);
    this.scareEl = this.angel;
    this.lastShown = null;
    this.state = 'fading';
    this.active = true;
    this.sentAt = 0;
    effect({ type: 'fade', color: '#120d22', duration: 2200 });
    window.setTimeout(() => {
      this.root.object3D.visible = true;
      const scene = this.scene();
      this.savedFog = scene.getAttribute('fog');
      scene.setAttribute('fog', { type: 'exponential', color: '#1a1530', density: 0.05 });
      this.savedBackground = scene.getAttribute('background');
      scene.setAttribute('background', 'color: #120d22');
      scene.emit('player-teleport', {
        x: this.origin.x,
        z: this.origin.z + 0.25,
        face: { x: this.origin.x, z: this.origin.z + FRONT - 2 },
      });
      this.state = 'playing';
      this.startAt = performance.now();
      this.nextBeat = this.startAt + 1200;
      this.send({ s: 'enter', left: LIMIT_MS / 1000, n: this.maze.n, walls: this.maze.walls.map((w) => w.map((value) => Math.round(value * 1000) / 1000)), goal: this.maze.goal, angel: this.angelPos });
      chime([523, 659, 784]);
      hint(tracker.inVr
        ? 'LIMBO — Pegue o anjo com a pinça e leve-o até a flor sem tocar nas paredes. Você tem 1 minuto: tem algo vindo atrás de você.'
        : 'LIMBO — Clique no anjo e arraste até a flor sem tocar nas paredes. Você tem 1 minuto: tem algo vindo atrás de você.');
    }, 800);
    return true;
  }

  restoreScene() {
    const scene = this.scene();
    if (this.savedFog) scene.setAttribute('fog', this.savedFog);
    if (this.savedBackground) scene.setAttribute('background', this.savedBackground);
    this.root.object3D.visible = false;
    this.gameOver.object3D.visible = false;
  }

  // Um andar novo chegou do operador no meio do limbo: sai sem resultado.
  abort() {
    if (!this.active) return;
    this.active = false;
    this.state = 'off';
    this.restoreScene();
    this.scene().emit('player-teleport', {
      x: this.back.x,
      z: this.back.z,
      face: { x: this.back.x + this.back.fx, z: this.back.z + this.back.fz },
    });
    this.send({ s: 'exit' });
  }

  finish(won) {
    this.active = false;
    this.state = 'off';
    this.restoreScene();
    if (won) {
      this.scene().emit('player-teleport', {
        x: this.back.x,
        z: this.back.z,
        face: { x: this.back.x + this.back.fx, z: this.back.z + this.back.fz },
      });
      this.send({ s: 'exit' });
      this.callbacks.win?.();
    } else {
      this.callbacks.fail?.();
    }
  }

  // ---------- controles ----------
  // Ponto da mão ou do olhar projetado no quadro, em células.
  project(world) {
    const local = this.root.object3D.worldToLocal(this.tmp2.copy(world));
    const u = (local.x + BOARD / 2) / CELL;
    const v = (local.y - (BOARD_Y - BOARD / 2)) / CELL;
    return { u, v, reach: local.z - FRONT, d: Math.hypot(u - this.angelPos.u, v - this.angelPos.v) };
  }

  // VR: o anjo é pego com a pinça, como um inseto. Começar a pinça com os dedos
  // em cima dele o pega; enquanto a pinça segura, ele vai atrás dos dedos.
  // Soltar os dedos deixa o anjo parado onde está.
  pinchTarget(tracker) {
    if (this.held) {
      const hand = tracker.hands[this.heldSide];
      if (!hand?.tracked || !hand.pinching) return { release: 'O ANJO FICOU PARADO — Pince de novo em cima dele para continuar.' };
      return this.project(hand.pinchWorld);
    }
    let grab = null;
    ['right', 'left'].forEach((side) => {
      const hand = tracker.hands[side];
      const started = Boolean(hand?.tracked && hand.pinching && !this.prevPinch[side]);
      this.prevPinch[side] = Boolean(hand?.tracked && hand.pinching);
      if (!started) return;
      const point = this.project(hand.pinchWorld);
      if (point.reach < -0.1 || point.reach > 0.2) return;
      if (point.d * CELL < GRAB_R && (!grab || point.d < grab.d)) grab = { ...point, side };
    });
    return grab;
  }

  // Desktop: clique no anjo e arraste com o mouse; soltar o botão deixa o anjo
  // parado. Enquanto arrasta, a câmera não gira (o clique não chega no
  // look-controls).
  screenTarget(clientX, clientY) {
    const scene = this.scene();
    const camera = scene.camera;
    const canvas = scene.canvas;
    if (!camera || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    this.ndc = this.ndc || new THREE.Vector2();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster = this.raycaster || new THREE.Raycaster();
    this.raycaster.setFromCamera(this.ndc, camera);
    const group = this.root.object3D;
    group.updateMatrixWorld();
    const normal = this.tmp2.set(0, 0, 1).transformDirection(group.matrixWorld);
    const point = group.localToWorld(this.tmp.set(0, BOARD_Y, FRONT + 0.05));
    this.plane.setFromNormalAndCoplanarPoint(normal, point);
    const hit = this.raycaster.ray.intersectPlane(this.plane, this.tmp);
    return hit ? this.project(hit.clone()) : null;
  }

  bindMouse() {
    if (this.onMouseDown) return;
    this.onMouseDown = (event) => {
      if (!this.active || this.state !== 'playing' || event.button !== 0 || this.tracker()?.inVr) return;
      if (event.target !== this.scene().canvas) return;
      const target = this.screenTarget(event.clientX, event.clientY);
      if (!target || target.d * CELL > MOUSE_GRAB_R) return;
      this.mouse = { x: event.clientX, y: event.clientY, down: true };
      event.stopPropagation();
      event.preventDefault();
    };
    this.onMouseMove = (event) => {
      if (!this.mouse?.down) return;
      this.mouse.x = event.clientX;
      this.mouse.y = event.clientY;
      event.stopPropagation();
    };
    this.onMouseUp = () => {
      if (this.mouse) this.mouse.down = false;
    };
    // Captura na janela: chega antes do look-controls do canvas.
    window.addEventListener('mousedown', this.onMouseDown, true);
    window.addEventListener('mousemove', this.onMouseMove, true);
    window.addEventListener('mouseup', this.onMouseUp, true);
  }

  mouseTarget() {
    if (!this.mouse?.down) return this.held ? { release: 'O ANJO FICOU PARADO — Clique nele de novo e arraste até a flor.' } : null;
    const target = this.screenTarget(this.mouse.x, this.mouse.y);
    return target ? { ...target, mouse: true } : null;
  }

  steer(dt) {
    const tracker = this.tracker();
    const vr = Boolean(tracker?.inVr);
    if (!vr) this.prevPinch = {};
    const target = vr ? this.pinchTarget(tracker) : this.mouseTarget();
    if (!this.held) {
      if (target && !target.release) {
        this.held = true;
        this.heldSide = target.side || null;
        if (!this.grabbedOnce) hint(vr ? 'PEGOU O ANJO — Segure a pinça e leve-o devagar. Se ele encostar numa parede, acabou.' : 'PEGOU O ANJO — Arraste devagar até a flor. Se ele encostar numa parede, acabou.');
        this.grabbedOnce = true;
      }
      return;
    }
    if (!target || target.release || (!target.mouse && target.d * CELL > LET_GO_R)) {
      this.held = false;
      hint(target?.release || (vr ? 'O ANJO ESCAPOU DOS SEUS DEDOS — Pince de novo em cima dele.' : 'O ANJO PAROU — Clique nele de novo para continuar.'));
      return;
    }
    const step = Math.min(target.d, (SPEED * dt) / CELL);
    if (step <= 1e-5) return;
    const du = (target.u - this.angelPos.u) / target.d;
    const dv = (target.v - this.angelPos.v) / target.d;
    // Em passos pequenos, para não atravessar uma parede fina num quadro lento.
    const parts = Math.max(1, Math.ceil(step / 0.04));
    for (let i = 0; i < parts; i += 1) {
      this.angelPos.u += (du * step) / parts;
      this.angelPos.v += (dv * step) / parts;
      if (touchesWall(this.maze, this.angelPos.u, this.angelPos.v, ANGEL_R / CELL)) {
        this.scare();
        return;
      }
    }
    if (Math.hypot(this.angelPos.u - this.maze.goal.u, this.angelPos.v - this.maze.goal.v) < 0.32) this.win();
  }

  scare(byChaser = false) {
    this.state = 'scare';
    this.held = false;
    this.scareAt = performance.now();
    this.scareEl = byChaser ? this.chaser : this.angel;
    this.scareBase = byChaser ? CHASER_SCALE : ANGEL_SCALE;
    this.scareFrom = this.scareEl.object3D.position.clone();
    if (!byChaser) this.chaser.object3D.visible = false;
    this.send({ s: 'fail', angel: this.angelPos, timeout: byChaser });
    playScare();
    effect({ type: 'flash', color: '#b0001a', duration: 900, peak: 0.75 });
  }

  // O anjo gigante avança do fundo do quarto até as costas do jogador; o
  // relógio sobre a janela conta o tempo e o coração acelera.
  chase(time, head) {
    const now = performance.now();
    const elapsed = now - this.startAt;
    const t = Math.min(1, elapsed / LIMIT_MS);
    const chaser = this.chaser.object3D;
    const group = this.root.object3D;
    const start = this.tmp.set(0, 1.7, ROOM_BACK - 0.35);
    if (head) {
      const local = group.worldToLocal(this.tmp2.copy(head));
      const target = { x: local.x, y: local.y + 0.1, z: Math.min(ROOM_BACK - 0.35, local.z + 0.55) };
      const ease = t * t * (3 - 2 * t);
      chaser.position.set(
        start.x + (target.x - start.x) * ease,
        start.y + (target.y - start.y) * ease + Math.sin(time / 380) * 0.05,
        start.z + (target.z - start.z) * ease,
      );
      chaser.lookAt(head);
    }
    if (this.chaserWings) this.chaserWings.scale.y = 1 + Math.sin(time / 70) * 0.2;
    // A luz do quarto vai falhando.
    this.lamp.intensity = (1.4 - 0.9 * t) * (t > 0.6 && Math.random() < 0.08 * t ? 0.2 : 1);
    if (now >= this.nextBeat) {
      heartbeat(t);
      this.nextBeat = now + 1100 - 750 * t;
    }
    const left = Math.max(0, Math.ceil((LIMIT_MS - elapsed) / 1000));
    if (left !== this.lastShown) {
      this.lastShown = left;
      this.left = left;
      const ctx = this.clockCanvas.getContext('2d');
      ctx.clearRect(0, 0, 256, 96);
      ctx.fillStyle = 'rgba(16, 10, 28, 0.75)';
      ctx.fillRect(0, 0, 256, 96);
      ctx.font = 'bold 64px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = left <= 10 ? '#ff4d6a' : '#f3e6ff';
      ctx.fillText(`0:${String(left).padStart(2, '0')}`, 128, 50);
      this.clockTexture.needsUpdate = true;
      if (left === 30) hint('ELE ESTÁ MAIS PERTO — Não olhe para trás. Faltam 30 segundos.');
      if (left === 10) hint('10 SEGUNDOS — Leve o anjo até a flor!');
    }
    if (elapsed >= LIMIT_MS) this.scare(true);
  }

  win() {
    this.state = 'open';
    this.chaser.object3D.visible = false;
    this.lamp.intensity = 1.4;
    this.held = false;
    this.openAt = performance.now();
    this.send({ s: 'win', angel: this.angelPos });
    chime([784, 988, 1175, 1568]);
    hint('O ANJO TE DEIXA PASSAR — A janela abriu. Atravesse para voltar de onde parou.');
  }

  // Colisão do jogador dentro do quarto (no lugar do labirinto do jogo).
  resolveMove(from, delta) {
    const ox = this.origin.x;
    const oz = this.origin.z;
    let x = from.x + delta.x;
    let z = from.z + delta.z;
    x = Math.min(ox + ROOM_HALF_W - 0.25, Math.max(ox - ROOM_HALF_W + 0.25, x));
    const throughWindow = this.state === 'open' && Math.abs(x - ox) < BOARD / 2 - 0.12;
    z = Math.min(oz + ROOM_BACK - 0.25, Math.max(oz + (throughWindow ? FRONT - 1.4 : FRONT + 0.25), z));
    return { x, z };
  }

  tick(time, delta) {
    if (!this.active || !this.root) return;
    const dt = Math.min(0.1, (delta || 16) / 1000);
    const tracker = this.tracker();
    const head = tracker?.head.world;
    const angel = this.angel.object3D;

    if (this.state === 'playing') {
      this.steer(dt);
      if (this.state === 'playing') this.chase(time, head);
    }

    if (this.state === 'scare') {
      // O anjo voa até o rosto, cresce e fica parado ali; depois GAME OVER.
      const t = (performance.now() - this.scareAt) / SCARE_MS;
      const fly = Math.min(1, t / 0.12);
      if (head) {
        const local = this.root.object3D.worldToLocal(this.tmp2.copy(head));
        const forward = tracker.head.forward;
        local.x += forward.x * 0.32;
        local.z += forward.z * 0.32;
        const flier = this.scareEl.object3D;
        const grow = this.scareEl === this.chaser ? 0.4 : 3.2;
        flier.position.lerpVectors(this.scareFrom, local, fly * fly);
        flier.scale.setScalar(this.scareBase * (1 + fly * grow));
        flier.position.x += Math.sin(time / 18) * 0.012 * fly;
        flier.lookAt(head);
      }
      if (t > 0.32 && !this.gameOver.object3D.visible) {
        this.gameOver.object3D.visible = true;
        angel.visible = false;
        this.chaser.object3D.visible = false;
        effect({ type: 'flash', color: '#000000', duration: 1800, peak: 0.85 });
      }
      if (t >= 1) this.finish(false);
      return;
    }

    if (this.state === 'open') {
      const t = Math.min(1, (performance.now() - this.openAt) / 1600);
      this.walls.forEach((wall) => {
        wall.material.opacity = 0.9 * (1 - t);
        wall.visible = t < 1;
      });
      this.windowLight.intensity = 0.8 + t * 1.6;
      this.flower.object3D.scale.setScalar(FLOWER_SCALE * (1 + t * 0.5));
      angel.position.copy(this.boardPoint(this.maze.goal.u, this.maze.goal.v + 0.45 + t * 0.6));
      if (head) {
        const local = this.root.object3D.worldToLocal(this.tmp2.copy(head));
        if (local.z < FRONT - 0.15 && !this.leaving) {
          this.leaving = true;
          effect({ type: 'fade', color: '#f4e6ff', duration: 1600 });
          window.setTimeout(() => {
            this.leaving = false;
            this.finish(true);
          }, 650);
        }
      }
    } else {
      angel.position.copy(this.boardPoint(this.angelPos.u, this.angelPos.v));
      angel.position.y += Math.sin(time / 260) * 0.004;
      angel.scale.setScalar(ANGEL_SCALE);
      angel.rotation.set(0, 0, 0);
      // Só as paredes perto do anjo aparecem bem (o resto some na névoa).
      this.walls.forEach((wall) => {
        const c = wall.userData.center;
        const d = Math.hypot(c.u - this.angelPos.u, c.v - this.angelPos.v) * CELL;
        wall.material.opacity = 0.32 + 0.6 * Math.max(0, 1 - d / 0.45);
      });
    }
    if (this.wings) this.wings.scale.y = 1 + Math.sin(time / 45) * 0.18;
    this.angelLight.position.copy(angel.position).add({ x: 0, y: 0, z: 0.12 });

    const now = performance.now();
    if (this.state === 'playing' && now - this.sentAt > SEND_MS) {
      this.sentAt = now;
      this.send({ s: 'angel', angel: { u: Math.round(this.angelPos.u * 1000) / 1000, v: Math.round(this.angelPos.v * 1000) / 1000 }, held: this.held, left: this.left });
    }
  }
}

const limbo = new AngelLimbo();
window.quantumLimbo = limbo;

AFRAME.registerComponent('angel-limbo-driver', {
  tick(time, delta) {
    limbo.tick(time, delta);
  },
});

function attach() {
  const scene = document.querySelector('a-scene');
  if (!scene) return;
  if (!scene.hasAttribute('angel-limbo-driver')) scene.setAttribute('angel-limbo-driver', '');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attach);
else attach();
