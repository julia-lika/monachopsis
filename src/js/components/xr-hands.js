// Rastreia cabeça e mãos (hand tracking ou controles) no espaço local do rig.
// Em VR as poses vêm direto do XRFrame; no desktop a câmera faz o papel da cabeça.
const HAND_SIDES = ['left', 'right'];
const PALM_JOINT = 'middle-finger-metacarpal';
const SNAP_TURN_DEGREES = 30;
// Marcador (esfera) das mãos. Some quando a pose não é confiável:
// - emulatedPosition: o headset perdeu o controle/mão e "chuta" a posição
//   (fica parada no ar ou grudada na frente da cabeça);
// - pose idêntica por FROZEN_SECONDS: tracking congelado (rastreio real sempre treme);
// - mão colada no rosto (gesto do visor): a esfera taparia a visão.
const FROZEN_SECONDS = 0.35;
const MARKER_FACE_HIDE = 0.2;
const MARKER_SMOOTH = 40;
const MARKER_SNAP = 0.15;

// Gesto de olhar o pulso (Q-LINK no esquerdo, mapa do QPS no direito). Precisa
// ser deliberado: pulso perto do rosto, girado para os olhos, mão parada e longe
// dos itens, segurado por um instante. Estender a mão para pegar algo não abre.
// Os limites "keep" são mais folgados, para o painel não piscar depois de aberto.
// Meio-termo: mais fácil que a primeira versão (que quase nunca abria no
// Quest), mas a mão precisa ficar ABAIXO dos olhos e longe da testa, para não
// abrir quando se levanta a mão para a cabeça (gesto do visor).
const WRIST_BROW = new THREE.Vector3(0, 0.09, -0.06);
const WRIST_LOOK = {
  // Ângulo entre a direção da cabeça e a mão. No headset a gente olha o pulso
  // mais com os olhos do que virando a cabeça: com um limite apertado (22°) o
  // gesto só passava com a mão erguida na altura da testa (a pose do visor).
  showAngle: THREE.MathUtils.degToRad(55),
  keepAngle: THREE.MathUtils.degToRad(65),
  showDistance: 0.55,
  keepDistance: 0.68,
  // Distância horizontal cabeça-mão: braço esticado passa disso.
  showReach: 0.45,
  keepReach: 0.55,
  // Altura da mão em relação aos olhos: do peito até um pouco abaixo dos olhos.
  minHeight: -0.65,
  maxHeight: -0.04,
  // |cos| entre a normal da palma e a direção mão→olhos: pulso girado para o rosto.
  showFacing: 0.45,
  keepFacing: 0.3,
  showSpeed: 0.6,
  keepSpeed: 1.1,
  // Mão rápida = estendendo o braço: bloqueia o gesto por um tempo.
  reachSpeed: 1.3,
  reachBlockSeconds: 0.5,
  itemClearance: 0.3,
  holdSeconds: 0.25,
  // Mão na testa ou na cabeça (gesto do visor) não abre o pulso.
  browClearance: 0.22,
};

function createHandState() {
  return {
    tracked: false,
    wasTracked: false,
    isHand: false,
    pinching: false,
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    // Eixo perpendicular à palma: Y nas juntas do hand tracking, X no grip dos controles.
    palmAxis: new THREE.Vector3(0, 1, 0),
    look: { hold: 0, shown: false, block: 0, speed: 0 },
    // Raio de apontar (targetRaySpace): controles e mãos. Usado pelo menu no VR.
    rayValid: false,
    rayOrigin: new THREE.Vector3(),
    rayDirection: new THREE.Vector3(0, 0, -1),
    previous: new THREE.Vector3(),
    world: new THREE.Vector3(),
    // Última pose crua do XR e há quanto tempo ela não muda (tracking congelado).
    raw: new THREE.Vector3(Infinity, Infinity, Infinity),
    frozenFor: 0,
    marker: new THREE.Vector3(),
    markerShown: false,
    // Ponto da pinça (entre a ponta do polegar e a do indicador; no controle,
    // a ponta do raio). Usado para pegar coisas pequenas, como o anjo do limbo.
    pinchLocal: new THREE.Vector3(),
    pinchWorld: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    thumbstick: { x: 0, y: 0 },
  };
}

AFRAME.registerComponent('xr-hands', {
  schema: {
    camera: { type: 'selector' },
    anchor: { type: 'selector' },
  },

  init() {
    this.head = {
      position: new THREE.Vector3(),
      previous: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      world: new THREE.Vector3(),
      forward: new THREE.Vector3(0, 0, -1),
    };
    this.hands = { left: createHandState(), right: createHandState() };
    this.inVr = false;
    this.snapReady = true;
    this.markers = {};
    this.lookToHead = new THREE.Vector3();
    this.lookNormal = new THREE.Vector3();
    this.lookItem = new THREE.Vector3();
    this.lookQuat = new THREE.Quaternion();

    // Esferas em three.js puro (antes eram <a-sphere>): mudar a cor não passa
    // pelo sistema de materiais do A-Frame a cada quadro.
    this.markerGeometry = new THREE.SphereGeometry(0.028, 16, 12);
    HAND_SIDES.forEach((side) => {
      const marker = new THREE.Mesh(this.markerGeometry, new THREE.MeshStandardMaterial({
        color: '#ffe69b', emissive: '#ffe69b', emissiveIntensity: 0.6, opacity: 0.85, transparent: true,
      }));
      marker.name = `hand-marker-${side}`;
      marker.visible = false;
      this.el.object3D.add(marker);
      this.markers[side] = marker;
    });
    this.itemCache = { time: -1, list: [] };

    this.onSessionInput = (event) => {
      const side = event.inputSource?.handedness;
      if (!this.hands[side]) return;

      const pressed = event.type === 'selectstart' || event.type === 'squeezestart';
      this.hands[side].pinching = pressed;
      this.el.emit(pressed ? 'hand-pinchstart' : 'hand-pinchend', { hand: side });
    };

    this.onEnterVr = () => {
      const session = this.el.sceneEl.renderer.xr.getSession();
      if (!session) return;

      this.inVr = true;
      this.session = session;
      ['selectstart', 'selectend', 'squeezestart', 'squeezeend'].forEach((type) => {
        session.addEventListener(type, this.onSessionInput);
      });
    };

    this.onExitVr = () => {
      this.inVr = false;
      HAND_SIDES.forEach((side) => {
        this.hands[side].tracked = false;
        this.hands[side].pinching = false;
        this.hands[side].markerShown = false;
        this.markers[side].visible = false;
      });
      this.session = null;
    };

    this.el.sceneEl.addEventListener('enter-vr', this.onEnterVr);
    this.el.sceneEl.addEventListener('exit-vr', this.onExitVr);
  },

  remove() {
    this.el.sceneEl.removeEventListener('enter-vr', this.onEnterVr);
    this.el.sceneEl.removeEventListener('exit-vr', this.onExitVr);
    HAND_SIDES.forEach((side) => {
      this.el.object3D.remove(this.markers[side]);
      this.markers[side].material.dispose();
    });
    this.markerGeometry.dispose();
  },

  setMarkerColor(side, color) {
    const material = this.markers[side]?.material;
    if (!material) return;
    material.color.set(color);
    material.emissive.set(color);
  },

  // Itens que dá para pegar ([data-item]). A busca no DOM era feita várias
  // vezes por quadro (cada mão, pulso e gesto); agora uma vez por quadro.
  items() {
    const time = this.el.sceneEl.time;
    if (this.itemCache.time !== time) {
      this.itemCache.time = time;
      this.itemCache.list = this.el.sceneEl.querySelectorAll('[data-item]');
    }
    return this.itemCache.list;
  },

  tick(time, delta) {
    const dt = Math.min(0.1, Math.max(0.001, delta / 1000));
    const frame = this.el.sceneEl.frame;
    const referenceSpace = this.inVr ? this.el.sceneEl.renderer.xr.getReferenceSpace() : null;

    this.head.previous.copy(this.head.position);
    const viewerPose = frame && referenceSpace ? frame.getViewerPose(referenceSpace) : null;

    if (viewerPose) {
      const { position, orientation } = viewerPose.transform;
      this.head.position.set(position.x, position.y, position.z);
      this.head.quaternion.set(orientation.x, orientation.y, orientation.z, orientation.w);
    } else if (this.data.camera) {
      this.head.position.copy(this.data.camera.object3D.position);
      this.head.quaternion.copy(this.data.camera.object3D.quaternion);
    }

    this.head.velocity.subVectors(this.head.position, this.head.previous).divideScalar(dt);
    this.el.object3D.updateMatrixWorld();
    this.head.world.copy(this.head.position).applyMatrix4(this.el.object3D.matrixWorld);
    this.head.forward.set(0, 0, -1).applyQuaternion(this.head.quaternion)
      .applyQuaternion(this.el.object3D.quaternion);

    if (this.data.anchor) {
      this.data.anchor.object3D.position.copy(this.head.world);
    }

    HAND_SIDES.forEach((side) => {
      this.hands[side].wasTracked = this.hands[side].tracked;
      this.hands[side].tracked = false;
      this.hands[side].rayValid = false;
    });

    if (frame && referenceSpace && this.session) {
      // Mão e controle do mesmo lado (Quest com mãos e controles ao mesmo
      // tempo): a mão vale. Antes, quando a mão sumia por um quadro, a esfera
      // pulava para o controle largado na mesa e voltava, travando.
      const sources = [...this.session.inputSources].sort((a, b) => Number(Boolean(b.hand)) - Number(Boolean(a.hand)));
      const handSides = new Set(sources.filter((source) => source.hand).map((source) => source.handedness));
      for (const source of sources) {
        if (!source.hand && handSides.has(source.handedness)) continue;
        this.readInputSource(source, frame, referenceSpace, dt);
      }
    }

    HAND_SIDES.forEach((side) => {
      const hand = this.hands[side];
      if (!hand.tracked) {
        hand.velocity.set(0, 0, 0);
        hand.thumbstick.x = 0;
        hand.thumbstick.y = 0;
      }
      hand.world.copy(hand.position).applyMatrix4(this.el.object3D.matrixWorld);
      hand.pinchWorld.copy(hand.pinchLocal).applyMatrix4(this.el.object3D.matrixWorld);
      this.updateMarker(side, dt);
    });

    this.applySnapTurn();
  },

  updateMarker(side, dt) {
    const hand = this.hands[side];
    const marker = this.markers[side];
    const nearFace = hand.position.distanceTo(this.head.position) < MARKER_FACE_HIDE;
    const show = this.inVr && hand.tracked && !nearFace;
    if (show && (!hand.markerShown || hand.marker.distanceTo(hand.position) > MARKER_SNAP)) {
      hand.marker.copy(hand.position);
    } else if (show) {
      // Suaviza o tremor do hand tracking sem atrasar a mão de verdade.
      hand.marker.lerp(hand.position, 1 - Math.exp(-MARKER_SMOOTH * dt));
    }
    hand.markerShown = show;
    marker.visible = show;
    marker.position.copy(hand.marker);
  },

  readInputSource(source, frame, referenceSpace, dt) {
    const hand = this.hands[source.handedness];
    if (!hand) return;
    // Mão e controle do mesmo lado ao mesmo tempo: vale a mão (ela vem primeiro).
    if (hand.tracked && hand.isHand && !source.hand) return;

    const rayPose = source.targetRaySpace ? frame.getPose(source.targetRaySpace, referenceSpace) : null;
    if (rayPose) {
      const { position: p, orientation: q } = rayPose.transform;
      hand.rayOrigin.set(p.x, p.y, p.z);
      hand.rayDirection.set(0, 0, -1).applyQuaternion(this.lookQuat.set(q.x, q.y, q.z, q.w));
      hand.rayValid = true;
    }

    let pinch = null;
    if (source.hand && frame.getJointPose) {
      const thumb = source.hand.get('thumb-tip');
      const index = source.hand.get('index-finger-tip');
      const a = thumb && frame.getJointPose(thumb, referenceSpace);
      const b = index && frame.getJointPose(index, referenceSpace);
      if (a && b) {
        const pa = a.transform.position;
        const pb = b.transform.position;
        pinch = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2, z: (pa.z + pb.z) / 2 };
      }
    }
    if (!pinch && rayPose) {
      const p = rayPose.transform.position;
      pinch = { x: p.x + hand.rayDirection.x * 0.04, y: p.y + hand.rayDirection.y * 0.04, z: p.z + hand.rayDirection.z * 0.04 };
    }

    let pose = null;
    if (source.hand) {
      const joint = source.hand.get(PALM_JOINT) || source.hand.get('wrist');
      pose = joint && frame.getJointPose ? frame.getJointPose(joint, referenceSpace) : null;
      // Mão perdida: o grip dela fica parado onde a mão sumiu. Não usa.
    } else if (source.gripSpace) {
      pose = frame.getPose(source.gripSpace, referenceSpace);
    }
    // Posição "chutada" pelo headset (controle fora de vista ou sem bateria):
    // fica presa no ar ou na frente do rosto. Conta como não rastreada.
    if (!pose || pose.emulatedPosition) return;

    const { x, y, z } = pose.transform.position;
    // Pose idêntica quadro após quadro: o tracking congelou.
    if (hand.raw.x === x && hand.raw.y === y && hand.raw.z === z) hand.frozenFor += dt;
    else hand.frozenFor = 0;
    hand.raw.set(x, y, z);
    if (hand.frozenFor > FROZEN_SECONDS) return;

    const o = pose.transform.orientation;
    hand.quaternion.set(o.x, o.y, o.z, o.w);
    if (source.hand) hand.palmAxis.set(0, 1, 0);
    else hand.palmAxis.set(1, 0, 0);
    if (!hand.wasTracked) hand.position.set(x, y, z);
    hand.previous.copy(hand.position);
    hand.position.set(x, y, z);
    hand.velocity.subVectors(hand.position, hand.previous).divideScalar(dt);
    // Salto grande num quadro (mão e controle do mesmo lado se alternando, ou
    // o tracking voltando) não é movimento de verdade: não bloqueia o gesto.
    if (!Number.isFinite(hand.velocity.x) || hand.position.distanceTo(hand.previous) > 0.25) hand.velocity.set(0, 0, 0);
    hand.tracked = true;
    hand.isHand = Boolean(source.hand);
    if (pinch) hand.pinchLocal.set(pinch.x, pinch.y, pinch.z);
    else hand.pinchLocal.set(x, y, z);

    const axes = source.gamepad?.axes || [];
    hand.thumbstick.x = axes[2] ?? 0;
    hand.thumbstick.y = axes[3] ?? 0;
  },

  // true enquanto o jogador faz o gesto de olhar o pulso `side`. Chamado uma vez
  // por quadro pelo painel daquele pulso (dt em segundos).
  wristLook(side, dt) {
    const hand = this.hands[side];
    const look = hand?.look;
    if (!look) return false;
    look.block = Math.max(0, look.block - dt);

    const reset = () => {
      look.hold = 0;
      look.shown = false;
      return false;
    };
    if (!this.inVr || !hand.tracked) {
      look.speed = 0;
      return reset();
    }

    // Velocidade suavizada: o tremor do hand tracking não conta como movimento.
    look.speed += (hand.velocity.length() - look.speed) * Math.min(1, dt * 10);
    const { speed } = look;
    if (speed > WRIST_LOOK.reachSpeed) look.block = WRIST_LOOK.reachBlockSeconds;
    if (look.block > 0 || hand.pinching) return reset();

    const gestures = this.el.components['hand-gestures'];
    if (gestures?.held?.[side] || gestures?.isBusy?.()) return reset();
    if (this.itemNear(hand.world, WRIST_LOOK.itemClearance)) return reset();
    if (gestures?.distanceToFace?.(side, WRIST_BROW) < WRIST_LOOK.browClearance) return reset();

    const keep = look.shown;
    const toHead = this.lookToHead.subVectors(this.head.world, hand.world);
    const distance = toHead.length();
    const reach = Math.hypot(toHead.x, toHead.z);
    const height = hand.world.y - this.head.world.y;
    // Ângulo entre o olhar e a mão (toHead aponta ao contrário).
    const angle = Math.PI - toHead.angleTo(this.head.forward);
    this.lookQuat.copy(this.el.object3D.quaternion).multiply(hand.quaternion);
    const normal = this.lookNormal.copy(hand.palmAxis).applyQuaternion(this.lookQuat);
    const facing = distance > 0.001 ? Math.abs(normal.dot(toHead) / distance) : 0;

    const ok = distance < (keep ? WRIST_LOOK.keepDistance : WRIST_LOOK.showDistance) &&
      reach < (keep ? WRIST_LOOK.keepReach : WRIST_LOOK.showReach) &&
      height > WRIST_LOOK.minHeight && height < WRIST_LOOK.maxHeight &&
      angle < (keep ? WRIST_LOOK.keepAngle : WRIST_LOOK.showAngle) &&
      facing > (keep ? WRIST_LOOK.keepFacing : WRIST_LOOK.showFacing) &&
      speed < (keep ? WRIST_LOOK.keepSpeed : WRIST_LOOK.showSpeed);
    if (!ok) return reset();

    look.hold = Math.min(WRIST_LOOK.holdSeconds, look.hold + dt);
    look.shown = look.shown || look.hold >= WRIST_LOOK.holdSeconds;
    return look.shown;
  },

  itemNear(position, radius) {
    let near = false;
    this.items().forEach((item) => {
      if (near || item.dataset.consumed || !item.object3D.visible) return;
      item.object3D.getWorldPosition(this.lookItem);
      near = this.lookItem.distanceTo(position) < radius;
    });
    return near;
  },

  // Controles com analógico ganham snap turn; com as mãos o giro é físico.
  applySnapTurn() {
    const axis = this.hands.right.thumbstick.x || this.hands.left.thumbstick.x;

    if (Math.abs(axis) < 0.3) {
      this.snapReady = true;
      return;
    }
    if (!this.snapReady || Math.abs(axis) < 0.75) return;

    this.snapReady = false;
    this.rotateAroundHead(THREE.MathUtils.degToRad(-Math.sign(axis) * SNAP_TURN_DEGREES));
  },

  rotateAroundHead(angle) {
    const rig = this.el.object3D;
    const pivot = this.head.world.clone();

    rig.rotation.y += angle;
    rig.updateMatrixWorld();
    const moved = this.head.position.clone().applyMatrix4(rig.matrixWorld);
    rig.position.x += pivot.x - moved.x;
    rig.position.z += pivot.z - moved.z;
  },
});
