<p align="center">
  <img src="resources/icon.png" alt="" width="64" height="64">
</p>

<h1 align="center">StudyDesk</h1>

[English](README.en.md) · [更新说明与全部版本](https://github.com/toby601/StudyDesk/releases/)

**用自己的讲义学一门课，隔几天再看看自己到底学会了多少。**

StudyDesk 是一款免费开源的 Windows 学习软件。跟课时，把老师这周的课件变成短课和练习。自学时，给自己定个截止日期，每天打开就知道接着学哪一节、哪些错题该重做了。

## [下载 StudyDesk RC9](https://github.com/toby601/StudyDesk/releases/tag/v0.3.0-rc.9) · Windows 11 x64 公开测试版

| [**下载安装版 EXE**](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.9/StudyDesk-Setup-x64-0.3.0-rc.9.exe) | [**下载免安装版 ZIP**](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.9/StudyDesk-Windows-x64-0.3.0-rc.9.zip) |
| --- | --- |
| 推荐日常使用。下载后运行安装程序。 | 想先试试？完整解压，打开 `StudyDesk/StudyDesk.exe`。 |

两个版本都约 218 MiB，选一个即可。程序尚无 Windows 发布者签名。[校验下载文件](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.9/SHA256SUMS.txt) · [安装与升级](docs/WINDOWS.md)

**第一次用？** 打开示例课程就能试，不用填密钥。用自己的教材生成课程时，可以接入 ChatGPT、Claude、DeepSeek、Gemini 或本地模型。

**已有自己的笔记库？** [跨课查找和双向链接](#上学期学过的功这学期又用上了) · [Markdown 同步](#把笔记留在自己的文件夹里) · [安装和开发插件](#用插件给-studydesk-加功能)

## 如果下周就要考热力学

先导入讲义，选出这次要考的几页，填上考试日期。AI 会按这几页的内容生成[课程](docs/readme/course.png)、练习和复习卡片。「今日计划」会列出当天的任务和预计用时。

<picture>
  <source media="(max-width: 620px)" srcset="docs/readme/today-narrow.png">
  <img src="docs/readme/today.png" width="100%" alt="今日计划列出接下来要学的内容、每项预计用时和本周考试安排。">
</picture>

支持 PDF、Word（DOCX）、PowerPoint（PPTX）、EPUB、图片和纯文本。扫描件里的公式和图表可能识别错，记得对照原文。

### 看不懂推导，选中那一步就能问

> 这里为什么能把压强当成常量？先给我一点提示，我想自己往下算。

选中原文，右键打开[侧栏导师](docs/readme/lesson.png)，讲义还在眼前。想试另一种解法，可以新开对话。每段对话分别保存上下文、草稿和附件。第一句发出前就能选模型，聊到一半也能换。模型支持时，还能单独调思考强度。

### 去掉章节提示，还知道用哪个公式吗？

刚学完等压过程，很容易猜到下一题要用什么公式。隔几天，把这道错题和其他章节的题混在一起重做，看看自己能不能先判断哪些量不变。

练习有选择、填空、配对、排序和问答。背概念可以用卡片，翻面后按回忆情况自评，StudyDesk 用 FSRS 安排下次复习。学习统计里能看到哪些主题还需要多练。

### 往年卷已经背熟了？按原卷再出一套

导入参考卷，让 AI 模仿题型和难度。你也可以改范围、题型和分值，比如多出两道等压过程的计算题。出卷后，AI 会另做一次审题，核对答案、解析和你的要求，哪道不合格就单独重出。难度和评分只是参考，拿不准时请对照教材或老师的评分标准。

## 上学期学过的「功」，这学期又用上了

热力学讲到气体推动活塞做功，你还记得力学里是怎么讲的吗？在「课程笔记」搜“活塞”，可以一起找出讲义里的例子、做错的题和当时问过导师的问题。

把这页笔记链接到力学课的「功」，以后从力学那边也能沿反向链接找回来。局部图谱只看这篇笔记的邻居，全局图谱能看到哪些课讲到了同一个概念。

*下图为新版图谱预览，RC9 下载版仍使用原布局。*

![第 8 讲和第 22 讲的笔记如何通过「功」连起来](docs/readme/knowledge-graph.png)

也可以让导师帮你找关联。发送前能检查内容，默认只列前 100 篇笔记的标题，可选附上每篇前 240 个字符。建议逐条确认后才会写入。

## 在设置里选你常用的 AI

| 你常用的方式 | 怎么接入 |
| --- | --- |
| ChatGPT、Claude 或 OpenCode | 在电脑上装好对应的 Codex CLI、Claude Code 或 OpenCode，完成登录或配置。能用哪些模型、还有多少额度，取决于你的账户。 |
| API 密钥 | 可以选 DeepSeek、Google Gemini、OpenAI、Anthropic、OpenRouter、小米 MiMo、Mistral、Groq、xAI 或 OpenCode Zen。其他兼容 OpenAI 接口的服务，可以自己填地址和模型名。 |
| 本地模型 | 启动 Ollama 或 LM Studio，在 StudyDesk 里选可用的模型。需要多少内存和显存取决于模型大小。 |

StudyDesk 免费，软件本身不含 AI 额度。使用 API 可能另行计费。表里列的是软件提供的接入选项，各模型处理图片、长讲义的能力会有差别。

界面语言和学习语言可以分开选。学习时可以全用中文或英文。如果上课和考试用英文，想用中文弄懂推导，可以选「中英结合」。这时 StudyDesk 会请 AI 用英文出题、写最终答案，用中文解释每一步的理由。

## 把笔记留在自己的文件夹里

已经用 Obsidian 记笔记？可以把课程笔记同步到本地 Markdown 文件夹，在熟悉的编辑器里接着写。两边都改过同一篇时，先对照差异，再决定怎么合并。外部文件夹的历史备份是明文，记得单独备份。

想给新学期单独建库，可以在「设置 → 数据」把资料库复制到空文件夹，重启切换。Markdown 适合带走可读的笔记，换电脑时请用完整 ZIP 备份，才能一起带走进度、错题和导师对话。

## 用插件给 StudyDesk 加功能

想在侧栏看各门课做了多少题？打开 **设置 → 插件中心 → 发现**，找到「课程学习统计 Plus」，检查它要读取的字段，再安装启用。也可以浏览在线目录，或从本机安装插件包。

| 你想做什么 | 从这里开始 |
| --- | --- |
| 看各门课的练习情况 | [课程统计侧栏](examples/vault/study-dashboard-plus.json) |
| 了解自己常用哪些页面 | [页面访问计数](examples/vault/page-visits.json) |
| 把课程术语或复习日期拿去整理 | [术语导出](examples/vault/glossary.json) · [学习记录导出](examples/vault/study-records.json) |

授权的字段覆盖当前资料库的**所有课程**。更新前可以对照新旧权限，更新后需重新授权，遇到问题可以回退版本。

**想自己写插件？** [开发工具包](docs/PLUGIN-SDK.md)可以创建示例项目、检查权限、模拟运行并打包成 `.sdplugin`。用示例数据就能试做一个统计侧栏，无需接入 AI。StudyDesk 使用自己的插件格式，不能直接安装 Obsidian 插件。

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
