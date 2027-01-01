# jinsb-probe

Source URL: https://xin6x6.github.io/jinsb-probe/repo.json

Home Rotate 0.6 实验版通过桌面根视图旋转翻页容器和内嵌搜索控件，按六列排列图标和组件，Dock 放在右侧。仅调整桌面窗口独有的状态栏。系统共享状态栏、独立搜索窗口和 App 保留系统方向策略。真机布局、手势和切换效果待验证。

从 0.4 或 0.5 更新时先竖起手机，关闭 Home Rotate 和 Dock Edge，重启 SpringBoard 清除旧版图标变换后再加载 0.6。异常时关闭插件并重启 SpringBoard。请记录 HomeRotate 日志及左右横放、翻页、打开 App 时的截图。

Build: `python3 tools/make_source.py src -o docs` (GitHub Pages serves `docs/`).

## iPad Dock (0.3.1 fix)

`src/tweaks/IPadDock` is Lumid's iPad Dock for jinsb (from repo.ya-ebal.mom), itself after Larp's iPad Dock (AGPL-3.0).
It stays under AGPL-3.0 (see `src/tweaks/IPadDock/LICENSE`); its full source is the served package file.
