# Architecture

The iOS app first: SwiftUI in Swift 6, iOS 18 and later, one Xcode project (`Tidepool.xcodeproj`) whose target reads
the `Tidepool/` folder as it is (a file added there is built, no project edit); its theme in `Tidepool/Theme/Theme.swift`,
its colours and images in `Tidepool/Assets.xcassets`. Android comes after, in Jetpack Compose, on the same design
tokens.

## Layers

`Tidepool/Screens/` screens and navigation only; `Tidepool/Components/` presentation; `Tidepool/Data/` the rules and
the data access.
