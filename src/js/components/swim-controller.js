// Nado nas Poolrooms: quase todo o andar é água funda (planFlood em
// map-themes.js). Na água o jogador boia com a cabeça logo acima da superfície
// enquanto continuar dando braçadas:
// - VR: mexer os braços (a velocidade das mãos em relação à cabeça).
// - Desktop: apertar ESPAÇO sem parar (cada toque é uma braçada).
// Sem braçadas ele afunda devagar; debaixo d'água o ar acaba e, depois de
// `drownSeconds`, ele se afoga (phase-zero ouve 'player-drowned' e tira a
// sanidade). Numa ilha seca ele volta a ficar de pé.
// No desktop, nadando, aparecem dois braços na frente da câmera (cada ESPAÇO
// é uma braçada de peito) e a cabeça balança na água.
// Publica window.quantumPlayer.swimming, .underwater e .swim (para o HUD).
AFRAME.registerComponent('swim-controller', {
  schema: {
    // Altura da superfície (POOL_WATER_LEVEL do quantum-map).
    waterLevel: { type: 'number', default: 0.15 },
    // Boiando, os olhos ficam esta altura acima da superfície.
    floatEyes: { type: 'number', default: 0.38 },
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
      if (event.repeat) return;
      this.stroke = Math.min(1, this.stroke + this.data.tapStroke);
      this.strokeAt = this.el.sceneEl.time;
    };
    this.strokeAt = -10000;
    this.arms = this.createArms();
    window.addEventListener('keydown', this.onKeyDown);
  },

  remove() {
    window.removeEventListener('keydown', this.onKeyDown);
    this.arms?.group.parent?.remove(this.arms.group);
  },

  // Braços simples (cilindro + mão) presos à câmera, só no desktop.
  createArms() {
    if (!this.headEl) return null;
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ color: '#b8927a', roughness: 0.65, metalness: 0 });
    const sleeve = new THREE.MeshStandardMaterial({ color: '#3a4446', roughness: 0.9, metalness: 0 });
    const arms = [-1, 1].map((side) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.05, 1, 10), sleeve);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 8), material);
      hand.scale.set(1, 0.55, 1.35);
      group.add(arm, hand);
      return { side, arm, hand };
    });
    group.visible = false;
    this.headEl.object3D.add(group);
    return { group, arms, up: new THREE.Vector3(0, 1, 0), dir: new THREE.Vector3(), shoulder: new THREE.Vector3(), tip: new THREE.Vector3() };
  },

  // Braçada de peito: estica para a frente, abre para os lados e volta ao peito.
  // Sem braçada recente, os braços ficam remando devagar em círculos.
  poseArms(time, visible) {
    const arms = this.arms;
    if (!arms) return;
    arms.group.visible = visible;
    if (!visible) return;
    const since = (time - this.strokeAt) / 1000;
    const keys = [[0, 0.1, -0.21, -0.36], [0.3, 0.05, -0.14, -0.68], [0.65, 0.46, -0.21, -0.48], [1, 0.1, -0.21, -0.36]];
    let x;
    let y;
    let z;
    if (since < 1) {
      const k = keys.findIndex((key) => key[0] > since);
      const [t0, x0, y0, z0] = keys[k - 1];
      const [t1, x1, y1, z1] = keys[k];
      const f = (1 - Math.cos(((since - t0) / (t1 - t0)) * Math.PI)) / 2;
      [x, y, z] = [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f];
    } else {
      const a = time / 420;
      [x, y, z] = [0.17 + Math.cos(a) * 0.05, -0.23 + Math.sin(a) * 0.025, -0.42 + Math.sin(a) * 0.05];
    }
    arms.arms.forEach(({ side, arm, hand }) => {
      arms.shoulder.set(0.2 * side, -0.42, 0.02);
      arms.tip.set(x * side, y, z);
      hand.position.copy(arms.tip);
      hand.rotation.set(0, -0.35 * side, 0.5 * side);
      arms.dir.subVectors(arms.tip, arms.shoulder);
      const length = arms.dir.length();
      arm.position.copy(arms.shoulder).addScaledVector(arms.dir, 0.5);
      arm.scale.set(1, length, 1);
      arm.quaternion.setFromUnitVectors(arms.up, arms.dir.normalize());
    });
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
    if (!world || !physics || !head || window.quantumPlayer?.mapTheme !== 'poolrooms' || window.quantumLimbo?.active) return false;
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
    // Boiando, a cabeça balança na água e cada braçada dá um impulso para cima.
    const since = (time - this.strokeAt) / 1000;
    const bob = deep ? Math.sin(time / 520) * 0.035 + (since < 1 ? Math.sin(Math.min(1, since) * Math.PI) * 0.06 : 0) : 0;
    rig.position.y = this.offset + bob;
    this.poseArms(time, deep && !this.el.components['xr-hands']?.inVr);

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
