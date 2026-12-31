# Reward Annotations

These scripts created the reward targets and instructions of the
[multi-game dataset](../multigame/README.md). **The results are already included in the
dataset cache, so you do not need to run them for training.**

```
processed levels
   │  1. annotate.py               measure five properties per level
   ▼
<key>.ann.json without text
   │  2. generate_instructions.py  write instructions with the OpenAI Batch API
   ▼
<key>.ann.json with instruction_raw and instruction_uni
```

Both scripts read and write `dataset/multigame/cache/artifacts/<game>/<key>.ann.json`.
Commit or copy the cache before you run them.

## Setup

Step 2 needs two packages that are not in `requirements.txt`, and an API key:

```bash
pip install openai python-dotenv
echo "OPENAI_API_KEY=sk-..." >> .env
```

Requests are billed to your OpenAI account. While the key is set, loading the dataset can
also submit requests automatically if a game has no instructions, for example after the
cache was rebuilt. Remove the key when you are done.

## 1. Measure the levels

```bash
python dataset/reward_annotations/annotate.py --games doom zelda
```

| `reward_enum` | `feature_name` | Measured value |
| :-: | --- | --- |
| 0 | `region` | Number of connected walkable regions |
| 1 | `path_length` | Length of the longest path |
| 2 | `interactable_count` | Number of interactive tiles |
| 3 | `hazard_count` | Number of hazard tiles |
| 4 | `collectable_count` | Number of collectable tiles |

Empty, hazard and collectable tiles count as walkable in every game. The last three
measures count these original tiles:

| Game | Interactive | Hazard | Collectable |
| --- | --- | --- | --- |
| Doom | spawn, door, danger | enemy | item |
| Zelda | door, block, start | mob | object |
| Sokoban | box | – | – |
| Pokémon | spawn, water | enemy | object |
| Dungeon | – | enemy | treasure |

| Option | Default | Description |
| --- | --- | --- |
| `--games` | all | Games to process |
| `--cache-dir` | shipped cache | Folder with the cache files |
| `--force` | off | Replace existing annotation files, **including their instructions** |

## 2. Generate the instructions

Try a few rows first, then run everything:

```bash
python dataset/reward_annotations/generate_instructions.py --run --games doom --enums 0 --limit 10
python dataset/reward_annotations/generate_instructions.py --run
```

`--run` submits one batch per game, waits for the results and saves them. You can also do
this in separate steps:

| Command | Action |
| --- | --- |
| `--submit` | Submit a batch and exit |
| `--status BATCH_ID` | Show the state of a batch |
| `--retrieve BATCH_ID` | Save the results of a finished batch |
| `--log` | List submitted batches |

| Option | Default | Description |
| --- | --- | --- |
| `--games` | all | Games to process |
| `--enums` | `0 1 2 3 4` | Reward types to process |
| `--limit` | none | Maximum number of rows |
| `--force` | off | Regenerate existing instructions |
| `--poll-interval` | `10` | Seconds between status checks for `--run` |

To retry individual samples, add their keys to `TARGET_KEYS` in `resubmit_keys.py` and run
that script.

## Changing the text

The model writes one sentence of at most 10 words that describes how strong a property
is, without giving the number.

| Where | What it controls |
| --- | --- |
| `system_prompt.txt` | Style, length and output format |
| `CUSTOM_THRESHOLDS` | Values that split each property into four levels, from very few to very many. `None` skips the property for that game |
| `FEATURE_ZONE_LABELS` | Names of the four levels |
| `VOCAB_SETS` | Suggested words for each level |
| `GAME_DESCRIPTIONS`, `FEATURE_DESCRIPTIONS` | Game and property descriptions in the prompt |
| `MODEL`, `MAX_TOKENS`, `TEMPERATURE` | Model settings, at the top of `generate_instructions.py` |

Unless noted otherwise, the names in capitals are in `instruction_config.py`. Use
`--force` to apply changes to existing instructions.
