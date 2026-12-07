<p align="center">
  <img src="resources/icon.png" alt="" width="88" height="88">
</p>

<h1 align="center">StudyDesk</h1>

<p align="center">A Windows study app for students who take classes in English and prefer explanations in Chinese.</p>

<p align="center">
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Setup-x64-0.3.0-rc.7.exe"><strong>Windows installer</strong></a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Windows-x64-0.3.0-rc.7.zip">Portable ZIP</a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/tag/v0.3.0-rc.7">Release notes</a> ·
  <a href="README.md">简体中文</a>
</p>

<p align="center"><sub>Windows 11 x64 · RC7 preview · Unsigned</sub></p>

<picture>
  <source media="(max-width: 620px)" srcset="docs/readme/lesson-narrow.png">
  <img src="docs/readme/lesson.png" width="100%" alt="Reference angles in the built-in trigonometry course. The diagram shows a 150° angle and its 30° reference angle.">
</picture>

*The built-in trigonometry lesson in the current source build. [Open the wide view with the tutor](docs/readme/lesson.png). RC7 uses the earlier icon.*

## Why keep the question in English?

Suppose you can translate *terminal side* but still can’t tell which line it refers to. In the lesson above, you can select the phrase, right-click and ask the tutor in Chinese why the reference angle is 30° when the original angle is 150°. The draft in the screenshot hasn’t been sent.

StudyDesk keeps the lesson open while you ask follow-up questions. In bilingual mode, the AI is asked to write questions and final answers in English and explain the reasoning in Chinese. You can also study entirely in English or Chinese. The interface language is a separate setting.

## From a lecture to a review session

Start with the sample course if you want to try the reader and exercises before connecting an AI provider. To study your own material, select a PDF and the pages you need. Your chosen model uses that material to generate a course.

- **While reading**, keep separate conversations for different questions in the same course. Each thread remembers its history, unsent drafts and attachments. Model and reasoning options vary by provider.
- **After practice**, return to missed questions when they’re due or mix chapters for a review session. Try the question again before looking at the explanation.
- **Before an exam**, choose the topics, question types and marks. A past paper can guide generation. A second AI pass checks the proposed questions and answers and can regenerate individual items. Check the results against your course material, especially the difficulty and scoring.

[View the sample course overview](docs/readme/course.png) · [Read the Chinese user guide](StudyDesk-Guide.txt)

## Installation and privacy

Run the installer or extract the entire portable ZIP and open `StudyDesk/StudyDesk.exe`. Both use the same default library. RC7 has no Windows publisher signature. Compare `Get-FileHash` output with the [published checksums](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/SHA256SUMS.txt). Keep Windows protection enabled if the file is blocked.

StudyDesk stores courses and progress on your PC. Back up the library before upgrading and keep the unencrypted ZIP private. When you use cloud AI, the provider may receive lecture excerpts, attachments, answers and chat history. Only use material you have permission to share.

StudyDesk includes no AI credits. ChatGPT sign-in depends on your local Codex setup and account eligibility. You can also configure an OpenAI-compatible service. API charges may apply.

## Project and support

[Report an issue](https://github.com/toby601/StudyDesk/issues) · [Report a vulnerability privately](SECURITY.md) · [Build from source](PUBLIC_BUILD.md) · [Contribute](CONTRIBUTING.md)

StudyDesk is an independent modification of [Aula](https://github.com/luumlabs/aula) © 2026 Luum Labs, without upstream endorsement. StudyDesk contributors added bilingual study, tutor conversations, exam generation, review and backup workflows. RC7 was released on 7 December 2026. The icon and interface labels in the source tree were updated on 8 December 2026.

[AGPL-3.0-only](LICENSE.md) · [Additional terms](NOTICE.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)
