"""Reproducible build: the built page matches a build from the current sources byte for byte.

The header date is taken from the page itself. Only the Python standard library is needed (no NumPy or SciPy).
"""
import datetime
from pathlib import Path
import re
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
from paths import APP, PAGE, TMP  # noqa: E402
sys.path.insert(0, str(APP))
import chromatolab  # noqa: E402


class BuildTests(unittest.TestCase):
    def test_page_is_build_of_sources(self):
        page = PAGE.read_bytes()
        stamp = re.search(rb"v([0-9A-Za-z.\-]+) \xc2\xb7 \xd1\x81\xd0\xb1\xd0\xbe\xd1\x80\xd0\xba\xd0\xb0 (\d\d)\.(\d\d)\.(\d{4}) \xc2\xb7 ([0-9a-f]{6})", page)
        self.assertIsNotNone(stamp, "the header has no version and build fingerprint")
        self.assertEqual(stamp.group(1).decode(), chromatolab.VERSION)
        date = datetime.date(int(stamp.group(4)), int(stamp.group(3)), int(stamp.group(2))).isoformat()
        with tempfile.TemporaryDirectory(dir=TMP) as folder:
            output = Path(folder) / "ChromatoLab.html"
            chromatolab.build([], output, date)
            self.assertEqual(output.read_bytes(), page, "the page was not built from the current sources: rebuild it")

    def test_page_has_no_embedded_records(self):
        block = re.search(rb'<script type="application/json" id="data">(.*?)</script>', PAGE.read_bytes(), re.S)
        self.assertEqual(block.group(1), b"[]")


if __name__ == "__main__":
    unittest.main()
