# 开发指南

[返回项目首页](../README.md) · [1.4.9 更新记录](1.4.9.md)

## 本地构建

在 Windows x64 下准备 Git、Node.js 22.12、npm 和系统自带的 `tar.exe`。如果只想使用软件，请直接下载[便携版](https://github.com/mengw-dev/MyLifeDesktop/releases/latest)。

在 PowerShell 中运行以下命令。

```powershell
git clone https://github.com/mengw-dev/MyLifeDesktop.git
Set-Location MyLifeDesktop
npm ci
npm test
npm run build
```

`npm test` 使用 Node.js 内置的 SQLite 模块。`npm run build` 将界面资源写入 `dist/`。

## 打包和桌面测试

从 [Electron 45.8.2](https://github.com/electron/electron/releases/tag/v45.8.2) 下载 `electron-v45.8.2-win32-x64.zip`。在仓库根目录创建 `build/`，将压缩包保存为 `build/mirror.zip`，无需解压。[打包脚本](../tools/package.mjs) 会先校验 SHA-256。

| 命令 | 作用 |
| --- | --- |
| `npm run portable` | 构建界面，在新的独立目录中生成便携版。 |
| `npm run verify` | 运行数据测试、打包、桌面交互、跨目录迁移和年鉴浏览测试。 |
| `Get-Content build/latest.txt` | 查看最近一次生成的便携版目录。 |
| `./tools/release.ps1 -Destination ./build` | 将已验证的空白程序打成 ZIP，并逐项核对文件。 |

请只使用独立测试副本。不要把个人年鉴放入构建目录，也不要使用已经写入资料的程序目录制作发布包。

## 1.4.9 分享版

发行页提供带启动图标的分享版。解压后，顶层的 [Windows 启动器](../tools/Launcher.cs) 按自身位置查找 `程序文件/MyLife.exe`，因此可以移动整个目录。年鉴保存在 `程序文件/年鉴资料`。

[分享版封装脚本](../tools/share.ps1) 专用于本次发行，校验的是封装前两份原始 ZIP 的 SHA-256。开发者日常构建直接使用 `npm run portable`，运行产物中的 `MyLife.exe` 即可。

## 可选的示例数据

正式版的构建和验证不需要示例年鉴。额外的 `verify:sample` 测试需要 Web 版项目中的「大学四年」示例数据和支持直接运行 Java 源文件的 JDK。若要运行这组测试，请先完成 `npm run verify`，再把同版本的 Electron 解压到 `build/runtime`。

```powershell
node --experimental-sqlite tools/sample.cjs "<Web 项目根目录>" "build/大学四年-示例.mylife"
npm run verify:sample
```

## 代码结构

| 目录 | 职责 |
| --- | --- |
| [main](../main) | Electron 主进程、窗口、进程间通信、本机资料读写、备份与导出 |
| [ui](../ui) | 登录、随手记、设置和照片导入 |
| [reader/modules](../reader/modules) | 年鉴长卷、书页、日记、事件、相册和搜索 |
| [reader/local](../reader/local) | 本机数据转换、草稿和时间线索引 |
| [tests](../tests) | 数据测试和桌面交互回归测试 |
| [tools](../tools) | 打包、发布与示例年鉴生成 |
