// Camada visual do QPS: como os 12 qubits sortearam o andar, explicado para
// quem não sabe nada de quântica. SÓ DESENHA: não gera mapa, não mede, não
// altera qubits. Recebe de js/components/qps-map.js (solo) e de
// js/coop/operator-lobby.js (telão do operador) os dados que o jogo já tem
// (bit de cada região, chance gravada no banco) e devolve os retângulos
// clicáveis para o destaque qubit <-> região.
//
// A ideia, sem jargão: cada área do andar tem um qubit, que é como uma moeda
// girando. Quando o andar nasceu, as 12 moedas foram medidas UMA vez e pararam
// em 0 ou 1: 0 = corredores, 1 = sala aberta. Depois disso não mudam mais.
// A animação é um replay desse momento: toca uma vez (andar novo, ou clique em
// REVER no desktop) e para no resultado, para ninguém achar que a medição é
// contínua.

export const QUBITS = 12;
export const REGION_COLS = 3;
// Replay: as moedas girando ("?") e depois parando uma por uma.
export const SPIN_MS = 1800;
export const REVEAL_MS = 2600;
export const FLASH_MS = 900;

// Cores: 0 (corredores) = verde-água, 1 (sala aberta) = âmbar, as mesmas do
// quadro de qubits (qubit-board.js), nos qubits e nas áreas do mapa.
export const BIT_STYLE = {
  0: { main: '#4fe8d4', label: 'CORREDORES' },
  1: { main: '#ffb23f', label: 'SALA ABERTA' },
};

const MONO = 'VT323, "Courier New", ui-monospace, monospace';
const INK = '#e9f0dc';
const DIM = 'rgba(233, 240, 220, 0.56)';
const CHANNEL = '#39ff88';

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

// Marca (por 900 ms) os qubits cujo bit mudou desde a leitura anterior.
export function nextFlash(previous, bits, flash, now) {
  const out = flash.slice();
  if (!previous) return out;
  bits.forEach((bit, q) => {
    if (previous[q] !== bit) out[q] = now + FLASH_MS;
  });
  return out;
}

// As duas frases do QPS do solo, sem jargão. focus: a área onde o jogador está
// (ou a que ele apontou), com o bit dela; null fala do andar todo.
export function plainCaption({ phase, bit = null }) {
  const has = bit !== null && bit !== undefined;
  if (phase === 'spin') {
    return [
      'Este andar foi sorteado por 12 qubits, como moedas girando.',
      'Antes de medir, cada um podia dar 0 ou 1.',
    ];
  }
  if (phase === 'reveal') {
    return [
      'Quando o andar nasceu, cada qubit foi medido e parou em 0 ou 1.',
      has ? `O da sua área deu ${bit}.` : 'Cada um decidiu uma área do mapa.',
    ];
  }
  return [
    has ? (Number(bit) === 1 ? 'Sua área deu 1: sala aberta.' : 'Sua área deu 0: corredores.') : '0 = corredores · 1 = sala aberta.',
    'Sorteado uma vez, quando o andar nasceu. Não muda mais.',
  ];
}

// ------------------------------------------------- telão do operador (duo)

// As regiões do andar do duo (coop-world: listRegions + rótulo A1..C4) com o
// bit medido de cada uma, lido do bitstring do andar. Sem 12 bits válidos: null.
export function regionsWithBits(regions, bitstring) {
  const bits = [...String(bitstring ?? '')];
  if (bits.length !== QUBITS || bits.some((b) => b !== '0' && b !== '1')) return null;
  if (!Array.isArray(regions) || regions.length !== QUBITS) return null;
  return { bits, regions: regions.map((r) => ({ ...r, bit: Number(bits[r.qubit]) })) };
}

// Frase do telão sobre a região do explorador: "ELE EM B2" / "· SALA ABERTA".
export function operatorReadout(region) {
  if (!region) return null;
  const style = BIT_STYLE[region.bit];
  return [
    { text: region.label ? `ELE EM ${region.label}` : 'ELE', color: INK },
    { text: `· ${style.label}`, color: style.main },
  ];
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

// Os 12 qubits como moedas: "?" girando no replay, depois 0 ou 1 na cor da área.
// labelOf(q): rótulo pequeno em cima (o telão usa A1..C4; o solo não usa nada).
export function drawChips(ctx, { x, y, w, h = 54, bits, focus, timeline, flash, now, hits, labelOf = null }) {
  const gap = 4;
  const cw = (w - gap * (QUBITS - 1)) / QUBITS;
  const anchors = [];
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let q = 0; q < QUBITS; q += 1) {
    const cx = x + q * (cw + gap);
    const known = isRevealed(timeline, q);
    const style = BIT_STYLE[bits[q]];
    const focused = focus === q;
    ctx.globalAlpha = focus !== null && !focused ? 0.75 : 1;
    if (known) {
      ctx.fillStyle = style.main;
      ctx.globalAlpha *= focused ? 0.3 : 0.14;
    } else {
      // Girando: o fundo alterna entre as duas cores.
      ctx.fillStyle = Math.sin(now / 120 + q * 1.7) > 0 ? BIT_STYLE[1].main : BIT_STYLE[0].main;
      ctx.globalAlpha *= 0.12;
    }
    ctx.fillRect(cx, y, cw, h);
    ctx.globalAlpha = 1;
    if (flash[q] > now) {
      ctx.fillStyle = `rgba(255, 255, 255, ${((0.4 * (flash[q] - now)) / FLASH_MS).toFixed(2)})`;
      ctx.fillRect(cx, y, cw, h);
    }
    const edge = known ? style.main : 'rgba(233, 240, 220, 0.5)';
    ctx.strokeStyle = focused ? INK : edge;
    ctx.lineWidth = focused ? 3 : 1.5;
    ctx.shadowColor = edge;
    ctx.shadowBlur = focused ? 10 : 0;
    ctx.strokeRect(cx + 1, y + 1, cw - 2, h - 2);
    ctx.shadowBlur = 0;
    const label = labelOf ? labelOf(q) : null;
    if (label) {
      ctx.font = font(17);
      ctx.fillStyle = focused ? INK : DIM;
      ctx.fillText(label, cx + cw / 2, y + 11);
    }
    ctx.font = font(label ? 34 : 40);
    ctx.fillStyle = known ? style.main : INK;
    ctx.fillText(known ? String(bits[q]) : '?', cx + cw / 2, y + (label ? 34 : h / 2 + 1));
    anchors[q] = { x: cx + cw / 2, top: y, bottom: y + h };
    if (hits) hits.push({ type: 'qubit', qubit: q, x: cx, y, w: cw, h });
  }
  ctx.restore();
  return anchors;
}

// QPS do solo: uma linha de situação, duas frases simples e as 12 moedas.
// Devolve onde termina e onde cada moeda está (para a linha até a área).
export function drawPlainStrip(ctx, { x, y, w, bits, focus, timeline, flash, now, hits, replayHint = null }) {
  ctx.save();
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = font(24);
  const done = timeline.phase === 'done';
  ctx.fillStyle = done ? CHANNEL : INK;
  ctx.fillText(done ? '✓ ANDAR SORTEADO AO NASCER' : '▶ COMO ESTE ANDAR FOI SORTEADO', x, y);
  if (done && replayHint) {
    ctx.textAlign = 'right';
    ctx.fillStyle = DIM;
    ctx.fillText(replayHint, x + w, y);
    ctx.textAlign = 'left';
  }
  // Clicar na linha de situação reprisa o sorteio (desktop).
  if (hits) hits.push({ type: 'replay', x, y: y - 4, w, h: 30 });

  const lines = plainCaption({ phase: timeline.phase, bit: focus === null || focus === undefined ? null : bits[focus] });
  let ly = y + 32;
  lines.forEach((text, index) => {
    ctx.font = font(index === 0 ? 26 : 22);
    ctx.fillStyle = index === 0 ? INK : DIM;
    wrapText(ctx, text, w).slice(0, index === 0 ? 2 : 1).forEach((part) => {
      ctx.fillText(part, x, ly);
      ly += index === 0 ? 26 : 22;
    });
  });
  ctx.restore();
  // Altura fixa (2 ou 3 linhas de texto): o mapa não pula de uma fase para outra.
  const chipsY = y + 32 + 26 * 2 + 22 + 8;
  const anchors = drawChips(ctx, { x, y: chipsY, w, bits, focus, timeline, flash, now, hits });
  return { bottom: chipsY + 54, anchors };
}

// Cada área do mapa pintada de leve com a cor do seu bit. A área em foco acende,
// ganha o que saiu ("1 · SALA ABERTA") e uma linha até a sua moeda.
// anchorSide: 'bottom' com as moedas em cima do mapa (solo), 'top' com elas
// embaixo (telão). labelOf: rótulo fixo de cada área (o telão usa A1..C4).
export function drawRegionOverlay(ctx, {
  regions, left, top, cell, focus, timeline, now, anchors, linkY, hits, anchorSide = 'bottom', labelOf = null,
}) {
  ctx.save();
  regions.forEach((r) => {
    const rx = left + r.minX * cell;
    const ry = top + r.minZ * cell;
    const rw = (r.maxX - r.minX + 1) * cell;
    const rh = (r.maxZ - r.minZ + 1) * cell;
    const known = isRevealed(timeline, r.qubit);
    const style = known ? BIT_STYLE[r.bit] : { main: 'rgba(233, 240, 220, 0.5)', label: '' };
    const focused = focus === r.qubit;
    ctx.globalAlpha = focused ? 0.2 : 0.08;
    ctx.fillStyle = style.main;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.globalAlpha = focused ? 1 : 0.45;
    ctx.strokeStyle = style.main;
    ctx.lineWidth = focused ? 3 : 1;
    ctx.shadowColor = style.main;
    ctx.shadowBlur = focused ? 10 : 0;
    ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;

    const fixed = labelOf ? labelOf(r) : '';
    const result = focused && known ? `${r.bit} · ${style.label}` : '';
    const tag = [fixed, result].filter(Boolean).join(' ');
    if (tag) {
      ctx.font = font(focused ? 24 : 20);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const shown = (typeof globalThis.t === 'function' ? globalThis.t : String)(tag);
      const tw = ctx.measureText(shown).width + 8;
      ctx.fillStyle = 'rgba(5, 6, 5, 0.8)';
      ctx.fillRect(rx + 3, ry + 3, tw, focused ? 22 : 19);
      ctx.fillStyle = style.main;
      ctx.fillText(shown, rx + 7, ry + 4);
    }
    if (hits) hits.push({ type: 'region', qubit: r.qubit, x: rx, y: ry, w: rw, h: rh });
  });

  const focusedRegion = focus === null ? null : regions.find((r) => r.qubit === focus);
  const anchor = focus === null ? null : anchors[focus];
  if (focusedRegion && anchor) {
    const known = isRevealed(timeline, focusedRegion.qubit);
    const color = known ? BIT_STYLE[focusedRegion.bit].main : INK;
    const cx = left + ((focusedRegion.minX + focusedRegion.maxX + 1) / 2) * cell;
    const cy = top + ((focusedRegion.minZ + focusedRegion.maxZ + 1) / 2) * cell;
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    ctx.setLineDash(known ? [] : [6, 4]);
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchorSide === 'top' ? anchor.top : anchor.bottom);
    ctx.lineTo(anchor.x, linkY);
    ctx.lineTo(cx, linkY);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

if (typeof window !== 'undefined') {
  window.qpsQuantumView = {
    BIT_STYLE,
    replayAt,
    pickFocus,
    hitTest,
    regionAtCell,
    nextFlash,
    drawPlainStrip,
    drawRegionOverlay,
  };
}
