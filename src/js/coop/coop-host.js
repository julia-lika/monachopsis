// Host do modo duo (o OPERADOR): roda o mundo e a IA (coop-world.js), conversa
// com o explorador pela rede (coop-net.js), guarda o que as telas mostram
// (registro, avisos, recarga da varredura) e o REGISTRO DO ESTUDO (cada evento
// de cada fase, com a semente). Não desenha nada: o monitor do lobby
// (operator-lobby.js) lê o estado daqui.
import { COOP, SLICE, createCoopWorld } from './coop-world.js?v=rlslice1-lugar2';
import { unlockFreeRoam } from '../free-roam.js?v=20261207-livre2';
import { createAgent, seededRandom } from './coop-rl.js?v=ia3';
import { collapseOrigin, createCollapseSource, loadCollapseBank } from '../collapse-bank.js?v=1';
import { createCoopLink, prepareIceServers, randomRoomCode, requestMicrophone } from './coop-net.js?v=espectador3';

const TICK_MS = 200;
const OP_POS_MS = 200;
// v2: a IA ficou mais agressiva (jogadas e valores iniciais novos); a tabela antiga não vale mais.
const RL_STORAGE_KEY = 'quantum-backrooms-duo-rl-v2';
// O vertical slice aprende numa tabela à parte (as jogadas dele são outras e o
// tempo é roteirizado): continua de uma apresentação para a outra.
const SLICE_RL_STORAGE_KEY = 'quantum-backrooms-slice-rl-v1';

// Labirinto de cada fase: uma medição do banco gravado na IBM (quantum-bank.js),
// sorteada com a semente da partida. Sem banco, o plano B clássico (moeda).
export function bankBitsDrawer(bank, random, measure) {
  return (floor) => {
    if (bank && measure) return measure(bank, floor, random);
    return { bitstring: Array.from({ length: 12 }, () => (random() < 0.5 ? '0' : '1')).join(''), recorded: false };
  };
}
export const STUDY_STORAGE_KEY = 'quantum-backrooms-duo-estudo-v1';

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sem armazenamento: o registro continua em memória (window.coopOperator).
  }
}

async function fetchJson(url) {
  try {
    const response = await fetch(url, { cache: 'no-cache' });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export function phaseName(floor, phases = COOP.phases) {
  if (floor <= 0) return 'LOBBY DO EXPLORADOR';
  if (floor > phases) return 'SALA DO OPERADOR';
  return `FASE ${floor} DE ${phases}`;
}

// Vertical slice: o resumo que aparece nos créditos dos dois jogadores.
export function sliceSummary(phasesStats, seconds) {
  const total = phasesStats.reduce((sum, stats) => ({
    moves: sum.moves + (stats?.moves || 0),
    walls: sum.walls + (stats?.collapses?.wall || 0),
    scans: sum.scans + (stats?.scans || 0),
    cages: sum.cages + (stats?.cages || 0),
    learned: sum.learned + (stats?.learned || 0),
    quantum: sum.quantum + (stats?.quantum || 0),
  }), { moves: 0, walls: 0, scans: 0, cages: 0, learned: 0, quantum: 0 });
  const safe = Math.max(0, Math.round(seconds || 0));
  return { ...total, seconds: safe, time: `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}` };
}

// Nome de cada jogada da IA na tela do operador.
export const ACTION_NAMES = {
  wait: 'esperar',
  'cut-near': 'corte perto',
  'cut-mid': 'corte no meio',
  'cut-far': 'corte longe',
  'split-near': 'corte duplo perto',
  'split-far': 'corte duplo longe',
  cage: 'jaula',
};

// O qubit medido que decidiu o colapso, em texto curto.
function measuredText(event) {
  const q = event.quantum;
  if (!q) return event.roll == null ? '' : ' (sorteio clássico)';
  return ` (qubit ${q.circuit}, medida nº ${q.shot + 1}: |${q.bits}⟩)`;
}

export function describeEvent(event) {
  switch (event.type) {
    case 'warn': {
      const who = `IA (Q-learning) escolheu ${(ACTION_NAMES[event.action] || event.action || 'jogada').toUpperCase()}`;
      return event.kind === 'cage'
        ? `${who}: VAI CERCAR O EXPLORADOR EM ${Math.round(event.ms / 1000)} s (${event.label}, ${Math.round(event.p * 100)}%)`
        : `${who}: ${event.split ? 'parede em superposição entre' : 'parede em superposição em'} ${event.label} (${Math.round(event.p * 100)}%), colapsa em ${Math.round(event.ms / 1000)} s`;
    }
    case 'collapsed':
      return event.outcome === 'wall'
        ? `Colapsou em PAREDE (${event.label})${measuredText(event)}`
        : `Colapsou em PASSAGEM (${event.label})${measuredText(event)}: a IA errou`;
    case 'trapped':
      return `A IA CERCOU O EXPLORADOR EM ${event.label}: varredura ou espere a jaula sumir`;
    case 'dodged':
      return `A IA tentou fechar ${event.label}, mas o explorador já tinha passado`;
    case 'expired':
      return `A parede da IA em ${event.label} se desfez`;
    case 'cancelled':
      return `Varredura mediu antes da hora: ${event.label} virou passagem`;
    case 'released':
      return { scan: 'Jaula desfeita pela varredura', timeout: 'A jaula se desfez sozinha', escaped: 'O explorador saiu da jaula' }[event.reason];
    case 'scanned':
      return 'Varredura feita: a IA perdeu a vez';
    case 'visit':
      return 'Algo vem pelo corredor. FECHE A PORTA!';
    case 'tutorial':
      return event.kind === 'scan' ? 'CORRA ATÉ A VARREDURA (fundo da sala) antes de a parede fechar!' : null;
    default:
      return null;
  }
}

export async function createCoopHost({ code = randomRoomCode(), onChange = () => {}, slice = false } = {}) {
  const params = new URLSearchParams(location.search);
  // Semente reprodutível: ?semente=N (mesmos andares e mesmas escolhas aleatórias).
  // O vertical slice usa sempre a mesma semente (mesmos labirintos), salvo ?semente.
  const seed = Number(params.get('semente')) || (slice ? SLICE.seed : Math.floor(Math.random() * 1e9));
  const random = seededRandom(seed);
  // A IA chega com a tabela pré-treinada em partidas simuladas
  // (tools/train-rl.mjs) e continua aprendendo de partida em partida neste
  // navegador. ?rl=novo começa do zero (sem nem o pré-treino).
  const rlKey = slice ? SLICE_RL_STORAGE_KEY : RL_STORAGE_KEY;
  const fresh = params.get('rl') === 'novo';
  const savedTable = fresh ? null : readJson(rlKey);
  const pretrained = fresh || savedTable ? null : await fetchJson('data/rl-pretrained.json');
  const preMode = pretrained?.[slice ? 'slice' : 'duo'];
  const agent = createAgent({ random, table: savedTable || preMode?.table || {} });
  const savedCount = fresh ? null : readJson(`${rlKey}-n`);
  // Painel da IA no telão do operador (operator-lobby.js).
  const rl = {
    origin: savedTable ? 'aprendida aqui' : (preMode ? 'pré-treinada' : 'do zero'),
    updates: Number.isFinite(savedCount) ? savedCount : (preMode?.updates || 0),
    session: 0,
    last: null,
    lastReward: null,
  };
  // Colapsos: banco de medições quânticas do colapso (collapse-bank.js).
  const collapseBank = await loadCollapseBank().catch((error) => {
    console.warn('[quantum-backrooms] banco do colapso indisponível, sorteio clássico', error);
    return null;
  });
  const collapse = createCollapseSource({ bank: collapseBank, random: seededRandom(seed ^ 0x2545f491) });
  // Os labirintos vêm de medições quânticas reais (banco gravado na IBM), com um
  // sorteio próprio da semente: mesma semente, mesmos labirintos.
  const bank = await (window.quantumBank?.ready || Promise.resolve(null)).catch(() => null);
  const measure = window.quantumBank?.measureFromBank;
  const drawMeasurement = bankBitsDrawer(bank, seededRandom(seed ^ 0x5bd1e995), measure);
  // Cada fase guarda no registro do estudo de onde veio a medição.
  const drawBits = (floor) => {
    const result = drawMeasurement(floor);
    record('quantum-floor', { floor, bits: result.bitstring, recorded: result.recorded, backend: result.backend ?? null, job: result.job_id ?? null });
    return result.bitstring;
  };
  const sessionStart = performance.now();
  const world = createCoopWorld({ drawBits, random, agent, now: sessionStart, slice, collapse });
  const nameOf = (floor) => phaseName(floor, world.state.phases);
  window.coopSliceSummary = null;

  const host = {
    examined: { done: 0, total: 1, ok: new URLSearchParams(location.search).get('tutorial') === 'pular', missing: [] },
    world,
    link: null,
    code,
    seed,
    slice,
    rl,
    collapseOrigin: collapseOrigin(collapseBank),
    // Slice: estatísticas de cada fase já jogada (para o resumo dos créditos).
    sliceStats: [],
    sliceStartAt: null,
    sliceVisitAt: null,
    status: 'ABRINDO A SALA...',
    voice: 'DESLIGADA',
    explorerActive: false,
    explorerMuted: false,
    explorerVr: null,
    explorerPos: null,
    operatorVr: false,
    muted: false,
    logLines: [],
    lastPosAt: 0,
    lastSentVersion: -1,
    mic: null,
    study: {
      seed,
      startedAt: new Date().toISOString(),
      rlFromPrevious: Boolean(savedTable),
      mode: slice ? 'vertical-slice' : 'duo',
      events: [],
    },
  };

  // ---------- registro do estudo ----------
  let lastSanityLog = 0;
  function record(type, data = {}) {
    const entry = {
      t: Math.round(performance.now() - sessionStart),
      phase: world.state.floor,
      type,
      ...data,
    };
    host.study.events.push(entry);
    if (host.study.events.length % 5 === 0 || type !== 'sanity') writeJson(STUDY_STORAGE_KEY, host.study);
    return entry;
  }

  host.exportStudy = () => ({ ...host.study, rlTable: agent.table(), exportedAt: new Date().toISOString() });

  // `type`: o evento da IA que gerou a linha (o operador decide se vira legenda).
  function log(text, type = null) {
    host.logLines.unshift({ time: new Date().toLocaleTimeString('pt-BR'), text });
    host.logLines.length = Math.min(host.logLines.length, 40);
    onChange('log', text, type);
  }

  function send(message) {
    host.link?.send(message);
  }
  host.send = send;

  function sendFloor(reason) {
    host.limbo = null;
    // Andar novo: o explorador manda as garrafas e o repelente de novo.
    host.items = [];
    host.lastSentVersion = world.state.version;
    send({ t: 'floor', reason, ...world.snapshot() });
  }

  function sendWorld(fx = []) {
    if (world.state.version === host.lastSentVersion && fx.length === 0) return;
    host.lastSentVersion = world.state.version;
    send({ t: 'world', fx, ...world.snapshot() });
  }

  // Quanto da sala o operador já examinou e o que falta (ids de coop-tutorial.js).
  function sendExamined(extra = {}) {
    send({ t: 'examined', ...host.examined, ...extra });
  }

  function endPhase(reason) {
    const state = world.state;
    record('phase-end', {
      reason,
      seconds: Math.round(world.phaseSeconds(performance.now())),
      stats: JSON.parse(JSON.stringify(state.stats)),
    });
    if (slice && state.stats) host.sliceStats.push(JSON.parse(JSON.stringify(state.stats)));
  }

  function handleEvents(events) {
    const fx = [];
    events.forEach((event) => {
      const text = describeEvent(event);
      if (text) log(text, event.type);
      const { type, ...data } = event;
      record(type === 'decision' || type === 'learned' ? `ia-${type}` : type, data);
      if (type === 'warn') onChange('warn', event);
      // Slice: o cerco vem junto com um partygoer no corredor do operador.
      // Slice: o único roteiro, o partygoer vem pelo corredor do operador (Backrooms).
      if (slice && type === 'visit' && host.sliceVisitAt == null) host.sliceVisitAt = performance.now();
      if (type === 'tutorial') onChange('tutorial', event);
      if (type === 'counter') log('A IA percebeu a varredura e vai atacar enquanto ela recarrega');
      if (type === 'trapped') fx.push('trapped');
      if (type === 'blocked') fx.push('blocked');
      if (type === 'collapsed') fx.push(event.outcome === 'wall' ? 'collapse-wall' : 'collapse-passage');
      if (type === 'released') fx.push(event.reason === 'scan' ? 'released' : 'escaped');
    });
    events.forEach((event) => {
      if (event.type === 'decision' && event.allowed) {
        rl.last = { action: event.action, allowed: event.allowed, values: event.values || [], at: performance.now() };
      }
      if (event.type === 'learned') {
        rl.updates += 1;
        rl.session += 1;
        rl.lastReward = event.reward;
      }
    });
    if (events.some((event) => event.type === 'learned')) {
      writeJson(rlKey, agent.table());
      writeJson(`${rlKey}-n`, rl.updates);
    }
    sendWorld(fx);
  }

  // Limbo do anjo: o explorador zerou a sanidade e precisa levar o anjo até a
  // flor. O telão do operador troca o mapa pelo labirinto da janela.
  const validPoint = (point) => point && Number.isFinite(point.u) && Number.isFinite(point.v);
  function handleLimbo(message, now) {
    if (message.s === 'enter') {
      const n = Math.max(2, Math.min(12, Math.round(message.n) || 0));
      const walls = Array.isArray(message.walls)
        ? message.walls.filter((wall) => Array.isArray(wall) && wall.length === 4 && wall.every(Number.isFinite)).slice(0, 200)
        : [];
      if (!walls.length || !validPoint(message.goal) || !validPoint(message.angel)) return;
      host.limbo = { n, walls, goal: message.goal, angel: message.angel, held: false, state: 'playing', since: now, left: 60 };
      record('limbo-enter', {});
      log('O explorador zerou a sanidade e caiu no LIMBO: ele tem 1 minuto para levar o anjo até a flor');
      return;
    }
    if (!host.limbo) return;
    if (validPoint(message.angel)) host.limbo.angel = message.angel;
    if (message.s === 'angel') host.limbo.held = Boolean(message.held);
    if (Number.isFinite(message.left)) host.limbo.left = Math.max(0, Math.round(message.left));
    // Relógio do explorador (na primeira vez ele só corre depois de pegar o anjo).
    if (Number.isFinite(message.elapsed)) host.limbo.clock = { elapsed: Math.max(0, message.elapsed), at: now };
    if (message.s === 'fail') {
      host.limbo.state = 'fail';
      record('limbo-fail', {});
      log(message.timeout ? 'O tempo acabou: Waldosia alcançou o explorador e Opia entrou na sala' : 'Waldosia encostou na parede: fim de jogo, e Opia entrou na sala');
      host.limbo.timeout = Boolean(message.timeout);
    }
    if (message.s === 'win') {
      host.limbo.state = 'win';
      record('limbo-win', {});
      log('O anjo chegou na flor: a janela abriu');
    }
    if (message.s === 'exit') {
      host.limbo = null;
      log('O explorador voltou do limbo para onde estava');
    }
  }

  function handleMessage(message) {
    if (!message || typeof message !== 'object') return;
    const now = performance.now();
    switch (message.t) {
      case 'hello':
        host.explorerVr = Boolean(message.vr);
        record('explorer-hello', { vr: host.explorerVr });
        sendFloor('start');
        sendExamined();
        break;
      case 'pos': {
        if (![message.x, message.z, message.dirX, message.dirZ].every(Number.isFinite)) return;
        const wasActive = host.explorerActive;
        const phase = Number.isFinite(message.phase) ? message.phase : message.floor;
        host.explorerActive = Boolean(message.active) && phase === world.state.floor;
        host.lastPosAt = now;
        host.explorerPos = { x: message.x, z: message.z, dirX: message.dirX, dirZ: message.dirZ, phase };
        if (Number.isFinite(message.energy)) host.explorerEnergy = message.energy;
        if (Number.isFinite(message.sanity)) host.explorerSanity = message.sanity;
        host.explorerTimeLeft = Number.isFinite(message.left) ? Math.max(0, Math.round(message.left)) : null;
        if (typeof message.vr === 'boolean' && message.vr !== host.explorerVr) {
          host.explorerVr = message.vr;
          record('explorer-device', { vr: message.vr });
        }
        const ghost = message.ghost && Number.isFinite(message.ghost.x) ? message.ghost : null;
        if (host.explorerActive) {
          world.setExplorer({ x: message.x, z: message.z, dirX: message.dirX, dirZ: message.dirZ }, ghost, { sanity: message.sanity });
        }
        if (Number.isFinite(message.sanity) && now - lastSanityLog > 5000 && host.explorerActive) {
          lastSanityLog = now;
          record('sanity', { value: Math.round(message.sanity), caged: Boolean(world.state.cage) });
        }
        if (host.explorerActive && !wasActive) {
          if (slice && host.sliceStartAt == null) host.sliceStartAt = now;
          world.startClock(now);
          record('phase-enter', { kind: world.state.kind, bits: world.state.bitstring });
          log(`O explorador entrou: ${nameOf(world.state.floor)}`);
          if (world.state.kind === 'arrival') {
            record('arrival', {});
            onChange('arrival');
          }
        }
        break;
      }
      case 'stairs': {
        // Lobby: o explorador só sai depois que o operador examinar a sala dele.
        if (world.state.kind === 'lobby' && !host.examined.ok) {
          sendExamined({ blocked: true });
          break;
        }
        const from = world.state.floor;
        if (world.state.kind === 'phase') endPhase('door');
        if (world.nextFloor(now)) {
          host.explorerActive = false;
          record('phase-change', { from, to: world.state.floor });
          log(`O explorador passou pela porta: ${nameOf(world.state.floor)}`);
          sendFloor('stairs');
        }
        break;
      }
      case 'tape-ready':
        // O explorador apertou PRONTO na fita de treinamento (training-tape.js).
        host.partnerTapeReady = true;
        if (message.skipped) host.partnerTapeSkipped = true;
        if (message.started) host.partnerTapeStarted = true;
        break;
      case 'mute':
        host.explorerMuted = Boolean(message.muted);
        record('mute', { who: 'explorer', muted: host.explorerMuted });
        log(host.explorerMuted ? 'O explorador mutou o microfone' : 'O explorador abriu o microfone');
        break;
      case 'spray':
        if (!host.sprayed && world.state.kind === 'arrival') {
          host.sprayed = true;
          if (slice) {
            host.summary = { ...sliceSummary(host.sliceStats, (now - (host.sliceStartAt ?? now)) / 1000), origin: host.collapseOrigin, aiUpdates: rl.updates };
            window.coopSliceSummary = host.summary;
            record('slice-summary', host.summary);
            send({ t: 'slice-summary', ...host.summary });
          }
          // Venceram o duo: o operador também ganha a exploração livre do labirinto.
          unlockFreeRoam('coop');
          record('spray', {});
          log('O explorador borrifou o repelente: os partygoers fugiram!');
        }
        break;
      case 'ending':
        // O explorador viu o encontro: créditos e fim de jogo (operator-corridor.js).
        document.querySelector('a-scene')?.emit('coop-ending');
        break;
      case 'items':
        host.items = Array.isArray(message.items)
          ? message.items.filter((item) => Number.isFinite(item?.x) && Number.isFinite(item?.z)).slice(0, 12)
          : [];
        break;
      case 'repellent':
        if (!host.repellent) {
          host.repellent = true;
          world.flag('repellent');
          record('repellent', {});
          log('O explorador achou o REPELENTE DE SORRISOS');
        }
        break;
      case 'visor':
        record('visor', { on: Boolean(message.on), energy: message.energy });
        break;
      case 'limbo':
        handleLimbo(message, now);
        break;
      case 'sanity-lost':
        host.limbo = null;
        endPhase('sanity');
        world.restart(now);
        // Slice: a fase recomeça, mas a lata continua com ele (a jaula não espera de novo).
        if (host.repellent) world.flag('repellent');
        host.explorerActive = false;
        record('sanity-lost', {});
        log(`O explorador perdeu a sanidade: volta ao começo da ${nameOf(world.state.floor)}`);
        sendFloor('sanity');
        break;
      default:
        break;
    }
  }

  function openRoom(roomCode) {
    host.code = roomCode;
    host.link = createCoopLink({ role: 'host', code: roomCode, stream: host.mic });
    const link = host.link;
    if (host.muted) link.setMuted?.(true);
    link.on('status', (text) => { host.status = text; });
    link.on('open', () => {
      host.relay = Boolean(link.relay);
      host.status = link.relay ? 'EXPLORADOR CONECTADO (PELO SERVIDOR: A REDE BLOQUEOU A CONEXÃO DIRETA)' : 'EXPLORADOR CONECTADO';
      log(link.relay ? 'Explorador conectado pelo servidor' : 'Explorador conectado');
      record('connected', { relay: Boolean(link.relay) });
      sendFloor('start');
    });
    link.on('close', () => {
      host.status = 'EXPLORADOR DESCONECTOU — ESPERANDO VOLTAR';
      host.explorerActive = false;
      record('disconnected', {});
      log('Explorador desconectou');
    });
    link.on('message', handleMessage);
    link.on('voice', ({ state }) => {
      host.voice = { on: 'LIGADA', off: 'DESLIGADA', 'no-mic': 'SEM MICROFONE', blocked: 'BLOQUEADA' }[state] || state;
    });
    link.on('error', (error) => {
      if (error === 'código de sala em uso') {
        link.close();
        openRoom(randomRoomCode());
        onChange('code', host.code);
        return;
      }
      const text = error === 'webrtc' ? 'a conexão com o explorador não fechou (rede bloqueando)' : error;
      host.status = `TENTATIVA FALHOU: ${text} — A SALA CONTINUA ABERTA`;
      log(`Erro de conexão: ${text}`);
    });
  }

  host.connected = () => Boolean(host.link?.connected);
  host.playing = () => host.connected() && host.explorerActive && performance.now() - host.lastPosAt < 3000;
  host.scanCooldown = () => world.scanCooldown(performance.now());

  // VARREDURA: mede antes da hora (as superposições viram passagem) e desfaz a jaula.
  host.scan = () => {
    if (!host.playing() || world.state.kind !== 'phase') return { ok: false, reason: 'sem explorador no andar' };
    const result = world.scan(performance.now());
    if (!result.ok) return { ok: false, reason: 'recarregando' };
    send({ t: 'fx', kind: 'measure' });
    handleEvents(result.events);
    return { ok: true };
  };

  // Partygoer entrou pela porta aberta do corredor (operator-corridor.js):
  // game over para os dois — jumpscare no explorador e a fase recomeça.
  host.partygoerAttack = () => {
    const now = performance.now();
    if (host.over || world.state.kind !== 'phase') return false;
    if (now - (host.partyAttackAt ?? -1e9) < 6000) return false;
    host.partyAttackAt = now;
    host.limbo = null;
    endPhase('partygoer');
    world.restart(now);
    if (host.repellent) world.flag('repellent');
    host.explorerActive = false;
    record('partygoer-attack', {});
    log(`GAME OVER — os partygoers entraram pela porta aberta: o explorador volta ao começo da ${nameOf(world.state.floor)}`);
    send({ t: 'partygoer-attack' });
    // Espera o jumpscare do explorador acabar antes de mandar o andar de novo.
    window.setTimeout(() => sendFloor('partygoer'), 2200);
    return true;
  };

  // Opia entrou na sala e pegou o operador (operator-corridor.js): o explorador
  // é avisado de que o parceiro foi pego (a fase recomeça pelo sanity-lost dele).
  host.operatorCaught = (by) => {
    if (host.over) return;
    record('operator-caught', { by });
    log(by === 'opia' ? 'O OPERADOR FOI PEGO — Opia entrou na sala' : 'O OPERADOR FOI PEGO');
    send({ t: 'operator-caught', by });
  };

  // Fim de jogo de vez: os dois se encontraram e os créditos acabaram.
  host.gameOver = () => {
    if (host.over) return;
    host.over = true;
    record('game-over', {});
    writeJson(STUDY_STORAGE_KEY, host.study);
    log('FIM DE JOGO — os dois se encontraram');
  };

  host.toggleMute = () => {
    host.muted = !host.muted;
    host.link?.setMuted(host.muted);
    record('mute', { who: 'operator', muted: host.muted });
    return host.muted;
  };

  // Porta/luz do corredor do operador: gastam a energia do visor do explorador.
  host.setPower = (power) => {
    const next = { door: Boolean(power.door), light: Boolean(power.light) };
    if (host.power && host.power.door === next.door && host.power.light === next.light) return;
    host.power = next;
    record('corridor-power', next);
    send({ t: 'power', ...next });
  };

  // Posição do operador no lobby: o explorador o vê ao chegar na sala dele.
  host.setOperatorPose = (pose) => {
    host.operatorPose = pose;
  };
  // Tutorial do operador (coop-tutorial.js): quantas peças da sala ele já
  // examinou. Libera a saída do lobby do explorador quando chega ao total.
  // ?tutorial=pular libera direto (testes).
  // `missing`: as peças que ele ainda não olhou (o explorador vê a lista).
  host.setExamined = (done, total, missing = []) => {
    // Liberada, a porta não tranca de novo.
    const ok = host.examined.ok || done >= total || params.get('tutorial') === 'pular';
    const list = ok ? [] : missing.slice();
    const same = host.examined.done === done && host.examined.total === total && host.examined.ok === ok
      && (host.examined.missing || []).join() === list.join();
    if (same) return;
    const unlocked = ok && !host.examined.ok;
    host.examined = { done, total, ok, missing: list };
    if (unlocked) {
      record('room-examined', { done, total });
      log('Sala examinada: o explorador pode sair do lobby');
    }
    sendExamined();
  };
  host.setOperatorVr = (vr) => {
    if (vr === host.operatorVr) return;
    host.operatorVr = vr;
    record('operator-device', { vr });
  };

  [host.mic] = await Promise.all([requestMicrophone(), prepareIceServers()]);
  if (host.mic) host.voice = 'MICROFONE PRONTO';
  record('session-start', { seed, code, rlFromPrevious: host.study.rlFromPrevious });
  openRoom(code);
  log(slice
    ? `VERTICAL SLICE aberto (semente ${seed}): ${SLICE.phases} fases com a IA de Q-learning, e o final`
    : `Sala aberta (semente ${seed}). O explorador começa no lobby dele; a IA joga nas ${COOP.phases} fases`);
  log(bank && measure
    ? `Labirintos medidos no computador quântico (${String(bank.backend || 'IBM').toUpperCase()})`
    : 'Banco quântico indisponível: labirintos sorteados no plano B clássico');
  log(`Colapso das paredes: ${host.collapseOrigin}. IA de Q-learning ${rl.origin} (${rl.updates} atualizações)`);
  record('rl-start', { origin: rl.origin, updates: rl.updates, collapse: host.collapseOrigin, collapseJob: collapseBank?.jobId ?? null });
  window.setInterval(() => {
    if (host.playing()) handleEvents(world.update(performance.now()));
  }, TICK_MS);
  window.setInterval(() => {
    if (host.connected() && host.operatorPose) send({ t: 'op', ...host.operatorPose });
  }, OP_POS_MS);
  // Repete o estado da porta/luz de vez em quando (se o explorador reconectar).
  window.setInterval(() => {
    if (host.connected() && host.power) send({ t: 'power', ...host.power });
  }, 2000);
  return host;
}
