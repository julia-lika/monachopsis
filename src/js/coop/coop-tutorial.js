// Tutorial do duo: legendas curtas na parte de baixo da tela (a mesma legenda
// das dicas, canvas-text style: subtitle), no momento certo: quando o jogador
// chega perto (ou olha) para a peça que a dica explica. Elas reaparecem toda
// vez que ele volta a chegar perto (com um intervalo mínimo por peça) e param
// de vez quando a partida começa (o explorador entra na primeira fase).
// Cada peça em que o operador chega perto conta como EXAMINADA: o explorador
// só sai do lobby quando o operador examina todas (coop-host.js setExamined).
// A primeira dica de cada papel (andar no lugar no VR, andar pela sala) sai
// de phase-zero.js quando o jogo começa; daqui vêm as seguintes.
//
// Operador: QPS (duo completo), mesa/telão, porta do corredor, painel da
// porta, botão de varredura e microfone. Explorador: Q-LINK, visor, a saída do
// lobby e o rádio.
//
// Cada dica emite `interaction-hint` com `tutorial: true`: phase-zero.js segura
// a legenda por alguns segundos (os avisos comuns esperam a vez). Entre uma
// dica e outra há um intervalo, para dar tempo de ler.
//
// OBJETIVOS do operador (na mesma legenda): durante a partida, diz o que ele
// precisa fazer AGORA, pela ordem de urgência: partygoer com a porta aberta,
// explorador preso na jaula, cerco ou corte da IA a caminho, segurar a porta,
// parede nova da IA, limbo e o começo de cada fase. Os urgentes repetem a cada
// poucos segundos com a contagem atualizada; enquanto um objetivo urgente está
// na tela, as dicas do tutorial esperam.
import { OBJECTIVE_TEXT, TUTORIAL_TEXT, missingText } from '../content/coop-guide-content.js?v=festa1';

const CHECK_MS = 250;
// Intervalo entre duas dicas do tutorial (a primeira conta a partir do começo).
const GAP_MS = 8000;
// Dica que reaparece (o jogador voltou para perto da peça): intervalo menor
// entre dicas e um mínimo por peça, para não repetir ao ficar na borda.
const REPEAT_GAP_MS = 3000;
const STEP_COOLDOWN_MS = 20000;
// Duo completo: se o operador não for até o QPS, a dica aparece mesmo assim.
const QPS_FALLBACK_MS = 16000;
// Explorador: a dica do rádio vem depois da dica de andar.
const VOICE_AFTER_MS = 12000;
// Objetivo urgente: repete com a contagem atualizada a cada tanto.
const OBJECTIVE_REPEAT_MS = 4000;
// Abaixo disto (s até a sanidade zerar), o objetivo vira guiar direto para a saída.
const LOW_TIME_S = 30;
// Aviso de sanidade (operador e explorador): a cada tanto durante a fase.
const SANITY_NOTICE_MS = 20000;
// Parede nova da IA: vale como objetivo por estes segundos depois de fechar.
const WALLED_FOR_MS = 7000;
// Começo de fase: o objetivo aparece nos primeiros segundos.
const PHASE_INTRO_S = 12;
// Tempo que a porta precisa ficar fechada (igual a operator-corridor.js).
const DOOR_HOLD_S = 10;

const head = new THREE.Vector3();
const forward = new THREE.Vector3();
const target = new THREE.Vector3();
const toTarget = new THREE.Vector3();

function scene() {
  return document.querySelector('a-scene');
}

function vr() {
  return Boolean(scene()?.is('vr-mode'));
}

// Cabeça de verdade (VR ou desktop): a do xr-hands, que lê a pose do óculos.
// O #player-head só recebe a posição (nunca gira), então olhar para uma peça
// não contava: só chegar perto.
function headPose() {
  const tracked = document.querySelector('[xr-hands]')?.components['xr-hands']?.head;
  if (tracked?.world && tracked.forward?.lengthSq() > 1e-6) {
    head.copy(tracked.world);
    forward.copy(tracked.forward).normalize();
    return true;
  }
  const camera = document.getElementById('head');
  if (!camera) return false;
  camera.object3D.getWorldPosition(head);
  camera.object3D.getWorldDirection(forward).negate();
  return true;
}

function worldOf(object3D, y) {
  object3D.getWorldPosition(target);
  if (y !== undefined) target.y = y;
  return target;
}

// Distância no chão (sem a altura) da cabeça até a peça.
function near(object3D, radius) {
  if (!object3D) return false;
  const p = worldOf(object3D);
  return Math.hypot(p.x - head.x, p.z - head.z) < radius;
}

// Olhando para a peça (até `range` metros). `y` troca a altura do alvo.
function looking(object3D, range, y, cone = 0.9) {
  if (!object3D) return false;
  const p = worldOf(object3D, y);
  const distance = p.distanceTo(head);
  if (distance > range) return false;
  return toTarget.copy(p).sub(head).normalize().dot(forward) > cone;
}

function pick(text) {
  return typeof text === 'string' ? text : text[vr() ? 'vr' : 'pc'];
}

// Passos do operador, na ordem de prioridade. `when` diz se é o momento.
const OPERATOR_STEPS = [
  {
    id: 'qps',
    skip: () => window.quantumPlayer?.qpsLinked,
    when: (ctx) => near(document.querySelector('[data-item="qps"]')?.object3D, 1.8),
    // Se ele não for até o QPS, a dica aparece uma vez mesmo assim.
    fallback: (ctx) => ctx.elapsed > QPS_FALLBACK_MS,
  },
  {
    id: 'desk',
    // No duo completo, só depois de ligar o mapa (antes disso vale a dica do QPS).
    when: (ctx) => window.quantumPlayer?.qpsLinked
      && (near(ctx.computer, 1.6) || looking(ctx.lobby?.monitor?.object3D, 4.5)),
  },
  {
    id: 'door',
    when: (ctx) => ctx.door && (near(ctx.door, 2.6) || looking(ctx.door, 5.5, 1.1, 0.93)),
  },
  {
    id: 'panel',
    when: (ctx) => near(ctx.corridor?.panel?.object3D, 1.6),
  },
  {
    id: 'scan',
    when: (ctx) => near(ctx.lobby?.station?.object3D, 2) || looking(ctx.lobby?.button?.object3D, 3.5),
  },
  {
    id: 'mic',
    when: (ctx) => near(ctx.lobby?.mic?.object3D, 1.3),
  },
];

const inExplorerLobby = () => window.quantumPlayer?.floor === 0 && window.quantumCoop?.kind === 'lobby';

const EXPLORER_STEPS = [
  {
    id: 'qlink',
    when: () => inExplorerLobby() && near(document.querySelector('[data-item="qlink"]')?.object3D, 1.5),
  },
  {
    id: 'visor',
    when: () => inExplorerLobby() && near(document.querySelector('[data-item="visor"]')?.object3D, 1.5),
  },
  {
    id: 'exit',
    when: () => inExplorerLobby() && near(document.getElementById('stairs')?.object3D, 2.6),
  },
  {
    id: 'voice',
    skip: () => window.quantumCoop?.kind === 'arrival',
    when: () => false,
    fallback: (ctx) => ctx.elapsed > VOICE_AFTER_MS,
  },
];

// Objetivo do operador agora, ou null. `urgent`: repete e segura o tutorial.
function operatorObjective(now) {
  const host = window.coopOperator;
  const state = host?.world?.state;
  if (!host?.connected?.() || !state) return null;
  const limbo = host.limbo;
  if (limbo?.state === 'playing') {
    return { key: 'limbo', urgent: true, text: OBJECTIVE_TEXT.limbo({ left: limbo.left ?? 60 }) };
  }
  if (state.kind !== 'phase' || !host.playing()) return null;
  const corridor = document.getElementById('operator-corridor')?.components['operator-corridor'];
  const monster = corridor && !corridor.repelled && (corridor.monsterState === 'coming' || corridor.monsterState === 'door');
  if (monster && !corridor.doorClosed) {
    const energy = corridor.energy();
    return { key: 'monster-open', urgent: true, text: OBJECTIVE_TEXT.monsterOpen({ energy: energy === null || energy >= 1 }) };
  }
  const cooldown = Math.ceil(host.scanCooldown() / 1000);
  const vr = Boolean(scene()?.is('vr-mode'));
  if (state.cage) {
    return { key: 'caged', urgent: true, text: OBJECTIVE_TEXT.caged({ label: state.cage.label || '?', cooldown, vr }) };
  }
  const pending = state.pending[0];
  if (pending) {
    const seconds = Math.max(0, Math.ceil((pending.at - now) / 1000));
    const text = pending.kind === 'cage'
      ? OBJECTIVE_TEXT.cageSoon({ label: pending.label, seconds, cooldown })
      : OBJECTIVE_TEXT.blockSoon({ label: pending.label, seconds, cooldown });
    return { key: `${pending.kind}:${pending.since}`, urgent: true, text };
  }
  if (monster) {
    const held = corridor.closedSince === null ? 0 : (now - corridor.closedSince) / 1000;
    return { key: 'monster-hold', urgent: true, text: OBJECTIVE_TEXT.monsterHold({ left: Math.max(0, Math.ceil(DOOR_HOLD_S - held)) }) };
  }
  // Sanidade acabando: o tempo para achar a porta está no fim.
  const left = host.explorerTimeLeft;
  if (Number.isFinite(left) && left < LOW_TIME_S) {
    return { key: 'low-time', urgent: true, text: OBJECTIVE_TEXT.lowTime({ left }) };
  }
  const wall = state.aiWalls.at(-1);
  if (wall?.since != null && now - wall.since < WALLED_FOR_MS) {
    return { key: `walled:${wall.since}`, urgent: false, text: OBJECTIVE_TEXT.walled({ label: wall.label }) };
  }
  if (host.world.phaseSeconds(now) < PHASE_INTRO_S) {
    return { key: `phase:${state.floor}`, urgent: false, text: OBJECTIVE_TEXT.phase({ floor: state.floor, phases: state.phases }) };
  }
  return null;
}

// Onde fica cada peça da sala do operador (para a seta das que faltam).
function stepTarget(id, ctx) {
  if (id === 'qps') return document.querySelector('[data-item="qps"]')?.object3D;
  if (id === 'desk') return ctx.computer || ctx.lobby?.monitor?.object3D;
  if (id === 'door') return ctx.door;
  if (id === 'panel') return ctx.corridor?.panel?.object3D;
  if (id === 'scan') return ctx.lobby?.station?.object3D;
  if (id === 'mic') return ctx.lobby?.mic?.object3D;
  return null;
}

// A lista do que falta volta à legenda de tempos em tempos.
const MISSING_REPEAT_MS = 15000;
// Altura das setas amarelas (abaixo do teto de 2,8 m).
const ARROW_Y = 2.2;

AFRAME.registerComponent('coop-tutorial', {
  init() {
    this.objectiveKey = null;
    this.objectiveAt = 0;
    this.sanityNoticeAt = null;
    this.objectivesSeen = new Set();
    // Por dica: `armed` = pode aparecer (o jogador saiu de perto desde a
    // última vez), `at` = quando apareceu, `fallback` = a versão por tempo já saiu.
    this.steps = {};
    // Peças da sala que o operador já examinou (chegou perto ou olhou).
    this.examined = new Set();
    this.near = new Set();
    this.examinedSent = '';
    this.stopped = false;
    this.startedAt = null;
    this.lastShown = 0;
    this.lastCheck = 0;
    this.doorMarker = new THREE.Object3D();
    this.arrows = new Map();
    this.missingAt = -Infinity;
  },

  remove() {
    this.arrows.forEach((arrow) => {
      arrow.parent?.remove(arrow);
      arrow.geometry.dispose();
    });
    this.arrows.clear();
    this.arrowMaterial?.dispose();
  },

  // Seta amarela girando em cima de cada peça que o operador ainda não olhou.
  updateArrows(missing, ctx, now) {
    const scene = this.el.sceneEl.object3D;
    // No treinamento imersivo (training-tape.js), as peças ainda no escuro ficam sem seta.
    const pending = new Set((missing || []).filter((id) => !window.trainingBlackout?.hides?.(id)));
    this.arrows.forEach((arrow, id) => { arrow.visible = pending.has(id); });
    if (!ctx) return;
    pending.forEach((id) => {
      const object3D = stepTarget(id, ctx);
      if (!object3D) return;
      let arrow = this.arrows.get(id);
      if (!arrow) {
        if (!this.arrowMaterial) {
          this.arrowMaterial = new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.9, toneMapped: false, depthTest: false });
        }
        // Cone de ponta para baixo.
        arrow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), this.arrowMaterial);
        arrow.rotation.x = Math.PI;
        arrow.renderOrder = 10;
        arrow.name = `examinar-${id}`;
        scene.add(arrow);
        this.arrows.set(id, arrow);
      }
      object3D.getWorldPosition(target);
      arrow.position.set(target.x, ARROW_Y + Math.sin(now / 260) * 0.06, target.z);
      arrow.rotation.y = now / 600;
      arrow.visible = true;
    });
  },

  // Contexto do operador: o telão, o totem e o mic (operator-lobby.js), o
  // notebook e a porta/painel do corredor (operator-corridor.js).
  operatorContext() {
    const lobby = document.getElementById('operator-lobby')?.components['operator-lobby'];
    if (!lobby || lobby.data.guest || !lobby.el.object3D.visible) return null;
    const corridor = document.getElementById('operator-corridor')?.components['operator-corridor'];
    const placed = corridor?.placed && corridor.layout;
    if (placed) {
      // Meio do vão da porta, do lado da sala.
      this.doorMarker.position.set(corridor.layout.doorX, 1.1, corridor.layout.z0);
      this.doorMarker.updateMatrixWorld(true);
    }
    return {
      lobby,
      corridor: placed ? corridor : null,
      door: placed ? this.doorMarker : null,
      computer: document.querySelector('[lobby-computer]')?.object3D,
    };
  },

  tick(time) {
    if (time - this.lastCheck < CHECK_MS) return;
    this.lastCheck = time;
    const coop = window.quantumCoop;
    const player = window.quantumPlayer;
    if (!coop?.active || !player?.active) return;
    const now = performance.now();
    // A primeira dica (a de andar) sai de phase-zero.js quando o jogo começa.
    if (this.startedAt === null) {
      this.startedAt = now;
      this.lastShown = now;
      return;
    }
    const operator = coop.role === 'operator';
    // Objetivos do operador: valem antes das dicas do tutorial.
    if (operator && this.showObjective(now)) return;
    this.showSanityNotice(now, operator);
    // A partida começou (o explorador entrou na primeira fase): fim do tutorial.
    if (!this.stopped && (operator ? window.coopOperator?.world?.state?.kind === 'phase' : coop.kind === 'phase')) this.stopped = true;
    if (this.stopped || !headPose()) {
      this.updateArrows(null);
      return;
    }
    let ctx;
    if (operator) {
      if (player.floor !== 0) {
        this.updateArrows(null);
        return;
      }
      ctx = this.operatorContext();
      if (!ctx) {
        this.updateArrows(null);
        return;
      }
    } else {
      ctx = {};
    }
    ctx.elapsed = now - this.startedAt;
    const steps = operator ? OPERATOR_STEPS : EXPLORER_STEPS;
    let chosen = null;
    let byTime = false;
    steps.forEach((item) => {
      const state = this.steps[item.id] || (this.steps[item.id] = { armed: true, at: -Infinity, fallback: false });
      // QPS já conectado (ou o slice, que já vem com ele) vale como examinado.
      if (operator && item.id === 'qps' && item.skip?.()) this.examined.add(item.id);
      if (item.skip?.()) return;
      const inside = item.when(ctx);
      if (operator && inside) this.examined.add(item.id);
      // Perto agora (training-tape.js: o passo da fita só conta com ele lá).
      if (inside) this.near.add(item.id);
      else this.near.delete(item.id);
      // Saiu de perto: a dica pode voltar na próxima vez que ele chegar.
      if (!inside) {
        state.armed = true;
        if (!chosen && !state.fallback && state.at === -Infinity && item.fallback?.(ctx)) {
          chosen = item;
          byTime = true;
        }
        return;
      }
      if (!chosen && state.armed && now - state.at >= STEP_COOLDOWN_MS) chosen = item;
    });
    const progress = operator ? this.syncExamined(now) : null;
    if (operator) this.updateArrows(progress && !progress.ok ? progress.missing : null, ctx, now);
    // Lembrete do que falta, quando nenhuma dica nova sai.
    // No escuro do treinamento imersivo quem guia é a fita: sem o lembrete das setas.
    const dark = Boolean(window.trainingBlackout?.active?.());
    if (!dark && progress && !progress.ok && !chosen && now - this.missingAt >= MISSING_REPEAT_MS && now - this.lastShown >= GAP_MS) {
      this.showMissing(progress, now);
      return;
    }
    if (!chosen) return;
    const state = this.steps[chosen.id];
    // A primeira vez de cada dica respeita o intervalo longo; as que voltam, o curto.
    const gap = state.at === -Infinity ? GAP_MS : REPEAT_GAP_MS;
    if (now - this.lastShown < gap) return;
    const firstTime = state.at === -Infinity;
    state.armed = false;
    state.at = now;
    if (byTime) state.fallback = true;
    this.lastShown = now;
    // Operador: a dica diz quanto da sala falta examinar para liberar o explorador.
    // Cada pedaço é traduzido sozinho (i18n.js casa a frase inteira: com o
    // "(falta: ...)" colado no fim, a frase da dica não era achada e só a lista
    // virava inglês, misturando os dois idiomas).
    const tr = (value) => (window.t ? window.t(value) : value);
    const tail = progress && !progress.ok && progress.missing.length
      ? ` ${tr('(falta: {})').replace('{}', progress.missing.map((id) => tr(missingText([id]))).join(', '))}`
      : '';
    const entry = TUTORIAL_TEXT[chosen.id];
    const text = tr(typeof entry === 'function' ? entry(Boolean(coop.examined?.ok)) : pick(entry));
    this.el.sceneEl.emit('interaction-hint', { text: `${text}${tail}`, tutorial: true });
    // Passo novo do tutorial: o som atari (training-tape.js), só na primeira vez.
    // Com a fita na tela (ou esperando começar) quem toca os sons é ela.
    if (firstTime && !document.querySelector('[training-tape]')) window.tutorialSfx?.('step');
  },

  // Manda ao host quantas peças o operador já examinou. Ao completar, avisa.
  syncExamined(now = performance.now()) {
    const host = window.coopOperator;
    const total = OPERATOR_STEPS.length;
    const done = OPERATOR_STEPS.filter((item) => this.examined.has(item.id)).length;
    const missing = OPERATOR_STEPS.filter((item) => !this.examined.has(item.id)).map((item) => item.id);
    // Liberado pelo host (inclusive ?tutorial=pular): nada mais falta.
    const ok = done >= total || Boolean(host?.examined?.ok);
    const progress = { done, total, ok, missing: ok ? [] : missing };
    const key = `${done}/${total}:${missing.join()}`;
    if (host?.setExamined && key !== this.examinedSent) {
      const first = this.examinedSent === '';
      this.examinedSent = key;
      // Sem som aqui: o som de passo cumprido é só da fita de treinamento
      // (training-tape.js), quando o passo atual dela é concluído.
      this.doneCount = done;
      host.setExamined(done, total, missing);
      if (done >= total) {
        this.lastShown = now;
        this.el.sceneEl.emit('interaction-hint', { text: TUTORIAL_TEXT.examined, tutorial: true });
      } else if (!first) {
        // Mais uma peça vista: a dica dela sai com o que ainda falta, e o
        // lembrete volta logo depois.
        this.missingAt = now - MISSING_REPEAT_MS + GAP_MS;
      }
    }
    return progress;
  },

  showMissing(progress, now) {
    this.missingAt = now;
    this.lastShown = now;
    this.el.sceneEl.emit('interaction-hint', { text: TUTORIAL_TEXT.missing(progress), tutorial: true });
  },

  // A cada 20 s de fase: quanta sanidade o explorador tem e quanto tempo isso
  // dá no ritmo de agora (phase-zero.js estima; o operador recebe pela rede).
  // Para o operador, na terceira pessoa; para o explorador, na segunda.
  showSanityNotice(now, operator) {
    const host = window.coopOperator;
    const inPhase = operator
      ? host?.world?.state?.kind === 'phase' && host.playing()
      : window.quantumCoop?.kind === 'phase' && (window.quantumPlayer?.floor ?? 0) > 0;
    const sanity = operator ? host?.explorerSanity : window.quantumPlayer?.sanityNow;
    const left = operator ? host?.explorerTimeLeft : window.quantumPlayer?.timeLeft;
    if (!inPhase || window.quantumCoop?.over) {
      this.sanityNoticeAt = null;
      return;
    }
    // A primeira vem 20 s depois de a fase começar (fase nova recomeça a conta).
    const floor = operator ? host.world.state.floor : window.quantumPlayer?.floor;
    if (this.sanityNoticeAt === null || this.sanityNoticeFloor !== floor) {
      this.sanityNoticeAt = now;
      this.sanityNoticeFloor = floor;
    }
    if (now - this.sanityNoticeAt < SANITY_NOTICE_MS || !Number.isFinite(left)) return;
    const percent = Math.round(Number.isFinite(sanity) ? sanity : 0);
    this.sanityNoticeAt = now;
    this.lastShown = now;
    const text = (operator ? OBJECTIVE_TEXT.sanityNotice : OBJECTIVE_TEXT.explorerSanityNotice)({ sanity: percent, left });
    this.el.sceneEl.emit('interaction-hint', { text, urgent: true });
  },

  // Mostra (ou repete) o objetivo do momento. Devolve true enquanto houver um
  // objetivo urgente: o tutorial espera a vez.
  showObjective(now) {
    const objective = operatorObjective(now);
    if (!objective) {
      this.objectiveKey = null;
      return false;
    }
    const changed = objective.key !== this.objectiveKey;
    const repeat = objective.urgent && now - this.objectiveAt >= OBJECTIVE_REPEAT_MS;
    // Os não urgentes (parede nova, começo de fase) saem uma vez só.
    if ((changed && (objective.urgent || !this.objectivesSeen.has(objective.key))) || repeat) {
      this.objectiveKey = objective.key;
      this.objectiveAt = now;
      this.objectivesSeen.add(objective.key);
      this.lastShown = now;
      this.el.sceneEl.emit('interaction-hint', { text: objective.text, urgent: true, objective: true });
    }
    return objective.urgent;
  },
});

// Um tutorial por página, preso à cena.
function attach() {
  const el = scene();
  if (!el || el.querySelector('[coop-tutorial]')) return;
  const entity = document.createElement('a-entity');
  entity.setAttribute('coop-tutorial', '');
  el.appendChild(entity);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attach);
else attach();
