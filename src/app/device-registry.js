import { validateDevice } from '../core/device-contract.js';

// Only these explicit loaders are routable; URL input never becomes an import path.
export const deviceRegistry = Object.freeze({
  frc: { title: 'FRC 场反位形', status: 'ready', load: () => import('../devices/frc/index.js') },
  tokamak: { title: '托卡马克', status: 'ready', load: () => import('../devices/tokamak/index.js') },
  'magnetic-mirror': { title: '磁镜', status: 'ready', load: () => import('../devices/magnetic-mirror/index.js') },
  stellarator: { title: '仿星器', status: 'ready', load: () => import('../devices/stellarator/index.js') },
});
const examples = {
  'examples/starter': () => import('../../examples/inkworks/starter.js'),
  'examples/engine': () => import('../../examples/inkworks/engine.js'),
  'examples/pump': () => import('../../examples/inkworks/pump.js'),
};
export function resolveDeviceId(search = '', fallback = 'frc') {
  const params = new URLSearchParams(search);
  return params.get('device') || params.get('m') || fallback;
}
export class DeviceRouteError extends Error {
  constructor(code, message) { super(message); this.name = 'DeviceRouteError'; this.code = code; }
}
export async function loadDevice(id) {
  const entry = Object.hasOwn(deviceRegistry, id) ? deviceRegistry[id] : null;
  if (entry?.status === 'planned') throw new DeviceRouteError('planned', `${entry.title}尚未实现。该目录已预留，目前可查看 FRC。`);
  const loader = entry?.load || (Object.hasOwn(examples, id) ? examples[id] : null);
  if (!loader) throw new DeviceRouteError('unknown', '未找到此装置。请使用注册表中的装置标识。');
  const { default: device } = await loader();
  return validateDevice(device, id.startsWith('examples/') ? id.slice(9) : id);
}
