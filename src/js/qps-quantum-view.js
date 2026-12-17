// Camada visual do QPS: circuito de 12 qubits, resultado de cada qubit e a
// ligação com as regiões do mapa. SÓ DESENHA: não gera mapa, não mede, não
// altera qubits. Recebe de js/components/qps-map.js os dados que o jogo já tem
// (bits de mapInfo.regions, ângulos e chances do banco gravado) e devolve os
// retângulos clicáveis para o destaque nos dois sentidos (qubit <-> região).
//
// Fluxo ensinado, em ciclo curto: CIRCUITO -> MEDIÇÃO -> MAPA.
// As portas são as do circuito real (backend/quantum_circuit.py):
//   RY(theta) em todos -> CX em cadeia -> RY(phi) em todos -> CZ em anel
//   -> RY(psi) em todos -> medição.
// Cores: bit 0 (corredores) = verde-água, bit 1 (sala aberta) = âmbar, as
// mesmas do quadro de qubits (qubit-board.js), em circuito, resultado e mapa.

export const QUBITS = 12;
export const REGION_COLS = 3;
export const STAGES = ['CIRCUITO', 'MEDIÇÃO', 'MAPA'];
// 2,6 s por etapa: dá tempo de ler a frase de cada uma (ciclo de ~8 s).
export const STAGE_MS = 2600;
export const FLASH_MS = 900;
export const CAPTION_LINES = 3;

export const BIT_STYLE = {
  0: { main: '#4fe8d4', label: 'CORREDORES' },
  1: { main: '#ffb23f', label: 'SALA ABERTA' },
};
export const GATE_COLORS = { ry: '#e3cc4b', cx: '#44ffcc', cz: '#c9a3ff' };

const MONO = 'VT323, "Courier New", ui-monospace, monospace';
const INK = '#e9f0dc';
const DIM = 'rgba(233, 240, 220, 0.56)';
const FAINT = 'rgba(233, 240, 220, 0.16)';
const CHANNEL = '#39ff88';
const BLACK = '#050605';

// ---------------------------------------------------------------- lógica pura

// Lista de portas na ordem do circuito, com a coluna de cada uma no desenho.
export function circuitOps(qubits = QUBITS) {
  const ops = [];
  let col = 0;
  const layer = (kind, angle) => {
    for (let q = 0; q < qubits; q += 1) ops.push({ kind, angle, qubits: [q], col });
    col += 1;
  };
  layer('ry', 'theta');
  for (let q = 0; q < qubits - 1; q += 1) {
    ops.push({ kind: 'cx', qubits: [q, q + 1], col });
    col += 1;
  }
  layer('ry', 'phi');
  for (let q = 0; q < qubits; q += 1) {
    ops.push({ kind: 'cz', qubits: [q, (q + 1) % qubits], col });
    col += 1;
  }
  layer('ry', 'psi');
  for (let q = 0; q < qubits; q += 1) ops.push({ kind: 'measure', qubits: [q], col });
  col += 1;
  return { ops, columns: col };
}

export const CIRCUIT = circuitOps();

// Em que etapa do ciclo CIRCUITO -> MEDIÇÃO -> MAPA estamos (0..2) e quanto dela já passou (0..1).
export function stageAt(ms) {
  const cycle = STAGE_MS * STAGES.length;
  const t = ((ms % cycle) + cycle) % cycle;
  return { stage: Math.floor(t / STAGE_MS), progress: (t % STAGE_MS) / STAGE_MS };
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

// Bits em linhas de 3, como a grade 3x4 do mapa: ['000','111','011','011'].
export function groupBits(bits) {
  const rows = [];
  for (let i = 0; i < bits.length; i += REGION_COLS) rows.push(bits.slice(i, i + REGION_COLS).join(''));
  return rows;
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

// Chance de o RY girar o qubit para 1: sin²(angulo/2). Dá o brilho da porta.
export function ryStrength(angle) {
  return 0.45 + 0.55 * Math.sin((Number(angle) || 0) / 2) ** 2;
}

// O qubit já foi medido neste ponto do ciclo? CIRCUITO: nenhum (todos em
// superposição, "?"); MEDIÇÃO: um por um, da esquerda para a direita; MAPA: todos.
export function isRevealed(stage, progress, q) {
  if (stage === 0) return false;
  if (stage === 2) return true;
  return q < Math.floor(progress * (QUBITS + 1));
}

// Pares de regiões vizinhas na grade 3x4 (lado a lado e em cima/embaixo).
export function neighborPairs() {
  const pairs = [];
  for (let q = 0; q < QUBITS; q += 1) {
    if (q % REGION_COLS < REGION_COLS - 1) pairs.push([q, q + 1]);
    if (q + REGION_COLS < QUBITS) pairs.push([q, q + REGION_COLS]);
  }
  return pairs;
}

// A frase de cada etapa, contada pelo qubit em foco (2 linhas). p1: chance
// medida de o qubit dar 1 (do banco gravado), ou null.
export function stageCaption({ stage, qubit = null, bit = null, p1 = null }) {
  const pct = p1 === null || p1 === undefined ? null : Math.round(p1 * 100);
  if (qubit === null || qubit === undefined) {
    return [
      [
        'Antes de medir, cada qubit é 0 e 1 ao mesmo tempo.',
        'As portas giram (RY) e ligam (CX, CZ) os qubits.',
      ],
      [
        'Medir obriga cada qubit a escolher: 0 ou 1.',
        'O resultado muda a cada andar.',
      ],
      [
        'Cada bit vira uma área: 0 = corredores, 1 = sala aberta.',
        'Vizinhos com o mesmo bit se abrem um para o outro (=).',
      ],
    ][stage];
  }
  if (stage === 0) {
    return [
      `q${qubit} ainda não foi medido: é 0 e 1 ao mesmo tempo.`,
      pct === null ? 'As portas giram (RY) e ligam (CX, CZ) os qubits.' : `As portas deixaram ${pct}% de chance de dar 1.`,
    ];
  }
  if (stage === 1) {
    return [
      `Medir obriga q${qubit} a escolher entre 0 e 1.`,
      `Saiu ${bit}. Medido, ele não muda mais.`,
    ];
  }
  return [
    `q${qubit} = ${bit}: a área q${qubit} virou ${Number(bit) === 1 ? 'sala aberta' : 'corredores'}.`,
    'Vizinhos com o mesmo bit se abrem um para o outro (=).',
  ];
}

// ------------------------------------------------------------------- desenho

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

function font(px) {
  return `${Math.round(px)}px ${MONO}`;
}

function stageIcon(ctx, index, x, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  if (index === 0) {
    [-6, 0, 6].forEach((dy) => {
      ctx.beginPath();
      ctx.moveTo(x, cy + dy);
      ctx.lineTo(x + 24, cy + dy);
      ctx.stroke();
    });
    ctx.fillRect(x + 8, cy - 4, 8, 8);
  } else if (index === 1) {
    ctx.beginPath();
    ctx.arc(x + 12, cy + 7, 10, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 12, cy + 7);
    ctx.lineTo(x + 19, cy - 6);
    ctx.stroke();
  } else {
    [0, 1].forEach((r) => [0, 1].forEach((c) => ctx.fillRect(x + 3 + c * 12, cy - 11 + r * 12, 9, 9)));
  }
  ctx.restore();
}

// CIRCUITO -> MEDIÇÃO -> MAPA, com a etapa atual acesa e um ponto que passa para a próxima.
export function drawFlowRail(ctx, { x, y, w, h = 40, stage, progress }) {
  const arrowW = 34;
  const boxW = (w - arrowW * 2) / 3;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  STAGES.forEach((label, i) => {
    const bx = x + i * (boxW + arrowW);
    const active = i === stage;
    ctx.lineWidth = active ? 2 : 1;
    ctx.strokeStyle = active ? CHANNEL : FAINT;
    ctx.shadowColor = CHANNEL;
    ctx.shadowBlur = active ? 8 : 0;
    ctx.strokeRect(bx + 0.5, y + 0.5, boxW - 1, h - 1);
    ctx.shadowBlur = 0;
    if (active) {
      ctx.fillStyle = 'rgba(57, 255, 136, 0.1)';
      ctx.fillRect(bx + 2, y + 2, boxW - 4, h - 4);
    }
    stageIcon(ctx, i, bx + 10, y + h / 2, active ? CHANNEL : DIM);
    ctx.font = font(26);
    ctx.fillStyle = active ? INK : DIM;
    ctx.fillText(label, bx + 44, y + h / 2 + 1);

    if (i < STAGES.length - 1) {
      const ax0 = bx + boxW + 5;
      const ax1 = bx + boxW + arrowW - 5;
      const lit = active && progress > 0.5;
      ctx.strokeStyle = lit ? CHANNEL : FAINT;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax0, y + h / 2);
      ctx.lineTo(ax1 - 4, y + h / 2);
      ctx.stroke();
      ctx.fillStyle = lit ? CHANNEL : DIM;
      ctx.beginPath();
      ctx.moveTo(ax1, y + h / 2);
      ctx.lineTo(ax1 - 8, y + h / 2 - 6);
      ctx.lineTo(ax1 - 8, y + h / 2 + 6);
      ctx.closePath();
      ctx.fill();
      if (active) {
        const t = Math.min(1, Math.max(0, (progress - 0.5) / 0.5));
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ax0 + t * (ax1 - ax0), y + h / 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
  ctx.restore();
}

// Circuito compacto: as portas reais, uma varredura de luz na etapa 1 e a
// medição em cada fio colorida com o bit lido.
export function drawCircuitStrip(ctx, { x, y, w, h, bits, params, focus, stage, progress }) {
  const labelW = 34;
  const innerX = x + labelW;
  const innerW = w - labelW - 6;
  const { ops, columns } = CIRCUIT;
  const colX = (c) => innerX + 8 + (c * (innerW - 30)) / (columns - 1);
  // Linha de cima: o que cada porta faz, nas cores delas.
  const legendH = 18;
  const gap = (h - legendH - 12) / (QUBITS - 1);
  const wireY = (q) => y + legendH + 6 + q * gap;
  const sweepX = innerX + progress * innerW;
  const lit = (gx) => (stage === 0 ? Math.max(0, 1 - Math.abs(gx - sweepX) / 36) : 0);
  const touches = (op) => focus !== null && op.qubits.includes(focus);
  const dimmed = (op) => focus !== null && !touches(op);

  ctx.save();
  ctx.fillStyle = 'rgba(233, 240, 220, 0.03)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = font(18);
  let lx = x + 8;
  [
    ['RY', GATE_COLORS.ry, 'GIRA'],
    ['CX CZ', GATE_COLORS.cx, 'LIGA (EMARANHA)'],
    ['▮', INK, 'MEDE'],
  ].forEach(([tag, color, text]) => {
    ctx.fillStyle = color;
    ctx.fillText(tag, lx, y + legendH / 2 + 2);
    lx += ctx.measureText(tag).width + 5;
    ctx.fillStyle = DIM;
    ctx.fillText(text, lx, y + legendH / 2 + 2);
    lx += ctx.measureText(text).width + 16;
  });

  for (let q = 0; q < QUBITS; q += 1) {
    const focused = focus === q;
    const known = isRevealed(stage, progress, q);
    ctx.strokeStyle = focused ? (known ? BIT_STYLE[bits[q]].main : INK) : 'rgba(233, 240, 220, 0.26)';
    ctx.lineWidth = focused ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(innerX, wireY(q));
    ctx.lineTo(innerX + innerW, wireY(q));
    ctx.stroke();
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = font(17);
  [0, QUBITS - 1, focus].forEach((q) => {
    if (q === null || q === undefined) return;
    ctx.fillStyle = focus === q ? BIT_STYLE[bits[q]].main : DIM;
    ctx.fillText(`q${q}`, x + 4, wireY(q));
  });

  ops.forEach((op) => {
    const gx = colX(op.col);
    const glow = lit(gx);
    const base = dimmed(op) ? 0.6 : 1;
    ctx.globalAlpha = Math.min(1, base + glow * 0.1);
    ctx.shadowColor = GATE_COLORS[op.kind] || INK;
    ctx.shadowBlur = glow > 0.4 ? 6 : 0;
    const q0 = op.qubits[0];
    if (op.kind === 'ry') {
      const angle = params?.[op.angle]?.[q0];
      ctx.globalAlpha *= angle === undefined ? 1 : ryStrength(angle);
      ctx.fillStyle = GATE_COLORS.ry;
      ctx.fillRect(gx - 6, wireY(q0) - 3.5, 12, 7);
    } else if (op.kind === 'cx' || op.kind === 'cz') {
      const [a, b] = op.qubits;
      ctx.strokeStyle = GATE_COLORS[op.kind];
      ctx.fillStyle = GATE_COLORS[op.kind];
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx, wireY(a));
      ctx.lineTo(gx, wireY(b));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx, wireY(a), 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (op.kind === 'cx') {
        ctx.beginPath();
        ctx.arc(gx, wireY(b), 3.4, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(gx, wireY(b), 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Medição: caixa na cor do bit lido e um pedaço de fio clássico depois dela.
      // Ainda não medido: caixa cinza (o resultado só existe depois da medição).
      const style = isRevealed(stage, progress, q0) ? BIT_STYLE[bits[q0]] : { main: 'rgba(233, 240, 220, 0.35)' };
      const scanning = stage === 1 && Math.floor(progress * (QUBITS + 1)) === q0;
      ctx.globalAlpha = dimmed(op) ? 0.45 : 1;
      ctx.shadowColor = style.main;
      ctx.shadowBlur = scanning ? 10 : 0;
      ctx.fillStyle = style.main;
      ctx.fillRect(gx - 5, wireY(q0) - 3.5, 10, 7);
      if (scanning) {
        ctx.fillStyle = INK;
        ctx.fillRect(gx - 5, wireY(q0) - 3.5, 10, 7);
      }
      ctx.shadowBlur = 0;
      ctx.strokeStyle = BLACK;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(gx, wireY(q0) + 1.8, 2.4, Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = style.main;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx + 6, wireY(q0));
      ctx.lineTo(gx + 16, wireY(q0));
      ctx.stroke();
    }
  });
  ctx.restore();

  if (stage === 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(57, 255, 136, 0.1)';
    ctx.fillRect(Math.max(innerX, sweepX - 10), y + 1, 20, h - 2);
    ctx.restore();
  }
}

// Os 12 resultados medidos, na ordem q0..q11. Barrinha = chance medida de o qubit valer 1.
export function drawChips(ctx, { x, y, w, h = 60, bits, marginals, focus, stage, progress, flash, now, hits }) {
  const gap = 4;
  const cw = (w - gap * (QUBITS - 1)) / QUBITS;
  const anchors = [];
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let q = 0; q < QUBITS; q += 1) {
    const cx = x + q * (cw + gap);
    const known = isRevealed(stage, progress, q);
    const style = BIT_STYLE[bits[q]];
    const focused = focus === q;
    const p1 = marginals ? Math.min(1, Math.max(0, marginals[q])) : 0.5;
    ctx.globalAlpha = focus !== null && !focused ? 0.7 : 1;
    if (known) {
      ctx.fillStyle = style.main;
      ctx.globalAlpha *= focused ? 0.3 : 0.14;
      ctx.fillRect(cx, y, cw, h);
    } else {
      // Superposição: o fundo oscila entre as duas cores, mais tempo na mais provável.
      const wave = 0.5 + 0.5 * Math.sin(now / 170 + q * 1.7);
      ctx.fillStyle = wave < p1 ? BIT_STYLE[1].main : BIT_STYLE[0].main;
      ctx.globalAlpha *= focused ? 0.22 : 0.1;
      ctx.fillRect(cx, y, cw, h);
    }
    ctx.globalAlpha = 1;
    if (stage === 1 && Math.floor(progress * (QUBITS + 1)) === q) {
      ctx.fillStyle = 'rgba(233, 240, 220, 0.35)';
      ctx.fillRect(cx, y, cw, h);
    }
    if (flash[q] > now) {
      ctx.fillStyle = `rgba(255, 255, 255, ${((0.4 * (flash[q] - now)) / FLASH_MS).toFixed(2)})`;
      ctx.fillRect(cx, y, cw, h);
    }
    const edge = known ? style.main : 'rgba(233, 240, 220, 0.5)';
    ctx.strokeStyle = focused ? INK : edge;
    ctx.lineWidth = focused ? 3 : 1.5;
    ctx.shadowColor = edge;
    ctx.shadowBlur = focused ? 10 : 0;
    if (!known) ctx.setLineDash([4, 3]);
    ctx.strokeRect(cx + 1, y + 1, cw - 2, h - 2);
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;

    ctx.font = font(18);
    ctx.fillStyle = focused ? INK : DIM;
    ctx.fillText(`q${q}`, cx + cw / 2, y + 12);
    ctx.font = font(38);
    ctx.fillStyle = known ? style.main : INK;
    ctx.fillText(known ? String(bits[q]) : '?', cx + cw / 2, y + 36);
    // Barra: chance de dar 0 (verde-água) e 1 (âmbar). Sem banco gravado, meio a meio.
    const barW = cw - 10;
    ctx.fillStyle = BIT_STYLE[0].main;
    ctx.globalAlpha = known && bits[q] !== '0' && bits[q] !== 0 ? 0.35 : 0.9;
    ctx.fillRect(cx + 5, y + h - 9, barW * (1 - p1), 4);
    ctx.fillStyle = BIT_STYLE[1].main;
    ctx.globalAlpha = known && Number(bits[q]) !== 1 ? 0.35 : 0.9;
    ctx.fillRect(cx + 5 + barW * (1 - p1), y + h - 9, barW * p1, 4);
    ctx.globalAlpha = 1;
    anchors[q] = { x: cx + cw / 2, top: y, bottom: y + h };
    hits.push({ type: 'qubit', qubit: q, x: cx, y, w: cw, h });
  }
  ctx.restore();
  return anchors;
}

// A frase da etapa, em 2 linhas, com o número da etapa na cor do canal.
export function drawCaption(ctx, { x, y, w, stage, focus, bits, marginals }) {
  const lines = stageCaption({
    stage,
    qubit: focus,
    bit: focus === null || focus === undefined ? null : bits[focus],
    p1: focus !== null && focus !== undefined && marginals ? marginals[focus] : null,
  });
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = font(24);
  ctx.fillStyle = CHANNEL;
  const tag = `${stage + 1}.`;
  ctx.fillText(tag, x, y);
  const indent = ctx.measureText(tag).width + 8;
  // No máximo 3 linhas (a altura reservada não muda de uma etapa para outra).
  let ly = y;
  let used = 0;
  lines.forEach((text, index) => {
    ctx.font = font(index === 0 ? 24 : 22);
    ctx.fillStyle = index === 0 ? INK : DIM;
    wrapText(ctx, text, w - indent).forEach((part) => {
      if (used >= CAPTION_LINES) return;
      used += 1;
      ctx.fillText(part, x + indent, ly);
      ly += index === 0 ? 24 : 22;
    });
  });
  ctx.restore();
  return ly;
}

// Rail + circuito + frase da etapa + 12 qubits. Devolve onde termina e onde cada chip está.
export function drawQuantumStrip(ctx, { x, y, w, bits, marginals, params, focus, flash, now, hits }) {
  const { stage, progress } = stageAt(now);
  drawFlowRail(ctx, { x, y, w, stage, progress });
  const circuitY = y + 48;
  drawCircuitStrip(ctx, { x, y: circuitY, w, h: 104, bits, params, focus, stage, progress });
  const captionY = circuitY + 104 + 8;
  drawCaption(ctx, { x, y: captionY, w, stage, focus, bits, marginals });
  const chipsY = captionY + 74;
  const anchors = drawChips(ctx, { x, y: chipsY, w, bits, marginals, focus, stage, progress, flash, now, hits });
  return { bottom: chipsY + 60, anchors, stage, progress };
}

// Contorno de cada região no mapa, com o rótulo q# na cor do bit. A região em
// foco acende e ganha uma linha ligando-a ao seu qubit.
// anchorSide: 'bottom' quando os qubits ficam em cima do mapa (QPS do solo),
// 'top' quando ficam embaixo (telão do operador). labelOf: prefixo da etiqueta
// (o telão usa a grade A1..C4 que o operador fala pela voz).
export function drawRegionOverlay(ctx, {
  regions, left, top, cell, focus, stage, progress, now, anchors, linkY, hits, anchorSide = 'bottom', labelOf = null, links = true,
}) {
  ctx.save();
  const pulse = stage === 2 ? 0.5 + 0.5 * Math.sin(progress * Math.PI) : 0;
  regions.forEach((r) => {
    const rx = left + r.minX * cell;
    const ry = top + r.minZ * cell;
    const rw = (r.maxX - r.minX + 1) * cell;
    const rh = (r.maxZ - r.minZ + 1) * cell;
    const style = BIT_STYLE[r.bit];
    const focused = focus === r.qubit;
    if (focused) {
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = style.main;
      ctx.fillRect(rx, ry, rw, rh);
    }
    ctx.globalAlpha = focused ? 1 : 0.4 + 0.35 * pulse;
    ctx.strokeStyle = style.main;
    ctx.lineWidth = focused ? 3 : 1.5;
    ctx.shadowColor = style.main;
    ctx.shadowBlur = focused ? 10 : 0;
    ctx.setLineDash(focused ? [] : [4, 4]);
    ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;

    ctx.globalAlpha = 1;
    ctx.font = font(focused ? 24 : 20);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const prefix = labelOf ? `${labelOf(r)}·` : '';
    const tag = focused ? `${prefix}q${r.qubit}=${r.bit}` : `${prefix}q${r.qubit}`;
    const tw = ctx.measureText(tag).width + 8;
    ctx.fillStyle = 'rgba(5, 6, 5, 0.78)';
    ctx.fillRect(rx + 3, ry + 3, tw, focused ? 22 : 19);
    ctx.fillStyle = style.main;
    ctx.fillText(tag, rx + 7, ry + 4);
    hits.push({ type: 'region', qubit: r.qubit, x: rx, y: ry, w: rw, h: rh });
  });

  // Emaranhamento visível na planta: na fronteira de duas regiões vizinhas,
  // "=" quando os bits saíram iguais (a parede some quase toda) e "≠" quando
  // saíram diferentes (parede inteira com uma passagem). Mais forte em volta do foco.
  if (links) {
    const byQubit = new Map(regions.map((r) => [r.qubit, r]));
    const size = Math.max(14, Math.min(22, cell * 0.95));
    ctx.font = `bold ${Math.round(size * 0.9)}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    neighborPairs().forEach(([qa, qb]) => {
      const a = byQubit.get(qa);
      const b = byQubit.get(qb);
      if (!a || !b) return;
      const same = Number(a.bit) === Number(b.bit);
      const near = focus !== null && (qa === focus || qb === focus);
      let bx;
      let bz;
      if (qb === qa + 1) {
        bx = (a.maxX + 1 + b.minX) / 2 + 0.5;
        bz = (Math.max(a.minZ, b.minZ) + Math.min(a.maxZ, b.maxZ) + 1) / 2;
      } else {
        bz = (a.maxZ + 1 + b.minZ) / 2 + 0.5;
        bx = (Math.max(a.minX, b.minX) + Math.min(a.maxX, b.maxX) + 1) / 2;
      }
      const px = left + bx * cell;
      const pz = top + bz * cell;
      const color = same ? CHANNEL : '#ff8a70';
      ctx.globalAlpha = near ? 1 : 0.55;
      ctx.fillStyle = 'rgba(5, 6, 5, 0.85)';
      ctx.fillRect(px - size / 2, pz - size / 2, size, size);
      ctx.strokeStyle = color;
      ctx.lineWidth = near ? 2 : 1;
      ctx.strokeRect(px - size / 2, pz - size / 2, size, size);
      ctx.fillStyle = color;
      ctx.fillText(same ? '=' : '≠', px, pz + 1);
    });
    ctx.globalAlpha = 1;
  }

  const focusedRegion = focus === null ? null : regions.find((r) => r.qubit === focus);
  const anchor = focus === null ? null : anchors[focus];
  if (focusedRegion && anchor) {
    const style = BIT_STYLE[focusedRegion.bit];
    const cx = left + ((focusedRegion.minX + focusedRegion.maxX + 1) / 2) * cell;
    const cy = top + ((focusedRegion.minZ + focusedRegion.maxZ + 1) / 2) * cell;
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = style.main;
    ctx.lineWidth = 2;
    ctx.shadowColor = style.main;
    ctx.shadowBlur = 6;
    if (stage === 2) {
      ctx.setLineDash([6, 4]);
      ctx.lineDashOffset = -(now / 40) % 10;
    }
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchorSide === 'top' ? anchor.top : anchor.bottom);
    ctx.lineTo(anchor.x, linkY);
    ctx.lineTo(cx, linkY);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    ctx.fillStyle = style.main;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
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

// Frase do telão sobre a região do explorador: as partes e a cor de cada uma.
// "ELE EM B2" / "q4 = 1" / "SALA ABERTA".
export function operatorReadout(region) {
  if (!region) return null;
  const style = BIT_STYLE[region.bit];
  return [
    { text: region.label ? `ELE EM ${region.label}` : 'ELE', color: INK },
    { text: `· q${region.qubit} = ${region.bit}`, color: style.main },
    { text: `· ${style.label}`, color: style.main },
  ];
}

// As 3 etapas explicadas em uma frase cada (o telão acende a etapa do momento).
export const STAGE_TEXT = [
  'CIRCUITO: os 12 qubits giram (RY) e se emaranham (CX, CZ).',
  'MEDIÇÃO: cada qubit é medido e vira 0 ou 1.',
  'MAPA: cada bit decide uma área. 0 = corredores, 1 = sala aberta.',
];

// Faixa do telão, embaixo do mapa, lida de baixo para cima como o caminho do
// dado: CIRCUITO (embaixo) -> MEDIÇÃO (os 12 resultados) -> MAPA (em cima).
// Os resultados ficam colados no mapa para a linha qubit -> região ser curta.
export function drawOperatorQuantum(ctx, { x, y, w, bits, marginals, params, focus, flash, now, hits = [] }) {
  const { stage, progress } = stageAt(now);
  const chipsH = 60;
  const anchors = drawChips(ctx, { x, y, w, h: chipsH, bits, marginals, focus, stage, progress, flash, now, hits });
  const circuitY = y + chipsH + 8;
  const circuitH = 66;
  drawCircuitStrip(ctx, { x, y: circuitY, w, h: circuitH, bits, params, focus, stage, progress });
  const railY = circuitY + circuitH + 8;
  drawFlowRail(ctx, { x, y: railY, w, h: 36, stage, progress });
  return { anchors, stage, progress, bottom: railY + 36 };
}

if (typeof window !== 'undefined') {
  window.qpsQuantumView = {
    BIT_STYLE,
    GATE_COLORS,
    stageAt,
    pickFocus,
    hitTest,
    regionAtCell,
    nextFlash,
    drawQuantumStrip,
    drawRegionOverlay,
  };
}
