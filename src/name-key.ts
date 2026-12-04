/**
 * What a country's name is matched by: `countryNamed` looks up this key of what it is given, and scripts/data.ts
 * builds the index from the same key of every name the package has. Not an entry point: `locale-atlas/named` is.
 * Swift's `LocaleAtlas.nameKey` and Kotlin's `LocaleAtlas.nameKey` take the same steps, and test/golden.json checks
 * that the three answer alike.
 */

/**
 * A name's key, in these steps:
 *
 * 0. U+00B4 (an acute accent written as an apostrophe) becomes U+0027;
 * 1. Unicode NFKD (fullwidth letters become plain ones, ligatures letters, accents combining marks);
 * 2. lower case, the same in every locale;
 * 3. every combining mark (general category M) goes, after lower-casing, so İ's dot goes too;
 * 4. final sigma (ς) becomes σ;
 * 5. apostrophes (' ‘ ’ ʼ ʻ `), full stops and the joiners U+200C and U+200D go: "U.S.A." is "usa", "Côte d'Ivoire"
 *    "cote divoire", "Oʻzbekiston" "ozbekiston";
 * 6. & becomes " and ";
 * 7. every run of what is neither a letter nor a number (general categories L and N) becomes one space, and the
 *    spaces at either end go;
 * 8. of the words, every "the" goes, "st" becomes "saint" and "ste" "sainte".
 *
 * "" for a name with no letters or numbers, which matches nothing.
 */
export function nameKey(name: string): string {
  const text = name
    .replace(/´/g, "'")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/ς/g, "σ")
    .replace(/['‘’ʼʻ`.\u200C\u200D]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  if (text === "") return "";
  return text
    .split(" ")
    .filter((word) => word !== "the")
    .map((word) => (word === "st" ? "saint" : word === "ste" ? "sainte" : word))
    .join(" ");
}
