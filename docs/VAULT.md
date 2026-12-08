# StudyDesk 资料库和插件接口预览

## 用 Obsidian 打开课程笔记

在桌面版「设置 → 插件中心」选「导出 Markdown 课程笔记」。确认范围，选一个位于当前 StudyDesk 数据目录之外的文件夹。每次导出都会生成独立的 StudyDesk- 开头的子目录。在 Obsidian 里选择「打开本地仓库」，打开这个子目录，从 Index.md 进入各门课程。也可以直接用文本编辑器打开。

导出涵盖当前资料库所有课程。每门课一份文件，含主题摘要、学习目标清单和术语。文件可自行编辑或移动。再次导出会生成新目录，保留先前的修改。导出中断时可能留下部分文件，Index.md 最后写入。请自行保管导出的内容，尤其在选择云盘目录时。

这些文件是一次性快照。勾选清单不会改变 StudyDesk 进度。原始讲义、完整课文、练习、进度和导师历史仍由应用管理。换机请另做完整 ZIP 备份。

## 写第一个插件

把 [术语导出示例](../examples/vault/glossary.json) 保存为 UTF-8 JSON。在「设置 → 插件中心 → 运行导出插件」选择文件。宿主会显示插件标识、格式和请求的字段，确认后再选择输出位置。也可以选「安装导出插件」，导入后默认停用。检查字段后启用，点击运行并确认导出范围。安装记录和开关按本机资料库保存，卸载会移除该条记录。导出插件只接受声明式规则。

| 字段 | 约定 |
|---|---|
| api | 整数 1 |
| id | 小写英文字母开头，可含小写字母、数字及连字符，最长 48 个字符 |
| sections | 非空且不可重复。topics 取主题名称和摘要，objectives 取学习目标，glossary 取术语和定义，notes 取个人笔记，attempts 取练习记录，reviews 取卡片到期时间 |
| format | markdown 或 json |

[练习和复习示例](../examples/vault/study-records.json) 请求 attempts 和 reviews。JSON 中 attempts 每项含 exerciseID、date、credit、hints，reviews 每项含 id 和 due，notes 是笔记键到正文的映射。标题始终包含在内。JSON 输出每门课一个对象，title 为字符串，topics 为含 title 和 summary 的对象数组，objectives 为字符串数组，glossary 为含 term 和 definition 的对象数组。未申请的字段不写入。文件编号只在本次导出内有效。清单最大 8192 字节，不接受额外字段。远程客户端不能调用此接口。

## 插件目录与打包

在「设置 → 插件中心 → 浏览内置插件」查看版本、功能和可申请的权限。点安装后，检查权限并启用。也可通过「安装 JavaScript 插件」打开本地 .sdplugin 或旧版 JSON 文件。目录随应用分发。安装记录只属于当前资料库。

.sdplugin 是最长 64 KiB 的 UTF-8 JSON 单文件包。api 必须为 1，version 使用三段数字，例如 1.0.0。无版本号的旧版 JSON 仍可安装。重复 ID 会被拒绝。卸载会清除插件状态。

安装项目依赖后，在仓库根目录运行以下命令。工具使用 QuickJS 检查语法，保留已有输出文件。也可把输入路径换成包含 manifest.json 和 main.js 的目录，脚本写成以 sdk 为参数的函数体。

```sh
node scripts/pack-extension.mjs examples/vault/study-dashboard-plus.json dashboard.sdplugin
```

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

## 后续设计，尚未实现

1. 让用户在启动时创建、打开或切换独立目录。将课程、学习记录与附件放到用户选定的位置，账户和设备密钥保留在本机。先复制和校验，保留原库供回退。为课程和笔记分配稳定标识，处理外部编辑冲突。
2. 定义带版本的课程、笔记、卡片、练习、复习事件和命令接口。按资料库授权，插件状态按插件标识隔离。先提供只读权限，再为写操作增加预览和撤销。
3. 将可执行插件放在受限进程，按权限通过消息调用宿主。单独管理网络、AI 费用与文件访问。支持停用、安全模式、版本兼容检查和故障恢复后，再开放社区分发。

设计参考 [Obsidian Vault](https://docs.obsidian.md/Plugins/Vault) 和 [Joplin 插件架构](https://joplinapp.org/help/dev/spec/plugins/)。目前不兼容两者的插件二进制或脚本。
