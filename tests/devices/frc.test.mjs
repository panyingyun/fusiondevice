import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../vendor/three/three.module.js';
import mech from '../../src/devices/frc/index.js';
import { progressOf, parameters, phaseAt, betaOf } from '../../src/devices/frc/physics.js';

const scene = new THREE.Scene();
const toon = (color, options = {}) => new THREE.MeshBasicMaterial({ color, ...options });
const kit = { THREE, scene, toon, M: { alloy: toon('#eef1f5'), steel: toon('#c3ccd8') },
  part: (geo, mat) => new THREE.Mesh(geo, mat) };
const model = mech.build(kit, { state: {} });
const root = model.root;
const byName = name => root.getObjectByName(name);
const flux = (x,r,{a,b,c}) => r*r*(c+a*x*x+b*r*r);
const pose = p => model.pose(p*360);

test('one driver: exact milestones and continuous reciprocal cycle', () => {
  [0,.3,.6,1].forEach((p,k) => { assert.ok(Math.abs(progressOf(p*360)-p)<1e-12); assert.equal(phaseAt(p*360),k); });
  for (let i=0;i<=100;i++) {const p=i/100; assert.ok(Math.abs(progressOf(720-p*360)-p)<1e-12);}
  assert.equal(progressOf(0),0); assert.equal(progressOf(360),1); assert.equal(progressOf(720),0);
  assert.equal(parameters(0).c,1); assert.ok(parameters(.3).c<0); assert.ok(parameters(.6).c<-1);
  assert.equal(betaOf(1),.9);
});

test('t=0: straight axial field, no plasma or separatrix', () => {
  pose(0); assert.equal(byName('plasma').visible,false); assert.equal(byName('separatrix').visible,false);
  for (const l of byName('field').children.filter(o=>o.isLine && o.material.isLineDashedMaterial)) {
    const a=l.geometry.attributes.position;
    for(let i=1;i<a.count;i++) {assert.ok(Math.abs(a.getY(i)-a.getY(0))<1e-6);assert.ok(Math.abs(a.getZ(i)-a.getZ(0))<1e-6);}
  }
});

test('open and closed field-line points stay on a single analytic flux contour', () => {
  for (const p of [.01,.28,.3,.45,.6,.8,1]) {
    pose(p); const par=parameters(p);
    for (const l of byName('field').children.filter(o=>o.isLine)) {
      const a=l.geometry.attributes.position, values=[];
      for(let i=0;i<a.count;i++) values.push(flux(a.getX(i),Math.hypot(a.getY(i),a.getZ(i)),par));
      assert.ok(Math.max(...values)-Math.min(...values)<2e-5, `flux contour residual at progress ${p}`);
      if (!l.material.isLineDashedMaterial && p>=.3) {assert.ok(values[0]<0);assert.ok(a.getX(0)===a.getX(a.count-1));}
    }
  }
});

test('separatrix lies at psi=0 and encloses the plasma', () => {
  for(const p of [.3,.6,1]) {
    pose(p);const par=parameters(p);assert.equal(byName('separatrix').visible,true);
    for(const l of byName('separatrix').children.filter(o=>o.isLine)) {
      const a=l.geometry.attributes.position;
      for(let i=0;i<a.count;i++) assert.ok(Math.abs(flux(a.getX(i),Math.hypot(a.getY(i),a.getZ(i)),par))<2e-6);
    }
    const mesh=byName('plasma'),a=mesh.geometry.attributes.position;
    for(let i=0;i<a.count;i++) {const x=a.getX(i)*mesh.scale.x,r=Math.hypot(a.getY(i)*mesh.scale.y,a.getZ(i)*mesh.scale.z);assert.ok(flux(x,r,par)<=1e-6);}
  }
});

test('all 3 layers remain off after scrubbing and playback poses', () => {
  for(const name of ['field','separatrix','current']) model.setLayer(name,false);
  for(const p of [0,.3,.6,1,.7,.2]) {pose(p);for(const name of ['field','separatrix','current']) assert.equal(byName(name).visible,false);}
  for(const name of ['field','separatrix','current']) model.setLayer(name,true);
  pose(1);for(const name of ['field','separatrix','current']) assert.equal(byName(name).visible,true);
});

test('scrubbing is deterministic; geometry is finite throughout both strokes', () => {
  const capture=()=>{const values=[];root.traverse(o=>{if(o.geometry?.attributes.position) values.push(...o.geometry.attributes.position.array)});return values};
  pose(.6);const first=capture();pose(.05);pose(1);pose(.6);assert.deepEqual(capture(),first);
  for(let t=0;t<=720;t+=3) {model.pose(t);root.traverse(o=>{const a=o.geometry?.attributes.position?.array;if(a)for(const x of a)assert.ok(Number.isFinite(x));});}
});

test('8 numbered bilingual callouts and four exact phase stops',()=>{
  assert.deepEqual(model.callouts.map(c=>c.n),[1,2,3,4,5,6,7,8]);assert.deepEqual(mech.phaseSamples,[0,108,216,360]);
  for(const c of model.callouts){assert.ok(c.english&&c.tip);const v=new THREE.Vector3();c.at(v);assert.ok(v.toArray().every(Number.isFinite));}
});
