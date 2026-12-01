# 三维资产与双模式规范

## 当前实现与边界

四装置均提供 `原理 / 结构` 硬件呈现，figure 与 sheet 共用。物理对象只有一套，不随模式重新生成。结构模式默认打开观察剖口，可关闭看完整装配。

使用 FreeCAD 1.1 生成原创教学实体，不是真实 FRC、ITER、GDT 或 W7-X 工程 CAD，不保证工程尺寸、强度、冷却或制造精度。GLB 与源 CAD 为 CC0-1.0，第三方 Three.js 保留 MIT。当前没有 Blender 写实版本；模式名不意味着 Blender/CAD 各有一份交付。

| 装置 | 零件 | 三角形 | GLB 字节 | 剖口 |
| --- | ---: | ---: | ---: | --- |
| FRC | 130 | 33,296 | 670,640 | 前侧纵向半剖，形成段和偏滤器对称，端部开放 |
| Tokamak | 198 | 101,436 | 1,931,092 | 80° 硬件扇区，剖面保留实体壁厚 |
| Magnetic Mirror | 136 | 41,080 | 813,780 | 前侧纵向半剖，轴对称强场端与开放膨胀器 |
| Stellarator | 135 | 118,658 | 2,211,540 | 上部杜瓦及前侧模块线圈组观察开口 |

剖口是预分段硬件的可见性切换，不是任意角度裁切，不切断场线或粒子路径。关闭恢复装配。

## 目录与责任

```text
tools/cad/cad_common.py               公共实体、网格与元数据导出
tools/cad/build_tokamak.py            托卡马克参数化实体
tools/cad/build_linear.py             FRC / 磁镜实体
tools/cad/sample_stellarator.mjs      采样生产物理函数的绕组路径
tools/cad/build_stellarator.py        非平面闭合绕组与杜瓦
tools/cad/build_all.py                全量重建入口
tools/cad/validate_assets.py          源 CAD 实体有效性检查
source-assets/<device>/              FCStd、STEP；仿星器另有采样参考 JSON
assets/models/<device>/              structural.glb、manifest.json、LICENSE.txt
src/rendering/ink-asset.js            glTF → 灰阶材质与墨线
src/rendering/hardware-asset.js       共享延迟加载与根节点挂接
src/core/hardware-modes.js           模式、剖口、类别、加载竞态与重试
src/layouts/hardware-controls.js      共享可访问控件
src/devices/<device>/structural.js    URL、配色、说明与可选形变
```

源资产不在网页中加载。CAD 以 mm 保存，运行时 GLB 为 m、Y 向上，对齐既有教学坐标。GLB 自包含，无贴图、外部缓冲、压缩解码器或 CDN。

## 重建与验证

在项目根目录执行，必须使用 FreeCAD Python 而非系统 Python：

```powershell
# 单独重建
& 'C:/Program Files/FreeCAD 1.1/bin/python.exe' tools/cad/build_tokamak.py
& 'C:/Program Files/FreeCAD 1.1/bin/python.exe' tools/cad/build_linear.py all
node tools/cad/sample_stellarator.mjs
& 'C:/Program Files/FreeCAD 1.1/bin/python.exe' tools/cad/build_stellarator.py
# 或按顺序重建全部
& 'C:/Program Files/FreeCAD 1.1/bin/python.exe' tools/cad/build_all.py
& 'C:/Program Files/FreeCAD 1.1/bin/python.exe' tools/cad/validate_assets.py
npm test
```

生成器检查实体有效且体积为正。仿星器采样直接调用生产 `coilPoint` / `planarPoint`，不复制近似公式；绕组使用闭合八边截面放样。修改物理几何后先重新采样再生成 CAD。

## 节点、图层与加载约定

mesh 名称稳定，如 `TF_COIL_00`、`NONPLANAR_COIL_00`。glTF `extras` 保留到 Three.js `userData`：

- `category`：设备定义的硬件类别，完整列表见各 manifest。
- `cutaway`：仅可剖去的硬件为 true。
- `coilIndex`：仿星器模块线圈序号，用于基准路径绑定。

动态等离子体、磁面、场线、粒子与电流箭头不得打入 GLB，由 `pose()` 唯一驱动。切换禁止自动居中、缩放或重置相机。

`setCategory(key,on)` 与剖口共同决定硬件可见性，不修改物理层。磁镜 NBI 同步 `injector`，仿星器线圈开关同步 `modular`；异步加载前关闭图层，完成后仍关闭。

多次点击共享 pending Promise；加载期间退回原理模式，不会在加载后被强制切回。失败保留原理模型，可重试。首次选择结构模式时才加载。

## 仿星器连续教学形变：唯一动态硬件例外

FCStd / STEP / GLB 基准为 ι=1。网页将模块绕组及墨线顶点绑定到参考中心线段，按当前 ι 的中心线位移连续变形，复用缓冲，正反 scrub 可逆；辅助线圈、杜瓦、支架不动。

这是几何族比较的**教学形变，不是真实线圈运动**；真实装置通过固定线圈的电流配置调节位形。其他三装置硬件固定。所有解析场均不是由 CAD 绕组进行 Biot–Savart 或平衡求解。

## 未来 Blender / 外部 CAD

其他工具可输出同契约 GLB，源文件留在 `source-assets/<device>/`。遵守坐标、命名、类别、剖口标记，更新 manifest 来源与许可，再替换设备资产入口即可。导入第三方模型须确认许可与坐标对齐，不得沿用原创 CC0 声明。

## 回归覆盖

Node 测试实际解析 GLB、经过真实墨线适配，检查有限坐标、类别、数量、开放端口、FRC 对称性、镜端几何、图层保持、加载竞态、失败重试与仿星器含墨线的连续可逆形变。浏览器另行检查 figure/sheet、小屏、剖口开合、可见控件和环绕。
