import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../vendor/three/three.module.js';
import device from '../../src/devices/stellarator/index.js';
import {loadDevice} from '../../src/app/device-registry.js';
import {controlProgress,controlValue,sampleLabel} from '../../src/core/device-cycle.js';
import {figureMarkup} from '../../src/layouts/figure.js';
import {TAU,IOTA_MIN,IOTA_MAX,progressOf,iotaOf,phaseAt,crossSection,axisPoint,surfacePoint,coilPoint,planarPoint,fieldPoint,iotaAt,sectionPhi,sectionPath} from '../../src/devices/stellarator/physics.js';
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
const nearVec=(a,b,e=1e-6)=>a.forEach((v,j)=>near(v,b[j],e));
const toon=(color,options={})=>new THREE.MeshBasicMaterial({color,...options});
const model=device.build({THREE,toon,part:(g,m)=>new THREE.Mesh(g,m),M:{alloy:toon('#eee')}});
const group=key=>model.root.getObjectByName(key);

test('stellarator registry, exact iota stops and reciprocal drive; no current driver',async()=>{
  assert.equal((await loadDevice('stellarator')).id,'stellarator');
  for(const [k,t] of [0,144,360].entries()){near(iotaOf(t),[5/6,1,5/4][k]);assert.equal(phaseAt(t),k);near(iotaOf(720-t),iotaOf(t));}
  near(controlValue(device,.4),1);near(controlProgress(device,1),.4);assert.equal(sampleLabel(device,.4),'ι = 5/5');
  assert.deepEqual([...model.callouts.map(c=>c.n),7,8],[1,2,3,4,5,6,7,8]);
  assert.doesNotMatch(device.driver.inputLabel,/电流|脉冲/);
});
test('50 closed nonplanar loops and 20 genuinely planar auxiliary loops',()=>{
  assert.equal(group('coils').children.filter(o=>o.name==='nonplanar-coil').length,50);
  assert.equal(group('auxiliary').children.filter(o=>o.name==='planar-coil').length,20);
  for(const iota of [IOTA_MIN,1,IOTA_MAX])for(let k=0;k<50;k++){
    nearVec(coilPoint(k,0,iota),coilPoint(k,TAU,iota));
    const pts=[0,.7,1.8,3.7].map(u=>new THREE.Vector3(...coilPoint(k,u,iota))),o=pts[0];
    const volume=pts[1].clone().sub(o).cross(pts[2].clone().sub(o)).dot(pts[3].clone().sub(o));
    assert.ok(Math.abs(volume)>.001,`planar modular coil ${k}`);
  }
  for(let k=0;k<20;k++){
    const points=[0,.7,1.8,3.7].map(u=>new THREE.Vector3(...planarPoint(k,u))),o=points[0];
    near(points[1].clone().sub(o).cross(points[2].clone().sub(o)).dot(points[3].clone().sub(o)),0);
  }
});
test('magnetic axis and surfaces have exact five-field-period symmetry',()=>{
  const a=TAU/5,rotate=p=>[p[0]*Math.cos(a)-p[2]*Math.sin(a),p[1],p[0]*Math.sin(a)+p[2]*Math.cos(a)];
  for(const iota of [IOTA_MIN,1,IOTA_MAX])for(const phi of [0,.3,1.5,3]){
    nearVec(surfacePoint(.8,.7,phi+a,iota),rotate(surfacePoint(.8,.7,phi,iota)));
    nearVec(axisPoint(phi+a,iota),rotate(axisPoint(phi,iota)));
    nearVec(surfacePoint(1,0,phi,iota),surfacePoint(1,TAU,phi,iota));
  }
  nearVec(coilPoint(10,.7,1),rotate(coilPoint(0,.7,1)));
  assert.ok(Math.abs(axisPoint(.21,1)[1])>.1);
});
test('cross-sections stay star-shaped and nested while bean/triangle morphs smoothly',()=>{
  for(const iota of [IOTA_MIN,1,IOTA_MAX])for(let j=0;j<30;j++)for(let k=0;k<40;k++){
    const phi=j*TAU/30,u=k*TAU/40,a=crossSection(u,phi,iota),b=crossSection(u+1e-5,phi,iota);
    assert.ok(a[0]*(b[1]-a[1])-a[1]*(b[0]-a[0])>0,'cross-section folds');
    nearVec(crossSection(u,phi,iota,.52),a.map(v=>v*.52));
  }
  assert.notDeepEqual(crossSection(1,0,1),crossSection(1,Math.PI/5,1));
  nearVec(crossSection(1,TAU/5-1e-7,1),crossSection(1,TAU/5+1e-7,1),1e-5);
});
test('field-line winding follows iota and rational edge lines close at advertised turns',()=>{
  for(const [iota,n] of [[5/6,6],[1,1],[5/4,4]])nearVec(fieldPoint(0,1,.3,iota),fieldPoint(n*TAU,1,.3,iota));
  for(const iota of [IOTA_MIN,1,IOTA_MAX])for(const rho of [.52,.76,1])for(const phi of [0,1,7,15]){
    nearVec(fieldPoint(phi,rho,.4,iota),surfacePoint(rho,.4+iotaAt(iota,rho)*phi,phi,iota));
  }
});
test('coil, surface and line coordinates interpolate continuously across all milestones',()=>{
  for(const t of [0,100.8,144,252,360,468,619.2,720]){
    const a=iotaOf(t-1e-6),b=iotaOf(t+1e-6);
    nearVec(coilPoint(13,1.4,a),coilPoint(13,1.4,b),1e-5);
    nearVec(fieldPoint(30,1,.3,a),fieldPoint(30,1,.3,b),1e-5);
    nearVec(surfacePoint(1,2,.8,a),surfacePoint(1,2,.8,b),1e-5);
  }
  nearVec(surfacePoint(1,.5,sectionPhi(720-1e-6),1),surfacePoint(1,.5,sectionPhi(720+1e-6),1),1e-5);
});
test('plasma can be absent while vacuum field and nested surfaces persist',()=>{
  model.setLayer('plasma',false);model.pose(0);
  assert.equal(group('plasma').visible,false);assert.equal(group('field').visible,true);assert.equal(group('surfaces').visible,true);
  assert.ok(group('field').children[0].geometry.attributes.position.count>1000);
  model.setLayer('plasma',true);
});
test('independent layers persist, geometry buffers are finite, reusable and deterministic',()=>{
  const buffers=[];model.root.traverse(o=>{if(o.geometry)buffers.push([o,o.geometry.attributes.position]);});
  for(const key of ['coils','surfaces','field','section'])model.setLayer(key,false);
  model.pose(144);const expected=Array.from(group('plasma').children[0].geometry.attributes.position.array);
  for(const t of [0,144,360,500,719,144]){
    model.pose(t);for(const key of ['coils','surfaces','field','section'])assert.equal(group(key).visible,false);
    for(const [o,attr] of buffers){assert.equal(o.geometry.attributes.position,attr);assert.ok(attr.array.every(Number.isFinite));}
  }
  assert.deepEqual(Array.from(group('plasma').children[0].geometry.attributes.position.array),expected);
  for(const key of ['coils','surfaces','field','section'])model.setLayer(key,true);
});
test('section inset uses the production geometry and accessible physical iota slider',()=>{
  const path=sectionPath(.5,1);assert.ok(path.startsWith('M'));assert.ok(path.endsWith('Z'));assert.ok(!path.includes('NaN'));
  const html=figureMarkup({mech:device,m:device.meta,P:device.phases,stage:'',layerBtns:'',speeds:'',transport:''});
  assert.match(html,/aria-label="旋转变换 ι"/);assert.match(html,/截面演化/);assert.match(html,/ι = 5\/6/);assert.match(html,/ι = 5\/4/);
});
