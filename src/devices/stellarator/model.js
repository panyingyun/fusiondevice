import {attachStructuralHardware} from './structural.js';
import {TAU,iotaOf,sectionPhi,surfacePoint,axisPoint,coilPoint,planarPoint,fieldPoint,windingLabel} from './physics.js';
import {mod,smooth} from '../../core/math.js';

export function buildModel(kit) {
  const {THREE,toon,part,M}=kit,root=new THREE.Group();root.name='stellarator';
  const groups={};for(const key of ['coils','auxiliary','cryostat','plasma','surfaces','field','section']){groups[key]=new THREE.Group();groups[key].name=key;root.add(groups[key]);}
  const hardware=new THREE.Group();hardware.name='hardware';root.add(hardware);
  for(const key of ['coils','auxiliary','cryostat'])hardware.add(groups[key]);
  const translucent=(color,opacity)=>new THREE.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const ink=(color,opacity)=>new THREE.LineBasicMaterial({color,opacity,transparent:true,depthWrite:false});
  function curve(parent,name,count,material){
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
    const line=new THREE.Line(geometry,material);line.name=name;line.frustumCulled=false;parent.add(line);return line;
  }
  function fillCurve(line,fn){const p=line.geometry.attributes.position;for(let j=0;j<p.count;j++)p.setXYZ(j,...fn(j/(p.count-1)));p.needsUpdate=true;}
  // Reusable tube buffers, including normals. No TubeGeometry allocation per frame.
  function tube(parent,name,segments,width,material){
    const sides=6,geometry=new THREE.BufferGeometry(),size=(segments+1)*(sides+1);
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(size*3),3));
    geometry.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(size*3),3));
    const indices=[];for(let j=0;j<segments;j++)for(let k=0;k<sides;k++){const a=j*(sides+1)+k,b=a+sides+1;indices.push(a,b,a+1,b,b+1,a+1);}geometry.setIndex(indices);
    const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.frustumCulled=false;parent.add(mesh);
    const outline=curve(parent,name+'-ink',segments+1,ink('#38444d',.47));
    const tangent=new THREE.Vector3(),normal=new THREE.Vector3(),binormal=new THREE.Vector3(),ref=new THREE.Vector3();
    return {mesh,outline,update(fn){
      const points=Array.from({length:segments},(_,j)=>fn(j/segments)),pos=geometry.attributes.position,norm=geometry.attributes.normal;
      for(let j=0;j<=segments;j++){
        const p=points[j%segments],before=points[(j+segments-1)%segments],after=points[(j+1)%segments];
        tangent.set(after[0]-before[0],after[1]-before[1],after[2]-before[2]).normalize();
        ref.set(Math.abs(tangent.y)>.9?1:0,Math.abs(tangent.y)>.9?0:1,0);normal.crossVectors(tangent,ref).normalize();binormal.crossVectors(tangent,normal);
        for(let k=0;k<=sides;k++){const a=k/sides*TAU,c=Math.cos(a),s=Math.sin(a),nx=normal.x*c+binormal.x*s,ny=normal.y*c+binormal.y*s,nz=normal.z*c+binormal.z*s,index=j*(sides+1)+k;
          pos.setXYZ(index,p[0]+width*nx,p[1]+width*ny,p[2]+width*nz);norm.setXYZ(index,nx,ny,nz);}
      }
      pos.needsUpdate=true;norm.needsUpdate=true;fillCurve(outline,u=>fn(u));
    }};
  }
  const coils=[];
  for(let k=0;k<50;k++){
    // Front-sector translucency is a fixed cutaway, not missing coils.
    const phi=k/50*TAU,front=Math.sin(phi)>.28;
    const coil=tube(groups.coils,'nonplanar-coil',80,.045,toon('#87949f',{transparent:true,opacity:front?.19:.44,depthWrite:false,side:THREE.DoubleSide}));
    coil.outline.material.opacity=front?.19:.44;coil.mesh.userData.index=k;coils.push(coil);
  }
  for(let k=0;k<20;k++){
    const coil=tube(groups.auxiliary,'planar-coil',80,.022,toon('#b7c0c7',{transparent:true,opacity:.20,depthWrite:false}));
    coil.outline.material.opacity=.12;coil.update(u=>planarPoint(k,u*TAU));
  }
  function surface(parent,name,nphi,nu,material,fn){
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array((nphi+1)*(nu+1)*3),3));
    const indices=[];for(let j=0;j<nphi;j++)for(let k=0;k<nu;k++){const a=j*(nu+1)+k,b=a+nu+1;indices.push(a,b,a+1,b,b+1,a+1);}geometry.setIndex(indices);
    const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.frustumCulled=false;parent.add(mesh);
    const update=fn=>{const attr=geometry.attributes.position;for(let j=0;j<=nphi;j++)for(let k=0;k<=nu;k++)attr.setXYZ(j*(nu+1)+k,...fn(j/nphi*TAU,k/nu*TAU));attr.needsUpdate=true;};
    if(fn)update(fn);return {mesh,update};
  }
  surface(groups.cryostat,'cryostat-shell',80,24,translucent('#b4bec6',.022),(phi,u)=>[(3+1.93*Math.cos(u))*Math.cos(phi),1.82*Math.sin(u),(3+1.93*Math.cos(u))*Math.sin(phi)]);
  for(const u of [Math.PI/2,Math.PI*1.5]){const edge=curve(groups.cryostat,'cryostat-edge',161,ink('#81909a',.22));fillCurve(edge,t=>[(3+1.93*Math.cos(u))*Math.cos(t*TAU),1.82*Math.sin(u),(3+1.93*Math.cos(u))*Math.sin(t*TAU)]);}
  // Warm plasma and pale nested surfaces all share the SAME non-axisymmetric map.
  const plasma=surface(groups.plasma,'twisted-plasma',100,40,translucent('#e57844',.23));
  const surfaces=[.52,.76,1].map(rho=>({rho,...surface(groups.surfaces,'flux-surface',100,40,translucent('#86a8a9',.045))}));
  const meridians=[];for(let k=0;k<5;k++){const line=curve(groups.surfaces,'period-section',97,ink('#526f75',.20));meridians.push({line,phi:k*TAU/5});}
  const fields=[];
  for(const [rho,offset,turns] of [[1,0,6],[1,Math.PI,6],[.76,.7,4]]){
    const line=curve(groups.field,'vacuum-field-line',turns*220+1,ink('#27343c',rho===1?.72:.38));line.userData={rho,offset,turns};fields.push(line);
  }
  const tracers=fields.map((line,k)=>{const point=new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),translucent('#267d86',1));point.name='field-direction-marker';groups.field.add(point);return {point,line,k};});
  const sectionCurves=[.52,.76,1].map(rho=>({rho,line:curve(groups.section,'active-section',97,ink('#008b98',rho===1?.95:.40))}));
  const cutAxis=curve(groups.section,'section-axis',2,ink('#008b98',.35));
  // Three light support feet retain the drawing's engineering scale cues.
  for(let k=0;k<3;k++){const phi=k*TAU/3,foot=part(new THREE.BoxGeometry(.50,.18,.55),M.alloy);foot.position.set(3*Math.cos(phi),-1.96,3*Math.sin(phi));hardware.add(foot);}
  const hardwareModes=attachStructuralHardware(kit,root,hardware);
  let lastIota=NaN,currentIota=1,currentPhi=0;
  function pose(theta){
    const iota=iotaOf(theta),phi=sectionPhi(theta);currentIota=iota;currentPhi=phi;hardwareModes.pose(iota);
    if(!Number.isFinite(lastIota)||Math.abs(iota-lastIota)>1e-10){
      lastIota=iota;coils.forEach((coil,k)=>coil.update(u=>coilPoint(k,u*TAU,iota)));
      plasma.update((phi,u)=>surfacePoint(.67,u,phi,iota));
      for(const s of surfaces)s.update((phi,u)=>surfacePoint(s.rho,u,phi,iota));
      for(const {line,phi} of meridians)fillCurve(line,u=>surfacePoint(1,u*TAU,phi,iota));
      for(const line of fields){const {rho,offset,turns}=line.userData;fillCurve(line,u=>fieldPoint(u*turns*TAU,rho,offset,iota));}
    }
    for(const {rho,line} of sectionCurves)fillCurve(line,u=>surfacePoint(rho,u*TAU,phi,iota));
    fillCurve(cutAxis,u=>{const p=axisPoint(phi,iota);return [p[0],p[1]+(u-.5)*2.8,p[2]];});
    for(const {point,line,k} of tracers){const {rho,offset,turns}=line.userData,t=mod(theta/720+k/3,1);point.position.set(...fieldPoint(t*turns*TAU,rho,offset,iota));point.material.opacity=smooth(0,.04,t)*(1-smooth(.96,1,t));}
  }
  const label=(n,name,english,tip,point,side)=>({n,name,english,tip,side,at:v=>v.set(...point())});
  return {root,pose,hardwareModes,setLayer(key,on){if(groups[key])groups[key].visible=on;if(key==='coils')hardwareModes.setCategory('modular',on);},
    callouts:[
      label(1,'非平面模块线圈','50 non-planar coils','旋转变换来自外部三维线圈几何。50 个闭合非平面回路；前侧淡显以露出内部。演示中的弯折变化不是实际线圈运动。',()=>coilPoint(31,1.1,currentIota),'L'),
      label(2,'平面辅助线圈','20 planar coils','倾斜平面线圈用于微调旋转变换和位形；真实装置通过各组线圈电流调节，不是改变线圈形状。',()=>planarPoint(2,1),'R'),
      label(3,'真空杜瓦','Cryostat','外层低温绝热真空壳包围超导磁体；等离子体的超高真空由独立的内层真空容器维持，图中简化未单独画出。',()=>[-3,-1.82,0],'L'),
      label(4,'三维扭曲等离子体','Twisted plasma core','橙色体积只显示可约束区域。中心线五周期摆动，截面随环向演化；关闭“等离子体示意”，磁面和磁力线仍存在。',()=>surfacePoint(.67,1.2,Math.PI*.9,currentIota),'L'),
      label(5,'嵌套磁面','Nested flux surfaces','三层同一几何族的磁面。非有理旋转变换的场线可遍历磁面；精确有理值的单根场线闭合，不会独自覆盖整个磁面。',()=>surfacePoint(1,.2,.6,currentIota),'R'),
      label(6,'真空螺旋磁力线','Vacuum field lines','沿磁面的细黑线满足 dθ/dφ = ι(ρ)。磁面与磁力线不依赖等离子体电流；本页不是从线圈做 Biot–Savart 计算。',()=>fieldPoint(1.3,1,0,currentIota),'R'),
    ],
    readouts:[{label:'外层旋转变换 ι',value:({phi})=>iotaOf(phi).toFixed(3)},
      {label:'磁力线绕行',value:({phi})=>windingLabel(iotaOf(phi))},
      {label:'所需净环向电流',value:()=> 'Iₚ = 0'},
      {label:'结构周期',value:()=> '5 场周期 · 50 + 20 线圈'}],
  };
}
