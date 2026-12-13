# GPT-2 Time Capsule

What was it like to talk to a language model in 2019?

GPT-2 Time Capsule is a Windows desktop app for running the original GPT-2 models on your own computer. Start a conversation, give it the first line of a story, or open the Token Inspector to see what it might have written next.

它是一款用来体验 2019 年语言模型的本地 Windows 应用。你可以让 GPT-2 聊天、续写，也可以点开每个 Token，看看它当时还有哪些候选。

**Use English when chatting with GPT-2.** The original model was trained primarily on English text. Replies in other languages can be fragmented or incoherent.

**建议只用英文和 GPT-2 聊天。** 原版 GPT-2 的训练语料以英文为主，使用其他语言时，回复容易出现断句或语义混乱。

![GPT-2 Time Capsule desktop showing the new chat screen](assets/Desktop.png)

## What you can do

| Feature | Try it |
| --- | --- |
| Chat | Switch between Dialogue, IRC, Interview, Q&A, Playful, and Time Capsule. Continue or regenerate a reply. |
| Playground | Continue a passage with adjustable sampling, repeat controls, and a fixed seed for comparisons. |
| Token Inspector | Explore token candidates and probabilities, the model’s input, and how much context fits. |
| Model Library | Load one checkpoint at a time. Download a model on demand or link an existing local folder. |
| JSON backups | Export and import chats, drafts, and sampling preferences. |

## Try the Windows preview

For the v0.4.1 online installer, see [Windows installation and network requirements](WINDOWS-ONLINE.md).

1. Open [the v0.4.0 release](../../releases/tag/v0.4.0) to get the source preview.
2. Follow the [Windows build guide](DESKTOP.md) to prepare the Python environment, package the app, and launch it.
3. Open **Model Library** and download or import a GPT-2 checkpoint. Once installed, the model can run offline. See the [model setup guide](MODEL-LIBRARY.md).

The preview was tested on one Windows x64 computer with GPT-2 Large and XL in CPU FP32. Small and Medium are listed in the model registry and have yet to be tested locally. Checkpoints are distributed separately from the app.

## Why GPT-2?

GPT-2 can spin up a surprisingly coherent story, get stuck repeating a line, or change its own backstory mid-conversation. The app lets you see that behavior firsthand. Chat provides conversation examples and reply boundaries. Playground lets you work directly with text continuation. Use the Inspector to see the text and sampling choices behind each result.

## License

Project source is under the [MIT License](LICENSE). Models and runtime dependencies have their own terms. See the [third-party notes](THIRD-PARTY.md).
