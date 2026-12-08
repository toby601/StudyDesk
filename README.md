<p align="center">
  <img src="resources/icon.png" alt="" width="88" height="88">
</p>

<h1 align="center">StudyDesk</h1>

<p align="center">用自己的讲义学一门课。让你常用的 AI 帮你拆解章节、讲清难点、出题练习。下次打开 StudyDesk，就能接着学，也能看到今天该重做的错题。</p>

<p align="center">
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.9/StudyDesk-Setup-x64-0.3.0-rc.9.exe"><strong>下载 RC9 安装版</strong></a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.9/StudyDesk-Windows-x64-0.3.0-rc.9.zip">免安装版</a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/tag/v0.3.0-rc.9">版本说明</a> ·
  <a href="README.en.md">English</a>
</p>

<p align="center"><sub>Windows 11 x64 · RC9 公开测试版 · 暂无 Windows 发布者签名</sub></p>

第一次打开，可以先用示例课程试学，不用填密钥。想用自己的资料开课，可以接入 ChatGPT（通过 Codex）、Claude、DeepSeek、Gemini 等，也可以用本机运行的模型。

<picture>
  <source media="(max-width: 620px)" srcset="docs/readme/today-narrow.png">
  <img src="docs/readme/today.png" width="100%" alt="今日计划列出接下来要学的内容、每项预计用时和本周考试安排。">
</picture>

*图中是内置示例课程的「今日计划」。截图来自当前源码版。*

## 拿手头的一章试试

跟着老师上课，可以只选这周讲过的几页。自己学，也可以从一本一直想读的教材开始。除了 PDF，StudyDesk 还能读 Word 文档（.docx）、PowerPoint 课件（.pptx）、EPUB 电子书、图片和纯文本。扫描件里的公式和图表容易识别错，记得和原文对照。

选好范围，AI 会把资料整理成一节节课，配上练习和复习卡片。打开[课程总览](docs/readme/course.png)，就能看到这门课要学哪些内容。如果已经定了考试日期，填进去，StudyDesk 会把任务分到考前的日子里。每天打开「今日计划」，就知道今天要学什么，大概要花多久。

### 读到哪儿，就在哪儿问

图上明明标着 150°，下一行怎么就换成了 30°？选中那一步，右键问[旁边的 AI 导师](docs/readme/lesson.png)。

> 这个 30° 是怎么算出来的？给我一点提示就行，后面我想自己试试。

想换个解法，可以另开一段对话。每段对话都保留各自的记录、草稿和附件。聊到一半也可以换模型，接着刚才的问题往下问。模型支持的话，还能单独调整这段对话的思考强度。

### 隔几天，把做错的题混在一起再做

刚学完一章，光看章节名就能猜到该用哪个公式。把几章的错题混在一起，先不看提示，自己判断该怎么下手。平时练习也有选择、填空、配对、排序和问答等题型。

背概念时，可以用复习卡片。翻看答案后，给自己这次的回忆情况打个分，StudyDesk 会用 FSRS 算出下次复习的时间。想知道最近哪几天学过、哪些主题还不熟，可以去看学习统计。

### 考前，用往年卷出一套新题

你可以自己定考试范围、题型和分值，也可以导入往年卷，让 AI 参照原卷的题型和难度出新题，再按自己的需要调整。

出完卷，AI 会单独再审一遍，核对答案、解析和你的要求。哪道题不合适，就单独重出那一道。难度和评分都可能有偏差，有疑问时请对照教材或老师的评分标准。

## 在设置里选你常用的 AI

| 你常用的方式 | 怎么接入 |
| --- | --- |
| ChatGPT、Claude 或 OpenCode | 在电脑上装好对应的 Codex CLI、Claude Code 或 OpenCode，完成登录或配置。能用哪些模型、还有多少额度，取决于你的账户。 |
| API 密钥 | 可以选 DeepSeek、Google Gemini、OpenAI、Anthropic、OpenRouter、小米 MiMo、Mistral、Groq、xAI 或 OpenCode Zen。其他兼容 OpenAI 接口的服务，可以自己填地址和模型名。 |
| 本地模型 | 启动 Ollama 或 LM Studio，在 StudyDesk 里选可用的模型。需要多少内存和显存取决于模型大小。 |

StudyDesk 免费，软件本身不含 AI 额度。使用 API 可能另行计费。表里列的是软件提供的接入选项，各模型处理图片、长讲义的能力会有差别。

界面语言和学习语言可以分开选。学习时可以全用中文或英文。如果上课和考试用英文，想用中文弄懂推导，可以选「中英结合」。这时 StudyDesk 会请 AI 用英文出题、写最终答案，用中文解释每一步的理由。

## RC9 · 跨课程知识库

从侧边栏打开「课程笔记」，搜索笔记、讲义、错题和课程导师记录。用全局图谱浏览引用关系，或让导师推荐跨课链接，逐条预览后采纳。Markdown 文件夹同步会在本机保留明文历史备份。

## 给不同学期分开建库

想试试新的复习安排，又担心弄乱进度？在「设置 → 数据」把资料库复制到空文件夹，重启后切换到副本。也可以把课程摘要、学习目标和术语导出成 Markdown，在 Obsidian 里读。要保留错题和导师对话，请用 ZIP 备份。

打开「设置 → 插件中心」，可以试试页面访问计数，或用「课程学习统计 Plus」查看各门课的练习情况。你可以逐项授权。勾选的字段覆盖当前资料库的所有课程，更新后需要重新授权。

[安装、升级与回退](docs/WINDOWS.md) · [插件入门与开发](docs/VAULT.md) · [RC9 更新说明](docs/release-notes/0.3.0-rc.9.md)

## 换电脑时，把学过的内容一起带走

在设置的「数据」页导出资料库备份。恢复时，StudyDesk 会新建一个资料库，课程进度、错题、导师对话，连同没发出去的草稿和附件都能一起带过去。恢复后先检查暂停的任务，AI 连接可能需要重新设置。具体步骤见[使用、备份与卸载说明](StudyDesk-Guide.txt)。

## 安装前要知道的事

**安装方式**　安装版和免安装版选一个即可。免安装版需要完整解压，再打开 `StudyDesk/StudyDesk.exe`。两者默认共用同一份资料库，升级前请先备份并退出应用。

**Windows 提示**　RC9 暂无 Windows 发布者签名。请用 `Get-FileHash` 对照[发布页的 SHA-256 清单](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.9/SHA256SUMS.txt)。如果系统拦截，请停止安装，保留安全防护。

**资料去向**　课程和进度保存在本机。使用云端 AI 时，服务商可能收到讲义片段、作答、附件和对话历史。只上传有权分享的材料。备份 ZIP 含私人内容，请按未加密文件保管。

## 反馈与开发

[反馈问题](https://github.com/toby601/StudyDesk/issues) · [私密报告漏洞](SECURITY.md) · [从源码构建](PUBLIC_BUILD.md) · [参与贡献](CONTRIBUTING.md)

StudyDesk 由项目贡献者基于 [Aula](https://github.com/luumlabs/aula)（© 2026 Luum Labs）独立修改，未获上游背书。2026 年 12 月 7 日发布的 RC7 加入了导师多对话、模拟组卷、错题复习、资料库备份及双语学习等改动。12 月 8 日更新了源码中的图标和界面名称。

[AGPL-3.0-only](LICENSE.md) · [附加条款](NOTICE.md) · [第三方声明](THIRD_PARTY_NOTICES.md)
