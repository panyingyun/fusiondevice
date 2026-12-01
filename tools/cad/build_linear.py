"""Original educational linear fusion CAD; not authentic FRC/GDT machine data."""
import argparse, math
from cad_common import CadScene,Part,V,x_sector,x_flare,hollow_port

def build(device):
    frc=device=='frc'
    categories=['vessel','solenoid','formation' if frc else 'mirror','divertor' if frc else 'expander','injector','supports']
    cad=CadScene(device,'tools/cad/build_linear.py',categories,
      {'type':'longitudinal-half-section','axis':'X','azimuthDegrees':[0,180],'affects':'hardware only; exhaust paths stay open'})
    # Twelve separate watertight wall sectors; the viewer-facing half can be removed.
    radius=1.32 if frc else .91;length=5.65 if frc else 7.6
    for k in range(12):
        cut=k<6;start=k*30+.15
        cad.add('VESSEL_%02d'%k,x_sector(-length/2,length/2,radius,radius+.085,29.7,start),'vessel',cut)
        for side in [-1,1]:
            x=side*length/2
            cad.add('VESSEL_FLANGE_%s_%02d'%(side,k),x_sector(x-.06,x+.06,radius-.015,radius+.23,29.7,start),'vessel',cut)
    xs=[-2.44+i*.61 for i in range(9)] if frc else [-3.1+i*6.2/13 for i in range(14)]
    for j,x in enumerate(xs):
        r=1.46 if frc else 1.04
        # Two solid semicircular winding packs, with a real rectangular cross-section.
        for half in range(2):
            cad.add('SOLENOID_%02d_%d'%(j,half),x_sector(x-.065,x+.065,r,r+.12,179.6,half*180+.2),'solenoid',half==0)
    for side in [-1,1]:
        if frc:
            for k in range(12):
                start=k*30+.15;cut=k<6
                cad.add('FORMATION_WALL_%s_%02d'%(side,k),x_sector(side*2.95,side*3.85,1.09,1.17,29.7,start),'formation',cut)
                # Open, flared exhaust, with wall thickness but no end cap.
                cad.add('DIVERTOR_%s_%02d'%(side,k),x_flare(side*3.86,side*4.74,.68,1.15,.085,29.7,start),'divertor',cut)
            for j,x in enumerate([3.0,3.18,3.4,3.62,3.82]):
                for half in range(2):
                    cad.add('FORMATION_COIL_%s_%d_%d'%(side,j,half),x_sector(side*x-.045,side*x+.045,1.18,1.31,179.6,half*180+.2),'formation',half==0)
        else:
            for j,dx in enumerate([-.20,0,.20]):
                x=side*3.8+dx
                for half in range(2):
                    cad.add('MIRROR_PACK_%s_%d_%d'%(side,j,half),x_sector(x-.075,x+.075,.99,1.29,179.6,half*180+.2),'mirror',half==0)
            for k in range(12):
                start=k*30+.15;cut=k<6
                cad.add('EXPANDER_%s_%02d'%(side,k),x_flare(side*4,side*6.3,.65,1.48,.09,29.7,start),'expander',cut)
                cad.add('END_FLANGE_%s_%02d'%(side,k),x_sector(side*6.25,side*6.35,1.44,1.63,29.7,start),'expander',cut)
            # Open annular collector, not a disk blocking trajectories into the tank.
            cad.add('END_COLLECTOR_%s'%side,x_sector(side*6.35,side*6.43,.90,1.47,360),'expander')
        x=side*(2.32 if frc else 3.8)
        cad.add('SUPPORT_BASE_%s'%side,Part.makeBox(.6,.18,1.48,V(x-.3,-1.83 if frc else -1.44,-.74)),'supports')
        for z in [-.58,.58]:
            cad.add('SUPPORT_LEG_%s_%s'%(side,z),Part.makeBox(.17,.46,.17,V(x-.085,-1.65 if frc else -1.26,z-.085)),'supports')
    starts=[]
    if frc:
        for side in [-1,1]:
            target=(side*.30,.12,side*.56);start=(side*1.,1.55,side*1.30)
            inner=tuple(target[j]+.65*(start[j]-target[j]) for j in range(3))
            starts.append((inner,start))
    else:
        for side in [-1,1]:
            for az in [math.pi/2,.15]:
                target=(0,.15*math.sin(az),.15*math.cos(az))
                start=(side*1.9,target[1]+1.9*math.sin(az),target[2]+1.9*math.cos(az))
                inner=tuple(target[j]+.45*(start[j]-target[j]) for j in range(3))
                starts.append((inner,start))
    for k,(a,b) in enumerate(starts):cad.add('NBI_PORT_%02d'%k,hollow_port(a,b),'injector')
    cad.export()

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('device',choices=['frc','magnetic-mirror','all'],default='all',nargs='?')
    device=parser.parse_args().device
    for key in (['frc','magnetic-mirror'] if device=='all' else [device]):build(key)
