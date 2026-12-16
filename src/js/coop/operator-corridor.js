// Duo, lobby do OPERADOR (estilo FNaF 4): no lugar da porta amarela, a parede
// do fundo tem uma porta e uma janela (batente próprio, em operator-frame.js) que
// dão para um corredor de backrooms escuro, que passa de lado, atrás delas (o
// mapa do lobby abre o corredor, ver map-generator.js LOBBY_CORRIDOR).
// Na parede direita, perto da porta, um painel com uma botoeira só: o botão
// VERMELHO fecha/abre a porta (uma chapa de metal desce) e o BRANCO acende as
// luzes do corredor, que piscam como fluorescentes velhas. Porta fechada e luz
// acesa gastam energia da mesma reserva do Visor Zeta do explorador; se ela
// zerar, a porta abre e a luz apaga.
// Desktop: clique no botão (ou E olhando para ele, de perto). VR: encoste a mão.
//
// Em minutos aleatórios um partygoer vem pelo corredor até a porta. Ele só vai
// embora se a porta ficar fechada por 10 s seguidos enquanto ele está lá. Se
// chegar à porta aberta, fica parado no vão encarando o operador e o telão perde
// um pouco do sinal (estática leve por cima do mapa) até a porta ser fechada pelos 10 s.
// ?corredor=rapido: primeira visita em ~15 s e as seguintes a cada ~30 s, e a
// espiada da quina em poucos segundos (testes).
//
// Final do duo: quando o explorador passa da fase 5, ele aparece no corredor,
// do lado de fora, e um bando de partygoers bloqueia a porta (as luzes do
// corredor acendem). Ele borrifa o repelente de sorrisos (repellent-spray.js),
// os partygoers fogem pelo corredor, a porta abre e os dois se encontram.
//
// De vez em quando, sem aviso e sem vir até a porta, um partygoer aparece
// agachado na quina da curva, no fim do corredor, com 2/3 do corpo (e o
// balão) para fora da parede, espiando por alguns segundos, e some de novo.
// É só um susto: não conta como visita e não acontece durante uma.
import { SeamlessLoop } from '../seamless-loop.js?v=20261216-umi2';
import { buildWallGeometry } from '../components/level-geometry.js?v=20261207-swim2';
import { glitchFlash, glitchSound, corrupt } from './glitch-text.js?v=1';
import { drawBulbIcon, drawDoorIcon } from '../ui-icons.js?v=icones1';
import { buildOperatorFrame, DOOR_BOX, WINDOW_BOX } from './operator-frame.js?v=batente1';

const BUTTON_MODEL = 'url(assets/models/retro-button.glb)';
// Painel na parede direita, perto do canto da porta (em células antes da
// parede do fundo, ao longo de Z).
const PANEL_BEFORE_WALL = 1.9;
const PANEL_SIZE = { width: 0.56, height: 0.52 };
// Botoeira: ~30 cm de altura, um pouco à esquerda no painel (as etiquetas à direita).
const UNIT_HEIGHT = 0.3;
const UNIT_OFFSET = { x: -0.1, y: -0.04 };
// VR: encostar a palma ou a ponta dos dedos a menos disto (m) do botão aperta
// (o mais perto dos dois). Antes era 6 cm medidos da palma: quase impossível.
const TOUCH_RADIUS = 0.13;
// Pinça (mão) ou gatilho (controle): perto do botão, ou mirando o laser nele.
const PINCH_RADIUS = 0.35;
const AIM_MISS = 0.12;
const AIM_RANGE = 4;
// O painel inteiro (quadro, botoeira e áreas de toque) fica maior que o
// desenho original, para o operador achar e apertar no VR.
const PANEL_SCALE = 1.7;
const PRESS_DISTANCE = 1.7;
const DOOR_SECONDS = 0.9;
// Painel da porta piscando: período do pulso calmo e meio período do pisca de perigo.
const BLINK_CALM_MS = 1400;
const BLINK_DANGER_MS = 220;
// Cor do halo do painel (amarelo quente, como as luzes das Backrooms).
const GLOW_COLOR = '#ffd56a';
const MONSTER_MODEL = 'url(assets/models/partygoer.glb)';
// Partygoer que espera atrás da quina da curva (modelo com animações; o balão
// é um osso, e o fio também). Só o balão passa da quina, para o corredor.
const LURKER_MODEL = 'url(assets/models/partygoer-espreita.glb)';
// Agachado, parado, espiando a porta da sala.
const LURKER_CLIP = 'partygoer.mdl/@CIdle';
// Quanto da largura do corpo passa da quina para o corredor (2/3 à mostra) e
// quanto ele fica afastado da quina, para o fundo da curva (m).
const LURKER_OUT = 2 / 3;
const LURKER_BACK = 0.5;
// Sustos da espiada (ms): a primeira depois de FIRST, as outras a cada GAP,
// e cada uma dura STAY. Não aparece se uma visita vai começar em seguida.
// No ?corredor=rapido (testes) a espiada vem bem antes e mais vezes.
const LURK_FIRST = new URLSearchParams(location.search).get('corredor') === 'rapido' ? [3000, 6000] : [20000, 45000];
const LURK_GAP = new URLSearchParams(location.search).get('corredor') === 'rapido' ? [8000, 15000] : [30000, 80000];
const LURK_STAY = [2500, 5500];
const LURK_CLEAR_MS = 5000;
// Limbo do anjo (angel-limbo.js): enquanto o explorador tenta levar Waldosia
// (o anjo) até Opia (a flor), Opia vem enorme pelo corredor até a porta do
// operador, no mesmo minuto do relógio do explorador. A porta não fecha
// enquanto ela vem (texto quebrado e falha se ele tentar) e, se o explorador
// perder, ela entra e dá o jumpscare no operador.
const BLOOM_MODEL = 'url(assets/models/limbo-flower.glb)';
const BLOOM_MS = 60000;
// Jumpscare da Opia em três tempos: apagão com ela parada na porta
// (OPIA_STARE_MS), bote rápido até o rosto (OPIA_LUNGE_MS, o grito começa
// junto) e ela tremendo colada na cara até a tela cortar para o preto.
const OPIA_SCARE_MS = 2100;
// Partygoer na porta aberta: depois desta folga ele entra, dá o jumpscare no
// operador (e no explorador, pela rede) e a fase recomeça (game over).
const PARTY_GRACE_MS = 2500;
const PARTY_SCARE_MS = 1900;
const PARTY_STARE_MS = 320;
const PARTY_LUNGE_MS = 200;
const PARTY_SCREAM = 'assets/audio/sanity-jumpscare.mp3';
const OPIA_STARE_MS = 320;
const OPIA_LUNGE_MS = 190;
// Grito masculino autoral (Lika), distorcido: Opia pulando no rosto do operador.
const OPIA_SCREAM = 'assets/audio/opia-grito.mp3?v=1';
const APPROACH_SOUND = 'assets/audio/partygoer-approach.mp3';
const AMBIENCE_SOUND = 'assets/audio/operator-ambience.mp3';
// Música do final: a mesma do final do modo solo (phase-zero.js playEndingMusic).
const ENDING_MUSIC = 'assets/audio/solo-ending.mp3';
// Porta de ferro: uma batida ao fechar; com a criatura do outro lado, o som
// inteiro (várias pancadas com eco) algumas vezes enquanto ela esmurra a porta.
const SLAM_SOUND = 'assets/audio/door-bang.mp3';
const POUND_SOUND = 'assets/audio/door-bang-echo.mp3';
const POUND_TIMES = 3;
const POUND_GAP_MS = 2600;
const MONSTER_HEIGHT = 1.95;
// Bando do final: posições em metros a partir da porta (ao longo do corredor)
// e deslocamento de través; o explorador nasce mais adiante, de frente para eles.
const CROWD = [{ along: 0.9, across: -0.3 }, { along: 1.7, across: 0.35 }, { along: 2.5, across: -0.05 }];
const FINALE_SPAWN_ALONG = 5.5;
const FLEE_SPEED = 3.4;
// Partygoer correndo pelo corredor (m/s): rápido, mas dá tempo de fechar a porta
// ao ouvir o som de chegada (o objetivo do operador avisa na hora).
const MONSTER_SPEED = 1.7;
const CLOSED_TO_LEAVE_MS = 10000;
const DOOR_HEIGHT = 2.22;
const FACADE_DEPTH = 0.1;
const FAST = new URLSearchParams(location.search).get('corredor') === 'rapido';
// Primeira visita logo depois que o explorador começa a jogar (10 a 20 s) e,
// depois, uma a cada 20 a 50 s (ou 15 a 35 s no modo de teste).
const FIRST_VISIT = FAST ? [8000, 12000] : [9000, 16000];
const VISIT_GAP = FAST ? [12000, 28000] : [16000, 40000];
// Luminárias do teto do corredor (em células, ao longo de X).
const LAMP_CELLS = [2.5, 5.5, 9.5, 13.5, 16];
// Escuridão do corredor (js/corridor-dark.js): o preto vai chegando aos
// poucos ao longo de X, sem planos nem bordas. Em células: da janela para a
// esquerda até o preto total no fundo; da porta para a direita até quase
// preto na dobra (de onde vem o partygoer). `base` escurece o corredor todo.
// Com a luz acesa o meio clareia, mas as pontas continuam escuras.
const DARK = {
  off: { base: 0.55, leftFull: -13.9, leftStart: 4.2, leftMax: 1, rightStart: 8.4, rightFull: 17.3, rightMax: 0.95 },
  on: { base: 0.12, leftFull: -13.9, leftStart: 1.5, leftMax: 1, rightStart: 10, rightFull: 17.8, rightMax: 0.85 },
};
// Do lado esquerdo o corredor continua para fora do mapa (CORRIDOR_EXTENSION
// células a mais, só visual): o fundo fica bem longe, no escuro.
const CORRIDOR_EXTENSION = 15;
// Créditos quando os dois se encontram (um quadro a cada ENDING_LINE_S).
const ENDING_LINE_S = 3.6;
// Fim de jogo: quanto tempo o quadro FIM fica no headset antes de o VR fechar.
const GAME_OVER_VR_MS = 7000;
const ENDING_LINES = [
  ['VOCÊS SE ENCONTRARAM', ''],
  ['Cinco andares. Uma voz no escuro.', 'O operador guiou, o explorador chegou.'],
  ['NINGUÉM FICOU PARA TRÁS', 'O sinal está limpo. Por enquanto.'],
  ['MONACHOPSIS', 'obrigado por jogar'],
];

// Vertical slice: os créditos trazem o resumo da partida (coop-host.js
// sliceSummary; o operador guarda e o explorador recebe em window.coopSliceSummary).
function endingLines() {
  const summary = window.coopSliceSummary;
  if (!summary) return ENDING_LINES;
  return [
    ['VOCÊS SE ENCONTRARAM', `${summary.time} do lobby até aqui.`],
    [`O LABIRINTO TENTOU ${summary.moves} VEZES`, `${summary.walls} paredes fecharam. ${summary.scans} varredura(s) abriram caminho.`],
    ['A IA APRENDEU COM VOCÊS', `${summary.learned ?? 0} lições nesta partida (${summary.aiUpdates ?? 0} desde que ela nasceu). Q-learning.`],
    ['O ACASO FOI QUÂNTICO', `${summary.quantum ?? 0} colapsos medidos em qubits reais (${summary.origin || 'IBM'}).`],
    ['UMA VOZ NO ESCURO', 'O jogo completo tem 5 fases e uma IA que aprende com vocês.'],
    ['MONACHOPSIS', 'obrigado por jogar'],
  ];
}

// Caixa de um nó (só as malhas visíveis), no espaço local de `space`.
function localBox(node, space) {
  const box = new THREE.Box3();
  space.updateMatrixWorld(true);
  const inverse = space.matrixWorld.clone().invert();
  node.traverse((child) => {
    if (!child.isMesh || !child.visible) return;
    let hidden = false;
    for (let p = child; p && p !== node; p = p.parent) if (!p.visible) hidden = true;
    if (hidden) return;
    if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
    const part = child.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(child.matrixWorld));
    box.union(part);
  });
  return box;
}

const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

function hint(text) {
  document.querySelector('a-scene')?.emit('interaction-hint', { text });
}

function wallMaterial(width, height) {
  return `src: #wall-texture; repeat: ${(width / 1.05).toFixed(3)} ${(height / 1.4).toFixed(3)}; roughness: 1`;
}

AFRAME.registerComponent('operator-corridor', {
  // guest: o explorador que chegou à sala do operador vê a mesma porta e o
  // mesmo corredor, mas o painel é do operador (porta e luz vêm dele pela rede).
  // frozen: exploração livre do duo (free-roam.js), sem rede: o bando de
  // partygoers fica paralisado na porta, as luzes acesas e a porta aberta.
  schema: { guest: { default: false }, frozen: { default: false } },

  init() {
    this.doorClosed = false;
    this.lightsOn = false;
    this.doorY = 0;
    this.doorHeight = 2.12;
    this.lastPress = 0;
    this.touching = {};
    this.head = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.world = new THREE.Vector3();
    this.toTarget = new THREE.Vector3();
    this.placed = false;
    this.monsterState = 'away';
    this.monsterS = 0;
    this.closedSince = null;
    this.nextVisit = null;
    // Posições (no painel) do botão vermelho e do branco, para as etiquetas.
    this.zones = { door: { x: -0.05, y: 0.015 }, light: { x: -0.1, y: -0.128 } };
    this.build();

    this.onWorld = ({ detail }) => this.place(detail?.corridor || null);
    this.onKey = (event) => {
      if (event.code !== 'KeyE' || event.repeat || !this.el.object3D.visible) return;
      if (event.target instanceof HTMLInputElement) return;
      const target = this.lookedAt();
      if (target) this.press(target, 'tecla');
    };
    // O outro jogador viu o encontro primeiro: os créditos começam aqui também.
    this.onRemoteEnding = () => {
      if (!this.ending && !this.data.frozen && this.finaleGeo) this.startEnding(performance.now(), true);
    };
    this.el.sceneEl.addEventListener('maze-world-updated', this.onWorld);
    this.el.sceneEl.addEventListener('coop-ending', this.onRemoteEnding);
    this.onPinch = ({ detail }) => this.pinchPanel(detail?.hand);
    document.getElementById('player')?.addEventListener('hand-pinchstart', this.onPinch);
    window.addEventListener('keydown', this.onKey);
    this.ensureCorridor();
  },

  remove() {
    if (this.alarmOn) {
      this.monsterState = 'away';
      this.updateAlarm(performance.now());
    }
    this.el.sceneEl.removeEventListener('maze-world-updated', this.onWorld);
    this.el.sceneEl.removeEventListener('coop-ending', this.onRemoteEnding);
    document.getElementById('player')?.removeEventListener('hand-pinchstart', this.onPinch);
    window.removeEventListener('keydown', this.onKey);
    this.stopApproach();
    this.ambience?.pause();
    if (window.quantumCorridorDark) window.quantumCorridorDark.corrZ[2] = 0;
  },

  // O lobby pode ter sido desenhado antes de virar operador: redesenha com o corredor.
  ensureCorridor() {
    const world = window.quantumWorld;
    if (window.quantumPlayer?.floor !== 0 || !world || (window.quantumCoop?.role !== 'operator' && !this.data.guest)) {
      // Fora do lobby a escuridão do corredor não vale (o mapa é outro).
      if (window.quantumCorridorDark) window.quantumCorridorDark.corrZ[2] = 0;
      return;
    }
    const corridor = window.LOBBY_CORRIDOR;
    if (corridor && world.maze?.[corridor.wallZ]?.[Math.round(corridor.doorCell)] === 'F') {
      this.place(corridor);
      return;
    }
    // Poucas tentativas: redesenhar o lobby é caro.
    this.redraws = (this.redraws || 0) + 1;
    if (this.redraws <= 2) document.getElementById('quantum-map')?.components['quantum-map']?.renderMap();
  },

  build() {
    const root = this.el;
    root.object3D.visible = false;
    this.makeHazardTexture();

    // Batente da porta e da janela, montado em geometria (operator-frame.js).
    // O vidro é um plano quase transparente no vão da janela.
    this.frame = document.createElement('a-entity');
    this.frame.setObject3D('mesh', buildOperatorFrame());
    root.appendChild(this.frame);
    this.fitFrame();

    // Parede do fundo (com os vãos da porta e da janela), montada em pedaços.
    this.facade = document.createElement('a-entity');
    root.appendChild(this.facade);
    this.glass = document.createElement('a-plane');
    this.glass.setAttribute('material', 'shader: flat; color: #9fb7a8; transparent: true; opacity: 0.07; depthWrite: false; side: double');
    root.appendChild(this.glass);

    // Chapa de metal que desce e fecha a porta (do lado do corredor).
    this.door = document.createElement('a-entity');
    const plate = document.createElement('a-box');
    plate.setAttribute('material', 'color: #7b7e80; metalness: 0.15; roughness: 0.7');
    this.door.appendChild(plate);
    for (let i = 0; i < 6; i += 1) {
      const rib = document.createElement('a-box');
      rib.setAttribute('material', 'color: #55585b; metalness: 0.15; roughness: 0.75');
      rib.dataset.rib = String(i);
      this.door.appendChild(rib);
    }
    const stripes = document.createElement('a-plane');
    stripes.setAttribute('material', 'shader: flat; src: #operator-hazard; transparent: true');
    stripes.dataset.stripes = 'true';
    this.door.appendChild(stripes);
    this.plate = plate;
    root.appendChild(this.door);

    // Luminárias do corredor: apagadas até alguém apertar o botão branco.
    this.lamps = LAMP_CELLS.map(() => {
      const lamp = document.createElement('a-plane');
      lamp.setAttribute('rotation', '90 0 0');
      lamp.setAttribute('material', 'shader: flat; color: #2a2a22; src: #light-panel-texture');
      root.appendChild(lamp);
      return lamp;
    });
    this.lights = [0, 1].map((index) => {
      const light = document.createElement('a-entity');
      light.setAttribute('light', 'type: point; color: #f6e7b0; intensity: 0; distance: 6.5; decay: 1.4');
      light.dataset.index = String(index);
      root.appendChild(light);
      return light;
    });

    // O partygoer (escondido até a primeira visita).
    this.monster = document.createElement('a-entity');
    this.monsterBody = document.createElement('a-entity');
    this.monsterBody.setAttribute('gltf-model', MONSTER_MODEL);
    this.monsterBody.addEventListener('model-loaded', () => this.fitMonster());
    this.monster.appendChild(this.monsterBody);
    this.monster.object3D.visible = false;
    root.appendChild(this.monster);

    // O partygoer escondido atrás da quina, esperando (balão para fora).
    this.lurker = document.createElement('a-entity');
    this.lurkerBody = document.createElement('a-entity');
    this.lurkerBody.setAttribute('gltf-model', LURKER_MODEL);
    this.lurkerBody.setAttribute('animation-mixer', `clip: ${LURKER_CLIP}; loop: repeat`);
    this.lurkerBody.addEventListener('model-loaded', () => this.fitLurker());
    this.lurker.appendChild(this.lurkerBody);
    this.lurker.object3D.visible = false;
    root.appendChild(this.lurker);

    // A flor do limbo (o modelo só carrega na primeira vez que ela aparece).
    this.bloom = document.createElement('a-entity');
    this.bloomBody = document.createElement('a-entity');
    this.bloomBody.object3D.scale.setScalar(1.15);
    this.bloomBody.object3D.position.y = 1.05;
    this.bloom.appendChild(this.bloomBody);
    this.bloom.object3D.visible = false;
    root.appendChild(this.bloom);

    // Painel: uma botoeira (botão vermelho = porta, branco = luz) com etiquetas.
    this.panel = document.createElement('a-entity');
    this.panelCanvas = document.createElement('canvas');
    this.panelCanvas.width = 512;
    this.panelCanvas.height = Math.round(512 * (PANEL_SIZE.height / PANEL_SIZE.width));
    const board = document.createElement('a-plane');
    board.setAttribute('width', PANEL_SIZE.width);
    board.setAttribute('height', PANEL_SIZE.height);
    board.setAttribute('material', 'shader: flat; color: #ffffff; transparent: true');
    board.addEventListener('loaded', () => {
      this.panelTexture = new THREE.CanvasTexture(this.panelCanvas);
      if ('colorSpace' in this.panelTexture) this.panelTexture.colorSpace = THREE.SRGBColorSpace;
      const mesh = board.getObject3D('mesh');
      mesh.material.map = this.panelTexture;
      mesh.material.needsUpdate = true;
      this.boardMaterial = mesh.material;
      this.drawPanel();
    });
    this.panel.appendChild(board);
    this.makeGlow();
    this.makeUnit();
    root.appendChild(this.panel);
  },

  // Brilho em volta do painel (halo amarelado, suave nas bordas), atrás do
  // quadro: chama o operador para ir mexer. blinkPanel faz ele respirar.
  makeGlow() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 60, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.55)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.MeshBasicMaterial({
      map: texture, color: GLOW_COLOR, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_SIZE.width * 1.55, PANEL_SIZE.height * 1.6), material);
    glow.position.set(0, 0, -0.004);
    this.panel.object3D.add(glow);
    this.glow = glow;
  },

  // A botoeira e duas áreas de toque invisíveis (uma em cada botão).
  makeUnit() {
    const unit = document.createElement('a-entity');
    unit.setAttribute('gltf-model', BUTTON_MODEL);
    unit.setAttribute('position', `${UNIT_OFFSET.x} ${UNIT_OFFSET.y} 0.002`);
    unit.addEventListener('model-loaded', () => this.fitUnit());
    this.unit = unit;
    this.panel.appendChild(unit);
    const zone = (kind) => {
      const box = document.createElement('a-box');
      box.classList.add('clickable');
      box.dataset.corridorButton = kind;
      box.setAttribute('width', 0.11);
      box.setAttribute('height', 0.11);
      box.setAttribute('depth', 0.08);
      box.setAttribute('material', 'shader: flat; transparent: true; opacity: 0; depthWrite: false');
      box.addEventListener('click', () => {
        if (this.distanceTo(box) < PRESS_DISTANCE + 0.6) this.press(kind, 'clique');
        else hint('PAINEL DA PORTA — Chegue mais perto para apertar.');
      });
      this.panel.appendChild(box);
      return box;
    };
    this.doorButton = zone('door');
    this.lightButton = zone('light');
    this.placeZones();
  },

  placeZones() {
    [[this.doorButton, this.zones.door], [this.lightButton, this.zones.light]].forEach(([box, at]) => {
      box.object3D.position.set(at.x, at.y, 0.05);
    });
  },

  // Botoeira de pé, com a frente (+Z) para fora da parede e ~30 cm de altura.
  fitUnit() {
    const unit = this.unit;
    const mesh = unit.getObject3D('mesh');
    if (!mesh) return;
    const space = unit.object3D;
    mesh.position.set(0, 0, 0);
    mesh.quaternion.identity();
    mesh.scale.setScalar(1);
    const cap = mesh.getObjectByName('Button');
    const glass = mesh.getObjectByName('Body_GlassChannel_0');
    const all = localBox(mesh, space);
    const size = all.getSize(new THREE.Vector3());
    const center = all.getCenter(new THREE.Vector3());
    // Para fora: o eixo mais fino, com o sinal de onde o botão branco fica.
    const dims = [size.x, size.y, size.z];
    const thin = dims.indexOf(Math.min(...dims));
    const out = cap ? localBox(cap, space).getCenter(new THREE.Vector3()).sub(center) : AXES[2];
    const sign = Math.sign(out.getComponent(thin)) || 1;
    mesh.quaternion.setFromUnitVectors(AXES[thin].clone().multiplyScalar(sign), AXES[2]);
    let box = localBox(mesh, space);
    let fitted = box.getSize(new THREE.Vector3());
    // O botão branco fica embaixo e a lâmpada vermelha em cima.
    if (cap && glass) {
      const capY = localBox(cap, space).getCenter(new THREE.Vector3()).y;
      const glassY = localBox(glass, space).getCenter(new THREE.Vector3()).y;
      if (capY > glassY) mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(AXES[2], Math.PI));
      box = localBox(mesh, space);
      fitted = box.getSize(new THREE.Vector3());
    }
    mesh.scale.setScalar(UNIT_HEIGHT / Math.max(fitted.y, 0.0001));
    box = localBox(mesh, space);
    const middle = box.getCenter(new THREE.Vector3());
    mesh.position.set(-middle.x, -middle.y, -box.min.z);
    mesh.updateMatrixWorld(true);

    // Materiais próprios para o vermelho e o branco acenderem sozinhos.
    const own = (node) => {
      let material = null;
      node?.traverse((child) => {
        if (child.isMesh) {
          child.material = child.material.clone();
          material = material || child.material;
        }
      });
      return material;
    };
    this.redLamp = own(glass);
    this.whiteLamp = own(cap);
    const zoneAt = (node, fallback) => {
      if (!node) return fallback;
      const c = localBox(node, space).getCenter(new THREE.Vector3());
      return { x: UNIT_OFFSET.x + c.x, y: UNIT_OFFSET.y + c.y };
    };
    this.zones = { door: zoneAt(glass, this.zones.door), light: zoneAt(cap, this.zones.light) };
    this.placeZones();
    // Para o botão branco afundar ao apertar: -Z da botoeira no espaço do pai dele.
    if (cap) {
      const toParent = cap.parent.matrixWorld.clone().invert().multiply(space.matrixWorld);
      const a = new THREE.Vector3(0, 0, 0).applyMatrix4(toParent);
      const b = new THREE.Vector3(0, 0, -0.007).applyMatrix4(toParent);
      this.capRest = cap.position.clone();
      this.capPress = b.sub(a);
      this.cap = cap;
    }
    window.coopCorridorUnit = { zones: this.zones, size: box.getSize(new THREE.Vector3()).toArray() };
    this.updateLamps();
  },

  // Ajusta o modelo para ~1,95 m, com os pés no chão, olhando para +Z.
  fitMonster(body = this.monsterBody) {
    const mesh = body.getObject3D('mesh');
    if (!mesh) return;
    mesh.traverse((node) => {
      if (node.isMesh) node.frustumCulled = false;
    });
    // Mede com o corpo e a entidade dele na origem (o bando do final já nasce
    // posicionado e girado) e depois devolve a entidade ao lugar.
    const holder = body.object3D.parent;
    const saved = { p: holder.position.clone(), q: holder.quaternion.clone(), s: holder.scale.clone() };
    holder.position.set(0, 0, 0);
    holder.quaternion.identity();
    body.object3D.scale.setScalar(1);
    body.object3D.position.set(0, 0, 0);
    body.object3D.rotation.set(0, 0, 0);
    holder.updateMatrixWorld(true);
    const parentInverse = holder.parent ? holder.parent.matrixWorld.clone().invert() : new THREE.Matrix4();
    const box = new THREE.Box3().setFromObject(mesh).applyMatrix4(parentInverse);
    holder.position.copy(saved.p);
    holder.quaternion.copy(saved.q);
    const size = box.getSize(new THREE.Vector3());
    const tall = Math.max(size.y, 0.01);
    const scale = MONSTER_HEIGHT / tall;
    body.object3D.scale.setScalar(scale);
    const center = box.getCenter(new THREE.Vector3());
    body.object3D.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    if (body === this.monsterBody) window.coopCorridorMonster = { height: size.y, width: size.x, depth: size.z, scale };
  },

  // Mede o partygoer escondido (malhas com esqueleto: a caixa vem dos ossos),
  // escala para a altura dos outros e guarda onde fica o balão no modelo.
  fitLurker() {
    const mesh = this.lurkerBody.getObject3D('mesh');
    if (!mesh) return;
    const holder = this.lurker.object3D;
    const saved = { p: holder.position.clone(), q: holder.quaternion.clone() };
    holder.position.set(0, 0, 0);
    holder.quaternion.identity();
    this.lurkerBody.object3D.scale.setScalar(1);
    this.lurkerBody.object3D.position.set(0, 0, 0);
    holder.updateMatrixWorld(true);
    const parentInverse = holder.parent ? holder.parent.matrixWorld.clone().invert() : new THREE.Matrix4();
    const body = new THREE.Box3();
    const balloon = new THREE.Box3();
    // Mede ao carregar, ainda na pose de descanso (em pé): a animação agachada
    // só mexe nos ossos no próximo quadro.
    mesh.traverse((node) => {
      if (!node.isMesh) return;
      node.frustumCulled = false;
      // Com esqueleto, a caixa sai da pose dos ossos (no espaço da malha).
      if (node.isSkinnedMesh) node.computeBoundingBox();
      else if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
      const box = (node.isSkinnedMesh ? node.boundingBox : node.geometry.boundingBox).clone()
        .applyMatrix4(node.matrixWorld).applyMatrix4(parentInverse);
      // O balão escapa da escuridão do corredor (js/corridor-dark.js vive no
      // pedaço de névoa do shader): o vermelho aparece mesmo com a luz apagada.
      if (/baloon|balloon/i.test(node.material?.name || '')) {
        balloon.union(box);
        node.material.fog = false;
        // Um brilho vermelho fraco: no escuro do fundo ele ainda se destaca.
        node.material.emissive?.set('#a0141a');
        node.material.emissiveIntensity = 0.55;
        node.material.needsUpdate = true;
      } else {
        body.union(box);
      }
    });
    holder.position.copy(saved.p);
    holder.quaternion.copy(saved.q);
    if (body.isEmpty()) return;
    const scale = MONSTER_HEIGHT / Math.max(body.max.y - body.min.y, 0.01);
    // Espelhado (X negativo): o balão vai para a mão do lado do corredor.
    this.lurkerBody.object3D.scale.set(-scale, scale, scale);
    this.lurkerBody.object3D.position.y = -body.min.y * scale;
    const center = body.getCenter(new THREE.Vector3());
    // Largura (ombro a ombro, com os braços) e centro do corpo, já espelhado.
    this.lurkerBalloon = { x: -center.x * scale, z: center.z * scale, width: (body.max.x - body.min.x) * scale };
    this.placeLurker();
  },

  // Na curva, agachado e virado para a porta da sala: 1/3 do corpo fica atrás
  // da quina e 2/3 (com o balão) aparecem no corredor, espiando o operador.
  placeLurker() {
    const spot = this.lurkerSpot;
    const fit = this.lurkerBalloon;
    if (!spot || !fit) return;
    // O modelo olha para +Z; girado -90° ele olha para -X (para a porta), e a
    // largura do corpo fica ao longo de Z, atravessando a quina.
    const yaw = -Math.PI / 2;
    const centerX = fit.x * Math.cos(yaw) + fit.z * Math.sin(yaw);
    const centerZ = -fit.x * Math.sin(yaw) + fit.z * Math.cos(yaw);
    this.lurker.object3D.rotation.set(0, yaw, 0);
    this.lurker.object3D.position.set(
      spot.x + LURKER_BACK - centerX,
      0,
      spot.cornerZ - (LURKER_OUT - 0.5) * fit.width - centerZ,
    );
    this.updateLurker();
  },

  // Espiada aleatória: aparece por uns segundos e some. Nunca junto com uma
  // visita do partygoer ou com a flor do limbo (é o mesmo caminho).
  updateLurker(now = performance.now()) {
    const pick = ([min, max]) => min + Math.random() * (max - min);
    const ready = Boolean(this.placed && this.lurkerSpot && this.lurkerBalloon);
    const clear = this.monsterState === 'away' && !this.bloom.object3D.visible;
    if (!ready) {
      this.nextLurk = null;
      this.lurkUntil = 0;
    } else if (this.nextLurk == null) {
      this.nextLurk = now + pick(LURK_FIRST);
    } else if (!clear) {
      this.lurkUntil = 0;
    } else if (!this.lurkUntil && now >= this.nextLurk) {
      // Uma visita logo em seguida: deixa para depois, para não confundir.
      if (this.nextVisit != null && this.nextVisit - now < LURK_CLEAR_MS) this.nextLurk = now + pick(LURK_FIRST);
      else this.lurkUntil = now + pick(LURK_STAY);
    } else if (this.lurkUntil && now >= this.lurkUntil) {
      this.lurkUntil = 0;
      this.nextLurk = now + pick(LURK_GAP);
    }
    const show = ready && clear && Boolean(this.lurkUntil);
    if (this.lurker.object3D.visible !== show) this.lurker.object3D.visible = show;
  },

  scheduleVisit(now = performance.now()) {
    // Vertical slice: só a visita roteirizada (junto com a jaula, em updateMonster).
    if (window.coopOperator?.slice) {
      this.nextVisit = Infinity;
      return;
    }
    const [min, max] = this.visited ? VISIT_GAP : FIRST_VISIT;
    this.nextVisit = now + min + Math.random() * (max - min);
  },

  // Começa uma visita: aparece depois da curva, no fim do corredor, e vem até a porta.
  startVisit() {
    if (!this.placed) return;
    this.monsterState = 'coming';
    this.visited = true;
    this.closedSince = this.doorClosed ? performance.now() : null;
    this.pounds = 0;
    this.lastPound = 0;
    this.playApproach();
    this.monsterS = 0;
    this.monster.object3D.visible = true;
    this.placeMonster();
    this.el.sceneEl.emit('operator-corridor', { monster: 'coming' });
    // As luzes do corredor tremem quando ele chega.
    this.lightGlitchUntil = performance.now() + 1500;
    // O texto (feche a porta) é o objetivo do operador, em coop-tutorial.js.
  },

  // Som da criatura enquanto ela vem pelo corredor (mais alto quanto mais perto).
  playApproach() {
    // Web Audio (como o som ambiente): toca mesmo sem um clique recente, em
    // loop sem emenda, e já fica carregado desde o lobby (preloadApproach).
    this.preloadApproach();
    this.approach.volume = 0.6;
    this.approach.play().catch(() => {});
  },

  preloadApproach() {
    if (this.approach) return;
    this.approach = new SeamlessLoop(APPROACH_SOUND, 0.6);
    this.approach.preload();
  },

  preloadSound(key, url) {
    this.sounds = this.sounds || {};
    if (this.sounds[key]) return;
    this.sounds[key] = new Audio(url);
    this.sounds[key].preload = 'auto';
    this.sounds[key].load();
  },

  playSound(key, url, volume) {
    this.sounds = this.sounds || {};
    if (!this.sounds[key]) this.sounds[key] = new Audio(url);
    const sound = this.sounds[key];
    sound.volume = volume;
    sound.currentTime = 0;
    sound.play().catch(() => {});
  },

  stopApproach() {
    if (this.approach && !this.approach.paused) this.approach.pause();
  },

  // Caminho: fim do corredor (depois da curva) -> corredor -> frente da porta -> vão.
  pathPoint(s) {
    const path = this.path;
    let left = Math.max(0, Math.min(s, this.pathLength));
    for (let i = 1; i < path.length; i += 1) {
      const a = path[i - 1];
      const b = path[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (left <= length || i === path.length - 1) {
        const t = length > 0 ? Math.min(1, left / length) : 1;
        return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: b.x - a.x, dz: b.z - a.z };
      }
      left -= length;
    }
    return { ...path[path.length - 1], dx: 0, dz: -1 };
  },

  placeMonster() {
    if (!this.path) return;
    const point = this.pathPoint(this.monsterS);
    this.monster.object3D.position.set(point.x, 0, point.z);
    // Olha para onde anda; voltando, olha para o outro lado. Parado no vão, encara a sala.
    let dx = point.dx;
    let dz = point.dz;
    if (this.monsterState === 'leaving') {
      dx = -dx;
      dz = -dz;
    }
    if (this.monsterState === 'door') {
      dx = 0;
      dz = -1;
    }
    this.monster.object3D.rotation.set(0, Math.atan2(dx, dz), 0);
  },

  // Duo: o explorador chegou à sala com o repelente de sorrisos: os partygoers
  // fogem e não voltam mais. Antes disso, avisa quando ele acha a lata.
  checkRepellent() {
    const host = window.coopOperator;
    if (!host) return false;
    if (host.repellent && !this.repellentFound) {
      this.repellentFound = true;
      hint('O EXPLORADOR ACHOU O REPELENTE — Aguente firme até ele chegar.');
    }
    // Na chegada não há mais visitas: o bando do final (updateFinale) toma conta.
    const repelled = Boolean(host.world?.state?.kind === 'arrival');
    if (repelled && !this.repelled) {
      this.repelled = true;
      if (this.monsterState === 'coming' || this.monsterState === 'door') {
        this.monsterState = 'leaving';
        this.stopApproach();
        this.setThreat(false);
      }
    }
    return this.repelled;
  },

  updateMonster(now, dt) {
    // Só aparece com a partida em andamento (explorador jogando) e enquanto o
    // repelente não chegou.
    const repelled = this.checkRepellent();
    if (this.monsterState === 'attack') {
      this.animatePartyAttack(now);
      return;
    }
    if (this.monsterState === 'away' && (repelled || !window.coopOperator?.playing?.())) {
      this.nextVisit = null;
      return;
    }
    if (this.nextVisit === null) this.scheduleVisit(now);
    const sliceVisit = window.coopOperator?.slice && window.coopOperator.sliceVisitAt != null && !this.sliceVisited;
    if (this.monsterState === 'away' && sliceVisit) {
      this.sliceVisited = true;
      this.startVisit();
      return;
    }
    if (this.monsterState === 'away') {
      if (now >= this.nextVisit) this.startVisit();
      return;
    }

    // Porta fechada por 10 s seguidos com ele lá: ele vai embora.
    if (this.monsterState !== 'leaving') {
      if (this.doorClosed) {
        if (this.closedSince === null) {
          this.closedSince = now;
          this.pounds = 0;
          this.lastPound = 0;
        }
        // Na porta, do outro lado: esmurra a porta de ferro algumas vezes.
        const atDoor = this.monsterState === 'door' || (this.monsterState === 'coming' && this.pathLength - this.monsterS < 1.2);
        if (atDoor && this.pounds < POUND_TIMES && now - this.lastPound > POUND_GAP_MS) {
          this.pounds += 1;
          this.lastPound = now;
          this.playSound('pound', POUND_SOUND, 0.95);
        }
        if (now - this.closedSince >= CLOSED_TO_LEAVE_MS) {
          this.monsterState = 'leaving';
          this.stopApproach();
          this.setThreat(false);
          this.el.sceneEl.emit('operator-corridor', { monster: 'leaving' });
          hint('ELE FOI EMBORA — Por enquanto.');
        }
      } else {
        this.closedSince = null;
      }
    }

    if (this.monsterState === 'coming') {
      this.monsterS = Math.min(this.pathLength, this.monsterS + MONSTER_SPEED * dt);
      if (this.approach) {
        const t = this.monsterS / Math.max(0.01, this.pathLength);
        // Porta fechada abafa o som.
        this.approach.volume = Math.min(1, (0.6 + 0.4 * t) * (this.doorClosed ? 0.6 : 1));
      }
      if (this.monsterS >= this.pathLength) {
        this.monsterState = 'door';
        this.stopApproach();
        this.openAtDoorSince = this.doorClosed ? null : now;
        if (!this.doorClosed) this.scare();
      }
    } else if (this.monsterState === 'door') {
      // Porta aberta com ele no vão: passou a folga, ele entra (game over).
      if (!this.doorClosed && !this.data.guest && !this.repelled) {
        if (this.openAtDoorSince == null) this.openAtDoorSince = now;
        if (now - this.openAtDoorSince > PARTY_GRACE_MS) {
          this.startPartyAttack(now);
          return;
        }
      } else {
        this.openAtDoorSince = null;
      }
      // Parado no vão: com a porta aberta, o telão pega estática leve.
      this.setThreat(!this.doorClosed);
    } else if (this.monsterState === 'leaving') {
      this.monsterS -= MONSTER_SPEED * 1.4 * dt;
      if (this.monsterS <= 0) {
        this.monsterState = 'away';
        this.monster.object3D.visible = false;
        this.closedSince = null;
        this.scheduleVisit(now);
        this.drawPanel();
        this.el.sceneEl.emit('operator-corridor', { monster: 'away' });
      }
    }
    this.placeMonster();
    // Leve balanço, como se flutuasse ao andar.
    this.monsterBody.object3D.rotation.z = this.monsterState === 'door' ? 0 : Math.sin(now / 260) * 0.03;
    if (now - (this.lastPanel || 0) > 250) {
      this.lastPanel = now;
      this.drawPanel();
    }
  },

  // TV do lobby: desenha a imagem da câmera do corredor em `target`. Para a
  // imagem não sumir no escuro, a escuridão do corredor sai e a luz ambiente
  // sobe só durante esse desenho (visão noturna da câmera).
  feedReady() {
    return Boolean(this.placed && this.feedCamera && this.el.object3D.visible && !this.data.guest);
  },

  feedStatus() {
    if (this.bloom.object3D.visible) return this.bloomScared ? 'door' : 'coming';
    return this.monsterState === 'door' ? 'door' : (this.monsterState === 'coming' ? 'coming' : 'clear');
  },

  renderFeed(renderer, target) {
    const scene = this.el.sceneEl.object3D;
    const dark = window.quantumCorridorDark;
    const darkBefore = dark ? dark.corrZ[2] : 0;
    if (dark) dark.corrZ[2] = 0;
    const ambient = document.getElementById('ambient-light')?.getObject3D('light');
    const ambientBefore = ambient?.intensity;
    if (ambient) ambient.intensity = Math.max(ambientBefore, 1.7);
    const fog = scene.fog;
    const fogBefore = fog?.density;
    if (fog && fogBefore !== undefined) fog.density = Math.min(fogBefore, 0.04);
    renderer.setRenderTarget(target);
    renderer.render(scene, this.feedCamera);
    if (fog && fogBefore !== undefined) fog.density = fogBefore;
    if (ambient) ambient.intensity = ambientBefore;
    if (dark) dark.corrZ[2] = darkBefore;
  },

  updateBloom(now, time) {
    const limbo = window.coopOperator?.limbo;
    const scaring = this.bloomScareAt && now - this.bloomScareAt < OPIA_SCARE_MS;
    const chasing = Boolean(this.path && limbo && (limbo.state === 'playing' || limbo.state === 'fail'));
    if (!chasing && !scaring) {
      if (this.bloom.object3D.visible) this.bloom.object3D.visible = false;
      this.bloomScared = false;
      this.bloomSince = null;
      this.bloomScareAt = 0;
      return;
    }
    if (!this.bloomBody.hasAttribute('gltf-model')) this.bloomBody.setAttribute('gltf-model', BLOOM_MODEL);
    const camera = this.el.sceneEl.camera;
    if (camera) camera.getWorldPosition(this.toTarget);
    if (limbo && this.bloomSince !== limbo.since) {
      this.bloomSince = limbo.since;
      this.bloomScared = false;
      this.bloomScareAt = 0;
      // Grito já carregado: no jumpscare ele precisa sair no mesmo quadro do bote.
      this.preloadSound('bloom-scare', OPIA_SCREAM);
      // O texto (Opia vindo, guie o explorador) é o objetivo do operador (coop-tutorial.js).
      // A porta abre sozinha: Opia não deixa ninguém se trancar.
      if (this.doorClosed) {
        this.doorClosed = false;
        this.sendPower();
        this.updateLamps();
        this.doorFailure('A PORTA ABRIU SOZINHA');
      }
    }
    // Jumpscare: apagão, bote até o rosto e Opia tremendo colada na cara.
    if (this.bloomScareAt) {
      this.animateOpiaScare(now, camera);
      return;
    }
    if (!limbo) return;
    const elapsed = limbo.clock ? limbo.clock.elapsed + (now - limbo.clock.at) : now - limbo.since;
    const p = limbo.state === 'playing' ? Math.min(1, elapsed / BLOOM_MS) : 1;
    const point = this.pathPoint(p * Math.max(0, this.pathLength - 0.55));
    this.bloom.object3D.visible = true;
    this.bloom.object3D.position.set(point.x + Math.sin(time / 500) * 0.06, Math.sin(time / 330) * 0.05, point.z);
    // Sempre de frente para o operador (o modelo olha para +Z).
    if (camera) this.bloom.object3D.rotation.set(0, Math.atan2(this.toTarget.x - point.x, this.toTarget.z - point.z), Math.sin(time / 260) * 0.04);
    // O explorador perdeu (tempo ou parede): Opia entra e dá o jumpscare.
    if ((limbo.state === 'fail' || p >= 1) && !this.bloomScared) {
      this.bloomScared = true;
      this.bloomScareAt = now;
      this.bloomScareFrom = this.bloom.object3D.position.clone();
      this.startOpiaScare(now);
    }
  },

  startOpiaScare(now) {
    const scene = this.el.sceneEl;
    const timers = (this.scareTimers = this.scareTimers || []);
    timers.splice(0).forEach((id) => window.clearTimeout(id));
    const later = (ms, fn) => timers.push(window.setTimeout(fn, ms));
    this.preloadSound('bloom-scare', OPIA_SCREAM);
    // O explorador fica sabendo que o operador foi pego (coop-explorer.js).
    window.coopOperator?.operatorCaught?.('opia');
    // 1) Apagão: as luzes morrem e ela fica parada na porta, tremendo.
    this.blackoutUntil = now + OPIA_STARE_MS;
    this.shakeOffset = this.shakeOffset || new THREE.Vector3();
    glitchSound(0.25);
    scene.emit('screen-effect', { type: 'flash', color: '#000000', duration: OPIA_STARE_MS, peak: 0.55 });
    // 2) Bote: o grito sai junto e chega no pico quando ela encosta no rosto.
    later(OPIA_STARE_MS, () => {
      this.playSound('bloom-scare', OPIA_SCREAM, 1);
      glitchSound(0.5);
      this.lightGlitchUntil = performance.now() + OPIA_SCARE_MS;
    });
    // 3) Na cara: estrobo vermelho/branco, texto quebrado e corte para o preto.
    const hit = OPIA_STARE_MS + OPIA_LUNGE_MS;
    const strobe = [
      [0, '#ff1030', 0.9, 160],
      [170, '#ffffff', 0.55, 90],
      [270, '#b0001a', 0.85, 220],
      [520, '#ffffff', 0.4, 80],
      [620, '#b0001a', 0.75, 600],
    ];
    strobe.forEach(([at, color, peak, duration]) => later(hit + at, () => scene.emit('screen-effect', { type: 'flash', color, duration, peak })));
    later(hit + 120, () => glitchFlash(scene, ['OPIA', 'TE ENCONTROU'], { duration: 1500, distance: 0.45 }));
    later(hit + 650, () => glitchSound(0.35));
    later(OPIA_SCARE_MS - 260, () => scene.emit('screen-effect', { type: 'fade', color: '#000000', duration: 900 }));
  },

  // Partygoer entrou pela porta aberta: jumpscare no operador e game over
  // (coop-host.js recomeça a fase e manda o jumpscare para o explorador).
  startPartyAttack(now) {
    const scene = this.el.sceneEl;
    this.monsterState = 'attack';
    this.attackAt = now;
    this.attackFrom = this.monster.object3D.position.clone();
    this.openAtDoorSince = null;
    this.stopApproach();
    this.setThreat(true);
    this.shakeOffset = this.shakeOffset || new THREE.Vector3();
    window.coopOperator?.partygoerAttack?.();
    const timers = (this.scareTimers = this.scareTimers || []);
    timers.splice(0).forEach((id) => window.clearTimeout(id));
    const later = (ms, fn) => timers.push(window.setTimeout(fn, ms));
    this.preloadSound('party-scare', PARTY_SCREAM);
    glitchSound(0.25);
    scene.emit('screen-effect', { type: 'flash', color: '#000000', duration: PARTY_STARE_MS, peak: 0.5 });
    later(PARTY_STARE_MS, () => {
      this.playSound('party-scare', PARTY_SCREAM, 1);
      glitchSound(0.5);
      this.lightGlitchUntil = performance.now() + PARTY_SCARE_MS;
    });
    const hit = PARTY_STARE_MS + PARTY_LUNGE_MS;
    [[0, '#ffd23c', 0.85, 150], [160, '#ffffff', 0.5, 90], [260, '#b0001a', 0.85, 240], [540, '#ffffff', 0.4, 80], [640, '#b0001a', 0.7, 600]]
      .forEach(([at, color, peak, duration]) => later(hit + at, () => scene.emit('screen-effect', { type: 'flash', color, duration, peak })));
    later(hit + 120, () => glitchFlash(scene, ['OS PARTYGOERS', 'ENTRARAM', 'GAME OVER'], { duration: 1500, distance: 0.45 }));
    later(PARTY_SCARE_MS - 260, () => scene.emit('screen-effect', { type: 'fade', color: '#000000', duration: 900 }));
  },

  // Quadro a quadro: parado no vão, bote até o rosto do operador e tremor.
  animatePartyAttack(now) {
    const elapsed = now - this.attackAt;
    const monster = this.monster.object3D;
    const camera = this.el.sceneEl.camera;
    const lunge = Math.max(0, Math.min(1, (elapsed - PARTY_STARE_MS) / PARTY_LUNGE_MS));
    const ease = lunge * lunge * lunge;
    const atFace = elapsed >= PARTY_STARE_MS + PARTY_LUNGE_MS;
    if (camera) {
      camera.getWorldPosition(this.toTarget);
      camera.getWorldDirection(this.toTargetDir || (this.toTargetDir = new THREE.Vector3()));
      // Rosto do partygoer (~1,7 m do chão do modelo) na frente dos olhos.
      const face = this.toTarget.clone().addScaledVector(this.toTargetDir, 0.75);
      face.y -= 1.7;
      monster.position.lerpVectors(this.attackFrom, face, ease);
      const shake = atFace ? 0.05 : 0.02;
      monster.position.x += (Math.random() - 0.5) * shake;
      monster.position.y += (Math.random() - 0.5) * shake;
      monster.rotation.set(0, Math.atan2(this.toTarget.x - monster.position.x, this.toTarget.z - monster.position.z), (Math.random() - 0.5) * (atFace ? 0.3 : 0.08));
    }
    monster.visible = elapsed < PARTY_SCARE_MS && !(atFace && Math.random() < 0.08);
    this.shakeView(atFace && elapsed < PARTY_STARE_MS + PARTY_LUNGE_MS + 700 ? 0.03 : 0);
    if (elapsed >= PARTY_SCARE_MS) {
      this.shakeView(0);
      monster.visible = false;
      this.monsterState = 'away';
      this.monsterS = 0;
      this.closedSince = null;
      this.setThreat(false);
      this.scheduleVisit(now);
      this.drawPanel();
      this.el.sceneEl.emit('operator-corridor', { monster: 'away' });
    }
  },

  // Quadro a quadro do jumpscare (chamado pelo updateBloom).
  animateOpiaScare(now, camera) {
    const elapsed = now - this.bloomScareAt;
    const t = Math.min(1, elapsed / OPIA_SCARE_MS);
    const bloom = this.bloom.object3D;
    const hit = OPIA_STARE_MS + OPIA_LUNGE_MS;
    // Bote: começa devagar e termina de uma vez (cúbica), como um salto.
    const lunge = Math.max(0, Math.min(1, (elapsed - OPIA_STARE_MS) / OPIA_LUNGE_MS));
    const ease = lunge * lunge * lunge;
    const atFace = elapsed >= hit;
    // Tremor forte, mais violento logo depois de encostar e diminuindo.
    const violence = elapsed < OPIA_STARE_MS ? 0.35 : atFace ? Math.max(0.35, 1 - (elapsed - hit) / 1100) : 0.6;
    const jitter = () => (Math.random() - 0.5) * violence;
    if (camera) {
      camera.getWorldDirection(this.toTargetDir || (this.toTargetDir = new THREE.Vector3()));
      const face = this.toTarget.clone().addScaledVector(this.toTargetDir, 0.72);
      bloom.position.lerpVectors(this.bloomScareFrom, face, ease);
      // A flor tem o "rosto" a ~1 m do chão do modelo: desce para ficar na altura dos olhos.
      bloom.position.y += -1.05 * (1 + ease * 0.6) * ease;
      bloom.position.x += jitter() * 0.08;
      bloom.position.y += jitter() * 0.08;
      bloom.rotation.set(jitter() * 0.15, Math.atan2(this.toTarget.x - bloom.position.x, this.toTarget.z - bloom.position.z) + jitter() * 0.2, jitter() * 0.6);
    }
    // Pulsa de tamanho colada no rosto (~18 Hz), como se respirasse em cima dele.
    bloom.scale.setScalar((1 + ease * 0.6) * (atFace ? 1 + Math.sin(now / 9) * 0.06 * violence : 1));
    bloom.visible = t < 1 && !(atFace && Math.random() < 0.08);
    this.shakeView(atFace && elapsed - hit < 700 ? 0.035 * (1 - (elapsed - hit) / 700) : 0);
    if (t >= 1) {
      bloom.scale.setScalar(1);
      bloom.visible = false;
    }
  },

  // Tremor de câmera curto: desloca o jogador uns centímetros por quadro e
  // desfaz o deslocamento anterior, sem girar a cabeça (girar enjoa no VR).
  shakeView(amount) {
    const rig = document.getElementById('player')?.object3D;
    if (!rig || !this.shakeOffset) return;
    rig.position.sub(this.shakeOffset);
    if (amount > 0) this.shakeOffset.set((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount * 0.6, (Math.random() - 0.5) * amount);
    else this.shakeOffset.set(0, 0, 0);
    rig.position.add(this.shakeOffset);
  },

  // Tentou fechar a porta com Opia no corredor: falha com texto quebrado.
  doorFailure(title = 'A PORTA NÃO FECHA') {
    this.doorButton.pressedAt = performance.now();
    glitchFlash(this.el.sceneEl, [title, 'OPIA NÃO DEIXA', 'ERR0 0x0P1A // PORTA TRAVADA']);
    glitchSound(0.35);
    this.el.sceneEl.emit('screen-effect', { type: 'flash', color: '#000000', duration: 500, peak: 0.55 });
    this.lightGlitchUntil = performance.now() + 1300;
    hint(`${corrupt('PORTA TRAVADA', 0.3)} — ${corrupt('Opia não deixa a porta fechar.', 0.2)}`);
    this.drawPanel();
  },

  scare() {
    this.el.sceneEl.emit('screen-effect', { type: 'flash', color: '#000000', duration: 900, peak: 0.7 });
    this.setThreat(true);
    hint('ELE ESTÁ NA PORTA — Feche no botão vermelho e segure 10 segundos.');
  },

  setThreat(on) {
    if (Boolean(window.coopCorridorThreat) === on) return;
    window.coopCorridorThreat = on;
  },

  // Caixas da porta e da janela no espaço do batente (a porta centrada na
  // origem; a parede corre ao longo de X). Medidas fixas, de operator-frame.js.
  fitFrame() {
    const box = ({ min, max }) => new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max));
    const door = box(DOOR_BOX);
    const win = box(WINDOW_BOX);
    this.frameBoxes = { door, window: win };
    window.coopCorridorFrame = {
      scale: 1,
      door: [door.min.toArray(), door.max.toArray()],
      window: [win.min.toArray(), win.max.toArray()],
    };
    if (this.layout) this.buildFacade();
  },

  makeHazardTexture() {
    if (document.getElementById('operator-hazard')) return;
    const canvas = document.createElement('canvas');
    canvas.id = 'operator-hazard';
    canvas.width = 256;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1a1a14';
    ctx.fillRect(0, 0, 256, 32);
    ctx.fillStyle = '#c9a13a';
    for (let x = -32; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 32);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x + 32, 0);
      ctx.lineTo(x + 16, 32);
      ctx.closePath();
      ctx.fill();
    }
    document.querySelector('a-assets')?.appendChild(canvas);
  },

  // Parede do fundo em pedaços, deixando os vãos da porta e da janela. Os
  // batentes cobrem as emendas (os vãos são um pouco menores).
  buildFacade() {
    const { x0, x1, z0, doorX, height } = this.layout;
    while (this.facade.firstChild) this.facade.removeChild(this.facade.firstChild);
    const boxes = this.frameBoxes;
    const holes = [];
    if (boxes?.door) {
      holes.push({ from: doorX + boxes.door.min.x + 0.04, to: doorX + boxes.door.max.x - 0.04, bottom: 0, top: boxes.door.max.y - 0.04 });
    } else {
      holes.push({ from: doorX - 0.7, to: doorX + 0.7, bottom: 0, top: DOOR_HEIGHT });
    }
    if (boxes?.window) {
      holes.push({ from: doorX + boxes.window.min.x + 0.04, to: doorX + boxes.window.max.x - 0.04, bottom: boxes.window.min.y + 0.04, top: boxes.window.max.y - 0.04 });
    }
    holes.sort((a, b) => a.from - b.from);
    const piece = (from, to, bottom, top) => {
      const width = to - from;
      const tall = top - bottom;
      if (width < 0.005 || tall < 0.005) return;
      const box = document.createElement('a-box');
      box.setAttribute('width', width);
      box.setAttribute('height', tall);
      box.setAttribute('depth', FACADE_DEPTH);
      box.setAttribute('material', wallMaterial(width, tall));
      box.setAttribute('position', `${(from + to) / 2} ${(bottom + top) / 2} ${z0 + FACADE_DEPTH / 2}`);
      this.facade.appendChild(box);
    };
    let cursor = x0;
    holes.forEach((hole) => {
      const from = Math.max(cursor, hole.from);
      piece(cursor, from, 0, height);
      piece(from, hole.to, hole.top, height);
      piece(from, hole.to, 0, hole.bottom);
      cursor = Math.max(cursor, hole.to);
    });
    piece(cursor, x1, 0, height);

    // Vidro da janela e chapa da porta do tamanho dos vãos.
    const door = holes.find((hole) => hole.bottom === 0);
    const glass = holes.find((hole) => hole.bottom > 0);
    if (glass) {
      this.glass.setAttribute('width', glass.to - glass.from);
      this.glass.setAttribute('height', glass.top - glass.bottom);
      this.glass.object3D.position.set((glass.from + glass.to) / 2, (glass.bottom + glass.top) / 2, z0 + FACADE_DEPTH / 2);
      this.glass.object3D.visible = true;
    } else {
      this.glass.object3D.visible = false;
    }
    if (door) this.shapeShutter(door.to - door.from + 0.14, Math.min(door.top + 0.02, height - 0.1), (door.from + door.to) / 2);
  },

  shapeShutter(width, doorHeight, centerX) {
    const { z0 } = this.layout;
    this.doorHeight = doorHeight;
    // Do lado do corredor, encostada na parede.
    this.door.object3D.position.x = centerX;
    this.door.object3D.position.z = z0 + FACADE_DEPTH + 0.03;
    this.plate.setAttribute('width', width);
    this.plate.setAttribute('depth', 0.05);
    this.plate.setAttribute('height', doorHeight);
    this.plate.object3D.position.set(0, doorHeight / 2, 0);
    [...this.door.querySelectorAll('[data-rib]')].forEach((rib) => {
      const i = Number(rib.dataset.rib);
      rib.setAttribute('width', width);
      rib.setAttribute('depth', 0.07);
      rib.setAttribute('height', 0.035);
      rib.object3D.position.set(0, 0.32 + i * (doorHeight - 0.5) / 5, 0);
    });
    // Faixa de perigo virada para a sala.
    const stripes = this.door.querySelector('[data-stripes]');
    stripes.setAttribute('width', width - 0.02);
    stripes.setAttribute('height', 0.16);
    stripes.object3D.position.set(0, 0.12, -0.04);
    stripes.object3D.rotation.set(0, Math.PI, 0);
    this.applyDoor(true);
  },

  // Põe tudo no lugar a partir do corredor do mapa atual.
  // Corredor comprido: do lado esquerdo ele segue para fora do mapa (a célula 0
  // é 'F' no map-generator: bloqueia, mas não tem parede desenhada). Aqui só se
  // desenham as duas paredes e o fundo, com o mesmo material do mapa; o chão e
  // o teto já cobrem essa área.
  buildExtension(corridor, world) {
    const map = document.getElementById('quantum-map')?.components['quantum-map'];
    if (!map?.materials || map.el.getObject3D('corridor-ext-walls')) return;
    const n = CORRIDOR_EXTENSION;
    const rows = corridor.hallZ - corridor.wallZ + 3;
    const maze = Array.from({ length: rows }, (_, z) => Array.from({ length: n }, (__, x) => (
      z === 0 || z === rows - 1 || x === 0 ? '#' : '.'
    )));
    const size = world.cellSize;
    const height = window.quantumPhysics?.WALL_HEIGHT ?? 2.8;
    const { walls, baseboards } = buildWallGeometry(maze, { origin: 0, cellSize: size, height, tile: map.theme?.wallTile ?? 1 });
    const dx = world.origin - n * size;
    const dz = world.origin + (corridor.wallZ - 1) * size;
    [walls, baseboards].forEach((buffers) => {
      for (let i = 0; i < buffers.positions.length; i += 3) {
        buffers.positions[i] += dx;
        buffers.positions[i + 2] += dz;
      }
    });
    map.addStaticMesh('corridor-ext-walls', walls, map.materials.wall);
    map.addStaticMesh('corridor-ext-baseboards', baseboards, map.materials.baseboard);
  },

  place(corridor) {
    const world = window.quantumWorld;
    const lobby = window.quantumPlayer?.floor === 0;
    if (!corridor || corridor.wallZ === undefined || !world || !lobby) {
      this.el.object3D.visible = false;
      this.placed = false;
      if (window.quantumCorridorDark) window.quantumCorridorDark.corrZ[2] = 0;
      return;
    }
    const size = world.cellSize;
    const at = (cell) => world.origin + cell * size;
    const height = window.quantumPhysics?.WALL_HEIGHT ?? 2.8;
    // Face da parede do fundo do lobby (entre a última fileira e o corredor).
    const z0 = at(corridor.wallZ) - size / 2;
    const hallEnd = at(corridor.hallZ) + size / 2;
    const doorX = at(corridor.doorCell);
    this.layout = { x0: at(0.5), x1: at(7.5), z0, doorX, height };
    this.height = height;

    this.frame.object3D.position.set(doorX, 0, z0 + FACADE_DEPTH / 2);
    this.door.object3D.position.set(doorX, 0, z0 + FACADE_DEPTH + 0.03);
    this.buildFacade();

    // Escuridão (só dentro do corredor: o lado do lobby fica de fora).
    this.darkGeo = { zMin: z0 + 0.02, zMax: hallEnd + 0.08, at };

    const laneZ = (z0 + hallEnd) / 2 + 0.05;
    this.buildExtension(corridor, world);
    // Os partygoers fogem para o fundo escuro do corredor e somem lá.
    this.finaleGeo = { doorX, hallZ: at(corridor.hallZ), farX: at(-7), wallZ: corridor.wallZ, doorCell: Math.round(corridor.doorCell) };
    this.lamps.forEach((lamp, index) => {
      lamp.setAttribute('width', 0.9);
      lamp.setAttribute('height', 0.5);
      lamp.object3D.position.set(at(LAMP_CELLS[index]), height - 0.02, laneZ);
    });
    this.lights.forEach((light, index) => {
      light.object3D.position.set(at(index === 0 ? 4 : 11), height - 0.35, laneZ);
    });

    // Painel na parede direita, perto do canto da porta, virado para a sala.
    const rightWall = at(7) + size / 2;
    this.panel.object3D.position.set(rightWall - 0.012, 1.25, at(corridor.wallZ - PANEL_BEFORE_WALL));
    this.panel.object3D.scale.setScalar(PANEL_SCALE);
    this.panel.object3D.rotation.set(0, -Math.PI / 2, 0);

    // Caminho da criatura: vem da curva no fim do corredor até o vão da porta.
    const turn = corridor.turn?.[1] || [corridor.toX, corridor.hallZ + 2];
    this.path = [
      { x: at(turn[0]), z: at(turn[1]) },
      { x: at(turn[0]), z: laneZ },
      { x: doorX, z: laneZ },
      { x: doorX, z: z0 + FACADE_DEPTH + 0.42 },
    ];
    this.pathLength = this.path.slice(1).reduce((sum, b, i) => sum + Math.hypot(b.x - this.path[i].x, b.z - this.path[i].z), 0);
    if (this.monsterState !== 'away') this.placeMonster();

    // Partygoer escondido: no começo da curva, atrás da quina (a parede da
    // célula ao lado da curva cobre o corpo, o balão passa para o corredor).
    this.lurkerSpot = { x: at(turn[0] - 0.5), cornerZ: at(corridor.turn?.[0]?.[1] ?? corridor.hallZ + 1) - size / 2 };

    // Câmera de segurança do corredor (a TV do lobby do operador mostra ao vivo):
    // no alto, ao lado da porta, olhando o corredor até a curva por onde ele vem.
    this.feedCamera = this.feedCamera || new THREE.PerspectiveCamera(52, 4 / 3, 0.1, 20);
    this.feedCamera.position.set(doorX - 0.45, height - 0.32, hallEnd - 0.14);
    this.feedCamera.lookAt(at(turn[0]), 0.85, laneZ - 0.15);
    this.feedCamera.updateMatrixWorld(true);
    if (!this.data.guest) window.coopCorridorFeed = this;

    this.el.object3D.visible = true;
    this.placed = true;
    this.placeLurker();
    this.applyDark();
    this.applyDoor(true);
    this.applyLights();
  },

  // Energia da reserva compartilhada (a do visor do explorador), se ele está conectado.
  energy() {
    if (this.data.guest) return Number.isFinite(window.quantumCoop?.energy) ? window.quantumCoop.energy : null;
    const host = window.coopOperator;
    if (!host?.connected?.() || !Number.isFinite(host.explorerEnergy)) return null;
    return host.explorerEnergy;
  },

  sendPower() {
    window.coopOperator?.setPower?.({ door: this.doorClosed, light: this.lightsOn });
  },

  // A reserva zerou: a porta abre e a luz apaga sozinhas.
  powerOut() {
    if (this.finaleStarted) return;
    this.doorClosed = false;
    this.lightsOn = false;
    this.applyLights();
    this.updateLamps();
    this.sendPower();
    this.lightGlitchUntil = 0;
    this.el.sceneEl.emit('screen-effect', { type: 'flash', color: '#000000', duration: 600, peak: 0.5 });
    hint('A ENERGIA ACABOU — A porta abriu e a luz apagou.');
    window.coopCorridor = { door: 'aberta', light: false, source: 'sem energia' };
    this.el.sceneEl.emit('operator-corridor', { ...window.coopCorridor });
  },

  drawPanel() {
    if (!this.panelTexture) return;
    const ctx = this.panelCanvas.getContext('2d');
    const { width, height } = this.panelCanvas;
    // Metros do painel -> pixels do canvas.
    const px = (x) => ((x + PANEL_SIZE.width / 2) / PANEL_SIZE.width) * width;
    const py = (y) => ((PANEL_SIZE.height / 2 - y) / PANEL_SIZE.height) * height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#16140f';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#6b5a33';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, width - 8, height - 8);
    for (const [x, y] of [[22, 22], [width - 22, 22], [22, height - 22], [width - 22, height - 22]]) {
      ctx.fillStyle = '#3a3426';
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d8bc75';
    ctx.font = 'bold 30px "Courier New", monospace';
    ctx.fillText('CORREDOR // C-7', width / 2, 50);

    // Energia compartilhada com o visor do explorador.
    const energy = this.energy();
    const barX = 40;
    const barW = width - 80;
    ctx.font = 'bold 17px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b9a46c';
    ctx.fillText('ENERGIA (VISOR DO EXPLORADOR)', barX, 80);
    ctx.textAlign = 'right';
    ctx.fillText(energy === null ? '--' : `${Math.round(energy)}%`, barX + barW, 80);
    ctx.strokeStyle = '#6b5a33';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, 88, barW, 14);
    if (energy !== null) {
      const low = energy < 20;
      ctx.fillStyle = low ? (Math.floor(performance.now() / 300) % 2 ? '#ff5a4e' : '#7a1f18') : '#9fd36b';
      ctx.fillRect(barX + 2, 90, (barW - 4) * Math.max(0, Math.min(1, energy / 100)), 10);
    }

    // Etiquetas ao lado de cada botão, com um traço até ele.
    const labels = [
      { zone: this.zones.door, label: 'PORTA', sub: '(VERMELHO)', state: this.doorClosed ? 'FECHADA' : 'ABERTA', on: this.doorClosed, color: '#ff5a4e' },
      { zone: this.zones.light, label: 'LUZ', sub: '(BRANCO)', state: this.lightsOn ? 'ACESA' : 'APAGADA', on: this.lightsOn, color: '#f4f0e0' },
    ];
    const textX = px(0.075);
    labels.forEach(({ zone, label, sub, state, on, color }) => {
      const y = py(zone.y);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px(zone.x) + 26, y);
      ctx.lineTo(textX - 10, y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // Só o ícone (sem texto), com o estado: porta aberta/fechada, lâmpada
      // acesa/apagada.
      const iconX = textX + 70;
      if (label === 'PORTA') drawDoorIcon(ctx, iconX, y, 96, color, this.doorClosed);
      else drawBulbIcon(ctx, iconX, y, 96, on ? color : '#6d6450', on);
    });

    ctx.textAlign = 'center';
    if (energy !== null && energy < 1) {
      ctx.fillStyle = '#ff5a4e';
      ctx.font = 'bold 20px "Courier New", monospace';
      ctx.fillText('SEM ENERGIA', width / 2, height - 20);
    } else if (this.repelled) {
      ctx.fillStyle = '#ff9ae8';
      ctx.font = 'bold 18px "Courier New", monospace';
      ctx.fillText('REPELENTE NA SALA — CORREDOR LIVRE', width / 2, height - 20);
    } else if (this.monsterState && this.monsterState !== 'away' && this.monsterState !== 'leaving') {
      const held = this.closedSince === null ? 0 : (performance.now() - this.closedSince) / 1000;
      const left = Math.max(0, Math.ceil(CLOSED_TO_LEAVE_MS / 1000 - held));
      ctx.fillStyle = Math.floor(performance.now() / 400) % 2 ? '#ff5a4e' : '#7a1f18';
      ctx.font = 'bold 20px "Courier New", monospace';
      ctx.fillText(this.doorClosed ? `SEGURE A PORTA: ${left} s` : 'MOVIMENTO NO CORREDOR', width / 2, height - 20);
    }
    this.panelTexture.needsUpdate = true;
  },

  // O painel da porta pisca para o operador não esquecer dele: um pulso calmo
  // o tempo todo e, com partygoer no corredor e a porta aberta, um pisca rápido
  // em vermelho (a lâmpada da porta junto). No painel do explorador (guest) e
  // na exploração livre (frozen) fica parado.
  blinkPanel(now) {
    const material = this.boardMaterial;
    if (!material) return;
    const glow = this.glow?.material;
    if (this.data.guest || this.data.frozen) {
      material.color.setRGB(1, 1, 1);
      if (this.glow) this.glow.visible = false;
      return;
    }
    const danger = !this.repelled && !this.doorClosed && (this.monsterState === 'coming' || this.monsterState === 'door');
    if (danger) {
      const on = Math.floor(now / BLINK_DANGER_MS) % 2 === 0;
      material.color.setRGB(1, on ? 0.45 : 1, on ? 0.4 : 1);
      if (glow) {
        glow.color.set(on ? '#ff3b2e' : '#ff8a5a');
        glow.opacity = on ? 0.9 : 0.5;
      }
      if (this.redLamp && now - (this.doorButton.pressedAt || -1e9) > 260) {
        this.redLamp.emissive?.set(on ? '#ff3b2e' : '#200404');
        this.redLamp.emissiveIntensity = on ? 1.6 : 1;
      }
      this.blinking = true;
      return;
    }
    if (this.blinking) {
      this.blinking = false;
      this.updateLamps();
    }
    // Calmo: o quadro fica sempre aceso (75 a 100%) e o halo respira.
    const pulse = 0.5 + 0.5 * Math.sin((now / BLINK_CALM_MS) * Math.PI * 2);
    const level = 0.75 + 0.25 * pulse;
    material.color.setRGB(level, level, level);
    if (glow) {
      glow.color.set(GLOW_COLOR);
      glow.opacity = 0.35 + 0.3 * pulse;
    }
  },

  updateLamps() {
    const set = (material, on, color, idle) => {
      if (!material) return;
      material.emissive?.set(on ? color : idle);
      material.emissiveIntensity = on ? 1.3 : 1;
    };
    set(this.redLamp, this.doorClosed, '#ff3b2e', '#200404');
    set(this.whiteLamp, this.lightsOn, '#fff4d0', '#000000');
    this.drawPanel();
  },

  press(kind, source) {
    const now = performance.now();
    if (now - this.lastPress < 450 || !this.placed) return;
    if (this.data.guest) {
      this.lastPress = now;
      hint('ESTE PAINEL É DO OPERADOR — Só ele fecha a porta e acende a luz.');
      return;
    }
    this.lastPress = now;
    const button = kind === 'door' ? this.doorButton : this.lightButton;
    button.pressedAt = now;
    const turningOn = kind === 'door' ? !this.doorClosed : !this.lightsOn;
    const energy = this.energy();
    if (turningOn && energy !== null && energy < 1) {
      hint('SEM ENERGIA — Espere a reserva encher um pouco.');
      this.drawPanel();
      return;
    }
    if (kind === 'door' && !this.doorClosed && this.bloom.object3D.visible) {
      this.doorFailure();
      return;
    }
    if (kind === 'door') {
      this.doorClosed = !this.doorClosed;
      if (this.doorClosed) window.setTimeout(() => this.doorClosed && this.playSound('slam', SLAM_SOUND, 0.8), DOOR_SECONDS * 900);
      hint(this.doorClosed ? 'PORTA FECHADA — Enquanto ela ficar fechada, gasta energia.' : 'PORTA ABERTA — Fique de olho no corredor.');
    } else {
      this.lightsOn = !this.lightsOn;
      this.applyLights();
      hint(this.lightsOn ? 'LUZ ACESA — Enquanto ela ficar acesa, gasta energia.' : 'LUZ APAGADA — Economizando energia.');
    }
    window.coopCorridor = { door: this.doorClosed ? 'fechada' : 'aberta', light: this.lightsOn, source };
    this.el.sceneEl.emit('operator-corridor', { ...window.coopCorridor });
    this.sendPower();
    this.updateLamps();
  },

  // Enquanto um partygoer vem pelo corredor (ou está na porta), as luzes do
  // lobby do operador piscam: mais rápido e com mais apagões quanto mais perto.
  alarmTargets() {
    if (this.alarm) return this.alarm;
    const lights = [];
    document.querySelectorAll('[fixture-lights] [light], #ambient-light, #hemisphere-light').forEach((el) => {
      const light = el.getObject3D('light');
      if (light) lights.push({ el, light, base: Number(el.getAttribute('light')?.intensity) || light.intensity });
    });
    const panel = document.getElementById('quantum-map')?.components['quantum-map']?.materials?.lightPanel;
    this.alarm = { lights, panel, panelBase: panel?.color?.clone() };
    return this.alarm;
  },

  updateAlarm(now) {
    const active = !this.data.guest && (this.monsterState === 'coming' || this.monsterState === 'door');
    if (!active && !this.alarmOn) return;
    const targets = this.alarmTargets();
    let scale = 1;
    if (active) {
      const near = this.monsterState === 'door' ? 1 : this.monsterS / Math.max(0.01, this.pathLength);
      const period = 260 - 170 * near;
      const on = Math.sin(now / period) + Math.sin(now / (period * 0.37)) * 0.6 > -0.2;
      const blackout = (now % 1700) < 120 + 260 * near;
      scale = blackout ? 0.05 : (on ? 1 : 0.25);
    }
    this.alarmOn = active;
    targets.lights.forEach(({ el, light, base }) => {
      if (el.hasAttribute('light-flicker') && !active) return;
      light.intensity = base * scale;
    });
    if (targets.panel && targets.panelBase) targets.panel.color.copy(targets.panelBase).multiplyScalar(scale);
    window.coopLobbyAlarm = active;
  },

  syncGuest() {
    if (this.data.frozen) {
      if (this.lightsOn && !this.doorClosed) return;
      this.doorClosed = false;
      this.lightsOn = true;
      this.applyLights();
      this.updateLamps();
      return;
    }
    const power = window.quantumCoop?.operatorPower || {};
    const door = Boolean(power.door);
    const light = Boolean(power.light);
    if (door === this.doorClosed && light === this.lightsOn) return;
    if (door && !this.doorClosed) window.setTimeout(() => this.doorClosed && this.playSound('slam', SLAM_SOUND, 0.8), DOOR_SECONDS * 900);
    this.doorClosed = door;
    this.lightsOn = light;
    this.applyLights();
    this.updateLamps();
  },

  applyLights() {
    this.applyDark();
    this.lamps.forEach((lamp) => {
      lamp.setAttribute('material', 'color', this.lightsOn ? '#fff4cf' : '#2a2a22');
    });
    if (!this.lightsOn) this.lights.forEach((light) => light.setAttribute('light', 'intensity', 0));
  },

  applyDark() {
    const dark = window.quantumCorridorDark;
    const geo = this.darkGeo;
    if (!dark || !geo) return;
    const spec = this.lightsOn ? DARK.on : DARK.off;
    dark.corrZ.set([geo.zMin, geo.zMax, this.placed ? 1 : 0, spec.base]);
    dark.corrX.set([geo.at(spec.leftFull), geo.at(spec.leftStart), geo.at(spec.rightStart), geo.at(spec.rightFull)]);
    dark.corrM.set([spec.leftMax, spec.rightMax, 0, 0]);
  },

  applyDoor(instant = false) {
    const target = this.doorClosed ? 0 : this.doorHeight + 0.05;
    if (instant) this.doorY = target;
    this.door.object3D.position.y = this.doorY;
    this.door.object3D.visible = this.doorY < this.doorHeight;
  },

  distanceTo(el) {
    const head = document.getElementById('player-head');
    if (!head) return Infinity;
    head.object3D.getWorldPosition(this.head);
    el.object3D.getWorldPosition(this.world);
    return this.head.distanceTo(this.world);
  },

  // E: o botão para onde a câmera aponta, se estiver perto.
  lookedAt() {
    const head = document.getElementById('player-head');
    if (!head || !this.placed) return null;
    head.object3D.getWorldPosition(this.head);
    head.object3D.getWorldDirection(this.forward).negate();
    let best = null;
    let bestDot = 0.95;
    [['door', this.doorButton], ['light', this.lightButton]].forEach(([kind, button]) => {
      button.object3D.getWorldPosition(this.world);
      const distance = this.world.distanceTo(this.head);
      if (distance > PRESS_DISTANCE) return;
      const dot = this.toTarget.copy(this.world).sub(this.head).normalize().dot(this.forward);
      if (dot > bestDot) {
        bestDot = dot;
        best = kind;
      }
    });
    return best;
  },

  // Som ambiente do lobby do operador, enquanto ele está no jogo.
  updateAmbience() {
    if (this.data.guest) return;
    // Nos créditos só a música do final toca.
    const on = Boolean(window.quantumPlayer?.active && window.quantumPlayer.floor === 0) && !window.coopEndingMusic;
    if (on && !this.ambience) {
      this.ambience = new SeamlessLoop(AMBIENCE_SOUND, 0.4);
      this.preloadApproach();
    }
    if (!this.ambience) return;
    if (on && this.ambience.paused) this.ambience.play().catch(() => {});
    else if (!on && !this.ambience.paused) this.ambience.pause();
  },

  tick(time, delta) {
    if (time - (this.lastAmbience || 0) > 500) {
      this.lastAmbience = time;
      this.updateAmbience();
    }
    if (!this.placed) {
      if (window.quantumPlayer?.floor === 0 && time - (this.lastCheck || 0) > 1500) {
        this.lastCheck = time;
        this.ensureCorridor();
      }
      return;
    }
    const dt = Math.min(0.1, delta / 1000);

    // Porta desce/sobe.
    const target = this.doorClosed ? 0 : this.doorHeight + 0.05;
    if (Math.abs(this.doorY - target) > 0.001) {
      const step = ((this.doorHeight + 0.05) / DOOR_SECONDS) * dt;
      this.doorY += Math.sign(target - this.doorY) * Math.min(step, Math.abs(target - this.doorY));
      this.applyDoor();
    }

    // Explorador na sala: porta e luz seguem o que o operador faz.
    if (this.data.guest) this.syncGuest();

    // O botão branco afunda um instante ao apertar; a lâmpada vermelha pisca.
    const now = performance.now();
    if (this.cap) {
      const pressed = now - (this.lightButton.pressedAt || -1e9) < 180;
      this.cap.position.copy(this.capRest);
      if (pressed) this.cap.position.add(this.capPress);
    }
    if (this.redLamp && now - (this.doorButton.pressedAt || -1e9) < 180) this.redLamp.emissive?.set('#ff8a7e');
    else if (this.redLamp && now - (this.doorButton.pressedAt || -1e9) < 260) this.updateLamps();

    this.blinkPanel(now);

    // Energia: a reserva zerou com a porta fechada ou a luz acesa.
    if (time - (this.lastEnergy || 0) > 250) {
      this.lastEnergy = time;
      const energy = this.energy();
      if (!this.data.guest && energy !== null && energy <= 0.5 && (this.doorClosed || this.lightsOn)) this.powerOut();
      else if (this.monsterState === 'away') this.drawPanel();
    }

    if (!this.data.guest) {
      this.updateMonster(now, dt);
      this.updateBloom(now, time);
    }
    this.updateFinale(now, dt);
    this.updateAlarm(now);
    this.updateLurker(now);

    // Luzes acesas piscam como fluorescentes velhas (e falham quando ele chega).
    const glitch = now < (this.lightGlitchUntil || 0);
    if (this.lightsOn && now < (this.blackoutUntil || 0)) {
      this.lights.forEach((light) => light.setAttribute('light', 'intensity', 0));
    } else if (this.lightsOn && glitch) {
      const on = Math.random() > 0.6;
      this.lights.forEach((light) => light.setAttribute('light', 'intensity', on ? 0.9 : 0));
    } else if (this.lightsOn) {
      this.lights.forEach((light, index) => {
        const base = 0.85;
        const flick = Math.sin(time / (70 + index * 23)) * Math.sin(time / (310 + index * 97));
        const drop = flick > 0.82 ? 0.1 : flick < -0.9 ? 0.35 : 1;
        light.setAttribute('light', 'intensity', base * drop);
        this.lamps[index * 2 + 1]?.setAttribute('material', 'color', drop < 1 ? '#6a6450' : '#fff4cf');
      });
    }

    this.updateHands();
  },

  // ---------- final do duo ----------
  finaleState() {
    if (this.data.frozen) return { arrival: true, sprayed: false };
    if (this.data.guest) return { arrival: window.quantumCoop?.kind === 'arrival', sprayed: Boolean(window.quantumCoop?.sprayed) };
    const host = window.coopOperator;
    return { arrival: host?.world?.state?.kind === 'arrival', sprayed: Boolean(host?.sprayed) };
  },

  buildCrowd() {
    this.crowd = CROWD.map((spot) => {
      const el = document.createElement('a-entity');
      const body = document.createElement('a-entity');
      body.setAttribute('gltf-model', MONSTER_MODEL);
      body.addEventListener('model-loaded', () => this.fitMonster(body));
      el.appendChild(body);
      el.object3D.visible = false;
      el.spot = spot;
      el.body = body;
      this.el.appendChild(el);
      return el;
    });
  },

  // Abre o vão da porta para quem anda: a célula da porta e, como a porta
  // fica entre duas células (doorCell 6.2), um vão na largura real da porta.
  // Sem isso sobrava uma parede invisível do lado do painel.
  openDoorway(geo) {
    const world = window.quantumWorld;
    const maze = world?.maze;
    if (!maze?.[geo.wallZ]) return;
    if (maze[geo.wallZ][geo.doorCell] !== '.') maze[geo.wallZ][geo.doorCell] = '.';
    const door = this.frameBoxes?.door;
    const from = geo.doorX + (door ? door.min.x : -0.7) + 0.06;
    const to = geo.doorX + (door ? door.max.x : 0.7) - 0.06;
    const passages = world.passages || (world.passages = []);
    const known = passages.find((item) => item.door);
    if (known) Object.assign(known, { z: geo.wallZ, from, to });
    else passages.push({ door: true, z: geo.wallZ, from, to });
  },

  // Centro do bando (mundo), para o spray saber se mirou neles.
  crowdCenter() {
    if (this.data.frozen || !this.crowd || this.crowdState !== 'blocking' || !this.finaleGeo) return null;
    return { x: this.finaleGeo.doorX + 1.7, z: this.finaleGeo.hallZ };
  },

  updateFinale(now, dt) {
    const { arrival, sprayed } = this.finaleState();
    const geo = this.finaleGeo;
    if (!arrival || !geo) return;
    if (this.ending) {
      this.updateEnding(now);
      return;
    }
    if (!this.crowd) this.buildCrowd();
    if (!this.finaleStarted) {
      this.finaleStarted = true;
      this.crowdState = sprayed ? 'gone' : 'blocking';
      this.crowd.forEach((el) => {
        el.object3D.position.set(geo.doorX + el.spot.along, 0, geo.hallZ + el.spot.across);
        el.object3D.rotation.set(0, Math.PI / 2, 0);
        el.object3D.visible = !sprayed;
      });
      if (!this.data.guest) {
        // As luzes do corredor acendem (de graça) e a porta abre: o operador
        // vê o bando e o explorador atrás dele.
        this.lightsOn = true;
        this.doorClosed = false;
        this.applyLights();
        this.updateLamps();
        this.sendPower();
        if (!sprayed) hint('O EXPLORADOR CHEGOU — Ele está no corredor, atrás dos partygoers. Ele vai usar o repelente.');
      } else if (!sprayed) {
        // O explorador nasce no corredor, mais adiante, de frente para o bando
        // (phase-zero.js já o põe lá ao chegar; isto só corrige se ele ficou no salão).
        window.setTimeout(() => {
          const head = document.getElementById('player-head');
          if (head && this.layout) {
            head.object3D.getWorldPosition(this.world);
            if (this.world.z > this.layout.z0) return;
          }
          this.el.sceneEl.emit('player-teleport', {
            x: geo.doorX + FINALE_SPAWN_ALONG,
            z: geo.hallZ,
            face: { x: geo.doorX, z: geo.hallZ },
          });
        }, 700);
      }
    }
    // Exploração livre: o vão da porta fica aberto (dá para passar entre os
    // partygoers paralisados e entrar na sala) e eles não se mexem.
    if (this.data.frozen) {
      this.openDoorway(geo);
      return;
    }
    // Já borrifado (inclusive quem chegou depois do spray): porta livre.
    if (sprayed) this.openDoorway(geo);
    if (sprayed && this.crowdState === 'blocking') {
      this.crowdState = 'fleeing';
      // O vão da porta vira passagem: dá para entrar na sala (e o operador sair).
      this.openDoorway(geo);
      this.crowd.forEach((el) => el.object3D.rotation.set(0, -Math.PI / 2, 0));
      this.lightGlitchUntil = now + 1200;
      if (!this.data.guest) {
        this.doorClosed = false;
        this.sendPower();
        hint('OS PARTYGOERS FUGIRAM — A porta está aberta. Vá encontrar o explorador!');
      }
    }
    if (this.crowdState === 'blocking') {
      this.crowd.forEach((el, index) => {
        el.body.object3D.rotation.z = Math.sin(now / (300 + index * 70) + index) * 0.04;
      });
    } else if (this.crowdState === 'fleeing') {
      let left = 0;
      this.crowd.forEach((el, index) => {
        if (!el.object3D.visible) return;
        el.object3D.position.x -= FLEE_SPEED * (1 + index * 0.12) * dt;
        el.body.object3D.rotation.z = Math.sin(now / 90 + index) * 0.08;
        if (el.object3D.position.x < geo.farX) el.object3D.visible = false;
        else left += 1;
      });
      if (!left) this.crowdState = 'gone';
    }
    if (this.crowdState !== 'blocking') this.checkMeeting(now);
  },

  // Os dois agentes frente a frente (a menos de 1,6 m): créditos finais.
  checkMeeting(now) {
    if (this.ending) {
      this.updateEnding(now);
      return;
    }
    const partner = [...document.querySelectorAll('[hazmat-avatar]')].find((el) => el.object3D.visible);
    const head = document.getElementById('head');
    if (!partner || !head) return;
    partner.object3D.getWorldPosition(this.world);
    head.object3D.getWorldPosition(this.toTarget);
    if (Math.hypot(this.world.x - this.toTarget.x, this.world.z - this.toTarget.z) > 1.6) return;
    this.startEnding(now);
  },

  startEnding(now, remote = false) {
    // Avisa o outro jogador (cada um detecta o encontro do seu lado).
    if (!remote) {
      if (this.data.guest) window.quantumCoop?.send?.({ t: 'ending' });
      else window.coopOperator?.link?.send({ t: 'ending' });
    }
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const texture = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.6),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, fog: false }),
    );
    mesh.renderOrder = 999;
    mesh.position.set(0, 0, -0.85);
    document.getElementById('head')?.object3D.add(mesh);
    this.ending = { start: now, canvas, texture, mesh, drawn: -1, lines: endingLines() };
    this.playEndingMusic((this.ending.lines.length * ENDING_LINE_S + 1.5) * 1000);
    this.el.sceneEl.emit('screen-effect', { type: 'flash', color: '#ffffff', duration: 1400, peak: 0.6 });
  },

  // Fim de jogo de vez (duo): depois dos créditos, tela preta com FIM para os
  // dois. O jogo para (ninguém anda mais), o VR fecha sozinho depois de alguns
  // segundos e a página mostra o botão para voltar ao menu.
  gameOver() {
    if (window.quantumCoop?.over) return;
    if (window.quantumCoop) window.quantumCoop.over = true;
    if (window.quantumPlayer) window.quantumPlayer.active = false;
    this.el.sceneEl.emit('coop-game-over');
    window.coopOperator?.gameOver?.();

    // VR: um quadro preto preso à cabeça.
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe69b';
    ctx.font = 'bold 120px Georgia, "Times New Roman", serif';
    ctx.fillText('FIM', 512, 200);
    ctx.font = 'italic 38px Georgia, "Times New Roman", serif';
    ctx.fillText('Vocês se encontraram. Obrigado por jogar.', 512, 320);
    ctx.font = '28px Georgia, "Times New Roman", serif';
    ctx.fillStyle = 'rgba(255, 230, 155, 0.7)';
    ctx.fillText('Tire o headset: o menu está na tela.', 512, 390);
    const texture = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
    const group = new THREE.Group();
    const black = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }),
    );
    black.renderOrder = 998;
    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.4),
      new THREE.MeshBasicMaterial({ map: texture, depthTest: false, depthWrite: false, fog: false }),
    );
    card.renderOrder = 999;
    card.position.set(0, 0, -0.5);
    group.add(black, card);
    document.getElementById('head')?.object3D.add(group);

    // Página: tela preta com o botão de voltar ao menu (desktop e depois do VR).
    const overlay = document.createElement('div');
    overlay.id = 'coop-game-over';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#000;color:#ffe69b;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;font-family:Georgia,"Times New Roman",serif;text-align:center';
    overlay.innerHTML = '<div style="font-size:96px;font-weight:bold">FIM</div>'
      + '<div style="font-size:26px;font-style:italic">Vocês se encontraram. Obrigado por jogar.</div>';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'VOLTAR AO MENU';
    button.style.cssText = 'margin-top:24px;padding:14px 34px;font:bold 22px "Courier New",monospace;color:#000;background:#ffe69b;border:0;cursor:pointer';
    // Sem o ?sala na URL: o menu abre limpo para uma nova partida.
    button.addEventListener('click', () => {
      const url = new URL(location.href);
      url.searchParams.delete('sala');
      location.href = url.toString();
    });
    overlay.appendChild(button);
    document.body.appendChild(overlay);
    document.exitPointerLock?.();
    window.setTimeout(() => {
      this.el.sceneEl.renderer?.xr?.getSession?.()?.end?.().catch?.(() => {});
    }, GAME_OVER_VR_MS);
  },

  // Os dois jogadores ouvem a música do final do solo nos créditos; ela some
  // devagar quando o último quadro apaga (duo normal e vertical slice).
  playEndingMusic(totalMs) {
    const music = window.coopEndingMusic || new Audio(ENDING_MUSIC);
    window.coopEndingMusic = music;
    music.currentTime = 0;
    music.volume = 0.85;
    music.play().catch(() => {});
    window.setTimeout(() => {
      const fade = window.setInterval(() => {
        music.volume = Math.max(0, music.volume - 0.05);
        if (music.volume > 0) return;
        window.clearInterval(fade);
        music.pause();
        if (window.coopEndingMusic === music) window.coopEndingMusic = null;
      }, 150);
    }, totalMs);
  },

  updateEnding(now) {
    const ending = this.ending;
    if (ending.done) return;
    const t = (now - ending.start) / 1000;
    const total = ending.lines.length * ENDING_LINE_S;
    if (t > total + 1.5) {
      ending.mesh.parent?.remove(ending.mesh);
      ending.mesh.geometry.dispose();
      ending.mesh.material.dispose();
      ending.texture.dispose();
      ending.done = true;
      this.gameOver();
      return;
    }
    // Redesenha a ~20 quadros por segundo (só o fade muda).
    const frame = Math.floor(t * 20);
    if (frame === ending.drawn) return;
    ending.drawn = frame;
    const index = Math.min(ending.lines.length - 1, Math.floor(t / ENDING_LINE_S));
    const local = t - index * ENDING_LINE_S;
    const last = index === ending.lines.length - 1;
    let alpha = Math.min(1, local / 0.8);
    if (!last) alpha = Math.min(alpha, (ENDING_LINE_S - local) / 0.6);
    else alpha = Math.min(alpha, (total + 1.5 - t) / 1.5);
    alpha = Math.max(0, alpha);
    const back = Math.max(0, Math.min(1, t / 0.8, (total + 1.5 - t) / 1.5));
    const ctx = ending.canvas.getContext('2d');
    ctx.clearRect(0, 0, 1024, 512);
    // Fundo escuro em elipse, sumindo antes das bordas do quadro.
    ctx.save();
    ctx.translate(512, 256);
    ctx.scale(2, 1);
    const grad = ctx.createRadialGradient(0, 0, 20, 0, 0, 250);
    grad.addColorStop(0, `rgba(4, 4, 3, ${0.88 * back})`);
    grad.addColorStop(0.6, `rgba(4, 4, 3, ${0.6 * back})`);
    grad.addColorStop(1, 'rgba(4, 4, 3, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-256, -256, 512, 512);
    ctx.restore();
    const [title, sub] = ending.lines[index];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255, 230, 155, 0.6)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = `rgba(255, 230, 155, ${alpha})`;
    // Cada linha encolhe até caber na largura do quadro (desktop e VR).
    const fit = (text, size, style, maxWidth = 860) => {
      let px = size;
      ctx.font = `${style} ${px}px Georgia, "Times New Roman", serif`;
      while (px > 18 && ctx.measureText(text).width > maxWidth) {
        px -= 2;
        ctx.font = `${style} ${px}px Georgia, "Times New Roman", serif`;
      }
    };
    fit(title, 64, 'bold');
    ctx.fillText(title, 512, sub ? 220 : 256);
    if (sub) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(216, 188, 117, ${alpha})`;
      fit(sub, 34, 'italic');
      ctx.fillText(sub, 512, 300);
    }
    ending.texture.needsUpdate = true;
  },

  // Botão mais perto de um ponto (mundo) e a distância até ele.
  nearestButton(point) {
    let best = null;
    [['door', this.doorButton], ['light', this.lightButton]].forEach(([kind, button]) => {
      if (!button) return;
      button.object3D.getWorldPosition(this.world);
      const distance = point.distanceTo(this.world);
      if (!best || distance < best.distance) best = { kind, distance };
    });
    return best;
  },

  // Ponta dos dedos (meio da pinça) no mundo; sem ela, a palma.
  handPoint(hand, out) {
    const player = document.getElementById('player')?.object3D;
    if (hand.pinchLocal && player) return out.copy(hand.pinchLocal).applyMatrix4(player.matrixWorld);
    return out.copy(hand.world);
  },

  // VR: encostar a mão no botão. Vale a palma ou a ponta dos dedos, e só o
  // botão mais perto (os dois ficam perto um do outro).
  updateHands() {
    const tracker = document.getElementById('player')?.components['xr-hands'];
    if (!tracker?.inVr || !this.placed) return;
    this.tip = this.tip || new THREE.Vector3();
    ['left', 'right'].forEach((side) => {
      const hand = tracker.hands?.[side];
      let touch = null;
      if (hand?.tracked && hand.world) {
        const palm = this.nearestButton(hand.world);
        const tip = this.nearestButton(this.handPoint(hand, this.tip));
        const best = [palm, tip].filter(Boolean).sort((a, b) => a.distance - b.distance)[0];
        if (best && best.distance < TOUCH_RADIUS) touch = best.kind;
      }
      if (touch && this.touching[side] !== touch) this.press(touch, 'mão');
      this.touching[side] = touch;
    });
  },

  // VR: pinça (mão) ou gatilho (controle) perto do painel ou com o laser
  // mirando um dos botões.
  pinchPanel(side) {
    const tracker = document.getElementById('player')?.components['xr-hands'];
    const hand = tracker?.hands?.[side];
    if (!tracker?.inVr || !hand?.tracked || !this.placed || !this.el.object3D.visible) return;
    this.tip = this.tip || new THREE.Vector3();
    const near = this.nearestButton(this.handPoint(hand, this.tip));
    if (near && near.distance < PINCH_RADIUS) {
      this.press(near.kind, 'pinça');
      return;
    }
    if (!hand.rayValid) return;
    const matrix = document.getElementById('player').object3D.matrixWorld;
    const origin = hand.rayOrigin.clone().applyMatrix4(matrix);
    const direction = hand.rayDirection.clone().transformDirection(matrix);
    let best = null;
    [['door', this.doorButton], ['light', this.lightButton]].forEach(([kind, button]) => {
      button.object3D.getWorldPosition(this.world);
      const toButton = this.world.clone().sub(origin);
      const along = toButton.dot(direction);
      if (along <= 0 || along > AIM_RANGE) return;
      const miss = toButton.sub(direction.clone().multiplyScalar(along)).length();
      if (miss < AIM_MISS && (!best || miss < best.miss)) best = { kind, miss };
    });
    if (best) this.press(best.kind, 'laser');
  },
});
