export const D2R = Math.PI / 180;
export const mod = (a, n) => ((a % n) + n) % n;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

