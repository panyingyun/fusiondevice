import { esc } from './html.js';

export function hardwareControls(mech){
  const config=mech.presentationModes;
  if(!config)return '';
  return `<div class="hardware-controls">
    <div class="hardware-options"><div class="hardware-seg" role="group" aria-label="模型模式">${config.options.map(option=>`<button type="button" data-hardware-mode="${esc(option.key)}" aria-pressed="${option.key===config.default}">${esc(option.label)}</button>`).join('')}</div>
    <button type="button" id="hardwareCutaway" class="hardware-cutaway" aria-pressed="true" hidden>${esc(config.cutawayLabel)}</button></div>
    <span id="hardwareStatus" class="hardware-status" role="status" aria-live="polite">${esc(config.notes[config.default])}</span>
  </div>`;
}
