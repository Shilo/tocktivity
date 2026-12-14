# Writing AGENTS.md

`AGENTS.md` is read by every coding agent at the start of every session (Codex directly; Claude through `CLAUDE.md`,
which is only `@AGENTS.md`). Each line costs tokens on every task, so it holds what an agent cannot work out for
itself and nothing else.

## What belongs

- The project description at the top: the product, the ideas that carry it, the quality bar. It stays complete,
  because it is the only context for judgment calls.
- Facts the repository does not show: that end-to-end tests run against `dist/`, which port a script expects, why
  home must stay empty of everything but timers, which two files must change together.
- Commands whose exact syntax matters or is easy to get wrong.
- Rules that counter known agent failure modes (below).
- One pointer per deeper document an agent needs at a specific moment.

## What does not

- Anything an agent can find in one cheap step: versions in `package.json`, directory names that explain
  themselves, the list of documents that [`README.md`](README.md) already indexes.
- Tours of the repository. The layout is in [`development.md`](development.md).
- Progress notes, history and dates. They go stale; use commits, [`decisions.md`](decisions.md) and
  [`git-history.md`](git-history.md).
- A second instruction file. Every instruction lives in `AGENTS.md` so every agent sees it; label a tool-specific
  note in place ("Codex: …").
- Rules for one person's machine. Those belong in that person's own agent settings.

## Rules that counter agent failure modes

| Failure | Rule in AGENTS.md |
|---|---|
| Silent wrong assumptions, agreeing to please | Think before coding |
| Over-engineering, speculative options | KISS and YAGNI |
| Adding a backend, analytics or a "quick" network call | Keep the app client-side |
| A schema change that strands saved data | Never risk saved data |
| Steps without a success check | Goal-driven |
| Patching the reported path only | Fix the root cause |
| Drive-by refactors and restyling | Stay in scope |
| Reverting or committing someone else's edits | Never touch changes you did not make |
| Silent catch, placeholder data | Surface errors |
| Editing tests to get green | Never weaken a test just to pass |
| Leftover dead code | Delete code your change makes dead |
| Claiming checks that were not run | Report what you verified, failed and skipped |
| Decisions that exist only in a chat | Record material decisions in `decisions.md` |

When a new failure repeats, add one rule for it. When a rule never matters, remove it. Prefer a check (the type
checker, a test, `scripts/a11y.mjs`, `scripts/perf.mjs`) over prose whenever a check can do the job.

## Wording

- One line per rule, imperative and concrete. Name the exception when the codebase has one.
- Keep a fact in one place. If a value lives in a file, point to the file.
- Do not let two rules pull against each other.

## Editing checklist

1. Cut a line only if an agent can recover it in one cheap step; otherwise keep it.
2. Check that every path, command and port in the file still exists and works.
3. Search for anything that points at the line you change (code comments, other documents).
4. Commit the change with any files it refers to, so a clean checkout matches the text.
