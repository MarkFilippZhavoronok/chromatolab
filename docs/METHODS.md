# ChromatoLab: methods and limitations

This document belongs to version 0.9.0-beta.4. It describes how ChromatoLab finds peaks, sets boundaries and computes
areas and concentrations, how each step was checked, and what the application cannot do.

The numbers in the checks come from synthetic chromatograms with known areas. The scripts are in `checks/`, and they
reproduce the numbers exactly (section 14). The application was developed on a small set of real LC–MS SIM series from
one laboratory. These data are private and are not part of this repository. The heuristic thresholds were developed
using synthetic examples and explored on private laboratory series. Manual processing served as a development
comparison, not as an independent reference. No accuracy claim is made for real data.

**Main principle.** One function always computes the area from the raw scans. The algorithms only propose boundaries
and a baseline. The review flags show which windows a person should look at. Everything the program places stays a
draft until the user marks the window as checked.

## 1. Data and import

- **Format:** ANDI/AIA MS NetCDF (CDF) in SIM mode. The file must have `test_scan_function = "Selected Ion Detection"`
  and the variables `scan_acquisition_time` (seconds), `scan_index`, `point_count`, `mass_values` (m/z) and
  `intensity_values`.
- **Channels:** every scan must contain the same set of m/z, and each m/z becomes a channel.
- **Validity:** times must increase and scans must not overlap. Missing or infinite values are not allowed. A file
  that breaks the format stops the import with an error message; the program does not repair data.
- **No preprocessing:** the signal is not smoothed or resampled, and areas use the raw scans.
- **Identity:** a file is identified by the SHA-256 of its content, so markup is bound to the data, not to the name.
- **Cross-check:** the browser reader is checked against an independent reading with SciPy (`scipy.io.netcdf_file`)
  in `tests/test_cdf.py`.
- **Offline:** the page is one file and works without installation or internet. Data never leave the computer.

## 2. Noise estimation

**Local noise** is used for peak search, the v2 boundaries and the second-maximum flag:
σ = 1.4826 · MAD(first differences of the signal) / √2, computed on the part the step needs (window edges or ±60 s
around the window). If the signal is smoothed by a moving average over 2h + 1 scans, its noise is σ / √(2h + 1).

**Channel noise** is used by the thresholds that compare means of 5 scans: template edge clipping (section 5), the
background-level correction (section 6), the disputed-baseline flag (section 7) and the coloring of preview windows.
It is computed only on background stretches, without peaks and their slopes:

1. The lower envelope is the mean over 5 scans, then a moving minimum, then a moving maximum over ±30 s.
2. “Loud” scans are those where the 5-scan mean is more than 6σ₅ above the envelope (σ₅ is the noise of a 5-scan
   mean). Quiet scans are farther than 3 s and 2 scans from loud ones.
3. On stretches of at least 15 consecutive quiet scans, the noise uses second differences of three neighboring 5-scan
   means (m₃ − 2m₂ + m₁): σ = 1.4826 · MAD / √(6/5).
   - For white noise this equals the usual single-scan noise.
   - For correlated noise (slow fluctuations) it is the noise on the scale the thresholds see.
   - The second difference is almost insensitive to a sloping background.
4. Steps 2–3 are repeated until they converge, starting from the residual of a quadratic smoothing over 7 scans. The
   noise is not allowed below 0.85 of the white noise of the quiet scans (first differences).
5. If there is no background stretch at all, the first-difference noise of the whole record is used.

**Check** (`checks/level_depth.js`, synthetic series):
- White noise with any peak pattern: from −7 % to +3 %. The patterns were rare peaks, tails, a neighbor 20 s away,
  frequent broad peaks and scan steps of 0.2–1 s.
- Correlated AR(1) noise is underestimated: by 9 % at φ = 0.5, by 18–25 % at φ = 0.6–0.7 and by 37 % at φ = 0.8.

On the synthetic example (section 14), the whole-record first-difference noise would be 91, 123, 2789, 38 and 2061 on
the five channels, against true values of 40, 60, 50, 30 and 50, because peak slopes inflate it. The background-stretch
estimate gives 39, 61, 52, 33 and 49.

## 3. Injection series in one file

The main use case is many samples injected into one recording at equal intervals (manual injections, kinetics).

**Series detection.** The interval is not given in advance. Any interval from about 30 s to 5 min or more works, as
long as one peak fits into it. Each channel is searched separately:

1. The signal is smoothed over about 3 s. The base level is the 20th percentile of the signal.
2. Apex height is measured above the local background: the larger of the minima of the smoothed signal within 40 s to
   the left and to the right. This keeps background drift on a long record from turning noise maxima into peaks.
3. Candidates are local maxima higher than max(6σ, 2 % of the range) above both the base level and the local
   background. Within 15 s only the highest one is kept. “Strong” apexes are at least max(10σ, 10 % of the range)
   above the local background, and there must be at least three of them.
4. Candidate intervals are the medians of sums of 1, 2 and 3 neighboring gaps between strong apexes, refined for
   missing positions (multiples of the interval). Several candidates are needed when every injection gives two peaks
   on a channel, because then the median gap is half the interval.
5. For each candidate the grid t = c + interval · k is anchored to the largest group of strong apexes that sit at the
   same phase within the interval. It is then refined up to five times by least squares on the apexes that lie within
   max(4 s, min(15 % of the interval, 20 s)) of the grid.
   - The series is a continuous block of positions with at most two empty positions in a row.
   - If no grid is convincing (see below), the interval is also scanned around the candidates.
6. The window width comes from the median normalized profile of the strong apexes on the grid, down to 3 % of the
   height, plus a margin for injection scatter.
   - If the median deviation of apexes from the grid, d, exceeds 2 s, the window is widened by 2·(2.5·d − 5 s).
   - The peak takes at most 70 % of the window, so background remains at both edges.
   - The width is rounded to 5 s. It is at least 30 s when the interval allows, and at most 90 % of the interval.

**Convincingness.** A grid counts as a series only if all of these hold:
- at least 8 positions were found;
- a peak is present in at least 80 % of positions (70 % for long series of 16 or more found positions);
- the median deviation of apexes from the grid is at most min(5 s, 8 % of the interval);
- the grid is unlikely to arise by chance.

The chance is estimated as follows:
- Take the probability that apexes scattered over the record at the same density, with no series at all, would hit at
  least as many positions within a distance a of the grid. This is a binomial tail.
- Multiply it by the number of distinguishable grid phases within the interval (interval / 2a), because the grid
  phase is fitted to the apexes themselves.
- a is 2.5 or 4 median deviations. The smaller probability is taken, with a factor of 2 for this choice.
- The threshold is 10⁻⁵, or 10⁻⁷ for a grid found by scanning the interval.

Without these rules, an ordinary HPLC record with three or more peaks was often taken for a series. In 1500 synthetic
records with 3–45 random peaks, a grid was found in 983 without the rules and a series in none with them
(`checks/single_injection.js`).

**Reference channel.** The series interval is chosen by a vote of the convincing channels. Channels whose intervals
agree within 3 % form a group. The winning group is decided by these rules in order:
1. more channels;
2. more channels with a peak at almost every position;
3. an interval that is a multiple of another group's interval (a channel with two compounds per injection gives a false
   half interval);
4. more found positions.

Among the channels with this interval (±10 %) and nearly the largest number of positions (at least 90 % of the
maximum), the program keeps those with the smallest apex scatter, at most max(1.5 × the smallest, the smallest + 1 s).
Of these, it takes the one with the highest peak-to-noise ratio. That channel sets the series windows on all channels
and anchors the retention-time check.

A position at the start or end of the series can be missing on the reference channel while another channel with the
same interval (±1 %) and almost the same phase has a peak there. Such positions are added to the series. An example is
the blank at the first position of a kinetic run, where the product is not formed yet. The “Set up injection series” panel says which
positions were added and from which channel.

The detected series is only a proposal. The interval, first position, window width and skipped positions can all be
edited in the “Set up injection series” panel.

**Check** (`checks/series_detection.js`): 38 scenarios with 60 records each, three channels, various intervals, peak
widths, injection scatter, gaps, pauses, two peaks per injection and kinetics.
- **Detected fully** (every injection in its own window, position number = injection number) in all 60 records for:
  - intervals of 30, 45, 60, 90, 120, 150, 180, 240 and 300 s;
  - broad peaks with σ up to 10 s;
  - injection-time scatter with σ up to 3 s;
  - two peaks per injection on all channels;
  - kinetics where the peak falls to 3 % or grows from zero;
  - one empty position caused by a pause of two intervals.
- **Larger scatter:** with σ = 4 s at a 60 s interval, 52 of 60 records are detected fully and the rest partly. With
  σ = 6 s, 30 of 60 at 60 s and 55 of 60 at 150 s.
- **Missing injections:** when about 20 % of injections are missing, no series is found in 18 of 60 records (60 s and
  150 s intervals), because of the 80 % rule.
- **Short series:** with 8 injections, 59 of 60 records are detected fully.
- **Pauses:** a pause of 3.25 intervals gives a grid with a fitted, slightly wrong interval; the injections still fall
  into windows. Three blocks separated by pauses of 6.5 intervals are not detected as a series.

**Manual series.** Use this when the series was not detected or was detected wrongly (fewer than 8 injections, large
scatter, many gaps).
1. Enter the approximate interval in the “Interval” field.
2. Press “⌖ First and last peak” and click the first and the last peak of the series.
3. The program computes:
   - number of positions = gap between the two apexes / approximate interval, rounded, + 1;
   - exact interval = gap / (positions − 1);
   - first window centre = the first apex.
4. Enter empty positions in “Skip positions”. All values can also be typed directly.

**Channel window shift.** The series windows are shared by all channels and sit at the reference channel's peak. A
compound on another channel may elute at a different point of the interval, tens of seconds earlier or later. Its
windows can then be shifted, either in the “Channel window shifts” field (`m/z: seconds`, for example `150: 35`) or with
“⌖ Channel shift” and a click on that channel's peak at the first series position.
- Positions of a shifted channel are numbered on its own grid, so the compound's peak and the reference peak of the
  same injection get the same number.
- The retention-time check and the second pass look for the reference apex in scans shifted back by the difference of
  the shifts.
- Shifted windows that fall outside the record are not placed.
- The shift is stored in the markup JSON as an optional field.

The program does not set the shift itself. It only hints, in the “Set up injection series” panel, at channels whose highest average peak
lies near the window edge or between windows. The average profile is the channel signal averaged over the series
positions on one interval around the window centre (synchronous averaging). The hint appears if two conditions hold:
- its apex is farther than (window width / 2 − 5 s) from the window centre;
- (apex − median) / (apex − minimum) of the profile is at least 0.5.

An automatic shift was tried and rejected. The highest average peak of a channel is not always the compound: it can be
an interfering peak near the window edge. Which peak is the compound is known only to the user.

## 4. Peak boundary proposal (v2)

One peak is searched in a window of at least 11 scans, and boundaries are proposed.

1. A provisional background is the straight line through the medians of the outer 15 % of the window. The steps below
   use the residual above it.
2. Noise is taken from first differences inside both window edges.
3. The residual is smoothed over 2h + 1 scans, where h is about a quarter of the width at half height (1 to 4 scans).
   The apex is the maximum of the smoothed residual.
4. The proposal is refused, with a reason, in these cases:
   - `weak`: the height is not above 6σ;
   - `edge`: the apex is in the outer 15 % of the window;
   - `narrow`: only one scan is above half height (a spike), or fewer than 4 points lie between the boundaries;
   - `open`: one side of the peak does not return to the background inside the window. If the search reaches the window
     edge and the last scans there are already at noise level, the boundary is the window edge;
   - `multi`: the window has several pronounced maxima, with a second one of at least 45 % of the height and a valley
     deeper than max(25 % of the height, 3σ). This rule is not applied when searching near an expected time;
   - `rt`: when searching near an expected time, there is no apex there;
   - `same`: the boundaries coincide with the window, so there is nothing to refine.
5. From the apex the boundary moves outwards to the noise level of the smoothed residual, max(σ, 0.1 % of the height),
   and then h + 1 scans further, so that the noise of the end point does not drive the decision. If the signal rises
   again after a minimum by more than max(4σ, 2 % of the height), the boundary goes into that minimum (the valley
   before a neighboring peak).

A proposal is “confident” when it is not refused and the new boundaries raise none of the boundary flags in section 7:
there is height above the baseline, the area is not negative, the apex is not at a boundary and no boundary is on a
slope.

**Check** (`checks/synthetic_peaks.js`): EMG peaks with σ = 3.8 s and tail τ = 0–5 s, heights from 3 to 3000 times the
noise, background drift, 36 peaks × 20 repeats per scenario. The table gives the area error with the
straight-line baseline as median [10th; 90th percentile]:

| Peak without tail, 40 s window | S/N ≥ 300 | 30–300 | 10–30 | < 10 |
|---|---|---|---|---|
| v2 | 0.0 % [−0.4; 0.4] | 0.4 % [−4.6; 4.7] | 2.8 % [−13.7; 19.0] | 5.0 % [−42; 54] |
| earlier v1 (boundary at 2 % of the height) | −3.9 % | −3.3 % | −9.8 % | −18 % |

For a tailed peak in a short window (30 s, τ = 2 s), v2 underestimates the area by about 3 %, because the window cuts
the tail. At S/N < 10, v2 refuses about a third of the peaks; this is more honest than random boundaries.

## 5. Automatic processing of a series

This runs when a file with a series is opened and “Process the file automatically on opening” is ticked.

1. **Series windows** are placed on all channels using the reference channel's grid.
2. **First pass.** Each window gets a v2 proposal. It is accepted if it is confident and its retention time is in line
   (step 3).
3. **Retention-time check.**
   - For each window the program takes the time difference between the channel apex and the reference apex in the
     same scans; this cancels most of the manual injection scatter.
   - The tolerance is max(3 s, 4 · 1.4826 · MAD of the differences).
   - A window whose difference deviates from the median by more than the tolerance is flagged “RT out of line”.
4. **Second pass.** It needs at least 5 accepted windows whose apex is within a quarter of the interval from the
   reference apex.
   - The channel delay is the median of the differences. The typical shape is the median length of the parts before
     and after the apex.
   - The expected peak time in a window that was not accepted is the reference apex plus the delay.
   - A v2 proposal that searches for the apex near the expected time is accepted if it is confident and not narrower
     than 60 % of the usual width.
   - If the peak there is weak, at the edge or absent, the window gets narrow boundaries “from the series template”:
     the expected time minus the typical part before the apex, plus the typical part after it.
5. **Template edge on a neighboring peak.** Template boundaries know nothing about neighbors and may take in the
   front or tail of another peak. To catch this, the signal is smoothed over 5 scans, with σ5 = σ·√(2/5). The program
   first finds its own apex: the maximum nearest to the expected time, found by climbing the signal no farther than
   max(2 tolerances, 6 s). Then:
   - **Own peak present.** The signal falls from the apex by more than 3σ5, reaches a valley and rises behind it by
     more than 3σ5. If another peak is behind the valley (the signal keeps rising past the window edge, or rises to at
     least its own apex), the edge moves into the valley.
   - **No own peak (blank).** Near the expected time the signal is no more than 3σ5 above the background level. Towards
     the edge it rises by more than 6σ5 above the level, and the apex of that rise is not inside the window. The edge
     moves to the last point before the rise where the signal is still at background.
   - **Not touched:** a smaller hump inside the window (a “together or apart” question, section 7), another peak with
     its apex inside the window (it might be the analyte with a retention shift), and a peak merged with a neighbor's
     front without a valley.
6. All windows remain drafts. A message after processing says how many windows got which boundaries and how many need
   attention on each channel. One “Undo” reverts everything.

**Check of edge clipping** (`checks/template_front.js`; 11 scenarios × 400 cases; background-level baseline):

| Situation | Edges moved | Area error, median: before → after |
|---|---|---|
| no neighbor | 0 of 400 | −0.1 % → −0.1 % |
| neighbor outside the template (40–60 s away) | 3 of 400 | −0.1 % → −0.1 % |
| front of a large neighbor in the window (15–30 s away, 1–20× higher) | 90 % | +283 % → −0.5 % |
| the same, own peak small | 83 % | +773 % → −1.2 % |
| tail of a large neighbor on the left | 56 % | +616 % → +113 % |
| blank, neighbor's front on the right | 67 % | area 171 % of a normal peak → +0.2 % |
| blank on a neighbor's tail on the left | 2 % | not corrected (a baseline question) |
| blank without neighbor, half on drift | 7 of 400 | area not worse |
| own peak shifted by 5–10 s | 0 of 400 | unchanged |
| hump lower than own peak inside the window | 1 of 400 | unchanged |
| peak merged with a neighbor's front | 9 % | not corrected |

An edge in a valley is a vertical drop line, so the tail of the own peak beyond the valley is lost: median −0.5 to
−1.2 %, worse than −16 to −20 % in 5 % of windows.

## 6. Area and baseline

**Area** is the sum of trapezoids between the signal and the baseline over time in seconds. Its unit is the file's
signal unit × s. Parts below the baseline are subtracted. RT is the time of the largest height above the baseline.

**Three baselines.** The baseline can be set for all windows at once or for a single window.

1. **Background level** (the default): a horizontal line with vertical boundaries (drop lines), as in usual manual
   processing. The level is the minimum of the 5-scan moving mean within ±30 s of the boundaries, plus the expected
   depth of that minimum below the mean background, D(L)·σ₅.
   - D(L) is the depth of the minimum of a 5-scan mean of white noise over L positions, in units of the mean's σ. It
     was obtained by simulation.
   - L is the number of quiet positions in the stretch (section 2). A minimum can occur only on background, not on
     peaks.
   - σ₅ is the noise of a 5-scan mean on this stretch (second differences, as in section 2), but not more than the
     channel noise.

   Without this correction the baseline would follow the lower edge of the noise and inflate weak peaks. The level of
   a single window can also be set by hand.
2. **Straight line through the boundaries:** a line between the raw points at the two boundaries. It is exact for a
   clean peak, but the area depends on the noise at those two points.
3. **Skim along the neighbor's tail** (single windows only): an exponential through the signal at the boundaries
   (5-scan means) that decays to the background level L: B(t) = L + y₁·(y₂/y₁)^((t − t₁)/(t₂ − t₁)), where y₁ and y₂ are
   the signal at the boundaries minus L. If the signal at a boundary is not above the background level, the baseline
   equals the background level. This is the standard exponential skim for a small peak on the tail or slope of a
   large one.

**Check of the background level** (`checks/synthetic_peaks.js`, v2 boundaries, 40 s window, peak without tail):

| Baseline | S/N ≥ 300 | 30–300 | 10–30 | < 10 |
|---|---|---|---|---|
| background level (mean background) | 0.0 % | −0.1 % | −0.1 % | −1.2 % |
| along the lower edge of the noise | +0.3 % | +3.0 % | +16 % | +38 % |
| straight line through the boundaries | 0.0 % | +0.4 % | +2.8 % | +5.0 % |

The background level is unbiased and, for weak peaks, more precise than the straight line: the spread is
[−5.7; 7.3] % against [−13.7; 19.0] % at S/N 10–30.

`checks/level_depth.js` uses a peak 10σ high in a ±12 s window. The area error is:
- +0.8 % with white noise;
- +3.5 % with AR(1) noise at φ = 0.5, and +14 % at φ = 0.8;
- +0.2 % with a neighboring peak 20 s away.

If another peak is nearby, the level takes in its signal. This is why there are the second pass and edge clipping
(section 5) and the “disputed baseline” flag (section 7).

The CSV records the calculation method of every window:
- `linear-endpoints/signed-trapezoid/v1` for the straight line;
- `level-dropline/signed-trapezoid/v1` for the background level;
- `exp-skim-dropline/signed-trapezoid/v1` for the skim.

## 7. Review flags

Flags change nothing by themselves. They put windows into filters, and the user decides.

**“Need attention”** collects unchecked windows that have one of these flags:
- no height above the baseline;
- area < 0;
- apex at a boundary (within one scan of it);
- boundary on a slope: widening one boundary by 2 scans changes the area by more than 10 %;
- a second maximum in the window or just beyond a boundary (below);
- RT out of line (section 5);
- the window already has a boundary proposal that differs from the current boundaries, and that proposal was refused
  or raises a flag. The window is then judged by the proposal, except for RT;
- a concentration warning: extrapolation beyond the range of the standards, or a concentration that depends strongly
  on a 2-scan boundary shift or on the second-maximum decision.

**Second maximum** is part of “Need attention” and also has its own filter.
- *In the window:* behind a valley the signal rises again by more than max(4σ, 0.5 % of the height). The hump is higher
  than 3 % of the height, and a boundary in that valley changes the area by more than 10 %.
- *Just beyond a boundary:* a hump lower than the main peak and strongly overlapped with it. The signal between the
  apexes does not fall below 10 % of the main peak or below half the hump height, the signal returns to background
  after the hump, and including the hump changes the area by more than 10 %.

The program does not know what the hump is: another compound, an isomer or a split peak. Therefore the buttons
“Integrate together” and “Integrate separately” apply one decision to all such windows of a channel.

**Disputed baseline** is information only and has its own filter. It is raised when the areas with the background level
and with the straight line differ by more than 20 % of the larger magnitude and by more than 10·σ·W (σ is the channel
noise, section 2; W is the window duration). The hint looks at the signal beyond the higher boundary, up to 30 s
outwards:
- the signal drops to background at once (the window cuts its own peak) → background level;
- the boundary is in a valley next to a symmetric neighbor → background level;
- the neighbor has a long tail towards the window (asymmetry at half height above 1.25) → skim;
- the signal does not return to background: a linear rise (drift) → straight line, a convex one (a large peak decaying)
  → skim;
- if the area with the suggested baseline is ≤ 0, there is no hint.

**Check** (`checks/base_dispute.js`; 11 scenarios with known area):
- on a flat background there are no false flags (0 of 780);
- the hint points to the best of the three baselines in these shares of cases:

  | Situation | Correct hint |
  |---|---|
  | drift | 97 % |
  | cut edge | 100 % |
  | valley between comparable peaks | 98 % |
  | slope of a large neighbor | 95 % |
  | small peak on a tail | 91 % |
  | mixed set | 76 % |
  | peak higher than a tailing neighbor | 56 % |
  | cut window on drift | 53 % |

- small peak on a neighbor's tail: skim −15 % (median; worse than −33 % in 5 % of windows), background level +81 %,
  straight line −71 %.

## 8. Single injections (files without a series)

If a file has no series (a standard, a single sample), peaks are searched over the whole record of each channel.

1. **Background:** a morphological opening of the smoothed signal (moving minimum, then maximum), then smoothed. It
   passes under narrow peaks and follows slow drift. The first pass uses a 30 s window, the second max(10 s, 4 widths
   at half height of the highest peak).
2. **Peaks:** a local maximum of the residual above 10σ. It must stand out from the neighboring valleys by at least
   max(5σ, 2 % of its height) and be at least 0.5 % of the highest peak of the channel. At most the 10 highest peaks per
   channel are kept. All thresholds can be changed in the “Find peaks in the record” panel.
3. **Boundaries:** the same v2 proposal in a window of 5 half-widths to the left and 8 to the right, never past the
   valley to the next found peak. Without a proposal, the boundary follows the residual down to noise level or to a
   valley.
4. **Chord check:** the peak must also stand out above the chord between its boundaries. This removes humps on the
   convex decay of a large peak.

The **file summary** matches peaks of one channel across files by retention time (default tolerance 0.1 min). A peak
joins the nearest group that does not yet contain its file.

**Check** (`checks/single_injection.js`: 600 synthetic records with 1–8 peaks, drift and a baseline wave). The program
found 688 of 718 and 709 of 742 prominent resolved peaks, with no false peaks. Missed peaks are mostly below 0.5 % of
the highest peak.

## 9. Samples and kinetics

- **Samples.** The series is divided into samples (groups of positions). By default, samples are proposed from codes
  in the file name if there are any; otherwise the whole series is one sample. The user edits the division in the
  “Sample kinetics…” dialog.
- **Time and dilution.** By default the time of a point follows the schedule: (position − first position of the sample)
  × interval. Exact reaction times and dilution factors can be entered per position, also by pasting a column from a
  spreadsheet. The area is multiplied by the dilution.
- **Models:**
  - Exponential to a plateau, y = A∞ + (A₀ − A∞)·e^(−k·t). It describes both decay and accumulation. For a given k the
    other parameters are linear. k is searched on a grid of 400 log-spaced values and refined by golden-section search.
    Standard errors come from the Jacobian at the optimum. If k ends at the edge of the search range, the exponential
    is not determined, and the program explains why.
  - Straight line (initial rate), least squares.
- **Intermediates.** An intermediate (rise and fall) is recognized and reported, but not fitted.
- **Fitting.** Click the measurement or its residual to exclude it from the fit or to restore it.
  The display scales the residual strip symmetrically around zero using all points with a defined fit, including
  excluded observations. This keeps outliers visible. Hollow symbols mark exclusions. Only included points enter
  the fit. The readout shows the observed value and the signed residual (observed minus predicted).
- **Replicates.** The replicate mean is given as mean ± SD, with a check of whether the scatter agrees with the fit
  errors: χ² = Σ((v − v̄w)/se)², p = Q(χ²; n − 1).

## 10. Calibration and concentrations

**Models** (area as a function of concentration C):
- power, A = p1·C^p2, fitted by least squares in ln–ln;
- straight line, A = a·C + b, unweighted or weighted by 1/C or 1/C²;
- relative response: a compound without its own standard uses the model of a “parent” compound with a factor k.

The “auto” model is the one with the smaller median |RE| when the standards are back-calculated.

**Sources of standards:**
- a table pasted from a spreadsheet;
- an .xlsx file (read by the program itself, without external libraries);
- the CDF of a series of standards: the user enters the concentrations of the series positions, and the areas come from
  the windows.

**Per-sample scheme** (every step is optional):
1. Crosstalk correction: area − f × area of a source channel in the same sample.
2. Blank: the first position of a sample (t = 0) is subtracted for the selected compounds. Areas do not go below zero.
3. Response factor: the substrate area at the first position is divided by the area that its known initial
   concentration would give, and all areas of the sample are divided by this factor.
4. Concentration from the model × dilution.
5. Mass balance: the sum of the determined compounds of a sample is scaled to a given total.

**Warnings:**
- an area outside the range of the standards' areas (extrapolation);
- “calibration imprecise”: the median |RE| of the standards exceeds 15 %, by analogy with the usual ±15 % acceptance
  in bioanalytical method validation;
- an area ≤ 0 gives concentration 0. If nothing remains after blank subtraction, the sample gets the warning “area not
  above blank”.

A concentration is just another way of showing the area: the area itself does not change. The calibration tests use
invented compounds and constants (`tests/test_concentrations.js`, `tests/test_tables.js`, `tests/test_interface.js`).
Calibration from CDF standards was also tried on private standard series. At low concentrations, small peaks on a high
background depend strongly on the choice of baseline and boundaries, and the areas can differ from manual processing
by large factors. Treat low calibration levels with particular care.

## 11. Markup, CSV, draft, overlay

The strip below the main trace shows the whole active channel. For each horizontal bin, the display keeps
the minimum and maximum in acquisition order. The shaded viewport follows actual scan times. Panning,
zooming and queue navigation do not change signed areas or mark windows as checked. An enlarged window
can be adjusted by dragging its top handles. Time fields are in seconds, while the horizontal axis is in minutes.

- **Markup:** JSON `ChromatoLab/manual-peaks`, version 2. It stores windows (channel, boundaries in scans, status,
  origin, baseline), samples and calibration. New fields are optional and validated when read, so older files still
  open.
- **CSV:** one row per window. It contains:
  - boundaries in scans and seconds, RT, height and area with units;
  - calculation method and baseline level;
  - status, origin of the boundaries and flags;
  - sample and time, concentration and how it was obtained.
- **Localized data exchange.** Area, summary and kinetics CSV use UTF-8 with BOM, semicolons and
  double-quoted fields. Set the decimal separator to a point for EN or a comma for DE/RU. Choose
  the matching import locale in Excel. The export language changes headers and status text. Method
  identifiers and equations remain stable. Area uses seconds even when the time axis uses minutes.
  a.u. denotes arbitrary units. Instrument units are retained. µM, nM, mM and mg/L are display
  equivalents of the corresponding Russian units, with no numerical conversion.
- **Calibration.** Copy coefficients as tab-separated text. Paste into the calibration table to reuse
  models, reference compounds, blank flags and the common unit. This table does not store a full
  project. Preserve JSON and the original CDF for reproducibility. Use the tab-separated example
  in the input field for standards. Supply a common unit across all compounds.
- **JSON.** Version 2 has optional autoLabel and autoCode flags for generated labels and sample codes.
  Without a flag, even a label that resembles an automatic label is treated as user data.
- **Draft:** saved in this browser on this computer (localStorage) about one second after each change. When the same
  CDF is opened again, the program offers to restore it. A draft does not replace the markup file.
- **Overlay:** other channels or files can be overlaid on the chart. This is only a view and does not change areas or
  markup.
- **Window statuses:** “Draft”, “Checked”, “Manual”, “Expected background”. Windows marked “Expected background”
  are left out of kinetics and concentrations.

## 12. Validation summary

| What | How | Where |
|---|---|---|
| CDF import | the browser reader is compared with SciPy on synthetic files, including rejected malformed files | `tests/test_cdf.py`, `tests/test_import.py` |
| Boundaries and baselines | synthetic EMG peaks with known area, noise, drift and tails | `checks/synthetic_peaks.js`, `checks/level_depth.js` |
| Disputed baseline and its hint | 11 synthetic scenarios with known area | `checks/base_dispute.js` |
| Template edge clipping | 11 synthetic scenarios × 400 cases | `checks/template_front.js` |
| Series detection | 38 synthetic scenarios × 60 records | `checks/series_detection.js` |
| Single injections, false series | 600 + 1500 synthetic records | `checks/single_injection.js` |
| Whole workflow | the synthetic example with known areas and rate constant | `tests/test_example.js`, `tests/test_interface.js` |
| Interface translation | dictionary completeness and the messages the main window writes | `tests/test_i18n.js` |
| Reproducible build | the page in the repository is byte-identical to a build of the sources | `tests/test_build.py` |

**Real data.** The heuristic thresholds were developed using synthetic examples and explored on private laboratory
series (one laboratory, one instrument, Shimadzu LabSolutions SIM export). Manual processing served as a development
comparison, not as an independent reference. No accuracy claim is made for real data. These data are not published.

## 13. Limitations

**Data and format**
- Only SIM CDF with one set of m/z for the whole file. Full scan, mzML and other formats are not supported.
- Files were tested from only one instrument software (Shimadzu LabSolutions export) and from SciPy.

**Accuracy and validation**
- There is no independent reference on real data, and no accuracy is claimed for real peaks. Manual processing by the
  laboratory is one possible answer, not the truth.
- The heuristic thresholds were developed using synthetic examples and explored on private laboratory series. Manual processing served as a development comparison, not as an independent reference. No accuracy claim is made for real data.
- **Correlated noise.** Strongly correlated noise makes the channel noise (section 2) too low: by 37 % at AR(1)
  φ = 0.8. The background level then lies 0.5σ₅ below the background, and the area of a weak peak (height 10σ) is about
  14 % too high. Real noise is usually correlated to some degree; how strongly in a given dataset is not measured.
- **Short background gaps.** If background gaps between peaks are shorter than about 15 scans, the channel noise rests
  on one or two stretches (usually the start and end of the record) and scatters by ±20–25 %.
- **Dense weak peaks.** When small peaks follow each other every 30 s and do not stand out from the noise as peaks,
  part of the “quiet” positions lie on their humps. The background level is then too high, and the area of a weak peak
  (S/N < 10) is 10–18 % too low.
- **Tailed weak peaks.** For tailed peaks (τ = 5 s) at S/N < 10, the v2 boundaries cut the tail, and the area is 5–10 %
  too low.
- **Drift.** Strong drift within ±30 s shifts the background level.

**Overlapping peaks**
- There is no deconvolution of overlapping peaks (no shape fitting, no Gaussian decomposition). For strong overlap no
  baseline is exact.
- The tail skim assumes an exponential tail of the neighbor. For a small peak high on the tail it underestimates the
  area. If the tail decays to a different level, the level must be set by hand.
- Edge clipping works only for narrow template boundaries. These cases are not corrected:
  - a peak merged with a neighbor's front without a valley;
  - a blank on a neighbor's tail;
  - windows left with the series window as boundaries;
  - another peak with its apex inside the window.

**Series, kinetics and concentrations**
- **Series size.** A series is detected automatically only with 8 or more injections at an equal interval. Shorter
  series are set by hand (“⌖ First and last peak”). The second pass needs at least 5 accepted windows on a channel.
- **Injection scatter.** Scatter of more than 3–4 s at a 1 min interval is not always detected (section 3). When about
  20 % of injections are missing, the series is not found in about a third of the records.
- **One grid per file.**
  - A pause that is not a whole number of intervals gives a grid with a fitted interval that is about 1.5 % off.
  - A recording made of several blocks separated by pauses of several intervals is not detected as a series. The file
    is then treated as a record without a series, or the series is found in one block only. Such blocks are marked one
    by one by hand.
- **Reference channel.** It is chosen by the regularity of its peaks, not by compound. If compounds of one file elute
  at different points of the interval, the windows of the other channels must be shifted (“⌖ Channel shift”). The hint
  appears only when the compound is the highest average peak of the channel.
- **Window width** is shared by all channels. If a channel has two peaks closer than the window width (an interfering
  peak and the compound), a window shift does not separate them; the peak has to be chosen with the second-maximum
  flag.
- **Kinetics time.** By default, time in kinetics follows the series schedule, not the actual reaction time.
- **Calibration and m/z.** In calibration a compound is tied to an m/z channel. Two compounds on one m/z with different
  retention times need manual markup (there is no method template with expected times yet).
- **Model fitting.** It fails only when the area does not grow with concentration according to the sign of the slope.
  A channel whose area does not depend on concentration (for example, an internal standard in a standard series) gets
  a power model with an exponent near zero, and back-calculation with it is meaningless. Such a channel's calibration
  table and every concentration are flagged (“points fit the model poorly”, “calibration imprecise”); delete the model
  of this channel.
- **Per-sample scheme.** The scheme (blank, response factor, mass balance) is one particular procedure. It is used
  only when switched on explicitly.

**Interface and platforms**
- **Languages.** English and German cover common workflows. Rare composite diagnostics may retain Russian fragments. Code comments are in English.
- **Platforms.** Safari on macOS was used for this candidate; the release checks added headless Chromium on Linux.
  See docs/TESTING.md for coverage.
- **Drafts.** A draft lives in the browser's localStorage. Clearing site data removes it, so save the markup file.

## 14. Synthetic example and reproducing the checks

**Open example** feeds a byte-identical copy of the bundled synthetic CDF to the regular browser reader.
The preview shows channel 144. The initial annotation and user-record arrays are empty.

**Example series.** `example/example_series_S-1_S-2.CDF` is a synthetic series created by `tests/example_series.py`
(SciPy, fixed seed). With NumPy 2.4 the script recreates the file byte for byte. It has 29 injections 60 s apart, a 1 s scan step and
five SIM channels. Position 15 is empty: it is the border between samples S-1 and S-2.

| m/z | What is on the channel | Difficulty |
|---|---|---|
| 130 | internal standard, constant area | none (reference channel) |
| 144 | substrate: decay to a plateau, k = 0.2 min⁻¹ | none |
| 158 | product: accumulation, zero at the first point of each sample; a neighboring peak 20 s later | blank and neighbor in the window |
| 172 | weak intermediate (signal-to-noise 3–40) | noise |
| 186 | small peak on the tail of a large peak from the previous injection | tail under the peak |

Peaks are exponentially modified Gaussians with known area. Injection times are scattered by ±2 s and volumes by ±1 %.
The background has drift and white noise. The true areas are in `tests/example_series.truth.json`.

With automatic processing on open and the background-level baseline, the current version gives the following results.
`tests/test_example.js` checks these numbers.
- **Standard and substrate:** area error below 1 %; substrate k = 0.20 and 0.19 min⁻¹ in the two samples.
- **Product:** median area error 0.7 %, largest 6 %; k underestimated by 3–4 %.
- **Weak channel:** median area error 2.5 %.
- **Channel 186:**
  - Windows with refined boundaries are 17–25 % too high, because the background level passes under the neighbor's
    tail. They are flagged “Disputed baseline” with the hint “skim along neighbor’s tail”; the skim gives −5 to −23 %.
  - The other windows, except the first position, keep the wide series window with the tail and are 50–290 % too high.

Every window with an error above 20 % carries a review flag.

**Reproducing.** From the repository root, with Python 3 (NumPy and SciPy for the import tests) and Node.js; the
versions used are listed in docs/TESTING.md:

```sh
python3 -B app/chromatolab.py -o ChromatoLab.html --date 2026-12-13
python3 -B -m unittest discover -s tests
node --test tests/test_*.js
node checks/synthetic_peaks.js all     # boundaries and baselines on peaks with known area (~2 s)
node checks/level_depth.js             # channel noise and background level: white and correlated noise (~20 s)
node checks/base_dispute.js            # disputed baseline and the three baselines (~2 s)
node checks/template_front.js          # template edge clipping at a neighboring peak (~2 s)
node checks/single_injection.js        # false series and single-peak search (~10 s)
node checks/series_detection.js        # series detection: intervals, scatter, gaps, pauses (~1.5 min)
```

The JavaScript tests run the built page, so rebuild it after changing the code. The checks print a report in English.
The last report of each check is stored next to it as `checks/<name>.result.txt`. The reports are deterministic: the
same code gives the same numbers, except for the date in the first line.
