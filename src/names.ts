/**
 * Countries', currencies' and collections' names, in English, Spanish, Brazilian Portuguese, French, Italian, German,
 * Russian, Arabic and Chinese (simplified and traditional). Each language is its own module, so a page carries only
 * the ones it shows:
 *
 * ```ts
 * import es from "locale-atlas/names/es";
 * es.country("UY");          // "Uruguay"
 * es.currency("UYU");        // "peso uruguayo"
 * es.collection("mercosur"); // "Mercosur"
 *
 * import { names } from "locale-atlas";
 * const n = await names(navigator.languages);   // the best of the user's languages, loaded alone (English if none)
 * n.country("DE");                               // "Alemania" for es-UY, "Allemagne" for fr-CA
 * ```
 *
 * Every language names every code: where one has no name of its own for a code, it has English's. Countries are named
 * by their alpha-2 code (`country(code)?.code` gives it for an alpha-3 or numeric one).
 */
import { LANGUAGES, LOAD, type Language } from "./data/languages.ts";
import { negotiate, type Names } from "./make-names.ts";

export type { Language, Names };

/** The languages the package names countries, currencies and collections in: BCP 47 tags, sorted. */
export const languages: readonly Language[] = LANGUAGES;

/**
 * The language of `languages` that serves best a user who prefers `preferred` (BCP 47 tags, the first preferred most,
 * as `navigator.languages` lists them): the first one the package has, matched by its exact tag, then its script
 * (zh-TW, zh-HK and zh-MO read Traditional Chinese, the rest of Chinese Simplified; Cantonese, `yue`, Traditional),
 * then its region, then the language alone (es-UY → es, pt-PT → pt-BR); English when none matches. Without
 * `preferred`, the user's languages, in order (`navigator.languages`, which Node, Deno and Bun have too).
 */
export function language(preferred?: string | readonly string[] | null): Language {
  const list =
    preferred === undefined || preferred === null
      ? ((globalThis as { navigator?: { languages?: readonly string[] } }).navigator?.languages ?? [])
      : typeof preferred === "string"
        ? [preferred]
        : preferred;
  return negotiate(list, LANGUAGES) as Language;
}

/**
 * A language's names, loaded on first use: `await names("es")`, `await names(navigator.languages)` (matched as
 * `language` does), `await names()` (the user's languages, in order). Where a bundler splits code (Rollup, Vite,
 * webpack, esbuild with `--splitting`), each language is its own chunk and only the one chosen loads; a single-file
 * build inlines all ten, so there, and wherever the language is known at build time, import it instead
 * (`import es from "locale-atlas/names/es"`).
 */
export async function names(preferred?: string | readonly string[] | null): Promise<Names> {
  return (await LOAD[language(preferred)]()).default;
}
