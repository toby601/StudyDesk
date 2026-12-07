<p align="center">
  <img src="resources/icon.png" alt="" width="88" height="88">
</p>

<h1 align="center">StudyDesk</h1>

<p align="center">用 AI 系统地学一门课。导入自己的资料，按计划学新内容，隔几天再试试哪些题能独立做对。</p>

<p align="center">
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Setup-x64-0.3.0-rc.7.exe"><strong>下载安装版</strong></a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Windows-x64-0.3.0-rc.7.zip">免安装版</a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/tag/v0.3.0-rc.7">版本说明</a> ·
  <a href="README.en.md">English</a>
</p>

<p align="center"><sub>Windows 11 x64 · RC7 公开测试版 · 未签名</sub></p>

<picture>
  <source media="(max-width: 620px)" srcset="docs/readme/today-narrow.png">
  <img src="docs/readme/today.png" width="100%" alt="今日计划列出接下来要学的内容、每项预计用时和本周考试安排。">
</picture>

*图中是内置示例课程的「今日计划」。截图来自当前源码版，RC7 下载包仍使用旧图标。*

## 看懂一道题，几天后还能自己做出来吗？

请 AI 讲一道题，跟着推导看，每一步都能理解。过几天合上答案再做，却连第一步该写什么都想不起来。

StudyDesk 把讲解、你问过的问题和做题记录放在同一门课里。下次打开，首页会列出今天建议学的内容和预计用时。之前做错的题到了复习时间，也会再出现。

## 从手头的资料开始

跟着学校的课程走，可以只选这周讲义里的几页。想自学一门课，也可以从教材的第一章开始。导入 PDF，选好范围，AI 会把内容拆成一节节课，配上练习题和复习卡片。

在[课程总览](docs/readme/course.png)里，你能看到这门课有哪些主题、下一步建议学什么。如果有考试或截止日期，填进去，StudyDesk 会把学习任务分到考前的日子里。

### 卡在哪一步，就问哪一步

比如学三角函数时，图上标的是 150°，解题时怎么又用了 30°？选中那段推导，右键问导师。你可以让它只给一点提示，自己对着图往下算。还没弄明白，就接着追问。

同一门课可以开多个对话。讨论定义和尝试另一种解法时，各自的上下文、草稿和附件都能保留。

[查看课文和导师并排显示的实际界面](docs/readme/lesson.png)

### 换个顺序，看看自己会不会选方法

刚学完一章，往往看章节名就知道该用哪个公式。复习时可以把几章的错题混在一起，先判断该用什么方法，再动笔。等错题下次到期，先不看提示，试着从头做一遍。

## 用往年卷给自己出一场模拟考试

你可以指定考试范围、题型和分值。有往年卷的话，导入后让 AI 参照它的题型和难度出一套新题。出卷后，AI 会再单独审题，核对答案、解析和你提的要求。某道题不合适，可以只重出那一道，保留其余题目。

模拟卷的难度和评分都可能有偏差。遇到拿不准的地方，请回到教材或老师的评分标准核对。

## 第一次打开

选「先试用示例课程」，不用填密钥就能读一节课、做几道题。准备好自己的资料后，再到设置里连接 AI，创建课程。

学习语言可以选中文、英文或中英结合。如果教材和考试都用英文，选「中英结合」后，StudyDesk 会要求 AI 用英文出题和给出最终答案，用中文讲解过程。界面语言可以另外设置。

[查看使用、备份与卸载说明](StudyDesk-Guide.txt)

## 安装前要知道的事

**安装方式**　安装版和免安装版选一个即可。免安装版需要完整解压，再打开 `StudyDesk/StudyDesk.exe`。两者默认共用同一份资料库，升级前请先备份并退出应用。

**Windows 提示**　RC7 暂无 Windows 发布者签名。请用 `Get-FileHash` 对照[发布页的 SHA-256 清单](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/SHA256SUMS.txt)。如果系统拦截，请停止安装，保留安全防护。

**账户和费用**　软件免费，AI 额度由你接入的服务提供。通过 ChatGPT 登录需要本机 Codex 和符合条件的账户。也可以配置兼容 OpenAI 的服务，API 可能单独计费。

**资料去向**　课程和进度保存在本机。使用云端 AI 时，服务商可能收到讲义片段、作答、附件和对话历史。只上传有权分享的材料。备份 ZIP 含私人内容，请按未加密文件保管。

## 反馈与开发

[反馈问题](https://github.com/toby601/StudyDesk/issues) · [私密报告漏洞](SECURITY.md) · [从源码构建](PUBLIC_BUILD.md) · [参与贡献](CONTRIBUTING.md)

StudyDesk 由项目贡献者基于 [Aula](https://github.com/luumlabs/aula)（© 2026 Luum Labs）独立修改，未获上游背书。2026 年 12 月 7 日发布的 RC7 加入了导师多对话、模拟组卷、错题复习、资料库备份及双语学习等改动。12 月 8 日更新了源码中的图标和界面名称。

[AGPL-3.0-only](LICENSE.md) · [附加条款](NOTICE.md) · [第三方声明](THIRD_PARTY_NOTICES.md)
