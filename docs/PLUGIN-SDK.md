# StudyDesk 插件开发工具包 · RC9 本地预览

使用 Node.js 22.12 或更高版本，已在 Windows 11 和 Node.js 24 上验证。完整解压工具包，保留 node_modules，在包含 scripts 的目录打开 PowerShell。无需安装 StudyDesk、配置 AI 或登录账户。直接使用仓库源码时，请先安装项目依赖。

## 五分钟做一个练习统计侧栏

```powershell
node scripts/pack-extension.mjs --init my-practice
node scripts/pack-extension.mjs --check my-practice
node scripts/pack-extension.mjs --preview my-practice attempts
node scripts/pack-extension.mjs --preview my-practice
node scripts/pack-extension.mjs my-practice my-practice.sdplugin
node scripts/pack-extension.mjs --check my-practice.sdplugin
```

第一条命令从模板新建目录，以目录名作为插件 ID。用小写字母开头，可包含数字和连字符，最长 48 个字符。已有目录和已有输出包不会被覆盖。第二次打包时换一个输出文件名。

- 在 `manifest.json` 修改命令名称、描述、版本和所需权限。更新已安装插件时保留 ID，提高三段版本号。
- 在 `main.js` 编写函数体，末尾返回包含 text 的对象。可以先改“练习小结”这行标题，再运行预览。无需 import 或 export。
- `sdk.d.ts` 说明字段和返回值的类型，供编辑器参考。它不会被打包。阅读课程字段前先判断它是否存在。
- `--check` 校验清单、大小和 QuickJS 语法，不运行插件。对已有 .sdplugin 文件输出实际文件的 SHA-256。对源码目录输出将要生成的包的摘要。
- `--preview` 会执行脚本，仅预览可信插件。预览使用合成数据，不读取 StudyDesk 资料库，不发送 AI 请求。侧栏内容以 JSON 显示。

## 读懂预览

`restricted` 展示无课程授权的结果。指定 `attempts` 后，`granted` 应显示“课程 1”、2 次作答和 75% 的得分率。省略授权参数时，工具模拟清单申请的全部字段，这时标题变成 Lecture 22 · Ideal Gas Law。75% 来自两次模拟得分 1 和 0.5。它们与个人学习记录无关。

用逗号分隔字段，例如 `attempts,topics`。不能模拟清单未申请的权限。预览使用默认选项；订阅 navigation 时先模拟一次页面切换。单次预览内保留返回的状态，退出后丢弃。预览不会模拟真实安装、更新确认或多次重启。

## 安装到桌面

建议用隔离资料库。打开「设置 → 插件中心 → 手动安装与导出 → 安装 JavaScript 插件」，选择生成的 .sdplugin 文件。到「已安装」启用，先只授予练习记录，运行后再按需授予主题摘要。授权覆盖当前资料库的所有课程。撤销字段会清空该插件的状态。

## English quick start

Extract the entire kit, including node_modules. From its root, run the PowerShell commands above with Node.js 22.12 or later. Edit manifest.json and the function body in main.js. The SDK declaration file is for editor assistance. Use a fresh directory and output filename.

Check validates the manifest and syntax without executing the plugin. Preview runs trusted code in QuickJS with synthetic data only. Compare the restricted result with an attempts-only grant and then the full grant. The sample shows two attempts at 75%. The title appears only with the topics grant. Install the resulting file via Settings → Plugins → Install and export. Enable it under Installed. Permissions apply to all courses in the selected library.

StudyDesk contributors, 2026-12-08. This development preview adds local project creation, validation and offline simulation to the StudyDesk plugin tools. See LICENSE.md, NOTICE.md and the licenses alongside the bundled QuickJS packages.

## RC9 笔记建议接口 / Note proposals

在清单中声明 `"noteTransform": true`，示例见 `examples/vault/note-review.json`。执行 `node scripts/pack-extension.mjs --preview examples/vault/note-review.json` 可以查看模拟笔记的修改前后内容。

在课程笔记中由用户单次授权后，`sdk.event` 为 `note`，`sdk.note` 是当前正文。返回 `{ note: 新正文 }`，正文不能为空。该调用使用空课程数组、空页面名和独立的空状态，不保存返回的状态。输出 JSON 总长上限 32768 个 UTF-16 单元，正文最多 64 KiB。普通 command 调用仍要返回 text。不要为此申请整个资料库的 notes 权限。RC8 无法安装带该字段的插件。

Set `noteTransform` to true for a one-time suggestion. On the note event return a non-empty note string in an object. The host shows a preview and waits for user confirmation. The plugin gets no course list or previous state in this invocation. RC8 does not support this manifest field.
