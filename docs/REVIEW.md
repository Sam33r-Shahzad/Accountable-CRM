# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what the spec and the current change's `plan.md` say, with nothing missing and nothing extra. The spec is `docs/spec.md`, the summary and index, and the area files in `docs/specs/` that the change touches.
- **Described by the spec:** flag any code whose behavior `docs/spec.md` and its area files in `docs/specs/` don't describe, whether it's new in this change or was already there. Either the spec gets updated or the code goes.
- **Spec kept up to date:** each area file the change affects is updated in the same change, and `docs/spec.md` too when the summary or the index changes. Flag an area file the change should have updated and didn't, an area file missing from the index, and an index entry with no file.
- **Coding standards:** the change follows `docs/STANDARDS.md`: naming, comments and dead code, simplicity, error handling and tests.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
