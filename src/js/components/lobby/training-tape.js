// Treinamento imersivo do duo. Quando o jogador chega ao lobby, a sala fica
// toda preta, com chiado VHS por cima da visão, e a fita de treinamento do papel
// dele (operador ou explorador) toca numa tela que flutua no campo de visão.
//
// A fita é interativa: cada passo com um comando (andar no lugar, olhar ao
// redor, ir até a mesa, apertar um botão do painel...) para no fim do trecho
// e espera o jogador fazer o comando; aí mostra ✓, toca o som de passo
// cumprido e segue. Os passos de "ir até a peça" usam as mesmas peças
// examinadas do coop-tutorial.js (a trava das peças que libera o explorador).
//
// No escuro, os objetos aparecem um de cada vez, com uma luz em cima, quando a
// fita chega no trecho deles: no operador a mesa e o telão (com o QPS), a TV do
// corredor, o painel da porta, a varredura e o microfone; no explorador as TVs
// das criaturas (umibozu e Bactéria). O repelente de festas aparece flutuando
// no escuro no trecho dele. Quando a fita acaba, a sala inteira se revela como
// ela é. O som atari de "próximo passo" já está na fita, no começo de cada
// trecho; enquanto a fita espera, toca baixinho a trilha documentary.
const TRAINING_TAPES = {
  operator: 'assets/video/tutorial-operador.mp4?v=misto1',
  explorer: 'assets/video/tutorial-explorador.mp4?v=misto1',
};
// Trechos da fita (segundos; gerados junto com os vídeos). `check`: comando que
// o jogador precisa fazer; `reveal`: o que acende no escuro nesse trecho.
const TAPE_CHAPTERS = {
  operator: [
    { start: 4.5, end: 11.53, check: 'walk', wait: 'ANDE NO LUGAR' },
    { start: 11.53, end: 17.4, check: 'look', wait: 'OLHE PARA OS LADOS' },
    { start: 17.4, end: 24.14 },
    { start: 24.14, end: 32.34, reveal: 'repellent' },
    { start: 32.34, end: 38.63, check: 'desk', wait: 'VÁ ATÉ A SUA MESA E OLHE O TELÃO', reveal: 'desk' },
    { start: 38.63, end: 46.62, check: 'tv', wait: 'OLHE PARA A TV DO CORREDOR', reveal: 'tv' },
    { start: 46.62, end: 53.69, check: 'panel', wait: 'VÁ ATÉ O PAINEL AO LADO DA PORTA', reveal: 'panel' },
    { start: 53.69, end: 61.48, check: 'press', wait: 'APERTE UM BOTÃO DO PAINEL' },
    { start: 61.48, end: 69.51 },
    { start: 69.51, end: 75.92 },
    { start: 75.92, end: 84.87, check: 'scan', wait: 'VÁ ATÉ O BOTÃO DA VARREDURA', reveal: 'scan' },
    { start: 84.87, end: 92.57, check: 'mic', wait: 'VÁ ATÉ O MICROFONE', reveal: 'mic' },
    { start: 92.57, end: 98.02 },
  ],
  explorer: [
    { start: 4.5, end: 11.53, check: 'walk', wait: 'ANDE NO LUGAR' },
    { start: 11.53, end: 17.4, check: 'look', wait: 'OLHE PARA OS LADOS' },
    { start: 17.4, end: 23.56 },
    { start: 23.56, end: 30.59 },
    { start: 30.59, end: 38.25, check: 'qlink', wait: 'OLHE O SEU RELÓGIO (PULSO NO ROSTO OU H)' },
    { start: 38.25, end: 47.66, reveal: 'tv-pool' },
    { start: 47.66, end: 54.4, reveal: 'tv-bacteria' },
    { start: 54.4, end: 60.48, reveal: 'repellent' },
    { start: 60.48, end: 68.3, reveal: 'repellent' },
    { start: 68.3, end: 73.75 },
  ],
};
const TAPE_TICK_MS = 100;
// A fita para um pouco antes do corte para estática (o texto já está todo na tela).
const PAUSE_EARLY_S = 0.15;
// Andar no lugar: metros percorridos (o andar no lugar do VR também move o jogador).
const WALK_METERS = 1.5;
// Olhar ao redor: quanto a cabeça precisa girar no total (rad, ~85°).
const LOOK_SPAN = 1.5;
const CHECK_SHOW_MS = 1600;
const OVERLAY = { width: 640, height: 360 };
// Camada em que o que ainda não foi revelado fica (a câmera não desenha).
const HIDDEN_LAYER = 7;

// Sons do tutorial: passo novo (atari) e passo cumprido (collect points).
// Um mesmo som não toca duas vezes em menos de 0,7 s (fita e legenda juntas).
const TUTORIAL_SFX = {
  step: 'assets/audio/tutorial-step.mp3',
  done: 'assets/audio/tutorial-done.mp3',
};
const sfxLast = {};
window.tutorialSfx = function tutorialSfx(name, volume = 0.8) {
  const src = TUTORIAL_SFX[name];
  const now = performance.now();
  if (!src || now - (sfxLast[name] || -1e9) < 700) return;
  sfxLast[name] = now;
  const audio = new Audio(src);
  audio.volume = volume;
  audio.play().catch(() => {});
};

const tapeHead = new THREE.Vector3();
const tapeForward = new THREE.Vector3();
const tapeTarget = new THREE.Vector3();

// Mesma pose de cabeça do coop-tutorial.js (VR pelo xr-hands, desktop pela câmera).
function tapeHeadPose() {
  const tracked = document.querySelector('[xr-hands]')?.components['xr-hands']?.head;
  if (tracked?.world && tracked.forward?.lengthSq() > 1e-6) {
    tapeHead.copy(tracked.world);
    tapeForward.copy(tracked.forward).normalize();
    return true;
  }
  const camera = document.getElementById('head');
  if (!camera) return false;
  camera.object3D.getWorldPosition(tapeHead);
  camera.object3D.getWorldDirection(tapeForward).negate();
  return true;
}

function tutorialExamined(id) {
  if (window.coopOperator?.examined?.ok) return true;
  return Boolean(document.querySelector('[coop-tutorial]')?.components['coop-tutorial']?.examined?.has(id));
}

function nearTo(object3D, radius) {
  if (!object3D) return false;
  object3D.getWorldPosition(tapeTarget);
  return Math.hypot(tapeTarget.x - tapeHead.x, tapeTarget.z - tapeHead.z) < radius;
}

// Verificações de cada comando. `s` guarda o que a fita mediu desde o começo do trecho.
const TAPE_CHECKS = {
  walk: (s) => s.walked >= WALK_METERS || s.bobs >= 8,
  look: (s) => s.yawMax - s.yawMin >= LOOK_SPAN,
  desk: () => tutorialExamined('desk'),
  panel: () => tutorialExamined('panel'),
  scan: () => tutorialExamined('scan'),
  mic: () => tutorialExamined('mic'),
  // A TV do corredor: olhar para ela de até 5 m.
  tv: () => {
    const tv = [...document.querySelectorAll('[entity-tv]')].find((el) => el.object3D.visible);
    if (!tv) return true;
    tv.object3D.getWorldPosition(tapeTarget);
    if (tapeTarget.distanceTo(tapeHead) > 5) return false;
    return tapeTarget.sub(tapeHead).normalize().dot(tapeForward) > 0.85;
  },
  // Qualquer botão do painel da porta (operator-corridor.js grava window.coopCorridor).
  press: (s) => window.coopCorridor !== undefined && window.coopCorridor !== s.pressRef,
  // O relógio aberto (pulso no rosto ou H) ou chegar perto da placa/mesa do Q-LINK.
  qlink: () => (document.querySelector('[wrist-hud]')?.components['wrist-hud']?.opacity ?? 0) > 0.3
    || nearTo(document.querySelector('[data-duo-sign="qlink"], [data-slice-sign="qlink"]')?.object3D, 1.8)
    || nearTo(document.querySelector('[data-item="qlink"]')?.object3D, 1.5),
};

// Texto de espera que muda com o estado (duo completo: o mapa só liga com o QPS).
function waitText(chapter) {
  if (chapter.check === 'desk' && !window.quantumCoop?.slice && !window.quantumPlayer?.qpsLinked) {
    return 'PEGUE O QPS NA MESA E ENCOSTE NO NOTEBOOK';
  }
  return chapter.wait;
}


const $one = (selector) => document.querySelector(selector);
const operatorLobby = () => document.getElementById('operator-lobby')?.components['operator-lobby'];
const operatorCorridor = () => document.getElementById('operator-corridor')?.components['operator-corridor'];
const objectOf = (item) => item?.object3D || (item?.isObject3D ? item : null);
const poolTv = () => [...document.querySelectorAll('[entity-tv]')].find((el) => el.dataset.sliceTv === 'true' || el.getAttribute('entity-tv')?.feed === 'pool');
const bacteriaTv = () => [...document.querySelectorAll('[entity-tv]')].find((el) => el !== poolTv());

// O que cada revelação acende.
const REVEAL_TARGETS = {
  desk: () => [operatorLobby()?.monitor, $one('[lobby-computer]'), $one('[data-item="qps"]')],
  tv: () => [$one('[entity-tv]')],
  panel: () => [operatorCorridor()?.panel],
  scan: () => [operatorLobby()?.station],
  mic: () => [operatorLobby()?.mic],
  'tv-pool': () => [poolTv()],
  'tv-bacteria': () => [bacteriaTv()],
};
// O que fica escondido no escuro até ser revelado (ou até o fim): as peças que
// brilham sozinhas (telas, halos, placas, itens).
const CONCEALED = {
  operator: () => [
    ...REVEAL_TARGETS.desk(), ...REVEAL_TARGETS.tv(), ...REVEAL_TARGETS.panel(), ...REVEAL_TARGETS.scan(), ...REVEAL_TARGETS.mic(),
    ...document.querySelectorAll('[quantum-slides], [terminal-panel], [data-item]'),
  ],
  explorer: () => [
    ...document.querySelectorAll('[entity-tv], [quantum-slides], [terminal-panel], [data-item], [lobby-computer], #stairs'),
  ],
};
// Peças da trava do operador (coop-tutorial.js) e a revelação de cada uma.
const PIECE_REVEAL = { qps: 'desk', desk: 'desk', door: 'panel', panel: 'panel', scan: 'scan', mic: 'mic' };
const tapeDone = {};

function setLayerDeep(object3D, store, hide) {
  object3D.traverse((child) => {
    if (hide) {
      if (!store.has(child)) store.set(child, child.layers.mask);
      child.layers.set(HIDDEN_LAYER);
    } else if (store.has(child)) {
      child.layers.mask = store.get(child);
      store.delete(child);
    }
  });
}

AFRAME.registerComponent('training-tape', {
  schema: {
    role: { type: 'string', default: 'explorer' },
    width: { type: 'number', default: 0.9 },
  },

  init() {
    this.lastTick = 0;
    this.lastLightScan = 0;
    this.chapters = TAPE_CHAPTERS[this.data.role] || [];
    this.passed = new Set();
    this.revealed = new Set();
    this.state = 'playing';
    this.chapter = null;
    this.measure = null;
    this.checkUntil = 0;
    this.checkText = '';
    this.overlayKey = '';
    this.near = true;
    this.layerStore = new Map();
    this.lights = new Set();
    this.spots = [];
    this.veilBurst = 0;
    const width = this.data.width;
    const height = width * (9 / 16);

    const video = document.createElement('video');
    video.src = TRAINING_TAPES[this.data.role] || TRAINING_TAPES.explorer;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.crossOrigin = 'anonymous';
    video.preload = 'auto';
    video.addEventListener('ended', () => { this.state = 'done'; });
    this.video = video;
    this.texture = new THREE.VideoTexture(video);
    if ('colorSpace' in this.texture) this.texture.colorSpace = THREE.SRGBColorSpace;

    // Trilha documentary baixinha enquanto a fita espera o comando.
    const bed = new Audio('assets/audio/training-documentary.mp3');
    bed.loop = true;
    bed.volume = 0.35;
    this.bed = bed;

    // Tela da fita, presa à câmera, um pouco abaixo do centro da visão. Sempre
    // por cima de tudo (não entra na parede quando o jogador chega perto dela).
    const hudMaterial = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    const plane = new THREE.PlaneGeometry(width, height);
    this.disposables = [plane];
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.03, height + 0.03), new THREE.MeshBasicMaterial({ color: '#0b1a10', depthTest: false, depthWrite: false }));
    const screen = new THREE.Mesh(plane, hudMaterial(this.texture));
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.width = OVERLAY.width;
    this.overlayCanvas.height = OVERLAY.height;
    this.overlayTexture = new THREE.CanvasTexture(this.overlayCanvas);
    if ('colorSpace' in this.overlayTexture) this.overlayTexture.colorSpace = THREE.SRGBColorSpace;
    const overlay = new THREE.Mesh(plane, hudMaterial(this.overlayTexture));
    [frame, screen, overlay].forEach((mesh, index) => {
      mesh.renderOrder = 1000 + index;
      mesh.frustumCulled = false;
      this.disposables.push(mesh.material);
    });
    this.disposables.push(frame.geometry);
    const tape = new THREE.Group();
    tape.add(frame, screen, overlay);
    // Acima do centro: a legenda das dicas fica embaixo.
    tape.position.set(0, 0.24, -1.2);
    this.el.object3D.add(tape);
    this.tapeGroup = tape;

    // Chiado VHS por cima da visão inteira enquanto a sala está no escuro.
    this.veilCanvas = document.createElement('canvas');
    this.veilCanvas.width = 160;
    this.veilCanvas.height = 90;
    this.veilTexture = new THREE.CanvasTexture(this.veilCanvas);
    this.veilTexture.magFilter = THREE.NearestFilter;
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({
      map: this.veilTexture, transparent: true, opacity: 0.16, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    veil.position.set(0, 0, -0.9);
    veil.renderOrder = 990;
    veil.frustumCulled = false;
    this.el.object3D.add(veil);
    this.veil = veil;
    this.disposables.push(veil.geometry, veil.material);

    this.startBlackout();
    window.trainingBlackout = {
      active: () => this.blackout,
      // Peça da trava do operador ainda escondida no escuro (sem seta para ela).
      hides: (id) => Boolean(this.blackout && PIECE_REVEAL[id] && !this.revealed.has(PIECE_REVEAL[id])),
    };

    // Navegadores só tocam som depois de um gesto: sem ele, a fita segue muda
    // e ganha som no próximo clique/toque/tecla.
    this.unlock = () => {
      if (this.state === 'playing') this.video.play().catch(() => {});
      if (this.state === 'waiting') this.bed.play().catch(() => {});
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => window.addEventListener(type, this.unlock, { passive: true }));
    this.el.sceneEl.addEventListener('enter-vr', this.unlock);
  },

  remove() {
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => window.removeEventListener(type, this.unlock));
    this.el.sceneEl.removeEventListener('enter-vr', this.unlock);
    this.endBlackout();
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.bed.pause();
    this.texture.dispose();
    this.overlayTexture.dispose();
    this.veilTexture.dispose();
    this.disposables.forEach((item) => item.dispose());
  },

  // ---------- escuro e revelação ----------
  startBlackout() {
    const scene = this.el.sceneEl.object3D;
    this.blackout = true;
    this.savedFog = scene.fog ? scene.fog.color.clone() : null;
    this.savedBackground = scene.background;
    scene.background = new THREE.Color('#000000');
    // Um fio de luz, só para dar a forma das coisas mais perto.
    this.ambient = new THREE.AmbientLight('#4a5a4a', 0.05);
    this.ambient.userData.training = true;
    scene.add(this.ambient);
    this.applyBlackout(performance.now());
  },

  // Roda a cada tick: luzes novas apagam, peças novas somem, a névoa fica preta.
  applyBlackout(now) {
    if (!this.blackout) return;
    const scene = this.el.sceneEl.object3D;
    if (scene.fog) scene.fog.color.set('#000000');
    if (now - this.lastLightScan > 500) {
      this.lastLightScan = now;
      scene.traverse((object) => {
        if (!object.isLight || object.userData.training || this.lights.has(object)) return;
        this.lights.add(object);
        object.userData.trainingWasVisible = object.visible;
        object.visible = false;
      });
      this.lights.forEach((light) => { light.visible = false; });
      // O que brilha sem luz (luminárias do teto, telas, halos) também some.
      const camera = this.el.sceneEl.camera?.el?.object3D;
      scene.traverse((object) => {
        if (!object.isMesh || object.layers.mask === 1 << HIDDEN_LAYER) return;
        const material = Array.isArray(object.material) ? object.material[0] : object.material;
        const glows = material?.isMeshBasicMaterial || (material?.emissive && material.emissive.getHex() !== 0 && material.emissiveIntensity > 0);
        if (!glows || object.userData.training) return;
        const prop = this.repellent?.prop.object3D;
        for (let p = object; p; p = p.parent) if (p === camera || p === this.el.object3D || p === prop) return;
        setLayerDeep(object, this.layerStore, true);
      });
    }
    const revealedObjects = new Set();
    this.revealed.forEach((key) => (REVEAL_TARGETS[key]?.() || []).forEach((item) => { const o = objectOf(item); if (o) revealedObjects.add(o); }));
    (CONCEALED[this.data.role]?.() || []).forEach((item) => {
      const object3D = objectOf(item);
      if (!object3D || revealedObjects.has(object3D)) return;
      setLayerDeep(object3D, this.layerStore, true);
    });
    revealedObjects.forEach((object3D) => setLayerDeep(object3D, this.layerStore, false));
  },

  reveal(key) {
    if (!key || this.revealed.has(key) || key === 'repellent') return;
    this.revealed.add(key);
    const scene = this.el.sceneEl.object3D;
    const position = new THREE.Vector3();
    (REVEAL_TARGETS[key]?.() || []).forEach((item) => {
      const object3D = objectOf(item);
      if (!object3D) return;
      setLayerDeep(object3D, this.layerStore, false);
      object3D.getWorldPosition(position);
      const light = new THREE.PointLight('#ffe8b0', 2.4, 4.5, 1.2);
      light.userData.training = true;
      light.position.set(position.x, 2.45, position.z);
      scene.add(light);
      this.spots.push(light);
    });
    this.veilBurst = performance.now() + 450;
    this.el.sceneEl.emit('screen-effect', { type: 'flash', color: '#39ff88', duration: 260, peak: 0.18 });
  },

  // O repelente de festas flutuando no escuro, à frente do jogador.
  showRepellent(on) {
    if (on && !this.repellent) {
      const head = new THREE.Vector3();
      const forward = new THREE.Vector3();
      this.el.object3D.getWorldPosition(head);
      this.el.object3D.getWorldDirection(forward).negate();
      forward.y = 0;
      if (forward.lengthSq() < 1e-4) forward.set(0, 0, -1);
      forward.normalize();
      const at = head.clone().addScaledVector(forward, 1.5);
      const prop = document.createElement('a-entity');
      prop.setAttribute('gltf-model', 'url(assets/models/smiler-repellent.glb)');
      prop.setAttribute('position', { x: at.x, y: 1.35, z: at.z });
      prop.setAttribute('scale', '2.2 2.2 2.2');
      this.el.sceneEl.appendChild(prop);
      const light = new THREE.PointLight('#ffd27a', 2.2, 3, 1.4);
      light.userData.training = true;
      light.position.set(at.x, 2.2, at.z);
      this.el.sceneEl.object3D.add(light);
      this.repellent = { prop, light };
      this.veilBurst = performance.now() + 450;
    } else if (!on && this.repellent) {
      this.repellent.prop.parentNode?.removeChild(this.repellent.prop);
      this.repellent.light.parent?.remove(this.repellent.light);
      this.repellent = null;
    }
    if (this.repellent) this.repellent.prop.object3D.rotation.y += 0.04;
  },

  endBlackout() {
    if (!this.blackout) return;
    this.blackout = false;
    const scene = this.el.sceneEl.object3D;
    this.lights.forEach((light) => { light.visible = light.userData.trainingWasVisible !== false; });
    this.lights.clear();
    if (scene.fog && this.savedFog) scene.fog.color.copy(this.savedFog);
    scene.background = this.savedBackground ?? null;
    this.layerStore.forEach((mask, object3D) => { object3D.layers.mask = mask; });
    this.layerStore.clear();
    this.spots.forEach((light) => light.parent?.remove(light));
    this.spots = [];
    this.ambient?.parent?.remove(this.ambient);
    this.showRepellent(false);
    this.veil.visible = false;
  },

  // Fim da fita: a sala inteira aparece como ela é e a tela da fita some.
  finish(reason) {
    if (tapeDone[this.data.role]) return;
    tapeDone[this.data.role] = true;
    this.endBlackout();
    this.video.pause();
    this.bed.pause();
    this.tapeGroup.visible = false;
    if (reason === 'tape') {
      window.tutorialSfx('done');
      this.el.sceneEl.emit('screen-effect', { type: 'flash', color: '#fff3c4', duration: 700, peak: 0.45 });
      this.el.sceneEl.emit('interaction-hint', { text: 'FIM DA FITA — A sala é toda sua agora.', tutorial: true });
    }
    window.setTimeout(() => this.el.parentNode?.removeChild(this.el), 50);
  },

  drawVeil(time) {
    const ctx = this.veilCanvas.getContext('2d');
    const { width, height } = this.veilCanvas;
    const image = ctx.createImageData(width, height);
    const band = Math.floor((time / 18) % (height + 30)) - 15;
    for (let y = 0; y < height; y += 1) {
      const scan = y % 2 ? 0.55 : 1;
      const inBand = y >= band && y < band + 6;
      for (let x = 0; x < width; x += 1) {
        const v = Math.random() * (inBand ? 255 : 150) * scan;
        const i = (y * width + x) * 4;
        image.data[i] = v * 0.7;
        image.data[i + 1] = v;
        image.data[i + 2] = v * 0.6;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    this.veilTexture.needsUpdate = true;
    this.veil.material.opacity = performance.now() < this.veilBurst ? 0.55 : 0.16;
  },

  // ---------- passos da fita ----------
  chapterAt(time) {
    return this.chapters.find((c) => time >= c.start - 0.05 && time < c.end) || null;
  },

  startMeasure() {
    this.measure = { walked: 0, bobs: 0, yawMin: Infinity, yawMax: -Infinity, yawLast: null, yaw: 0, headY: null, bobDir: 0, pressRef: window.coopCorridor };
    this.rigLast = null;
  },

  // Mede passos e giro da cabeça desde o começo do trecho.
  updateMeasure() {
    const m = this.measure;
    if (!m) return;
    const rig = document.getElementById('player')?.object3D;
    if (rig) {
      if (this.rigLast) {
        const step = Math.hypot(rig.position.x - this.rigLast.x, rig.position.z - this.rigLast.z);
        // Saltos (spawn, teleporte) não contam: só passo de gente (< 5 m/s).
        if (step < 0.5) m.walked += step;
      }
      this.rigLast = { x: rig.position.x, z: rig.position.z };
    }
    if (!tapeHeadPose()) return;
    const yaw = Math.atan2(tapeForward.x, tapeForward.z);
    if (m.yawLast !== null) {
      let delta = yaw - m.yawLast;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      // Virada brusca (o jogo girando o jogador no spawn) não conta.
      if (Math.abs(delta) < 0.6) m.yaw += delta;
    }
    m.yawLast = yaw;
    m.yawMin = Math.min(m.yawMin, m.yaw);
    m.yawMax = Math.max(m.yawMax, m.yaw);
    // VR: andar no lugar balança a cabeça; cada virada de sobe/desce conta.
    if (m.headY !== null) {
      const dy = tapeHead.y - m.headY;
      if (Math.abs(dy) > 0.012) {
        const dir = Math.sign(dy);
        if (dir !== m.bobDir) m.bobs += 1;
        m.bobDir = dir;
        m.headY = tapeHead.y;
      }
    } else {
      m.headY = tapeHead.y;
    }
  },

  pass(chapter) {
    this.passed.add(chapter.check);
    this.checkUntil = performance.now() + CHECK_SHOW_MS;
    this.checkText = chapter.wait;
    window.tutorialSfx('done');
    this.el.sceneEl.emit('interaction-hint', { text: `✓ ${chapter.wait}`, tutorial: true });
  },

  // A partida começou (ou o jogador saiu do lobby): o treinamento acaba.
  leftLobby() {
    const coop = window.quantumCoop;
    if (!coop?.active) return true;
    if (this.data.role === 'operator') return window.coopOperator?.world?.state?.kind === 'phase';
    return coop.kind !== 'lobby' || (window.quantumPlayer?.floor ?? 0) !== 0;
  },

  tick(time) {
    if (time - this.lastTick < TAPE_TICK_MS) return;
    this.lastTick = time;
    if (tapeDone[this.data.role]) return;
    // Só acaba por saída depois de ter começado no lobby (na montagem o
    // estado do duo ainda pode estar chegando).
    if (this.leftLobby()) {
      if (this.seenLobby) this.finish('left');
      return;
    }
    this.seenLobby = true;
    const nowMs = performance.now();
    this.applyBlackout(nowMs);
    this.drawVeil(time);

    const now = this.video.currentTime;
    const chapter = this.state === 'waiting' ? this.chapter : this.chapterAt(now);
    if (chapter !== this.chapter) {
      this.chapter = chapter;
      if (chapter) this.startMeasure();
      // Tudo o que a fita já mostrou até aqui fica aceso (mesmo pulando trechos).
      this.chapters.forEach((c) => { if (c.start <= now + 0.05) this.reveal(c.reveal); });
    }
    this.showRepellent(chapter?.reveal === 'repellent' && this.state !== 'done');
    if (chapter?.check && !this.passed.has(chapter.check)) {
      this.updateMeasure();
      if (TAPE_CHECKS[chapter.check]?.(this.measure)) this.pass(chapter);
    }
    if (this.state === 'playing' && chapter?.check && !this.passed.has(chapter.check) && now >= chapter.end - PAUSE_EARLY_S) {
      // Fim do trecho sem o comando: a fita para e espera.
      this.state = 'waiting';
      this.video.pause();
      this.el.sceneEl.emit('interaction-hint', { text: `FITA DE TREINAMENTO — ${waitText(chapter)}`, tutorial: true });
    }
    if (this.state === 'waiting' && this.passed.has(chapter?.check) && nowMs > this.checkUntil - CHECK_SHOW_MS / 2) {
      this.state = 'playing';
    }
    if (this.state === 'done') {
      this.finish('tape');
      return;
    }
    if (this.state === 'waiting') this.bed.play().catch(() => {});
    else this.bed.pause();
    this.setPlaying(this.state === 'playing');
    this.drawOverlay(time);
  },

  drawOverlay(time) {
    const checking = performance.now() < this.checkUntil;
    const waiting = this.state === 'waiting' && this.chapter && !this.passed.has(this.chapter.check);
    const blinkOn = Math.floor(time / 450) % 2 === 0;
    const key = `${checking}:${waiting}:${waiting && blinkOn}:${waiting ? waitText(this.chapter) : ''}`;
    if (key === this.overlayKey) return;
    this.overlayKey = key;
    const ctx = this.overlayCanvas.getContext('2d');
    const { width, height } = this.overlayCanvas;
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (waiting) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
      ctx.fillRect(0, 0, width, 92);
      ctx.strokeStyle = '#39ff88';
      ctx.lineWidth = 3;
      ctx.strokeRect(6, 6, width - 12, 80);
      ctx.fillStyle = '#39ff88';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(blinkOn ? '▶ AGUARDANDO COMANDO' : '  AGUARDANDO COMANDO', width / 2, 26);
      ctx.fillStyle = '#e8e2c4';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(waitText(this.chapter), width / 2, 62, width - 30);
    }
    if (checking) {
      ctx.fillStyle = 'rgba(0, 20, 8, 0.6)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#39ff88';
      ctx.font = 'bold 150px monospace';
      ctx.fillText('✓', width / 2, height / 2 - 30);
      ctx.font = 'bold 26px monospace';
      ctx.fillText(this.checkText, width / 2, height / 2 + 80, width - 30);
    }
    this.overlayTexture.needsUpdate = true;
  },

  setPlaying(on) {
    if (!on) {
      if (!this.video.paused) this.video.pause();
      return;
    }
    if (!this.video.paused || this.state === 'done') return;
    this.video.muted = false;
    this.video.play().catch(() => {
      // Sem gesto ainda: toca muda até o próximo clique/toque.
      this.video.muted = true;
      this.video.play().catch(() => {});
    });
  },
});

// Começa o treinamento do papel: a fita presa à câmera do jogador e a sala no
// escuro. Pode ser chamada várias vezes (só monta uma vez por página e não volta
// depois que a fita acabou). ?tutorial=pular deixa a sala como ela é.
window.mountTrainingTape = function mountTrainingTape(role) {
  if (!TRAINING_TAPES[role] || tapeDone[role]) return null;
  if (new URLSearchParams(location.search).get('tutorial') === 'pular') return null;
  const camera = document.getElementById('head');
  if (!camera) return null;
  const existing = camera.querySelector(':scope > [training-tape]');
  if (existing) return existing;
  const tape = document.createElement('a-entity');
  tape.setAttribute('training-tape', { role });
  camera.appendChild(tape);
  return tape;
};
