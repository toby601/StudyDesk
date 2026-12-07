<p align="center">
  <img src="resources/icon.png" width="76" height="76" alt="">
</p>
<h1 align="center">StudyDesk</h1>
<p align="center"><strong>Read the question in English. Work through the reasoning in Chinese.</strong></p>
<p align="center">Turn lecture notes into lessons, practice and scheduled review on Windows.</p>
<p align="center">
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Setup-x64-0.3.0-rc.7.exe"><strong>Download for Windows</strong></a>　·　
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Windows-x64-0.3.0-rc.7.zip">Portable ZIP</a><br>
  <a href="https://github.com/toby601/StudyDesk/releases/tag/v0.3.0-rc.7">Release notes</a>　·　
  <a href="README.md">简体中文</a>
</p>
<p align="center"><sub>Windows 11 x64 · RC7 preview · AGPL-3.0-only</sub></p>

<picture>
  <source media="(max-width: 620px)" srcset="docs/readme/gas-mobile.png">
  <img src="docs/readme/gas.png" width="100%" alt="Bilingual example. A sealed gas at 90 kPa is compressed from 30 to 20 mL at constant temperature. Boyle’s law gives a final pressure of 135 kPa.">
</picture>

## Try a lesson

1. **Open the sample course.** Run the installer or extract the entire portable ZIP and open `StudyDesk/StudyDesk.exe`. You can explore the built-in sample before connecting an AI provider.
2. **Choose your study language.** Set the interface language separately. Choose Chinese, English or bilingual study. In bilingual mode, the question and final answer stay in English, with the reasoning in Chinese.
3. **Bring a PDF.** Connect your AI provider in Settings. Choose the pages you want to study and generate a course. Select a confusing phrase such as *at constant temperature*, then right-click to ask the tutor why it matters.
4. **Come back to mistakes.** Work through a practice set and retry missed questions when they come due. You can also review early or mix chapters.

## Study tools

- **Tutor conversations** — Keep separate threads for different topics in a course. Drafts and attachments survive restarts. Model and reasoning controls depend on the provider.
- **Mock exams** — Choose chapters, question types and marks. Supply a reference paper to guide generation and review individual questions before use.
- **Library backups** — Export your progress and tutor history before upgrading. Both Windows packages use the same default library.

## Before installing

RC7 has no Windows publisher signature. Compare the installer’s SHA-256 with the [release checksums](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/SHA256SUMS.txt) using `Get-FileHash`. If Windows blocks the file, keep security protections enabled. The signed update manifest verifies the expected installer digest. Online checks are optional and do not install updates.

AI providers may charge fees and receive document excerpts, answers, attachments and conversation history. Only share material you have permission to process. Check generated answers and keep unencrypted backup ZIPs private.

[Chinese user guide](StudyDesk-Guide.txt) · [Report an issue](https://github.com/toby601/StudyDesk/issues) · [Report a vulnerability privately](SECURITY.md)

## Build and license

[Build instructions](PUBLIC_BUILD.md) · [Contributing](CONTRIBUTING.md) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [AGPL-3.0-only](LICENSE.md) · [Additional terms](NOTICE.md)

StudyDesk is an independent modification of [Aula](https://github.com/luumlabs/aula) © 2026 Luum Labs, without upstream endorsement. Modified on 2026-12-07 by StudyDesk contributors. Changes include bilingual learning, tutor sessions, mock exams, review, backups and Windows distribution. The media test uses a locally synthesized 11.6-second 440 Hz tone.
