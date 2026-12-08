# StudyDesk 资料库和插件 · RC8

[RC9 开发工具预览 · 新建插件、检查和模拟运行](PLUGIN-SDK.md)

[English](PLUGINS.en.md) · [Windows 安装与升级](WINDOWS.md) · [示例源码](../examples/vault/)

## RC9 本地预览 · 课程笔记

桌面端点「更多栏目 → 展开侧边栏 → 课程笔记」，选择课程。Home 保留原笔记。输入标题可以搜索，也可以点「新建」，填写正文后预览并确认。每门课可另建 100 篇，每篇最多 64 KiB。清空附加笔记并确认会移除它。重启前，每篇可单独撤销最后一次修改。

在正文里写入 `[[温度]]`，保存后点「链接到」下的标题。加号表示目标尚未建立。打开目标后，「引用本文」列出同课程中提到它的笔记。标题按原文精确匹配，代码示例中的标记也会识别。

正文保存在课程进度中，外部 Markdown 文件需要手动导入、导出。保留导出文件首行标记，以便检查课程、笔记和版本。授予插件 notes 权限会开放所有课程的笔记，单次笔记修改建议只传入当前正文。

## 先在副本里试用

在「设置 → 数据」选择「复制资料库到其他文件夹」，选择空文件夹，再点「重启并切换」。新建空库用「在空文件夹新建资料库」。要重新打开一个库，请选包含 `.studydesk-id` 和 `settings.json` 的目录。Markdown 导出目录不能作为资料库打开。

1. 在「设置 → 插件中心 → 发现」点「浏览在线插件」。不联网也能查看内置插件。
2. 搜索「查看学习页面访问次数」，安装后到「已安装」中启用。它会读取页面名称，无需授权个人笔记。
3. 切换几个学习页面再运行插件，侧栏应列出访问次数。要查看课程数据，可试试「课程学习统计 Plus」。仅勾选愿意共享的字段，授权范围是当前库里的所有课程。
4. 停用保留授权和状态。撤销任一字段会清空该插件的状态。卸载后要重新安装才能使用。

## 选择接口

需要把课程内容写成文件时，用声明式导出规则。需要在侧栏展示统计或响应页面切换时，用 JavaScript 插件。两类文件都可以是 JSON，但入口和字段不同。

## RC9 预览 · 往返编辑个人笔记

打开「设置 → 插件中心 → 课程笔记」，选择课程。每门课有一份个人 Markdown 笔记，保存在该课程进度中。编辑后点「预览修改」，核对左右两栏并确认。离开设置前先确认保存。桌面端支持以下步骤。

1. 点「导出 Markdown」，选择新的 .md 文件名。已有文件不会被覆盖。在 Obsidian 或文本编辑器中修改正文，保留首行标记。
2. 回到同一门课程，点「导入 Markdown」。带标记的文件会核对课程标识和原始笔记摘要。若应用中的内容已变化，保留两份文字，重新读取应用内笔记，导出新文件再合并。没有标记的普通 Markdown 只显示预览，无法检测过期内容。
3. 点「确认替换」后可撤销本次启动以来该课程的最后一次修改。撤销只改个人笔记，不回退学习记录。重启后撤销记录清空。
4. 在「手动安装与导出」安装 [添加复习问题](../examples/vault/note-review.json)，启用后回到「课程笔记」，选插件并点「允许一次并预览」。只有这次调用会收到当前笔记，确认前不会写入。之前授予其他插件的 notes 权限也覆盖这份笔记，请检查已授权列表。

文件使用 UTF-8，正文最多 64 KiB。导出文件含私人内容。手动导入导出不会在后台监视文件，也不会同步整个 Obsidian 仓库。下文的批量 Markdown 导出仍是独立快照。

## 用 Obsidian 打开课程笔记

在桌面版「设置 → 插件中心 → 手动安装与导出」选「导出 Markdown 课程笔记」。确认范围，选一个位于当前 StudyDesk 数据目录之外的文件夹。每次导出都会生成独立的 StudyDesk- 开头的子目录。在 Obsidian 里选择「打开本地仓库」，打开这个子目录，从 Index.md 进入各门课程。也可以直接用文本编辑器打开。

导出涵盖当前资料库所有课程。每门课一份文件，含主题摘要、学习目标清单和术语。文件可自行编辑或移动。再次导出会生成新目录，保留先前的修改。导出中断时可能留下部分文件，Index.md 最后写入。请自行保管导出的内容，尤其在选择云盘目录时。

这些文件是一次性快照。勾选清单不会改变 StudyDesk 进度。原始讲义、完整课文、练习、进度和导师历史仍由应用管理。换机请另做完整 ZIP 备份。

## 写第一个插件

把 [术语导出示例](../examples/vault/glossary.json) 保存为 UTF-8 JSON。在「设置 → 插件中心 → 手动安装与导出 → 运行导出插件（JSON）」选择文件。宿主会显示插件标识、格式和请求的字段，确认后再选择输出位置。也可以选「安装导出插件」，导入后默认停用。检查字段后启用，点击运行并确认导出范围。安装记录和开关按本机资料库保存，卸载会移除该条记录。导出插件只接受声明式规则。

| 字段 | 约定 |
|---|---|
| api | 整数 1 |
| id | 小写英文字母开头，可含小写字母、数字及连字符，最长 48 个字符 |
| sections | 非空且不可重复。topics 取主题名称和摘要，objectives 取学习目标，glossary 取术语和定义，notes 取个人笔记，attempts 取练习记录，reviews 取卡片到期时间 |
| format | markdown 或 json |

[练习和复习示例](../examples/vault/study-records.json) 请求 attempts 和 reviews。JSON 中 attempts 每项含 exerciseID、date、credit、hints，reviews 每项含 id 和 due，notes 是笔记键到正文的映射。标题始终包含在内。JSON 输出每门课一个对象，title 为字符串，topics 为含 title 和 summary 的对象数组，objectives 为字符串数组，glossary 为含 term 和 definition 的对象数组。未申请的字段不写入。文件编号只在本次导出内有效。清单最大 8192 字节，不接受额外字段。远程客户端不能调用此接口。

## 插件目录与打包

在「发现」中查看内置和在线插件，点开卡片核对版本、用途和请求字段。点安装后，检查权限并启用。也可通过「安装 JavaScript 插件」打开本地 .sdplugin 或旧版 JSON 文件。目录随应用分发。安装记录只属于当前资料库。

.sdplugin 是最长 64 KiB 的 UTF-8 JSON 单文件包。api 必须为 1，version 使用三段数字，例如 1.0.0。无版本号的旧版 JSON 仍可安装。重复 ID 会被拒绝。卸载会清除插件状态。

安装项目依赖后，在仓库根目录运行以下命令。工具使用 QuickJS 检查语法，保留已有输出文件。也可把输入路径换成包含 manifest.json 和 main.js 的目录，脚本写成以 sdk 为参数的函数体。

```sh
node scripts/pack-extension.mjs examples/vault/study-dashboard-plus.json dashboard.sdplugin
```

### 发布前自查

- `command` 是非空名称，最多 80 个字符。`description` 最多 500 个字符。每个资料库最多安装 16 个 JavaScript 插件。
- `events` 用 `[]` 或 `["navigation"]`。脚本不能为空。打包工具检查语法，安装时应用还会检查权限、选项、重复 ID 和额外字段。
- 用「手动安装与导出 → 安装 JavaScript 插件」测试新包。先不授权，再只打开一个字段，检查插件能否处理缺失数据。关闭并重启，检查状态是否符合预期。
- 如需手动从 GitHub 安装，使用含 40 位提交哈希的 `raw.githubusercontent.com` 原始链接和包的 SHA-256。用 PowerShell 执行 `Get-FileHash .\dashboard.sdplugin -Algorithm SHA256`。如果文件与校验值来自同一来源，仍需判断作者是否可信。

## 更新与回退

在插件的「详情与配置」中选择「从文件更新」。更新包应使用相同 ID 和更高的三段版本号。确认前可查看新增权限。更新保留兼容的选项、配色和布局。只保留上一个版本，回退一次后该入口消失。更新与回退都会停用插件并清除授权和运行状态，取消时保留当前版本。

「从 GitHub 安装或更新」接受固定提交的原始文件链接，例如 `https://raw.githubusercontent.com/owner/repo/<40位提交哈希>/dist/demo.sdplugin`。填写发布者提供的 SHA-256，点击下载并校验。程序拒绝跳转、超出 64 KiB 的响应和摘要不符的文件。摘要用于核对文件内容，发布者身份需自行确认。

## JavaScript 插件预览

在「设置 → 插件中心」选择「安装 JavaScript 插件」，打开[页面计数示例](../examples/vault/page-visits.json)，启用后切换页面。按 Ctrl+K 搜索「查看学习页面访问次数」，回车打开文字侧栏。

清单含 api（1）、id、command（命令名称）、events（空数组或只含 navigation）和 script（同步函数体）。脚本读取 sdk.event、sdk.page 和 sdk.state，返回含 text 和可选 state 的对象。可选的 permissions 数组接受 topics、objectives、glossary、notes、attempts、reviews。用户在插件管理中逐项授权，范围涵盖当前资料库全部课程。topics 同时授予课程标题。手动运行命令时，sdk.courses 提供已授权字段的对象数组，结构沿用上面的 JSON 导出格式。无授权或页面切换时数组为空。数据总量上限 512 KiB。撤销任一字段会清空该插件的全部状态。停用保留授权和状态。可试用[学习概览](../examples/vault/study-overview.json)。

只有申请 navigation 的插件能获取页面名。command 事件打开文字侧栏，navigation 事件只更新状态。状态按资料库和插件保存，卸载时清除。

### 配置和侧栏组件

清单可选填 description 和 options。每个选项包含 key、label 和 choices，首个选项是默认值。脚本通过 sdk.settings.options 读取用户保存的选择。最多 12 项，每项支持 2 到 12 个不同的字符串。参见[课程学习统计 Plus](../examples/vault/study-dashboard-plus.json)。在「设置 → 外观 → 应用配色」选择主色，侧栏选择跟随应用即可同步。

打开插件下的「详情与配置」，可选择跟随应用、松绿或靛蓝，紧凑显示会缩小统计行间距。脚本可读取 sdk.settings.compact。返回对象除 text 外可含 rows 数组，每行提供 label 和 value 字符串，可选 percent 数值（0 到 100）。最多 40 行，标签最长 120 个字符，值最长 200 个字符。参见[课程学习统计](../examples/vault/study-dashboard.json)。

QuickJS 每次调用使用新线程，脚本内存限制 8 MiB，执行时间预算 120 毫秒，线程超时 3 秒。返回 JSON 限 32768 个 UTF-16 代码单元，文字限 4096。仅供本地预览，使用自己信任的插件。

## 兼容范围

RC8 的插件接口为 API 1。脚本只能通过宿主提供的数据读取课程，不能直接改写课程或复习计划。插件中心使用 [StudyDesk 在线目录](https://github.com/toby601/StudyDesk/tree/plugins)，打包成功不会自动上架。Obsidian 可以打开 Markdown 快照，StudyDesk 不能直接加载 Obsidian 或 Joplin 插件。

[社区插件提交与审核](PLUGIN-REVIEW.md)
