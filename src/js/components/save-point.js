// Ponto de save do modo solo: o recorte de papelão do homem das cavernas (do
// filme das Backrooms) com um interfone no peito. Um por andar, do 1 ao 10,
// numa célula sorteada do labirinto (quantum-map.js, addSavePoint), de costas
// para uma parede.
//
// Desktop: chegue perto e aperte E. VR: encoste a mão no interfone (ou chegue
// perto e faça a pinça / aperte o gatilho). Abre a caixa de gravação
// (save-hud.js) pelo evento 'save-point-open'; quem decide se pode gravar é o
// phase-zero.js.
(() => {
  const CUTOUT_HEIGHT = 1.8;
  // Perto o bastante para falar no interfone (metros, no chão).
  const NEAR_RADIUS = 1.4;
  // No VR: a mão a menos disto do interfone abre a caixa; precisa se afastar
  // TOUCH_RELEASE para abrir de novo.
  const TOUCH_RADIUS = 0.28;
  const TOUCH_RELEASE = 0.45;
  // Depois de fechar a caixa, espera um pouco antes de deixar abrir de novo.
  const REOPEN_MS = 1200;

  AFRAME.registerComponent('save-point', {
    schema: {
      player: { type: 'selector', default: '#player-head' },
    },

    init() {
      this.near = false;
      this.lastCheck = 0;
      this.closedAt = 0;
      this.touchArmed = { left: true, right: true };
      this.intercom = new THREE.Vector3();
      this.intercomLocal = new THREE.Vector3(0, CUTOUT_HEIGHT * 0.7, 0.03);
      this.headWorld = new THREE.Vector3();
      this.selfWorld = new THREE.Vector3();

      const model = document.createElement('a-entity');
      model.setAttribute('gltf-model', '#caveman-cutout-model');
      model.addEventListener('model-loaded', () => this.fitModel(model));
      this.model = model;
      this.el.appendChild(model);

      // Luz de gravação no interfone (pisca): o sinal de que dá para gravar aqui.
      this.led = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false, fog: false }),
      );
      this.led.position.copy(this.intercomLocal).add({ x: 0.05, y: 0.04, z: 0.02 });
      this.el.object3D.add(this.led);

      this.onKey = (event) => {
        if (event.repeat || event.code !== 'KeyE') return;
        if (this.near && !this.tracker()?.inVr) this.open();
      };
      this.onPinch = () => {
        if (this.near && this.tracker()?.inVr) this.open();
      };
      this.onClosed = () => { this.closedAt = performance.now(); };
      // Voltou para o lado dele (checkpoint do slice): o aviso de chegada manda, não o do interfone.
      this.onTeleport = () => { this.quietUntil = performance.now() + 5000; };
      this.quietUntil = 0;
      window.addEventListener('keydown', this.onKey);
      this.rig = document.getElementById('player');
      this.rig?.addEventListener('hand-pinchstart', this.onPinch);
      this.el.sceneEl.addEventListener('save-hud-closed', this.onClosed);
      this.el.sceneEl.addEventListener('player-teleport', this.onTeleport);
    },

    remove() {
      window.removeEventListener('keydown', this.onKey);
      this.rig?.removeEventListener('hand-pinchstart', this.onPinch);
      this.el.sceneEl.removeEventListener('save-hud-closed', this.onClosed);
      this.el.sceneEl.removeEventListener('player-teleport', this.onTeleport);
      this.led.geometry.dispose();
      this.led.material.dispose();
    },

    tracker() {
      return this.rig?.components['xr-hands'];
    },

    // O modelo do Sketchfab tem ~74 unidades de altura e o pé fora do centro:
    // escala para 1,8 m, apoia no chão e centraliza no eixo da célula.
    fitModel(model) {
      const object = model.object3D;
      object.scale.setScalar(1);
      object.position.set(0, 0, 0);
      this.el.object3D.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(object);
      if (box.isEmpty()) return;
      const height = box.max.y - box.min.y;
      const scale = height > 0 ? CUTOUT_HEIGHT / height : 1;
      object.scale.setScalar(scale);
      this.el.object3D.updateMatrixWorld(true);
      const fitted = new THREE.Box3().setFromObject(object);
      const center = this.el.object3D.worldToLocal(fitted.getCenter(new THREE.Vector3()));
      const base = this.el.object3D.worldToLocal(fitted.min.clone());
      object.position.x -= center.x;
      object.position.y -= base.y;
      this.el.object3D.updateMatrixWorld(true);

      // Papelão aceso de leve (como a Água de Amêndoa) e o interfone achado pelo material.
      object.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => {
          if (material.emissive) {
            material.emissive.set('#3d2c18');
            material.emissiveIntensity = 0.55;
          }
          if (material.name === 'intercomplastic') {
            const intercomBox = new THREE.Box3().setFromObject(child);
            if (!intercomBox.isEmpty()) {
              this.intercomLocal.copy(this.el.object3D.worldToLocal(intercomBox.getCenter(new THREE.Vector3())));
              const front = this.el.object3D.worldToLocal(intercomBox.max.clone()).z;
              this.led.position.set(this.intercomLocal.x + 0.045, this.intercomLocal.y + 0.035, Math.max(front, this.intercomLocal.z) + 0.01);
            }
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
      // Pisca 1 s aceso, 0,4 s apagado.
      this.led.visible = (time % 1400) < 1000;
      if (time - this.lastCheck < 100) return;
      this.lastCheck = time;

      const head = this.data.player?.object3D;
      if (!head) return;
      head.getWorldPosition(this.headWorld);
      this.el.object3D.getWorldPosition(this.selfWorld);
      const distance = Math.hypot(this.headWorld.x - this.selfWorld.x, this.headWorld.z - this.selfWorld.z);
      const usable = Boolean(window.quantumPlayer?.active && window.quantumPlayer.savePoints) && !window.quantumSaveHud?.open;
      const near = usable && distance < NEAR_RADIUS;
      const tracker = this.tracker();

      if (near && !this.near && performance.now() > this.quietUntil) {
        this.el.sceneEl.emit('interaction-hint', {
          text: tracker?.inVr
            ? 'INTERFONE — Encoste a mão no peito do homem das cavernas (ou faça a pinça) para gravar a fita.'
            : 'INTERFONE — Aperte E para falar com o homem das cavernas e gravar a fita.',
        });
      }
      this.near = near;
      if (!near || !tracker?.inVr) return;

      // VR: mão encostada no interfone.
      this.intercom.copy(this.intercomLocal);
      this.el.object3D.localToWorld(this.intercom);
      ['left', 'right'].forEach((side) => {
        const hand = tracker.hands[side];
        if (!hand?.tracked) return;
        const reach = hand.world.distanceTo(this.intercom);
        if (reach > TOUCH_RELEASE) this.touchArmed[side] = true;
        if (reach < TOUCH_RADIUS && this.touchArmed[side]) {
          this.touchArmed[side] = false;
          this.open();
        }
      });
    },
  });
})();
