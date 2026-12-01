# 聚变装置 · Inkworks 交互原理页

基于 Inkworks + 本地 Three.js r169 的静态网页。默认使用 **figure**：模型居中，白底工程网格、浅灰透明线圈、墨线与编号标注。无打包步骤，无运行时 npm 依赖。

## 启动

在此目录运行：

```powershell
python serve.py 9081
```

浏览器打开 `http://localhost:9081/`。

- figure：`http://localhost:9081/?layout=figure`
- 完整工程图 sheet：`http://localhost:9081/?layout=sheet`
- 不要通过 `file://` 直接打开，ES 模块需要本地 HTTP 服务。
- 字体从 Google Fonts 加载；字体不可用时自动回退系统字体。Three.js 已本地打包，模型不依赖 CDN。

## FRC 讲解操作

- 点击 **0.0 / 0.3 / 0.6 / 1.0**，精确定位四个示意状态。
- 拖动「形成进度」立即 scrub 并暂停。
- 上一相位 / 播放暂停 / 下一相位，与进度条共用同一个驱动变量。
- 速率：0.5×、1×、2×。
- 独立开关磁场线、分离面、等离子体电流与编号标注。
- 拖动模型环绕，滚轮缩放；可启用自动环绕和重置视角。
- 点击编号标注显示部件解释；悬停也有原生提示。
- `Space` 播放暂停，`← / →` 切换相位。聚焦进度条时保留原生滑块键盘操作。
- 默认从进度 0.72 展示已反向磁结构，随后自动播放。开启系统「减少动态效果」时默认暂停。

## 物理表达与简化

这是一张**教学原理图，不是 MHD / 动理学模拟，也不表示真实装置已经实现净聚变能增益**。

1. FRC 的等离子体电流是绕线性装置轴线的**环向电流 Jφ**，产生**极向磁场 Bp**。红色箭头表示环向电流，而非极向电流。
2. 两侧 θ 箍缩段表示一种形成方式；可选 NBI 表示切向加热、驱动与维持。没有把 NBI 简单等同于 θ 箍缩形成过程。
3. 灰色圆环表示外部螺线管；闭合磁力线用实线、开放磁力线用虚线，开放线始终保留并连接两端。
4. 青色曲线表示轴对称分离面在两个子午面中的截线，淡青色体积提示其三维表面。橙色环状体积位于分离面内部。
5. 体积平均 **β ≈ 90%** 是教学设定，不是由该磁场模型自洽求解的压力，也不是某台装置的实测值。β = 等离子体压力 / 磁压。
6. 比例、几何和动画时标均为讲解而简化。循环为 **0 → 1 → 0**；回程只是可逆教学复位，不模拟真实放电衰减。

### 连续磁拓扑

所有状态只由 `state.theta` 决定。一个周期 720°，进度为：

```text
p = 1 − |((theta mod 720) / 360) − 1|
```

使用任意单位的轴对称解析磁通函数：

```text
ψ(x,r) = r² [c(p) + a(p)x² + b(p)r²]
Bx = c + ax² + 2br²
Br = −axr
```

这里 `r` 是到装置 X 轴的距离。这个构造满足磁场无散度。`c` 连续过零：正 ψ 等值线保持开放，负 ψ 等值线从零点连续生长，ψ = 0 标出分离面。它比把直线强行插值成椭圆更能保持场线含义一致，但不包含端部真实线圈场、动力学、稳定性或自洽压强平衡。

## 项目结构与多装置扩展

当前已实现 **FRC、Tokamak 托卡马克、Magnetic Mirror 磁镜与 Stellarator 仿星器**。

- 托卡马克 figure：`http://localhost:9081/?device=tokamak&layout=figure`
- 托卡马克 sheet：`http://localhost:9081/?device=tokamak&layout=sheet`
- 仿星器 figure：`http://localhost:9081/?device=stellarator&layout=figure`
- 仿星器 sheet：`http://localhost:9081/?device=stellarator&layout=sheet`
- 仿星器使用 ι=5/6–5/4 位形扫描；[模型边界与控制](src/devices/stellarator/README.md)。
- 磁镜 figure：`http://localhost:9081/?device=magnetic-mirror&layout=figure`
- 磁镜 sheet：`http://localhost:9081/?device=magnetic-mirror&layout=sheet`
- 通过页头导航切换 FRC / 托卡马克 / 磁镜 / 仿星器，保留当前布局。
- 磁镜使用 R=2–50 物理值滑块与速度空间损失锥小窗，详见 [磁镜模型说明](src/devices/magnetic-mirror/README.md)。
- 托卡马克的模型假设、磁通几何与五相位说明见 [装置说明](src/devices/tokamak/README.md)。

- `src/app/`：入口和显式装置注册表，推荐使用 `?device=frc`，兼容 `?m=frc`。
- `src/core/`：通用状态、播放控制器、进度映射与装置协议。
- `src/rendering/`：Inkworks / Three.js 渲染工具与颜色常量。
- `src/layouts/` + `styles/`：共享 figure / sheet 页面，不包含 FRC 物理公式。
- `src/devices/frc/`：独立的物理、几何、内容、figure 配置和导出入口。
- `src/devices/tokamak/`：托卡马克脉冲、单零磁面与几何。
- `src/devices/magnetic-mirror/`：轴对称磁镜、连续粒子与速度空间小窗。
- `src/devices/stellarator/`：五场周期非平面线圈、真空磁面与同步截面小窗。
- `examples/inkworks/`：引擎、泵和 starter 开发示例，与产品装置分离。
- `tests/core/`、`tests/devices/`：核心架构与装置测试。
- `tools/`：浏览器 smoke、截图、录像工具。
- `vendor/three/`：本地 Three.js r169 与 OrbitControls。

详见 [架构与完整目录](docs/architecture.md) 和 [新增装置开发指南](docs/adding-a-device.md)。

## 验证

```powershell
npm test
# 或
node --test tests/core/*.test.mjs tests/devices/*.test.mjs
```

覆盖：注册表路由、预留装置提示、装置协议、非 FRC 周期/三相位模板、共享层依赖边界，以及四个精确相位、0→1→0 连续周期、初始平直场、场线磁通守恒、分离面 ψ=0、等离子体被包裹、独立图层保持关闭、反复 scrub 的确定性、全周期坐标有限、8 个双语标注。

Inkworks 的 `tools/smoke.py` 可用于检查 sheet / figure 在 1440×900、1280×720、390×844 的播放、暂停、相位步进、速率、图层、图表 scrub 与页面错误。

## 来源与许可

- Inkworks：Moh4696/inkworks-skill，沿用其工程图渲染与交互框架；许可证见 `LICENSE`。
- Three.js：r169，MIT，见 `vendor/three/LICENSE`。

## 四装置双模式（教学 CAD）

FRC、托卡马克、磁镜与仿星器均支持 figure / sheet 中的 **原理模式 / 结构模式**：

| 装置 | 结构硬件 | 观察剖口 | 零件 / GLB |
| --- | --- | --- | --- |
| FRC | 厚壁容器、螺管绕组、对称形成段、开放偏滤器、NBI 端口与支架 | 纵向半剖 | 130 / 0.67 MB |
| 托卡马克 | 16 个 D 形 TF、CS、4 组 PF、真空室、偏滤器、端口与底座 | 80° 扇区 | 198 / 1.93 MB |
| 磁镜 | 长直螺管、强场端绕组、开放膨胀器、45° NBI 与支架 | 纵向半剖 | 136 / 0.81 MB |
| 仿星器 | 50 个非平面模块绕组、20 个辅助绕组、杜瓦与支架 | 杜瓦观察罩与前侧线圈组 | 135 / 2.21 MB |

- 首次点击结构模式时加载，随后复用；失败保留原理模型，可重试。
- 切换不重置播放、进度、相机或物理图层。剖口只隐藏预分段硬件，不裁切场线或粒子。
- 均为 **FreeCAD 原创教学模型，不是真实 FRC、ITER、GDT 或 W7-X 的 CAD**，不用于制造或工程计算。
- FRC、托卡马克与磁镜 CAD 固定。仿星器以 ι=1 为 CAD 基准，模块线圈随 ι 作连续教学形变；**真实线圈不会这样运动**。解析场不是从 CAD 绕组求解得到。
- 尚未交付 Blender 写实版本；当前双模式是“程序化原理 / CAD 结构”。未来 Blender 资产可通过同一 GLB 接口接入。

资产链：`tools/cad/` → `source-assets/<device>/`（FCStd / STEP）→ `assets/models/<device>/`（GLB / manifest / CC0 许可）。

```powershell
# 全量重建，需要 FreeCAD 1.1 的 Python 和 PATH 中的 Node.js
& 'C:/Program Files/FreeCAD 1.1/bin/python.exe' tools/cad/build_all.py
& 'C:/Program Files/FreeCAD 1.1/bin/python.exe' tools/cad/validate_assets.py
npm test
```

来源、单装置重建、节点约定与边界见 [三维资产规范](docs/model-assets.md)。
