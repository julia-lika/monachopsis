// Som em loop sem emenda. O <audio loop> do navegador deixa um pequeno silêncio
// a cada volta (e o mp3 tem frames vazios no começo/fim). Aqui o arquivo é
// decodificado uma vez, os silêncios das pontas são cortados e o fim é misturado
// com o começo (crossfade) dentro do próprio buffer, que toca com loop do Web
// Audio: a volta não tem corte nenhum.
// Mesma interface usada no jogo para Audio: play() (promessa), pause(), paused, volume.
let context = null;
const buffers = new Map();

function audioContext() {
  if (!context) {
    const Context = window.AudioContext || window.webkitAudioContext;
    context = Context ? new Context() : null;
    // Se o navegador ainda não liberou o áudio, libera no primeiro toque/tecla.
    const unlock = () => context?.state === 'suspended' && context.resume().catch(() => {});
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => window.addEventListener(type, unlock, { passive: true }));
  }
  return context;
}

// Primeiro/último trecho com som de verdade (ignora o silêncio das pontas).
function soundRange(buffer, threshold = 0.004) {
  const step = Math.max(1, Math.round(buffer.sampleRate * 0.01));
  const loud = (index) => {
    for (let c = 0; c < buffer.numberOfChannels; c += 1) {
      const data = buffer.getChannelData(c);
      let peak = 0;
      for (let i = index; i < Math.min(data.length, index + step); i += 1) peak = Math.max(peak, Math.abs(data[i]));
      if (peak > threshold) return true;
    }
    return false;
  };
  let start = 0;
  while (start < buffer.length - step && !loud(start)) start += step;
  let end = buffer.length;
  while (end - step > start && !loud(end - step)) end -= step;
  return { start, end };
}

// Buffer que dá a volta sozinho: o fim já vem misturado com o começo.
export function makeLoopBuffer(ctx, buffer, fadeSeconds = 1.5) {
  const { start, end } = soundRange(buffer);
  const length = end - start;
  const fade = Math.min(Math.round(fadeSeconds * buffer.sampleRate), Math.floor(length / 4));
  const outLength = length - fade;
  const out = ctx.createBuffer(buffer.numberOfChannels, outLength, buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const input = buffer.getChannelData(c).subarray(start, end);
    const output = out.getChannelData(c);
    // out[i] = in[fade + i]; nos últimos `fade` samples o fim some e o começo entra.
    output.set(input.subarray(fade, length));
    const tail = outLength - fade;
    for (let j = 0; j < fade; j += 1) {
      const t = (j + 0.5) / fade;
      output[tail + j] = input[fade + tail + j] * Math.sqrt(1 - t) + input[j] * Math.sqrt(t);
    }
  }
  return out;
}

function load(url) {
  if (!buffers.has(url)) {
    const ctx = audioContext();
    buffers.set(url, fetch(url)
      .then((response) => response.arrayBuffer())
      .then((data) => new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject)))
      .then((buffer) => makeLoopBuffer(ctx, buffer)));
  }
  return buffers.get(url);
}

export class SeamlessLoop {
  // spatial: true passa o som por um PannerNode (HRTF) para vir de um lugar no
  // espaço; setPosition(x, y, z) recebe a posição relativa à cabeça (x direita,
  // y cima, -z frente). O volume pela distância fica com quem chama (volume).
  constructor(url, volume = 1, { spatial = false } = {}) {
    this.url = url;
    this.spatial = spatial;
    this.relative = [0, 0, -1];
    this.toneHz = 20000;
    this.wanted = false;
    this.source = null;
    this.gainValue = volume;
    this.fallback = null;
  }

  // Baixa e prepara o som antes da hora de tocar (o primeiro play sai na hora).
  preload() {
    if (audioContext()) load(this.url).catch(() => {});
  }

  get paused() {
    return !this.wanted;
  }

  get volume() {
    return this.gainValue;
  }

  set volume(value) {
    this.gainValue = value;
    if (this.gain) this.gain.gain.value = value;
    if (this.fallback) this.fallback.volume = Math.min(1, value);
  }

  // Só no spatial: corte do passa-baixa em Hz (som mais abafado quanto menor).
  setTone(hz) {
    this.toneHz = hz;
    if (this.filter) this.filter.frequency.setTargetAtTime(hz, this.filter.context.currentTime, 0.08);
  }

  setPosition(x, y, z) {
    this.relative = [x, y, z];
    if (!this.panner) return;
    if (this.panner.positionX) {
      const t = this.panner.context.currentTime;
      this.panner.positionX.setTargetAtTime(x, t, 0.05);
      this.panner.positionY.setTargetAtTime(y, t, 0.05);
      this.panner.positionZ.setTargetAtTime(z, t, 0.05);
    } else {
      this.panner.setPosition(x, y, z);
    }
  }

  async play() {
    this.wanted = true;
    const ctx = audioContext();
    if (!ctx) return this.playFallback();
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    let buffer;
    try {
      buffer = await load(this.url);
    } catch {
      return this.playFallback();
    }
    if (!this.wanted || this.source) return undefined;
    this.gain = this.gain || ctx.createGain();
    this.gain.gain.value = this.gainValue;
    if (this.spatial && !this.panner) {
      // O ouvinte fica parado na origem olhando para -z; só a fonte se move.
      this.panner = ctx.createPanner();
      this.panner.panningModel = 'HRTF';
      this.panner.distanceModel = 'linear';
      this.panner.rolloffFactor = 0;
      // Passa-baixa (longe = abafado, perto = cheio, ver setTone) e um
      // limitador no fim, para o volume acima de 1 de perto não estourar.
      this.filter = ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = this.toneHz;
      this.limiter = ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -6;
      this.limiter.knee.value = 0;
      this.limiter.ratio.value = 12;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.25;
      this.gain.connect(this.filter);
      this.filter.connect(this.panner);
      this.panner.connect(this.limiter);
      this.limiter.connect(ctx.destination);
      this.setPosition(...this.relative);
    } else if (!this.spatial) {
      this.gain.connect(ctx.destination);
    }
    this.source = ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.source.connect(this.gain);
    this.source.start();
    return undefined;
  }

  // Sem Web Audio: volta para o <audio loop> comum.
  playFallback() {
    if (!this.fallback) {
      this.fallback = new Audio(this.url);
      this.fallback.loop = true;
    }
    this.fallback.volume = Math.min(1, this.gainValue);
    return this.fallback.play();
  }

  pause() {
    this.wanted = false;
    if (this.source) {
      try {
        this.source.stop();
      } catch {
        // já parado
      }
      this.source.disconnect();
      this.source = null;
    }
    this.fallback?.pause();
  }
}
