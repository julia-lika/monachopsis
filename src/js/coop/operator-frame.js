// Batente da porta e da janela da sala do OPERADOR (duo), feito do zero em
// geometria (sem modelo externo). Desenho próprio, de "porta corta-fogo" de
// subsolo: chapa de aço dobrada pintada de oliva gasto, flange do lado do
// lobby com fileiras de rebites, chapa de chute escura no pé dos montantes,
// trilhos da guilhotina e a caixa onde a chapa recolhe do lado do corredor.
// A janela é um visor de observação com dois montantes (três vidros) e um
// parapeito de chapa.
//
// Espaço local: a porta fica centrada em x = 0, o chão em y = 0 e o meio da
// parede em z = 0; +Z é o lado do corredor, -Z o do lobby.
// As caixas de fora (DOOR_BOX, WINDOW_BOX) são as que operator-corridor.js usa
// para recortar a parede (vão = caixa menos 4 cm de cada lado).

export const DOOR_BOX = { min: [-0.79, 0, -0.09], max: [0.79, 2.22, 0.09] };
export const WINDOW_BOX = { min: [-4.785, 0.93, -0.08], max: [-1.178, 2.147, 0.07] };

const WALL = 0.05; // meia espessura da parede (FACADE_DEPTH / 2)
const CUT = 0.04; // quanto o vão é menor que a caixa
const RIVET = 0.018;

// Lista de peças: { part: 'door' | 'window', mat: 'paint' | 'dark', min, max }.
export function frameParts() {
  const parts = [];
  const add = (part, mat, min, max) => parts.push({ part, mat, min, max });
  const rivetsY = (part, x, z, y0, y1, step) => {
    const n = Math.max(1, Math.round((y1 - y0) / step));
    for (let i = 0; i <= n; i += 1) {
      const y = y0 + ((y1 - y0) * i) / n;
      add(part, 'dark', [x - RIVET / 2, y - RIVET / 2, z - RIVET], [x + RIVET / 2, y + RIVET / 2, z]);
    }
  };
  const rivetsX = (part, y, z, x0, x1, step) => {
    const n = Math.max(1, Math.round((x1 - x0) / step));
    for (let i = 0; i <= n; i += 1) {
      const x = x0 + ((x1 - x0) * i) / n;
      add(part, 'dark', [x - RIVET / 2, y - RIVET / 2, z - RIVET], [x + RIVET / 2, y + RIVET / 2, z]);
    }
  };

  // --- Porta ---
  const [dx0] = DOOR_BOX.min;
  const [dx1, dTop] = DOOR_BOX.max;
  const hx0 = dx0 + CUT;
  const hx1 = dx1 - CUT;
  const hTop = dTop - CUT;
  // Forro do vão (cobre o corte da parede de ponta a ponta).
  add('door', 'paint', [hx0, 0, -WALL], [hx0 + 0.035, hTop, WALL]);
  add('door', 'paint', [hx1 - 0.035, 0, -WALL], [hx1, hTop, WALL]);
  add('door', 'paint', [hx0, hTop - 0.035, -WALL], [hx1, hTop, WALL]);
  // Flange do lado do lobby: chapa larga, com um degrau para dentro do vão.
  const fz0 = DOOR_BOX.min[2];
  add('door', 'paint', [dx0, 0, fz0 + 0.015], [dx0 + 0.11, dTop, -WALL]);
  add('door', 'paint', [dx1 - 0.11, 0, fz0 + 0.015], [dx1, dTop, -WALL]);
  add('door', 'paint', [dx0, dTop - 0.12, fz0 + 0.015], [dx1, dTop, -WALL]);
  // Dobra da flange (a aba que encosta no vão).
  add('door', 'paint', [hx0 + 0.035, 0, fz0], [hx0 + 0.07, hTop - 0.035, -WALL]);
  add('door', 'paint', [hx1 - 0.07, 0, fz0], [hx1 - 0.035, hTop - 0.035, -WALL]);
  add('door', 'paint', [hx0 + 0.035, hTop - 0.07, fz0], [hx1 - 0.035, hTop - 0.035, -WALL]);
  // Chapas de chute escuras no pé dos montantes.
  add('door', 'dark', [dx0 - 0.004, 0, fz0 + 0.008], [dx0 + 0.11, 0.26, fz0 + 0.0152]);
  add('door', 'dark', [dx1 - 0.11, 0, fz0 + 0.008], [dx1 + 0.004, 0.26, fz0 + 0.0152]);
  // Rebites na flange e na verga.
  rivetsY('door', dx0 + 0.035, fz0 + 0.015, 0.36, dTop - 0.16, 0.24);
  rivetsY('door', dx1 - 0.035, fz0 + 0.015, 0.36, dTop - 0.16, 0.24);
  rivetsX('door', dTop - 0.045, fz0 + 0.015, dx0 + 0.035, dx1 - 0.035, 0.2);
  // Lado do corredor: trilhos da guilhotina e a caixa onde a chapa recolhe.
  add('door', 'dark', [dx0 - 0.1, 0, WALL], [dx0 + 0.02, dTop, WALL + 0.07]);
  add('door', 'dark', [dx1 - 0.02, 0, WALL], [dx1 + 0.1, dTop, WALL + 0.07]);
  add('door', 'paint', [dx0 - 0.12, dTop, WALL], [dx1 + 0.12, dTop + 0.2, WALL + 0.1]);
  add('door', 'dark', [dx0 - 0.12, dTop - 0.01, WALL + 0.07], [dx1 + 0.12, dTop + 0.012, WALL + 0.1]);

  // --- Janela ---
  const [wx0, wy0] = WINDOW_BOX.min;
  const [wx1, wy1] = WINDOW_BOX.max;
  const gx0 = wx0 + CUT;
  const gx1 = wx1 - CUT;
  const gy0 = wy0 + CUT;
  const gy1 = wy1 - CUT;
  const wz0 = WINDOW_BOX.min[2];
  const wz1 = WINDOW_BOX.max[2];
  // Forro do vão.
  add('window', 'paint', [gx0, gy0, -WALL], [gx0 + 0.03, gy1, WALL]);
  add('window', 'paint', [gx1 - 0.03, gy0, -WALL], [gx1, gy1, WALL]);
  add('window', 'paint', [gx0, gy1 - 0.03, -WALL], [gx1, gy1, WALL]);
  add('window', 'paint', [gx0, gy0, -WALL], [gx1, gy0 + 0.03, WALL]);
  // Moldura do lobby (chapa de 9 cm) e do corredor (fina).
  [[wz0, -WALL, 0.09], [WALL, wz1, 0.07]].forEach(([z0, z1, w]) => {
    add('window', 'paint', [wx0, wy0, z0], [wx0 + w, wy1, z1]);
    add('window', 'paint', [wx1 - w, wy0, z0], [wx1, wy1, z1]);
    add('window', 'paint', [wx0 + w, wy1 - w, z0], [wx1 - w, wy1, z1]);
    add('window', 'paint', [wx0 + w, wy0, z0], [wx1 - w, wy0 + w, z1]);
  });
  // Dois montantes: três vidros.
  for (let i = 1; i <= 2; i += 1) {
    const x = gx0 + ((gx1 - gx0) * i) / 3;
    add('window', 'paint', [x - 0.025, gy0, -0.03], [x + 0.025, gy1, 0.03]);
    add('window', 'dark', [x - 0.045, gy0, wz0 + 0.01], [x + 0.045, gy1, -WALL]);
  }
  // Parapeito de chapa do lado do lobby, com mão-francesa nas pontas.
  add('window', 'dark', [wx0 - 0.04, wy0 - 0.045, wz0 - 0.1], [wx1 + 0.04, wy0 + 0.005, -WALL]);
  [wx0 + 0.15, wx1 - 0.15].forEach((x) => {
    add('window', 'dark', [x - 0.012, wy0 - 0.2, wz0 - 0.07], [x + 0.012, wy0 - 0.045, -WALL]);
  });
  // Rebites nos cantos da moldura do lobby.
  rivetsX('window', wy1 - 0.045, wz0, wx0 + 0.045, wx1 - 0.045, 0.3);
  rivetsY('window', wx0 + 0.045, wz0, wy0 + 0.1, wy1 - 0.1, 0.3);
  rivetsY('window', wx1 - 0.045, wz0, wy0 + 0.1, wy1 - 0.1, 0.3);
  return parts;
}

// Junta as caixas de uma lista numa geometria só (posição, normal e UV em
// metros, para a textura ter a mesma escala em todas as peças).
export function boxesToArrays(boxes) {
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  // Cada face: normal, eixo u, eixo v.
  const faces = [
    [[1, 0, 0], 2, 1], [[-1, 0, 0], 2, 1],
    [[0, 1, 0], 0, 2], [[0, -1, 0], 0, 2],
    [[0, 0, 1], 0, 1], [[0, 0, -1], 0, 1],
  ];
  boxes.forEach(({ min, max }) => {
    faces.forEach(([n, ua, va]) => {
      const axis = n.findIndex((c) => c !== 0);
      const fixed = n[axis] > 0 ? max[axis] : min[axis];
      const base = position.length / 3;
      const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
      corners.forEach(([a, b]) => {
        const p = [0, 0, 0];
        p[axis] = fixed;
        p[ua] = a ? max[ua] : min[ua];
        p[va] = b ? max[va] : min[va];
        position.push(...p);
        normal.push(...n);
        uv.push(p[ua] + p[axis] * 0.37, p[va]);
      });
      // Sentido anti-horário visto de fora.
      const flip = (n[axis] > 0) === ((ua + 1) % 3 === va);
      if (flip) index.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else index.push(base, base + 2, base + 1, base, base + 3, base + 2);
    });
  });
  return { position, normal, uv, index };
}

// Textura de tinta oliva gasta (riscos, escorridos e pontos de ferrugem).
function paintTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6a6446';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 2600; i += 1) {
    const shade = 80 + Math.floor(rand() * 40);
    ctx.fillStyle = `rgba(${shade + 10}, ${shade + 4}, ${shade - 30}, 0.18)`;
    ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 3, 1 + rand() * 3);
  }
  // Escorridos verticais de sujeira.
  for (let i = 0; i < 26; i += 1) {
    const x = rand() * 256;
    const y = rand() * 200;
    const grad = ctx.createLinearGradient(0, y, 0, y + 40 + rand() * 80);
    grad.addColorStop(0, 'rgba(40, 34, 20, 0.28)');
    grad.addColorStop(1, 'rgba(40, 34, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, 1 + rand() * 3, 120);
  }
  // Ferrugem.
  for (let i = 0; i < 14; i += 1) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 2 + rand() * 7;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(110, 58, 24, 0.55)');
    grad.addColorStop(1, 'rgba(110, 58, 24, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Riscos claros (tinta lascada).
  ctx.strokeStyle = 'rgba(190, 180, 140, 0.25)';
  for (let i = 0; i < 18; i += 1) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 30, y + (rand() - 0.5) * 10);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.6, 1.6);
  if ('colorSpace' in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
  else if (THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
  return texture;
}

// Grupo pronto para a cena: filhos 'door' e 'window', cada um com até duas
// malhas (tinta e metal escuro).
export function buildOperatorFrame(THREE = window.THREE) {
  const materials = {
    paint: new THREE.MeshStandardMaterial({ color: '#ffffff', map: paintTexture(THREE), roughness: 0.78, metalness: 0.25 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2e2c25', roughness: 0.6, metalness: 0.45 }),
  };
  const root = new THREE.Group();
  root.name = 'operator-frame';
  const parts = frameParts();
  ['door', 'window'].forEach((part) => {
    const group = new THREE.Group();
    group.name = part;
    Object.keys(materials).forEach((mat) => {
      const boxes = parts.filter((p) => p.part === part && p.mat === mat);
      if (!boxes.length) return;
      const arrays = boxesToArrays(boxes);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(arrays.position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(arrays.normal, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(arrays.uv, 2));
      geometry.setIndex(arrays.index);
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, materials[mat]);
      mesh.name = `${part}-${mat}`;
      group.add(mesh);
    });
    root.add(group);
  });
  return root;
}
