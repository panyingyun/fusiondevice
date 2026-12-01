"""Regenerate all original teaching CAD using FreeCAD's bundled Python."""
import pathlib,shutil,subprocess,sys
root=pathlib.Path(__file__).resolve().parents[2]
node=shutil.which('node')
if not node:raise SystemExit('Node.js is required to sample the production stellarator geometry.')
for command in [[node,'tools/cad/sample_stellarator.mjs'],
                [sys.executable,'tools/cad/build_tokamak.py'],
                [sys.executable,'tools/cad/build_linear.py','all'],
                [sys.executable,'tools/cad/build_stellarator.py']]:
    print('RUN:', ' '.join(command),flush=True)
    subprocess.run(command,cwd=root,check=True)
