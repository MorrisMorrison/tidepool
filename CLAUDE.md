# Tidepool

A public, self-running toy ecosystem. Read `docs/design.md` first.

## Rules

- **Never hand-edit or regenerate `data/`.** The pool is not rerolled or rescued. Only the
  nightly workflow writes it. (`--found` refuses to run when a world exists.)
- `src/` must stay deterministic across Node and browsers: no `Math.random`, trigonometry,
  `pow`, `hypot`, `**` or clock. `test/world.test.js` enforces this.
- Never run or preview the real pool's future to judge a rule change. Tune with
  `scripts/soak.js`, which uses other seeds. A rehearsal of `--found` on 19 December 2026 reused
  the real seed by accident: in any throwaway copy, change the seed as well as the date.
- No dependencies.
- `state.json` must stay loadable: give any new state field a default for existing worlds.

## Commands

`node --test` · `node scripts/soak.js [days] [seeds]` · `node scripts/build-site.js`

## Workflow

Issue, branch, pull request. The nightly job commits to `main`, so pull before branching and
never include `data/` changes in a pull request.
