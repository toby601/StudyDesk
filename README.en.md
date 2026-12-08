<p align="center">
  <img src="resources/icon.png" alt="" width="64" height="64">
</p>

<h1 align="center">StudyDesk</h1>

[简体中文](README.md) · [All releases](https://github.com/toby601/StudyDesk/releases/)

**Turn your own lecture notes into a course. A few days later, see what you can still solve on your own.**

StudyDesk is a free, open-source Windows app for students and independent learners. Bring this week’s slides or a textbook you’re working through. Each day you’ll see where to pick up and which problems to try again.

## [Download StudyDesk RC9](https://github.com/toby601/StudyDesk/releases/tag/v0.3.0-rc.9) · Windows 11 x64 preview

| [**Download installer · EXE**](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.9/StudyDesk-Setup-x64-0.3.0-rc.9.exe) | [**Download portable build · ZIP**](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.9/StudyDesk-Windows-x64-0.3.0-rc.9.zip) |
| --- | --- |
| For everyday use. Run the installer. | To try it first, extract the entire ZIP and run `StudyDesk/StudyDesk.exe`. |

Choose one download, about 218 MiB each. Windows binaries are unsigned. [SHA-256 checksums](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.9/SHA256SUMS.txt) · [Setup and upgrades](docs/WINDOWS.md#english)

**Just looking around?** Try a sample course without a key. To build your own, connect ChatGPT, Claude, DeepSeek, Gemini or a local model.

[Linked notes](#find-the-same-idea-in-another-course) · [Markdown sync](#keep-your-notes-in-your-own-folder) · [Plugins and SDK](#add-tools-with-plugins)

<picture>
  <source media="(max-width: 620px)" srcset="docs/readme/today-narrow.png">
  <img src="docs/readme/today.png" width="100%" alt="The Today view shows what to study next, time estimates and the exam calendar.">
</picture>

*The Today view with sample courses. The screenshots show the current source build.*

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

## Find the same idea in another course

When a gas pushes a piston, how does that relate to the work you studied in mechanics? Search for “piston” across notes, course materials, past mistakes and tutor chats. Link your thermodynamics note to the one on work. A backlink lets you follow the connection in either direction.

*Preview of the new graph layout. The RC9 download uses the earlier design.*

![Notes from two physics lectures connected through work](docs/readme/knowledge-graph.png)

Use the local graph to see one note’s neighbors or zoom out to the whole library. For AI suggestions, preview the first 100 note titles before sending. You can include the first 240 characters of each note. You decide which links to save.

## Choose your AI in Settings

| What you already use | How to connect |
| --- | --- |
| ChatGPT, Claude or OpenCode | Set up Codex CLI, Claude Code or OpenCode on your computer and sign in or configure the provider there. Access depends on your account. |
| An API key | Choose DeepSeek, Google Gemini, OpenAI, Anthropic, OpenRouter, Xiaomi MiMo, Mistral, Groq, xAI or OpenCode Zen. You can also enter a custom OpenAI-compatible endpoint and model. |
| A model on your PC | Start Ollama or LM Studio and choose an available model. Memory requirements vary by model. |

StudyDesk is free and comes without AI credits. API use may cost extra. These are connection options in the app. Model capabilities vary, especially for images and long documents.

You can set the interface and study languages separately. Choose Chinese, English or bilingual study. Bilingual mode asks AI to write questions and final answers in English and explain the reasoning in Chinese.

## Keep your notes in your own folder

Already using Obsidian? Sync course notes to a local Markdown folder and keep writing in your editor. If both copies change, compare them before merging. Folder history is stored in plain text. Back it up separately.

Keep a semester in its own library, or copy a library before trying a new study plan. Switching libraries restarts StudyDesk. Use a ZIP backup to keep your progress, mistakes and tutor chats alongside your notes.

## Add tools with plugins

Open **Settings → Plugins → Discover** to browse built-in examples or the online catalog. You can also install a local package.

| What you want to do | Try this example |
| --- | --- |
| Compare practice across courses | [Course dashboard](examples/vault/study-dashboard-plus.json) |
| See which pages you visit most | [Page counter](examples/vault/page-visits.json) |
| Use your data elsewhere | [Export terms](examples/vault/glossary.json) or [export attempts and review dates](examples/vault/study-records.json) |

Each field you grant covers **every course in the active library**. Compare permissions before updating, grant access again after an update, or roll back to a previous version.

**Building a plugin?** The [SDK preview](docs/PLUGIN-SDK.md) lets you scaffold a sidebar, check permissions, simulate it with sample data and package it as a `.sdplugin` without an AI account. StudyDesk has its own plugin format. Obsidian plugins cannot be installed directly.

[Windows setup and upgrades](docs/WINDOWS.md#english) · [Build a plugin](docs/PLUGINS.en.md) · [RC9 changes](docs/release-notes/0.3.0-rc.9.md)

## Take your work with you

Export a library backup in Settings before moving to another PC. Restoring it creates a new library with your courses, progress, tutor conversations, drafts and draft attachments. Check paused tasks and reconnect your AI provider if needed. See the [backup and installation guide](StudyDesk-Guide.txt).

## Installation and privacy

Run the installer or extract the entire portable ZIP and open `StudyDesk/StudyDesk.exe`. Both use the same default library. RC9 has no Windows publisher signature. Compare `Get-FileHash` output with the [published checksums](https://github.com/toby601/StudyDesk/releases/download/v0.3.0-rc.9/SHA256SUMS.txt). Keep Windows protection enabled if the file is blocked.

StudyDesk stores courses and progress on your PC. Back up the library before upgrading and keep the unencrypted ZIP private. When you use cloud AI, the provider may receive lecture excerpts, attachments, answers and chat history. Only use material you have permission to share.

## Project and support

[Report an issue](https://github.com/toby601/StudyDesk/issues) · [Report a vulnerability privately](SECURITY.md) · [Build from source](PUBLIC_BUILD.md) · [Contribute](CONTRIBUTING.md)

StudyDesk is an independent modification of [Aula](https://github.com/luumlabs/aula) © 2026 Luum Labs, without upstream endorsement. StudyDesk contributors added tutor conversations, exam generation, review, backups and bilingual study. RC7 was released on 7 December 2026. The icon and interface labels in the source tree were updated on 8 December 2026.

[AGPL-3.0-only](LICENSE.md) · [Additional terms](NOTICE.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)
