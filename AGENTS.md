# locale-atlas: notes for agents working on this repository

Locale data by country and currency, made from one `data/` folder and answering alike on the web, in Swift and on
Android: countries, currencies (three symbols each), names in ten languages, collections of countries and square,
circle-ready flags. The README is the manual and the docs at https://whitebear.io/en/oss/locale-atlas/docs are built
from it at each release tag: keep it true whenever code or data changes.

## Layout

- `data/`: the source of truth, its shapes and rules in `data/README.md`; `data/flags/` and `data/flags.json` are
  `scripts/flags.py`'s, `data/ambiguous-names.json` is `scripts/data.ts`'s, and the exceptionally reserved codes in
  `countries.json` and the countries' aliases (`data/aliases.json`, which `countryNamed` finds them by too) are edited
  by hand.
- `scripts/import.ts`: the researchers' files → `data/`. `scripts/data.ts`: checks `data/` (`--release`: no fixture,
  sources for every collection and every alias, a flag for every country) and writes every platform's copy; `scripts/golden.ts`:
  `test/golden.json`, the answers Swift and Kotlin must give too. `npm run data` runs both.
- `scripts/flags.py`: the pinned flag drawings' checkout (README, Develop) → `data/flags/`, cropping each flag (`CROP`)
  and, where a drawing is not the flag in force, drawing it from its law (`DRAWN`) or setting its law's colours
  (`RECOLOUR`), with Martinique as France's tricolour (`FLOWN`), and writing them, all together, a fifth smaller than
  1.0.0 without moving a point; `scripts/platforms.py`: `data/flags/` → `flags/`, the asset catalog, the drawables and
  the Kotlin flag map. Python's standard library, run with `python3 -I`.
- `src/`: the JavaScript API, one entry point per part; `src/data/` and `src/names/` are generated. `src/named.ts`
  (`locale-atlas/named`): a country by its name, by the key `src/name-key.ts` makes, which `scripts/data.ts` builds
  the index with, and Swift's and Kotlin's `nameKey` repeat step by step. `src/cli.ts`,
  `skill.ts`: `npx locale-atlas skill`. `clients/swift` (`Package.swift` at the root), `clients/android`
  (`jitpack.yml` at the root): the apps'.
- `examples/`: a picker on the web, in SwiftUI and in Compose. `skills/locale-atlas/SKILL.md`: the skill users copy.

## Rules

- Zero runtime dependencies on every platform; Node 22.13+, Deno, Bun, Workers, iOS 15+, Android API 24+. The
  Kotlin library reads its JSON with its own reader (`Json.kt`), nothing of the platform's, so an app's local JVM unit
  tests need no dependency added; `JsonTest` fails if a parser reaches the tests' classpath.
- Only facts go in, each checked against the sources cited for it, and the flags' public domain (or copyright-exempt)
  drawings; no text or table is copied from them; where no source settles a fact, the note beside it says it is the package's own choice. A new source is one the README's
  Credits can name as a primary source, and goes there. Public texts (the README, this file, `data/README.md`, the
  skill, `package.json`, comments in shipped code) name the sources only in the README's Credits (and region-flags in
  Develop, for its checkout), and name or compare with no other package or locale database, not even to say it is not
  used (`node scripts/data.ts` fails if a file in `data/` names one, `FORBIDDEN`, or names region-flags,
  `CREDITS_ONLY`). The package itself is MIT.
- One source of truth: change `data/`, then `npm run data`, never a generated copy. A change to how an answer is
  computed goes into `src/`, the Swift module and the Kotlin library together; `test/golden.json` catches the one left
  behind. A flag is drawn once, in `scripts/flags.py`, as a whole square; a crop that moves is checked in a circle
  (every ensign whose mark, its arms, stars or emblem, a centred square cuts at the circle's edge goes to the fly).
  How a flag is written (`path_data`, `units` and `styled` in `scripts/flags.py`; `catalog` and `drawable` in
  `scripts/platforms.py`) never changes a number or what any platform draws: `scripts/flags.py` reads each path back and
  checks each path's style after grouping, and a change there, or a new kind of style on a group, is checked by
  rendering every flag before and after in a Chromium and a WebKit browser, with CoreSVG and as a drawable (read by
  Android's path rules, and by the Android tools' own renderer, which needs whitespace before a gradient), at several
  sizes, comparing every pixel.
- The version lives in several files; `npm version` writes them all (`scripts/version.ts`) and `npm test` fails when
  one disagrees. Never edit a copy by hand.
- Public texts name only "Whitebear Studio SAS, Montevideo, Uruguay".

## Check

```sh
npm test && npm run typecheck && npm run build
node scripts/data.ts --release && python3 -I scripts/platforms.py --check
swift test
cd clients/android && ./gradlew assembleRelease testDebugUnitTest lint   # JDK 17 as JAVA_HOME
```

Releases are a version bump and a `vX.Y.Z` tag, made by the maintainers only (README, Develop).
