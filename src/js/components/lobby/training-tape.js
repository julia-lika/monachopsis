// Fita de treinamento (analog horror) no lobby do duo: um telão no lugar do
// telão de slides que passa o tutorial do papel do jogador (operador ou
// explorador), em loop e com som. Toca só com o jogador por perto; o volume cai
// com a distância. Clicar ou apertar na tela volta a fita para o começo.
const TRAINING_TAPES = {
  operator: 'assets/video/tutorial-operador.mp4?v=fita1',
  explorer: 'assets/video/tutorial-explorador.mp4?v=fita1',
};
const TAPE_TICK_MS = 250;

AFRAME.registerComponent('training-tape', {
  schema: {
    role: { type: 'string', default: 'explorer' },
    player: { type: 'selector', default: '#player-head' },
    width: { type: 'number', default: 2.0 },
    // Raio (m) em que a fita toca; o volume é cheio até fullRadius.
    radius: { type: 'number', default: 6 },
    fullRadius: { type: 'number', default: 2.5 },
    // O telão de slides que a fita substitui: ela segue a posição dele.
    follow: { type: 'selector', default: '' },
  },

  init() {
    this.world = new THREE.Vector3();
    this.headWorld = new THREE.Vector3();
    this.lastTick = 0;
    const width = this.data.width;
    const height = width * (9 / 16);

    const video = document.createElement('video');
    video.src = TRAINING_TAPES[this.data.role] || TRAINING_TAPES.explorer;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.crossOrigin = 'anonymous';
    video.preload = 'auto';
    video.volume = 0;
    this.video = video;
    this.texture = new THREE.VideoTexture(video);
    if ('colorSpace' in this.texture) this.texture.colorSpace = THREE.SRGBColorSpace;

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

    // Moldura escura, como a do telão de slides.
    const frame = document.createElement('a-box');
    frame.setAttribute('width', width + 0.1);
    frame.setAttribute('height', height + 0.1);
    frame.setAttribute('depth', 0.03);
    frame.setAttribute('position', '0 0 -0.015');
    frame.setAttribute('material', 'color: #0d0b06; roughness: 0.8');
    this.el.appendChild(frame);

    const label = document.createElement('a-entity');
    label.setAttribute('canvas-text', {
      value: 'FITA DE TREINAMENTO // CLIQUE PARA REBOBINAR', color: '#e8c656', width: 1.6, align: 'center', overlay: false,
    });
    label.setAttribute('position', `0 ${-height / 2 - 0.12} 0.01`);
    this.el.appendChild(label);

    // Navegadores só tocam som depois de um gesto: se o play com som falhar,
    // a fita segue muda e ganha som no próximo clique/toque/tecla.
    this.unlock = () => {
      this.blocked = false;
      if (this.playing) this.video.play().catch(() => {});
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
    this.texture.dispose();
  },

  rewind() {
    this.video.currentTime = 0;
    this.unlock();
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
    if (!this.data.player || !this.el.object3D.visible) return this.setPlaying(false);
    this.el.object3D.getWorldPosition(this.world);
    this.data.player.object3D.getWorldPosition(this.headWorld);
    const distance = Math.hypot(this.world.x - this.headWorld.x, this.world.z - this.headWorld.z);
    const near = distance < this.data.radius;
    const span = Math.max(0.1, this.data.radius - this.data.fullRadius);
    this.video.volume = Math.max(0, Math.min(1, 1 - (distance - this.data.fullRadius) / span));
    this.setPlaying(near);
  },

  setPlaying(on) {
    this.playing = on;
    if (!on) {
      if (!this.video.paused) this.video.pause();
      return;
    }
    if (!this.video.paused) return;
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
