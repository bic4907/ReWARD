# Installation

ReWARD runs on **Linux with an NVIDIA GPU**. The pinned versions are Python 3.11,
JAX 0.5.0 and CUDA 12.

## 1. Clone with the level datasets

Clone the repository with its Git submodules to include the original levels.

```bash
git clone --recurse-submodules https://github.com/bic4907/ReWARD.git
cd ReWARD
```

For an existing clone without submodules, initialize them as follows.

```bash
git submodule update --init --recursive
```

## 2. Create the environment

```bash
conda create -n reward python=3.11
conda activate reward
pip install -r requirements.txt
pip install "jax[cuda12]==0.5.0"
```

The final command installs the JAX CUDA plugin and CUDA 12 libraries omitted
from `requirements.txt`. Verify that JAX detects the GPU.

```bash
python -c "import jax; print(jax.devices())"
```

The output should list CUDA devices. If it shows only `CpuDevice`, repeat the
last `pip install` and check the NVIDIA driver.

### Docker

The [Dockerfile](../Dockerfile) installs the dependencies in `requirements.txt`
and copies the working tree. Initialize the submodules before building the image.

```bash
docker build -t reward .
docker run --gpus all -it --rm -v "$PWD/saves:/workspace/reward/saves" reward
```

Run `pip install "jax[cuda12]==0.5.0"` inside the container as well.

## 3. Environment variables

Settings are read from the shell or from a `.env` file in the repository root.
Shell values take precedence.

```bash
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `WANDB_API_KEY` | Enables [Weights & Biases](https://wandb.ai) logging. Without a key, runs write only local files and omit W&B logging. |
| `WANDB_MODE` | `.env.example` sets `offline`. Use `online` for sweeps. |
| `EVAL_CACHE_DIR` | Cache for text embeddings, reward decoder predictions and evaluation scores. |
| `LOG_LEVEL` | Python log level, `INFO` by default. |
| `OPENAI_API_KEY` | Required only to [regenerate instructions](../dataset/reward_annotations/README.md). |

For runs without W&B, remove the placeholder `WANDB_API_KEY` line from `.env`.

Pretrained models such as `openai/clip-vit-base-patch32` are downloaded from
Hugging Face on first use.

## Keep the dataset cache intact

The repository includes processed levels and instructions in
`dataset/multigame/cache`. The loader identifies the cache by a hash of the
dataset handler code and dataset paths. If the hash differs, the loader
rebuilds the levels and **deletes the shipped files, including the instructions**.

Either of the following actions changes the hash.

- Editing `dataset/multigame/base.py`, `tile_utils.py` or any file in `handlers/`.
- Loading the dataset on Windows, where path separators and line endings differ.

Restore the shipped cache with the following command.

```bash
git checkout -- dataset/multigame/cache
```

After installation, [train and evaluate](training.md) the policy.
