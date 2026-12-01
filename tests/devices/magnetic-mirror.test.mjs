import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../vendor/three/three.module.js';
import device from '../../src/devices/magnetic-mirror/index.js';
import { loadDevice } from '../../src/app/device-registry.js';
import {controlProgress,controlValue,progressLabel,sampleLabel} from '../../src/core/device-cycle.js';
import {figureMarkup} from '../../src/layouts/figure.js';
import {ratioOf,progressOf,lossAngleDegrees,isTrapped,phaseAt,fieldStrength,fieldGradient,fluxRadius,turningPoint,orbitTable,particlePosition,particleOpacity,particleAge,PITCHES,MIRROR,END,LIFE} from '../../src/devices/magnetic-mirror/physics.js';
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
const toon=(color,options={})=>new THREE.MeshBasicMaterial({color,...options});
const kit={THREE,toon,M:{alloy:toon('#eee'),steel:toon('#aaa')},part:(g,m)=>new THREE.Mesh(g,m)};
const model=device.build(kit),group=key=>model.root.getObjectByName(key);

test('mirror registry, three exact milestones, reciprocal scan and ten labels',async()=>{
  assert.equal((await loadDevice('magnetic-mirror')).id,'magnetic-mirror');
  for(const [i,theta] of [0,60,360].entries()) {near(ratioOf(theta),[2,10,50][i]);assert.equal(phaseAt(theta),i);near(ratioOf(720-theta),ratioOf(theta));}
  assert.deepEqual([...model.callouts.map(c=>c.n),8,10].sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10]);
});
test('physical R slider maps to normalized driver without affecting existing controls',()=>{
  near(controlValue(device,0),2);near(controlValue(device,1),50);near(controlProgress(device,10),1/6);
  assert.equal(progressLabel(device,1/6),'10.0');assert.equal(sampleLabel(device,1/6),'R = 10');
  const html=figureMarkup({mech:device,m:device.meta,P:device.phases,stage:'',layerBtns:'',speeds:'',transport:''});
  assert.match(html,/min="2" max="50" step="0.1"/);assert.match(html,/R = 10/);assert.match(html,/速度空间/);
});
test('loss cone is 45°, 18.435°, 8.130° and never claims zero end loss',()=>{
  near(lossAngleDegrees(2),45);near(lossAngleDegrees(10),18.43494882292201);near(lossAngleDegrees(50),8.13010235415598);
  assert.deepEqual([2,10,50].map(R=>PITCHES.filter(a=>isTrapped(R,a)).length),[2,4,5]);
  assert.equal(isTrapped(50,5),false);
});
test('axisymmetric field is weakest centrally, peaks at mirror and expands outside',()=>{
  for(const R of [2,10,50]){
    near(fieldStrength(0,R),1);near(fieldStrength(MIRROR,R),R);assert.ok(fieldStrength(END,R)<1);
    near(fieldGradient(MIRROR,R),0);near(fieldGradient(0,R),0);
    for(let i=0;i<=100;i++) {const x=i/100*END;near(fieldStrength(-x,R),fieldStrength(x,R));near(fluxRadius(x,.6,R)**2*fieldStrength(x,R),.36);}
  }
});
test('frozen-R trajectories conserve total energy and magnetic moment through smooth reflection',()=>{
  for(const R of [2,10,50])for(const alpha of PITCHES){
    const table=orbitTable(R,alpha);let flips=0;
    for(let i=0;i<table.x.length;i++){
      near(.5*table.v[i]**2+table.mu*fieldStrength(table.x[i],R),.5,2e-5);
      if(i>0&&table.v[i-1]*table.v[i]<0){flips++;assert.ok(Math.abs(table.v[i])<.05);assert.ok(Math.abs(table.x[i]-table.x[i-1])<.002);}
    }
    if(isTrapped(R,alpha)){
      assert.ok(flips>0,`missing reflection R=${R}, alpha=${alpha}`);
      assert.ok(Math.max(...table.x.map(Math.abs))<=turningPoint(R,alpha)+.001);
    }else{
      assert.equal(flips,0);assert.ok(table.x[table.n]>END);assert.ok(table.v.every(v=>v>0));
    }
  }
});
test('escaping particles cross the throat and fade only after entering expanders',()=>{
  const table=orbitTable(50,5);let throat=false,tank=false;
  for(let i=0;i<table.n;i++){
    const x=table.x[i],age=i*table.dt;
    if(x>MIRROR&&x<5.5){throat=true;assert.ok(particleOpacity(age,x)>.99);}
    if(x>END){tank=true;assert.equal(particleOpacity(age,x),0);}
  }
  assert.ok(throat&&tank);assert.equal(particleOpacity(0,0),0);assert.equal(particleOpacity(LIFE,0),0);
});
test('particle paths vary continuously across the trapped/passing threshold',()=>{
  const alpha=20,critical=1/Math.sin(alpha*Math.PI/180)**2;
  const a=orbitTable(critical-1e-10,alpha),b=orbitTable(critical+1e-10,alpha);
  for(const time of [2,6,12,20]) {
    const x=particlePosition(a,time,1,2),y=particlePosition(b,time,1,2);
    assert.ok(Math.hypot(...x.map((v,i)=>v-y[i]))<.02);
  }
});
test('all field lines are open, finite and satisfy flux conservation at every mirror ratio',()=>{
  for(const theta of [0,60,180,360,540,720]){
    model.pose(theta);const R=ratioOf(theta);
    for(const line of group('field').children){const attr=line.geometry.attributes.position,r0=line.userData.r0;
      near(attr.getX(0),-END);near(attr.getX(attr.count-1),END);
      for(let i=0;i<attr.count;i++)near((attr.getY(i)**2+attr.getZ(i)**2)*fieldStrength(attr.getX(i),R),r0*r0,2e-6);
    }
  }
});
test('geometry is deterministic and layers survive scrubbing in both directions',()=>{
  const capture=()=>{const all=[];model.root.traverse(o=>{if(o.geometry?.attributes.position)all.push(...o.geometry.attributes.position.array);all.push(...o.position.toArray());});return all;};
  model.pose(60);const expected=capture(),buffer=group('field').children[0].geometry.attributes.position.array;
  for(const theta of [0,60,120,360,480,620,720,360,60]){model.pose(theta);assert.ok(capture().every(Number.isFinite));}
  assert.deepEqual(capture(),expected);assert.equal(group('field').children[0].geometry.attributes.position.array,buffer);
  for(const key of ['particles','field','nbi']){model.setLayer(key,false);for(const theta of [0,60,360,60]){model.pose(theta);assert.equal(group(key).visible,false);}model.setLayer(key,true);}
});
