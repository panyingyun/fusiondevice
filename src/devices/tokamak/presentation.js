import { mod } from '../../core/math.js';
import { progressOf, dischargeAt, confinementLabel } from './physics.js';

export const figure = {
  category:'MAGNETIC CONFINEMENT',revision:'TKM–002',
  subtitle:'环向场 + 极向场，让磁力线在环面上螺旋缠绕。',
  drawingLabel:'透视剖示 · 下单零位形', modelCaption:'两种磁场，一道螺旋约束',modelSymbol:'Bφ + Bθ',
  legend:[{kind:'line',label:'螺旋磁力线'},{kind:'cyan',label:'分离面 / X 点'},{kind:'plasma',label:'等离子体'},{kind:'dashed',label:'偏滤器热流'}],
  progressLabel:'放电脉冲进度',
  direction:theta=>mod(theta,720)>360?'反向教学回放 1 → 0':'放电脉冲 0 → 1',
  readouts:[
    {id:'ipValue',label:'Iₚ / Iₚ,flat',hint:'归一化电流，非某台装置的实测参数',value:({theta})=>`${Math.round(dischargeAt(progressOf(theta)).ip*100)}%`},
    {id:'modeValue',label:'约束状态',value:({theta})=>confinementLabel(dischargeAt(progressOf(theta)))},
  ],
  note:'几何教学模型，非 MHD / 点火模拟。L–H 与 X 点分别受加热和位形控制；q 剖面为示意。',
  relation:'TF → Bφ · Iₚ → Bθ · PF → 位形',
};
