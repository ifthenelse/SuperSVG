"""Smoke tests: does the runtime and the model code still work after an update?

CPU-only and offline by default, so they run on a plain CI runner. The full
pipeline (CUDA, pretrained weights) is covered by the opt-in tests at the bottom.
"""

import os
from pathlib import Path
import sys

import pytest

pytestmark = pytest.mark.smoke

# Third-party modules the code base imports (see inference.py, models/, util/).
RUNTIME_MODULES = [
    "torch",
    "torchvision",
    "timm",
    "lpips",
    "numpy",
    "cv2",
    "PIL",
    "skimage",
    "skfmm",
    "tqdm",
    "huggingface_hub",
    "svgpathtools",
    "pydiffvg",
]


@pytest.mark.parametrize("module", RUNTIME_MODULES)
def test_runtime_module_imports(module, require):
    require(module)


def test_pydiffvg_renders_and_differentiates_on_cpu(require):
    torch = require("torch")
    pydiffvg = require("pydiffvg")

    previous = pydiffvg.get_use_gpu()
    pydiffvg.set_use_gpu(False)
    try:
        size = 64
        center = torch.tensor([32.0, 32.0], requires_grad=True)
        circle = pydiffvg.Circle(radius=torch.tensor(20.0), center=center)
        group = pydiffvg.ShapeGroup(shape_ids=torch.tensor([0]), fill_color=torch.tensor([1.0, 0.0, 0.0, 1.0]))
        scene_args = pydiffvg.RenderFunction.serialize_scene(size, size, [circle], [group])
        img = pydiffvg.RenderFunction.apply(size, size, 2, 2, 0, None, *scene_args)

        assert img.shape == (size, size, 4)
        assert torch.isfinite(img).all()
        assert img[32, 32, 0] > 0.9 and img[32, 32, 1] < 0.1, "circle centre should be red"
        assert img[0, 0, 3] < 0.1, "corner should stay transparent"

        img.sum().backward()
        assert center.grad is not None and torch.isfinite(center.grad).all()
    finally:
        pydiffvg.set_use_gpu(previous)


def test_coarse_encoder_forward_on_cpu(require):
    torch = require("torch")
    encoder = require("models.encoder")

    torch.manual_seed(0)
    stroke_num, stroke_dim = 8, 27
    model = encoder.Coarse_model(stroke_num=stroke_num, stroke_dim=stroke_dim, self_attn_depth=1).eval()
    with torch.no_grad():
        strokes = model(torch.rand(2, 3, 224, 224))

    assert strokes.shape == (2, stroke_num, stroke_dim)
    assert torch.isfinite(strokes).all()
    assert strokes.min() >= 0 and strokes.max() <= 1, "strokes are sigmoid outputs"


def test_coarse_encoder_state_dict_round_trip(require, tmp_path):
    torch = require("torch")
    encoder = require("models.encoder")

    model = encoder.Coarse_model(stroke_num=8, stroke_dim=27, self_attn_depth=1)
    path = tmp_path / "coarse.pt"
    torch.save(model.state_dict(), path)
    clone = encoder.Coarse_model(stroke_num=8, stroke_dim=27, self_attn_depth=1)
    clone.load_state_dict(
        torch.load(path, map_location="cpu", weights_only=True)
    )  # the repo's loaders use weights_only=True

    for (name, a), (_, b) in zip(model.state_dict().items(), clone.state_dict().items(), strict=True):
        assert torch.equal(a, b), name


def test_refine_checkpoint_format_loads_with_weights_only(require, tmp_path):
    torch = require("torch")
    inference = require("inference")

    path = tmp_path / "refine.pt"
    torch.save({"model_state_dict": {"refine.w": torch.ones(2)}}, path)
    raw = torch.load(path, map_location="cpu", weights_only=True)
    assert set(inference._convert_refine_ckpt_keys(inference._extract_state_dict(raw))) == {"coarse.w"}


def test_training_entry_point_works_without_tensorboard(require, monkeypatch):
    require("torch")
    monkeypatch.setitem(sys.modules, "torch.utils.tensorboard", None)  # makes the import raise ImportError
    monkeypatch.delitem(sys.modules, "main_coarse", raising=False)
    main_coarse = require("main_coarse")

    writer = main_coarse.SummaryWriter(log_dir="x")
    writer.add_scalar("loss", 1.0, 0)
    writer.flush()
    assert writer.log_dir == "x"


def test_model_code_selects_device_without_cuda(require):
    torch = require("torch")
    pydiffvg = require("pydiffvg")
    require("models.supersvg_coarse")  # sets the pydiffvg device at import time

    assert pydiffvg.get_use_gpu() == torch.cuda.is_available()


def test_inference_helpers(require, tmp_path):
    torch = require("torch")
    inference = require("inference")

    assert inference.get_segment_num_from_path_num(1000) == 15
    assert inference.get_segment_num_from_path_num(1) == 1
    with pytest.raises(ValueError):
        inference.get_segment_num_from_path_num(0)

    strokes27 = torch.rand(1, 5, 27)
    strokes28 = inference.ensure_stroke_dim_28(strokes27)
    assert strokes28.shape == (1, 5, 28) and torch.all(strokes28[..., -1] == 1)
    with pytest.raises(ValueError):
        inference.ensure_stroke_dim_28(torch.rand(1, 5, 12))
    assert inference.count_active_paths(strokes28) == 5

    (tmp_path / "a.png").write_bytes(b"")
    (tmp_path / "notes.txt").write_text("not an image")
    assert [p.name for p in inference.collect_input_files(tmp_path)] == ["a.png"]
    with pytest.raises(FileNotFoundError):
        inference.collect_input_files(tmp_path / "missing")


# --- Opt-in: need a CUDA device and the pretrained weights --------------------


@pytest.mark.gpu
@pytest.mark.live
@pytest.mark.skipif(
    os.environ.get("SUPERSVG_RUN_LIVE") != "1", reason="set SUPERSVG_RUN_LIVE=1 to download weights and run"
)
def test_inference_end_to_end_on_gpu(require, tmp_path):
    torch = require("torch")
    inference = require("inference")
    if not torch.cuda.is_available():
        pytest.skip("CUDA is not available")
    from PIL import Image, ImageDraw  # pyright: ignore[reportMissingImports]  # runtime-only dependency

    image = Image.new("RGB", (256, 256), "white")
    draw = ImageDraw.Draw(image)
    draw.ellipse((48, 48, 208, 208), fill=(200, 40, 40))
    image.save(tmp_path / "in.png")

    args = inference.get_args_parser().parse_args(
        [
            "--input_path",
            str(tmp_path / "in.png"),
            "--output_dir",
            str(tmp_path / "out"),
            "--path_num",
            "128",
            "--device",
            "cuda",
        ]
    )
    inference.main(args)

    outputs = list((tmp_path / "out").rglob("*"))
    assert outputs, "inference wrote no output"
    svgs = [p for p in outputs if p.suffix == ".svg"]
    if svgs:  # the pipeline may only write rasters depending on version
        assert "<path" in svgs[0].read_text()


# --- docker-run.sh must only pass flags that main_coarse.py accepts ------------


def test_docker_run_flags_match_training_parser(require):
    import re

    main_coarse = require("main_coarse")
    accepted = set(main_coarse.get_args_parser().parse_known_args(["--data_path", "x"])[0].__dict__)
    script = (Path(__file__).resolve().parents[1] / "docker-run.sh").read_text()
    # Flags on the continuation lines that follow each `python main_coarse.py \` call.
    passed = set()
    for block in re.findall(r"main_coarse\.py[ \\]*\n((?:[ \t]*--[^\n]*\n)+)", script):
        passed |= {m.replace("-", "_") for m in re.findall(r"--([a-z_]+)", block)}
    assert passed, "no main_coarse.py invocation found in docker-run.sh"
    assert passed <= accepted, f"docker-run.sh passes flags main_coarse.py rejects: {sorted(passed - accepted)}"
