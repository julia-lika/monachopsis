// Ponto de save: o LUGAR SEGURO. Um canteiro octogonal de grama com um poste
// de lâmpada, a placa SAFE PLACE e um banco com riscos de quem já descansou ali
// (models/safe-place-post.glb). Um por andar no solo (1 a 10) e um em cada fase
// do vertical slice, no centro de um bloco livre do labirinto (quantum-map.js,
// addSavePoint; o lugar é escolhido em js/safe-place.js). O modelo é reduzido
// para caber no bloco (span células) e embaixo do teto.
//
// Desktop: entre no canteiro e aperte E. VR: encoste a mão no poste (ou entre
// no canteiro e faça a pinça / aperte o gatilho). Abre a caixa de descanso
// (save-hud.js) pelo evento 'save-point-open'; quem decide se pode gravar é o
// phase-zero.js. Ao descansar, a lâmpada acende mais forte por um instante.
// As entidades não entram no canteiro (window.quantumSafePlace, publicado por
// quantum-map.js e lido por quantum-ghost.js e water-monster.js).
(() => {
  // Medidas do modelo no tamanho original (as mesmas de js/safe-place.js).
  const MODEL_WIDTH = 4.82;
  const MODEL_HEIGHT = 4;
  const POST = new THREE.Vector3(-1.25, 1.3, 0);
  const FILL = 0.97;
  const CEILING_GAP = 0.2;
  // Além da borda do canteiro, quanto ainda conta como "perto" (metros).
  const NEAR_MARGIN = 0.45;
  // No VR: a mão a menos disto do poste abre a caixa; precisa se afastar
  // TOUCH_RELEASE para abrir de novo.
  const TOUCH_RADIUS = 0.3;
  const TOUCH_RELEASE = 0.5;
  // Depois de fechar a caixa, espera um pouco antes de deixar abrir de novo.
  const REOPEN_MS = 1200;
  // Brilho da lâmpada (vidro sujo, emissivo): zumbido normal e o clarão ao descansar.
  const LAMP_GLOW = 1.4;
  const LAMP_FLASH = 4;

  AFRAME.registerComponent('save-point', {
    schema: {
      player: { type: 'selector', default: '#player-head' },
      span: { type: 'number', default: 3 },
      cellSize: { type: 'number', default: 1.05 },
      wallHeight: { type: 'number', default: 2.8 },
    },

    init() {
      this.near = false;
      this.lastCheck = 0;
      this.closedAt = 0;
      this.flashUntil = 0;
      this.glass = [];
      this.touchArmed = { left: true, right: true };
      this.post = new THREE.Vector3();
      this.headWorld = new THREE.Vector3();
      this.selfWorld = new THREE.Vector3();
      this.scale = Math.max(0.05, Math.min(1,
        (this.data.span * this.data.cellSize * FILL) / MODEL_WIDTH,
        (this.data.wallHeight - CEILING_GAP) / MODEL_HEIGHT));
      this.radius = (MODEL_WIDTH / 2) * this.scale;

      const model = document.createElement('a-entity');
      model.setAttribute('gltf-model', '#safe-place-model');
      model.setAttribute('scale', `${this.scale} ${this.scale} ${this.scale}`);
      model.addEventListener('model-loaded', () => this.prepareModel(model));
      this.el.appendChild(model);

      this.onKey = (event) => {
        if (event.repeat || event.code !== 'KeyE') return;
        if (this.near && !this.tracker()?.inVr) this.open();
      };
      this.onPinch = () => {
        if (this.near && this.tracker()?.inVr) this.open();
      };
      this.onClosed = () => { this.closedAt = performance.now(); };
      this.onSaved = ({ detail }) => {
        if (!detail?.failed) this.flashUntil = performance.now() + 900;
      };
      // Voltou para o lugar seguro (checkpoint do slice): o aviso de chegada manda.
      this.onTeleport = () => { this.quietUntil = performance.now() + 5000; };
      this.quietUntil = 0;
      window.addEventListener('keydown', this.onKey);
      this.rig = document.getElementById('player');
      this.rig?.addEventListener('hand-pinchstart', this.onPinch);
      this.el.sceneEl.addEventListener('save-hud-closed', this.onClosed);
      this.el.sceneEl.addEventListener('save-hud-saved', this.onSaved);
      this.el.sceneEl.addEventListener('player-teleport', this.onTeleport);
    },

    remove() {
      window.removeEventListener('keydown', this.onKey);
      this.rig?.removeEventListener('hand-pinchstart', this.onPinch);
      this.el.sceneEl.removeEventListener('save-hud-closed', this.onClosed);
      this.el.sceneEl.removeEventListener('save-hud-saved', this.onSaved);
      this.el.sceneEl.removeEventListener('player-teleport', this.onTeleport);
    },

    tracker() {
      return this.rig?.components['xr-hands'];
    },

    // A lâmpada acende sozinha (sem luz de verdade, que pesaria no Quest) e o
    // resto do canteiro ganha um pouco de brilho para não sumir no escuro.
    prepareModel(model) {
      model.object3D.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => {
          if (!material.emissive) return;
          if (material.name === 'M_DirtyGlass') {
            material.emissive.set('#ffd79a');
            material.emissiveIntensity = LAMP_GLOW;
            this.glass.push(material);
          } else if (material.name !== 'M_Sign') {
            material.emissive.set('#2a2418');
            material.emissiveIntensity = 0.5;
          }
        });
      });
    },

    open() {
      if (window.quantumSaveHud?.open) return;
      if (performance.now() - this.closedAt < REOPEN_MS) return;
      if (!window.quantumPlayer?.active || !window.quantumPlayer.savePoints) return;
      this.el.sceneEl.emit('save-point-open', { floor: window.quantumPlayer.floor });
    },

    tick(time) {
      // Zumbido da lâmpada: quase sempre firme, às vezes uma piscada curta.
      if (this.glass.length) {
        const flicker = (time % 5300) < 90 ? 0.35 : 1;
        const glow = time < this.flashUntil ? LAMP_FLASH : LAMP_GLOW * flicker;
        this.glass.forEach((material) => { material.emissiveIntensity = glow; });
      }
      if (time - this.lastCheck < 100) return;
      this.lastCheck = time;

      const head = this.data.player?.object3D;
      if (!head) return;
      head.getWorldPosition(this.headWorld);
      this.el.object3D.getWorldPosition(this.selfWorld);
      const distance = Math.hypot(this.headWorld.x - this.selfWorld.x, this.headWorld.z - this.selfWorld.z);
      const usable = Boolean(window.quantumPlayer?.active && window.quantumPlayer.savePoints) && !window.quantumSaveHud?.open;
      const near = usable && distance < this.radius + NEAR_MARGIN;
      const tracker = this.tracker();

      if (near && !this.near && performance.now() > this.quietUntil) {
        this.el.sceneEl.emit('interaction-hint', {
          text: tracker?.inVr
            ? 'LUGAR SEGURO — Aqui nenhuma entidade entra. Encoste a mão no poste (ou faça a pinça) para descansar e deixar sua marca no banco.'
            : 'LUGAR SEGURO — Aqui nenhuma entidade entra. Aperte E para descansar e deixar sua marca no banco.',
        });
      }
      this.near = near;
      if (!near || !tracker?.inVr) return;

      // VR: mão encostada no poste (vertical: conta a distância no chão).
      this.post.copy(POST).multiplyScalar(this.scale);
      this.el.object3D.localToWorld(this.post);
      ['left', 'right'].forEach((side) => {
        const hand = tracker.hands[side];
        if (!hand?.tracked) return;
        const reach = Math.hypot(hand.world.x - this.post.x, hand.world.z - this.post.z);
        const inHeight = hand.world.y > 0.4 && hand.world.y < 2.2;
        if (reach > TOUCH_RELEASE) this.touchArmed[side] = true;
        if (inHeight && reach < TOUCH_RADIUS && this.touchArmed[side]) {
          this.touchArmed[side] = false;
          this.open();
        }
      });
    },
  });
})();
