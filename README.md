# StudyDesk

把讲义变成课程，用英文做题，用中文理解推导，再按到期时间复习错题。适合使用英文教材、希望用中文理解难点的学习者。

[下载 Windows x64 候选版](https://github.com/toby601/StudyDesk/releases/tag/v0.3.0-rc.7) · [使用说明](StudyDesk-Guide.txt) · [反馈问题](https://github.com/toby601/StudyDesk/issues) · [安全报告](SECURITY.md)

## 开始使用

1. 在发布页的 Assets 中选择 StudyDesk-Setup-x64-0.3.0-rc.7.exe，或完整解压 StudyDesk-Windows-x64-0.3.0-rc.7.zip 后运行 StudyDesk/StudyDesk.exe。GitHub 自动生成的 Source code 是源码。
2. 首次打开可先体验示例课程。在设置里分别选择界面语言和学习语言。中英结合模式以英文显示题目和最终答案，以中文讲解思路。
3. 连接自己的 AI 服务后导入讲义，尝试课程生成、选词追问、模拟组卷和错题复习。服务商可能收费，AI 生成的答案需要自行核实。

**RC7 是 Windows 11 x64 公开测试版。** 可执行文件尚无 Windows 发布者签名。下载后用 Get-FileHash 核对发布页提供的 SHA-256。遇到安全拦截请停止，不要关闭防护。清单签名用于验证安装器摘要，在线版本检查默认关闭，不会自动安装。

## 资料与隐私

课程和进度保存在本机。联网 AI 可能接收你选择的讲义片段、附件、历史上下文和作答。请只处理有权使用的材料。更新前请备份并退出应用。备份 ZIP 包含私人内容，请按未加密资料保管。

## 开发与许可

[构建步骤](PUBLIC_BUILD.md) · [第三方声明](THIRD_PARTY_NOTICES.md) · [许可证](LICENSE.md) · [附加条款](NOTICE.md)

StudyDesk is an independent Windows learning app based on Aula © 2026 Luum Labs. It is not endorsed by the upstream project. Modified 2026-12-07 by StudyDesk contributors under AGPL-3.0-only. Changes include bilingual learning, tutor sessions, mock exams, library backup, review workflows, Windows distribution and signed release manifests. The test audio is a locally synthesized 11.6-second 440 Hz tone.
