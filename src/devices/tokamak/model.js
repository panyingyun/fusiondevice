import { attachStructuralHardware } from './structural.js';
import { smooth } from '../../core/math.js';
import { TAU, MAJOR_RADIUS, progressOf, dischargeAt, surfacePoint, fieldPoint, xPoint, divertorPoint, confinementLabel, safetyFactor } from './physics.js';
const CYAN='#008b98', ORANGE='#ed703e', INK='#26343b';

export function buildModel(kit) {
  const {THREE,part,toon,M}=kit;
  const root=new THREE.Group(); root.name='tokamak';
  const groups={};
  for (const key of ['hardware','field','surfaces','separatrix','heat','current','plasma','heating']) {
    groups[key]=new THREE.Group(); groups[key].name=key; root.add(groups[key]);
  }
  const layers={field:true,surfaces:true,separatrix:true,heat:true,current:true};
  const lineMat=(color=INK,opacity=.65)=>new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false});
  function dynamicLine(parent,name,count,material,fn) {
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
    const line=new THREE.Line(geo,material);line.name=name;line.frustumCulled=false;parent.add(line);
    if(fn) fillLine(line,fn);
    return line;
  }
  function fillLine(line,fn) {
    const pos=line.geometry.attributes.position;
    for(let i=0;i<pos.count;i++) pos.setXYZ(i,...fn(i/(pos.count-1)));
    pos.needsUpdate=true;
    if(line.material.isLineDashedMaterial) line.computeLineDistances();
  }
  function ring(radius,y,thickness,material,parent=groups.hardware) {
    const mesh=new THREE.Mesh(new THREE.TorusGeometry(radius,thickness,8,96),material);
    mesh.rotation.x=Math.PI/2;mesh.position.y=y;parent.add(mesh);return mesh;
  }
  function tube(points,radius,material,parent=groups.hardware) {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),true);
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,96,radius,6,true),material);parent.add(mesh);return mesh;
  }
  const hardware=groups.hardware;
  // Twelve poloidal-plane TF coils; the front bank is ghosted, not removed.
  for(let k=0;k<12;k++) {
    const phi=k*TAU/12,front=Math.sin(phi)>.1;
    const points=Array.from({length:48},(_,i)=>{
      const a=i*TAU/48,r=MAJOR_RADIUS+1.65*Math.cos(a);
      return [r*Math.cos(phi),2.12*Math.sin(a),r*Math.sin(phi)];
    });
    const mat=toon('#b6c0c5',{transparent:true,opacity:front?.12:.29,depthWrite:false});
    const coil=tube(points,.105,mat);coil.name=`tf-${k}`;
    dynamicLine(hardware,`tf-outline-${k}`,97,lineMat('#66727b',front?.19:.42),u=>{
      const a=u*TAU,r=MAJOR_RADIUS+1.65*Math.cos(a);return [r*Math.cos(phi),2.12*Math.sin(a),r*Math.sin(phi)];
    });
  }
  const cs=part(new THREE.CylinderGeometry(.65,.65,3.85,40),M.alloy);cs.name='central-solenoid';hardware.add(cs);
  const csWindings=[];
  for(let j=0;j<22;j++) csWindings.push(ring(.68,-1.78+j*.17,.035,toon('#9ba9b0')));
  const csTop=part(new THREE.CylinderGeometry(.78,.78,.16,32),M.steel);csTop.position.y=2.03;hardware.add(csTop);
  const pfMat=toon('#a7b5bc',{transparent:true,opacity:.42,depthWrite:false});
  [[3.2,2.2],[4.25,1.35],[4.25,-1.35],[3.2,-2.2]].forEach(([r,y],k)=>{
    const coil=ring(r,y,.07,pfMat);coil.name=`pf-${k}`;
    dynamicLine(hardware,`pf-outline-${k}`,129,lineMat('#52616a',.42),u=>[r*Math.cos(u*TAU),y,r*Math.sin(u*TAU)]);
  });
  const vesselState={...dischargeAt(.8),size:1.14,diverted:.65,level:1-2*.65/3};
  function surfaceMesh(parent,name,rho,material) {
    const nu=80,nv=48,geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array((nu+1)*(nv+1)*3),3));
    const indices=[];
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
      const a=i*(nv+1)+j,b=a+nv+1;indices.push(a,b,a+1,b,b+1,a+1);
    }
    geo.setIndex(indices);const mesh=new THREE.Mesh(geo,material);mesh.name=name;mesh.frustumCulled=false;
    mesh.userData={rho,nu,nv};parent.add(mesh);return mesh;
  }
  function fillSurface(mesh,state) {
    const {rho,nu,nv}=mesh.userData,attr=mesh.geometry.attributes.position;
    // Cross-section is axisymmetric: solve roots once per poloidal sample.
    const cross=Array.from({length:nv+1},(_,j)=>surfacePoint(0,j/nv*TAU,rho,state));
    for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
      const phi=i/nu*TAU,[r,y]=cross[j];attr.setXYZ(i*(nv+1)+j,r*Math.cos(phi),y,r*Math.sin(phi));
    }
    attr.needsUpdate=true;
  }
  const basic=(color,opacity)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false});
  const vessel=surfaceMesh(hardware,'vacuum-vessel',1,basic('#b0bdc5',.035));fillSurface(vessel,vesselState);
  for(const phi of [0,Math.PI/2,Math.PI,Math.PI*1.5])dynamicLine(hardware,'vessel-section',129,lineMat('#71828d',.25),u=>surfacePoint(phi,u*TAU,1,vesselState));
  // Two toroidal target annuli at the strike radii of the full-size open branches.
  const steady=dischargeAt(.8);
  const targetRadii=[-1,1].map(side=>Math.hypot(...[divertorPoint(1,side,0,steady)[0],divertorPoint(1,side,0,steady)[2]]));
  targetRadii.forEach((r,k)=>{
    const plate=ring(r,-1.9,.13,toon('#aab7bc'));plate.scale.z=.35;plate.name=`divertor-target-${k}`;
    dynamicLine(hardware,'target-edge',129,lineMat('#475963',.65),u=>[r*Math.cos(u*TAU),-1.91,r*Math.sin(u*TAU)]);
  });
  const limiter=part(new THREE.BoxGeometry(.15,.65,.4),M.steel);limiter.position.set(3.85,0,0);limiter.name='limiter';hardware.add(limiter);
  for(const phi of [0,Math.PI/2,Math.PI,Math.PI*1.5]) {
    const foot=part(new THREE.BoxGeometry(.38,.22,.48),M.alloy);foot.position.set(3.4*Math.cos(phi),-2.37,3.4*Math.sin(phi));hardware.add(foot);
  }
  const plasmaMat=basic(ORANGE,.18),plasma=surfaceMesh(groups.plasma,'plasma-envelope',.94,plasmaMat);
  const surfaces=[.32,.57,.80].map((rho,i)=>surfaceMesh(groups.surfaces,`flux-surface-${i}`,rho,basic(i===0?'#ed905d':'#9b8d78',.045)));
  const surfaceRings=[];
  for(const rho of [.32,.57,.80])for(const phi of [.25,Math.PI+.25])surfaceRings.push({rho,phi,line:dynamicLine(groups.surfaces,'flux-section',97,lineMat('#8a8174',.24))});
  const fields=[];
  for(const [rho,index] of [[.42,0],[.70,1],[.86,2]])for(let k=0;k<2;k++){
    const offset=k*Math.PI+.4*index;
    const line=dynamicLine(groups.field,'helical-field',577,lineMat(INK,.69));
    line.userData={rho,offset};fields.push({rho,offset,line});
  }
  const sepLines=[.75,.75+Math.PI].map(phi=>({phi,line:dynamicLine(groups.separatrix,'separatrix-contour',193,lineMat(CYAN,.95))}));
  const xMarkers=sepLines.map(({phi})=>{
    const point=new THREE.Mesh(new THREE.SphereGeometry(.065,12,8),new THREE.MeshBasicMaterial({color:CYAN,transparent:true}));point.name='x-point';groups.separatrix.add(point);return{phi,point};
  });
  const heatPaths=[];
  for(const phi of [.75,.75+Math.PI])for(const side of [-1,1]){
    const boundary=dynamicLine(groups.separatrix,'open-separatrix-leg',65,lineMat(CYAN,.85));
    const hot=dynamicLine(groups.heat,'divertor-heat-path',65,new THREE.LineDashedMaterial({color:'#e47b35',transparent:true,depthWrite:false,dashSize:.075,gapSize:.035}));
    const spot=new THREE.Mesh(new THREE.SphereGeometry(.10,12,8),basic('#e97332',.85));spot.name='strike-point';groups.heat.add(spot);
    heatPaths.push({phi,side,boundary,hot,spot});
  }
  const currents=[];
  for(let k=0;k<8;k++) {
    const arrow=new THREE.ArrowHelper(new THREE.Vector3(1,0,0),new THREE.Vector3(),.43,'#c64e2f',.14,.075);
    arrow.name='toroidal-current';arrow.line.material.transparent=arrow.cone.material.transparent=true;
    groups.current.add(arrow);currents.push(arrow);
  }
  const beamStart=new THREE.Vector3(4.45,.42,1.65),beamEnd=new THREE.Vector3(2.1,.22,1.48);
  const injector=part(new THREE.BoxGeometry(.65,.42,.52),M.alloy);injector.position.copy(beamStart);injector.name='nbi-injector';hardware.add(injector);
  const beam=new THREE.ArrowHelper(beamEnd.clone().sub(beamStart).normalize(),beamStart,beamEnd.distanceTo(beamStart),'#dc7d38',.22,.12);
  beam.name='auxiliary-heating';beam.line.material.transparent=beam.cone.material.transparent=true;groups.heating.add(beam);
  const hardwareModes=attachStructuralHardware(kit,root,hardware);
  let lastTheta=NaN;
  function pose(theta) {
    const state=dischargeAt(progressOf(theta)),fade=smooth(0,.15,state.ip),sepFade=smooth(.1,.96,state.diverted)*fade;
    for(const key of Object.keys(layers))groups[key].visible=layers[key];
    groups.surfaces.visible=layers.surfaces&&fade>0;groups.separatrix.visible=layers.separatrix&&sepFade>0;
    groups.heat.visible=layers.heat&&sepFade>0;groups.current.visible=layers.current&&fade>0;
    groups.plasma.visible=fade>0;groups.heating.visible=state.heating>0;
    if(theta===lastTheta)return;lastTheta=theta;
    plasmaMat.opacity=(.13+.08*state.heating)*fade;fillSurface(plasma,state);
    surfaces.forEach(mesh=>{fillSurface(mesh,state);mesh.material.opacity=.045*fade;});
    surfaceRings.forEach(({rho,phi,line})=>{fillLine(line,u=>surfacePoint(phi,u*TAU,rho,state));line.material.opacity=.22*fade;});
    fields.forEach(({rho,offset,line})=>fillLine(line,u=>fieldPoint(u*TAU*3,offset,rho,state)));
    sepLines.forEach(({phi,line})=>{fillLine(line,u=>surfacePoint(phi,u*TAU,1,state));line.material.opacity=.95*sepFade;});
    xMarkers.forEach(({phi,point})=>{point.position.set(...xPoint(phi,state));point.material.opacity=sepFade;point.scale.setScalar(sepFade);});
    heatPaths.forEach(({phi,side,boundary,hot,spot})=>{
      fillLine(boundary,u=>divertorPoint(u,side,phi,state));fillLine(hot,u=>divertorPoint(u,side,phi,state));
      boundary.material.opacity=.75*sepFade;hot.material.opacity=.95*sepFade*state.heating;
      spot.position.set(...divertorPoint(1,side,phi,state));spot.material.opacity=.8*sepFade*state.heating;
    });
    currents.forEach((arrow,k)=>{
      const phi=k*TAU/8+theta/360*TAU;
      arrow.position.set(MAJOR_RADIUS*Math.cos(phi),.08,MAJOR_RADIUS*Math.sin(phi));
      arrow.setDirection(new THREE.Vector3(-Math.sin(phi),0,Math.cos(phi)));
      arrow.line.material.opacity=arrow.cone.material.opacity=fade*.9;
    });
    csWindings.forEach(mesh=>mesh.material.color.set('#9ba9b0').lerp(new THREE.Color('#c3a682'),Math.abs(state.cs)*.32));
    beam.line.material.opacity=beam.cone.material.opacity=state.heating*.85;
  }
  const label=(n,name,english,tip,at,side)=>({n,name,english,tip,side,at:typeof at==='function'?at:v=>v.set(...at)});
  const anchor=(phi,angle,rho)=> (v,state)=>v.set(...surfacePoint(phi,angle,rho,dischargeAt(progressOf(state.theta))));
  return {
    root,pose,hardwareModes,setLayer(key,on){if(Object.hasOwn(layers,key)){layers[key]=on;groups[key].visible=on;}},
    callouts:[
      label(1,'环向场线圈','TF coils','沿大环均匀排列的线圈产生环向磁场 Bφ。原理模式透明剖示；结构模式使用 D 形教学 CAD，可打开观察剖口。',v=>v.set(...(hardwareModes.snapshot().mode==='structural'?[-4.3,1.4,0]:[-3.6,1.4,.4])),'L'),
      label(2,'中心螺管','Central solenoid','像变压器原边：CS 磁通变化感应驱动环向等离子体电流，静态电流不能持续感应。',[0,1.6,0],'L'),
      label(3,'极向场线圈','PF coils','控制等离子体位置与位形；本例建立下单零 SND。',v=>v.set(...(hardwareModes.snapshot().mode==='structural'?[3.15,2.34,0]:[3.2,2.2,0])),'L'),
      label(4,'真空室','Vacuum vessel','环形薄壁容器提供超高真空环境；放电前注入稀薄中性燃料。',v=>v.set(...(hardwareModes.snapshot().mode==='structural'?[-3.6,.3,1.65]:[-2.5,-.25,2.1])),'L'),
      label(5,'等离子体 · Iₚ','Plasma torus','橙色等离子体，红箭头表示沿大环方向的环向电流 Iₚ。',anchor(2,.4,.6),'L'),
      label(6,'螺旋磁力线','Helical field lines','环向场 + 极向场 = 螺旋约束。Iₚ 归零时连续退回纯环向圆；线段不强制首尾闭合。',anchor(.3,.8,.7),'R'),
      label(7,'嵌套磁面','Nested flux surfaces','此教学剖面中 q 随半径向外增大；这不是所有放电都满足的定律。内部磁面 q 有限，X 点处分离面 q 不按该公式外推。',anchor(.8,.8,.8),'R'),
      label(8,'分离面 / X 点','Separatrix / X-point','闭合磁面与开放场的边界。小青点标记极向场零点，环向场仍存在，总磁场不为零。',(v,state)=>v.set(...xPoint(.75,dischargeAt(progressOf(state.theta)))),'R'),
      label(9,'偏滤器靶板','Divertor targets','底部双靶板接收开放场上的热流与粒子，排出杂质；低电流时用限制器位形示意。',divertorPoint(1,1,.75,steady),'R'),
      label(10,'辅助加热','NBI / RF heating','箭头以 NBI 为代表。中性束与射频可提供辅助加热，适当方案也可驱动电流。',[4.45,.42,1.65],'R'),
    ],
    readouts:[
      {label:'放电脉冲进度',value:({phi})=>progressOf(phi).toFixed(2)},
      {label:'Iₚ / Iₚ,flat',value:({phi})=>`${Math.round(dischargeAt(progressOf(phi)).ip*100)}%`},
      {label:'约束状态',value:({phi})=>confinementLabel(dischargeAt(progressOf(phi)))},
      {label:'q（内部 ρ = 0.8）',value:({phi})=>{const q=safetyFactor(.8,dischargeAt(progressOf(phi)).ip);return Number.isFinite(q)?q.toFixed(2):'∞ · 无 Iₚ';}},
    ],
  };
}



