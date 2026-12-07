// Decoração dreamcore do quarto do limbo, toda feita em código (canvas e formas
// simples): paredes azul-céu com nuvens pintadas, olhos enormes que seguem o
// jogador, forro com luminárias fluorescentes, carpete azul com estrelas,
// balões, escorregador de parquinho, pôster sorridente, TV de tubo com
// estática, nuvens no chão e, pela janela, um chão quadriculado sob o céu roxo
// com uma porta acesa ao longe.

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

function checkerTexture() {
  return canvasTexture(128, 128, (ctx, w) => {
    ctx.fillStyle = '#f4f0ff';
    ctx.fillRect(0, 0, w, w);
    ctx.fillStyle = '#1a1424';
    ctx.fillRect(0, 0, w / 2, w / 2);
    ctx.fillRect(w / 2, w / 2, w / 2, w / 2);
  }, true);
}

// Céu roxo com nuvens, visto pela janela.
export function purpleSkyTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2b1660');
    g.addColorStop(0.45, '#7a4fc4');
    g.addColorStop(0.8, '#d9a4e8');
    g.addColorStop(1, '#ffd6ec');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i += 1) {
      ctx.fillStyle = `rgba(255, 245, 255, ${0.3 + Math.random() * 0.6})`;
      ctx.fillRect(Math.random() * w, Math.random() * h * 0.4, 2, 2);
    }
    for (let i = 0; i < 9; i += 1) {
      cloud(ctx, Math.random() * w, h * (0.45 + Math.random() * 0.45), 50 + Math.random() * 60, 0.55);
    }
  });
}

function smileyTexture() {
  return canvasTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#fbf6e6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffd21f';
    ctx.beginPath();
    ctx.arc(w / 2, 140, 100, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2a1a00';
    ctx.stroke();
    ctx.fillStyle = '#2a1a00';
    ctx.beginPath();
    ctx.ellipse(w / 2 - 34, 115, 10, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(w / 2 + 34, 115, 10, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(w / 2, 145, 58, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
    ctx.font = 'bold 30px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3a6fd0';
    ctx.fillText('VOCÊ ESTÁ', w / 2, 275);
    ctx.fillText('SEGURO AQUI', w / 2, 305);
    // Papel envelhecido.
    for (let i = 0; i < 900; i += 1) {
      ctx.fillStyle = `rgba(140, 110, 60, ${Math.random() * 0.08})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  });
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

// Olho realista desenhado num canvas: a íris acompanha (ox, oy) em -1..1 e
// a pálpebra fecha com `lid` (0 aberto, 1 fechado).
function drawEye(ctx, w, h, ox, oy, lid, iris) {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const ew = w * 0.46;
  const eh = h * 0.4 * (1 - lid * 0.96);
  const almond = () => {
    ctx.beginPath();
    ctx.moveTo(cx - ew, cy);
    ctx.bezierCurveTo(cx - ew * 0.5, cy - eh * 1.25, cx + ew * 0.5, cy - eh * 1.25, cx + ew, cy);
    ctx.bezierCurveTo(cx + ew * 0.5, cy + eh * 1.05, cx - ew * 0.5, cy + eh * 1.05, cx - ew, cy);
    ctx.closePath();
  };
  // Pele em volta (sombra da órbita).
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, (h * 0.48) / (ew * 1.06));
  const skin = ctx.createRadialGradient(0, 0, ew * 0.4, 0, 0, ew * 1.06);
  skin.addColorStop(0, 'rgba(232, 180, 170, 0.95)');
  skin.addColorStop(0.7, 'rgba(214, 160, 156, 0.55)');
  skin.addColorStop(1, 'rgba(214, 160, 156, 0)');
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 0, ew * 1.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Dobra da pálpebra de cima.
  ctx.strokeStyle = 'rgba(120, 70, 70, 0.45)';
  ctx.lineWidth = w * 0.012;
  ctx.beginPath();
  ctx.moveTo(cx - ew * 0.85, cy - h * 0.12);
  ctx.quadraticCurveTo(cx, cy - h * 0.5 - eh * 0.2, cx + ew * 0.85, cy - h * 0.12);
  ctx.stroke();
  if (eh > 1) {
    ctx.save();
    almond();
    ctx.clip();
    const sclera = ctx.createRadialGradient(cx, cy, ew * 0.1, cx, cy, ew);
    sclera.addColorStop(0, '#fffdfb');
    sclera.addColorStop(0.7, '#f2e6e2');
    sclera.addColorStop(1, '#c99a98');
    ctx.fillStyle = sclera;
    ctx.fillRect(0, 0, w, h);
    // Veias.
    ctx.strokeStyle = 'rgba(200, 40, 50, 0.35)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 10; i += 1) {
      const side = i % 2 ? 1 : -1;
      let x = cx + side * ew * 0.95;
      let y = cy + (((i * 37) % 11) / 11 - 0.5) * eh;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k += 1) {
        x -= side * ew * 0.12;
        y += Math.sin(i * 3 + k * 2) * eh * 0.12;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const ir = h * 0.3;
    const ix = cx + ox * ew * 0.42;
    const iy = cy + oy * eh * 0.35;
    const g = ctx.createRadialGradient(ix, iy, ir * 0.2, ix, iy, ir);
    g.addColorStop(0, iris[0]);
    g.addColorStop(0.7, iris[1]);
    g.addColorStop(1, '#141018');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ix, iy, ir, 0, Math.PI * 2);
    ctx.fill();
    // Fibras da íris.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 40; k += 1) {
      const a = (k / 40) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ix + Math.cos(a) * ir * 0.38, iy + Math.sin(a) * ir * 0.38);
      ctx.lineTo(ix + Math.cos(a) * ir * 0.92, iy + Math.sin(a) * ir * 0.92);
      ctx.stroke();
    }
    ctx.fillStyle = '#050307';
    ctx.beginPath();
    ctx.arc(ix, iy, ir * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(ix - ir * 0.32, iy - ir * 0.36, ir * 0.16, ir * 0.11, -0.5, 0, Math.PI * 2);
    ctx.fill();
    // Sombra da pálpebra sobre o olho.
    const shade = ctx.createLinearGradient(0, cy - eh, 0, cy);
    shade.addColorStop(0, 'rgba(60, 20, 30, 0.45)');
    shade.addColorStop(1, 'rgba(60, 20, 30, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, cy);
    ctx.restore();
  }
  // Contorno e cílios.
  almond();
  ctx.strokeStyle = '#3a1c1c';
  ctx.lineWidth = w * 0.012;
  ctx.stroke();
  ctx.strokeStyle = '#120808';
  ctx.lineWidth = w * 0.006;
  for (let k = 1; k < 18; k += 1) {
    const t = k / 18;
    const x = cx - ew + t * ew * 2;
    const y = cy - eh * 0.94 * Math.sin(t * Math.PI) - (1 - Math.sin(t * Math.PI)) * 0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (t - 0.5) * w * 0.05, y - h * 0.08, x + (t - 0.5) * w * 0.09, y - h * 0.12);
    ctx.stroke();
  }
}

const IRIS_COLORS = [['#7fd0ff', '#2a6fb0'], ['#b7e06a', '#4a7a2a'], ['#d9a36a', '#6a3a1a'], ['#c8a0ff', '#5a3a9a']];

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
  [[-1.2, 0.0], [1.2, 0.0], [-1.2, 1.5], [1.2, 1.5], [0, 0.75]].forEach(([x, z]) => {
    plane(0.56, 1.16, panelMat, x, height - 0.005, z, 0, Math.PI / 2);
  });

  // Olhos enormes nas paredes, que seguem o jogador e piscam.
  const eyes = [];
  const addEye = (w, x, y, z, ry, seed) => {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 192;
    const texture = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = plane(w, w / 2, new THREE.MeshLambertMaterial({ map: texture, transparent: true, alphaTest: 0.02 }), x, y, z, ry);
    mesh.position.add(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(0.012));
    const eye = { mesh, canvas, ctx: canvas.getContext('2d'), texture, iris: IRIS_COLORS[seed % IRIS_COLORS.length], ox: 0, oy: 0, lid: 0, blinkAt: 2000 + seed * 1700, drawn: null };
    drawEye(eye.ctx, 384, 192, 0, 0, 0, eye.iris);
    texture.needsUpdate = true;
    eyes.push(eye);
  };
  addEye(0.95, -1.62, 2.05, front, 0, 0);
  addEye(0.95, 1.62, 2.05, front, 0, 1);
  addEye(1.6, 0, 2.3, back, Math.PI, 2);
  addEye(1.2, -halfW, 1.9, 0.5, Math.PI / 2, 3);
  addEye(1.0, halfW, 2.2, 1.7, -Math.PI / 2, 1);

  // Pôster sorridente e quadro do arco-íris.
  plane(0.5, 0.62, new THREE.MeshLambertMaterial({ map: smileyTexture() }), halfW - 0.01, 1.55, -0.2, -Math.PI / 2);
  box(0.03, 0.66, 0.92, lambert(0xf2e6c8), -halfW + 0.02, 1.45, 1.75);
  plane(0.84, 0.6, new THREE.MeshLambertMaterial({ map: paintingTexture() }), -halfW + 0.04, 1.45, 1.75, Math.PI / 2);

  // Escorregador de parquinho no canto do fundo à esquerda.
  const red = lambert(0xe8423a);
  const yellow = lambert(0xffcf2e);
  const blue = lambert(0x3a7de8);
  const sx = -1.75;
  const sz = 1.9;
  [[-0.28, -0.22], [0.28, -0.22], [-0.28, 0.22], [0.28, 0.22]].forEach(([dx, dz]) => box(0.06, 1.25, 0.06, blue, sx + dx, 0.625, sz + dz));
  box(0.66, 0.06, 0.54, yellow, sx, 1.2, sz);
  box(0.66, 0.4, 0.04, yellow, sx, 1.42, sz + 0.25);
  for (let i = 1; i < 5; i += 1) box(0.56, 0.035, 0.04, blue, sx, i * 0.24, sz + 0.25);
  const ramp = Math.atan2(1.2, 1.5);
  const rampLen = Math.hypot(1.2, 1.5);
  const slide = box(0.52, 0.04, rampLen, red, sx + 0.1, 0.62, sz - 0.24 - 0.75);
  slide.rotation.x = -ramp;
  [-0.27, 0.27].forEach((dx) => {
    const rail = box(0.04, 0.14, rampLen, red, sx + 0.1 + dx, 0.68, sz - 0.24 - 0.75);
    rail.rotation.x = -ramp;
  });

  // Balões presos no chão, à frente e à esquerda.
  const balloons = [];
  const stringMat = new THREE.LineBasicMaterial({ color: 0xf5f5f5 });
  [[0xff4d6d, -2.1, -0.55, 2.1], [0xffd23f, -1.85, -0.75, 2.35], [0x4dabff, -2.2, -0.2, 1.9], [0xff8fd8, -1.6, -0.45, 2.2]].forEach(([color, x, z, y], i) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14), new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.15 }));
    mesh.scale.set(1, 1.18, 1);
    add(mesh, x, y, z);
    const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y - 0.2, z), new THREE.Vector3(-1.95, 0.02, -0.5)]);
    group.add(new THREE.Line(geometry, stringMat));
    balloons.push({ mesh, geometry, x, y, z, phase: i * 1.7 });
  });

  // Bola vermelha esquecida e nuvens fofas no chão.
  add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), lambert(0xff3b4e)), 0.9, 0.13, 1.6);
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

  // Pela janela: chão quadriculado sem fim sob o céu roxo, e uma porta acesa.
  const skyMat = new THREE.MeshBasicMaterial({ map: purpleSkyTexture(), fog: false });
  plane(14, 7, skyMat, 0, boardY + 1, front - 6);
  const checker = checkerTexture();
  checker.repeat.set(10, 7);
  plane(14, 6, new THREE.MeshBasicMaterial({ map: checker, fog: false, color: 0xd8c8ff }), 0, 0.001, front - 3, 0, -Math.PI / 2);
  const doorFrame = new THREE.MeshBasicMaterial({ color: 0xfaf6ff, fog: false });
  const doorX = 0.7;
  const doorZ = front - 4.2;
  plane(0.9, 1.9, new THREE.MeshBasicMaterial({ color: 0xfff1c4, fog: false }), doorX, 0.95, doorZ);
  plane(0.1, 2.0, doorFrame, doorX - 0.5, 1.0, doorZ + 0.01);
  plane(0.1, 2.0, doorFrame, doorX + 0.5, 1.0, doorZ + 0.01);
  plane(1.1, 0.1, doorFrame, doorX, 1.95, doorZ + 0.01);

  const tmp = new THREE.Vector3();
  let staticAt = 0;
  return {
    skyMat,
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
          tx = Math.max(-1, Math.min(1, (tmp.x / len) * 1.8));
          ty = Math.max(-1, Math.min(1, (-tmp.y / len) * 1.8));
        }
        eye.ox += (tx - eye.ox) * 0.08;
        eye.oy += (ty - eye.oy) * 0.08;
        if (!eye.blinking && now > eye.blinkAt) {
          eye.blinking = true;
          eye.lastBlink = now;
          eye.blinkAt = now + 2500 + Math.random() * 4500;
        }
        const phase = (now - (eye.lastBlink || 0)) / 220;
        if (eye.blinking && phase >= 1) eye.blinking = false;
        eye.lid = eye.blinking ? Math.sin(phase * Math.PI) : 0;
        const key = `${eye.ox.toFixed(2)}|${eye.oy.toFixed(2)}|${eye.lid.toFixed(2)}`;
        if (key !== eye.drawn) {
          eye.drawn = key;
          drawEye(eye.ctx, 384, 192, eye.ox, eye.oy, eye.lid, eye.iris);
          eye.texture.needsUpdate = true;
        }
      });
    },
  };
}
