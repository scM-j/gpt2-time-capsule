# GPT-2 Time Capsule · Model Library

## 使用

双击 **Time Capsule.cmd**，等左下方的 Local CPU 指示点变绿。打开侧栏 Model Library，或直接点击 Chat 和 Playground 输入框旁的模型名。切换只影响后续推理，在同一台机器上所有已打开的标签页共用一套模型。推荐只开一个页面，避免不同标签覆盖本地草稿。切换前需等当前生成结束或手动停止。选择会保存在运行目录下的 library.json。

- **Load** 会先校验，再释放旧模型并加载新模型。首次校验需读完整个权重，可能等几十秒。检查失败时保留当前可用模型。后一阶段加载失败则尝试恢复原模型。
- **Import** 填写本机模型目录的绝对路径。直接链接，不复制、不移动该目录。移动文件后需要重新导入。只接受登记的原版 FP32 Safetensors 文件。不同型号或被篡改的权重会被拒绝。
- **Download** 只在确认后请求 ModelScope 的 openai-community 固定版本。未完成的下载保存在 models/.型号.download，重新点击可续传。校验失败的文件隔离为 .bad-*。如果网络不可达，也可以自行下载下表所列文件后导入。程序不会自动下载缺失型号。
- **Regenerate** 用当前模型替换最后一条回答。要保留原回答，可直接再发一句，或者点 Continue 在原回答上续写。聊天按回答标注来源。Inspector 记住上一次推理使用的型号，切换后要生成新内容才会更新。采样设置沿用当前对话或草稿，方便控制变量。

## 公开源代码时的部署方式

仓库放源代码、requirements.txt 与 registry.json。不要提交本机模型、虚拟环境、运行记录或缓存。Windows 参考环境为 Python 3.12、CPU PyTorch、Transformers 4.57.6。指定可写的独立运行目录，以下为新机器初始化示例。已有本机安装无需重装。

```powershell
$env:CAPSULE_HOME = "E:\GPT-2 Time Capsule"
New-Item -ItemType Directory -Force "$env:CAPSULE_HOME\tmp"
$env:TEMP = $env:TMP = "$env:CAPSULE_HOME\tmp"
$env:PIP_CACHE_DIR = "$env:CAPSULE_HOME\cache\pip"
py -3.12 -m venv "$env:CAPSULE_HOME\venv"
& "$env:CAPSULE_HOME\venv\Scripts\python.exe" -m pip install -r requirements.txt
& ".\Time Capsule.cmd"
```

可换用其他盘符，之后每次启动都需传入同一个 CAPSULE_HOME。没有权重也可以打开模型库。手工导入需准备 config.json、merges.txt、vocab.json、model.safetensors 四个文件。模型文件 SHA-256、大小、下载修订版与网络维度见 registry.json。配置按结构校验，运行时按登记参数构造模型，不执行下载目录内的脚本。推理只读映射权重，勿在运行期间原地覆盖文件。

| 来源 | 参数 | 本机状态 |
|---|---:|---|
| [Small](https://huggingface.co/openai-community/gpt2) | 124M | 仅登记，未下载实测 |
| [Medium](https://huggingface.co/openai-community/gpt2-medium) | 355M | 仅登记，未下载实测 |
| [Large](https://huggingface.co/openai-community/gpt2-large) | 774M | 已实测 |
| [XL](https://huggingface.co/openai-community/gpt2-xl) | 1.558B | 已实测 |

## 性能参考

2026-12-12，ThinkBook 14+，Core Ultra 9 285H，CPU FP32，8 线程。每个模型预热 4 个新 Token，再使用同一英文提示、Seed 20190820、Temperature 0.8、Top-K 40、Top-P 1 各生成两次 64 个新 Token。计时包含提示处理，不含模型加载。速度按总输出除以总时间计算。

| 模型 | 两轮耗时 | 合计吞吐 |
|---|---|---:|
| Large | 5.10 s、5.46 s | 12.12 tok/s |
| XL | 9.20 s、9.07 s | 7.01 tok/s |

对话另测两轮，Dialogue、重复惩罚 1.08、每轮上限 48。两者均可生成并处理历史，但 XL 此次追问出现话题漂移。样本不能证明事实准确性或角色稳定性有提升。速度依赖系统负载。

运行中的空闲服务可用 node benchmark.cjs 复测，会切换模型，结束后恢复初始选择。原始结果保存在 benchmark-results.json。下载器的校验失败和续传测试使用合成字节，运行 python -B test_models.py 即可。浏览器测试依赖 Node、Playwright、Edge，并假定本机已安装两个模型。

## Phase 3 · 采样预设
升级后首次载入会读取当前浏览器已有的 Playground 六项采样值，作为 My default。新的浏览器配置从 Balanced 开始。Sampling → Set as default 更新新对话和默认预设，旧会话用 Chat settings → Defaults → Apply 加载。切换预设不改变生成长度或正文。Custom 记住上次手调值。Original 对应 First Light 的默认采样，复现时还需选择 Fixed 96 和 Seed 20190820。
