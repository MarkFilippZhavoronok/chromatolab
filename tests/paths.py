"""Where the tests find the code, the built page and the synthetic example (repository layout)."""
import os
from pathlib import Path
import shutil

TESTS = Path(__file__).resolve().parent
ROOT = TESTS.parent
APP = ROOT / "app"
PAGE = ROOT / "ChromatoLab.html"
EXAMPLE = ROOT / "example" / "example_series_S-1_S-2.CDF"
TMP = None                                           # system temporary folder
NODE = os.environ.get("NODE") or shutil.which("node")
