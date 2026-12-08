# Windows 11 x64 安装与升级

[English](#english) · [公开下载](https://github.com/toby601/StudyDesk/releases) · [插件入门](VAULT.md)

## 先确认版本

在发布页展开对应版本的 Assets。以下文件名以 RC8 为例。如果页面只有 RC7，就使用 RC7 对应的文件和校验表。GitHub 自动生成的 Source code 压缩包不能直接启动。

| 你想做什么 | 选择哪个文件 |
|---|---|
| 通过开始菜单启动，日后从系统卸载 | `StudyDesk-Setup-x64-0.3.0-rc.8.exe` |
| 解压到自己选的文件夹 | `StudyDesk-Windows-x64-0.3.0-rc.8.zip` |
| 核对文件完整性 | 同一版本的 `SHA256SUMS.txt` |
| 查阅对应源码 | `StudyDesk-source.zip` |

**免安装版默认也会使用本机资料库。** 想单独试用，请先备份，再在「设置 → 数据」新建空库或复制资料库，重启并切换。

## 下载后先校验

把安装包和校验表放在同一个文件夹，在该目录打开 PowerShell。使用免安装版或其他版本时，把第一行改成实际文件名。

```powershell
$file = 'StudyDesk-Setup-x64-0.3.0-rc.8.exe'
$rows = @(Get-Content -LiteralPath .\SHA256SUMS.txt | Where-Object { ($_ -split '\s+', 2)[1] -eq $file })
if ($rows.Count -ne 1) { throw 'No unique checksum for this file' }
$expected = ($rows[0] -split '\s+', 2)[0]
if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $expected) { throw 'SHA-256 mismatch' }
'OK'
```

只有输出 OK 才继续。校验失败时重新核对版本和下载来源。RC8 的更新清单带有 Ed25519 签名，Windows 安装程序尚无受信发布者签名。系统拦截时请停止安装，保留安全防护。

## 首次启动

运行安装程序，或将 ZIP 完整解压到新目录，打开 `StudyDesk\StudyDesk.exe`。先试示例课，无需密钥。用自己的讲义时，在设置中选择 AI 服务，确认费用和资料发送范围，再用一小节试生成。

## 从 RC7 升级或回退

1. 在「设置 → 数据」导出 ZIP 备份。完全退出 StudyDesk，包括托盘程序。保留旧程序及原始资料库的离线副本。自选资料库目录也要单独复制。
2. 安装新版或解压到新文件夹。打开原来的课，检查最近一次作答、待复习错题、导师对话和草稿。已有资料正常时无需重复恢复。
3. 换机时使用「从 ZIP 恢复」。恢复会新建资料库。检查暂停的任务，重新连接 AI。备份可能包含私人附件，请按未加密文件保管。
4. 要回退，先退出并另存新数据，再用升级前的副本和旧程序。不要让旧版直接覆盖新版资料库。具体目录、卸载和反馈步骤见[使用说明](../StudyDesk-Guide.txt)。

## English

Choose the installer for a Start menu entry or extract the entire portable ZIP and open `StudyDesk\StudyDesk.exe`. Both use the same default library. Download `SHA256SUMS.txt` from the same release and run the PowerShell block above with your exact filename. Stop if verification fails or Windows blocks the program. The RC8 update manifest is signed with Ed25519. The Windows executable has no trusted publisher signature.

Before upgrading, export a ZIP backup in Settings, quit the tray app and keep offline copies of your library folders and old program. Install or extract to a fresh folder. Check a recent answer, due reviews, tutor chats and drafts. Restore a trusted ZIP only when needed. It creates a separate library. Reconnect your AI provider and check paused tasks. Keep backups private. To roll back, preserve new work separately and use the old program with the pre-upgrade copy.
