import { clamp01, mod } from '../../core/math.js';
export const TAU=2*Math.PI, D2R=Math.PI/180;
export const IOTA_MIN=5/6, IOTA_MAX=5/4, PERIODS=5, MAJOR=3;
export const progressOf=theta=>1-Math.abs(mod(theta,720)/360-1);
export const iotaOf=theta=>IOTA_MIN+(IOTA_MAX-IOTA_MIN)*progressOf(theta);
export const thetaFromProgress=p=>clamp01(p)*360;
export const phaseAt=theta=>iotaOf(theta)<.95?0:iotaOf(theta)<1.125?1:2;
export const deformation=iota=>.62+.38*clamp01((iota-IOTA_MIN)/(IOTA_MAX-IOTA_MIN));
export const sectionPhi=theta=>mod(theta,720)*.5*D2R;
export const sectionBlend=phi=>(1-Math.cos(PERIODS*phi))/2;
// Geometry family for teaching, NOT a W7-X coil-field or equilibrium solution.
// Cross-sections are star-shaped about the magnetic axis and homothetically nested.
export function crossSection(u,phi,iota,rho=1) {
  const a=deformation(iota),s=sectionBlend(phi),b=(.44+.05*a)*(1-s)+.20*a*s;
  const x=(Math.cos(u)+b*Math.cos(2*u))*(.88+.10*Math.cos(5*phi));
  const z=(1.10*Math.sin(u)-.20*a*s*Math.sin(2*u))*(1-.08*Math.cos(5*phi));
  const tilt=.45*a*Math.sin(5*phi),c=Math.cos(tilt),sn=Math.sin(tilt);
  return [.72*rho*(x*c-z*sn),.72*rho*(x*sn+z*c)];
}
export function axisPoint(phi,iota) {
  const a=deformation(iota),r=MAJOR+.17*a*Math.cos(5*phi);
  return [r*Math.cos(phi),.22*a*Math.sin(5*phi),r*Math.sin(phi)];
}
export function surfacePoint(rho,u,phi,iota) {
  const axis=axisPoint(phi,iota),[r,z]=crossSection(u,phi,iota,rho);
  return [axis[0]+r*Math.cos(phi),axis[1]+z,axis[2]+r*Math.sin(phi)];
}
// iota is the EDGE transform. Interior shear is illustrative, not W7-X data.
export const iotaAt=(iota,rho)=>iota*(.94+.06*rho*rho);
export function fieldPoint(phi,rho,offset,iota) {
  return surfacePoint(rho,offset+iotaAt(iota,rho)*phi,phi,iota);
}
// 50 genuinely non-planar closed loops, ten per field period.
export function coilPoint(k,u,iota) {
  const a=deformation(iota),base=k*TAU/50,type=k%10;
  const phi=base+a*(.10*Math.sin(2*u)+.055*Math.cos(3*u+type*TAU/10));
  return surfacePoint(1.68,u,phi,iota);
}
// Each auxiliary loop lies in a fixed tilted plane.
export function planarPoint(k,u) {
  const phi=(k+.5)*TAU/20,tilt=.17*Math.sin(5*phi),r=1.51*Math.cos(u);
  return [MAJOR*Math.cos(phi)+r*Math.cos(phi+tilt),1.58*Math.sin(u),MAJOR*Math.sin(phi)+r*Math.sin(phi+tilt)];
}
export function windingLabel(iota) {
  for(const [v,p,q] of [[5/6,5,6],[1,5,5],[5/4,5,4]])if(Math.abs(iota-v)<1e-7)return `大环 ${q} 圈 · 小截面 ${p} 圈`;
  return `每绕大环 1 圈，小截面绕 ${iota.toFixed(3)} 圈`;
}
export function sectionPath(phi,iota,rho=1) {
  return Array.from({length:97},(_,j)=>{const [x,z]=crossSection(j/96*TAU,phi,iota,rho);return `${j?'L':'M'}${(150+x*58).toFixed(3)},${(68-z*58).toFixed(3)}`;}).join('')+'Z';
}

