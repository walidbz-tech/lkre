@AGENTS.md

# Spec-driven development

This project is spec-driven. The process, conventions and spec index are in `docs/specs/README.md`; current business rules and their IDs are in `docs/REFERENCE.md`. Both are written in French.

- Before changing behaviour, a business rule, the data model or the API, create `docs/specs/NNN-short-name/` from `docs/specs/_template/`. The README lists what does not need a spec.
- Stop for the user's explicit approval after `spec.md`, and again after `plan.md`. Do not write application code before both are approved. Never mark a spec as approved or fill in a decision yourself.
- Write the failing test first, and start its name with the spec and criterion, e.g. `001/AC-1`.
- If implementation shows the spec is wrong or incomplete, stop, update the spec and get it approved again.
- A spec is delivered only when every criterion has evidence in `tasks.md`, `npm run check` passes, and `docs/REFERENCE.md` and the spec index are updated.
