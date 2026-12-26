# 双城时间 · 东八区与美东时间换算

北京和纽约的双向时间换算器，支持 Android 9 及以上版本和现代浏览器。输入任一城市的日期和时间，即可查看另一地的时间、星期和跨天提示。换算在本地完成，安卓应用无需联网或定位权限。

**[下载 Android 安装包](downloads/TwinClock-1.1.apk?raw=true)**　·　**[下载离线 HTML](downloads/TwinClock-1.1.html?raw=true)**　·　[校验值](downloads/SHA256SUMS)

当前版本为 1.1。安卓端使用系统 WebView，免安装版下载后用浏览器打开。两种版本包含相同的换算界面。

## 深色外观

第一次打开时使用深色模式。点右上角的月亮、太阳或半圆图标，可以选择深色模式、浅色模式或跟随系统。切换外观时会保留正在换算的时刻。深色模式会调暗日间插画，仍保留太阳和月亮来表示当地昼夜。应用会把外观偏好保存在本机，浏览器禁用本地存储时仅本次有效。

安卓桌面显示“双城时间·夜”。此版本采用独立应用 ID `dev.shuangcheng.clock.night` 和新签名，可以和 1.0 版并存，旧版偏好不会自动迁移。安卓外壳读取手机的 UI 模式并在它变化时通知已打开的页面。独立 HTML 版读取浏览器报告的深浅色偏好。

## 使用

1. 点北京或纽约卡片，在弹出的面板里直接输入小时和分钟。点日期可打开日历，左右箭头可移动一天。
2. 查看下方的另一地时间，点“确定”固定结果。出现重复时刻时，选择第一次或第二次。遇到跳过的时刻时，改选前后一个小时或直接重新输入。
3. 拖动时间轴微调，点“回到现在”恢复实时时钟。中间的双箭头可以交换卡片位置，跨天标签以最上方的卡片为准。
4. “复制两地时间”会包含两地的日期、星期、时间和时区标识。部分浏览器需长按文字手动复制。

东八区按 UTC+8 固定计算，美东使用设备的 America/New_York 时区规则。日期选择器支持 1970 至 2100 年。远期夏令时取决于系统所带规则。插画按当地钟点切换，没有进行日出、日落或天气预报。浏览器支持本地存储时，应用会记住时制和卡片顺序。

## 项目结构

- `src/` 是 Android Studio 项目目录。应用入口是 `app/src/main/java/dev/shuangcheng/clock/night/MainActivity.java`。
- `src/theme.js` 负责启动时恢复外观和跟随系统。
- `src/time.js` 负责换算，`src/scenes.js` 绘制两座城市，`src/app.js` 管理输入、时间轴和剪贴板。
- `src/index.tmpl` 和 `src/style.css` 是页面模板和样式。
- `src/app/src/main/assets/index.html` 是合并后的完整离线页面，可用支持 JavaScript 和 Intl 的现代浏览器直接打开。
- `tests/` 含时间规则、交互处理、界面尺寸估算、图形检查与安装包验证代码。交互测试使用内存模拟控件，不能替代真机测试。

## 修改与构建

使用 UTF-8 编码，在解压后的项目根目录打开终端。Windows 可用 `py -3` 代替 `python`。以下命令用于合并页面和运行两组主要测试，需要 Python 3 和 Node.js 18 或更新版本。

```sh
python assemble.py
node tests/check_time.js
node tests/check_ui.js
```

可以在 Android Studio 中打开 `src`，使用 JDK 17、Gradle 8.9、Android SDK 35 和工程配置的 Android Gradle 插件构建。项目没有附带 Gradle wrapper。使用本地 Gradle 时可在项目根目录执行 `gradle -p src :app:assembleDebug`。调试版包名带有 .debug 后缀。

仓库中的 APK 由项目自带的 Python 工具组装。工具生成这个应用所需的二进制清单、图标资源表和与 MainActivity.java 对应的 DEX，并对 APK 进行 v1 和 v2 签名。它不解析 Java 源码。修改原生入口、资源或工程参数后，请用 Android Studio 重新编译。仅修改页面时，可用以下方式生成一份新的独立签名安装包。

```sh
python -m pip install cryptography
python assemble.py
python pack_apk.py
python tests/read_package.py out/双城时间.apk
java tests/VerifyApk.java out/双城时间.apk out/双城时间.html
```

最后一条命令需要 JDK 17 或更新版本。源码内不含签名私钥。未配置签名时打包工具会生成一次性证书。如需维护自行构建的版本，请使用自己的固定签名配置。打包脚本可以通过环境变量 `TWINCLOCK_SIGNING_PEM` 接收本地 PEM 文件路径，文件需包含对应的 RSA 私钥和 X.509 证书。请把签名文件保存在受保护的位置，不要加入源码或分发给其他人。

## 验证范围

换算测试覆盖跨年、闰日、美东标准时和夏令时切换、重复小时及跳过小时。交互测试覆盖三种外观、偏好恢复和切换主题时保留当前时间。使用 `node tests/skyline.js` 可以检查深色配色对比度并渲染插画，需安装 sharp。

1.1 版已通过换算与交互逻辑测试、安装包静态解析和签名验证。尚未在安卓真机或模拟器上验证安装和整页显示。

## 许可

本项目沿用仓库的 [MITNC-1.0 许可证](../LICENSE)。
