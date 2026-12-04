// The design guard: every Flutter file of the app takes its colours, sizes, radii, opacities and fonts from the theme
// generated from `.jarvis/design/tokens.json` (`AppColors`, `AppSpace`, `AppRadius`, `AppText`…), and holds none of
// the AI look's mechanical tells. It reads the sources from disk, so it runs with `flutter test`.
//
// A finding: put the value on a role of the theme. A value no role holds becomes a token in `tokens.json`, then
// `node tool/tokens/tokens.mjs`. An exception goes into `allowed` only on the person's word, with their reason.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

// Settings, filled when the guard is added.

/// The project's root (where `tool/tokens/` is), from the package's folder (`flutter test` runs there).
const root = '.';

/// The app's sources, from the root: every `.dart` file below them that imports Flutter is held.
const sources = ['lib'];

/// Hand-written theme files, from the root, skipped like the generated outputs of `tool/tokens/config.json`.
const theme = <String>[];

/// Wanted exceptions, each on the person's word: the rule, the text it allows, a file (a path's end, or null for any)
/// and their reason.
const allowed = <Allowed>[
  // Allowed(rule: 'sparkle', match: 'Icons.auto_awesome', file: null, reason: "<the person's reason, design.md>"),
];

/// The known deviations of an app that had drift when the guard came, from the root: debt that only shrinks. Written
/// once by `DESIGN_GUARD_BASELINE=write flutter test test/design_guard_test.dart`, on the person's word.
const baselineFile = 'test/design-guard-baseline.txt';

// The rules.

const _nonZero = r'-?(?:[1-9]\d*(?:\.\d+)?|0?\.\d*[1-9]\d*)';
const _fraction = r'0?\.\d*[1-9]\d*';
const _call = r'(?:[^()]|\((?:[^()]|\([^()]*\))*\))*';
const _args = r'(?:[^()]|\([^()]*\))*?';
const _value = r'(?:(?:[^()]|\([^()]*\))*?(?:\([^()]*?)?[(,:?])?[ \t\n]*';

const rules = <(String, String)>[
  ('raw-colour', r'\bColor\(\s*0x|\bColor\.from(?:ARGB|RGBO)\(|\b(?:Colors|CupertinoColors)\.(?!transparent\b)\w+'),
  ('raw-font-size', r'\bfontSize:\s*' + _nonZero),
  ('raw-font', r'''\bfontFamily:\s*['"]|\bGoogleFonts\.\w+\('''),
  ('raw-spacing', r'\b(?:EdgeInsets|EdgeInsetsDirectional)\.\w+\(' + _value + _nonZero + r'[ \t\n]*[,)]'),
  ('raw-spacing', r'\b(?:spacing|runSpacing|mainAxisSpacing|crossAxisSpacing):\s*' + _nonZero + r'\b'),
  ('raw-size', r'\b(?:SizedBox|Container|ConstrainedBox|BoxConstraints|Icon)\(' + _args + r'\b(?:width|height|size|minWidth|maxWidth|minHeight|maxHeight):\s*' + _nonZero + r'\b'),
  ('raw-radius', r'\b(?:BorderRadius|Radius|BorderRadiusDirectional)\.(?:circular|all|only|vertical|horizontal|elliptical)\(' + _value + _nonZero + r'[ \t\n]*[,)]'),
  ('raw-opacity', r'\.with(?:Opacity|Values)\(' + _value + _fraction + r'[ \t\n]*[,)]|\.withAlpha\(\s*' + _nonZero + r'|\bopacity:\s*' + _value + _fraction + r'[ \t\n]*[,)]'),
  ('raw-shadow', r'\bBoxShadow\(' + _args + r'\b(?:blurRadius|spreadRadius):\s*' + _nonZero + r'\b|\bBoxShadow\(' + _args + r'\boffset:\s*Offset\(\s*(?:0(?:\.0)?\s*,\s*)?' + _nonZero),
  ('sparkle', r'\b\w*(?:auto_awesome|auto_fix|[Ss]parkle|MagicWand|magic_wand|[Ww]and(?:Sparkles|Magic|2\b))\w*|[✦✧✨❇❈⁂]'),
  // Gradient text: a shader over text, or a paint's shader on its style.
  ('gradient-text', r'\bShaderMask\(' + _call + r'\bText\(|\bforeground:\s*Paint\(\)\s*\.\.shader'),
  // A coloured shadow with no offset is a halo; two shadows on one box, a glow.
  ('glow', r'\bBoxShadow\((?=' + _call + r'\bcolor:)(?!' + _call + r'\boffset:\s*(?!Offset\.zero|Offset\(\s*0(?:\.0)?\s*,\s*0(?:\.0)?\s*\)))(?!\s*color:\s*Colors\.(?:black\w*|transparent)\b)' + _call + r'\)'),
  ('glow', r'\bboxShadow:\s*\[\s*BoxShadow\(' + _call + r'\)\s*,\s*BoxShadow\('),
  ('bounce', r'\bCurves\.(?:bounce\w*|elastic\w*|easeInBack|easeOutBack|easeInOutBack)\b'),
];

// The tests.

void main() {
  test('the screens hold no raw value nor the AI look', () {
    final files = screens();
    expect(files, isNotEmpty, reason: 'No Flutter file found under $sources: check `root` and `sources`');
    final found = files.expand(findings).where((f) => !allowed.any((a) => a.allows(f))).toList();
    final baseline = File('$root/$baselineFile');
    if (Platform.environment['DESIGN_GUARD_BASELINE'] == 'write') {
      baseline.writeAsStringSync('${(found.map((f) => f.entry).toList()..sort()).join('\n')}\n');
      return;
    }
    final debt = baseline.existsSync() ? baseline.readAsLinesSync().where((l) => l.isNotEmpty).toList() : <String>[];
    final fresh = found.where((f) => !debt.remove(f.entry)).toList();
    final report = [
      if (fresh.isNotEmpty) '''
Design guard: ${fresh.length} finding(s) in ${files.length} files.
${fresh.join('\n')}
Put each value on a role of the theme; a value no role holds becomes a token in .jarvis/design/tokens.json, then
`node tool/tokens/tokens.mjs`. An exception goes into `allowed` only on the person's word, with their reason.
The baseline is never regenerated to take a new finding in.''',
      if (debt.isNotEmpty)
        'Design guard: ${debt.length} entry(ies) of $baselineFile no longer found: paid off, delete these lines.\n'
            '${debt.join('\n')}',
    ];
    if (report.isNotEmpty) fail(report.join('\n\n'));
  });

  test('every exception has its reason and still applies', () {
    final found = screens().expand(findings).toList();
    for (final entry in allowed) {
      expect(entry.reason.trim(), isNotEmpty, reason: '${entry.rule} « ${entry.match} »: no reason');
      expect(found.any(entry.allows), isTrue, reason: '${entry.rule} « ${entry.match} » allows nothing any more: remove it');
    }
  });
}

// The engine.

class Allowed {
  const Allowed({required this.rule, required this.match, required this.file, required this.reason});

  final String rule;
  final String match;
  final String? file;
  final String reason;

  bool allows(Finding f) => f.rule == rule && f.text.contains(match) && (file == null || f.path.endsWith(file!));
}

/// A rule broken: where, and the line's text (what `allowed` matches).
class Finding {
  Finding(this.path, this.line, this.rule, this.text);

  final String path;
  final int line;
  final String rule;
  final String text;

  @override
  String toString() => '$path:$line: $rule: ${text.length > 120 ? text.substring(0, 120) : text}';

  /// Its line in the baseline: no line number, so an edit elsewhere keeps it.
  String get entry => '$rule\t$path\t$text';
}

String _norm(String path) => Uri.file(path).normalizePath().toFilePath();

/// Every Flutter file below `sources`, but the theme: the generated outputs and `theme`.
List<File> screens() {
  final skipped = theme.map((t) => _norm('$root/$t')).toList();
  final config = File('$root/tool/tokens/config.json');
  if (config.existsSync()) {
    final output = RegExp(r'"(?:swift|colorsets|dart|kotlin|css)"\s*:\s*"([^"]+)"');
    skipped.addAll(output.allMatches(config.readAsStringSync()).map((m) => _norm('$root/${m[1]}')));
  }
  final out = <File>[];
  for (final source in sources) {
    final folder = Directory('$root/$source');
    if (!folder.existsSync()) continue;
    for (final f in folder.listSync(recursive: true).whereType<File>().where((f) => f.path.endsWith('.dart'))) {
      final path = _norm(f.path);
      if (skipped.any((s) => path == s || path.startsWith('$s/'))) continue;
      if (f.readAsStringSync().contains("import 'package:flutter/")) out.add(f);
    }
  }
  return out..sort((a, b) => a.path.compareTo(b.path));
}

List<Finding> findings(File file) {
  final code = withoutComments(file.readAsStringSync());
  final lines = code.split('\n');
  final path = _norm(file.path).replaceFirst(_norm(root), '').replaceFirst(RegExp(r'^/'), '');
  final out = <Finding>[];
  for (final (id, pattern) in rules) {
    for (final m in RegExp(pattern).allMatches(code)) {
      final line = '\n'.allMatches(code.substring(0, m.start)).length;
      out.add(Finding(path, line + 1, id, lines[line].trim()));
    }
  }
  return out..sort((a, b) => a.line != b.line ? a.line - b.line : a.rule.compareTo(b.rule));
}

/// The source with its comments blanked, strings and line numbers kept.
String withoutComments(String source) {
  final b = source.split('');
  var depth = 0;
  var inLine = false;
  String? string;
  for (var i = 0; i < b.length; i++) {
    final c = b[i];
    final next = i + 1 < b.length ? b[i + 1] : '';
    if (inLine) {
      if (c == '\n') {
        inLine = false;
      } else {
        b[i] = ' ';
      }
    } else if (depth > 0) {
      if (c == '/' && next == '*') {
        depth++;
        b[i] = b[i + 1] = ' ';
        i++;
      } else if (c == '*' && next == '/') {
        depth--;
        b[i] = b[i + 1] = ' ';
        i++;
      } else if (c != '\n') {
        b[i] = ' ';
      }
    } else if (string != null) {
      if (c == r'\') {
        i++;
      } else if (source.startsWith(string, i)) {
        i += string.length - 1;
        string = null;
      }
    } else if (c == '/' && next == '/') {
      inLine = true;
      b[i] = ' ';
    } else if (c == '/' && next == '*') {
      depth = 1;
      b[i] = b[i + 1] = ' ';
      i++;
    } else if (c == '"' || c == "'") {
      string = source.startsWith(c * 3, i) ? c * 3 : c;
      i += string.length - 1;
    }
  }
  return b.join();
}
