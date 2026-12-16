// Nado nas Poolrooms: quase todo o andar é água funda (planFlood em
// map-themes.js). Na água o jogador boia com a cabeça logo acima da superfície
// enquanto continuar dando braçadas:
// - VR: mexer os braços (a velocidade das mãos em relação à cabeça).
// - Desktop: apertar ESPAÇO sem parar (cada toque é uma braçada).
// Sem braçadas ele afunda devagar; debaixo d'água o ar acaba e, depois de
// `drownSeconds`, ele se afoga (phase-zero ouve 'player-drowned' e tira a
// sanidade). Numa ilha seca ele volta a ficar de pé.
// No desktop, nadando, aparecem as mesmas mãos do VR na frente da câmera
// (cada ESPAÇO é uma braçada de peito) e a cabeça balança na água.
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
    // Onde estão os modelos de mão (os mesmos do hand-tracking-controls do A-Frame).
    handModelBase: { type: 'string', default: 'https://cdn.aframe.io/controllers/oculus-hands/v4/' },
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
    this.arms?.hands.forEach(({ el }) => el.parentNode?.removeChild(el));
  },

  // Mãos do desktop: os mesmos modelos de mão que o A-Frame mostra no VR
  // (hand-tracking-controls), na mesma cor, presos à câmera.
  createArms() {
    if (!this.headEl) return null;
    const group = new THREE.Group();
    group.visible = false;
    this.headEl.object3D.add(group);
    // Um pouco de brilho próprio: perto da água escura as mãos não viram silhueta.
    const material = new THREE.MeshStandardMaterial({ color: '#d8bc75', emissive: '#3a2e14', roughness: 0.7, metalness: 0 });
    // Base: dedos para a frente (-Z), palma para baixo (o modelo tem os dedos em -Y).
    const bases = { left: [0, 0, -1, -1, 0, 0, 0, 1, 0], right: [0, 0, 1, 1, 0, 0, 0, 1, 0] };
    const hands = ['left', 'right'].map((name) => {
      const el = document.createElement('a-entity');
      el.setAttribute('gltf-model', `${this.data.handModelBase}${name}.glb`);
      el.addEventListener('model-loaded', () => {
        el.object3D.traverse((object) => {
          if (!object.isMesh) return;
          object.material = material;
          object.frustumCulled = false;
        });
        group.add(el.object3D);
      });
      this.el.sceneEl.appendChild(el);
      const m = bases[name];
      const base = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(
        m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1
      ));
      return { el, side: name === 'left' ? -1 : 1, base };
    });
    return { group, hands, twist: new THREE.Quaternion(), euler: new THREE.Euler() };
  },

  // Braçada de peito: as mãos esticam juntas para a frente, abrem para os lados
  // virando as palmas para fora e voltam ao peito. Sem braçada recente, ficam
  // remando devagar em círculos, palmas para baixo.
  poseArms(time, visible) {
    const arms = this.arms;
    if (!arms) return;
    arms.group.visible = visible;
    if (!visible) return;
    const since = (time - this.strokeAt) / 1000;
    // [tempo, x, y, z, giro da palma para fora, dedos para dentro]
    const keys = [
      [0, 0.12, -0.24, -0.34, 0, 0.25],
      [0.3, 0.05, -0.18, -0.6, 0.15, 0.1],
      [0.65, 0.4, -0.24, -0.42, 1.1, -0.4],
      [1, 0.12, -0.24, -0.34, 0, 0.25],
    ];
    let pose;
    if (since < 1) {
      const k = keys.findIndex((key) => key[0] > since);
      const from = keys[k - 1];
      const to = keys[k];
      const f = (1 - Math.cos(((since - from[0]) / (to[0] - from[0])) * Math.PI)) / 2;
      pose = from.map((value, i) => value + (to[i] - value) * f);
    } else {
      const a = time / 420;
      pose = [0, 0.16 + Math.cos(a) * 0.04, -0.25 + Math.sin(a) * 0.02, -0.4 + Math.sin(a) * 0.04, 0.15 + Math.sin(a) * 0.15, 0.2];
    }
    const [, x, y, z, roll, yaw] = pose;
    arms.hands.forEach(({ el, side, base }) => {
      el.object3D.position.set(x * side, y, z);
      arms.euler.set(0, -yaw * side, -roll * side, 'YXZ');
      arms.twist.setFromEuler(arms.euler);
      el.object3D.quaternion.copy(arms.twist).multiply(base);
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

  // Algum painel do pulso (wrist-hud = Q-Link, qps-map = mapa) aberto no VR.
  readingWrist() {
    return [...this.el.querySelectorAll('[wrist-hud],[qps-map]')].some((el) => {
      const panel = el.components['wrist-hud'] || el.components['qps-map'];
      return (panel?.opacity ?? 0) > 0.5;
    });
  },

  tick(time, delta) {
    const player = window.quantumPlayer || {};
    const rig = this.el.object3D;
    const dt = Math.min(0.1, (delta || 16) / 1000);
    // Noclip entre andares (noclip-fall.js): a altura do rig é da animação.
    if (this.el.components['noclip-fall']?.running) return;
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
      // Mãos na parede carregando o Salto de Fase (hand-gestures.js) ou lendo um
      // painel do pulso (Q-Link ou QPS): não afunda.
      else if (!(this.el.components['hand-gestures']?.phaseCharge > 0) && !this.readingWrist()) {
        this.sink = Math.min(this.data.maxSink, this.sink + this.data.sinkSpeed * dt);
      }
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
