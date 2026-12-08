# StudyDesk plugins · RC8

[RC9 developer preview · scaffold, validate and simulate a plugin](PLUGIN-SDK.md)

[中文](VAULT.md) · [Windows setup](WINDOWS.md#english) · [Example files](../examples/vault/)

## Try a plugin

Open **Settings → Plugins → Discover**. Browse the built-in entries offline or select **Browse online plugins**. Install the page counter (`page-visits`), enable it under **Installed**, visit a few pages, then run it. The sidebar should show counts by page. It needs page names but no course content.

For a dashboard, try `study-dashboard-plus`. Review each requested field before granting access. A grant covers **every course in the active library**. Start in a copy of your library if you want to experiment.

## Pick the right format

| Goal | Example | Entry point |
|---|---|---|
| Export terms as files | [glossary.json](../examples/vault/glossary.json) | Install and export → run an export plugin |
| Export attempts and review dates | [study-records.json](../examples/vault/study-records.json) | Same export tool |
| Count page visits | [page-visits.json](../examples/vault/page-visits.json) | Install a JavaScript plugin |
| Display configurable rows | [study-dashboard-plus.json](../examples/vault/study-dashboard-plus.json) | Install a JavaScript plugin |

Export rules are declarative JSON with `api`, `id`, `sections` and `format` (`json` or `markdown`). Use a nonempty list of distinct sections and keep the file within 8 KiB. Markdown exports are snapshots. Changes in Obsidian do not sync back. Use a ZIP backup to transfer progress and chats.

## Package and test a command

With project dependencies installed, run these commands in PowerShell at the repository root. Choose a fresh output path on each run.

```powershell
node scripts/pack-extension.mjs examples/vault/study-dashboard-plus.json dashboard.sdplugin
Get-FileHash .\dashboard.sdplugin -Algorithm SHA256
```

The input can also be a directory containing `manifest.json` and `main.js`. Write the script as a synchronous function body that receives `sdk`. The packer checks syntax. StudyDesk validates the manifest again on installation.

- Use UTF-8 JSON up to 64 KiB, `api: 1`, a three-part numeric version and an ID matching `^[a-z][a-z0-9-]{0,47}$`. Supply a nonblank `command` of up to 80 characters, a nonblank `script` and `events` set to `[]` or `["navigation"]`.
- Request only the fields you need in `permissions`. The available names are `topics`, `objectives`, `glossary`, `notes`, `attempts` and `reviews`. Only `topics` includes the course title for JavaScript plugins.
- On a manual command, `sdk.courses` contains granted fields. It is empty without grants and on navigation. Subscribing to navigation exposes `sdk.page`. Use `sdk.event`, `sdk.state` and `sdk.settings.options` for context.
- Return an object with `text` and optional `state` and `rows`. Each row needs string fields `label` and `value` and may include `percent` from 0 to 100. Keep text within 4,096 UTF-16 units and rows within 40. Navigation only updates state.

Try running with no grants and with one grant, then restart. Disabling preserves grants and state. Revoking a field clears stored state. Updates require the same ID and a higher version. Updating or rolling back disables the plugin and clears its grants and state. Only one previous version is retained.

Manual GitHub installs require a raw URL pinned to a 40-character commit and a matching SHA-256 digest. Verify the source independently. Packaging does not publish a plugin to the [catalog](https://github.com/toby601/StudyDesk/tree/plugins).

[Community submissions and review](PLUGIN-REVIEW.md)
