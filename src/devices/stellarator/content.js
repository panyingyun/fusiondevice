import { progressOf,iotaOf,thetaFromProgress,phaseAt } from './physics.js';
export const content={
  id:'stellarator',
  meta:{pageTitle:'Stellarator 仿星器 · 真空磁场原理图',fig:'FIG. 04',caption:'STELLARATOR / FIVE-FIELD-PERIOD GEOMETRY',
    title:'<em>Stellarator</em> 仿星器',lede:'先有线圈几何，才有磁面。无需净环向等离子体电流，真空中也能形成旋转变换。',
    titleBlock:{title:'仿星器 · W7-X 构型参考',dwg:'STL-004',scale:'教学参数曲面 / 非工程复现'},layout:'figure',
    alt:'五场周期仿星器：50 个三维非平面线圈、扭曲嵌套磁面、真空螺旋磁力线与同步截面'},
  cycle:720,start:144,progress:progressOf,thetaFromProgress,phaseAt,phaseSamples:[0,144,360],bounds:()=>[0,100.8,252],
  chartSegments:[[0,100.8,0],[100.8,252,1],[252,468,2],[468,619.2,1],[619.2,720,0]],
  phases:[
    {name:'低 ι · 缓慢极向绕转',nick:'5/6',list:'低变换',short:'LOW',key:'ι = 5/6',color:'#6d8594',
      text:'在 ι = 5/6 的外层示意磁面上，磁力线绕大环 6 圈、小截面 5 圈。即使隐藏等离子体，外部线圈产生的真空磁面与磁力线仍然存在。'},
    {name:'标准配置 · 三维约束',nick:'5/5',list:'标准配置',short:'STANDARD',key:'ι = 5/5',color:'#b16d45',
      text:'ι = 1 时，每绕大环一圈，小截面也绕一圈。五场周期几何使截面沿环向在豆形与三角形之间演变；不是靠等离子体电流建立磁面。'},
    {name:'高 ι · 更快极向绕转',nick:'5/4',list:'高变换',short:'HIGH',key:'ι = 5/4',color:'#23838b',
      text:'在 ι = 5/4 的外层示意磁面上，绕大环 4 圈、小截面 5 圈。以 W7-X 高 ι 位形研究为参考，强化三维扭曲以讲解输运与稳定性问题。'},
  ],
  instances:{count:1,label:'Stellarator',short:'STL',offset:[0]},
  driver:{input:.5,inputLabel:'位形扫描速率',inputHint:'几何变形是教学对比；实际线圈固定，位形由各组线圈电流调节。',target:x=>8+16*x,start:16,degPerSec:x=>x,inputFormat:x=>`${Math.round(8+16*x)}°/s`,inertia:2},
  speeds:[2,1,.5],speed:1,
  gauge:{max:1.5,minor:.05,major:.25,tick:v=>Number(v.toFixed(2)),label:'ROTATIONAL TRANSFORM',unit:'ι edge',value:s=>iotaOf(s.theta),readout:v=>v.toFixed(3)},
  plot:{label:'外层磁力线 · 极向圈数 / 环向 1 圈',x:phi=>progressOf(phi),y:phi=>iotaOf(phi),yUnit:'ι',xTicks:['5/6','位形扫描','5/4'],yMin:1.5},
  chart:{label:'旋转变换往复扫描',note:'ι = 5/6 → 5/4 → 5/6；不是放电脉冲，不以等离子体电流驱动。',markers:[{at:144,kind:'tick'},{at:360,kind:'tick'}]},
  layers:[{key:'coils',label:'非平面线圈',on:true},{key:'surfaces',label:'嵌套磁面',on:true},{key:'field',label:'螺旋磁力线',on:true},{key:'section',label:'截面演化小窗',on:true},{key:'plasma',label:'等离子体示意',on:true}],
  view:{target:[0,0,0],dir:[6,6.8,9],radius:5.7,radiusFigure:3.65,radiusCompact:5.9,minDist:7,maxDist:80,box:[[-5,-1.9,-5],[5,1.9,5]]},
  compactCallouts:[1,2,3,4,5,6],
};


