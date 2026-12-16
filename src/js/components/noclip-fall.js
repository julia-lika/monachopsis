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
// Desktop: véu preto, pálpebras (canvas por cima da tela) e blur no canvas.
// VR: pálpebras num plano preso à cabeça; o vr-effects lê
// window.quantumPlayer.noclip = { dark, blur } para o véu e a vinheta.

const SINK_MS = 1300; // afundando no chão do andar atual
const VOID_MS = 550; // escuro entre os andares (o andar novo é montado aqui)
const SINK_DEPTH = 2.4; // m abaixo do chão ao fim da descida
const GRAVITY = 7.4; // m/s² (um pouco mais lento que a real: dá tempo de ver o teto)
const ABOVE_CEILING = 0.55; // olhos começam esse tanto acima do teto
const LAND_MS = 2900; // bater no chão, piscar e levantar
const KNEE_DIP = 0.8; // m que a cabeça desce no impacto
const MAX_FALL_MS = 3000; // segurança: não cai para sempre

const smooth = (v) => v * v * (3 - 2 * v);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Piscadas no estilo da referência da Lika (vídeo "Eye Blink Green Screen
// Transition"): as pálpebras fecham em formato de olho (a abertura é uma lente
// larga, mais estreita nos cantos), com borda macia, e reabrem tremendo: abrem
// pela metade, fecham de novo um pouco e só então abrem de vez.
// Quadros-chave [ms, fechamento]: 0 = olho aberto, 1 = fechado.
const SINK_EYES = [[0, 0], [90, 0.38], [230, 0.38], [380, 0.03], [520, 0.03], [640, 0.3], [760, 0.7], [900, 0.78], [1080, 0.86], [1250, 1]];
const FALL_EYES = [[0, 1], [140, 0.48], [210, 0.62], [380, 0]];
const LAND_EYES = [
  [0, 0], [70, 1], // o impacto fecha os olhos na hora
  [420, 1], [620, 0.5], [720, 0.8], [900, 0.35], [1000, 0.42], [1250, 0.1], // abre tremendo
  [1500, 0.1], [1650, 0.65], [1780, 0.85], [1880, 1], // pisca de novo, pesado
  [2150, 1], [2300, 0.45], [2400, 0.6], [2700, 0], // e reabre
];

function keyframes(frames, ms) {
  if (ms <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i += 1) {
    const [t1, v1] = frames[i];
    if (ms <= t1) {
      const [t0, v0] = frames[i - 1];
      return v0 + (v1 - v0) * smooth((ms - t0) / (t1 - t0));
    }
  }
  return frames[frames.length - 1][1];
}

// Desenha as pálpebras num canvas 2D: preto com um buraco em forma de olho.
function drawEyes(context, width, height, closed) {
  context.clearRect(0, 0, width, height);
  if (closed <= 0.002) return;
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = '#000';
  context.fillRect(0, 0, width, height);
  const open = 1 - clamp01(closed);
  if (open <= 0.01) return;
  context.save();
  context.globalCompositeOperation = 'destination-out';
  context.translate(width / 2, height / 2);
  // Bem mais larga que a tela: no meio a abertura vai de ponta a ponta e
  // estreita nos cantos, como na referência.
  context.scale(width * 0.98, Math.max(1, height * 0.9 * open));
  const hole = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  hole.addColorStop(0, 'rgba(0,0,0,1)');
  hole.addColorStop(0.8, 'rgba(0,0,0,1)');
  hole.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = hole;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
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
    if (this.vrEyesPlane) {
      this.vrEyesPlane.parent?.remove(this.vrEyesPlane);
      this.vrEyesPlane.material.map.dispose();
      this.vrEyesPlane.material.dispose();
      this.vrEyesPlane.geometry.dispose();
      this.vrEyesPlane = null;
    }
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
      eyes = keyframes(SINK_EYES, elapsed);
      if (t >= 1) this.enterVoid();
    } else if (this.stage === 'void') {
      dark = 1;
      blur = 10;
      if (elapsed >= VOID_MS) this.enterFall();
    } else if (this.stage === 'fall') {
      const s = elapsed / 1000;
      rig.position.y = this.fallFrom - 0.5 * GRAVITY * s * s;
      // Os olhos abrem rápido (tremendo): dá para ver o teto passando.
      eyes = keyframes(FALL_EYES, elapsed);
      blur = 6 - 3 * clamp01(elapsed / 400);
      if (rig.position.y <= 0 || elapsed > MAX_FALL_MS) this.land();
    } else if (this.stage === 'land') {
      const t = clamp01(elapsed / LAND_MS);
      // Joelhos cedem na hora e a cabeça volta devagar.
      const down = clamp01(elapsed / 110);
      const up = smooth(clamp01((elapsed - 350) / 1500));
      rig.position.y = -KNEE_DIP * smooth(down) * (1 - up);
      eyes = keyframes(LAND_EYES, elapsed);
      blur = 9 * (1 - smooth(t));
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
    window.quantumPlayer.noclip = { dark, blur: clamp01(blur / 10) };
    this.renderEyes(eyes);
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
  },

  // Pálpebras: no desktop, um canvas por cima da tela; no VR, o mesmo desenho
  // num plano preso à cabeça (cobre o campo de visão do Quest).
  renderEyes(closed) {
    const inVr = this.el.sceneEl.is('vr-mode');
    if (inVr) {
      if (this.eyesCanvas) this.eyesCanvas.style.display = 'none';
      const plane = this.vrEyes();
      if (!plane) return;
      plane.visible = closed > 0.002;
      if (plane.visible && Math.abs(closed - (this.lastVrEyes ?? -1)) > 0.004) {
        drawEyes(this.vrEyesContext, 256, 256, closed);
        plane.material.map.needsUpdate = true;
        this.lastVrEyes = closed;
      }
      return;
    }
    if (this.vrEyesPlane) this.vrEyesPlane.visible = false;
    const canvas = this.desktopEyes();
    canvas.style.display = closed > 0.002 ? 'block' : 'none';
    if (closed > 0.002 && Math.abs(closed - (this.lastEyes ?? -1)) > 0.004) {
      drawEyes(canvas.getContext('2d'), canvas.width, canvas.height, closed);
      this.lastEyes = closed;
    }
  },

  desktopEyes() {
    if (!this.eyesCanvas) {
      // Resolução baixa de propósito: esticado, o desenho fica com a borda macia.
      this.eyesCanvas = document.createElement('canvas');
      this.eyesCanvas.width = 320;
      this.eyesCanvas.height = 180;
      this.eyesCanvas.id = 'noclip-eyes';
      Object.assign(this.eyesCanvas.style, {
        position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '44', pointerEvents: 'none', display: 'none',
      });
      document.body.appendChild(this.eyesCanvas);
    }
    return this.eyesCanvas;
  },

  vrEyes() {
    if (this.vrEyesPlane) return this.vrEyesPlane;
    const head = this.headEl?.object3D;
    if (!head) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    this.vrEyesContext = canvas.getContext('2d');
    const material = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false, depthWrite: false, fog: false,
    });
    this.vrEyesPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), material);
    this.vrEyesPlane.position.z = -0.3;
    this.vrEyesPlane.renderOrder = 1001;
    this.vrEyesPlane.frustumCulled = false;
    this.vrEyesPlane.visible = false;
    head.add(this.vrEyesPlane);
    return this.vrEyesPlane;
  },

  desktopVeil() {
    if (!this.veil) {
      this.veil = document.createElement('div');
      this.veil.id = 'noclip-veil';
      Object.assign(this.veil.style, {
        position: 'fixed', inset: '0', zIndex: '43', pointerEvents: 'none', background: '#000', opacity: '0',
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
    this.eyesCanvas?.remove();
    this.eyesCanvas = null;
    this.lastEyes = null;
    if (this.vrEyesPlane) this.vrEyesPlane.visible = false;
  },
});
