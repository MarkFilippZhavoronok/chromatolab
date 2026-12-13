# Changelog

## 0.9.0-beta.5 — 2026-12-14

- First launch uses the first supported browser language (English, German or Russian), with English as the fallback.
  A valid saved preference takes priority. Language selection still works when browser storage is blocked.
- Added language regression tests and clarified how to open the synthetic example. Analysis methods are unchanged.

## 0.9.0-beta.4 — first public beta

- Release metadata: MIT license, completed CITATION.cff (with ORCID), README with online demo, offline download,
  screenshot of the synthetic example and a citation; extended .gitignore.
- Code comments, test and check messages, and the check reports (`checks/*.result.txt`) are now in English. The page
  was rebuilt (new build fingerprint). Program logic, interface strings, numbers and thresholds are unchanged; this was
  verified by comparing the code without comments.

Application changes since 0.9.0-beta.3:

- Keep literal file and sample names in translated loading, draft and calibration messages.
- Preserve custom unit labels in calibration headers and exports.
- Test recovery after invalid pasted tables and check localized errors with embedded data.
- No changes to integration, fitting, calibration equations or the annotation schema.

## 0.9.0-beta.3 — earlier candidate (unreleased)

- Localize calibration, review messages, kinetics, plot units, accessibility labels and CSV exports.
- Reimport localized standards and coefficients, including the unit, reference and blank flag.
- Distinguish generated labels from user edits using optional flags in version 2 annotations.
- Extend regression tests for switching languages, export safety and scientific results.
- Retain the translation notice pending broader verification of uncommon diagnostic combinations.

## 0.9.0-beta.2 — earlier candidate (not yet released; prepared 2026-12-12)

- Open the verified synthetic example directly from the start screen, including offline.
- Move between review queues and the chromatogram, pan through the full trace and drag selected boundary handles.
- Inspect actual residuals for excluded and included points. Toggle exclusions from the residual strip or keyboard.
- Expanded English and German coverage for review and fitting. Some diagnostics and CSV fields remain in Russian.
- Integration, series detection, fit models and JSON version are unchanged. See docs/TESTING.md for checks and gaps.

## 0.9.0-beta.1 — earlier candidate (prepared 2026-12-10)

Initial candidate for public use.

### Features
- An offline single-page application: SIM CDF (ANDI/AIA MS NetCDF) files are read and processed in the browser.
- Detection of regular injection series in one file, including manual set-up by two clicks and per-channel window
  shifts.
- Automatic processing: series windows on all channels, v2 boundary proposals, a retention-time check, a second pass
  with the series template, and template edges moved off neighboring peaks.
- Three baselines: background level with drop lines (default), a straight line between the boundaries, and an
  exponential skim along a neighbor's tail.
- Review flags and filters (Need attention, Second maximum, Disputed baseline with a hint), manual boundary editing,
  window statuses, undo and redo.
- Peak search in files without a series, and a file summary that matches peaks by retention time.
- Samples and kinetics: exponential to a plateau or a straight line, per-position time and dilution, replicate means
  with a consistency check.
- Calibration (power, linear, weighted linear, relative response) from pasted tables, .xlsx or a CDF of standards, and
  an optional per-sample scheme (crosstalk, blank, response factor, mass balance).
- Annotation JSON (version 2) and CSV export; a draft saved automatically in the browser; an overlay of channels and
  files.
- Interface in Russian (complete), English and German (partial; marked in the page header).
- A synthetic example with known true areas, automated tests, synthetic validation scripts, and a reproducible build.

### Known limitations
- No independent validation on real data; all automatic windows are drafts that need review.
- Tested only with Shimadzu LabSolutions SIM CDF exports and synthetic files, and only in Google Chrome on macOS.
- The English and German translations are partial. Code comments and the reports of the validation scripts are in
  Russian (translated into English in 0.9.0-beta.4).

See docs/METHODS.md (section 13) for the full list.
