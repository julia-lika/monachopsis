// Linguagem visual única dos aparelhos do jogo (Q-LINK, QPS, caixa de gravação
// do interfone, legendas/avisos e o menu no VR): letreiro de fita VHS, igual ao
// menu inicial e à fita de treinamento.
//
//   - fonte VT323 em tudo (títulos, números e textos);
//   - tinta branca de fita (INK) e cinza apagado (DIM) no texto comum;
//   - painel preto com moldura fina reta (sem cantos arredondados nem vidro),
//     linhas de varredura e o título com fantasma vermelho/verde-água;
//   - cada aparelho tem UMA cor de canal, só no marcador do cabeçalho e na
//     leitura principal: Q-LINK laranja, QPS verde, interfone vermelho (REC);
//   - escolhido = invertido (fundo branco, texto preto), como no menu.
//
// Canvas 2D: window.vhsUi.panel / header / ghost / button / footer.
// HTML: as variáveis --vhs-* do index.html usam as mesmas cores.
(() => {
  const FONT = 'VT323, "Courier New", ui-monospace, monospace';
  const C = {
    ink: '#f4f4f0',
    dim: 'rgba(244, 244, 240, 0.58)',
    faint: 'rgba(244, 244, 240, 0.16)',
    frame: 'rgba(244, 244, 240, 0.55)',
    bg: 'rgba(6, 6, 5, 0.92)',
    black: '#0a0a08',
    ghostRed: '#ff2a3d',
    ghostTeal: '#22ffd0',
    red: '#ff3b4e',
    amber: '#ffd23f',
    // Cores de canal (uma por aparelho).
    qlink: '#ff9a3c',
    qps: '#39ff88',
    rec: '#ff2a3d',
    zeta: '#c9a3ff',
  };

  const font = (px) => `${Math.round(px)}px ${FONT}`;

  // Texto com aberração cromática (o letreiro do menu).
  function ghost(ctx, text, x, y, offset = 2, color = C.ink) {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = C.ghostRed;
    ctx.fillText(text, x - offset, y);
    ctx.fillStyle = C.ghostTeal;
    ctx.fillText(text, x + offset, y);
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function scanlines(ctx, x, y, w, h, alpha = 0.22, step = 4) {
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
    for (let py = y; py < y + h; py += step) ctx.fillRect(x, py, w, Math.max(1, step / 2));
    ctx.restore();
  }

  // Painel: fundo preto, moldura reta de 2 px e uma linha interna apagada.
  function panel(ctx, x, y, w, h, options = {}) {
    const { bg = C.bg, frame = C.frame, inner = true, lines = true } = options;
    ctx.save();
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    if (lines) scanlines(ctx, x, y, w, h);
    ctx.lineWidth = 2;
    ctx.strokeStyle = frame;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    if (inner) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = C.faint;
      ctx.strokeRect(x + 9.5, y + 9.5, w - 19, h - 19);
    }
    ctx.restore();
  }

  // Cabeçalho: marcador de canal (● na cor do aparelho), título com fantasma,
  // subtítulo apagado e uma etiqueta à direita; linha separadora embaixo.
  // Devolve o y logo abaixo da linha.
  function header(ctx, { x, y, w, title, sub = '', tag = '', accent = C.ink, size = 44, blink = false }) {
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const mid = y + size / 2;
    ctx.font = font(size);
    const show = !blink || (performance.now() % 1400) < 1000;
    if (show) {
      ctx.fillStyle = accent;
      ctx.fillText('●', x, mid);
    }
    const dot = ctx.measureText('● ').width;
    ghost(ctx, title, x + dot, mid, Math.max(1, size / 22));
    let after = x + dot + ctx.measureText(title).width + 14;
    if (sub) {
      ctx.font = font(size * 0.5);
      ctx.fillStyle = C.dim;
      ctx.fillText(sub, after, mid + size * 0.08);
      after += ctx.measureText(sub).width;
    }
    if (tag) {
      ctx.font = font(size * 0.62);
      const tw = ctx.measureText(tag).width + 22;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + w - tw, mid - size * 0.38, tw, size * 0.76);
      ctx.fillStyle = C.ink;
      ctx.textAlign = 'center';
      ctx.fillText(tag, x + w - tw / 2, mid + 1);
    }
    ctx.fillStyle = C.faint;
    ctx.fillRect(x, y + size + 8, w, 2);
    ctx.restore();
    return y + size + 10;
  }

  // Botão do menu de fita: moldura; escolhido = invertido.
  function button(ctx, { x, y, w, h, label, active = false, disabled = false, size = 40, align = 'center' }) {
    ctx.save();
    ctx.fillStyle = active && !disabled ? C.ink : 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = 2;
    ctx.strokeStyle = disabled ? C.faint : (active ? C.ink : C.frame);
    if (disabled) ctx.setLineDash([8, 6]);
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.setLineDash([]);
    ctx.font = font(size);
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    const tx = align === 'left' ? x + 20 : x + w / 2;
    if (disabled) {
      ctx.fillStyle = C.faint;
      ctx.fillText(label, tx, y + h / 2 + 1);
    } else if (active) {
      ctx.fillStyle = C.black;
      ctx.fillText(label, tx, y + h / 2 + 1);
    } else {
      ghost(ctx, label, tx, y + h / 2 + 1, 2);
    }
    ctx.restore();
  }

  // Rodapé: carimbo de fita à esquerda e a dica de tecla à direita.
  function footer(ctx, { x, y, w, left = '', right = '', size = 22 }) {
    ctx.save();
    ctx.font = font(size);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.dim;
    ctx.textAlign = 'left';
    ctx.fillText(left, x, y);
    ctx.textAlign = 'right';
    ctx.fillText(right, x + w, y);
    ctx.restore();
  }

  // Carimbo de hora de fita (03:14:07).
  const stamp = () => new Date().toTimeString().slice(0, 8);

  // Redesenha quando a VT323 terminar de carregar (o canvas não espera a fonte).
  function whenFont(callback) {
    if (!document.fonts?.load) return;
    document.fonts.load('40px VT323').then(() => document.fonts.ready).then(callback).catch(() => {});
  }

  window.vhsUi = { C, FONT, font, ghost, scanlines, panel, header, button, footer, stamp, whenFont };
})();
