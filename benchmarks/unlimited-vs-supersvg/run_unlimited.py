# Model-card HF inference, looped over images with the model loaded once. Writes svg/<name>.svg + times.json.
import json
import re
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree
import torch
from huggingface_hub import snapshot_download
from safetensors import safe_open
from safetensors.torch import load_file
from transformers import AutoModel, AutoTokenizer

src = Path("/workspace/bench/sq2048")
out = Path("/workspace/bench/out_unlimited")
out.mkdir(parents=True, exist_ok=True)
model_path = snapshot_download("baidu/Unlimited-SVG")
tok = AutoTokenizer.from_pretrained(model_path, trust_remote_code=True)
opts = {"low_cpu_mem_usage": True}
w = list(Path(model_path).glob("model*.safetensors"))
if len(w) == 1:
    with safe_open(w[0], framework="pt", device="cpu") as s:
        if s.metadata() is None:
            opts = {"low_cpu_mem_usage": False, "state_dict": load_file(w[0])}
model = (
    AutoModel.from_pretrained(
        model_path,
        trust_remote_code=True,
        use_safetensors=True,
        torch_dtype=torch.bfloat16,
        attn_implementation="eager",
        **opts,
    )
    .eval()
    .cuda()
)
orig = model.generate


def gen(*a, **k):
    k.pop("temperature", None)
    k.update(max_new_tokens=30000, no_repeat_ngram_size=0, do_sample=False, repetition_penalty=1)
    return orig(*a, **k)


model.generate = gen
times = {}
for f in sorted(src.glob("*.png")):
    t0 = time.time()
    status = "ok"
    try:
        with TemporaryDirectory() as d, torch.inference_mode():
            raw = model.infer(
                tok,
                prompt="<image> SVG:",
                image_file=str(f),
                output_path=d,
                base_size=2048,
                image_size=2048,
                crop_mode=False,
                eval_mode=True,
            )
        (out / f"{f.stem}.raw.txt").write_text(raw, encoding="utf-8")
        m = re.search(r"<svg\b.*?</svg>", raw, re.DOTALL)
        if m is None:
            status = "incomplete_svg"
        else:
            ElementTree.fromstring(m.group())
            (out / f"{f.stem}.svg").write_text(m.group(), encoding="utf-8")
    except Exception as e:
        status = f"error:{type(e).__name__}:{str(e)[:120]}"
    times[f.stem] = {"seconds": round(time.time() - t0, 1), "status": status}
    print(f.stem, times[f.stem], flush=True)
    json.dump(times, open(out / "times.json", "w"))
    torch.cuda.empty_cache()
print("RUN_UNLIMITED_DONE")
