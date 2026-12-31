# Method and Code Guide

This guide describes the implementation of ReWARD. The
[project page](https://bic4907.github.io/ReWARD/) provides an interactive overview.

## The problem

Reward annotations are specific to a domain for two reasons. First, instructions refer to
the same property through different objects. The following terms appear in the dataset.

| Property | Doom | Pokémon | Sokoban | Dungeon | Zelda |
| --- | --- | --- | --- | --- | --- |
| Interactive | doors | waters | boxes | – | barrels |
| Hazard | demons | grasses | – | bats | monsters |
| Collectable | items | pokeballs | – | treasures | rubies |

Second, the same descriptor corresponds to different target values. For example, a
“lengthy” path in Pokémon corresponds to 33 tiles, whereas a “traversable” path in Dungeon
corresponds to 35 tiles. These differences limit direct reward transfer to a held-out
domain with few reward annotations.

ReWARD learns the mapping from instructions to rewards in labeled source domains.
It preserves each domain’s scale and predicts rewards for unlabeled instructions
in the held-out domain.

## 1. Align directions across domains

A contrastive loss maps instructions and levels into a shared embedding space.
For each domain and reward type, ReWARD estimates the direction in which
instruction embeddings change as the target value increases. A **direction alignment
loss** aligns these directions across domains while preserving distinct clusters for
each domain.

For domain *g* and reward type *t*, the slope and loss are defined below.
Here, *z* denotes normalized embeddings and *c* denotes target values.

```
slope(g, t) = Σ (c − mean(c)) · (z − mean(z)) / Σ (c − mean(c))²
L_dir       = mean over game pairs (g, h) of 1 − cos(slope(g, t), slope(h, t))
```

The calculation excludes groups with too few samples or negligible variation
in target values. The encoder minimizes the following combined loss.

```python
loss = (
    contrastive_weight * contrastive_loss
    + cls_weight * reward_enum_ce_loss             # which reward type
    + reg_weight * condition_regression_loss       # which target value
    + delta_weight * direction_alignment_loss
)
```

ReWARD uses `delta_weight=0.03`, and the other weights are 1. The `reward_dw0` sweeps
use `delta_weight=0.0`.

The function `continuous_direction_alignment` is defined in
[`train_clip_decoder.py`](../train_clip_decoder.py).

## 2. Predict the reward from the instruction

The reward decoder predicts the reward type and its target value from the
instruction embedding.

```python
reward_logits, _, condition_raw = decoder(text_embedding)
reward_enum = jnp.argmax(reward_logits, axis=-1)
target = condition_raw[jnp.arange(len(reward_enum)), reward_enum]
```

The functions `reward_decode` and `predict_reward_condition` are defined in
[`encoder/utils/decoder_reward.py`](../encoder/utils/decoder_reward.py).

## 3. Train the policy

The policy edits a 16×16 level one tile at a time. The reward for each edit
equals the reduction in absolute distance between the measured property
*f(s)* and the target value *v̂*.

```
r_t = |v̂ − f(s_{t−1})| − |v̂ − f(s_t)|
```

For labeled instructions, the reward annotation supplies the target value.
For unlabeled instructions in the held-out domain, the reward decoder predicts
this value, allowing the policy to train on both sets of instructions.

## Repository layout

| Path | Contents |
| --- | --- |
| `train_*.py`, `eval_*.py` | Entry points, [listed by method](experiments.md#scripts-behind-each-method) |
| `conf/` | Hydra configuration. All defaults are in `config.py` |
| `encoder/` | Encoder and decoder models, data batching, visualization |
| `instruct_rl/` | Policy training, dataset loading, evaluation and metrics |
| `envs/` | PCGRL environments and tile definitions |
| `evaluator/` | Level measurements and reward functions |
| `purejaxrl/` | PPO base code |
| `dataset/` | [Levels, instructions and annotations](../dataset/README.md) |
| `sweep/` | W&B sweeps and helper scripts |
| `index.html`, `static/` | Project page |
