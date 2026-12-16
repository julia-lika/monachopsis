// Modo espectador, lado dos jogadores (explorador e operador).
// O espectador (espectador.html) entra na sala falando com o operador; o
// operador passa o id dele ao explorador e cada jogador liga para o espectador
// com duas chamadas PeerJS:
//   - 'tela': a imagem do jogo (num canvas 2D próprio, a resolução e fps que o
//     espectador pedir) + o som do jogo daquele jogador (audio-tap.js);
//   - 'voz': o microfone do jogador. O espectador atende essa com o microfone
//     dele, que toca aqui limpo (sem o efeito de rádio, para soar diferente).
// No VR o canvas do A-Frame não é desenhado (a imagem vai para o headset),
// então a tela sai de uma câmera extra renderizada numa textura pequena e
// copiada para o canvas 2D só nos quadros enviados.
// Os efeitos de tela (vermelho do contato com o Skin Stealer/umibozu, entidade
// furiosa, clarões) ficam fora dessa imagem: no desktop são CSS por cima do
// canvas e no VR são malhas presas à cabeça (vr-effects). Por isso eles são
// redesenhados aqui no canvas 2D, por cima de cada quadro (cast-effects.js).

import { drawCssEffects, drawVrEffects, hideVrEffects } from './cast-effects.js?v=2';

const DEFAULTS = { height: 360, fps: 15 };
const ASPECT = 16 / 9;

function clampConfig(config = {}) {
  const height = [240, 360, 480, 720].includes(Number(config.height)) ? Number(config.height) : DEFAULTS.height;
  const fps = Math.min(30, Math.max(5, Math.round(Number(config.fps) || DEFAULTS.fps)));
  return { height, fps };
}

function hint(text) {
  document.querySelector('a-scene')?.emit('interaction-hint', { text });
}

function createScreen() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  let config = clampConfig();
  let target = null;
  let pixels = null;
  let image = null;
  let lastAt = 0;
  // Diagnóstico mandado ao espectador (aparece no canto de cada tela).
  const stats = { frames: 0, errors: 0, lastError: '', xr: false };
  const camera = new THREE.PerspectiveCamera(80, ASPECT, 0.05, 200);

  function resize() {
    canvas.height = config.height;
    canvas.width = Math.round(config.height * ASPECT);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    target?.dispose();
    target = null;
    pixels = null;
    image = null;
  }
  resize();

  function frameFromXr(scene, renderer) {
    const w = canvas.width;
    const h = canvas.height;
    if (!target) {
      target = new THREE.WebGLRenderTarget(w, h);
      if ('colorSpace' in target.texture) target.texture.colorSpace = THREE.SRGBColorSpace;
      pixels = new Uint8Array(w * h * 4);
      image = ctx.createImageData(w, h);
    }
    const xrCamera = renderer.xr.getCamera();
    xrCamera.updateMatrixWorld?.(true);
    camera.matrixAutoUpdate = false;
    camera.matrixWorld.copy(xrCamera.matrixWorld);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const previous = renderer.getRenderTarget();
    const xrEnabled = renderer.xr.enabled;
    renderer.xr.enabled = false;
    renderer.setRenderTarget(target);
    // As malhas do vr-effects saem desta câmera (são redesenhadas em 2D, com a
    // mesma opacidade, em drawVrEffects), para não dobrar o efeito nem depender
    // de a cabeça do A-Frame acompanhar a pose do headset.
    const restore = hideVrEffects(scene);
    try {
      renderer.render(scene.object3D, camera);
    } finally {
      restore();
    }
    renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
    renderer.setRenderTarget(previous);
    renderer.xr.enabled = xrEnabled;
    // O WebGL lê de baixo para cima: vira as linhas.
    const row = w * 4;
    for (let y = 0; y < h; y += 1) image.data.set(pixels.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    ctx.putImageData(image, 0, 0);
    drawVrEffects(ctx, scene, w, h, camera.fov);
  }

  function capture(scene) {
    const renderer = scene.renderer;
    if (!renderer) return;
    try {
      stats.xr = renderer.xr.isPresenting;
      if (renderer.xr.isPresenting) frameFromXr(scene, renderer);
      else drawCssEffects(ctx, scene.canvas, canvas.width, canvas.height);
      stats.frames += 1;
    } catch (error) {
      stats.errors += 1;
      stats.lastError = String(error?.message || error).slice(0, 120);
      console.warn('[espectador] quadro perdido', error);
    }
  }

  return {
    canvas,
    stats,
    // Sem fps fixo: sai um quadro a cada desenho no canvas (no ritmo pedido).
    stream: canvas.captureStream(),
    setConfig(next) {
      const was = config;
      config = clampConfig(next);
      if (config.height !== was.height) resize();
    },
    // Chamado no tock da cena (logo depois de desenhar o quadro).
    tock(scene) {
      const now = performance.now();
      if (now - lastAt < 1000 / config.fps - 2) return;
      lastAt = now;
      capture(scene);
    },
  };
}

export function spectatorCast({ peer, role, micStream }) {
  const label = role === 'host' ? 'operador' : 'explorador';
  const spectators = new Map();
  // Espectadores que já estão recebendo a imagem deste jogador (o espectador
  // avisa com 'cast-ok' quando os quadros chegam). A fita de treinamento
  // (training-tape.js) só começa quando há pelo menos um.
  const watching = new Set();
  // Além do aviso do espectador, confere aqui mesmo: a chamada da imagem com a
  // rede conectada e quadros já desenhados também conta (não depende de a
  // mensagem 'cast-ok' chegar).
  function delivering() {
    if ((screen?.stats.frames || 0) < 3) return false;
    return [...spectators.values()].some((entry) => {
      const pc = entry.calls[0]?.peerConnection;
      const state = pc?.iceConnectionState;
      return state === 'connected' || state === 'completed' || pc?.connectionState === 'connected';
    });
  }
  window.quantumSpectatorCast = { watching: () => watching.size > 0 || delivering() };
  let screen = null;
  const voiceOut = new Audio();
  voiceOut.autoplay = true;
  voiceOut.__quantumTapped = true;
  let inFrame = false;

  function scene() {
    return document.querySelector('a-scene');
  }

  function mainFrame(renderer, camera) {
    const target = renderer.getRenderTarget();
    if (target === null) return true;
    return renderer.xr.isPresenting && (target.isXRRenderTarget === true || camera?.isArrayCamera === true);
  }

  function ensureScreen() {
    if (screen) return screen;
    screen = createScreen();
    const el = scene();
    const begin = () => {
      // Depois de cada quadro desenhado (fora do quadro: render recursivo não).
      // Só o quadro principal conta: no desktop ele vai para a tela (render
      // target nulo); no VR o three.js desenha no render target do próprio
      // headset (isXRRenderTarget, com a câmera dupla dos olhos), nunca nulo.
      // Renders em texturas (monitores, câmeras) ficam de fora.
      el.object3D.onAfterRender = (renderer, _scene, camera) => {
        if (inFrame || !spectators.size || !mainFrame(renderer, camera)) return;
        inFrame = true;
        try { screen.tock(el); } finally { inFrame = false; }
      };
    };
    if (el?.renderer) begin();
    else el?.addEventListener('renderstart', begin, { once: true });
    return screen;
  }

  function tracks() {
    const out = [];
    const video = ensureScreen().stream.getVideoTracks()[0];
    if (video) out.push(video);
    const game = window.quantumAudioTap?.stream?.().getAudioTracks()[0];
    if (game) out.push(game);
    return new MediaStream(out);
  }

  function voiceStream() {
    const mic = micStream?.();
    if (mic && mic.getAudioTracks().some((track) => track.readyState === 'live')) return mic;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      return new Context().createMediaStreamDestination().stream;
    } catch {
      return null;
    }
  }

  function add(id) {
    if (!id || spectators.has(id) || !peer || peer.destroyed) return;
    const entry = { id, calls: [] };
    spectators.set(id, entry);
    const tela = peer.call(id, tracks(), { metadata: { cast: 'tela', role: label } });
    const voice = voiceStream();
    const voz = voice ? peer.call(id, voice, { metadata: { cast: 'voz', role: label } }) : null;
    entry.calls = [tela, voz].filter(Boolean);
    voz?.on('stream', (stream) => {
      voiceOut.srcObject = stream;
      voiceOut.play().catch(() => {});
    });
    entry.calls.forEach((call) => {
      call.on('close', () => remove(id));
      call.on('error', () => remove(id));
    });
    hint('ESPECTADOR CONECTADO — Alguém está assistindo a partida (e pode falar com vocês).');
  }

  function remove(id) {
    const entry = spectators.get(id);
    if (!entry) return;
    spectators.delete(id);
    watching.delete(id);
    entry.calls.forEach((call) => { try { call.close(); } catch { /* ok */ } });
    if (!spectators.size) voiceOut.srcObject = null;
  }

  // Microfone do jogador trocado (permissão tardia ou o headset reabriu): troca
  // também na chamada de voz do espectador.
  function swapMic(stream) {
    const track = stream?.getAudioTracks()[0];
    if (!track) return;
    spectators.forEach((entry) => entry.calls.forEach((call) => {
      if (call.metadata?.cast !== 'voz') return;
      call.peerConnection?.getSenders().find((sender) => sender.track?.kind === 'audio')?.replaceTrack(track).catch(() => {});
    }));
  }

  // Canal de controle do espectador (resolução e fps).
  const controls = new Set();
  window.setInterval(() => {
    if (!controls.size) return;
    const el = scene();
    const message = {
      t: 'cast-stats',
      role: label,
      frames: screen?.stats.frames || 0,
      errors: screen?.stats.errors || 0,
      lastError: screen?.stats.lastError || '',
      xr: Boolean(el?.renderer?.xr?.isPresenting),
      calling: spectators.size,
      hidden: document.hidden,
    };
    controls.forEach((conn) => { if (conn.open) conn.send(message); });
  }, 2000);

  function control(conn) {
    controls.add(conn);
    conn.on('close', () => controls.delete(conn));
    conn.on('data', (message) => {
      if (message?.t === 'cast-config') ensureScreen().setConfig(message);
      if (message?.t === 'cast-ok' && spectators.has(conn.peer)) watching.add(conn.peer);
    });
  }

  return {
    add,
    remove,
    swapMic,
    control,
    ids: () => [...spectators.keys()],
    get count() { return spectators.size; },
  };
}
