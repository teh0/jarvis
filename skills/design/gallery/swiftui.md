# The gallery in SwiftUI

Part of `design`: read for a SwiftUI app, after `gallery.md`. Each state is a `#Preview` beside its view, for Xcode's
canvas, and an entry of a gallery compiled in Debug only.

## The files

| What | Where |
|---|---|
| Components | `<App>/Components/<Name>.swift`, its `#Preview("<state>")`s at its end |
| Screens | `<App>/Screens/<Name>Screen.swift`: the view only, its data in one value given to it |
| The entries, the gallery's view | `<App>/Gallery/Gallery.swift`, all of it inside `#if DEBUG … #endif` |
| Mock data | `<App>/Gallery/Mocks.swift`, inside `#if DEBUG` |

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
    let view: () -> AnyView
    init(_ id: String, @ViewBuilder _ view: @escaping () -> some View) { self.id = id; self.view = { AnyView(view()) } }
}

@MainActor
enum Gallery {
    static let entries: [GalleryEntry] = [
        .init("components/slot-row/complet") { List { SlotRow(slot: Mocks.full) } },
        .init("screens/1-0-cours/vide") { LessonsScreen(view: .ready(day: "Lundi 23 juin", tide: "Marée basse à 11:40", slots: [])) },
    ]
    nonisolated static var requested: String? { ProcessInfo.processInfo.environment["JARVIS_GALLERY"] }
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

The app's entry point opens it only when asked, only in Debug:

```swift
WindowGroup {
    #if DEBUG
    if let requested = Gallery.requested { GalleryRoot(requested: requested) } else { RootView() }
    #else
    RootView()
    #endif
}
```

## The proof

Swift has no test target to add for this: both builds are the proof.

- `xcodebuild -project <App>.xcodeproj -scheme <App> -configuration Debug -destination 'generic/platform=iOS
  Simulator' -derivedDataPath build/gallery build`, and the same with `-configuration Release`: both clean.
- Nothing of the gallery in the release: `strings build/gallery/Build/Products/Release-iphonesimulator/<App>.app/<App>
  | grep -c JARVIS_GALLERY` prints 0.
- `canvas.json`'s `gallery`: the Debug command above as `build`, `"app":
  "build/gallery/Build/Products/Debug-iphonesimulator/<App>.app"`, `"bundle"`: the target's
  `PRODUCT_BUNDLE_IDENTIFIER`. `build/` goes in `.gitignore`.
