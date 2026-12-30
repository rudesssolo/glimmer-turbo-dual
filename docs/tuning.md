# Tuning

29 December 2026, 256K window unless noted, official drafter. "Step" is the average time per step on code, Italian prose and a question with reasoning.
It varies by about 1% between runs, while the tokens per step vary by about 5% because the answers change: compare the step, not the tok/s.

| Setting | Step | Tokens per step | Reading 32K | Free on the RTX 4070 Ti |
|---|---|---|---|---|
| 22 layers on the RTX 4070 Ti | 40.6 ms | 4.11 | 1,683 tok/s | 1,980 MiB |
| **19 layers** (two runs) | **41.8 / 41.4 ms** | 4.39 / 4.40 | **1,532 / 1,534** | **2,838 / 2,802** |
| 16 layers | 43.4 ms | 4.34 | 1,402 | 3,660 |
| 19 layers, pipeline parallelism on | 41.4 ms | 4.07 | 1,266 | 2,714 |
| 19 layers, blocks 1024/512 | 41.4 ms | 4.14 | 1,511 | 2,434 |
| 19 layers, blocks 1024/1024 | 41.8 ms | 4.48 | 1,385 | 1,688 |
| 19 layers, trees of 8 | 38.3 ms | 3.67 | 1,536 | 2,804 |
| 19 layers, trees up to 24 | 42.0 ms | 4.51 | 1,533 | 2,802 |
| 19 layers, trees up to 32 | 41.4 ms | 4.15 | 1,531 | 2,800 |
| 19 layers, 512K window | 41.4 ms | 4.35 | 1,528 | 2,122 |
| 16 layers, 512K window | 43.5 ms | 4.14 | 1,398 | 3,114 |

## Pipeline parallelism

With two cards llama.cpp overlaps the batches between them. Here this made reading slower: 1,266 tok/s against 1,533 with 19 layers, 1,443 against
1,669 with 22. Writing did not change. There is no option to turn it off, but `llama-context.cpp` skips it when the model has a tensor override, so an
override for a tensor that does not exist is enough. It has two other effects in this code: one reuse optimisation of the draft trees works only without
the pipeline, and CUDA graphs stay on (the override is not read anywhere else).

## Layers

Three layers more on the RTX 4070 Ti save about 1 ms per step (2.5%) and take 0.85 GB of its memory. 19 layers at 256K and 16 at 512K keep more than
2 GB free there. 16 is a good point at 512K: it is the first split that moves layer 35, one of the 13 that keep the whole window (272 MiB each at 512K).

## Size of the draft trees

Going from 8 to 16 tokens costs 8% of a step and gives about 20% more tokens. 24 and 32 are only upper limits: with the authors' thresholds the trees
rarely grow past 16. Other thresholds were not tried: the possible gain is about 1%, while single runs vary by 5-10%.

## Window

A larger window costs memory, not speed, until it fills up.
