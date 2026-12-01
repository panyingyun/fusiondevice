import { ratioOf,lossAngle,lossAngleDegrees,PITCHES,D2R } from './physics.js';
export const panel={
  markup:()=>'<aside id="devicePanel" class="mirror-panel" aria-label="速度空间损失锥与镜比指示器"></aside>',
  mount(host){
    host.innerHTML=`<header><button type="button" class="inset-label" id="coneHelp" title="速度空间，不是装置中的实体锥体"><b>08</b> 速度空间 · 中心 B₀</button><span>v⊥ / v∥</span></header>
      <div class="cone-frame"><svg viewBox="0 0 300 138" class="cone-svg" role="img" aria-label="中心磁场处的双向损失锥，锥轴沿磁力线，红色锥内逃逸，蓝色锥外反射">
        <path d="M20 72H282M150 128V9" class="velocity-axis"/><path d="M276 69L282 72L276 75M147 15L150 9L153 15" class="velocity-axis"/>
        <text x="264" y="87">v∥</text><text x="156" y="17">v⊥</text><text x="21" y="87">−B₀</text><text x="243" y="101">+B₀ →</text>
        <ellipse cx="150" cy="72" rx="113" ry="59" class="speed-shell"/>
        <g class="loss-graphic"><path id="coneRight" class="cone-fill"/><path id="coneLeft" class="cone-fill"/>
        <ellipse id="coneRimRight" class="cone-rim"/><ellipse id="coneRimLeft" class="cone-rim"/>
        <path id="coneAngle" class="angle-arc"/><text id="coneAngleLabel" x="185" y="63">θc</text>
        ${PITCHES.map((a,i)=>`<circle data-pitch="${a}" class="velocity-dot" r="3"><title>投掷角 ${a}°</title></circle><circle data-pitch="${a}" data-side="negative" class="velocity-dot" r="3"><title>反向投掷角 ${a}°</title></circle>`).join('')}</g>
        <circle cx="150" cy="72" r="2" fill="#52646c"/>
      </svg><span class="cone-hidden" hidden>损失锥显示已关闭</span></div>
      <div class="cone-bottom"><button type="button" id="ratioHelp" class="inset-label" title="R = Bₘ/B₀；拖动下方镜比滑块"><b>10</b> <span id="insetRatio">R = 10</span></button><span id="insetAngle">θc = 18.4°</span></div>
      <p class="mirror-help" id="mirrorHelp">锥体投影：锥内逃逸 / 锥外反射；颜色非比例。</p>`;
    const $=id=>host.querySelector('#'+id),graphic=host.querySelector('.loss-graphic');
    $('coneHelp').addEventListener('click',()=>{$('mirrorHelp').textContent='08 · 中心 B₀ 处的速度空间。双锥轴沿 ±B；不是实空间中的锥形装置。';});
    $('ratioHelp').addEventListener('click',()=>{$('mirrorHelp').textContent='10 · θc = asin(1/√R)。下方 R 滑块实时改变锥角；端损失并未消失。';});
    return {update(state){
      const R=ratioOf(state.theta),angle=lossAngle(R),dx=113*Math.cos(angle),dy=59*Math.sin(angle),rim=.18*dy;
      const on=state.layers.lossCone!==false;graphic.style.visibility=on?'visible':'hidden';host.querySelector('.cone-hidden').hidden=on;
      for(const [side,word] of [[1,'Right'],[-1,'Left']]){
        const x=150+side*dx;
        $("cone"+word).setAttribute('d',`M150 72L${x} ${72-dy}A${rim} ${dy} 0 0 ${side>0?1:0} ${x} ${72+dy}Z`);
        const ellipse=$('coneRim'+word);ellipse.setAttribute('cx',x);ellipse.setAttribute('cy',72);ellipse.setAttribute('rx',rim);ellipse.setAttribute('ry',dy);
      }
      const endX=150+34*Math.cos(angle),endY=72-34*Math.sin(angle);
      $('coneAngle').setAttribute('d',`M184 72A34 34 0 0 0 ${endX} ${endY}`);
      $('coneAngleLabel').setAttribute('y',Math.max(26,endY-5));
      for(const dot of host.querySelectorAll('.velocity-dot')){
        const pitch=Number(dot.dataset.pitch),a=pitch*D2R,side=dot.dataset.side?-1:1;
        dot.setAttribute('cx',150+side*113*Math.cos(a));dot.setAttribute('cy',72-59*Math.sin(a));
        dot.setAttribute('fill',pitch<lossAngleDegrees(R)?'#d95848':'#28779c');
      }
      $('insetRatio').textContent=`R = ${R.toFixed(1)}`;$('insetAngle').textContent=`θc = ${lossAngleDegrees(R).toFixed(1)}°`;
    }};
  },
};
