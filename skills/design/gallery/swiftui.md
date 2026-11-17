# The gallery in SwiftUI

Part of `design`: read for a SwiftUI app, after `gallery.md`. Each state is a `#Preview` beside its view, for Xcode's
canvas, and an entry of a gallery compiled in Debug only.

## Contents

- The files · A screen's data · The entries · The completeness test · The proof

## The files

| What | Where |
|---|---|
| Components | `<App>/Components/<Name>.swift`, its `#Preview("<state>")`s at its end |
| Screens | `<App>/Screens/<Name>Screen.swift`: the view only, its data in one value given to it |
| The entries, the gallery's view | `<App>/Gallery/Gallery.swift`, all of it inside `#if DEBUG … #endif` |
| Mock data | `<App>/Gallery/Mocks.swift`, inside `#if DEBUG` |
| The completeness test | `<App>Tests/GalleryCompleteTests.swift`, in the app's unit-test target |

A project whose target reads its folder as it is (a synchronized folder) builds a new file without a project edit;
otherwise add it to the target.

## A screen's data

```swift
enum LessonsView {
    case loading
    case failed(String)
    case ready(day: String, tide: String, slots: [Slot])
}

struct LessonsScreen: View {
    var view: LessonsView
    var onPick: (Slot) -> Void = { _ in }
    var onRetry: () -> Void = {}
```

A row inside a `Button` takes `.buttonStyle(.plain)`, or its secondary text turns the tint.

## The entries

```swift
#if DEBUG
import SwiftUI

struct GalleryEntry: Identifiable {
    let id: String
    let title: String
    let dark: Bool
    let view: () -> AnyView
    init(_ id: String, _ title: String, dark: Bool = false, @ViewBuilder _ view: @escaping () -> some View) {
        self.id = id; self.title = title; self.dark = dark; self.view = { AnyView(view()) }
    }
}

@MainActor
enum Gallery {
    static let entries: [GalleryEntry] = [
        .init("components/slot-row/complet", "Complet") { List { SlotRow(slot: Mocks.full) } },
        .init("screens/1-0-cours/vide", "Vide", dark: true) { LessonsScreen(view: .ready(day: "Lundi 23 juin", tide: "Marée basse à 11:40", slots: [])) },
    ]
    nonisolated static var requested: String? { ProcessInfo.processInfo.environment["JARVIS_GALLERY"] }

    /// `JARVIS_GALLERY_LIST=<file>`: every entry written there, a dark twin after its state, then the app quits.
    static func writeListIfAsked() {
        guard let file = ProcessInfo.processInfo.environment["JARVIS_GALLERY_LIST"] else { return }
        let list = entries.flatMap { e -> [[String: String]] in
            let parts = e.id.split(separator: "/").map(String.init)
            let one = ["id": e.id, "title": e.title, "kind": parts[0], "name": parts.dropFirst().dropLast().joined(separator: "/"), "state": parts.last!]
            return e.dark ? [one, one.merging(["mode": "dark"]) { $1 }] : [one]
        }
        try? JSONSerialization.data(withJSONObject: list).write(to: URL(fileURLWithPath: file))
        exit(0)
    }
}

struct GalleryRoot: View {
    var requested: String
    var body: some View {
        if let entry = Gallery.entries.first(where: { $0.id == requested }) { entry.view() }
        else { NavigationStack { List(Gallery.entries) { e in NavigationLink(e.id) { e.view() } }.navigationTitle("Galerie") } }
    }
}
#endif
```

The app's entry point lists it or opens it only when asked, only in Debug:

```swift
#if DEBUG
init() { Gallery.writeListIfAsked() }
#endif

var body: some Scene {
  WindowGroup {
    #if DEBUG
    if let requested = Gallery.requested { GalleryRoot(requested: requested) } else { RootView() }
    #else
    RootView()
    #endif
  }
}
```

## The completeness test

An XCTest in the app's unit-test target (one added in Xcode, or by the project's generator, when there is none): for
each folder of screens and components the architecture names, read from the source tree (`#filePath`'s folders up),
each `struct <Name>: View` of its `.swift` files is called in `Gallery/Gallery.swift` (`"<Name>("`). It checks each
view has an entry, not which states.

## The proof

- `xcodebuild test` with the completeness test passing.
- `xcodebuild -project <App>.xcodeproj -scheme <App> -configuration Debug -destination 'generic/platform=iOS
  Simulator' -derivedDataPath build/gallery build`, and the same with `-configuration Release`: both clean.
- Nothing of the gallery in the release: `strings build/gallery/Build/Products/Release-iphonesimulator/<App>.app/<App>
  | grep -c JARVIS_GALLERY` prints 0.
- `canvas.json`'s `gallery`: the Debug command above as `build`, `"app":
  "build/gallery/Build/Products/Debug-iphonesimulator/<App>.app"`, `"bundle"`: the target's
  `PRODUCT_BUNDLE_IDENTIFIER`. `build/` goes in `.gitignore`.
