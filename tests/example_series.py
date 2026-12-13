"""Synthetic injection series in SIM CDF (ANDI MS) with known areas.

The example in the example folder (to try the app without your own data) and the test data (test_example.js, test_example.py,
test_interface.js): it lets you check the app without your own files, and the tests compare the results with the true areas.
No real data: all numbers are defined here.

Run:  python3 -B tests/example_series.py  (where the example file is written — tests/paths.py)
Writes the CDF (via SciPy — a NetCDF writer independent of the app) and the JSON truth file next to this script.

Experiment: two replicate samples (codes S-1 and S-2 in the file name), 14 injections each, 60 s apart, with one empty
position between the samples. Reaction time of a point — (position − first position of the sample) × 1 min. Channels (m/z are nominal):
  130 — internal standard: constant area, the strongest channel (reference for the series);
  144 — substrate: A(t) = A∞ + (A₀ − A∞)·e^(−k·t), k = 0.2 min⁻¹;
  158 — product: A(t) = P∞·(1 − e^(−k·t)), no peak at the zero point (blank); 20 s later — a constant interfering peak;
  172 — intermediate (rise and decay), weak channel: signal-to-noise ratio from ~3 to ~40;
  186 — small peak on the tail of the large peak of the previous injection (strongly retained compound, tail τ = 8 s).
Peaks are exponentially modified Gaussians (EMG) with known area; background — a level with slow drift and
Gaussian noise; manual scatter of injection time ±2 s and volume ±1 % (the same for all channels of one injection).
Peak names and channel roles in the truth file are kept in Russian (test fixture labels).
"""
import argparse
import json
from pathlib import Path
import sys

import numpy as np
from scipy.io import netcdf_file
from scipy.special import erfc, erfcx

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from paths import EXAMPLE  # noqa: E402

NAME = EXAMPLE.name
CDF_PATH = EXAMPLE
TRUTH_PATH = HERE / "example_series.truth.json"

SEED = 20261209
DT = 1.0                    # scan step, s
FIRST = 180.0               # time of the first injection, s
PERIOD = 60.0               # series step, s
PER_SAMPLE = 14             # injections per sample
GAP = 1                     # empty positions between samples
K = 0.2                     # rate constant, min⁻¹
TAIL_AFTER = 120.0          # recording after the last injection, s


def emg(t, mu, sigma, tau):
    """EMG with unit area; stable form via erfcx (no overflow on the tails)."""
    u = t - mu
    if tau <= 0:
        return np.exp(-u * u / (2 * sigma * sigma)) / (sigma * np.sqrt(2 * np.pi))
    lam = 1 / tau
    z = (sigma * lam - u / sigma) / np.sqrt(2)
    out = np.empty_like(t)
    pos = z >= 0
    out[pos] = lam / 2 * np.exp(-u[pos] ** 2 / (2 * sigma * sigma)) * erfcx(z[pos])
    neg = ~pos
    out[neg] = lam / 2 * np.exp(lam / 2 * (lam * sigma * sigma - 2 * u[neg])) * erfc(z[neg])
    return out


# Channels: background level, relative drift, noise (σ, counts) and peaks relative to the injection time.
# area(t) — area (counts × s) at reaction time t, min; delay — delay of the Gaussian centre after injection, s.
CHANNELS = {
    130.0: {"role": "внутренний стандарт", "level": 3000, "drift": .04, "noise": 40, "peaks": [
        {"name": "стандарт", "delay": 28, "sigma": 3.0, "tau": 1.5, "area": lambda t: 6.0e6}]},
    144.0: {"role": "субстрат", "level": 2000, "drift": .05, "noise": 60, "peaks": [
        {"name": "субстрат", "delay": 25, "sigma": 3.2, "tau": 2.0, "area": lambda t: 3.0e5 + 2.1e6 * np.exp(-K * t)}]},
    158.0: {"role": "продукт; бланк в нулевой точке; мешающий пик через 20 с", "level": 1500, "drift": .05, "noise": 50, "peaks": [
        {"name": "продукт", "delay": 30, "sigma": 3.0, "tau": 1.5, "area": lambda t: 1.5e6 * (1 - np.exp(-K * t))},
        {"name": "мешающий", "delay": 50, "sigma": 3.0, "tau": 1.5, "area": lambda t: 2.5e6, "interference": True}]},
    172.0: {"role": "промежуточное вещество, слабый канал", "level": 800, "drift": .08, "noise": 30, "peaks": [
        {"name": "промежуточное", "delay": 29, "sigma": 3.4, "tau": 2.0,
         "area": lambda t: 9.0e3 * 1.5 * (np.exp(-K * t) - np.exp(-3 * K * t)) / .385 + 6.0e2}]},
    186.0: {"role": "маленький пик на хвосте большого пика предыдущей инъекции", "level": 2500, "drift": .04, "noise": 50, "peaks": [
        {"name": "большой", "delay": 56, "sigma": 3.0, "tau": 8.0, "area": lambda t: 2.0e6, "interference": True},
        {"name": "на хвосте", "delay": 30, "sigma": 3.0, "tau": 1.5, "area": lambda t: 5.0e4 + 3.5e5 * np.exp(-K * t)}]},
}


def design(rng):
    """Series positions: sample, reaction time, injection time (with scatter) and volume factor."""
    positions = []
    count = 2 * PER_SAMPLE + GAP
    for k in range(count):
        position = k + 1
        if PER_SAMPLE < position <= PER_SAMPLE + GAP:
            positions.append({"position": position, "sample": None})
            continue
        sample = "S-1" if position <= PER_SAMPLE else "S-2"
        start = 1 if sample == "S-1" else PER_SAMPLE + GAP + 1
        positions.append({"position": position, "sample": sample, "minutes": float(position - start),
                          "injection": float(FIRST + k * PERIOD + rng.uniform(-2, 2)),
                          "volume": float(1 + .01 * rng.standard_normal())})
    return positions


def generate(seed=SEED):
    rng = np.random.default_rng(seed)
    positions = design(rng)
    end = FIRST + (len(positions) - 1) * PERIOD + TAIL_AFTER
    times = np.arange(0, end + DT / 2, DT)
    signals, truth = {}, {}
    for mass, ch in CHANNELS.items():
        clean = np.zeros_like(times)
        peaks = []
        for p in positions:
            if p["sample"] is None:
                continue
            for spec in ch["peaks"]:
                area = float(spec["area"](p["minutes"]) * p["volume"])
                mu = p["injection"] + spec["delay"]
                shape = emg(times, mu, spec["sigma"], spec["tau"]) * area
                clean += shape
                apex = float(times[int(np.argmax(shape))]) if area > 0 else None
                peaks.append({"position": p["position"], "name": spec["name"], "area": area, "apex": apex,
                              "interference": bool(spec.get("interference", False)),
                              "mu": mu, "sigma": spec["sigma"], "tau": spec["tau"]})
        drift = ch["level"] * (1 + ch["drift"] * np.sin(2 * np.pi * times / 1700) + .5 * ch["drift"] * times / end)
        noisy = clean + drift + ch["noise"] * rng.standard_normal(times.size)
        signals[mass] = np.clip(np.rint(noisy), 0, None).astype(np.int32)
        truth[f"{mass:.1f}"] = {"role": ch["role"], "noise": ch["noise"], "peaks": peaks,
                                "clean_trapezoid": float(np.trapezoid(clean, times))}
    return times, signals, {"file": NAME, "seed": seed, "period": PERIOD, "first_injection": FIRST, "k_per_min": K,
                            "positions": positions, "omit": [p["position"] for p in positions if p["sample"] is None],
                            "channels": truth}


def write_cdf(path, times, signals):
    masses = sorted(signals)
    n, m = times.size, len(masses)
    path.parent.mkdir(parents=True, exist_ok=True)
    with netcdf_file(path, "w", version=1) as f:
        # Attributes and layout as in the ANDI MS export of instrument software (SIM), without information about people or paths.
        for key, value in {"dataset_completeness": "C1+C2", "ms_template_revision": "1.0.1", "netcdf_revision": "2.3.2",
                           "languages": "English", "experiment_title": "ChromatoLab synthetic example",
                           "source_file_format": "ChromatoLab synthetic example (example_series.py)",
                           "experiment_type": "Centroided Mass Spectrum", "test_ionization_polarity": "Positive Polarity",
                           "test_scan_function": "Selected Ion Detection", "units": "Seconds"}.items():
            setattr(f, key, value)
        f.createDimension("point_number", None)     # SciPy: the unlimited dimension goes first
        f.createDimension("scan_number", n)
        def vector(name, kind, dim, values):
            v = f.createVariable(name, kind, (dim,))
            v[:] = values
            return v
        vector("scan_acquisition_time", "d", "scan_number", times)
        vector("scan_index", "i", "scan_number", np.arange(n, dtype=np.int32) * m)
        vector("point_count", "i", "scan_number", np.full(n, m, dtype=np.int32))
        mz = vector("mass_values", "d", "point_number", np.tile(np.array(masses, dtype=float), n))
        mz.units, mz.long_name = "M/Z", "m/z"
        y = vector("intensity_values", "i", "point_number", np.column_stack([signals[k] for k in masses]).ravel())
        y.units, y.long_name = "Total Counts", "Intensity"


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--cdf", type=Path, default=CDF_PATH)
    parser.add_argument("--truth", type=Path, default=TRUTH_PATH)
    args = parser.parse_args()
    times, signals, truth = generate()
    write_cdf(args.cdf, times, signals)
    args.truth.write_text(json.dumps(truth, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{args.cdf} — {times.size} scans × {len(signals)} channels; truth — {args.truth}")


if __name__ == "__main__":
    main()
