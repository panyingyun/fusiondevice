import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../vendor/three/three.module.js';
import device from '../../src/devices/tokamak/index.js';
import {loadDevice} from '../../src/app/device-registry.js';
import {progressOf,thetaFromProgress,phaseAt,dischargeAt,flux,fluxGradient,crossSection,surfacePoint,fieldPoint,xPoint,divertorPoint,qProfile,safetyFactor,MAJOR_RADIUS,TAU} from '../../src/devices/tokamak/physics.js';
const toon=(color,options={})=>new THREE.MeshBasicMaterial({color,...options});
const kit={THREE,toon,M:{alloy:toon('#eee'),steel:toon('#aaa')},part:(g,m)=>new THREE.Mesh(g,m)};
const model=device.build(kit,{state:{}}),root=model.root;
const group=key=>root.getObjectByName(key);
const pose=p=>model.pose(thetaFromProgress(p));
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
function coordinates(){const data=[];root.traverse(o=>{if(o.geometry?.attributes.position&& !o.name.startsWith('tf'))data.push(...o.geometry.attributes.position.array);});return data;}
function inverse(point,state) {
  const [x,y,z]=point;return [(Math.hypot(x,z)-MAJOR_RADIUS)*Math.sqrt(state.level)/(state.size*1.05),(y/state.size-.2*state.diverted)/1.5];
}

test('Tokamak registry, 10 callouts, five precise phases and reciprocal mapping',async()=>{
  assert.equal((await loadDevice('tokamak')).id,'tokamak');
  assert.deepEqual(model.callouts.map(c=>c.n),[1,2,3,4,5,6,7,8,9,10]);
  for(const [i,p] of [0,.2,.5,.8,1].entries()){
    near(progressOf(thetaFromProgress(p)),p);assert.equal(phaseAt(thetaFromProgress(p)),i);
    near(progressOf(720-thetaFromProgress(p)),p);
  }
  assert.deepEqual(device.phaseSamples,[0,72,180,288,360]);
});
test('pulse rises, has a true flat top and ends at zero with no residual plasma',()=>{
  near(dischargeAt(0).ip,0);near(dischargeAt(1).ip,0);
  assert.ok(dischargeAt(.2).ip>0&&dischargeAt(.2).ip<1);
  near(dischargeAt(.5).ip,1);near(dischargeAt(.8).ip,1);
  assert.equal(phaseAt(thetaFromProgress(.83)),4);
  assert.ok(dischargeAt(.9).ip<1&&dischargeAt(.9).ip>0);
  near(dischargeAt(1).diverted,0);
  for(const p of [0,1]){
    pose(p);
    for(const key of ['plasma','surfaces','separatrix','heat','current'])assert.equal(group(key).visible,false,key);
    assert.equal(group('field').visible,true);
    for(const line of group('field').children){
      const a=line.geometry.attributes.position;const r=Math.hypot(a.getX(0),a.getZ(0)),y=a.getY(0);
      for(let i=0;i<a.count;i++){near(Math.hypot(a.getX(i),a.getZ(i)),r);near(a.getY(i),y);}
      near(a.getX(0),a.getX(a.count-1));near(a.getZ(0),a.getZ(a.count-1));
    }
  }
});
test('helical pitch follows Ip continuously, with outward-increasing illustrative q',()=>{
  for(const rho of [.3,.6,.85]){
    near(1/safetyFactor(rho,0),0);
    assert.ok(safetyFactor(rho,.5)>safetyFactor(rho,1));
    const cold=dischargeAt(0),hot=dischargeAt(.8);
    near(fieldPoint(TAU,0,rho,cold)[1],fieldPoint(0,0,rho,cold)[1]);
    assert.ok(Math.abs(fieldPoint(TAU,0,rho,hot)[1]-fieldPoint(0,0,rho,hot)[1])>.01);
  }
  assert.ok(qProfile(.8)>qProfile(.3));
});
test('all nested surfaces and helical lines lie on their analytic flux contour',()=>{
  for(const p of [0,.2,.4,.5,.8,.9,1]){
    const state=dischargeAt(p);
    for(const rho of [.2,.5,.86,1])for(let k=0;k<=80;k++){
      const angle=k/80*TAU,[u,v]=crossSection(angle,rho,state);
      near(flux(u,v,state.diverted),state.level*rho*rho,2e-7);
      const point=fieldPoint(k/80*TAU*3,.3,rho,state),[a,b]=inverse(point,state);
      near(flux(a,b,state.diverted),state.level*rho*rho,2e-7);
    }
  }
});
test('single-null saddle joins a closed separatrix and two open divertor branches',()=>{
  const s=dischargeAt(.8);
  assert.deepEqual(fluxGradient(0,-1,1),[0,0]);near(flux(0,-1,1),s.level);
  for(const phi of [.32,.32+Math.PI]){
    const bottom=surfacePoint(phi,3*Math.PI/2,1,s),x=xPoint(phi,s);
    bottom.forEach((v,i)=>near(v,x[i],1e-6));
    for(const side of [-1,1]){
      const start=divertorPoint(0,side,phi,s);start.forEach((v,i)=>near(v,x[i]));
      for(let k=0;k<=30;k++){
        const point=divertorPoint(k/30,side,phi,s),[u,v]=inverse(point,s);near(flux(u,v,1),s.level);
      }
      near(divertorPoint(1,side,phi,s)[1],-1.9);
    }
  }
});
test('no topology jumps at phase boundaries or current extinction',()=>{
  for(const p of [.04,.2,.3,.46,.5,.8,.82,.84,.9,.99,1]){
    const a=dischargeAt(Math.max(0,p-1e-6)),b=dischargeAt(Math.min(1,p+1e-6));
    for(const rho of [.4,.8,1])for(let k=0;k<25;k++){
      const pa=fieldPoint(k/25*TAU*3,.2,rho,a),pb=fieldPoint(k/25*TAU*3,.2,rho,b);
      assert.ok(Math.hypot(...pa.map((v,i)=>v-pb[i]))<.005,`geometry jump at ${p}`);
    }
  }
});
test('independent layer states survive every pose, reverse scrub and replay',()=>{
  const keys=['field','surfaces','separatrix','heat','current'];
  for(const key of keys){
    model.setLayer(key,false);
    for(const p of [.8,.2,0,1,.5,.8]){pose(p);assert.equal(group(key).visible,false);}
    model.setLayer(key,true);pose(.8);assert.equal(group(key).visible,true);
  }
});
test('repeated scrubbing is deterministic, finite, and reuses geometry buffers',()=>{
  pose(.8);const expected=coordinates(),buffer=group('field').children[0].geometry.attributes.position.array;
  for(let i=0;i<=50;i++){pose(i/50);assert.ok(coordinates().every(Number.isFinite));}
  for(let i=50;i>=0;i--)pose(i/50);
  pose(.8);assert.deepEqual(coordinates(),expected);assert.equal(group('field').children[0].geometry.attributes.position.array,buffer);
});

test('open heat-flow endpoints stay on fixed target plates during retreat',()=>{
  const steady=dischargeAt(.8);
  for(const p of [.35,.5,.8,.9,.96])for(const side of [-1,1]){
    const expected=divertorPoint(1,side,.32,steady),actual=divertorPoint(1,side,.32,dischargeAt(p));
    actual.forEach((value,i)=>near(value,expected[i]));
  }
});
