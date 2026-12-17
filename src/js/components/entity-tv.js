// TV do lobby: uma "câmera de segurança" mostrando a entidade andando por um
// corredor do Level 0. A imagem vem de uma mini cena renderizada numa textura
// pequena (256x192, ~15 fps) e só quando o jogador está por perto.
const TV_RENDER_SIZE = { width: 256, height: 192 };
const TV_FRAME_MS = 66;
// Câmera ao vivo do corredor do operador (duo): desenha a cena inteira, mais devagar.
const TV_LIVE_FRAME_MS = 120;
const TV_ACTIVE_DISTANCE = 9;
// Passos lentos de gigante, como no labirinto, com os pés colados no chão.
const TV_WALK_SPEED = 1.5;
// Ela some passando por baixo da câmera e reaparece no fundo, dentro da névoa,
// para a volta do loop não aparecer como um salto.
const TV_CORRIDOR = { near: 1.2, far: -13.5 };
// Poolrooms: o umibozu na piscina de um salão das Poolrooms. Um ciclo: sobe da
// água no fundo do salão, os olhos acendem, fica olhando e afunda de novo.
const POOL_CYCLE_MS = 26000;
// Proporções normais do modelo (escala uniforme).
const POOL_SCALE = { width: 3.6, height: 3.6 };
const POOL_VIDEO = 'assets/video/cam07-umibozu.mp4?v=alagado1';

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
    model: { type: 'string', default: 'assets/models/skin-stealer.glb?v=low1' },
    // auto: segue o mapa/duo. pool: sempre o umibozu (CAM 07). skin-stealer:
    // sempre o Skin Stealer (CAM 03). O lobby do explorador no vertical slice tem
    // uma de cada.
    feed: { type: 'string', default: 'auto' },
    // Lobby do solo (sala de metal): gabinete no metal do lobby (lobby-metal.js).
    metal: { type: 'boolean', default: false },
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
    this.poolVideo?.pause();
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
    // Mesmo pé-direito dos andares das Backrooms (3,6 m), para o Skin Stealer caber.
    const height = 3.6;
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

  // Poolrooms alagadas sem fim, vistas por uma câmera alta presa num pilar:
  // água para todo lado, pilares de azulejo sumindo no escuro e o teto a 8,4 m
  // com luminárias frias que piscam. O umibozu sobe da água ao longe até os ombros
  // ficarem para fora, os olhos acendem, ele fica olhando e afunda de novo.
  // De tempos em tempos a luz estoura duas vezes (o relâmpago do jogo).
  buildPoolScene() {
    if (this.pool) return;
    const scene = new THREE.Scene();
    const fogColor = new THREE.Color('#0a2026');
    scene.background = fogColor.clone();
    scene.fog = new THREE.FogExp2(fogColor.clone(), 0.05);
    const ambient = new THREE.AmbientLight('#bfe3ea', 0.3);
    const hemisphere = new THREE.HemisphereLight('#e4f6ff', '#0f3634', 0.25);
    scene.add(ambient, hemisphere);

    // Poolrooms sem fim: água para todo lado, teto de azulejo a 8,4 m e só
    // pilares de azulejo sumindo no escuro (nenhuma parede, quase nada seco).
    const HEIGHT = 8.4;
    const SPAN = 140;
    const plane = new THREE.PlaneGeometry(1, 1);
    this.disposables.push(plane);
    const tileMaterial = (rx, ry, color) => {
      const material = new THREE.MeshLambertMaterial({ map: tvTextureFrom('#pool-tile-texture', rx, ry), color });
      this.disposables.push(material);
      return material;
    };
    const ceiling = new THREE.Mesh(plane, tileMaterial(SPAN, SPAN, '#b9cccb'));
    ceiling.scale.set(SPAN, SPAN, 1);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, HEIGHT, -SPAN / 2 + 10);
    scene.add(ceiling);
    // Fundo da piscina (raso perto, some na névoa).
    const bottom = new THREE.Mesh(plane, tileMaterial(SPAN / 2, SPAN / 2, '#4f8a90'));
    bottom.scale.set(SPAN, SPAN, 1);
    bottom.rotation.x = -Math.PI / 2;
    bottom.position.set(0, -7, -SPAN / 2 + 10);
    scene.add(bottom);

    // Pilares numa grade, deixando o corredor de água livre onde ele sobe.
    const pillarGeometry = new THREE.BoxGeometry(1.1, HEIGHT + 7, 1.1);
    const pillarMaterial = tileMaterial(1.1, HEIGHT + 7, '#d2e0de');
    this.disposables.push(pillarGeometry);
    for (let z = -6; z > -70; z -= 10) {
      for (let x = -25; x <= 25; x += 10) {
        if (z > -8 && x > 2) continue; // não tapa a câmera
        const pillar = new THREE.Mesh(pillarGeometry, pillarMaterial);
        pillar.position.set(x, (HEIGHT - 7) / 2, z);
        scene.add(pillar);
      }
    }

    // Luminárias frias no teto, em grade; cada fileira pisca sozinha.
    const panelMaterials = [];
    for (let z = -1; z > -70; z -= 10) {
      const panelMaterial = new THREE.MeshBasicMaterial({ color: '#c9dde4' });
      this.disposables.push(panelMaterial);
      panelMaterials.push(panelMaterial);
      [-10, 0, 10].forEach((x) => {
        const panel = new THREE.Mesh(plane, panelMaterial);
        panel.scale.set(2.2, 1.2, 1);
        panel.rotation.x = Math.PI / 2;
        panel.position.set(x, HEIGHT - 0.02, z);
        scene.add(panel);
      });
    }
    const lights = [-6, -16, -28].map((z) => {
      const light = new THREE.PointLight('#e6f6ff', 1.3, 22, 1.4);
      light.position.set(0, HEIGHT - 0.6, z);
      scene.add(light);
      return light;
    });

    // Água sem fim: malha baixa com ondinhas, um pouco transparente e com brilho.
    const waterGeometry = new THREE.PlaneGeometry(SPAN, SPAN, 40, 40);
    waterGeometry.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(waterGeometry, new THREE.MeshPhongMaterial({
      color: '#2e8f98', specular: '#cfefff', shininess: 70, transparent: true, opacity: 0.82, depthWrite: false,
    }));
    water.position.set(0, 0, -SPAN / 2 + 10);
    water.renderOrder = 2;
    scene.add(water);
    this.disposables.push(waterGeometry, water.material);

    // Câmera de segurança alta, no canto do deck, olhando o salão.
    const camera = new THREE.PerspectiveCamera(60, TV_RENDER_SIZE.width / TV_RENDER_SIZE.height, 0.1, 80);
    camera.position.set(4.2, 5.2, 2.5);
    camera.lookAt(-0.4, 2.4, -16);

    this.pool = {
      scene, camera, water, waterBase: Float32Array.from(waterGeometry.attributes.position.array),
      ambient, hemisphere, lights, panelMaterials, fogColor, flicker: lights.map(() => ({ until: 0, next: 0 })), monster: null, eyes: [], nextStrike: 0, strikes: [],
    };

    const src = document.getElementById('water-monster-model')?.getAttribute('src') || 'assets/models/water-monster.glb';
    new THREE.GLTFLoader().load(src, (gltf) => {
      const group = new THREE.Group();
      group.scale.set(POOL_SCALE.width, POOL_SCALE.height, POOL_SCALE.width);
      gltf.scene.traverse((object) => {
        if (!object.isMesh) return;
        object.frustumCulled = false;
        // Silhueta escura (como no jogo): a forma aparece contra o azulejo claro.
        object.material = new THREE.MeshLambertMaterial({ color: '#1b2328' });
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
        sprite.scale.set(0.16, 0.16 * (POOL_SCALE.width / POOL_SCALE.height), 1);
        sprite.renderOrder = 3;
        group.add(sprite);
        return sprite;
      });
      scene.add(group);
      this.pool.monster = group;
    });
  },

  updatePool(time) {
    const pool = this.pool;
    // Ondinhas (mais fortes quando ele está subindo ou afundando).
    const t = (time % POOL_CYCLE_MS) / POOL_CYCLE_MS;
    const stir = t < 0.3 || t > 0.8 ? 1 : 0.4;
    const positions = pool.water.geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
      const bx = pool.waterBase[i * 3];
      const bz = pool.waterBase[i * 3 + 2];
      positions.setY(i, (Math.sin(bx * 0.9 + time * 0.0017) * 0.05 + Math.cos(bz * 0.7 + time * 0.0013) * 0.05) * stir);
    }
    positions.needsUpdate = true;
    pool.water.geometry.computeVertexNormals();

    // Umibozu: sobe devagar até os ombros saírem da água, acende os olhos, fica, afunda.
    const ease = (v) => v * v * (3 - 2 * v);
    let rise;
    if (t < 0.3) rise = ease(t / 0.3);
    else if (t < 0.8) rise = 1;
    else rise = 1 - ease((t - 0.8) / 0.2);
    if (pool.monster) {
      // Em cima: o alto da cabeça a ~6,6 m da água (como no jogo quando ele chega
      // perto), com os ombros bem para fora.
      pool.monster.position.set(Math.sin(time * 0.00017) * 0.9, -7.6 + rise * 10.6 + Math.sin(time * 0.0013) * 0.06, -18);
      pool.monster.rotation.y = Math.sin(time * 0.0004) * 0.18 + 0.12;
      const eyes = t < 0.3 ? 0 : (t < 0.38 ? (t - 0.3) / 0.08 : (t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.04)));
      pool.eyes.forEach((sprite) => { sprite.material.opacity = eyes; sprite.visible = eyes > 0.01; });
    }

    // Relâmpago: a luz do salão estoura duas vezes seguidas.
    if (!pool.nextStrike) pool.nextStrike = time + 2500;
    if (time > pool.nextStrike) {
      pool.strikes = [[time, time + 110], [time + 230, time + 330]];
      pool.nextStrike = time + 4500 + Math.random() * 6000;
    }
    const lit = pool.strikes.some(([a, b]) => time >= a && time <= b);
    pool.ambient.intensity = lit ? 1.3 : 0.3;
    pool.hemisphere.intensity = lit ? 0.9 : 0.25;
    // Luzes piscando: cada uma, de vez em quando, falha por um instante
    // (às vezes em rajada); a do meio é a mais defeituosa.
    pool.lights.forEach((light, index) => {
      const state = pool.flicker[index];
      if (time > state.next) {
        state.until = time + 60 + Math.random() * (index === 1 ? 420 : 180);
        state.next = time + (index === 1 ? 300 : 900) + Math.random() * (index === 1 ? 1400 : 3500);
      }
      const off = time < state.until && Math.sin(time * 0.09 + index) > -0.3;
      const level = off ? 0.08 : 0.85 + Math.sin(time * 0.031 + index * 2) * 0.15;
      light.intensity = 1.3 * level;
      const panels = pool.panelMaterials.filter((_, row) => Math.min(2, Math.floor(row / 2)) === index);
      panels.forEach((material) => material.color.setRGB(0.79 * level, 0.87 * level, 0.89 * level));
    });
    pool.scene.fog.color.copy(pool.fogColor);
    if (lit) pool.scene.fog.color.lerp(new THREE.Color('#bfe3ea'), 0.3);
    pool.scene.background.copy(pool.scene.fog.color);
  },

  loadEntity() {
    const loader = new THREE.GLTFLoader();
    loader.load(this.data.model, (gltf) => {
      const root = gltf.scene;
      root.traverse((object) => {
        if (!object.isMesh) return;
        object.frustumCulled = false;
      });
      // Skin Stealer: 1,77 m com a origem nos pés (mesma escala do labirinto).
      root.scale.setScalar(1.7);
      const clip = gltf.animations?.[0];
      if (clip) {
        this.mixer = new THREE.AnimationMixer(root);
        this.mixer.clipAction(clip).play();
      }
      this.entity = new THREE.Group();
      // Corpo com o andar assustador (gira, manca, treme e congela).
      this.body = new THREE.Group();
      this.body.add(root);
      this.entity.add(this.body);
      this.gait = window.creepyGait?.create(0);
      // Luz fraca junto da entidade para ela se destacar na imagem escura.
      const rim = new THREE.PointLight('#d8c8ff', 2.6, 3.5, 1.5);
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
    cabinet.setAttribute('material', (this.data.metal && window.lobbyMetal?.ATTRIBUTE) || 'color: #1a1a17; roughness: 0.6');
    this.el.appendChild(cabinet);

    const screen = document.createElement('a-plane');
    screen.setAttribute('width', 0.84);
    screen.setAttribute('height', 0.63);
    screen.setAttribute('position', '-0.02 0 0.002');
    screen.setAttribute('material', 'shader: flat; color: #ffffff');
    screen.addEventListener('loaded', () => {
      const material = screen.getObject3D('mesh').material;
      this.screenMaterial = material;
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
    this.overlayEl = overlay;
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
    const liveFeed = this.data.feed === 'auto' && window.coopCorridorFeed?.feedReady?.();
    if (time - this.lastFrame < (liveFeed ? TV_LIVE_FRAME_MS : TV_FRAME_MS)) return;
    const elapsed = Math.min(0.2, (time - this.lastFrame) / 1000);
    this.lastFrame = time;

    this.el.object3D.getWorldPosition(this.world);
    this.data.player?.object3D.getWorldPosition(this.headWorld);
    if (this.world.distanceTo(this.headWorld) > TV_ACTIVE_DISTANCE) return;

    // A entidade vem do fundo do corredor até perto da câmera e recomeça.
    if (this.entity) {
      // Anda em velocidade constante, num zigue-zague leve; o corpo vira
      // suavemente para a direção do passo.
      const sway = Math.sin(time * 0.0021);
      const swayVelocity = Math.cos(time * 0.0021) * 0.0021 * 0.25 * 1000;
      this.walkZ += TV_WALK_SPEED * elapsed;
      if (this.walkZ > TV_CORRIDOR.near) this.walkZ = TV_CORRIDOR.far;
      this.entity.position.set(sway * 0.25, 0, this.walkZ);
      const pose = this.gait
        ? window.creepyGait.update(this.gait, elapsed * 1000, {
          speed: Math.hypot(TV_WALK_SPEED, swayVelocity),
          targetYaw: Math.atan2(swayVelocity, TV_WALK_SPEED),
        })
        : null;
      if (pose) window.creepyGait.apply(this.body, pose);
      if (this.mixer && pose) this.mixer.update(pose.animSeconds);
    }
    this.flicker.forEach((light, index) => {
      light.intensity = index === 1 && Math.random() < 0.3 ? 0.15 : 1.4;
    });

    const live = this.data.feed === 'auto' ? window.coopCorridorFeed : null;
    if (live?.feedReady?.()) {
      this.drawOverlay(time, live);
      this.renderLive(live);
      return;
    }
    if (this.data.feed === 'pool' || (this.data.feed === 'auto' && poolroomsSelected())) {
      this.showPoolVideo(true);
      return;
    }
    this.showPoolVideo(false);
    this.drawOverlay(time);
    this.renderFeed();
  },

  // Poolrooms: a TV passa o vídeo CAM 07 (gravado da cena de buildPoolScene, com
  // a legenda e o chiado já no vídeo), em loop e sem som.
  showPoolVideo(on) {
    if (!on && !this.poolVideoOn) return;
    if (on && !this.poolVideo) {
      const video = document.createElement('video');
      video.src = POOL_VIDEO;
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      video.crossOrigin = 'anonymous';
      video.preload = 'auto';
      this.poolVideo = video;
      this.poolVideoTexture = new THREE.VideoTexture(video);
      if ('colorSpace' in this.poolVideoTexture) this.poolVideoTexture.colorSpace = THREE.SRGBColorSpace;
      this.disposables.push(this.poolVideoTexture);
    }
    if (!this.screenMaterial) return;
    this.poolVideoOn = on;
    this.screenMaterial.map = on ? this.poolVideoTexture : this.target.texture;
    this.screenMaterial.needsUpdate = true;
    if (this.overlayEl) this.overlayEl.object3D.visible = !on;
    if (on) {
      if (this.poolVideo.paused) this.poolVideo.play().catch(() => {});
    } else {
      this.poolVideo?.pause();
    }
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
