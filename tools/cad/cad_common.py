"""Shared FreeCAD solid/STEP/glTF exporter. CAD mm, runtime metres / Y-up."""
import array, json, math, pathlib, struct
import FreeCAD as App
import Part
ROOT=pathlib.Path(__file__).resolve().parents[2]
V=App.Vector

def face(points):
    pts=[V(*p) for p in points]
    return Part.Face(Part.makePolygon(pts+[pts[0]]))

def x_sector(x0,x1,r0,r1,angle=30,start=0):
    s=face([(x0,r0,0),(x1,r0,0),(x1,r1,0),(x0,r1,0)]).revolve(V(),V(1,0,0),angle)
    s.rotate(V(),V(1,0,0),start)
    return s

def x_flare(x0,x1,r0,r1,thickness=.08,angle=30,start=0):
    s=face([(x0,r0,0),(x1,r1,0),(x1,r1+thickness,0),(x0,r0+thickness,0)]).revolve(V(),V(1,0,0),angle)
    s.rotate(V(),V(1,0,0),start)
    return s

def hollow_port(start,end,r=.16,wall=.045):
    a,b=V(*start),V(*end);d=b-a;length=d.Length;d.normalize()
    tube=Part.makeCylinder(r,length,a,d).cut(Part.makeCylinder(r-wall,length,a,d))
    flange=Part.makeCylinder(r*1.42,.10,b-d*.10,d).cut(Part.makeCylinder(r-wall,.10,b-d*.10,d))
    return tube.fuse(flange)

class CadScene:
    def __init__(self,device,script,categories,cutaway,**metadata):
        self.device=device;self.script=script;self.parts=[]
        self.doc=App.newDocument('Educational_'+device.replace('-','_'))
        self.categories=categories;self.cutaway=cutaway;self.metadata=metadata
    def add(self,name,shape,category,cutaway=False,**extras):
        if category not in self.categories:raise ValueError(category)
        shape=shape.copy();shape.scale(1000)
        if not shape.isValid() or shape.Volume<=0:raise ValueError('Invalid CAD solid: '+name)
        obj=self.doc.addObject('PartDesign::Feature',name);obj.Label=name;obj.Shape=shape
        obj.addProperty('App::PropertyString','Category').Category=category
        obj.addProperty('App::PropertyBool','CutawaySector').CutawaySector=cutaway
        if extras:
            obj.addProperty('App::PropertyString','WebExtras').WebExtras=json.dumps(extras)
        self.parts.append((name,shape,category,cutaway,extras))
    def export(self,deflection=18):
        source=ROOT/'source-assets'/self.device;out=ROOT/'assets/models'/self.device
        source.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
        self.doc.recompute();stem='educational-'+self.device
        self.doc.saveAs(str(source/(stem+'.FCStd')))
        Part.export(list(self.doc.Objects),str(source/(stem+'.step')))
        blob=bytearray();views=[];accessors=[];meshes=[];nodes=[];triangles=0
        def buf(data,component,kind,count,bounds=None):
            while len(blob)%4:blob.append(0)
            offset=len(blob);blob.extend(data)
            views.append({'buffer':0,'byteOffset':offset,'byteLength':len(data)})
            acc={'bufferView':len(views)-1,'componentType':component,'count':count,'type':kind}
            if bounds:acc.update(min=bounds[0],max=bounds[1])
            accessors.append(acc);return len(accessors)-1
        for name,shape,category,cut,extras in self.parts:
            verts,tris=shape.tessellate(deflection)
            xyz=[float(c/1000) for p in verts for c in (p.x,p.y,p.z)]
            indices=[i for tri in tris for i in tri]
            pos=buf(array.array('f',xyz).tobytes(),5126,'VEC3',len(verts),
                    ([min(xyz[j::3]) for j in range(3)],[max(xyz[j::3]) for j in range(3)]))
            idx=buf(array.array('I',indices).tobytes(),5125,'SCALAR',len(indices))
            meshes.append({'name':name,'primitives':[{'attributes':{'POSITION':pos},'indices':idx}]})
            nodes.append({'name':name,'mesh':len(meshes)-1,'extras':{'category':category,'cutaway':cut,**extras}})
            triangles+=len(tris)
        while len(blob)%4:blob.append(0)
        gltf={'asset':{'version':'2.0','generator':'FreeCAD / original educational '+self.device},
          'scene':0,'scenes':[{'nodes':list(range(len(nodes)))}],'nodes':nodes,'meshes':meshes,
          'buffers':[{'byteLength':len(blob)}],'bufferViews':views,'accessors':accessors}
        j=json.dumps(gltf,separators=(',',':')).encode();j+=b' '*((-len(j))%4)
        glb=struct.pack('<III',0x46546c67,2,12+8+len(j)+8+len(blob))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(blob),0x004e4942)+blob
        (out/'structural.glb').write_bytes(glb)
        manifest={'schemaVersion':1,'device':self.device,'asset':'structural.glb','format':'glTF 2.0',
          'generator':'FreeCAD 1.1 / '+self.script,'units':'metres','upAxis':'Y',
          'provenance':'Original parametric educational CAD; not authentic CAD of any real reactor.',
          'license':'CC0-1.0','sourceFiles':['source-assets/'+self.device+'/'+stem+ext for ext in ['.FCStd','.step']],
          'categories':self.categories,'cutaway':self.cutaway,'parts':len(nodes),'triangles':triangles,'bytes':len(glb),**self.metadata}
        (out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
        (out/'LICENSE.txt').write_text('SPDX-License-Identifier: CC0-1.0\n\nOriginal educational CAD assets, dedicated under CC0 1.0 Universal.\nNot authentic machine CAD. No manufacturing or engineering certification.\nThird-party software retains its own license.\n',encoding='utf-8')
        print(json.dumps(manifest,indent=2))
