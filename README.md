# jinsb-probe

Source URL: https://xin6x6.github.io/jinsb-probe/repo.json

Home Rotate 0.2 是实验版。关闭 Dock Edge 和竖排方向锁定，在 jinsb 启用 Home Rotate，返回桌面，分别向左右横放，再转回竖屏。检查图标、文件夹、小组件和 Dock 的位置及点击区域。关闭插件可恢复系统策略，必要时重启 SpringBoard。

在日志中搜索 HomeRotate 查看首次调用及返回值。若没有调用记录，请检查 HOOK 日志中对应方法是否存在。不同系统版本可能使用其他旋转策略，尚待真机验证。

Build: `python3 tools/make_source.py src -o docs` (GitHub Pages serves `docs/`).
