import java.io.File
import org.junit.Assert.fail
import org.junit.Test

/**
 * The design guard: every Compose file of the app takes its colours, sizes, radii, opacities and fonts from the theme
 * generated from `.jarvis/design/tokens.json` (`AppColors`, `AppSpace`, `AppRadius`, `AppText`…), and holds none of
 * the AI look's mechanical tells. It reads the sources from disk, so it runs with the module's unit tests.
 *
 * A finding: put the value on a role of the theme. A value no role holds becomes a token in `tokens.json`, then
 * `node tool/tokens/tokens.mjs`. An exception goes into `allowed` only on the person's word, with their reason.
 */
class DesignGuardTest {
    companion object {
        // Settings, filled when the guard is added.

        /** The project's root (where `tool/tokens/` is), from the module's folder (unit tests run there). */
        const val ROOT = ".."

        /** The app's sources, from the root: every `.kt` file below them that imports Compose is held. */
        val SOURCES = listOf("app/src/main")

        /** Hand-written theme files, from the root, skipped like the generated outputs of `tool/tokens/config.json`. */
        val THEME = listOf<String>()

        /** Wanted exceptions, each on the person's word: the rule, the text it allows, a file (a path's end, or null for any) and their reason. */
        val ALLOWED = listOf<Allowed>(
            // Allowed(rule = "sparkle", match = "AutoAwesome", file = null, reason = "<the person's reason, design.md>"),
        )

        /**
         * The known deviations of an app that had drift when the guard came, from the module's folder: debt that only
         * shrinks. Written once by `DESIGN_GUARD_BASELINE=write ./gradlew test`, on the person's word.
         */
        const val BASELINE = "src/test/design-guard-baseline.txt"

        // The rules.

        private const val NON_ZERO = """(?:[1-9]\d*(?:\.\d+)?|0?\.\d*[1-9]\d*)"""
        private const val FRACTION = """0?\.\d*[1-9]\d*"""
        private const val CALL = """(?:[^()]|\((?:[^()]|\([^()]*\))*\))*"""
        private const val ARGS = """(?:[^()]|\([^()]*\))*?"""
        private const val DP = """(?<![\w.])-?$NON_ZERO\.dp\b"""

        val RULES = listOf(
            "raw-colour" to """\bColor\(\s*(?:0x|\d|red\s*=)|\bColor\.(?:Red|Green|Blue|Yellow|Cyan|Magenta|Gray|LightGray|DarkGray|White|Black)\b|\bColor\.(?:parseColor|rgb|argb)\(""",
            "raw-font-size" to """(?<![\w.])$NON_ZERO\.(?:sp|em)\b""",
            "raw-font" to """\bFontFamily\(|\bFontFamily\.(?:Serif|SansSerif|Monospace|Cursive)\b""",
            "raw-spacing" to """(?:\.padding|\bPaddingValues|\bArrangement\.spacedBy|\.offset)\($ARGS$DP""",
            "raw-size" to """\.(?:size|width|height|requiredSize|requiredWidth|requiredHeight|sizeIn|widthIn|heightIn|defaultMinSize)\($ARGS$DP""",
            "raw-radius" to """\b(?:RoundedCornerShape|CutCornerShape|CornerSize)\($ARGS$DP""",
            "raw-opacity" to """\.alpha\($ARGS(?<![\w.])$FRACTION|\balpha\s*=\s*$FRACTION""",
            "raw-shadow" to """\b(?:e|\w+E)levation\s*=\s*$DP|\.shadow\(\s*$DP""",
            "sparkle" to """\bIcons\.(?:\w+\.)?(?:AutoAwesome|AutoFix)\w*|\b\w*(?:Sparkle|MagicWand|WandSparkles)\w*|[✦✧✨❇❈⁂]""",
            // Gradient text: a brush on a text or its style.
            "gradient-text" to """\b(?:Text|BasicText|TextStyle)\((?=$CALL\bbrush\s*=)$CALL\)""",
            // A coloured shadow is a glow; two shadows in a row too.
            "glow" to """\.shadow\((?=$CALL\b(?:ambientColor|spotColor)\s*=\s*(?!Color\.(?:Black|Transparent)\b))$CALL\)""",
            "glow" to """\.shadow\($CALL\)\s*\.shadow\(""",
            "bounce" to """\bSpring\.DampingRatio(?:Low|Medium|High)Bouncy\b|\bEase(?:In|Out|InOut)(?:Bounce|Back|Elastic)\b""",
        )

        private val root get() = File(ROOT).canonicalFile

        /** Every Compose file below `SOURCES`, but the theme: the generated outputs and `THEME`. */
        fun screens(): List<File> {
            val skipped = THEME.map { File(root, it).canonicalPath }.toMutableList()
            val config = File(root, "tool/tokens/config.json")
            if (config.exists()) {
                val output = Regex(""""(?:swift|colorsets|dart|kotlin|css)"\s*:\s*"([^"]+)"""")
                skipped += output.findAll(config.readText()).map { File(root, it.groupValues[1]).canonicalPath }
            }
            return SOURCES.flatMap { File(root, it).walkTopDown().filter { f -> f.isFile && f.extension == "kt" }.toList() }
                .filter { f -> skipped.none { f.canonicalPath == it || f.canonicalPath.startsWith(it + File.separator) } }
                .filter { it.readText().contains("import androidx.compose") }
                .sortedBy { it.path }
        }

        fun findings(file: File): List<Finding> {
            val code = withoutComments(file.readText())
            val lines = code.split("\n")
            val path = file.canonicalFile.relativeTo(root).path
            return RULES.flatMap { (id, pattern) ->
                Regex(pattern).findAll(code).map { m ->
                    val line = code.substring(0, m.range.first).count { it == '\n' }
                    Finding(path, line + 1, id, lines[line].trim())
                }.toList()
            }.sortedWith(compareBy({ it.line }, { it.rule }))
        }

        /** The source with its comments blanked, strings and line numbers kept. */
        fun withoutComments(source: String): String {
            val b = source.toCharArray()
            var i = 0
            var depth = 0
            var inLine = false
            var string: String? = null
            while (i < b.size) {
                val c = b[i]
                val next = if (i + 1 < b.size) b[i + 1] else ' '
                when {
                    inLine -> if (c == '\n') inLine = false else b[i] = ' '
                    depth > 0 -> when {
                        c == '/' && next == '*' -> { depth++; b[i] = ' '; b[i + 1] = ' '; i++ }
                        c == '*' && next == '/' -> { depth--; b[i] = ' '; b[i + 1] = ' '; i++ }
                        c != '\n' -> b[i] = ' '
                    }
                    string != null -> when {
                        c == '\\' -> i++
                        source.startsWith(string!!, i) -> { i += string!!.length - 1; string = null }
                    }
                    c == '/' && next == '/' -> { inLine = true; b[i] = ' ' }
                    c == '/' && next == '*' -> { depth = 1; b[i] = ' '; b[i + 1] = ' '; i++ }
                    c == '"' -> { string = if (source.startsWith("\"\"\"", i)) "\"\"\"" else "\""; i += string!!.length - 1 }
                }
                i++
            }
            return String(b)
        }
    }

    data class Allowed(val rule: String, val match: String, val file: String?, val reason: String) {
        fun allows(f: Finding) = f.rule == rule && f.text.contains(match) && (file == null || f.path.endsWith(file))
    }

    /** A rule broken: where, and the line's text (what `ALLOWED` matches). */
    data class Finding(val path: String, val line: Int, val rule: String, val text: String) {
        override fun toString() = "$path:$line: $rule: ${text.take(120)}"

        /** Its line in the baseline: no line number, so an edit elsewhere keeps it. */
        val entry get() = "$rule\t$path\t$text"
    }

    @Test
    fun theScreensHoldNoRawValueNorTheAILook() {
        val files = screens()
        if (files.isEmpty()) fail("No Compose file found under $SOURCES: check ROOT and SOURCES")
        val found = files.flatMap(::findings).filter { f -> ALLOWED.none { it.allows(f) } }
        val baseline = File(BASELINE)
        if (System.getenv("DESIGN_GUARD_BASELINE") == "write") {
            baseline.writeText(found.map { it.entry }.sorted().joinToString("\n") + "\n")
            return
        }
        val debt = if (baseline.exists()) baseline.readLines().filter { it.isNotEmpty() }.toMutableList() else mutableListOf()
        val fresh = found.filter { !debt.remove(it.entry) }
        val report = listOfNotNull(
            if (fresh.isEmpty()) null else
                "Design guard: ${fresh.size} finding(s) in ${files.size} files.\n${fresh.joinToString("\n")}\n" +
                    "Put each value on a role of the theme; a value no role holds becomes a token in .jarvis/design/tokens.json, " +
                    "then `node tool/tokens/tokens.mjs`. An exception goes into ALLOWED only on the person's word, with their reason. " +
                    "The baseline is never regenerated to take a new finding in.",
            if (debt.isEmpty()) null else
                "Design guard: ${debt.size} entry(ies) of $BASELINE no longer found: paid off, delete these lines.\n${debt.joinToString("\n")}",
        )
        if (report.isNotEmpty()) fail(report.joinToString("\n\n"))
    }

    @Test
    fun everyExceptionHasItsReasonAndStillApplies() {
        val found = screens().flatMap(::findings)
        for (entry in ALLOWED) {
            if (entry.reason.isBlank()) fail("${entry.rule} « ${entry.match} »: no reason")
            if (found.none(entry::allows)) fail("${entry.rule} « ${entry.match} » allows nothing any more: remove it")
        }
    }
}
