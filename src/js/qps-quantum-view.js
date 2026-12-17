// Camada visual do QPS: como os 12 qubits sortearam o andar, explicado para
// quem não sabe nada de quântica. SÓ DESENHA: não gera mapa, não mede, não
// altera qubits. Recebe de js/components/qps-map.js (solo) e de
// js/coop/operator-lobby.js (telão do operador) o bit de cada região e
// devolve os retângulos clicáveis (desktop: apontar uma área).
//
// A ideia, sem jargão: cada área do andar tem um qubit, que é como uma moeda
// girando. Quando o andar nasceu, as 12 moedas foram medidas UMA vez e pararam
// em 0 ou 1: 0 = corredores, 1 = sala aberta. Depois disso não mudam mais.
// Na tela fica só o mapa com cada área pintada (verde-água = corredores,
// âmbar = sala aberta) e uma frase. Andar novo: as áreas se pintam uma por uma
// (replay do sorteio, toca uma vez e para), para ninguém achar que a medição
// é contínua.

export const QUBITS = 12;
export const REGION_COLS = 3;
// Replay: as moedas girando ("?") e depois parando uma por uma.
export const SPIN_MS = 900;
export const REVEAL_MS = 2400;

// Cores: 0 (corredores) = verde-água, 1 (sala aberta) = âmbar, as mesmas do
// quadro de qubits (qubit-board.js), nos qubits e nas áreas do mapa.
export const BIT_STYLE = {
  0: { main: '#4fe8d4', label: 'CORREDORES' },
  1: { main: '#ffb23f', label: 'SALA ABERTA' },
};
// Cor de uma área ainda não sorteada no replay.
const UNKNOWN = { main: 'rgba(233, 240, 220, 0.5)', label: '' };

const MONO = 'VT323, "Courier New", ui-monospace, monospace';
const INK = '#e9f0dc';

// ---------------------------------------------------------------- lógica pura

// Onde o replay está. elapsed: ms desde o começo (null = sem replay: resultado).
// phase 'spin': todas girando; 'reveal': param uma por uma; 'done': resultado.
export function replayAt(elapsed) {
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= SPIN_MS + REVEAL_MS) {
    return { phase: 'done', progress: 1 };
  }
  if (elapsed < SPIN_MS) return { phase: 'spin', progress: elapsed / SPIN_MS };
  return { phase: 'reveal', progress: (elapsed - SPIN_MS) / REVEAL_MS };
}

// O qubit já parou neste ponto do replay? Da esquerda para a direita.
export function isRevealed(timeline, q) {
  if (timeline.phase === 'done') return true;
  if (timeline.phase === 'spin') return false;
  return q < Math.floor(timeline.progress * (QUBITS + 1));
}

// Quem está em foco: cursor > qubit fixado > região onde o jogador está.
export function pickFocus({ hover = null, pinned = null, here = null } = {}) {
  if (hover !== null && hover !== undefined) return { qubit: hover, source: 'hover' };
  if (pinned !== null && pinned !== undefined) return { qubit: pinned, source: 'pinned' };
  if (here !== null && here !== undefined) return { qubit: here, source: 'here' };
  return { qubit: null, source: null };
}

// Qual retângulo clicável está sob o ponto (o último desenhado vence).
export function hitTest(hits, x, y) {
  for (let i = hits.length - 1; i >= 0; i -= 1) {
    const h = hits[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

export function regionAtCell(regions, x, z) {
  return regions.find((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) || null;
}

// A única frase do QPS e do telão: fixa, não muda durante o jogo. O banco
// gravado (data/quantum-bank.json) vem de execuções num QPU da IBM.
export const MEASURED_LINE = 'TUDO FOI MEDIDO ANTES, NUM COMPUTADOR QUÂNTICO.';

// ------------------------------------------------- telão do operador (duo)

// As regiões do andar do duo (coop-world: listRegions + rótulo A1..C4) com o
// bit medido de cada uma, lido do bitstring do andar. Sem 12 bits válidos: null.
export function regionsWithBits(regions, bitstring) {
  const bits = [...String(bitstring ?? '')];
  if (bits.length !== QUBITS || bits.some((b) => b !== '0' && b !== '1')) return null;
  if (!Array.isArray(regions) || regions.length !== QUBITS) return null;
  return { bits, regions: regions.map((r) => ({ ...r, bit: Number(bits[r.qubit]) })) };
}

// ------------------------------------------------------------------- desenho

function font(px) {
  return `${Math.round(px)}px ${MONO}`;
}

// Quebra o texto (já traduzido) em linhas que cabem em maxWidth.
function wrapText(ctx, text, maxWidth) {
  const translate = (typeof globalThis.t === 'function' ? globalThis.t : String);
  const lines = [];
  let line = '';
  String(translate(String(text))).split(/\s+/).forEach((word) => {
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

// QPS do solo: a frase fixa em cima do mapa. Clicar nela reprisa o sorteio
// (as áreas se pintando). Devolve onde termina.
export function drawMeasuredLine(ctx, { x, y, w, hits }) {
  ctx.save();
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = font(26);
  ctx.fillStyle = INK;
  wrapText(ctx, MEASURED_LINE, w).slice(0, 1).forEach((part) => ctx.fillText(part, x, y));
  ctx.restore();
  if (hits) hits.push({ type: 'replay', x, y: y - 4, w, h: 34 });
  return y + 30;
}

// Cada área do mapa pintada de leve com a cor do seu bit (cinza enquanto o
// replay não chegou nela). A área em foco fica com o contorno forte.
// labelOf: rótulo fixo de cada área (o telão usa A1..C4, na cor da área).
export function drawRegionOverlay(ctx, { regions, left, top, cell, focus, timeline, hits, labelOf = null }) {
  ctx.save();
  regions.forEach((r) => {
    const rx = left + r.minX * cell;
    const ry = top + r.minZ * cell;
    const rw = (r.maxX - r.minX + 1) * cell;
    const rh = (r.maxZ - r.minZ + 1) * cell;
    const style = isRevealed(timeline, r.qubit) ? BIT_STYLE[r.bit] : UNKNOWN;
    const focused = focus === r.qubit;
    ctx.globalAlpha = focused ? 0.22 : 0.12;
    ctx.fillStyle = style.main;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.globalAlpha = focused ? 1 : 0.5;
    ctx.strokeStyle = style.main;
    ctx.lineWidth = focused ? 3 : 1;
    ctx.shadowColor = style.main;
    ctx.shadowBlur = focused ? 10 : 0;
    ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    const tag = labelOf ? labelOf(r) : '';
    if (tag) {
      ctx.font = font(focused ? 24 : 20);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const tw = ctx.measureText(tag).width + 8;
      ctx.fillStyle = 'rgba(5, 6, 5, 0.8)';
      ctx.fillRect(rx + 3, ry + 3, tw, focused ? 22 : 19);
      ctx.fillStyle = style.main;
      ctx.fillText(tag, rx + 7, ry + 4);
    }
    if (hits) hits.push({ type: 'region', qubit: r.qubit, x: rx, y: ry, w: rw, h: rh });
  });
  ctx.restore();
}

if (typeof window !== 'undefined') {
  window.qpsQuantumView = {
    BIT_STYLE,
    replayAt,
    pickFocus,
    hitTest,
    regionAtCell,
    drawMeasuredLine,
    drawRegionOverlay,
  };
}
