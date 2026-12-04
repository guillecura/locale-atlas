# data/

The source of truth: every platform's copy is made from these files (`npm run data`, `python3 -I scripts/platforms.py`
for the flags), committed, and never edited by hand. `node scripts/data.ts --check` (and `npm test`) fails when a file
breaks a rule below or a copy is stale; `--release` also wants the research's collections (not a fixture, each with
its sources) and a flag for every region.

New research comes in through `node scripts/import.ts <dir> …`, which turns the researchers' files into these shapes and
changes only the files the dirs feed (a dir with only collections.json changes collections.json and the collections'
names). What the research does not decide is this folder's own, and the import keeps it: each currency's `flag`, the
`historic` currencies, the exceptionally reserved countries with their time zones, and every name the research's files
leave out. Every fact is checked against the sources cited for it, and only facts are taken from them, with no text or
table copied; `flags/` holds public domain (or copyright-exempt) drawings, cropped and flattened, or drawn from their
law (the README's Credits name the sources). Where no source settles a fact, the note beside it says it is this
package's own choice (an international symbol, a Spanish translation, a collection's threshold).
`node scripts/data.ts` fails if any file here names what `FORBIDDEN` or `CREDITS_ONLY` lists.

Keys are sorted everywhere; codes are upper case.

## countries.json

Region code (ISO 3166-1 alpha-2, XK, or one of the exceptionally reserved AC CP DG EA EU IC TA UN, which the research
does not cover: they are edited here, and `scripts/import.ts` keeps them) →

| Field | Type | |
| --- | --- | --- |
| `alpha3`, `numeric` | string or null | ISO 3166-1's (`"URY"`, `"858"`); both set for every `official` code, unique |
| `status` | `"official"`, `"user-assigned"` (XK only), `"exceptionally-reserved"` | |
| `continent` | `"africa"`, `"antarctica"`, `"asia"`, `"europe"`, `"north-america"`, `"oceania"`, `"south-america"`, or null (UN) | the seven-continent model; for the exceptionally reserved codes, this folder's own. Not the continent collections, which follow UN M49 |
| `languages` | BCP 47 tags | official languages |
| `currencies` | codes | the currencies in use there, each a key of currencies.json (see "countries and currencies") |
| `callingCodes` | `"+598"`, … | may be empty |
| `tld` | `".uy"` or null | |
| `nativeNames` | `[{ "lang", "name" }]` | its names in its own languages, as many as the sources give: some list fewer names than `languages` (the EU's six are those of its 24 languages that names/ covers) |
| `wikidata` | `"Q77"` | optional; where the facts were checked |

The emoji flag is not kept: it is the code's two regional indicator symbols, which every platform computes.

## currencies.json

Currency code (ISO 4217, or the market's where ISO has none: CNH, GGP, UI…) →

| Field | Type | |
| --- | --- | --- |
| `numeric` | string or null | ISO 4217's; null exactly when `iso` is false |
| `minorUnits` | 0–4 or null | |
| `iso` | boolean | |
| `kind` | `national`, `supranational`, `fund`, `metal`, `offshore`, `local-issue`, `unit-of-account`, `historic`, and nothing else | `supranational`: several places', or none's (`EUR`, `XAF`, `XPF`, `XDR`); `historic`: withdrawn, kept because the market still quotes it; `scripts/import.ts` keeps these and every `flag` as they are here |
| `isoEquivalent` | code or null | for a non-ISO code, the ISO one it stands for (CNH → CNY, UI → UYI) |
| `symbols` | `{ "international", "local" }` | `US$` and `$`; the code itself is the third symbol. No two currencies share an international symbol, but a market code and the ISO code it stands for (`UI` and `UYI`); where the sources settle none, or give two currencies the same, it is this package's own form, the country's code before the local sign (`AR$`, `BN$`, `BS$`), and its notes say so |
| `nativeNames` | `[{ "lang", "name" }]` | |
| `countries` | region codes, sorted | the places where it is used or issued (see "countries and currencies") |
| `flag` | region code or null | the region whose flag stands for it (`EUR` → `EU`), edited here, by hand. A currency that is legal tender issued for one place with a code of its own shows that place's flag, a place that uses it or, for a local issue or an offshore code, the ISO currency it stands for (`GGP` → `GG`, `CNH` → `CN`): null for a currency several places share, `supranational` (`XAF`, `XOF`, `XCD`, `XPF`, `XCG`), the euro aside, which has the European Union's, or nobody's (`XDR`); for a fund code, a unit of account or a metal; and for a `national` currency without an ISO code (`PRB`, `SLS`), issued for a place without its own code. `node scripts/data.ts` checks each but the withdrawn codes', which keep the flag they had (`ANG`, the guilder `XCG` replaced, has none) |
| `wikidata`, `notes` | | provenance: where each symbol came from, the issuer (`Issuer: …`) where the research names one, and this package's own choices; not in the platforms' copies. `narrow:` is where the local symbol came from, `symbol:` the international one; `WD` is Wikidata (`WD mul`, `WD en`: its label or value in that language), `WPi` the currency's article in the English Wikipedia (its infobox, lead or tables), `WPl` the English Wikipedia's list of circulating currencies, `esWP`, `frWP`, `arWP`… another language's Wikipedia, `ISO` ISO 4217. `--release` refuses a note with an open `DOUBT` |

### countries and currencies

A country's `currencies` are those in use there; a currency's `countries` are where it is used or issued. They agree,
and `node scripts/data.ts` checks it:

- every country that lists a currency is among that currency's `countries`;
- a `national` or `supranational` ISO currency lists only countries that list it (Haiti lists `HTG` and `USD`, as ISO
  4217 does; El Salvador `USD` and `SVC`);
- a `fund` code, a `unit-of-account`, a `local-issue` or an `offshore` code lists the country it belongs to without that
  country listing it (`UI` lists UY, which lists `UYU`; `GGP` lists GG, which lists `GBP`), as does a currency of a
  region without its own ISO code (`PRB` Transnistria's, in MD; `SLS` Somaliland's, in SO);
- a `historic` code is in use nowhere: no country lists it, and it lists none.

`scripts/import.ts` makes the research agree where it leaves a side out, adding the country to the currency or the
currency to the country by the first two rules.

## names/\<tag\>.json

`{ "countries": { "UY": "Uruguay", … }, "currencies": { "UYU": "peso uruguayo", … }, "collections": { "mercosur":
"Mercosur", … } }`, one file per language (`en`, `es`, `pt-BR`, `fr`, `it`, `de`, `ru`, `ar`, `zh-Hans`, `zh-Hant`).
Countries by alpha-2 code, currencies by code, collections by id. `en.json` names every country, currency and
collection; another language may leave a code out (or `collections` out whole), and its copies then have English's name
for it. A new file is a new language on every platform. In `en.json` a country is named as it has asked to be, as ISO
3166 names it, or as the UN does for a newer change (`ENGLISH_REQUESTED` in `scripts/data.ts`: Côte d'Ivoire, Cabo
Verde, Türkiye, Naoero…), and no name starts with "The"; `node scripts/data.ts` checks both.

## timezones.json

`{ "version": "2026f", "regions": { "UY": ["America/Montevideo"], … } }`: the IANA tz database's zones per region, as
its `zone.tab` lists them and in its order (the most populous first where geography allows), each once, every region
listed (an empty list where it has none), `version` the tzdb release. `zone.tab` lists neither XK nor the exceptionally
reserved codes: their zones are this folder's own (XK's `Europe/Belgrade`). `npm test` checks each zone is one the
runtime's tz database knows, which catches a misspelt one.

## collections.json

`{ "asOf": "2026-12-03", "collections": [{ "id", "kind", "definition", "members", "notes", "asOf", "sources",
"volatility" }] }`. `kind` is `geographic`, `bloc`, `currency`, `sanctions` or `other`; `members` are region codes,
sorted; `notes` and `sources` are lists of strings, and a release wants at least one source for each collection;
`volatility` says how often the members change; `asOf` is the day the members were last checked against `sources`.
The `definition` says what the members follow: an authority's own list, UN M49's regions, a dictionary's usage, or a
threshold of this package's own, stated there. Each collection's name is in names/\<tag\>.json (`collections`): the research's `name: { en, es }` goes there on
import. A file with `"fixture": true` is a stand-in (test/fixtures), and a release refuses it.

## flags.json, flags/

Made by `scripts/flags.py` from the drawings at the commit it pins (the README's Develop and Credits): the 512 × 512
SVGs, each one line with no comment (where it comes from is this file's), and per region its `source` (the drawing's
`svg/<CC>.svg`, another region's where it flies that one's flag, `svg/FR.svg` for MQ, or `scripts/flags.py
<drawing>()` for a flag drawn from its law where the drawing is out of date), its `crop` (`center`, `hoist`, `fly`)
and `notes` (exempt from copyright, drawn, recoloured, a background added, text left out, the owner's decision where a
flag's currency is questioned, and a flag kept where another also stands for the place or the choice is disputed: EH,
GF, GP, NC, YT). Every region a flag is drawn for is a key of countries.json.
