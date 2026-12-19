# Downloads the bench images; writes 2048 padded (Unlimited input) and 512 padded (SuperSVG input + reference).
import sys
import urllib.request
from pathlib import Path
from PIL import Image, ImageOps

names = sys.argv[1:]
root = Path("/workspace/bench")
raw = root / "raw"
sq = root / "sq2048"
ref = root / "ref512"
for d in (raw, sq, ref):
    d.mkdir(parents=True, exist_ok=True)
for n in names:
    p = raw / f"{n}.jpg"
    if not p.exists():
        urllib.request.urlretrieve(
            f"https://huggingface.co/datasets/ernie-research/Unlimited-SVG-Bench/resolve/main/images/{n}.jpg", p
        )
    im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
    big = ImageOps.pad(im, (2048, 2048), method=Image.Resampling.BICUBIC, color=(127, 127, 127))
    big.save(sq / f"{n}.png")
    big.resize((512, 512), Image.Resampling.LANCZOS).save(ref / f"{n}.png")
print("prepared", len(names))
