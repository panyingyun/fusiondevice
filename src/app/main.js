import { mountDeviceNavigation } from './device-navigation.js';
import { createSheet } from '../core/controller.js';
import { loadDevice, resolveDeviceId, DeviceRouteError } from './device-registry.js';

const id = resolveDeviceId(location.search, document.body.dataset.mechanism || 'frc');
try {
  const device = await loadDevice(id);
  document.body.dataset.device = device.id;
  document.body.dataset.mechanism = device.id;
  createSheet(device);
  mountDeviceNavigation(device.id);
} catch (error) {
  console.error(error);
  const panel = document.createElement('section');
  panel.className = 'render-error'; panel.setAttribute('role', 'alert');
  const heading = document.createElement('h1');
  heading.textContent = error instanceof DeviceRouteError ? '装置暂不可用' : '暂时无法显示 3D 原理图';
  const message = document.createElement('p');
  message.textContent = error instanceof DeviceRouteError ? error.message : '请使用支持 WebGL 的浏览器并开启硬件加速。在项目目录运行 python serve.py 9081 后通过 HTTP 打开页面。';
  const link = document.createElement('a');
  link.href = '?device=frc'; link.textContent = '返回 FRC 原理图';
  panel.append(heading, message, link); document.body.append(panel);
}
