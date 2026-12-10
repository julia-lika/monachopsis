// Tutorial do duo: legendas curtas na parte de baixo da tela (a mesma legenda
// das dicas, canvas-text style: subtitle), que aparecem uma vez cada, no
// momento certo: quando o jogador chega perto (ou olha) para a peça que a dica
// explica. A primeira dica de cada papel (andar no lugar no VR, andar pela
// sala) sai de phase-zero.js quando o jogo começa; daqui vêm as seguintes.
//
// Operador: QPS (duo completo), mesa/telão, porta do corredor, painel da
// porta, botão de varredura e microfone. Explorador: o rádio.
//
// Cada dica emite `interaction-hint` com `tutorial: true`: phase-zero.js segura
// a legenda por alguns segundos (os avisos comuns esperam a vez). Entre uma
// dica e outra há um intervalo, para dar tempo de ler.
import { TUTORIAL_TEXT } from '../content/coop-guide-content.js?v=tutorial1';

const CHECK_MS = 250;
// Intervalo entre duas dicas do tutorial (a primeira conta a partir do começo).
const GAP_MS = 8000;
// Duo completo: se o operador não for até o QPS, a dica aparece mesmo assim.
const QPS_FALLBACK_MS = 16000;
// Explorador: a dica do rádio vem depois da dica de andar.
const VOICE_AFTER_MS = 12000;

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

function headPose() {
  const el = document.getElementById('player-head');
  if (!el) return false;
  el.object3D.getWorldPosition(head);
  el.object3D.getWorldDirection(forward).negate();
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
    skip: () => window.quantumCoop?.slice || window.quantumPlayer?.qpsLinked,
    when: (ctx) => near(document.querySelector('[data-item="qps"]')?.object3D, 1.8) || ctx.elapsed > QPS_FALLBACK_MS,
  },
  {
    id: 'desk',
    // No duo completo, só depois de ligar o mapa (antes disso vale a dica do QPS).
    when: (ctx) => (window.quantumCoop?.slice || window.quantumPlayer?.qpsLinked)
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

const EXPLORER_STEPS = [
  {
    id: 'voice',
    skip: () => window.quantumCoop?.kind === 'arrival',
    when: (ctx) => ctx.elapsed > VOICE_AFTER_MS,
  },
];

AFRAME.registerComponent('coop-tutorial', {
  init() {
    this.done = new Set();
    this.startedAt = null;
    this.lastShown = 0;
    this.lastCheck = 0;
    this.doorMarker = new THREE.Object3D();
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
    if (now - this.lastShown < GAP_MS || !headPose()) return;
    const operator = coop.role === 'operator';
    let ctx;
    if (operator) {
      if (player.floor !== 0) return;
      ctx = this.operatorContext();
      if (!ctx) return;
    } else {
      ctx = {};
    }
    ctx.elapsed = now - this.startedAt;
    const steps = operator ? OPERATOR_STEPS : EXPLORER_STEPS;
    const step = steps.find((item) => !this.done.has(item.id) && !item.skip?.() && item.when(ctx));
    if (!step) return;
    this.done.add(step.id);
    this.lastShown = now;
    this.el.sceneEl.emit('interaction-hint', { text: pick(TUTORIAL_TEXT[step.id]), tutorial: true });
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
