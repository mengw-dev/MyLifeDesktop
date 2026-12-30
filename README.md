<p align="center">
  <img src="assets/mylife.png" width="84" height="84" alt="MyLife">
</p>
<h1 align="center">MyLife · 私人年鉴</h1>
<p align="center">把日记、照片和重要事件装订成一本可以离线翻阅的年鉴。</p>
<p align="center">
  <a href="https://github.com/mengw-dev/MyLifeDesktop/releases/latest"><strong>下载 Windows 版</strong></a>
  &nbsp; · &nbsp; <a href="使用说明.txt">使用说明</a>
  &nbsp; · &nbsp; <a href="docs/1.4.9.md">更新记录</a>
  &nbsp; · &nbsp; <a href="docs/development.md">开发指南</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/timeline-dark.png">
  <img src="docs/timeline.png" width="100%" alt="岁月长卷，沿着时间线浏览 2023 年至 2026 年的年度照片和摘要">
</picture>

沿着**岁月长卷**拖动时间线，用滚轮从一年放大到一天。记得某句话却想不起日期时，也可以直接搜索日记正文，或从相册里的一张照片回到当天。

## 下载与运行

**Windows x64 · 免安装 · 无需注册**　两个版本都能离线使用。首次体验建议下载体验版，开始记录自己的生活时请使用正式版。

| MyLife 1.4.9 | 内含资料 | 下载 |
| --- | --- | --- |
| 正式版 | 空白年鉴 | [正式版 ZIP · 171 MiB](https://github.com/mengw-dev/MyLifeDesktop/releases/download/v1.4.9/MyLife-1.4.9-win-x64.zip) |
| 体验版 | 1,480 条示例记录和 280 张照片 | [体验版 ZIP · 239 MiB](https://github.com/mengw-dev/MyLifeDesktop/releases/download/v1.4.9/MyLife-1.4.9-demo-win-x64.zip) |

1. 将 ZIP **完整解压**到有写入权限的文件夹，保留目录结构。
2. 双击 `MyLife.exe`。体验版初始编辑密码为 `12345678`，正式版默认不设密码。

[发行说明与 SHA-256 校验文件](https://github.com/mengw-dev/MyLifeDesktop/releases/tag/v1.4.9)

## 翻阅与书写

以下截图来自 Windows 版 1.4.9 的示例年鉴。点击图片可查看原图。

| [![按日阅读，同一天的事件和日记并排展示](docs/book.png)](docs/book.png) | [![日记编辑，左侧目录和右侧书写区](docs/diary.png)](docs/diary.png) |
| :--- | :--- |
| **按日翻阅**　同一天的事件和日记可以并排阅读。点「写下『后来』」，给过去的自己补上一段话。 | **写日记**　在目录旁写下今天的事，添加照片、标签和人生阶段。想安静写作时，点「专注书写」。 |
| [![编辑重要事件并关联日记](docs/event.png)](docs/event.png) | [![按日期排列的照片和日记标题](docs/album.png)](docs/album.png) |
| **重要事件**　记录毕业、搬家等重要时刻，把当天的日记和照片关联起来。 | **相册**　按日期导入和整理照片，也可以通过日记标题或日期找到对应的画面。 |

## 资料、备份与迁移

- **存放位置**　年鉴保存在 `MyLife.exe` 旁的 `年鉴资料` 文件夹。窗口尺寸、登录页外观等偏好保存在当前 Windows 用户的应用数据目录。
- **隐私设置**　在「设置 → 本机资料与隐私」中选择保护方式。「只限制编辑」仍允许他人阅读。需要限制阅读时，选择「阅读也需密码」并单独保管备用码。
- **升级或换电脑**　先在设置中创建完整备份，完全退出程序，再将旧版的 `年鉴资料` 复制到新解压的正式版目录中。请勿覆盖已有年鉴。
- **导出与分享**　可导出 HTML、Markdown 或 JSON。导出文件可能包含原图及其元数据。分享软件时请使用发行页链接，避免误传自己的年鉴。

## 开发

MyLife 使用 Electron、Vue 3、TypeScript 和 SQLite。源码包含桌面主进程、年鉴阅读与编辑界面、自动化测试和 Windows 打包脚本。

[构建与测试](docs/development.md) · [报告问题](https://github.com/mengw-dev/MyLifeDesktop/issues) · [MIT 许可证](LICENSE)
