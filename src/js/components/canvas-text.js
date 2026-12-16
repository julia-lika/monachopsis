// Texto desenhado em canvas com as fontes do sistema. Substitui o componente
// `text` do A-Frame, cuja fonte MSDF padrão não tem acentos ("estações" virava
// "estaes"). Mesmo esquema básico: value, align, color e width (em metros).
const CANVAS_TEXT_PX_PER_METER = 900;
const CANVAS_TEXT_FONT_PX = 30;
const CANVAS_TEXT_LINE_PX = 38;
const CANVAS_TEXT_HORROR_FONT_PX = 44;
const CANVAS_TEXT_HORROR_LINE_PX = 60;
// Legenda de baixo (dicas): título pequeno e frase grande.
// Mesma caixa dos aparelhos (js/vhs-ui.js): VT323, moldura fina reta.
const SUBTITLE_TITLE_PX = 40;
const SUBTITLE_BODY_PX = 56;
const SUBTITLE_LINE_PX = 52;

// Letreiro de fita VHS (como o menu): VT323 branca com um fantasma vermelho
// à esquerda e um verde-azulado à direita (aberração cromática).
const VHS_FONT = 'VT323, "Courier New", monospace';
function drawVhsText(ctx, text, x, y, offset = 3, color = '#f4f4f0') {
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#ff2a3d';
  ctx.fillText(text, x - offset, y);
  ctx.fillStyle = '#22ffd0';
  ctx.fillText(text, x + offset, y);
  ctx.globalAlpha = 1;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}
window.drawVhsText = drawVhsText;

// A VT323 chega depois do primeiro desenho: redesenha quando ela carregar.
function whenVhsFontReady(callback) {
  if (!document.fonts?.load) return;
  document.fonts.load('40px VT323').then(() => document.fonts.ready).then(callback).catch(() => {});
}
window.whenVhsFontReady = whenVhsFontReady;

AFRAME.registerComponent('canvas-text', {
  schema: {
    value: { type: 'string', default: '' },
    align: { type: 'string', default: 'center' },
    color: { type: 'color', default: '#ffffff' },
    width: { type: 'number', default: 1 },
    // true = sempre por cima (texto preso à câmera); false = respeita paredes.
    overlay: { type: 'boolean', default: true },
    // 'terminal' = fonte mono das estações explicativas, com fundo escuro.
    style: { type: 'string', default: 'sans' },
  },

  init() {
    this.canvas = document.createElement('canvas');
    this.texture = new THREE.CanvasTexture(this.canvas);
    if ('colorSpace' in this.texture) this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      depthTest: this.data.overlay === false,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
    this.mesh.renderOrder = this.data.overlay === false ? 0 : 999;
    this.el.setObject3D('canvas-text', this.mesh);
    if (this.data.style === 'vhs' || this.data.style === 'subtitle') whenVhsFontReady(() => this.update());
    // Trocou o idioma no menu (js/i18n.js): redesenha na língua nova.
    this.onLang = () => {
      this.typedValue = null;
      this.update();
    };
    window.addEventListener('langchange', this.onLang);
  },

  update() {
    if (this.data.style === 'subtitle') {
      this.drawSubtitle();
      return;
    }
    const { value, align, color, width, style } = this.data;
    const terminal = style === 'terminal';
    // 'horror' = frase grande de susto: serifada, sem fundo, com brilho vermelho.
    const horror = style === 'horror';
    const vhs = style === 'vhs';
    const fontPx = horror ? CANVAS_TEXT_HORROR_FONT_PX : CANVAS_TEXT_FONT_PX;
    const linePx = horror ? CANVAS_TEXT_HORROR_LINE_PX : CANVAS_TEXT_LINE_PX;
    const canvasWidth = Math.round(width * CANVAS_TEXT_PX_PER_METER);
    const ctx = this.canvas.getContext('2d');
    const font = vhs
      ? `${Math.round(CANVAS_TEXT_FONT_PX * 1.35)}px ${VHS_FONT}`
      : terminal
      ? `bold ${CANVAS_TEXT_FONT_PX}px "Courier New", monospace`
      : horror
        ? `bold ${fontPx}px Georgia, "Times New Roman", serif`
        : `600 ${CANVAS_TEXT_FONT_PX}px system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
    ctx.font = font;

    const lines = this.wrap(ctx, (window.t || String)(value.replace(/\\n/g, '\n')), canvasWidth - 24);
    const canvasHeight = Math.max(1, lines.length) * linePx + 16;
    // O three.js aloca a textura com tamanho fixo: se o canvas muda de tamanho,
    // a textura antiga precisa ser descartada, senão sobra texto velho nela.
    if (this.canvas.width !== canvasWidth || this.canvas.height !== canvasHeight) this.texture.dispose();
    this.canvas.width = canvasWidth;
    this.canvas.height = canvasHeight;

    if (terminal && value) {
      // Mesmo visual dos painéis: fundo verde-escuro, borda e linhas de varredura.
      ctx.fillStyle = 'rgba(2, 18, 10, 0.82)';
      ctx.fillRect(0, 0, canvasWidth, this.canvas.height);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      for (let y = 0; y < this.canvas.height; y += 4) ctx.fillRect(0, y, canvasWidth, 2);
      ctx.strokeStyle = 'rgba(57, 255, 136, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, canvasWidth - 2, this.canvas.height - 2);
    }

    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.textAlign = align === 'left' ? 'left' : align === 'right' ? 'right' : 'center';
    const x = align === 'left' ? 12 : align === 'right' ? canvasWidth - 12 : canvasWidth / 2;
    ctx.shadowColor = terminal ? 'rgba(57, 255, 136, 0.45)' : horror ? 'rgba(160, 0, 12, 0.95)' : 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = terminal ? 4 : horror ? 14 : 6;
    ctx.fillStyle = color;
    lines.forEach((line, index) => {
      if (vhs) drawVhsText(ctx, line, x, 8 + linePx * (index + 0.5), 2);
      else ctx.fillText(line, x, 8 + linePx * (index + 0.5));
    });

    this.texture.needsUpdate = true;
    this.mesh.scale.set(width, (this.canvas.height / canvasWidth) * width, 1);
  },

  // Legenda da parte de baixo da tela: um título curto (o que está
  // acontecendo) e uma frase grande e legível (o que fazer). O texto vem como
  // "TÍTULO — frase"; sem o travessão, vira só a frase.
  drawSubtitle() {
    const { value, color, width } = this.data;
    const ctx = this.canvas.getContext('2d');
    const canvasWidth = Math.round(width * CANVAS_TEXT_PX_PER_METER);
    const text = (window.t || String)(value.replace(/\\n/g, '\n')).replace(/\n/g, ' ').trim();
    const split = text.indexOf(' — ');
    let title = split > 0 ? text.slice(0, split).trim() : '';
    let body = split > 0 ? text.slice(split + 3).trim() : text;
    if (!body) {
      body = title;
      title = '';
    }
    body = body.charAt(0).toUpperCase() + body.slice(1);
    // Caixa de diálogo de jogo antigo (js/vhs-ui.js): preta pontilhada,
    // moldura fina branca, o título numa etiqueta no canto e a frase
    // digitada aos poucos, terminando no cursor de bloco. Avisos de perigo
    // ganham o triângulo vermelho dos dois lados do título.
    const ui = window.vhsUi;
    const pad = 40;
    const titleFont = `${SUBTITLE_TITLE_PX}px ${VHS_FONT}`;
    const bodyFont = `${SUBTITLE_BODY_PX}px ${VHS_FONT}`;
    ctx.font = bodyFont;
    const lines = body ? this.wrap(ctx, `${body} ▮`, canvasWidth - pad * 2) : [];
    const titleH = title ? SUBTITLE_TITLE_PX + 22 : 0;
    const canvasHeight = Math.max(1, Math.round(pad * 1.2 + titleH + lines.length * SUBTITLE_LINE_PX));
    if (this.canvas.width !== canvasWidth || this.canvas.height !== canvasHeight) this.texture.dispose();
    this.canvas.width = canvasWidth;
    this.canvas.height = canvasHeight;
    if (!value) {
      this.typing = false;
      this.texture.needsUpdate = true;
      this.mesh.scale.set(width, (canvasHeight / canvasWidth) * width, 1);
      return;
    }
    // Texto novo: começa a digitar do zero (o mesmo texto repetido não redigita).
    if (this.typedValue !== value) {
      this.typedValue = value;
      this.typeSince = performance.now();
    }
    const total = lines.join('').length;
    const shown = ui.typed(lines.join(''), this.typeSince);
    this.typing = shown < total;

    ui.panel(ctx, 0, 0, canvasWidth, canvasHeight, { bg: 'rgba(3, 4, 3, 0.86)' });
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    let y = pad * 0.55;
    if (title) {
      const danger = ui.isDanger(title);
      ctx.font = titleFont;
      const label = title.toUpperCase();
      const mid = y + SUBTITLE_TITLE_PX / 2;
      let x = pad;
      if (danger) {
        ui.warn(ctx, x + 16, mid, SUBTITLE_TITLE_PX * 0.9);
        x += 46;
        ui.glow(ctx, label, x, mid, ui.C.red, 8);
        ui.warn(ctx, x + ctx.measureText(label).width + 34, mid, SUBTITLE_TITLE_PX * 0.9);
      } else {
        ui.glow(ctx, '///', x, mid, color, 8);
        x += ctx.measureText('/// ').width;
        ui.ghost(ctx, label, x, mid, 1.5);
      }
      y += titleH;
    }
    ctx.font = bodyFont;
    let left = shown;
    lines.forEach((line, index) => {
      if (left <= 0) return;
      const part = line.slice(0, left);
      left -= line.length;
      const text = this.typing && left < 0 ? `${part}▮` : part;
      ui.glow(ctx, text, pad, y + SUBTITLE_LINE_PX * (index + 0.5), ui.C.ink, 5);
    });
    this.texture.needsUpdate = true;
    this.mesh.scale.set(width, (canvasHeight / canvasWidth) * width, 1);
  },

  // Enquanto a legenda está sendo digitada, redesenha a cada ~2 letras.
  tick(time) {
    if (!this.typing || time - (this.lastType || 0) < 36) return;
    this.lastType = time;
    this.drawSubtitle();
  },

  wrap(ctx, text, maxWidth) {
    const lines = [];
    text.split('\n').forEach((paragraph) => {
      let line = '';
      paragraph.split(' ').forEach((word) => {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width > maxWidth && line) {
          lines.push(line);
          line = word;
        } else {
          line = next;
        }
      });
      lines.push(line);
    });
    return lines;
  },

  remove() {
    window.removeEventListener('langchange', this.onLang);
    this.el.removeObject3D('canvas-text');
    this.texture.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
  },
});

// Some com o texto depois de `delay` ms. Cada texto novo (canvas-text mudou)
// aparece de novo e reinicia a contagem. Usado nas dicas do canto inferior.
AFRAME.registerComponent('auto-hide', {
  schema: { delay: { type: 'number', default: 10000 } },

  init() {
    this.onChange = ({ detail }) => {
      if (detail.name === 'canvas-text') this.restart();
    };
    this.el.addEventListener('componentchanged', this.onChange);
    this.restart();
  },

  // Todo aviso some sozinho depois de `delay` (10 s). Ao sumir, avisa com
  // `hint-expired`.
  restart() {
    window.clearTimeout(this.timer);
    this.el.object3D.visible = true;
    this.expired = false;
    this.timer = window.setTimeout(() => {
      this.expired = true;
      this.el.object3D.visible = false;
      this.el.emit('hint-expired');
    }, this.data.delay);
  },

  remove() {
    window.clearTimeout(this.timer);
    this.el.removeEventListener('componentchanged', this.onChange);
    this.el.object3D.visible = true;
  },
});
