/** Hardware-only presentation state. Physics, camera and playback never enter here. */
export function createHardwareModes({ principle, structural, load }) {
  let mode='principle', requested='principle', status='idle', error=null, cutaway=true;
  let pending=null, loaded=false;
  const listeners=new Set(),categories={};
  const snapshot=()=>({mode,requested,status,error,cutaway});
  function notify(){for(const fn of listeners)fn(snapshot());}
  function apply(){
    principle.visible=mode==='principle';
    structural.visible=mode==='structural';
    structural.traverse(node=>{
      const {category,cutaway:sector}=node.userData;
      if(category||sector===true)node.visible=categories[category]!==false&&!(sector===true&&cutaway);
    });
  }
  apply();
  async function setMode(next){
    if(!['principle','structural'].includes(next))throw new RangeError(`Unknown hardware mode: ${next}`);
    requested=next;
    if(next==='principle'){mode=next;apply();notify();return snapshot();}
    if(loaded){mode=next;apply();notify();return snapshot();}
    if(!pending){
      status='loading';error=null;
      pending=Promise.resolve().then(load).then(asset=>{
        structural.add(asset);loaded=true;status='ready';
        if(requested==='structural')mode='structural';
        apply();notify();
      }).catch(reason=>{
        status='error';error=reason instanceof Error?reason.message:String(reason);
        requested=mode='principle';apply();notify();
      }).finally(()=>{pending=null;});
    }
    notify();await pending;return snapshot();
  }
  return {
    snapshot,setMode,
    setCategory(key,on){categories[key]=Boolean(on);apply();},
    setCutaway(on){cutaway=Boolean(on);apply();notify();},
    subscribe(fn){listeners.add(fn);fn(snapshot());return()=>listeners.delete(fn);},
  };
}
