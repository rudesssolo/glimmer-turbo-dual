# glimmer-turbo-dual

Muse Glimmer 1.5 30B split across **two different NVIDIA cards** on Windows, about **twice as fast as llama.cpp** with the same model file and the
same split.

**[See it at work](https://rudesssolo.github.io/glimmer-turbo-dual/)**: race it against llama.cpp, move the cut between the cards, hear the speed.

It is a build script, a launcher and a set of measured settings. The fast code is not mine: it comes from
[glimmer-turbo](https://github.com/NevermindNilas/glimmer-turbo) and its Turing port
[glimmer-turbo-sm75](https://github.com/munggae-dev/glimmer-turbo-sm75), both written for one card. This project compiles both architectures into one
program, runs it on a Turing and an Ada card together, and finds the settings that work best there.

![Architecture: the Quadro RTX 5000 runs the first layers and the picture reader, the RTX 4070 Ti the last layers, the output and the drafter. Draft trees go back to the first layer and are checked by all 52 layers.](docs/images/architecture.png)

## Results

Measured on one PC: Quadro RTX 5000 16 GB (Turing, OcuLink dock, PCIe 3.0 x4) and GeForce RTX 4070 Ti 12 GB (Ada, monitor attached), Windows 11.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/writing-speed-dark.png"><img alt="Writing speed in tokens per second, llama.cpp and glimmer-turbo: code 62 and 132, Italian prose 27 and 64, reasoning 50 and 124" src="docs/images/writing-speed-light.png" width="800"></picture>

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/long-conversation-dark.png"><img alt="With 250,000 tokens in the conversation, llama.cpp reads at 571 tokens per second and writes at 16.8, glimmer-turbo reads at 900 and writes at 40.5" src="docs/images/long-conversation-light.png" width="800"></picture>

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/coding-suite-dark.png"><img alt="Average of 100 coding questions: 89.8 for the 4-bit file and 90.8 for the 5-bit file with llama.cpp, 90.9 with glimmer-turbo" src="docs/images/coding-suite-light.png" width="800"></picture>

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/opencode-task-dark.png"><img alt="Minutes for the same project in OpenCode: 21.9 and 22.0 with llama.cpp and the 5-bit file, 9.0 with glimmer-turbo" src="docs/images/opencode-task-light.png" width="800"></picture>

A full 512K window works too: 510,491 tokens read in 13 minutes, five hidden codes found out of five, then text written at 30 tokens per second.
All the numbers, the conditions and what they do not prove are in [docs/results.md](docs/results.md).

## Requirements

- Windows 10 or 11 and two NVIDIA cards, Turing (RTX 20, Quadro RTX) or newer, with driver 580 or newer (needed by CUDA 13)
- Video memory: the 256K window takes about 9.3 GB on the first card and 8.5 GB on the main one. **Only 16 GB + 12 GB has been tried**
- Visual Studio 2022 or newer, or its free Build Tools, with "Desktop development with C++"; git
- 12 GB of free disk space for the build and 18-20 GB for the models

You do not need to install the CUDA Toolkit: the build script unpacks NVIDIA's compiler packages into a folder and does not touch the driver.

## Quick start

```powershell
git clone https://github.com/rudesssolo/glimmer-turbo-dual
cd glimmer-turbo-dual
powershell -ExecutionPolicy Bypass -File scripts\build.ps1               # about 11 minutes with 12 jobs
powershell -ExecutionPolicy Bypass -File scripts\get-models.ps1 -Images  # 19.6 GB from Hugging Face
powershell -ExecutionPolicy Bypass -File scripts\start.ps1               # 256K window, text
```

Use a short folder without spaces, for example `D:\glimmer-turbo-dual`. The API is at `http://localhost:8081/v1`, without a key and only for this PC.

```powershell
# 512K window with pictures
powershell -ExecutionPolicy Bypass -File scripts\start.ps1 -Context 524288 -Images
# in another window: measure it
powershell -ExecutionPolicy Bypass -File scripts\bench.ps1
```

`start.ps1` finds the two cards, estimates the memory each one needs and, if the default split does not fit, suggests one that should.
For other cards, window sizes and OpenCode see [docs/configuration.md](docs/configuration.md).

## What made the difference on two cards

1. **Both architectures in one program.** `-DCMAKE_CUDA_ARCHITECTURES="75-real;89-real"`: each card gets its own INT4 kernels.
2. **The last layers, the output and the drafter on the same card**, the newer one.
3. **Pipeline parallelism off.** Reading became 16-21% faster, and the draft trees can reuse their graphs. llama.cpp has no switch for this, but it
   turns it off when a tensor override is present: `-ot no_such_tensor=CPU` names a tensor that does not exist, so nothing moves.
4. **The split follows the layers that keep the whole window.** Only 13 of the 52 do. Moving one of them frees more memory than moving any other.

The measurements behind each choice are in [docs/tuning.md](docs/tuning.md).

## Limits

- **Only Meta's INT4-Q4_K file gets the speed-up**, with its official INT4 DFlash-2 drafter. The 2-bit "MIX" drafter stops the program at startup.
- **One PC, one pair of cards.** Other pairs should work, because the kernels are chosen for each card, but none has been tried here.
- **The published scripts are a general version of mine.** Mine built and ran everything measured here. These were
  checked with the real source code, NVIDIA packages and patches, but with a simulated compiler, model download, cards and server. The patched sources
  are identical, file by file. If something fails, please open an issue.
- **Pinned to llama.cpp of 18 December 2026** (`e922afc`): newer fixes arrive only when the patches are updated.
- One conversation at a time (`-np 1`).

## Credits

- [llama.cpp](https://github.com/ggml-org/llama.cpp) by the ggml authors
- [glimmer-turbo](https://github.com/NevermindNilas/glimmer-turbo): packed INT4 weights, INT4 kernels, draft trees (patches 01-05)
- [glimmer-turbo-sm75](https://github.com/munggae-dev/glimmer-turbo-sm75): the same kernels for Turing (patch 06)
- [glimmer-turbo-win](https://github.com/ApatheticMioz/glimmer-turbo-win): a useful guide for building on Windows; no code from it is included
- [Muse Glimmer 1.5](https://huggingface.co/meta-models/Muse-Glimmer-1.5-30B-GGUF) by Meta, Apache 2.0. The picture reader file is
  [Unsloth's conversion](https://huggingface.co/unsloth/Muse-Glimmer-1.5-30B-GGUF)

The scripts, the documents and the measurements were made with the help of Claude, Anthropic's AI model.

## License

[MIT](LICENSE). The patches keep the MIT licences of their authors, in [licenses](licenses). Models and NVIDIA packages are not included: the scripts
download them from their owners. This project is not affiliated with Meta, NVIDIA, Unsloth or the projects above.
