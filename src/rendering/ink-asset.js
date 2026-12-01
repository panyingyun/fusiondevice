/** Vendored glTF -> Inkworks adapter. Local, self-contained GLB; no CDN at runtime. */
export async function loadInkAsset(url,kit,{palette={},timeout=15000}={}) {
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),timeout);
  let bytes;
  try {
    const response=await fetch(url,{signal:abort.signal});
    if(!response.ok)throw new Error(`CAD asset HTTP ${response.status}`);
    bytes=await response.arrayBuffer();
  } finally {clearTimeout(timer);}
  const {GLTFLoader}=await import('../../vendor/three/addons/loaders/GLTFLoader.js');
  const gltf=await new GLTFLoader().parseAsync(bytes,'');
  return inkAssetFromScene(gltf.scene,kit,palette);
}

export function inkAssetFromScene(scene,kit,palette={}) {
  const {THREE,toon,part}=kit,root=new THREE.Group();root.name='cad-hardware';
  const materials=new Map(),originalMaterials=new Set();
  scene.updateMatrixWorld(true);
  scene.traverse(node=>{
    if(!node.isMesh)return;
    const category=node.userData.category;
    if(!category)throw new Error(`CAD node has no category: ${node.name}`);
    if(!materials.has(category))materials.set(category,toon(palette[category]||'#d5dadd'));
    const geo=node.geometry;
    if(!geo.attributes.normal)geo.computeVertexNormals();
    // CAD has sharp edges already. Avoid inverted-hull silhouette noise on tiny seams.
    const ink=part(geo,materials.get(category),{edges:28,outline:false});
    ink.name=node.name;ink.userData={...node.userData};
    ink.applyMatrix4(node.matrixWorld);root.add(ink);
    for(const mat of Array.isArray(node.material)?node.material:[node.material])originalMaterials.add(mat);
  });
  for(const material of originalMaterials)material?.dispose();
  if(!root.children.length)throw new Error('Empty CAD model');
  return root;
}
