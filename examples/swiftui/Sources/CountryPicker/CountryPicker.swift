import LocaleAtlas
import SwiftUI

/// The countries an app serves, by name in the user's language, each with its flag.
struct CountryPicker: View {
    @Binding var selection: String?

    // Every country but those the US sanctions comprehensively, sorted by name as the user's language sorts. An id the
    // package doesn't have throws: a typo to fix, never a reason to serve every country.
    private let countries: [(code: String, name: String)] = {
        let names = LocaleAtlas.Names.current
        return try! LocaleAtlas.supported(exclude: ["sanctions-us-comprehensive"])
            .map { (code: $0.code, name: names.country($0.code) ?? $0.code) }
            .sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }()

    var body: some View {
        List(countries, id: \.code, selection: $selection) { country in
            Label {
                Text(country.name)
            } icon: {
                if let flag = Flag.region(country.code) {
                    flag.image.resizable().frame(width: 24, height: 24).clipShape(Circle())
                }
            }
        }
    }
}
