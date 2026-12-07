// TV do lobby: uma "câmera de segurança" mostrando a entidade andando por um
// corredor do Level 0. A imagem vem de uma mini cena renderizada numa textura
// pequena (256x192, ~15 fps) e só quando o jogador está por perto.
const TV_RENDER_SIZE = { width: 256, height: 192 };
const TV_FRAME_MS = 66;
// Câmera ao vivo do corredor do operador (duo): desenha a cena inteira, mais devagar.
const TV_LIVE_FRAME_MS = 120;
const TV_ACTIVE_DISTANCE = 9;
const TV_WALK_SPEED = 0.9;
const TV_CORRIDOR = { near: -1.2, far: -11 };
// Poolrooms: o umibozu na névoa de um mar à noite, com relâmpagos. Um ciclo:
// sobe da água ao longe, os olhos acendem, fica olhando e afunda de novo.
const POOL_CYCLE_MS = 26000;
const POOL_SCALE = { width: 2.8, height: 3.6 };

function tvTextureFrom(selector, repeatX, repeatY) {
  const image = document.querySelector(selector);
  if (!image) return null;
  const texture = new THREE.Texture(image);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
  const update = () => { texture.needsUpdate = true; };
  if (image.complete) update(); else image.addEventListener('load', update, { once: true });
  return texture;
}

// Jogo solo nas Poolrooms (o lobby é sempre Backrooms; o mapa escolhido fica
// no menu). No duo a TV mostra o corredor ao vivo.
function poolroomsSelected() {
  if (window.quantumCoop?.active) return false;
  return window.quantumPlayer?.mapTheme === 'poolrooms'
    || document.getElementById('start-screen')?.dataset.map === 'poolrooms';
}

AFRAME.registerComponent('entity-tv', {
  schema: {
    player: { type: 'selector', default: '#player-head' },
    model: { type: 'string', default: 'assets/models/bacteria-backrooms.glb' },
  },

  init() {
    this.world = new THREE.Vector3();
    this.headWorld = new THREE.Vector3();
    this.lastFrame = 0;
    this.walkZ = TV_CORRIDOR.far;

    this.target = new THREE.WebGLRenderTarget(TV_RENDER_SIZE.width, TV_RENDER_SIZE.height);
    this.buildMiniScene();
    this.buildTv();
    this.loadEntity();
  },

  remove() {
    this.target.dispose();
    this.disposables.forEach((item) => item.dispose());
    this.overlayTexture?.dispose();
  },

  buildMiniScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050402');
    scene.fog = new THREE.FogExp2('#050402', 0.16);
    this.miniScene = scene;
    this.disposables = [];

    const width = 2.2;
    const height = 2.8;
    const length = 14;
    const wall = new THREE.MeshLambertMaterial({ map: tvTextureFrom('#wall-texture', 6, 1.4), color: '#b8a865' });
    const floor = new THREE.MeshLambertMaterial({ map: tvTextureFrom('#floor-texture', 2, 12), color: '#8a7a45' });
    const ceiling = new THREE.MeshLambertMaterial({ map: tvTextureFrom('#ceiling-texture', 2, 12), color: '#9a9070' });
    const plane = new THREE.PlaneGeometry(1, 1);
    this.disposables.push(wall, floor, ceiling, plane);

    const add = (material, sx, sy, position, rotation) => {
      const mesh = new THREE.Mesh(plane, material);
      mesh.scale.set(sx, sy, 1);
      mesh.position.set(...position);
      mesh.rotation.set(...rotation);
      scene.add(mesh);
    };
    const mid = -length / 2;
    add(floor, width, length, [0, 0, mid], [-Math.PI / 2, 0, 0]);
    add(ceiling, width, length, [0, height, mid], [Math.PI / 2, 0, 0]);
    add(wall, length, height, [-width / 2, height / 2, mid], [0, Math.PI / 2, 0]);
    add(wall, length, height, [width / 2, height / 2, mid], [0, -Math.PI / 2, 0]);
    add(wall, width, height, [0, height / 2, -length], [0, 0, 0]);

    // Painéis de luz no teto, um deles piscando.
    const panelMaterial = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
    this.disposables.push(panelMaterial);
    this.flicker = [];
    for (let z = -2; z > -length; z -= 3) {
      const panel = new THREE.Mesh(plane, panelMaterial);
      panel.scale.set(0.6, 1.1, 1);
      panel.position.set(0, height - 0.01, z);
      panel.rotation.x = Math.PI / 2;
      scene.add(panel);
      const light = new THREE.PointLight('#ffe6a8', 1.4, 5, 1.6);
      light.position.set(0, height - 0.3, z);
      scene.add(light);
      this.flicker.push(light);
    }
    scene.add(new THREE.AmbientLight('#4a4025', 0.6));

    // Câmera de segurança alta, num canto, olhando o corredor.
    this.camera = new THREE.PerspectiveCamera(62, TV_RENDER_SIZE.width / TV_RENDER_SIZE.height, 0.1, 30);
    this.camera.position.set(0.7, 2.45, 0.2);
    this.camera.lookAt(-0.1, 1.0, -6);
  },

  // Mar escuro com névoa, o umibozu gigante ao fundo e relâmpagos.
  buildPoolScene() {
    if (this.pool) return;
    const scene = new THREE.Scene();
    const skyColor = new THREE.Color('#56667e');
    scene.background = skyColor.clone();
    scene.fog = new THREE.FogExp2('#5e6d84', 0.055);
    const ambient = new THREE.AmbientLight('#6f86a8', 0.35);
    const moon = new THREE.DirectionalLight('#9fb4d8', 0.35);
    moon.position.set(-4, 8, -10);
    scene.add(ambient, moon);

    // Água: malha baixa com ondas mexidas a cada quadro.
    const waterGeometry = new THREE.PlaneGeometry(80, 60, 40, 30);
    waterGeometry.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(waterGeometry, new THREE.MeshLambertMaterial({ color: '#1d2a36', flatShading: true }));
    water.position.z = -24;
    scene.add(water);
    this.disposables.push(waterGeometry, water.material);

    // Relâmpago: uma linha em zigue-zague, refeita a cada raio.
    const boltGeometry = new THREE.BufferGeometry();
    boltGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 40), 3));
    const bolt = new THREE.LineSegments(boltGeometry, new THREE.LineBasicMaterial({ color: '#e8eeff', fog: false, transparent: true }));
    bolt.visible = false;
    bolt.frustumCulled = false;
    scene.add(bolt);
    this.disposables.push(boltGeometry, bolt.material);

    const camera = new THREE.PerspectiveCamera(58, TV_RENDER_SIZE.width / TV_RENDER_SIZE.height, 0.1, 80);
    camera.position.set(0, 1.4, 0);
    camera.lookAt(0, 2.6, -12);

    this.pool = { scene, camera, water, waterBase: Float32Array.from(waterGeometry.attributes.position.array), bolt, ambient, skyColor, monster: null, eyes: [], flashUntil: 0, nextStrike: 0, strikes: [] };

    const src = document.getElementById('water-monster-model')?.getAttribute('src') || 'assets/models/water-monster.glb';
    new THREE.GLTFLoader().load(src, (gltf) => {
      const group = new THREE.Group();
      group.scale.set(POOL_SCALE.width, POOL_SCALE.height, POOL_SCALE.width);
      gltf.scene.traverse((object) => {
        if (!object.isMesh) return;
        object.frustumCulled = false;
        // Só a silhueta: quase preta, a névoa e os relâmpagos fazem o resto.
        object.material = new THREE.MeshLambertMaterial({ color: '#10151b' });
        this.disposables.push(object.material);
      });
      group.add(gltf.scene);
      // Olhos: o mesmo halo branco do umibozu do jogo (water-monster.js).
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.3, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.42, 'rgba(225,242,255,0.45)');
      gradient.addColorStop(1, 'rgba(200,230,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 64, 64);
      const eyeTexture = new THREE.CanvasTexture(canvas);
      this.disposables.push(eyeTexture);
      this.pool.eyes = [[-0.196, 0.441, 0.45], [0.169, 0.445, 0.45]].map(([x, y, z]) => {
        const material = new THREE.SpriteMaterial({
          map: eyeTexture, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true,
        });
        this.disposables.push(material);
        const sprite = new THREE.Sprite(material);
        sprite.position.set(x, y, z);
        sprite.scale.set(0.2, 0.2 * (POOL_SCALE.width / POOL_SCALE.height), 1);
        group.add(sprite);
        return sprite;
      });
      scene.add(group);
      this.pool.monster = group;
    });
  },

  strikeBolt(time) {
    const pool = this.pool;
    const positions = pool.bolt.geometry.attributes.position;
    let x = (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 9);
    let y = 16;
    const z = -20 - Math.random() * 8;
    let count = 0;
    while (y > 0 && count < 19) {
      const nx = x + (Math.random() - 0.5) * 2.2;
      const ny = y - 0.7 - Math.random() * 1.2;
      positions.setXYZ(count * 2, x, y, z);
      positions.setXYZ(count * 2 + 1, nx, Math.max(0, ny), z);
      x = nx;
      y = ny;
      count += 1;
    }
    pool.bolt.geometry.setDrawRange(0, count * 2);
    positions.needsUpdate = true;
    // Dois estouros seguidos, como no jogo.
    pool.strikes = [[time, time + 110], [time + 230, time + 330]];
    pool.nextStrike = time + 3500 + Math.random() * 6000;
  },

  updatePool(time) {
    const pool = this.pool;
    // Ondas.
    const positions = pool.water.geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
      const bx = pool.waterBase[i * 3];
      const bz = pool.waterBase[i * 3 + 2];
      positions.setY(i, Math.sin(bx * 0.45 + time * 0.0011) * 0.18 + Math.cos(bz * 0.6 + time * 0.0014) * 0.14);
    }
    positions.needsUpdate = true;
    pool.water.geometry.computeVertexNormals();

    // Umibozu: sobe devagar, acende os olhos, fica, afunda.
    const t = (time % POOL_CYCLE_MS) / POOL_CYCLE_MS;
    const ease = (v) => v * v * (3 - 2 * v);
    let rise;
    if (t < 0.3) rise = ease(t / 0.3);
    else if (t < 0.8) rise = 1;
    else rise = 1 - ease((t - 0.8) / 0.2);
    if (pool.monster) {
      pool.monster.position.set(Math.sin(time * 0.00017) * 1.6, -4.4 + rise * 4.6 + Math.sin(time * 0.0013) * 0.08, -12);
      pool.monster.rotation.y = Math.sin(time * 0.0004) * 0.12;
      const eyes = t < 0.32 ? 0 : (t < 0.4 ? (t - 0.32) / 0.08 : (t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.04)));
      pool.eyes.forEach((sprite) => { sprite.material.opacity = eyes; sprite.visible = eyes > 0.01; });
    }

    // Relâmpagos.
    if (!pool.nextStrike) pool.nextStrike = time + 1500;
    if (time > pool.nextStrike) this.strikeBolt(time);
    const lit = pool.strikes.some(([a, b]) => time >= a && time <= b);
    pool.bolt.visible = lit;
    pool.ambient.intensity = lit ? 2.6 : 0.5;
    pool.scene.background.copy(pool.skyColor);
    if (lit) pool.scene.background.lerp(new THREE.Color('#9aa8c4'), 0.6);
    pool.scene.fog.color.copy(lit ? new THREE.Color('#7f8ca6') : new THREE.Color('#5e6d84'));
  },

  loadEntity() {
    const loader = new THREE.GLTFLoader();
    loader.load(this.data.model, (gltf) => {
      const root = gltf.scene;
      root.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry.computeBoundingBox();
        const size = object.geometry.boundingBox.getSize(new THREE.Vector3());
        // Mesmo Torus fora de escala que a entidade principal esconde.
        if (Math.max(size.x, size.y, size.z) > 30) object.visible = false;
        object.frustumCulled = false;
      });
      root.scale.setScalar(0.18);
      root.position.y = 2;
      this.entity = new THREE.Group();
      // Corpo com o andar assustador (gira, manca, treme e congela).
      this.body = new THREE.Group();
      this.body.add(root);
      this.entity.add(this.body);
      this.gait = window.creepyGait?.create(performance.now());
      // Luz fraca junto da entidade para ela se destacar na imagem escura.
      const rim = new THREE.PointLight('#d8c8ff', 1.2, 3, 1.5);
      rim.position.set(0.4, 1.6, 0.8);
      this.entity.add(rim);
      this.entity.position.set(0, 0, this.walkZ);
      this.miniScene.add(this.entity);
    });
  },

  buildTv() {
    // Gabinete de TV de tubo preso à parede, com a imagem da câmera na tela.
    const cabinet = document.createElement('a-box');
    cabinet.setAttribute('width', 0.98);
    cabinet.setAttribute('height', 0.74);
    cabinet.setAttribute('depth', 0.34);
    cabinet.setAttribute('position', '0 0 -0.17');
    cabinet.setAttribute('material', 'color: #1a1a17; roughness: 0.6');
    this.el.appendChild(cabinet);

    const screen = document.createElement('a-plane');
    screen.setAttribute('width', 0.84);
    screen.setAttribute('height', 0.63);
    screen.setAttribute('position', '-0.02 0 0.002');
    screen.setAttribute('material', 'shader: flat; color: #ffffff');
    screen.addEventListener('loaded', () => {
      const material = screen.getObject3D('mesh').material;
      material.map = this.target.texture;
      material.needsUpdate = true;
    });
    this.el.appendChild(screen);

    // Camada de ruído, linhas e legenda "CAM 03" por cima da imagem.
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.width = 256;
    this.overlayCanvas.height = 192;
    this.overlayTexture = new THREE.CanvasTexture(this.overlayCanvas);
    const overlay = document.createElement('a-plane');
    overlay.setAttribute('width', 0.84);
    overlay.setAttribute('height', 0.63);
    overlay.setAttribute('position', '-0.02 0 0.004');
    overlay.setAttribute('material', 'shader: flat; transparent: true; color: #ffffff');
    overlay.addEventListener('loaded', () => {
      const material = overlay.getObject3D('mesh').material;
      material.map = this.overlayTexture;
      material.needsUpdate = true;
    });
    this.el.appendChild(overlay);

    // Botões e LED ao lado da tela.
    const led = document.createElement('a-circle');
    led.setAttribute('radius', 0.008);
    led.setAttribute('position', '0.45 -0.29 0.002');
    led.setAttribute('material', 'shader: flat; color: #ff3030');
    led.setAttribute('animation', 'property: material.opacity; from: 0.2; to: 1; dir: alternate; loop: true; dur: 700');
    this.el.appendChild(led);

    const glow = document.createElement('a-entity');
    glow.setAttribute('light', 'type: point; color: #9fb8a0; intensity: 0.3; distance: 1.6');
    glow.setAttribute('position', '0 0 0.25');
    this.el.appendChild(glow);
  },

  drawOverlay(time, live = null, label = null) {
    const ctx = this.overlayCanvas.getContext('2d');
    const { width, height } = this.overlayCanvas;
    ctx.clearRect(0, 0, width, height);
    for (let y = 0; y < height; y += 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y, width, 1);
    }
    for (let i = 0; i < 220; i += 1) {
      const shade = Math.random() * 255;
      ctx.fillStyle = `rgba(${shade},${shade},${shade},0.16)`;
      ctx.fillRect(Math.random() * width, Math.random() * height, 2, 1);
    }
    if (Math.random() < 0.05) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(0, Math.random() * height, width, 6 + Math.random() * 10);
    }
    const vignette = ctx.createRadialGradient(width / 2, height / 2, height * 0.35, width / 2, height / 2, width * 0.62);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.7)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);

    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.fillStyle = 'rgba(230,255,230,0.85)';
    ctx.fillText(label || (live ? 'CAM 03 // CORREDOR' : 'CAM 03 // NÍVEL 0'), 10, 18);
    // Duo, lobby do operador: avisa se o partygoer está vindo pelo corredor.
    if (live) {
      const status = live.feedStatus();
      const alarm = status !== 'clear';
      if (!alarm || Math.floor(time / 350) % 2 === 0) {
        ctx.fillStyle = alarm ? 'rgba(255, 70, 70, 0.95)' : 'rgba(150, 255, 170, 0.85)';
        ctx.fillText(status === 'door' ? 'NA PORTA!' : (alarm ? 'MOVIMENTO' : 'SEM MOVIMENTO'), 10, height - 10);
      }
      ctx.fillStyle = 'rgba(230,255,230,0.85)';
    }
    const seconds = Math.floor(time / 1000);
    const clock = [Math.floor(seconds / 3600) + 3, Math.floor(seconds / 60) % 60, seconds % 60]
      .map((value) => String(value).padStart(2, '0')).join(':');
    ctx.fillText(clock, width - 72, height - 10);
    if (Math.floor(time / 600) % 2 === 0) {
      ctx.fillStyle = '#ff3a3a';
      ctx.beginPath();
      ctx.arc(width - 46, 14, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText('REC', width - 38, 18);
    }
    this.overlayTexture.needsUpdate = true;
  },

  tick(time, delta) {
    const liveFeed = window.coopCorridorFeed?.feedReady?.();
    if (time - this.lastFrame < (liveFeed ? TV_LIVE_FRAME_MS : TV_FRAME_MS)) return;
    const elapsed = Math.min(0.2, (time - this.lastFrame) / 1000);
    this.lastFrame = time;

    this.el.object3D.getWorldPosition(this.world);
    this.data.player?.object3D.getWorldPosition(this.headWorld);
    if (this.world.distanceTo(this.headWorld) > TV_ACTIVE_DISTANCE) return;

    // A entidade vem do fundo do corredor até perto da câmera e recomeça.
    if (this.entity) {
      // Anda em zigue-zague: o corpo vira para a direção do passo.
      const sway = Math.sin(time * 0.0021);
      const pose = this.gait
        ? window.creepyGait.update(this.gait, time, elapsed * 1000, { moving: true, targetYaw: Math.cos(time * 0.0021) * 0.45 })
        : null;
      if (!pose?.frozen) this.walkZ += TV_WALK_SPEED * elapsed * (pose?.catchUp ?? 1);
      if (this.walkZ > TV_CORRIDOR.near) this.walkZ = TV_CORRIDOR.far;
      this.entity.position.set(sway * 0.25, 0, this.walkZ);
      if (pose) window.creepyGait.apply(this.body, pose);
    }
    this.flicker.forEach((light, index) => {
      light.intensity = index === 1 && Math.random() < 0.3 ? 0.15 : 1.4;
    });

    const live = window.coopCorridorFeed;
    if (live?.feedReady?.()) {
      this.drawOverlay(time, live);
      this.renderLive(live);
      return;
    }
    if (poolroomsSelected()) {
      this.buildPoolScene();
      this.updatePool(time);
      this.drawOverlay(time, null, 'CAM 07 // POOLROOMS');
      this.renderFeed(this.pool.scene, this.pool.camera);
      return;
    }
    this.drawOverlay(time);
    this.renderFeed();
  },

  renderLive(live) {
    const renderer = this.el.sceneEl.renderer;
    const previousTarget = renderer.getRenderTarget();
    const xrEnabled = renderer.xr.enabled;
    renderer.xr.enabled = false;
    live.renderFeed(renderer, this.target);
    renderer.setRenderTarget(previousTarget);
    renderer.xr.enabled = xrEnabled;
  },

  renderFeed(scene = this.miniScene, camera = this.camera) {
    const renderer = this.el.sceneEl.renderer;
    const previousTarget = renderer.getRenderTarget();
    const xrEnabled = renderer.xr.enabled;
    // Em VR a renderização fora da sessão precisa do XR desligado por um instante.
    renderer.xr.enabled = false;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(previousTarget);
    renderer.xr.enabled = xrEnabled;
  },
});
