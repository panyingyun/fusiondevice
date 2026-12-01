import { clamp01, mod, smooth } from '../../core/math.js';
export const TAU=2*Math.PI, D2R=Math.PI/180;
export const CORE=2, MIRROR=3.8, END=6.4, LIFE=24, DT=.025;
export const PITCHES=[5,12,20,35,55,70];
export const progressOf=theta=>1-Math.abs(mod(theta,720)/360-1);
export const ratioOf=theta=>2+48*progressOf(theta);
export const thetaFromProgress=p=>clamp01(p)*360;
export const lossAngle=R=>Math.asin(1/Math.sqrt(R));
export const lossAngleDegrees=R=>lossAngle(R)/D2R;
export const isTrapped=(R,alpha)=>R*Math.sin(alpha*D2R)**2>1;
export const phaseAt=theta=>ratioOf(theta)>=30?2:ratioOf(theta)>=6?1:0;
// Axisymmetric paraxial flux psi = r² B(x)/2. All field lines are OPEN.
export function fieldStrength(x,R) {
  const a=Math.abs(x);
  if(a<=CORE)return 1;
  if(a<=MIRROR)return 1+(R-1)*Math.sin((a-CORE)/(MIRROR-CORE)*Math.PI/2)**4;
  return .2+(R-.2)*Math.exp(-3.2*(a-MIRROR)**2);
}
export function fieldGradient(x,R) {
  const a=Math.abs(x),sign=Math.sign(x);
  if(a<=CORE)return 0;
  if(a<=MIRROR){const q=(a-CORE)/(MIRROR-CORE)*Math.PI/2;return sign*(R-1)*4*Math.sin(q)**3*Math.cos(q)*Math.PI/(2*(MIRROR-CORE));}
  const d=a-MIRROR;return -sign*6.4*d*(R-.2)*Math.exp(-3.2*d*d);
}
export const fluxRadius=(x,r0,R)=>r0/Math.sqrt(fieldStrength(x,R));
export function turningPoint(R,alpha) {
  if(!isTrapped(R,alpha))return null;
  const q=((1/Math.sin(alpha*D2R)**2-1)/(R-1))**.25;
  return CORE+(MIRROR-CORE)*2/Math.PI*Math.asin(Math.min(1,q));
}
// Frozen-R guiding-centre family, not a simulation of induced E during a ramp.
// v0=1, m=1, B0=1: mu=sin²(alpha)/2; x''=-mu*dB/dx.
// Integrating through v=0 produces a smooth turnaround without branch switching.
export function orbitTable(R,alpha,duration=LIFE,dt=DT) {
  const mu=.5*Math.sin(alpha*D2R)**2,n=Math.ceil(duration/dt);
  const x=new Float64Array(n+1),v=new Float64Array(n+1),gyro=new Float64Array(n+1);
  v[0]=Math.cos(alpha*D2R);
  const acceleration=q=>-mu*fieldGradient(q,R);
  for(let i=1;i<=n;i++) {
    const a=x[i-1],b=v[i-1],k1=acceleration(a);
    const x2=a+dt*b/2,v2=b+dt*k1/2,k2=acceleration(x2);
    const x3=a+dt*v2/2,v3=b+dt*k2/2,k3=acceleration(x3);
    const x4=a+dt*v3,v4=b+dt*k3,k4=acceleration(x4);
    x[i]=a+dt*(b+2*v2+2*v3+v4)/6;
    v[i]=b+dt*(k1+2*k2+2*k3+k4)/6;
    gyro[i]=gyro[i-1]+dt*4*(fieldStrength(a,R)+fieldStrength(x[i],R))/2;
  }
  return {R,alpha,mu,dt,duration,n,x,v,gyro};
}
export function sampleOrbit(table,time) {
  const f=Math.max(0,Math.min(table.n,time/table.dt)),i=Math.min(table.n-1,Math.floor(f)),t=f-i;
  const mix=a=>a[i]*(1-t)+a[i+1]*t;
  return {x:mix(table.x),v:mix(table.v),gyro:mix(table.gyro)};
}
export function particlePosition(table,time,side,index) {
  const o=sampleOrbit(table,time),x=side*o.x,B=fieldStrength(x,table.R);
  const az=index*1.02,guide=(.24+.043*index)/Math.sqrt(B);
  const gyroradius=.07*Math.sin(table.alpha*D2R)/Math.sqrt(B),phase=o.gyro+az;
  return [x,guide*Math.cos(az)+gyroradius*Math.cos(phase),guide*Math.sin(az)+gyroradius*Math.sin(phase)];
}
export const particleOpacity=(age,x)=>smooth(0,.45,age)*(1-smooth(LIFE-1,LIFE,age))*(1-smooth(5.6,END,Math.abs(x)));
export const particleAge=(theta,index,side)=>mod(theta*.12+index*2.3+(side<0?5.7:0),LIFE);
export const trappedCount=R=>PITCHES.filter(alpha=>isTrapped(R,alpha)).length;
