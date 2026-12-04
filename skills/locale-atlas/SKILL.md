---
name: locale-atlas
description: Countries, currencies, their names and their flags for a web page, an iOS or macOS app (Swift) or an Android app (Kotlin) with the locale-atlas package (MIT, zero dependencies, the same answers on every platform). ISO 3166-1 countries with emoji, continent, languages, currencies, calling codes, TLD and IANA time zones; ISO 4217 and the market's currencies with three symbols each; names in ten languages and native names; square, circle-ready flags; collections of countries (regions, blocs, sanctions by authority) to choose which countries an app serves. Use when the user needs flags, a country or currency picker, country or currency names in the user's language, a country from its name (in any of its ten languages, its own languages, or a former, official or short name), a currency's symbol, calling codes or time zones by country, or to limit an app to some countries or leave sanctioned ones out.
---

# locale-atlas

Countries, currencies, their names and their flags, for the web, Swift and Android, with zero runtime dependencies and
the same answers on each: one data folder makes every platform's copy. MIT. The full manual is the package's README:
`node_modules/locale-atlas/README.md`, or https://whitebear.io/en/oss/locale-atlas/docs (a Swift or Android project has
no `node_modules`: read the docs). Read the section you need there before writing code.

## When to reach for it

- **Flags**: a square flag for each of the 258 codes, cropped so a circle can clip it (SVG, an asset catalog, vector
  drawables), and a currency's flag (`EUR` → the European Union's). `emoji` is there too, but Windows shows emoji
  flags as two letters.
- **A country from what a user or a file wrote**: `countryNamed("Alemania")`, `"Ivory Coast"`, `"U.S.A."` → the
  country, by its name in any of the ten languages, a native name or an alias (former, official, ISO's, short).
- **A country picker**: the countries, named in the user's language and sorted by that name, with their flags,
  calling codes (`+598`) and time zones.
- **Names in the user's language**: every country and currency in `en es pt-BR fr it de ru ar zh-Hans zh-Hant`, the
  collections too, and each country's names in its own languages (`nativeNames`).
- **A currency's symbol**: three for each (`USD`, `US$`, `$`) and its minor units, for ISO 4217's codes and the
  market's own (`CNH`, `GGP`, Uruguay's `UI`).
- **Which countries an app serves**: `supported` builds the list from collections (regions, blocs, currency areas, each
  authority's sanctions) rather than from hard-coded codes.

Not in this version: number and date formatting (the platform's `Intl`, `NumberFormatter`, `NumberFormat`),
subdivisions (states, provinces), phone number formats.

## Where the code runs

| Where | Install | Import |
| --- | --- | --- |
| A web app with a bundler; Node 22.13+, Deno, Bun, Workers | `npm install locale-atlas` (Deno: `npm:locale-atlas`) | `locale-atlas`, or one part: `locale-atlas/countries`, `/named`, `/currencies`, `/collections`, `/flags`, `/names`, `/names/<tag>` |
| A page with no build | nothing: jsDelivr | `https://cdn.jsdelivr.net/npm/locale-atlas@<version>/dist/flags.js` (flags only), `…/dist/names/es.js` (one language), `…/dist/index.js` (all of it; `names()` loads one language) |
| iOS 15+, macOS 12+, tvOS 15+, watchOS 8+, visionOS | Swift Package Manager, `https://github.com/guillecura/locale-atlas`, product `LocaleAtlas` | `import LocaleAtlas` |
| Android 7.0+ (API 24), Kotlin 2.1+ | JitPack: `maven("https://jitpack.io")` in the repositories, `implementation("com.github.guillecura:locale-atlas:v<version>")` | `import io.localeatlas.LocaleAtlas` |

Pin a released version everywhere (`@<version>`, SwiftPM's `from:`, the JitPack tag): a floating one (`@latest`,
`-SNAPSHOT`) changes data and flags under a shipped app.

On the web a module brings its whole table, not one record: `country()` every country's, `countryNamed()` every
country's and every name's key, `currency()` every currency's, a language's names only that language's, `supported()` the countries' and each collection's members (not
the collections' long definitions, notes and sources, which only `collection()` and `collections()` bring), the flag
functions no table at all. Import the part a page uses, and one language rather than all ten. Swift and Android read each table the first time it is asked for, and a
language's names only when that language is.

## Codes

- A country is found by any ISO 3166-1 code, in any case: `UY`, `uy`, `URY`, `858`. Names and flags take the alpha-2
  (`UY`; `EU` for the European Union): pass `country(code)?.code` for another.
- A currency is its alphabetic code (`UYU`), or the market's where ISO has none (`CNH`, `UI`); never its numeric one.
- A code the package doesn't know gives null (`nil`), never an error: a list of codes maps straight to records, names
  and flags and leaves a gap. Only `supported` throws, for a collection id that doesn't exist, so a typo never serves a
  sanctioned country.
- The 258 codes are ISO 3166-1's 249, Kosovo (`XK`) and eight that ISO reserves for places and bodies that are not
  countries (`EU UN AC CP DG EA IC TA`, `status` `exceptionally-reserved`), which `supported` leaves out unless a
  collection brings them in.
- A name is not a code: `countryNamed` (`Country(named:)`, `LocaleAtlas.countryNamed`) takes a country's name in any
  case, with or without accents, and gives null for a code (`"UY"`), a part of a name (`"Korea"`) and a name of two
  countries. Use it for what people type or files hold, `country()` for codes.

## The web

```ts
import { country, countryNamed, currency, currencyFlagUrl, flagUrl, names, supported } from "locale-atlas";
import es from "locale-atlas/names/es";

country("UY")?.callingCodes;   // ["+598"]
country("UY")?.timezones;      // ["America/Montevideo"], from the tzdb release TZDB_VERSION
currency("UYU")?.symbols;      // { code: "UYU", international: "$U", local: "$" }
currency("JPY")?.minorUnits;   // 0
es.country("DE");              // "Alemania": a language known when the page is built is imported
countryNamed("Deutschland")?.code;   // "DE": by its name in any of the ten languages, a native name or an alias ("Turkey" → "TR")
flagUrl("UY");                 // "https://cdn.jsdelivr.net/npm/locale-atlas@<version>/flags/UY.svg"
currencyFlagUrl("EUR");        // the European Union's; null for XAF, XDR, UI…

// A picker: the user's language (English if none of theirs), sorted by the name it shows.
const n = await names(navigator.languages);
const compare = new Intl.Collator(n.language).compare;
const options = supported({ exclude: ["sanctions-us-comprehensive"] })
  .map((c) => ({ code: c.code, name: n.country(c.code)!, flag: flagUrl(c.code) }))
  .sort((a, b) => compare(a.name, b.name));
```

```html
<img src="https://cdn.jsdelivr.net/npm/locale-atlas@<version>/flags/UY.svg" alt="" width="24" height="24" style="border-radius: 50%">
```

- `names()` loads only the language it picks where the bundler splits code (Vite, Rollup, webpack, esbuild with
  `--splitting`); a single-file build (a Worker bundled into one file) inlines all ten, so there import the language
  (`locale-atlas/names/es`). On a server, pass the request's languages (`Accept-Language`), not the server's.
- `flagUrl` points at jsDelivr, at the installed version. A site that loads nothing from a third-party CDN copies
  `node_modules/locale-atlas/flags/` into its public folder and puts `flagPath(code)` (`flags/UY.svg`) under its own
  base; a bundler takes one flag as `import uy from "locale-atlas/flags/UY.svg"`.
- Also: `countries()`, `currencies()`, `collection(id)`, `collections()`, `COLLECTIONS_AS_OF`, `TZDB_VERSION`,
  `language(tags)` (the language `names` would pick), `languages`, `hasFlag`, `currencyRegion`, `regions`, `VERSION`.
  Records are frozen and typed (`Country`, `Currency`, `Collection`, `Names`; `CountryCode`, `CurrencyCode`,
  `CollectionId` unions an editor completes).

## Swift

```swift
import LocaleAtlas

let uy = LocaleAtlas.Country("UY")            // or "uy", "URY", "858"; nil for a code it doesn't know
uy?.name                                      // in the user's language; uy?.name(in: "fr")
uy?.callingCodes                              // ["+598"]
uy?.timeZones                                 // [TimeZone]; uy?.timeZoneIdentifiers: ["America/Montevideo"]
LocaleAtlas.Currency("UYU")?.symbols.international   // "$U"
LocaleAtlas.Names("es").country("DE")         // "Alemania"
LocaleAtlas.Country(named: "Deutschland")?.code   // "DE": by its name in any of the ten languages, a native name or an alias

// A picker: Names.current once (the user's languages, English if none), sorted by the name it shows.
let names = LocaleAtlas.Names.current
let served = try LocaleAtlas.supported(exclude: ["sanctions-us-comprehensive"]).sorted {
    (names.country($0.code) ?? $0.code).localizedStandardCompare(names.country($1.code) ?? $1.code) == .orderedAscending
}

Picker("Country", selection: $code) {
    ForEach(served) { country in
        Label {
            Text(names.country(country.code) ?? country.code)
        } icon: {
            country.flag?.image.resizable().frame(width: 24, height: 24).clipShape(Circle()).accessibilityHidden(true)
        }
        .tag(country.code)
    }
}
```

- `supported(include:exclude:)` throws `LocaleAtlas.UnknownCollection` (a `LocalizedError`) for an id it doesn't
  have: fix the id; never `try?` it into `Country.all`.
- Swift spells some fields its way: `isISO`; `flagRegion` (a currency's region) and `flag` (its `Flag`);
  `timeZoneIdentifiers` (strings) and `timeZones` (Foundation's); enums for `kind` (`.unitOfAccount`), `status` and
  `continent`. Also `Country.all`, `Currency.all`, `LocaleAtlas.Collection("mercosur")`, `Collection.all`,
  `collection.name`, `Names(preferring:)`, `LocaleAtlas.languages`, `language(for:)`, `tzdbVersion`,
  `collectionsAsOf`, `version`.
- Flags: `country.flag`, `currency.flag`, `Flag.region("UY")`, `Flag.currency("UYU")`, `Flag.all`. Draw one with
  `flag.image` or `Image(flag:)` in SwiftUI (VoiceOver reads the region's name), `flag.uiImage`, `flag.nsImage`. They
  are in the module's own asset catalog: `Image("flag-uy")` finds nothing.
- Write `LocaleAtlas.Country`, `LocaleAtlas.Currency`, and always `LocaleAtlas.Collection` (a bare `Collection` is
  Swift's protocol); don't add typealiases for them. The first `Country.all` decodes the table: an app that shows the
  list at launch can ask for it off the main thread first.
- An app whose UI language is not the user's passes its own:
  `LocaleAtlas.Names(preferring: Bundle.main.preferredLocalizations)`.

## Android

```kotlin
import io.localeatlas.LocaleAtlas

val uy = LocaleAtlas.country("UY")            // or "uy", "URY", "858"; null for a code it doesn't know
uy?.name()                                    // in the user's language; uy?.name("fr")
uy?.callingCodes                              // ["+598"]
uy?.timezones                                 // ["America/Montevideo"]
LocaleAtlas.currency("UYU")?.symbols?.international   // "$U"
LocaleAtlas.names("es").country("DE")         // "Alemania"
LocaleAtlas.countryNamed("Deutschland")?.code // "DE": by its name in any of the ten languages, a native name or an alias

// A picker in Compose: names() once (the device's languages, English if none), sorted by the name it shows.
val names = remember { LocaleAtlas.names() }
val served = remember {
    LocaleAtlas.supported(exclude = listOf("sanctions-us-comprehensive"))
        .sortedWith(compareBy(Collator.getInstance()) { names.country(it.code) ?: it.code })
}
LazyColumn {
    items(served, key = { it.code }) { country ->
        Row(Modifier.clickable { onPick(country.code) }, verticalAlignment = Alignment.CenterVertically) {
            country.flag?.let { Image(painterResource(it), contentDescription = null, Modifier.size(24.dp).clip(CircleShape)) }
            Text(names.country(country.code) ?: country.code, Modifier.padding(start = 12.dp))
        }
    }
}
```

- `supported(include = …, exclude = …)` throws `IllegalArgumentException` for an id it doesn't have.
- Kotlin spells some fields its way: `isIso`; `flagRegion` (a currency's region) and `flag` (a drawable id, `Int?`, on a
  country and a currency); enums `Currency.Kind` (`UNIT_OF_ACCOUNT`), `Country.Status`, `Country.Continent`. Also
  `LocaleAtlas.countries`, `.currencies`, `.collection("mercosur")`, `.collections`, `collection.name()`,
  `.flag("UY")`, `.currencyFlag("UYU")`, `.currencyRegion("EUR")`, `.regions`, `.languages`, `.language(tags)`,
  `.tzdbVersion`, `.collectionsAsOf`, `.VERSION`.
- Flags are vector drawables (`io.localeatlas.R.drawable.locale_atlas_flag_uy`), whole 48 dp squares: clip where they
  are drawn (`Modifier.clip(CircleShape)`; in views, an oval outline and `clipToOutline = true`).
- Write `LocaleAtlas.Collection`, never import it bare: it would hide Kotlin's `Collection` in that file. Nothing needs
  a `Context`.
- An app with its own language (AppCompat's per-app locales) passes it when it is set:
  `AppCompatDelegate.getApplicationLocales().takeUnless { it.isEmpty }?.let { LocaleAtlas.names(it.toLanguageTags().split(",")) } ?: LocaleAtlas.names()`.

## Which countries an app serves

```ts
supported({ include: ["latin-america"], exclude: ["sanctions-us-comprehensive"] });   // Latin America, less where the US sanctions
supported({ include: ["eurozone"] });
supported({ exclude: ["sanctions-us-comprehensive"] });   // include left out: every country but the reserved eight
supported({ include: [] });                               // none: an empty include serves nobody
collections().filter((c) => c.kind === "sanctions");      // each authority's, by the threshold its definition states
```

A country an excluded collection has is left out, whichever collection brought it in. Each collection has its `id`,
`kind` (`geographic`, `bloc`, `currency`, `sanctions`, `other`), `definition`, `members` (codes) and `countries`
(records), `notes`, `sources`, `volatility` and `asOf`, and a name in each language. Find ids with `collections()`
rather than guessing one. A list of ids built from settings that comes out empty serves nobody, not everybody.

## Rules

- **MIT** (copyright Guille Cura). Like any MIT dependency, its notice goes where the app lists its open-source
  licences (its LICENSE is in the npm package and the repository). No credit or attribution line is needed on screen,
  and its sources ask none: every fact is checked against the sources cited for it and only facts are taken from them
  (no text or table is copied), and the flags are public domain drawings (or exempt from copyright) or drawn by the
  package from their law.
- **The data is dated.** The time zones are from the tzdb release `TZDB_VERSION` (`tzdbVersion`); each collection says
  the day its members were last checked (`asOf`; the latest is `COLLECTIONS_AS_OF`, `collectionsAsOf`). Blocs,
  currencies and sanctions change between releases and a new release of the package brings them: where a decision
  rests on a collection, show or log its `asOf`.
- **Sanctions collections are informational, dated and per authority.** Each follows one authority's regimes, by the
  threshold its `definition` states (its `sources` say whose), as of its `asOf`, and holds countries only, while
  sanctions programmes also target people, companies, sectors and regions inside countries. Read the definition before
  choosing one: `sanctions-eu` counts any EU regime, dormant frameworks and China's 1989 arms embargo included, so
  excluding it also drops China, Türkiye, Bosnia and Herzegovina, Burundi and Niger; for where the EU sanctions
  economically, `sanctions-eu-broad`; for a US embargo, `sanctions-us-comprehensive`. It is a starting point the user's lawyer confirms,
  not legal advice and not proof of compliance: ask the user which authorities apply rather than picking or merging
  them, and tell them it needs that check.
- **Names fall back to English.** The user's languages are matched in order (`es-UY` → `es`, `pt-PT` → `pt-BR`,
  `zh-TW` → `zh-Hant`), English when none is in the package; a language without its own name for a code (a rare
  currency, a collection outside English and Spanish) has English's. So every known code has a name: show the
  package's, never hard-coded ones, and add no fallback of your own. `Names.language` is the language picked: set the
  element's `lang` to it.
- Sort a list by the name it shows, with the platform's collation (`Intl.Collator`, `localizedStandardCompare`,
  `java.text.Collator`), not by code.
- `symbols.local` is ambiguous across currencies (`$`): use it where the currency is plain from the context,
  `symbols.international` (`US$`, `$U`) where several meet, the code in tables. Format the amount with the platform
  (`Intl.NumberFormat`, `NumberFormatter`, `NumberFormat`) to `minorUnits` decimals (`JPY` 0, `KWD` 3).
- Don't redraw, recolour or re-crop the flags: every platform's is drawn from one source. Round them where they are
  drawn. A currency shows the flag of the one place it is issued for as legal tender, and the euro the European
  Union's: one several places share (`XAF`, `XOF`, `XCD`, `XPF`, `XCG`) or nobody's (`XDR`, `XAU`), a unit of account
  or a fund code (`UI`, `UP`, `UR`, `UYI`, `CLF`…), and `PRB` or `SLS` have no flag region and no flag: show the code,
  never a guessed country's flag. Beside the name it stands for, hide a flag from screen readers (`alt=""`,
  `.accessibilityHidden(true)`, `contentDescription = null`); alone, it says the name.
- Don't put a second country or currency dataset beside this one, or copy its JSON into the project: two sources
  disagree, and a copy misses the next release's corrections.
