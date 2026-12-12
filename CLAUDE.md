@AGENTS.md

## Commands

- `pnpm dev`: run the app at http://localhost:3000
- `pnpm test`: run the audit module tests (`pnpm test:coverage` for coverage)
- `pnpm typecheck`, `pnpm lint`, `pnpm build`

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature-slug>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage roles (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
