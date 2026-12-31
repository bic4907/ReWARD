# Multi-Game Dataset

`MultiGameDataset` loads the levels of all five games together with their instructions
and reward targets.

```python
from dataset.multigame import MultiGameDataset

ds = MultiGameDataset()
print(ds.count_by_game())

sample = ds.with_instruction()[0]
sample.game           # game name, e.g. "dungeon"
sample.array          # (16, 16) array of tile categories
sample.instruction    # text
sample.meta["reward_enum"], sample.meta["conditions"]
```

Run your code from the repository root on Linux. On Windows, loading the dataset
replaces the shipped cache; see
[how to keep it intact](../../docs/installation.md#keep-the-dataset-cache-intact).

## Tile categories

Tiles of every game are mapped to five shared categories, defined in
[`tile_mapping.json`](tile_mapping.json):

| Index | 0 | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- | --- |
| Category | empty | wall | interactive | hazard | collectable |

Pass `use_tile_mapping=False` to get the original tile IDs of each game. You can also
switch later by setting `ds.use_tile_mapping`.

## Reward annotations

Every level appears five times, once per reward type:

| `reward_enum` | `feature_name` | Target value |
| :-: | --- | --- |
| 0 | `region` | Number of connected walkable regions |
| 1 | `path_length` | Length of the longest path |
| 2 | `interactable_count` | Number of interactive tiles |
| 3 | `hazard_count` | Number of hazard tiles |
| 4 | `collectable_count` | Number of collectable tiles |

The annotation is stored in `sample.meta`:

| Key | Contents |
| --- | --- |
| `reward_enum`, `feature_name` | Reward type |
| `conditions` | Target as `{reward_enum: value}`, for example `{2: 20.0}` |
| `sub_condition` | Original tiles that were counted, for example `door+block+start` |
| `instruction_raw` | Instruction in the game's own words: "The map has many barrels." |
| `instruction_uni` | Instruction with the shared categories: "The map has many interactive tiles." |

`sample.instruction` contains one of the two texts. The dataset class uses
`instruction_field="uni"` by default, while the training scripts use `raw`.

The shipped cache has 40,000 samples, of which 34,000 have an instruction. Samples have
no instruction when the game lacks that tile type: interactive tiles in Dungeon, and
hazard and collectable tiles in Sokoban.

| Game | Levels | Samples | With instruction |
| --- | --: | --: | --: |
| Dungeon | 4,000 | 20,000 | 16,000 |
| Doom | 1,000 | 5,000 | 5,000 |
| Pokémon | 1,000 | 5,000 | 5,000 |
| Zelda | 1,000 | 5,000 | 5,000 |
| Sokoban | 1,000 | 5,000 | 3,000 |

## Selecting samples

| Call | Returns |
| --- | --- |
| `ds.by_game("zelda")` | Samples of one game |
| `ds.by_games(["zelda", "doom"])` | Samples of several games |
| `ds.by_reward_enum(1)` | Samples of one reward type |
| `ds.with_instruction()` | Samples that have an instruction |
| `ds.filter(fn)` | Samples for which `fn(sample)` is true |
| `ds.available_games()` | Names of the loaded games |
| `ds.count_by_game()` | Number of samples per game |

To leave out a game, use for example `MultiGameDataset(include_dungeon=False)`.
`max_samples_per_game` limits the number of levels per game.

## Viewing levels

Open the [browser viewer](viewer/README.md):

```bash
python -m dataset.multigame.viewer.server --port 8765
```

Save images from Python:

```python
ds.render(ds[0], save_path="level.png")
ds.render_grid(ds.by_game("dungeon")[:8], save_path="levels.png")
```

Compare original and mapped tiles for Dungeon (`dungeon`) or Sokoban (`boxoban`):

```bash
python -m dataset.multigame.scripts.render_before_after --game dungeon --index 0 --out outputs/dungeon.png
```

Print statistics per game:

```bash
python -m dataset.multigame.stats
```

## Cache files

Each game has one set of files in `cache/artifacts/<game>/`, named by its cache key:

| File | Contents |
| --- | --- |
| `<key>.npz` | Level arrays |
| `<key>.json` | Level names and links to annotations |
| `<key>.ann.json` | Reward targets and instructions |
| `<key>.info.json` | Creation time and sample counts |
