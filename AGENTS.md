# Agent Instructions

## Commands
| Task | Command |
|------|---------|
| Check every data file (0 FAIL before any commit) | `node scripts/validate-data.mjs` |
| Build CSS, version, SEO pages, service-worker list | `npm run build` |
| Regenerate `src/data/roms.js` | `node scripts/roms/gen-roms.mjs` |
| Serve locally | `npx http-server -p 8765 -s -c-1 .` |

## External References
| Need | File |
|------|------|
| Data shapes and source rules | `docs/data-schema.md` |
| Data rules, build and deploy | `README.md` (Data and sources; Build and deploy) |
| Per-maker verification logs | `docs/verification/` |
| Planned work | `docs/roadmap.md` |

## Key Conventions
- A push to `main` deploys the live site (paulczy.com/retro-bench). Push only when asked.
- Every fact cites a primary source. Unproven facts get `verify: true`; disagreeing sources get a `conflict` note.
- Never reuse or cite Classic Repair Toolbox or Commodore Repair Toolbox content.
- US English spelling; document titles and proper names stay verbatim.
- `src/data/roms.js` is generated: change `scripts/roms/gen-roms.mjs`, then regenerate.
- Local testing: unregister the service worker and clear caches first, or the browser serves old code.
- No continuously running CSS animations (pulse, shimmer, spinners). The update notice is the one exception.
- Commits carry no AI author, co-author or "Generated with" lines.

## What's New
`src/data/whatsnew.js` feeds the dialog shown once after an update and the What's new section on the More page.

- Add or extend an entry in the same commit as a change a user would notice:
  - a new feature, page, sheet or machine;
  - a major fix to something that was broken;
  - a correction to data someone may have used at the bench (a pin, voltage, reading, part or designator).
- Do not add: layout or style tweaks, refactors, tooling, validator or doc changes, small UI polish.
- One release per day (`date: 'YYYY-MM-DD'`), newest first. Same-day changes join that day's release.
- At most 3 items per release; merge related changes into one item.
- Item: a title of 6 words or fewer, one plain sentence for someone at the bench, and a link (`href`) when a page shows it.
