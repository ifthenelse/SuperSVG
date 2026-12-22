"""Drive the endpoint: python run_test.py ENDPOINT_ID IMAGE_DIR OUT_DIR {cold|sequence|burst}.

Reads RUNPOD_API_KEY from the environment. Appends one CSV row per job to OUT_DIR/jobs.csv.
"""

import base64
import csv
import json
import os
import sys
import time
import urllib.request
from pathlib import Path


def call(path, payload=None):
    request = urllib.request.Request(
        f"https://api.runpod.ai/v2/{endpoint}/{path}",
        None if payload is None else json.dumps(payload).encode(),
        {"Authorization": f"Bearer {os.environ['RUNPOD_API_KEY']}", "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)


def submit(image):
    job = call(
        "run",
        {
            "input": {"image": base64.b64encode(image.read_bytes()).decode()},
            "policy": {"executionTimeout": 900_000, "ttl": 3_600_000},
        },
    )
    return job["id"], time.time()


def wait(image, job_id, sent):
    while True:
        status = call(f"status/{job_id}")
        if status["status"] in ("COMPLETED", "FAILED", "CANCELLED", "TIMED_OUT"):
            break
        if time.time() - sent > 1800:
            call(f"cancel/{job_id}", {})
            raise SystemExit(f"{image.name}: no result after 30 min, cancelled. Check the endpoint logs.")
        time.sleep(2)
    output = status.get("output") or {}
    if "svg" in output:
        (out / f"{mode}-{image.stem}.svg").write_text(output["svg"])
    row = [
        mode,
        image.stem,
        status["status"],
        "svg" in output,
        round(time.time() - sent, 1),
        status.get("delayTime"),
        status.get("executionTime"),
        output.get("seconds"),
        output.get("boot_seconds"),
        status.get("workerId"),
        output.get("error") or status.get("error"),
    ]
    with (out / "jobs.csv").open("a", newline="") as handle:
        csv.writer(handle).writerow(row)
    print(row, flush=True)


if __name__ == "__main__":
    endpoint, images, out, mode = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4]
    out.mkdir(parents=True, exist_ok=True)
    files = sorted(p for p in images.iterdir() if p.suffix.lower() in (".jpg", ".jpeg", ".png"))
    if mode == "cold":  # one job against an idle endpoint
        wait(files[0], *submit(files[0]))
    elif mode == "sequence":
        for image in files:
            wait(image, *submit(image))
    elif mode == "burst":  # 10 jobs at once; polled in order, so wall time is an upper bound
        for image, job in [(image, submit(image)) for image in files[:10]]:
            wait(image, *job)
    else:
        raise SystemExit(f"unknown mode {mode}")
