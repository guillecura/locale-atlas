/**
 * This package's version, as package.json has it: the one its flags are served at on jsDelivr
 * (`https://cdn.jsdelivr.net/npm/locale-atlas@<version>/flags/UY.svg`), never a floating one.
 *
 * Written by `scripts/version.ts`, which `npm version` runs, together with the Swift and Android copies and the
 * README's install lines; `npm test` fails when any of them disagrees with package.json.
 */
export const VERSION = "1.1.0";
