# Architecture

One part: a Flutter app in Dart (Material 3), built for iOS; its theme in `lib/theme/theme.dart`. No platform folder
yet: `flutter create --platforms=ios .` adds `ios/` before the first run in the simulator.

## Layers

`lib/screens/` screens and navigation only; `lib/widgets/` presentation; `lib/data/` the rules (the natural-language
parser, the repeats) and the data access.
