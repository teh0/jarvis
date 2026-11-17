# The gallery in Jetpack Compose

Part of `design`: read for an Android app in Compose, after `gallery.md`. Each state is a `@Preview` beside its
composable, for Android Studio, and an entry of a gallery that lives in the `debug` source set: a release build never
compiles it.

## The files

| What | Where |
|---|---|
| Components | `app/src/main/java/<package>/ui/components/<Name>.kt`, its `@Preview(name = "<state>")`s at its end |
| Screens | `app/src/main/java/<package>/ui/screens/<Name>Screen.kt`: the composable only, its data in one value |
| The entries, the gallery's activity | `app/src/debug/java/<package>/gallery/Gallery.kt`, `GalleryActivity.kt` |
| Mock data | `app/src/debug/java/<package>/gallery/Mocks.kt` |
| Its declaration | `app/src/debug/AndroidManifest.xml`: `GalleryActivity`, exported |

## A screen's data

A `sealed interface` per screen, its states its cases (`Loading`, `Failed(message)`, `Ready(…)`), and the composable
takes it with its callbacks: `fun TodayScreen(view: TodayView, onTick: (Task) -> Unit = {}, onRetry: () -> Unit = {})`.

## The entries

`val entries: List<Pair<String, @Composable () -> Unit>>` — the id, then the content inside the app's generated
theme. `GalleryActivity` reads `intent.getStringExtra("JARVIS_GALLERY")`: an id shows that entry alone, `/` or none a
`LazyColumn` of the ids, each opening its entry.

## The proof

- `./gradlew :app:assembleDebug :app:assembleRelease` clean; nothing of the gallery in the release:
  `unzip -p app/build/outputs/apk/release/*.apk 'classes*.dex' | strings | grep -c GalleryActivity` prints 0.
- A test under `app/src/testDebug/` (Robolectric and `createComposeRule`) renders every entry, light and dark, at font
  scale 1.0 and 1.5.
- One entry on an emulator: `adb shell am start -n <application id>/<package>.gallery.GalleryActivity --es
  JARVIS_GALLERY <id>`. `gallery.mjs` captures iOS only: Android captures wait for Jarvis; `canvas.json`'s `gallery`
  is `{ "platform": "android", "build": "./gradlew :app:assembleDebug", "app":
  "app/build/outputs/apk/debug/app-debug.apk", "bundle": "<application id>" }`.
