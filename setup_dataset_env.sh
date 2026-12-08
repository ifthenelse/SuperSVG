#!/bin/bash

# Setup Python virtual environment for dataset downloads
# This script creates a venv and installs dependencies needed for dataset processing

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV_DIR="${SCRIPT_DIR}/.venv-datasets"

echo "=== Setting up Python environment for dataset downloads ==="
echo ""

# uv creates the venv and installs the dependencies (it fetches a Python if none is installed)
if ! command -v uv &> /dev/null; then
    echo "❌ Error: uv is not installed"
    echo "Install it: https://docs.astral.sh/uv/getting-started/installation/"
    echo "  brew install uv   # or: curl -LsSf https://astral.sh/uv/install.sh | sh"
    exit 1
fi

echo "✓ Found: $(uv --version)"
echo ""

# Create virtual environment if it doesn't exist
if [ -d "${VENV_DIR}" ]; then
    echo "✓ Virtual environment already exists at: ${VENV_DIR}"
else
    echo "Creating virtual environment at: ${VENV_DIR}"
    uv venv "${VENV_DIR}"
    echo "✓ Virtual environment created"
fi
echo ""

# Activate virtual environment
echo "Activating virtual environment..."
source "${VENV_DIR}/bin/activate"
echo "✓ Virtual environment activated"
echo ""

# Install requirements
echo "Installing dependencies from requirements-datasets.txt..."
uv pip install --python "${VENV_DIR}/bin/python" -r "${SCRIPT_DIR}/requirements-datasets.txt"
echo "✓ Dependencies installed"
echo ""

echo "=== Setup complete! ==="
echo ""
echo "The virtual environment is located at: ${VENV_DIR}"
echo "It will be automatically activated when running download_datasets.sh"
echo ""
echo "To manually activate it, run:"
echo "  source ${VENV_DIR}/bin/activate"
echo ""
