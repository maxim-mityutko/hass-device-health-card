"""Preserve every original browser regression as a named pytest case."""
import os
import subprocess
import sys
from pathlib import Path
import pytest

ROOT = Path(__file__).resolve().parents[1]
LEGACY = ROOT / 'legacy'

@pytest.mark.parametrize('script', sorted(p.name for p in LEGACY.glob('*.py')))
def test_original_suite(script, request):
    if request.config.getoption('--engine') != 'chromium':
        pytest.skip('Original suites are Chromium-specific; new tests support other engines')
    result = subprocess.run([sys.executable, str(LEGACY / script)], cwd=ROOT.parent, env={**os.environ, "PYTHONPATH": str(ROOT) + os.pathsep + os.environ.get("PYTHONPATH", "")}, capture_output=True, text=True, timeout=120)
    assert result.returncode == 0, result.stdout + '\n' + result.stderr
