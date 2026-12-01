# 新增一个聚变装置

FRC、`tokamak`（托卡马克）、`magnetic-mirror`（磁镜）与 `stellarator`（仿星器）均已实现，可作为接入范例。后两者展示物理量滑块与可选内嵌 panel。

## 1. 独立实现，不复制 FRC 的公共壳

在对应目录建立与 FRC 一致的五个模块：

```js
// src/devices/<id>/index.js
import { content } from './content.js';
import { figure } from './presentation.js';
import { buildModel } from './model.js';
export default { ...content, figure, build: buildModel };
```

`physics.js` 只定义数学/运动学。`model.js` 中 `buildModel(kit, api)` 构建几何并返回：

| 字段 | 约定 |
| --- | --- |
| `root` | Three.Group，装置根节点 |
| `pose(theta, dt, state)` | 更新几何；可拖动的状态只由 theta 推导；无自行启动的动画循环 |
| `setLayer(key, on)` | 可选，应用独立图层可见性 |
| `callouts` | 编号标注：`n, name, english, tip, side, at(vector)` |
| `readouts` | sheet 实时读数：`label, value({phi, i, s, phase, api})`；返回字符串或 `{text, cls}` |

`kit` 提供 `THREE, scene, part, ghost, M, toon` 等 Inkworks 工具；`api` 提供 `state, phaseOf, phiOf, bounds, cycle`。完整渲染 API 可参考已安装 skill 的 `references/mechanism-api.md`。

## 2. 配置驱动，不假设所有装置都是 FRC

`content.js` 导出：

- `id`：与注册表一致。
- `meta`：`title`（受信任的本地 HTML）、`pageTitle, fig, caption, lede, titleBlock, alt, layout`。
- `cycle`、`start`：驱动周期和初始角度。
- `phases`：每相位的 `name, nick, list, color, text`；可选 `key, short`。
- `instances`：`count, label, short, offset`。
- `driver`：`input, inputLabel, target(input), degPerSec(rate)`；可选 `start, inertia, inputFormat, inputHint`。
- `speeds`、`speed`：播放倍率的分母（2 表示 0.5×，1 表示 1×）。
- `view`：`target, dir, radius, radiusFigure, radiusCompact, box, minDist, maxDist`，按模型边界调整。
- `layers`：`{key, label, on}` 数组；key 在该装置中唯一。
- `gauge, plot, chart`：可选的 sheet 仪表与图表配置。

默认进度是 `theta mod cycle / cycle`。若有往复、非线性或形成过程，**必须成对提供**：

```js
progress: theta => /* 0..1 */,
thetaFromProgress: p => /* scrub 所在分支的驱动角度 */,
phaseAt: theta => /* 相位下标，可选 */,
phaseSamples: [/* 每相位一个精确角度，0 <= angle < cycle */],
```

`phaseSamples` 用于精确相位跳转；常规循环可省略，使用 `bounds(state)` 或等分边界。往复周期可用 `chartSegments` 指明图表中正程/回程的相位。FRC 的 720°、四相位、β 公式不属于公共协议。

## 3. 定义 figure 展示数据

`presentation.js` 导出 `figure`，不复制 HTML：

```js
export const figure = {
  category: 'MAGNETIC CONFINEMENT', revision: 'DEVICE-001',
  subtitle: '一句话机制说明', drawingLabel: '非比例示意',
  modelCaption: '模型说明', modelSymbol: '',
  legend: [{kind: 'line', label: '磁场线'}],
  progressLabel: '周期进度',
  direction: theta => '当前过程',
  readouts: [{label: '示例量', value: state => '由物理函数计算'}],
  note: '明确模型的简化与限制', relation: '机制关系',
};
```

图例可用 `line / dashed / cyan / plasma`。读数可带 `hint`；`id` 可选，通常不需要；读取的是完整 state，与 sheet 读数上下文不同。物理公式只存在于 `physics.js`，不要再在模板中计算。建议 2 个 figure 读数以保持当前紧凑布局。

## 4. 注册为可用

在 `src/app/device-registry.js` 中替换已有 `planned` 项，例如：

```js
stellarator: {
  title: '仿星器', status: 'ready',
  load: () => import('../devices/stellarator/index.js'),
},
```

此后使用 `?device=stellarator&layout=figure`。不要把未完成装置先标记为 `ready`。

## 5. 验证

1. 在 `tests/devices/<id>.test.mjs` 中直接导入生产模块，验证相位、确定性、有限坐标、图层和标注。
2. `npm test` 同时运行核心架构和所有装置测试。
3. 启动本地服务器，在 figure / sheet 的 1440×900、1280×720、390×844 检查视角与标签。
4. 验证暂停、播放、上一/下一相位、鼠标/键盘 scrub、所有图层和环绕。
5. 现有自动化工具可继续使用（需要 Python Playwright 及浏览器）：

```powershell
.\.venv\Scripts\python.exe tools/smoke.py --browser chromium --url "http://localhost:9081/?device=tokamak"
```

不要为接入新装置修改 `core/controller.js` 或复制一份独立播放循环。如果共享层确实缺少能力，先定义中性 hook 并添加核心测试。

### 可选结构资产

新增装置的原理模型稳定后再接入 `presentationModes`，复用 `core/hardware-modes.js`，不要另起一套播放状态。结构硬件必须对齐已有物理坐标，动态场线、粒子和等离子体仍由 `pose()` 驱动。源 CAD / Blender 文件与运行时 GLB 分开保存，并用 manifest 说明来源、许可、单位与示意边界。具体流程见 `model-assets.md` 和四装置的 `structural.js`。


推荐共享挂接函数，勿重复实现异步状态机：

```js
import {attachHardwareAsset} from '../../rendering/hardware-asset.js';
const hardwareModes = attachHardwareAsset(kit, root, principleHardware, {
  url: new URL('../../../assets/models/<id>/structural.glb', import.meta.url),
  palette: {vessel: '#e4e9ea'},
  // prepare(asset) 可绑定设备元数据，不得新建播放循环。
});
// buildModel 返回 hardwareModes；setLayer 同步需要开关的 CAD 类别：
hardwareModes.setCategory('injector', on);
```

在 `index.js` 导出 `presentationModes`，配置 options、notes、cutawayLabel。原理硬件放入独立 Group，物理对象留在组外。GLB extras 写入类别与 cutaway，关闭剖口不能把用户关掉的类别重新打开。

自定义几何由设备负责：仿星器的 prepare 绑定基准路径，pose(ι) 更新复用缓冲。这是说明清楚的教学例外，不可把固定线圈描述成真实运动机构。常规设备 CAD 静态。测试覆盖加载中 scrub、反向 scrub、类别保持与装配恢复。
