import { mod } from '../../core/math.js';
import { iotaOf,IOTA_MIN,IOTA_MAX } from './physics.js';
export const figure={
  category:'GEOMETRY-DRIVEN CONFINEMENT',revision:'STL–004',
  subtitle:'把旋转变换写进线圈几何。真空磁场先于等离子体存在。',drawingLabel:'五场周期 · W7-X 构型参考 · 非工程复现',
  modelCaption:'外部三维线圈 → 真空磁面',modelSymbol:'Iₚ = 0',
  legend:[{kind:'line',label:'真空磁力线'},{kind:'plasma',label:'等离子体示意'},{kind:'surface',label:'嵌套磁面'},{kind:'section',label:'当前截面'}],
  progressLabel:'旋转变换 ι',progressControl:{min:IOTA_MIN,max:IOTA_MAX,step:(IOTA_MAX-IOTA_MIN)/5000},progressFormat:p=>(IOTA_MIN+p*(IOTA_MAX-IOTA_MIN)).toFixed(3),
  sampleFormat:p=>p<.01?'ι = 5/6':p>.99?'ι = 5/4':'ι = 5/5',
  direction:theta=>mod(theta,720)>360?'高 → 低 · 位形扫描':'低 → 高 · 位形扫描',
  readouts:[{id:'iotaValue',label:'外层旋转变换 ι',value:({theta})=>iotaOf(theta).toFixed(3)},
    {id:'stellaratorCurrent',label:'所需等离子体电流',hint:'模型取 Iₚ = 0；实际仿星器可有自举电流，不代表不存在其他不稳定性。',value:()=> 'Iₚ = 0'}],
  note:'教学几何族，非线圈场求解。真实线圈固定；调节线圈电流可改变位形。Iₚ = 0 不等于没有其他不稳定性。',
  relation:'ι = 极向绕行圈数 / 环向绕行圈数',
};

