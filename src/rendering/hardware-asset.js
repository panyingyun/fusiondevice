/** Optional hardware asset attachment; device modules own URLs, colors and physics. */
import {createHardwareModes} from '../core/hardware-modes.js';
import {loadInkAsset} from './ink-asset.js';

export function attachHardwareAsset(kit,root,principle,{url,palette,load,prepare}={}){
  const structural=new kit.THREE.Group();structural.name='structural-hardware';root.add(structural);
  const modes=createHardwareModes({principle,structural,load:async()=>{
    const asset=await (load?load():loadInkAsset(url,kit,{palette}));
    prepare?.(asset);return asset;
  }});
  return modes;
}
