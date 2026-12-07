<p align="center">
  <img src="resources/icon.png" alt="" width="88" height="88">
</p>

<h1 align="center">StudyDesk</h1>

<p align="center">Use AI to study a whole course at your own pace. Turn your materials into lessons and practice, then come back when it’s time to review.</p>

<p align="center">
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Setup-x64-0.3.0-rc.7.exe"><strong>Windows installer</strong></a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Windows-x64-0.3.0-rc.7.zip">Portable ZIP</a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/tag/v0.3.0-rc.7">Release notes</a> ·
  <a href="README.md">简体中文</a>
</p>

<p align="center"><sub>Windows 11 x64 · RC7 preview · Unsigned</sub></p>

<picture>
  <source media="(max-width: 620px)" srcset="docs/readme/today-narrow.png">
  <img src="docs/readme/today.png" width="100%" alt="The Today view shows what to study next, time estimates and the exam calendar.">
</picture>

*The Today view with sample courses. The screenshots show the current source build. The RC7 download still has the previous icon.*

## Pick up where you left off

You ask AI to walk you through a problem. Every step makes sense. A few days later, with the solution out of sight, you’re stuck on the first line again.

StudyDesk keeps the lesson, your questions and your practice history together. When you open it tomorrow, you can see which topic comes next and which problems are due for another try.

## Studying a course in StudyDesk

**Start with your own materials.** Whether you’re following a class or teaching yourself, choose the pages you want to cover in a PDF. AI turns them into lessons, practice questions and flashcards. Set an exam date or deadline to spread the work across the time you have. The [course overview](docs/readme/course.png) shows the topics and suggests where to start.

**Ask about the exact step that lost you.** In the sample trigonometry lesson, the diagram shows an angle of 150°. Why does the calculation use 30°? Select the relevant passage, right-click and ask the tutor for a hint. The diagram stays in view while you work it out. Each course can have several conversations, with separate drafts and attachments.

[See the lesson and tutor side by side](docs/readme/lesson.png)

**Try again without the explanation.** When a missed question comes due, solve it before opening the hint. You can also mix chapters so you have to decide which method applies without the chapter heading giving it away.

## Practice under exam conditions

Choose the topics, question types and marks. If you have a past paper, use it as a reference for a new one. A separate AI review checks the questions, answers and explanations against your instructions. A single question can be regenerated without replacing the rest of the paper. Difficulty and grading are estimates, so check them against your course materials.

## Try it with a sample course

Open the sample course to read a lesson and try an exercise before connecting an AI service. To generate your own course, choose a provider in Settings.

You can study in Chinese or English. In bilingual mode, StudyDesk asks the model to keep questions and final answers in English and explain the reasoning in Chinese. The interface language is independent.

[User guide in Chinese](StudyDesk-Guide.txt)

## Installation and privacy

Run the installer or extract the entire portable ZIP and open `StudyDesk/StudyDesk.exe`. Both use the same default library. RC7 has no Windows publisher signature. Compare `Get-FileHash` output with the [published checksums](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/SHA256SUMS.txt). Keep Windows protection enabled if the file is blocked.

StudyDesk stores courses and progress on your PC. Back up the library before upgrading and keep the unencrypted ZIP private. When you use cloud AI, the provider may receive lecture excerpts, attachments, answers and chat history. Only use material you have permission to share.

StudyDesk includes no AI credits. ChatGPT sign-in depends on your local Codex setup and account eligibility. You can also configure an OpenAI-compatible service. API charges may apply.

## Project and support

[Report an issue](https://github.com/toby601/StudyDesk/issues) · [Report a vulnerability privately](SECURITY.md) · [Build from source](PUBLIC_BUILD.md) · [Contribute](CONTRIBUTING.md)

StudyDesk is an independent modification of [Aula](https://github.com/luumlabs/aula) © 2026 Luum Labs, without upstream endorsement. StudyDesk contributors added tutor conversations, exam generation, review, backups and bilingual study. RC7 was released on 7 December 2026. The icon and interface labels in the source tree were updated on 8 December 2026.

[AGPL-3.0-only](LICENSE.md) · [Additional terms](NOTICE.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)
