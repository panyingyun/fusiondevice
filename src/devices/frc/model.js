import {attachStructuralHardware} from './structural.js';
import { smooth } from '../../core/math.js';
import { progressOf, parameters, betaOf } from './physics.js';
const CYAN = '#008b98', ORANGE = '#e96b38';

export function buildModel(kit, { state }) {
  const { THREE, scene, part, M, toon } = kit;
  const root = new THREE.Group(); scene.add(root);
  const field = new THREE.Group(), separatrix = new THREE.Group(), current = new THREE.Group();
  field.name = 'field'; separatrix.name = 'separatrix'; current.name = 'current';
  root.add(field, separatrix, current);
  const layers = { field: true, separatrix: true, current: true };
  const coilMat = toon('#b7c0c9', { transparent: true, opacity: .18, depthWrite: false, side: THREE.DoubleSide });
  const glassMat = new THREE.MeshBasicMaterial({ color: '#c4cbd1', transparent: true, opacity: .045, depthWrite: false, side: THREE.DoubleSide });
  const fine = new THREE.LineBasicMaterial({ color: '#414b58', transparent: true, opacity: .45 });
  const hidden = new THREE.LineDashedMaterial({ color: '#77818b', transparent: true, opacity: .32, dashSize: .075, gapSize: .055 });
  const axialRing = (r, x, material = fine) => {
    const points = Array.from({ length: 97 }, (_, i) => { const t = i / 96 * Math.PI * 2; return new THREE.Vector3(x, r * Math.cos(t), r * Math.sin(t)); });
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material); l.computeLineDistances(); root.add(l); return l;
  };
  const ringPart = (x, r, thickness, material = M.alloy) => {
    const ring = part(new THREE.TorusGeometry(r, thickness, 12, 80).rotateY(Math.PI / 2), material, { outline: false, edges: 0 });
    ring.position.x = x; root.add(ring); return ring;
  };
  // A ghost vessel keeps the closed-field region legible from every angle.
  const shellGeo = new THREE.CylinderGeometry(1.32, 1.32, 5.65, 64, 1, true).rotateZ(Math.PI / 2);
  root.add(new THREE.Mesh(shellGeo, glassMat));
  [-2.83, 2.83].forEach(x => { ringPart(x, 1.36, .075, M.steel); axialRing(1.27, x); });
  for (const angle of [Math.PI * .18, Math.PI * .82, Math.PI * 1.2, Math.PI * 1.8]) {
    const y = 1.32 * Math.cos(angle), z = 1.32 * Math.sin(angle);
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.8, y, z), new THREE.Vector3(2.8, y, z)]), hidden);
    l.computeLineDistances(); root.add(l);
  }
  [-2.44, -1.83, -1.22, -.61, 0, .61, 1.22, 1.83, 2.44].forEach(x => {
    ringPart(x, 1.49, .065, coilMat);
    axialRing(1.55, x, fine); axialRing(1.43, x, hidden);
  });
  // Symmetric theta-pinch formation sections, not NBI formation claims.
  for (const side of [-1, 1]) {
    const geo = new THREE.CylinderGeometry(1.12, 1.12, .95, 48, 1, true).rotateZ(Math.PI / 2);
    const section = new THREE.Mesh(geo, glassMat); section.position.x = side * 3.38; root.add(section);
    [3.0, 3.18, 3.4, 3.62, 3.82].forEach(x => ringPart(side * x, 1.17, .055, coilMat));
    [3.0, 3.82].forEach(x => ringPart(side * x, 1.23, .065, M.steel));
    // Open, flared divertor, with no cap obscuring the exhaust.
    const nozzleGeo = new THREE.CylinderGeometry(side < 0 ? 1.15 : .68, side < 0 ? .68 : 1.15, .84, 48, 1, true).rotateZ(Math.PI / 2);
    const nozzle = part(nozzleGeo, toon('#dbe1e6', { transparent: true, opacity: .20, side: THREE.DoubleSide, depthWrite: false }), { outline: false });
    nozzle.position.x = side * 4.29; root.add(nozzle);
    ringPart(side * 4.71, 1.15, .07, M.alloy);
    axialRing(.68, side * 3.87);
    // Light-grey supports under the vessel.
    const foot = part(new THREE.BoxGeometry(.38, .15, 1.15), M.alloy); foot.position.set(side * 2.32, -1.72, 0); root.add(foot);
    for (const z of [-.4, .4]) {
      const stem = part(new THREE.BoxGeometry(.13, .36, .13), M.steel); stem.position.set(side * 2.32, -1.49, z); root.add(stem);
    }
  }

  const hardware=new THREE.Group();hardware.name='hardware';
  for(const object of [...root.children])if(![field,separatrix,current].includes(object))hardware.add(object);
  root.add(hardware);

  // An elongated toroidal plasma volume, generated in (x, cylindrical radius).
  const positions = [], indices = [], NU = 96, NV = 32;
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
    const u = i / NU * Math.PI * 2, v = j / NV * Math.PI * 2;
    const x = 1.98 * Math.cos(v), rho = .54 + .26 * Math.sin(v);
    positions.push(x, rho * Math.cos(u), rho * Math.sin(u));
    if (i < NU && j < NV) { const n = i * (NV + 1) + j; indices.push(n, n + NV + 1, n + 1, n + 1, n + NV + 1, n + NV + 2); }
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); pg.setIndex(indices); pg.computeVertexNormals();
  const plasmaMat = new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: .23, depthWrite: false, side: THREE.DoubleSide });
  const plasma = new THREE.Mesh(pg, plasmaMat); plasma.name = 'plasma'; root.add(plasma);

  // Solovev-like, divergence-free poloidal flux in arbitrary units:
  // psi(x,r) = r虏(c + a*x虏 + b*r虏).
  // Bx = c + a*x虏 + 2*b*r虏; Br = -a*x*r.
  // c crosses zero continuously. Negative psi surfaces are born at the axis;
  // psi=0 is the separatrix. Positive contours always stay open to the ends.
  const N = 129;
  function dynamicLine(parent, color, opacity, dashed = false) {
    const mat = dashed ? new THREE.LineDashedMaterial({ color, opacity, transparent: true, dashSize: .10, gapSize: .075, depthWrite: false })
      : new THREE.LineBasicMaterial({ color, opacity, transparent: true, depthWrite: false });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const line = new THREE.Line(geo, mat); line.frustumCulled = false; parent.add(line); return line;
  }
  const openLines = [], closedLines = [], sepLines = [];
  for (const angle of [0, Math.PI / 2]) for (const side of [-1, 1]) {
    for (const psi of [.12, .36, .8, 1.35]) openLines.push({ line: dynamicLine(field, '#26313d', .40, true), angle, side, psi });
    for (const fraction of [.14, .44, .78]) closedLines.push({ line: dynamicLine(field, '#161b26', .72), angle, side, fraction });
  }
  for (const angle of [0, Math.PI / 2]) sepLines.push({ line: dynamicLine(separatrix, CYAN, .95), angle });
  const sepSurfaceGeo = new THREE.SphereGeometry(1, 48, 24);
  const sepSurface = new THREE.Mesh(sepSurfaceGeo, new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: .028, depthWrite: false }));
  separatrix.add(sepSurface);

  // Toroidal current: arrows wrap around the device's longitudinal X axis.
  const currentArrows = [];
  for (const x of [-.95, .95]) for (let j = 0; j < 5; j++) {
    const angle = j / 5 * Math.PI * 2;
    const arrow = new THREE.ArrowHelper(new THREE.Vector3(0, Math.sin(angle), -Math.cos(angle)), new THREE.Vector3(x, .62 * Math.cos(angle), .62 * Math.sin(angle)), .22, '#cc482e', .10, .065);
    arrow.line.material.transparent = arrow.cone.material.transparent = true; current.add(arrow); currentArrows.push({ arrow, x, angle });
  }
  // Optional tangential NBI. It enters near the central confinement volume.
  const nbi = new THREE.Group(); nbi.name = 'nbi'; root.add(nbi);
  const nbiBeams = [];
  for (const side of [-1, 1]) {
    const origin = new THREE.Vector3(side * 1.0, 1.55, side * 1.30);
    const target = new THREE.Vector3(side * .30, .12, side * .56), dir = target.clone().sub(origin).normalize();
    const injector = part(new THREE.BoxGeometry(.32, .4, .60), M.alloy); injector.position.copy(origin); hardware.add(injector);
    const beam = new THREE.ArrowHelper(dir, origin.clone().addScaledVector(dir, .28), 1.12, '#60788b', .16, .085); nbi.add(beam); nbiBeams.push(beam); beam.line.material.transparent = beam.cone.material.transparent = true;
  }
  const bxArrow = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(.43, .05, .05), .86, '#cc482e', .16, .09); field.add(bxArrow);
  const externalArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-.50, 1.91, 0), 1.0, '#4d6373', .16, .09); field.add(externalArrow);

  const fillLine = (line, pointFn) => {
    const attr = line.geometry.attributes.position;
    for (let i = 0; i < N; i++) { const p = pointFn(i / (N - 1)); attr.setXYZ(i, ...p); }
    attr.needsUpdate = true;
    if (line.material.isLineDashedMaterial) line.computeLineDistances();
  };
  const hardwareModes=attachStructuralHardware(kit,root,hardware);
  let lastP = -1;
  function pose(theta) {
    const p = progressOf(theta), { c, a, b } = parameters(p);
    const closed = Math.max(0, -c), fade = smooth(0, .20, closed);
    field.visible = layers.field; separatrix.visible = layers.separatrix && closed > 0; current.visible = layers.current && p > .15;
    if (Math.abs(p - lastP) < 1e-8) return;
    lastP = p;
    const length = closed > 0 ? Math.sqrt(closed / a) : .001, radius = closed > 0 ? Math.sqrt(closed / b) : .001;
    plasma.scale.set(length / 2.45, radius / 1.03, radius / 1.03);
    plasmaMat.opacity = .30 * fade; plasma.visible = closed > 0;
    for (const o of openLines) fillLine(o.line, u => {
      const x = (u * 2 - 1) * 4.73, C = c + a * x * x;
      // Cancellation-safe positive quadratic root, exact straight lines at t=0.
      const rr = b < 1e-10 ? o.psi / Math.max(C, 1e-8) : C >= 0 ? 2 * o.psi / (C + Math.sqrt(C * C + 4 * b * o.psi)) : (-C + Math.sqrt(C * C + 4 * b * o.psi)) / (2 * b);
      const r = o.side * Math.sqrt(rr); return [x, r * Math.cos(o.angle), r * Math.sin(o.angle)];
    });
    for (const o of closedLines) {
      o.line.material.opacity = .69 * fade;
      const psi = -o.fraction * closed * closed / Math.max(4 * b, 1e-8);
      const xedge = Math.sqrt(Math.max(0, (closed - Math.sqrt(-4 * b * psi)) / Math.max(a, 1e-8)));
      fillLine(o.line, u => {
        const ang = u * Math.PI * 2, x = xedge * Math.cos(ang), C = c + a * x * x;
        const discriminant = Math.sqrt(Math.max(0, C * C + 4 * b * psi));
        const rr = (-C + (Math.sin(ang) >= 0 ? 1 : -1) * discriminant) / Math.max(2 * b, 1e-8);
        const r = o.side * Math.sqrt(Math.max(0, rr)); return [x, r * Math.cos(o.angle), r * Math.sin(o.angle)];
      });
    }
    sepLines.forEach(o => {
      o.line.material.opacity = .95 * fade;
      fillLine(o.line, u => { const ang = u * Math.PI * 2; return [length * Math.cos(ang), radius * Math.sin(ang) * Math.cos(o.angle), radius * Math.sin(ang) * Math.sin(o.angle)]; });
    });
    sepSurface.scale.set(length, radius, radius);
    currentArrows.forEach(({ arrow, x, angle }) => {
      const phi = angle - theta / 360 * Math.PI * 2;
      arrow.position.set(x * length / 2.45, .62 * radius / 1.03 * Math.cos(phi), .62 * radius / 1.03 * Math.sin(phi));
      arrow.setDirection(new THREE.Vector3(0, Math.sin(phi), -Math.cos(phi)));
      arrow.line.material.opacity = arrow.cone.material.opacity = fade * .95;
    });
    bxArrow.visible = Math.abs(c) > .035;
    bxArrow.setDirection(new THREE.Vector3(c >= 0 ? 1 : -1, 0, 0));
    bxArrow.line.material.color.set(c >= 0 ? '#4d6373' : '#cc482e'); bxArrow.cone.material.color.copy(bxArrow.line.material.color);
    nbiBeams.forEach(beam => { beam.line.material.opacity = beam.cone.material.opacity = .7 * smooth(.50, .70, p); });
  }
  const label = (n, name, english, tip, point, side) => ({ n, name, english, tip, side, at: v => v.set(...(typeof point==='function'?point():point)) });
  return {
    root, pose, hardwareModes, setLayer(key, on) { layers[key] = on; if (key === 'field') field.visible = on; if (key === 'separatrix') separatrix.visible = on; if (key === 'current') current.visible = on; },
    callouts: [
      label(1, '中心约束容器', 'Confinement vessel', '透明剖视容器，让内部磁拓扑保持可见。', ()=>hardwareModes.snapshot().mode==='structural'?[-2.72,-1.32,0]:[-2.72,-.20,1.2], 'L'),
      label(2, '外部螺线管线圈', 'Solenoidal coils', '提供轴向约束场。灰色圆环是线圈，不是等离子体。', [-1.83, 1.48, .15], 'L'),
      label(3, '形成段', 'Formation sections', '两侧对称的 θ 箍缩形成段；NBI 通常用于加热与维持，见 08。', ()=>hardwareModes.snapshot().mode==='structural'?[-3.40,1.18,0]:[-3.40,.85,.65], 'L'),
      label(4, '偏滤器', 'Divertors', '两端开放场连接偏滤器，导出粒子、杂质与灰烬。', ()=>hardwareModes.snapshot().mode==='structural'?[4.68,1.17,0]:[4.68,.5,.82], 'R'),
      label(5, '等离子体环', 'Plasma toroid', '半透明橙色体积；红色箭头是绕装置轴线的环向电流 Jφ。', [-.80, .62, .35], 'L'),
      label(6, '磁场线', 'Poloidal field lines', '细实线：闭合极向磁场。虚线：连接两端的开放磁场。', [2.55, .84, .08], 'R'),
      label(7, '分离面', 'Separatrix · ψ = 0', '闭合场与开放场的边界。青色曲线是分离面在两个子午面内的截线。', [1.45, .67, .55], 'R'),
      label(8, '中性束注入器', 'Neutral beam injection', '可选的切向中性束，向中心等离子体注入能量与动量。', [1.0, 1.55, 1.30], 'R'),
    ],
    readouts: [
      { label: '形成进度', value: ({ phi }) => `${Math.round(progressOf(phi) * 100)}%` },
      { label: '轴心 B / B₀', value: ({ phi }) => parameters(progressOf(phi)).c.toFixed(2) },
      { label: '磁结构', value: ({ phi }) => parameters(progressOf(phi)).c < 0 ? { text: '闭合 + 开放', cls: 'on' } : '开放轴向场' },
      { label: '体积平均 β', value: ({ phi }) => ({ text: `≈ ${Math.round(betaOf(progressOf(phi)) * 100)}%`, cls: 'hot' }) },
    ],
  };
}
