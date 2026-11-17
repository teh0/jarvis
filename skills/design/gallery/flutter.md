# The gallery in Flutter

Part of `design`: read for a Flutter app, after `gallery.md`. The gallery is a Widgetbook (the open-source Storybook of
Flutter) behind a second entry point, `lib/main_gallery.dart`.

## Contents

- The files · A screen's data · The entries · The entry point · The tests · Commands

## The files

| What | Where |
|---|---|
| Components | `lib/widgets/<name>.dart` (or where the architecture puts presentation) |
| Screens | `lib/screens/<name>_screen.dart`: the view only, its data in one value given to it |
| The entries | `lib/gallery/gallery.dart`: `directories`, the one list, and the walk over it |
| Mock data | `lib/gallery/mocks.dart` |
| The entry point | `lib/main_gallery.dart` |
| The tests | `test/gallery_test.dart`, `test/gallery_complete_test.dart` |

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
/// A state: its slug (the id's last part), its title in the person's language, `dark` when judged in dark too.
class GalleryState extends WidgetbookUseCase {
  GalleryState(String name, this.title, Widget Function() build, {this.dark = false}) : super(name: name, builder: (_) => build());
  final String title;
  final bool dark;
}

GalleryState _state(String name, String title, Widget Function() build, {bool dark = false}) => GalleryState(name, title, build, dark: dark);

final directories = <WidgetbookNode>[
  WidgetbookFolder(name: 'components', children: [
    WidgetbookComponent(name: 'task-row', useCases: [
      _state('en-retard', 'En retard', () => _onPage(TaskRow(task: rent, onTick: _none))),
    ]),
  ]),
  WidgetbookFolder(name: 'screens', children: [
    WidgetbookComponent(name: '1-0-aujourdhui', useCases: [
      _state('normal', 'Normal', dark: true, () => TodayScreen(view: TodayReady(date: 'Mardi 17 novembre', late: [rent]), onTick: _noneWith)),
    ]),
  ]),
];

/// Every state by its id, in the declared order: `directories` walked, the names joined by `/`.
Map<String, GalleryState> galleryEntries() => _walk(directories, '');
Map<String, GalleryState> _walk(List<WidgetbookNode> nodes, String at) => {
      for (final n in nodes)
        if (n is GalleryState) '$at${n.name}': n else ..._walk(n.children ?? const [], '$at${n.name}/'),
    };

/// The list Jarvis reads (`JARVIS_GALLERY_LIST`): each entry in order, its dark twin after it.
List<Map<String, String>> galleryList() => [
      for (final MapEntry(key: id, value: s) in galleryEntries().entries)
        for (final mode in ['light', if (s.dark) 'dark'])
          {
            'id': id,
            'title': s.title,
            'kind': id.split('/').first,
            'name': (id.split('/')..removeAt(0)..removeLast()).join('/'),
            'state': s.name,
            if (mode == 'dark') 'mode': mode,
          },
    ];
```

A component alone sits on the page's ground: `_onPage(child)` is `Material(type: MaterialType.canvas, child:
SafeArea(child: Center(child: Padding(…, child: child))))`; its own `Column`s take `mainAxisSize: MainAxisSize.min`,
or it lands at the top.

## The entry point

```dart
void main() {
  final list = _env('JARVIS_GALLERY_LIST');
  if (list != null) {
    File(list).writeAsStringSync(jsonEncode(galleryList()));
    exit(0);
  }
  runApp(Gallery(entry: _env('JARVIS_GALLERY') ?? '/'));
}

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

## The tests

- `test/gallery_test.dart` pumps each of `galleryEntries()` in a `MaterialApp` of the generated theme, at 390 × 844,
  light and dark, under `MediaQuery.withClampedTextScaling` at 1.0 and 1.5, `expect(tester.takeException(), isNull)`.
  It also checks that every id is slugs, that `galleryList()` holds each entry with its parts and a title, and that
  `lib/main.dart` imports nothing of `gallery`: the release, built from `main.dart`, never reaches the gallery, and the
  compiler leaves it out.
- `test/gallery_complete_test.dart`, the completeness test: for each folder of screens and components the
  architecture names (a `const folders` at its top), each public `StatelessWidget` or `StatefulWidget` class of its
  `.dart` files is called in `lib/gallery/gallery.dart` (`'${name}('`), one test per class.

## Commands

- Proof: `flutter analyze`, `flutter test`.
- `canvas.json`'s `gallery`: `"build": "flutter build ios --simulator --debug -t lib/main_gallery.dart"`, `"app":
  "build/ios/iphonesimulator/Runner.app"`, `"bundle"`: `ios/Runner.xcodeproj`'s `PRODUCT_BUNDLE_IDENTIFIER`.
- Live, on a simulator of your own: `flutter run -d <its udid> -t lib/main_gallery.dart`.
