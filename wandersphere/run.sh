#!/bin/bash
# WanderPeak – Run Script (Linux / macOS)
# ─────────────────────────────────────────

set -e
echo ""
echo "  🏔️  WanderPeak – Starting up…"
echo ""

# Check Python
if ! command -v python3 &>/dev/null; then
  echo "❌  Python 3 not found. Please install Python 3.8+"
  exit 1
fi

# Create virtualenv if missing
if [ ! -d ".venv" ]; then
  echo "📦  Creating virtual environment…"
  python3 -m venv .venv
fi

# Activate
source .venv/bin/activate

# Install deps
echo "📦  Installing dependencies…"
pip install -q -r requirements.txt

# Create uploads dir
mkdir -p static/uploads

# Run Flask
echo ""
echo "  ✅  WanderPeak is running at:  http://localhost:5000"
echo "  Press Ctrl+C to stop."
echo ""
python3 app.py
