import {attachHardwareAsset} from '../../rendering/hardware-asset.js';
export const presentationModes={default:'principle',
  options:[{key:'principle',label:'原理模式'},{key:'structural',label:'结构模式'}],
  notes:{principle:'透明示意 · 观察磁场反向与闭合结构',structural:'FreeCAD 教学模型 · 非真实装置 CAD'},
  cutawayLabel:'打开纵向半剖',
};
export function attachStructuralHardware(kit,root,principle,{load}={}){
  return attachHardwareAsset(kit,root,principle,{
    url:new URL('../../../assets/models/frc/structural.glb',import.meta.url),load,
    palette:{vessel:'#e4e9ea',solenoid:'#b2bdc3',formation:'#abb8bf',divertor:'#d9e0e2',injector:'#b9c7cd',supports:'#d2dadd'},
  });
}
