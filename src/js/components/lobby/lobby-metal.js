// Metal do lobby: o cinza-claro brilhante dos armários do Project KV31 (The
// Backrooms), de LC_3D no Sketchfab (CC BY 4.0), material color_14541540.
// Igual ao modelo, sem textura: só cor e brilho. Um material só para todas as
// peças, o que é leve para o headset.
(function () {
  const COLOR = '#f2f1f1';
  const ROUGHNESS = 0.15;
  const METALNESS = 0;

  // Para primitivas do A-Frame (a-box, a-cylinder).
  const ATTRIBUTE = `color: ${COLOR}; metalness: ${METALNESS}; roughness: ${ROUGHNESS}`;

  let material = null;
  function sharedMaterial() {
    if (material) return material;
    material = new THREE.MeshStandardMaterial({ color: COLOR, metalness: METALNESS, roughness: ROUGHNESS });
    material.name = 'lobby-metal';
    return material;
  }

  // Troca o material das malhas (e do que estiver dentro delas) pelo metal.
  function applyToObject(object, { filter = () => true } = {}) {
    if (!object) return 0;
    let count = 0;
    object.traverse((node) => {
      if (!node.isMesh || !filter(node)) return;
      node.material = sharedMaterial();
      count += 1;
    });
    return count;
  }

  window.lobbyMetal = { ATTRIBUTE, COLOR, material: sharedMaterial, applyToObject };
})();
