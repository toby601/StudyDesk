<p align="center">
  <img src="resources/icon.png" width="76" height="76" alt="">
</p>
<h1 align="center">StudyDesk</h1>
<p align="center"><strong>用英文做题，用中文读懂推导。</strong></p>
<p align="center">把讲义变成课程和练习，到期再复习错题。</p>
<p align="center">
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Setup-x64-0.3.0-rc.7.exe"><strong>下载 Windows 安装版</strong></a>　·　
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Windows-x64-0.3.0-rc.7.zip">免安装 ZIP</a><br>
  <a href="https://github.com/toby601/StudyDesk/releases/tag/v0.3.0-rc.7">发布说明</a>　·　
  <a href="README.en.md">English</a>
</p>
<p align="center"><sub>Windows 11 x64 · RC7 公开测试版 · AGPL-3.0-only</sub></p>

<picture>
  <source media="(max-width: 620px)" srcset="docs/readme/gas-mobile.png">
  <img src="docs/readme/gas.png" width="100%" alt="双语示例。密闭气体在恒温下从 30 毫升压缩到 20 毫升，依据玻意耳定律，压强从 90 千帕升至 135 千帕。">
</picture>

## 先试一节课

1. **打开示例课程。** 安装后启动 StudyDesk，或完整解压 ZIP，运行 `StudyDesk/StudyDesk.exe`。选「先试用示例课程」，暂时不用填写密钥。
2. **选择学习语言。** 在设置中分别选择界面和学习语言。学习语言支持中文、English 和中英结合。选中英结合时，题目和最终答案用英文，推导与原因用中文。
3. **导入自己的讲义。** 在设置中接入 AI，选取 PDF 和学习范围，生成课程。遇到上图中的 *at constant temperature*，可以选中后右键问导师「如果温度也变了，这道题还能这样算吗？」
4. **隔几天再答一次。** 提交练习后，等错题到期再独立重做。想提前复习，可以点「练习全部」，也可以混合多个章节练习。

## 适合哪些学习场景？

| 学习时遇到的问题 | 在 StudyDesk 里可以这样做 |
| --- | --- |
| 看懂了单词，却不知道为什么用这个公式 | 选中文字向侧栏导师提问，保留上下文继续追问。 |
| 同一门课有几条不同的解题思路 | 分开保存对话、草稿和附件。服务商支持时，可逐个对话调整模型和思考强度。 |
| 想按往年卷的结构模拟考试 | 导入参考卷，自定范围、题型和分值，生成新题后逐题复核。 |
| 期末复习容易漏掉前几章 | 结合跨章节练习和到期错题复习，检查自己能否独立答对。 |

## 下载与数据安全

**RC7 尚无 Windows 发布者签名。** 下载后请用 `Get-FileHash` 对照 [SHA-256 校验清单](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/SHA256SUMS.txt)。若系统拦截，请保留安全防护并停止安装。应用内签名清单可核验安装包摘要，在线检查只提示版本。

- **联网 AI** 可能收到讲义片段、附件、作答与对话历史，也可能产生费用。请只上传有权处理的材料，并自行核对 AI 答案。
- **本地资料库** 默认由安装版和免安装版共用。升级前先导出备份并完全退出。备份 ZIP 含私人资料，请按未加密文件保管。

[使用与卸载说明](StudyDesk-Guide.txt) · [反馈问题](https://github.com/toby601/StudyDesk/issues) · [私密报告漏洞](SECURITY.md)

## 开发与许可

[构建说明](PUBLIC_BUILD.md) · [参与贡献](CONTRIBUTING.md) · [第三方声明](THIRD_PARTY_NOTICES.md) · [AGPL-3.0-only](LICENSE.md) · [附加条款](NOTICE.md)

StudyDesk 由项目贡献者基于 [Aula](https://github.com/luumlabs/aula)（© 2026 Luum Labs）独立修改，未获上游背书。2026 年 12 月 7 日发布的 RC7 包含双语学习、导师多对话、模拟组卷、错题复习、备份及 Windows 分发改动。媒体测试音频为本地合成的 11.6 秒 440 Hz 正弦波。
