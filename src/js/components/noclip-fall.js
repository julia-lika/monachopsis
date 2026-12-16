// Noclip entre os andares, em primeira pessoa.
// Em vez da tela preta com letreiro, o jogador atravessa o chão do andar em que
// está (a visão embaça e escurece, a respiração acelera), fica um instante no
// escuro e sai pelo teto do andar novo, despencando até o chão. Ao bater no chão
// os joelhos cedem, a visão treme e os olhos piscam até a imagem voltar.
//
// Uso: document.querySelector('#player').components['noclip-fall'].noclip(swap)
//   swap(): monta o andar novo (chamado com a tela preta). Devolve uma Promise
//   que resolve quando o jogador termina de levantar.
//
// O rig sobe e desce por `rig.position.y`. Enquanto a animação roda o
// swim-controller (que também mexe nessa altura) fica parado.
// Desktop: véu preto, pálpebras (#eyelid-top/#eyelid-bottom) e blur no canvas.
// VR: o vr-effects lê window.quantumPlayer.noclip = { dark, blur }.

const SINK_MS = 1300; // afundando no chão do andar atual
const VOID_MS = 550; // escuro entre os andares (o andar novo é montado aqui)
const SINK_DEPTH = 2.4; // m abaixo do chão ao fim da descida
const GRAVITY = 7.4; // m/s² (um pouco mais lento que a real: dá tempo de ver o teto)
const ABOVE_CEILING = 0.55; // olhos começam esse tanto acima do teto
const LAND_MS = 2800; // bater no chão, piscar e levantar
const KNEE_DIP = 0.8; // m que a cabeça desce no impacto
const MAX_FALL_MS = 3000; // segurança: não cai para sempre

const smooth = (v) => v * v * (3 - 2 * v);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Mesma curva do piscar lento (CSS eyelid-blink e vr-effects 'blink'):
// 0 = olho aberto, 1 = fechado.
function blinkCurve(t) {
  if (t < 0.12) return 1;
  if (t < 0.3) return 1 - 0.75 * smooth((t - 0.12) / 0.18);
  if (t < 0.42) return 0.25 + 0.75 * smooth((t - 0.3) / 0.12);
  if (t < 0.5) return 1;
  if (t < 0.68) return 1 - 0.8 * smooth((t - 0.5) / 0.18);
  if (t < 0.74) return 0.2 + 0.4 * smooth((t - 0.68) / 0.06);
  return 0.6 * (1 - smooth((t - 0.74) / 0.26));
}

// ---------------------------------------------------------------------------
// Sons sintetizados (respiração, vento da queda e o baque no chão).
function audioContext() {
  const shared = window.quantumSfx?.context;
  if (shared) return shared;
  if (!audioContext.own) {
    const Context = window.AudioContext || window.webkitAudioContext;
    audioContext.own = Context ? new Context() : null;
  }
  return audioContext.own;
}

function noiseBuffer(context) {
  if (noiseBuffer.cache?.sampleRate === context.sampleRate) return noiseBuffer.cache;
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  // Ruído rosado aproximado: soa mais como ar do que o branco.
  let b0 = 0; let b1 = 0; let b2 = 0;
  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
  }
  noiseBuffer.cache = buffer;
  return buffer;
}

// Um fôlego: ruído num passa-banda com envelope. inhale = mais agudo e subindo.
function breath(context, at, { duration, volume, inhale }) {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = inhale ? 1.4 : 0.9;
  const from = inhale ? 900 : 1100;
  const to = inhale ? 1700 : 520;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + duration);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + duration * (inhale ? 0.55 : 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  source.connect(filter).connect(gain).connect(context.destination);
  source.start(at, Math.random());
  source.stop(at + duration + 0.05);
}

// Respiração ofegante gravada (breathing-fast.mp3): um trecho do arquivo ao
// afundar e outro depois do tombo. Se o arquivo ainda não foi decodificado,
// cai na respiração sintetizada de antes.
const BREATH_SOUND = 'assets/audio/breathing-fast.mp3';
const BREATH_SINK = { from: 0.25, duration: 2.75, volume: 0.8, pairs: 3, gap: 0.02, synthVolume: 0.32 };
const BREATH_LAND = { from: 2.9, duration: 2.1, volume: 0.9, pairs: 2, gap: 0.12, synthVolume: 0.38 };

function breathing(context, at, { from, duration, volume, pairs, gap, synthVolume }) {
  const sfx = window.quantumSfx;
  if (sfx && sfx.context === context
    && sfx.playSegment(BREATH_SOUND, { from, duration, volume, at, fadeIn: 0.05, fadeOut: 0.4 })) return;
  let t = at;
  for (let i = 0; i < pairs; i += 1) {
    const inhale = 0.32 + Math.random() * 0.12;
    const exhale = 0.42 + Math.random() * 0.15;
    breath(context, t, { duration: inhale, volume: synthVolume * (0.8 + Math.random() * 0.3), inhale: true });
    breath(context, t + inhale + 0.04, { duration: exhale, volume: synthVolume * 0.85, inhale: false });
    t += inhale + exhale + gap;
  }
}

// Vento subindo enquanto cai (passa-baixa abrindo).
function whoosh(context, at, duration) {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(250, at);
  filter.frequency.exponentialRampToValueAtTime(2200, at + duration);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.5, at + duration * 0.9);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration + 0.08);
  source.connect(filter).connect(gain).connect(context.destination);
  source.start(at);
  source.stop(at + duration + 0.12);
}

// Baque surdo no carpete: grave caindo de 90 para 38 Hz e um sopro abafado.
function thud(context, at) {
  const osc = context.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(90, at);
  osc.frequency.exponentialRampToValueAtTime(38, at + 0.3);
  const body = context.createGain();
  body.gain.setValueAtTime(1, at);
  body.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
  osc.connect(body).connect(context.destination);
  osc.start(at);
  osc.stop(at + 0.5);

  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 380;
  const gain = context.createGain();
  gain.gain.setValueAtTime(1.4, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
  source.connect(filter).connect(gain).connect(context.destination);
  source.start(at);
  source.stop(at + 0.3);
}

// ---------------------------------------------------------------------------

AFRAME.registerComponent('noclip-fall', {
  init() {
    this.running = false;
    this.stage = null;
    this.headEl = this.el.querySelector('[camera]');
  },

  remove() {
    this.cleanupDesktop();
    if (window.quantumPlayer) window.quantumPlayer.noclip = null;
  },

  noclip(swap) {
    if (this.running) return this.promise;
    this.running = true;
    this.swap = swap;
    this.startStage('sink');
    this.promise = new Promise((resolve) => { this.resolve = resolve; });

    const context = audioContext();
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      const now = context.currentTime;
      // Respiração curta e nervosa enquanto afunda e no escuro.
      breathing(context, now + 0.05, BREATH_SINK);
    }
    return this.promise;
  },

  startStage(name) {
    this.stage = name;
    this.stageAt = performance.now();
  },

  eyeHeight() {
    const y = this.headEl?.object3D.position.y;
    return Number.isFinite(y) && y > 0.3 ? y : 1.6;
  },

  ceilingHeight() {
    const ceiling = document.getElementById('backrooms-ceiling');
    const y = ceiling?.object3D.position.y;
    return Number.isFinite(y) && y > 1 ? y : 2.8;
  },

  tick() {
    if (!this.running) return;
    const rig = this.el.object3D;
    const elapsed = performance.now() - this.stageAt;
    let dark = 0;
    let blur = 0;
    let eyes = 0; // pálpebras: 0 abertas, 1 fechadas
    let shake = 0;

    if (this.stage === 'sink') {
      const t = clamp01(elapsed / SINK_MS);
      // Começa devagar (o chão cede) e acelera.
      rig.position.y = -SINK_DEPTH * t * t;
      blur = 10 * smooth(t);
      dark = smooth(clamp01((t - 0.35) / 0.6));
      eyes = 0.35 * Math.sin(Math.PI * clamp01(t / 0.5)); // um meio piscar assustado
      if (t >= 1) this.enterVoid();
    } else if (this.stage === 'void') {
      dark = 1;
      blur = 10;
      if (elapsed >= VOID_MS) this.enterFall();
    } else if (this.stage === 'fall') {
      const s = elapsed / 1000;
      rig.position.y = this.fallFrom - 0.5 * GRAVITY * s * s;
      // Abre o escuro rápido: dá para ver o teto passando.
      dark = 1 - smooth(clamp01(elapsed / 260));
      blur = 6 - 3 * clamp01(elapsed / 400);
      if (rig.position.y <= 0 || elapsed > MAX_FALL_MS) this.land();
    } else if (this.stage === 'land') {
      const t = clamp01(elapsed / LAND_MS);
      // Joelhos cedem na hora e a cabeça volta devagar.
      const down = clamp01(elapsed / 110);
      const up = smooth(clamp01((elapsed - 350) / 1500));
      rig.position.y = -KNEE_DIP * smooth(down) * (1 - up);
      eyes = blinkCurve(t);
      blur = 9 * (1 - smooth(t));
      dark = 0.25 * (1 - smooth(clamp01(t / 0.3)));
      shake = Math.max(0, 1 - elapsed / 380);
      if (t >= 1) this.finish();
    }

    this.render({ dark, blur, eyes, shake });
  },

  enterVoid() {
    this.startStage('void');
    try {
      this.swap?.();
    } catch (error) {
      // O andar novo falhou: o jogador não fica preso no escuro.
      console.error('[noclip-fall] falha ao montar o andar', error);
    }
  },

  enterFall() {
    this.fallFrom = this.ceilingHeight() + ABOVE_CEILING - this.eyeHeight();
    this.el.object3D.position.y = this.fallFrom;
    this.startStage('fall');
    const context = audioContext();
    if (context) {
      const duration = Math.min(MAX_FALL_MS / 1000, Math.sqrt((2 * Math.max(0.2, this.fallFrom)) / GRAVITY));
      whoosh(context, context.currentTime, duration);
    }
  },

  land() {
    this.el.object3D.position.y = 0;
    this.startStage('land');
    const context = audioContext();
    if (context) {
      const now = context.currentTime;
      thud(context, now);
      // Fôlego pesado depois do tombo.
      breathing(context, now + 0.45, BREATH_LAND);
    }
  },

  finish() {
    this.el.object3D.position.y = 0;
    this.running = false;
    this.stage = null;
    this.render({ dark: 0, blur: 0, eyes: 0, shake: 0 });
    this.cleanupDesktop();
    if (window.quantumPlayer) window.quantumPlayer.noclip = null;
    const resolve = this.resolve;
    this.resolve = null;
    this.swap = null;
    resolve?.();
  },

  // -------------------------------------------------------------------------
  render({ dark, blur, eyes, shake }) {
    window.quantumPlayer = window.quantumPlayer || {};
    // VR: o vr-effects usa o véu e a vinheta (blur não existe no headset).
    window.quantumPlayer.noclip = { dark: Math.max(dark, eyes), blur: clamp01(blur / 10) };
    if (this.el.sceneEl.is('vr-mode')) return;

    const veil = this.desktopVeil();
    veil.style.opacity = String(dark);
    const canvas = this.el.sceneEl.canvas;
    if (canvas) {
      canvas.style.filter = blur > 0.05 || dark > 0.01
        ? `blur(${blur.toFixed(1)}px) brightness(${(1 - 0.35 * clamp01(blur / 10)).toFixed(2)})`
        : '';
      if (shake > 0) {
        const amount = 14 * shake;
        canvas.style.transform = `translate(${((Math.random() - 0.5) * amount).toFixed(1)}px, ${((Math.random() - 0.5) * amount).toFixed(1)}px)`;
      } else {
        canvas.style.transform = '';
      }
    }
    const top = document.getElementById('eyelid-top');
    const bottom = document.getElementById('eyelid-bottom');
    if (top) top.style.transform = eyes > 0.001 ? `translateY(${(-100 * (1 - eyes)).toFixed(1)}%)` : '';
    if (bottom) bottom.style.transform = eyes > 0.001 ? `translateY(${(100 * (1 - eyes)).toFixed(1)}%)` : '';
  },

  desktopVeil() {
    if (!this.veil) {
      this.veil = document.createElement('div');
      this.veil.id = 'noclip-veil';
      Object.assign(this.veil.style, {
        position: 'fixed', inset: '0', zIndex: '31', pointerEvents: 'none', background: '#000', opacity: '0',
      });
      document.body.appendChild(this.veil);
    }
    return this.veil;
  },

  cleanupDesktop() {
    this.veil?.remove();
    this.veil = null;
    const canvas = this.el.sceneEl?.canvas;
    if (canvas) {
      canvas.style.filter = '';
      canvas.style.transform = '';
    }
    ['eyelid-top', 'eyelid-bottom'].forEach((id) => {
      const lid = document.getElementById(id);
      if (lid) lid.style.transform = '';
    });
  },
});
