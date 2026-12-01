import { mod, smooth } from '../../core/math.js';

// A single reciprocal driver. All geometry is a deterministic function of theta.
export const progressOf = theta => 1 - Math.abs(mod(theta, 720) / 360 - 1);
export const parameters = p => {
  const q = smooth(0, 0.6, p), expansion = 0.88 + 0.12 * smooth(0.6, 1, p);
  return { c: 1 - 2.25 * q, a: q * 1.25 / (2.45 * expansion) ** 2, b: q * 1.25 / (1.03 * expansion) ** 2 };
};
export const phaseAt = theta => { const p = progressOf(theta); return p >= .9 ? 3 : p >= .6 - 1e-9 ? 2 : p >= .3 - 1e-9 ? 1 : 0; };
export const betaOf = p => .9 * smooth(.20, 1, p);
