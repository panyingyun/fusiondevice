import { clamp01, mod } from './math.js';

// Default is a linear cycle. Reciprocal/nonlinear devices supply both mappings.
export const progressOf = (device, theta) => device.progress ? device.progress(theta) : mod(theta, device.cycle) / device.cycle;
export const thetaFromProgress = (device, progress) => {
  const p = clamp01(progress);
  return device.thetaFromProgress ? device.thetaFromProgress(p) : Math.min(p * device.cycle, device.cycle - 1e-7);
};
export const phaseSamplesOf = (device, state = { mech: {} }) => device.phaseSamples || (device.bounds ? device.bounds(state) : device.phases.map((_, k) => k * device.cycle / device.phases.length));

export const controlRange = device => device.figure?.progressControl || {min:0,max:1,step:.001};
export const controlValue = (device,p) => {const {min,max}=controlRange(device);return min+clamp01(p)*(max-min);};
export const controlProgress = (device,value) => {const {min,max}=controlRange(device);return clamp01((Number(value)-min)/(max-min));};
export const progressLabel = (device,p) => device.figure?.progressFormat?.(p) ?? p.toFixed(2);
export const sampleLabel = (device,p) => device.figure?.sampleFormat?.(p) ?? p.toFixed(1);
