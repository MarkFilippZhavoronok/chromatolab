"""Cross-check the offline JavaScript importer against the SciPy import path."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from scipy.io import netcdf_file

sys.path.insert(0, str(Path(__file__).resolve().parent))
from paths import APP, EXAMPLE, NODE, TMP  # noqa: E402
sys.path.insert(0, str(APP))
from chromatolab import read_run  # noqa: E402
PROGRAM = """
const fs=require('node:fs'),path=require('node:path');
const reader=require(process.argv[1]);
(async()=>{
const file=process.argv[2],data=fs.readFileSync(file);
const result=await reader.read(new File([data],path.basename(file)));
result.seconds=Array.from(result.seconds);
console.log(JSON.stringify(result));
})().catch(err=>{process.stderr.write(err.message);process.exitCode=1});
"""


def run_node(file):
    return subprocess.run([NODE, '-e', PROGRAM, str(APP/'cdf.js'), str(file)],
                          capture_output=True, text=True)


def fixture(path, version, record):
    with netcdf_file(path, 'w', version=version) as f:
        f.createDimension('point_number', None if record else 6)
        f.createDimension('scan_number', 3)
        f.test_scan_function = 'Selected Ion Detection'
        f.units = 'Seconds'
        def vector(name, kind, dim, values):
            v = f.createVariable(name, kind, (dim,))
            v[:] = values
            return v
        vector('scan_acquisition_time', 'd', 'scan_number', [0.,1.5,4.])
        vector('scan_index', 'i', 'scan_number', [0,2,4])
        vector('point_count', 'i', 'scan_number', [2,2,2])
        vector('mass_values', 'f', 'point_number', [50.5,70,70,50.5,50.5,70]).units = 'M/Z'
        y = vector('intensity_values', 'h', 'point_number', [1,5,4,2,3,7])
        y.scale_factor = 1.5
        y.add_offset = -1.


@unittest.skipUnless(NODE and Path(NODE).is_file(), 'Node.js is required for the JS comparison')
class BrowserImportTests(unittest.TestCase):
    def assert_matches(self, path):
        result = run_node(path)
        self.assertEqual(result.returncode, 0, result.stderr)
        parsed = json.loads(result.stdout)
        self.assertEqual(parsed, read_run(path))
        self.assertEqual(parsed['source'], hashlib.sha256(path.read_bytes()).hexdigest())

    def test_synthetic_example_against_scipy(self):
        # Synthetic example (example_series.py): written by SciPy, read by the app — the same numbers.
        path = EXAMPLE
        self.assertTrue(path.is_file(), path)
        self.assert_matches(path)

    def test_new_sim_files_classic_and_offset(self):
        with tempfile.TemporaryDirectory(dir=TMP) as folder:
            for version in [1, 2]:
                for record in [False, True]:
                    with self.subTest(version=version, record=record):
                        path = Path(folder)/'новая серия.cdf'
                        fixture(path, version, record)
                        self.assert_matches(path)

    def test_rejected_input(self):
        with tempfile.TemporaryDirectory(dir=TMP) as folder:
            path = Path(folder)/'example.cdf'
            for name,change in [
                ('скане', lambda d: d.variables['mass_values'].__setitem__(slice(0,2), [70,70])),
                ('секундах', lambda d: setattr(d, 'units','Minutes')),
                ('конечные', lambda d: setattr(d.variables['intensity_values'],'_FillValue',2)),
                ('режим', lambda d: setattr(d,'test_scan_function','Scan')),
                ('возрастающее', lambda d: d.variables['scan_acquisition_time'].__setitem__(1,0)),
                ('последовательность', lambda d: d.variables['scan_index'].__setitem__(2,3)),
            ]:
                fixture(path, 1, False)
                with netcdf_file(path,'a') as f:
                    change(f)
                result = run_node(path)
                self.assertNotEqual(result.returncode,0)
                self.assertIn(name,result.stderr)
            fixture(path, 2, True)
            path.write_bytes(path.read_bytes()[:-10])
            self.assertNotEqual(run_node(path).returncode,0)
