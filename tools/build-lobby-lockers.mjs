// Tira a parede de armários cinza-claro (Object_4) e as alças pretas (Object_8)
// do Project KV31 (The Backrooms, LC_3D, Sketchfab, CC BY 4.0) e grava
// src/assets/models/lobby-lockers.glb: transformações aplicadas, base no chão,
// centrada em x, fundo em z = 0 (frente para +Z), malha simplificada e quantizada
// para o VR (49 mil + 17 mil vértices -> ~17 mil, 380 KB).
//
// Uso (fora do repositório, as dependências não fazem parte do jogo):
//   npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer gl-matrix
//   node tools/build-lobby-lockers.mjs project_kv31_the_backrooms.glb src/assets/models/lobby-lockers.glb 0.25
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { flatten, prune, weld, simplify, quantize, dedup, join, getBounds, transformMesh } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { mat4 } from 'gl-matrix';
const [src, out, ratio] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const root = doc.getRoot();
const keep = new Set(['Object_4', 'Object_8']);
await doc.transform(flatten());
for (const node of root.listNodes()) {
  if (node.getMesh() && !keep.has(node.getName())) { node.getMesh().dispose(); node.dispose(); }
}
await doc.transform(prune());
// Bake world matrices into the meshes.
for (const node of root.listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  transformMesh(mesh, node.getWorldMatrix());
  node.setMatrix([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  node.setTranslation([0,0,0]).setRotation([0,0,0,1]).setScale([1,1,1]);
  node.getParentNode()?.removeChild(node); root.listScenes()[0].addChild(node);
}
for (const n of root.listNodes()) if (!n.getMesh()) n.dispose();
await doc.transform(prune(), dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Number(ratio), error: 0.002 }));
const b = getBounds(root.listScenes()[0]);
console.log('bounds', b.min.map(v=>v.toFixed(2)), b.max.map(v=>v.toFixed(2)));
// Base centred on x, floor at y=0, front face at z=0 (model front looks to -Z).
const cx = (b.min[0] + b.max[0]) / 2;
for (const mesh of root.listMeshes()) transformMesh(mesh, [1,0,0,0, 0,1,0,0, 0,0,1,0, -cx, -b.min[1], -b.min[2], 1]);
for (const m of root.listMaterials()) console.log('mat', m.getName(), m.getBaseColorFactor(), m.getRoughnessFactor(), m.getMetallicFactor());
await doc.transform(quantize());
let verts = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) verts += p.getAttribute('POSITION').getCount();
console.log('verts', verts);
await io.write(out, doc);
