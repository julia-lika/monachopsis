// Monstro das Poolrooms (o umibozu): um busto escuro GIGANTE que só nada na
// água funda (planFlood em map-themes.js). Quando o jogador está no alcance, ele segue
// pela água (busca em largura) até o ponto mais perto dele. Nas piscinas
// abertas (tudo menos os corredores de uma célula) a cabeça e os ombros ficam
// sempre para fora; nos corredores estreitos ele afunda até o pescoço (os ombros não cabem, ver computeRoam). Só tira sanidade
// quando encosta no jogador (phase-zero lê window.quantumPlayer.waterMonster).
// Ele nunca sai da água.
const MONSTER_N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// Volta do limbo: a quantos metros do jogador ele reaparece.
const LIMBO_RETURN_METERS = 18;

AFRAME.registerComponent('water-monster', {
  schema: {
    player: { type: 'selector', default: '#player-head' },
    // Velocidade em m/s vagando e caçando.
    // Persegue sem parar, mas o jogador nada a 3 m/s (player-locomotion SWIM_SPEED):
    // dá para fugir.
    speed: { type: 'number', default: 0.6 },
    huntSpeed: { type: 'number', default: 1.35 },
    // No duo ele vai atrás mais rápido (ainda abaixo dos 3 m/s do nado).
    duoSpeed: { type: 'number', default: 0.9 },
    duoHuntSpeed: { type: 'number', default: 2.1 },
    // Encostou: a menos disto (m, do centro dele até a cabeça do jogador) ele
    // tira sanidade. Ele para um pouco antes de entrar na câmera.
    touchRadius: { type: 'number', default: 1.7 },
    stopRadius: { type: 'number', default: 1.2 },
    // Alcance (células, em linha reta) em que ele sente o jogador e vem atrás.
    // 40 = o andar inteiro (23 x 23): ele sempre segue pelos canais.
    senseCells: { type: 'number', default: 40 },
    // Escala uniforme (proporções do modelo). O busto tem 2 unidades de altura:
    // 2,2 = 4,4 m de busto. Vagando numa piscina, o alto da cabeça fica a ~3,5 m
    // da água; perto do jogador, ~4 m. Ombros (±0,97 do modelo) = ±2,1 m, cabem
    // nas piscinas abertas; a cabeça (±0,37) = ±0,8 m, cabe num corredor de 1,8 m.
    scale: { type: 'number', default: 2.2 },
    // Largura (x e z); 0 = igual à altura (sem esticar).
    width: { type: 'number', default: 0 },
  },

  init() {
    this.water = new Set();
    // Onde ele pode nadar (toda a água) e onde os ombros cabem (open), ver computeRoam().
    this.roam = new Set();
    this.open = new Set();
    this.narrow = 0;
    this.mainPool = new Set();
    this.bridges = new Set();
    this.cell = null;
    this.target = null;
    this.previous = null;
    this.rise = 0;
    this.dive = 0;
    this.yaw = 0;
    this.headPosition = new THREE.Vector3();
    this.model = document.createElement('a-entity');
    this.model.setAttribute('gltf-model', '#water-monster-model');
    const width = this.data.width || this.data.scale;
    this.model.setAttribute('scale', `${width} ${this.data.scale} ${width}`);
    this.model.addEventListener('model-loaded', () => {
      // Visual do umibozu: uma silhueta escura e gigante na névoa, sem detalhe
      // de pele, só com dois olhos brancos acesos. As normais suaves já vêm no
      // GLB (recalcular aqui deixaria riscos nas costuras de UV).
      this.model.object3D.traverse((object) => {
        if (!object.isMesh) return;
        if (!object.geometry.attributes.normal) object.geometry.computeVertexNormals();
        object.material.flatShading = false;
        object.material.color.setRGB(0.55, 0.62, 0.66);
        object.material.roughness = 0.75;
        object.material.metalness = 0;
        // O anel amarelo do emissiveMap do modelo brigava com o halo e deixava
        // uma pupila escura fora do centro: os olhos agora são só os halos.
        object.material.emissiveMap = null;
        object.material.emissive.set('#000000');
        object.material.needsUpdate = true;
      });
      // Visor Zeta: silhueta lilás através das paredes (visor-xray.js).
      this.xray.attach(this.model.object3D);
    });
    this.xray = window.visorXray.create();
    this.el.appendChild(this.model);
    // Halo branco em cada olho: aparece através da névoa, como os dois pontos
    // de luz da silhueta (posição dos olhos no modelo, que vai de -1 a 1).
    // Centro exato de cada olho (média dos texels acesos da íris) e só um
    // pouco à frente da córnea, para o halo não escorregar com a perspectiva.
    this.eyeGlows = [[-0.196, 0.441, 0.45], [0.169, 0.445, 0.45]].map(([x, y, z]) => {
      const sprite = new THREE.Sprite(this.eyeMaterial());
      sprite.position.set(x, y, z);
      // Compensa a escala não uniforme do modelo para o halo ficar redondo.
      sprite.scale.set(0.13, 0.13 * ((this.data.width || this.data.scale) / this.data.scale), 1);
      this.model.object3D.add(sprite);
      return sprite;
    });
    // Relâmpagos: com ele por perto, de tempos em tempos a luz do salão pisca
    // forte duas vezes e revela a silhueta (ver flash()).
    this.nextFlash = 0;
    this.el.object3D.visible = false;

    this.onWater = ({ detail }) => {
      const key = ({ x, z }) => `${x},${z}`;
      this.water = new Set((detail?.cells || []).map(key));
      this.bridges = new Set((detail?.bridges || []).map(key));
      this.computeRoam();
      this.place();
    };
    this.onWorld = () => {
      // Andar novo: até o quantum-map mandar a água nova, o monstro some.
      const world = window.quantumWorld;
      this.water = new Set([...(world?.water || []), ...(world?.bridges || [])]);
      this.bridges = new Set(world?.bridges || []);
      this.computeRoam();
      this.cell = null;
      this.place();
    };
    this.onPhase = ({ detail }) => { if (detail?.success && this.cell) this.leaving = true; };
    this.el.sceneEl.addEventListener('phase-shift-resolved', this.onPhase);
    this.el.sceneEl.addEventListener('pool-water-updated', this.onWater);
    this.el.sceneEl.addEventListener('maze-world-updated', this.onWorld);
    // Voltou do limbo (duo): o umibozu recua para uns 10 m do jogador.
    this.onLimboReturn = () => {
      if (!this.active()) return;
      const player = this.playerCell();
      this.spawnAround(player, LIMBO_RETURN_METERS / (window.quantumWorld?.cellSize || 1.8));
    };
    this.el.sceneEl.addEventListener('limbo-returned', this.onLimboReturn);
  },

  eyeMaterial() {
    if (!this.eyeTexture) {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      // Miolo branco sólido (cobre a íris e a pupila do modelo) e halo suave.
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.3, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.42, 'rgba(225,242,255,0.45)');
      gradient.addColorStop(1, 'rgba(200,230,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 64, 64);
      this.eyeTexture = new THREE.CanvasTexture(canvas);
    }
    return new THREE.SpriteMaterial({
      map: this.eyeTexture, color: '#ffffff', blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true,
    });
  },

  // Relâmpago: a luz ambiente do salão estoura duas vezes em seguida.
  flash() {
    const light = document.getElementById('ambient-light');
    if (!light || this.flashing) return;
    this.flashing = true;
    const base = light.getAttribute('light')?.intensity ?? 0.2;
    const set = (value) => light.setAttribute('light', 'intensity', value);
    set(base + 2.2);
    window.setTimeout(() => set(base), 90);
    window.setTimeout(() => set(base + 1.6), 230);
    window.setTimeout(() => { set(base); this.flashing = false; }, 360);
  },

  remove() {
    this.el.sceneEl.removeEventListener('phase-shift-resolved', this.onPhase);
    this.el.sceneEl.removeEventListener('pool-water-updated', this.onWater);
    this.el.sceneEl.removeEventListener('maze-world-updated', this.onWorld);
    this.el.sceneEl.removeEventListener('limbo-returned', this.onLimboReturn);
    if (window.quantumPlayer) window.quantumPlayer.waterMonster = null;
    this.xray?.dispose();
  },

  active() {
    return window.quantumPlayer?.mapTheme === 'poolrooms' && this.roam.size > 0 && Boolean(window.quantumWorld);
  },

  // roam = toda a água; open = as células cujo quadrado 3 x 3 em volta é todo
  // livre (parede a pelo menos 2,7 m do centro): lá os ombros (±1,9 m) cabem
  // para fora da água. Fora delas ele nada afundado até o pescoço.
  // pools = piscinas abertas conectadas com 4+ células (onde ele nasce);
  // poolOf = de cada célula, a água conectada a ela (até onde ele alcança).
  computeRoam() {
    const maze = window.quantumWorld?.maze;
    this.roam = new Set(this.water);
    this.open = new Set();
    this.pools = [];
    this.poolOf = new Map();
    if (!maze) return;
    const free = (x, z) => maze[z]?.[x] === '.';
    // Só os corredores pequenos (uma célula de largura, com parede dos dois
    // lados) obrigam a afundar até o pescoço; no resto ele nada com os ombros
    // para fora o tempo todo.
    this.water.forEach((k) => {
      const [x, z] = k.split(',').map(Number);
      const tightX = !free(x - 1, z) && !free(x + 1, z);
      const tightZ = !free(x, z - 1) && !free(x, z + 1);
      if (!tightX && !tightZ) this.open.add(k);
    });
    const components = (cells) => {
      const seen = new Set();
      const out = [];
      cells.forEach((start) => {
        if (seen.has(start)) return;
        const group = new Set([start]);
        const queue = [start];
        seen.add(start);
        while (queue.length) {
          const [x, z] = queue.pop().split(',').map(Number);
          MONSTER_N4.forEach(([dx, dz]) => {
            const k = `${x + dx},${z + dz}`;
            if (!cells.has(k) || seen.has(k)) return;
            seen.add(k);
            group.add(k);
            queue.push(k);
          });
        }
        out.push(group);
      });
      return out;
    };
    components(this.roam).forEach((group) => group.forEach((k) => this.poolOf.set(k, group)));
    const open = components(this.open).sort((a, b) => b.size - a.size);
    this.pools = open.filter((pool) => pool.size >= 4);
    if (!this.pools.length && open.length) this.pools.push(open[0]);
    // Andar sem nenhuma piscina aberta: nasce em qualquer água.
    if (!this.pools.length && this.roam.size) this.pools.push(this.roam);
  },

  key(cell) {
    return `${cell.x},${cell.z}`;
  },

  playerCell() {
    const world = window.quantumWorld;
    this.data.player.object3D.getWorldPosition(this.headPosition);
    return window.quantumPhysics.worldToCell(world, this.headPosition.x, this.headPosition.z);
  },

  // Nasce na água mais longe do jogador (fora das pontes); se a água mudou
  // (decoerência) e a célula dele secou, reaparece na água mais próxima.
  place() {
    if (!this.active()) {
      this.el.object3D.visible = false;
      if (window.quantumPlayer) window.quantumPlayer.waterMonster = null;
      return;
    }
    // Andar novo: nasce do lado oposto ao do jogador (que começa em 1,1).
    // Se a água mudar e a célula dele secar, vai para a água mais próxima.
    if (!this.cell) this.spawnFar([{ x: 1, z: 1 }, this.playerCell()]);
    else if (!this.roam.has(this.key(this.cell))) {
      const from = this.cell;
      const near = [...this.roam].map((k) => k.split(',').map(Number))
        .sort((a, b) => ((a[0] - from.x) ** 2 + (a[1] - from.z) ** 2) - ((b[0] - from.x) ** 2 + (b[1] - from.z) ** 2))[0];
      if (near) this.moveTo({ x: near[0], z: near[1] });
    }
    if (this.target && !this.roam.has(this.key(this.target))) this.target = null;
    this.el.object3D.visible = Boolean(this.cell);
  },

  // Célula de piscina aberta (fora das pontes) mais longe de todos os pontos
  // de referência (o jogador e, num andar novo, a entrada): o lado oposto do mapa.
  spawnFar(refs) {
    let best = null;
    let bestScore = -1;
    this.pools.forEach((pool) => pool.forEach((k) => {
      if (this.bridges.has(k)) return;
      const [x, z] = k.split(',').map(Number);
      const score = Math.min(...refs.map((r) => (x - r.x) ** 2 + (z - r.z) ** 2));
      if (score > bestScore) { bestScore = score; best = { x, z }; }
    }));
    if (best) this.moveTo(best);
  },

  // Célula de piscina aberta a mais ou menos `cells` células do ponto (a mais
  // perto dessa distância, nunca mais perto que ela).
  spawnAround(ref, cells) {
    let best = null;
    let bestGap = Infinity;
    this.pools.forEach((pool) => pool.forEach((k) => {
      if (this.bridges.has(k)) return;
      const [x, z] = k.split(',').map(Number);
      const distance = Math.hypot(x - ref.x, z - ref.z);
      const gap = distance >= cells ? distance - cells : (cells - distance) * 4;
      if (gap < bestGap) { bestGap = gap; best = { x, z }; }
    }));
    if (best) this.moveTo(best);
  },

  moveTo(cell) {
    this.cell = cell;
    const center = window.quantumPhysics.cellToWorld(window.quantumWorld, cell.x, cell.z);
    this.el.object3D.position.set(center.x, this.el.object3D.position.y, center.z);
    this.target = null;
    this.previous = null;
    this.lostFor = 0;
    this.engaged = false;
  },

  // Caçando: primeiro passo do caminho pela água até a célula de água mais
  // perto do jogador. Vagando: uma vizinha qualquer (evita voltar para trás).
  chooseNext(hunting, player) {
    const neighbors = (cell) => MONSTER_N4
      .map(([dx, dz]) => ({ x: cell.x + dx, z: cell.z + dz }))
      .filter((c) => this.roam.has(this.key(c)));
    if (hunting) {
      const d = (c) => (c.x - player.x) ** 2 + (c.z - player.z) ** 2;
      const parent = new Map([[this.key(this.cell), null]]);
      const queue = [this.cell];
      let best = this.cell;
      for (let i = 0; i < queue.length; i += 1) {
        const cell = queue[i];
        if (d(cell) < d(best)) best = cell;
        neighbors(cell).forEach((next) => {
          const k = this.key(next);
          if (parent.has(k)) return;
          parent.set(k, cell);
          queue.push(next);
        });
      }
      if (best === this.cell) return null;
      let step = best;
      while (parent.get(this.key(step)) && this.key(parent.get(this.key(step))) !== this.key(this.cell)) {
        step = parent.get(this.key(step));
      }
      return step;
    }
    const options = neighbors(this.cell);
    if (!options.length) return null;
    const forward = options.filter((c) => !this.previous || this.key(c) !== this.key(this.previous));
    const pool = forward.length ? forward : options;
    return pool[Math.floor(Math.random() * pool.length)];
  },

  tick(time, delta) {
    if (!this.el.object3D.visible || !this.cell || !this.active()) return;
    {
      const head = this.data.player.object3D.getWorldPosition(this.headPosition);
      const p = this.el.object3D.position;
      const cells = Math.hypot(head.x - p.x, head.z - p.z) / (window.quantumWorld?.cellSize || 1.8);
      this.xray.update(time, window.quantumPlayer?.visor, cells);
    }
    // Exploração livre: paralisado no meio da piscina, cabeça e ombros para
    // fora da água, sem nadar, sem relâmpagos e sem tirar sanidade.
    if (window.quantumPlayer?.frozen) {
      this.target = null;
      this.rise = 0.5;
      this.dive = 0;
      this.leaving = false;
      // Só uma vez por lugar: fica virado para onde o jogador estava ao nascer.
      if (this.frozenAt !== this.key(this.cell)) {
        this.frozenAt = this.key(this.cell);
        this.data.player.object3D.getWorldPosition(this.headPosition);
        const p = this.el.object3D.position;
        this.yaw = Math.atan2(this.headPosition.x - p.x, this.headPosition.z - p.z);
      }
      this.el.object3D.position.y = 0.15 - (-0.5 - 0.25 * this.rise) * this.data.scale;
      this.el.object3D.rotation.y = this.yaw;
      window.quantumPlayer.waterMonster = null;
      return;
    }
    const dt = Math.min(delta || 16, 100) / 1000;
    const world = window.quantumWorld;
    const physics = window.quantumPhysics;
    const player = this.playerCell();
    const playing = Boolean(window.quantumPlayer?.active);
    const cellGap = Math.hypot(player.x - this.cell.x, player.z - this.cell.z);
    // Jogador dentro do LUGAR SEGURO (save-point.js): ele perde o rastro e
    // não encosta (o canteiro já fica fora da água; isto cobre a borda).
    this.data.player.object3D.getWorldPosition(this.headPosition);
    const sheltered = Boolean(window.quantumSafePlace?.contains(this.headPosition.x, this.headPosition.z, 0.15));
    const hunting = playing && !sheltered && cellGap <= this.data.senseCells;

    if (!this.target) this.target = this.chooseNext(hunting, player);
    const position = this.el.object3D.position;
    // Para logo antes de entrar na câmera (ele já encostou, ver touchRadius).
    const reach = Math.hypot(this.headPosition.x - position.x, this.headPosition.z - position.z);
    const near = hunting && reach < this.data.stopRadius;
    // Com o jogador a menos de 10 m ele só olha para o jogador (abaixo).
    const watching = hunting && reach < 10;
    if (this.target && !near) {
      const goal = physics.cellToWorld(world, this.target.x, this.target.z);
      const dx = goal.x - position.x;
      const dz = goal.z - position.z;
      const distance = Math.hypot(dx, dz);
      const duo = Boolean(window.quantumCoop?.active);
      const speed = hunting ? (duo ? this.data.duoHuntSpeed : this.data.huntSpeed) : (duo ? this.data.duoSpeed : this.data.speed);
      const step = speed * dt;
      if (distance <= step) {
        position.x = goal.x;
        position.z = goal.z;
        this.previous = this.cell;
        this.cell = this.target;
        this.target = null;
      } else {
        position.x += (dx / distance) * step;
        position.z += (dz / distance) * step;
        if (!watching) this.turnTo(Math.atan2(dx, dz), dt);
      }
    }

    // Distância real (m) até a cabeça do jogador, no plano.
    const gap = Math.hypot(this.headPosition.x - position.x, this.headPosition.z - position.z);
    if (hunting && gap < 10) this.turnTo(Math.atan2(this.headPosition.x - position.x, this.headPosition.z - position.z), dt);
    // Sobe mais um pouco quando o jogador está a menos de ~5 m.
    const wantRise = hunting ? Math.min(1, Math.max(0, (5 - gap) / 2)) : 0;
    this.rise += (wantRise - this.rise) * Math.min(1, dt * 1.8);
    // Debaixo de ponte: mergulha (some sob a laje) e volta do outro lado.
    const underBridge = this.bridges.has(this.key(this.cell)) || (this.target && this.bridges.has(this.key(this.target)));
    // Perdeu o jogador (por 5 s o jogador ficou numa ilha seca fora do alcance
    // da água dele, ou por 8 s a mais de 14 m: fugiu nadando) ou o jogador deu
    // um salto de fase: mergulha e reaparece do lado oposto do mapa.
    // Quão perto do jogador a água dele chega (células).
    const pool = this.poolOf?.get(this.key(this.cell));
    let reachGap = 0;
    if (pool) {
      reachGap = Infinity;
      pool.forEach((k) => {
        const [x, z] = k.split(',').map(Number);
        reachGap = Math.min(reachGap, Math.hypot(x - player.x, z - player.z));
      });
    }
    this.reachGap = reachGap;
    // Só conta depois de ele ter chegado perto (menos de 8 m) do jogador.
    if (playing && gap < 8) this.engaged = true;
    const outOfReach = playing && this.engaged && reachGap > 2.5;
    const outran = playing && this.engaged && gap > 14;
    this.lostFor = (outOfReach || outran) ? (this.lostFor || 0) + dt : 0;
    if (!this.leaving && this.lostFor > (outOfReach ? 5 : 8)) this.leaving = true;
    this.dive += ((underBridge || this.leaving ? 1 : 0) - this.dive) * Math.min(1, dt * 3);
    if (this.leaving && this.dive > 0.97) {
      this.leaving = false;
      this.spawnFar([player]);
    }
    const s = this.data.scale;
    const bob = Math.sin(time / 900) * 0.12;
    // Linha d'água no modelo (y de -1 a 1; olhos em ~0,45, ombros em ~-0,3):
    // na piscina aberta, no peito (cabeça e ombros para fora) e um pouco mais
    // baixa quando ele chega perto do jogador; no corredor estreito (ou indo
    // para um), no pescoço (y -0,1: só a cabeça, ±0,74 m, fica para fora).
    // Água em y = 0,15 (POOL_WATER_LEVEL do quantum-map).
    const narrowCell = !this.open.has(this.key(this.cell)) || (this.target && !this.open.has(this.key(this.target)));
    this.narrow += ((narrowCell ? 1 : 0) - this.narrow) * Math.min(1, dt * 3);
    const open = -0.62 - 0.2 * this.rise;
    const waterline = open + (-0.1 - open) * this.narrow + 1.7 * this.dive;
    position.y = 0.15 - waterline * s + bob;
    this.el.object3D.rotation.y = this.yaw;

    // Relâmpagos com ele a menos de ~15 m (a cada 7 a 16 s).
    if (hunting && gap < 15 && time > this.nextFlash) {
      if (this.nextFlash) this.flash();
      this.nextFlash = time + 7000 + Math.random() * 9000;
    }

    if (window.quantumPlayer) {
      // touching: encostou no jogador (e não está mergulhando para sumir).
      const touching = !sheltered && gap < this.data.touchRadius && this.dive < 0.5;
      window.quantumPlayer.waterMonster = playing && !sheltered ? { distance: gap, risen: Math.max(0, this.rise - this.dive), touching } : null;
    }
  },

  turnTo(angle, dt) {
    let diff = angle - this.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.yaw += diff * Math.min(1, dt * 3);
  },
});
