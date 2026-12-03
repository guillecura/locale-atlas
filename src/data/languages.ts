// Made by scripts/data.ts from data/names/: never edit it by hand.
import type { Names } from "../make-names.ts";

/** The languages the package names countries, currencies and collections in: BCP 47 tags, sorted. */
export const LANGUAGES = ["ar","de","en","es","fr","it","pt-BR","ru","zh-Hans","zh-Hant"] as const;

/** A language the package names countries, currencies and collections in. */
export type Language = (typeof LANGUAGES)[number];

/** Each language's module, loaded only when asked for (a bundler that splits code makes each its own chunk). */
export const LOAD: { readonly [L in Language]: () => Promise<{ default: Names }> } = {
  "ar": () => import("../names/ar.ts"),
  "de": () => import("../names/de.ts"),
  "en": () => import("../names/en.ts"),
  "es": () => import("../names/es.ts"),
  "fr": () => import("../names/fr.ts"),
  "it": () => import("../names/it.ts"),
  "pt-BR": () => import("../names/pt-BR.ts"),
  "ru": () => import("../names/ru.ts"),
  "zh-Hans": () => import("../names/zh-Hans.ts"),
  "zh-Hant": () => import("../names/zh-Hant.ts"),
};
