# 多装置架构

项目仍是静态 ES modules，不引入打包器或 UI 框架。Inkworks skill 在 `.agents/skills/inkworks/`，是开发参考，不是网站运行时。

```text
FRC/
├── index.html                    # HTML、import map 和默认入口
├── serve.py                      # 本地无缓存服务器
├── src/
│   ├── app/
│   │   ├── main.js                # 启动、装置选择、错误页
│   │   └── device-registry.js     # 显式动态加载器与 planned 状态
│   ├── core/
│   │   ├── controller.js          # 状态、播放/步进/scrub、相机、标注、图表
│   │   ├── hardware-modes.js      # 硬件模式、剖口、类别与异步状态
│   │   ├── device-contract.js     # 装置边界校验
│   │   ├── device-cycle.js        # 统一进度映射入口，无特定装置公式
│   │   ├── math.js                # 无 DOM / Three.js 的纯数学
│   │   └── format.js              # 通用数值格式化
│   ├── rendering/
│   │   ├── inkworks-kit.js        # Three.js 场景、材质与几何辅助
│   │   ├── hardware-asset.js      # 共享资产挂接入口
│   │   ├── ink-asset.js           # GLB 墨线材质适配
│   │   └── palette.js             # 无 WebGL 依赖的颜色常量
│   ├── layouts/
│   │   ├── index.js               # 公共控件、sheet 结构、布局分发
│   │   ├── figure.js              # 数据驱动的 figure 模板
│   │   ├── hardware-controls.js   # 模式/剖口控件
│   │   └── html.js                # 文本转义
│   └── devices/
│       ├── frc/
│       │   ├── index.js           # 装配、默认导出
│       │   ├── physics.js         # 进度、磁通参数、相位、β
│       │   ├── model.js           # 几何、pose、图层与部件标注
│       │   ├── content.js         # 相位文案、视角、驱动、图表配置
│       │   ├── structural.js      # 结构资产入口与配置
│       │   └── presentation.js    # figure 文案、图例、方向和实时读数
│       ├── tokamak/               # 已实现；同样分离物理、几何、内容与结构入口
│       ├── magnetic-mirror/       # 已实现；含可选速度空间 panel
│       └── stellarator/           # 已实现；含同步环向截面 panel
├── styles/
│   ├── inkworks.css               # 上游基础工程图样式
│   └── figure.css                 # 共享 figure 外观与响应式样式
├── assets/models/<device>/       # 网页 GLB、来源 manifest、许可
├── source-assets/<device>/       # 可编辑 FCStd / STEP 源资产
├── vendor/three/                 # 本地第三方代码及许可证
├── examples/inkworks/             # 非产品装置：starter / engine / pump
├── tests/
│   ├── core/                     # 注册表、装置协议、通用模板与进度测试
│   └── devices/                  # 装置专属物理、几何测试
├── tools/                        # 截图、浏览器 smoke、录像、音轨工具
│   └── cad/                      # 参数化实体生成、采样和有效性验证
├── docs/                         # 架构、接入约定
└── artifacts/                    # 忽略提交的测试/截图输出
```

## 依赖方向

- `app → registry → devices/<id>/index.js`，按需载入选中的装置。
- `app → core/controller → layouts + rendering`。
- 装置只依赖纯工具、颜色常量和自己目录内的模块；Three.js 通过 `build(kit, api)` 注入。
- **core / layouts / rendering 不导入任何 devices 实现**，新增装置不应该修改公共播放控制器。
- 物理函数不依赖 DOM 或 WebGL，Node 测试可以直接导入生产模块。几何测试使用本地 Three.js，不再替换源码字符串。

## 路由与兼容

- 页头导航可在已实现的 FRC / Tokamak / Magnetic Mirror / Stellarator 间切换，保持布局参数。
- 默认 `/` 是 FRC，`?device=frc` 为推荐入口。
- 保留 `?m=frc`，以及 `?m=examples/engine` 等开发示例旧入口。
- `?device=` 优先于 `?m=`。只允许显式注册的 loader，URL 不直接拼成模块路径。
- `?layout=figure|sheet` 独立选择布局；figure 的布局切换链接保留装置参数。
- 预留装置返回“尚未实现”的说明，不自动展示另一个装置冒充目标。
- 保留 `window.__sheet` 与原 DOM 控件 ID，截图、录像和 smoke 工具仍可使用。
- 本轮不做页内热切换。切换装置通过 URL 重新加载；若以后做 SPA 切换，先增加控制器、事件监听器和 GPU 资源的销毁生命周期。

## 样式与资源

共享布局不得写特定装置公式或文案。仅 FRC 使用的文案/读数放 `presentation.js`。
当前没有必要建立空 CSS 层。将来确有装置专属 CSS 时，放在装置目录、通过入口明确加载，并用 `body[data-device="<id>"]` 限定作用域。
大型纹理、图标等建议放 `assets/devices/<id>/`；不要改动 `vendor/` 来适配装置。

## 可选装置内嵌窗与物理量滑块

- `device.panel.markup()` 返回受信任的本地容器 HTML，使用 `id="devicePanel"`。
- `device.panel.mount(host, {kit,api})` 返回可选的 `update(state)`，由公共动画循环调用。
- 内嵌窗不得自行启动动画时钟；三维模型和内嵌窗均由同一个 theta 派生。
- `figure.progressControl={min,max,step}` 将归一化 p 映射到滑块实际值；默认仍为 0–1。
- `figure.progressFormat(p)` 与 `sampleFormat(p)` 分别格式化实时值及精确相位按钮。
- 磁镜使用 R=2+48p；其他装置原有进度/键盘语义保持不变。

## 可选硬件双模式（四装置共用）

`core/hardware-modes.js` 只负责硬件可见性、加载状态与观察剖口；不访问驱动、图层、相机或播放状态。设备通过 `presentationModes` 配置文案与选项，并在模型返回 `hardwareModes` 接口。共享布局不引用具体设备实现。

`rendering/hardware-asset.js` 统一挂接原理/结构根节点与延迟加载；设备提供 URL、配色和可选 prepare hook。`rendering/ink-asset.js` 负责自包含 GLB 的本地加载和墨线材质适配。`layouts/hardware-controls.js` 提供 figure/sheet 共用模式按钮，控制器订阅状态并显示加载、失败回退和重试提示。

CAD 源文件置于 `source-assets/<device>/`，生成脚本置于 `tools/cad/`，运行时资产置于 `assets/models/<device>/`。四装置均已接入；未来装置没有结构资产时不显示模式按钮。

`hardwareModes.setCategory(key,on)` 将类别开关与剖口叠加，保持异步加载前后的图层选择。仿星器在设备 `structural.js` 内绑定基准路径、随 ι 连续教学形变，公共控制器不含此公式。真实线圈不运动；磁场仍来自独立解析模型。详见 `model-assets.md`。
