import { hardwareControls } from './hardware-controls.js';
import { figureMarkup } from './figure.js';
import { esc } from './html.js';
import { speedLabel } from '../core/format.js';
const ICON = {
  prev: '<svg viewBox="0 0 24 24"><path d="M6 5v14M19 5 9 12l10 7z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M18 5v14M5 5l10 7-10 7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" class="i-pause"><path d="M8 5v14M16 5v14"/></svg>',
  play: '<svg viewBox="0 0 24 24" class="i-play"><path d="M7 5l12 7-12 7z"/></svg>',
};

export function buildDom(mech, figure, state) {
  const m = mech.meta, P = mech.phases, N = mech.instances.count;
  const layerBtns = [...(mech.layers || []), { key: 'callouts', label: '编号标注', on: true }, { key: 'orbit', label: '自动环绕', on: false }]
    .map((l) => `<button class="tog${l.on !== false ? ' on' : ''}" data-layer="${l.key}" aria-pressed="${l.on !== false}">${esc(l.label)}</button>`).join('');
  const speeds = mech.speeds.map((s) => `<button data-s="${s}"${s === (mech.speed ?? mech.speeds[1] ?? mech.speeds[0]) ? ' class="on"' : ''}>${speedLabel(s)}</button>`).join('');
  const focusSeg = N > 1
    ? `<div class="seg seg-mini" id="focusSeg" role="group" aria-label="Follow ${esc(mech.instances.label.toLowerCase())}">${Array.from({ length: N }, (_, i) => `<button data-c="${i}"${i ? '' : ' class="on"'}>${i + 1}</button>`).join('')}</div>`
    : '';
  const transport = `<div class="transport">
      <button class="tbtn" id="prevBtn" title="上一相位" aria-label="上一相位">${ICON.prev}</button>
      <button class="tbtn play" id="playBtn" aria-label="Pause">${ICON.pause}${ICON.play}</button>
      <button class="tbtn" id="nextBtn" title="下一相位" aria-label="下一相位">${ICON.next}</button>
    </div>`;
  const D = mech.driver;
  const actions = (mech.actions || []).map((a, k) => `<button class="act" id="act${k}" type="button">${esc(a.label)}</button>`).join('');
  const stage = `<div class="stage" id="stage"><canvas id="gl" aria-label="${esc(m.alt || 'Interactive 3D model')}"></canvas><svg class="leaders" id="leaders"></svg><div class="callouts" id="callouts"></div></div>`;

  if (figure) {
    document.body.insertAdjacentHTML('afterbegin', figureMarkup({ mech, state, m, P, stage, layerBtns, speeds, transport }));
    return;
  }

  const zones = (n, l) => Array.from({ length: n }, (_, i) => `<span>${l ? String.fromCharCode(65 + i) : i + 1}</span>`).join('');
  document.body.insertAdjacentHTML('afterbegin', `
    <div class="sheet" aria-hidden="true">
      <div class="zones zones-top">${zones(8)}</div><div class="zones zones-bottom">${zones(8)}</div>
      <div class="zones zones-left">${zones(5, 1)}</div><div class="zones zones-right">${zones(5, 1)}</div>
    </div>
    ${stage}
    <main class="layout">
      <header class="topbar">
        <div class="fig-tag"><b>${esc(m.fig)}</b><span>${esc(m.caption)}</span></div>
        ${hardwareControls(mech)}
        <div class="toggles" role="group" aria-label="Layers"><span class="lbl">Show</span>${layerBtns}</div>
      </header>
      <section class="masthead"><h1>${m.title}</h1><p class="lede">${esc(m.lede)}</p></section>
      <section class="block phase-panel" aria-live="polite">
        <div class="block-head"><span class="ph-n">A</span><span>${esc(mech.instances.label)}</span>${focusSeg}</div>
        <div class="phase-now">
          <div class="phase-num" id="phaseNum">01</div>
          <div><div class="phase-name" id="phaseName">${esc(P[0].name)}</div><div class="phase-nick" id="phaseNick"></div></div>
        </div>
        <p class="phase-text" id="phaseText"></p>
        <ol class="phase-list" id="phaseList" style="grid-template-columns: repeat(${P.length}, 1fr)">
          ${P.map((p, k) => `<li data-s="${k}" title="${esc(p.name)}"><i style="background:${p.color}"></i>${esc(p.list || p.nick)}</li>`).join('')}
        </ol>
        <dl class="readout" id="readout"></dl>
      </section>
      <section class="block instr-panel">
        <div class="block-head"><span class="ph-n">B</span><span>Instruments</span></div>
        ${mech.panel?.markup() || ''}
        ${mech.gauge ? `<div class="gauge-wrap"><svg class="gauge" id="gauge" viewBox="0 0 200 150"></svg><div class="gauge-read"><b id="gaugeVal"></b><span>${esc(mech.gauge.unit)}</span></div></div>` : ''}
        <div class="ctrl">
          <div class="ctrl-row"><label for="drive">${esc(D.inputLabel)}</label><span id="driveVal"></span></div>
          <input type="range" id="drive" min="0" max="100">
          ${D.inputHint ? `<p class="hint">${esc(D.inputHint)}</p>` : ''}
        </div>
        <div class="ctrl">
          <div class="ctrl-row"><label>Slow motion</label><span id="slowVal">${speedLabel(mech.speed ?? mech.speeds[0])} speed</span></div>
          <div class="seg seg-wide" id="slowSeg">${speeds}</div>
        </div>
        ${mech.plot ? `<div class="plot-box"><div class="plot-head"><span>${esc(mech.plot.label)}</span>${N > 1 ? `<span class="plot-sub">${esc(mech.instances.short.toLowerCase())} <b id="plotInst">1</b></span>` : ''}</div><canvas id="plot" width="560" height="300"></canvas></div>` : ''}
        ${actions ? transport.replace('</div>', `<span class="acts">${actions}</span></div>`) : transport}
        <div class="title-block" aria-label="Drawing information">
          <div class="tb-main"><span>Title</span><b>${esc(m.titleBlock.title)}</b></div>
          <div class="tb-grid">
            <div><span>Dwg no.</span><b>${esc(m.titleBlock.dwg)}</b></div>
            <div><span>Scale</span><b>${esc(m.titleBlock.scale || 'NTS')}</b></div>
            <div><span>Sheet</span><b>1 / 1</b></div>
          </div>
        </div>
      </section>
      <section class="block chart-panel" style="--rows:${N}">
        <div class="block-head"><span class="ph-n">C</span><span>${esc(mech.chart?.label || 'Cycle chart')}</span>
          <ul class="key" aria-label="Key">${P.map((p) => `<li><i style="background:${p.color}"></i>${esc(p.key || p.name)}</li>`).join('')}</ul>
        </div>
        <canvas id="chart"></canvas>
        ${mech.chart?.note ? `<p class="chart-note">${esc(mech.chart.note)}</p>` : ''}
      </section>
    </main>`);
}
