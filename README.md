# jinsb-probe

Source URL: https://xin6x6.github.io/jinsb-probe/repo.json

Home Rotate 0.4 实验版会随手机方向旋转桌面和 Dock 的方形图标。请关闭 Dock Edge。竖起手机、进入编辑模式或关闭插件时恢复图标。若之前使用 0.2，请先关闭旧版并重启 SpringBoard。

横放时 Dock 随握持方向位于一侧。图标保留原有位置，状态栏、搜索、长方形组件和翻页手势仍使用竖屏布局。插件读取设备物理方向，可能在系统竖屏锁定时生效。

Build: `python3 tools/make_source.py src -o docs` (GitHub Pages serves `docs/`).
