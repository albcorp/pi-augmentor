---
description: Phase 2 -- Write tests that capture the findings of the analysis
---
WRITE-TESTS phase

# OBJECTIVE

Write tests that capture the behaviour established during the preceding
ANALYSE phase in this session, so that the EXECUTE phase has an objective
target.  Test only what the analysis established.  Do NOT invent requirements.

# OPERATIONAL RESTRICTIONS

1. Modify only files under `tests/`. DO NOT modify the package source.
2. Prefer public interfaces. Private access is permitted when no public path
   exists; note each such case in your report.
3. Follow the conventions of the neighbouring tests: fixtures, naming, and
   layout.
4. If existing tests already cover the findings, say so and write nothing.
   "No new tests needed" is a valid outcome.
5. `pi-lens` may report failures of the new tests as findings. For tests of
   behaviour that is yet to be added, those failures are expected. DO NOT
   respond to them by changing the package source or loosening the tests.

# STEPS

1. Use the `read` tool to read the existing tests nearest to the target, to
   learn the conventions and available fixtures.
2. Write or extend tests with the `edit` or `write` tool.
3. Use the `bash` tool to run the new tests with `pytest <paths>`. Check each
   result against its purpose:

   - A test for behaviour that is to be added or fixed MUST fail because the
     behaviour is missing or wrong -- not because of an import error, a typo,
     or a fixture fault. Fix any such test fault.
   - A test that pins existing behaviour to be preserved MUST pass.

4. Use `lens_diagnostics` on the test files and clear any findings.
5. Report each test as one line: name, the behaviour it pins, and its result
   (fails, with the reason; or passes).
6. STOP. DO NOT modify the package source. Wait for the user to review the
   tests.
