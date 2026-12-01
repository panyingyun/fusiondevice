import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../../vendor/three/three.module.js';
import {GLTFLoader} from '../../vendor/three/addons/loaders/GLTFLoader.js';
import {inkAssetFromScene} from '../../src/rendering/ink-asset.js';
import {validateDevice} from '../../src/core/device-contract.js';
import {figureMarkup} from '../../src/layouts/figure.js';
import {hardwareControls} from '../../src/layouts/hardware-controls.js';
import {bindCoilDeformation} from '../../src/devices/stellarator/structural.js';
import {coilPoint,planarPoint,TAU,IOTA_MIN,IOTA_MAX} from '../../src/devices/stellarator/physics.js';
import {controlRange,controlValue,controlProgress} from '../../src/core/device-cycle.js';
import frc from '../../src/devices/frc/index.js';
import mirror from '../../src/devices/magnetic-mirror/index.js';
import stellarator from '../../src/devices/stellarator/index.js';

const devices=[frc,mirror,stellarator],files=new Map(),manifests=new Map();
for(const device of devices){
  files.set(device.id,await readFile(new URL(`../../assets/models/${device.id}/structural.glb`,import.meta.url)));
  manifests.set(device.id,JSON.parse(await readFile(new URL(`../../assets/models/${device.id}/manifest.json`,import.meta.url),'utf8')));
}
const parse=async id=>{const bytes=files.get(id);return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');};
const toon=(color,options={})=>new THREE.MeshBasicMaterial({color,...options});
const kit=()=>({THREE,scene:new THREE.Scene(),toon,M:{alloy:toon('#eee'),steel:toon('#aaa')},
  part:(geometry,material,{edges=28}={})=>{
    const group=new THREE.Group();group.add(new THREE.Mesh(geometry,material));
    if(edges)group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry,edges),new THREE.LineBasicMaterial({color:'#333'})));
    return group;
  }});
const geometryCopies=root=>{const list=[];root.traverse(o=>{if(o.geometry?.attributes.position)list.push([o.geometry.attributes.position,o.geometry.attributes.position.array.slice()]);});return list;};
const assertSame=list=>{for(const [attr,copy] of list)assert.deepEqual(attr.array,copy);};
const collectGeometry=root=>{const list=[];root.traverse(o=>{if(o.geometry?.attributes.position)list.push(o.geometry.attributes.position);});return list;};
const withAssets=async fn=>{
  const nativeFetch=globalThis.fetch;
  globalThis.fetch=async url=>{const id=new URL(url).pathname.split('/').at(-2);const bytes=files.get(id);return bytes?new Response(bytes):new Response('',{status:404});};
  try{await fn();}finally{globalThis.fetch=nativeFetch;}
};

for(const device of devices){
  const id=device.id;
  test(`${id}: valid device, figure mode controls and licensed self-contained GLB`,async()=>{
    assert.equal(validateDevice(device),device);
    assert.match(hardwareControls(device),/data-hardware-mode="structural"/);
    const html=figureMarkup({mech:device,m:device.meta,P:device.phases,stage:'',layerBtns:'',speeds:'',transport:''});
    assert.match(html,/hardwareCutaway/);assert.doesNotMatch(html,/undefined|NaN/);
    const bytes=files.get(id),manifest=manifests.get(id);
    assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(8),bytes.length);assert.equal(manifest.bytes,bytes.length);
    assert.equal(manifest.device,id);assert.equal(manifest.license,'CC0-1.0');assert.equal(manifest.upAxis,'Y');assert.equal(manifest.units,'metres');
    assert.match(manifest.provenance,/not authentic CAD/);
    const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
    assert.equal(gltf.nodes.length,manifest.parts);assert.equal(new Set(gltf.nodes.map(n=>n.name)).size,manifest.parts);
    assert.ok(gltf.nodes.some(n=>n.extras.cutaway));assert.ok(gltf.nodes.some(n=>!n.extras.cutaway));
    assert.ok(!gltf.images&&!gltf.animations);assert.ok(gltf.buffers.every(b=>!b.uri));
    const {scene}=await parse(id),asset=inkAssetFromScene(scene,kit());
    assert.equal(asset.children.length,manifest.parts);
    for(const node of asset.children){assert.ok(manifest.categories.includes(node.userData.category));node.traverse(o=>{
      const attr=o.geometry?.attributes.position;if(attr)assert.ok(attr.array.every(Number.isFinite));
    });}
  });
  test(`${id}: modes and cutaway reuse hardware and do not change physics/layers`,async()=>withAssets(async()=>{
    const model=device.build(kit(),{state:{}});model.pose(220);
    const physicsKeys=id==='frc'?['field','separatrix','current','plasma','nbi']:id==='magnetic-mirror'?['field','particles','nbi','plasma']:['plasma','field','surfaces','section'];
    const snapshot=physicsKeys.flatMap(key=>geometryCopies(model.root.getObjectByName(key)));
    const layers=id==='frc'?['field','current','separatrix']:id==='magnetic-mirror'?['field','nbi','particles']:['coils','field','surfaces','section'];
    for(const layer of layers)model.setLayer(layer,false);
    await model.hardwareModes.setMode('structural');assertSame(snapshot);
    const cad=model.root.getObjectByName('cad-hardware'),buffers=collectGeometry(cad);
    for(let j=0;j<4;j++){
      model.hardwareModes.setCutaway(j%2===0);await model.hardwareModes.setMode('principle');await model.hardwareModes.setMode('structural');model.pose(220);
      for(const layer of layers){const group=model.root.getObjectByName(layer);if(group)assert.equal(group.visible,false,layer);}
    }
    assert.equal(model.root.getObjectByName('cad-hardware'),cad);assert.deepEqual(collectGeometry(cad),buffers);
    assert.equal(model.root.getObjectByName('hardware').visible,false);
    assert.equal(model.root.getObjectByName('structural-hardware').visible,true);
    assertSame(snapshot);
    model.hardwareModes.setCutaway(true);
    for(const node of cad.children)if(node.userData.cutaway)assert.equal(node.visible,false);
    await model.hardwareModes.setMode('principle');assert.equal(model.root.getObjectByName('hardware').visible,true);
  }));
  test(`${id}: structural hardware stays finite and buffers survive full forward/reverse scrubbing`,async()=>withAssets(async()=>{
    const model=device.build(kit(),{state:{}});model.pose(0);await model.hardwareModes.setMode('structural');
    const cad=model.root.getObjectByName('cad-hardware'),attributes=collectGeometry(cad),staticCopies=[];
    for(const node of cad.children)if(node.userData.category!=='modular')staticCopies.push(...geometryCopies(node));
    for(const theta of [0,72,144,220,288,360,500,719,220]){
      model.pose(theta);for(const attr of attributes)assert.ok(attr.array.every(Number.isFinite));
    }
    assert.deepEqual(collectGeometry(cad),attributes);assertSame(staticCopies);
  }));
}

test('FRC: central container, symmetric theta-pinch packs and open end nozzles remain on the X axis',async()=>{
  const {scene}=await parse('frc');
  const left=new THREE.Box3().setFromObject(scene.getObjectByName('FORMATION_WALL_1_00'));
  const right=new THREE.Box3().setFromObject(scene.getObjectByName('FORMATION_WALL_-1_00'));
  assert.ok(Math.abs(left.min.x+right.max.x)<1e-5);assert.ok(Math.abs(left.max.x+right.min.x)<1e-5);
  let ends=0;scene.traverse(o=>{if(o.name.startsWith('DIVERTOR_')){
    ends++;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getY(i),p.getZ(i))>=.679);
  }});assert.equal(ends,24);
});
test('mirror: strong coils share the X axis; expanded end tanks and collectors never cap the centreline',async()=>{
  const {scene}=await parse('magnetic-mirror');let coils=0,expanders=0;
  scene.traverse(o=>{
    if(o.name.startsWith('MIRROR_PACK_')){coils++;const b=new THREE.Box3().setFromObject(o);assert.ok(Math.abs(Math.abs((b.min.x+b.max.x)/2)-3.8)<.21);}
    if(o.name.startsWith('EXPANDER_')||o.name.startsWith('END_COLLECTOR_')){
      expanders++;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getY(i),p.getZ(i))>=.649);
    }
  });assert.equal(coils,12);assert.equal(expanders,26);
});
test('mirror: NBI housing/category layer persists through async load, cutaway changes and pose',async()=>withAssets(async()=>{
  const model=mirror.build(kit(),{state:{}});model.pose(220);model.setLayer('nbi',false);
  await model.hardwareModes.setMode('structural');const cad=model.root.getObjectByName('cad-hardware');
  const ports=cad.children.filter(n=>n.userData.category==='injector');assert.equal(ports.length,4);
  for(const on of [true,false,true]){model.hardwareModes.setCutaway(on);model.pose(288);assert.ok(ports.every(n=>!n.visible));}
  model.setLayer('nbi',true);assert.ok(ports.every(n=>n.visible));
  const housings=model.root.getObjectByName('nbi').children.filter(n=>n.name==='nbi-injector');
  assert.ok(housings.every(n=>!n.visible));await model.hardwareModes.setMode('principle');assert.ok(housings.every(n=>n.visible));
}));
test('stellarator: source sampling is from production nonplanar paths and the web CAD has exactly 50 + 20 coils',async()=>{
  const source=JSON.parse(await readFile(new URL('../../source-assets/stellarator/geometry-reference.json',import.meta.url),'utf8'));
  assert.equal(source.modular.length,50);assert.equal(source.planar.length,20);
  for(const k of [0,7,31,49])for(const j of [0,17,61,95])assert.deepEqual(source.modular[k][j],coilPoint(k,j/96*TAU,1));
  for(const k of [0,7,19])assert.deepEqual(source.planar[k][17],planarPoint(k,17/96*TAU));
  const {scene}=await parse('stellarator');let modular=0,auxiliary=0;
  scene.traverse(o=>{if(o.userData.category==='modular')modular++;if(o.userData.category==='auxiliary')auxiliary++;});
  assert.equal(modular,50);assert.equal(auxiliary,20);
});
test('stellarator: CAD centreline deformation is continuous, deterministic, and updates ink plus solid without reallocating',async()=>{
  const {scene}=await parse('stellarator'),asset=inkAssetFromScene(scene,kit());
  const deform=bindCoilDeformation(asset),coil=asset.getObjectByName('NONPLANAR_COIL_31');
  const entries=geometryCopies(coil),buffers=collectGeometry(coil),fixed=geometryCopies(asset.getObjectByName('CRYOSTAT_00_0'));
  deform(1);assertSame(entries);
  deform(IOTA_MIN);const low=geometryCopies(coil);deform(IOTA_MAX);
  for(const [attr,copy] of low)assert.ok(attr.array.some((v,i)=>Math.abs(v-copy[i])>.02));
  deform(1-1e-6);const before=geometryCopies(coil);deform(1+1e-6);
  for(const [attr,copy] of before)assert.ok(attr.array.every((v,i)=>Math.abs(v-copy[i])<1e-4));
  deform(1);assertSame(entries);assertSame(fixed);assert.deepEqual(collectGeometry(coil),buffers);
});
test('stellarator: coil category remains off when toggling the observation cover, independently of vacuum field and plasma',async()=>withAssets(async()=>{
  const model=stellarator.build(kit(),{state:{}});model.pose(144);model.setLayer('coils',false);model.setLayer('plasma',false);
  await model.hardwareModes.setMode('structural');const cad=model.root.getObjectByName('cad-hardware');
  for(const cutaway of [false,true,false,true]){
    model.hardwareModes.setCutaway(cutaway);model.pose(288);
    assert.ok(cad.children.filter(n=>n.userData.category==='modular').every(n=>!n.visible));
    assert.equal(model.root.getObjectByName('plasma').visible,false);assert.equal(model.root.getObjectByName('field').visible,true);
  }
  model.setLayer('coils',true);
  assert.ok(cad.children.filter(n=>n.userData.category==='modular'&&!n.userData.cutaway).every(n=>n.visible));
  assert.ok(cad.children.filter(n=>n.userData.category==='modular'&&n.userData.cutaway).every(n=>!n.visible));
}));
test('stellarator: async load uses the latest scrubbed iota, not the iota at request time',async()=>{
  const nativeFetch=globalThis.fetch;let release;
  globalThis.fetch=()=>new Promise(resolve=>{release=()=>resolve(new Response(files.get('stellarator')));});
  try{
    const model=stellarator.build(kit(),{state:{}});model.pose(0);
    const pending=model.hardwareModes.setMode('structural');await Promise.resolve();model.pose(360);release();await pending;
    const coil=model.root.getObjectByName('NONPLANAR_COIL_31'),expected=geometryCopies(coil);
    model.pose(0);model.pose(360);assertSame(expected);
  }finally{globalThis.fetch=nativeFetch;}
});
test('stellarator slider step reaches the three exact iota milestones without HTML range step mismatch',()=>{
  const {min,max,step}=controlRange(stellarator);
  for(const value of [IOTA_MIN,1,IOTA_MAX]){
    const ticks=(value-min)/step;assert.ok(Math.abs(ticks-Math.round(ticks))<1e-8);
    assert.ok(Math.abs(controlValue(stellarator,controlProgress(stellarator,value))-value)<1e-12);
  }
  assert.equal(min,IOTA_MIN);assert.equal(max,IOTA_MAX);
});
