# StudyDesk 的 Mac 签名与安装验收

公开的预览构建使用临时签名。GitHub 只运行模拟凭据测试，不保存开发者私钥。请勿用上游 Aula 的 release-local.sh 发布 StudyDesk。

## 在自己的 Mac 上准备

需要原生架构的 Node 24、Go（见 native/tsnet/go.mod）、Xcode 命令行工具及钥匙串中的 Developer ID Application 证书和私钥。用 security find-identity -v -p codesigning 查看证书指纹，用 xcrun notarytool store-credentials studydesk-notary 交互配置公证。不要将凭据写入仓库。

在项目根目录运行，替换前两项。默认只检查身份及公证服务连接。

```bash
export STUDYDESK_TEAM_ID='你的十位团队编号'
export STUDYDESK_CERT_SHA1='你的四十位大写证书指纹'
export STUDYDESK_NOTARY_PROFILE='studydesk-notary'
bash scripts/build/mac-signed.sh --check
```

## 构建

确认 git log -1 对应已审查的提交。bash scripts/build/mac-signed.sh --build 使用 HEAD 在临时目录中构建本机架构版本，会将应用和 DMG 提交给 Apple 公证。检查签名、装订票据、系统准入和安装链接后，才会输出 verified 路径。不会上传 GitHub 或生成可供使用的自动更新源。保留该目录中的 DMG 和 SHA-256，忽略中间产物。两种架构分别构建。

## 首次安装

在另一台未安装过 StudyDesk 的 Mac 上通过浏览器下载，核对 SHA-256。打开镜像，确认可将 StudyDesk 拖到“应用程序”，推出镜像后从“应用程序”启动。保留系统安全设置，记录任何拦截提示。检查欢迎课程、⌘,、⌘K、关闭窗口后从 Dock 重开和 ⌘Q。升级前备份资料库，复查课程、错题、复习排期和插件授权。

[Apple 公证说明](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow)
