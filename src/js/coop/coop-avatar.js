// O outro jogador no modo duo: o agente de roupa hazmat (modelo riggado).
// Quando o explorador chega à sala do operador, os dois se veem no lobby: anda
// com a animação de caminhada quando a posição muda e fica parado (braços para
// baixo) quando não muda. As posições chegam pela rede ~10x por segundo; aqui o
// boneco desliza até elas para não andar aos trancos.
const MODEL = 'url(assets/models/hazmat-agent.glb)';
// O modelo tem ~3 m de altura no arquivo: fica com ~1,75 m.
const MODEL_SCALE = 0.57;
// Braços: no arquivo o boneco está em T; parado, eles descem ao lado do corpo.
const ARM_DOWN = 1.3;
// Começa a andar acima de START e só para abaixo de STOP (sem ficar piscando
// entre parado e andando quando a velocidade oscila perto do limite).
const WALK_START = 0.3;
const WALK_STOP = 0.12;
// Velocidade (m/s) em que a animação do arquivo roda em 1x: andando no VR
// (~1,3 m/s) fica ~1,3x; o teclado do desktop (~2,2 m/s) chega no máximo.
const STRIDE_SPEED = 1.0;
const MIN_TIME_SCALE = 0.8;
const MAX_TIME_SCALE = 1.8;
// Sem posição nova (diferente da anterior) há esse tempo: está parando.
const STALE_MS = 350;
const SNAP_DISTANCE = 3;

AFRAME.registerComponent('hazmat-avatar', {
  init() {
    this.target = null;
    this.yaw = 0;
    this.targetYaw = 0;
    this.speed = 0;
    this.lastMoveAt = 0;
    this.walking = false;
    this.walk = 0;
    this.arms = [];
    this.idleQ = new THREE.Quaternion();
    this.el.addEventListener('model-loaded', (event) => this.setupModel(event.detail?.model));
  },

  setupModel(model) {
    if (!model || this.mixer) return;
    const clip = model.animations?.[0];
    if (clip) {
      this.mixer = new THREE.AnimationMixer(model);
      this.action = this.mixer.clipAction(clip);
      this.action.play();
      this.action.setEffectiveWeight(0);
    }
    model.traverse((node) => {
      node.frustumCulled = false;
      const side = /^upper_?arm_?L/i.test(node.name) ? -1 : /^upper_?arm_?R/i.test(node.name) ? 1 : 0;
      if (side) this.arms.push({ node, side, bind: node.quaternion.clone() });
    });
  },

  setTarget(x, z, yaw) {
    const now = performance.now();
    if (Number.isFinite(yaw)) this.targetYaw = yaw;
    if (!this.target || Math.hypot(this.target.x - x, this.target.z - z) > SNAP_DISTANCE) {
      this.el.object3D.position.set(x, 0, z);
      this.speed = 0;
      this.target = { x, z };
      this.lastMoveAt = now;
      return;
    }
    const distance = Math.hypot(this.target.x - x, this.target.z - z);
    // A mesma posição chega de novo (o operador chama isto a cada quadro e a
    // rede repete a última pose): não é um passo de 0 m. Antes isso zerava a
    // velocidade entre um pacote e outro e a caminhada só "ameaçava" começar.
    if (distance < 1e-4) return;
    const dt = THREE.MathUtils.clamp((now - this.lastMoveAt) / 1000, 0.05, 0.5);
    this.speed += (distance / dt - this.speed) * 0.4;
    this.target = { x, z };
    this.lastMoveAt = now;
  },

  tick(time, delta) {
    if (!this.el.object3D.visible || !this.target) return;
    const dt = Math.min(0.1, (delta || 16) / 1000);
    const position = this.el.object3D.position;
    const follow = Math.min(1, dt * 10);
    position.x += (this.target.x - position.x) * follow;
    position.z += (this.target.z - position.z) * follow;
    // Sem posição nova há um tempo: parou.
    if (performance.now() - this.lastMoveAt > STALE_MS) this.speed *= Math.exp(-dt * 8);
    let turn = this.targetYaw - this.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.yaw += turn * Math.min(1, dt * 8);
    this.el.object3D.rotation.set(0, this.yaw, 0);

    if (this.walking ? this.speed < WALK_STOP : this.speed > WALK_START) this.walking = !this.walking;
    this.walk += ((this.walking ? 1 : 0) - this.walk) * Math.min(1, dt * 5);
    if (this.mixer) {
      this.action.setEffectiveWeight(this.walk);
      // O ritmo dos passos segue a velocidade real de quem anda (sem correr
      // quando a pessoa está andando devagar).
      const pace = THREE.MathUtils.clamp(this.speed / STRIDE_SPEED, MIN_TIME_SCALE, MAX_TIME_SCALE);
      this.action.timeScale += (pace - this.action.timeScale) * Math.min(1, dt * 3);
      this.mixer.update(dt);
    }
    // Parado: braços para baixo (mistura com a caminhada enquanto para).
    const idle = 1 - this.walk;
    if (idle > 0.001) {
      this.arms.forEach((arm) => {
        this.idleQ.setFromAxisAngle(AXIS_Z, arm.side * ARM_DOWN).premultiply(arm.bind);
        arm.node.quaternion.slerp(this.idleQ, idle);
      });
    }
  },
});
const AXIS_Z = new THREE.Vector3(0, 0, 1);

export function createAvatar() {
  const root = document.createElement('a-entity');
  root.setAttribute('hazmat-avatar', '');
  const model = document.createElement('a-entity');
  model.setAttribute('gltf-model', MODEL);
  model.setAttribute('scale', `${MODEL_SCALE} ${MODEL_SCALE} ${MODEL_SCALE}`);
  // O modelo olha para +Z; o boneco olha para -Z (como a câmera).
  model.setAttribute('rotation', '0 180 0');
  // O model-loaded borbulha até a raiz, onde fica o componente.
  root.appendChild(model);
  root.object3D.visible = false;
  return root;
}

// Põe o boneco na célula (x, z) do mundo atual, olhando para (dirX, dirZ).
export function placeAvatar(avatar, world, pose) {
  if (!avatar || !world || !pose) return;
  const x = world.origin + pose.x * world.cellSize;
  const z = world.origin + pose.z * world.cellSize;
  const yaw = Number.isFinite(pose.dirX) && Number.isFinite(pose.dirZ) && (pose.dirX || pose.dirZ)
    ? Math.atan2(-pose.dirX, -pose.dirZ)
    : undefined;
  const component = avatar.components?.['hazmat-avatar'];
  if (component) {
    component.setTarget(x, z, yaw);
    return;
  }
  avatar.object3D.position.set(x, 0, z);
  if (yaw !== undefined) avatar.object3D.rotation.set(0, yaw, 0);
}
