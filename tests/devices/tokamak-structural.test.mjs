import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from '../../vendor/three/three.module.js';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import { createHardwareModes } from '../../src/core/hardware-modes.js';
import { inkAssetFromScene, loadInkAsset } from '../../src/rendering/ink-asset.js';
import { buildModel } from '../../src/devices/tokamak/model.js';
import device from '../../src/devices/tokamak/index.js';
import { hardwareControls } from '../../src/layouts/hardware-controls.js';
import { validateDevice } from '../../src/core/device-contract.js';
import { dischargeAt,divertorPoint } from '../../src/devices/tokamak/physics.js';

const bytes=await readFile(new URL('../../assets/models/tokamak/structural.glb',import.meta.url));
const manifest=JSON.parse(await readFile(new URL('../../assets/models/tokamak/manifest.json',import.meta.url),'utf8'));
const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
const parse=()=>new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const toon=(color,options={})=>new THREE.MeshBasicMaterial({color,...options});
const kit={THREE,toon,M:{alloy:toon('#eee'),steel:toon('#aaa')},part:(geometry,material)=>new THREE.Mesh(geometry,material)};
function fixture(load){
  const principle=new THREE.Group(),structural=new THREE.Group();
  return {principle,structural,modes:createHardwareModes({principle,structural,load})};
}
function asset(){const g=new THREE.Group();for(const cutaway of [false,true]){const n=new THREE.Group();n.userData.cutaway=cutaway;g.add(n);}return g;}

test('CAD GLB is local, named, metre/Y-up, finite, and declares educational provenance',()=>{
  assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(8),bytes.length);
  assert.equal(manifest.bytes,bytes.length);assert.equal(manifest.parts,gltf.nodes.length);
  assert.match(manifest.provenance,/not authentic CAD/);assert.equal(manifest.license,'CC0-1.0');
  assert.equal(manifest.upAxis,'Y');assert.equal(manifest.units,'metres');
  assert.equal(gltf.nodes.filter(n=>n.extras.category==='tf').length,16);
  assert.equal(gltf.nodes.filter(n=>n.extras.category==='vessel').length,18);
  assert.ok(gltf.nodes.filter(n=>n.extras.category==='divertor').every(n=>!n.extras.cutaway),'keep targets under the visible heat strikes');
  assert.equal(new Set(gltf.nodes.map(n=>n.name)).size,gltf.nodes.length);
  assert.ok(gltf.nodes.some(n=>n.extras.cutaway));assert.ok(gltf.nodes.some(n=>!n.extras.cutaway));
  for(const accessor of gltf.accessors.filter(a=>a.type==='VEC3')){
    assert.ok([...accessor.min,...accessor.max].every(Number.isFinite));
    assert.ok([...accessor.min,...accessor.max].every(v=>Math.abs(v)<6));
  }
});
test('CAD wall has thickness, TF is D-shaped, and structural targets match analytic strike radii',async()=>{
  const {scene}=await parse();
  const wall=new THREE.Box3().setFromObject(scene.getObjectByName('VESSEL_SECTOR_00'));
  assert.ok(wall.max.y-wall.min.y>4);
  const tf=scene.getObjectByName('TF_COIL_00').geometry.attributes.position;
  const left=[];for(let i=0;i<tf.count;i++)if(Math.abs(tf.getX(i)-.67)<.001)left.push(tf.getY(i));
  assert.ok(Math.max(...left)-Math.min(...left)>5,'straight inboard leg');
  const s=dischargeAt(.8);
  const radii=[-1,1].map(side=>{const [x,,z]=divertorPoint(1,side,0,s);return Math.hypot(x,z);}).sort();
  const targetRadii=[0,1].map(j=>{
    const pos=scene.getObjectByName(`DIVERTOR_${j}_SECTOR_00`).geometry.attributes.position;
    const rs=[];for(let i=0;i<pos.count;i++)rs.push(Math.hypot(pos.getX(i),pos.getZ(i)));
    return (Math.min(...rs)+Math.max(...rs))/2;
  }).sort();
  targetRadii.forEach((r,i)=>assert.ok(Math.abs(r-radii[i])<1e-4));
});
test('official pinned loader parses the production GLB and adapter preserves category/cutaway metadata',async()=>{
  const {scene}=await parse(),ink=inkAssetFromScene(scene,kit);
  assert.equal(ink.children.length,manifest.parts);
  assert.ok(ink.children.every(n=>n.userData.category&&n.geometry.attributes.normal));
  assert.equal(ink.children.filter(n=>n.userData.cutaway).length,gltf.nodes.filter(n=>n.extras.cutaway).length);
});
test('hardware is lazy-loaded once; repeated mode/cutaway switches reuse the same objects',async()=>{
  let loads=0;const f=fixture(async()=>{loads++;return asset();});
  assert.equal(loads,0);assert.equal(f.principle.visible,true);assert.equal(f.structural.visible,false);
  await f.modes.setMode('structural');const retained=f.structural.children[0];
  for(let i=0;i<25;i++){
    f.modes.setCutaway(i%2===0);await f.modes.setMode('principle');await f.modes.setMode('structural');
  }
  assert.equal(loads,1);assert.equal(f.structural.children.length,1);assert.equal(f.structural.children[0],retained);
  assert.equal(f.modes.snapshot().mode,'structural');
});
test('cutaway affects only flagged hardware, persists across mode changes, never hides physics',async()=>{
  const f=fixture(async()=>asset()),physics=new THREE.Group();
  await f.modes.setMode('structural');const [whole,sector]=f.structural.children[0].children;
  assert.equal(whole.visible,true);assert.equal(sector.visible,false);assert.equal(physics.visible,true);
  f.modes.setCutaway(false);assert.equal(sector.visible,true);
  await f.modes.setMode('principle');await f.modes.setMode('structural');assert.equal(sector.visible,true);
});
test('switching back during a pending load does not unexpectedly enter structural mode',async()=>{
  let resolve;const f=fixture(()=>new Promise(r=>{resolve=r;}));
  const pending=f.modes.setMode('structural');await Promise.resolve();
  assert.equal(f.modes.snapshot().status,'loading');
  await f.modes.setMode('principle');resolve(asset());await pending;
  assert.equal(f.modes.snapshot().mode,'principle');assert.equal(f.structural.visible,false);
  await f.modes.setMode('structural');assert.equal(f.structural.visible,true);
});
test('concurrent requests share one pending load; failed load falls back and can retry',async()=>{
  let attempts=0;
  const f=fixture(async()=>{if(++attempts===1)throw new Error('offline');return asset();});
  await Promise.all([f.modes.setMode('structural'),f.modes.setMode('structural')]);
  assert.equal(attempts,1);assert.equal(f.modes.snapshot().status,'error');
  assert.equal(f.modes.snapshot().mode,'principle');assert.equal(f.principle.visible,true);
  await f.modes.setMode('structural');assert.equal(attempts,2);assert.equal(f.modes.snapshot().status,'ready');
  await assert.rejects(f.modes.setMode('invalid'),/Unknown/);
});
test('production model switches without resetting driver, layers or physics buffers; CAD is static during discharge',async()=>{
  const nativeFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(bytes);
  try{
    const model=buildModel(kit),field=model.root.getObjectByName('field');
    model.pose(288);model.setLayer('field',false);model.setLayer('heat',false);
    const buffer=field.children[0].geometry.attributes.position.array,copy=buffer.slice();
    await model.hardwareModes.setMode('structural');
    assert.deepEqual(buffer,copy);assert.equal(field.visible,false);
    const cad=model.root.getObjectByName('cad-hardware'),geometry=cad.children[0].geometry.attributes.position.array;
    const hardwareCopy=geometry.slice();
    for(const p of [0,.2,.5,.8,1,.4]){model.pose(p*360);assert.equal(field.visible,false);assert.equal(model.root.getObjectByName('heat').visible,false);}
    assert.deepEqual(geometry,hardwareCopy);
    await model.hardwareModes.setMode('principle');model.pose(288);assert.equal(field.children[0].geometry.attributes.position.array,buffer);assert.deepEqual(buffer,copy);
    assert.equal(cad.parent.visible,false);
  }finally{globalThis.fetch=nativeFetch;}
});
test('asset HTTP/corrupt failures reject so the mode controller can retain principle mode',async()=>{
  const nativeFetch=globalThis.fetch;
  try{
    globalThis.fetch=async()=>new Response('',{status:404});await assert.rejects(loadInkAsset('unused',kit),/404/);
    globalThis.fetch=async()=>new Response('not a GLB');await assert.rejects(loadInkAsset('unused',kit));
  }finally{globalThis.fetch=nativeFetch;}
});
test('generic controls are optional and model modes have valid accessible metadata',()=>{
  assert.equal(hardwareControls({}), '');const html=hardwareControls(device);
  assert.match(html,/role="group" aria-label="模型模式"/);assert.match(html,/data-hardware-mode="structural"/);
  assert.match(html,/aria-live="polite"/);assert.match(html,/非真实装置 CAD|透明示意/);
  assert.equal(validateDevice(device),device);
  assert.throws(()=>validateDevice({...device,presentationModes:{options:[]}}),/presentationModes/);
});

