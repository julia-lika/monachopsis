// Decoração dreamcore do quarto do limbo, toda feita em código (canvas e formas
// simples): paredes azul-céu com nuvens pintadas, olhos enormes que seguem o
// jogador, forro com luminárias fluorescentes, carpete azul com estrelas,
// balões, escorregador de parquinho, pôster sorridente, TV de tubo com
// estática e nuvens no chão. Pela janela fica a parede dreamcore
// (angel-limbo.js, models/limbo-wall.glb).

function canvasTexture(width, height, draw, repeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  return texture;
}

function puff(ctx, x, y, r, alpha = 0.9) {
  const g = ctx.createRadialGradient(x, y - r * 0.2, r * 0.1, x, y, r);
  g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  g.addColorStop(0.6, `rgba(250, 252, 255, ${alpha * 0.75})`);
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function cloud(ctx, x, y, size, alpha, random = Math.random) {
  for (let i = 0; i < 7; i += 1) {
    const dx = (i - 3) * size * 0.32 + (random() - 0.5) * size * 0.15;
    const dy = -Math.sin((i / 6) * Math.PI) * size * 0.28 + (random() - 0.5) * size * 0.08;
    puff(ctx, x + dx, y + dy, size * (0.32 + random() * 0.14), alpha);
  }
}

// Sorteio repetível: a mesma nuvem é desenhada igual em cada borda do azulejo.
function seeded(seed) {
  let value = seed;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

// Parede azul-céu com nuvens pintadas (repete a cada ~2,4 m).
export function skyWallTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#8cc8ee';
    ctx.fillRect(0, 0, w, h);
    // Nuvens que atravessam a borda são desenhadas dos dois lados (sem emenda).
    for (let i = 0; i < 6; i += 1) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const size = 70 + Math.random() * 70;
      const seed = Math.floor(Math.random() * 233280);
      [-w, 0, w].forEach((sx) => [-h, 0, h].forEach((sy) => cloud(ctx, x + sx, y + sy, size, 0.85, seeded(seed))));
    }
    // Pincelada leve, para parecer tinta.
    for (let i = 0; i < 1400; i += 1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.05})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 14, 1);
    }
  }, true);
}

export function carpetTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1f2c74';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i += 1) {
      ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '10, 14, 50' : '70, 90, 170'}, 0.25)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
    const colors = ['#ffd84a', '#ff7ab8', '#7fe3ff', '#ffffff', '#9cff8a'];
    for (let i = 0; i < 14; i += 1) {
      const x = 14 + Math.random() * (w - 28);
      const y = 14 + Math.random() * (h - 28);
      const r = 6 + Math.random() * 9;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      for (let k = 0; k < 10; k += 1) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const rr = k % 2 ? r * 0.45 : r;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
  }, true);
}

// Forro de placas (0,6 m) branco-amarelado.
export function ceilingTexture() {
  return canvasTexture(128, 128, (ctx, w) => {
    ctx.fillStyle = '#e9e4d2';
    ctx.fillRect(0, 0, w, w);
    for (let i = 0; i < 500; i += 1) {
      ctx.fillStyle = `rgba(120, 110, 90, ${Math.random() * 0.15})`;
      ctx.fillRect(Math.random() * w, Math.random() * w, 1, 1);
    }
    ctx.strokeStyle = '#b9b29c';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, w, w);
  }, true);
}

// Quadro: porta sozinha num campo verde sob o arco-íris.
function paintingTexture() {
  return canvasTexture(320, 240, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, '#79b8f0');
    sky.addColorStop(1, '#d6ecff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    const bands = ['#ff5a5a', '#ff9f43', '#ffe04a', '#5fd36b', '#4aa8ff', '#9a6bff'];
    ctx.lineWidth = 9;
    bands.forEach((color, i) => {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.75, 150 - i * 9, Math.PI, 0);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    cloud(ctx, 60, 50, 50, 0.9);
    cloud(ctx, 250, 70, 40, 0.9);
    const grass = ctx.createLinearGradient(0, h * 0.62, 0, h);
    grass.addColorStop(0, '#79d65c');
    grass.addColorStop(1, '#3f9a36');
    ctx.fillStyle = grass;
    ctx.fillRect(0, h * 0.62, w, h);
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(w / 2 - 22, h * 0.42, 44, 80);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(w / 2 - 16, h * 0.45, 32, 72);
    ctx.fillStyle = '#c99a3a';
    ctx.fillRect(w / 2 + 8, h * 0.6, 4, 4);
  });
}

// Olho fotográfico (a imagem que a Lika mandou), em duas camadas: a esclera
// presa na parede e a pupila que desliza por cima, cortada pelo contorno.
const EYE_ASPECT = 972 / 632;
let eyeTextures = null;
function eyeMaterial() {
  if (!eyeTextures) {
    const loader = new THREE.TextureLoader();
    const load = (url) => {
      const texture = loader.load(url);
      if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    };
    eyeTextures = {
      sclera: load('assets/textures/limbo/olho-esclera.webp?v=1'),
      pupil: load('assets/textures/limbo/olho-pupila.webp?v=1'),
    };
  }
  return new THREE.ShaderMaterial({
    uniforms: {
      sc: { value: eyeTextures.sclera },
      pu: { value: eyeTextures.pupil },
      off: { value: new THREE.Vector2() },
      lum: { value: 0.9 },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D sc; uniform sampler2D pu; uniform vec2 off; uniform float lum; varying vec2 vUv;
      void main() {
        vec4 s = texture2D(sc, vUv);
        if (s.a < 0.02) discard;
        vec2 q = vUv - off;
        float inside = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
        vec4 p = texture2D(pu, q) * inside;
        gl_FragColor = vec4(mix(s.rgb, p.rgb, p.a) * lum, s.a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}

// Quadro amarelo sorridente (moldura bege, vinheta e tracinhos no sorriso).
function smilePaintingTexture() {
  return canvasTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#bfae7d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e8d54a';
    ctx.fillRect(13, 13, w - 26, h - 26);
    const glow = ctx.createRadialGradient(w / 2, h / 2, 25, w / 2, h / 2, w * 0.78);
    glow.addColorStop(0, 'rgba(255, 250, 200, 0.25)');
    glow.addColorStop(1, 'rgba(90, 70, 0, 0.35)');
    ctx.fillStyle = glow;
    ctx.fillRect(13, 13, w - 26, h - 26);
    ctx.fillStyle = '#16130a';
    [0.36, 0.64].forEach((x) => {
      ctx.beginPath();
      ctx.ellipse(w * x, h * 0.36, 11, 24, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    const cx = w / 2;
    const cy = h * 0.47;
    const r = w * 0.3;
    ctx.strokeStyle = '#16130a';
    ctx.lineCap = 'round';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
    ctx.lineWidth = 7;
    [0.18 * Math.PI, 0.82 * Math.PI].forEach((a) => {
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(x - dx * 11, y - dy * 11);
      ctx.lineTo(x + dx * 11, y + dy * 11);
      ctx.stroke();
    });
    for (let i = 0; i < 3500; i += 1) {
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255, 255, 255, 0.08)' : 'rgba(90, 74, 16, 0.08)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  });
}

// O vazio visto pela porta: piso xadrez em perspectiva sumindo numa névoa
// roxa e um céu violeta com nuvens lilases.
function voidTexture() {
  return canvasTexture(256, 512, (ctx, w, h) => {
    const horizon = h * 0.52;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#07040f');
    sky.addColorStop(0.55, '#2b1440');
    sky.addColorStop(0.9, '#7a4590');
    sky.addColorStop(1, '#4a2463');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon);
    for (let i = 0; i < 5; i += 1) puff(ctx, Math.random() * w, horizon * (0.45 + Math.random() * 0.45), 30 + Math.random() * 40, 0.25);
    const img = ctx.getImageData(0, Math.floor(horizon), w, h - Math.floor(horizon));
    for (let y = 0; y < img.height; y += 1) {
      const dy = y + 1;
      const depth = 90 / dy;
      for (let x = 0; x < w; x += 1) {
        const wx = ((x - w / 2) * depth) / 60;
        const check = (Math.floor(wx) + Math.floor(depth)) % 2 === 0;
        const base = check ? [226, 221, 232] : [20, 16, 24];
        const fog = Math.min(1, depth / 14);
        const i = (y * w + x) * 4;
        img.data[i] = base[0] * (1 - fog) + 74 * fog;
        img.data[i + 1] = base[1] * (1 - fog) + 36 * fog;
        img.data[i + 2] = base[2] * (1 - fog) + 99 * fog;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, Math.floor(horizon));
  });
}

export function buildDreamcoreRoom(group, dims) {
  const { halfW, back, front, height, boardY, board } = dims;
  const width = halfW * 2;
  const depth = back - front;
  const midZ = (back + front) / 2;
  const add = (mesh, x, y, z, ry = 0, rx = 0) => {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    group.add(mesh);
    return mesh;
  };
  const plane = (w, h, material, x, y, z, ry = 0, rx = 0) => add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), material), x, y, z, ry, rx);
  const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const box = (w, h, d, material, x, y, z, ry = 0, rx = 0) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material), x, y, z, ry, rx);

  // Paredes azuis com nuvens.
  const sky = skyWallTexture();
  // left/bottom: canto do pedaço em metros, para as nuvens continuarem entre os pedaços.
  const wallMat = (w, h, left = 0, bottom = 0) => {
    const map = sky.clone();
    map.needsUpdate = true;
    map.repeat.set(w / 2.4, h / 2.4);
    map.offset.set(left / 2.4, bottom / 2.4);
    return new THREE.MeshLambertMaterial({ map, color: 0xffffff, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.32 });
  };
  plane(depth, height, wallMat(depth, height, 0.7), -halfW, height / 2, midZ, Math.PI / 2);
  plane(depth, height, wallMat(depth, height, 1.7), halfW, height / 2, midZ, -Math.PI / 2);
  plane(width, height, wallMat(width, height, 0.3), 0, height / 2, back, Math.PI);
  const half = board / 2 + 0.03;
  const bottom = boardY - half;
  const top = boardY + half;
  const side = halfW - half;
  plane(width, bottom, wallMat(width, bottom, 0, 0), 0, bottom / 2, front);
  plane(width, height - top, wallMat(width, height - top, 0, top), 0, (height + top) / 2, front);
  plane(side, top - bottom, wallMat(side, top - bottom, 0, bottom), -(half + side / 2), boardY, front);
  plane(side, top - bottom, wallMat(side, top - bottom, width - side, bottom), half + side / 2, boardY, front);
  // Rodapé branco.
  const trim = lambert(0xfdfaf2);
  box(width, 0.1, 0.02, trim, 0, 0.05, back - 0.01);
  box(width, 0.1, 0.02, trim, 0, 0.05, front + 0.01);
  box(0.02, 0.1, depth, trim, -halfW + 0.01, 0.05, midZ);
  box(0.02, 0.1, depth, trim, halfW - 0.01, 0.05, midZ);

  // Carpete de estrelas e forro com luminárias.
  const carpet = carpetTexture();
  carpet.repeat.set(width / 1.2, depth / 1.2);
  plane(width, depth, new THREE.MeshLambertMaterial({ map: carpet }), 0, 0, midZ, 0, -Math.PI / 2);
  const ceiling = ceilingTexture();
  ceiling.repeat.set(width / 0.6, depth / 0.6);
  plane(width, depth, new THREE.MeshLambertMaterial({ map: ceiling, emissive: 0xffffff, emissiveMap: ceiling, emissiveIntensity: 0.3 }), 0, height, midZ, 0, Math.PI / 2);
  const panelMat = new THREE.MeshBasicMaterial({ color: 0xfffbe8, fog: false });
  const flickerMat = panelMat.clone();
  let flicker = 0;
  [[-1.2, 0.0], [1.2, 0.0], [-1.2, 1.5], [1.2, 1.5], [0, 0.75]].forEach(([x, z], i) => {
    plane(0.56, 1.16, i === 3 ? flickerMat : panelMat, x, height - 0.005, z, 0, Math.PI / 2);
  });

  // Olhos enormes nas paredes (foto), que seguem o jogador e piscam.
  const eyes = [];
  const addEye = (w, x, y, z, ry, seed) => {
    const mesh = plane(w, w / EYE_ASPECT, eyeMaterial(), x, y, z, ry);
    mesh.position.add(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(0.012));
    mesh.renderOrder = 5;
    eyes.push({ mesh, ox: 0, oy: 0, lid: 0, blinkAt: 2000 + seed * 1700 });
  };
  addEye(1.9, -halfW, 2.05, 0.6, Math.PI / 2, 0);
  addEye(0.95, 1.35, 2.5, back, Math.PI, 1);
  addEye(0.85, halfW, 0.62, 0.55, -Math.PI / 2, 2);
  addEye(0.8, -1.75, 2.35, front, 0, 3);
  addEye(0.7, 1.8, 2.45, front, 0, 4);

  // Porta para o vazio na parede do fundo (só se vê; não dá para entrar).
  const doorW = 1.0;
  const doorH = 2.15;
  const doorX = -0.55;
  plane(doorW, doorH, new THREE.MeshBasicMaterial({ map: voidTexture(), fog: false }), doorX, doorH / 2, back - 0.012, Math.PI);
  const jamb = lambert(0x8e8790);
  box(0.09, doorH, 0.2, jamb, doorX - doorW / 2 - 0.045, doorH / 2, back - 0.08);
  box(0.09, doorH, 0.2, jamb, doorX + doorW / 2 + 0.045, doorH / 2, back - 0.08);
  box(doorW + 0.18, 0.09, 0.2, jamb, doorX, doorH + 0.045, back - 0.08);

  // Pôster sorridente e quadro do arco-íris.
  box(0.03, 0.8, 0.64, lambert(0x8d7f55), halfW - 0.02, 1.6, -0.25);
  plane(0.62, 0.78, new THREE.MeshLambertMaterial({ map: smilePaintingTexture() }), halfW - 0.04, 1.6, -0.25, -Math.PI / 2);
  box(0.03, 0.66, 0.92, lambert(0xf2e6c8), -halfW + 0.02, 1.45, 1.75);
  plane(0.84, 0.6, new THREE.MeshLambertMaterial({ map: paintingTexture() }), -halfW + 0.04, 1.45, 1.75, Math.PI / 2);

  // Escorregador de parquinho no canto do fundo à esquerda: modelo
  // "Slide PlayGround" (vaedskalw, CC BY 4.0), reduzido para o Quest.
  const slide = new THREE.Group();
  group.add(slide);
  new THREE.GLTFLoader().load('assets/models/limbo-escorregador.glb?v=1', (gltf) => {
    const model = gltf.scene;
    let bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    // Lado comprido ao longo da parede esquerda (eixo z).
    if (size.x > size.z) model.rotation.y = Math.PI / 2;
    model.scale.setScalar(1.45 / size.y);
    model.updateMatrixWorld(true);
    bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -bounds.min.y, -center.z);
    slide.add(model);
    const footprint = bounds.getSize(new THREE.Vector3());
    slide.position.set(-halfW + 0.12 + footprint.x / 2, 0, Math.min(back - 0.15 - footprint.z / 2, 1.3));
  });

  // Balões presos no chão, à frente e à esquerda.
  const balloons = [];
  const stringMat = new THREE.LineBasicMaterial({ color: 0xf5f5f5 });
  [[0xc4222a, -2.1, -0.55, 2.1], [0xe0b52a, -1.85, -0.75, 2.35], [0x2d50c8, -2.2, -0.2, 1.9], [0xff8fd8, -1.6, -0.45, 2.2]].forEach(([color, x, z, y], i) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14), new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.12, shininess: 90, specular: 0x666666 }));
    mesh.scale.set(1, 1.18, 1);
    add(mesh, x, y, z);
    const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y - 0.2, z), new THREE.Vector3(-1.95, 0.02, -0.5)]);
    group.add(new THREE.Line(geometry, stringMat));
    balloons.push({ mesh, geometry, x, y, z, phase: i * 1.7 });
  });

  // Bola vermelha esquecida e nuvens fofas no chão.
  // Bola vermelha grande em primeiro plano, com sombra no carpete.
  add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 20), new THREE.MeshPhongMaterial({ color: 0xc41f1a, shininess: 60, specular: 0x444444 })), 0.75, 0.3, 1.45);
  const shadowTex = canvasTexture(64, 64, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(0, 0, 10, 0.6)');
    g.addColorStop(1, 'rgba(0, 0, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  });
  plane(0.9, 0.9, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }), 0.75, 0.006, 1.45, 0, -Math.PI / 2);
  const cloudMat = lambert(0xffffff, { emissive: 0xc8d8ff, emissiveIntensity: 0.35 });
  [[2.05, 0.3], [1.6, -0.75], [-0.6, 2.05], [0.9, 2.1]].forEach(([x, z], c) => {
    for (let i = 0; i < 6; i += 1) {
      const r = 0.12 + ((i * 7 + c * 3) % 5) * 0.03;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), cloudMat);
      ball.scale.y = 0.7;
      add(ball, x + Math.cos(i * 1.3 + c) * 0.22, r * 0.55, z + Math.sin(i * 1.3 + c) * 0.16);
    }
  });

  // TV de tubo no chão, à direita, ligada na estática.
  const tvCanvas = document.createElement('canvas');
  tvCanvas.width = 96;
  tvCanvas.height = 72;
  const tvCtx = tvCanvas.getContext('2d');
  const tvImage = tvCtx.createImageData(96, 72);
  const tvTexture = new THREE.CanvasTexture(tvCanvas);
  tvTexture.magFilter = THREE.NearestFilter;
  const tx = 1.95;
  const tz = 1.15;
  box(0.6, 0.32, 0.5, lambert(0x8a6a48), tx, 0.16, tz, -0.5);
  const tv = new THREE.Group();
  tv.position.set(tx, 0.32 + 0.24, tz);
  tv.rotation.y = -Math.PI / 2 - 0.35;
  group.add(tv);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.46), lambert(0xd8d0c0));
  tv.add(shell);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.32), new THREE.MeshBasicMaterial({ map: tvTexture, fog: false }));
  screen.position.z = 0.232;
  tv.add(screen);
  const tvLight = new THREE.PointLight(0xc8d8ff, 0.5, 1.6, 1.6);
  tvLight.position.set(0, 0, 0.4);
  tv.add(tvLight);

  const tmp = new THREE.Vector3();
  let staticAt = 0;
  return {
    update(time, headLocal) {
      const now = performance.now();
      // Estática da TV.
      if (now - staticAt > 70) {
        staticAt = now;
        const data = tvImage.data;
        for (let i = 0; i < data.length; i += 4) {
          const v = Math.random() * 255;
          data[i] = v;
          data[i + 1] = v;
          data[i + 2] = v * 1.05;
          data[i + 3] = 255;
        }
        tvCtx.putImageData(tvImage, 0, 0);
        tvTexture.needsUpdate = true;
        tvLight.intensity = 0.35 + Math.random() * 0.3;
      }
      balloons.forEach((b) => {
        const y = b.y + Math.sin(time / 900 + b.phase) * 0.04;
        const x = b.x + Math.sin(time / 1300 + b.phase) * 0.03;
        b.mesh.position.set(x, y, b.z);
        const pos = b.geometry.attributes.position;
        pos.setXYZ(0, x, y - 0.2, b.z);
        pos.needsUpdate = true;
      });
      eyes.forEach((eye) => {
        let tx = 0;
        let ty = 0;
        if (headLocal) {
          eye.mesh.worldToLocal(tmp.copy(headLocal).applyMatrix4(group.matrixWorld));
          const len = Math.max(0.5, Math.hypot(tmp.x, tmp.y, tmp.z));
          tx = (tmp.x / len) * 1.5;
          ty = (tmp.y / len) * 1.7;
          const l = Math.hypot(tx, ty);
          if (l > 1) { tx /= l; ty /= l; }
        }
        eye.ox += (tx * 0.19 - eye.ox) * 0.12;
        eye.oy += (ty * 0.09 - eye.oy) * 0.12;
        eye.mesh.material.uniforms.off.value.set(eye.ox, eye.oy);
        if (!eye.blinking && now > eye.blinkAt) {
          eye.blinking = true;
          eye.lastBlink = now;
          eye.blinkAt = now + 2500 + Math.random() * 4500;
        }
        const phase = (now - (eye.lastBlink || 0)) / 220;
        if (eye.blinking && phase >= 1) eye.blinking = false;
        eye.mesh.scale.y = eye.blinking ? Math.max(0.06, 1 - Math.sin(phase * Math.PI)) : 1;
      });
      // Uma das luminárias pisca de vez em quando.
      if (flicker <= 0 && Math.random() < 0.004) flicker = 12;
      if (flicker > 0) {
        flicker -= 1;
        flickerMat.color.setScalar(Math.random() < 0.5 ? 0.45 : 1);
      } else {
        flickerMat.color.setScalar(1);
      }
    },
  };
}
