# Reproducing the Experiments

The experiments in the paper use [W&B grid sweeps](https://docs.wandb.ai/guides/sweeps).
Each method and setting has a separate folder.

```
sweep/wandb_sweep/<method>/<setting>/
├── train_encoder.yaml    # stage 1
├── train_pcgrl.yaml      # stage 2
└── eval_pcgrl.yaml       # stage 3
```

Sweeps require a W&B account. Set `WANDB_API_KEY` and `WANDB_MODE=online`. See
[installation](installation.md#3-environment-variables).

## Run an experiment

Select a method and setting from the tables below. Create a sweep for one stage.

```bash
ENTITY=<wandb-entity>
METHOD=reward
SETTING=fewshot
STAGE=train_encoder      # then train_pcgrl, then eval_pcgrl

wandb sweep --entity $ENTITY --project ${STAGE}_${METHOD}_${SETTING} \
    sweep/wandb_sweep/$METHOD/$SETTING/$STAGE.yaml
```

Use the sweep ID returned by the command to start one or more agents.

```bash
CUDA_VISIBLE_DEVICES=0 wandb agent <wandb-entity>/<project>/<sweep-id>
```

**Finish each stage before starting the next one.** Stage 2 loads the encoders from
stage 1, and stage 3 loads the policies from stage 2.

For multiple GPUs or a queue of sweeps, use the helper script. It starts one
agent per GPU and advances to the next sweep when the current sweep ends.

```bash
GPUS="0 1 2 3" bash sweep/run_agents_sequential.sh \
    <wandb-entity>/<project>/<sweep-id-1> \
    <wandb-entity>/<project>/<sweep-id-2>
```

All stages of an experiment share one folder, for example `saves/reward_fewshot`. To
store results elsewhere, change both `saves_dir` and `encoder.ckpt_dir` in the YAML
files.

## Settings

| Setting | Encoder training data | Encoder runs | Policy training runs | Evaluation runs |
| --- | --- | :-: | :-: | :-: |
| `zeroshot` | Four source domains, no reward annotations from the fifth | 5 | 125 | 125 |
| `fewshot` | Four source domains plus 3% of the reward annotations from the fifth | 5 | 125 | 125 |
| `fullshot` | All five domains | 1 | 15–25 | 15–25 |
| `fullshot_2` | Two domains, `dgpk`, `skzd` or `pkdm` | 3 | 75 | 75 |
| `fullshot_3` | Three domains, `dgpksk`, `pkdmzd` or `skdmzd` | 3 | 75 | 75 |

Run counts are per method. Policy training and evaluation cover all 5 reward
types and the seeds listed in each sweep file. In `zeroshot` and `fewshot`,
each domain serves as the held-out domain once.

## Methods

| `METHOD` | Name | `zeroshot` | `fewshot` | `fullshot` | `fullshot_2` | `fullshot_3` |
| --- | --- | :-: | :-: | :-: | :-: | :-: |
| `reward` | **ReWARD** | ✓ | ✓ | ✓ | ✓ | ✓ |
| `reward_dw0` | ReWARD without direction alignment (−L<sub>dir</sub>) | ✓ | ✓ | ✓ | ✓ | ✓ |
| `vipcgrl` | VIPCGRL | ✓ | ✓ | ✓ | ✓ | ✓ |
| `ipcgrl` | IPCGRL | ✓ | ✓ | ✓ | ✓ | ✓ |
| `mipcgrl` | MIPCGRL | ✓ | ✓ | ✓ | ✓ | ✓ |
| `finetuned_clip` | Fine-tuned CLIP as reward | | ✓ | | | |
| `cpcgrl` | CPCGRL, conditioned on target values instead of text | | | ✓ | | |

CPCGRL has no encoder stage, so start with `train_pcgrl`.

## Other sweeps

The following sweeps use a different folder structure.

| Sweep files | Purpose |
| --- | --- |
| `pretrained_clip/train_pretrained_clip.yaml`, `eval_pretrained_clip.yaml` | Original CLIP as reward, without an encoder stage |
| `random/eval.yaml` | Random policy, evaluation only |
| `predictive_reward/train_pcgrl.yaml`, `eval_pcgrl.yaml` | Effect of adding more unlabeled data, with Dungeon or Zelda held out |

`predictive_reward` varies `dataset_unseen_ratio` from 0.03 to 0.8 and reuses the
few-shot encoders. After stage 1 of `reward` and `reward_dw0`, copy the encoders as follows.

```bash
mkdir -p saves/predictive_reward
cp -r saves/reward_fewshot/clipdec-game-all_unseen-{dg,zd}_* saves/predictive_reward/
cp -r saves/reward_fewshot_dw0/clipdec-game-all_unseen-{dg,zd}_* saves/predictive_reward/
```

## Scripts behind each method

To run a baseline without W&B, call its scripts directly with the options listed in
the sweep file.

| Method | Encoder | Policy training | Evaluation |
| --- | --- | --- | --- |
| ReWARD | `train_clip_decoder.py` | `train_reward.py` | `eval_reward.py` |
| VIPCGRL | `train_clip.py` | `train_vipcgrl.py` | `eval_vipcgrl.py` |
| IPCGRL | `train_ipcgrl_encoder_mg.py` | `train_ipcgrl.py` | `eval_ipcgrl.py` |
| MIPCGRL | `train_mipcgrl_encoder_mg.py` | `train_mipcgrl.py` | `eval_mipcgrl.py` |
| Fine-tuned CLIP | `train_finetuned_clip_encoder.py` | `train_finetuned_clip.py` | `eval_finetuned_clip.py` |
| Pretrained CLIP | – | `train_pretrained_clip.py` | `eval_pretrained_clip.py` |
| CPCGRL | – | `train_cpcgrl.py` | `eval_cpcgrl.py` |
| Random | – | – | `eval_random.py` |
