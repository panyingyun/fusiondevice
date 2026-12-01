import {iotaOf,sectionPhi,sectionBlend,sectionPath,windingLabel,D2R} from './physics.js';
export const panel={
  markup:()=>'<aside id="devicePanel" class="stellarator-panel" aria-label="环向截面演化与旋转变换仪表"></aside>',
  mount(host){
    host.innerHTML=`<header><button type="button" class="inset-label" id="sectionHelp"><b>07</b> 环向截面 · R–Z</button><span id="sectionPhi">φ = 72°</span></header>
      <div class="stellarator-section"><svg viewBox="0 0 300 136" role="img" aria-label="与主模型青色切线同步的豆形至三角形截面">
        <path d="M34 68H267M150 125V10" class="velocity-axis"/><text x="265" y="81">R</text><text x="156" y="15">Z</text>
        <path id="sectionOuter" class="section-contour outer"/><path id="sectionMiddle" class="section-contour middle"/><path id="sectionInner" class="section-contour inner"/>
        <circle cx="150" cy="68" r="2" fill="#374851"/>
      </svg><div class="section-caption"><span>豆形</span><span class="morph-track"><i id="morphMarker"></i></span><span>三角形</span></div></div>
      <div class="stellarator-inset-gauge"><button type="button" class="inset-label" id="iotaHelp"><b>08</b> <span id="insetIota">ι = 1.000</span></button><span>真空场 · Iₚ = 0</span></div>
      <p id="windingValue" class="winding-value"></p><p id="stellaratorHelp" class="stellarator-help">φ 随演示扫描；青色截线定位主图中的同一切面。</p>`;
    const $=id=>host.querySelector('#'+id);
    $('sectionHelp').addEventListener('click',()=>{$('stellaratorHelp').textContent='07 · 截面相对磁轴居中。φ 是环向位置，非旋转变换；豆形与三角形在五个场周期内平滑演化。';});
    $('iotaHelp').addEventListener('click',()=>{$('stellaratorHelp').textContent='08 · ι = 极向圈数 / 环向圈数。显示外层值；真实配置通过线圈电流调整，而非弯动线圈。';});
    return {update(state){
      const iota=iotaOf(state.theta),phi=sectionPhi(state.theta);host.hidden=state.layers.section===false;
      $('sectionPhi').textContent=`φ = ${(phi/D2R).toFixed(0)}°`;
      for(const [id,rho] of [['sectionOuter',1],['sectionMiddle',.76],['sectionInner',.52]])$(id).setAttribute('d',sectionPath(phi,iota,rho));
      $('morphMarker').style.left=`${sectionBlend(phi)*100}%`;
      $('insetIota').textContent=`ι = ${iota.toFixed(3)}`;$('windingValue').textContent=windingLabel(iota);
    }};
  },
};
