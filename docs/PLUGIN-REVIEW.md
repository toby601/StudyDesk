# 社区插件提交与审核 · RC9 本地预览

## 提交插件

从 [开发工具包](PLUGIN-SDK.md) 生成单文件包，用 `--check` 取得 SHA-256。提交时按 [插件申请表](../.github/ISSUE_TEMPLATE/plugin.yml) 提供公开源码的固定提交、许可证、包地址、哈希、变更说明和每项权限的用途。请使用模拟数据。安全漏洞请按 [安全政策](../SECURITY.md) 私下报告。

## 维护者复核

1. 确认作者和原仓库的关系，核对许可证及再分发权。使用固定提交的源码与单独下载的包，不运行投稿仓库的安装脚本。
2. 在本项目根目录执行下面的检查。首次提交省略最后一个参数。旧包应来自当前正式目录，核对其摘要。命令只检查清单、语法、摘要、版本递增及权限差异，不执行投稿脚本，也不自动批准。
3. 对照公开源码和实际包，检查脚本、事件、字段、选项和写入状态。重新打包并核对摘要。记录新增权限的必要性、无权限和撤销授权时的表现，以及复核结论。
4. 人工审阅后才在隔离资料库试运行。检查安装后默认停用，更新后授权和状态清空，重启后可回退。不要导入真实个人资料。
5. 获准发布后先将包放入项目的 plugins 分支，再用包所在的不可变提交构建目录条目。目录由维护者单独更新。申请表、检查脚本和桌面预览都不会上传文件。

```powershell
$digest = Read-Host 'SHA-256'
node scripts/review-extension.mjs candidate.sdplugin $digest previous.sdplugin
```

## 目录字段

`catalog.json` 仍为数组。每项的 id、version、command、description、permissions、events 与包一致。url 必须指向 toby601/StudyDesk 的 raw 文件且包含 40 位提交哈希，sha256 为 64 位小写十六进制。整个目录上限 64 KiB、100 项。

RC9 支持可选的 author（最多 80 字符）和 history（1 至 12 项）。每项包含 version 和 notes（最多 500 字符），从当前版本开始严格降序。这两个字段只写入目录，不写入插件清单。作者信息是目录声明，不能替代数字签名。旧目录没有这些字段时，只有已知摘要的两个示例显示内置说明。

## English

Submit a public source commit, license, package URL, SHA-256, change notes and justification for each permission using the issue form. Reviewers must verify authorship and distribution rights, compare the package with its source, and test grants, restart and rollback in an isolated library. The offline command above compares versions and permissions without executing guest code. Its output requires human review. It never publishes an entry.
