<p align="center">
  <img src="resources/icon.png" alt="" width="88" height="88">
</p>

<h1 align="center">StudyDesk</h1>

<p align="center">Study at your own pace with your own materials and your choice of AI. StudyDesk keeps your lessons, questions and review schedule together on your PC.</p>

<p align="center">
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Setup-x64-0.3.0-rc.7.exe"><strong>RC7 Windows installer</strong></a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/StudyDesk-Windows-x64-0.3.0-rc.7.zip">Portable ZIP</a> ·
  <a href="https://github.com/toby601/StudyDesk/releases/tag/v0.3.0-rc.7">Release notes</a> ·
  <a href="README.md">简体中文</a>
</p>

<p align="center"><sub>Windows 11 x64 · RC8 local candidate · Public download RC7 · Unsigned</sub></p>

You can start with the sample course without a key. For your own course, connect ChatGPT via Codex, Claude, DeepSeek, Gemini or a local model.

<picture>
  <source media="(max-width: 620px)" srcset="docs/readme/today-narrow.png">
  <img src="docs/readme/today.png" width="100%" alt="The Today view shows what to study next, time estimates and the exam calendar.">
</picture>

*The Today view with sample courses. The screenshots show the current source build. The RC7 download still has the previous icon.*

## Start with a chapter

If you're following a class, pick the pages your lecturer covered this week. If you're teaching yourself, start with a chapter you've been meaning to read. StudyDesk accepts PDFs, Word documents (.docx), PowerPoint slides (.pptx), EPUB books, images and plain text. Check formulas and diagrams against the original, especially on scanned pages.

AI turns the material into lessons, practice questions and flashcards. The [course overview](docs/readme/course.png) shows how the topics fit together. Add an exam date to spread the work over the days you have left. Today’s plan shows what’s due and roughly how long it will take.

### Ask about the line that lost you

The diagram says 150°, but the next line uses 30°. Select the line, right-click and ask the [tutor beside the lesson](docs/readme/lesson.png), "Where did 30° come from? Give me a hint and let me try the rest."

You can keep a separate conversation for another solution. Each thread saves its history, drafts and attachments. You can change models mid-conversation and adjust reasoning effort on models that support it.

### Find out what you remember

A chapter title can give away which formula to use. Mix missed questions from several chapters and try them again without hints. Practice also includes matching, ordering, fill-in-the-blank and written questions.

For flashcards, rate how well you remembered each answer. StudyDesk uses FSRS to schedule the next review. The statistics page shows when you've studied and how you're doing by topic.

### Make a practice exam

Choose the topics, question types and marks. If you have a past paper, AI can use it as a guide to write new questions at a similar difficulty. A separate AI review checks the answers, explanations and your instructions. You can replace one question and keep the rest. Check disputed answers against your sources. Difficulty and grading are estimates.

## Choose your AI in Settings

| What you already use | How to connect |
| --- | --- |
| ChatGPT, Claude or OpenCode | Set up Codex CLI, Claude Code or OpenCode on your computer and sign in or configure the provider there. Access depends on your account. |
| An API key | Choose DeepSeek, Google Gemini, OpenAI, Anthropic, OpenRouter, Xiaomi MiMo, Mistral, Groq, xAI or OpenCode Zen. You can also enter a custom OpenAI-compatible endpoint and model. |
| A model on your PC | Start Ollama or LM Studio and choose an available model. Memory requirements vary by model. |

StudyDesk is free and comes without AI credits. API use may cost extra. These are connection options in the app. Model capabilities vary, especially for images and long documents.

You can set the interface and study languages separately. Choose Chinese, English or bilingual study. Bilingual mode asks AI to write questions and final answers in English and explain the reasoning in Chinese.

## RC8 preview · Libraries and plugins

Keep a semester in its own folder, or copy a library before trying a new study plan. Switching libraries restarts StudyDesk. A Markdown export gives you a readable snapshot for Obsidian, while a ZIP backup also preserves progress and tutor conversations.

Open **Settings → Plugins** to try a page counter or a course dashboard. Choose which fields a plugin can read across the active library. Updates turn the plugin off and clear its grants and stored state.

[Windows setup and upgrades](docs/WINDOWS.md#english) · [Build a plugin](docs/PLUGINS.en.md) · [RC8 changes](docs/release-notes/0.3.0-rc.8.md)

## Take your work with you

Export a library backup in Settings before moving to another PC. Restoring it creates a new library with your courses, progress, tutor conversations, drafts and draft attachments. Check paused tasks and reconnect your AI provider if needed. See the [backup and installation guide](StudyDesk-Guide.txt).

## Installation and privacy

Run the installer or extract the entire portable ZIP and open `StudyDesk/StudyDesk.exe`. Both use the same default library. RC7 has no Windows publisher signature. Compare `Get-FileHash` output with the [published checksums](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.7/SHA256SUMS.txt). Keep Windows protection enabled if the file is blocked.

StudyDesk stores courses and progress on your PC. Back up the library before upgrading and keep the unencrypted ZIP private. When you use cloud AI, the provider may receive lecture excerpts, attachments, answers and chat history. Only use material you have permission to share.

## Project and support

[Report an issue](https://github.com/toby601/StudyDesk/issues) · [Report a vulnerability privately](SECURITY.md) · [Build from source](PUBLIC_BUILD.md) · [Contribute](CONTRIBUTING.md)

StudyDesk is an independent modification of [Aula](https://github.com/luumlabs/aula) © 2026 Luum Labs, without upstream endorsement. StudyDesk contributors added tutor conversations, exam generation, review, backups and bilingual study. RC7 was released on 7 December 2026. The icon and interface labels in the source tree were updated on 8 December 2026.

[AGPL-3.0-only](LICENSE.md) · [Additional terms](NOTICE.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)
