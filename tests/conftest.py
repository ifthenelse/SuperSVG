"""Shared fixtures for the smoke tests.

SUPERSVG_REQUIRE_RUNTIME=1 (set by CI inside the runtime image) turns a missing
dependency into a failure instead of a skip, so an update that breaks an import
cannot pass silently. Without it (plain host checkout) such tests are skipped.
"""

import importlib
import importlib.metadata
import os
import platform
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))  # models/, util/ and inference.py are top-level modules

STRICT = os.environ.get("SUPERSVG_REQUIRE_RUNTIME") == "1"

# Modules whose versions are printed in the test header, so a CI log shows exactly what
# a dependency update changed. Names are distribution names (what pip installs), not import names.
REPORTED = ["torch", "torchvision", "timm", "lpips", "numpy", "scikit-image", "opencv-python", "pillow"]


def pytest_report_header(config):
    versions = []
    for name in REPORTED:
        try:
            versions.append(f"{name}=={importlib.metadata.version(name)}")
        except importlib.metadata.PackageNotFoundError:
            versions.append(f"{name}: not installed")
    return [f"python {platform.python_version()}", "runtime: " + ", ".join(versions), f"strict runtime: {STRICT}"]


@pytest.fixture
def require():
    """Import a module; fail (strict) or skip (non-strict) when it is not installed."""

    def _require(name):
        try:
            return importlib.import_module(name)
        except ImportError as exc:  # only a missing/unloadable module; real errors still fail
            message = f"{name} is not importable: {exc}"
            if STRICT:
                pytest.fail(message, pytrace=False)
            pytest.skip(message)

    return _require
