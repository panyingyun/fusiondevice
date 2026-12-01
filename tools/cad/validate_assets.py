import pathlib
import FreeCAD as A
root=pathlib.Path(__file__).resolve().parents[2]
for file in sorted((root/'source-assets').glob('*/*.FCStd')):
    doc=A.openDocument(str(file))
    bad=[o.Name for o in doc.Objects if not o.Shape.isValid() or o.Shape.Volume<=0]
    print(file.parent.name, 'solids:',len(doc.Objects),'invalid:',bad)
    if bad:raise RuntimeError('Invalid generated CAD')
    A.closeDocument(doc.Name)
