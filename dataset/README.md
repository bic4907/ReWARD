# Datasets

ReWARD uses levels from five domains. Each level consists of a 16×16 grid
with tiles mapped to shared categories. Each level is paired with natural-language
instructions and reward annotations that specify target values.

| Domain | Levels | Original source | Submodule |
| --- | --: | --- | --- |
| Dungeon | 4,000 | [dungeon-level-dataset](https://github.com/bic4907/dungeon-level-dataset) | `dungeon_level_dataset/` |
| Pokémon | 1,000 | [five-dollar-model](https://github.com/TimMerino1710/five-dollar-model) | `five-dollar-model/` |
| Sokoban | 1,000 | [boxoban-levels](https://github.com/google-deepmind/boxoban-levels) | `boxoban_levels/` |
| Doom (1 and 2) | 1,000 | [TheVGLC](https://github.com/TheVGLC/TheVGLC) | `TheVGLC/` |
| Zelda | 1,000 | [TheVGLC](https://github.com/TheVGLC/TheVGLC) | `TheVGLC/` |

The counts reflect the shipped cache. Training uses at most 1,000 levels per domain
(`max_samples_per_game`).

Download the submodules with the following command.

```bash
git submodule update --init --recursive
```

## Folders

| Folder | Contents |
| --- | --- |
| [`multigame/`](multigame/README.md) | Dataset loader, processed levels and annotations |
| [`multigame/viewer/`](multigame/viewer/README.md) | Browser viewer for levels |
| [`reward_annotations/`](reward_annotations/README.md) | Scripts that generate reward annotations and instructions |
| [`cpcgrl_buffer/`](cpcgrl_buffer/README.md) | Level edits recorded during CPCGRL training |

Training requires only the submodules and the shipped cache. The annotation
scripts are optional. Before modifying dataset code, review
[how to keep the cache intact](../docs/installation.md#keep-the-dataset-cache-intact).
