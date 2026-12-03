/// The package's namespace: `LocaleAtlas.Country`, `.Currency`, `.Collection`, `.Names`, `.Flag` (plain `Flag` too,
/// unless an app has a `Flag` of its own; then it writes `LocaleAtlas.Flag`), `supported(include:exclude:)` and the
/// version.
public enum LocaleAtlas {
    /// The package's version, package.json's: scripts/version.ts writes it here on each release (`npm version`), and
    /// `npm test` fails when it disagrees. Never edit it by hand.
    public static let version = "1.0.0"
}
