# ZoneSwitch · 时区切换

在 Android 手机上，一键切换**新加坡**和**纽约**系统时区。送给「新加坡」的 Claude 用户，也送给经常要看美东时间的朋友。

**[下载 APK · v1.0.0](https://github.com/stardripping/ZoneSwitch/releases/download/v1.0.0/ZoneSwitch-1.0.0.apk)**　·　[更新记录和校验值](https://github.com/stardripping/ZoneSwitch/releases/latest)　·　[Shizuku 启动指南](https://shizuku.rikka.app/zh-hans/guide/setup/)　·　[MITNC-1.0](LICENSE)

![新加坡 21:30 与纽约冬令时 08:30 的时区切换示意](docs/cities.svg)

新加坡晚上 9 点半，纽约是冬天早上 8 点半、夏天早上 9 点半。应用使用 `Asia/Singapore` 和 `America/New_York`，由 Android 处理夏令时。只想对照时间的话，打开应用就能同时看到两地的日期和时钟，无需授权。

要换算指定日期的时间，可以用独立的 [双城时间](twinclock/)。它支持东八区（UTC+8）与美东时间的双向换算，提供 Android 和离线网页版，无需 Shizuku，也不会改动系统时区。

想在 Windows 桌面上常看北京时间？[东八区时钟](east8clock/) 提供免安装的 64 位版本，支持置顶和开机自启，不会更改系统时区。

## 用起来

1. 在 Android 8.0 或更高版本的手机上安装 APK。要切换系统时区，先启动 [Shizuku](https://shizuku.rikka.app/zh-hans/)，无需 Root。
2. 打开「时区切换」，点「授权 Shizuku」。连接后，点目标城市卡片或主按钮即可切换。
3. 想少点几下，在应用底部点「添加快捷开关」或「添加桌面组件」，按系统提示确认。也可以手动编辑快捷面板，或从桌面小组件列表里添加。

| 入口 | 操作 |
| --- | --- |
| 下拉快捷开关 | 显示当前城市，点一下切换，长按打开应用 |
| 1×1 桌面组件 | 显示当前城市和时间，轻点切换 |
| 应用主界面 | 选择目标城市，或点「恢复自动时区」交回系统管理 |

如果手机当前使用其他时区，快捷开关和桌面组件会先切到新加坡。通过无线调试或 USB 调试启动 Shizuku 的用户，重启手机后通常需要重新启动服务。部分厂商系统可能限制 ADB 权限。

## 切换时会发生什么

- 改动会影响**整台手机**的本地时间显示，请留意闹钟和日历。应用会按需关闭自动时区，保留原有网络校时设置。切换后会读回系统设置，失败时尝试恢复原来的自动时区开关。
- 应用不申请联网或无障碍权限，不更改 IP 地址、定位或账号地区。ZoneSwitch 是独立工具，与 Anthropic 无关联。
- Shizuku 授权允许应用以 ADB shell 权限执行操作。只给可信的安装包授权，可在 Shizuku 中撤销。临时服务仅接收[四种固定操作](app/src/main/java/io/stardrip/zoneswitch/Zones.kt)，[执行代码](app/src/main/java/io/stardrip/zoneswitch/ZoneUserService.kt)不接收自定义命令。

## 自行构建

使用 JDK 21、Android SDK 35 和仓库内的 Gradle Wrapper。在 Windows 上请放到全英文路径，例如 `C:\dev\ZoneSwitch`，以免 AIDL 编译失败。

```sh
./gradlew :app:testReleaseUnitTest :app:lintRelease :app:assembleDebug
```

Windows PowerShell 下把 `./gradlew` 换成 `.\gradlew.bat`。调试版输出到 `app/build/outputs/apk/debug/app-debug.apk`，包名带 `.debug`，可以和发行版共存。

运行 `:app:assembleRelease` 可生成未签名的发行版。需要签名时，把环境变量 `ZONESWITCH_SIGNING` 指向仓库外的属性文件，设置 `storeFile`、`storePassword`、`keyAlias` 和 `keyPassword`。密钥库路径相对于该文件解析。

[21 项单元测试](app/src/test/java/io/stardrip/zoneswitch/ZoneEngineTest.kt)使用模拟系统接口，覆盖双向切换、夏令时、跨日、读写失败与自动时区恢复。不同机型上的 Shizuku 行为还需实机验证。

## 许可

ZoneSwitch 的原创代码、文档和插画采用 [MIT + NO CLAUDE 许可证（MITNC-1.0）](LICENSE)。这是一份[源码可用许可](https://github.com/the-shop/mitnc)，对授权对象有特定限制。

**普通 Claude 用户可以用吗？** 可以。第 2(c) 条允许独立用户为自己的用途选择工具或服务。第 2 条列明的 Anthropic、其关联方及其他被排除方不因此获得使用本项目的权利。

符合条件的用户可按许可使用、修改、分发和商用。再分发时请随附 [LICENSE](LICENSE)，并保留第 2 条的限制。[第三方组件](third_party/README.md)继续适用各自原有的许可。
