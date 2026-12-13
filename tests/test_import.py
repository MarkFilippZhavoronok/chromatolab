"""SIM CDF import in Python and building the page with data."""
import json
from pathlib import Path
import re
import sys
import tempfile
import unittest

import numpy as np
from scipy.io import netcdf_file

sys.path.insert(0, str(Path(__file__).resolve().parent))
from paths import APP, EXAMPLE, TMP  # noqa: E402
sys.path.insert(0, str(APP))
from chromatolab import build, read_run  # noqa: E402


class ImportTests(unittest.TestCase):
    def test_example_roundtrip(self):
        # Synthetic example (example_series.py): data embedded in the page match SciPy scan by scan and channel by channel.
        path = EXAMPLE
        with tempfile.TemporaryDirectory(dir=TMP) as folder:
            output = Path(folder) / "reading.html"
            build([path], output)
            page = output.read_text(encoding="utf-8")
            block = re.search(r'<script type="application/json" id="data">(.*?)</script>', page)
            run, = json.loads(block.group(1))
            with netcdf_file(path, mmap=False) as raw:
                times = raw.variables["scan_acquisition_time"].data
                masses = raw.variables["mass_values"].data.reshape(len(times), -1)
                values = raw.variables["intensity_values"].data.reshape(len(times), -1)
            np.testing.assert_allclose(run["seconds"], times)
            self.assertEqual(sorted(run["channels"]), [str(float(m)) for m in masses[0]])
            for k, mass in enumerate(masses[0]):
                np.testing.assert_array_equal(run["channels"][str(float(mass))], values[:, k])

    def test_scan_layout_and_scaling(self):
        with tempfile.TemporaryDirectory(dir=TMP) as folder:
            path = Path(folder) / "sample.CDF"
            with netcdf_file(path, "w") as data:
                data.createDimension("scan_number", 2)
                data.createDimension("point_number", 4)
                data.test_scan_function = "Selected Ion Detection"
                data.units = "Seconds"
                for name, dim, values in (
                    ("scan_acquisition_time", "scan_number", [1, 3]),
                    ("scan_index", "scan_number", [0, 2]),
                    ("point_count", "scan_number", [2, 2]),
                    ("mass_values", "point_number", [10, 20, 20, 10]),
                    ("intensity_values", "point_number", [1, 2, 3, 4]),
                ):
                    data.createVariable(name, "i", (dim,))[:] = values
                data.variables["mass_values"].units = "M/Z"
                intensity = data.variables["intensity_values"]
                intensity.scale_factor = 2.
                intensity.add_offset = 1.
            self.assertEqual(read_run(path)["channels"], {"10.0": [3, 9], "20.0": [5, 7]})
            with netcdf_file(path, "a") as data:
                data.variables["mass_values"][:] = [10, 20, 20, 20]
            with self.assertRaisesRegex(ValueError, "повторяется"):
                read_run(path)
            output = path.with_suffix(".html")
            output.write_text("Предыдущий просмотр", encoding="utf-8")
            with self.assertRaises(ValueError):
                build([path], output)
            self.assertEqual(output.read_text(encoding="utf-8"), "Предыдущий просмотр")
