import { mod, smooth, clamp01 } from '../../core/math.js';

export const TAU = Math.PI * 2;
export const MAJOR_RADIUS = 2.65;
export const progressOf = theta => 1 - Math.abs(mod(theta, 720) / 360 - 1);
export const thetaFromProgress = p => clamp01(p) * 360;
export const phaseAt = theta => {
  const p = progressOf(theta);
  return p >= .82 - 1e-9 ? 4 : p >= .8 - 1e-9 ? 3 : p >= .5 - 1e-9 ? 2 : p >= .2 - 1e-9 ? 1 : 0;
};
export function dischargeAt(p) {
  p = clamp01(p);
  const ip = smooth(.04, .46, p) * (1 - smooth(.82, 1, p));
  const diverted = smooth(.30, .50, p) * (1 - smooth(.84, .99, p));
  const heating = smooth(.25, .52, p) * (1 - smooth(.82, 1, p));
  return { p, ip, diverted, heating, size: .18 + .82 * Math.sqrt(ip),
    cs: 1 - 1.7 * smooth(.03, .48, p) + .3 * smooth(.82, 1, p),
    level: 1 - 2 * diverted / 3 };
}
// Illustrative monotone q profile on internal surfaces, NOT a separatrix q.
export const qProfile = rho => 1.1 + 1.8 * rho * rho;
export const safetyFactor = (rho, ip) => ip > 1e-10 ? qProfile(rho) / ip : Infinity;

// Dimensionless poloidal flux. d=0: circles. d=1: lower saddle at (u,v)=(0,-1).
export const flux = (u, v, d) => u*u + v*v + 2*d*v*v*v/3;
export const fluxGradient = (u, v, d) => [2*u, 2*v + 2*d*v*v];
// Inner root of a ray/flux intersection. Fixed bracket and fixed iteration count
// keep geometry deterministic; all nested surfaces use the very same flux.
export function crossSection(angle, rho, state) {
  const sn = Math.sin(angle), cs = Math.cos(angle);
  const level = state.level * rho * rho;
  let lo = 0, hi = sn < -1e-8 ? Math.min(2, -1/sn) : 2;
  for (let k=0;k<32;k++) {
    const r = (lo+hi)/2;
    if (flux(r*cs,r*sn,state.diverted) < level) lo=r; else hi=r;
  }
  const r=(lo+hi)/2;
  return [r*cs,r*sn];
}
export function toWorld(u,v,phi,state) {
  const radius=MAJOR_RADIUS + state.size*1.05*u/Math.sqrt(state.level);
  return [radius*Math.cos(phi), state.size*(1.5*v+.2*state.diverted), radius*Math.sin(phi)];
}
export function surfacePoint(phi,angle,rho,state) {
  const [u,v]=crossSection(angle,rho,state);
  return toWorld(u,v,phi,state);
}
export function fieldPoint(phi,offset,rho,state) {
  // Do not force an irrational-q line to close at its sampled endpoint.
  return surfacePoint(phi,offset+phi*state.ip/qProfile(rho),rho,state);
}
export const xPoint = (phi,state) => toWorld(0,-1,phi,state);
// Two open branches below the saddle, meeting target annuli at v=-1.4.
// Fully developed branches lie on the same psi=1/3 separatrix as the closed lobe.
export function divertorPoint(t,side,phi,state) {
  const v=-1-.4*t;
  const u=side*Math.sqrt(Math.max(0,1/3-v*v-2*v*v*v/3));
  const steady={...state,diverted:1,level:1/3};
  const point = toWorld(u,v,phi+.28*t,steady);
  // While the boundary retreats, keep the strike ends on the fixed hardware.
  // This transitional deformation is illustrative, not an equilibrium solution.
  const endV=-1.4,endU=side*Math.sqrt(1/3-endV*endV-2*endV*endV*endV/3);
  const movingEnd=toWorld(endU,endV,phi+.28,steady);
  const targetEnd=toWorld(endU,endV,phi+.28,{...steady,size:1});
  return point.map((value,i)=>value+t*(targetEnd[i]-movingEnd[i]));
}
export const confinementLabel = state => state.ip < .001 ? '冷真空' : state.diverted > .98 && state.heating > .8 ? 'H 模 · SND' : state.diverted > .1 ? '位形过渡' : '限制器位形';
