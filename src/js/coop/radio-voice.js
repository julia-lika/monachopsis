// Voz do parceiro com cara de rádio (walkie-talkie): banda estreita, um pouco
// de distorção, chiado de fundo e uma estática de rádio quando a pessoa começa
// e termina de falar. Se o navegador não tiver Web Audio, a voz toca normal.

const OPEN_LEVEL = 0.02; // volume (RMS) que conta como "começou a falar"
const CLOSE_LEVEL = 0.012;
const HANGOVER_MS = 380; // silêncio até considerar que parou de falar
const HISS_IDLE = 0.0018; // chiado bem baixo com o rádio em espera
const HISS_TALK = 0.009; // chiado durante a fala
const STATIC_VOLUME = 0.5; // estática do começo e do fim da fala

function distortionCurve(amount) {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i += 1) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return curve;
}

function noiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let crackle = 0;
  for (let i = 0; i < data.length; i += 1) {
    // ruído branco com uns estalos esparsos de estática
    if (Math.random() < 0.00012) crackle = (Math.random() * 2 - 1) * 0.5;
    crackle *= 0.93;
    data[i] = (Math.random() * 2 - 1) * 0.6 + crackle;
  }
  return buffer;
}

export function radioVoice(audio) {
  const Context = window.AudioContext || window.webkitAudioContext;
  // ?semradio na URL: voz limpa, sem o efeito (diagnóstico).
  if (!Context || new URLSearchParams(location.search).has('semradio')) return { stream() {}, element() {}, stop() {} };

  let ctx = null;
  let input = null; // primeiro nó da cadeia de voz
  let hissGain = null;
  let analyser = null;
  let streamSource = null;
  let elementSource = null;
  let squelchBuffer = null;
  let talking = false;
  let quietSince = 0;
  let timer = null;
  let mode = null;

  function running() {
    return Boolean(ctx && ctx.state === 'running');
  }

  function resume() {
    if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {});
  }

  // Enquanto o Web Audio não estiver rodando (no VR não há clique na página
  // para liberá-lo), a voz toca direto pelo <audio>, sem efeito, para nunca
  // ficar muda. Quando ele roda, a voz passa pelo rádio.
  function route() {
    if (mode === 'stream') {
      audio.muted = running() && !elementSource;
    } else if (mode === 'element') {
      if (running() && !elementSource) {
        try {
          elementSource = ctx.createMediaElementSource(audio);
          elementSource.connect(input);
        } catch {
          // fica sem efeito
        }
      }
      audio.muted = false;
    }
  }

  function build() {
    if (ctx) return true;
    try {
      ctx = new Context();
      // A voz não entra no som do jogo mandado ao espectador (audio-tap.js).
      window.quantumAudioTap?.exclude(ctx);
    } catch {
      return false;
    }
    ['pointerdown', 'keydown', 'touchstart', 'click'].forEach((type) => window.addEventListener(type, resume, { passive: true }));
    // VR: entrar no modo imersivo e os gestos das mãos também liberam o áudio.
    const scene = document.querySelector('a-scene');
    scene?.addEventListener('enter-vr', () => {
      resume();
      // O gatilho/pinça do WebXR ('select') conta como gesto do usuário.
      const session = scene.renderer?.xr?.getSession?.();
      session?.addEventListener('selectstart', resume);
      session?.addEventListener('select', resume);
      session?.addEventListener('squeezestart', resume);
    });
    scene?.addEventListener('exit-vr', resume);
    document.getElementById('player')?.addEventListener('hand-pinchstart', resume);
    ctx.addEventListener?.('statechange', route);
    window.setInterval(() => {
      if (!running()) resume();
      route();
    }, 1500);

    // Voz: corta graves e agudos (banda de rádio ~250-4300 Hz), realça
    // um pouco a presença, satura de leve e comprime sem esmagar.
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 240;
    highpass.Q.value = 0.7;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 4300;
    lowpass.Q.value = 0.7;
    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 2000;
    presence.Q.value = 0.9;
    presence.gain.value = 3.5;
    const drive = ctx.createGain();
    drive.gain.value = 1.15;
    const shaper = ctx.createWaveShaper();
    shaper.curve = distortionCurve(3);
    shaper.oversample = '2x';
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.003;
    comp.release.value = 0.18;
    const voiceOut = ctx.createGain();
    voiceOut.gain.value = 1.1;

    input = highpass;
    highpass.connect(lowpass).connect(presence).connect(drive).connect(shaper).connect(comp).connect(voiceOut).connect(ctx.destination);

    // Detector de fala, olhando a voz antes da distorção.
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    presence.connect(analyser);

    // Chiado contínuo, filtrado para soar como estática de rádio.
    const hiss = ctx.createBufferSource();
    hiss.buffer = noiseBuffer(ctx, 3);
    hiss.loop = true;
    const hissBand = ctx.createBiquadFilter();
    hissBand.type = 'bandpass';
    hissBand.frequency.value = 2400;
    hissBand.Q.value = 0.6;
    hissGain = ctx.createGain();
    hissGain.gain.value = 0;
    hiss.connect(hissBand).connect(hissGain).connect(ctx.destination);
    hiss.start();

    squelchBuffer = noiseBuffer(ctx, 0.25);
    loadStatic();
    resume();
    return true;
  }

  // Estática de rádio no começo e no fim de cada fala (freesound
  // "radio-static-6382", cortada em dois pedaços). Enquanto os arquivos não
  // carregam, vale um estouro curto de chiado sintético.
  const STATIC_FILES = { open: 'assets/audio/radio-static-in.mp3?v=1', close: 'assets/audio/radio-static-out.mp3?v=1' };
  const staticBuffers = {};
  function loadStatic() {
    Object.entries(STATIC_FILES).forEach(([key, url]) => {
      if (staticBuffers[key] !== undefined) return;
      staticBuffers[key] = null;
      fetch(url)
        .then((response) => response.arrayBuffer())
        .then((data) => new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail)))
        .then((buffer) => { staticBuffers[key] = buffer; })
        .catch(() => { delete staticBuffers[key]; });
    });
  }

  function squelch(open) {
    const t = ctx.currentTime;
    const file = staticBuffers[open ? 'open' : 'close'];
    if (file) {
      const source = ctx.createBufferSource();
      source.buffer = file;
      const gain = ctx.createGain();
      gain.gain.value = STATIC_VOLUME;
      source.connect(gain).connect(ctx.destination);
      source.start(t);
      return;
    }
    const burst = ctx.createBufferSource();
    burst.buffer = squelchBuffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = open ? 3200 : 2200;
    band.Q.value = 0.8;
    const gain = ctx.createGain();
    const length = open ? 0.09 : 0.16;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    burst.connect(band).connect(gain).connect(ctx.destination);
    burst.start(t);
    burst.stop(t + length + 0.02);
  }

  function setHiss(level) {
    hissGain.gain.setTargetAtTime(level, ctx.currentTime, 0.04);
  }

  function watch() {
    if (timer) return;
    const data = new Float32Array(analyser.fftSize);
    setHiss(HISS_IDLE);
    timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
      const rms = Math.sqrt(sum / data.length);
      window.quantumVoiceIn = rms;
      const now = performance.now();
      if (!talking && rms > OPEN_LEVEL) {
        talking = true;
        squelch(true);
        setHiss(HISS_TALK);
      } else if (talking) {
        if (rms > CLOSE_LEVEL) quietSince = now;
        else if (now - quietSince > HANGOVER_MS) {
          talking = false;
          squelch(false);
          setHiss(HISS_IDLE);
        }
      }
      if (talking && rms > CLOSE_LEVEL) quietSince = now;
    }, 30);
  }

  function detach() {
    if (streamSource) {
      try { streamSource.disconnect(); } catch { /* ok */ }
      streamSource = null;
    }
    if (elementSource) {
      try { elementSource.disconnect(); } catch { /* ok */ }
    }
  }

  return {
    // Voz direta (WebRTC). O elemento <audio> continua tocando a stream, mudo:
    // o Chrome só entrega áudio remoto ao Web Audio se ele estiver tocando.
    // Voz direta (WebRTC): createMediaStreamSource funciona com a stream
    // remota (createMediaElementSource com srcObject dá silêncio no Chrome).
    // O <audio> continua tocando a stream, mudo enquanto o rádio toca.
    stream(stream) {
      if (!build()) return;
      detach();
      try {
        streamSource = ctx.createMediaStreamSource(stream);
      } catch {
        return;
      }
      streamSource.connect(input);
      mode = 'stream';
      route();
      watch();
    },
    // Voz pelo servidor (relay): o próprio elemento <audio> vira a fonte.
    element() {
      if (!build()) return;
      detach();
      mode = 'element';
      if (elementSource) elementSource.connect(input);
      route();
      watch();
    },
    stop() {
      detach();
      mode = null;
      window.clearInterval(timer);
      timer = null;
      if (talking) squelch(false);
      talking = false;
      if (hissGain) setHiss(0);
    },
  };
}
