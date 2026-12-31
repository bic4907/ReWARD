# CPCGRL Pair Dataset

Pairs of levels before and after one edit step, recorded while training CPCGRL agents.
The ReWARD pipeline does not use this data. It is read by the older encoder data loader in
[`encoder/data/batch.py`](../../encoder/data/batch.py).

```python
from dataset.cpcgrl_buffer import CPCGRLBufferDataset

ds = CPCGRLBufferDataset()
pair = ds[0]

pair.before, pair.after        # (16, 16) arrays
pair.game, pair.reward_enum    # "doom", 0
pair.timestep                  # training step of `before`
pair.diff, pair.changed_mask, pair.n_changes
```

## Contents

There are 54,187 pairs, reduced from 178,578 by removing duplicates within each group.
Tile values are 1 to 5, which are the
[shared categories](../multigame/README.md#tile-categories) plus one.

| Game | Pairs |
| --- | --: |
| Pokémon | 15,792 |
| Doom | 15,069 |
| Dungeon | 14,881 |
| Sokoban | 8,445 |

| `reward_enum` | Reward type | Pairs |
| :-: | --- | --: |
| 0 | Region | 8,364 |
| 1 | Path length | 12,806 |
| 2 | Interactable | 11,693 |
| 3 | Hazard | 12,539 |
| 4 | Collectable | 8,785 |

`cpcgrl_pair_dataset.npz` stores one group per game and reward type:

| Key | Shape | Contents |
| --- | --- | --- |
| `<game>_re<n>` | `(N, 2, 16, 16)` | Level before and after the step |
| `<game>_re<n>_ts` | `(N,)` | Training step |
| `_metadata` | – | JSON text with build settings and group sizes |

## Selecting pairs

```python
ds.by_game("doom")
ds.by_reward_enum(1, 3)
ds.by_game_and_re("doom", 0)
ds[:10]
ds.sample(n=100, seed=42)

ds.pairs            # all pairs, (N, 2, 16, 16)
ds.before_maps      # (N, 16, 16)
ds.after_maps       # (N, 16, 16)
ds.summary()        # counts per game and per reward type
ds.metadata         # build settings
```

To load only part of the file, use
`CPCGRLBufferDataset(games=["doom"], reward_enums=[1])`.

## Rebuilding

```bash
python dataset/cpcgrl_buffer/build_pair_dataset.py --saves_dir saves --pairs_per_group 50000 --seed 42
```

This overwrites the shipped file. The script reads recorded buffers from
`<saves_dir>/..._game-<game>_re-<n>_vec_ro_s-<seed>/buffer/*.npz`. The current training
scripts name their folders differently, so rename the folders or adjust the pattern in the
script.

It joins consecutive steps, skips pairs that cross an episode end, samples up to
`--pairs_per_group` pairs per group, removes duplicates and shuffles the result.
