// Metal do lobby: cor e brilho do metal do Project KV31 (The Backrooms), de
// LC_3D no Sketchfab (CC BY 4.0). O .glb só tem cores, sem imagem, então a
// textura escovada é gerada nessas cores por tools/gen-lobby-metal.py.
//
// Pensado para o headset: uma imagem só de 256 px (7 KB), carregada uma vez e
// repetida (RepeatWrapping, mipmaps), e um material só para todas as peças.
(function () {
  const TEXTURE = 'assets/textures/metal/lobby-metal.jpg?v=1';
  // Metros por repetição da textura nas peças de GLB (UV projetado).
  const TILE = 0.6;
  const METALNESS = 0.45;
  const ROUGHNESS = 0.42;

  // Para primitivas do A-Frame (a-box, a-cylinder): o A-Frame guarda a textura
  // em cache pelo src, então todas as peças usam a mesma imagem na GPU.
  const ATTRIBUTE = `src: url(${TEXTURE}); color: #ffffff; metalness: ${METALNESS}; roughness: ${ROUGHNESS}; anisotropy: 4`;

  let material = null;
  function sharedMaterial() {
    if (material) return material;
    const map = new THREE.TextureLoader().load(TEXTURE);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    if ('colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
    material = new THREE.MeshStandardMaterial({ map, color: '#ffffff', metalness: METALNESS, roughness: ROUGHNESS });
    material.name = 'lobby-metal';
    return material;
  }

  // UV por projeção em caixa, no espaço do mundo: cada vértice usa os dois
  // eixos da face para onde a normal aponta. Assim a textura fica do mesmo
  // tamanho em qualquer peça, mesmo nas de atlas ou sem UV próprio.
  function projectUv(geometry, matrixWorld, tile = TILE) {
    const position = geometry.attributes.position;
    if (!position) return geometry;
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const normal = geometry.attributes.normal;
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrixWorld);
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const uv = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrixWorld);
      n.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix);
      const ax = Math.abs(n.x);
      const ay = Math.abs(n.y);
      const az = Math.abs(n.z);
      let u;
      let v;
      // O escovado corre na horizontal (U) nas faces laterais.
      if (ay >= ax && ay >= az) { u = p.x; v = p.z; } else if (ax >= az) { u = p.z; v = p.y; } else { u = p.x; v = p.y; }
      uv[i * 2] = u / tile;
      uv[i * 2 + 1] = v / tile;
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geometry;
  }

  // Troca o material das malhas (e do que estiver dentro delas) pelo metal.
  // A geometria é clonada: o GLB de origem continua igual para quem o usa.
  function applyToObject(object, { filter = () => true } = {}) {
    if (!object) return 0;
    object.updateWorldMatrix(true, true);
    let count = 0;
    object.traverse((node) => {
      if (!node.isMesh || !filter(node)) return;
      node.geometry = projectUv(node.geometry.clone(), node.matrixWorld);
      node.material = sharedMaterial();
      count += 1;
    });
    return count;
  }

  window.lobbyMetal = { ATTRIBUTE, TEXTURE, material: sharedMaterial, projectUv, applyToObject };
})();
