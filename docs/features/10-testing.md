# F10. Test Management

## Data

`test_cases`, `test_runs`, `test_results`.

Priority Critical/High/Medium/Low. Type Functional, Regression, Integration, Performance, Security, Usability, Smoke, Other. Automation Manual, PlannedForAutomation, Automated. Environment Development, QC (default), UAT, Staging, Production. Result Passed, Failed, Blocked, Skipped. Run status Active, Completed, Aborted.

## API (`/api/projects/:projectId`)

`GET/POST/PUT/DELETE /test-cases[/:id]`, `GET/POST/PUT/DELETE /test-runs[/:id]?status`, `GET/POST /test-results`, `DELETE /test-results/:id`. Creating cases and runs needs feature `Testing`.

## Rules

- "A test case needs a title." (max 500), preconditions <= 4000, steps action and expected <= 2000, "Estimated minutes must be more than 0."
- Linked work item must exist in the same project: "A test case can only cover a work item in the same project."
- "A test run needs a name." (max 300); sprint must be in the project.
- Results are append only. `execution_sequence` = max+1 per case (unique index, retry). Never store "last result" on the case.
- "A result must say which test case was executed.", "Duration cannot be negative.", "An execution cannot finish before it started."; linked bug must be a Bug in the project.
- Blocked and Skipped are not failures; pass rates divide by executed (Passed + Failed). Never executed shows "Not run". Run totals are computed, not stored.
- Deleting a run detaches its results; deleting a case hides its results.
- `project_id` and `sprint_id` are copied onto results for filtering.

## Frontend

**Tests** tab: cases (filters, dialog with step editor), runs (dialog, progress), record result dialog (pass, fail, block, skip, create bug), history. Blocked amber, skipped grey, never red. Work item page lists covering cases.

## Tests

Sequence under concurrency; cross-project guards; detach and hide behaviour.
