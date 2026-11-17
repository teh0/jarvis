# The gallery in Flutter

Part of `design`: read for a Flutter app, after `gallery.md`. The gallery is a Widgetbook (the open-source Storybook of
Flutter) behind a second entry point, `lib/main_gallery.dart`.

## The files

| What | Where |
|---|---|
| Components | `lib/widgets/<name>.dart` (or where the architecture puts presentation) |
| Screens | `lib/screens/<name>_screen.dart`: the view only, its data in one value given to it |
| The entries | `lib/gallery/gallery.dart`: `directories`, the one list |
| Mock data | `lib/gallery/mocks.dart` |
| The entry point | `lib/main_gallery.dart` |
| The test | `test/gallery_test.dart` |

`flutter pub add widgetbook ffi`. No `ios/` folder yet: `flutter create --platforms=ios --org <reverse domain> .`, then
keep only `ios/` and `.metadata` (the IDE files it adds go).

## A screen's data

One sealed type per screen, its states its cases, given by whoever loads it:

```dart
sealed class TodayView { const TodayView(); }
class TodayLoading extends TodayView { const TodayLoading(); }
class TodayFailed extends TodayView { const TodayFailed(this.message); final String message; }
class TodayReady extends TodayView { /* the lists, offline: bool */ }

class TodayScreen extends StatelessWidget {
  const TodayScreen({super.key, required this.view, this.onTick, this.onAdd, this.onRetry});
```

A screen without an app bar sets its status bar per mode (`AnnotatedRegion<SystemUiOverlayStyle>`).

## The entries

```dart
WidgetbookUseCase _state(String name, Widget Function() build) => WidgetbookUseCase(name: name, builder: (_) => build());

final directories = <WidgetbookNode>[
  WidgetbookFolder(name: 'components', children: [
    WidgetbookComponent(name: 'task-row', useCases: [
      _state('en-retard', () => _onPage(TaskRow(task: rent, onTick: _none))),
    ]),
  ]),
  WidgetbookFolder(name: 'screens', children: [
    WidgetbookComponent(name: '1-0-aujourdhui', useCases: [
      _state('vide', () => TodayScreen(view: TodayReady(date: 'Mardi 17 novembre'), onTick: _noneWith, onRetry: _none)),
    ]),
  ]),
];
```

A component alone sits on the page's ground: `_onPage(child)` is `Material(type: MaterialType.canvas, child:
SafeArea(child: Center(child: Padding(…, child: child))))`; its own `Column`s take `mainAxisSize: MainAxisSize.min`,
or it lands at the top.

## The entry point

```dart
void main() => runApp(Gallery(entry: _env('JARVIS_GALLERY') ?? '/'));

// On iOS, `Platform.environment` is always empty: the process's environment is read from libc.
String? _env(String name) {
  final getenv = DynamicLibrary.process().lookupFunction<Pointer<Utf8> Function(Pointer<Utf8>), Pointer<Utf8> Function(Pointer<Utf8>)>('getenv');
  final key = name.toNativeUtf8();
  try {
    final value = getenv(key);
    return value == nullptr ? null : value.toDartString();
  } finally {
    malloc.free(key);
  }
}
```

`Gallery` returns `Widgetbook.material(initialRoute: entry == '/' ? '/' : '/?path=$entry&preview', directories: …,
addons: [MaterialThemeAddon(…the generated AppTheme.light and .dark, the initial one by the platform's brightness),
TextScaleAddon(min: 1, max: 2)])`. `&preview` shows the entry without Widgetbook's chrome.

## The test

It walks `directories` (the id is the names joined by `/`; Widgetbook's own `path` needs its root) and pumps each
entry in a `MaterialApp` of the generated theme, at 390 × 844, light and dark, under
`MediaQuery.withClampedTextScaling` at 1.0 and 1.5, `expect(tester.takeException(), isNull)`. It also checks that
every id is slugs, and that `lib/main.dart` imports nothing of `gallery`: the release, built from `main.dart`, never
reaches the gallery, and the compiler leaves it out.

## Commands

- Proof: `flutter analyze`, `flutter test`.
- `canvas.json`'s `gallery`: `"build": "flutter build ios --simulator --debug -t lib/main_gallery.dart"`, `"app":
  "build/ios/iphonesimulator/Runner.app"`, `"bundle"`: `ios/Runner.xcodeproj`'s `PRODUCT_BUNDLE_IDENTIFIER`.
- Live, on a simulator of your own: `flutter run -d <its udid> -t lib/main_gallery.dart`.
