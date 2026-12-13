# Windows x64 online installer · v0.4.1

Install and open **GPT-2 Time Capsule** from the Start menu. First launch downloads Electron, the matching FFmpeg variant, embedded Python and the CPU inference dependencies. If a supported Microsoft Visual C++ x64 runtime is missing, the launcher opens the Microsoft installer and Windows may request elevation. GPT-2 weights are acquired separately in Model Library. Once runtime setup and model download or import are complete, normal inference works offline.

## First-launch network and proxies

First launch needs HTTPS access to GitHub Releases and its download redirects, python.org, PyPI and files.pythonhosted.org. Installing the Microsoft runtime may also require aka.ms and its Microsoft download redirect. In-app model downloads additionally use ModelScope. No proxy configuration was tested.

The launcher reads HTTPS_PROXY, with HTTP_PROXY as a fallback. Set it in the same PowerShell session before starting the installed launcher. pip uses its own standard proxy environment handling. A browser that can reach GitHub does not guarantee that PowerShell or Python can.

```powershell
$env:HTTPS_PROXY = "http://127.0.0.1:7897" # Example. Use your own proxy address and port.
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\Programs\GPT-2 Time Capsule\launch.ps1"
```

If you chose another install directory, substitute the actual path. Avoid recording proxy credentials in command history. Do not disable certificate checks. If setup fails, reopen the app after restoring connectivity. It reuses verified downloads. Local inference listens on loopback and does not send prompts through a proxy.

首次使用需要联网下载运行环境。浏览器的代理能打开 GitHub，不能保证 PowerShell 或 pip 也能下载。可以在启动前设置上面的代理环境变量。代理兼容性未实测；首次准备及模型导入或下载完成后即可离线使用。

## What is distributed

The unsigned installer contains Time Capsule source, its icon, setup scripts and the Inno Setup installer engine. Electron and its non-proprietary-codec FFmpeg variant, CPython, the Microsoft redistributable and Python wheels are fetched by the user's machine from their upstream release endpoints. Electron and Python archives and wheels are pinned by SHA-256. The Microsoft installer is checked for a valid Microsoft Authenticode signature. Upstream license notices remain in the installed runtimes. See [third-party notes](THIRD-PARTY.md).

Install paths for local models and data are separate from the app. Existing E-drive models remain discoverable. The installer uses a separate installation entry from the bundled 0.4.0 preview. Uninstall removes the locally downloaded runtimes and cache for this installer, while model weights and the shared desktop profile remain in the data directory.

## Build this installer

Run `desktop/build-online.ps1 -BuildDirectory <new-directory> -Compiler <ISCC.exe>` with Inno Setup 6 and PowerShell. The build stages only explicit project files and writes the setup executable and SHA256SUMS.txt to the release directory.
