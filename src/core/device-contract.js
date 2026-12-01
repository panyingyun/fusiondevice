/**
 * Lightweight runtime boundary for device modules. No renderer/DOM dependency.
 * Full contract and extension workflow: docs/adding-a-device.md.
 * @typedef {Object} DeviceDefinition
 * @property {string} id
 * @property {number} cycle Driver period in degrees.
 * @property {Object[]} phases
 * @property {Function} build (kit, api) => { root, pose, setLayer?, callouts?, readouts? }
 * @property {Function} [progress] theta => normalized progress
 * @property {Function} [thetaFromProgress] progress => theta on the scrub branch
 */
export function validateDevice(device, expectedId = device?.id) {
  const fail = message => { throw new Error(`Invalid device "${expectedId}": ${message}`); };
  if (!device || device.id !== expectedId) fail('id does not match registry');
  if (!(Number.isFinite(device.cycle) && device.cycle > 0)) fail('cycle must be positive');
  if (!Array.isArray(device.phases) || !device.phases.length) fail('phases are required');
  for (const phase of device.phases) {
    if (!phase.name || !phase.color || typeof phase.text !== 'string') fail('each phase needs name, color and text');
  }
  if (!device.meta?.title || !device.meta?.titleBlock) fail('meta.title and meta.titleBlock are required');
  if (!(Number.isInteger(device.instances?.count) && device.instances.count > 0)) fail('instances.count must be positive');
  if (typeof device.driver?.target !== 'function' || typeof device.driver?.degPerSec !== 'function') fail('driver mappings are required');
  if (!Array.isArray(device.speeds) || !device.speeds.length || device.speeds.some(v => !Number.isFinite(v) || v <= 0)) fail('positive speeds are required');
  if (typeof device.build !== 'function') fail('build must be a function');
  for (const field of ['target', 'dir']) {
    if (!Array.isArray(device.view?.[field]) || device.view[field].length !== 3 || !device.view[field].every(Number.isFinite)) fail(`view.${field} must be a finite 3D vector`);
  }
  if (device.progress && (typeof device.progress !== 'function' || typeof device.thetaFromProgress !== 'function')) fail('custom progress needs thetaFromProgress');
  if (device.phaseSamples) {
    if (device.phaseSamples.length !== device.phases.length || device.phaseSamples.some(v => !Number.isFinite(v) || v < 0 || v >= device.cycle)) fail('phaseSamples must contain one in-cycle angle per phase');
  }
  const keys = (device.layers || []).map(layer => layer.key);
  if (new Set(keys).size !== keys.length) fail('layer keys must be unique');
  for (const readout of device.figure?.readouts || []) {
    if (!readout.label || typeof readout.value !== 'function') fail('figure readouts need label and value(state)');
  }
  const range=device.figure?.progressControl;
  if(range && (!Number.isFinite(range.min)||!Number.isFinite(range.max)||range.max<=range.min||!Number.isFinite(range.step)||range.step<=0)) fail('progressControl needs finite min < max and positive step');
  if(device.panel && (typeof device.panel.markup!=='function'||typeof device.panel.mount!=='function')) fail('panel needs markup() and mount(host)');
  const modes=device.presentationModes;
  if(modes){
    if(!Array.isArray(modes.options)||modes.options.length!==2||
      !['principle','structural'].every(key=>modes.options.some(o=>o.key===key&&o.label))||
      !modes.options.some(o=>o.key===modes.default)||
      !modes.options.every(o=>typeof modes.notes?.[o.key]==='string')||!modes.cutawayLabel)
      fail('presentationModes needs principle/structural options, default, notes and cutawayLabel');
  }
  return device;
}

