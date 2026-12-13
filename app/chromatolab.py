"""Build the standalone ChromatoLab page (optionally with embedded SIM CDF recordings)."""
import argparse
import base64
import datetime
import hashlib
import json
import os
import tempfile
from pathlib import Path

# Release version, shown in the page header. A build without CDF needs only the Python standard library;
# NumPy and SciPy are needed only to read CDF (embedding recordings in the page, import tests).
VERSION = "0.9.0-beta.4"


def label(value):
    return value.decode("ascii").strip() if isinstance(value, bytes) else str(value).strip()


def vector(dataset, name, dimension):
    import numpy as np
    variable = dataset.variables.get(name)
    if variable is None or variable.dimensions != (dimension,):
        raise ValueError(f"Отсутствует ожидаемый массив {name} по измерению {dimension}.")
    data = variable[:]
    if np.ma.is_masked(data) or not np.isfinite(data).all():
        raise ValueError(f"Массив {name} содержит пропуски или бесконечные значения.")
    return np.asarray(data)


def read_run(path):
    import numpy as np
    from scipy.io import netcdf_file
    with netcdf_file(path, mode="r", mmap=False, maskandscale=True) as dataset:
        if label(getattr(dataset, "test_scan_function", "")) != "Selected Ion Detection":
            raise ValueError("Поддерживается экспорт SIM (Selected Ion Detection).")
        times = vector(dataset, "scan_acquisition_time", "scan_number")
        unit = label(getattr(dataset.variables["scan_acquisition_time"], "units",
                             getattr(dataset, "units", ""))).lower()
        if unit not in {"seconds", "second", "s"}:
            raise ValueError("Единица времени в CDF должна быть указана в секундах.")
        if times.size < 2 or np.any(np.diff(times) <= 0):
            raise ValueError("Требуются хотя бы две точки со строго возрастающим временем.")
        starts = vector(dataset, "scan_index", "scan_number")
        counts = vector(dataset, "point_count", "scan_number")
        masses = vector(dataset, "mass_values", "point_number")
        signal = vector(dataset, "intensity_values", "point_number")
        if not (np.issubdtype(starts.dtype, np.integer) and np.issubdtype(counts.dtype, np.integer)):
            raise ValueError("Индексы и размеры сканов должны быть целыми.")
        if (np.any(counts <= 0) or not np.array_equal(starts, np.cumsum(counts) - counts)
                or counts.sum() != len(masses) or len(masses) != len(signal)):
            raise ValueError("Границы сканов не согласованы с массивами точек.")
        if label(getattr(dataset.variables["mass_values"], "units", "")).lower() != "m/z":
            raise ValueError("Единица массового канала должна быть m/z.")
        channels = {}
        # The order of masses within a single scan may vary.
        for scan, (start, count) in enumerate(zip(starts, counts)):
            for mass, value in zip(masses[start:start + count], signal[start:start + count]):
                key = str(float(mass))
                if key not in channels:
                    if scan:
                        raise ValueError("Набор SIM-каналов меняется между сканами.")
                    channels[key] = []
                if len(channels[key]) != scan:
                    raise ValueError("Масса повторяется в одном скане.")
                channels[key].append(value.item())
            if count != len(channels):
                raise ValueError("В скане отсутствует SIM-канал.")
        with path.open("rb") as source:
            digest = hashlib.file_digest(source, "sha256").hexdigest()
        return dict(name=path.name, source=digest, seconds=times.tolist(), channels=channels,
                    polarity=label(getattr(dataset, "test_ionization_polarity", "")),
                    unit=label(getattr(dataset.variables["intensity_values"], "units", "")) or "ед. файла")


def build_date(value=None):
    """Header date: the given one (YYYY-MM-DD), else SOURCE_DATE_EPOCH (reproducible build), else today."""
    if value:
        return datetime.date.fromisoformat(value)
    epoch = os.environ.get("SOURCE_DATE_EPOCH")
    if epoch:
        return datetime.datetime.fromtimestamp(int(epoch), datetime.timezone.utc).date()
    return datetime.date.today()


def build(paths, output, date=None):
    if output.suffix.lower() != ".html":
        raise ValueError("Для результата нужен отдельный файл с расширением .html.")
    runs = []
    for path in paths:
        try:
            runs.append(read_run(path))
        except (ValueError, TypeError, OSError, IndexError, KeyError) as exc:
            raise ValueError(f"{path.name} — ошибка чтения SIM CDF. {exc}") from exc
    payload = json.dumps(runs, ensure_ascii=True, separators=(",", ":"), allow_nan=False)
    template = Path(__file__).with_name("viewer.html").read_text(encoding="utf-8")
    assets = Path(__file__).parent
    # The only bundled example is pinned to the published synthetic fixture.
    fixture = (assets.parent / "example" / "example_series_S-1_S-2.CDF").read_bytes()
    if hashlib.sha256(fixture).hexdigest() != "75c3dc1c4d26a6ecb7532cee153a5f28cc3d7612b8456981e0acc377238a4d5b":
        raise ValueError("Unexpected synthetic example. Check the original file.")
    template = template.replace("__STUDIO_CSS__", (assets / "studio.css").read_text(encoding="utf-8"))
    template = template.replace("__I18N_JS__", (assets / "i18n.js").read_text(encoding="utf-8"))
    template = template.replace("__I18N_TEXT_JS__", (assets / "i18n_text.js").read_text(encoding="utf-8"))
    template = template.replace("__CDF_JS__", (assets / "cdf.js").read_text(encoding="utf-8"))
    template = template.replace("__PEAK_CORE__", (assets / "peaks.js").read_text(encoding="utf-8"))
    template = template.replace("__SERIES_JS__", (assets / "series.js").read_text(encoding="utf-8"))
    template = template.replace("__SAMPLES_JS__", (assets / "samples.js").read_text(encoding="utf-8"))
    template = template.replace("__TABLES_JS__", (assets / "tables.js").read_text(encoding="utf-8"))
    template = template.replace("__CONC_JS__", (assets / "concentrations.js").read_text(encoding="utf-8"))
    template = template.replace("__REVIEW_JS__", (assets / "review.js").read_text(encoding="utf-8"))
    template = template.replace("__KINETICS_JS__", (assets / "kinetics.js").read_text(encoding="utf-8"))
    template = template.replace("__CALIBRATION_JS__", (assets / "calibration.js").read_text(encoding="utf-8"))
    template = template.replace("__OVERLAY_JS__", (assets / "overlay.js").read_text(encoding="utf-8"))
    template = template.replace("__VIEWER_JS__", (assets / "viewer.js").read_text(encoding="utf-8"))
    template = template.replace("__DRAFT_JS__", (assets / "draft.js").read_text(encoding="utf-8"))
    template = template.replace("__DEMO_CDF__", base64.b64encode(fixture).decode("ascii"))
    template = template.replace("__VERSION__", VERSION)
    # Build fingerprint: date and the first 6 characters of the SHA-256 of the page code (without CDF data), shown in the header.
    stamp = hashlib.sha256(template.encode("utf-8")).hexdigest()[:6]
    template = template.replace("__BUILD__", build_date(date).strftime("%d.%m.%Y") + " · " + stamp)
    page = template.replace("__RUN_DATA__", payload.replace("<", r"\u003c"))
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as temporary:
        temp_path = Path(temporary.name)
    try:
        temp_path.write_text(page, encoding="utf-8")
        os.replace(temp_path, output)
    finally:
        temp_path.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cdf", type=Path, nargs="*")
    parser.add_argument("-o", "--output", required=True, type=Path)
    parser.add_argument("--date", help="дата сборки в шапке, ГГГГ-ММ-ДД (для воспроизводимой сборки)")
    args = parser.parse_args()
    try:
        build(args.cdf, args.output, args.date)
    except (OSError, ValueError) as exc:
        parser.exit(1, f"Ошибка: {exc}\n")
