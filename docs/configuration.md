# Configuration

## Which card does what

| Card | Work |
|---|---|
| First card | First layers and, with `-Images`, the picture reader |
| Main card | Last layers, output and drafter |

`start.ps1` takes the card with the newest architecture as the main one. To choose: `-MainGpu "4070"` (part of the name) or `-MainGpu CUDA1`. With more
than two cards add `-FirstGpu`. llama.cpp and `nvidia-smi` can list the cards in a different order, so the script matches them by name.

## Memory

Measured estimates for one conversation, `q8_0` cache and blocks 1024/256:

| Item | MiB |
|---|---|
| One layer | 240 |
| One layer that keeps the whole window, additional | 136 for each 256K tokens of window |
| Drafter, output and buffers (main card) | 3,250 |
| Buffers of the first card | 280 |
| Picture reader (first card) | 2,300 |

The layers that keep the whole window are 3, 7, 11, 15, 19, 23, 27, 31, 35, 39, 43, 47 and 51, counted from 0. The others keep 2,048 tokens.

On the test PC, where Windows and other programs already used about 1 GB of the main card:

| Window | Layers on main / first | Pictures | Free on main (12 GB) | Free on first (16 GB) |
|---|---|---|---|---|
| 256K | 22 / 30 | no | 1,980 | 7,955 |
| **256K** | **19 / 33** | no | **2,838** | **7,097** |
| 256K | 16 / 36 | no | 3,660 | 6,235 |
| 512K | 19 / 33 | no | 2,122 | 6,009 |
| 512K | 18 / 34 | yes | 2,575 | 3,413 |
| 512K, window full | 18 / 34 | yes | 1,846 | 3,045 |
| **512K** | **16 / 36** | **yes** | **2,944** | **2,715** |

Bold: the defaults of `start.ps1`. They leave more than 2 GB free on the main card, for the desktop and graphics programs. With the window full, count
about 700 MiB more on the main card. The 16-layer split has not been measured with a full 512K window.

To choose a split, write two numbers that add up to 53 (52 layers and the output): `-Split 36,17` puts 36 layers on the first card and 16 on the main
one. Each layer moved to the slower card costs about 0.5 ms per step here, roughly 1%. `-ShowOnly` prints the estimate and the whole command
without starting anything.

## Options passed to llama-server

| Option | Why |
|---|---|
| `-dev first,main -sm layer -ts 33,20` | The last layers, the output and the drafter must be together on the main card |
| `-devd main` | The drafter runs at every step |
| `-mmdev first` | Keeps the main card free |
| `-ctk q8_0 -ctv q8_0` | Required by the fast attention kernels. Leave the drafter's cache at its default (f16), needed by its own kernel |
| `-b 1024 -ub 256` | Larger blocks were not faster and use more memory |
| `-ot no_such_tensor=CPU` | Turns off pipeline parallelism, see [tuning.md](tuning.md) |
| `--spec-type draft-dflash2 --spec-draft-n-max 15` | DFlash-2 drafts. No n-gram drafts: the tree already reuses earlier passages |
| `--temp 1.0 --top-p 0.95 --top-k 64 --min-p 0` | Sampling recommended by Meta |

## Environment variables

| Variable | Value | Meaning |
|---|---|---|
| `LLAMA_Q4U` | 1 | Packs the 4-bit weights for the INT4 circuits |
| `GGML_CUDA_U4_BITS` | 12 | Precision of the intermediate values while writing |
| `SPEC_TREE_N` | 16 | Largest draft tree: the last token and 15 proposals |
| `SPEC_TREE_GROW` | `0.01,0.5,0.8,0.1` | A tree of 8, 16 or 24 tokens grows by 8 only if its next token is reached with more than this chance (first three numbers). The fourth replaces the first at 128K tokens of conversation, rising from 16K. With 16 nodes only the first and the fourth count |
| `SPEC_TREE_SFX` | 1 | Also proposes the continuation of an identical earlier passage |
| `SPEC_TREE_TOTAL` | 32 | Limit with several conversations; no effect with one |
| `GLIMMER_MASK_FREE` | 1 | No large attention mask: saves memory with long windows |
| `GLIMMER_PREFILL_MODE` | 8 | Fast reading on Turing with 8-bit intermediate values |
| `GLIMMER_PREFILL_MIN` | 128 | Fast reading starts from blocks of 128 tokens |
| `GLIMMER_ATTN_W8` | 1 | Attention schedule for long conversations |
| `GLIMMER_KV_TILE` | 1 | No effect on a Turing card with fewer than 68 SM, like the Quadro RTX 5000 (48) |
| `GLIMMER_SWA_PERIODIC` | 1 | More restart points in long texts (text only) |

The values are the ones chosen by the authors of the Turing port. With pictures they use more cautious ones; `start.ps1` keeps the fast ones, which
passed the picture test in [results.md](results.md). `-ImageMode safe` goes back to theirs.

## Clients

Any client with an OpenAI-compatible API works: base URL `http://localhost:8081/v1`, any key. In the client, declare the same window as the server, and
leave room for the answer: Muse Glimmer can reason for tens of thousands of tokens on hard questions.

If WSL is running it can hold several GB of memory; `wsl --shutdown` frees it before loading the model.
