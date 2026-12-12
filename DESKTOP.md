# GPT-2 Time Capsule · Windows x64 · 0.4.0

## 使用与迁移

安装完成后从开始菜单打开 GPT-2 Time Capsule。指示灯变为 Local CPU 即可生成。操作窗口右上角的关闭按钮会结束该窗口的模型进程。浏览器旧版仍可单独运行，两个客户端同时加载模型会增加内存占用。不要让两边同时下载或修改模型库。

1. 在旧版网页刷新一次，打开 Settings → Export JSON，保存文件。请在生成结束后操作。
2. 在桌面版中打开 Settings → Import JSON，选择备份并确认。导入会替换现有桌面记录，若要保留请先导出桌面版备份。不要导入不可信来源的文件。
3. 导出包含本地聊天、输入草稿和采样设置。权重、实时 Inspector 轨迹和运行中的任务不导出。备份是明文，请勿提交到 GitHub。

桌面程序优先使用 CAPSULE_HOME。若 E 盘已有 GPT-2 Time Capsule 的 models 目录，则直接使用该项目目录，否则使用当前用户 LocalAppData 下的 Time Capsule Data。desktop-profile 是桌面浏览器档案，desktop.log 记录后端启动及错误。权重与用户数据均位于程序目录外。卸载保留这些内容。

## 架构与构建

- Windows x64 本地试用版。Electron 45.7.0，Python 3.12.10 嵌入版，PyTorch 2.15.0 CPU。模型不打入安装包。单实例，渲染进程沙箱隔离，桌面端仅使用 127.0.0.1:18743 的会话鉴权接口。旧版网页仍用 18742。
- 构建机需要 PowerShell 7、Python 3.12 x64、Inno Setup 6（包含 ChineseSimplified.isl）与一个干净的 Base 目录。在 Base 下建立 venv，按 desktop/windows-lock.txt 安装 CPU 依赖。执行 desktop/build.ps1 -Base <绝对路径> -Compiler <ISCC.exe路径>。输出在 Base/desktop-build/release 下。构建脚本会复制 venv 包目录，必须只包含发行所需的依赖。
- 安装后可用模型库加载 Large 或 XL，打开 Chat 和 Playground 验证真实生成。关闭桌面窗口后，确认该窗口启动的推理服务已退出。
- 安装包未签名，未提交到公共仓库。公开发布前应在没有开发环境的 Windows 机器验证 VC++ 运行库、安装和卸载，完成签名与第三方再分发审查。随包保留 Electron LICENSE、Chromium LICENSES.chromium.html、Python LICENSE.txt 及依赖分发元数据。项目源码采用 MIT 许可证。依赖保留其各自条款，见 THIRD-PARTY.md。
