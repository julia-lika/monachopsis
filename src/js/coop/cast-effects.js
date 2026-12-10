// Efeitos de tela redesenhados na imagem do modo espectador (spectator-cast.js).
// A transmissão copia só o que a câmera 3D desenha, e os efeitos ficam fora:
//   - desktop: CSS por cima do canvas (body.ghost-contact::after, #enraged-tint,
//     filter no canvas). Aqui eles são lidos do estilo calculado (já com a
//     animação/transição do momento) e pintados no canvas 2D do espectador.
//   - VR: malhas presas à cabeça (vr-effects.js). Elas saem da câmera do
//     espectador e são pintadas em 2D com a mesma cor e opacidade.

const NO_RESTORE = () => {};

function vrEffects(scene) {
  return scene?.querySelector?.('[vr-effects]')?.components?.['vr-effects'] || null;
}

// Do fundo para a frente, como o headset ordena (esferas a 0,4 m, planos a 0,35-0,38 m).
function overlays(fx) {
  if (!fx) return [];
  return [
    { mesh: fx.contactTint, kind: 'fill' },
    { mesh: fx.enragedTint, kind: 'fill' },
    { mesh: fx.veil, kind: 'fill' },
    { mesh: fx.enragedVignette, kind: 'vignette' },
    { mesh: fx.vignettes?.madness, kind: 'vignette' },
    { mesh: fx.vignettes?.visor, kind: 'vignette' },
    { mesh: fx.vignettes?.contact, kind: 'vignette' },
  ].filter((item) => item.mesh);
}

export function hideVrEffects(scene) {
  const hidden = overlays(vrEffects(scene)).map((item) => item.mesh).filter((mesh) => mesh.visible);
  if (!hidden.length) return NO_RESTORE;
  hidden.forEach((mesh) => { mesh.visible = false; });
  return () => hidden.forEach((mesh) => { mesh.visible = true; });
}

function rgba(color, alpha) {
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);
  return `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

// Mesma vinheta do vr-effects: plano de 1,1 m a ~0,35 m, transparente até 1/8
// do raio e opaca na borda (textura radial de 256 px).
export function drawVrEffects(ctx, scene, w, h, fovDeg = 80) {
  const fx = vrEffects(scene);
  if (!fx) return;
  const halfSize = (fx.plane?.parameters?.width || 1.1) / 2;
  const tan = Math.tan(((fovDeg * Math.PI) / 180) / 2);
  ctx.save();
  overlays(fx).forEach(({ mesh, kind }) => {
    if (!mesh.visible) return;
    const opacity = mesh.material.opacity;
    if (!(opacity > 0.01)) return;
    const { color } = mesh.material;
    if (kind === 'fill') {
      ctx.fillStyle = rgba(color, opacity);
      ctx.fillRect(0, 0, w, h);
      return;
    }
    const distance = Math.abs(mesh.position.z) || 0.35;
    const outer = (halfSize / (distance * tan)) * (h / 2);
    const gradient = ctx.createRadialGradient(w / 2, h / 2, outer / 8, w / 2, h / 2, outer);
    gradient.addColorStop(0, rgba(color, 0));
    gradient.addColorStop(1, rgba(color, opacity));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  });
  ctx.restore();
}

// ---------- desktop (CSS) ----------

// radial-gradient(circle, ...) do CSS: centro da tela até o canto mais distante.
function cssRadial(ctx, w, h, stops) {
  const radius = Math.hypot(w / 2, h / 2);
  const gradient = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, radius);
  stops.forEach(([at, color]) => gradient.addColorStop(at, color));
  return gradient;
}

const BLEND = { multiply: 'multiply', screen: 'screen', overlay: 'overlay' };

// Mesmos gradientes do index.html (body.ghost-contact::after etc.).
const AFTER_GRADIENTS = {
  'ghost-contact': [[0, 'rgba(190,0,22,0.18)'], [1, 'rgba(95,0,8,0.68)']],
  'agent-found': [[0, 'rgba(200,0,20,0.35)'], [1, 'rgba(40,0,2,0.92)']],
  'ghost-strike': [[0, 'rgba(120,0,30,0)'], [0.3, 'rgba(120,0,30,0)'], [1, 'rgba(120,0,30,0.75)']],
};
const ENRAGED_GRADIENT = [[0, 'rgba(170,0,16,0.22)'], [0.55, 'rgba(130,0,10,0.38)'], [1, 'rgba(70,0,4,0.8)']];
// Ordem das regras no CSS: a última que casar vence o body::after.
const AFTER_ORDER = ['agent-found', 'ending', 'sanity-lost', 'ghost-contact', 'ghost-strike', 'floor-transition', 'phase-shift'];

function opacityOf(style) {
  const value = Number.parseFloat(style.opacity);
  return Number.isFinite(value) ? value : 1;
}

function drawSource(ctx, source, w, h) {
  ctx.save();
  const filter = getComputedStyle(source).filter;
  if (filter && filter !== 'none' && 'filter' in ctx) {
    // O blur do CSS é em pixels da tela: escala para o tamanho da transmissão.
    const scale = w / (source.clientWidth || w);
    ctx.filter = filter.replace(/blur\(([\d.]+)px\)/g, (_, px) => `blur(${(Number(px) * scale).toFixed(2)}px)`);
  }
  ctx.drawImage(source, 0, 0, w, h);
  ctx.restore();
}

function drawEnragedTint(ctx, w, h) {
  const tint = document.getElementById('enraged-tint');
  if (!tint) return;
  const opacity = opacityOf(getComputedStyle(tint));
  if (opacity <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = cssRadial(ctx, w, h, ENRAGED_GRADIENT);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawBodyAfter(ctx, w, h) {
  const classes = document.body.classList;
  const active = AFTER_ORDER.find((name) => classes.contains(name));
  if (!active) return;
  const after = getComputedStyle(document.body, '::after');
  if (!after.content || after.content === 'none') return;
  const opacity = opacityOf(after);
  if (opacity <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  const blend = BLEND[after.mixBlendMode];
  if (blend) ctx.globalCompositeOperation = blend;
  const stops = AFTER_GRADIENTS[active];
  if (stops) {
    ctx.fillStyle = cssRadial(ctx, w, h, stops);
    ctx.fillRect(0, 0, w, h);
  } else {
    // Telas de fundo liso (sanidade perdida, troca de andar, clarão de fase).
    ctx.fillStyle = after.backgroundColor;
    ctx.fillRect(0, 0, w, h);
    const text = after.content.replace(/^["']|["']$/g, '');
    if (text) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = after.color;
      ctx.font = `${Math.max(10, Math.round(h * 0.035))}px "Courier New", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${(h * 0.035 * 0.18).toFixed(1)}px`;
      ctx.fillText(text, w / 2, h / 2, w * 0.92);
    }
  }
  ctx.restore();
}

// Fita de treinamento no desktop (training-tape.js): o vídeo em tela cheia e a
// faixa SUA VEZ / AGUARDANDO são elementos HTML por cima do canvas, então
// também são pintados aqui (no VR eles já são malhas no mundo).
function visibleOpacity(element) {
  if (!element || !element.isConnected) return 0;
  const style = getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') return 0;
  return opacityOf(style);
}

function drawTrainingTape(ctx, source, w, h) {
  const screen = document.querySelector('.training-tape-screen');
  const opacity = visibleOpacity(screen);
  if (opacity > 0.01) {
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const video = screen.querySelector('video');
    if (video && video.readyState >= 2 && video.videoWidth) {
      // object-fit: contain
      const scale = Math.min(w / video.videoWidth, h / video.videoHeight);
      const vw = video.videoWidth * scale;
      const vh = video.videoHeight * scale;
      ctx.drawImage(video, (w - vw) / 2, (h - vh) / 2, vw, vh);
    }
    ctx.restore();
  }
  const banner = document.querySelector('.training-tape-turn');
  const canvas = banner?.querySelector('canvas');
  if (!canvas || visibleOpacity(banner) <= 0.01) return;
  const area = source.getBoundingClientRect();
  const box = canvas.getBoundingClientRect();
  if (!area.width || !area.height || !box.width) return;
  const sx = w / area.width;
  const sy = h / area.height;
  ctx.drawImage(canvas, (box.left - area.left) * sx, (box.top - area.top) * sy, box.width * sx, box.height * sy);
}

export function drawCssEffects(ctx, source, w, h) {
  drawSource(ctx, source, w, h);
  drawEnragedTint(ctx, w, h);
  drawBodyAfter(ctx, w, h);
  drawTrainingTape(ctx, source, w, h);
}
