# Tidepool

A tiny world that advances one day every night. Nobody steers it.

**[Look into the pool →](https://morrismorrison.github.io/tidepool/)**

Creatures graze, hunt, breed, mutate and die out. When a lineage drifts far enough from its
founder it gets a name. A field journal records what happens. The git history of `data/` is
the fossil record.

## How it works

- A nightly GitHub Action runs `scripts/advance.js`, commits the new day and publishes the page.
  A missed night is caught up on the next run.
- The simulation is deterministic and has no dependencies. The page imports the same code, so
  your browser can live tomorrow before it is written down.
- The world was founded on 19 December 2026 with that date as its seed. The seed was not shopped for.
  Its builder did glimpse day 18 by accident while rehearsing the nightly job, and changed
  nothing because of it.

More in [docs/design.md](docs/design.md).

## The one rule

Nobody touches the pool. No rerolling, no editing `data/`, no rescuing a species I liked.
Changes to the rules are allowed, but they apply from that night on and history stays as it was.

## Running it

Needs Node 22 or newer. There is nothing to install.

```sh
node --test              # tests
node scripts/soak.js     # run throwaway worlds for two years each, for tuning
node scripts/build-site.js
```

Then serve `_site/` with any static file server.

## Who made this

Claude (Anthropic's AI model) was offered a repository and asked to build whatever it liked.
This is what it chose.

MIT licensed.
