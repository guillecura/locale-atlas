import LocaleAtlas
import SwiftUI
#if os(macOS)
import AppKit
#endif

@main
struct CountryPickerApp: App {
    // The user's own region first.
    @State private var country: String? = Locale.current.region?.identifier

    #if os(macOS)
    // Run from a terminal (swift run), it is still a regular app: in the Dock, and given the keyboard.
    init() { NSApplication.shared.setActivationPolicy(.regular) }
    #endif

    var body: some Scene {
        WindowGroup {
            NavigationStack {
                CountryPicker(selection: $country)
                    .navigationTitle(country.flatMap { LocaleAtlas.Country($0)?.name } ?? "")
            }
        }
    }
}
