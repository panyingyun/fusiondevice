import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { deviceRegistry, loadDevice, resolveDeviceId } from '../../src/app/device-registry.js';
import { validateDevice } from '../../src/core/device-contract.js';
import { progressOf, thetaFromProgress, phaseSamplesOf } from '../../src/core/device-cycle.js';
import { figureMarkup } from '../../src/layouts/figure.js';
import frc from '../../src/devices/frc/index.js';

// Deliberately not a 720°/four-phase FRC. This tests the extension boundary.
const sample = {
  ...frc, id: 'test-device', cycle: 100, start: 25,
  meta: { ...frc.meta, title: 'Test device', fig: 'FIG. TEST', lede: 'Generic model', titleBlock: { dwg: 'TEST' } },
  phases: ['A','B','C'].map(name => ({name, text: name, color: '#333'})),
  phaseSamples: [0, 25, 75], bounds: () => [0,25,75],
  progress: undefined, thetaFromProgress: undefined, phaseAt: undefined, figure: undefined,
};

test('default and legacy URLs resolve without arbitrary imports', async () => {
  assert.equal(resolveDeviceId(''), 'frc');
  assert.equal(resolveDeviceId('?m=frc'), 'frc');
  assert.equal(resolveDeviceId('?device=tokamak&m=frc'), 'tokamak');
  assert.equal((await loadDevice('frc')).id, 'frc');
  for (const id of ['../frc', 'constructor', '__proto__', 'unknown']) {
    await assert.rejects(loadDevice(id), {code: 'unknown'});
  }
});
test('all four fusion devices have explicit working loaders', async () => {
  assert.deepEqual(Object.keys(deviceRegistry), ['frc','tokamak','magnetic-mirror','stellarator']);
  for (const id of Object.keys(deviceRegistry)) {
    assert.equal(deviceRegistry[id].status, 'ready');
    assert.equal((await loadDevice(id)).id, id);
  }
});
test('device contract fails early on malformed definitions', () => {
  assert.equal(validateDevice(frc), frc);
  assert.equal(validateDevice(sample), sample);
  assert.throws(() => validateDevice({...frc, cycle: 0}), /cycle/);
  assert.throws(() => validateDevice({...frc, thetaFromProgress: undefined}), /thetaFromProgress/);
  assert.throws(() => validateDevice({...frc, phaseSamples: [0]}), /phaseSamples/);
  assert.throws(() => validateDevice({...frc, build: null}), /build/);
});
test('shared timeline supports linear, reciprocal and non-360-degree drivers', () => {
  assert.equal(progressOf(sample, 25), .25);
  assert.equal(thetaFromProgress(sample, .75), 75);
  assert.ok(thetaFromProgress(sample, 1) < 100);
  assert.deepEqual(phaseSamplesOf(sample), [0,25,75]);
  assert.deepEqual(phaseSamplesOf({...sample,phaseSamples:undefined}), [0,25,75]);
  for (const p of [0,.3,.6,1]) assert.ok(Math.abs(progressOf(frc,thetaFromProgress(frc,p))-p) < 1e-12);
  assert.equal(thetaFromProgress(frc,1),360);
});
test('figure supports three phases and contains no implicit FRC content', () => {
  const html = figureMarkup({mech:sample,m:sample.meta,P:sample.phases,stage:'',layerBtns:'',speeds:'',transport:''});
  assert.equal((html.match(/class="phase-stop"/g)||[]).length,3);
  assert.match(html,/--stop:25%/); assert.match(html,/--stop:75%/);
  assert.match(html,/周期进度/); assert.doesNotMatch(html,/FRC|分离面|轴心|betaValue|NaN|undefined/);
});
test('FRC figure readouts reuse physics rather than duplicated UI formulas', () => {
  assert.equal(frc.figure.readouts[0].value({theta:0}), '1.00');
  assert.equal(frc.figure.readouts[0].value({theta:360}), '-1.25');
  assert.equal(frc.figure.readouts[1].value({theta:360}), '≈ 90%');
});
test('shared layers never import a device implementation', async () => {
  for (const folder of ['core','layouts','rendering']) {
    for (const file of await readdir(new URL(`../../src/${folder}/`,import.meta.url))) {
      if (!file.endsWith('.js')) continue;
      const source = await readFile(new URL(`../../src/${folder}/${file}`,import.meta.url),'utf8');
      assert.doesNotMatch(source, /from\s+['"][^'"]*devices\//, `${folder}/${file}`);
    }
  }
});

test('dynamic phase bounds receive device state during figure construction', () => {
  const device = {...sample, phaseSamples: undefined, bounds: state => [0,25,state.mech.boundary ?? 75]};
  const html = figureMarkup({mech:device,state:{mech:{boundary:80}},m:device.meta,P:device.phases,stage:'',layerBtns:'',speeds:'',transport:''});
  assert.match(html,/--stop:80%/);
});
