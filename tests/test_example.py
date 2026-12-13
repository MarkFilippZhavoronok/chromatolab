"""Synthetic example: the generator reproduces the example file (example_series_S-1_S-2.CDF) and the truth file."""
import json
from pathlib import Path
import sys
import tempfile
import unittest

import numpy as np
from scipy.io import netcdf_file

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import example_series as E  # noqa: E402


def arrays(path):
    with netcdf_file(path, "r", mmap=False) as f:
        return {name: np.array(f.variables[name].data) for name in
                ("scan_acquisition_time", "scan_index", "point_count", "mass_values", "intensity_values")}, \
               {k: v for k, v in f._attributes.items()}


class ExampleTests(unittest.TestCase):
    def test_generator_reproduces_example_and_truth(self):
        with tempfile.TemporaryDirectory() as folder:
            cdf, truth = Path(folder) / E.NAME, Path(folder) / "truth.json"
            times, signals, data = E.generate()
            E.write_cdf(cdf, times, signals)
            truth.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
            new, new_attrs = arrays(cdf)
            old, old_attrs = arrays(E.CDF_PATH)
            for name in new:
                np.testing.assert_array_equal(new[name], old[name], err_msg=name)
            self.assertEqual(new_attrs, old_attrs)
            self.assertEqual(json.loads(truth.read_text(encoding="utf-8")),
                             json.loads(E.TRUTH_PATH.read_text(encoding="utf-8")))

    def test_truth_is_consistent(self):
        data = json.loads(E.TRUTH_PATH.read_text(encoding="utf-8"))
        self.assertEqual(data["file"], E.CDF_PATH.name)
        self.assertEqual(data["omit"], [15])
        for key, channel in data["channels"].items():
            with self.subTest(channel=key):
                # EMG areas are set exactly; trapezoids over the clean signal give the same sum (without noise and rounding),
                # except the tail of the last large 186 peak, which runs past the end of the recording (1.5·10⁻⁵ of the sum).
                total = sum(p["area"] for p in channel["peaks"])
                self.assertAlmostEqual(channel["clean_trapezoid"] / total, 1, places=4)
        product = [p for p in data["channels"]["158.0"]["peaks"] if p["name"] == "продукт"]
        self.assertEqual([p["position"] for p in product if p["area"] == 0], [1, 16])

    def test_no_private_metadata(self):
        _, attrs = arrays(E.CDF_PATH)
        text = " ".join(v.decode() if isinstance(v, bytes) else str(v) for v in attrs.values())
        self.assertNotIn(":\\\\", text)
        self.assertIn("synthetic", text)


if __name__ == "__main__":
    unittest.main()
