// Linguagem visual única dos aparelhos do jogo (Q-LINK, QPS, caixa de gravação
// do lugar seguro, caixas de texto do tutorial/avisos e o menu no VR).
//
// Mistura de terminal de fósforo e caixa de diálogo de RPG antigo, vista numa
// TV de tubo:
//   - fonte VT323 (pixel de terminal) em tudo, com brilho de fósforo;
//   - tinta creme-esverdeada de tela velha (INK) e a mesma apagada (DIM);
//   - caixa preta com fundo pontilhado (dither), moldura fina branca reta e
//     cantos escurecidos (vinheta de CRT);
//   - cabeçalho de terminal: "/// NOME" na cor do canal e a etiqueta em
//     colchetes "[ LOBBY ]";
//   - opções como "[ GRAVAR ]": a escolhida acesa com o cursor de bloco ▮;
//   - texto que é digitado aos poucos, terminando no cursor de bloco;
//   - avisos de perigo com o triângulo ⚠ vermelho dos dois lados.
//   - cada aparelho tem UMA cor de canal: Q-LINK laranja, QPS verde,
//     lugar seguro âmbar (a lâmpada).
//
// Canvas 2D: window.vhsUi.panel / header / ghost / button / footer / warn /
// typed. HTML: as variáveis --vhs-* do index.html usam as mesmas cores.
(() => {
  const FONT = 'VT323, "Courier New", ui-monospace, monospace';
  const C = {
    ink: '#e9f0dc',
    dim: 'rgba(233, 240, 220, 0.56)',
    faint: 'rgba(233, 240, 220, 0.16)',
    frame: '#e9f0dc',
    bg: 'rgba(3, 4, 3, 0.9)',
    black: '#050605',
    phosphor: '#8dff9a',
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

  // Texto de fósforo: brilho da própria cor e um resto bem fraco de
  // aberração cromática (vermelho/verde-água) da TV de tubo.
  function ghost(ctx, text, x, y, offset = 1.5, color = C.ink) {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = C.ghostRed;
    ctx.fillText(text, x - offset, y);
    ctx.fillStyle = C.ghostTeal;
    ctx.fillText(text, x + offset, y);
    ctx.globalAlpha = 1;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // Só o brilho (sem o fantasma), para textos corridos.
  function glow(ctx, text, x, y, color = C.ink, blur = 6) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function scanlines(ctx, x, y, w, h, alpha = 0.18, step = 4) {
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
    for (let py = y; py < y + h; py += step) ctx.fillRect(x, py, w, Math.max(1, step / 2));
    ctx.restore();
  }

  // Fundo pontilhado da caixa de diálogo antiga (padrão em xadrez de 1 px a cada 4).
  let ditherPattern = null;
  function dither(ctx, x, y, w, h, alpha = 0.07) {
    if (!ditherPattern) {
      const tile = document.createElement('canvas');
      tile.width = 4;
      tile.height = 4;
      const t = tile.getContext('2d');
      t.fillStyle = '#ffffff';
      t.fillRect(0, 0, 1, 1);
      t.fillRect(2, 2, 1, 1);
      ditherPattern = ctx.createPattern(tile, 'repeat');
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ditherPattern;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  // Cantos escuros (vinheta da TV de tubo).
  function vignette(ctx, x, y, w, h, strength = 0.55) {
    ctx.save();
    const g = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.35, x + w / 2, y + h / 2, Math.hypot(w, h) * 0.6);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, `rgba(0, 0, 0, ${strength})`);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  // Painel: preto pontilhado, vinheta, linhas de varredura e moldura fina branca.
  function panel(ctx, x, y, w, h, options = {}) {
    const { bg = C.bg, frame = C.frame, lines = true, dots = true, line = 2 } = options;
    ctx.save();
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    if (dots) dither(ctx, x, y, w, h);
    vignette(ctx, x, y, w, h);
    if (lines) scanlines(ctx, x, y, w, h);
    ctx.lineWidth = line;
    ctx.strokeStyle = frame;
    ctx.shadowColor = 'rgba(233, 240, 220, 0.5)';
    ctx.shadowBlur = 6;
    ctx.strokeRect(x + line / 2 + 4, y + line / 2 + 4, w - line - 8, h - line - 8);
    ctx.restore();
  }

  // Cabeçalho de terminal: "/// TÍTULO" na cor do canal, subtítulo apagado e
  // a etiqueta "[ TAG ]" à direita; linha pontilhada embaixo.
  // Devolve o y logo abaixo da linha.
  function header(ctx, { x, y, w, title, sub = '', tag = '', accent = C.phosphor, size = 44, blink = false }) {
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const mid = y + size / 2;
    ctx.font = font(size);
    const slashes = '/// ';
    const on = !blink || (performance.now() % 1400) < 1000;
    glow(ctx, slashes, x, mid, on ? accent : C.faint, 8);
    const after0 = x + ctx.measureText(slashes).width;
    ghost(ctx, title, after0, mid, 1.5);
    let after = after0 + ctx.measureText(title).width + 14;
    if (sub) {
      ctx.font = font(size * 0.5);
      ctx.fillStyle = C.dim;
      ctx.fillText(sub, after, mid + size * 0.08);
      after += ctx.measureText(sub).width;
    }
    if (tag) {
      ctx.font = font(size * 0.62);
      ctx.textAlign = 'right';
      glow(ctx, `[ ${tag} ]`, x + w, mid, C.ink, 6);
    }
    // Linha pontilhada de terminal.
    ctx.fillStyle = C.faint;
    for (let px = x; px < x + w; px += 8) ctx.fillRect(px, y + size + 8, 4, 2);
    ctx.restore();
    return y + size + 10;
  }

  // Opção "[ GRAVAR ]": escolhida = acesa com moldura fina e cursor ▮;
  // as outras apagadas; bloqueada = quase sumida.
  function button(ctx, { x, y, w, h, label, active = false, disabled = false, size = 40, align = 'center', frame = false }) {
    ctx.save();
    if (frame || active) {
      ctx.fillStyle = active && !disabled ? 'rgba(233, 240, 220, 0.08)' : 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(x, y, w, h);
      ctx.lineWidth = 2;
      ctx.strokeStyle = disabled ? C.faint : (active ? C.ink : C.faint);
      if (disabled) ctx.setLineDash([6, 6]);
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.setLineDash([]);
    }
    ctx.font = font(size);
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    const tx = align === 'left' ? x + 20 : x + w / 2;
    const text = `[ ${label} ]`;
    if (disabled) {
      ctx.fillStyle = C.faint;
      ctx.fillText(text, tx, y + h / 2 + 1);
    } else if (active) {
      ghost(ctx, text, tx, y + h / 2 + 1, 1.5);
      // Cursor de bloco piscando ao lado.
      if ((performance.now() % 1000) < 600) {
        const tw = ctx.measureText(text).width;
        const cx = align === 'left' ? tx + tw + 10 : tx + tw / 2 + 10;
        glow(ctx, '▮', cx, y + h / 2 + 1, C.ink, 8);
      }
    } else {
      ctx.fillStyle = C.dim;
      ctx.fillText(text, tx, y + h / 2 + 1);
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

  // Triângulo de aviso (⚠) vermelho, desenhado à mão para não depender de emoji.
  function warn(ctx, cx, cy, size, color = C.red) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, size * 0.09);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - size * 0.5);
    ctx.lineTo(cx + size * 0.56, cy + size * 0.45);
    ctx.lineTo(cx - size * 0.56, cy + size * 0.45);
    ctx.closePath();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillRect(cx - size * 0.045, cy - size * 0.2, size * 0.09, size * 0.36);
    ctx.fillRect(cx - size * 0.045, cy + size * 0.24, size * 0.09, size * 0.09);
    ctx.restore();
  }

  // Avisos de perigo (título da legenda "TÍTULO — frase").
  const DANGER = /^(SEM |CORRA|SAIA |TEM UM|TEM ALGO|VOCÊ SE|VOCÊ FICOU|NÃO |PERIGO|CUIDADO|ATENÇÃO|ÁGUA FUNDA|VISOR SEM|VISOR DESCARREGADO|SALTO DE FASE FALHOU|UMA PAREDE FECHOU|A PORTA NÃO|O OPERADOR CAIU|PORTA FECHADA|SANIDADE)/;
  const isDanger = (title) => DANGER.test(String(title || '').toUpperCase());

  // Texto digitado: quantos caracteres já apareceram desde `since` (ms).
  const CPS = 55;
  function typed(text, since, cps = CPS) {
    const shown = Math.floor(((performance.now() - since) / 1000) * cps);
    return Math.max(0, Math.min(String(text).length, shown));
  }

  // Carimbo de hora de fita (03:14:07).
  const stamp = () => new Date().toTimeString().slice(0, 8);

  // Redesenha quando a VT323 terminar de carregar (o canvas não espera a fonte).
  function whenFont(callback) {
    if (!document.fonts?.load) return;
    document.fonts.load('40px VT323').then(() => document.fonts.ready).then(callback).catch(() => {});
  }

  window.vhsUi = {
    C, FONT, font, ghost, glow, scanlines, dither, vignette, panel, header, button, footer, warn, isDanger, typed, CPS, stamp, whenFont,
  };
})();
