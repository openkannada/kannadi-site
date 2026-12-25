---
title: kbench command reference
description: Every command and option of kbench, the kannada-llm-bench command, generated from its help text.
sidebar:
  label: Command reference
  order: 9
---

Generated from the help text of `kbench` in [kannada-llm-bench](https://github.com/openkannada/kannada-llm-bench).

## kbench

```text generated
usage: kbench [-h]
              {token-tax,token-tax-chart,suite-build,suite-shortcuts,suite-old-words,run,report} ...

positional arguments:
  {token-tax,token-tax-chart,suite-build,suite-shortcuts,suite-old-words,run,report}
    token-tax           count tokens on WMT24++ en-kn and write the ratios
    token-tax-chart     draw the chart from the written results
    suite-build         build the test items and their answer keys
    suite-shortcuts     score strategies that ignore Kannada on the items
    suite-old-words     extract the Old Kannada words from Kannada Wikisource
    run                 run 1 local MLX model on a fixed sample of the suite
    report              score every model's saved replies

options:
  -h, --help            show this help message and exit
```

## kbench token-tax

```text generated
usage: kbench token-tax [-h] [--only [ONLY ...]] [--out OUT]

options:
  -h, --help         show this help message and exit
  --only [ONLY ...]  recount these tokenizer keys and keep the other counts
  --out OUT
```

## kbench token-tax-chart

```text generated
usage: kbench token-tax-chart [-h] [--out OUT]

options:
  -h, --help  show this help message and exit
  --out OUT
```

## kbench suite-build

```text generated
usage: kbench suite-build [-h] --oracle ORACLE [--kspell KSPELL] [--dictionary DICTIONARY]
                          [--any-kannada-spell]
                          [--tasks {reading,grammar,translit,numbers,orthography} [{reading,grammar,translit,numbers,orthography} ...]]

options:
  -h, --help            show this help message and exit
  --oracle ORACLE       the oracle binary built from oracle/
  --kspell KSPELL       kspell from kannada-spell, for the grammar items
  --dictionary DICTIONARY
                        the kannada-spell dictionary, such as kannada-spell/dict/kn_IN
  --any-kannada-spell   build grammar from a kannada-spell commit other than the pinned one
  --tasks {reading,grammar,translit,numbers,orthography} [{reading,grammar,translit,numbers,orthography} ...]
```

## kbench suite-shortcuts

```text generated
usage: kbench suite-shortcuts [-h]

options:
  -h, --help  show this help message and exit
```

## kbench run

```text generated
usage: kbench run [-h] --model MODEL
                  [--tasks [{reading,grammar,translit,numbers,orthography} ...]]
                  [--per-kind PER_KIND] [--budget BUDGET]

options:
  -h, --help            show this help message and exit
  --model MODEL
  --tasks [{reading,grammar,translit,numbers,orthography} ...]
  --per-kind PER_KIND   items of each kind (default 60)
  --budget BUDGET       stop after this many seconds; rerun to resume
```

## kbench report

```text generated
usage: kbench report [-h]

options:
  -h, --help  show this help message and exit
```
