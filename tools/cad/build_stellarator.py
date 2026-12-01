"""Original stellarator teaching CAD from production paths. Not W7-X engineering CAD.
Run node tools/cad/sample_stellarator.mjs first; then use FreeCAD Python.
"""
import json,math
from cad_common import ROOT,CadScene,Part,V,face
samples=json.loads((ROOT/'source-assets/stellarator/geometry-reference.json').read_text())
cad=CadScene('stellarator','tools/cad/build_stellarator.py',['modular','auxiliary','cryostat','supports'],
 {'type':'removable-inspection-panels','affects':'upper cryostat and front modular coils only'},
 referenceIota=1,displayDeformation='Continuous educational coil-centreline morph; actual machine coils do not bend.')

def pipe(points,radius,phi):
    # Closed loft with explicitly transported octagonal frames avoids the
    # periodic B-spline pipe seam/orientation failure in OpenCascade.
    wires=[];n=len(points);ref=V(-math.sin(phi),0,math.cos(phi))
    for i in range(0,n,3):
        tangent=V(*points[(i+1)%n])-V(*points[(i-1)%n]);tangent.normalize()
        normal=ref-tangent*ref.dot(tangent);normal.normalize()
        bi=tangent.cross(normal);bi.normalize()
        ring=[V(*points[i])+normal*(radius*math.cos(a*math.tau/8))+bi*(radius*math.sin(a*math.tau/8)) for a in range(8)]
        wires.append(Part.Wire(Part.makePolygon(ring+[ring[0]])))
    return Part.makeLoft(wires,True,True,True)

for k,points in enumerate(samples['modular']):
    phi=k*math.tau/50
    cad.add('NONPLANAR_COIL_%02d'%k,pipe(points,.072,phi),'modular',.25<phi<2.65,coilIndex=k)
for k,points in enumerate(samples['planar']):
    cad.add('PLANAR_COIL_%02d'%k,pipe(points,.037,(k+.5)*math.tau/20),'auxiliary',False,coilIndex=k)

# Hollow removable cryostat panels, not a standard plasma torus.
for k in range(15):
    phi=k*24+.2
    for j in range(4):
        u0=j*math.pi/2+.008;u1=(j+1)*math.pi/2-.008
        outer=[(3+2.05*math.cos(u0+(u1-u0)*i/20),2.02*math.sin(u0+(u1-u0)*i/20),0) for i in range(21)]
        inner=[(3+1.96*math.cos(u0+(u1-u0)*i/20),1.93*math.sin(u0+(u1-u0)*i/20),0) for i in reversed(range(21))]
        s=face(outer+inner).revolve(V(),V(0,-1,0),23.6);s.rotate(V(),V(0,-1,0),phi)
        cad.add('CRYOSTAT_%02d_%d'%(k,j),s,'cryostat',j<2 or k<8)
for k in range(5):
    phi=(k+.5)*math.tau/5;x,z=3*math.cos(phi),3*math.sin(phi)
    cad.add('SUPPORT_%d'%k,Part.makeBox(.50,.35,.60,V(x-.25,-2.28,z-.30)),'supports')
cad.export(22)



