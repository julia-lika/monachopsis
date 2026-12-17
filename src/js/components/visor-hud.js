// Visor Zeta no VR: com o visor ligado, o mapa do QPS aparece flutuando na
// parte de baixo do campo de visão, como um HUD de óculos. No desktop o mapa
// fica na tela (M).
// O HUD acompanha a cabeça com um pequeno atraso para não parecer colado.
const HUD_DISTANCE = 0.62;
const HUD_DROP = 0.23;
const HUD_SPREAD = 0.15;
// Mesma proporção da textura do QPS (600x900, js/components/qps-map.js).
const MAP_SIZE = { width: 0.19, height: (0.19 * 900) / 600 };
const FOLLOW = 5;

function hudMaterial(map) {
  return new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    opacity: 0,
    toneMapped: false,
    fog: false,
    depthWrite: false,
    depthTest: false,
  });
}

AFRAME.registerComponent('visor-hud', {
  init() {
    this.opacity = 0;
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.center = new THREE.Vector3();
    this.placed = false;

    this.group = new THREE.Group();
    this.mapMaterial = hudMaterial(null);
    this.mapPanel = new THREE.Mesh(new THREE.PlaneGeometry(MAP_SIZE.width, MAP_SIZE.height), this.mapMaterial);
    this.mapPanel.position.set(0, 0, 0);
    this.mapPanel.renderOrder = 950;
    this.group.add(this.mapPanel);

    this.el.setObject3D('mesh', this.group);
    this.el.object3D.visible = false;
  },

  remove() {
    this.el.removeObject3D('mesh');
    this.mapPanel.geometry.dispose();
    this.mapMaterial.dispose();
  },

  tick(time, delta) {
    const tracker = this.el.parentEl?.components['xr-hands'];
    if (!tracker) return;
    const player = window.quantumPlayer;
    const show = Boolean(tracker.inVr && player?.visor && player?.active);

    if (!this.mapMaterial.map) {
      const map = this.el.parentEl.querySelector('[qps-map]')?.components['qps-map'];
      if (map?.texture) {
        this.mapMaterial.map = map.texture;
        this.mapMaterial.needsUpdate = true;
      }
    }

    const dt = Math.min(0.1, delta / 1000);
    if (show) {
      const head = tracker.head;
      this.forward.copy(head.forward).setY(0);
      if (this.forward.lengthSq() < 1e-4) this.forward.set(0, 0, -1);
      this.forward.normalize();
      this.target.copy(head.world).addScaledVector(this.forward, HUD_DISTANCE).add({ x: 0, y: -HUD_DROP, z: 0 });
      const parent = this.el.object3D.parent;
      const local = parent ? parent.worldToLocal(this.target.clone()) : this.target.clone();
      if (!this.placed || this.opacity < 0.05) {
        this.el.object3D.position.copy(local);
        this.placed = true;
      } else {
        this.el.object3D.position.lerp(local, Math.min(1, dt * FOLLOW));
      }
      this.el.object3D.getWorldPosition(this.center);
      this.el.object3D.lookAt(head.world.x, this.center.y, head.world.z);
    }

    this.opacity += ((show ? 0.95 : 0) - this.opacity) * Math.min(1, dt * 6);
    this.mapMaterial.opacity = this.opacity;
    this.el.object3D.visible = this.opacity > 0.02;
  },
});
