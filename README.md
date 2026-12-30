<p align="center"><img src="assets/mylife.png" width="86" alt="MyLife"></p>

# MyLife 私人年鉴

把日记、照片和重要事件排成一本能翻阅的年鉴。沿着岁月长卷回到某一年，打开某一天的书页，也可以用一句话找回一段往事。

**Windows x64 · 离线运行 · 免安装 · MIT**

## 下载 1.4.9

| 版本 | 适合谁 | 下载 |
| --- | --- | --- |
| 正式版 | 从空白年鉴开始，记录自己的生活 | [下载正式版 ZIP](https://github.com/mengw-dev/MyLifeDesktop/releases/download/v1.4.9/MyLife-1.4.9-win-x64.zip) |
| 体验版 | 用 1,480 条示例记录和 280 张照片试用功能 | [下载体验版 ZIP](https://github.com/mengw-dev/MyLifeDesktop/releases/download/v1.4.9/MyLife-1.4.9-demo-win-x64.zip) |

完整解压到可写的文件夹，双击 `MyLife.exe`。体验版初始编辑密码为 `12345678`。两版的资料相互独立。想保存自己的记录，请使用正式版。

[发行说明与校验文件](https://github.com/mengw-dev/MyLifeDesktop/releases/tag/v1.4.9) · [使用说明](使用说明.txt) · [本次更新](docs/1.4.9.md)

## 在 MyLife 里记录生活

- 从岁月长卷进入某年、某月、某一天，翻看当时的日记和照片。
- 在记录目录旁直接书写，或切换到专注模式。为日记加上天气、标签、照片和人生阶段。
- 把毕业、搬家等重要事件关联到当天的日记，在相册和搜索中重温细节。
- 通过设置备份年鉴，也能导出供离线阅读的 HTML、Markdown 或 JSON。

![日记编辑与记录目录](docs/diary.png)

<details>
<summary>查看重要事件编辑页</summary>

![重要事件与关联日记](docs/event.png)

</details>

## 资料与备份

年鉴保存在程序旁的 `年鉴资料` 文件夹中。窗口尺寸和登录页外观等偏好保存在当前 Windows 用户的应用数据目录。迁移前请先退出程序并备份整份年鉴。给朋友分享时，请转发上面的下载链接，避免打包已经使用过的目录。

**空白正式版默认不设密码。** 在「设置 → 本机资料与隐私 → 打开隐私设置」选择「只限制编辑」，任何人都能阅读、申请 24 小时后重设密码。需要保密时选择「阅读也需密码」，并分开保管备用码。完整备份可在设置的「资料」中生成。普通导出与完整备份用途不同，普通文件可直接阅读，也会保留原图元数据。不要把已使用的程序目录当空白安装包分发。

## 开发与复现

在 Windows x64 上使用 Node 22.12 或兼容环境、npm 与 tar.exe。日常运行没有这些安装要求。

1. 在项目根目录运行 `npm ci`。
2. 从 [Electron 45.8.2 发布页](https://github.com/electron/electron/releases/tag/v45.8.2) 取得 electron-v45.8.2-win32-x64.zip。将文件保存为 build/mirror.zip。打包脚本在解压前校验 SHA-256，校验值由该版本的校验清单核对。
3. `npm run verify` 依次执行库测试、Vite 本地构建、独立打包、桌面交互测试和跨目录搬迁测试。测试会创建含虚构记录的临时副本，使用独立配置目录和隐藏窗口。文件对话框由测试替身代答。不要在个人年鉴目录中做测试。
4. 单独打包运行 `npm run portable`。build/latest.txt 记录本次生成的全新目录。打包不会覆盖上一次产物，也不会打入运行后的年鉴。
5. 本地调试可将相同运行包解压到 build/runtime，运行 `npm run build` 后执行 `.\build\runtime\electron.exe .`。调试资料写在 build/dev/local。开发用 `npm run desktop` 会在独立目录运行交互用例。

## 独立样例与体验检查

原 Web 项目的「大学四年」内置试用年鉴可以转换成桌面样例，转换时额外需要可直接执行 Java 源文件的 JDK。转换器仅读取指定项目的试用 JSON 和插图，使用同样的按日伪随机规则生成天气。正式程序不依赖 Java、sharp 或 Web 项目。

在准备好 build/runtime 和已通过 verify 的程序后，从项目根目录运行以下命令。生成文件请使用空闲路径。构建、运行和测试需要可写磁盘空间，测试会在 build 中留下独立副本。

```text
node --experimental-sqlite tools/sample.cjs "<Web 项目根目录>" "build/大学四年-示例.mylife"
npm run verify:sample
```

Windows PowerShell 运行 `./tools/release.ps1 -Destination ./build -WithSample` 可从已验证的打包目录生成带独立体验副本的交付目录。省略 `-WithSample` 仅打包空白程序。输出目录存在时停止，避免覆盖已经写入的资料。

带样例的交付目录含两个可单独运行的程序文件夹。MyLife-正式版使用空白资料，MyLife-体验版使用示例副本。只有打包脚本对新复制的样例设置初始编辑密码 12345678，改过密码后不再显示提示。标记文件用于区分程序和配置目录。请勿覆盖使用中的资料。

## 主要文件

| 文件 | 维护职责 |
| --- | --- |
| main/start.cjs、preload.cjs | 窗口、单实例、托盘、全局热键、锁定与退出协调、文件对话框、受限 IPC |
| main/library.cjs、keys.cjs | 资料版本、原图关联、事务、历史、清理、凭据、完整性验证和备份 |
| main/export.cjs | 生成可离线翻阅的 HTML、按日 Markdown、结构化 JSON 及去重原图 |
| ui/App.vue、Settings.vue | 锁屏、窗口关闭协调、照片分组和本机设置 |
| reader/main.ts、router、shared | 独立本机路由、原版组件、弹窗、控件与字体 |
| reader/local | 本机数据转换、草稿偏好、时间线索引、查询和写入 |
| reader/modules | 年鉴、长卷、书页、编辑器、相册、搜索、回顾和装帧 |
| ui/Editor.vue、importer.js | 随手记、照片准备和批量分组 |
| tests/、tools/package.mjs | 库行为与桌面回归，运行包校验、程序图标、发布目录 |
