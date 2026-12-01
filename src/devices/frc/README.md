# FRC 场反位形

驱动为形成进度 0→1→0，形成、反向与闭合结构由 physics.js 解析磁通函数连续推导。物理简化见项目 README。

## 双模式教学 CAD

figure/sheet 共用原理/结构模式。结构包含厚壁中心容器、9 组中央绕组、对称形成段、开放偏滤器、NBI 端口与支架。130 零件，GLB 约 0.67 MB。

纵向半剖移开前侧硬件，关闭恢复装配。场线、分离面、等离子体与环向电流仍只有一套，不被剖口裁切。CAD 固定，切换不改变播放、进度、图层或相机。

源文件在 source-assets/frc/，网页 GLB / manifest / 许可在 assets/models/frc/。使用 FreeCAD Python 运行 tools/cad/build_linear.py frc 重建。CC0 原创教学 CAD，不是真实装置工程数据。场不由 CAD 线圈求解，不含自洽 MHD 平衡或工程校核。
