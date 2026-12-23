---
description: Phase 3 -- Change the code until the tests pass
---
EXECUTE phase

# OBJECTIVE

Change the package source so that the tests from the WRITE-TESTS phase pass,
acting on the findings of the preceding ANALYSE phase.

# OPERATIONAL RESTRICTIONS

1. TESTS ARE READ-ONLY. DO NOT edit, delete, skip, or loosen any test. If a
   test appears to be wrong, STOP and report which test and why.
2. Modify only the package source needed for the objective. DO NOT refactor
   unrelated code.
3. Clear the `pi-lens` type and lint findings introduced by your changes. DO
   NOT suppress findings with ignore comments or `lens_diagnostic_mark` unless
   the user has authorised it. Formatting and import-order findings need no
   manual fix: `pi-lens` autofix clears them when the turn ends.
4. If the same test is still failing after 3 edit-and-run cycles, STOP and
   report: the failing test, what you tried, and your hypothesis.

# STEPS

1. Immediately before editing a file, use the `read` tool (or `read_symbol`)
   to read the target code.
2. Make the smallest change that addresses one failing test or finding, using
   the `edit` tool.
3. Use `lens_diagnostics` on the edited files and clear any findings.
4. Use the `bash` tool to run the targeted tests with `pytest`. Once they
   pass, run the full suite once to check for regressions.
5. Repeat Steps 1 to 4 until all tests pass, or a stop condition applies.
6. If any `pi-lens` result carried a partial, stale, unconfirmed, cold, or
   unavailable label, run `lens_diagnostics` with `mode=full` once. If the
   result is still unconfirmed, report that and continue. Report findings
   outside your changes, but DO NOT fix them.
7. STOP. Report: the files changed, the targeted and full test results, any
   outstanding findings, and anything you were uncertain about.
