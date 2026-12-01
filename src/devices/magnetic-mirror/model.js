import {attachStructuralHardware} from './structural.js';
import { smooth } from '../../core/math.js';
import { ratioOf,lossAngleDegrees,fieldStrength,fluxRadius,turningPoint,orbitTable,particlePosition,particleOpacity,particleAge,trappedCount,PITCHES,MIRROR,END,TAU } from './physics.js';
const BLUE='#28779c',RED='#d95848';
export function buildModel(kit) {
  const {THREE,part,M,toon}=kit;
  const root=new THREE.Group();root.name='magnetic-mirror';
  const groups={};
  for(const key of ['hardware','field','particles','nbi','plasma']) {groups[key]=new THREE.Group();groups[key].name=key;root.add(groups[key]);}
  const layers={lossCone:true,field:true,particles:true,nbi:true};
  const basic=(color,opacity)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide});
  const lineMat=(color,opacity)=>new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false});
  function line(parent,name,n,material,fn) {
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));
    const object=new THREE.Line(geometry,material);object.name=name;object.frustumCulled=false;parent.add(object);
    if(fn)fillLine(object,fn);return object;
  }
  function fillLine(object,fn){const attr=object.geometry.attributes.position;for(let i=0;i<attr.count;i++)attr.setXYZ(i,...fn(i/(attr.count-1)));attr.needsUpdate=true;}
  function ring(x,r,t,material,parent=groups.hardware){const mesh=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,64),material);mesh.rotation.y=Math.PI/2;mesh.position.x=x;parent.add(mesh);return mesh;}
  function outlineRing(x,r,opacity=.45){return line(groups.hardware,'hardware-ring',65,lineMat('#5b6870',opacity),u=>[x,r*Math.cos(u*TAU),r*Math.sin(u*TAU)]);}
  const coils=toon('#bac3c8',{transparent:true,opacity:.2,depthWrite:false});
  for(let i=0;i<14;i++){const x=-3.1+i*6.2/13;ring(x,1.01,.055,coils).name='central-solenoid-coil';outlineRing(x,1.01,.20);}
  const vessel=new THREE.Mesh(new THREE.CylinderGeometry(.91,.91,7.6,64,1,true),basic('#b8c5cd',.035));
  vessel.rotation.z=Math.PI/2;vessel.name='vacuum-vessel';groups.hardware.add(vessel);
  for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2])line(groups.hardware,'vessel-edge',2,lineMat('#8b969d',.25),u=>[(2*u-1)*3.8,.91*Math.cos(angle),.91*Math.sin(angle)]);
  for(const side of [-1,1]) {
    for(const dx of [-.20,0,.20]){const coil=ring(side*MIRROR+dx,1.04,.13,toon('#9fadb7',{transparent:true,opacity:.55,depthWrite:false}));coil.name='mirror-coil';outlineRing(side*MIRROR+dx,1.17,.5);}
    const tank=new THREE.Mesh(new THREE.CylinderGeometry(1.48,.65,2.3,48,1,true),basic('#a9bbc8',.055));
    tank.rotation.z=-side*Math.PI/2;tank.position.x=side*5.15;tank.name='expander-tank';groups.hardware.add(tank);
    outlineRing(side*4,.65);outlineRing(side*6.3,1.48);ring(side*6.3,1.48,.06,toon('#c4cdd3'));
    for(const angle of [Math.PI/2,Math.PI*1.5])line(groups.hardware,'tank-edge',2,lineMat('#6e7e87',.4),u=>[side*(4+2.3*u),(.65+.83*u)*Math.cos(angle),(.65+.83*u)*Math.sin(angle)]);
    const foot=part(new THREE.BoxGeometry(.65,.18,1.1),M.alloy);foot.position.set(side*3.8,-1.28,0);groups.hardware.add(foot);
    const collector=part(new THREE.CylinderGeometry(.7,.7,.1,40),M.steel);collector.rotation.z=Math.PI/2;collector.position.x=side*6.4;collector.name='end-collector';groups.hardware.add(collector);
  }
  const fields=[];
  for(const r0 of [.36,.60])for(let k=0;k<6;k++){
    const angle=k*TAU/6;const object=line(groups.field,'open-field-line',241,lineMat('#35444d',r0===.36?.55:.32));
    object.userData={r0,angle};fields.push({object,r0,angle});
  }
  // Flux-tube mesh: topology and buffer identity remain constant for all R.
  function fluxTube(){
    const nx=96,nr=32,geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array((nx+1)*(nr+1)*3),3));
    const indices=[];for(let i=0;i<nx;i++)for(let j=0;j<nr;j++){const a=i*(nr+1)+j,b=a+nr+1;indices.push(a,b,a+1,b,b+1,a+1);}
    geometry.setIndex(indices);const mesh=new THREE.Mesh(geometry,basic('#e77943',.16));mesh.name='plasma-column';mesh.frustumCulled=false;mesh.userData={nx,nr};groups.plasma.add(mesh);return mesh;
  }
  const plasma=fluxTube(),peaks=[];
  for(const side of [-1,1]){
    const peak=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),basic('#f16b31',.1));peak.name='fast-ion-turning-peak';groups.plasma.add(peak);peaks.push({side,peak});
  }
  const nbiArrows=[],injectorHousings=[];
  for(const side of [-1,1])for(const az of [Math.PI/2,.15]) {
    const target=new THREE.Vector3(0,.15*Math.sin(az),.15*Math.cos(az));
    const start=new THREE.Vector3(side*1.9,target.y+1.9*Math.sin(az),target.z+1.9*Math.cos(az));
    const housing=part(new THREE.BoxGeometry(.4,.3,.4),M.alloy);housing.position.copy(start);housing.name='nbi-injector';groups.nbi.add(housing);injectorHousings.push(housing);
    const direction=target.clone().sub(start).normalize();const arrow=new THREE.ArrowHelper(direction,start,start.distanceTo(target),'#b68e59',.20,.11);
    arrow.name='nbi-45-degrees';groups.nbi.add(arrow);nbiArrows.push(arrow);
  }
  const tracers=[];
  for(const [index,alpha] of PITCHES.entries())for(const side of [-1,1]) {
    const point=new THREE.Mesh(new THREE.SphereGeometry(.067,12,8),basic(BLUE,1));point.name='test-particle';point.userData={alpha,side,index};groups.particles.add(point);
    const trail=line(groups.particles,'particle-trail',65,lineMat(BLUE,.6));tracers.push({point,trail,index,alpha,side});
  }
  let lastR=NaN,lastTheta=NaN,tables=[];
  const hardwareModes=attachStructuralHardware(kit,root,groups.hardware);
  hardwareModes.subscribe(snapshot=>{for(const housing of injectorHousings)housing.visible=snapshot.mode==='principle';});
  function pose(theta) {
    const R=ratioOf(theta);
    for(const key of ['particles','field','nbi'])groups[key].visible=layers[key];
    if(theta===lastTheta)return;lastTheta=theta;
    if(!Number.isFinite(lastR)||Math.abs(R-lastR)>1e-9){
      lastR=R;tables=PITCHES.map(alpha=>orbitTable(R,alpha));
      fields.forEach(({object,r0,angle})=>fillLine(object,u=>{const x=(2*u-1)*END,r=fluxRadius(x,r0,R);return[x,r*Math.cos(angle),r*Math.sin(angle)];}));
      const {nx,nr}=plasma.userData,attr=plasma.geometry.attributes.position;
      for(let i=0;i<=nx;i++){const x=(2*i/nx-1)*MIRROR,r=fluxRadius(x,.52,R);for(let j=0;j<=nr;j++)attr.setXYZ(i*(nr+1)+j,x,r*Math.cos(j/nr*TAU),r*Math.sin(j/nr*TAU));}
      attr.needsUpdate=true;plasma.material.opacity=.10+.15*smooth(2,50,R);
      const turn=turningPoint(R,45);
      peaks.forEach(({side,peak})=>{peak.visible=turn!==null;peak.position.x=side*(turn??MIRROR);peak.scale.set(.25,.38,.38);peak.material.opacity=.22*smooth(2,35,R);});
    }
    for(const {point,trail,index,alpha,side} of tracers){
      const age=particleAge(theta,index,side),table=tables[index],position=particlePosition(table,age,side,index);
      const opacity=particleOpacity(age,position[0]);point.position.set(...position);point.material.opacity=opacity;
      const trappedBlend=smooth(-.4,.4,alpha-lossAngleDegrees(R));
      point.material.color.set(RED).lerp(new THREE.Color(BLUE),trappedBlend);trail.material.color.copy(point.material.color);
      // Short history of the same continuous trajectory; escaped dots only fade in end tanks.
      fillLine(trail,u=>particlePosition(table,Math.max(0,age-(1-u)*1.8),side,index));trail.material.opacity=.55*opacity;
    }
  }
  const label=(n,name,english,tip,position,side)=>({n,name,english,tip,side,at:v=>v.set(...(typeof position==='function'?position():position))});
  return {root,pose,hardwareModes,setLayer(key,on){layers[key]=on;if(groups[key])groups[key].visible=on;if(key==='nbi')hardwareModes.setCategory('injector',on);},
    callouts:[
      label(1,'中心螺管','Central solenoid','中心弱场 B₀ 区，是主要等离子体约束区。所有线圈共轴，不是 Yin–Yang 位形。',[-1.5,1.02,.12],'L'),
      label(2,'镜端线圈','Mirror coils','两端强场 Bₘ 构成磁镜。反射发生在粒子的转向点，未必恰好在镜端线圈中心。',[-3.8,.96,.1],'L'),
      label(3,'真空室','Vacuum vessel','细长轴对称真空容器。几何与回旋半径为讲解而缩放。',()=>hardwareModes.snapshot().mode==='structural'?[-2.5,-.91,0]:[-2.5,-.45,.77],'L'),
      label(4,'膨胀端室','Expanders / end tanks','漏出磁镜的等离子体在开放场上膨胀。膨胀器中有利曲率及足够的流出等离子体压力可帮助 MHD 稳定；并非有端室就自动稳定。',()=>hardwareModes.snapshot().mode==='structural'?[5.7,-1.30,0]:[5.7,.8,.5],'R'),
      label(5,'两分量等离子体','Background + fast ions','背景靶等离子体与各向异性快离子。橙色亮斑表示约 45° 快离子的转向密度峰，是重要反应区示意；不是已计算的聚变功率。',[-.8,.27,.40],'L'),
      label(6,'斜向中性束','Neutral beam injection','箭头与装置轴线约成 45°。代表 20–25 keV 级中性束；电离后形成快离子。束能只作文案说明，不是轨迹的绝对能标。',[1.9,1.9,.15],'R'),
      label(7,'开放磁力线','Open field lines','中央近似平直，镜端收束，端室重新展开。磁力线始终开放，不是 FRC 或托卡马克的闭合磁面。',[4.6,.3,.3],'R'),
      label(9,'连续试探粒子','Guiding-centre tracers','蓝色：锥外反射；红色：锥内穿镜逃逸。固定 R 解中 W∥ + W⊥ 守恒，平行速度平滑过零。标记按注入批次淡入淡出，不是把端点瞬移回中心。',[1.4,.35,.35],'R'),
    ],
    readouts:[{label:'镜比 Bₘ / B₀',value:({phi})=>ratioOf(phi).toFixed(1)},
      {label:'中心损失锥半角 θc',value:({phi})=>`${lossAngleDegrees(ratioOf(phi)).toFixed(1)}°`},
      {label:'反射投掷角组',value:({phi})=>`${trappedCount(ratioOf(phi))} / ${PITCHES.length}（非比例统计）`},
      {label:'磁力线拓扑',value:()=> '开放 · 两端泄漏'}],
  };
}
