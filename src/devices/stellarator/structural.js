/** Continuous visual deformation of reference CAD, never a physical coil motion. */
import {attachHardwareAsset} from '../../rendering/hardware-asset.js';
import {TAU,coilPoint} from './physics.js';
export const presentationModes={default:'principle',
  options:[{key:'principle',label:'原理模式'},{key:'structural',label:'结构模式'}],
  notes:{principle:'真空磁场示意 · Iₚ = 0',structural:'教学 CAD · ι 形变为示意，真实线圈不运动'},
  cutawayLabel:'移开杜瓦观察罩',
};

// Bind each CAD vertex to its nearest segment on the reference centreline.
// Interpolate displacements along the segment, retaining buffers and offsets.
export function bindCoilDeformation(asset){
  const entries=[],N=96;
  for(const node of asset.children){
    if(node.userData.category!=='modular')continue;
    const index=node.userData.coilIndex;
    const reference=Array.from({length:N},(_,j)=>coilPoint(index,j/N*TAU,1));
    const attributes=[],seen=new Set();
    node.traverse(object=>{
      const geometry=object.geometry;if(!geometry?.attributes.position||seen.has(geometry))return;
      seen.add(geometry);object.frustumCulled=false;
      const position=geometry.attributes.position,base=position.array.slice(),segment=new Uint8Array(position.count),weight=new Float32Array(position.count);
      for(let i=0;i<position.count;i++){
        let closest=Infinity;
        for(let j=0;j<N;j++){
          const a=reference[j],b=reference[(j+1)%N],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
          const px=base[i*3]-a[0],py=base[i*3+1]-a[1],pz=base[i*3+2]-a[2];
          const t=Math.max(0,Math.min(1,(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz)));
          const d=(px-t*dx)**2+(py-t*dy)**2+(pz-t*dz)**2;
          if(d<closest){closest=d;segment[i]=j;weight[i]=t;}
        }
      }
      attributes.push({geometry,position,base,segment,weight});
    });
    entries.push({index,reference,attributes,delta:new Float32Array(N*3)});
  }
  let previous=NaN;
  return iota=>{
    if(Math.abs(iota-previous)<1e-10)return;previous=iota;
    for(const {index,reference,attributes,delta} of entries){
      for(let j=0;j<N;j++){
        const next=coilPoint(index,j/N*TAU,iota);
        for(let c=0;c<3;c++)delta[j*3+c]=next[c]-reference[j][c];
      }
      for(const {geometry,position,base,segment,weight} of attributes){
        for(let i=0;i<position.count;i++){
          const j=segment[i],next=(j+1)%N,t=weight[i];
          for(let c=0;c<3;c++)position.array[i*3+c]=base[i*3+c]+(1-t)*delta[j*3+c]+t*delta[next*3+c];
        }
        position.needsUpdate=true;
        if(geometry.attributes.normal)geometry.computeVertexNormals();
      }
    }
  };
}
export function attachStructuralHardware(kit,root,principle,{load}={}){
  let deform=null,iota=1;
  const modes=attachHardwareAsset(kit,root,principle,{
    url:new URL('../../../assets/models/stellarator/structural.glb',import.meta.url),load,
    palette:{modular:'#8d9da7',auxiliary:'#bdc8cd',cryostat:'#e1e6e9',supports:'#c9d3d8'},
    prepare(asset){
      const inks=new Map();
      for(const node of asset.children){
        const category=node.userData.category;
        if(!['modular','auxiliary'].includes(category))continue;
        node.traverse(object=>{
          if(!object.isLineSegments)return;
          if(!inks.has(category)){
            const ink=object.material.clone();ink.transparent=true;ink.opacity=category==='modular'?.27:.16;ink.depthWrite=false;inks.set(category,ink);
          }
          object.material=inks.get(category);
        });
      }
      deform=bindCoilDeformation(asset);deform(iota);
    },
  });
  modes.subscribe(snapshot=>{if(snapshot.mode==='structural')deform?.(iota);});
  return Object.assign(modes,{pose(next){iota=next;if(modes.snapshot().mode==='structural')deform?.(iota);}});
}

