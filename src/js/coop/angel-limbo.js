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
// Grito feminino autoral (Lika), distorcido: Waldosia pulando no rosto do explorador.
const SCARE_SOUND = 'assets/audio/waldosia-grito.mp3?v=1';
const MUSIC = 'assets/audio/limbo-dreamcore.mp3';
const MUSIC_VOLUME = 0.5;
// Saída da segunda chance (models/limbo-wall.glb, "wall-dreamcore"): depois da
// janela, um campo escuro sobe até uma fresta de céu numa parede preta. O modelo
// olha para +X (a fresta fica em x = 15,2 m, z de 0,1 a 3); aqui ele é girado
// para a fresta ficar à frente da janela, em escala WALL_SCALE.
const WALL_MODEL = 'url(assets/models/limbo-wall.glb)';
const WALL_SCALE = 0.55;
const WALL_X0 = 0; // ponto do modelo (em x) que fica rente à janela
const WALL_SLIT = { x: 15.2, z: 1.55, halfW: 1.45, bottom: 5.9, top: 13.7 };
const WALL_FINISH_X = 14.3;
// Letreiros do modelo (em inglês no original: "the walls may be closing in" /
// "but there's still a way out!"), traduzidos. No original ficam em x = -1,7,
// que aqui cai atrás da janela: vão um pouco para dentro do campo, no espaço
// do modelo, um alto à esquerda e outro mais baixo à direita da fresta.
const WALL_TEXTS = [
  { value: 'as paredes podem\nestar se\nfechando', x: 10, y: 6.6, z: -3, width: 4.6, height: 3 },
  { value: 'mas ainda existe\numa saída!', x: 11, y: 5.7, z: 6.2, width: 5.4, height: 1.8 },
];
// Cartões da história (presos à câmera, aparecem no desktop e no VR).
const STORY_ENTER = 'WALDOSIA PRECISA SE ENCONTRAR COM SEU AMADO, OPIA';
const STORY_SECOND = 'VOCÊ REUNIU OS DOIS E WALDOSIA TE DEU UMA SEGUNDA CHANCE';
// Altura do chão do modelo ao longo do caminho até a fresta (x = -4 a 15, de 1 em 1 m).
const WALL_PROFILE = [-0.23, -0.36, -0.44, -0.32, -0.02, 0.44, 1.03, 1.65, 2.05, 2.33, 2.52, 2.61, 2.65, 3.01, 3.81, 4.55, 4.9, 5.07, 5.08, 5.08];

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
// VR à distância: apontar o raio da mão para o anjo e fazer a pinça pega ele
// (folga maior que a do mouse, porque a mão treme).
const RAY_GRAB_R = 0.2;
const SPEED = 0.5;
const SEND_MS = 100;
const SCARE_MS = 3600;
// Tempo para levar o anjo até a flor. Enquanto isso, um anjo gigante (o mesmo
// olho com asas, enorme e escurecido) vem do fundo do quarto atrás do jogador;
// quando o tempo acaba, ele alcança e dá o jumpscare.
const LIMIT_MS = 60000;
const CHASER_SCALE = 0.75;

import { buildDreamcoreRoom, createVhsOverlay } from './limbo-decor.js?v=tv2';
import { glitchFlash, glitchSound } from './glitch-text.js?v=1';

function groundAt(x) {
  const t = Math.max(0, Math.min(WALL_PROFILE.length - 1.001, x + 4));
  const i = Math.floor(t);
  return WALL_PROFILE[i] + (WALL_PROFILE[i + 1] - WALL_PROFILE[i]) * (t - i);
}

// Do z local (depois da janela) para o x do modelo e a altura do chão.
function wallX(localZ) {
  return WALL_X0 + (FRONT - localZ) / WALL_SCALE;
}
function wallFloor(localZ) {
  return Math.max(0, WALL_SCALE * (groundAt(wallX(localZ)) - groundAt(WALL_X0)));
}

const $ = (id) => document.getElementById(id);

function hint(text, tutorial = false) {
  document.querySelector('a-scene')?.emit('interaction-hint', { text, tutorial });
}

// Tutorial em texto da primeira vez no limbo: passos curtos que aparecem
// conforme o jogador avança (acordou, pegar o anjo, levar até a flor, sair
// pela janela). Na primeira vez o relógio só começa quando ele pega o anjo
// (ou depois de GUIDE_HOLD_MAX_MS, se ele não pegar).
let limboSeen = false;
const GUIDE_HOLD_MAX_MS = 25000;
const GUIDE_STEP2_MS = 6500;
const GUIDE_REPEAT_MS = 12000;
const GUIDE = {
  wake: 'LIMBO · 1 DE 4 — Sua sanidade acabou e você acordou num quarto fora do labirinto. Calma: dá para voltar.',
  grab: (vr) => (vr
    ? 'LIMBO · 2 DE 4 — Na janela à sua frente está Waldosia, o olho com asas. Aponte a mão para ele e feche a pinça (polegar e indicador, ou o gatilho) para pegá-lo.'
    : 'LIMBO · 2 DE 4 — Na janela à sua frente está Waldosia, o olho com asas. Clique nele e segure o botão do mouse para pegá-lo.'),
  carry: (vr) => (vr
    ? 'LIMBO · 3 DE 4 — Agora leve Waldosia devagar até Opia, a flor vermelha, mantendo a pinça fechada. Não encoste nas paredes da janela. O relógio começou: 1 minuto, e algo vem atrás de você.'
    : 'LIMBO · 3 DE 4 — Agora arraste Waldosia devagar até Opia, a flor vermelha. Não encoste nas paredes da janela. O relógio começou: 1 minuto, e algo vem atrás de você.'),
  exit: 'LIMBO · 4 DE 4 — Você reuniu os dois e a janela abriu. Atravesse a janela e suba o campo até a fresta de luz para voltar de onde parou.',
  exitAgain: 'SIGA EM FRENTE — Suba o campo até a fresta de luz na parede preta.',
};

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
    // Ponto de mira do raio da mão (VR) no quadro do labirinto.
    this.aim = new THREE.Mesh(
      new THREE.CircleGeometry(0.018, 20),
      new THREE.MeshBasicMaterial({ color: '#fff4b0', transparent: true, opacity: 0.9, depthTest: false, toneMapped: false }),
    );
    this.aim.renderOrder = 950;
    this.aim.visible = false;
    group.add(this.aim);

    // Quarto dreamcore (limbo-decor.js): paredes de céu, olhos, balões etc.
    this.decor = buildDreamcoreRoom(group, {
      halfW: ROOM_HALF_W, back: ROOM_BACK, front: FRONT, height: ROOM_HEIGHT, boardY: BOARD_Y, board: BOARD,
    });
    const half = BOARD / 2 + 0.03;
    const bottom = BOARD_Y - half;
    const top = BOARD_Y + half;

    // Moldura branca da janela.
    const frameMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x3a3a48 });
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

    // Luzes do quarto (fluorescente morna): só existem enquanto o limbo está visível.
    // Céu azulado por cima e reflexo lilás do carpete, como no quarto de referência.
    const hemi = new THREE.HemisphereLight(0x9db4ff, 0x3a2d55, 1.0);
    group.add(hemi);
    const lamp = new THREE.PointLight(0xfff4dc, 0.9, 7, 1.4);
    lamp.position.set(0, ROOM_HEIGHT - 0.3, 0.6);
    group.add(lamp);
    this.windowLight = new THREE.PointLight(0xd4b8ff, 0.8, 3.5, 1.5);
    this.windowLight.position.set(0, BOARD_Y, FRONT + 0.6);
    group.add(this.windowLight);

    // Além da janela: a parede dreamcore (o modelo girado 90°: +X do modelo
    // vira -Z do quarto) e um céu claro atrás da fresta.
    const wall = document.createElement('a-entity');
    wall.setAttribute('gltf-model', WALL_MODEL);
    wall.object3D.scale.setScalar(WALL_SCALE);
    wall.object3D.rotation.set(0, Math.PI / 2, 0);
    wall.object3D.position.set(-WALL_SCALE * WALL_SLIT.z, -WALL_SCALE * groundAt(WALL_X0), FRONT - 0.02 + WALL_SCALE * WALL_X0);
    wall.addEventListener('model-loaded', () => {
      wall.getObject3D('mesh')?.traverse((node) => {
        if (node.isMesh) node.frustumCulled = false;
      });
    });
    // Os dois letreiros do modelo original (tirados na redução), em português,
    // no mesmo lugar: no espaço do modelo, virados para quem vem da janela (-X).
    this.wallTexts = [];
    WALL_TEXTS.forEach(({ value, x, y, z, width, height }) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = Math.round(1024 * height / width);
      const ctx = canvas.getContext('2d');
      const lines = value.split('\n');
      const lineH = canvas.height / lines.length;
      let fontPx = Math.round(lineH * 0.68);
      ctx.font = `${fontPx}px Arial, Helvetica, sans-serif`;
      const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
      if (widest > canvas.width * 0.94) fontPx = Math.floor(fontPx * (canvas.width * 0.94) / widest);
      ctx.font = `${fontPx}px Arial, Helvetica, sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((line, index) => ctx.fillText(line, canvas.width / 2, lineH * (index + 0.5)));
      const texture = new THREE.CanvasTexture(canvas);
      if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }),
      );
      mesh.position.set(x, y, z);
      mesh.rotation.set(0, -Math.PI / 2, 0);
      // Só aparecem quando a janela abre (antes atrapalhariam o labirinto).
      mesh.visible = false;
      this.wallTexts.push(mesh);
      wall.object3D.add(mesh);
    });
    root.appendChild(wall);
    this.wallModel = wall;
    const slitZ = FRONT - WALL_SCALE * (WALL_SLIT.x - WALL_X0);
    const slitBottom = WALL_SCALE * (WALL_SLIT.bottom - groundAt(WALL_X0));
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(8, 9), new THREE.MeshBasicMaterial({ color: 0x9fd4f5, fog: false }));
    sky.position.set(0, slitBottom + 3, slitZ - 3.2);
    group.add(sky);
    // Luz da fresta, para o campo não ficar todo preto.
    const slitLight = new THREE.PointLight(0xdff2ff, 1.2, 12, 1.2);
    slitLight.position.set(0, slitBottom + 1.2, slitZ + 0.8);
    group.add(slitLight);
    this.slitZ = slitZ;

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
    words.setAttribute('canvas-text', 'value: FIM DE JOGO; style: horror; color: #ff2b3d; width: 1.4');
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
    this.wallTexts?.forEach((mesh) => { mesh.visible = false; });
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
      scene.setAttribute('fog', { type: 'exponential', color: '#7d72b4', density: 0.15 });
      this.decor?.setOpen(false);
      if (!this.vhs) this.vhs = createVhsOverlay();
      this.vhs.attach($('head')?.getObject3D('camera'));
      this.savedBackground = scene.getAttribute('background');
      scene.setAttribute('background', 'color: #6a4aa8');
      scene.emit('player-teleport', {
        x: this.origin.x,
        z: this.origin.z + 0.25,
        face: { x: this.origin.x, z: this.origin.z + FRONT - 2 },
      });
      this.playMusic();
      this.state = 'playing';
      this.startAt = performance.now();
      this.nextBeat = this.startAt + 1200;
      this.send({ s: 'enter', left: LIMIT_MS / 1000, n: this.maze.n, walls: this.maze.walls.map((w) => w.map((value) => Math.round(value * 1000) / 1000)), goal: this.maze.goal, angel: this.angelPos });
      chime([523, 659, 784]);
      this.showStory(STORY_ENTER, 'enter', 5600);
      this.guide = limboSeen ? null : { step: 'wake', at: performance.now(), exitAt: 0 };
      this.hold = Boolean(this.guide);
      limboSeen = true;
      if (this.guide) hint(GUIDE.wake, true);
      else hint(tracker.inVr
        ? 'LIMBO — Aponte o raio da mão para o anjo e faça a pinça para pegá-lo; leve-o até a flor sem tocar nas paredes. Você tem 1 minuto: tem algo vindo atrás de você.'
        : 'LIMBO — Clique no anjo e arraste até a flor sem tocar nas paredes. Você tem 1 minuto: tem algo vindo atrás de você.');
    }, 800);
    return true;
  }

  playMusic() {
    if (!this.music) {
      this.music = new Audio(MUSIC);
      this.music.loop = true;
    }
    this.music.volume = MUSIC_VOLUME;
    this.music.currentTime = 0;
    this.music.play().catch(() => {});
  }

  restoreScene() {
    this.showAim(null);
    this.music?.pause();
    const rig = $('player')?.object3D;
    if (rig) rig.position.y = 0;
    const scene = this.scene();
    if (this.savedFog) scene.setAttribute('fog', this.savedFog);
    this.vhs?.detach();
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

  // Plano do quadro do labirinto, no mundo.
  boardPlane() {
    const group = this.root.object3D;
    group.updateMatrixWorld();
    const normal = this.tmp2.set(0, 0, 1).transformDirection(group.matrixWorld);
    const point = group.localToWorld(this.tmp.set(0, BOARD_Y, FRONT + 0.05));
    this.plane.setFromNormalAndCoplanarPoint(normal, point);
    return this.plane;
  }

  // Onde o raio da mão (VR) cruza o quadro, em células; null se não aponta para ele.
  rayPoint(tracker, side) {
    const hand = tracker.hands[side];
    if (!hand?.tracked || !hand.rayValid) return null;
    const matrix = tracker.el.object3D.matrixWorld;
    this.ray.origin.copy(hand.rayOrigin).applyMatrix4(matrix);
    this.ray.direction.copy(hand.rayDirection).transformDirection(matrix);
    const hit = this.ray.intersectPlane(this.boardPlane(), new THREE.Vector3());
    if (!hit) return null;
    const point = this.project(hit);
    if (point.u < -0.5 || point.v < -0.5 || point.u > LIMBO_N + 0.5 || point.v > LIMBO_N + 0.5) return null;
    return point;
  }

  // Mostra a mira onde o raio da mão aponta (a mão que segura, ou a que aponta).
  showAim(point) {
    if (!this.aim) return;
    this.aim.visible = Boolean(point);
    if (!point) return;
    this.aim.position.set(point.u * CELL - BOARD / 2, BOARD_Y - BOARD / 2 + point.v * CELL, FRONT + 0.07);
    const over = point.d * CELL < RAY_GRAB_R;
    this.aim.material.color.set(this.held ? '#7dffb0' : (over ? '#ffe14a' : '#fff4b0'));
    this.aim.scale.setScalar(over || this.held ? 1.6 : 1);
  }

  // VR: o anjo é pego com a pinça, como um inseto. Dá para pinçar com os dedos
  // em cima dele ou à distância, apontando o raio da mão para ele. Enquanto a
  // pinça segura, ele vai atrás dos dedos (ou do ponto para onde o raio aponta).
  // Soltar os dedos deixa o anjo parado onde está.
  pinchTarget(tracker) {
    if (this.held) {
      const hand = tracker.hands[this.heldSide];
      if (!hand?.tracked || !hand.pinching) {
        this.showAim(null);
        return { release: 'O ANJO FICOU PARADO — Aponte para ele e pince de novo para continuar.' };
      }
      if (this.heldByRay) {
        const point = this.rayPoint(tracker, this.heldSide);
        this.showAim(point);
        // Raio saiu do quadro por um instante: o anjo espera parado.
        return point ? { ...point, remote: true } : { ...this.angelPos, d: 0, remote: true };
      }
      return this.project(hand.pinchWorld);
    }
    let grab = null;
    let aimed = null;
    ['right', 'left'].forEach((side) => {
      const hand = tracker.hands[side];
      const started = Boolean(hand?.tracked && hand.pinching && !this.prevPinch[side]);
      this.prevPinch[side] = Boolean(hand?.tracked && hand.pinching);
      const ray = this.rayPoint(tracker, side);
      if (ray && (!aimed || ray.d < aimed.d)) aimed = ray;
      if (!started) return;
      const point = this.project(hand.pinchWorld);
      if (point.reach >= -0.1 && point.reach <= 0.2 && point.d * CELL < GRAB_R && (!grab || point.d < grab.d)) {
        grab = { ...point, side, ray: false };
      } else if (ray && ray.d * CELL < RAY_GRAB_R && (!grab || ray.d < grab.d)) {
        grab = { ...ray, side, ray: true, remote: true };
      }
    });
    this.showAim(aimed);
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
    const hit = this.raycaster.ray.intersectPlane(this.boardPlane(), this.tmp);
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
    if (!vr) {
      this.prevPinch = {};
      this.showAim(null);
    }
    const target = vr ? this.pinchTarget(tracker) : this.mouseTarget();
    if (!this.held) {
      if (target && !target.release) {
        this.held = true;
        this.heldSide = target.side || null;
        this.heldByRay = Boolean(target.ray);
        if (this.guide && !this.grabbedOnce) {
          this.guide.step = 'carry';
          this.hold = false;
          hint(GUIDE.carry(vr), true);
        } else if (!this.grabbedOnce) hint(vr ? 'PEGOU O ANJO — Segure a pinça e mova a mão (ou o raio) devagar. Se ele encostar numa parede, acabou.' : 'PEGOU O ANJO — Arraste devagar até a flor. Se ele encostar numa parede, acabou.');
        this.grabbedOnce = true;
      }
      return;
    }
    if (!target || target.release || (!target.mouse && !target.remote && target.d * CELL > LET_GO_R)) {
      this.held = false;
      hint(target?.release || (vr ? 'O ANJO ESCAPOU DOS SEUS DEDOS — Aponte para ele e pince de novo.' : 'O ANJO PAROU — Clique nele de novo para continuar.'));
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
    if (this.music) this.music.volume = MUSIC_VOLUME * 0.25;
    this.state = 'scare';
    this.held = false;
    this.showAim(null);
    this.scareAt = performance.now();
    this.scareEl = byChaser ? this.chaser : this.angel;
    this.scareBase = byChaser ? CHASER_SCALE : ANGEL_SCALE;
    this.scareFrom = this.scareEl.object3D.position.clone();
    if (!byChaser) this.chaser.object3D.visible = false;
    this.send({ s: 'fail', angel: this.angelPos, timeout: byChaser });
    playScare();
    glitchSound(0.35);
    effect({ type: 'flash', color: '#b0001a', duration: 900, peak: 0.75 });
    // Waldosia (o anjo) é quem dá o susto: o nome dela aparece quebrado na tela.
    window.setTimeout(() => glitchFlash(this.scene(), ['WALDOSIA', byChaser ? 'TE ALCANÇOU' : 'TE VIU ERRAR'], { duration: 1800 }), 700);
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
    this.lamp.intensity = (0.9 - 0.55 * t) * (t > 0.6 && Math.random() < 0.08 * t ? 0.2 : 1);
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

  // Texto grande da história preso à câmera, some sozinho depois de `ms`.
  // kind 'enter': serifada itálica lilás (sonho); 'second': VT323 (letreiro VHS).
  showStory(text, kind = 'enter', ms = 5200) {
    const head = document.getElementById('head');
    if (!head) return;
    this.storyCard?.dispose();
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const texture = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, fog: false, opacity: 0 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), material);
    mesh.renderOrder = 998;
    mesh.position.set(0, 0.04, -0.9);
    head.object3D.add(mesh);
    const font = kind === 'second' ? '76px VT323, "Courier New", monospace' : 'italic 58px Georgia, "Times New Roman", serif';
    const draw = () => {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const words = text.split(' ');
      const lines = [];
      let line = '';
      words.forEach((word) => {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width > 900 && line) { lines.push(line); line = word; } else line = next;
      });
      if (line) lines.push(line);
      const lineH = kind === 'second' ? 78 : 72;
      const top = canvas.height / 2 - ((lines.length - 1) * lineH) / 2;
      lines.forEach((value, index) => {
        ctx.shadowColor = kind === 'second' ? 'rgba(255, 60, 120, 0.8)' : 'rgba(190, 150, 255, 0.95)';
        ctx.shadowBlur = 22;
        ctx.fillStyle = kind === 'second' ? '#f4f1ff' : '#efe2ff';
        ctx.fillText(value, canvas.width / 2, top + index * lineH);
        if (kind === 'second') {
          // Fantasma de VHS (vermelho e ciano deslocados).
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = '#ff3c78';
          ctx.fillText(value, canvas.width / 2 + 3, top + index * lineH);
          ctx.fillStyle = '#3cc8ff';
          ctx.fillText(value, canvas.width / 2 - 3, top + index * lineH);
          ctx.globalAlpha = 1;
        }
      });
      texture.needsUpdate = true;
    };
    draw();
    document.fonts?.load(font).then(draw).catch(() => {});
    const start = performance.now();
    const timer = window.setInterval(() => {
      const t = performance.now() - start;
      material.opacity = Math.min(1, t / 600, Math.max(0, (ms - t) / 900));
      if (t >= ms) card.dispose();
    }, 40);
    const card = {
      dispose: () => {
        window.clearInterval(timer);
        mesh.parent?.remove(mesh);
        mesh.geometry.dispose();
        material.dispose();
        texture.dispose();
        if (this.storyCard === card) this.storyCard = null;
      },
    };
    this.storyCard = card;
  }

  showSecondChance() {
    this.showStory(STORY_SECOND, 'second', 6000);
  }

  win() {
    this.state = 'open';
    this.wallTexts?.forEach((mesh) => { mesh.visible = true; });
    this.chaser.object3D.visible = false;
    this.lamp.intensity = 0.9;
    this.decor?.setOpen(true);
    this.held = false;
    this.openAt = performance.now();
    this.send({ s: 'win', angel: this.angelPos });
    chime([784, 988, 1175, 1568]);
    if (this.guide) {
      this.guide.step = 'exit';
      this.guide.at = performance.now();
      hint(GUIDE.exit, true);
    } else hint('O ANJO TE DEIXA PASSAR — A janela abriu. Atravesse para voltar de onde parou.');
  }

  // Passos do tutorial da primeira vez (ver GUIDE) e o relógio parado até o
  // jogador pegar o anjo.
  updateGuide() {
    const guide = this.guide;
    if (!guide) return;
    const now = performance.now();
    if (this.state === 'playing' && this.hold) {
      this.startAt = now;
      this.nextBeat = now + 1200;
      if (now - guide.at > GUIDE_HOLD_MAX_MS) this.hold = false;
    }
    const vr = Boolean(this.tracker()?.inVr);
    if (guide.step === 'wake' && now - guide.at > GUIDE_STEP2_MS) {
      guide.step = 'grab';
      guide.shownAt = now;
      hint(GUIDE.grab(vr), true);
    } else if (guide.step === 'grab' && !this.grabbedOnce && this.state === 'playing' && now - guide.shownAt > GUIDE_REPEAT_MS) {
      guide.shownAt = now;
      hint(GUIDE.grab(vr), true);
    } else if (guide.step === 'exit' && this.state === 'open' && now - guide.at > GUIDE_REPEAT_MS * 1.5) {
      guide.at = now;
      hint(GUIDE.exitAgain, true);
    }
  }

  // Colisão do jogador dentro do quarto (no lugar do labirinto do jogo).
  resolveMove(from, delta) {
    const ox = this.origin.x;
    const oz = this.origin.z;
    let x = from.x + delta.x;
    let z = from.z + delta.z;
    x = Math.min(ox + ROOM_HALF_W - 0.25, Math.max(ox - ROOM_HALF_W + 0.25, x));
    const throughWindow = this.state === 'open' && Math.abs(x - ox) < BOARD / 2 - 0.12;
    // Já do lado de fora: um caminho até a fresta, da largura da janela.
    if (this.state === 'open' && from.z < oz + FRONT) x = Math.min(ox + BOARD / 2 - 0.15, Math.max(ox - BOARD / 2 + 0.15, x));
    const farZ = FRONT - WALL_SCALE * (WALL_SLIT.x - 0.3 - WALL_X0);
    z = Math.min(oz + ROOM_BACK - 0.25, Math.max(oz + (throughWindow ? farZ : FRONT + 0.25), z));
    return { x, z };
  }

  tick(time, delta) {
    if (!this.active || !this.root) return;
    const dt = Math.min(0.1, (delta || 16) / 1000);
    const tracker = this.tracker();
    const head = tracker?.head.world;
    const angel = this.angel.object3D;

    this.updateGuide();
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
        // Subindo o campo: o jogador acompanha a altura do chão do modelo.
        const rig = $('player')?.object3D;
        if (rig) rig.position.y = local.z < FRONT ? wallFloor(local.z) : 0;
        if (wallX(local.z) > WALL_FINISH_X && !this.leaving) {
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
    this.vhs?.update(time);
    this.decor?.update(time, head ? this.root.object3D.worldToLocal(this.tmp2.copy(head)) : null);
    this.angelLight.position.copy(angel.position).add({ x: 0, y: 0, z: 0.12 });

    const now = performance.now();
    if (this.state === 'playing' && now - this.sentAt > SEND_MS) {
      this.sentAt = now;
      this.send({ s: 'angel', angel: { u: Math.round(this.angelPos.u * 1000) / 1000, v: Math.round(this.angelPos.v * 1000) / 1000 }, held: this.held, left: this.left, elapsed: Math.round(now - this.startAt) });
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
