"""Original educational tokamak CAD. Requires FreeCAD's bundled Python.
Run: & 'C:/Program Files/FreeCAD 1.1/bin/python.exe' tools/cad/build_tokamak.py
CAD is in mm; glTF is in metres, Y up. NOT a reconstruction of a real machine.
"""
import json, math, struct, pathlib, array
import FreeCAD as App
import Part

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'source-assets/tokamak'
OUT = ROOT / 'assets/models/tokamak'
SOURCE.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)
doc = App.newDocument('EducationalTokamak')
parts = []
V = App.Vector

def add(name, shape, category, cutaway=False):
    # Construct in diagram metres, store editable CAD in millimetres.
    shape = shape.copy()
    shape.scale(1000)
    obj = doc.addObject('PartDesign::Feature', name)
    obj.Label = name
    obj.Shape = shape
    obj.addProperty('App::PropertyString', 'Category').Category = category
    obj.addProperty('App::PropertyBool', 'CutawaySector').CutawaySector = cutaway
    parts.append((name, shape, category, cutaway))

def face(points):
    pts = [V(*p) for p in points]
    return Part.Face(Part.makePolygon(pts + [pts[0]]))

def ellipse_face(a, b, cy=0):
    return face([(2.65+a*math.cos(t*math.tau/96), cy+b*math.sin(t*math.tau/96), 0) for t in range(96)])

def ring_sector(r, y, width, height, phi, angle=20):
    f = face([(r-width/2,y-height/2,0),(r+width/2,y-height/2,0),
              (r+width/2,y+height/2,0),(r-width/2,y+height/2,0)])
    # FreeCAD positive Y revolution goes towards -Z; negative goes towards +Z.
    s = f.revolve(V(), V(0,-1,0), angle)
    s.rotate(V(), V(0,-1,0), phi)
    return s

# D-shaped TF coil casing: straight inboard leg and curved outboard leg.
def d_face(rin, rout, halfheight):
    mid=(rin+rout)/2
    pts=[(rin,-halfheight,0),(rin,halfheight,0),(mid,halfheight,0)]
    pts += [(mid+(rout-mid)*math.cos(a), halfheight*math.sin(a),0)
            for a in [math.pi/2-i*math.pi/48 for i in range(1,49)]]
    return face(pts)
coil = d_face(.67,4.64,2.64).cut(d_face(.91,4.39,2.38)).extrude(V(0,0,.20))
coil.translate(V(0,0,-.10))
for k in range(16):
    phi=k*360/16
    s=coil.copy();s.rotate(V(),V(0,-1,0),phi)
    add('TF_COIL_%02d'%k,s,'tf',20<=phi<100)

add('CS_CORE', Part.makeCylinder(.62,3.9,V(0,-1.95,0),V(0,1,0)), 'cs')
for k in range(24):
    add('CS_WINDING_%02d'%k,ring_sector(.67,-1.87+k*.163,.13,.105,0,360),'cs')
for y in [-2.08,2.08]:
    add('CS_FLANGE_'+str(y),Part.makeCylinder(.83,.17,V(0,y-.085,0),V(0,1,0)),'cs')

# Segmented thick vacuum wall: actual hollow solid, not a transparent surface.
wall=ellipse_face(1.34,2.02,-.15).cut(ellipse_face(1.22,1.89,-.15))
for k in range(18):
    phi=k*20
    s=wall.revolve(V(),V(0,-1,0),19.5);s.rotate(V(),V(0,-1,0),phi+.25)
    add('VESSEL_SECTOR_%02d'%k,s,'vessel',20<=phi<100)
    for j,(r,y) in enumerate([(3.15,2.34),(4.53,1.45),(4.53,-1.45),(3.15,-2.34)]):
        add('PF_%d_SECTOR_%02d'%(j,k),ring_sector(r,y,.18,.17,phi,19.6),'pf',20<=phi<100)
    # Target radii coincide with the analytic full-discharge heat strike paths.
    for j,r in enumerate([2.65-side*1.05*math.sqrt(3*(1/3-1.4**2+2*1.4**3/3)) for side in [-1,1]]):
        add('DIVERTOR_%d_SECTOR_%02d'%(j,k),ring_sector(r,-1.96,.32,.12,phi,19.7),'divertor',False)
    add('BASE_SECTOR_%02d'%k,ring_sector(3.20,-2.95,2.9,.20,phi,19.7),'supports',20<=phi<100)

for k in range(8):
    phi=k*math.tau/8
    leg=Part.makeBox(.26,.37,.34,V(3.8-.13,-2.85,-.17))
    leg.rotate(V(),V(0,-1,0),phi*180/math.pi)
    add('SUPPORT_%02d'%k,leg,'supports',20<=phi*180/math.pi<100)
# Ports are hollow and radially aligned; they are schematic, not beamline optics.
for k,phi in enumerate([0,140,245]):
    tube=Part.makeCylinder(.26,1.08,V(3.86,.4,0),V(1,0,0)).cut(
        Part.makeCylinder(.20,1.08,V(3.86,.4,0),V(1,0,0)))
    flange=Part.makeCylinder(.36,.12,V(4.82,.4,0),V(1,0,0)).cut(
        Part.makeCylinder(.20,.12,V(4.82,.4,0),V(1,0,0)))
    s=tube.fuse(flange);s.rotate(V(),V(0,-1,0),phi)
    if k==0:
        direction=V(2.35,.20,.17);direction.normalize()
        start=V(3.64,.351,1.591)
        s=Part.makeCylinder(.26,1.08,start,direction).cut(Part.makeCylinder(.20,1.08,start,direction))
        end=start+direction*.96
        f=Part.makeCylinder(.36,.12,end,direction).cut(Part.makeCylinder(.20,.12,end,direction))
        s=s.fuse(f)
    add('HEATING_PORT_%02d'%k,s,'ports')

invalid=[name for name,shape,_,_ in parts if not shape.isValid() or shape.Volume<=0]
if invalid:raise RuntimeError('Invalid CAD solids: '+', '.join(invalid))
doc.recompute()
doc.saveAs(str(SOURCE/'educational-tokamak.FCStd'))
Part.export(list(doc.Objects), str(SOURCE/'educational-tokamak.step'))

# Minimal glTF 2.0 binary writer. No external buffers, textures or compression.
blob=bytearray();views=[];accessors=[];meshes=[];nodes=[]
def buffer(data, component, kind, count, bounds=None):
    while len(blob)%4:blob.append(0)
    offset=len(blob);blob.extend(data)
    v=len(views);views.append({'buffer':0,'byteOffset':offset,'byteLength':len(data)})
    acc={'bufferView':v,'componentType':component,'count':count,'type':kind}
    if bounds:acc.update(min=bounds[0],max=bounds[1])
    accessors.append(acc);return len(accessors)-1

triangles=0
for name,shape,category,cut in parts:
    verts,tris=shape.tessellate(18) # 18 mm chord tolerance
    xyz=[float(c/1000) for p in verts for c in (p.x,p.y,p.z)]
    indices=[i for tri in tris for i in tri]
    lo=[min(xyz[j::3]) for j in range(3)];hi=[max(xyz[j::3]) for j in range(3)]
    pos=buffer(array.array('f',xyz).tobytes(),5126,'VEC3',len(verts),(lo,hi))
    idx=buffer(array.array('I',indices).tobytes(),5125,'SCALAR',len(indices))
    meshes.append({'name':name,'primitives':[{'attributes':{'POSITION':pos},'indices':idx}]})
    nodes.append({'name':name,'mesh':len(meshes)-1,'extras':{'category':category,'cutaway':cut}})
    triangles+=len(tris)
while len(blob)%4:blob.append(0)
gltf={'asset':{'version':'2.0','generator':'FreeCAD educational tokamak / original project asset'},
      'scene':0,'scenes':[{'nodes':list(range(len(nodes)))}],'nodes':nodes,'meshes':meshes,
      'buffers':[{'byteLength':len(blob)}],'bufferViews':views,'accessors':accessors}
j=json.dumps(gltf,separators=(',',':')).encode()
j+=b' '*((-len(j))%4)
glb=struct.pack('<III',0x46546c67,2,12+8+len(j)+8+len(blob))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(blob),0x004e4942)+blob
(OUT/'structural.glb').write_bytes(glb)
manifest={'schemaVersion':1,'device':'tokamak','asset':'structural.glb','format':'glTF 2.0',
 'generator':'FreeCAD 1.1 / tools/cad/build_tokamak.py','units':'metres','upAxis':'Y',
 'provenance':'Original parametric educational CAD; not authentic CAD of any real reactor.',
 'license':'CC0-1.0','sourceFiles':['source-assets/tokamak/educational-tokamak.FCStd','source-assets/tokamak/educational-tokamak.step'],
 'categories':['tf','cs','pf','vessel','divertor','ports','supports'],
 'cutaway':{'type':'pre-segmented-sector','azimuthDegrees':[20,100],'affects':'hardware only'},
 'parts':len(nodes),'triangles':triangles,'bytes':len(glb)}
(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
print(json.dumps(manifest,indent=2))

