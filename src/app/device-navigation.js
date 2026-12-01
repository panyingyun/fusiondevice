import { deviceRegistry } from './device-registry.js';

// Full navigation intentionally reloads the page: one controller / WebGL context.
export function mountDeviceNavigation(currentId) {
  const host=document.querySelector('.figure-heading') || document.querySelector('.topbar');
  if(!host)return;
  const nav=document.createElement('nav');nav.className='device-navigation';nav.setAttribute('aria-label','聚变装置');
  for(const [id,entry] of Object.entries(deviceRegistry)) {
    if(entry.status!=='ready')continue;
    const link=document.createElement('a');const params=new URLSearchParams(location.search);
    params.delete('m');params.set('device',id);link.href='?'+params.toString();link.textContent=entry.title;
    if(id===currentId)link.setAttribute('aria-current','page');
    nav.append(link);
  }
  host.append(nav);
}
