import XCTest

/// The design guard: every SwiftUI file of the app takes its colours, sizes, radii, opacities and fonts from the theme
/// generated from `.jarvis/design/tokens.json` (`Tokens`), and holds none of the AI look's mechanical tells. It reads
/// the sources from disk, so it runs with the unit tests, in the simulator too.
///
/// A finding: put the value on a role of the theme. A value no role holds becomes a token in `tokens.json`, then
/// `node tool/tokens/tokens.mjs`. An exception goes into `allowed` only on the person's word, with their reason.
final class DesignGuardTests: XCTestCase {
    // MARK: Settings, filled when the guard is added

    /// The project's root (where `tool/tokens/` is), from this file's folder.
    static let root = "../"
    /// The app's sources, from the root: every `.swift` file below them that imports SwiftUI is held.
    static let sources = ["App"]
    /// Hand-written theme files, from the root, skipped like the generated outputs of `tool/tokens/config.json`.
    static let theme: [String] = []
    /// Wanted exceptions, each on the person's word: the rule, the text it allows, a file (a path's end, or nil for
    /// any) and their reason.
    static let allowed: [Allowed] = [
        // Allowed(rule: "sparkle", match: "\"sparkle\"", file: nil, reason: "<the person's reason, design.md>"),
    ]

    // MARK: The rules

    static let nonZero = #"-?(?:[1-9]\d*(?:\.\d+)?|0?\.\d*[1-9]\d*)"#
    static let fraction = #"0?\.\d*[1-9]\d*"#
    static let call = #"(?:[^()]|\((?:[^()]|\([^()]*\))*\))*"#
    /// A call's arguments up to a label, one call deep.
    static let args = #"(?:[^()]|\([^()]*\))*?"#
    /// Up to a bare value: at the top, or inside one call (`EdgeInsets(top: 4, …)`, `x ? 1 : 0.4`).
    static let value = #"(?:(?:[^()]|\([^()]*\))*?(?:\([^()]*?)?[(,:?])?[ \t\n]*"#
    static let named = "red|orange|yellow|green|mint|teal|cyan|blue|indigo|purple|pink|brown|gray|grey|white|black"

    static let rules: [(id: String, pattern: String)] = [
        ("raw-colour", ##"\b(?:Color|UIColor)\(\s*(?:red|white|hue|hex|displayP3Red|\.sRGB|\.displayP3|\.linearSRGB|cgColor)\b|#colorLiteral\(|"#[0-9A-Fa-f]{6}(?:[0-9A-Fa-f]{2})?"|\b(?:Color|UIColor)\.(?:\##(named)|system[A-Z]\w*)\b(?!\.set(?:Fill|Stroke)\(\))"##),
        ("raw-colour", ##"\.(?:foregroundStyle|foregroundColor|background|backgroundStyle|tint|fill|stroke|strokeBorder|border|accentColor|listRowBackground|shadow)\(\##(args)(?<![\w.])\.(?:\##(named))\b"##),
        ("raw-font-size", ##"(?:\.system|\.custom|Font\.custom|UIFont\.systemFont|UIFont\.monospacedSystemFont|UIFont)\(\##(args)\b(?:size|ofSize):\s*\d"##),
        ("raw-font", ##"\.custom\(\s*"|UIFont\(\s*name:\s*""##),
        ("raw-spacing", ##"\.padding\(\##(value)\##(nonZero)[ \t\n]*[,)]"##),
        ("raw-spacing", ##"\b(?:VStack|HStack|ZStack|LazyVStack|LazyHStack|LazyVGrid|LazyHGrid|Grid|GridItem|Spacer)\(\##(args)\b(?:spacing|horizontalSpacing|verticalSpacing|minLength):[ \t]*\##(nonZero)\b"##),
        ("raw-size", ##"\.frame\(\##(args)\b(?:width|height|minWidth|maxWidth|minHeight|maxHeight|idealWidth|idealHeight):[ \t]*\##(nonZero)\b"##),
        ("raw-radius", ##"\b(?:RoundedRectangle|UnevenRoundedRectangle|\.rect|\.roundedRectangle)\(\##(args)\b(?:cornerRadius|topLeadingRadius|topTrailingRadius|bottomLeadingRadius|bottomTrailingRadius):[ \t]*\##(nonZero)\b|\.cornerRadius\([ \t]*\##(nonZero)\b"##),
        ("raw-opacity", ##"\.opacity\(\##(value)\##(fraction)[ \t\n]*[,)]|\bopacity:[ \t]*\##(fraction)\b"##),
        ("raw-shadow", ##"\.shadow\(\##(args)\b(?:radius|x|y):[ \t]*\##(nonZero)\b"##),
        ("sparkle", ##""[^"\n]*(?:sparkle|wand\.and\.)[^"\n]*"|[✦✧✨❇❈⁂]"##),
        ("gradient-text", ##"\.foregroundStyle\([^)]*?(?:Gradient\b|\.(?:linear|radial|angular|elliptical|conic)Gradient\b|\.gradient\b)"##),
        // A coloured shadow with no offset is a halo; two shadows in a row, a glow.
        ("glow", ##"\.shadow\((?=\##(call)\bcolor:)(?!\s*color:\s*(?:Color)?\.(?:black|clear)\b)(?!\##(call)\b[xy]:[ \t]*(?!0\b|0\.0\b)[^,)\s])\##(call)\)"##),
        ("glow", ##"\.shadow\(\##(call)\)\s*\.shadow\("##),
        ("bounce", ##"\.bouncy\b|\b(?:extraBounce|bounce):[ \t]*\##(fraction)|\.interpolatingSpring\("##),
    ]

    // MARK: The tests

    func testScreensHoldNoRawValueNorAILook() throws {
        let files = try Self.screens()
        XCTAssertFalse(files.isEmpty, "No SwiftUI file found under \(Self.sources): check `root` and `sources`")
        let findings = try files.flatMap(Self.findings(in:)).filter { !Self.isAllowed($0) }
        if ProcessInfo.processInfo.environment["DESIGN_GUARD_BASELINE"] == "write" {
            try (findings.map(\.entry).sorted().joined(separator: "\n") + "\n").write(to: Self.baselineURL, atomically: true, encoding: .utf8)
            return
        }
        var debt = ((try? String(contentsOf: Self.baselineURL, encoding: .utf8)) ?? "").split(separator: "\n").map(String.init)
        var new: [Finding] = []
        for f in findings {
            if let i = debt.firstIndex(of: f.entry) { debt.remove(at: i) } else { new.append(f) }
        }
        XCTAssertTrue(new.isEmpty, """
            Design guard: \(new.count) finding(s) in \(files.count) files.
            \(new.map(\.description).joined(separator: "\n"))
            Put each value on a role of the theme (Tokens); a value no role holds becomes a token in \
            .jarvis/design/tokens.json, then `node tool/tokens/tokens.mjs`. An exception goes into `allowed` only on \
            the person's word, with their reason. The baseline is never regenerated to take a new finding in.
            """)
        XCTAssertTrue(debt.isEmpty, """
            Design guard: \(debt.count) entry(ies) of \(Self.baselineURL.lastPathComponent) no longer found: paid off, \
            delete these lines.
            \(debt.joined(separator: "\n"))
            """)
    }

    func testEveryExceptionHasItsReasonAndStillApplies() throws {
        let findings = try Self.screens().flatMap(Self.findings(in:))
        for entry in Self.allowed {
            XCTAssertFalse(entry.reason.trimmingCharacters(in: .whitespaces).isEmpty, "\(entry.rule) « \(entry.match) »: no reason")
            XCTAssertTrue(findings.contains { entry.allows($0) }, "\(entry.rule) « \(entry.match) » allows nothing any more: remove it")
        }
    }

    // MARK: The engine

    struct Allowed {
        let rule: String
        let match: String
        let file: String?
        let reason: String

        func allows(_ f: Finding) -> Bool {
            f.rule == rule && f.text.contains(match) && (file.map { f.path.hasSuffix($0) } ?? true)
        }
    }

    /// A rule broken: where, and the line's text (what `allowed` matches).
    struct Finding: CustomStringConvertible {
        let path: String, line: Int, rule: String, text: String
        var description: String { "\(path):\(line): \(rule): \(text.prefix(120))" }
        /// Its line in the baseline: no line number, so an edit elsewhere keeps it.
        var entry: String { "\(rule)\t\(path)\t\(text)" }
    }

    /// The known deviations of an app that had drift when the guard came: debt that only shrinks. Written once by
    /// `DESIGN_GUARD_BASELINE=write` (`TEST_RUNNER_DESIGN_GUARD_BASELINE=write` through `xcodebuild`), on the
    /// person's word.
    static var baselineURL: URL { URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("design-guard-baseline.txt") }

    static func isAllowed(_ f: Finding) -> Bool { allowed.contains { $0.allows(f) } }

    static var rootURL: URL {
        URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent(root).standardizedFileURL
    }

    /// Every SwiftUI file below `sources`, but the theme: the generated outputs and `theme`.
    static func screens() throws -> [URL] {
        var skipped = theme.map { rootURL.appendingPathComponent($0).standardizedFileURL.path }
        if let config = try? String(contentsOf: rootURL.appendingPathComponent("tool/tokens/config.json"), encoding: .utf8) {
            let output = try NSRegularExpression(pattern: #""(?:swift|colorsets|dart|kotlin|css)"\s*:\s*"([^"]+)""#)
            for m in output.matches(in: config, range: NSRange(config.startIndex..., in: config)) {
                if let r = Range(m.range(at: 1), in: config) { skipped.append(rootURL.appendingPathComponent(String(config[r])).standardizedFileURL.path) }
            }
        }
        var out: [URL] = []
        for source in sources {
            let folder = rootURL.appendingPathComponent(source)
            guard let walker = FileManager.default.enumerator(at: folder, includingPropertiesForKeys: nil) else { continue }
            for case let url as URL in walker where url.pathExtension == "swift" {
                let path = url.standardizedFileURL.path
                if skipped.contains(where: { path == $0 || path.hasPrefix($0 + "/") }) { continue }
                if (try? String(contentsOf: url, encoding: .utf8))?.contains("import SwiftUI") == true { out.append(url) }
            }
        }
        return out.sorted { $0.path < $1.path }
    }

    static func findings(in url: URL) throws -> [Finding] {
        let code = withoutComments(try String(contentsOf: url, encoding: .utf8))
        let path = String(url.standardizedFileURL.path.dropFirst(rootURL.path.count)).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let ns = code as NSString
        let lines = code.components(separatedBy: "\n")
        var newlines: [Int] = []
        for i in 0..<ns.length where ns.character(at: i) == 10 { newlines.append(i) }
        var out: [Finding] = []
        for (id, pattern) in rules {
            let regex = try NSRegularExpression(pattern: pattern)
            for m in regex.matches(in: code, range: NSRange(location: 0, length: ns.length)) {
                let line = newlines.prefix { $0 < m.range.location }.count
                out.append(Finding(path: path, line: line + 1, rule: id, text: lines[line].trimmingCharacters(in: .whitespaces)))
            }
        }
        return out.sorted { ($0.line, $0.rule) < ($1.line, $1.rule) }
    }

    /// The source with its comments blanked, strings and line numbers kept.
    static func withoutComments(_ source: String) -> String {
        var b = Array(source.utf8), i = 0, depth = 0
        var inLine = false, string: [UInt8]? = nil
        let quote = UInt8(ascii: "\""), slash = UInt8(ascii: "/"), star = UInt8(ascii: "*"), newline = UInt8(10)
        while i < b.count {
            let c = b[i], next = i + 1 < b.count ? b[i + 1] : 0
            if inLine {
                if c == newline { inLine = false } else { b[i] = 32 }
            } else if depth > 0 {
                if c == slash && next == star { depth += 1; b[i] = 32; b[i + 1] = 32; i += 1 }
                else if c == star && next == slash { depth -= 1; b[i] = 32; b[i + 1] = 32; i += 1 }
                else if c != newline { b[i] = 32 }
            } else if let end = string {
                if c == UInt8(ascii: "\\") { i += 1 }
                else if b[i...].starts(with: end) { i += end.count - 1; string = nil }
            } else if c == slash && next == slash {
                inLine = true; b[i] = 32
            } else if c == slash && next == star {
                depth = 1; b[i] = 32; b[i + 1] = 32; i += 1
            } else if c == quote {
                string = b[i...].starts(with: [quote, quote, quote]) ? [quote, quote, quote] : [quote]
                i += string!.count - 1
            }
            i += 1
        }
        return String(decoding: b, as: UTF8.self)
    }
}
