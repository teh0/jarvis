import SwiftUI

// The starter's neutral theme: replaced once the design is set.
enum Theme {
    static let background = Color(light: 0xFFFFFF, dark: 0x151718)
    static let text = Color(light: 0x11181C, dark: 0xECEDEE)
    static let tint = Color(light: 0x0A7EA4, dark: 0xFFFFFF)
}

private extension Color {
    init(light: UInt32, dark: UInt32) {
        func rgb(_ hex: UInt32) -> UIColor {
            UIColor(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
        }
        self.init(uiColor: UIColor { $0.userInterfaceStyle == .dark ? rgb(dark) : rgb(light) })
    }
}
