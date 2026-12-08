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

// Granulado de foto (preto e branco), gerado uma vez e reaproveitado.
let grainCanvas = null;
function grain() {
  if (grainCanvas) return grainCanvas;
  grainCanvas = document.createElement('canvas');
  grainCanvas.width = 256;
  grainCanvas.height = 256;
  const g = grainCanvas.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return grainCanvas;
}

let maskCv = null;
function maskCanvas(w, h) {
  if (!maskCv || maskCv.width !== w || maskCv.height !== h) {
    maskCv = document.createElement('canvas');
    maskCv.width = w;
    maskCv.height = h;
  }
  return maskCv;
}

// Olho fotográfico em preto e branco: esclera acinzentada, pupila enorme e
// escura com pontinhos de luz, borda escura recortada e granulado. A pupila
// acompanha (ox, oy) em -1..1 e a pálpebra fecha com `lid` (0 aberto, 1 fechado).
function drawEye(ctx, w, h, ox, oy, lid) {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const ew = w * 0.4;
  const open = 1 - lid * 0.97;
  const eh = h * 0.33 * open;
  const almond = (sx = 1, sy = 1) => {
    const aw = ew * sx;
    const ah = eh * sy;
    ctx.beginPath();
    // canto de dentro (esquerda) mais pontudo, como nas fotos
    ctx.moveTo(cx - aw, cy + ah * 0.12);
    ctx.bezierCurveTo(cx - aw * 0.75, cy - ah * 1.45, cx + aw * 0.55, cy - ah * 1.5, cx + aw, cy - ah * 0.05);
    ctx.bezierCurveTo(cx + aw * 0.7, cy + ah * 1.3, cx - aw * 0.6, cy + ah * 1.35, cx - aw, cy + ah * 0.12);
    ctx.closePath();
  };
  // Borda escura em volta (o recorte da foto), com as pontas esfumadas.
  ctx.save();
  ctx.filter = `blur(${Math.round(w * 0.012)}px)`;
  ctx.fillStyle = 'rgba(8, 8, 8, 0.95)';
  almond(1.08, open > 0.1 ? 1.28 : 1);
  if (open <= 0.1) {
    ctx.save();
    ctx.lineWidth = h * 0.06;
    ctx.strokeStyle = 'rgba(8, 8, 8, 0.95)';
    ctx.stroke();
    ctx.restore();
  }
  ctx.fill();
  ctx.restore();
  if (eh > 1.5) {
    ctx.save();
    almond();
    ctx.clip();
    // Esclera cinza, mais clara no meio e escurecendo nos cantos.
    const sclera = ctx.createRadialGradient(cx, cy + eh * 0.1, ew * 0.08, cx, cy, ew * 1.02);
    sclera.addColorStop(0, '#b4b4ae');
    sclera.addColorStop(0.4, '#8e8e88');
    sclera.addColorStop(0.75, '#4c4c49');
    sclera.addColorStop(1, '#141413');
    ctx.fillStyle = sclera;
    ctx.fillRect(0, 0, w, h);
    // Manchas suaves, como foto velha.
    [[-0.55, -0.1, 0.22, 0.28], [0.6, 0.15, 0.2, 0.3], [-0.3, 0.45, 0.18, 0.22], [0.35, -0.5, 0.16, 0.25]].forEach(([dx, dy, r, a]) => {
      const m = ctx.createRadialGradient(cx + dx * ew, cy + dy * eh, 0, cx + dx * ew, cy + dy * eh, r * ew);
      m.addColorStop(0, `rgba(20, 20, 18, ${a})`);
      m.addColorStop(1, 'rgba(20, 20, 18, 0)');
      ctx.fillStyle = m;
      ctx.fillRect(0, 0, w, h);
    });
    // Pupila enorme, quase preta, com a borda macia.
    const ir = h * 0.33;
    const ix = cx + ox * ew * 0.38;
    const iy = cy + oy * eh * 0.3 + h * 0.01;
    ctx.save();
    ctx.filter = `blur(${Math.max(1, Math.round(w * 0.006))}px)`;
    const ring = ctx.createRadialGradient(ix, iy, ir * 0.55, ix, iy, ir * 1.04);
    ring.addColorStop(0, '#030303');
    ring.addColorStop(0.82, '#0b0b0b');
    ring.addColorStop(0.95, '#2a2a28');
    ring.addColorStop(1, 'rgba(40, 40, 38, 0)');
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(ix, iy, ir * 1.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Reflexos pequenos de luz.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    [[-0.12, -0.18, 0.055], [0.12, -0.16, 0.04], [0.42, -0.2, 0.035]].forEach(([dx, dy, r]) => {
      ctx.beginPath();
      ctx.arc(ix + dx * ir, iy + dy * ir, Math.max(1.2, r * ir), 0, Math.PI * 2);
      ctx.fill();
    });
    // Sombra da pálpebra de cima sobre o olho.
    const shade = ctx.createLinearGradient(0, cy - eh * 1.2, 0, cy + eh * 0.2);
    shade.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  // Granulado por cima de tudo que foi desenhado (só onde há olho).
  // overlay deixa o preto da pupila preto e granula só os cinzas.
  const mask = maskCanvas(w, h);
  const mctx = mask.getContext('2d');
  mctx.clearRect(0, 0, w, h);
  mctx.drawImage(ctx.canvas, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.38;
  const noise = grain();
  const nx = -Math.random() * 128;
  const ny = -Math.random() * 128;
  for (let x = nx; x < w; x += 256) for (let y = ny; y < h; y += 256) ctx.drawImage(noise, x, y);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, 0, 0);
  ctx.restore();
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
  [[-1.2, 0.0], [1.2, 0.0], [-1.2, 1.5], [1.2, 1.5], [0, 0.75]].forEach(([x, z]) => {
    plane(0.56, 1.16, panelMat, x, height - 0.005, z, 0, Math.PI / 2);
  });

  // Olhos enormes nas paredes, que seguem o jogador e piscam.
  const eyes = [];
  const addEye = (w, x, y, z, ry, seed) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const texture = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = plane(w, w / 2, new THREE.MeshLambertMaterial({ map: texture, transparent: true, alphaTest: 0.02 }), x, y, z, ry);
    mesh.position.add(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(0.012));
    const eye = { mesh, canvas, ctx: canvas.getContext('2d'), texture, ox: 0, oy: 0, lid: 0, blinkAt: 2000 + seed * 1700, drawn: null };
    drawEye(eye.ctx, 512, 256, 0, 0, 0);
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
          drawEye(eye.ctx, 512, 256, eye.ox, eye.oy, eye.lid);
          eye.texture.needsUpdate = true;
        }
      });
    },
  };
}
