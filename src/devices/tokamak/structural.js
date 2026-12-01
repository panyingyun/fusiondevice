import {attachHardwareAsset} from '../../rendering/hardware-asset.js';

export const presentationModes={
  default:'principle',
  options:[{key:'principle',label:'原理模式'},{key:'structural',label:'结构模式'}],
  notes:{
    principle:'透明示意 · 观察磁场与放电脉冲',
    structural:'FreeCAD 教学模型 · 非真实装置 CAD',
  },
  cutawayLabel:'打开 80° 观察剖口',
};
export function attachStructuralHardware(kit,root,principle,{load}={}) {
  return attachHardwareAsset(kit,root,principle,{
    url:new URL('../../../assets/models/tokamak/structural.glb',import.meta.url),load,
    palette:{tf:'#b4bec2',cs:'#bdc5c9',pf:'#aab7bd',vessel:'#e5e9e9',divertor:'#81919a',ports:'#c6cfd1',supports:'#d5dbde'},
  });
}
