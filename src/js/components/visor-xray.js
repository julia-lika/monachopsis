// Visor Zeta: silhueta lilás de uma criatura através das paredes, de qualquer
// distância (raio-x desenhado por cima de tudo e sem névoa). Usado pelo Skin
// Stealer (quantum-ghost.js) e pelo umibozu das Poolrooms (water-monster.js),
// no solo e no duo.
//   const xray = window.visorXray.create();
//   xray.attach(model.object3D);           // depois do model-loaded
//   xray.update(time, visorLigado, distanciaEmCelulas);
window.visorXray = (() => {
  const COLOR = '#c44dff';
  const PULSE_MS = 1400;
  const NEAR_OPACITY = 0.6;
  const FAR_OPACITY = 0.45;
  const FADE_CELLS = 20;

  function create() {
    const material = new THREE.MeshBasicMaterial({
      color: COLOR,
      transparent: true,
      opacity: NEAR_OPACITY,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const meshes = [];

    // Cópia de cada malha (com esqueleto, a cópia corre junto com a animação).
    function attach(root) {
      const targets = [];
      root.traverse((object) => {
        if (object.isMesh && object.visible && !object.userData.xray) targets.push(object);
      });
      targets.forEach((object) => {
        const xray = object.isSkinnedMesh
          ? new THREE.SkinnedMesh(object.geometry, material)
          : new THREE.Mesh(object.geometry, material);
        if (object.isSkinnedMesh) xray.bind(object.skeleton, object.bindMatrix);
        xray.userData.xray = true;
        xray.position.copy(object.position);
        xray.quaternion.copy(object.quaternion);
        xray.scale.copy(object.scale);
        xray.frustumCulled = false;
        xray.renderOrder = 999;
        xray.visible = false;
        object.parent.add(xray);
        meshes.push(xray);
      });
    }

    function update(time, visor, distance) {
      const on = Boolean(visor);
      meshes.forEach((xray) => { xray.visible = on; });
      if (!on) return;
      const far = Number.isFinite(distance) ? Math.min(1, distance / FADE_CELLS) : 1;
      const base = NEAR_OPACITY + (FAR_OPACITY - NEAR_OPACITY) * far;
      const pulse = 0.8 + 0.2 * Math.sin((time / PULSE_MS) * Math.PI * 2);
      material.opacity = base * pulse;
    }

    return { attach, update, dispose: () => material.dispose(), meshes };
  }

  return { create };
})();
