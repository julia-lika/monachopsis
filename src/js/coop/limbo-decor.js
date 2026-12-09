// Decoração dreamcore do quarto do limbo, montada como o quarto de referência
// (artifact "Quarto dos olhos 3D"): paredes de céu cobalto com nuvens, olhos
// enormes animados, forro de placas com duas luminárias, carpete azul-marinho
// com estrelas coloridas, rodapé azul, porta para o vazio xadrez ao lado da
// janela, escorregador, três balões, bola vermelha e quadro sorridente. Pela
// janela continua a paisagem de grama e céu se fechando (angel-limbo.js,
// models/limbo-wall.glb). Também tem a placa e as setas da janela e o filtro VHS.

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

// Sombra cinza-azulada por baixo da nuvem (dá volume, como no quadro de referência).
function cloudShadow(ctx, x, y, size, random) {
  for (let i = 0; i < 7; i += 1) {
    const dx = (i - 3) * size * 0.32 + (random() - 0.5) * size * 0.15;
    const dy = -Math.sin((i / 6) * Math.PI) * size * 0.28 + (random() - 0.5) * size * 0.08;
    const r = size * (0.32 + random() * 0.14);
    const g = ctx.createRadialGradient(x + dx, y + dy, r * 0.1, x + dx, y + dy, r);
    g.addColorStop(0, 'rgba(140, 155, 200, 0.45)');
    g.addColorStop(1, 'rgba(140, 155, 200, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
    ctx.fill();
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
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3f63c0');
    grad.addColorStop(0.5, '#6d93dc');
    grad.addColorStop(1, '#3f63c0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Nuvens que atravessam a borda são desenhadas dos dois lados (sem emenda).
    for (let i = 0; i < 6; i += 1) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const size = 70 + Math.random() * 70;
      const seed = Math.floor(Math.random() * 233280);
      [-w, 0, w].forEach((sx) => [-h, 0, h].forEach((sy) => {
        cloudShadow(ctx, x + sx, y + sy + size * 0.18, size, seeded(seed));
        cloud(ctx, x + sx, y + sy, size, 0.85, seeded(seed));
      }));
    }
    // Pincelada leve, para parecer tinta.
    for (let i = 0; i < 1400; i += 1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.05})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 14, 1);
    }
  }, true);
}

export function carpetTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#262b66';
    ctx.fillRect(0, 0, w, h);
    const fibers = ['#1b1f4f', '#333a80', '#3b2f6e', '#202a5c', '#46408a'];
    for (let i = 0; i < 26000; i += 1) {
      ctx.globalAlpha = 0.25 + Math.random() * 0.55;
      ctx.fillStyle = fibers[i % fibers.length];
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.5, 1 + Math.random() * 1.5);
    }
    // Estrelas de cinco pontas em seis cores, repetidas do outro lado de cada borda.
    const colors = ['#c9443f', '#d9b23c', '#3f9a5c', '#3c8fc0', '#b45cc4', '#d9783a'];
    ctx.globalAlpha = 0.78;
    for (let i = 0; i < 22; i += 1) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 9 + Math.random() * 12;
      const rot = Math.random() * 7;
      ctx.fillStyle = colors[i % colors.length];
      [-w, 0, w].forEach((sx) => [-h, 0, h].forEach((sy) => {
        ctx.beginPath();
        for (let k = 0; k < 10; k += 1) {
          const a = rot - Math.PI / 2 + (k * Math.PI) / 5;
          const rr = k % 2 ? r * 0.45 : r;
          ctx.lineTo(x + sx + Math.cos(a) * rr, y + sy + Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
      }));
    }
    ctx.globalAlpha = 1;
  }, true);
}

// Forro de placas (0,6 m) branco-amarelado.
export function ceilingTexture() {
  return canvasTexture(128, 128, (ctx, w) => {
    ctx.fillStyle = '#bdb9ae';
    ctx.fillRect(0, 0, w, w);
    const specks = ['#8f8b80', '#a29e93', '#d4d0c5'];
    for (let i = 0; i < 1400; i += 1) {
      ctx.fillStyle = specks[i % 3];
      ctx.fillRect(Math.random() * w, Math.random() * w, 1, 1);
    }
    ctx.strokeStyle = '#7f7b72';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, w, w);
    ctx.strokeStyle = '#dcd8cc';
    ctx.lineWidth = 1;
    ctx.strokeRect(3, 3, w - 6, w - 6);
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

// Olhos animados (GIF "eyes" de doombringer64, DeviantArt), virados numa folha
// de 6x10 quadros, recortando só um olho de cada quadro. Cada olho na parede toca a animação com a sua própria fase.
const EYE_ASPECT = 108 / 72;
const EYE_COLS = 6;
const EYE_ROWS = 10;
const EYE_FRAMES = 60;
const EYE_FRAME_MS = 50;
let eyeSheet = null;
function eyeMaterial() {
  if (!eyeSheet) {
    eyeSheet = new THREE.TextureLoader().load('assets/textures/limbo/olho-gif.webp?v=1');
    if ('colorSpace' in eyeSheet) eyeSheet.colorSpace = THREE.SRGBColorSpace;
    eyeSheet.minFilter = THREE.LinearFilter;
    eyeSheet.generateMipmaps = false;
  }
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      map: { value: eyeSheet },
      cell: { value: new THREE.Vector2() },
    }]),
    fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform sampler2D map; uniform vec2 cell; varying vec2 vUv;
      void main() {
        vec2 uv = (cell + clamp(vUv, 0.003, 0.997)) / vec2(${EYE_COLS}.0, ${EYE_ROWS}.0);
        vec4 c = texture2D(map, uv);
        if (c.a < 0.02) discard;
        gl_FragColor = c;
        #include <colorspace_fragment>
        #include <fog_fragment>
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
  // Rodapé azul-escuro.
  const trim = lambert(0x2b3a78);
  box(width, 0.1, 0.02, trim, 0, 0.05, back - 0.01);
  box(width, 0.1, 0.02, trim, 0, 0.05, front + 0.01);
  box(0.02, 0.1, depth, trim, -halfW + 0.01, 0.05, midZ);
  box(0.02, 0.1, depth, trim, halfW - 0.01, 0.05, midZ);

  // Carpete de estrelas e forro de placas com duas luminárias fluorescentes.
  const carpet = carpetTexture();
  carpet.repeat.set(width / 2, depth / 2);
  plane(width, depth, new THREE.MeshLambertMaterial({ map: carpet }), 0, 0, midZ, 0, -Math.PI / 2);
  const ceiling = ceilingTexture();
  ceiling.repeat.set(width / 0.6, depth / 0.6);
  plane(width, depth, new THREE.MeshLambertMaterial({ map: ceiling, emissive: 0xffffff, emissiveMap: ceiling, emissiveIntensity: 0.18 }), 0, height, midZ, 0, Math.PI / 2);
  const panelMat = new THREE.MeshBasicMaterial({ map: panelTexture(), fog: false });
  const flickerMat = panelMat.clone();
  let flicker = 0;
  const lights = [];
  [[0.1, 0.05], [0.7, 1.55]].forEach(([x, z], i) => {
    plane(0.62, 1.24, i === 1 ? flickerMat : panelMat, x, height - 0.005, z, 0, Math.PI / 2);
    const light = new THREE.PointLight(0xfff1d2, 0.9, 5.5, 1.6);
    light.position.set(x, height - 0.3, z);
    group.add(light);
    lights.push(light);
  });

  // Porta para o vazio na parede da frente, à direita da janela (como no quadro).
  const doorW = 1.0;
  const doorH = 2.15;
  const doorX = 1.72;
  plane(doorW, doorH, new THREE.MeshBasicMaterial({ map: voidTexture(), fog: false }), doorX, doorH / 2, front + 0.012);
  const jamb = lambert(0x8e8790);
  box(0.09, doorH, 0.22, jamb, doorX - doorW / 2 - 0.045, doorH / 2, front + 0.08);
  box(0.09, doorH, 0.22, jamb, doorX + doorW / 2 + 0.045, doorH / 2, front + 0.08);
  box(doorW + 0.18, 0.09, 0.22, jamb, doorX, doorH + 0.045, front + 0.08);

  // Olhos enormes nas paredes, se mexendo (animação do GIF): o gigante na
  // parede esquerda, um acima da porta e um baixinho na parede direita, como
  // no quadro; mais dois atrás do jogador.
  const eyes = [];
  const addEye = (w, x, y, z, ry, seed) => {
    const mesh = plane(w, w / EYE_ASPECT, eyeMaterial(), x, y, z, ry);
    mesh.position.add(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(0.012));
    mesh.renderOrder = 5;
    eyes.push({ mesh, phase: Math.floor(seed * 13.7) % EYE_FRAMES });
  };
  addEye(1.9, -halfW, 2.25, -0.05, Math.PI / 2, 0);
  addEye(0.9, 2.0, 2.68, front, 0, 1);
  addEye(0.85, halfW, 0.72, -0.35, -Math.PI / 2, 2);
  addEye(0.8, 0.9, 2.3, back, Math.PI, 3);
  addEye(0.75, -halfW, 2.0, 1.75, Math.PI / 2, 4);

  // Quadro sorridente na parede direita.
  box(0.03, 1.0, 0.8, lambert(0x8d7f55), halfW - 0.02, 1.6, 0.75);
  plane(0.78, 0.98, new THREE.MeshLambertMaterial({ map: smilePaintingTexture() }), halfW - 0.04, 1.6, 0.75, -Math.PI / 2);

  // Sombra de contato (reaproveitada no escorregador e na bola).
  const shadowTex = canvasTexture(64, 64, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(0, 0, 10, 0.6)');
    g.addColorStop(1, 'rgba(0, 0, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  });
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });

  // Escorregador de parquinho no canto da frente à esquerda, sob o olho
  // gigante: modelo "Slide PlayGround" (vaedskalw, CC BY 4.0), reduzido para o Quest.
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
    slide.position.set(-halfW + 0.12 + footprint.x / 2, 0, front + 0.12 + footprint.z / 2);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(footprint.x * 1.5, footprint.z * 1.3), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.006;
    slide.add(shadow);
  });

  // Três balões (azul, vermelho, amarelo) flutuando no meio-direita do
  // quarto, com os barbantes juntos num nó solto no ar.
  const balloons = [];
  const stringMat = new THREE.LineBasicMaterial({ color: 0xd9d6cf });
  const knot = new THREE.Vector3(1.6, 1.25, 1.1);
  [[0x2d50c8, -0.26, -0.04, 0], [0xc4222a, 0.05, 0.24, -0.1], [0xe0b52a, 0.3, -0.06, 0.06]].forEach(([color, dx, dy, dz], i) => {
    const x = 1.5 + dx;
    const y = 2.4 + dy;
    const z = 1.15 + dz;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.1, shininess: 110, specular: 0x777777 }));
    mesh.scale.set(1, 1.18, 1);
    add(mesh, x, y, z);
    const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y - 0.26, z), new THREE.Vector3((x + knot.x) / 2 + 0.03, (y + knot.y) / 2, (z + knot.z) / 2), knot]);
    group.add(new THREE.Line(geometry, stringMat));
    balloons.push({ mesh, geometry, x, y, z, phase: i * 1.7 });
  });

  // Bola vermelha grande em primeiro plano, com sombra no carpete.
  add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 20), new THREE.MeshPhongMaterial({ color: 0xc41f1a, shininess: 70, specular: 0x555555 })), -1.3, 0.34, -0.3);
  plane(1.0, 1.0, shadowMat, -1.3, 0.006, -0.3, 0, -Math.PI / 2);

  // Sinalização da janela: placa abaixo dela e setas no carpete. Enquanto o
  // labirinto não foi resolvido, a placa avisa que é por ali; quando a janela
  // abre, tudo acende em amarelo e as setas correm até ela.
  const sign = signTexture();
  const signMat = new THREE.MeshBasicMaterial({ map: sign.texture, transparent: true, fog: false });
  const signMesh = plane(1.1, 0.28, signMat, 0, 0.36, front + 0.03);
  signMesh.renderOrder = 6;
  const chevronMat = new THREE.MeshBasicMaterial({ map: chevronTexture(), transparent: true, depthWrite: false, fog: false, color: 0xffe14a });
  const chevrons = [0, 1, 2].map((i) => {
    const mesh = plane(0.5, 0.32, chevronMat.clone(), 0, 0.012, front + 0.45 + i * 0.42, 0, -Math.PI / 2);
    mesh.visible = false;
    return mesh;
  });
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(board + 0.5, board + 0.5),
    new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, color: 0xffd84a }),
  );
  glow.position.set(0, boardY, front + 0.05);
  glow.visible = false;
  group.add(glow);
  let open = false;

  return {
    setOpen(value) {
      open = value;
      sign.draw(value);
      chevrons.forEach((mesh) => { mesh.visible = value; });
      glow.visible = value;
    },
    update(time) {
      const now = performance.now();
      balloons.forEach((b) => {
        const y = b.y + Math.sin(time / 900 + b.phase) * 0.04;
        const x = b.x + Math.sin(time / 1300 + b.phase) * 0.03;
        b.mesh.position.set(x, y, b.z);
        const pos = b.geometry.attributes.position;
        pos.setXYZ(0, x, y - 0.26, b.z);
        pos.needsUpdate = true;
      });
      eyes.forEach((eye) => {
        const frame = (Math.floor(now / EYE_FRAME_MS) + eye.phase) % EYE_FRAMES;
        eye.mesh.material.uniforms.cell.value.set(frame % EYE_COLS, EYE_ROWS - 1 - Math.floor(frame / EYE_COLS));
      });
      if (open) {
        // Setas acendem em sequência, do jogador para a janela.
        chevrons.forEach((mesh, i) => {
          const k = ((now / 450 - (2 - i) * 0.33) % 1 + 1) % 1;
          mesh.material.opacity = 0.25 + 0.75 * Math.max(0, 1 - k * 1.6);
        });
        glow.material.opacity = 0.55 + Math.sin(now / 260) * 0.3;
        signMat.opacity = 0.75 + Math.sin(now / 260) * 0.25;
      } else {
        signMat.opacity = 0.85;
      }
      // Uma das luminárias pisca de vez em quando.
      if (flicker <= 0 && Math.random() < 0.004) flicker = 12;
      if (flicker > 0) {
        flicker -= 1;
        const dim = Math.random() < 0.5;
        flickerMat.color.setScalar(dim ? 0.55 : 1);
        lights[1].intensity = dim ? 0.2 : 0.9;
      } else {
        flickerMat.color.setScalar(1);
        lights[1].intensity = 0.9;
      }
    },
  };
}

// Difusor da luminária: quadriculado fino sobre branco-quente, moldura cinza.
function panelTexture() {
  return canvasTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#fffbe9';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(170, 160, 130, 0.3)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 6) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 6) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = '#a8a395';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, w, h);
  });
}

// Placa pintada à mão abaixo da janela.
function signTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
  const draw = (open) => {
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = open ? '#e8d54a' : '#fffbe9';
    ctx.strokeStyle = open ? '#1b1708' : '#2b3a78';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(6, 6, 500, 116, 26) : ctx.rect(6, 6, 500, 116);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = open ? '#1b1708' : '#2b3a78';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(open ? 'ATRAVESSE A JANELA' : 'SAÍDA PELA JANELA', 256, 54);
    // Setinhas apontando para cima (para a janela), dos dois lados do texto.
    [30, 482].forEach((x) => {
      ctx.beginPath();
      ctx.moveTo(x - 16, 66);
      ctx.lineTo(x, 36);
      ctx.lineTo(x + 16, 66);
      ctx.closePath();
      ctx.fill();
    });
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(open ? 'ela abriu: pode passar' : 'leve o anjo até a flor para abrir', 256, 96);
    texture.needsUpdate = true;
  };
  draw(false);
  return { texture, draw };
}

// Seta (chevron) pintada no carpete apontando para a janela.
function chevronTexture() {
  return canvasTexture(128, 80, (ctx, w, h) => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(18, h - 16);
    ctx.lineTo(w / 2, 16);
    ctx.lineTo(w - 18, h - 16);
    ctx.stroke();
  });
}

// Brilho quadrado e macio em volta da janela aberta.
function glowTexture() {
  return canvasTexture(128, 128, (ctx, w) => {
    const img = ctx.createImageData(w, w);
    for (let y = 0; y < w; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const dx = Math.max(0, Math.abs(x - w / 2 + 0.5) - w * 0.36);
        const dy = Math.max(0, Math.abs(y - w / 2 + 0.5) - w * 0.36);
        const inside = Math.abs(x - w / 2) < w * 0.36 && Math.abs(y - w / 2) < w * 0.36;
        const a = inside ? 0 : Math.max(0, 1 - Math.hypot(dx, dy) / (w * 0.14));
        const i = (y * w + x) * 4;
        img.data[i] = 255;
        img.data[i + 1] = 255;
        img.data[i + 2] = 255;
        img.data[i + 3] = Math.round(a * a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

// Efeito de fita VHS preso na frente da câmera (funciona igual no VR, sem
// pós-processamento): linhas de varredura, granulado, uma faixa de tracking
// que desce pela tela, tremidinha de cor e vinheta. É um único quadrado
// transparente com shader barato, para continuar leve no Quest.
export function createVhsOverlay() {
  const material = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float t; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec2 uv = vUv;
        float y = gl_FragCoord.y;
        float scan = 0.5 + 0.5 * sin(y * 1.6);
        float grain = hash(floor(gl_FragCoord.xy * 0.5) + fract(t * 7.3) * 91.0);
        float band = fract(-t * 0.07);
        float inBand = smoothstep(0.02, 0.0, abs(uv.y - (0.3 + band * 0.4)));
        float line = step(0.997, hash(vec2(floor(uv.y * 600.0), floor(t * 12.0))));
        vec2 c = uv - 0.5;
        float vig = smoothstep(0.1, 0.27, length(c * vec2(1.0, 1.15)));
        vec3 col = vec3(0.05, 0.02, 0.09);
        float a = 0.05 * scan + vig * 0.6;
        col = mix(col, vec3(0.9, 0.88, 1.0), inBand * 0.6 + line * 0.5);
        a += inBand * (0.06 + grain * 0.1) + line * 0.18;
        col = mix(col, vec3(grain), 0.25 * (1.0 - vig));
        a += (grain - 0.5) * 0.05;
        float tint = sin(t * 1.3 + uv.y * 3.0);
        col += vec3(0.05 * tint, 0.0, -0.05 * tint);
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.75));
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.position.set(0, 0, -0.2);
  mesh.renderOrder = 990;
  mesh.frustumCulled = false;
  // "PLAY ▶" no canto de cima, dentro do campo de visão também no VR.
  const label = canvasTexture(256, 64, (ctx) => {
    ctx.font = 'bold 40px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 0, 60, 0.6)';
    ctx.fillText('PLAY ▶', 14, 34);
    ctx.fillStyle = 'rgba(0, 200, 255, 0.6)';
    ctx.fillText('PLAY ▶', 6, 34);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PLAY ▶', 10, 34);
  });
  const play = new THREE.Mesh(new THREE.PlaneGeometry(0.048, 0.012), new THREE.MeshBasicMaterial({ map: label, transparent: true, opacity: 0.8, depthTest: false, depthWrite: false, fog: false }));
  play.position.set(-0.1, 0.075, 0.001);
  play.renderOrder = 991;
  mesh.add(play);
  return {
    attach(camera) { if (camera && mesh.parent !== camera) camera.add(mesh); },
    detach() { mesh.parent?.remove(mesh); },
    update(time) {
      material.uniforms.t.value = time / 1000;
      play.visible = Math.floor(time / 900) % 4 !== 3;
    },
  };
}
