import {attachHardwareAsset} from '../../rendering/hardware-asset.js';
export const presentationModes={default:'principle',
  options:[{key:'principle',label:'原理模式'},{key:'structural',label:'结构模式'}],
  notes:{principle:'透明示意 · 开放场线、反弹粒子与损失锥',structural:'轴对称教学 CAD · 非真实 GDT 工程模型'},
  cutawayLabel:'打开纵向半剖',
};
export function attachStructuralHardware(kit,root,principle,{load}={}){
  return attachHardwareAsset(kit,root,principle,{
    url:new URL('../../../assets/models/magnetic-mirror/structural.glb',import.meta.url),load,
    palette:{vessel:'#e5e9eb',solenoid:'#b8c3c9',mirror:'#96a7b2',expander:'#d8e1e4',injector:'#b0bec7',supports:'#cdd7da'},
  });
}
