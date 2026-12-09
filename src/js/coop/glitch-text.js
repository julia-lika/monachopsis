// Texto quebrado preso à câmera (funciona no VR e no desktop): letras trocadas
// por blocos, fatias deslocadas, cópias em vermelho e ciano e faixas de
// estática. O canvas é redesenhado no onBeforeRender do próprio plano, que
// também roda dentro da sessão XR (onde o requestAnimationFrame da janela para).

const GLYPHS = '█▓▒░#%&@$!?/\\<>_=';

export function corrupt(text, amount = 0.25) {
  return Array.from(text).map((ch) => (ch !== ' ' && Math.random() < amount ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : ch)).join('');
}

let active = null;

export function glitchFlash(scene, lines, { duration = 1500, color = '#ff2a3a', distance = 0.6 } = {}) {
  const camera = scene?.camera;
  if (!camera) return;
  if (active) active.end();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const scratch = document.createElement('canvas');
  scratch.width = 512;
  scratch.height = 256;
  const sctx = scratch.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, fog: false });
  const width = distance * 1.3;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 2), material);
  mesh.position.set(0, 0, -distance);
  mesh.renderOrder = 1002;
  mesh.frustumCulled = false;
  const start = performance.now();
  let drawnAt = 0;

  const draw = (now) => {
    const t = (now - start) / duration;
    sctx.clearRect(0, 0, 512, 256);
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    const step = 256 / (lines.length + 1);
    lines.forEach((line, i) => {
      const y = step * (i + 1);
      let size = i === 0 ? 64 : 34;
      sctx.font = `bold ${size}px "Courier New", monospace`;
      const fit = 480 / Math.max(1, sctx.measureText(line).width);
      if (fit < 1) {
        size = Math.floor(size * fit);
        sctx.font = `bold ${size}px "Courier New", monospace`;
      }
      const text = corrupt(line, 0.12 + Math.random() * 0.25);
      const jitter = (Math.random() - 0.5) * 10;
      sctx.fillStyle = 'rgba(0, 220, 255, 0.75)';
      sctx.fillText(text, 256 - 5 + jitter, y + 1);
      sctx.fillStyle = 'rgba(255, 0, 60, 0.8)';
      sctx.fillText(text, 256 + 5 + jitter, y - 1);
      sctx.fillStyle = color;
      sctx.fillText(text, 256 + jitter, y);
    });
    ctx.clearRect(0, 0, 512, 256);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.35 + Math.random() * 0.2})`;
    ctx.fillRect(0, 0, 512, 256);
    // Fatias horizontais deslocadas.
    for (let y = 0; y < 256; y += 8 + Math.floor(Math.random() * 18)) {
      const h = 4 + Math.floor(Math.random() * 14);
      const shift = Math.random() < 0.35 ? (Math.random() - 0.5) * 70 : 0;
      ctx.drawImage(scratch, 0, y, 512, h, shift, y, 512, h);
    }
    // Estática e faixas.
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.18})`;
      ctx.fillRect(0, Math.random() * 256, 512, 1 + Math.random() * 3);
    }
    for (let i = 0; i < 220; i += 1) {
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.4)';
      ctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
    }
    texture.needsUpdate = true;
    material.opacity = t > 0.8 ? Math.max(0, (1 - t) / 0.2) : (Math.random() < 0.12 ? 0.3 : 1);
  };

  const end = () => {
    camera.remove(mesh);
    texture.dispose();
    material.dispose();
    mesh.geometry.dispose();
    if (active?.mesh === mesh) active = null;
  };
  mesh.onBeforeRender = () => {
    const now = performance.now();
    if (now - start > duration) {
      // Remover durante a renderização mexe na lista do three: deixa para depois.
      mesh.visible = false;
      window.setTimeout(end, 0);
      return;
    }
    if (now - drawnAt > 45) {
      drawnAt = now;
      draw(now);
    }
  };
  draw(start);
  camera.add(mesh);
  active = { mesh, end };
}

// Estalo curto de estática (sem arquivo de áudio).
let audio = null;
export function glitchSound(volume = 0.35) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const length = Math.floor(audio.sampleRate * 0.45);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    let hold = 0;
    for (let i = 0; i < length; i += 1) {
      if (i % 400 === 0) hold = Math.random() < 0.3 ? 0 : 1;
      data[i] = (Math.random() * 2 - 1) * hold * (1 - i / length);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const gain = audio.createGain();
    gain.gain.value = volume;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
  } catch (error) {
    // Sem áudio: o efeito visual basta.
  }
}
