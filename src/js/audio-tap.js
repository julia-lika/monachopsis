// Escuta de todo o som do jogo para o modo espectador (spectator-cast.js).
// Carrega antes de tudo: anota cada nó Web Audio ligado à saída (ambiências,
// efeitos, sintetizados) e cada <audio> que toca. Quando um espectador entra,
// junta tudo num único MediaStream, sem mexer no que o jogador ouve:
//   - Web Audio: além da saída normal, o nó também vai para uma saída de
//     captura do mesmo contexto (connect extra);
//   - <audio>/<video> com arquivo: element.captureStream() (copia, não desvia).
// A voz do parceiro (radio-voice.js marca o contexto com noTap) fica de fora:
// o espectador recebe as vozes à parte, uma vez cada.
(function () {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context || !window.AudioNode) return;
  const originalConnect = AudioNode.prototype.connect;
  const originalPlay = HTMLMediaElement.prototype.play;
  const pending = [];
  const elements = new Set();
  let mix = null;
  let mixOut = null;
  let active = false;

  function prune() {
    for (let i = pending.length - 1; i >= 0; i -= 1) if (!pending[i].deref()) pending.splice(i, 1);
  }

  function contextTap(context) {
    if (context.__quantumNoTap || context === mix) return null;
    if (!context.__quantumTap) {
      try {
        const dest = context.createMediaStreamDestination();
        const source = mix.createMediaStreamSource(dest.stream);
        source.connect(mixOut);
        context.__quantumTap = dest;
      } catch {
        context.__quantumNoTap = true;
        return null;
      }
    }
    return context.__quantumTap;
  }

  function tapNode(node) {
    const tap = contextTap(node.context);
    if (tap) {
      try { originalConnect.call(node, tap); } catch { /* nó já encerrado */ }
    }
  }

  function tapElement(element) {
    if (element.__quantumTapped || element.srcObject || element.muted) return;
    const capture = element.captureStream || element.mozCaptureStream;
    if (!capture) return;
    const attach = () => {
      try {
        const stream = capture.call(element);
        if (!stream.getAudioTracks().length) return;
        element.__quantumTapped = true;
        const source = mix.createMediaStreamSource(stream);
        source.connect(mixOut);
      } catch { /* sem captura neste navegador */ }
    };
    if (element.readyState >= 2) attach();
    else element.addEventListener('playing', attach, { once: true });
  }

  AudioNode.prototype.connect = function connect(target, ...rest) {
    const result = originalConnect.call(this, target, ...rest);
    if (target instanceof AudioDestinationNode && !this.context.__quantumNoTap) {
      if (active) tapNode(this);
      else {
        pending.push(new WeakRef(this));
        if (pending.length > 600) prune();
      }
    }
    return result;
  };

  HTMLMediaElement.prototype.play = function play(...args) {
    if (!this.srcObject) {
      if (active) tapElement(this);
      else elements.add(new WeakRef(this));
    }
    return originalPlay.apply(this, args);
  };

  function resume() {
    if (mix && mix.state !== 'running') mix.resume().catch(() => {});
  }

  window.quantumAudioTap = {
    // Liga a captura (só quando um espectador entra) e devolve a trilha mixada.
    stream() {
      if (!mix) {
        mix = new Context();
        mixOut = mix.createMediaStreamDestination();
        ['pointerdown', 'keydown', 'touchstart'].forEach((type) => window.addEventListener(type, resume, { passive: true }));
        document.querySelector('a-scene')?.addEventListener('enter-vr', resume);
        window.setInterval(resume, 1500);
      }
      resume();
      if (!active) {
        active = true;
        pending.splice(0).forEach((ref) => { const node = ref.deref(); if (node) tapNode(node); });
        elements.forEach((ref) => { const element = ref.deref(); if (element && !element.paused) tapElement(element); });
        elements.clear();
        document.querySelectorAll('audio, video').forEach((element) => { if (!element.paused) tapElement(element); });
      }
      return mixOut.stream;
    },
    // Contextos que não devem entrar na mistura (a voz do rádio).
    exclude(context) {
      if (context) context.__quantumNoTap = true;
    },
  };
}());
