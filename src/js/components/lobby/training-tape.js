// Treinamento imersivo do duo. Quando o jogador chega ao lobby, a sala fica
// toda preta e a fita de treinamento do papel dele (operador ou explorador)
// toca em tela cheia no desktop e numa tela grande no mundo, à frente, no VR.
//
// A fita é interativa: cada passo com um comando (andar no lugar, olhar ao
// redor, ir até a mesa, apertar um botão do painel...) para no fim do trecho,
// o vídeo sai da frente, aparece "SUA VEZ" e o recurso do comando ganha
// contorno e seta; quando o jogador cumpre, mostra ✓, toca o som de passo
// cumprido e o vídeo volta. Os passos de "ir até a peça" usam as mesmas peças
// examinadas do coop-tutorial.js (a trava das peças que libera o explorador).
//
// No escuro, os objetos aparecem um de cada vez, com uma luz em cima, quando a
// fita chega no trecho deles: no operador a mesa e o telão (com o QPS), a TV do
// corredor, o painel da porta, a varredura e o microfone; no explorador as TVs
// das criaturas (umibozu e Skin Stealer). O repelente de festas aparece flutuando
// no escuro no trecho dele. Quando a fita acaba, a sala inteira se revela como
// ela é. O som atari de "próximo passo" já está na fita, no começo de cada
// trecho; enquanto a fita espera, toca baixinho a trilha documentary.
// Faixa da fita (SUA VEZ, AGUARDANDO, avisos) e botões: mesma fonte e cores
// dos outros aparelhos (js/vhs-ui.js). A VT323 é mais baixa que a monospace
// antiga, então os tamanhos crescem 30%.
const tapeFont = (px) => `${Math.round(px * 1.3)}px VT323, "Courier New", monospace`;
const TAPE_GREEN = '#8dff9a';
const TAPE_GREEN_DIM = 'rgba(141, 255, 154, 0.45)';
const TAPE_INK = '#e9f0dc';
const TAPE_DIM = 'rgba(233, 240, 220, 0.56)';
const TRAINING_TAPES = {
  operator: 'assets/video/tutorial-operador.mp4?v=qps1',
  explorer: 'assets/video/tutorial-explorador.mp4?v=skin3',
  solo: 'assets/video/tutorial-solo.mp4?v=skin3',
};
// Versões em inglês (mesmos tempos dos trechos): tocam com o jogo em EN.
const TRAINING_TAPES_EN = {
  operator: 'assets/video/tutorial-operador-en.mp4?v=en1',
  explorer: 'assets/video/tutorial-explorador-en.mp4?v=en1',
  solo: 'assets/video/tutorial-solo-en.mp4?v=en1',
};
function tapeSource(role) {
  const tapes = window.i18n?.lang === 'en' ? TRAINING_TAPES_EN : TRAINING_TAPES;
  return tapes[role] || tapes.explorer;
}
// Como ligar o Visor Zeta: pinça na testa no VR (hand-gestures.js), Z no desktop.
// Como fazer cada coisa no VR e no PC (a faixa mostra os dois). Texto curto,
// do jeito que se fala.
const WALK_CMD = { vr: 'Ande no lugar', pc: 'WASD' };
const LOOK_CMD = { vr: 'Vire a cabeça', pc: 'Mexa o mouse' };
const VISOR_CMD = { vr: 'Pinça na testa', pc: 'Tecla Z' };
// Trechos da fita (segundos; gerados junto com os vídeos). `wait`: o que fazer;
// `cmd`: como fazer no VR e no PC. `check`: o que o jogador precisa cumprir;
// `reveal`: o que acende no escuro nesse trecho; `done`: nota depois do ✓.
const TAPE_CHAPTERS = {
  operator: [
    { start: 4.5, end: 12.24, check: 'walk', wait: 'Ande um pouco', cmd: WALK_CMD },
    { start: 12.24, end: 18.98, check: 'look', wait: 'Olhe em volta', cmd: LOOK_CMD },
    { start: 18.98, end: 25.73 },
    { start: 25.73, end: 33.92, reveal: 'repellent' },
    { start: 33.92, end: 40.21, check: 'desk', wait: 'Vá até a sua mesa e olhe o telão', reveal: 'desk' },
    { start: 40.21, end: 48.2, check: 'tv', wait: 'Olhe a TV do corredor', reveal: 'tv' },
    { start: 48.2, end: 55.28, check: 'panel', wait: 'Vá até o painel ao lado da porta', reveal: 'panel' },
    { start: 55.28, end: 63.06, check: 'press', wait: 'Aperte um botão do painel', cmd: { vr: 'Toque no botão', pc: 'E ou clique no botão' } },
    { start: 63.06, end: 71.09 },
    { start: 71.09, end: 77.5 },
    { start: 77.5, end: 86.45, check: 'scan', wait: 'Vá até o botão da varredura', reveal: 'scan' },
    { start: 86.45, end: 94.15, check: 'mic', wait: 'Vá até o microfone', reveal: 'mic' },
    { start: 94.15, end: 99.6 },
  ],
  explorer: [
    { start: 4.5, end: 12.24, check: 'walk', wait: 'Ande um pouco', cmd: WALK_CMD },
    { start: 12.24, end: 18.98, check: 'look', wait: 'Olhe em volta', cmd: LOOK_CMD },
    { start: 18.98, end: 25.14 },
    { start: 25.14, end: 32.17 },
    { start: 32.17, end: 39.83, check: 'qlink', wait: 'Pegue o relógio na mesa e dê uma olhada nele', cmd: { vr: 'Pinça pega, pulso no rosto', pc: 'E pega, H mostra' }, reveal: 'qlink' },
    { start: 39.83, end: 48.66, check: 'qmic', wait: 'Desligue e ligue de novo o microfone', cmd: { vr: 'Botão MIC do relógio', pc: 'Tecla V' } },
    { start: 48.66, end: 56.15, check: 'visor', wait: 'Ligue o Visor Zeta', cmd: VISOR_CMD, reveal: 'visor-item' },
    { start: 56.15, end: 66.52, check: 'purple', wait: 'Passe pela parede roxa quando ela abrir', cmd: { vr: 'Ande até ela', pc: 'Ande até ela' }, reveal: ['purple', 'water'] },
    { start: 66.52, end: 73.88, check: 'water', wait: 'Vá até a Água de Amêndoa que está piscando', cmd: { vr: 'Ande até ela (pinça pega, boca bebe)', pc: 'Ande até ela (E pega e bebe)' }, reveal: 'water',
      done: 'Agora atravesse a parede roxa de volta para o salão.' },
    { start: 73.88, end: 83.29, check: 'purple-back', wait: 'Atravesse a parede roxa de volta para o salão', cmd: { vr: 'Visor ligado, ande até ela', pc: 'Z liga o visor, ande até ela' }, reveal: 'tv-pool' },
    { start: 83.29, end: 90.2, reveal: 'tv-skin-stealer' },
    { start: 90.2, end: 96.28, reveal: 'repellent' },
    { start: 96.28, end: 104.1, reveal: 'repellent' },
    { start: 104.1, end: 109.55 },
  ],
  // Single player: cada instrumento está na mesa da sua estação; o jogador vai
  // até lá, pega e habilita (o lobby inteiro aparece no fim).
  solo: [
    { start: 4.5, end: 12.24, check: 'walk', wait: 'Ande um pouco pela sala', cmd: WALK_CMD },
    { start: 12.24, end: 18.98, check: 'look', wait: 'Olhe em volta', cmd: LOOK_CMD },
    { start: 18.98, end: 26.06, check: 'read', wait: 'Leia a missão no computador do balcão', cmd: { vr: 'Encoste a mão no computador', pc: 'E ou clique no computador' }, reveal: 'computer' },
    { start: 26.06, end: 34.3, check: 'qlink', wait: 'Pegue o relógio na estação 1 e dê uma olhada nele', cmd: { vr: 'Pinça pega, pulso no rosto', pc: 'E pega, H mostra' }, reveal: 'qlink' },
    { start: 34.3, end: 42.08, check: 'visor', wait: 'Pegue os óculos na estação 2 e ligue o visor', cmd: VISOR_CMD, reveal: 'visor-item' },
    { start: 42.08, end: 51.41, check: 'cross-purple', wait: 'Com o visor ligado, passe pela parede roxa quando ela abrir', cmd: { vr: 'Pinça na testa liga o visor', pc: 'Z liga o visor' }, reveal: 'purple',
      done: 'Desliguei o visor e enchi a energia para o próximo salto.' },
    { start: 51.41, end: 59.44, check: 'cross-cyan', wait: 'Atravesse a parede ciano', cmd: { vr: 'Palmas na parede', pc: 'Encoste e aperte X' }, reveal: 'cyan' },
    { start: 59.44, end: 66.81, reveal: 'water' },
    { start: 66.81, end: 74.8, reveal: 'tv' },
    { start: 74.8, end: 81.83, check: 'qps', wait: 'Pegue o QPS na estação 3 e abra o mapa', cmd: { vr: 'Pinça pega, olhe o pulso direito', pc: 'E pega, M abre o mapa' }, reveal: 'qps-item' },
    { start: 81.83, end: 90.41, reveal: 'exit' },
    { start: 90.41, end: 95.86 },
  ],
};
const TAPE_TICK_MS = 100;
// VR: segurar a pinça nas duas mãos por este tempo pula o tutorial.
const SKIP_HOLD_MS = 2000;
// A fita para um pouco antes do corte para estática (o texto já está todo na tela).
const PAUSE_EARLY_S = 0.15;
// Andar no lugar: metros percorridos (o andar no lugar do VR também move o jogador).
const WALK_METERS = 1.5;
// Olhar ao redor: quanto a cabeça precisa girar no total (rad, ~85°).
const LOOK_SPAN = 1.5;
const CHECK_SHOW_MS = 1600;
// Quanto tempo um aviso do jogo fica na faixa de cima antes de ela voltar ao passo.
const NOTICE_MS = 4000;
// Tempo mínimo de um aviso antes de o próximo tomar o lugar dele.
const NOTICE_MIN_MS = 2500;
// Faixa "SUA VEZ" (o mesmo canvas no desktop, em cima da tela, e no VR).
const OVERLAY = { width: 640, height: 200 };
// VR: a fita fica no mundo, a uma distância confortável, ocupando a maior
// parte da visão; a faixa fica mais perto e acima da linha dos olhos (a
// legenda das dicas fica embaixo).
const VR_TAPE = { distance: 2.6, width: 4.0, drop: 0.1 };
const VR_BANNER = { distance: 1.6, width: 0.95, drop: -0.28 };
// Camada em que o que ainda não foi revelado fica (a câmera não desenha).
const HIDDEN_LAYER = 7;

// Sons do tutorial: passo novo (atari) e passo cumprido (collect points).
// Um mesmo som não toca duas vezes em menos de 0,7 s (fita e legenda juntas).
const TUTORIAL_SFX = {
  step: 'assets/audio/tutorial-step.mp3',
  done: 'assets/audio/tutorial-done.mp3',
};
const sfxLast = {};
window.tutorialSfx = function tutorialSfx(name, volume = 0.8) {
  const src = TUTORIAL_SFX[name];
  const now = performance.now();
  if (!src || now - (sfxLast[name] || -1e9) < 700) return;
  sfxLast[name] = now;
  const audio = new Audio(src);
  audio.volume = volume;
  audio.play().catch(() => {});
};

const tapeHead = new THREE.Vector3();
const tapeForward = new THREE.Vector3();
const tapeTarget = new THREE.Vector3();
const tapeVR = new THREE.Vector3();

// Mesma pose de cabeça do coop-tutorial.js (VR pelo xr-hands, desktop pela câmera).
function tapeHeadPose() {
  const tracked = document.querySelector('[xr-hands]')?.components['xr-hands']?.head;
  if (tracked?.world && tracked.forward?.lengthSq() > 1e-6) {
    tapeHead.copy(tracked.world);
    tapeForward.copy(tracked.forward).normalize();
    return true;
  }
  const camera = document.getElementById('head');
  if (!camera) return false;
  camera.object3D.getWorldPosition(tapeHead);
  camera.object3D.getWorldDirection(tapeForward).negate();
  return true;
}

// Os dois jogadores na sala. Operador: o explorador conectado e andando no
// lobby (coop-host.js recebe a posição dele). Explorador: a pose do operador
// chegando pela rede (coop-explorer.js grava operatorSeenAt).
const PARTNER_FRESH_MS = 3000;
function partnerReady(role) {
  if (role === 'operator') return Boolean(window.coopOperator?.playing?.());
  const seen = window.quantumCoop?.operatorSeenAt;
  return Number.isFinite(seen) && performance.now() - seen < PARTNER_FRESH_MS;
}

// O espectador (espectador.html) também precisa estar recebendo a imagem deste
// jogador (spectator-cast.js). Para testar sem espectador: ?espectador=nao.
const SKIP_SPECTATOR = ['nao', 'não', '0', 'off'].includes((new URLSearchParams(location.search).get('espectador') || '').toLowerCase());
function spectatorReady() {
  return SKIP_SPECTATOR || Boolean(window.quantumSpectatorCast?.watching?.());
}

// Com os dois jogadores na sala, o espectador tem até 20 s para começar a
// receber a imagem; depois disso a fita começa sem ele (não trava o jogo se a
// rede não deixar o vídeo chegar no telão).
const SPECTATOR_GRACE_MS = 20000;
let partnerSince = null;
let spectatorGaveUp = false;

// Quem falta na sala: 'EXPLORADOR', 'OPERADOR', 'ESPECTADOR' ou null (todos).
function waitingFor(role) {
  // A contagem do espectador não recomeça se o parceiro piscar fora por um instante.
  // Parceiro que pulou o tutorial não precisa estar na sala: a fita segue sem ele.
  if (!partnerSkipped(role) && !partnerReady(role) && partnerSince === null) return role === 'operator' ? 'EXPLORADOR' : 'OPERADOR';
  // Parceiro já assistindo (este jogador caiu e voltou): o espectador já foi esperado.
  if (spectatorReady() || spectatorGaveUp || partnerStarted(role)) return null;
  partnerSince ??= performance.now();
  if (performance.now() - partnerSince > SPECTATOR_GRACE_MS) {
    spectatorGaveUp = true;
    document.querySelector('a-scene')?.emit('interaction-hint', { text: 'ESPECTADOR NÃO CONECTOU — A fita começou sem ele. O telão ainda pode entrar depois.', tutorial: true });
    return null;
  }
  return 'ESPECTADOR';
}
// Com todos na sala, a fita não começa sozinha: explorador e operador apertam
// PRONTO e ela começa quando os dois apertaram. Cada lado avisa o outro com a
// mensagem 'tape-ready' (coop-host.js e coop-explorer.js guardam o aviso).
const READY_RESEND_MS = 1500;
function sendTapeReady(role) {
  const message = { t: 'tape-ready' };
  if (role === 'operator') window.coopOperator?.send?.(message);
  else if (role === 'explorer') window.quantumCoop?.send?.(message);
}
function partnerSkipped(role) {
  if (role === 'operator') return Boolean(window.coopOperator?.partnerTapeSkipped);
  return Boolean(window.quantumCoop?.partnerTapeSkipped);
}

// Quem pula o tutorial (botão, K, pinça ou ?tutorial=pular) fica repetindo o
// aviso 'tape-ready' com skipped enquanto estiver no lobby: o parceiro pode
// conectar depois, e um aviso só se perderia. Assim cada um pula ou assiste
// a fita sem travar o outro.
const skipTimers = {};
function inLobby(role) {
  const coop = window.quantumCoop;
  if (!coop?.active) return true;
  if (role === 'operator') return window.coopOperator?.world?.state?.kind !== 'phase';
  return coop.kind === 'lobby' && (window.quantumPlayer?.floor ?? 0) === 0;
}
// Quem já começou a fita (os dois apertaram PRONTO) também fica repetindo o
// aviso: se o parceiro cair e entrar de novo, a fita dele não espera um PRONTO
// que já foi dado (ele aperta o dele e assiste sozinho).
const tapeSkipped = {};
function broadcastSkip(role) {
  tapeSkipped[role] = true;
  broadcastTape(role);
}
function broadcastTape(role) {
  if (role !== 'operator' && role !== 'explorer') return;
  if (skipTimers[role]) return;
  const send = () => {
    const message = tapeSkipped[role] ? { t: 'tape-ready', skipped: true } : { t: 'tape-ready', started: true };
    if (role === 'operator') window.coopOperator?.send?.(message);
    else window.quantumCoop?.send?.(message);
  };
  send();
  const started = performance.now();
  skipTimers[role] = window.setInterval(() => {
    const seenCoop = window.quantumCoop?.active;
    if ((seenCoop && !inLobby(role)) || performance.now() - started > 30 * 60 * 1000) {
      window.clearInterval(skipTimers[role]);
      return;
    }
    send();
  }, READY_RESEND_MS);
}
function partnerStarted(role) {
  if (role === 'operator') return Boolean(window.coopOperator?.partnerTapeStarted);
  return Boolean(window.quantumCoop?.partnerTapeStarted);
}
function partnerTapeReady(role) {
  if (role === 'operator') return Boolean(window.coopOperator?.partnerTapeReady);
  return Boolean(window.quantumCoop?.partnerTapeReady);
}

function spectatorSecondsLeft() {
  return partnerSince === null ? 0 : Math.max(0, Math.ceil((SPECTATOR_GRACE_MS - (performance.now() - partnerSince)) / 1000));
}

// A peça só conta se o operador estiver perto dela agora (durante o trecho da
// fita). O que ele examinou antes da fita começar não vale como passo feito.
function tutorialExamined(id) {
  const tutorial = document.querySelector('[coop-tutorial]')?.components['coop-tutorial'];
  if (tutorial?.near) return tutorial.near.has(id);
  if (window.coopOperator?.examined?.ok) return true;
  return Boolean(tutorial?.examined?.has(id));
}

// Lado em que o jogador está agora: 'hall' (salão), 'room' (sala de treino) ou null.
function playerSide() {
  const world = window.quantumWorld;
  const rig = document.getElementById('player')?.object3D;
  if (!world || !rig) return null;
  const x = Math.round((rig.position.x - world.origin) / world.cellSize);
  if (x <= 7) return 'hall';
  return x >= 9 ? 'room' : null;
}

// Lado da sala de treino em que o jogador está (salão até a coluna 7, sala
// de treino da 9 em diante; map-generator.js LOBBY.trainingRoom) e se ele
// trocou de lado numa das linhas dadas.
function crossed(s, rows) {
  const world = window.quantumWorld;
  const rig = document.getElementById('player')?.object3D;
  if (!world || !rig) return false;
  const x = Math.round((rig.position.x - world.origin) / world.cellSize);
  const z = Math.round((rig.position.z - world.origin) / world.cellSize);
  const side = x <= 7 ? 'hall' : (x >= 9 ? 'room' : null);
  if (side && s.side && side !== s.side && rows.includes(z)) s.crossed = true;
  if (side) s.side = side;
  return Boolean(s.crossed);
}

// Explorador do duo preso na sala de treino depois da fita: enquanto ele
// estiver lá dentro (ainda no lobby), repete a pista de ligar o Visor Zeta e
// sair pela parede roxa. Para quando ele volta ao salão ou a partida começa.
const ROOM_HINT_MS = 9000;
const ROOM_HINT_TEXT = 'Para sair da sala, ligue o Visor Zeta (pinça na testa no VR, Z no PC) e passe pela parede roxa.';
let roomHintTimer = null;
function explorerRoomCell() {
  const world = window.quantumWorld;
  const rig = document.getElementById('player')?.object3D;
  if (!world || !rig) return null;
  return {
    x: Math.round((rig.position.x - world.origin) / world.cellSize),
    z: Math.round((rig.position.z - world.origin) / world.cellSize),
  };
}
// Dentro da sala de treino com o Visor Zeta ligado, a parede roxa sempre dá
// passagem (maze-physics.js world.forceOpen): ninguém fica preso lá, nem
// durante a fita nem depois. Fora da sala ela volta a ser sorteada.
function syncTrainingRoomExit() {
  const world = window.quantumWorld;
  if (!world?.superposed) return;
  const coop = window.quantumCoop;
  const inLobby = coop?.active && coop.role === 'explorer' && coop.kind === 'lobby' && (window.quantumPlayer?.floor ?? 0) === 0;
  const keys = inLobby && playerSide() === 'room' && window.quantumPlayer?.visor
    ? [...world.superposed.keys()].filter((key) => Number(key.split(',')[0]) === 8)
    : [];
  world.forceOpen = keys.length ? new Set(keys) : null;
}

// Lugar do repelente na mesa do operador: ao lado do notebook (lobby-computer).
function operatorDeskSpot() {
  const computer = document.querySelector('[lobby-computer]')?.object3D;
  if (!computer) return null;
  const at = new THREE.Vector3();
  computer.getWorldPosition(at);
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(computer.getWorldQuaternion(new THREE.Quaternion()));
  side.y = 0;
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  // A lata tem a base na origem do modelo: fica apoiada no tampo.
  return at.addScaledVector(side.normalize(), 0.45).setY(at.y + 0.01);
}

function watchTrainingRoomExit() {
  if (roomHintTimer) return;
  // A primeira pista vem uns segundos depois do "FIM DA FITA".
  let lastHint = performance.now() - ROOM_HINT_MS + 3500;
  roomHintTimer = window.setInterval(() => {
    syncTrainingRoomExit();
    const coop = window.quantumCoop;
    const cell = explorerRoomCell();
    const inLobby = coop?.active && coop.kind === 'lobby' && (window.quantumPlayer?.floor ?? 0) === 0;
    if (!inLobby || (cell && cell.x <= 7)) {
      window.clearInterval(roomHintTimer);
      return;
    }
    const inside = cell && cell.x >= 9 && cell.x <= 11 && cell.z >= 6 && cell.z <= 10;
    if (!inside || performance.now() - lastHint < ROOM_HINT_MS) return;
    lastHint = performance.now();
    const visorOn = Boolean(window.quantumPlayer?.visor);
    const text = visorOn
      ? 'Para sair da sala, passe pela parede roxa com o visor ligado.'
      : ROOM_HINT_TEXT;
    document.querySelector('a-scene')?.emit('interaction-hint', { text, tutorial: true });
  }, 1000);
}

// Verificações de cada comando. `s` guarda o que a fita mediu desde o começo do trecho.
// Comandos que olham um estado do jogo (visor ligado, mapa aberto, dentro da
// sala de treino...). Se o jogador já tinha feito isso antes do trecho começar
// (andando pelo lobby antes da fita), só conta depois de desfazer e fazer de
// novo: os passos valem na ordem da fita, nunca antes dela.
const ARMED_CHECKS = new Set(['visor', 'qps', 'qlink', 'purple']);
const WATER_NEAR_M = 1.3;
const TAPE_CHECKS = {
  walk: (s) => s.walked >= WALK_METERS || s.bobs >= 8,
  look: (s) => s.yawMax - s.yawMin >= LOOK_SPAN,
  desk: () => tutorialExamined('desk'),
  panel: () => tutorialExamined('panel'),
  scan: () => tutorialExamined('scan'),
  mic: () => tutorialExamined('mic'),
  // A TV do corredor: olhar para ela de até 5 m.
  tv: () => {
    const tv = [...document.querySelectorAll('[entity-tv]')].find((el) => el.object3D.visible);
    if (!tv) return true;
    tv.object3D.getWorldPosition(tapeTarget);
    if (tapeTarget.distanceTo(tapeHead) > 5) return false;
    return tapeTarget.sub(tapeHead).normalize().dot(tapeForward) > 0.85;
  },
  // Qualquer botão do painel da porta (operator-corridor.js grava window.coopCorridor).
  press: (s) => window.coopCorridor !== undefined && window.coopCorridor !== s.pressRef,
  // Visor Zeta ligado (pinça na testa no VR, Z no desktop; phase-zero.js).
  visor: () => Boolean(window.quantumPlayer?.visor),
  // Single player: leu o computador do briefing (phase-zero.js).
  // (só conta depois de fechar o arquivo: o jogador lê no tempo dele).
  read: (s) => s.sawBriefing && Boolean(window.quantumPlayer?.missionRead) && !window.quantumPlayer?.briefingOpen,
  // Pegou o QPS e abriu o mapa (M no desktop, pulso direito no VR).
  qps: () => {
    const map = document.querySelector('[qps-map]')?.components['qps-map'];
    // No VR, com o Visor Zeta ligado, o mapa já aparece no visor (visor-hud.js).
    const visorMap = inVrMode() && Boolean(window.quantumPlayer?.visor);
    return Boolean(window.quantumPlayer?.gear?.qps && map && (map.desktopOpen || map.opacity > 0.3 || visorMap));
  },
  // Atravessou a parede roxa (linha 10) ou a ciano (linhas 6 e 7) da sala de
  // treino: passou do lado do salão para o da sala, ou o contrário.
  'cross-purple': (s) => crossed(s, [9, 10]),
  // A ciano só conta terminando no salão: o resto da fita (água, TV, QPS)
  // acontece lá, e ninguém fica preso no escuro da sala de treino.
  'cross-cyan': (s) => crossed(s, [5, 6, 7, 8]) && s.side === 'hall',
  // Microfone do Q-LINK: mutou e abriu de novo (botão MIC do relógio ou V).
  qmic: (s) => (window.quantumCoop?.muteToggles || 0) > s.muteRef && !window.quantumCoop?.muted,
  // Atravessou a parede roxa do lobby: entrou na sala de treino atrás dela
  // (no duo não há salto de fase, então só se entra por ela).
  purple: () => {
    const world = window.quantumWorld;
    const rig = document.getElementById('player')?.object3D;
    if (!world || !rig) return false;
    const x = Math.round((rig.position.x - world.origin) / world.cellSize);
    const z = Math.round((rig.position.z - world.origin) / world.cellSize);
    return x >= 9 && x <= 11 && z >= 6 && z <= 10;
  },
  // Chegou perto da Água de Amêndoa (ou já bebeu: a garrafa sumiu).
  water: () => {
    const bottle = document.querySelector('[data-item="almond-water"]:not([data-consumed])');
    if (!bottle?.object3D || !tapeHeadPose()) return true;
    bottle.object3D.getWorldPosition(tapeTarget);
    return Math.hypot(tapeTarget.x - tapeHead.x, tapeTarget.z - tapeHead.z) < WATER_NEAR_M;
  },
  // Voltou da sala de treino para o salão (a fita segue com ele do lado de fora).
  'purple-back': () => playerSide() === 'hall',
  // Pegou o relógio na mesa e olhou para ele (pulso no rosto no VR, H no
  // desktop). Sem o relógio, o botão MIC do passo seguinte não aparece no VR.
  qlink: (s) => Boolean(window.quantumPlayer?.gear?.qlink) && (
    (window.qlinkLookedAt ?? -Infinity) > s.startedAt
    || (document.querySelector('[wrist-hud]')?.components['wrist-hud']?.opacity ?? 0) > 0.3
    || Boolean(document.querySelector('.hud-screen-left')?.classList.contains('open'))),
};

// Texto de espera que muda com o estado (duo completo: o mapa só liga com o QPS;
// single player: os óculos ainda na mesa).
function waitText(chapter) {
  if (chapter.check === 'desk' && !window.quantumPlayer?.qpsLinked) {
    return 'Pegue o QPS na mesa e encoste no notebook';
  }
  if (chapter.check === 'visor' && window.quantumPlayer?.gear?.visor) return 'Agora ligue o Visor Zeta';
  if (chapter.check === 'visor' && window.quantumCoop?.active && window.quantumPlayer?.gear) return 'Pegue os óculos do Visor Zeta na mesa e ligue o visor';
  // Relógio ou QPS já no pulso (pego antes da fita ou guardado de outra
  // partida): a mesa está vazia, então o passo é só usar.
  if (chapter.check === 'qlink' && window.quantumPlayer?.gear?.qlink) return 'O relógio já está no seu pulso: dê uma olhada nele';
  if (chapter.check === 'qps' && window.quantumPlayer?.gear?.qps) return 'O QPS já está com você: abra o mapa';
  if (chapter.check === 'cross-cyan') {
    return playerSide() === 'room' ? 'Volte para o salão pela parede ciano' : 'Atravesse a parede ciano e volte por ela';
  }
  return chapter.wait;
}

const inVrMode = () => Boolean(document.querySelector('a-scene')?.is('vr-mode'));

// Como fazer o passo: { vr, pc } (os dois aparecem juntos).
function commands(chapter) {
  if (chapter?.check === 'desk' && !window.quantumPlayer?.qpsLinked) {
    return { vr: 'Pinça pega, encoste a mão', pc: 'E pega, E no notebook' };
  }
  if (!chapter?.cmd) return null;
  if (chapter.check === 'qlink' && window.quantumPlayer?.gear?.qlink) return { vr: 'Pulso esquerdo no rosto', pc: 'Tecla H' };
  if (chapter.check === 'qps' && window.quantumPlayer?.gear?.qps) return { vr: 'Olhe o pulso direito', pc: 'Tecla M' };
  // Óculos ainda na mesa: primeiro pegar, depois ligar.
  if (chapter.check === 'visor' && window.quantumPlayer?.gear && !window.quantumPlayer.gear.visor) {
    return { vr: 'Pinça nos óculos, depois na testa', pc: 'E pega, Z liga' };
  }
  return chapter.cmd;
}


// Single player: o arquivo da missão aberto no computador segura a fita (ela
// não volta por cima do texto). Quem fecha é o jogador, quando terminar de ler.
const briefingOpen = (role) => role === 'solo' && Boolean(window.quantumPlayer?.briefingOpen);
// Texto grande aberto na frente do jogador (arquivo da missão no computador,
// caixa de gravar a fita). No VR a faixa da fita sai da frente enquanto isso,
// senão ela cobre o texto.
const bigTextOpen = () => Boolean(window.quantumPlayer?.briefingOpen || window.quantumSaveHud?.open);


const $one = (selector) => document.querySelector(selector);
const operatorLobby = () => document.getElementById('operator-lobby')?.components['operator-lobby'];
const operatorCorridor = () => document.getElementById('operator-corridor')?.components['operator-corridor'];
const objectOf = (item) => item?.object3D || (item?.isObject3D ? item : null);
const poolTv = () => [...document.querySelectorAll('[entity-tv]')].find((el) => el.dataset.sliceTv === 'true' || el.getAttribute('entity-tv')?.feed === 'pool');
const skinStealerTv = () => [...document.querySelectorAll('[entity-tv]')].find((el) => el !== poolTv());

// O que cada revelação acende.
const trainingWalls = () => [...document.querySelectorAll('[training-wall]')];
const isCyan = (el) => String(el.getAttribute('training-wall')?.color || '').toLowerCase() === '#44ffcc';
const REVEAL_TARGETS = {
  desk: () => [operatorLobby()?.monitor, $one('[lobby-computer]'), $one('[data-item="qps"]')],
  tv: () => [$one('[entity-tv]')],
  panel: () => [operatorCorridor()?.panel],
  scan: () => [operatorLobby()?.station],
  mic: () => [operatorLobby()?.mic],
  // Explorador: a mesa do relógio e a dos óculos (no escuro até o passo delas).
  qlink: () => [$one('[data-item="qlink"]'), $one('[data-duo-sign="qlink"], [data-slice-sign="qlink"]')],
  // A parede em superposição do lobby (e a placa dela), para treinar o visor.
  purple: () => [...document.querySelectorAll('[superposed-wall]'), ...trainingWalls().filter((el) => !isCyan(el))],
  // Single player: o computador do briefing, as mesas das estações, a água,
  // a parede ciano (salto de fase) e a porta amarela.
  computer: () => [$one('[lobby-computer]')],
  'visor-item': () => [$one('[data-item="visor"]')],
  'qps-item': () => [$one('[data-item="qps"]')],
  water: () => [$one('[data-item="almond-water"]')],
  cyan: () => trainingWalls().filter(isCyan),
  exit: () => [$one('#stairs')],
  'tv-pool': () => [poolTv()],
  'tv-skin-stealer': () => [skinStealerTv()],
};
// O que fica escondido no escuro até ser revelado (ou até o fim): as peças que
// brilham sozinhas (telas, halos, placas, itens).
const CONCEALED = {
  operator: () => [
    ...REVEAL_TARGETS.desk(), ...REVEAL_TARGETS.tv(), ...REVEAL_TARGETS.panel(), ...REVEAL_TARGETS.scan(), ...REVEAL_TARGETS.mic(),
    ...document.querySelectorAll('[quantum-slides], [terminal-panel], [data-item]'),
  ],
  explorer: () => [
    ...document.querySelectorAll('[entity-tv], [quantum-slides], [terminal-panel], [data-item], [lobby-computer], #stairs'),
  ],
  solo: () => [
    ...document.querySelectorAll('[entity-tv], [quantum-slides], [terminal-panel], [data-item], [lobby-computer], #stairs, [training-wall], [superposed-wall]'),
  ],
};
// Peças da trava do operador (coop-tutorial.js) e a revelação de cada uma.
// Recurso em destaque enquanto a fita espera cada comando.
const FOCUS = { desk: 'desk', tv: 'tv', panel: 'panel', press: 'panel', scan: 'scan', mic: 'mic', qlink: 'qlink', purple: 'purple', 'purple-back': 'purple', water: 'water',
  read: 'computer', visor: 'visor-item', qps: 'qps-item', 'cross-purple': 'purple', 'cross-cyan': 'cyan' };
const PIECE_REVEAL = { qps: 'desk', desk: 'desk', door: 'panel', panel: 'panel', scan: 'scan', mic: 'mic' };
const tapeDone = {};

// Luz da peça em destaque no passo (pisca entre min e max).
const FOCUS_LIGHT = { color: '#fff2c8', min: 0.8, max: 4.2, distance: 3.4 };

function setLayerDeep(object3D, store, hide) {
  object3D.traverse((child) => {
    if (hide) {
      if (!store.has(child)) store.set(child, child.layers.mask);
      child.layers.set(HIDDEN_LAYER);
    } else if (store.has(child)) {
      child.layers.mask = store.get(child);
      store.delete(child);
    }
  });
}

AFRAME.registerComponent('training-tape', {
  schema: {
    role: { type: 'string', default: 'explorer' },
  },

  init() {
    this.lastTick = 0;
    this.lastLightScan = 0;
    this.chapters = TAPE_CHAPTERS[this.data.role] || [];
    this.passed = new Set();
    this.revealed = new Set();
    // A fita só começa com os dois jogadores na sala (ver partnerReady).
    this.state = this.data.role === 'solo' ? 'playing' : 'partner';
    this.chapter = null;
    this.measure = null;
    this.checkUntil = 0;
    this.checkText = '';
    this.overlayKey = '';
    this.near = true;
    this.layerStore = new Map();
    this.lights = new Set();
    this.spots = [];
    this.vrShow = 0;
    this.focusKey = null;
    const video = document.createElement('video');
    video.src = tapeSource(this.data.role);
    // Trocou o idioma antes da fita começar: carrega a versão do outro idioma.
    this.onLangChange = () => {
      if (this.state !== 'partner' && this.state !== 'ready') return;
      const src = tapeSource(this.data.role);
      if (!video.src.endsWith(src)) video.src = src;
    };
    window.addEventListener('langchange', this.onLangChange);
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.crossOrigin = 'anonymous';
    video.preload = 'auto';
    video.addEventListener('ended', () => { this.state = 'done'; });
    this.video = video;
    this.texture = new THREE.VideoTexture(video);
    if ('colorSpace' in this.texture) this.texture.colorSpace = THREE.SRGBColorSpace;

    // Trilha documentary baixinha enquanto a fita espera o comando.
    const bed = new Audio('assets/audio/training-documentary.mp3');
    bed.loop = true;
    bed.volume = 0.35;
    this.bed = bed;

    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.width = OVERLAY.width;
    this.overlayCanvas.height = OVERLAY.height;
    this.overlayTexture = new THREE.CanvasTexture(this.overlayCanvas);
    if ('colorSpace' in this.overlayTexture) this.overlayTexture.colorSpace = THREE.SRGBColorSpace;

    // Desktop: a fita ocupa a tela inteira; na vez do jogador ela sai e fica
    // só a faixa "SUA VEZ" no alto da tela.
    this.dom = document.createElement('div');
    this.dom.className = 'training-tape-screen';
    Object.assign(this.dom.style, {
      position: 'fixed', inset: '0', zIndex: '30', background: '#000', display: 'none',
      pointerEvents: 'none', opacity: '1', transition: 'opacity 0.35s ease',
    });
    Object.assign(video.style, { width: '100%', height: '100%', objectFit: 'contain', display: 'block' });
    this.dom.appendChild(video);
    this.banner = document.createElement('div');
    this.banner.className = 'training-tape-turn';
    Object.assign(this.banner.style, {
      position: 'fixed', left: '50%', top: '3%', transform: 'translateX(-50%)', width: 'min(46vw, 640px)',
      zIndex: '31', pointerEvents: 'none', display: 'none',
    });
    Object.assign(this.overlayCanvas.style, { width: '100%', height: 'auto', display: 'block' });
    this.banner.appendChild(this.overlayCanvas);
    // Pular o tutorial: botão no canto (desktop) ou tecla K; no VR, pinça com
    // as duas mãos por SKIP_HOLD_MS (ver followTape).
    this.skipButton = document.createElement('button');
    this.skipButton.type = 'button';
    this.skipButton.className = 'training-tape-skip';
    this.skipButton.textContent = '[ PULAR TUTORIAL (K) ]';
    Object.assign(this.skipButton.style, {
      position: 'fixed', right: '96px', bottom: '3%', zIndex: '32', display: 'none', pointerEvents: 'auto',
      font: '24px VT323, "Courier New", monospace', letterSpacing: '0.06em', color: '#e9f0dc', background: 'rgba(3, 4, 3, 0.88)',
      border: '2px solid #e9f0dc', padding: '6px 16px', cursor: 'pointer', textShadow: '0 0 6px rgba(233, 240, 220, 0.45)',
      boxShadow: '0 0 10px rgba(233, 240, 220, 0.2)',
    });
    this.skipButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.finish('skip');
    });
    this.onSkipKey = (event) => {
      if (event.code === 'KeyK' && !event.repeat) this.finish('skip');
    };
    window.addEventListener('keydown', this.onSkipKey, true);
    // Botão PRONTO (desktop: clique ou Enter; VR: toque de pinça ou gatilho,
    // ver onReadyPinch). Só aparece com todos na sala.
    this.readySelf = false;
    this.lastReadySent = 0;
    this.readyButton = document.createElement('button');
    this.readyButton.type = 'button';
    this.readyButton.className = 'training-tape-ready';
    this.readyButton.textContent = '[ PRONTO (ENTER) ]';
    Object.assign(this.readyButton.style, {
      position: 'fixed', left: '50%', top: 'calc(3% + min(46vw, 640px) * 0.3125 + 18px)', transform: 'translateX(-50%)',
      zIndex: '32', display: 'none', pointerEvents: 'auto',
      font: '38px VT323, "Courier New", monospace', letterSpacing: '0.08em', color: '#e9f0dc', background: 'rgba(233, 240, 220, 0.1)',
      border: '2px solid #e9f0dc', padding: '8px 40px', cursor: 'pointer', textShadow: '0 0 8px rgba(233, 240, 220, 0.5)',
      boxShadow: '0 0 12px rgba(233, 240, 220, 0.3)',
    });
    this.readyButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.markReady();
    });
    this.onReadyKey = (event) => {
      if (event.key === 'Enter' && !event.repeat && this.state === 'ready') this.markReady();
    };
    window.addEventListener('keydown', this.onReadyKey, true);
    // VR: um toque de pinça (ou gatilho do controle) em qualquer mão já vale.
    this.onReadyPinch = () => {
      if (this.state === 'ready' && this.el.sceneEl.is('vr-mode')) this.markReady();
    };
    this.el.sceneEl.addEventListener('hand-pinchstart', this.onReadyPinch);
    document.body.append(this.dom, this.banner, this.skipButton, this.readyButton);

    // VR: tela da fita e faixa "SUA VEZ" no mundo (ver followTape). Sempre
    // por cima de tudo (não entram na parede quando o jogador chega perto).
    const hudMaterial = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    const tapeHeight = VR_TAPE.width * (9 / 16);
    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(VR_TAPE.width + 0.06, tapeHeight + 0.06),
      new THREE.MeshBasicMaterial({ color: '#0b1a10', transparent: true, depthTest: false, depthWrite: false }),
    );
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(VR_TAPE.width, tapeHeight), hudMaterial(this.texture));
    const overlay = new THREE.Mesh(new THREE.PlaneGeometry(VR_BANNER.width, VR_BANNER.width * (OVERLAY.height / OVERLAY.width)), hudMaterial(this.overlayTexture));
    this.tapeMaterials = [frame.material, screen.material];
    this.disposables = [frame.geometry, screen.geometry, overlay.geometry];
    [frame, screen, overlay].forEach((mesh, index) => {
      mesh.renderOrder = 1000 + index;
      mesh.frustumCulled = false;
      // Fica de fora do escuro (applyBlackout esconde o que brilha).
      mesh.userData.training = true;
      this.disposables.push(mesh.material);
    });
    // VR: como pular, embaixo da tela da fita e da faixa.
    const skipCanvas = document.createElement('canvas');
    skipCanvas.width = 512;
    skipCanvas.height = 48;
    const skipCtx = skipCanvas.getContext('2d');
    // Etiqueta redesenhada quando a VT323 carrega e quando o idioma muda.
    this.drawSkipLabel = () => {
      skipCtx.clearRect(0, 0, 512, 48);
      skipCtx.fillStyle = 'rgba(3, 4, 3, 0.85)';
      skipCtx.fillRect(0, 0, 512, 48);
      skipCtx.strokeStyle = 'rgba(233, 240, 220, 0.5)';
      skipCtx.lineWidth = 1.5;
      skipCtx.strokeRect(1, 1, 510, 46);
      skipCtx.fillStyle = 'rgba(233, 240, 220, 0.7)';
      skipCtx.font = '28px VT323, "Courier New", monospace';
      skipCtx.textAlign = 'center';
      skipCtx.textBaseline = 'middle';
      skipCtx.fillText('PINÇA NAS DUAS MÃOS (2 s): PULAR TUTORIAL', 256, 25);
      if (this.skipTexture) this.skipTexture.needsUpdate = true;
      this.overlayKey = '';
    };
    this.drawSkipLabel();
    this.skipTexture = new THREE.CanvasTexture(skipCanvas);
    // A VT323 chega depois do primeiro desenho: refaz a etiqueta e a faixa.
    window.vhsUi?.whenFont(() => this.drawSkipLabel());
    const skipGeometry = new THREE.PlaneGeometry(1, 48 / 512);
    const skipMaterial = hudMaterial(this.skipTexture);
    const skipLabels = [[VR_TAPE.width * 0.42, -(tapeHeight / 2 + 0.16)], [VR_BANNER.width * 0.8, -(VR_BANNER.width * (OVERLAY.height / OVERLAY.width) / 2 + 0.06)]].map(([w, y]) => {
      const label = new THREE.Mesh(skipGeometry, skipMaterial);
      label.scale.set(w, w, 1);
      label.position.y = y;
      label.renderOrder = 1003;
      label.frustumCulled = false;
      label.userData.training = true;
      return label;
    });
    this.disposables.push(skipGeometry, skipMaterial);
    this.skipHold = 0;
    const tape = new THREE.Group();
    tape.add(frame, screen, skipLabels[0]);
    tape.visible = false;
    const bannerGroup = new THREE.Group();
    bannerGroup.add(overlay, skipLabels[1]);
    bannerGroup.visible = false;
    this.el.sceneEl.object3D.add(tape, bannerGroup);
    this.tapeGroup = tape;
    this.bannerGroup = bannerGroup;
    this.anchorDir = new THREE.Vector3(0, 0, -1);
    this.snapTape = true;

    this.startBlackout();
    window.trainingTapeNotice = (message) => this.showNotice(message);
    window.trainingBlackout = {
      active: () => this.blackout,
      // Peça da trava do operador ainda escondida no escuro (sem seta para ela).
      hides: (id) => Boolean(this.blackout && PIECE_REVEAL[id] && !this.revealed.has(PIECE_REVEAL[id])),
    };

    // Navegadores só tocam som depois de um gesto: sem ele, a fita segue muda
    // e ganha som no próximo clique/toque/tecla.
    this.unlock = () => {
      if (this.state === 'playing') this.video.play().catch(() => {});
      if (this.state === 'waiting' || this.state === 'partner') this.bed.play().catch(() => {});
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => window.addEventListener(type, this.unlock, { passive: true }));
    this.el.sceneEl.addEventListener('enter-vr', this.unlock);
  },

  remove() {
    this.pointer?.parent?.remove(this.pointer);
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => window.removeEventListener(type, this.unlock));
    this.el.sceneEl.removeEventListener('enter-vr', this.unlock);
    this.endBlackout();
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.bed.pause();
    this.texture.dispose();
    this.overlayTexture.dispose();
    this.tapeGroup.parent?.remove(this.tapeGroup);
    this.bannerGroup.parent?.remove(this.bannerGroup);
    this.dom.remove();
    this.skipButton.remove();
    this.readyButton.remove();
    window.removeEventListener('keydown', this.onSkipKey, true);
    window.removeEventListener('langchange', this.onLangChange);
    window.removeEventListener('keydown', this.onReadyKey, true);
    this.el.sceneEl.removeEventListener('hand-pinchstart', this.onReadyPinch);
    this.skipTexture.dispose();
    this.banner.remove();
    this.clearFocus();
    this.disposables.forEach((item) => item.dispose());
  },

  // ---------- escuro e revelação ----------
  startBlackout() {
    const scene = this.el.sceneEl.object3D;
    this.blackout = true;
    this.savedFog = scene.fog ? scene.fog.color.clone() : null;
    this.savedBackground = scene.background;
    scene.background = new THREE.Color('#000000');
    // Escuro, mas legível: dá para ver a sala e o caminho; o que importa no
    // passo é a peça iluminada (reveal) e a que pisca (foco).
    this.ambient = new THREE.AmbientLight('#9aa39a', 0.26);
    this.ambient.userData.training = true;
    scene.add(this.ambient);
    this.applyBlackout(performance.now());
  },

  // Roda a cada tick: luzes novas apagam, peças novas somem, a névoa fica preta.
  applyBlackout(now) {
    if (!this.blackout) return;
    const scene = this.el.sceneEl.object3D;
    if (scene.fog) scene.fog.color.set('#000000');
    if (now - this.lastLightScan > 500) {
      this.lastLightScan = now;
      scene.traverse((object) => {
        // As luzes do orçamento (vr-performance.js) são as que de fato acendem:
        // elas copiam as fontes visíveis (as luzes da revelação, abaixo). Se
        // fossem apagadas, os itens revelados ficavam soltos no preto, sem a
        // mesa e sem luz nenhuma.
        if (!object.isLight || object.userData.training || object.userData.lightBudget || this.lights.has(object)) return;
        this.lights.add(object);
        object.userData.trainingWasVisible = object.visible;
        object.visible = false;
      });
      this.lights.forEach((light) => { light.visible = false; });
      // O brilho colorido do próprio item revelado (quantum-map.js) volta a acender.
      this.revealed.forEach((key) => (REVEAL_TARGETS[key]?.() || []).forEach((item) => {
        objectOf(item)?.traverse((child) => {
          if (!child.isLight || !this.lights.has(child)) return;
          child.userData.trainingLit = true;
          child.visible = child.userData.trainingWasVisible !== false;
        });
      }));
      // O que brilha sem luz (luminárias do teto, telas, halos) também some.
      const camera = this.el.sceneEl.camera?.el?.object3D;
      scene.traverse((object) => {
        if (!object.isMesh || object.layers.mask === 1 << HIDDEN_LAYER) return;
        const material = Array.isArray(object.material) ? object.material[0] : object.material;
        const glows = material?.isMeshBasicMaterial || (material?.emissive && material.emissive.getHex() !== 0 && material.emissiveIntensity > 0);
        if (!glows || object.userData.training) return;
        const prop = this.repellent?.prop.object3D;
        // Nada do próprio jogador some (mãos, relógio no pulso, mapa do QPS, itens na mão).
        const rig = document.getElementById('player')?.object3D;
        for (let p = object; p; p = p.parent) if (p === camera || p === this.el.object3D || p === prop || p === rig) return;
        setLayerDeep(object, this.layerStore, true);
      });
    }
    const revealedObjects = new Set();
    this.revealed.forEach((key) => (REVEAL_TARGETS[key]?.() || []).forEach((item) => { const o = objectOf(item); if (o) revealedObjects.add(o); }));
    (CONCEALED[this.data.role]?.() || []).forEach((item) => {
      const object3D = objectOf(item);
      if (!object3D || revealedObjects.has(object3D)) return;
      setLayerDeep(object3D, this.layerStore, true);
    });
    revealedObjects.forEach((object3D) => setLayerDeep(object3D, this.layerStore, false));
  },

  reveal(key) {
    if (!key || this.revealed.has(key) || key === 'repellent') return;
    this.revealed.add(key);
    const scene = this.el.sceneEl.object3D;
    const position = new THREE.Vector3();
    (REVEAL_TARGETS[key]?.() || []).forEach((item) => {
      const object3D = objectOf(item);
      if (!object3D) return;
      setLayerDeep(object3D, this.layerStore, false);
      object3D.getWorldPosition(position);
      // Poça de luz quente só sobre a peça (e a mesa dela): o resto segue no escuro.
      const light = new THREE.PointLight('#ffe8b0', 2.6, 2.9, 1.4);
      light.userData.training = true;
      light.position.set(position.x, 2.2, position.z);
      scene.add(light);
      this.spots.push(light);
    });
    window.vrPerf?.lightBudget?.resize?.();
    this.el.sceneEl.emit('screen-effect', { type: 'flash', color: '#39ff88', duration: 260, peak: 0.18 });
  },

  // Água de Amêndoa acesa pela fita (explorador): pisca sozinha, com o vídeo
  // rodando ou parado, até ser bebida ou a fita acabar. Luz forte e garrafa um
  // pouco maior, depois fraca, duas vezes por segundo.
  blinkWater() {
    const bottle = this.revealed?.has('water') && this.data.role !== 'operator'
      ? document.querySelector('[data-item="almond-water"]:not([data-consumed])')
      : null;
    if (!bottle?.object3D) {
      if (this.waterBlink) {
        this.waterBlink.light.parent?.remove(this.waterBlink.light);
        this.waterBlink.object3D.scale.setScalar(this.waterBlink.scale);
        this.waterBlink = null;
      }
      return;
    }
    if (this.waterBlink?.object3D !== bottle.object3D) {
      const light = new THREE.PointLight('#9ff7ff', 0, 2.6, 1.4);
      light.userData.training = true;
      light.position.set(0, 0.6, 0);
      bottle.object3D.add(light);
      this.waterBlink = { object3D: bottle.object3D, light, scale: bottle.object3D.scale.x || 1, since: performance.now() };
    }
    const { object3D, light, scale, since } = this.waterBlink;
    const lit = Math.floor((performance.now() - since) / 250) % 2 === 0;
    light.intensity = lit ? 4.5 : 0.4;
    object3D.scale.setScalar(lit ? scale * 1.15 : scale);
  },

  // O repelente de festas no trecho dele. Explorador: flutuando no escuro, à
  // frente dele. Operador (duo e vertical slice): em cima da mesa dele, ao lado
  // do notebook, piscando (a luz e a lata acendem e apagam).
  showRepellent(on) {
    if (on && !this.repellent) {
      const desk = this.data.role === 'operator' ? operatorDeskSpot() : null;
      let at;
      if (desk) {
        at = desk;
      } else {
        const head = new THREE.Vector3();
        const forward = new THREE.Vector3();
        this.el.object3D.getWorldPosition(head);
        this.el.object3D.getWorldDirection(forward).negate();
        forward.y = 0;
        if (forward.lengthSq() < 1e-4) forward.set(0, 0, -1);
        forward.normalize();
        at = head.clone().addScaledVector(forward, 1.5).setY(1.35);
      }
      const prop = document.createElement('a-entity');
      prop.setAttribute('gltf-model', 'url(assets/models/smiler-repellent.glb)');
      prop.setAttribute('position', { x: at.x, y: at.y, z: at.z });
      const scale = desk ? 1.4 : 2.2;
      prop.setAttribute('scale', `${scale} ${scale} ${scale}`);
      this.el.sceneEl.appendChild(prop);
      const light = new THREE.PointLight('#ffd27a', 2.2, 3, 1.4);
      light.userData.training = true;
      light.position.set(at.x, desk ? at.y + 0.9 : 2.2, at.z);
      this.el.sceneEl.object3D.add(light);
      this.repellent = { prop, light, blink: Boolean(desk), scale, since: performance.now() };
    } else if (!on && this.repellent) {
      this.repellent.prop.parentNode?.removeChild(this.repellent.prop);
      this.repellent.light.parent?.remove(this.repellent.light);
      this.repellent = null;
    }
    if (!this.repellent) return;
    const { prop, light, blink, scale, since } = this.repellent;
    prop.object3D.rotation.y += 0.04;
    if (blink) {
      // Pisca duas vezes por segundo: luz forte e lata um pouco maior, depois fraca.
      const lit = Math.floor((performance.now() - since) / 250) % 2 === 0;
      light.intensity = lit ? 4.2 : 0.5;
      prop.object3D.scale.setScalar(lit ? scale * 1.12 : scale);
    }
  },

  endBlackout() {
    if (!this.blackout) return;
    this.blackout = false;
    const scene = this.el.sceneEl.object3D;
    this.lights.forEach((light) => {
      light.visible = light.userData.trainingWasVisible !== false;
      delete light.userData.trainingLit;
    });
    this.lights.clear();
    if (scene.fog && this.savedFog) scene.fog.color.copy(this.savedFog);
    scene.background = this.savedBackground ?? null;
    this.layerStore.forEach((mask, object3D) => { object3D.layers.mask = mask; });
    this.layerStore.clear();
    this.spots.forEach((light) => light.parent?.remove(light));
    this.spots = [];
    this.ambient?.parent?.remove(this.ambient);
    this.showRepellent(false);
  },

  // Fim da fita: a sala inteira aparece como ela é e a tela da fita some.
  finish(reason) {
    if (tapeDone[this.data.role]) return;
    tapeDone[this.data.role] = true;
    // A garrafa para de piscar com o fim da fita.
    if (this.waterBlink) {
      this.waterBlink.light.parent?.remove(this.waterBlink.light);
      this.waterBlink.object3D.scale.setScalar(this.waterBlink.scale);
      this.waterBlink = null;
    }
    this.endBlackout();
    this.video.pause();
    this.bed.pause();
    this.tapeGroup.visible = false;
    this.bannerGroup.visible = false;
    this.dom.style.display = 'none';
    this.banner.style.display = 'none';
    this.skipButton.style.display = 'none';
    this.readyButton.style.display = 'none';
    this.clearFocus();
    // Quem pulou não deixa o parceiro esperando o PRONTO dele.
    if (reason === 'skip') broadcastSkip(this.data.role);
    // Single player: as placas de texto das paredes não voltam (quem explicou foi a fita).
    if (this.data.role === 'solo') hideSoloSigns();
    if (reason === 'skip') {
      this.el.sceneEl.emit('interaction-hint', { text: 'TUTORIAL PULADO — A sala é toda sua.', tutorial: true });
    }
    if (reason === 'tape') {
      window.tutorialSfx('done');
      this.el.sceneEl.emit('screen-effect', { type: 'flash', color: '#fff3c4', duration: 700, peak: 0.45 });
      this.el.sceneEl.emit('interaction-hint', { text: 'FIM DA FITA — A sala é toda sua agora.', tutorial: true });
    }
    // Duo: a fita do explorador acaba com ele dentro da sala de treino
    // fechada (entrou pela parede roxa). Fica uma pista de como sair.
    if (this.data.role === 'explorer') watchTrainingRoomExit();
    window.setTimeout(() => this.el.parentNode?.removeChild(this.el), 50);
  },

  // Onde a fita aparece. Desktop: em tela cheia (HTML por cima do jogo). VR:
  // no mundo, a ~2,6 m, ocupando a maior parte da visão, e só vem atrás com
  // calma quando o jogador vira a cabeça para longe dela (presa ao rosto
  // incomoda). Na vez do jogador (fita esperando o comando) o vídeo sai da
  // frente nos dois casos, fica a faixa "SUA VEZ" e o recurso ganha contorno.
  followTape(delta) {
    if (tapeDone[this.data.role]) return;
    const vr = this.el.sceneEl.is('vr-mode');
    const dt = Math.min(0.1, (delta || 16) / 1000);
    const reading = briefingOpen(this.data.role);
    const turn = this.state === 'waiting' || this.state === 'partner' || this.state === 'ready' || reading;
    const bannerOn = turn || performance.now() < this.checkUntil || this.noticeActive();
    this.blinkWater();
    this.updateFocus(turn && !bigTextOpen() && Boolean(this.chapter?.check) && !this.passed.has(this.chapter.check), dt);

    this.dom.style.display = vr ? 'none' : 'block';
    this.dom.style.opacity = turn ? '0' : '1';
    this.banner.style.display = !vr && bannerOn ? 'block' : 'none';
    this.skipButton.style.display = vr ? 'none' : 'block';
    this.readyButton.style.display = !vr && this.state === 'ready' && !this.readySelf ? 'block' : 'none';
    if (vr) {
      const hands = document.querySelector('[xr-hands]')?.components['xr-hands']?.hands;
      const both = Boolean(hands?.left?.pinching && hands?.right?.pinching);
      this.skipHold = both ? this.skipHold + dt * 1000 : 0;
      if (this.skipHold >= SKIP_HOLD_MS) {
        this.finish('skip');
        return;
      }
    }

    this.vrShow += ((vr && !turn ? 1 : 0) - this.vrShow) * (1 - Math.exp(-dt * 5));
    this.tapeMaterials.forEach((material) => { material.opacity = this.vrShow; });
    this.tapeGroup.visible = this.vrShow > 0.02;
    this.bannerGroup.visible = vr && bannerOn && !bigTextOpen();
    if (!vr) {
      this.snapTape = true;
      return;
    }
    if (!tapeHeadPose()) return;
    tapeForward.y = 0;
    if (tapeForward.lengthSq() < 1e-6) return;
    tapeForward.normalize();
    const angle = this.anchorDir.angleTo(tapeForward);
    if (this.snapTape) {
      this.anchorDir.copy(tapeForward);
      this.snapTape = false;
    } else {
      if (angle > 0.6) this.tapeFollowing = true;
      if (this.tapeFollowing) {
        this.anchorDir.lerp(tapeForward, 1 - Math.exp(-dt * 3));
        if (this.anchorDir.lengthSq() < 1e-4) this.anchorDir.copy(tapeForward);
        this.anchorDir.normalize();
        if (angle < 0.06) this.tapeFollowing = false;
      }
    }
    const place = (group, spec) => {
      group.position.copy(tapeHead).addScaledVector(this.anchorDir, spec.distance);
      group.position.y = tapeHead.y - spec.drop;
      tapeVR.set(tapeHead.x, group.position.y, tapeHead.z);
      group.lookAt(tapeVR);
    };
    place(this.tapeGroup, VR_TAPE);
    place(this.bannerGroup, VR_BANNER);
  },

  // Contorno verde e seta piscando no recurso do comando em espera.
  updateFocus(on, dt) {
    const key = on ? FOCUS[this.chapter.check] : null;
    // A parede ciano tem duas faces (salão e sala de treino): o destaque fica
    // na do lado em que o jogador está, e muda quando ele troca de lado.
    if (key) this.focusSide = playerSide() || this.focusSide;
    const full = key ? `${key}:${this.focusSide}` : null;
    if (full !== this.focusKey) {
      this.clearFocus();
      this.focusKey = full;
      if (key) this.buildFocus(key);
    }
    if (!this.focus) {
      if (this.pointer) this.pointer.visible = false;
      return;
    }
    this.focusTime += dt;
    const pulse = 0.55 + 0.45 * Math.sin(this.focusTime * 6);
    this.focus.forEach(({ box, arrow, top, light }) => {
      box.material.opacity = pulse;
      arrow.material.opacity = 0.4 + 0.6 * pulse;
      arrow.position.y = top + 0.32 + 0.08 * Math.sin(this.focusTime * 4);
      // A luz da peça do passo pisca junto com o contorno.
      light.intensity = FOCUS_LIGHT.min + (FOCUS_LIGHT.max - FOCUS_LIGHT.min) * pulse;
    });
    this.updatePointer(pulse);
  },

  // Seta presa na visão: aponta para a peça do passo quando ela está fora da
  // tela (no escuro, o jogador nasce sem ver a mesa ao lado).
  updatePointer(pulse) {
    const camera = this.el.sceneEl.camera;
    if (!camera) return;
    if (!this.pointer) {
      // Seta chata no plano da visão (a ponta é o +Y do cone), presa na câmera.
      this.pointer = new THREE.Mesh(
        new THREE.ConeGeometry(0.035, 0.09, 3),
        new THREE.MeshBasicMaterial({ color: '#39ff88', transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
      );
      this.pointer.renderOrder = 990;
      this.pointer.frustumCulled = false;
      this.pointer.userData.training = true;
    }
    if (this.pointer.parent !== camera) camera.add(this.pointer);
    const target = this.focus[0]?.box.position;
    if (!target) {
      this.pointer.visible = false;
      return;
    }
    // Direção da peça no espaço da câmera (-Z é a frente).
    camera.updateMatrixWorld();
    const local = camera.worldToLocal(target.clone()).normalize();
    const ahead = -local.z > Math.cos(THREE.MathUtils.degToRad(28));
    this.pointer.visible = !ahead;
    if (ahead) return;
    // Na borda da visão, do lado da peça (atrás: pelo lado mais perto).
    const side = new THREE.Vector2(local.x, local.y);
    if (side.lengthSq() < 1e-6) side.set(1, 0);
    side.normalize();
    this.pointer.position.set(side.x * 0.2, side.y * 0.12 - 0.03, -0.7);
    this.pointer.rotation.set(0, 0, Math.atan2(side.y, side.x) - Math.PI / 2);
    this.pointer.material.opacity = 0.5 + 0.5 * pulse;
  },

  buildFocus(key) {
    const scene = this.el.sceneEl.object3D;
    this.focus = [];
    this.focusTime = 0;
    const camera = new THREE.Vector3();
    const facing = new THREE.Vector3();
    const toPlayer = new THREE.Vector3();
    this.el.object3D.getWorldPosition(camera);
    (REVEAL_TARGETS[key]?.() || []).forEach((item) => {
      // Face de parede de treino virada para o outro lado: sem seta (ela
      // apareceria através da parede, apontando para o nada).
      const wallObject = item?.components?.['training-wall'] ? item.object3D : null;
      if (wallObject) {
        wallObject.getWorldDirection(facing);
        wallObject.getWorldPosition(toPlayer);
        toPlayer.subVectors(camera, toPlayer);
        if (facing.dot(toPlayer) < 0) return;
      }
      // Parede de treino: contorno e seta só no campo listrado da parede (a
      // faixa do chão e o letreiro puxavam a caixa para o meio do salão, e a
      // seta ficava flutuando longe da parede).
      const object3D = item?.components?.['training-wall']?.field || objectOf(item);
      if (!object3D) return;
      object3D.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(object3D, true);
      if (bounds.isEmpty()) return;
      const size = bounds.getSize(new THREE.Vector3()).addScalar(0.08);
      const center = bounds.getCenter(new THREE.Vector3());
      const box = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)),
        new THREE.LineBasicMaterial({ color: '#39ff88', transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
      );
      box.position.copy(center);
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.2, 4),
        new THREE.MeshBasicMaterial({ color: '#39ff88', transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
      );
      arrow.rotation.x = Math.PI;
      arrow.position.set(center.x, bounds.max.y + 0.32, center.z);
      [box, arrow].forEach((mesh) => {
        mesh.userData.training = true;
        mesh.renderOrder = 980;
        mesh.frustumCulled = false;
        scene.add(mesh);
      });
      // Luz que pisca sobre a peça do passo (escuro ou não, em todos os modos).
      const light = new THREE.PointLight(FOCUS_LIGHT.color, FOCUS_LIGHT.max, FOCUS_LIGHT.distance, 1.4);
      light.userData.training = true;
      light.position.set(center.x, Math.max(bounds.max.y + 0.9, 2.1), center.z);
      scene.add(light);
      this.focus.push({ box, arrow, top: bounds.max.y, light });
    });
    // O orçamento de luzes do VR cresce para caber a luz nova (no escuro ele
    // começa com 3).
    window.vrPerf?.lightBudget?.resize?.();
  },

  clearFocus() {
    (this.focus || []).forEach(({ box, arrow, light }) => {
      [box, arrow].forEach((mesh) => {
        mesh.parent?.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      });
      light.parent?.remove(light);
    });
    this.focus = null;
    if (this.pointer) this.pointer.visible = false;
  },

  // ---------- passos da fita ----------
  chapterAt(time) {
    return this.chapters.find((c) => time >= c.start - 0.05 && time < c.end) || null;
  },

  startMeasure() {
    this.measure = { startedAt: performance.now(), muteRef: window.quantumCoop?.muteToggles || 0, walked: 0, bobs: 0, yawMin: Infinity, yawMax: -Infinity, yawLast: null, yaw: 0, headY: null, bobDir: 0, pressRef: window.coopCorridor };
    this.rigLast = null;
  },

  // Mede passos e giro da cabeça desde o começo do trecho.
  updateMeasure() {
    const m = this.measure;
    if (!m) return;
    if (window.quantumPlayer?.briefingOpen) m.sawBriefing = true;
    const rig = document.getElementById('player')?.object3D;
    if (rig) {
      if (this.rigLast) {
        const step = Math.hypot(rig.position.x - this.rigLast.x, rig.position.z - this.rigLast.z);
        // Saltos (spawn, teleporte) não contam: só passo de gente (< 5 m/s).
        if (step < 0.5) m.walked += step;
      }
      this.rigLast = { x: rig.position.x, z: rig.position.z };
    }
    if (!tapeHeadPose()) return;
    const yaw = Math.atan2(tapeForward.x, tapeForward.z);
    if (m.yawLast !== null) {
      let delta = yaw - m.yawLast;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      // Virada brusca (o jogo girando o jogador no spawn) não conta.
      if (Math.abs(delta) < 0.6) m.yaw += delta;
    }
    m.yawLast = yaw;
    m.yawMin = Math.min(m.yawMin, m.yaw);
    m.yawMax = Math.max(m.yawMax, m.yaw);
    // VR: andar no lugar balança a cabeça; cada virada de sobe/desce conta.
    if (m.headY !== null) {
      const dy = tapeHead.y - m.headY;
      if (Math.abs(dy) > 0.012) {
        const dir = Math.sign(dy);
        if (dir !== m.bobDir) m.bobs += 1;
        m.bobDir = dir;
        m.headY = tapeHead.y;
      }
    } else {
      m.headY = tapeHead.y;
    }
  },

  pass(chapter) {
    this.passed.add(chapter.check);
    this.checkUntil = performance.now() + CHECK_SHOW_MS;
    // Passo com texto que muda pelo caminho: o ✓ fala do passo em si.
    const label = chapter.check === 'cross-cyan' ? chapter.wait : waitText(chapter);
    this.checkText = label;
    window.tutorialSfx('done');
    // Avisa o jogo (phase-zero.js): depois da parede roxa o visor desliga e a
    // energia enche, para o salto da parede ciano e o QPS no escuro.
    this.el.sceneEl.emit('training-step-passed', { role: this.data.role, check: chapter.check });
    // O ✓ já aparece na faixa de cima; a nota extra (done) vem logo depois dele,
    // ainda com a fita parada (o vídeo só volta depois de ela ser lida).
    if (chapter.done) {
      this.holdUntil = performance.now() + CHECK_SHOW_MS + NOTICE_MIN_MS;
      window.setTimeout(() => this.showNotice(`FEITO — ${chapter.done}`), CHECK_SHOW_MS);
    }
  },

  // Aviso do jogo (setHint em phase-zero.js) na faixa de cima, no lugar da
  // legenda de baixo. "TÍTULO — texto" vira título e texto.
  showNotice(message) {
    if (tapeDone[this.data.role]) return false;
    // Traduz a frase inteira antes de separar título e corpo (js/i18n.js).
    const text = (window.t || String)(String(message || '').trim());
    if (!text) return true;
    // Com o arquivo da missão aberto, a faixa fica no "Leia com calma".
    if (briefingOpen(this.data.role)) return true;
    // Vídeo rodando: nenhum balão por cima dele (a faixa só aparece na vez do jogador).
    if (this.state === 'playing') return true;
    const split = text.match(/^(.{2,40}?)\s+—\s+(.+)$/s);
    const notice = { title: split ? split[1] : '', body: split ? split[2] : text };
    // Dois avisos quase juntos (o salto e a placa da parede ao chegar): o
    // segundo espera o primeiro ser lido, em vez de apagá-lo na hora.
    const now = performance.now();
    if (this.noticeActive() && now - this.notice.shownAt < NOTICE_MIN_MS) {
      this.nextNotice = notice;
      this.notice.until = Math.min(this.notice.until, this.notice.shownAt + NOTICE_MIN_MS);
      return true;
    }
    this.nextNotice = null;
    this.notice = { ...notice, shownAt: now, until: now + NOTICE_MS };
    return true;
  },

  // Este jogador apertou PRONTO: avisa o parceiro (e repete até a fita começar).
  markReady() {
    if (this.state !== 'ready' || this.readySelf) return;
    this.readySelf = true;
    this.lastReadySent = performance.now();
    sendTapeReady(this.data.role);
    window.menuBeep?.();
    this.readyButton.style.display = 'none';
    const other = this.data.role === 'operator' ? 'EXPLORADOR' : 'OPERADOR';
    if (!partnerTapeReady(this.data.role)) {
      this.el.sceneEl.emit('interaction-hint', { text: `✓ VOCÊ ESTÁ PRONTO — Aguardando o ${other} apertar PRONTO.`, tutorial: true });
    }
  },

  // A partida começou (ou o jogador saiu do lobby): o treinamento acaba.
  leftLobby() {
    const coop = window.quantumCoop;
    if (this.data.role === 'solo') return Boolean(coop?.active) || (window.quantumPlayer?.floor ?? 0) !== 0;
    if (!coop?.active) return true;
    if (this.data.role === 'operator') return window.coopOperator?.world?.state?.kind === 'phase';
    return coop.kind !== 'lobby' || (window.quantumPlayer?.floor ?? 0) !== 0;
  },

  tick(time, delta) {
    this.followTape(delta);
    if (time - this.lastTick < TAPE_TICK_MS) return;
    this.lastTick = time;
    if (tapeDone[this.data.role]) return;
    // Só acaba por saída depois de ter começado no lobby (na montagem o
    // estado do duo ainda pode estar chegando).
    if (this.leftLobby()) {
      if (this.seenLobby) this.finish('left');
      return;
    }
    this.seenLobby = true;
    const nowMs = performance.now();
    this.applyBlackout(nowMs);
    if (this.data.role === 'explorer') syncTrainingRoomExit();
    if (partnerSkipped(this.data.role) && !this.partnerSkipNoticed) {
      this.partnerSkipNoticed = true;
      const other = this.data.role === 'operator' ? 'O EXPLORADOR' : 'O OPERADOR';
      this.el.sceneEl.emit('interaction-hint', { text: `${other} PULOU O TUTORIAL — Você pode assistir a fita sozinho ou pular também.`, tutorial: true });
    }
    if (this.state === 'partner' && !waitingFor(this.data.role)) {
      this.state = 'ready';
      window.tutorialSfx('step');
      this.el.sceneEl.emit('interaction-hint', { text: 'TODOS NA SALA — Aperte PRONTO para começar a fita de treinamento.', tutorial: true });
    }
    if (this.state === 'ready') {
      const partnerOk = partnerTapeReady(this.data.role);
      if (partnerOk && !this.partnerNoticed) {
        this.partnerNoticed = true;
        if (!this.readySelf) {
          window.tutorialSfx('step');
          const other = this.data.role === 'operator' ? 'EXPLORADOR' : 'OPERADOR';
          const text = partnerStarted(this.data.role)
            ? `O ${other} JÁ ESTÁ NA FITA — Aperte PRONTO para começar a sua.`
            : `O ${other} ESTÁ PRONTO — Aperte PRONTO para começar a fita.`;
          this.el.sceneEl.emit('interaction-hint', { text, tutorial: true });
        }
      }
      if (this.readySelf && nowMs - this.lastReadySent > READY_RESEND_MS) {
        this.lastReadySent = nowMs;
        sendTapeReady(this.data.role);
      }
      if (this.readySelf && partnerTapeReady(this.data.role)) {
        this.state = 'playing';
        broadcastTape(this.data.role);
        this.bed.pause();
        window.tutorialSfx('step');
      } else {
        this.setPlaying(false);
        this.bed.play().catch(() => {});
        this.drawOverlay(time);
        return;
      }
    }
    if (this.state === 'partner') {
      this.setPlaying(false);
      this.bed.play().catch(() => {});
      this.drawOverlay(time);
      return;
    }

    const now = this.video.currentTime;
    let chapter = this.state === 'waiting' ? this.chapter : this.chapterAt(now);
    // Aparelho lento (tick atrasado) passou do fim de um trecho com comando
    // sem parar: a fita espera nele mesmo assim (o vídeo sai da frente).
    const previous = this.chapter;
    if (this.state === 'playing' && previous?.check && !this.passed.has(previous.check)
      && chapter !== previous && now >= previous.end - PAUSE_EARLY_S) chapter = previous;
    if (chapter !== this.chapter) {
      this.chapter = chapter;
      if (chapter) this.startMeasure();
      // Tudo o que a fita já mostrou até aqui fica aceso (mesmo pulando trechos).
      this.chapters.forEach((c) => { if (c.start <= now + 0.05) [].concat(c.reveal || []).forEach((key) => this.reveal(key)); });
    }
    this.showRepellent(chapter?.reveal === 'repellent' && this.state !== 'done');
    if (this.state === 'playing' && chapter?.check && !this.passed.has(chapter.check) && now >= chapter.end - PAUSE_EARLY_S) {
      // Fim do trecho: a fita para e é a vez do jogador. A medição começa
      // aqui, então nada do que ele fez com o vídeo rodando conta.
      this.state = 'waiting';
      this.video.pause();
      this.startMeasure();
    }
    // O comando só vale na vez do jogador (fita parada, faixa "SUA VEZ").
    if (this.state === 'waiting' && chapter?.check && !this.passed.has(chapter.check)) {
      this.updateMeasure();
      const done = Boolean(TAPE_CHECKS[chapter.check]?.(this.measure));
      if (!done) this.measure.armed = true;
      else if (this.measure.armed || !ARMED_CHECKS.has(chapter.check)) this.pass(chapter);
    }
    if (this.state === 'waiting' && this.passed.has(chapter?.check) && nowMs > this.checkUntil
      && nowMs > (this.holdUntil || 0)) {
      this.state = 'playing';
    }
    if (this.state === 'done') {
      this.finish('tape');
      return;
    }
    // Arquivo da missão aberto: a fita espera o jogador fechar.
    const reading = briefingOpen(this.data.role);
    if (this.state === 'waiting' || reading) this.bed.play().catch(() => {});
    else this.bed.pause();
    this.setPlaying(this.state === 'playing' && !reading);
    this.drawOverlay(time);
  },

  // Faixa "SUA VEZ": aparece quando a fita para e espera o comando, e o ✓
  // quando o jogador cumpre (aí o vídeo volta).
  // Trocou o idioma no menu (js/i18n.js chama em todo componente que tiver).
  i18nRefresh() {
    this.drawSkipLabel?.();
    this.overlayKey = '';
  },

  drawOverlay(time) {
    const checking = performance.now() < this.checkUntil;
    const waiting = this.state === 'waiting' && this.chapter && !this.passed.has(this.chapter.check);
    const blinkOn = Math.floor(time / 450) % 2 === 0;
    const partner = this.state === 'partner';
    const ready = this.state === 'ready';
    const vrMode = this.el.sceneEl.is('vr-mode');
    const partnerOk = ready && partnerTapeReady(this.data.role);
    const code = window.quantumCoop?.code || '';
    const missing = partner ? waitingFor(this.data.role) : null;
    const left = missing === 'ESPECTADOR' ? spectatorSecondsLeft() : 0;
    const reading = briefingOpen(this.data.role) && !checking;
    const notice = this.noticeActive() && !reading && !ready && !partner ? this.notice : null;
    const key = `${notice ? `${notice.title}|${notice.body}` : ''}:${reading}:${ready}:${this.readySelf}:${partnerOk}:${vrMode}:${partner}:${missing}:${left}:${code}:${checking}:${waiting}:${(waiting || partner) && blinkOn}:${waiting ? `${waitText(this.chapter)}|${JSON.stringify(commands(this.chapter))}` : this.checkText}`;
    if (key === this.overlayKey) return;
    this.overlayKey = key;
    const ctx = this.overlayCanvas.getContext('2d');
    const { width, height } = this.overlayCanvas;
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (!waiting && !checking && !partner && !ready && !reading && !notice) {
      this.overlayTexture.needsUpdate = true;
      return;
    }
    // Mesma caixa dos outros aparelhos (js/vhs-ui.js): preta pontilhada,
    // moldura fina branca e texto VT323 de fósforo.
    window.vhsUi.panel(ctx, 0, 0, width, height, { bg: 'rgba(3, 4, 3, 0.9)' });
    if (ready) {
      const other = this.data.role === 'operator' ? 'EXPLORADOR' : 'OPERADOR';
      ctx.fillStyle = blinkOn ? TAPE_GREEN : TAPE_GREEN_DIM;
      ctx.font = tapeFont(40);
      let title = partnerOk ? `O ${other} ESTÁ PRONTO` : 'TODOS NA SALA';
      if (this.readySelf) title = '✓ VOCÊ ESTÁ PRONTO';
      ctx.fillText(title, width / 2, 54, width - 40);
      ctx.fillStyle = TAPE_INK;
      ctx.font = tapeFont(28);
      let line = vrMode ? 'FAÇA A PINÇA (OU GATILHO) PARA FICAR PRONTO' : 'CLIQUE EM PRONTO OU APERTE ENTER';
      if (this.readySelf) line = `AGUARDANDO O ${other} APERTAR PRONTO`;
      ctx.fillText(line, width / 2, 116, width - 40);
      ctx.fillStyle = TAPE_DIM;
      ctx.font = tapeFont(18);
      ctx.fillText(partnerOk ? 'FALTA SÓ VOCÊ — A FITA COMEÇA EM SEGUIDA' : 'A FITA COMEÇA QUANDO OS DOIS APERTAREM PRONTO', width / 2, 166, width - 40);
    } else if (partner) {
      const operator = this.data.role === 'operator';
      ctx.fillStyle = blinkOn ? TAPE_GREEN : TAPE_GREEN_DIM;
      ctx.font = tapeFont(40);
      ctx.fillText(`AGUARDANDO O ${missing || (operator ? 'EXPLORADOR' : 'OPERADOR')}`, width / 2, 54, width - 40);
      ctx.fillStyle = TAPE_INK;
      ctx.font = tapeFont(30);
      let line = operator && code ? `CÓDIGO DA SALA: ${code}` : 'CONECTANDO À SALA...';
      if (missing === 'ESPECTADOR') line = code ? `ABRA espectador.html?sala=${code}` : 'ABRA O espectador.html COM O CÓDIGO';
      ctx.fillText(line, width / 2, 116, width - 40);
      ctx.fillStyle = TAPE_DIM;
      ctx.font = tapeFont(18);
      ctx.fillText(missing === 'ESPECTADOR' ? `A FITA COMEÇA SEM O ESPECTADOR EM ${left} S` : 'A FITA COMEÇA COM OS DOIS JOGADORES E O ESPECTADOR NA SALA', width / 2, 166, width - 40);
    } else if (notice) {
      ctx.fillStyle = TAPE_GREEN;
      ctx.font = tapeFont(34);
      ctx.fillText(notice.title ? this.humanize(notice.title) : 'Aviso', width / 2, 40, width - 40);
      this.drawWrapped(ctx, notice.body, 118, 26, 3);
    } else if (reading) {
      ctx.fillStyle = TAPE_GREEN;
      ctx.font = tapeFont(36);
      ctx.fillText('Leia com calma', width / 2, 32, width - 40);
      this.drawWrapped(ctx, 'A fita espera. Quando terminar, feche:', 74, 22);
      this.drawCommands(ctx, { vr: 'Toque no computador', pc: 'E ou clique' });
    } else if (checking) {
      ctx.fillStyle = TAPE_GREEN;
      ctx.font = tapeFont(72);
      ctx.fillText('✓ Feito!', width / 2, 70);
      ctx.fillStyle = TAPE_INK;
      ctx.font = tapeFont(24);
      ctx.fillText(this.checkText, width / 2, 136, width - 40);
      ctx.fillStyle = TAPE_DIM;
      ctx.font = tapeFont(18);
      ctx.fillText('A fita continua...', width / 2, 172);
    } else {
      const cmd = commands(this.chapter);
      ctx.fillStyle = blinkOn ? TAPE_GREEN : TAPE_GREEN_DIM;
      if (cmd) {
        // O que fazer e, embaixo, como fazer no VR e no PC.
        ctx.font = tapeFont(36);
        ctx.fillText('▶ Sua vez', width / 2, 32);
        this.drawWrapped(ctx, waitText(this.chapter), 74, 22);
        this.drawCommands(ctx, cmd);
      } else {
        ctx.font = tapeFont(64);
        ctx.fillText('▶ Sua vez', width / 2, 62);
        ctx.fillStyle = TAPE_INK;
        ctx.font = tapeFont(26);
        ctx.fillText(waitText(this.chapter), width / 2, 128, width - 40);
        ctx.fillStyle = TAPE_DIM;
        ctx.font = tapeFont(18);
        ctx.fillText('A fita espera você', width / 2, 168);
      }
    }
    this.overlayTexture.needsUpdate = true;
  },

  // Texto em até duas linhas centradas em y (sem espremer frases longas).
  noticeActive() {
    const now = performance.now();
    // Com o vídeo rodando a faixa fica vazia: aviso antigo não volta depois.
    if (this.state === 'playing') {
      this.notice = null;
      this.nextNotice = null;
      return false;
    }
    if (this.nextNotice && (!this.notice || now >= this.notice.until)) {
      this.notice = { ...this.nextNotice, shownAt: now, until: now + NOTICE_MS };
      this.nextNotice = null;
    }
    return Boolean(this.notice && now < this.notice.until);
  },

  // "SALTO DE FASE" vira "Salto de fase" (o título dos avisos vem em caixa alta).
  humanize(title) {
    const lower = title.toLocaleLowerCase('pt-BR');
    return lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1);
  },

  drawWrapped(ctx, text, y, size, maxLines = 2) {
    const { width } = this.overlayCanvas;
    ctx.fillStyle = TAPE_INK;
    ctx.font = tapeFont(size);
    const max = width - 48;
    const words = (window.t || String)(text).split(' ');
    const lines = [''];
    words.forEach((word) => {
      const line = lines[lines.length - 1];
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > max && line && lines.length < maxLines) lines.push(word);
      else lines[lines.length - 1] = next;
    });
    const gap = size + 4;
    lines.forEach((line, index) => ctx.fillText(line, width / 2, y + (index - (lines.length - 1) / 2) * gap, max));
  },

  // Como fazer, no VR e no PC: duas tarjas, uma embaixo da outra.
  drawCommands(ctx, cmd, label = '') {
    const { width } = this.overlayCanvas;
    const rows = [['VR', cmd.vr], ['PC', cmd.pc]];
    const rowHeight = 34;
    const top = 112;
    const left = 40;
    const boxWidth = width - left * 2;
    if (label) {
      ctx.fillStyle = TAPE_DIM;
      ctx.font = tapeFont(16);
      ctx.fillText(label, width / 2, top - 8);
    }
    rows.forEach(([tag, text], index) => {
      const y = top + index * (rowHeight + 6);
      // Tarja de terminal: [VR] / [PC] em verde e o comando ao lado, moldura fina.
      ctx.fillStyle = 'rgba(233, 240, 220, 0.05)';
      ctx.fillRect(left, y, boxWidth, rowHeight);
      ctx.strokeStyle = 'rgba(233, 240, 220, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(left + 0.5, y + 0.5, boxWidth - 1, rowHeight - 1);
      ctx.beginPath();
      ctx.moveTo(left + 64.5, y);
      ctx.lineTo(left + 64.5, y + rowHeight);
      ctx.stroke();
      ctx.fillStyle = TAPE_GREEN;
      ctx.font = tapeFont(22);
      ctx.fillText(`[${tag}]`, left + 32, y + rowHeight / 2 + 1);
      ctx.fillStyle = TAPE_INK;
      ctx.font = tapeFont(22);
      ctx.fillText(text, left + 64 + (boxWidth - 64) / 2, y + rowHeight / 2 + 1, boxWidth - 80);
    });
  },

  setPlaying(on) {
    if (!on) {
      if (!this.video.paused) this.video.pause();
      return;
    }
    if (!this.video.paused || this.state === 'done') return;
    this.video.muted = false;
    this.video.play().catch(() => {
      // Sem gesto ainda: toca muda até o próximo clique/toque.
      this.video.muted = true;
      this.video.play().catch(() => {});
    });
  },
});

// Começa o treinamento do papel: a fita presa à câmera do jogador e a sala no
// escuro. Pode ser chamada várias vezes (só monta uma vez por página e não volta
// depois que a fita acabou). ?tutorial=pular deixa a sala como ela é.
// Placas de texto do lobby solo (lobby-content.js), fora o notebook do briefing.
function hideSoloSigns() {
  document.querySelectorAll('[terminal-panel]').forEach((el) => {
    if (!el.closest('[lobby-computer]')) el.object3D.visible = false;
  });
}

// Single player: a fita começa quando o jogador chega ao lobby num jogo novo
// (ainda sem os três instrumentos; na volta da vitória ele já tem todos).
function mountSoloTape() {
  const player = window.quantumPlayer;
  if (window.quantumCoop?.active || !player?.active || (player.floor ?? 0) !== 0) return;
  const gear = player.gear || {};
  if (gear.qlink && gear.visor && gear.qps) return;
  window.mountTrainingTape('solo');
}
function bindSoloTape() {
  const scene = document.querySelector('a-scene');
  if (!scene) return;
  scene.addEventListener('lobby-entered', () => window.setTimeout(mountSoloTape, 0));
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindSoloTape);
else bindSoloTape();

window.mountTrainingTape = function mountTrainingTape(role) {
  if (!TRAINING_TAPES[role] || tapeDone[role]) return null;
  if (new URLSearchParams(location.search).get('tutorial') === 'pular') {
    broadcastSkip(role);
    return null;
  }
  const camera = document.getElementById('head');
  if (!camera) return null;
  const existing = camera.querySelector(':scope > [training-tape]');
  if (existing) return existing;
  const tape = document.createElement('a-entity');
  tape.setAttribute('training-tape', { role });
  camera.appendChild(tape);
  return tape;
};
