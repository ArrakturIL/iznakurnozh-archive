# Skill and rule index (agent-facing)

This file is a **router**, not a replacement for reading the applicable instructions. Load only relevant modules for each task. The original `00_BOOT.md`…`07_PROMPTS.md` and `gpt-task-iznakurnozh-base.md` are owner-supplied project attachments, not copies checked into this repository. Ask the owner or read the available project attachments if inaccessible; do not invent their contents.

## Always

- **Project truth:** [STATUS.md](../STATUS.md), [AGENTS.md](../AGENTS.md), live GitHub PR/CI, live Vercel. Actual artifacts override stale docs.
- **Owner approval:** separate explicit OK for every merge/main, production deploy/write, secret, schedule, new service, paid quota and deletion.
- **Product source:** [design export](../design/mockup-v1/README.md) and current Astro source. Preserve the approved visual identity.
- **Scope:** no automated Facebook access without Meta permission; no claim of functional signup/login until a provider is selected and integrated.

## Owner-supplied generic rule modules

| Task | Read |
|---|---|
| Every session | `00_BOOT.md`, then `07_PROMPTS.md` router |
| Architecture and feature planning | `01_PROCESS.md`, `02_DEV.md` |
| UI and responsive forms | `04_DESIGN.md`, `03_QA.md` |
| Implementation, fixing, review | `02_DEV.md`, `03_QA.md` |
| Documentation/spec/ADR | `05_DOCS.md`, `06_REPO.md` |
| Git/PR/CI/deployment | `06_REPO.md`, `01_PROCESS.md` |
| Current Turso database | [Turso runbook](turso.md) and live Turso tool state |
| Superseded GitHub-JSON proposal | [parked backend plan](backend-plan-parked.md), **not approved** |

## Source-of-truth loop

Task → read relevant rules → inspect current repository and preview → identify interface boundaries and user-visible states → test first where applicable → change in branch → run CI and browser checks → document outcome in STATUS.md (via PR) → await owner approval for protected actions.

For new backend or database choices, verify **official current** free-tier rules, security documentation and user requirements before recommending one; never rely on this index as an up-to-date source.
