// Fita de treinamento (analog horror) no lobby do duo: um telão no lugar do
// telão de slides que passa o tutorial do papel do jogador (operador ou
// explorador), com som, quando ele está na sala.
//
// A fita é interativa: cada passo com um comando (andar no lugar, olhar ao
// redor, ir até a mesa, apertar um botão do painel...) para no fim do trecho
// e espera o jogador fazer o comando; aí mostra ✓, toca o som de passo
// cumprido e segue. Os passos de "ir até a peça" usam as mesmas peças
// examinadas do coop-tutorial.js (a trava das peças que libera o explorador),
// sem contar de novo. O som atari de "próximo passo" já está na fita, no
// começo de cada trecho. Enquanto espera, toca baixinho a trilha documentary.
// Clicar na tela volta a fita para o começo (os passos feitos continuam feitos).
const TRAINING_TAPES = {
  operator: 'assets/video/tutorial-operador.mp4?v=fita2',
  explorer: 'assets/video/tutorial-explorador.mp4?v=fita2',
};
// Trechos com comando (segundos na fita; gerados junto com os vídeos).
const TAPE_CHAPTERS = {
  operator: [
    { start: 4.5, end: 11.53, check: 'walk', wait: 'ANDE NO LUGAR' },
    { start: 11.53, end: 17.4, check: 'look', wait: 'OLHE PARA OS LADOS' },
    { start: 32.34, end: 38.63, check: 'desk', wait: 'VÁ ATÉ A SUA MESA E OLHE O TELÃO' },
    { start: 38.63, end: 46.62, check: 'tv', wait: 'OLHE PARA A TV DO CORREDOR' },
    { start: 46.62, end: 53.69, check: 'panel', wait: 'VÁ ATÉ O PAINEL AO LADO DA PORTA' },
    { start: 53.69, end: 61.48, check: 'press', wait: 'APERTE UM BOTÃO DO PAINEL' },
    { start: 75.92, end: 84.87, check: 'scan', wait: 'VÁ ATÉ O BOTÃO DA VARREDURA' },
    { start: 84.87, end: 92.57, check: 'mic', wait: 'VÁ ATÉ O MICROFONE' },
  ],
  explorer: [
    { start: 4.5, end: 11.53, check: 'walk', wait: 'ANDE NO LUGAR' },
    { start: 11.53, end: 17.4, check: 'look', wait: 'OLHE PARA OS LADOS' },
    { start: 30.59, end: 38.25, check: 'qlink', wait: 'OLHE O SEU RELÓGIO (PULSO NO ROSTO OU H)' },
  ],};
const TAPE_TICK_MS = 100;
// A fita para um pouco antes do corte para estática (o texto já está todo na tela).
const PAUSE_EARLY_S = 0.15;
// Andar no lugar: metros percorridos (o andar no lugar do VR também move o jogador).
const WALK_METERS = 1.5;
// Olhar ao redor: quanto a cabeça precisa girar no total (rad, ~85°).
const LOOK_SPAN = 1.5;
const CHECK_SHOW_MS = 1600;
const OVERLAY = { width: 640, height: 360 };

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

AFRAME.registerComponent('training-tape', {
  schema: {
    role: { type: 'string', default: 'explorer' },
    player: { type: 'selector', default: '#player-head' },
    width: { type: 'number', default: 2.0 },
    // Raio (m) em que a fita toca; o volume é cheio até fullRadius.
    radius: { type: 'number', default: 9 },
    fullRadius: { type: 'number', default: 3 },
    // O telão de slides que a fita substitui: ela segue a posição dele.
    follow: { type: 'selector', default: '' },
  },

  init() {
    this.world = new THREE.Vector3();
    this.headWorld = new THREE.Vector3();
    this.rigLast = null;
    this.lastTick = 0;
    this.chapters = TAPE_CHAPTERS[this.data.role] || [];
    this.passed = new Set();
    this.state = 'playing';
    this.chapter = null;
    this.measure = null;
    this.checkUntil = 0;
    this.checkText = '';
    this.overlayKey = '';
    const width = this.data.width;
    const height = width * (9 / 16);

    const video = document.createElement('video');
    video.src = TRAINING_TAPES[this.data.role] || TRAINING_TAPES.explorer;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.crossOrigin = 'anonymous';
    video.preload = 'auto';
    video.volume = 0;
    video.addEventListener('ended', () => { this.state = 'done'; });
    this.video = video;
    this.texture = new THREE.VideoTexture(video);
    if ('colorSpace' in this.texture) this.texture.colorSpace = THREE.SRGBColorSpace;

    // Trilha documentary baixinha enquanto a fita espera o comando.
    const bed = new Audio('assets/audio/training-documentary.mp3');
    bed.loop = true;
    bed.volume = 0;
    this.bed = bed;

    const screen = document.createElement('a-plane');
    screen.classList.add('clickable');
    screen.setAttribute('width', width);
    screen.setAttribute('height', height);
    screen.setAttribute('position', '0 0 0.006');
    screen.setAttribute('material', 'shader: flat; color: #ffffff');
    screen.addEventListener('loaded', () => {
      const material = screen.getObject3D('mesh').material;
      material.map = this.texture;
      material.needsUpdate = true;
    });
    screen.addEventListener('click', () => this.rewind());
    this.el.appendChild(screen);

    // Camada por cima do vídeo: "AGUARDANDO" e o ✓.
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.width = OVERLAY.width;
    this.overlayCanvas.height = OVERLAY.height;
    this.overlayTexture = new THREE.CanvasTexture(this.overlayCanvas);
    if ('colorSpace' in this.overlayTexture) this.overlayTexture.colorSpace = THREE.SRGBColorSpace;
    const overlay = document.createElement('a-plane');
    overlay.setAttribute('width', width);
    overlay.setAttribute('height', height);
    overlay.setAttribute('position', '0 0 0.01');
    overlay.setAttribute('material', 'shader: flat; transparent: true; color: #ffffff');
    overlay.addEventListener('loaded', () => {
      const material = overlay.getObject3D('mesh').material;
      material.map = this.overlayTexture;
      material.depthWrite = false;
      material.needsUpdate = true;
    });
    this.el.appendChild(overlay);

    const frame = document.createElement('a-box');
    frame.setAttribute('width', width + 0.1);
    frame.setAttribute('height', height + 0.1);
    frame.setAttribute('depth', 0.03);
    frame.setAttribute('position', '0 0 -0.015');
    frame.setAttribute('material', 'color: #0d0b06; roughness: 0.8');
    this.el.appendChild(frame);

    const label = document.createElement('a-entity');
    label.setAttribute('canvas-text', {
      value: 'FITA DE TREINAMENTO // CLIQUE PARA REBOBINAR', color: '#39ff88', width: 1.6, align: 'center', overlay: false,
    });
    label.setAttribute('position', `0 ${-height / 2 - 0.12} 0.01`);
    this.el.appendChild(label);

    // Navegadores só tocam som depois de um gesto: sem ele, a fita segue muda
    // e ganha som no próximo clique/toque/tecla.
    this.unlock = () => {
      if (this.playing && this.state === 'playing') this.video.play().catch(() => {});
      if (this.state === 'waiting' && this.near) this.bed.play().catch(() => {});
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => window.addEventListener(type, this.unlock, { passive: true }));
    this.el.sceneEl.addEventListener('enter-vr', this.unlock);
  },

  remove() {
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => window.removeEventListener(type, this.unlock));
    this.el.sceneEl.removeEventListener('enter-vr', this.unlock);
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.bed.pause();
    this.texture.dispose();
    this.overlayTexture.dispose();
  },

  rewind() {
    this.video.currentTime = 0;
    this.state = 'playing';
    this.chapter = null;
    this.unlock();
  },

  // Trecho com comando em que a fita está agora (ou null).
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
        if (step < 1) m.walked += step;
      }
      this.rigLast = { x: rig.position.x, z: rig.position.z };
    }
    if (!tapeHeadPose()) return;
    const yaw = Math.atan2(tapeForward.x, tapeForward.z);
    if (m.yawLast !== null) {
      let delta = yaw - m.yawLast;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      m.yaw += delta;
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

  tick(time) {
    if (time - this.lastTick < TAPE_TICK_MS) return;
    this.lastTick = time;
    const follow = this.data.follow;
    if (follow) {
      // O telão de slides fica escondido; a fita ocupa o lugar dele.
      this.el.object3D.position.copy(follow.object3D.position);
      this.el.object3D.rotation.copy(follow.object3D.rotation);
      follow.object3D.visible = false;
    }
    if (!this.data.player || !this.el.object3D.visible) {
      this.near = false;
      this.setPlaying(false);
      this.bed.pause();
      return;
    }
    this.el.object3D.getWorldPosition(this.world);
    this.data.player.object3D.getWorldPosition(this.headWorld);
    const distance = Math.hypot(this.world.x - this.headWorld.x, this.world.z - this.headWorld.z);
    this.near = distance < this.data.radius;
    const span = Math.max(0.1, this.data.radius - this.data.fullRadius);
    const volume = Math.max(0, Math.min(1, 1 - (distance - this.data.fullRadius) / span));
    this.video.volume = volume;
    this.bed.volume = volume * 0.35;

    const now = this.video.currentTime;
    const chapter = this.state === 'waiting' ? this.chapter : this.chapterAt(now);
    if (chapter !== this.chapter) {
      this.chapter = chapter;
      if (chapter) this.startMeasure();
    }
    if (chapter && !this.passed.has(chapter.check)) {
      this.updateMeasure();
      if (TAPE_CHECKS[chapter.check]?.(this.measure)) this.pass(chapter);
    }
    if (this.state === 'playing' && chapter && !this.passed.has(chapter.check) && now >= chapter.end - PAUSE_EARLY_S) {
      // Fim do trecho sem o comando: a fita para e espera.
      this.state = 'waiting';
      this.video.pause();
      this.el.sceneEl.emit('interaction-hint', { text: `FITA DE TREINAMENTO — ${waitText(chapter)}`, tutorial: true });
    }
    if (this.state === 'waiting' && this.passed.has(chapter?.check) && performance.now() > this.checkUntil - CHECK_SHOW_MS / 2) {
      this.state = 'playing';
    }
    if (this.state === 'waiting' && this.near) this.bed.play().catch(() => {});
    else this.bed.pause();
    this.setPlaying(this.near && this.state === 'playing');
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
    this.playing = on;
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

// Coloca a fita do papel ao lado do telão de slides (mesmo pai, que some quando
// o mapa troca) e esconde o telão. Pode ser chamada várias vezes.
window.mountTrainingTape = function mountTrainingTape(role) {
  const slides = document.querySelector('[quantum-slides]');
  if (!slides?.parentNode || !TRAINING_TAPES[role]) return null;
  const existing = slides.parentNode.querySelector(':scope > [training-tape]');
  if (existing) return existing;
  if (!slides.id) slides.id = 'quantum-slides-wall';
  const tape = document.createElement('a-entity');
  tape.setAttribute('training-tape', { role, follow: `#${slides.id}` });
  slides.parentNode.appendChild(tape);
  return tape;
};
