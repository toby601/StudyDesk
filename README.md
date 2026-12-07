<p align="center">
  <img src="resources/icon.png" alt="" width="88" height="88">
</p>

<h1 align="center">StudyDesk</h1>

<p align="center">StudyDesk 是一款 Windows 学习软件，适合用英文教材、想用中文弄懂解题过程的学生。</p>

<p align="center">
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Setup-x64-0.3.0-rc.7.exe"><strong>下载安装版</strong></a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Windows-x64-0.3.0-rc.7.zip">免安装版</a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/tag/v0.3.0-rc.7">版本说明</a> ·
  <a href="README.en.md">English</a>
</p>

<p align="center"><sub>Windows 11 x64 · RC7 公开测试版 · 未签名</sub></p>

<picture>
  <source media="(max-width: 620px)" srcset="docs/readme/lesson-narrow.png">
  <img src="docs/readme/lesson.png" width="100%" alt="内置三角学课程的英文例题。单位圆上标出了 150° 的角和 30° 的参考角。">
</picture>

*图中是当前源码版的内置三角学课程。[查看带导师侧栏的完整截图](docs/readme/lesson.png)。RC7 下载包仍使用旧图标。*

## 为什么保留英文题目？

上课时跟得上老师的推导，自己做题时却卡在 *terminal side* 这个词上。就算知道它叫“终边”，也未必能在图上指出来。

在 StudyDesk 里，你可以选中这个词，右键问导师：“图里哪条线是终边？为什么这个角是 150°，参考角却是 30°？”图和原文都留在旁边，想追问时不用再把整道题复制一遍。完整截图右侧是还没发送的问题。

选「中英结合」后，StudyDesk 会要求 AI 用英文出题、用中文解释每一步的理由，最后用英文给出答案。你也可以全程用中文或英文学习。界面语言单独设置。

## 拿一门课试试

第一次打开，选「先试用示例课程」，不用填密钥就能读课文、做练习。准备好自己的讲义后，再到设置里连接 AI，选一份 PDF，指定这周要学的页码，让它按这部分内容生成课程。

**读讲义时**，同一门课可以开多个对话。比如一个用来问定义，另一个专门讨论一道题的不同解法。切换对话或重启后，没发出去的草稿和附件还在。模型和思考强度能否调整，取决于所接的服务。

**做完练习后**，错题会按计划重新出现。隔几天再做一次，先别看解析，试试自己能不能从第一步写到最后。期末也可以把不同章节的错题放在一起练。

**准备模拟考试时**，你可以指定范围、题型和分值，也可以导入往年卷作为参考。出卷后，AI 会再检查题目、答案和解析，发现问题可以单独重出。难度能否对齐、评分是否合理，仍要对照讲义和老师的要求判断。

[查看示例课程总览](docs/readme/course.png) · [使用、备份与卸载说明](StudyDesk-Guide.txt)

## 安装前要知道的事

**安装方式**　安装版和免安装版选一个即可。免安装版需要完整解压，再打开 `StudyDesk/StudyDesk.exe`。两者默认共用同一份资料库，升级前请先备份并退出应用。

**Windows 提示**　RC7 暂无 Windows 发布者签名。请用 `Get-FileHash` 对照[发布页的 SHA-256 清单](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/SHA256SUMS.txt)。如果系统拦截，请停止安装，保留安全防护。

**账户和费用**　软件免费，AI 额度由你接入的服务提供。通过 ChatGPT 登录需要本机 Codex 和符合条件的账户。也可以配置兼容 OpenAI 的服务，API 可能单独计费。

**资料去向**　课程和进度保存在本机。使用云端 AI 时，服务商可能收到讲义片段、作答、附件和对话历史。只上传有权分享的材料。备份 ZIP 含私人内容，请按未加密文件保管。

## 反馈与开发

[反馈问题](https://github.com/toby601/StudyDesk/issues) · [私密报告漏洞](SECURITY.md) · [从源码构建](PUBLIC_BUILD.md) · [参与贡献](CONTRIBUTING.md)

StudyDesk 由项目贡献者基于 [Aula](https://github.com/luumlabs/aula)（© 2026 Luum Labs）独立修改，未获上游背书。2026 年 12 月 7 日发布的 RC7 加入了双语学习、导师多对话、模拟组卷、错题复习及资料库备份等改动。12 月 8 日更新了源码中的图标和界面名称。

[AGPL-3.0-only](LICENSE.md) · [附加条款](NOTICE.md) · [第三方声明](THIRD_PARTY_NOTICES.md)
