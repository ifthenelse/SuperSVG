"""RunPod Serverless worker: {"input": {"image": base64}} -> {"svg": ...}."""

import base64
import io
import json
import re
import subprocess
import time
import urllib.request
from xml.etree import ElementTree

MODEL = "baidu/Unlimited-SVG"
REVISION = "63a509cb38ff64917dbc76662bf2fdf4856e47b2"
URL = "http://127.0.0.1:10000"


def extract_svg(text):
    match = re.search(r"<svg\b.*?</svg>", text, re.DOTALL)
    if match is None:
        raise ValueError("incomplete SVG")
    ElementTree.fromstring(match.group())
    return match.group()


def start_vllm():
    server = subprocess.Popen(
        [
            "vllm",
            "serve",
            MODEL,
            "--revision",
            REVISION,
            "--served-model-name",
            "Unlimited-SVG",
            "--trust-remote-code",
            "--no-enable-prefix-caching",
            "--mm-processor-cache-gb",
            "0",
            "--limit-mm-per-prompt",
            '{"image":1}',
            "--max-model-len",
            "32768",
            "--max-num-seqs",
            "1",
            "--gpu-memory-utilization",
            "0.8",
            "--compilation-config",
            '{"cudagraph_mode":"FULL_DECODE_ONLY","cudagraph_capture_sizes":[1,2,4,8]}',
            "--host",
            "127.0.0.1",
            "--port",
            "10000",
        ]
    )
    deadline = time.time() + 900
    while time.time() < deadline:
        if server.poll() is not None:
            raise RuntimeError(f"vllm exited with {server.returncode}")
        try:
            urllib.request.urlopen(f"{URL}/health", timeout=5)
            return
        except OSError:
            time.sleep(2)
    raise RuntimeError("vllm not ready after 900 s")


def pad_png(data):
    from PIL import Image, ImageOps

    with Image.open(io.BytesIO(data)) as image:
        image = ImageOps.exif_transpose(image).convert("RGBA")
        flat = Image.new("RGB", image.size, (255, 255, 255))
        flat.paste(image, mask=image.getchannel("A"))
    buffer = io.BytesIO()
    ImageOps.pad(flat, (2048, 2048), method=Image.Resampling.BICUBIC, color=(127, 127, 127)).save(buffer, "PNG")
    return buffer.getvalue()


def handler(job):
    png = pad_png(base64.b64decode(job["input"]["image"]))
    body = {
        "model": "Unlimited-SVG",
        "temperature": 0,
        "top_p": 1,
        "top_k": 0,
        "repetition_penalty": 1,
        "max_tokens": 30000,
        "messages": [
            {
                "role": "user",
                "content": [
                    {
                        "type": "image_url",
                        "image_url": {"url": "data:image/png;base64," + base64.b64encode(png).decode()},
                    },
                    {"type": "text", "text": "<image> SVG:"},
                ],
            }
        ],
    }
    request = urllib.request.Request(
        f"{URL}/v1/chat/completions", json.dumps(body).encode(), {"Content-Type": "application/json"}
    )
    started = time.time()
    with urllib.request.urlopen(request, timeout=900) as response:
        text = json.load(response)["choices"][0]["message"]["content"]
    seconds = round(time.time() - started, 2)
    try:
        return {"svg": extract_svg(text), "seconds": seconds, "boot_seconds": BOOT_SECONDS}
    except (ValueError, ElementTree.ParseError) as error:
        return {"error": f"invalid SVG: {error}"}


if __name__ == "__main__":
    import runpod

    started = time.time()
    start_vllm()
    BOOT_SECONDS = round(time.time() - started, 1)
    runpod.serverless.start({"handler": handler})
