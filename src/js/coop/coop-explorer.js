// Modo cooperativo, lado do EXPLORADOR (VR ou desktop). Liga a tela inicial ao
// operador: digita o código da sala, conecta, liga a voz e, dentro do jogo,
// manda a posição 10 vezes por segundo e aplica o que o operador decide.
import { createCoopLink, normalizeRoomCode, prepareIceServers, requestMicrophone } from './coop-net.js?v=espectador1';
import { SeamlessLoop } from '../seamless-loop.js?v=20261210-umi1';
import { createAvatar, placeAvatar } from './coop-avatar.js?v=20261204-run1';
import './repellent-spray.js?v=teclar1';
import './angel-limbo.js?v=grito2';
import { STATION_Z, keepStations } from './coop-lobby.js?v=20261207-cctv1';
import { SLICE_SIGNS } from '../content/slice-content.js?v=mrg2';
import { EXPLORER_GUIDE, EXPLORER_GUIDE_SLICE, TUTORIAL_TEXT } from '../content/coop-guide-content.js?v=porta1';

const PEERJS_URL = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const POS_MS = 100;
const $ = (id) => document.getElementById(id);

let link = null;
let posTimer = null;
let sanity = 100;
let energy = 100;
let operatorAvatar = null;

function scene() {
  return document.querySelector('a-scene');
}

function inVr() {
  return Boolean(scene()?.is('vr-mode'));
}

// ---------- paredes em superposição (o explorador as vê tremeluzindo) ----------
AFRAME.registerComponent('coop-quantum-cells', {
  init() {
    // setCells pode chegar antes do init (mensagem antes de a entidade carregar).
    this.boxes = this.boxes || [];
    this.cells = this.cells || [];
  },
  setCells(cells) {
    this.boxes = this.boxes || [];
    const world = window.quantumWorld;
    this.cells = world ? cells : [];
    while (this.boxes.length < this.cells.length) {
      const box = document.createElement('a-box');
      box.setAttribute('material', 'color: #c45cff; emissive: #8a2be2; emissiveIntensity: 0.6; transparent: true; opacity: 0.3; depthWrite: false');
      this.el.appendChild(box);
      this.boxes.push(box);
    }
    this.boxes.forEach((box, index) => {
      const cell = this.cells[index];
      box.object3D.visible = Boolean(cell);
      if (!cell) return;
      const size = world.cellSize * 0.96;
      box.setAttribute('width', size);
      box.setAttribute('depth', size);
      box.setAttribute('height', 2.6);
      box.object3D.position.set(world.origin + cell.x * world.cellSize, 1.3, world.origin + cell.z * world.cellSize);
    });
  },
  tick(time) {
    this.boxes.forEach((box, index) => {
      if (!box.object3D.visible) return;
      const mesh = box.getObject3D('mesh');
      if (!mesh) return;
      const p = this.cells[index]?.p ?? 0.5;
      // Pisca como se estivesse e não estivesse ali (mais forte = mais chance de parede).
      const flicker = 0.5 + 0.5 * Math.sin(time / 90 + index * 1.7) * Math.sin(time / 37 + index);
      mesh.material.opacity = 0.08 + flicker * 0.35 * (0.4 + p);
    });
  },
});

function quantumLayer() {
  let el = document.getElementById('coop-quantum');
  if (!el) {
    el = document.createElement('a-entity');
    el.id = 'coop-quantum';
    el.setAttribute('coop-quantum-cells', '');
    scene().appendChild(el);
  }
  return el;
}

// Efeitos sonoros do explorador no duo.
const SOUNDS = {
  walls: { src: 'assets/audio/walls-closing.mp3', volume: 0.8, gap: 8000 },
};
const soundAt = {};
function playSound(name) {
  const sound = SOUNDS[name];
  const now = performance.now();
  if (!sound || now - (soundAt[name] || -1e9) < sound.gap) return;
  soundAt[name] = now;
  sound.audio = sound.audio || new Audio(sound.src);
  sound.audio.volume = sound.volume;
  sound.audio.currentTime = 0;
  sound.audio.play().catch(() => {});
}

let quantumCount = 0;
function showQuantum(message) {
  const count = message.kind === 'phase' ? (message.quantum || []).length : 0;
  // Paredes começando a encurralar (nova superposição): som de tensão.
  if (count > 0 && quantumCount === 0 && window.quantumPlayer?.active) playSound('walls');
  quantumCount = count;
  const layer = quantumLayer();
  const apply = () => layer.components['coop-quantum-cells']?.setCells(message.kind === 'phase' ? (message.quantum || []) : []);
  if (layer.components['coop-quantum-cells']) apply();
  else layer.addEventListener('loaded', apply, { once: true });
}

// ---------- lobby do explorador e sala do operador ----------
// O lobby do explorador tem as mesas do Q-LINK e do Visor Zeta.
const DUO_PANEL_FOR = [
  [/^FASE 0/, 'mission'],
  [/^ENTIDADE/, 'partygoers'],
  // Tutorial do relógio e do visor, acima das mesas deles, e a placa da saída.
  [/^ESTAÇÃO 1/, 'qlink'],
  [/^ESTAÇÃO 2/, 'visor'],
  [/^SAÍDA/, 'exit'],
];
function tidyLobby() {
  const coop = window.quantumCoop;
  if (!coop?.active || coop.role !== 'explorer' || window.quantumPlayer?.floor !== 0) return;
  const arrival = coop.kind === 'arrival';
  if (!arrival && coop.floor?.slice) {
    tidySliceLobby();
    return;
  }
  document.querySelectorAll('[terminal-panel]').forEach((el) => {
    if (el.closest('#operator-lobby, #operator-corridor')) return;
    const title = el.getAttribute('terminal-panel')?.title || '';
    // Os arquivos que o notebook abria viram placas: a da missão no lugar da
    // placa de boas-vindas e a dos partygoers no lugar da placa da ENTIDADE.
    const key = el.dataset.duoSign || DUO_PANEL_FOR.find(([pattern]) => pattern.test(title))?.[1];
    if (key) {
      el.object3D.visible = !arrival;
      if (arrival || el.dataset.duoSign) return;
      el.dataset.duoSign = key;
      const sign = EXPLORER_GUIDE[key];
      el.setAttribute('terminal-panel', {
        title: sign.title,
        subtitle: sign.subtitle,
        body: sign.body.replace(/\n/g, '\\n'),
        image: sign.image || '',
        width: sign.width,
        height: sign.height,
        fontSize: sign.fontSize,
      });
      return;
    }
    const keep = !arrival && /ESTAÇÃO 1|ESTAÇÃO 2/.test(title);
    if (/FASE 0|ESTAÇÃO|PAREDE DE TREINO|ENTIDADE|SAÍDA/.test(title) && !keep) el.object3D.visible = false;
  });
  // Sem pop-ups no lobby dele: as instruções estão nas placas (o notebook só
  // fica na sala do operador, com o arquivo da chegada).
  if (!arrival) document.querySelectorAll('[lobby-computer]').forEach((el) => { el.object3D.visible = false; });
  // No duo não há salto de fase: a parede de treino dele sai do lobby.
  document.querySelectorAll('[training-wall]').forEach((el) => {
    // Na sala do operador (chegada) somem as duas, como no lobby dele.
    if (arrival || /salto de fase/i.test(el.getAttribute('training-wall')?.floorText || '')) el.parentNode?.removeChild(el);
  });
  // Sem mesas vazias: no lobby do explorador fica só a do visor; na sala do
  // operador, só a do QPS (como no lobby dele).
  // Na sala do operador fica a mesma mesa que no lobby dele (a do Q-LINK, com o QPS).
  // Vertical slice: o relógio e o visor já vêm com ele, então não sobra mesa.
  const slice = Boolean(coop.floor?.slice);
  keepStations(arrival || slice ? (arrival ? [STATION_Z.qlink] : []) : [STATION_Z.qlink, STATION_Z.visor]);
  const gone = arrival || slice ? '[data-item="qlink"], [data-item="qps"], [data-item="visor"]' : '[data-item="qps"]';
  document.querySelectorAll(gone).forEach((el) => el.remove());
}

// Vertical slice: a placa de comandos (PC e VR juntos), os arquivos dos
// partygoers e do repelente como placas fixas e a placa das TVs. Sem mesas,
// itens e paredes de treino, telão de slides nem o computador (sem pop-ups).
const SLICE_PANEL_FOR = [
  [/^FASE 0/, 'explorer'],
  [/^ESTAÇÃO 1/, 'repellent'],
  [/^ESTAÇÃO 2/, 'partygoers'],
  [/^ENTIDADE/, 'tv'],
  // Sem mesas no slice: o relógio e o visor ganham painéis nas paredes livres
  // (onde ficavam a placa da Água de Amêndoa e a da estação do QPS).
  [/^ÁGUA DE AMÊNDOA/, 'qlink'],
  [/^ESTAÇÃO 3/, 'visor'],
  [/^SAÍDA/, 'exit'],
];
function tidySliceLobby() {
  document.querySelectorAll('[terminal-panel]').forEach((el) => {
    if (el.closest('#operator-lobby, #operator-corridor')) return;
    const title = el.getAttribute('terminal-panel')?.title || '';
    const key = el.dataset.sliceSign || SLICE_PANEL_FOR.find(([pattern]) => pattern.test(title))?.[1];
    if (!key) {
      el.object3D.visible = false;
      return;
    }
    el.object3D.visible = true;
    if (el.dataset.sliceSign) return;
    el.dataset.sliceSign = key;
    const sign = SLICE_SIGNS[key] || EXPLORER_GUIDE_SLICE[key];
    el.setAttribute('terminal-panel', {
      title: sign.title,
      subtitle: sign.subtitle,
      body: sign.body.replace(/\n/g, '\\n'),
      image: sign.image || '',
      width: sign.width ?? 1.35,
      height: sign.height ?? 0.9,
      ...(sign.fontSize ? { fontSize: sign.fontSize } : {}),
    });
  });
  document.querySelectorAll('[lobby-computer]').forEach((el) => { el.object3D.visible = false; });
  document.querySelectorAll('[training-wall]').forEach((el) => el.parentNode?.removeChild(el));
  document.querySelectorAll('[quantum-slides]').forEach((el) => { el.object3D.visible = false; });
  addSliceTvs();
  keepStations([]);
  document.querySelectorAll('[data-item="qlink"], [data-item="qps"], [data-item="visor"], [data-item="almond-water"]').forEach((el) => el.remove());
}

// Duas TVs lado a lado na parede da direita: a de sempre fica com a Bactéria
// (fase 2) e uma nova, mais perto da entrada, com o umibozu (fase 1). A placa
// das criaturas ("Essas são as criaturas que você irá enfrentar") fica acima
// das duas. A nova vai junto com o lobby (mesmo pai), então some quando o mapa troca.
const SLICE_TV_GAP = 1.4;
function addSliceTvs() {
  const tv = document.querySelector('[entity-tv]:not([data-slice-tv])');
  if (!tv || !tv.parentNode || tv.dataset.sliceBase === 'true') return;
  const position = tv.getAttribute('position');
  if (!position) return;
  tv.dataset.sliceBase = 'true';
  tv.setAttribute('entity-tv', 'feed', 'bacteria');
  const pool = document.createElement('a-entity');
  pool.dataset.sliceTv = 'true';
  pool.setAttribute('position', { x: position.x, y: position.y, z: position.z - SLICE_TV_GAP });
  pool.setAttribute('rotation', tv.getAttribute('rotation'));
  pool.setAttribute('entity-tv', 'feed: pool');
  tv.parentNode.appendChild(pool);
  // Um painel acima de cada TV: o do umibozu (a placa "tv") sobre a TV nova e
  // o da Bactéria, criado aqui, sobre a de sempre. Os dois com o mesmo pai das
  // TVs (somem quando o mapa troca).
  const sign = document.querySelector('[data-slice-sign="tv"]');
  const signAt = sign?.getAttribute('position');
  if (!signAt) return;
  const y = Math.max(signAt.y, position.y + 0.95);
  sign.setAttribute('position', { x: signAt.x, y, z: position.z - SLICE_TV_GAP });
  const info = SLICE_SIGNS.bacteria;
  const bacteria = document.createElement('a-entity');
  bacteria.dataset.sliceSign = 'bacteria';
  bacteria.setAttribute('position', { x: signAt.x, y, z: position.z });
  bacteria.setAttribute('rotation', sign.getAttribute('rotation'));
  bacteria.setAttribute('terminal-panel', {
    title: info.title, subtitle: info.subtitle, body: info.body.replace(/\n/g, '\\n'),
    width: info.width, height: info.height, fontSize: info.fontSize,
  });
  sign.parentNode.appendChild(bacteria);
}

// Sala do operador: o explorador vê o mesmo lobby que ele (telão, totem,
// microfone, a porta de ferro e o corredor), sem usar o que é do operador.
let finaleWarm = false;
function updateOperatorRoom() {
  const coop = window.quantumCoop;
  // Só no navegador do explorador (no do operador essas peças são dele).
  if (!coop?.active || coop.role !== 'explorer') return;
  const inRoom = Boolean(coop.kind === 'arrival' && window.quantumPlayer?.floor === 0);
  // Na última fase, já baixa os partygoers do final (o modelo é grande): ao
  // chegar ao corredor do operador eles aparecem na hora.
  if (!finaleWarm && coop.kind === 'phase' && coop.phase >= (coop.floor?.phases ?? 5)) {
    finaleWarm = true;
    fetch('assets/models/partygoer.glb').catch(() => {});
  }
  ['operator-lobby', 'operator-corridor', 'repellent-spray'].forEach((id) => {
    const el = $(id);
    if (inRoom && !el) {
      const entity = document.createElement('a-entity');
      entity.id = id;
      entity.setAttribute(id, id === 'repellent-spray' ? '' : 'guest: true');
      scene().appendChild(entity);
    } else if (!inRoom && el) {
      el.parentNode.removeChild(el);
    }
  });
}

function updateOperatorAvatar(pose) {
  const coop = window.quantumCoop;
  if (!operatorAvatar) {
    operatorAvatar = createAvatar();
    scene().appendChild(operatorAvatar);
  }
  const show = coop?.kind === 'arrival' && window.quantumPlayer?.floor === 0;
  operatorAvatar.object3D.visible = Boolean(show && pose);
  if (show && pose) placeAvatar(operatorAvatar, window.quantumWorld, pose);
}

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

function setStatus(text) {
  $('coop-status').textContent = text;
}

function game() {
  return window.quantumGame;
}

function sendPosition() {
  const tracker = $('player')?.components['xr-hands'];
  const world = window.quantumWorld;
  if (!link?.connected || !tracker || !world) return;
  const head = tracker.head.world;
  const forward = tracker.head.forward;
  // Nas Poolrooms (vertical slice) a criatura que o operador vê é o umibozu.
  const pool = window.quantumPlayer?.mapTheme === 'poolrooms' && window.quantumPlayer?.floor > 0;
  const ghostEl = pool ? $('water-monster') : $('quantum-ghost');
  const ghost = ghostEl?.object3D.visible !== false && ghostEl
    ? {
      x: (ghostEl.object3D.position.x - world.origin) / world.cellSize,
      z: (ghostEl.object3D.position.z - world.origin) / world.cellSize,
    }
    : null;
  link.send({
    t: 'pos',
    x: (head.x - world.origin) / world.cellSize,
    z: (head.z - world.origin) / world.cellSize,
    dirX: forward.x,
    dirZ: forward.z,
    active: Boolean(window.quantumPlayer?.active) && window.quantumCoop?.phase != null,
    floor: window.quantumPlayer?.floor ?? 0,
    phase: window.quantumCoop?.phase,
    sanity,
    // Segundos até a sanidade zerar no ritmo de agora (phase-zero.js).
    left: window.quantumPlayer?.timeLeft ?? null,
    energy: Math.round(energy),
    vr: inVr(),
    ghost,
  });
}

// Porta do lobby trancada: o operador ainda está examinando a sala dele.
let lockedAt = 0;
function lobbyLocked() {
  const now = performance.now();
  if (now - lockedAt < 2000) return;
  lockedAt = now;
  const examined = window.quantumCoop?.examined || { done: 0, total: 6 };
  document.querySelector('a-scene')?.emit('interaction-hint', { text: TUTORIAL_TEXT.waitOperator(examined), urgent: true });
}

function handleMessage(message) {
  if (!message || typeof message !== 'object') return;
  switch (message.t) {
    case 'floor':
      window.quantumCoop.floor = message;
      showQuantum(message);
      if (game()?.started()) game().enterCoopFloor(message);
      if (!game()?.started()) {
        setStatus(`CONECTADO À SALA ${link.code}${link.relay ? " (PELO SERVIDOR)" : ""} — ANDAR ${String(message.floor).padStart(2, '0')} PRONTO. DESKTOP: CLIQUE EM ENTRAR (OU APERTE ENTER) E ANDE COM WASD E O MOUSE. VR: APONTE PARA ENTRAR NO MENU DO HEADSET`);
        $('coop-enter').hidden = false;
        $('coop-enter').focus();
      }
      $('start-game').textContent = 'ENTRAR COMO EXPLORADOR';
      break;
    case 'world':
      window.quantumCoop.floor = { ...window.quantumCoop.floor, ...message, t: 'floor' };
      game()?.applyCoopWorld(message);
      showQuantum(message);
      (message.fx || []).forEach((kind) => game()?.coopEffect(kind));
      break;
    case 'door':
      if (window.quantumCoop.floor) window.quantumCoop.floor = { ...window.quantumCoop.floor, door: message.index, doorBits: message.bits };
      game()?.coopDoorMeasured(message);
      break;
    case 'fx':
      if (message.kind === 'trapped') playSound('walls');
      game()?.coopEffect(message.kind);
      break;
    case 'op':
      updateOperatorAvatar(message);
      break;
    case 'slice-restart': {
      // Vertical slice: perdeu a sanidade e tudo recomeça da fase 1 (a lata e
      // as garrafas voltam para os lugares).
      if (window.quantumPlayer) window.quantumPlayer.repellent = false;
      window.quantumCoop.sprayed = false;
      document.querySelector('[quantum-map]')?.components['quantum-map']?.consumed?.clear();
      document.querySelector('a-scene')?.emit('interaction-hint', { text: 'SUA SANIDADE ACABOU — Tudo recomeça da fase 1.', urgent: true });
      break;
    }
    case 'ending':
      // O operador viu o encontro: créditos e fim de jogo (operator-corridor.js).
      document.querySelector('a-scene')?.emit('coop-ending');
      break;
    case 'slice-summary':
      // Vertical slice: o resumo da partida entra nos créditos (operator-corridor.js).
      window.coopSliceSummary = {
        moves: Number(message.moves) || 0,
        walls: Number(message.walls) || 0,
        scans: Number(message.scans) || 0,
        cages: Number(message.cages) || 0,
        time: typeof message.time === 'string' ? message.time.slice(0, 8) : '0:00',
      };
      break;
    case 'examined': {
      // Quanto da sala o operador já examinou: a porta do lobby só libera no fim.
      const before = window.quantumCoop.examined;
      const examined = { done: Number(message.done) || 0, total: Number(message.total) || 1, ok: Boolean(message.ok) };
      window.quantumCoop.examined = examined;
      const lobby = window.quantumCoop.kind === 'lobby' && window.quantumPlayer?.active;
      if (message.blocked) lobbyLocked();
      else if (lobby && examined.ok && before && !before.ok) {
        document.querySelector('a-scene')?.emit('interaction-hint', { text: TUTORIAL_TEXT.roomReady, urgent: true });
      }
      break;
    }
    case 'power': {
      // Porta/luz do corredor do operador: gastam a energia do seu visor.
      const before = window.quantumCoop.operatorPower;
      const power = { door: Boolean(message.door), light: Boolean(message.light) };
      window.quantumCoop.operatorPower = power;
      const started = (power.door || power.light) && !(before?.door || before?.light);
      if (started && window.quantumPlayer?.active) {
        document.querySelector('a-scene')?.emit('interaction-hint', { text: 'O OPERADOR ESTÁ USANDO ENERGIA — A porta e a luz dele puxam da mesma reserva do seu visor.' });
      }
      break;
    }
    default:
      break;
  }
}

async function connect() {
  if (window.quantumCoop?.role === 'operator') return;
  const code = normalizeRoomCode($('coop-code').value);
  if (code.length !== 4) {
    setStatus('O CÓDIGO TEM 4 LETRAS — está na tela do operador');
    return;
  }
  link?.close();
  window.coopSliceSummary = null;
  $('coop-connect').disabled = true;
  setStatus('CONECTANDO...');
  try {
    await loadPeerJs();
  } catch (error) {
    setStatus(`ERRO: ${error.message}`);
    $('coop-connect').disabled = false;
    return;
  }
  setStatus('PERMITA O MICROFONE (VOZ E CONEXÃO NA MESMA REDE)...');
  const [stream] = await Promise.all([requestMicrophone(), prepareIceServers()]);
  setStatus('CONECTANDO...');
  link = createCoopLink({ role: 'guest', code, stream });
  window.quantumCoop = {
    active: true,
    role: 'explorer',
    code,
    floor: null,
    muted: false,
    send: (message) => link.send(message),
    toggleMute,
    micInfo: () => link?.micInfo?.() || null,
  };
  $('continue-game').hidden = true;
  link.on('status', setStatus);
  link.on('open', () => {
    setStatus(`CONECTADO À SALA ${code}${link.relay ? ' (PELO SERVIDOR)' : ''} — ESPERANDO O ANDAR`);
    window.quantumCoop.relay = Boolean(link.relay);
    link.send({ t: 'hello', vr: inVr() });
    // A voz pede o microfone: o clique em CONECTAR já conta como gesto do usuário.
    link.startVoice();
    window.clearInterval(posTimer);
    posTimer = window.setInterval(sendPosition, POS_MS);
  });
  link.on('message', handleMessage);
  link.on('close', () => {
    setStatus('O OPERADOR DESCONECTOU');
    game()?.coopEffect?.('lost');
  });
  link.on('voice', ({ state, reason }) => {
    $('coop-voice').textContent = `VOZ: ${{ on: 'LIGADA', off: 'DESLIGADA', 'no-mic': 'SEM MICROFONE', blocked: 'BLOQUEADA' }[state] || state}${reason ? ` (${reason})` : ''}`;
  });
  link.on('error', (error) => {
    setStatus(`ERRO: ${error}`);
    $('coop-connect').disabled = false;
  });
}

// Mutar o microfone do explorador: tecla V no desktop, pinça no Q-LINK no VR.
function toggleMute() {
  const coop = window.quantumCoop;
  if (!coop?.active || !link) return;
  coop.muted = !coop.muted;
  link.setMuted(coop.muted);
  link.send({ t: 'mute', muted: coop.muted });
  const scene = document.querySelector('a-scene');
  scene?.emit('coop-mute-changed', { muted: coop.muted });
  if (window.quantumPlayer?.active) {
    scene?.emit('interaction-hint', {
      text: coop.muted ? 'MICROFONE MUDO — o operador não ouve você (V ou pinça no Q-LINK desmuta)' : 'MICROFONE ABERTO — o operador ouve você',
    });
  }
  const voice = $('coop-voice');
  if (voice) voice.textContent = coop.muted ? 'VOZ: MICROFONE MUDO' : 'VOZ: MICROFONE ABERTO';
}

// Entrar no jogo: some o botão extra e tira o foco de qualquer campo da tela
// inicial, senão as teclas (WASD, H, X...) iriam para o campo do código.
// Som ambiente das backrooms, só para o explorador, enquanto ele está jogando.
// (O clique em CONECTAR já liberou o áudio da página.)
let ambience = null;
function updateAmbience() {
  const coop = window.quantumCoop;
  // Nas Poolrooms o som é o da piscina (phase-zero.js syncPoolSound).
  const playing = Boolean(coop?.active && coop.role === 'explorer' && window.quantumPlayer?.active) &&
    !(window.quantumPlayer?.mapTheme === 'poolrooms' && window.quantumPlayer?.floor > 0) &&
    // Nos créditos do duo só a música do final toca (operator-corridor.js).
    !window.coopEndingMusic;
  if (playing && !ambience) {
    ambience = new SeamlessLoop('assets/audio/explorer-ambience.mp3', 0.45);
  }
  if (!ambience) return;
  if (playing && ambience.paused) ambience.play().catch(() => {});
  else if (!playing && !ambience.paused) ambience.pause();
}

function enterGame() {
  $('coop-enter').hidden = true;
  document.activeElement?.blur?.();
  $('start-game').click();
}

function bind() {
  scene()?.addEventListener('survival-updated', ({ detail }) => {
    if (!Number.isFinite(detail?.sanity)) return;
    sanity = detail.sanity;
    if (Number.isFinite(detail.energy)) energy = detail.energy;
    if (window.quantumCoop?.role === 'explorer') window.quantumCoop.energy = energy;
  });
  scene()?.addEventListener('maze-world-updated', () => window.setTimeout(() => { updateOperatorRoom(); tidyLobby(); }, 0));
  scene()?.addEventListener('coop-lobby-locked', lobbyLocked);
  window.setInterval(() => { updateOperatorRoom(); tidyLobby(); }, 1000);
  window.setInterval(updateAmbience, 500);
  $('coop-enter').addEventListener('click', enterGame);
  $('start-game').addEventListener('click', () => {
    $('coop-enter').hidden = true;
    document.activeElement?.blur?.();
  });
  // Teclas de jogo com o menu ainda aberto: avisa que falta entrar.
  document.addEventListener('keydown', (event) => {
    if (!window.quantumCoop?.active || window.quantumCoop.role !== 'explorer' || !window.quantumCoop.floor) return;
    if ($('start-screen').hidden || event.target instanceof HTMLInputElement) return;
    if (!['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyH', 'KeyX'].includes(event.code)) return;
    setStatus('VOCÊ AINDA ESTÁ NO MENU — clique em ENTRAR COMO EXPLORADOR (ou aperte Enter) para começar a andar');
    $('coop-enter').hidden = false;
    $('coop-enter').focus();
  });
  // Enter no campo do código conecta; depois que o andar chegou, Enter entra.
  document.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyV' || event.repeat || !window.quantumCoop?.active) return;
    if (event.target instanceof HTMLInputElement) return;
    // Explorador ou operador: cada um registra o próprio toggleMute.
    window.quantumCoop.toggleMute?.();
  });
  const panel = $('coop-panel');
  $('coop-open').addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) $('coop-code').focus();
  });
  $('coop-connect').addEventListener('click', connect);
  $('coop-code').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    if (window.quantumCoop?.active && window.quantumCoop.floor && link?.connected) enterGame();
    else connect();
  });
  const room = normalizeRoomCode(new URLSearchParams(location.search).get('sala'));
  if (room.length === 4) {
    panel.hidden = false;
    $('coop-code').value = room;
  }
}

bind();
