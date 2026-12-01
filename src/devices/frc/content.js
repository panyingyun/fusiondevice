import { HUES } from '../../rendering/palette.js';
import { progressOf, parameters, phaseAt } from './physics.js';
const CYAN = '#008b98';

export const content = {
  id: 'frc',
  meta: {
    pageTitle: 'FRC 场反位形 · 交互式原理图', fig: 'FIG. 01',
    caption: 'FIELD-REVERSED CONFIGURATION / AXISYMMETRIC CUTAWAY',
    title: '<em>FRC</em> 场反位形',
    lede: '用等离子体自身的电流，让内部磁场反向。拖动形成进度，观察开放场如何围出一个闭合磁结构。',
    titleBlock: { title: 'FRC 场反位形', dwg: 'FRC-001', scale: '原理示意 / 非比例' },
    alt: '可环绕观察的 FRC 场反位形装置，显示闭合极向磁场、环向等离子体电流与青色分离面',
    layout: 'figure',
  },
  cycle: 720, start: 360 * .72,
  chartSegments: [[0,108,0],[108,216,1],[216,324,2],[324,396,3],[396,504,2],[504,612,1],[612,720,0]],
  progress: progressOf, thetaFromProgress: p => p * 360, phaseAt, phaseSamples: [0, 108, 216, 360],
  phases: [
    { name: '外部轴向场', nick: '种子场', list: '轴向场', short: 'AXIAL', key: '开放轴向场', color: HUES.blue,
      text: '螺线管先建立轴向磁场。磁力线平直穿过中心区域，此时还没有闭合磁结构。' },
    { name: '等离子体电流建立', nick: '形成', list: '电流建立', short: 'CURRENT', key: '闭合磁面萌生', color: HUES.ochre,
      text: 'θ 箍缩感应出环向等离子体电流，其极向磁场抵消内部轴向场。磁场零点附近开始出现微小的闭合磁面。' },
    { name: '内部磁场反向', nick: '反向', list: '磁场反向', short: 'REVERSED', key: '分离面形成', color: HUES.red,
      text: '内部轴向磁场已反向。青色分离面包裹闭合磁面，外侧虚线仍然开放，沿两端连接偏滤器。' },
    { name: '高 β 稳态 FRC', nick: '维持', list: '稳态 FRC', short: 'STEADY', key: '高 β 约束', color: CYAN,
      text: '闭合磁结构充分扩张，中性束可用于加热与维持电流。教学示意取体积平均 β ≈ 90%，并不表示装置已实现净聚变增益。' },
  ],
  bounds: () => [0, 108, 216, 324],
  instances: { count: 1, label: 'FRC', short: 'FRC', offset: [0] },
  driver: { inputLabel: '演示速率', inputHint: '动画时间经过缩放，不对应真实放电时标。', input: .5,
    target: x => 20 + x * 32, start: 36, inputFormat: x => `${Math.round(20 + x * 32)}°/s`, inertia: 2, degPerSec: x => x },
  speeds: [2, 1, .5], speed: 1,
  gauge: { max: 100, minor: 5, major: 20, label: 'FORMATION %', unit: '%', value: s => progressOf(s.theta) * 100, readout: v => Math.round(v) },
  plot: { label: '反向强度 / 外加场（归一化）', x: phi => progressOf(phi), y: phi => 1.25 - parameters(progressOf(phi)).c,
    yUnit: '反向强度', xTicks: ['0', '形成进度', '1'], yMin: 2.7 },
  chart: { label: '形成与复位循环', note: '0 → 1 形成，1 → 0 为教学复位，不模拟实际衰减。', markers: [{ at: 108, kind: 'tick' }, { at: 216, kind: 'tick' }, { at: 360, kind: 'tick' }] },
  layers: [{ key: 'field', label: '显示磁场线', on: true }, { key: 'separatrix', label: '显示分离面', on: true }, { key: 'current', label: '显示等离子体电流', on: true }],
  view: { target: [0, 0, 0], dir: [3.1, 2.7, 9], radius: 9.4, radiusFigure: 2.7, radiusCompact: 7.8,
    minDist: 7, maxDist: 110, box: [[-4.9, -1.65, -1.65], [4.9, 1.65, 1.65]] },
  compactCallouts: [1, 2, 3, 4, 5, 6, 7, 8],

};
