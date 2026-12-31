<div align="center">

<a href="https://bic4907.github.io/ReWARD/"><img src="static/images/banner.webp" alt="ReWARD (AAAI 2027)" width="950"></a>

### Cross-Domain Reward Estimation with Aligned Representation Directions<br>for Level Generation via Reinforcement Learning

In-Chang Baek<sup>1</sup>, Geumhwan Hwang<sup>1</sup>, Zehua Jiang<sup>2</sup>, Julian Togelius<sup>2</sup>, KyungJoong Kim<sup>1</sup>

<sup>1</sup>GIST &nbsp; <sup>2</sup>New York University

[Project page](https://bic4907.github.io/ReWARD/) · [Paper](https://arxiv.org/abs/2612.17732) · [Quick start](#quick-start) · [Citation](#citation)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="static/images/overview-dark.png">
  <img src="static/images/overview-light.png" alt="Overview of ReWARD. (a) Four annotated source domains and a held-out domain with 3% of the reward annotations. (b) Shared representation space with aligned directions. (c) Reward decoder and policy." width="950">
</picture>

</div>

Level generation with reinforcement learning relies on reward functions that express
the intent of a natural-language instruction. Such rewards are bound to the domain for
which they are designed, because each game has its own objects, vocabulary and scale. An
instruction about hazards refers to demons in Doom, bats in Dungeon and monsters in
Zelda, while one about collectables refers to pokeballs in Pokémon and rubies in Zelda.
Rewards defined for one game therefore do not carry over directly to another, and a new
domain typically offers few reward annotations.

ReWARD transfers the relation between instructions and rewards across domains. From
annotated source domains, it learns a shared representation in which the same design
intent follows a consistent direction, regardless of how each game names its objects.
This representation makes it possible to estimate rewards for unlabeled instructions in
a held-out (unseen) domain and to train a level generation policy with them. In all five
domains considered, ReWARD follows instructions in the held-out domain more closely than
the baseline methods.

1. **Direction alignment across domains.** ReWARD embeds instructions and levels
   in a shared space. It aligns the direction of increasing target values across
   domains while preserving the scale of each domain.
2. **Reward prediction for unlabeled instructions.** The reward decoder predicts
   the property specified by the instruction and its target value. The policy
   receives a positive reward when a tile edit reduces the distance to that value.

## Results

Each column corresponds to a different held-out domain. Training uses reward
annotations from the four source domains and 3% of those from the held-out
domain. **Both ReWARD rows also use unlabeled instructions from the held-out
domain** with predicted rewards.

**Progress** measures the fraction of the initial distance to the target value
that the policy eliminates (0 to 1, higher is better). Scores are means over
5 seeds. Bold indicates the highest score in each column.

| Method | Doom | Pokémon | Sokoban | Dungeon | Zelda |
| --- | :-: | :-: | :-: | :-: | :-: |
| VLM-RM | .208 | .190 | .225 | .169 | .218 |
| IPCGRL | .707 | .579 | .626 | .463 | .583 |
| MIPCGRL | .723 | .565 | .655 | .472 | .563 |
| VIPCGRL | .759 | .536 | .665 | .530 | .574 |
| ReWARD without alignment (−L<sub>dir</sub>) | .811 | .658 | **.713** | **.603** | **.637** |
| **ReWARD** | **.819** | **.672** | **.713** | .599 | .633 |

See the [project page](https://bic4907.github.io/ReWARD/) for standard deviations,
zero-shot results and side-by-side rollouts.

## Quick start

### Install

Use Linux with an NVIDIA GPU, CUDA 12 and Python 3.11. Clone the repository with
submodules to include the level datasets. The repository includes the instructions.

```bash
git clone --recurse-submodules https://github.com/bic4907/ReWARD.git
cd ReWARD

conda create -n reward python=3.11
conda activate reward
pip install -r requirements.txt
pip install "jax[cuda12]==0.5.0"
```

### Train and evaluate on path length

Run the commands in the same shell from the repository root. Sokoban is the
held-out domain. The first Python command creates the encoder folder required
by the next two commands.

```bash
ENCODER=clipdec-game-all_unseen-sk_ur-0.03_exp-def_dw-0p03_0

# 1. Train the encoder and reward decoder with 3% of the Sokoban labels
python train_clip_decoder.py game=all unseen_games=sk unseen_ratio=0.03 \
    saves_dir=saves/reward_fewshot

# 2. Train the generator
python train_reward.py game=all dataset_reward_enum=1 seed=0 n_envs=600 \
    encoder.ckpt_dir=saves/reward_fewshot encoder.ckpt_name=$ENCODER \
    saves_dir=saves/reward_fewshot

# 3. Evaluate it
python eval_reward.py game=all dataset_reward_enum=1 seed=0 reevaluate=true \
    encoder.ckpt_dir=saves/reward_fewshot encoder.ckpt_name=$ENCODER \
    saves_dir=saves/reward_fewshot
```

To obtain Progress for Sokoban, filter `results.csv` by its `game` column.
`summary.csv` reports averages across all domains. The code reports Progress on a
0–100 scale. See the
[results guide](docs/training.md#results) for the file paths and filtering example.

## Documentation

| Guide | Contents |
| --- | --- |
| [Installation](docs/installation.md) | Environment, Docker, W&B, dataset cache |
| [Training and evaluation](docs/training.md) | The three stages, options, results, troubleshooting |
| [Experiments](docs/experiments.md) | Sweeps for every method and setting in the paper |
| [Method and code guide](docs/method.md) | Losses, reward prediction, repository layout |
| [Datasets](dataset/README.md) | Domains, levels, instructions and reward annotations |

## Citation

```bibtex
@article{baek2026reward,
  title   = {ReWARD: Cross-Domain Reward Estimation with Aligned Representation
             Directions for Level Generation via Reinforcement Learning},
  author  = {Baek, In-Chang and Hwang, Geumhwan and Jiang, Zehua and
             Togelius, Julian and Kim, KyungJoong},
  journal = {arXiv preprint arXiv:2612.17732},
  year    = {2026}
}
```

## License

See [LICENSE](LICENSE). The level datasets are Git submodules and remain under their
own licenses.
