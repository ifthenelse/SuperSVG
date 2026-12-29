# SuperSVG

SuperSVG is a CVPR 2024 project for superpixel-based SVG synthesis. This repository includes model code, DiffVG dependencies, Docker-based runtime, dataset automation scripts, and cloud setup helpers.

Paper links:

- CVPR Paper: https://openaccess.thecvf.com/content/CVPR2024/papers/Hu_SuperSVG_Superpixel-based_Scalable_Vector_Graphics_Synthesis_CVPR_2024_paper.pdf
- Supplementary: https://openaccess.thecvf.com/content/CVPR2024/supplemental/Hu_SuperSVG_Superpixel-based_Scalable_CVPR_2024_supplemental.pdf

---

## Documentation Policy

- This `README.md` is the single source of truth for setup, runtime, dataset, and cloud operations.
- Operational changes (commands, prerequisites, paths, platform notes, costs, API contract updates) must be applied here first.
- Supporting docs (`QUICK_START.md`, `DOCKER_SETUP_GUIDE.md`, `DOCKER_SOLUTION.md`, `DATASETS.md`, `EXTERNAL_STORAGE.md`, `CLOUD_SETUP_README.md`) remain redirect stubs and should not contain duplicated procedures.
- If behavior changes in scripts (`docker-run.sh`, `download_datasets.sh`, cloud setup scripts), update this README in the same change.

---

## 1) Project Overview

### What this repository provides

- Docker-first environment for reproducible training (`Dockerfile.mamba`, `docker-compose.yml`)
- Helper CLI for common operations (`docker-run.sh`)
- Automated dataset preparation (`download_datasets.sh`, `setup_dataset_env.sh`)
- Local-to-cloud transition support (`setup-lambda-labs.sh`, `setup-aws-ec2.sh`, `choose-platform.sh`)

### Typical workflow

1. Prepare environment
2. Download/prepare dataset
3. Build Docker image
4. Run test training
5. Run full training (usually on cloud GPU)
6. (Optional) expose as service using the API contract in section 8

---

## 2) Hardware

### 2.1 Minimum requirements

#### Local development (sanity checks only)

- CPU: 4+ cores
- RAM: 16 GB
- Storage: 30+ GB free (50+ GB recommended)
- Docker Desktop (or Docker Engine + Compose)
- Python 3.9+ on host for dataset preparation

#### Cloud training minimum

- GPU: 16+ GB VRAM (A10G, RTX 3080/3090 class or better)
- vCPU: 8+
- RAM: 32+ GB
- Storage: 100+ GB SSD/NVMe

### 2.2 Ideal requirements

#### Local

- CPU: 8+ cores
- RAM: 32+ GB
- Storage: 100+ GB SSD
- External dataset drive optional

#### Cloud (recommended)

- GPU: RTX 4090 (24 GB) or better
- vCPU: 16+
- RAM: 64+ GB
- Storage: 200+ GB NVMe

### Important architecture note

- `docker-compose.yml` is pinned to `platform: linux/amd64` to match cloud execution targets.
- On Apple Silicon, AMD64 emulation may be slow or unreliable for runtime binaries. Use local mostly for setup checks; use cloud for actual training.

---

## 3) Docker Solution (Canonical Runtime)

### Files

- `Dockerfile.mamba`: builds runtime with micromamba + Python env + dependencies
- `docker-compose.yml`: default service definition and mounts
- `docker-run.sh`: high-level wrapper for build/download/test/train/etc.

### Docker volume contract

Container expects:

- `/data` -> input dataset root
- `/workspace/output_coarse` -> outputs
- `/workspace/logs` -> logs
- `/workspace/checkpoints` -> checkpoints

### Core commands

```bash
# build image
./docker-run.sh build

# interactive shell
./docker-run.sh interactive ./input

# quick test (1 epoch)
./docker-run.sh test ./input 16

# full train
./docker-run.sh train ./input 100 32 0.001

# background mode
./docker-run.sh daemon ./input
./docker-run.sh logs
./docker-run.sh stop
```

### Data path override

You can bind an external directory by passing an explicit path:

```bash
./docker-run.sh train /absolute/path/to/dataset 100 32 0.001
```

Or with env var:

```bash
DATA_PATH=/absolute/path/to/dataset ./docker-run.sh train ./input 100 32 0.001
```

---

## 4) Datasets

This repo includes automated dataset preparation.

### Supported dataset options

- `test`: small synthetic smoke-test dataset (~5 MB)
- `quickdraw`: 25 categories, up to ~500 PNG images/category (from Quick Draw numpy bitmap source)
- `icons`: Tabler Icons clone + SVG→PNG conversion
- `all`: runs all three

### Setup dataset Python environment

```bash
./setup_dataset_env.sh
```

Installs host-side dependencies in `.venv-datasets` (`numpy`, `pillow`) used by dataset scripts. Requires [uv](https://docs.astral.sh/uv/getting-started/installation/) on the host (`brew install uv`).

### Download commands

```bash
# default path
./docker-run.sh download test
./docker-run.sh download quickdraw
./docker-run.sh download icons
./docker-run.sh download all

# explicit destination path
./docker-run.sh download /absolute/path/to/datasets quickdraw
```

### Dataset directory layout (expected)

```text
<dataset-root>/
  test/
    test_class/
      test_000.jpg ...
  quickdraw/
    airplane/
      000000.png ...
    ...
  tabler_icons/
    png_224/
      <category>/
        *.png
```

### Notes

- Quick Draw source URL used by script: Google Cloud Storage numpy bitmap dataset.
- Icons conversion relies on ImageMagick `convert` when available.
- Re-running download commands is incremental for already prepared parts.

---

## 5) Local Installation & Run (Windows / macOS / Linux)

## 5.1 Prerequisites by OS

### Windows 11/10

- Docker Desktop (WSL2 backend enabled)
- Git for Windows
- Python 3.9+ (for dataset setup scripts)
- Recommended shell: PowerShell or Git Bash

### macOS (Intel/Apple Silicon)

- Docker Desktop
- Python 3.9+
- For Apple Silicon: expect AMD64 emulation limitations (cloud-first training recommended)

### Linux (Ubuntu 22.04+ recommended)

- Docker Engine + Docker Compose plugin
- Python 3.9+
- `git`, `curl`

## 5.2 Linear local setup process

```bash
# 1) clone
git clone https://github.com/sjtuplayer/SuperSVG.git
cd SuperSVG

# 2) host dataset env (one time)
./setup_dataset_env.sh

# 3) download small test data
./docker-run.sh download test

# 4) build docker image
./docker-run.sh build

# 5) run smoke test training
./docker-run.sh test ./input 16
```

## 5.3 If using external storage

### macOS example

```bash
./docker-run.sh list-drives
./docker-run.sh download /Volumes/MyDrive/supersvg_data quickdraw
./docker-run.sh train /Volumes/MyDrive/supersvg_data 100 32 0.001
```

### Windows example

Use absolute Windows path in Docker Desktop shared drives context.

```powershell
./docker-run.sh download "D:/supersvg_data" quickdraw
./docker-run.sh train "D:/supersvg_data" 100 32 0.001
```

### Linux example

```bash
./docker-run.sh download /mnt/data/supersvg quickdraw
./docker-run.sh train /mnt/data/supersvg 100 32 0.001
```

## 5.4 Local troubleshooting quick list

- `cannot execute binary file` on Apple Silicon with AMD64 image: expected in some cases; use cloud runtime.
- No images found: verify path and ensure dataset root contains image files.
- Docker daemon unavailable: start Docker Desktop / service.

---

## 6) Key Concepts: Training vs. Serving, Milestones & Cost

### 6.1 Training as artifact generation, not an API

SuperSVG training produces:

- **Checkpoint files** (model weights saved at regular intervals)
- **Logs** (training metrics, loss curves)
- **Sample SVG outputs** (vectorization results on fixed test inputs)

Training **does not** produce an HTTP API. Serving (inference) is a separate phase: load a checkpoint, run the vectorization pipeline on new inputs at request time, and return SVG results.

### 6.2 Separate compute from state

Best practice architecture:

- **Ephemeral compute** (RunPod pod, EC2 instance, ECS task): Stateless, disposable, pay-per-hour.
- **Persistent storage** (Network Volume, S3/R2): Datasets, checkpoints, outputs, logs. Pay-per-GB-month.
- **Rule**: Treat pod disk as temporary cache only. Do not rely on it for long-term data. Sync artifacts to persistent storage immediately.

Why this matters:

- RunPod stopped pod disks still incur storage costs.
- EC2 EBS snapshots are expensive if kept long-term.
- Relying on pod disk forces you to keep pods running (expensive and wasteful).

### 6.3 Hardware constraints by OS

| OS               | Local training/inference                                               | Control-plane / API dev                                    |
| ---------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------- |
| Mac M3 Pro (ARM) | Slow/unreliable under amd64 emulation; not recommended. Use cloud GPU. | ✅ Excellent; build here. Standard Python/FastAPI/web dev. |
| Linux x86-64     | ✅ Excellent if GPU available (not typical for dev machines).          | ✅ Excellent.                                              |
| Windows x86-64   | ✅ Good via Docker Desktop + WSL2.                                     | ✅ Excellent.                                              |

**Practical split for Mac users**:

- Build and develop the **control-plane** (API, orchestration, validation logic) locally.
- Run all **GPU workloads** (training, inference) on RunPod/cloud.

### 6.4 Milestones: progress gates and success criteria

Use these to track your journey from "does it run" to "production-ready":

#### Milestone 1: Pipeline Valid

- ✅ Training doesn't crash
- ✅ Produces ≥1 checkpoint file
- ✅ Produces ≥1 SVG output (even if simple)
- ✅ Completes without OOM or timeouts

**How to reach**: Run 1 epoch on the test dataset (~5 images) with default hyperparams.

#### Milestone 2: Non-degenerate Output

- ✅ SVG output is not empty/garbage
- ✅ No major glitches or exploding gradients
- ✅ Training curves show reasonable trends
- ✅ Inference runs without errors on sample images

**How to reach**: Quick dataset (quickdraw 100 images) + 5-10 epochs, monitor convergence.

#### Milestone 3: Publishable Stability & Quality

- ✅ Quality plateaus or improves consistently
- ✅ Costs and throughput measured and reproducible
- ✅ Checkpoint versioning + git/S3 tracking
- ✅ Regression tests in place (golden image comparisons)
- ✅ API contract defined and validated

**How to reach**: Full training run (50-100 epochs) + production hardening.

### 6.5 Cost framing with concrete A5000 numbers

**RunPod A5000 on-demand pricing**:

- GPU cost: `~$0.27/h`
- Running pod disk: `~$0.025/h`
- **Total running**: `~$0.295/h`

**Budget scenarios**:

- 10 hours training: **~$3**
- 50 hours training: **~$15**
- 100 hours training: **~$30**

**Cost leak prevention**:

- ❌ Don't leave pods running idle (suspend or terminate after use)
- ❌ Don't keep large pod disks around after termination (expensive storage)
- ✅ Use Network Volumes (cheaper monthly storage)
- ✅ Push artifacts to S3/R2 regularly
- ✅ Automate pod teardown after training completes

### 6.6 Fastest path to Milestone 1 (minimize variables, cost, time)

Use the linear RunPod flow in section 8.1.

Milestone 1 is reached when all are true:

- Training run completes without crashing
- Checkpoint exists in `/workspace/supersvg/output_coarse/checkpoints.pt` (or your overridden persistence path)
- Sample output images exist in `/workspace/supersvg/output_coarse/imgs/`
- Training logs exist in `/workspace/supersvg/output_coarse/log.txt`

### 6.7 On-demand vs in-house decision

| Aspect                     | On-demand (RunPod)                               | In-house GPU                                         |
| -------------------------- | ------------------------------------------------ | ---------------------------------------------------- |
| **Time to first run**      | ~5 min (sign up) + pod deploy                    | Weeks (procurement, setup)                           |
| **Capital**                | $0                                               | $5k-$20k+                                            |
| **Ops overhead**           | Minimal                                          | High (cooling, power, CUDA, drivers)                 |
| **Hourly cost**            | $0.27 (A5000)                                    | ~$0.02 (amortized), but high upfront                 |
| **Total cost Milestone 1** | ~$3-5                                            | $5k+, then cheap after                               |
| **Utilization break-even** | ~$5k / $0.27 ≈ 18,500h of use                    | n/a                                                  |
| **Best for**               | Prototyping, validation, startups, variable load | High utilization, established teams, long-term infra |

**Recommendation**: Use on-demand for Milestones 1-2. Decide in-house only if you'll consistently use GPU many hours/month for years.

---

## 7) Cloud Setup Options (Platforms, Tradeoffs, Costs)

Cost numbers below are indicative and vary by region/availability.

| Platform          | Typical GPU      | Typical Hourly Cost | Pros                      | Cons                      | Best For             |
| ----------------- | ---------------- | ------------------: | ------------------------- | ------------------------- | -------------------- |
| RunPod            | RTX 4090 / A5000 |         ~$0.44-0.69 | Strong price/perf, simple | Marketplace variability   | Most users           |
| Vast.ai           | RTX 4090 / A6000 |         ~$0.30-0.90 | Lowest cost options       | Provider variability      | Budget experiments   |
| AWS EC2 Spot      | A10G / V100      |         ~$0.36-1.20 | Reliability, ecosystem    | More setup complexity     | Production workloads |
| Lambda Labs       | A100 / A6000     |         ~$0.80-1.99 | Good GPU options          | Frequent capacity limits  | If available         |
| GCP (preemptible) | V100 / A100      |            variable | Strong infra              | Pricing/config complexity | GCP-native teams     |

### Training budget examples (estimating Milestone 1-3 iterations)

- Icon dataset runs (2-3h): roughly ~$1-$4 depending platform/GPU.
- Quick Draw-scale runs (10-15h): roughly ~$4-$20 depending platform/GPU.
- Large/full runs (50-70h): roughly ~$20-$90 depending platform/GPU.

### Recommendation order

1. RunPod RTX 4090
2. Vast.ai RTX 4090
3. AWS EC2 Spot (A10G/V100)
4. Lambda Labs when capacity exists

---

## 8) Install & Run on Cloud Infrastructure

## 8.1 RunPod linear setup + run flow (recommended)

Follow these steps in order, without branching.

### Step 1 — Connect to pod (from local machine)

```bash
ssh root@<POD_PUBLIC_IP> -p <POD_PORT> -i ~/.ssh/id_runpod_ed25519
```

Use values from the RunPod pod console.

If SSH fails:

- Disable VPN and retry
- Regenerate keypair in RunPod console and retry
- As fallback, use password auth once: `ssh root@<POD_PUBLIC_IP> -p <POD_PORT>`

### Step 2 — Configure GitHub access on pod (private repo only)

```bash
ssh-keygen -t ed25519 -f ~/.ssh/id_github -C "supersvg-pod" -N ""
cat ~/.ssh/id_github.pub
```

Add the printed key at https://github.com/settings/keys.

### Step 3 — Clone repository

```bash
git clone git@github.com:ifthenelse/SuperSVG.git
cd SuperSVG
```

> **DINO weights.** `models/encoder.py` and `models/refine_encoder.py` load `weights/dino_deitsmall16_pretrain.pth` (Meta's DINO ViT-S/16, 87 MB). Nothing downloads it: fetch it once with
> `mkdir -p weights && curl -fsSL -o weights/dino_deitsmall16_pretrain.pth https://dl.fbaipublicfiles.com/dino/dino_deitsmall16_pretrain/dino_deitsmall16_pretrain.pth`.
> `coarse.pt` and `refine.pt` are downloaded from Hugging Face on first inference.

### Step 4 — Run one-time machine setup

```bash
./setup-lambda-labs.sh
```

This creates launchers `~/train_supersvg.sh` and `~/monitor_training.sh`, and supports both Docker-enabled and container-mode RunPod templates automatically.

### Step 5 — Create test dataset

```bash
./download_datasets.sh test
```

### Step 6 — Start training

```bash
/root/train_supersvg.sh
```

Defaults used by launcher:

- `DATA_PATH=~/SuperSVG/input/test`
- `BATCH_SIZE=4` (safe for 5-image test dataset)
- Persistent root: `/workspace/supersvg` when `/workspace` is mounted; otherwise `$HOME/supersvg_persistent`

For larger datasets:

```bash
DATA_PATH=/path/to/dataset BATCH_SIZE=32 /root/train_supersvg.sh
```

### Step 7 — Verify artifacts were persisted

```bash
ls -lh /workspace/supersvg/output_coarse/checkpoints.pt
ls -lh /workspace/supersvg/output_coarse/log.txt
ls /workspace/supersvg/output_coarse/imgs | tail -n 5
```

If you override `PERSIST_ROOT`, check that location instead.

### Step 8 — Stop pod when done

Terminate or stop the pod in RunPod UI to avoid idle charges.

To let Claude Code manage pods through the `runpod` MCP server (`.mcp.json`), with spend guardrails, see `docs/runbooks/runpod-agent-runs.md`.

### RunPod container-mode note

If shell prompt looks like `root@<container-id>`, you are in container mode. `systemd` and `docker restart` commands may fail; this is expected. The setup script already handles this mode and falls back to direct `micromamba` execution when needed.

## 8.2 AWS EC2 flow

### Prerequisites (quota approval needed)

Before launching GPU instances, you need sufficient vCPU quota:

1. **Check your quota:**

   ```bash
   aws service-quotas get-service-quota \
     --service-code ec2 \
     --quota-code L-DB2E81BA  # Running On-Demand G and VT instances
   ```

2. **Request increase if needed:**
   - Via AWS Console: [Service Quotas](https://console.aws.amazon.com/servicequotas/home) → EC2 → "Running On-Demand G and VT instances"
   - Request at least 32 vCPUs (g5.2xlarge needs 8)
   - Approval typically takes 1-2 business days

   Or via CLI:

   ```bash
   aws service-quotas request-service-quota-increase \
     --service-code ec2 \
     --quota-code L-DB2E81BA \
     --desired-value 32
   ```

### Launch instance from local machine

Use the automated launcher script (recommended):

```bash
# On-demand instance (reliable, ~$1.21/hour)
./launch-aws-ec2.sh

# Spot instance (70% cheaper, ~$0.36-0.50/hour, can be interrupted)
./launch-aws-ec2.sh --spot

# Different instance type
./launch-aws-ec2.sh --instance-type g5.xlarge
```

The script automatically:

- Finds the correct Ubuntu 22.04 AMI for your region
- Creates SSH key pair (`supersvg-key.pem`) if needed
- Sets up security group for SSH access
- Launches the instance
- Provides SSH connection details

### Setup on the EC2 instance

Once the instance is running, SSH in and run the setup script:

```bash
# SSH into instance (command provided by launch script)
ssh -i supersvg-key.pem ubuntu@<PUBLIC_IP>

# Run setup script on the instance
curl -O https://raw.githubusercontent.com/sjtuplayer/SuperSVG/master/setup-aws-ec2.sh
chmod +x setup-aws-ec2.sh
./setup-aws-ec2.sh
```

The setup script (runs on the EC2 instance) automates:

- NVIDIA driver installation
- Docker + NVIDIA container runtime setup
- Repository clone
- Image build
- Launcher scripts (`~/train_supersvg.sh`, `~/monitor_training.sh`)
- S3 sync helpers
- Spot-instance handling helpers
- Cost estimation scripts

## 8.3 Dataset transfer to cloud

### Option A: from local machine

```bash
scp -r /local/path/to/dataset ubuntu@<cloud-ip>:~/supersvg_data/
```

### Option B: pull directly on cloud host

```bash
cd ~/supersvg_data
# Download or copy from object storage
```

## 8.4 Start training in cloud

```bash
# generated by setup scripts
~/train_supersvg.sh

# optional custom params
BATCH_SIZE=64 EPOCHS=200 ~/train_supersvg.sh

# monitor (in another SSH session)
~/monitor_training.sh
```

## 8.5 Terminate instance when done

**Important:** Remember to terminate instances to avoid ongoing charges.

```bash
# From your local machine
aws ec2 terminate-instances --instance-ids i-xxxxxxxxxxxxx

# Or use the instance ID saved by launch script
cat supersvg-instance.txt  # shows terminate command
```

Check termination status:

```bash
aws ec2 describe-instances --instance-ids i-xxxxxxxxxxxxx \
  --query 'Reservations[0].Instances[0].State.Name' \
  --output text
```

## 8.6 RunPod storage strategy (Do you need a Network Volume?)

Short answer: **recommended, but not strictly required**.

Choose based on desired durability:

- **No Network Volume (fast start, lowest complexity):**
  - Use container/volume disk only
  - Data is lost when pod is terminated
  - Best for short experiments where outputs are pushed to external storage immediately
- **With Network Volume (recommended for most users):**
  - Data persists across pod termination/recreation
  - Better for iterative training, checkpoint recovery, and dataset reuse
  - Network Volume is locked to a RunPod region/data center

Recommended baseline for SuperSVG:

- GPU: A5000 on-demand for first stable runs
- Container disk: 20-30 GB
- Network Volume: 100-150 GB
- Jupyter: off unless needed for exploratory analysis

RunPod region matching rule:

- The pod and Network Volume must be in the same compatible data center/region.
- If you see "Data center does not match filters", adjust GPU/data-center filters or create the volume in the selected pod region.

Durability best practice:

- Keep active training state on Network Volume
- Periodically export checkpoints/results to object storage (for example AWS S3) as system-of-record backups

---

## 9) Expose SuperSVG as a Deployable Service (Interface Agreement + APIs)

The repository is training-oriented by default. For production serving, use a thin API service around the model pipeline.

## 9.0 Launch web service (`app/`)

The service being built for launch ([spec](https://github.com/ifthenelse/SuperSVG/issues/28), ADR 0002 and 0003): one Cloudflare Worker that serves the web page and the API, with R2 for files, D1 for job state and a queue in front of the GPU. Its API contract is `app/worker/openapi.json`, served at `/v1/openapi.json`; it replaces the proposal in 9.2 to 9.9, which is kept as background.

Needs Node.js 22.19 or later. Everything runs locally, with a fake GPU that returns a fixed SVG:

```bash
cd app
npm ci
npm run dev        # web page and API on http://localhost:8787
npm run typecheck
npm test           # API tests in the local Workers runtime
```

The fake GPU (`app/test/fake-gpu.ts`) fails on purpose when the uploaded bytes contain a marker such as `gpu-fails` or `gpu-times-out`, and answers with your own SVG after `gpu-returns `: `(cat logo.png; printf 'gpu-returns '; cat logo.svg) > test.png`. The page redraws an image before it uploads it, which drops that text, so send a marked file to the API itself (`POST /v1/uploads` with your session cookie).

An upload is refused, before any credit or GPU time is used, when it is not a PNG or JPEG (`unsupported_type`), is damaged or cut off (`unreadable_image`), is larger than 10 MB (`too_large`) or has more than 4,000,000 pixels, such as 2000 × 2000 (`too_many_pixels`). The API takes image bytes only, never a URL. EXIF rotation and transparency (onto white) are applied by the page; the API stores what it is sent.

Every result is rebuilt from an allowlist of SVG elements and attributes (`app/worker/sanitize.ts`) before it is stored. Anything else in it, such as a script, a link or an embedded image, fails the job with `conversion_failed`, and the Worker log names the part that was refused.

Users sign in with an emailed link that works once, for 15 minutes (the page names the account before the "Sign in" click); the session cookie lasts 30 days. Locally no email is sent: `npm run dev` prints a `send_email` entry whose `Text:` line names the file with the message, so open that file and follow the link.

Each new account gets 3 free credits. Creating a job reserves one, and a conversion that fails or times out gives it back. `POST /v1/jobs` needs an `Idempotency-Key` header: sending the job again with the same key returns the first job and costs nothing. To get more credits locally, run this in `app/` with your sign-in address: `npx wrangler d1 execute DB --local --command "INSERT INTO credit_entries (user_id, kind, amount, created_at) SELECT id, 'test', 100, datetime() FROM users WHERE email = 'you@example.com'"`.

Nothing is deployed yet: the API does not limit how many sign-in emails can be requested (#40). Before deploying, set up a sending domain in Cloudflare Email Service (needs the Workers paid plan) and set `EMAIL_FROM` in `app/wrangler.jsonc` to an address on it, and turn on "Always Use HTTPS" for the domain: the API refuses plain HTTP, but the page itself is served without it.

## 9.1 Service model

Use asynchronous job-based inference:

1. Client submits image + config
2. Service enqueues job
3. Worker runs vectorization pipeline
4. Client polls or receives callback
5. Client downloads SVG/result artifacts

## 9.2 API contract (proposed, implementation target)

### Base

- Base URL: `/api/v1`
- Auth: `Authorization: Bearer <token>` (or internal mTLS)
- Content type: `application/json` (upload endpoint uses `multipart/form-data`)

### Endpoints

#### Health

- `GET /api/v1/health`
- Response:

```json
{ "status": "ok", "version": "1.0.0" }
```

#### Submit job

- `POST /api/v1/vectorize/jobs`
- Request (multipart):
  - `image` (required): jpg/png
  - `config` (optional JSON string)
- Example config:

```json
{
  "max_paths": 256,
  "num_iterations": 300,
  "output_format": "svg",
  "priority": "normal",
  "callback_url": "https://client.example/webhook"
}
```

- Response `202 Accepted`:

```json
{
  "job_id": "job_01J...",
  "status": "queued",
  "created_at": "2026-02-28T12:00:00Z"
}
```

#### Get job status

- `GET /api/v1/vectorize/jobs/{job_id}`
- Response:

```json
{
  "job_id": "job_01J...",
  "status": "running",
  "progress": 42,
  "created_at": "2026-02-28T12:00:00Z",
  "started_at": "2026-02-28T12:00:15Z",
  "finished_at": null,
  "error": null
}
```

#### Get job result

- `GET /api/v1/vectorize/jobs/{job_id}/result`
- Response when complete:

```json
{
  "job_id": "job_01J...",
  "status": "completed",
  "result": {
    "svg_url": "https://storage.example/results/job_01J/output.svg",
    "preview_png_url": "https://storage.example/results/job_01J/preview.png",
    "metrics": {
      "num_paths": 187,
      "duration_sec": 48.2
    }
  }
}
```

#### Cancel job

- `POST /api/v1/vectorize/jobs/{job_id}/cancel`
- Response:

```json
{ "job_id": "job_01J...", "status": "cancelling" }
```

## 9.3 Error model

Standard error payload:

```json
{
  "error": {
    "code": "INVALID_ARGUMENT",
    "message": "output_format must be one of: svg",
    "details": {}
  }
}
```

Suggested status mapping:

- `400` invalid request
- `401/403` auth/permission
- `404` job not found
- `409` invalid state transition
- `422` unsupported media/config
- `429` rate limit
- `500` internal
- `503` capacity unavailable

## 9.4 Non-functional API requirements

- Idempotency header on submit: `Idempotency-Key`
- Correlation ID header: `X-Request-Id`
- Max upload size (example): 25 MB
- Job retention (example): 7 days
- SLA target (example): P95 status API < 200 ms

## 9.5 Deployment architecture (reference)

- API gateway / ingress
- FastAPI (or equivalent) control plane
- Queue (Redis/RQ, RabbitMQ, or cloud queue)
- Worker pool with GPU scheduling
- Object storage for artifacts
- PostgreSQL for job metadata
- Observability: logs + metrics + tracing

## 9.6 Security baseline

- Token-based auth or private network only
- Signed URLs for result download
- Input validation + file type checks
- Per-tenant quotas and rate limits
- Secret management via cloud secret manager

## 9.7 Versioning policy

- URI-based versioning (`/api/v1`)
- Backward-compatible additions only within major version
- Breaking changes in `/api/v2`

## 9.8 AWS serverless HTTP deployment pattern (recommended)

For production APIs, use a **serverless control plane** and a **GPU worker plane**:

- **Control plane (serverless):**
  - API Gateway + Lambda for HTTP endpoints and orchestration
  - SQS for async job queueing
  - DynamoDB (or PostgreSQL) for job status/metadata
  - S3 for input/output artifacts
- **Worker plane (GPU):**
  - ECS on EC2 GPU instances, EKS GPU nodes, or SageMaker async endpoints
  - Pull jobs from queue, run inference, write artifacts/metadata back

Important constraint:

- AWS Lambda is excellent for API orchestration and lightweight preprocessing.
- Lambda is **not** suitable for heavy GPU inference/training workloads.

Reference request flow:

1. `POST /api/v1/vectorize/jobs` uploads input to S3 and enqueues job in SQS
2. GPU worker consumes job, runs vectorization, writes `output.svg` to S3
3. Worker updates job state in DynamoDB/PostgreSQL
4. `GET /api/v1/vectorize/jobs/{job_id}` returns progress/status
5. `GET /api/v1/vectorize/jobs/{job_id}/result` returns signed S3 URL

## 9.9 Practical E2E migration path (RunPod → AWS service)

Phase 1: model development and training

- Train/tune on RunPod (A5000) with persistent storage
- Save checkpoints and export final artifacts to S3

Phase 2: inference packaging and local validation

- Build an inference container with a deterministic `/predict` contract
- Validate locally with fixed test inputs and expected outputs

Phase 3: production API enablement

- Implement async API contract from this section
- Deploy API Gateway + Lambda + SQS + DynamoDB + S3
- Deploy GPU worker service (ECS/EKS/SageMaker)

Phase 4: hardening and operations

- Add authentication, rate limiting, and structured logging
- Add metrics/alerts, retries, DLQ, and idempotency controls
- Define SLOs, run load tests, and establish rollback procedures

---

## 10) Inference with Pretrained Weights (from upstream)

Synced from [sjtuplayer/SuperSVG](https://github.com/sjtuplayer/SuperSVG), which now ships a coarse-to-refine inference pipeline (`inference.py`) and public checkpoints. In this fork the rendering backend lives in `DiffVG/` (not `diffvg/`).

### Overview

- **Task**: raster image to SVG path synthesis
- **Pipeline**:
  1. Coarse superpixel decoding (`decode_by_id_map`)
  2. Global SLIC-based refinement (`global_slic_refine_once`)
  3. Optional gradient-based fine-tuning (`fine_tune`)
- **Main entry**: `inference.py`
- **Default output size**: `512 x 512`

### Project Structure

```text
SuperSVG/
├── inference.py          # main inference script
├── models/               # model definitions
├── util/                 # utility modules
├── weights/              # checkpoints
├── test_images/          # sample inputs
├── output/               # default output directory
└── DiffVG/               # rendering backend
```

### Environment Setup

The project is tested with Python 3.14 + PyTorch and depends on diffvg. Python 3.14 is the newest release the whole stack supports (torch, torchvision, numpy, numba, scikit-image and opencv all ship 3.14 wheels; `scikit-fmm` has no Linux wheels and is compiled from source, so a C++ compiler is required).

The vendored `DiffVG/pybind11` was updated from 2.6.dev0 to 3.1.0 (the only DiffVG change) because 2.6 does not compile on Python 3.13+ (`PyFrameObject` is opaque and `PyThreadState::frame` is gone). Only `CMakeLists.txt`, `LICENSE`, `README.rst`, `include/` and `tools/` of the upstream release are kept. `opencv-python` is pinned to `5.1.0.95` (4.5.4.60 has no 3.14 wheel), and the `visdom` build-dependency override was dropped (visdom 0.3 builds with its own requirements).

#### 1) Create environment

```bash
conda create -n supersvg python=3.14 -y
conda activate supersvg
conda install -y numpy scikit-image
conda install -y -c anaconda cmake
conda install -y -c conda-forge ffmpeg
conda install -y -c conda-forge uv
uv pip install torch torchvision   # the `pytorch` conda channel has no Python 3.14 builds
# installs the `runtime` group of pyproject.toml (everything below, incl. opencv-python==5.1.0.95 and huggingface_hub)
uv pip install --group runtime
```

#### 2) Build diffvg

```bash
cd DiffVG
git submodule update --init --recursive
python setup.py install
cd ..
```

### Checkpoints

You can use either manual download or automatic download.

#### Option A) Manual download

Download weights from:

- [Hugging Face: JTUplayer/SuperSVG](https://huggingface.co/JTUplayer/SuperSVG)

Then place the required files under `weights/`:

- Coarse model: `weights/coarse.pt`
- Refine model: `weights/refine.pt`

#### Option B) Automatic download (recommended)

If local checkpoints are missing, `inference.py` will automatically download:

- `weights/coarse.pt`
- `weights/refine.pt`

from the default Hugging Face repo `JTUplayer/SuperSVG`.

Install the dependency first:

```bash
uv pip install huggingface_hub
```

You can also override the source repo:

```bash
python inference.py --hf_repo_id JTUplayer/SuperSVG
```

### Inference

Run single image or a folder:

```bash
python inference.py \
  --input_path test_images \
  --output_dir output \
  --device cuda \
  --path_num 1000 \
  --optimize_iter 10
```

#### Important Arguments

- `--input_path`: image file or image folder
- `--output_dir`: output directory
- `--device`: `cuda` or `cpu`
- `--path_num`: target SVG path number
- `--optimize_iter`: optional fine-tune iterations after rendering
- `--ckpt_dir`: checkpoint folder (default `weights`)
- `--refine_paths_per_segment`: expected paths generated per refine segment
- `--refine_batch_size`: batch size for refine inference

#### Input Format

Supported image extensions:

- `.jpg`
- `.jpeg`
- `.png`
- `.bmp`
- `.webp`

### Output

For each input image, the script saves:

- Raster output with the original filename (for example, `cat.jpg` -> `cat.jpg`)
- SVG output with the original stem name (for example, `cat.jpg` -> `cat.svg`)

and prints:

- per-image MSE
- final active path count
- average MSE and total rendering time

### Notes

- CUDA is recommended for practical inference speed.
- If `--path_num` is too high, latency increases significantly.
- In the refine stage, a fallback strategy is used to fill missing paths when SLIC region counts are not exact.

### Citation

If you use the original SuperSVG idea, please cite the official paper/repository:

```bibtex
@inproceedings{hu2024supersvg,
  title={SuperSVG: Superpixel-based Scalable Vector Graphics Synthesis},
  author={Teng Hu and Ran Yi and Baihong Qian and Jiangning Zhang and Paul L. Rosin and Yu-Kun Lai},
  booktitle={Proceedings of the IEEE Conference on Computer Vision and Pattern Recognition},
  year={2024}
}
```

---

## 11) CI, smoke tests and repository governance

- **Workflows** (`.github/workflows/`): `CI` runs `scripts/verify`, which also type-checks and tests `app/`; `Smoke` builds `Dockerfile.mamba` and runs the smoke tests inside it; `Smoke` also runs weekly to catch upstream package drift.
- **Lint, format, types**: `scripts/verify` runs `ruff` (check + format) and `pyright` from the `dev` group; scope and how to widen it are in `CONTRIBUTING.md`. Optional hook: `uv run pre-commit install`.
- **TensorBoard** is optional: `main_coarse.py` logs scalars only if `tensorboard` is installed (`uv pip install tensorboard`), otherwise it warns and continues.
- **Smoke tests** (`tests/test_smoke.py`, CPU, offline): every runtime module imports, DiffVG renders and differentiates on CPU, the coarse encoder runs a forward pass and round-trips a checkpoint, and the `inference.py` helpers behave. Run them in the image:

```bash
docker build -f Dockerfile.mamba -t supersvg-smoke .
docker run --rm -e SUPERSVG_REQUIRE_RUNTIME=1 --entrypoint micromamba supersvg-smoke \
  run -n live bash -c "uv pip install pytest && python -m pytest -m 'smoke and not gpu and not live'"
```

  `SUPERSVG_REQUIRE_RUNTIME=1` turns a missing dependency into a failure instead of a skip (CI sets it).
- **GPU end-to-end test** (opt-in): `-m "gpu and live"` with `SUPERSVG_RUN_LIVE=1` downloads the pretrained weights and runs `inference.py` on a CUDA device. In CI it runs only from a manual `Smoke` dispatch with `run_gpu` on a self-hosted runner labelled `gpu`.
- **Why not more on CPU:** the rendering path hard-codes `.cuda()` and `set_use_gpu(True)` (for example `models/attn_painter_superpixel.py`, `util/SVR_render.py`), so the full model cannot run on a CPU runner.
- **Governance:** `master` is protected by a ruleset (pull request required, required checks, no force-push or deletion); owners are in `.github/CODEOWNERS`; vulnerabilities go through private vulnerability reporting (see `SECURITY.md`).

---

## 12) Benchmarks

Comparisons against other image-to-SVG systems live in [`benchmarks/`](benchmarks/README.md): scripts, one dated folder per run with a
report, per-image CSV and run metadata. The latest, against Baidu's Unlimited SVG, is
[2026-12-19](benchmarks/unlimited-vs-supersvg/results/2026-12-19/REPORT.md) (SuperSVG: 25.1 vs 18.4 dB PSNR, about 3 s vs 3 min per image,
LPIPS tied; Unlimited SVG's files are about 27x smaller). GPU runs follow `docs/runbooks/runpod-agent-runs.md`.

## Appendices

### A) Most-used commands

```bash
./setup_dataset_env.sh
./docker-run.sh download test
./docker-run.sh build
./docker-run.sh test ./input 16
./docker-run.sh train ./input 100 32 0.001
```

### B) Key repository scripts

- `docker-run.sh`: local Docker operations (build, train, download datasets)
- `download_datasets.sh`: dataset preparation automation
- `setup_dataset_env.sh`: host Python environment for datasets
- `launch-aws-ec2.sh`: launch EC2 instance from local machine (macOS/Linux)
- `setup-lambda-labs.sh`: setup script for RunPod/Vast.ai/Lambda Labs (runs on cloud VM)
- `setup-aws-ec2.sh`: setup script for AWS EC2 (runs on EC2 instance)
- `choose-platform.sh`: interactive cloud platform selector

### C) Cloud-first recommendation

For Apple Silicon users: use local environment for preparation, and run full training/inference workloads on cloud AMD64 GPU infrastructure.
