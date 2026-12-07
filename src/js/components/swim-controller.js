// Nado nas Poolrooms: quase todo o andar é água funda (planFlood em
// map-themes.js). Na água o jogador boia com a cabeça logo acima da superfície
// enquanto continuar dando braçadas:
// - VR: mexer os braços (a velocidade das mãos em relação à cabeça).
// - Desktop: apertar ESPAÇO sem parar (cada toque é uma braçada).
// Sem braçadas ele afunda devagar; debaixo d'água o ar acaba e, depois de
// `drownSeconds`, ele se afoga (phase-zero ouve 'player-drowned' e tira a
// sanidade). Numa ilha seca ele volta a ficar de pé.
// Publica window.quantumPlayer.swimming, .underwater e .swim (para o HUD).
AFRAME.registerComponent('swim-controller', {
  schema: {
    // Altura da superfície (POOL_WATER_LEVEL do quantum-map).
    waterLevel: { type: 'number', default: 0.15 },
    // Boiando, os olhos ficam esta altura acima da superfície.
    floatEyes: { type: 'number', default: 0.14 },
    sinkSpeed: { type: 'number', default: 0.22 },
    riseSpeed: { type: 'number', default: 0.9 },
    maxSink: { type: 'number', default: 1.6 },
    // Quanto do impulso some por segundo (um toque de ESPAÇO dá 0,4).
    strokeDecay: { type: 'number', default: 0.45 },
    tapStroke: { type: 'number', default: 0.4 },
    // Braços (m/s acima da zona morta) viram impulso por segundo.
    armDeadzone: { type: 'number', default: 0.7 },
    armGain: { type: 'number', default: 1.1 },
    drownSeconds: { type: 'number', default: 6 },
  },

  init() {
    this.stroke = 0;
    this.sink = 0;
    this.offset = 0;
    this.air = 1;
    this.swimming = false;
    this.underwater = false;
    this.warned = false;
    this.eyes = new THREE.Vector3();
    this.headEl = this.el.querySelector('[camera]');
    this.onKeyDown = (event) => {
      if (event.code !== 'Space' || !this.swimming) return;
      event.preventDefault();
      if (!event.repeat) this.stroke = Math.min(1, this.stroke + this.data.tapStroke);
    };
    window.addEventListener('keydown', this.onKeyDown);
  },

  remove() {
    window.removeEventListener('keydown', this.onKeyDown);
  },

  // Velocidade média das mãos rastreadas em relação à cabeça (m/s).
  armSpeed() {
    const tracker = this.el.components['xr-hands'];
    if (!tracker?.inVr) return 0;
    const { hands, head } = tracker;
    const tracked = ['left', 'right'].filter((side) => hands[side].tracked);
    if (!tracked.length) return 0;
    return tracked.reduce((total, side) => total + hands[side].velocity.clone().sub(head.velocity).length(), 0) / tracked.length;
  },

  inDeepWater() {
    const world = window.quantumWorld;
    const physics = window.quantumPhysics;
    const head = this.el.components['xr-hands']?.head?.world;
    if (!world || !physics || !head || window.quantumPlayer?.mapTheme !== 'poolrooms') return false;
    const cell = physics.worldToCell(world, head.x, head.z);
    return physics.isWaterCell(world, cell.x, cell.z);
  },

  hint(text) {
    this.el.sceneEl.emit('interaction-hint', { text });
  },

  tick(time, delta) {
    const player = window.quantumPlayer || {};
    const rig = this.el.object3D;
    const dt = Math.min(0.1, (delta || 16) / 1000);
    const deep = this.inDeepWater();
    // Menu aberto ou transição: congela onde está (não afunda nem se afoga).
    if (deep && !player.active) return;

    if (deep && !this.swimming) {
      // Caiu na água: começa com fôlego cheio e um impulso para não afundar de cara.
      this.stroke = 1;
      this.air = 1;
      if (!this.warned) {
        this.warned = true;
        this.hint('ÁGUA FUNDA — Não pare de mexer os braços (no PC, aperte ESPAÇO sem parar) ou você afunda e se afoga.');
      }
    }
    this.swimming = deep;

    let target = 0;
    if (deep) {
      const arms = this.armSpeed();
      if (arms > this.data.armDeadzone) this.stroke = Math.min(1, this.stroke + (arms - this.data.armDeadzone) * this.data.armGain * dt);
      this.stroke = Math.max(0, this.stroke - this.data.strokeDecay * dt);
      if (this.stroke > 0.05) this.sink = Math.max(0, this.sink - this.data.riseSpeed * Math.min(1, this.stroke * 3) * dt);
      else this.sink = Math.min(this.data.maxSink, this.sink + this.data.sinkSpeed * dt);
      // Altura dos olhos sem o deslocamento do rig (em pé, sentado ou no VR).
      const eyeHeight = this.headEl ? this.headEl.object3D.position.y : 1.6;
      target = this.data.waterLevel + this.data.floatEyes - this.sink - eyeHeight;
    } else {
      this.stroke = 0;
      this.sink = 0;
    }
    // Entrar na água afunda suave; sair numa ilha sobe rápido.
    this.offset += (target - this.offset) * Math.min(1, dt * (deep ? 2.5 : 6));
    rig.position.y = this.offset;

    if (this.headEl) this.headEl.object3D.getWorldPosition(this.eyes);
    const underwater = deep && this.eyes.y < this.data.waterLevel;
    if (underwater) {
      this.air = Math.max(0, this.air - dt / this.data.drownSeconds);
      if (this.air === 0) {
        this.air = 1;
        this.sink = 0;
        this.el.sceneEl.emit('player-drowned');
      }
    } else {
      this.air = Math.min(1, this.air + dt / 2);
    }
    if (underwater !== this.underwater) {
      this.underwater = underwater;
      player.underwater = underwater;
      this.el.sceneEl.emit('underwater-changed', { underwater });
      if (underwater) this.hint('SEM AR — Mexa os braços (ESPAÇO no PC) para voltar à superfície!');
    }
    player.swimming = deep;
    player.swim = deep ? { stroke: this.stroke, sink: this.sink, air: this.air } : null;
  },
});
