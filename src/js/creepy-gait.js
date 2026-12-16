// Andar do Skin Stealer (entidade do labirinto e TV do lobby). O modelo já
// tem a corrida de zumbi (ciclo de ~0,46 s, no lugar); aqui só fica o que o
// corpo inteiro faz por cima dela, sem trancos: o giro segue a direção do
// passo com suavização exponencial, o tronco tem uma inclinação fixa para a
// frente e a velocidade da animação acompanha a velocidade real de
// deslocamento, também suavizada, para os pés não patinarem nem a corrida
// mudar de ritmo de repente. Nada de congeladas, espasmos ou arrancadas.
(function creepyGait() {
  const TAU = Math.PI * 2;
  // Quanto o corpo leva para virar (constante de tempo, ms).
  const TURN_MS = 140;
  // Quanto a cadência leva para acompanhar a velocidade (ms).
  const CADENCE_MS = 250;
  // Velocidade (m/s) em que a corrida do arquivo roda no ritmo original.
  // Abaixo disso ela desacelera, mas nunca fica mais lenta que MIN_RATE
  // (corrida em câmera lenta não convence); acima, acelera até MAX_RATE.
  const NATURAL_SPEED = 1.9;
  const MIN_RATE = 0.72;
  const MAX_RATE = 1.15;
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
    return { yaw: state.yaw, pitch: LEAN * Math.min(1, state.rate / MIN_RATE), animSeconds: (dt / 1000) * state.rate };
  }

  function apply(object3D, pose) {
    object3D.rotation.order = 'YXZ';
    object3D.rotation.set(pose.pitch, pose.yaw, 0);
  }

  window.creepyGait = { create, update, apply, angleDelta };
})();
