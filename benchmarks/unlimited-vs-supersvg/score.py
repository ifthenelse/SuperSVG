# Scores both outputs against the 512 reference: PSNR, LPIPS(alex), SVG bytes, path count, seconds/image.
# Unlimited SVG's pad region is transparent and the model was fed a gray canvas, so its SVG is rendered on gray (#7f7f7f).
# `score.py white` renders on white instead (sensitivity check); outputs get a _whitebg suffix.
import csv
import json
import re
import sys
from pathlib import Path
import numpy as np
import torch
import lpips
import cairosvg
from PIL import Image

BG, TAG = ("white", "_whitebg") if sys.argv[1:] == ["white"] else ("#7f7f7f", "")
b = Path("/workspace/bench")
ref = b / "ref512"
ou = b / "out_unlimited"
os_ = b / "out_supersvg"
net = lpips.LPIPS(net="alex").cuda().eval()


def t(im):
    return torch.from_numpy(np.asarray(im.convert("RGB"), dtype=np.float32) / 127.5 - 1).permute(2, 0, 1)[None].cuda()


def psnr(a, c):
    m = ((np.asarray(a, np.float32) - np.asarray(c, np.float32)) ** 2).mean()
    return 99.0 if m == 0 else float(10 * np.log10(255**2 / m))


times_u = json.load(open(ou / "times.json"))
names = sorted(p.stem for p in ref.glob("*.png"))
n_ok = len(names)
per_s = float((os_ / "time.txt").read_text()) / max(n_ok, 1) if (os_ / "time.txt").exists() else None
rows = []
for n in names:
    r = Image.open(ref / f"{n}.png").convert("RGB")
    row = {"image": n}
    sp = os_ / f"{n}.png"
    ss = os_ / f"{n}.svg"
    if sp.exists():
        o = Image.open(sp).convert("RGB").resize((512, 512))
        with torch.no_grad():
            row.update(sup_psnr=psnr(r, o), sup_lpips=float(net(t(r), t(o))))
        row.update(
            sup_svg_kb=round(ss.stat().st_size / 1024, 1),
            sup_paths=len(re.findall(r"<path", ss.read_text())),
            sup_sec=per_s,
        )
    us = ou / f"{n}.svg"
    if us.exists():
        try:
            cairosvg.svg2png(
                url=str(us), write_to="/tmp/u.png", output_width=512, output_height=512, background_color=BG
            )
            o = Image.open("/tmp/u.png").convert("RGB")
            with torch.no_grad():
                row.update(unl_psnr=psnr(r, o), unl_lpips=float(net(t(r), t(o))))
            row.update(
                unl_svg_kb=round(us.stat().st_size / 1024, 1), unl_paths=len(re.findall(r"<path", us.read_text()))
            )
        except Exception as e:
            row["unl_render_error"] = str(e)[:100]
    row["unl_sec"] = times_u.get(n, {}).get("seconds")
    row["unl_status"] = times_u.get(n, {}).get("status")
    rows.append(row)
keys = sorted({k for r in rows for k in r}, key=lambda k: (k != "image", k))
with open(b / f"results{TAG}.csv", "w", newline="") as f:
    w = csv.DictWriter(f, keys)
    w.writeheader()
    w.writerows(rows)


def mean(k):
    v = [r[k] for r in rows if isinstance(r.get(k), (int, float))]
    return (round(float(np.mean(v)), 3), len(v)) if v else None


summ = {k: mean(k) for k in keys if k not in ("image", "unl_status", "unl_render_error")}
json.dump(summ, open(b / f"summary{TAG}.json", "w"), indent=1)
print(json.dumps(summ, indent=1))
print("SCORE_DONE")
