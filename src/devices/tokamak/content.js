import { HUES } from '../../rendering/palette.js';
import { progressOf, thetaFromProgress, phaseAt, dischargeAt } from './physics.js';

export const content = {
  id: 'tokamak',
  meta: {
    pageTitle: 'Tokamak 托卡马克 · 交互式原理图', fig: 'FIG. 02',
    caption: 'TOKAMAK / SINGLE-NULL MAGNETIC CONFINEMENT',
    title: '<em>Tokamak</em> 托卡马克',
    lede: '把环向场与极向场叠加，让磁力线沿环面螺旋缠绕。',
    titleBlock: { title: '托卡马克 · 单零位形', dwg: 'TKM-002', scale: '教学示意 / 非比例' },
    alt: '托卡马克三维透视图：环向场线圈、中心螺管、螺旋磁力线、嵌套磁面和底部单零偏滤器', layout: 'figure',
  },
  cycle: 720, start: 288, progress: progressOf, thetaFromProgress, phaseAt,
  phaseSamples: [0,72,180,288,360], bounds: () => [0,72,180,288,295.2],
  chartSegments: [[0,72,0],[72,180,1],[180,288,2],[288,295.2,3],[295.2,424.8,4],[424.8,432,3],[432,540,2],[540,648,1],[648,720,0]],
  phases: [
    {name:'击穿前 · 冷真空',nick:'预备',list:'击穿前',short:'TF ONLY',key:'纯环向场',color:HUES.blue,
      text:'真空室中注入稀薄中性燃料气体，尚无等离子体电流。此处只画 TF 产生的环向闭合圆，不显示螺旋、磁面或 X 点。'},
    {name:'电流爬升',nick:'Ramp-up',list:'电流爬升',short:'RAMP UP',key:'感应建流',color:HUES.ochre,
      text:'中心螺管的磁通变化感应驱动环向电流 Iₚ。等离子体扩大，自生极向场增强，磁力线逐渐扭转；先以限制器位形示意。'},
    {name:'L–H 转换 · 偏滤器位形',nick:'Transition',list:'L–H 转换',short:'L–H / SND',key:'单零位形',color:'#008b98',
      text:'PF 控制建立下单零位形，青色分离面在底部收束成 X 点。辅助加热推动 L–H 转换；两者在本脉冲中同期展示，但不是同一物理过程。'},
    {name:'平顶 · H 模维持',nick:'Flat-top',list:'平顶维持',short:'FLAT TOP',key:'H 模平顶',color:HUES.red,
      text:'Iₚ 进入平顶，螺旋场与嵌套磁面稳定。辅助加热维持 H 模，开放场连接偏滤器靶板。这里的“燃烧”是教学工况，并非净聚变增益或点火预测。'},
    {name:'电流下降 · 放电结束',nick:'Ramp-down',list:'电流下降',short:'RAMP DOWN',key:'退流复位',color:HUES.grey,
      text:'在进度 0.82–1.00 间逐渐退流，等离子体收缩，X 点与热流淡出。到 1.00 电流归零，仅留下 TF 环向场；1→0 是教学反向回放。'},
  ],
  instances: {count:1,label:'Tokamak',short:'TKM',offset:[0]},
  driver: {input:.5,inputLabel:'演示速率',inputHint:'归一化教学脉冲，不对应真实放电时间。',
    target:x=>12+x*24,start:24,inputFormat:x=>`${Math.round(12+x*24)}°/s`,inertia:2,degPerSec:x=>x},
  speeds:[2,1,.5],speed:1,
  gauge:{max:100,minor:5,major:20,label:'PLASMA CURRENT',unit:'% Iₚ,flat',value:s=>dischargeAt(progressOf(s.theta)).ip*100,readout:v=>Math.round(v)},
  plot:{label:'等离子体电流 / 平顶值',x:phi=>progressOf(phi),y:phi=>dischargeAt(progressOf(phi)).ip,yUnit:'Iₚ / Iₚ,flat',xTicks:['0','脉冲进度','1'],yMin:1.1},
  chart:{label:'放电脉冲与教学回放',note:'正程 0→1：一次脉冲；回程 1→0：反向教学回放。',markers:[{at:72,kind:'tick'},{at:180,kind:'tick'},{at:288,kind:'tick'},{at:360,kind:'tick'}]},
  layers:[
    {key:'field',label:'螺旋磁力线',on:true},{key:'surfaces',label:'嵌套磁面',on:true},
    {key:'separatrix',label:'分离面与 X 点',on:true},{key:'heat',label:'偏滤器热流',on:true},
    {key:'current',label:'等离子体电流',on:true},
  ],
  view:{target:[0,-.05,0],dir:[6,4.4,8.5],radius:6.6,radiusFigure:4.25,radiusCompact:5.8,
    minDist:8,maxDist:100,box:[[-4.65,-2.45,-4.65],[4.65,2.45,4.65]]},
  compactCallouts:[1,2,3,4,5,6,7,8,9,10],
};
