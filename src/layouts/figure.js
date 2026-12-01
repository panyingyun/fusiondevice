import { hardwareControls } from './hardware-controls.js';
import { esc } from './html.js';
import { progressOf, phaseSamplesOf, controlRange, controlValue, progressLabel, sampleLabel } from '../core/device-cycle.js';

export function figureMarkup({ mech, state = { mech: {} }, m, P, stage, layerBtns, speeds, transport }) {
  const f = mech.figure || {};
  const range = controlRange(mech);
  const start = progressOf(mech, mech.start ?? 0);
  const samples = phaseSamplesOf(mech, state);
  const params = new URLSearchParams(globalThis.location?.search || '');
  params.set('layout', 'sheet');
  const sheetHref = '?' + params.toString();
  return `
    <div class="card" aria-hidden="true"></div>
    ${stage}
    <main class="fig">
      <header class="fig-head">
        <div class="figure-heading">
          <div class="eyebrow"><span class="fig-index">${esc(m.fig || 'FIG. 01')}</span> ${esc(f.category || 'MECHANISM')} <span class="revision">/ ${esc(f.revision || m.titleBlock?.dwg || mech.id)}</span></div>
          <h1>${m.title}</h1>
          <p class="figure-subtitle">${esc(f.subtitle || m.lede || '')}</p>
        </div>
        <div class="figure-settings">
          ${hardwareControls(mech)}
          
          <div class="toggles" role="group" aria-label="可见图层">${layerBtns}</div>
          <div class="figure-utilities"><a class="layout-link" href="${esc(sheetHref)}" title="切换到完整工程图布局">完整工程图 ↗</a><button type="button" class="view-reset" id="resetView">重置视角 ↺</button></div>
        </div>
      </header>
      <div class="figure-topline"><div class="status"><span class="status-dot"></span><b id="statusPlay">运行中</b><span class="status-divider">/</span><span id="statusSpeed">1× 演示速率</span></div><span class="drawing-label">${esc(f.drawingLabel || '非比例示意')}</span></div>
      <section class="figure-annotation" aria-label="模型说明">
        <div class="model-caption">${esc(f.modelCaption || '')} <span>${esc(f.modelSymbol || '')}</span></div>
        <div class="model-legend">${(f.legend || []).map(item => `<span><i class="legend-${esc(item.kind)}"></i>${esc(item.label)}</span>`).join('')}</div>
        <p id="partDetail" class="part-detail" hidden></p>
      </section>
      <footer class="fig-foot">
        <div class="phase-explanation"><div class="phase-copy"><span class="phase-kicker">当前相位 <span id="cycleDirection">${esc(f.direction?.(mech.start ?? 0) || '')}</span></span><h2 id="chipPhase">${esc(P[0].name)}</h2><p id="figurePhaseText"></p></div>
          ${mech.panel?.markup() || ''}<dl class="figure-readouts">${(f.readouts || []).map((r,k) => `<div><dt>${esc(r.label)}${r.hint ? ` <span title="${esc(r.hint)}">ⓘ</span>` : ''}</dt><dd ${r.id ? `id="${esc(r.id)}"` : ''} data-figure-readout="${k}"></dd></div>`).join('')}</dl></div>
        <div class="formation-timeline">
          <div class="timeline-label"><label for="progress">${esc(f.progressLabel || '周期进度')}</label><output id="progressValue" for="progress">${esc(progressLabel(mech,start))}</output></div>
          <div class="timeline-track"><input type="range" id="progress" min="${range.min}" max="${range.max}" step="${range.step}" value="${controlValue(mech,start)}" aria-label="${esc(f.progressLabel || '周期进度')}"><div class="phase-stops">${P.map((p,k) => `<button type="button" class="phase-stop" data-phase="${k}" style="--phase-color:${p.color};--stop:${progressOf(mech, samples[k]) * 100}%" aria-pressed="false"><span class="stop-dot"></span><span class="stop-value">${esc(sampleLabel(mech,progressOf(mech, samples[k])))}</span><span class="stop-name">${esc(p.list || p.name)}</span></button>`).join('')}</div></div>
        </div>
        <div class="control-strip"><div class="playback-controls">${transport}<span class="control-rule"></span><div class="seg" id="slowSeg" role="group" aria-label="演示速率">${speeds}</div></div><span class="interaction-hint">拖动模型环绕 · 滚轮缩放 <kbd>Space</kbd> 播放 <kbd>← →</kbd> 切换相位</span></div>
        <div class="figure-notes"><span>${esc(f.note || '原理示意，非比例模型。')}</span><span>${esc(f.relation || '')} <span class="notes-divider">/</span> INKWORKS</span></div>
        <div hidden><input id="drive" type="range" min="0" max="100"><span id="driveVal"></span></div>
      </footer>
    </main>`;
}

