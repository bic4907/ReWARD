# Training and Evaluation

ReWARD proceeds in three stages. Each stage supplies the input to the next.

| Stage | Script | Produces |
| --- | --- | --- |
| 1. Encoder and reward decoder | `train_clip_decoder.py` | A shared text–level encoder and a reward decoder |
| 2. Policy training | `train_reward.py` | A PCGRL policy for one reward type |
| 3. Evaluation | `eval_reward.py` | Progress, similarity and diversity scores |

Run all commands from the repository root. The example covers training and
evaluation for one model. Use the [sweeps](experiments.md) to reproduce the paper’s experiments.

## Names used in the options

Specify a domain by its two-letter code. Combine codes (`dgpk`) or use `all` for all domains.

| Code | `dg` | `pk` | `sk` | `dm` | `zd` |
| --- | --- | --- | --- | --- | --- |
| Domain | Dungeon | Pokémon | Sokoban | Doom (1 and 2) | Zelda |

Each policy trains on one reward type, specified by `dataset_reward_enum`.

| Value | Reward type | Measured as |
| :-: | --- | --- |
| 0 | Region | Number of connected walkable regions |
| 1 | Path length | Length of the longest path |
| 2 | Interactable | Number of interactive tiles |
| 3 | Hazard | Number of hazard tiles |
| 4 | Collectable | Number of collectable tiles |

## Example with Sokoban as the held-out domain

Encoder training uses reward annotations from four source domains and 3% of
the reward annotations from Sokoban. The policy then trains on path length.

### 1. Train the encoder and reward decoder

```bash
python train_clip_decoder.py \
    game=all unseen_games=sk unseen_ratio=0.03 \
    saves_dir=saves/reward_fewshot
```

The command creates the encoder folder
`saves/reward_fewshot/clipdec-game-all_unseen-sk_ur-0.03_exp-def_dw-0p03_0/`.
The folder name encodes the held-out domain, annotation ratio, experiment name,
`delta_weight` and seed. Subsequent stages read `ckpts/`, `dataset_setting.json`,
`encoder_config.json` and `norm_stats.json`. Preserve the folder name and all contents.

### 2. Train the policy

```bash
python train_reward.py \
    game=all dataset_reward_enum=1 seed=0 n_envs=600 \
    encoder.ckpt_dir=saves/reward_fewshot \
    encoder.ckpt_name=clipdec-game-all_unseen-sk_ur-0.03_exp-def_dw-0p03_0 \
    saves_dir=saves/reward_fewshot
```

For labeled instructions, training uses the annotated target value. For the
remaining Sokoban instructions, the reward decoder predicts the target value.

The command creates the policy folder
`saves/reward_fewshot/reward_game-all_re-1_rdm-unseen_un-sk_ur-0p03_dw-0p03_exp-def_s-0/`.
Running the same command again resumes from the latest checkpoint. Add
`overwrite=true` to delete the folder and restart training.

### 3. Evaluate

Use the same options as in stage 2 to identify the policy to load.

```bash
python eval_reward.py \
    game=all dataset_reward_enum=1 seed=0 reevaluate=true \
    encoder.ckpt_dir=saves/reward_fewshot \
    encoder.ckpt_name=clipdec-game-all_unseen-sk_ur-0.03_exp-def_dw-0p03_0 \
    saves_dir=saves/reward_fewshot
```

`reevaluate=true` replaces existing results. Without this option, the script
stops if results already exist. Evaluation uses annotated target values
rather than reward decoder predictions.

## Results

Evaluation writes the following files to `ev_re-1_game-all/` in the policy folder.

| File | Contents |
| --- | --- |
| `summary.csv` | Mean of each metric over all domains |
| `results.csv` | One row per instruction, averaged over repetitions |
| `ctrl_sim.csv` | One row per generated level, with target and measured values |
| `diversity.csv` | Diversity per instruction |
| `input.csv` | The evaluated instructions |
| `eval.h5` | Generated levels. Kept only with `upload_h5=true` |

| Metric | Column | Meaning |
| --- | --- | --- |
| Progress | `progress` | Fraction of the initial distance to the target value eliminated by the policy. Higher is better. |
| ViT score | `vit_score` | Visual similarity to the reference levels |
| TPKL | `tpkldiv` | Difference in tile patterns from the reference levels |
| Diversity | `diversity` | Variation among levels generated for the same instruction |

`summary.csv` aggregates scores across all domains. To obtain the **held-out**
domain scores reported in the paper, filter `results.csv` by domain.

```python
import pandas as pd

run = "saves/reward_fewshot/reward_game-all_re-1_rdm-unseen_un-sk_ur-0p03_dw-0p03_exp-def_s-0"
df = pd.read_csv(f"{run}/ev_re-1_game-all/results.csv")
print(df[df["game"] == "sokoban"]["progress"].mean())
```

The code reports Progress from 0 to 100, while the tables in the README use 0 to 1.

## Common options

Options use [Hydra](https://hydra.cc) syntax, `key=value`. Defaults are in
[`conf/config.py`](../conf/config.py) and the YAML file named after each script in
[`conf/`](../conf).

**Encoder** (`train_clip_decoder.py`)

| Option | Default | Description |
| --- | --- | --- |
| `game` | `all` | Domains to load |
| `unseen_games` | none | Held-out domains |
| `unseen_ratio` | `0.0` | Fraction of reward annotations used from the held-out domain. `0.0` is zero-shot |
| `seen_ratio` | `1.0` | Fraction of reward annotations used from source domains |
| `delta_weight` | `0.03` | Weight of the direction alignment loss. `0.0` disables alignment |
| `n_epochs` | `3000` | Training epochs |
| `batch_size` | `2048` | Batch size |
| `lr` | `1e-3` | Learning rate |

**Policy** (`train_reward.py`)

| Option | Default | Description |
| --- | --- | --- |
| `dataset_reward_enum` | `0` | Reward type to train |
| `n_envs` | `4` | Parallel environments. The sweeps use 500 or 600 |
| `total_timesteps` | `2e7` | Environment steps |
| `lr` | `1e-4` | Learning rate |
| `reward_decoder_mode` | `unseen` | Source of target values. `unseen` uses predictions for unlabeled instructions in held-out domains, `all` always uses predictions and `noop` always uses reward annotations |
| `dataset_unseen_ratio` | `1.0` | Fraction of labeled and unlabeled data used for training in the held-out domain |

**Evaluation** (`eval_reward.py`)

| Option | Default | Description |
| --- | --- | --- |
| `eval_samples_per_group` | `200` | Instructions per domain and reward type |
| `n_eps` | `10` | Levels generated per instruction |
| `n_envs` | `500` | Parallel environments |
| `vit_score`, `tpkldiv`, `diversity` | `true` | Enable or disable individual metrics |
| `upload_h5` | `false` | Keep `eval.h5` and upload it to W&B |

## Troubleshooting

| Problem | Resolution |
| --- | --- |
| Out of memory during policy training | Lower `n_envs`. This also changes the number of updates, so results will differ from the paper. |
| `Pretrained encoder checkpoint not found` | `encoder.ckpt_name` must match a folder in `encoder.ckpt_dir` that contains `ckpts/`. |
| `Evaluation directory already exists` | Add `reevaluate=true`. |
| `Progress csv already exists, but have no checkpoint` | An earlier run stopped before its first checkpoint. Add `overwrite=true`. |
| Instructions are missing after loading the dataset | The cache was rebuilt. See [how to restore it](installation.md#keep-the-dataset-cache-intact). |
