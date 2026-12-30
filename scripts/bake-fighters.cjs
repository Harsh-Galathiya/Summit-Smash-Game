/**
 * Writes the fighters that are drawn in code into model files: node scripts/bake-fighters.cjs
 * Didi, Santa, the rival's head and three thrown objects are made of a few hundred small shapes. Joining them took a phone about two
 * seconds each time the game started, so the finished shapes are stored. Run this after changing didi-model.ts,
 * santa-model.ts, rival-head.ts, drawn-props.ts, fighter-parts.ts or vertex-parts.ts; check-motion.cjs notices when it was forgotten.
 */
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { execFileSync } = require('node:child_process');
const ts = require('typescript');
const THREE = require('three');
const root = path.resolve(__dirname, '..');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText, filename);
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return resolve.call(this, request.startsWith('@/') ? path.join(root, 'src', request.slice(2)) : request, ...rest);
};
const game = (name) => require(path.join(root, 'src/components/game', name));

const types = { 1: 'SCALAR', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4' };
const names = { position: 'POSITION', normal: 'NORMAL', color: 'COLOR_0', skinIndex: 'JOINTS_0', skinWeight: 'WEIGHTS_0' };

function write(scene, file) {
  const json = { asset: { version: '2.0', generator: 'bake-fighters' }, scene: 0, scenes: [], nodes: [], meshes: [], skins: [], accessors: [], bufferViews: [], materials: [{ name: 'Painted' }] };
  const chunks = [];
  let length = 0;
  const add = (array, size, target) => {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength), count = array.length / size;
    const accessor = { bufferView: json.bufferViews.length, componentType: array instanceof Float32Array ? 5126 : 5123, count, type: types[size] };
    if (target === 34962 && size === 3) {
      const axis = (k, pick) => { let best = array[k]; for (let i = k; i < array.length; i += 3) best = pick(best, array[i]); return best; };
      Object.assign(accessor, { min: [0, 1, 2].map((k) => axis(k, Math.min)), max: [0, 1, 2].map((k) => axis(k, Math.max)) });
    }
    json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...(target && { target }) });
    const pad = Buffer.alloc((4 - (bytes.length % 4)) % 4);
    chunks.push(bytes, pad); length += bytes.length + pad.length;
    return json.accessors.push(accessor) - 1;
  };
  const numbers = new Map();
  const node = (object) => {
    const at = json.nodes.push({ name: object.name }) - 1, out = json.nodes[at];
    numbers.set(object, at);
    if (object.position.lengthSq()) out.translation = object.position.toArray();
    if (Math.abs(object.quaternion.w) !== 1) out.rotation = object.quaternion.toArray();
    if (object.scale.toArray().some((n) => n !== 1)) out.scale = object.scale.toArray();
    if (object.isMesh) {
      const attributes = {}, { geometry } = object;
      for (const [name, label] of Object.entries(names)) {
        const from = geometry.attributes[name];
        if (from) attributes[label] = add(from.array, from.itemSize, 34962);
      }
      if (geometry.attributes.position.count > 65535) throw new Error('Too many points for a phone');
      out.mesh = json.meshes.push({ primitives: [{ attributes, indices: add(Uint16Array.from(geometry.index.array), 1, 34963), material: 0 }] }) - 1;
    }
    if (object.children.length) out.children = object.children.map(node);
    return at;
  };
  json.scenes.push({ nodes: scene.children.map(node) });
  scene.traverse((object) => {
    if (!object.isSkinnedMesh) return;
    const { bones, boneInverses } = object.skeleton;
    const inverse = add(Float32Array.from(boneInverses.flatMap((m) => m.toArray())), 16);
    json.nodes[numbers.get(object)].skin = json.skins.push({ joints: bones.map((bone) => numbers.get(bone)), inverseBindMatrices: inverse }) - 1;
  });
  if (!json.skins.length) delete json.skins;
  json.buffers = [{ byteLength: length }];
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + length, 8); head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  mid.writeUInt32LE(length, 0); mid.writeUInt32LE(0x004e4942, 4);
  fs.writeFileSync(file, Buffer.concat([head, text, mid, ...chunks]));
}

const head = new THREE.Group();
game('rival-head.ts').buildRivalHead(head);
const prop = (hero) => {
  const mesh = new THREE.Mesh(game('vertex-parts.ts').mergeParts(game('drawn-props.ts').propParts[hero]()));
  mesh.name = 'Prop';
  return new THREE.Group().add(mesh);
};
const files = [['props/present.glb', prop('santa')], ['props/potato.glb', prop('rahul')], ['props/dhokla.glb', prop('modi')], ['scout_character.glb', game('didi-model.ts').buildDidiModel().scene], ['santa_character.glb', game('santa-model.ts').buildSantaModel().scene], ['rival_head.glb', head]]
  .map(([name, scene]) => { const file = path.join(root, 'assets/models', name); write(scene, file); return file; });
execFileSync(process.execPath, [path.join(__dirname, 'shrink-models.cjs'), ...files], { stdio: 'inherit' });
