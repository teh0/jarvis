# Architecture

One part: an Expo app (React Native, Expo Router) in TypeScript, built for iOS; its theme in `theme/colors.ts`.

## Layers

`app/` screens and navigation only; `components/` presentation; `lib/` the rules (the natural-language parser, the
repeats) and the data access.
