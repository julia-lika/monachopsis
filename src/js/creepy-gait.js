// Andar do Skin Stealer (entidade do labirinto e TV do lobby). O modelo já
// tem a corrida de zumbi (ciclo de ~0,46 s, no lugar); aqui só fica o que o
// corpo inteiro faz por cima dela, sem trancos: o giro segue a direção do
// passo com suavização exponencial, o tronco tem uma inclinação fixa para a
// frente e a velocidade da animação acompanha a velocidade real de
// deslocamento (pés colados no chão), também suavizada, para a corrida não
// mudar de ritmo de repente. Nada de congeladas, espasmos ou arrancadas.
(function creepyGait() {
  const TAU = Math.PI * 2;
  // Quanto o corpo leva para virar (constante de tempo, ms).
  const TURN_MS = 140;
  // Quanto a cadência leva para acompanhar a velocidade (ms).
  const CADENCE_MS = 250;
  // Velocidade (m/s) que a corrida do arquivo cobre no ritmo original, medida
  // pelos pés: no chão o dedo recua ~4,9 m/s no modelo de 1,77 m, e o Skin
  // Stealer está em escala 1,7 (quantum-ghost.js). A cadência é sempre
  // velocidade / NATURAL_SPEED, então os pés não deslizam no chão.
  const NATURAL_SPEED = 4.9 * 1.7;
  const MIN_RATE = 0;
  const MAX_RATE = 1;
  const LEAN = 0.08;

  // Menor diferença entre dois ângulos, em radianos.
  function angleDelta(from, to) {
    return ((to - from + Math.PI) % TAU + TAU) % TAU - Math.PI;
  }

  function create(yaw = 0) {
    return { yaw, rate: 0 };
  }

  // speed: metros por segundo que o corpo andou neste quadro; targetYaw: para
  // onde virar. Devolve a pose e quanto avançar a animação (rate x dt).
  function update(state, deltaMs, { speed, targetYaw }) {
    const dt = Math.min(100, Math.max(0, deltaMs));
    state.yaw += angleDelta(state.yaw, targetYaw) * (1 - Math.exp(-dt / TURN_MS));
    const moving = speed > 0.05;
    const goal = moving ? Math.min(MAX_RATE, Math.max(MIN_RATE, speed / NATURAL_SPEED)) : 0;
    state.rate += (goal - state.rate) * (1 - Math.exp(-dt / CADENCE_MS));
    return { yaw: state.yaw, pitch: LEAN * Math.min(1, state.rate / 0.2), animSeconds: (dt / 1000) * state.rate };
  }

  function apply(object3D, pose) {
    object3D.rotation.order = 'YXZ';
    object3D.rotation.set(pose.pitch, pose.yaw, 0);
  }

  window.creepyGait = { create, update, apply, angleDelta };
})();
