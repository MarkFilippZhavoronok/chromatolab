# Testing record — 0.9.0-beta.5

## Language selection and regression checks (2026-12-14)

On macOS with Python 3.14, NumPy 2.4.6, SciPy 1.17.1 and Node.js 24.22.3, the final run passed all 10
Python tests and 109 JavaScript tests with no skips. The first Python run skipped three Node comparisons
until the Node executable was supplied via the NODE environment variable.

The page harness tested en-GB, de-DE, ru-RU, unsupported and missing locales, an empty language list,
a later supported language, valid and invalid saved values, and blocked storage. Existing tests that
assert Russian labels use a Russian browser locale. Two builds dated 2026-12-14 were byte-identical.
On the synthetic example, window boundaries, integrated areas and attention flags matched beta.4
for all 140 windows across five channels. These checks do not establish accuracy on laboratory data.

## Historical record for 0.9.0-beta.4

Prepared 2026-12-13 on macOS (Apple silicon) with Python 3.14 and Node.js 24.

## Reproduce the automated checks

Run from the root of the candidate with NumPy and SciPy installed.

```sh
python3 -B -m unittest discover -s tests
node --test tests/test_*.js
```

The candidate contains 10 Python tests and 100 JavaScript tests. The browser-independent tests check the
CDF reader against SciPy, the build, calculations, review workflows and translations. The Node.js harness
uses a simulated DOM. The four workspace tests check the embedded example byte for byte, queue navigation,
panning and handle edits, fit exclusions and common translated labels.

### Table recovery and literal data in beta.4

The regression test switches from CDF standards to pasted input in German. An invalid table must
disable Apply and preserve the last accepted calibration. With the synthetic series on m/z 144,
apply a power law with p2 = 0.95 and p1 = 12000. Repeat with p1 = 10000. The third window
has area 1713245.6892 in signal units times seconds. Displayed concentrations round to 185 and
225 µM. The count stays at 140 windows. Separate checks cover names containing decimal commas,
nested error messages and custom concentration units.

### Localization regression in beta.3

The locale tests exercise the built page, including generated SVG titles, review cards, accessibility
attributes, nonempty calibration exports, concentration values, fitting with an excluded point,
three CSV formats, and reimport of copied model tables and the standards placeholder. The same
synthetic series was compared against beta.2 at full precision for 140 windows in the initial state,
after a boundary edit, and with straight and skim baselines. Boundaries, signed areas, apex times,
review states, k and R² were unchanged. The Safari loopback check also loaded beta.2 annotations,
changed languages in open dialogs and checked persistence on subsequent page loads. These checks do
not exhaust combinations of invalid inputs, instrument metadata or browser configurations.

A further comparison matched all 56 calibrated concentrations on channels 144 and 158, one excluded
position and the resulting fitted parameters before and after the language cycle in both builds.
In the extended Safari run, the German error message appeared for an invalid pasted table after
switching from CDF standards. The automated sequence stopped there twice. Direct interaction in desktop Safari on 2026-12-13 confirmed that the same build
accepted valid replacement tables twice without reload, including after an invalid levels entry. The same invalid input
was translated in the simulated DOM. The cause of the browser test interruption is undetermined.

### Historical beta.2 comparison with beta.1

The same synthetic example was processed with the same options in both builds under Node.js. The channel,
window ID, boundaries, status, signed area and apex scan matched for all 140 windows. The comparison was
repeated after moving the start of window 31 by one scan and switching its baseline from background level
to straight line and exponential skim. The m/z 144 rate constants and R² values matched in both builds.
This is a regression comparison. It does not establish accuracy on experimental data.

### Safari on macOS (beta.2 record)

The standalone file was opened directly. The example loaded and the first window opened in the editor.
A separate loopback HTTP test page ran the built code with synthetic inputs and checked the following.

- 140 windows across five channels, old beta.1 JSON import, one-scan nudge, undo and redo, three baseline
  selections, review state, flag filter, cards, table and JSON round trip.
- A 30-second offset copy aligned at −0.5 min. Manual endpoints yielded 29 positions. Two synthetic
  single-injection traces produced a one-column summary.
- Calibration from a pasted table matched the inverse power model. On channel 144 the fitted rate constants
  were about 0.201 and 0.194 per minute. A residual click excluded and restored a point.
- The CSV contained 140 data rows. JSON, CSV and kinetics CSV were checked in memory before download.
- English and German persisted on new loads. The draft prompt appeared after reopening the example.
  The start screen and workspace were checked for document-level horizontal overflow at 390, 820, 1024,
  1280, 1440 and 1920 CSS pixels. This check does not cover every dialog, label or mobile device.

### Scope

The page keeps `connect-src 'none'` and requires no external scripts, fonts or runtime data.
The developer record above (macOS) did not cover GitHub Pages, Windows, Linux, mobile devices, Firefox or Edge,
and Chrome headless could not start there for this build. Linux was covered only by the release checks below
(headless Chromium). Screen readers, every keyboard path, filesystem downloads and
other instrument formats remain unverified. English and German are partial.

## Release checks for the public beta (2026-12-13)

These checks were run on the final release tree after the English editorial pass (code comments, test messages
and check reports translated; no logic changes). Environment: Linux, Python 3.13, NumPy 2.5, SciPy 1.18,
Node.js 22, headless Chromium (Playwright).

- Token comparison of every JavaScript file without comments: only comments and the translated messages of tests and
  checks differ. The Python files differ only in comments, docstrings and messages (AST comparison).
- The page was rebuilt with `python3 -B app/chromatolab.py -o ChromatoLab.html --date 2026-12-13`.
- 10 Python tests and 100 JavaScript tests pass; the example CDF and its truth file are regenerated byte for byte.
- All scripts in `checks/` were rerun; every number in the reports matches the previous reports.
- `ChromatoLab.html` opened with the example from a file and over HTTP, also alone in an empty folder; English, German
  and Russian switch; no console errors; no requests outside the page itself.

---

## Historical record for 0.9.0-beta.1 only


Prepared 2026-12-10. This file records what was actually checked for this version and what was not.

## Historical beta.1 environment

| | Version |
|---|---|
| Operating system | macOS 27 (Apple silicon), one computer |
| Browser | Google Chrome 158 (headless) |
| Node.js | 24 |
| Python | 3.14, NumPy 2.4, SciPy 1.17 |

## Automated tests

Run from the repository root:

```sh
python3 -B -m unittest discover -s tests    # 10 tests: CDF import against SciPy, malformed files, example, build
node --test tests/test_*.js                 # 91 tests: algorithms, interface workflows, translations
```

All 101 tests passed. The JavaScript tests load the built `ChromatoLab.html` into a simulated page (Node.js `vm`, no
browser) and drive the interface through its controls. `tests/test_build.py` checks that `ChromatoLab.html` is
byte-identical to a fresh build of `app/` with the date shown in the page header, and that it contains no data.

The validation scripts in `checks/` were rerun and gave the same numbers as before the release cleanup; their reports
are stored as `checks/*.result.txt`.

## Browser scenarios

Google Chrome 158 (headless, 1280 × 900), driven through the DevTools protocol with real mouse clicks where noted. The
page was opened in two ways: over `http://127.0.0.1` from a local static server, as GitHub Pages would serve it, and
as a local file (`file://`). Each run started with an empty browser profile.

| Scenario | Result |
|---|---|
| `index.html` redirects to `ChromatoLab.html` | yes |
| Open `example/example_series_S-1_S-2.CDF`; automatic processing | series found on m/z 130: 28 peaks at 29 positions, interval 60.01 s, position 15 empty; 140 windows on 5 channels |
| Areas against the true areas (median absolute error by channel) | 130: 0.01 %, 144: 0.04 %, 158: 0.84 %, 172: 2.5 %, 186: 53 % (the wide windows with the neighbor's tail, see METHODS.md §14) |
| Move a boundary by one scan (mouse click on the arrow), undo, redo, mark as checked (mouse) | area changed, undo restored the exact area, redo and status applied |
| Download annotation (JSON) and CSV | JSON format `ChromatoLab/manual-peaks` v2 with 140 windows; CSV with 140 rows |
| Sample kinetics, m/z 144 (true k = 0.2 min⁻¹) | k = 0.201 ± 0.002 (S-1) and 0.194 ± 0.003 (S-2) min⁻¹; kinetics CSV exported |
| Calibration: paste a coefficient table, apply | 3 compounds recognized; window concentrations equal the inverse model of the area; concentration columns in the CSV |
| Switch to English, reload | language kept after reload; header and “Partial translation” note shown; automatic-processing messages in English |
| Switch to German, reload, back to Russian | language kept after each reload; note hidden in Russian |
| `file://`: open the CDF without automatic processing, open the saved JSON | 140 windows restored; the moved boundary, its status and its area are identical |
| `file://`: reload, open the same CDF | draft offered; “Restore draft” brings back the 140 windows |
| Network | the only requests were for the page itself; the page's Content-Security-Policy has `connect-src 'none'`, so it cannot send data anywhere |

No JavaScript errors or console errors were recorded in these runs.

## Not tested in the historical beta.1 run

- **Browsers:** Safari, Firefox, Edge, Chromium-based browsers other than Chrome, older Chrome versions.
- **Systems:** Windows, Linux, iOS, Android; tablets and phones; screens other than 1280 × 900 in the scenarios above.
- **Accessibility:** screen readers, keyboard-only use beyond the shortcuts covered by the tests.
- **Data:** CDF files from instrument software other than Shimadzu LabSolutions (only those and SciPy-written files were
  opened); full-scan CDF (rejected by design); very large files and long sessions (memory and speed were not measured).
- **Tools:** Python, NumPy, SciPy and Node.js versions other than those listed above.
- **Translations:** the English and German texts were checked for completeness of the translated parts, not by native
  speakers.
