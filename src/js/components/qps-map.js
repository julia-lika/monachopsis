// QPS: o mapa que mede. O agente pega o QPS na mesa do lobby e fica com ele.
// O QPS mede sem parar tudo num raio de ~4 m (QPS_RADIUS em células) e desenha
// o mapa. Pelo efeito Zeno quântico, o que está sendo medido o tempo todo não
// evolui. Fora do raio ninguém mede: o mapa guarda a última leitura (apagada),
// e os trechos que evoluíram e se reorganizaram desde então aparecem chiando
// com "?". Basta voltar ao raio para medir de novo.
//
// VR: aparece ao trazer o pulso direito ao rosto, girado para os olhos, e
// segurar um instante (xr-hands.wristLook), ou com o Visor Zeta ligado (visor-hud).
// Desktop: M abre/fecha um painel fixo na tela.
// Duo: o explorador não tem QPS; com o visor ligado, o visor mede no lugar dele.
const CANVAS_WIDTH = 600;
// Mais alto que antes: o painel agora traz o circuito e os 12 resultados em cima do mapa.
const CANVAS_HEIGHT = 980;
const MAP_PANEL_WIDTH = 0.2;
const MAP_PANEL_HEIGHT = (MAP_PANEL_WIDTH * CANVAS_HEIGHT) / CANVAS_WIDTH;
// 100 ms: as animações curtas do circuito precisam de ~10 quadros por segundo.
const MAP_REDRAW_MS = 100;
const MAP_GREEN = '#39ff88';
const MAP_DIM = 'rgba(244, 244, 240, 0.58)';
const MAP_WARN = '#ffd23f';
// Mesma fonte e painel de fita dos outros aparelhos (js/vhs-ui.js).
const MAP_MONO = 'VT323, "Courier New", ui-monospace, monospace';

// Duo, operador: sem mapa no pulso nem na tela (o mapa do explorador fica no telão).
function operatorDuo() {
  return Boolean(window.quantumCoop?.active && window.quantumCoop.role === 'operator');
}

// Vertical slice, explorador: sem mapa no pulso direito (nem na tela com M).
function sliceExplorer() {
  const coop = window.quantumCoop;
  return Boolean(coop?.active && coop.role === 'explorer' && coop.floor?.slice);
}

function noWristMap() {
  return operatorDuo() || sliceExplorer();
}

AFRAME.registerComponent('qps-map', {
  schema: {
    hand: { type: 'string', default: 'right' },
    toggleKey: { type: 'string', default: 'KeyM' },
  },

  init() {
    this.memory = null;
    this.lastMeasure = 0;
    this.opacity = 0;
    this.desktopOpen = false;
    this.lastDraw = 0;
    // Visão quântica (js/qps-quantum-view.js): destaque qubit <-> região.
    this.hover = null;
    this.pinned = null;
    this.hits = [];
    this.flash = Array(12).fill(0);
    this.lastBits = null;
    this.target = new THREE.Vector3();
    this.forward = new THREE.Vector3();

    this.canvas = document.createElement('canvas');
    this.canvas.width = CANVAS_WIDTH;
    this.canvas.height = CANVAS_HEIGHT;
    this.texture = new THREE.CanvasTexture(this.canvas);
    if ('colorSpace' in this.texture) this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({
      map: this.texture, transparent: true, opacity: 0, toneMapped: false, fog: false, depthWrite: false,
    });
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(MAP_PANEL_WIDTH, MAP_PANEL_HEIGHT), this.material);
    this.panel.renderOrder = 900;
    this.el.setObject3D('mesh', this.panel);
    this.el.object3D.visible = false;
    this.screen = document.createElement('div');
    this.screen.className = 'hud-screen hud-screen-right';
    this.screen.setAttribute('aria-hidden', 'true');
    this.screen.appendChild(this.canvas);
    document.body.appendChild(this.screen);

    // Desktop: o painel aberto aceita o cursor (passar = destacar, clicar = fixar).
    const toCanvas = (event) => {
      const box = this.canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - box.left) * this.canvas.width) / box.width,
        y: ((event.clientY - box.top) * this.canvas.height) / box.height,
      };
    };
    this.onPointerMove = (event) => {
      const view = window.qpsQuantumView;
      if (!view) return;
      const point = toCanvas(event);
      const hit = view.hitTest(this.hits, point.x, point.y);
      this.screen.style.cursor = hit ? 'pointer' : 'default';
      const next = hit ? hit.qubit : null;
      if (next !== this.hover) {
        this.hover = next;
        this.draw();
      }
    };
    this.onPointerLeave = () => {
      if (this.hover === null) return;
      this.hover = null;
      this.draw();
    };
    this.onPointerDown = (event) => {
      const view = window.qpsQuantumView;
      if (!view) return;
      const point = toCanvas(event);
      const hit = view.hitTest(this.hits, point.x, point.y);
      this.pinned = hit && hit.qubit !== this.pinned ? hit.qubit : null;
      this.draw();
    };
    this.screen.addEventListener('pointermove', this.onPointerMove);
    this.screen.addEventListener('pointerleave', this.onPointerLeave);
    this.screen.addEventListener('pointerdown', this.onPointerDown);

    this.onQps = () => {
      if (noWristMap()) return;
      this.desktopOpen = true;
      this.measure();
    };
    // Mapa novo (andar novo ou lobby refeito): a memória do QPS recomeça.
    this.onWorld = () => {
      this.memory = null;
      this.pinned = null;
      this.lastBits = null;
      this.measure();
    };
    this.onKey = (event) => {
      if (event.repeat || !window.quantumPlayer?.active) return;
      if (event.code === this.data.toggleKey) {
        // Duo, operador: sem mapa no pulso (fica só no telão); a tecla não faz nada.
        if (noWristMap()) return;
        this.desktopOpen = !this.desktopOpen;
        if (this.desktopOpen) this.draw();
      }
    };

    const scene = this.el.sceneEl;
    scene.addEventListener('qps-collected', this.onQps);
    scene.addEventListener('maze-world-updated', this.onWorld);
    window.addEventListener('keydown', this.onKey);
    window.quantumQpsMap = {
      state: () => ({
        hasQps: Boolean(window.quantumPlayer?.hasQps),
        measuredCells: this.memory ? this.memory.cells.flat().filter((cell) => cell !== null).length : 0,
        stale: this.staleSectors().map((sector) => sector.id),
        open: this.opacity > 0.5,
      }),
    };
    this.draw();
  },

  remove() {
    const scene = this.el.sceneEl;
    scene.removeEventListener('qps-collected', this.onQps);
    scene.removeEventListener('maze-world-updated', this.onWorld);
    window.removeEventListener('keydown', this.onKey);
    this.screen.removeEventListener('pointermove', this.onPointerMove);
    this.screen.removeEventListener('pointerleave', this.onPointerLeave);
    this.screen.removeEventListener('pointerdown', this.onPointerDown);
    this.screen.remove();
    this.el.removeObject3D('mesh');
    this.panel.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  },

  playerCell() {
    const tracker = this.el.parentEl?.components['xr-hands'];
    const world = window.quantumWorld;
    if (!tracker || !world) return null;
    return {
      x: (tracker.head.world.x - world.origin) / world.cellSize,
      z: (tracker.head.world.z - world.origin) / world.cellSize,
    };
  },

  sectorOf(x, z) {
    return window.quantumDecoherence?.sectors()
      .find((sector) => x >= sector.minX && x <= sector.maxX && z >= sector.minZ && z <= sector.maxZ) || null;
  },

  measuring() {
    const player = window.quantumPlayer;
    if (player?.hasQps) return true;
    return Boolean(window.quantumCoop?.active && window.quantumCoop.role === 'explorer' && player?.visor);
  },

  // Medição contínua: copia para a memória tudo o que está no raio do QPS,
  // anotando a versão do setor naquele instante.
  measure() {
    const world = window.quantumWorld;
    const player = this.playerCell();
    if (!world || !player || !this.measuring()) return;
    if (!this.memory || this.memory.cells.length !== world.size) {
      this.memory = {
        cells: Array.from({ length: world.size }, () => Array(world.size).fill(null)),
        versions: Array.from({ length: world.size }, () => Array(world.size).fill(0)),
        superposed: new Set(),
      };
    }
    const radius = window.quantumPlayer.qpsRadius ?? 4;
    const versions = window.quantumDecoherence?.versions() || {};
    for (let z = Math.max(0, Math.floor(player.z - radius)); z <= Math.min(world.size - 1, Math.ceil(player.z + radius)); z += 1) {
      for (let x = Math.max(0, Math.floor(player.x - radius)); x <= Math.min(world.size - 1, Math.ceil(player.x + radius)); x += 1) {
        if (Math.hypot(x - player.x, z - player.z) > radius) continue;
        const key = `${x},${z}`;
        // Poolrooms: 'W' = piscina funda (não dá para andar), 'B' = ponte.
        this.memory.cells[z][x] = world.water?.has(key) ? 'W' : world.bridges?.has(key) ? 'B' : world.maze[z][x];
        this.memory.versions[z][x] = versions[this.sectorOf(x, z)?.id] ?? 0;
        if (world.superposed.has(key)) this.memory.superposed.add(key);
        else this.memory.superposed.delete(key);
      }
    }
  },

  // Mesma regra de findPhaseTarget (maze-physics): andando reto, 1 ou 2
  // blocos de parede e depois chão livre que não seja a borda do mapa.
  phaseWalls(memory) {
    const cells = memory.cells;
    const size = cells.length;
    const solid = (x, z) => {
      const value = cells[z]?.[x];
      return value === '#' || value === 'F';
    };
    // Ponte conta como chão; piscina ('W') não: o salto não cai na água.
    const free = (x, z) => (cells[z]?.[x] === '.' || cells[z]?.[x] === 'B') && x > 0 && z > 0 && x < size - 1 && z < size - 1;
    const marked = new Map();
    for (let z = 1; z < size - 1; z += 1) {
      for (let x = 1; x < size - 1; x += 1) {
        if (!free(x, z)) continue;
        [[1, 0], [0, 1]].forEach(([dx, dz]) => {
          for (let length = 1; length <= 2; length += 1) {
            const run = Array.from({ length }, (_, i) => ({ x: x + dx * (i + 1), z: z + dz * (i + 1) }));
            if (!run.every((c) => solid(c.x, c.z))) break;
            // Superposição barra o salto de fase (só passa quando abre).
            if (run.some((c) => memory.superposed.has(`${c.x},${c.z}`))) break;
            if (free(x + dx * (length + 1), z + dz * (length + 1))) {
              run.forEach((c) => marked.set(`${c.x},${c.z}`, c));
              break;
            }
          }
        });
      }
    }
    return [...marked.values()];
  },

  isStale(x, z, versions) {
    const sector = this.sectorOf(x, z);
    return Boolean(sector) && (versions[sector.id] ?? 0) !== this.memory.versions[z][x];
  },

  // Setores com alguma célula lembrada que evoluiu depois de medida.
  staleSectors() {
    if (!this.memory || !window.quantumDecoherence) return [];
    const versions = window.quantumDecoherence.versions();
    return window.quantumDecoherence.sectors().filter((sector) => {
      for (let z = sector.minZ; z <= sector.maxZ; z += 1) {
        for (let x = sector.minX; x <= sector.maxX; x += 1) {
          if (this.memory.cells[z][x] !== null && this.isStale(x, z, versions)) return true;
        }
      }
      return false;
    });
  },

  // Dados que o jogo já tem para a visão quântica: o bit de cada região (mapInfo),
  // e, do banco gravado, os ângulos do circuito e a chance medida de cada qubit.
  // Nada é inventado: sem banco (ou com ?live) a barrinha e o brilho das portas somem.
  quantumData() {
    const comp = document.querySelector('#quantum-map')?.components?.['quantum-map'];
    const info = comp?.mapInfo;
    const regions = info?.regions || [];
    if (!info || info.lobby || regions.length !== 12) return null;
    const bits = Array(12).fill('0');
    regions.forEach((region) => { bits[region.qubit] = String(region.bit); });
    let marginals = null;
    let params = null;
    const bank = window.quantumBank;
    if (bank?.data && !new URLSearchParams(location.search).has('live')) {
      const entry = bank.pickEntry(bank.data, comp.data.floor);
      if (entry) {
        marginals = bank.qubitMarginals(entry.counts);
        params = entry.params || null;
      }
    }
    return { regions, bits, marginals, params };
  },

  // Etiqueta do cabeçalho: andar atual (como no Q-LINK).
  floorTag() {
    const floor = Number(window.quantumPlayer?.floor ?? 0);
    return floor > 0 ? `ANDAR ${String(floor).padStart(2, '0')}` : 'LOBBY';
  },

  // Trocou o idioma no menu (js/i18n.js chama em todo componente que tiver).
  i18nRefresh() {
    this.draw();
  },

  draw() {
    // Duo, operador com o QPS: o mapa é o do labirinto do explorador (operator-lobby.js).
    if (window.quantumCoop?.role === 'operator' && window.quantumPlayer?.qpsLinked && window.quantumOperatorQps) {
      window.quantumOperatorQps(this.canvas);
      this.texture.needsUpdate = true;
      return;
    }
    const ctx = this.canvas.getContext('2d');
    const { width, height } = this.canvas;
    const pad = 26;
    ctx.clearRect(0, 0, width, height);
    this.hits = [];
    // Painel de fita comum a todos os aparelhos (js/vhs-ui.js), canal verde.
    const ui = window.vhsUi;
    ui.panel(ctx, 4, 4, width - 8, height - 8);
    ui.header(ctx, { x: pad, y: pad - 4, w: width - pad * 2, title: 'QPS', sub: 'MAPA QUE MEDE', tag: this.floorTag(), accent: MAP_GREEN, size: 44 });

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.font = `24px ${MAP_MONO}`;
    ctx.fillStyle = MAP_DIM;

    const world = window.quantumWorld;
    const memory = this.memory;
    const coopExplorer = window.quantumCoop?.active && window.quantumCoop.role === 'explorer';
    if (!memory || !world || (!window.quantumPlayer?.hasQps && !coopExplorer)) {
      ctx.fillText('MEDIÇÃO CONTÍNUA AO SEU REDOR', pad, pad + 54);
      ctx.font = `48px ${MAP_MONO}`;
      ui.ghost(ctx, coopExplorer ? 'SEM LEITURA' : 'SEM QPS', pad, height / 2 - 60, 2);
      ctx.font = `28px ${MAP_MONO}`;
      ctx.fillStyle = MAP_DIM;
      if (window.quantumCoop?.role === 'operator') {
        const holding = window.quantumPlayer?.hasQps;
        ctx.fillText(holding ? 'Conecte o QPS no computador' : 'Pegue o QPS na mesa perto do PC', pad, height / 2);
        ctx.fillText(holding ? 'do balcão para ver o explorador.' : 'conecte no computador.', pad, height / 2 + 28);
      } else if (window.quantumCoop?.active) {
        ctx.fillText('Ligue o Visor Zeta: ele mede', pad, height / 2);
        ctx.fillText('ao seu redor (gasta energia).', pad, height / 2 + 28);
      } else {
        ctx.fillText('Pegue o chip na ESTAÇÃO 3', pad, height / 2);
        ctx.fillText('do lobby (parede esquerda).', pad, height / 2 + 28);
      }
      this.texture.needsUpdate = true;
      return;
    }

    const stale = this.staleSectors();
    const radius = window.quantumPlayer.qpsRadius ?? 4;
    ctx.fillStyle = stale.length ? MAP_WARN : MAP_GREEN;
    ctx.fillText(`RAIO ${(radius * world.cellSize).toFixed(1)} M // ${stale.length ? `${stale.length} TRECHO(S) EVOLUÍRAM` : 'NADA MUDOU'}`, pad, pad + 52);

    const size = memory.cells.length;
    const player = this.playerCell();
    const inVr = Boolean(this.el.parentEl?.components['xr-hands']?.inVr);
    // Visão quântica: circuito, os 12 resultados e a ligação com as regiões do mapa.
    // Só aparece nos andares (no lobby de treino não há 12 regiões).
    const view = window.qpsQuantumView;
    const quantum = view ? this.quantumData() : null;
    const now = performance.now();
    let top = pad + 84;
    let focus = { qubit: null, source: null };
    let strip = null;
    if (quantum) {
      const here = player ? view.regionAtCell(quantum.regions, Math.round(player.x), Math.round(player.z)) : null;
      focus = view.pickFocus({ hover: this.hover, pinned: this.pinned, here: here ? here.qubit : null });
      this.flash = view.nextFlash(this.lastBits, quantum.bits, this.flash, now);
      this.lastBits = quantum.bits;
      strip = view.drawQuantumStrip(ctx, {
        x: pad, y: top + 4, w: width - pad * 2, bits: quantum.bits, marginals: quantum.marginals,
        params: quantum.params, focus: focus.qubit, source: focus.source, flash: this.flash, now, hits: this.hits,
      });
      top = strip.bottom + 16;
    } else {
      this.lastBits = null;
    }
    // A legenda (3 ou 4 linhas, mais as da visão quântica) precisa caber embaixo do mapa.
    const pool = memory.cells.some((row) => row.some((value) => value === 'W' || value === 'B'));
    const legendLines = (pool ? 5 : 4) + (quantum ? 2 + (inVr ? 0 : 1) : 0);
    const legendH = legendLines * 20 + 4;
    const cell = Math.max(2, Math.floor(Math.min(width - pad * 2, height - top - legendH - pad) / size));
    const left = Math.round((width - cell * size) / 2);
    const versions = window.quantumDecoherence?.versions() || {};
    const visor = Boolean(window.quantumPlayer?.visor);
    // Paredes comuns em tom neutro. Cor só para destacar: ciano = Salto de
    // Fase, lilás = superposição (cor do Visor Zeta), azul = objetos da sala,
    // amarelo = porta.
    const phase = new Set(this.phaseWalls(memory).map(({ x, z }) => `${x},${z}`));
    const neutral = (alpha) => `rgba(205, 200, 180, ${alpha})`;
    memory.cells.forEach((row, z) => {
      row.forEach((value, x) => {
        const px = left + x * cell;
        const pz = top + z * cell;
        if (value === null) {
          ctx.fillStyle = neutral(0.03);
          ctx.fillRect(px, pz, cell - 1, cell - 1);
          return;
        }
        const live = player && Math.hypot(x - player.x, z - player.z) <= radius;
        if (!live && this.isStale(x, z, versions)) {
          // Evoluiu depois da última medição: estática.
          ctx.fillStyle = neutral((0.08 + Math.random() * 0.4).toFixed(2));
        } else if (memory.superposed.has(`${x},${z}`)) {
          // Com o Visor Zeta ligado o roxo fica mais forte.
          const alpha = (visor ? 1 : 0.65) * (live ? 1 : 0.55);
          ctx.fillStyle = `rgba(201, 163, 255, ${alpha.toFixed(2)})`;
        } else if (phase.has(`${x},${z}`)) {
          ctx.fillStyle = live ? 'rgba(68, 255, 220, 0.95)' : 'rgba(68, 255, 220, 0.5)';
        } else if (value === 'W') {
          // Piscina funda das Poolrooms: azul-escuro, não dá para andar.
          ctx.fillStyle = live ? 'rgba(30, 105, 215, 0.95)' : 'rgba(30, 105, 215, 0.5)';
        } else if (value === 'B') {
          // Ponte sobre canal: chão por cima, água por baixo.
          ctx.fillStyle = live ? 'rgba(150, 200, 245, 0.85)' : 'rgba(150, 200, 245, 0.4)';
        } else if (value === 'F') {
          // Móveis do lobby.
          ctx.fillStyle = live ? 'rgba(70, 130, 255, 0.95)' : 'rgba(70, 130, 255, 0.5)';
        } else if (value === '#') {
          ctx.fillStyle = neutral(live ? 0.85 : 0.4);
        } else {
          ctx.fillStyle = neutral(live ? 0.14 : 0.06);
        }
        ctx.fillRect(px, pz, cell - 1, cell - 1);
      });
    });

    if (quantum) {
      view.drawRegionOverlay(ctx, {
        regions: quantum.regions, left, top, cell, focus: focus.qubit, stage: strip.stage, progress: strip.progress,
        now, anchors: strip.anchors, linkY: top - 8, hits: this.hits,
      });
    }

    stale.forEach((sector) => {
      const cx = left + ((sector.minX + sector.maxX + 1) / 2) * cell;
      const cz = top + ((sector.minZ + sector.maxZ + 1) / 2) * cell;
      ctx.fillStyle = 'rgba(6, 6, 5, 0.8)';
      ctx.fillRect(cx - 18, cz - 18, 36, 36);
      ctx.fillStyle = MAP_WARN;
      ctx.font = `40px ${MAP_MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText('?', cx, cz - 19);
      ctx.textAlign = 'left';
    });

    // Raio de medição em volta do jogador.
    if (player) {
      ctx.strokeStyle = 'rgba(57, 255, 136, 0.6)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(left + (player.x + 0.5) * cell, top + (player.z + 0.5) * cell, radius * cell, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Objetos da sala (garrafas e equipamentos) que o QPS já leu, em azul.
    document.querySelectorAll('#quantum-map [data-item], #quantum-map [data-gear]').forEach((item) => {
      if (!item.object3D.visible) return;
      const position = item.object3D.position;
      const ix = Math.round((position.x - world.origin) / world.cellSize);
      const iz = Math.round((position.z - world.origin) / world.cellSize);
      if (memory.cells[iz]?.[ix] == null) return;
      ctx.fillStyle = 'rgb(70, 130, 255)';
      ctx.beginPath();
      ctx.arc(left + (ix + 0.5) * cell, top + (iz + 0.5) * cell, cell * 0.32, 0, Math.PI * 2);
      ctx.fill();
    });

    // Monstro da água: aparece só enquanto está dentro do raio do QPS.
    const monster = document.getElementById('water-monster')?.object3D;
    if (monster?.visible && player) {
      const mx = (monster.position.x - world.origin) / world.cellSize;
      const mz = (monster.position.z - world.origin) / world.cellSize;
      if (Math.hypot(mx - player.x, mz - player.z) <= radius + 0.5) {
        ctx.fillStyle = '#ff4d5e';
        ctx.beginPath();
        ctx.arc(left + (mx + 0.5) * cell, top + (mz + 0.5) * cell, cell * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Porta (quando já revelada) e posição atual do jogador.
    const mapInfo = document.querySelector('#quantum-map')?.components['quantum-map'];
    const stairs = mapInfo?.mapInfo?.stairs;
    if (stairs && (mapInfo.data.stairsVisible || mapInfo.mapInfo.lobby)) {
      ctx.fillStyle = '#e3cc4b';
      ctx.fillRect(left + stairs.x * cell - 2, top + stairs.z * cell - 2, cell + 3, cell + 3);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(left + stairs.x * cell - 2, top + stairs.z * cell - 2, cell + 3, cell + 3);
    } else if (mapInfo?.mapInfo?.doorCandidates?.length) {
      // Porta ainda em superposição (2 qubits no simulador): cada posição
      // possível pisca tracejada, mais forte quanto maior a chance, com o %.
      const chances = window.quantumPhysics?.doorPositionProbabilities?.(world) || [];
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 300);
      ctx.save();
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 3]);
      ctx.font = `bold ${Math.max(9, Math.round(cell * 0.9))}px monospace`;
      ctx.textAlign = 'center';
      mapInfo.mapInfo.doorCandidates.forEach((door, index) => {
        const chance = chances.length === mapInfo.mapInfo.doorCandidates.length ? chances[index] : null;
        const strength = chance === null ? 0.6 : 0.15 + 0.85 * Math.min(1, chance * 1.6);
        ctx.strokeStyle = `rgba(227, 204, 75, ${(strength * (0.55 + 0.45 * pulse)).toFixed(2)})`;
        ctx.strokeRect(left + door.x * cell - 1, top + door.z * cell - 1, cell + 1, cell + 1);
        if (chance !== null) {
          ctx.fillStyle = `rgba(227, 204, 75, ${Math.max(0.5, strength).toFixed(2)})`;
          ctx.fillText(`${Math.round(chance * 100)}%`, left + (door.x + 0.5) * cell, top + door.z * cell - 3);
        }
      });
      ctx.restore();
    }
    const tracker = this.el.parentEl?.components['xr-hands'];
    if (tracker) {
      const px = left + ((tracker.head.world.x - world.origin) / world.cellSize + 0.5) * cell;
      const pz = top + ((tracker.head.world.z - world.origin) / world.cellSize + 0.5) * cell;
      const angle = Math.atan2(tracker.head.forward.z, tracker.head.forward.x);
      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(angle);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cell * 0.9, 0);
      ctx.lineTo(-cell * 0.5, cell * 0.55);
      ctx.lineTo(-cell * 0.5, -cell * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const legendY = top + cell * size + 10;
    ctx.font = `22px ${MAP_MONO}`;
    ctx.fillStyle = MAP_DIM;
    ctx.fillText('CLARO: MEDINDO AGORA   APAGADO: ÚLTIMA LEITURA', pad, legendY);
    ctx.fillText(`? EVOLUIU SEM MEDIÇÃO   ${tracker?.inVr ? '' : '[M] FECHA'}`, pad, legendY + 20);
    ctx.fillStyle = 'rgb(68, 255, 220)';
    ctx.fillText('■ CIANO: SALTO DE FASE (X)', pad, legendY + 40);
    ctx.fillStyle = 'rgb(201, 163, 255)';
    ctx.fillText('■ LILÁS: SUPERPOSIÇÃO (Z)', pad + 280, legendY + 40);
    ctx.fillStyle = 'rgb(70, 130, 255)';
    ctx.fillText('● AZUL: OBJETOS', pad, legendY + 60);
    ctx.fillStyle = '#e3cc4b';
    ctx.fillText('■ AMARELO: PORTA  ┆ POSSÍVEL', pad + 200, legendY + 60);
    if (pool) {
      ctx.fillStyle = 'rgb(60, 140, 240)';
      ctx.fillText('■ PISCINA (NÃO ANDA)', pad, legendY + 80);
      ctx.fillStyle = 'rgb(150, 200, 245)';
      ctx.fillText('■ PONTE', pad + 215, legendY + 80);
      ctx.fillStyle = '#ff4d5e';
      ctx.fillText('● MONSTRO', pad + 310, legendY + 80);
    }
    if (quantum) {
      // Mesmas cores do circuito, dos resultados e dos contornos das regiões no mapa.
      const qy = legendY + (pool ? 100 : 80);
      ctx.fillStyle = view.BIT_STYLE[0].main;
      ctx.fillText('■ 0 CORREDORES', pad, qy);
      ctx.fillStyle = view.BIT_STYLE[1].main;
      ctx.fillText('■ 1 SALA ABERTA', pad + 200, qy);
      ctx.fillStyle = view.GATE_COLORS.ry;
      ctx.fillText('■ RY', pad, qy + 20);
      ctx.fillStyle = view.GATE_COLORS.cx;
      ctx.fillText('■ CX', pad + 70, qy + 20);
      ctx.fillStyle = view.GATE_COLORS.cz;
      ctx.fillText('■ CZ', pad + 140, qy + 20);
      if (quantum.marginals) {
        ctx.fillStyle = MAP_DIM;
        ctx.fillText('▬ CHANCE DE SER 1', pad + 215, qy + 20);
      }
      if (!inVr) {
        ctx.fillStyle = MAP_DIM;
        ctx.fillText('CURSOR: QUBIT ↔ REGIÃO // CLIQUE FIXA', pad, qy + 40);
      }
    }
    this.texture.needsUpdate = true;
  },

  tick(time, delta) {
    const tracker = this.el.parentEl?.components['xr-hands'];
    if (!tracker) return;
    if (time - this.lastMeasure > 200 && window.quantumPlayer?.active) {
      this.lastMeasure = time;
      this.measure();
    }
    const head = tracker.head;
    const hand = tracker.hands[this.data.hand];
    let show = false;

    if (tracker.inVr) {
      if (hand?.tracked) {
        this.el.object3D.position.copy(hand.position).add({ x: 0, y: MAP_PANEL_HEIGHT / 2 - 0.03, z: 0 });
        show = tracker.wristLook(this.data.hand, Math.min(0.1, delta / 1000));
        this.el.object3D.lookAt(head.world);
      }
    }
    if (noWristMap()) show = false;
    const onScreen = !tracker.inVr && this.desktopOpen && Boolean(window.quantumPlayer?.active) && !noWristMap();
    this.screen.classList.toggle('open', onScreen);
    // Painel aberto no desktop recebe o cursor (destaque qubit <-> região); fechado, não intercepta nada.
    this.screen.style.pointerEvents = onScreen && window.qpsQuantumView ? 'auto' : 'none';
    if (!onScreen && this.hover !== null) this.hover = null;
    // Com o visor ligado no VR, o mapa aparece no visor (visor-hud) e precisa ser redesenhado.
    const visorView = tracker.inVr && Boolean(window.quantumPlayer?.visor && window.quantumPlayer?.active);
    if ((onScreen || visorView) && time - this.lastDraw > MAP_REDRAW_MS) {
      this.lastDraw = time;
      this.draw();
    }

    const step = Math.min(1, (delta / 1000) * 6);
    this.opacity += ((show ? 1 : 0) - this.opacity) * step;
    if (this.opacity > 0.05 && time - this.lastDraw > MAP_REDRAW_MS) {
      this.lastDraw = time;
      this.draw();
    }
    this.material.opacity = this.opacity;
    this.el.object3D.visible = this.opacity > 0.02;
  },
});
