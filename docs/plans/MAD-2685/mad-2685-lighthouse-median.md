# MAD-2685 (follow-up) — Lighthouse takes the median of three runs

## Files
- lighthouserc.cjs
- docs/plans/MAD-2685/mad-2685-lighthouse-median.md

## Where the rules live
- The gate rule (all four categories >= 0.95 on every page) stays in `lighthouserc.cjs`. Only how runs are aggregated changes.

## Variation points
- none — no family of variants is touched

## Order of work
1. `numberOfRuns: 3` and `aggregationMethod: "median"` on each category assertion. One stage.

## Risks
- The CI job takes longer, about 3× the Lighthouse step. Measure it on the PR run.
- A real regression on one of three runs no longer fails the gate. It fails when it shows in 2 of 3, which is what a real regression does.

## Proof
- The PR's "Build, gates, Lighthouse" job passes with 3 runs per page, and its log shows 3 results per URL.

## Grill log
- Q: Why median and not the LHCI default? — A: The default is `optimistic` (the best run), which would hide real regressions — Changed: aggregationMethod set explicitly
- Q: Why not lower the threshold? — A: Measured noise: on main, /blog/ scored 0.92–1.0 over 5 local runs, and PR #6 failed with 0.89 and then passed on a rerun of the same code. The variance comes from one run per page, not from the threshold — Changed: nothing
- Closed: 2026-12-02 — self-approved (CI config only; no tripwire)
