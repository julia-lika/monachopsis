// Modo duo, lado do OPERADOR, dentro do jogo: ele fica no lobby (desktop com
// WASD e mouse, ou VR) e não desce. Sobre o balcão, um monitor mostra o andar
// do explorador, a IA e a sala; a VARREDURA é um botão no fundo do salão: é
// preciso correr até lá para apertar (E, clique ou encostar a mão no VR).
// A lógica de rede e do mundo fica em coop-host.js.
import { ACTION_NAMES, STUDY_STORAGE_KEY, createCoopHost, phaseName } from './coop-host.js?v=rlslice1-lugar2';
import { DOOR_YELLOW, drawOperatorMap } from './operator-map.js?v=qps1';
import { BIT_STYLE, STAGE_TEXT, drawOperatorQuantum, drawRegionOverlay, nextFlash, operatorReadout, regionsWithBits } from '../qps-quantum-view.js?v=qps2';
import { drawBroomIcon, drawMicIcon } from '../ui-icons.js?v=icones1';
import { normalizeRoomCode } from './coop-net.js?v=espectador3';
import { COOP } from './coop-world.js?v=rlslice1-lugar2';
import { createAvatar, placeAvatar } from './coop-avatar.js?v=20261204-run1';
import { STATION_Z, keepStations } from './coop-lobby.js?v=20261207-cctv1';
import './operator-corridor.js?v=espreita2';

const PEERJS_URL = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const $ = (id) => document.getElementById(id);

// Monitor no lugar da placa de boas-vindas (sobre o balcão, de frente para o
// spawn). Botão da varredura no fundo do salão, perto da estação do QPS.
// Telão: 2,4 m de largura, preso à frente do balcão, de frente para o spawn.
const MONITOR = { cellX: 3.15, cellZ: 1.95, y: 1.72, width: 2.4, rotation: -90 };
// Totem da VARREDURA onde ficava a mesa do Visor Zeta (parede esquerda, perto
// do fundo do salão curto); ele ocupa as duas células da mesa antiga.
const STATION = { x: 1.25, z: 7.1 };
const STATION_CELLS = [[1, 6], [1, 7]];
// A mesa do QPS passa a ser a da antiga estação do Q-LINK, mais perto do computador.
const QPS_DESK = { x: 1.34, z: STATION_Z.qlink, y: 0.728 };
// O telão de slides sai da frente da janela (parede do fundo) para a parede direita.
const SLIDES_CELL_Z = 4.4;
// TV da câmera do corredor: na parede ao lado do balcão, à esquerda de quem
// nasce olhando para o telão, para ver o partygoer chegando sem sair do lugar.
const TV = { cellX: 1.85, y: 1.42 };
const SLIDES_Y = 1.6;
// Tamanho lógico do desenho; a textura tem 1,6x mais pixels para ficar nítida
// no headset.
const CANVAS_W = 1280;
const CANVAS_H = 800;
const SCREEN_SCALE = 1.6;
// Botão do microfone num poste ao lado do telão (o operador não tem Q-LINK).
const MIC = { cellX: 2.35, cellZ: 3.25 };
const MIC_DISTANCE = 1.3;
const PRESS_DISTANCE = 1.7;
const TOUCH_RADIUS = 0.24;
// Botão do mic no VR: encostar (com folga para sair antes de valer de novo),
// pinça/gatilho com a mão perto, ou apontar o laser da mão para ele.
const MIC_TOUCH = 0.22;
const MIC_RELEASE = 0.34;
const MIC_PINCH = 0.3;
const MIC_AIM = 0.16;
const MIC_AIM_RANGE = 4;
const REDRAW_MS = 160;

let host = null;

function loadPeerJs() {
  if (typeof window.Peer === 'function' || new URLSearchParams(location.search).get('transporte') === 'local') {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = PEERJS_URL;
    script.onload = resolve;
    script.onerror = () => reject(new Error('PeerJS não carregou'));
    document.head.append(script);
  });
}

function scene() {
  return document.querySelector('a-scene');
}

// urgent: passa na frente de uma legenda do tutorial (coop-tutorial.js).
// Eventos da IA que o objetivo do operador já explica (coop-tutorial.js).
const OBJECTIVE_EVENTS = new Set(['warn', 'trapped', 'blocked', 'collapsed', 'tutorial']);

function hint(text, urgent = false) {
  scene()?.emit('interaction-hint', { text, urgent });
}

// A região mais perto do ponto (nas linhas de fronteira ele fica entre duas).
function nearestRegionOf(regions, point) {
  if (!point) return null;
  let best = null;
  regions.forEach((region) => {
    const dx = Math.max(region.minX - point.x, 0, point.x - region.maxX);
    const dz = Math.max(region.minZ - point.z, 0, point.z - region.maxZ);
    const d = Math.hypot(dx, dz);
    if (!best || d < best.d) best = { d, region };
  });
  return best?.region || null;
}

function regionOf(state, point) {
  if (!point) return '--';
  return nearestRegionOf(state.regions, point)?.label || '?';
}

// Visão quântica do telão: só num andar com os 12 bits medidos, com o QPS
// ligado e o explorador jogando (fora disso o mapa ocupa a tela toda).
// Ângulos e chances vêm da mesma entrada do banco que mediu o andar
// (coop-host.js chama measureFromBank com o número da fase).
function operatorQuantum(state, { linked, playing }) {
  if (!linked || !playing || host.limbo || host.summary || state.kind !== 'phase') return null;
  const data = regionsWithBits(state.regions, state.bitstring);
  if (!data) return null;
  let marginals = null;
  let params = null;
  const bank = window.quantumBank;
  if (bank?.data && !new URLSearchParams(location.search).has('live')) {
    const entry = bank.pickEntry(bank.data, state.floor);
    if (entry) {
      marginals = bank.qubitMarginals(entry.counts);
      params = entry.params || null;
    }
  }
  return { ...data, marginals, params };
}

function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  (window.t || String)(String(text)).split(/\s+/).forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  });
  if (line) lines.push(line);
  return lines;
}

function toggleMute() {
  if (!host) return;
  const muted = host.toggleMute();
  window.quantumCoop.muted = muted;
  scene()?.emit('coop-mute-changed', { muted });
  hint(muted ? 'Seu mic está mudo. Aperte V para falar.' : 'Mic aberto: ele está te ouvindo.');
}

// ---------- monitor e botão (um componente na cena) ----------
AFRAME.registerComponent('operator-lobby', {
  // guest: o explorador que chegou à sala do operador vê o mesmo telão, o
  // totem da varredura e o microfone, só que sem usar (são do operador).
  schema: { guest: { default: false } },

  init() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = CANVAS_W * SCREEN_SCALE;
    this.canvas.height = CANVAS_H * SCREEN_SCALE;
    this.ctx = this.canvas.getContext('2d');
    this.lastDraw = 0;
    this.lastPress = 0;
    this.touching = { left: false, right: false };
    this.micTouching = { left: false, right: false };
    this.lastMicPress = 0;
    this.micWorld = new THREE.Vector3();
    this.flashUntil = 0;
    this.head = new THREE.Vector3();
    this.buttonWorld = new THREE.Vector3();
    this.buildMonitor();
    this.buildStation();
    this.buildMic();
    this.onWorld = ({ detail }) => this.placeInLobby(Boolean(detail?.lobby));
    if (this.data.guest) {
      this.el.sceneEl.addEventListener('maze-world-updated', this.onWorld);
      this.placeInLobby(Boolean(window.quantumWorld && window.quantumPlayer?.floor === 0));
      return;
    }
    // O explorador aparece aqui quando chega à sala do operador.
    this.explorerAvatar = createAvatar();
    this.el.appendChild(this.explorerAvatar);
    this.lastPose = 0;

    this.onKey = (event) => {
      if (event.code !== 'KeyE' || event.repeat || !this.el.object3D.visible) return;
      if (event.target instanceof HTMLInputElement) return;
      if (this.distanceToButton() < PRESS_DISTANCE) this.press('tecla');
      else if (this.distanceTo(this.micButton) < MIC_DISTANCE) this.pressMic();
    };
    this.onMicClick = () => {
      if (this.distanceTo(this.micButton) < MIC_DISTANCE + 0.8) this.pressMic();
      else hint('Chegue mais perto do botão (ou aperte V).');
    };
    this.onMuteChanged = () => this.drawMic();
    this.onClick = () => {
      if (this.distanceToButton() < PRESS_DISTANCE + 0.6) this.press('clique');
      else hint('Chegue mais perto do botão.');
    };
    this.el.sceneEl.addEventListener('maze-world-updated', this.onWorld);
    window.addEventListener('keydown', this.onKey);
    this.button.addEventListener('click', this.onClick);
    this.micButton.addEventListener('click', this.onMicClick);
    this.el.sceneEl.addEventListener('coop-mute-changed', this.onMuteChanged);
    this.player = document.getElementById('player');
    this.onPinch = ({ detail }) => this.pinchMic(detail?.hand);
    this.player?.addEventListener('hand-pinchstart', this.onPinch);
    this.placeInLobby(Boolean(window.quantumWorld && window.quantumPlayer?.floor === 0));
  },

  remove() {
    this.el.sceneEl.removeEventListener('maze-world-updated', this.onWorld);
    if (this.data.guest) return;
    window.removeEventListener('keydown', this.onKey);
    this.el.sceneEl.removeEventListener('coop-mute-changed', this.onMuteChanged);
    this.player?.removeEventListener('hand-pinchstart', this.onPinch);
  },

  // VR: pinça (mão) ou gatilho (controle) com a mão perto do botão do mic ou
  // com o laser da mão apontado para ele.
  pinchMic(side) {
    if (!host || !this.el.object3D.visible || !this.micButton) return;
    const tracker = this.player?.components['xr-hands'];
    const hand = tracker?.hands?.[side];
    if (!tracker?.inVr || !hand?.tracked) return;
    this.micButton.object3D.getWorldPosition(this.micWorld);
    if (hand.world.distanceTo(this.micWorld) < MIC_PINCH) {
      this.pressMic();
      return;
    }
    if (!hand.rayValid) return;
    const matrix = this.player.object3D.matrixWorld;
    const origin = hand.rayOrigin.clone().applyMatrix4(matrix);
    const direction = hand.rayDirection.clone().transformDirection(matrix);
    const toButton = this.micWorld.clone().sub(origin);
    const along = toButton.dot(direction);
    if (along <= 0 || along > MIC_AIM_RANGE) return;
    const miss = toButton.sub(direction.multiplyScalar(along)).length();
    if (miss < MIC_AIM) this.pressMic();
  },

  // Poste com o botão do microfone: encostar a mão (VR), clicar ou E por perto.
  buildMic() {
    const mic = document.createElement('a-entity');
    const post = document.createElement('a-cylinder');
    post.setAttribute('radius', 0.035);
    post.setAttribute('height', 1.0);
    post.setAttribute('position', '0 0.5 0');
    post.setAttribute('material', 'color: #23262a; metalness: 0.55; roughness: 0.4');
    mic.appendChild(post);
    const plate = document.createElement('a-cylinder');
    plate.setAttribute('radius', 0.13);
    plate.setAttribute('height', 0.03);
    plate.setAttribute('position', '0 1.01 0');
    plate.setAttribute('material', 'color: #15171a; metalness: 0.5; roughness: 0.45');
    mic.appendChild(plate);
    const button = document.createElement('a-cylinder');
    button.classList.add('clickable');
    button.setAttribute('radius', 0.09);
    button.setAttribute('height', 0.05);
    button.setAttribute('position', '0 1.045 0');
    mic.appendChild(button);
    this.micButton = button;
    this.micCanvas = document.createElement('canvas');
    this.micCanvas.width = 384;
    this.micCanvas.height = 160;
    this.micTexture = new THREE.CanvasTexture(this.micCanvas);
    if ('colorSpace' in this.micTexture) this.micTexture.colorSpace = THREE.SRGBColorSpace;
    this.micLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.2),
      new THREE.MeshBasicMaterial({ map: this.micTexture, transparent: true, toneMapped: false, side: THREE.DoubleSide }),
    );
    this.micLabel.position.set(0, 1.3, 0);
    mic.object3D.add(this.micLabel);
    this.el.appendChild(mic);
    this.mic = mic;
    this.drawMic();
  },

  drawMic() {
    const muted = Boolean(host?.muted);
    const color = muted ? '#ff4d5e' : '#39ff88';
    if (this.micColor !== color) {
      this.micColor = color;
      this.micButton.setAttribute('material', `color: ${color}; emissive: ${color}; emissiveIntensity: 0.6`);
    }
    const ctx = this.micCanvas.getContext('2d');
    ctx.clearRect(0, 0, 384, 160);
    ctx.fillStyle = 'rgba(4, 8, 6, 0.86)';
    ctx.fillRect(0, 0, 384, 160);
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, 378, 154);
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    // Só o ícone: microfone aberto ou riscado, na cor do estado.
    drawMicIcon(ctx, 192, 62, 100, color, muted);
    // Nível do microfone: confirma no headset se a voz está saindo.
    const info = window.quantumCoop?.micInfo?.();
    const status = !info ? 'AGUARDANDO CONEXÃO' : !info.has ? 'SEM MICROFONE' : !info.live ? 'MIC DESLIGADO' : !info.sending ? 'CONECTANDO MIC' : '';
    if (status) {
      ctx.font = 'bold 22px "Courier New", monospace';
      ctx.fillStyle = '#ff4d5e';
      ctx.fillText(status, 192, 138);
    } else {
      const lit = Math.round(Math.min(1, info.level * 2.2) * 12);
      for (let i = 0; i < 12; i += 1) {
        ctx.fillStyle = i < lit ? (muted ? '#ff4d5e' : '#39ff88') : 'rgba(57, 255, 136, 0.14)';
        ctx.fillRect(48 + i * 24, 120, 18, 24);
      }
    }
    this.micTexture.needsUpdate = true;
  },

  pressMic() {
    const now = performance.now();
    if (now - this.lastMicPress < 900) return;
    this.lastMicPress = now;
    toggleMute();
  },

  buildMonitor() {
    const monitor = document.createElement('a-entity');
    const height = MONITOR.width * (CANVAS_H / CANVAS_W);
    const frame = document.createElement('a-box');
    frame.setAttribute('width', MONITOR.width + 0.08);
    frame.setAttribute('height', height + 0.08);
    frame.setAttribute('depth', 0.05);
    frame.setAttribute('position', '0 0 -0.03');
    frame.setAttribute('material', 'color: #15171a; metalness: 0.5; roughness: 0.45');
    monitor.appendChild(frame);
    const stand = document.createElement('a-cylinder');
    stand.setAttribute('radius', 0.035);
    stand.setAttribute('height', 0.62);
    stand.setAttribute('position', `0 ${-height / 2 - 0.3} -0.05`);
    stand.setAttribute('material', 'color: #15171a; metalness: 0.6; roughness: 0.4');
    monitor.appendChild(stand);
    this.texture = new THREE.CanvasTexture(this.canvas);
    if ('colorSpace' in this.texture) this.texture.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(MONITOR.width, height),
      new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false }),
    );
    monitor.object3D.add(screen);
    const glow = document.createElement('a-entity');
    glow.setAttribute('light', 'type: point; color: #8fd8ff; intensity: 0.35; distance: 3');
    glow.setAttribute('position', '0 0 0.4');
    monitor.appendChild(glow);
    this.el.appendChild(monitor);
    this.monitor = monitor;
  },

  buildStation() {
    const station = document.createElement('a-entity');
    const pedestal = document.createElement('a-cylinder');
    pedestal.setAttribute('radius', 0.26);
    pedestal.setAttribute('height', 0.96);
    pedestal.setAttribute('position', '0 0.48 0');
    pedestal.setAttribute('material', 'color: #23262a; metalness: 0.55; roughness: 0.4');
    station.appendChild(pedestal);
    const rim = document.createElement('a-cylinder');
    rim.setAttribute('radius', 0.2);
    rim.setAttribute('height', 0.03);
    rim.setAttribute('position', '0 0.975 0');
    rim.setAttribute('material', 'color: #e8c547; metalness: 0.3; roughness: 0.5');
    station.appendChild(rim);
    const button = document.createElement('a-cylinder');
    button.classList.add('clickable');
    button.setAttribute('radius', 0.15);
    button.setAttribute('height', 0.07);
    button.setAttribute('position', '0 1.02 0');
    button.setAttribute('material', 'color: #39ff88; emissive: #39ff88; emissiveIntensity: 0.6');
    station.appendChild(button);
    this.button = button;

    this.labelCanvas = document.createElement('canvas');
    this.labelCanvas.width = 512;
    this.labelCanvas.height = 256;
    this.labelTexture = new THREE.CanvasTexture(this.labelCanvas);
    if ('colorSpace' in this.labelTexture) this.labelTexture.colorSpace = THREE.SRGBColorSpace;
    this.label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.4),
      new THREE.MeshBasicMaterial({ map: this.labelTexture, transparent: true, toneMapped: false, side: THREE.DoubleSide }),
    );
    this.label.position.set(0, 1.62, 0);
    station.object3D.add(this.label);

    const light = document.createElement('a-entity');
    light.setAttribute('light', 'type: point; color: #39ff88; intensity: 0.5; distance: 2.6');
    light.setAttribute('position', '0 1.3 0');
    station.appendChild(light);
    this.stationLight = light;
    this.el.appendChild(station);
    this.station = station;
    this.labelState = '';
  },

  placeInLobby(lobby) {
    this.el.object3D.visible = lobby;
    const world = window.quantumWorld;
    if (!lobby || !world) return;
    world.operatorPlaced = true;
    const at = (cell) => world.origin + cell * world.cellSize;
    this.monitor.object3D.position.set(at(MONITOR.cellX), MONITOR.y, at(MONITOR.cellZ));
    this.monitor.object3D.rotation.set(0, THREE.MathUtils.degToRad(MONITOR.rotation), 0);
    this.station.object3D.position.set(at(STATION.x), 0, at(STATION.z));
    this.mic.object3D.position.set(at(MIC.cellX), 0, at(MIC.cellZ));
    const tv = document.querySelector('[entity-tv]');
    if (tv && !this.data.guest) {
      // Pelo atributo: a TV pode ainda não ter iniciado (o atributo de origem venceria).
      tv.setAttribute('position', { x: at(TV.cellX), y: TV.y, z: at(0) + world.cellSize / 2 + 0.345 });
      tv.setAttribute('rotation', { x: 0, y: 0, z: 0 });
    } else if (tv) {
      // Explorador na sala do operador: a TV ficaria no corredor.
      tv.object3D.visible = false;
      tv.pause();
    }
    this.hideWelcomeSign();
  },

  // Sem placas de texto na sala (quem explica é a fita de treinamento). O
  // Q-LINK e o Visor Zeta não servem para o operador: somem as mesas desses dois.
  hideWelcomeSign() {
    document.querySelectorAll('[terminal-panel]').forEach((el) => {
      if (!el.closest('[lobby-computer]')) el.object3D.visible = false;
    });
    // As paredes de treino (salto de fase e visor) também não servem no duo.
    document.querySelectorAll('[training-wall]').forEach((el) => el.parentNode?.removeChild(el));
    // Só uma mesa fica: a da antiga estação do Q-LINK, perto do computador,
    // agora com o QPS (é ele que, conectado no computador, liga o mapa).
    keepStations([STATION_Z.qlink]);
    // Nem a Água de Amêndoa de treino: o operador não perde sanidade.
    document.querySelectorAll('[data-item="qlink"], [data-item="visor"], [data-item="almond-water"]').forEach((el) => el.remove());
    // O explorador na sala não pega o QPS do operador.
    if (this.data.guest) document.querySelectorAll('[data-item="qps"]').forEach((el) => el.remove());
    // Vertical slice: o QPS fica na mesa, como no duo (a fita pede para pegar
    // e conectar). Só o telão de slides sai.
    if (host?.slice && !this.data.guest) {
      document.querySelectorAll('[quantum-slides]').forEach((el) => { el.object3D.visible = false; });
    }
    const world = window.quantumWorld;
    if (!world) return;
    const at = (cell) => world.origin + cell * world.cellSize;
    // O pedestal da varredura é sólido (como os móveis do lobby).
    STATION_CELLS.forEach(([x, z]) => { if (Array.isArray(world.maze[z])) world.maze[z][x] = 'F'; });
    const qps = document.querySelector('[data-item="qps"]');
    if (qps && !qps.dataset.consumed && qps.dataset.operatorDesk !== 'true') {
      qps.dataset.operatorDesk = 'true';
      qps.setAttribute('position', { x: at(QPS_DESK.x), y: QPS_DESK.y, z: at(QPS_DESK.z) });
    }
    const slides = document.querySelector('[quantum-slides]');
    if (slides && slides.dataset.operatorWall !== 'true') {
      slides.dataset.operatorWall = 'true';
      // Mesma altura do telão no lobby solo (LOBBY_SLIDES.y).
      slides.setAttribute('position', { x: at(7.5) - 0.03, y: SLIDES_Y, z: at(SLIDES_CELL_Z) });
      slides.setAttribute('rotation', { x: 0, y: -90, z: 0 });
    }
    // A fita de treinamento do operador toca no lugar do telão de slides.
    if (!this.data.guest) window.mountTrainingTape?.('operator');
  },

  distanceToButton() {
    return this.distanceTo(this.button);
  },

  distanceTo(el) {
    const head = document.getElementById('player-head');
    if (!head) return Infinity;
    head.object3D.getWorldPosition(this.head);
    el.object3D.getWorldPosition(this.buttonWorld);
    return Math.hypot(this.head.x - this.buttonWorld.x, this.head.z - this.buttonWorld.z);
  },

  press(source) {
    const now = performance.now();
    if (now - this.lastPress < 600 || !host) return;
    this.lastPress = now;
    const result = host.scan();
    window.coopOperatorStats = { presses: (window.coopOperatorStats?.presses ?? 0) + 1, last: result, source };
    if (result.ok) {
      this.flashUntil = now + 900;
      this.el.sceneEl.emit('screen-effect', { type: 'flash', color: '#39ff88', duration: 400, peak: 0.25 });
      hint('Pronto, varredura feita. Ele está livre.');
    } else if (result.reason === 'recarregando') {
      hint(`A varredura volta em ${Math.ceil(host.scanCooldown() / 1000)} s.`);
    } else {
      hint('O explorador ainda não entrou no labirinto.');
    }
  },

  tick(time) {
    if (this.data.guest) {
      this.guestTick(time);
      return;
    }
    if (!host || !this.el.object3D.visible) return;
    this.updateHands();
    this.faceLabel();
    if (time - (this.lastMicDraw || 0) > 150) {
      this.lastMicDraw = time;
      this.drawMic();
    }
    this.updateAvatars(time);
    if (time - this.lastDraw < REDRAW_MS) return;
    this.lastDraw = time;
    if (window.quantumWorld && !window.quantumWorld.operatorPlaced) this.placeInLobby(true);
    this.hideWelcomeSign();
    this.drawMonitor(performance.now());
    this.drawStation(performance.now());
  },

  guestTick(time) {
    if (!this.el.object3D.visible) return;
    this.faceLabel();
    if (time - this.lastDraw < 500) return;
    this.lastDraw = time;
    if (window.quantumWorld && !window.quantumWorld.operatorPlaced) this.placeInLobby(true);
    this.hideWelcomeSign();
    this.drawGuest(performance.now());
  },

  // O que o explorador vê no telão e no totem quando chega à sala.
  drawGuest(now) {
    const ctx = this.ctx;
    ctx.setTransform(SCREEN_SCALE, 0, 0, SCREEN_SCALE, 0, 0);
    ctx.fillStyle = '#050504';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.strokeStyle = '#39ff88';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, CANVAS_W - 40, CANVAS_H - 40);
    ctx.textAlign = 'center';
    const blink = Math.floor(now / 500) % 2 === 0;
    ctx.fillStyle = blink ? '#39ff88' : '#1f8a4a';
    ctx.font = 'bold 64px "Courier New", monospace';
    ctx.fillText('EXPLORADOR NA SALA', CANVAS_W / 2, 250);
    ctx.fillStyle = '#ffe69b';
    ctx.font = 'bold 40px "Courier New", monospace';
    ctx.fillText('MISSÃO CUMPRIDA', CANVAS_W / 2, 340);
    ctx.fillStyle = '#d8bc75';
    ctx.font = '30px "Courier New", monospace';
    wrap(ctx, 'O repelente de sorrisos afastou os partygoers do corredor. Os dois agentes estão juntos.', 980)
      .forEach((line, index) => ctx.fillText(line, CANVAS_W / 2, 450 + index * 42));
    ctx.fillStyle = '#8a7a52';
    ctx.font = '24px "Courier New", monospace';
    ctx.fillText(`SALA ${window.quantumCoop?.code || '----'}`, CANVAS_W / 2, CANVAS_H - 70);
    this.texture.needsUpdate = true;
    if (this.labelState === 'guest') return;
    this.labelState = 'guest';
    const label = this.labelCanvas.getContext('2d');
    label.clearRect(0, 0, 512, 256);
    label.fillStyle = 'rgba(4, 8, 6, 0.86)';
    label.fillRect(0, 0, 512, 256);
    label.strokeStyle = '#d8bc75';
    label.lineWidth = 6;
    label.strokeRect(3, 3, 506, 250);
    // Só o ícone (sem texto).
    drawBroomIcon(label, 256, 128, 200, '#d8bc75');
    this.labelTexture.needsUpdate = true;
    this.button.setAttribute('material', 'color: #d8bc75; emissive: #d8bc75; emissiveIntensity: 0.25');
    this.stationLight.setAttribute('light', 'color', '#d8bc75');
  },

  // Manda a posição do operador (o explorador o vê ao chegar) e mostra o
  // explorador quando ele está na sala do operador.
  updateAvatars(time) {
    const world = window.quantumWorld;
    const tracker = document.getElementById('player')?.components['xr-hands'];
    if (!world || !tracker) return;
    const arrived = host.world.state.kind === 'arrival' && host.explorerActive && host.explorerPos;
    this.explorerAvatar.object3D.visible = Boolean(arrived);
    if (arrived) placeAvatar(this.explorerAvatar, world, host.explorerPos);
    if (time - this.lastPose < 150) return;
    this.lastPose = time;
    const head = tracker.head.world;
    const forward = tracker.head.forward;
    host.setOperatorPose({
      x: (head.x - world.origin) / world.cellSize,
      z: (head.z - world.origin) / world.cellSize,
      dirX: forward.x,
      dirZ: forward.z,
    });
    host.setOperatorVr(Boolean(tracker.inVr));
  },

  // VR: encostar a mão no botão aperta (só na borda: encostar de novo repete).
  updateHands() {
    const tracker = document.getElementById('player')?.components['xr-hands'];
    if (!tracker) return;
    this.button.object3D.getWorldPosition(this.buttonWorld);
    ['left', 'right'].forEach((side) => {
      const hand = tracker.hands?.[side];
      const touching = Boolean(hand?.tracked && hand.world && hand.world.distanceTo(this.buttonWorld) < TOUCH_RADIUS);
      if (touching && !this.touching[side]) this.press('mão');
      this.touching[side] = touching;
    });
    this.micButton.object3D.getWorldPosition(this.micWorld);
    ['left', 'right'].forEach((side) => {
      const hand = tracker.hands?.[side];
      // Com folga: só vale de novo depois de afastar a mão (tremida do
      // tracking na borda fazia o mic ligar e desligar sozinho).
      const distance = hand?.tracked && hand.world ? hand.world.distanceTo(this.micWorld) : Infinity;
      if (!this.micTouching[side] && distance < MIC_TOUCH) {
        this.micTouching[side] = true;
        this.pressMic();
      } else if (this.micTouching[side] && distance > MIC_RELEASE) {
        this.micTouching[side] = false;
      }
    });
  },

  faceLabel() {
    const head = document.getElementById('player-head');
    if (!head) return;
    head.object3D.getWorldPosition(this.head);
    this.station.object3D.getWorldPosition(this.buttonWorld);
    this.label.rotation.y = Math.atan2(this.head.x - this.buttonWorld.x, this.head.z - this.buttonWorld.z);
    this.mic.object3D.getWorldPosition(this.buttonWorld);
    this.micLabel.rotation.y = Math.atan2(this.head.x - this.buttonWorld.x, this.head.z - this.buttonWorld.z);
  },

  drawStation(now) {
    const cooldown = host.scanCooldown();
    const playing = host.playing();
    const flash = now < this.flashUntil;
    const stateKey = `${flash}|${playing}|${Math.ceil(cooldown / 1000)}`;
    if (stateKey === this.labelState) return;
    this.labelState = stateKey;
    const ready = cooldown <= 0 && playing;
    const color = flash ? '#ffffff' : (ready ? '#39ff88' : (cooldown > 0 ? '#ff4d5e' : '#d8bc75'));
    this.button.setAttribute('material', `color: ${color}; emissive: ${color}; emissiveIntensity: ${ready || flash ? 0.8 : 0.25}`);
    this.stationLight.setAttribute('light', 'color', color);
    const ctx = this.labelCanvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 256);
    ctx.fillStyle = 'rgba(4, 8, 6, 0.86)';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 250);
    // Só o ícone, na cor do estado (verde pronta, vermelha recarregando,
    // branca ao varrer). Recarregando, a vassoura fica de lado e a barra
    // embaixo enche até a varredura voltar (sem texto).
    if (cooldown > 0 && !flash) {
      drawBroomIcon(ctx, 256, 112, 170, color);
      const left = Math.min(1, cooldown / COOP.scanCooldownMs);
      ctx.fillStyle = 'rgba(255, 77, 94, 0.25)';
      ctx.fillRect(60, 214, 392, 18);
      ctx.fillStyle = color;
      ctx.fillRect(60, 214, 392 * (1 - left), 18);
    } else {
      drawBroomIcon(ctx, 256, 128, 200, color);
    }
    this.labelTexture.needsUpdate = true;
  },

  drawMonitor(now) {
    const ctx = this.ctx;
    ctx.setTransform(SCREEN_SCALE, 0, 0, SCREEN_SCALE, 0, 0);
    const state = host.world.state;
    ctx.fillStyle = '#050504';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    // Sem o QPS conectado no computador, o telão fica em estática.
    const linked = Boolean(window.quantumPlayer?.qpsLinked);
    const playing = host.playing();
    // Com a visão quântica o mapa encolhe (760 -> 560) e embaixo dele entram
    // os 12 resultados, o circuito e o caminho CIRCUITO -> MEDIÇÃO -> MAPA.
    const quantum = operatorQuantum(state, { linked, playing });
    const mapSize = quantum ? 560 : 760;
    drawOperatorMap(ctx, state, { x: 20, y: 20, size: mapSize, items: host.items || [], regionGrid: !quantum }, now);
    let focusRegion = null;
    let quantumStage = 0;
    if (quantum) {
      focusRegion = nearestRegionOf(quantum.regions, state.explorer);
      const focus = focusRegion ? focusRegion.qubit : null;
      this.qpsFlash = nextFlash(this.qpsLastBits, quantum.bits, this.qpsFlash || Array(12).fill(0), now);
      this.qpsLastBits = quantum.bits;
      const strip = drawOperatorQuantum(ctx, {
        x: 20, y: 20 + mapSize + 12, w: mapSize, bits: quantum.bits, marginals: quantum.marginals,
        params: quantum.params, focus, flash: this.qpsFlash, now,
      });
      drawRegionOverlay(ctx, {
        regions: quantum.regions, left: 20, top: 20, cell: mapSize / state.size, focus, stage: strip.stage,
        progress: strip.progress, now, anchors: strip.anchors, linkY: 20 + mapSize + 6, hits: [],
        anchorSide: 'top', labelOf: (region) => region.label,
      });
      quantumStage = strip.stage;
    } else {
      this.qpsLastBits = null;
    }
    // Sem o explorador no jogo, o código da sala ocupa a tela (sem texto atrás).
    const showCode = !playing && !host.limbo;
    const step = window.quantumPlayer?.gear?.qps
      ? 'Encoste o QPS no computador.'
      : 'Pegue o QPS na mesa.';
    if (!linked) {
      drawStatic(ctx, 20, 20, mapSize, mapSize, showCode ? null : 'Sem sinal', step);
    } else if (host.limbo) {
      // Limbo do anjo: o operador não vê nada, só estática e o tempo.
      drawStatic(ctx, 20, 20, mapSize, mapSize, `Limbo ${host.limbo.left ?? 60} s`, limboDetail(host.limbo));
    } else if (window.coopCorridorThreat) drawInterference(ctx, 20, 20, mapSize, mapSize);
    if (host.summary) drawSliceSummary(ctx, 20, 20, mapSize, host.summary);

    if (showCode) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
      ctx.fillRect(20, 20, mapSize, mapSize);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = `44px ${MENU_FONT}`;
      vhs(ctx, 'Código da sala', 400, 270, 2);
      ctx.font = `190px ${MENU_FONT}`;
      vhs(ctx, host.code, 400, 430, 4);
      ctx.font = `38px ${MENU_FONT}`;
      const waiting = host.connected() ? 'Ele entrou. Esperando...' : 'Ele digita no menu.';
      vhs(ctx, waiting, 400, 520, 2);
      if (!linked) {
        ctx.font = `34px ${MENU_FONT}`;
        wrap(ctx, step, 680).forEach((part, index) => vhs(ctx, part, 400, 580 + index * 38, 2, '#ff8a70'));
      }
      // Telão: outro computador abre espectador.html com o mesmo código.
      const watching = host.link?.spectators?.() || 0;
      ctx.font = `30px ${MENU_FONT}`;
      vhs(ctx, watching ? `Telão: ${watching} assistindo` : 'Telão: espectador.html + código', 400, 740, 2, '#9fe8b0');
    }

    // Painel lateral no estilo do menu: VT323 com aberração cromática, só o essencial.
    const x = mapSize + 46;
    const w = CANVAS_W - x - 20;
    let y = 40;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const line = (text, size, color = '#f4f4f0', gap = 1.1, offset = 2) => {
      ctx.font = `${size}px ${MENU_FONT}`;
      wrap(ctx, text, w).forEach((part) => { vhs(ctx, part, x, y, offset, color); y += size * gap; });
    };
    const door = state.doorCandidates[state.door];
    line(menuPhase(state.floor, state.phases), 52, '#f4f4f0', 1.15, 3);
    y += 8;
    // Visão quântica: em que região ele está, qual qubit decide aquela região e o que saiu.
    const readout = quantum ? operatorReadout(focusRegion) : null;
    if (readout) {
      ctx.font = `34px ${MENU_FONT}`;
      let rx = x;
      readout.forEach((part) => {
        vhs(ctx, part.text, rx, y, 2, part.color);
        rx += ctx.measureText(part.text).width + 14;
      });
      y += 34 * 1.15 + 6;
    }
    if (state.kind === 'phase') {
      if (!readout) line(`Ele: ${playing ? regionOf(state, state.explorer) : '--'}`, 38);
      line(`Saída: ${door ? regionOf(state, door) : '--'}`, 38, DOOR_YELLOW);
      // Quanto tempo a sanidade dele dura no ritmo de agora (o tempo para achar a porta).
      const left = playing ? host.explorerTimeLeft : null;
      if (Number.isFinite(left)) {
        const clock = left > 5999 ? '--:--' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
        const color = left < 30 ? '#ff5a66' : (left < 60 ? '#ffc861' : '#f4f4f0');
        if (left >= 30 || Math.floor(now / 400) % 2 === 0) line(`Tempo dele: ${clock}`, 38, color);
        else y += 38 * 1.1;
        line(`Sanidade ${Math.round(host.explorerSanity ?? 0)}%`, 30, 'rgba(244, 244, 240, 0.7)');
      }
      const items = host.items || [];
      const water = items.filter((item) => item.type === 'almond-water');
      const spray = items.find((item) => item.type === 'repellent');
      if (water.length) line(`Água: ${water.map((item) => regionOf(state, item)).join(', ')}`, 38, '#9fefff');
      if (spray) line(`Repelente: ${regionOf(state, spray)}`, 38, '#ffb066');
    }
    y += 22;

    // Um aviso por vez: o mais urgente.
    let alert = null;
    if (state.cage) {
      const left = Math.max(0, Math.ceil((state.cage.since + COOP.cageLifeMs - now) / 1000));
      alert = { color: '#ff5a66', text: `Ele está preso. ${left} s` };
    } else if (state.pending.length) {
      const item = state.pending[0];
      const left = Math.max(0, Math.ceil((item.at - now) / 1000));
      alert = item.kind === 'cage'
        ? { color: '#d48cff', text: `Jaula em ${left} s` }
        : { color: '#ff5a66', text: `Parede fecha em ${left} s` };
    } else if (state.kind === 'lobby') {
      alert = { color: '#f4f4f0', text: 'Ele está se preparando.' };
    } else if (state.kind === 'arrival') {
      alert = { color: '#7dffa8', text: 'Ele chegou!' };
    }
    if (alert) {
      const blink = state.cage || state.pending.length ? Math.floor(now / 350) % 2 === 0 : true;
      if (blink) line(alert.text, 40, alert.color, 1.1, 3);
      else y += 44;
      y += 18;
    }

    // Varredura e microfone.
    const cooldown = host.scanCooldown();
    line(cooldown > 0 ? `Varredura em ${Math.ceil(cooldown / 1000)} s` : 'Varredura pronta', 38, cooldown > 0 ? '#ff5a66' : (playing ? '#7dffa8' : '#f4f4f0'));
    ctx.fillStyle = '#2a261a';
    ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = cooldown > 0 ? '#ff4d5e' : '#39ff88';
    ctx.fillRect(x, y, w * (1 - cooldown / COOP.scanCooldownMs), 10);
    y += 34;
    line(`Mic ${host.muted ? 'mudo' : 'aberto'} (V)`, 34, host.muted ? '#ff5a66' : '#f4f4f0');
    if (state.kind === 'phase') {
      y += 8;
      drawAiPanel(ctx, x, y, w, host.rl, now);
    }

    // Sobrando espaço: como o mapa nasce, com a etapa do momento acesa
    // (a mesma que acende embaixo do mapa).
    const legendTop = quantum ? CANVAS_H - 118 : CANVAS_H - 150;
    if (quantum && y + 24 < legendTop - 130) {
      y = Math.max(y + 16, legendTop - 150);
      ctx.font = `24px ${MENU_FONT}`;
      vhs(ctx, 'COMO O MAPA NASCE', x, y, 1, '#39ff88');
      y += 30;
      STAGE_TEXT.forEach((text, index) => {
        const active = index === quantumStage;
        ctx.font = `22px ${MENU_FONT}`;
        const color = active ? '#f4f4f0' : 'rgba(244, 244, 240, 0.5)';
        if (active) vhs(ctx, '>', x, y, 1, '#39ff88');
        wrap(ctx, text, w - 18).forEach((part) => {
          vhs(ctx, part, x + 18, y, 1, color);
          y += 23;
        });
      });
    }

    // Legenda do mapa, no pé do painel (com os bits, mais larga e mais baixa).
    if (quantum) drawLegend(ctx, x, CANVAS_H - 118, w, QUANTUM_LEGEND, 4, 26);
    else drawLegend(ctx, x, CANVAS_H - 150, w);
    this.texture.needsUpdate = true;
  },
});

// ---------- tela inicial: SER O OPERADOR ----------
function setStatus(text) {
  const status = $('coop-status');
  if (status) status.textContent = text;
}

async function startOperator() {
  if (host || window.quantumCoop?.active) return;
  const button = $('coop-host');
  button.disabled = true;
  $('coop-connect').disabled = true;
  setStatus('ABRINDO A SALA...');
  try {
    await loadPeerJs();
  } catch (error) {
    setStatus(`ERRO: ${error.message}`);
    button.disabled = false;
    $('coop-connect').disabled = false;
    return;
  }
  const slice = Boolean(window.quantumSlice);
  window.quantumCoop = { active: true, role: 'operator', code: null, muted: false, toggleMute, slice, micInfo: () => host?.link?.micInfo?.() || null };
  setStatus('PERMITA O MICROFONE (VOZ E CONEXÃO NA MESMA REDE)...');
  const room = normalizeRoomCode(new URLSearchParams(location.search).get('sala'));
  host = await createCoopHost({
    ...(room.length === 4 ? { code: room } : {}),
    slice,
    onChange: (kind, payload, type) => {
      // Slice: o texto (corra até a varredura) vem do objetivo (coop-tutorial.js).
      if (kind === 'tutorial') {
        scene()?.emit('screen-effect', { type: 'flash', color: '#39ff88', duration: 600, peak: 0.25 });
        return;
      }
      if (kind === 'code') window.quantumCoop.code = payload;
      // Avisos da IA que viram OBJETIVO (o que fazer agora) saem de
      // coop-tutorial.js; aqui só o resto do registro vira legenda.
      if (kind === 'log' && window.quantumPlayer?.active && !OBJECTIVE_EVENTS.has(type)) hint(`OPERADOR — ${payload}`);
      if (kind === 'arrival') {
        hint('O explorador chegou! Ele está aqui com você.', true);
        scene()?.emit('screen-effect', { type: 'flash', color: '#39ff88', duration: 900, peak: 0.35 });
      }
    },
  });
  window.quantumCoop.code = host.code;
  window.coopOperator = host;
  $('coop-voice').textContent = `VOZ: ${host.voice}`;
  setStatus(slice
    ? `VERTICAL SLICE — SALA ${host.code} ABERTA. PASSE O CÓDIGO PARA O EXPLORADOR`
    : `SALA ${host.code} ABERTA — VOCÊ É O OPERADOR (L OU O BOTÃO ABAIXO BAIXAM O REGISTRO DO ESTUDO)`);
  // O operador começa sem nada: o QPS está na mesa do lobby dele (no duo e no
  // vertical slice), nunca guardado de uma partida solo.
  if (window.quantumPlayer) {
    window.quantumPlayer.qpsLinked = false;
    window.quantumPlayer.gear = { qlink: false, visor: false, qps: false };
    window.quantumPlayer.hasQps = false;
  }
  if ($('coop-study')) $('coop-study').hidden = false;
  $('continue-game').hidden = true;
  // O painel do circuito e a string medida são do modo solo (quântico).
  scene().addEventListener('lobby-entered', () => {
    $('phase-telemetry').hidden = true;
    $('hud').hidden = true;
  });
  const entity = document.createElement('a-entity');
  entity.id = 'operator-lobby';
  entity.setAttribute('operator-lobby', '');
  scene().appendChild(entity);
  // Porta para o corredor escuro, com os botões de fechar e de acender a luz.
  const corridor = document.createElement('a-entity');
  corridor.id = 'operator-corridor';
  corridor.setAttribute('operator-corridor', '');
  scene().appendChild(corridor);
  $('start-game').click();
  $('hud').hidden = true;
}

// ---------- registro do estudo: JSON (tudo) e CSV (uma linha por evento) ----------
function studyData() {
  if (host) return host.exportStudy();
  try {
    return JSON.parse(localStorage.getItem(STUDY_STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
}

function toCsv(study) {
  const columns = ['t_ms', 'fase', 'evento', 'dados'];
  const rows = (study.events || []).map((event) => {
    const { t, phase, type, ...data } = event;
    return [t, phase, type, JSON.stringify(data)];
  });
  const escape = (value) => `"${String(value).replace(/"/g, '""')}"`;
  return [columns, ...rows].map((row) => row.map(escape).join(',')).join('\n');
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function downloadStudy() {
  const study = studyData();
  if (!study) {
    setStatus('AINDA NÃO HÁ REGISTRO DO ESTUDO NESTE APARELHO (ele fica com o operador)');
    return;
  }
  const stamp = (study.startedAt || new Date().toISOString()).replace(/[:.]/g, '-').slice(0, 19);
  const base = `duo-estudo-${stamp}-semente-${study.seed}`;
  download(`${base}.json`, JSON.stringify(study, null, 2), 'application/json');
  download(`${base}.csv`, toCsv(study), 'text/csv');
}

// Mapa do QPS do operador (pulso direito no VR, M no desktop): mostra o
// labirinto do EXPLORADOR, não o lobby do operador. qps-map.js chama isto.
function drawExplorerQps(canvas) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const pad = 26;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  // Mesmo painel de fita do QPS do solo e do Q-LINK (js/vhs-ui.js).
  const ui = window.vhsUi;
  ui.panel(ctx, 4, 4, width - 8, height - 8);
  ui.header(ctx, { x: pad, y: pad - 4, w: width - pad * 2, title: 'QPS', sub: 'EXPLORADOR', accent: '#39ff88', size: 44 });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `24px ${ui.FONT}`;
  ctx.fillStyle = ui.C.dim;
  const state = host?.world?.state;
  ctx.fillText(state ? phaseName(state.floor, state.phases).toUpperCase() : 'SEM SALA', pad, pad + 52);
  const size = width - pad * 2;
  if (host?.limbo) drawStatic(ctx, pad, pad + 84, size, size, `Limbo ${host.limbo.left ?? 60} s`, limboDetail(host.limbo));
  else if (state) drawOperatorMap(ctx, state, { x: pad, y: pad + 84, size, items: host.items || [] }, performance.now());
  if (window.coopCorridorThreat) drawInterference(ctx, pad, pad + 84, size, size);
  ctx.textBaseline = 'alphabetic';
  if (!host?.playing() && !host?.limbo) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(pad, pad + 84, size, size);
    ctx.textAlign = 'center';
    ctx.font = `40px ${ui.FONT}`;
    ui.ghost(ctx, 'ESPERANDO O EXPLORADOR', width / 2, pad + 84 + size / 2, 2);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = ui.C.dim;
  ctx.font = `24px ${ui.FONT}`;
  ctx.fillText('AZUL = ÁGUA · LARANJA = REPELENTE', pad, height - pad);
}

// Interferência: o partygoer parado na porta aberta do corredor. O mapa
// continua aparecendo, só com uma estática leve por cima e um aviso pequeno.
function drawInterference(ctx, x, y, w, h) {
  ctx.save();
  const step = Math.max(4, Math.round(w / 120));
  for (let py = y; py < y + h; py += step) {
    for (let px = x; px < x + w; px += step) {
      if (Math.random() > 0.35) continue;
      const v = Math.floor(Math.random() * 255);
      ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.22)`;
      ctx.fillRect(px, py, step, step);
    }
  }
  // Uma faixa clara que desce devagar, como num monitor velho.
  const band = y + ((performance.now() / 12) % h);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(x, band, w, Math.max(6, h / 30));
  ctx.fillStyle = '#ff5a4e';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `bold ${Math.round(w / 34)}px "Courier New", monospace`;
  ctx.fillText('INTERFERÊNCIA — FECHE A PORTA', x + 12, y + 10);
  ctx.restore();
}

// Tela sem sinal (QPS ainda não conectado).
function limboDetail(limbo) {
  if (limbo.state === 'fail') return limbo.timeout ? 'O tempo acabou.' : 'Waldosia encostou na parede.';
  if (limbo.state === 'win') return 'Ele está voltando.';
  return 'Ele está no limbo. Opia está vindo pelo corredor.';
}

// O que cada marca do mapa quer dizer (mesmas cores de operator-map.js).
const MENU_FONT = 'VT323, "Courier New", monospace';
// Letreiro do menu (canvas-text.js publica drawVhsText); sem ele, texto simples.
function vhs(ctx, text, x, y, offset = 2, color = '#f4f4f0') {
  if (window.drawVhsText) window.drawVhsText(ctx, text, x, y, offset, color);
  else { ctx.fillStyle = color; ctx.fillText(text, x, y); }
}
function menuPhase(floor, phases = COOP.phases) {
  if (floor <= 0) return 'Lobby dele';
  if (floor > phases) return 'Sua sala';
  return `Fase ${floor} de ${phases}`;
}

const LEGEND = [
  ['arrow', '#39ff88', 'Ele'],
  ['square', DOOR_YELLOW, 'Saída'],
  ['dot', '#3fe8ff', 'Água'],
  ['dot', '#ff9628', 'Repelente'],
  ['dot', '#ff3c50', 'Entidade'],
  ['dash', '#c45cff', 'Vai fechar'],
];

// Telão com a visão quântica: as cores dos bits entram na legenda.
const QUANTUM_LEGEND = [
  ...LEGEND,
  ['region', BIT_STYLE[0].main, '0 Corredores'],
  ['region', BIT_STYLE[1].main, '1 Sala aberta'],
];

function drawLegend(ctx, x, y, w, items = LEGEND, columns = 2, size = 30) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `${size}px ${MENU_FONT}`;
  const colW = w / columns;
  items.forEach(([shape, color, label], index) => {
    const cx = x + (index % columns) * colW + 11;
    const cy = y + 36 + Math.floor(index / columns) * 34;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (shape === 'dot') {
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'ring') {
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.stroke();
    } else if (shape === 'arrow') {
      ctx.moveTo(cx + 11, cy);
      ctx.lineTo(cx - 8, cy + 8);
      ctx.lineTo(cx - 4, cy);
      ctx.lineTo(cx - 8, cy - 8);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'dash') {
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(cx - 9, cy - 9, 18, 18);
      ctx.setLineDash([]);
    } else if (shape === 'square') {
      ctx.fillRect(cx - 9, cy - 9, 18, 18);
    } else if (shape === 'region') {
      ctx.globalAlpha = 0.25;
      ctx.fillRect(cx - 9, cy - 9, 18, 18);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 9, cy - 9, 18, 18);
    } else {
      ctx.strokeRect(cx - 9, cy - 9, 18, 18);
    }
    vhs(ctx, label, cx + 20, cy + 1, 1);
  });
  ctx.restore();
}

// label null: só o chiado, sem a faixa de texto.
function drawStatic(ctx, x, y, w, h, label = 'Sem sinal', detail = 'Feche a porta do corredor.') {
  ctx.save();
  ctx.fillStyle = '#0b0b0a';
  ctx.fillRect(x, y, w, h);
  const step = Math.max(6, Math.round(w / 90));
  for (let py = y; py < y + h; py += step) {
    for (let px = x; px < x + w; px += step) {
      const v = Math.floor(Math.random() * 120);
      ctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
      ctx.fillRect(px, py, step, step);
    }
  }
  if (label === null) {
    ctx.restore();
    return;
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(x, y + h / 2 - 50, w, 100);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${Math.round(w / 11)}px ${MENU_FONT}`;
  vhs(ctx, label, x + w / 2, y + h / 2 - 14, 4, '#ff6a5e');
  ctx.font = `${Math.round(w / 24)}px ${MENU_FONT}`;
  wrap(ctx, detail, w - 60).slice(0, 2).forEach((line, index) => vhs(ctx, line, x + w / 2, y + h / 2 + 30 + index * Math.round(w / 24), 2));
  ctx.restore();
}

// Vertical slice: resumo da partida no telão, depois do repelente.
// Painel da IA (Q-learning): a última decisão, o valor que a tabela dá a cada
// jogada que ela podia fazer (as 3 melhores, a escolhida em laranja) e quanto
// ela já aprendeu. Cabe entre o microfone e a legenda do mapa.
function drawAiPanel(ctx, x, y, w, rl, now) {
  if (!rl) return;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `24px ${MENU_FONT}`;
  vhs(ctx, 'IA · Q-LEARNING', x, y, 2, '#ff9628');
  y += 26;
  const last = rl.last;
  ctx.font = `18px ${MENU_FONT}`;
  if (last?.allowed?.length) {
    const rows = last.allowed
      .map((id, index) => ({ id, value: last.values?.[index] ?? 0 }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 3);
    if (!rows.some((row) => row.id === last.action)) rows[2] = { id: last.action, value: last.values?.[last.allowed.indexOf(last.action)] ?? 0 };
    const top = Math.max(0.05, ...rows.map((row) => Math.abs(row.value)));
    const fresh = now - (last.at || 0) < 1500 && Math.floor(now / 200) % 2 === 0;
    const barX = x + w * 0.52;
    const barW = w * 0.3;
    rows.forEach((row) => {
      const chosen = row.id === last.action;
      const color = chosen ? (fresh ? '#fff1c2' : '#ff9628') : 'rgba(244, 244, 240, 0.6)';
      ctx.fillStyle = color;
      ctx.fillText(`${chosen ? '>' : ' '} ${ACTION_NAMES[row.id] || row.id}`, x, y);
      ctx.fillStyle = '#2a261a';
      ctx.fillRect(barX, y + 4, barW, 9);
      ctx.fillStyle = row.value < 0 ? '#ff4d5e' : color;
      ctx.fillRect(barX, y + 4, barW * Math.min(1, Math.abs(row.value) / top), 10);
      ctx.fillStyle = color;
      ctx.fillText(row.value.toFixed(2), barX + barW + 6, y);
      y += 18;
    });
  } else {
    ctx.fillStyle = 'rgba(244, 244, 240, 0.6)';
    ctx.fillText('observando o explorador...', x, y);
    y += 18;
  }
  y += 2;
  const reward = Number.isFinite(rl.lastReward) ? ` · ${rl.lastReward >= 0 ? '+' : ''}${rl.lastReward.toFixed(1)}` : '';
  ctx.fillStyle = 'rgba(244, 244, 240, 0.7)';
  ctx.fillText(`aprendeu ${rl.updates}x (${rl.origin})${reward}`, x, y);
  ctx.restore();
}

function drawSliceSummary(ctx, x, y, size, summary) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 4, 3, 0.88)';
  ctx.fillRect(x, y, size, size);
  ctx.textAlign = 'center';
  const cx = x + size / 2;
  ctx.fillStyle = '#39ff88';
  ctx.font = 'bold 40px "Courier New", monospace';
  ctx.fillText('VOCÊS CONSEGUIRAM', cx, y + 150);
  ctx.fillStyle = '#ffe69b';
  ctx.font = 'bold 120px "Courier New", monospace';
  ctx.fillText(summary.time, cx, y + 300);
  ctx.font = '30px "Courier New", monospace';
  ctx.fillStyle = '#d8bc75';
  [
    `O labirinto tentou prender vocês ${summary.moves} vezes`,
    `${summary.walls} paredes fecharam · ${summary.cages} jaula(s)`,
    `${summary.scans} varredura(s) do operador`,
    `A IA (Q-learning) aprendeu ${summary.learned ?? 0} vezes com vocês`,
    `${summary.quantum ?? 0} colapsos medidos em qubits (${summary.origin || 'IBM'})`,
  ].forEach((line, index) => ctx.fillText(line, cx, y + 360 + index * 42));
  ctx.fillStyle = '#ff9628';
  ctx.font = 'bold 26px "Courier New", monospace';
  ctx.fillText('O JOGO COMPLETO TEM 5 FASES E UMA IA QUE APRENDE', cx, y + 640);
  ctx.restore();
}

function bind() {
  window.quantumOperatorQps = drawExplorerQps;
  $('coop-host')?.addEventListener('click', startOperator);
  const study = $('coop-study');
  study?.addEventListener('click', downloadStudy);
  if (study) study.hidden = !studyData();
  // L baixa o registro do estudo (operador no desktop).
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyL' || event.repeat || window.quantumCoop?.role !== 'operator') return;
    if (event.target instanceof HTMLInputElement) return;
    downloadStudy();
  });
  // operador.html redireciona para cá com ?operador: abre o painel do duo.
  if (new URLSearchParams(location.search).has('operador')) {
    $('coop-panel').hidden = false;
    $('coop-host')?.focus();
  }
}

bind();
