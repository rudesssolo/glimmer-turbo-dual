# Results

## Machine

| Part | Detail |
|---|---|
| CPU, RAM | Ryzen 9 5900X, 48 GB DDR4 |
| Main card | GeForce RTX 4070 Ti 12 GB, PCIe 4.0 x16, monitor and desktop programs. Memory overclocked by +1000 MHz in every test |
| First card | Quadro RTX 5000 16 GB, OcuLink dock, PCIe 3.0 x4, normal clocks |
| System | Windows 11, NVIDIA driver 621.47, hardware-accelerated GPU scheduling on |
| glimmer-turbo | llama.cpp `e922afc` + glimmer-turbo `837b16b` + glimmer-turbo-sm75 v0.4.0, CUDA 13.5 |
| llama.cpp for comparison | b13665 |

All tests: one conversation, `q8_0` cache, sampling recommended by Meta (temperature 1, top-p 0.95, top-k 64). The numbers are in CSV files in
[results](../results).

## Writing speed

Same file (Meta INT4-Q4_K), same split (33 layers on the Quadro, 19 on the RTX 4070 Ti), 256K window, short conversations.

| Request (tok/s) | llama.cpp, one run | glimmer-turbo, two runs | Ratio of the averages |
|---|---|---|---|
| Code, 1,500 tokens | 62.0 | 131.9 / 131.9 | 2.1 |
| Italian prose, 1,500 tokens | 27.2 | 63.1 / 65.1 | 2.4 |
| Question with reasoning | 49.9 | 120.2 / 128.0 | 2.5 |

The drafters are different, because the 2-bit one used with llama.cpp does not work with glimmer-turbo. In an earlier test with llama.cpp and Unsloth's
UD-Q4_K_XL file, that drafter and the official one gave the same speed. llama.cpp also used n-gram drafts
(`draft-dflash2,ngram-mod`), as in my daily setup before this project. The requests were in Italian; `scripts/bench.ps1` uses similar ones in English, so its numbers are not directly comparable.

Single runs on code go from about 114 to 143 tok/s with the same settings, depending on how predictable the answer is.

## Long conversations

| | llama.cpp, UD-Q4_K_XL | glimmer-turbo, INT4-Q4_K |
|---|---|---|
| Reading 249,600 tokens | 571 tok/s | 900 tok/s |
| Writing prose afterwards | 16.8 tok/s | 40.5 tok/s |
| Hidden codes found | 5 of 5 | 5 of 5 |

Both with 22 layers on the RTX 4070 Ti and pipeline parallelism on, before the last tuning. The two files have the same size but are different conversions.

**Full 512K window** (glimmer-turbo, 18 layers on the RTX 4070 Ti, pictures on): 510,491 tokens read in 791 s (645 tok/s), 5 of 5 codes found, then
prose at 30.2 tok/s.

## Coding suite

100 questions, 20 each in Python, JavaScript, C++, Go and Rust; every answer is compiled and run against hidden tests. One attempt, high reasoning.

| Model | Runs | Average | Single runs | Speed |
|---|---|---|---|---|
| UD-Q4_K_XL, llama.cpp | 5 | 89.8 | 84 96 88 90 91 | 62 tok/s |
| UD-Q5_K_M, llama.cpp | 5 | 90.8 | 90 90 90 90 94 | 55 tok/s |
| **INT4-Q4_K, glimmer-turbo** | 10 | **90.9** | 93 92 89 90 90 93 95 87 92 88 | **122 tok/s** |

The three are equal within the noise. In four of the five llama.cpp runs the server added a sentence to the question; the last run of each, without it,
gave 91 and 94. The questions stay private, so that the suite keeps its value for future models: take these scores as a comparison between the three
rows, not as a public benchmark.

## A real task in OpenCode

A Python project of about 1,000 lines with errors to find, two new commands and a new file format. Same request, 256K window.

| | llama.cpp, UD-Q5_K_M (2 runs) | glimmer-turbo |
|---|---|---|
| Duration | 21.9 and 22.0 minutes | **9.0 minutes** |
| Tokens written | about 54,500 | 52,638 |
| Hidden checks passed | 66 and 65 of 66 | 66 of 66 |

32 requests; 97.4% of the prompt tokens came from the memory of the server, and only 0.7 seconds were spent reading something again. One run: a
different attempt can take more or less time.

## Pictures

At 512K, a code to recognise and a table of 24 numbers to copy, three times each: all right, both with the fast settings and with the cautious ones.

## What these numbers do not show

- How other pairs of cards behave
- That the output is bit-identical to llama.cpp: it is not. The authors of glimmer-turbo measured a smaller difference from a high-precision reference than
  llama.cpp has; here the check is the coding suite
- The 16-layer split with a completely full 512K window: not measured
