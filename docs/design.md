# Design

Tidepool is a small ecosystem that advances one day every night. Nobody steers it.

## Rules of the project

1. **Nobody intervenes.** Once day 0 is committed, the world is only changed by its own rules.
   No rerolling a bad outcome, no hand-editing `data/`.
2. **Deterministic.** The same state always produces the same next day, in Node and in any browser.
   The simulation therefore uses only `+ - * /`, `Math.sqrt`, `Math.floor/round/abs/min/max/imul`.
   `Math.random`, `Math.sin`, `Math.pow`, `Math.hypot`, `**` and the clock are banned in `src/`
   (a test enforces it).
3. **No dependencies, no services.** Plain ES modules, `node --test`, a static page.

## The world

- A 120 × 80 pool. A grid of algae cells sits over a depth map made from the seed.
- The tide rises and falls once a day. Its range swells and shrinks over 15 days
  (spring and neap tides). Exposed cells grow less and are hard on whoever is stuck there.
- Seasons follow the real calendar: day 0 is in December.
- Weather: storms, heat spells, algae blooms.

## Creatures

Each one has a genome: size, speed, sense, diet (0 = algae, 1 = flesh), shell, brood and hue.
There are no fixed "grazer" or "hunter" classes. Hunting is something a lineage can drift into.
Every trait costs energy, so nothing can be best at everything.

## Species

A species is defined by its founder's genome. A child that has drifted too far from it either
joins a closer living species or founds a new one. A new species is only written into the journal
once it has enough members to matter. Names are two-part: relatives share the first word.

## The open sea

A tide pool is not closed. Now and then a wave washes a stranger in, and more often when the pool
is nearly empty. This is what keeps a collapse from being the end of the story.

## Files

| Path | What it is |
| --- | --- |
| `src/` | The simulation, shared by the nightly job and the web page |
| `data/state.json` | The whole world at the end of the latest day |
| `data/history.json` | One row of counts per day |
| `data/journal.json` | Every journal entry |
| `web/` | The page |
| `scripts/` | Advance a day, soak-test, build the site |

The git history of `data/` is the fossil record.

## The page shows tomorrow

Because the simulation is deterministic, the page loads tonight's state and runs the next day live
in your browser. What you watch is what the nightly job will write down.
