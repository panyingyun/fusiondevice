import { mod } from '../../core/math.js';
import { progressOf, parameters, betaOf } from './physics.js';

// Device-owned figure copy and readouts. The layout knows no FRC physics.
export const figure = {
  category: 'MAGNETIC CONFINEMENT', revision: 'FRC–001',
  subtitle: '用等离子体自身的电流，反转内部磁场。',
  drawingLabel: '纵向剖视 · 非比例示意',
  modelCaption: '外加轴向磁场', modelSymbol: 'B₀ →',
  legend: [
    { kind: 'line', label: '闭合磁场' }, { kind: 'dashed', label: '开放磁场' },
    { kind: 'cyan', label: '分离面' }, { kind: 'plasma', label: '等离子体' },
  ],
  progressLabel: '形成进度',
  direction: theta => mod(theta + 1e-7, 720) > 360 ? '回程复位 1 → 0' : '形成过程 0 → 1',
  readouts: [
    { id: 'fieldValue', label: '轴心 B / B₀', value: ({ theta }) => parameters(progressOf(theta)).c.toFixed(2) },
    { id: 'betaValue', label: '体积平均 β', hint: 'β = 等离子体压力 / 磁压；数值为教学设定', value: ({ theta }) => `≈ ${Math.round(betaOf(progressOf(theta)) * 100)}%` },
  ],
  note: '原理示意，非 MHD 数值模拟。β ≈ 90% 为教学设定；回程为复位动画。',
  relation: '环向电流 Jφ → 极向磁场 Bp',
};
