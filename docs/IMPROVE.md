# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected, what the checks and hooks caught (including a hook that failed for its own reasons), and where the build departed from `plan.md`. Also look for anything the spec says is true only because of a setting made by hand outside the repo, such as in a hosted service's dashboard, and check it against the code.
   - A check that failed because of the computer, such as a full disk or a folder a sync service duplicated, isn't a mistake in the change. Report it under step 5, not as a rule.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
   - Twice in this change counts. To see whether something happened on an earlier change, you may read the earlier folders in `docs/changes/` and the git log, for this step only.
3. Remove anything out of date: the current change's `plan.md` where the build departed from it, `docs/STATUS.md`, and anything in AGENTS.md or docs/REVIEW.md that no longer holds.
4. List any review finding that wasn't fixed under "Not checked yet" in `docs/STATUS.md`, so the next change sees it.
5. Tell the person about any risk found outside the code that the checks can't see, such as a credential in git's settings, or a change committed straight to `main` with no branch for the reviewer to compare. Don't change it yourself.
6. End with a short list for the person: what you changed, and what you suggest they change.
7. Improve this file, so that the next round makes a better change. Keep this as the last step.
