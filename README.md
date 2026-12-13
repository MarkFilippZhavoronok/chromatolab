# ChromatoLab

ChromatoLab integrates peaks in LC–MS SIM chromatograms. It is a single, offline HTML page that runs in the browser. It
is made for one common laboratory situation: many manual injections at a regular interval recorded in one file (for
example, a reaction followed over time), where every injection has to be integrated on every m/z channel.

> **Status: public beta, v0.9.0-beta.5.** The algorithms place windows and boundaries automatically, but every
> automatic window is a draft that the user must review. Validation so far uses synthetic chromatograms with known
> areas. There is no independent validation on real data, so no accuracy is claimed for real peaks. Read
> [docs/METHODS.md](docs/METHODS.md) before using the numbers.

> Research use only. No clinical or diagnostic claims. Beta software: check every result by hand.
> Running the HTML requires no account, subscription, paid service or installation.

**Try it:** [open ChromatoLab](https://markfilippzhavoronok.github.io/chromatolab/) and select **Open example** for synthetic data ·
[offline download](https://github.com/MarkFilippZhavoronok/chromatolab/releases/tag/v0.9.0-beta.5) (one HTML file
and a ZIP of the repository with SHA-256 checksums). The online page also works only locally: the files you open are
processed in your browser and are never uploaded.

![ChromatoLab with the built-in synthetic example series (English interface)](docs/screenshot.jpg)

## What it does

- **Local and private.** It opens SIM CDF files (ANDI/AIA MS NetCDF) in the browser. There is no installation, no
  server and no upload; the data never leave the computer.
- **Injection series.** It finds a regular series of injections in one file (any interval from about 30 s to 5 min),
  places a window for each injection on every m/z channel and proposes peak boundaries. A series can also be set
  manually with two clicks (first and last peak).
- **Single injections.** In files without a series it finds the prominent peaks on each channel and matches them
  between files by retention time.
- **Integration.** The area is a sum of trapezoids over the raw scans. There are three baselines:
  - background level with drop lines (the default);
  - a straight line between the boundary points;
  - an exponential skim along a neighboring peak's tail.
- **Review.** It flags windows that need a look: no height, negative area, apex at a boundary, boundary on a slope,
  a second maximum, retention time out of line, or a disputed baseline. Windows stay drafts until the user marks them
  as checked. Boundaries can be dragged or nudged, and every action can be undone.
- **Samples and kinetics.** It fits an exponential to a plateau or a straight line, and gives replicate means with a
  consistency check.
- **Calibration.**
  - Models: power, linear (unweighted or weighted 1/C, 1/C²) and relative response.
  - Standards come from a pasted table, an .xlsx file or a CDF with a series of standards.
  - Optional per-sample scheme: crosstalk correction, blank subtraction, response factor and mass balance.
- **Export.** Markup is saved as JSON and can be opened again. A CSV lists every window with boundaries, area, method,
  status and flags. A draft is saved automatically in the browser.
- **Languages.** Russian, English and German cover the interface, plots, review, calibration, kinetics
  and exports. The translation notice remains during beta testing. Rare combinations of diagnostics
  may still include Russian text. User data and untagged labels from older projects retain their spelling.
- **Tables.** Paste tab-separated values or load .xlsx, .csv or .txt. For CSV exports select UTF-8,
  semicolon delimiter and a decimal point for English or decimal comma for German and Russian.
  Reuse calibration coefficients via the tab-separated copy function. See [Methods](docs/METHODS.md).

## Quick start

1. Open the [online page](https://markfilippzhavoronok.github.io/chromatolab/), or download `ChromatoLab.html` from
   the [release](https://github.com/MarkFilippZhavoronok/chromatolab/releases/tag/v0.9.0-beta.5) and open it in a
   current desktop browser. Both work offline once loaded; your files are processed only on your computer.
2. On first launch the app uses the first supported browser language (EN, DE or RU), or English if none matches.
   Change it at the top right. A saved choice takes priority when browser storage is available.
3. Select **Open example** to try [the synthetic series](example/example_series_S-1_S-2.CDF) offline.
   It has 29 positions with a gap at position 15. Automatic processing produces 140 draft windows across five
   channels. For your own data, drop one or more SIM CDF files onto a fresh page or use **Choose CDF files**.
4. Try m/z 186 and select **Need attention**. Inspect the highlighted window. Use the handles at the top
   of its boundaries, or move by one scan with the buttons beside each time field. Drag the overview strip
   to pan after zooming. Selecting a window leaves its review status unchanged.
5. On m/z 144, open the kinetics tool beside the channel selector. Inspect the residuals beneath the fitted
   curves. Click a point or its residual to exclude or restore it. A focused point also accepts Space or Enter.
6. Save the annotation as JSON. To resume, open the same CDF files first and then open the JSON. CSV exports
   the results. It is not a substitute for the annotation file. Keep example and study sessions separate.

## Supported data

- Supported: ANDI/AIA MS NetCDF in SIM mode (`test_scan_function = "Selected Ion Detection"`). Every scan must have the
  same set of m/z, and times must be in seconds. Each m/z becomes a channel.
- Tested only with SIM CDF exported from Shimadzu LabSolutions (one laboratory, one instrument) and with synthetic
  files written by SciPy. Exports from other software may differ, and a file that breaks the format is rejected with
  an error message, not repaired.
- Not supported: full-scan MS, MS/MS, mzML/mzXML, UV/DAD traces, vendor raw files, or files where the m/z set changes
  between scans.

## Limitations

These are the main limitations. The full list is in [docs/METHODS.md](docs/METHODS.md#13-limitations).

- **No accuracy claim for real data.** Every automatic window and boundary is a proposal. The validation is synthetic.
  Real data were used only during development: a small set of private series from one laboratory, with manual
  processing in the instrument software as one comparison, not as a reference.
- **Heuristic thresholds.** The heuristic thresholds were developed using synthetic examples and explored on private
  laboratory series. Manual processing served as a development comparison, not as an independent reference. No
  accuracy claim is made for real data. There is no deconvolution of overlapping peaks.
- **Series detection.** It needs at least 8 regular injections. Recordings made of several blocks separated by long
  pauses are not detected as one series.
- **Translation.** English and German are partial (see above). Code comments and check reports are in English;
  Russian remains in interface strings, translation dictionaries and localization tests, where it is the source text.
- **Browsers.** The beta.4 candidate was exercised in Safari on macOS and opened in Chrome on macOS from a local web server.
  The release checks on 2026-12-13 opened the final page with the example in headless Chromium on Linux (from a file
  and over HTTP).
  Firefox, Edge and Windows have not been tested. For coverage and remaining gaps see [docs/TESTING.md](docs/TESTING.md).

## Repository layout

| Path | Contents |
|---|---|
| `ChromatoLab.html` | the built application (one self-contained file with a synthetic example and no user records) |
| `app/` | sources: `viewer.html`, `studio.css` and the JavaScript modules; `chromatolab.py` builds the page |
| `tests/` | automated tests (Node.js and Python), the example generator and its true areas |
| `checks/` | validation scripts on synthetic chromatograms and their last results (`*.result.txt`) |
| `example/` | synthetic example series |
| `docs/` | methods and limitations, testing record |

## Build and test

Keep the original `example/` beside `app/` when rebuilding. The builder checks the synthetic CDF against its pinned SHA-256 digest.

Requirements:
- Python 3. Building the page needs only the standard library. The import tests and the example generator also
  need NumPy and SciPy (`requirements.txt`).
- Node.js for the JavaScript tests.
- Tested with Python 3.14, NumPy 2.4, SciPy 1.17 and Node.js 24 ([docs/TESTING.md](docs/TESTING.md)); older versions
  were not tested.

```sh
python3 -B app/chromatolab.py -o ChromatoLab.html --date 2026-12-14   # same sources and date → identical file
python3 -B -m unittest discover -s tests                               # includes a check that ChromatoLab.html is this build
node --test tests/test_*.js                                            # the JS tests run the built page
python3 -B tests/example_series.py                                     # regenerates the example (byte for byte with NumPy 2.4)
node checks/synthetic_peaks.js                                         # one of the synthetic validation scripts
```

The page header shows the version, the build date and a fingerprint of the code. The fingerprint changes with any
change to the code, so two people can tell whether they use the same build.

## Citation

If you use ChromatoLab, please cite the software version you used; see [CITATION.cff](CITATION.cff) (GitHub shows it
as “Cite this repository”). There is no DOI or peer-reviewed paper for this beta yet.

> Zhavoronok, M. F. (2026). *ChromatoLab: offline peak integration for LC-MS SIM injection series* (Version
> 0.9.0-beta.5) [Computer software]. https://github.com/MarkFilippZhavoronok/chromatolab

## How it was made

Developed by Mark Filipp Zhavoronok with AI-assisted coding tools (ChatGPT and Claude). The author defined the
requirements, directed development and reviewed the results.
Real laboratory data used during development are not part of this repository; the repository contains only the
synthetic example. The algorithms are described in [docs/METHODS.md](docs/METHODS.md) and covered by the tests and checks above. Please
review the results critically and report problems in the issue tracker.

## License

[MIT](LICENSE) © 2026 Mark Filipp Zhavoronok. The software is provided “as is”, without warranty of any kind.
