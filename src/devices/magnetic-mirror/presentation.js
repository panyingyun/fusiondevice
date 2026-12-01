import { mod } from '../../core/math.js';
import { ratioOf,lossAngleDegrees } from './physics.js';
export const figure={
  category:'OPEN MAGNETIC CONFINEMENT',revision:'MIR–003',
  subtitle:'两端强场让粒子折返，开放场留下不可忽略的端损失。',drawingLabel:'轴对称 · GDT 式 · 非比例',
  modelCaption:'中心弱场 / 两端强场 / 端室膨胀',modelSymbol:'B₀ < Bₘ',
  legend:[{kind:'line',label:'开放磁力线'},{kind:'blue',label:'反射粒子'},{kind:'red',label:'逃逸粒子'},{kind:'plasma',label:'两分量等离子体'}],
  progressLabel:'镜比 R',progressControl:{min:2,max:50,step:.1},progressFormat:p=>(2+48*p).toFixed(1),sampleFormat:p=>`R = ${Math.round(2+48*p)}`,
  direction:theta=>mod(theta,720)>360?'降镜比 50 → 2':'升镜比 2 → 50',
  readouts:[{id:'mirrorRatioValue',label:'镜比 Bₘ / B₀',value:({theta})=>ratioOf(theta).toFixed(1)},
    {id:'lossAngleValue',label:'中心损失锥 θc',hint:'θc = asin(1/√R)，中心 B₀ 处的半角',value:({theta})=>`${lossAngleDegrees(ratioOf(theta)).toFixed(1)}°`}],
  note:'固定 R 的无碰撞试探轨迹族；扫描非真实升场。亮度非密度定量，未求解 MHD、碰撞或 Q。',
  relation:'μ ≈ W⊥ / B · W⊥ + W∥ = 常量',
};
