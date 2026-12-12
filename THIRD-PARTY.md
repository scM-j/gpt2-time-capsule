# Third-party components

The MIT license in this repository covers GPT-2 Time Capsule. Model weights and bundled dependencies retain their own terms.

The Windows candidate contains Electron 45.7.0, Chromium, CPython 3.12.10 and Python dependencies listed in `desktop/windows-lock.txt`. The installed tree retains Electron’s `LICENSE`, Chromium’s `LICENSES.chromium.html`, Python’s `LICENSE.txt` and package metadata and notices. GPT-2 checkpoints are downloaded separately.

- [Electron v45.7.0 source](https://github.com/electron/electron/tree/v45.7.0) and [Chromium and Node revisions](https://github.com/electron/electron/blob/v45.7.0/DEPS)
- [Electron release build configuration](https://github.com/electron/electron/blob/v45.7.0/build/args/release.gn)
- [CPython v3.12.10 source](https://github.com/python/cpython/tree/v3.12.10)
- [PyTorch source](https://github.com/pytorch/pytorch), [Transformers source](https://github.com/huggingface/transformers), [GPT-2 source](https://github.com/openai/gpt-2)

## Windows installer redistribution status

The tested candidate ships Electron’s dynamically linked `ffmpeg.dll`. The upstream release configuration enables proprietary codecs and the bundled notices describe FFmpeg under LGPL terms. These observations do not establish the exact codec entitlement or fulfillment of the corresponding-source obligations for this installer. Keep the candidate local pending review of the matching source and build configuration, notices and applicable codec terms. GitHub can publish the MIT-licensed project source and documentation separately.

See the [LGPL 2.1 text](https://www.gnu.org/licenses/old-licenses/lgpl-2.1.en.html).
