// Escuridão suave do corredor do duo, calculada por pixel.
// Antes eram planos pretos semitransparentes empilhados: cada plano deixava
// uma faixa com borda reta (e, andando lá dentro, a tela mudava de tom de
// uma vez a cada plano). Aqui o pedaço de névoa de todos os materiais ganha
// um escurecimento que depende da posição no mundo, então o preto chega aos
// poucos, sem bordas. Desligado (enabled = 0) não muda nada no resto do jogo.
//
// Precisa rodar antes da primeira compilação de shader (logo depois do
// A-Frame), porque o three.js guarda os programas já compilados.
(function () {
  const THREE = window.AFRAME?.THREE || window.THREE;
  if (!THREE?.ShaderChunk || !THREE.ShaderLib) return;

  // Float32Array: o three.js não copia, então todos os materiais leem o mesmo.
  // corrZ: zMin, zMax, enabled, base (escuro igual em todo o corredor)
  // corrX: preto à esquerda, começo à esquerda, começo à direita, fim à direita
  // corrM: escuro máximo à esquerda, escuro máximo à direita
  const state = {
    corrZ: new Float32Array(4),
    corrX: new Float32Array(4),
    corrM: new Float32Array(4),
  };
  window.quantumCorridorDark = state;

  Object.values(THREE.ShaderLib).forEach((shader) => {
    if (!shader.uniforms || !shader.uniforms.fogColor) return;
    shader.uniforms.corrZ = { value: state.corrZ };
    shader.uniforms.corrX = { value: state.corrX };
    shader.uniforms.corrM = { value: state.corrM };
  });

  const chunks = THREE.ShaderChunk;
  chunks.fog_pars_vertex += `
#ifdef USE_FOG
  uniform vec4 corrZ;
  varying vec3 vCorrWorld;
#endif
`;
  chunks.fog_vertex += `
#ifdef USE_FOG
  vCorrWorld = vec3(0.0);
  if (corrZ.z > 0.5) vCorrWorld = (inverse(viewMatrix) * mvPosition).xyz;
#endif
`;
  chunks.fog_pars_fragment += `
#ifdef USE_FOG
  uniform vec4 corrZ;
  uniform vec4 corrX;
  uniform vec4 corrM;
  varying vec3 vCorrWorld;
#endif
`;
  chunks.fog_fragment += `
#ifdef USE_FOG
  if (corrZ.z > 0.5 && vCorrWorld.z > corrZ.x && vCorrWorld.z < corrZ.y) {
    float corrLeft = corrM.x * (1.0 - smoothstep(corrX.x, corrX.y, vCorrWorld.x));
    float corrRight = corrM.y * smoothstep(corrX.z, corrX.w, vCorrWorld.x);
    float corrDark = 1.0 - (1.0 - corrZ.w) * (1.0 - max(corrLeft, corrRight));
    gl_FragColor.rgb *= 1.0 - corrDark;
  }
#endif
`;
}());
