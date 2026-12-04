package io.localeatlas

/**
 * Reads the JSON of the library's resources (written by scripts/data.ts) with nothing from the platform, so the
 * library runs on a plain JVM as well as on Android: in an app's local unit tests too. A value comes back as plain
 * Kotlin: an object as a `Map<String, Any?>` in the text's order, an array as a `List<Any?>`, a string, a number (an
 * `Int`, a `Long` past it, a `Double` with a fraction or an exponent), `true`, `false` or `null`.
 *
 * Strict, so that a damaged resource fails at once instead of answering wrong: anything that is not one JSON value
 * (RFC 8259) with only whitespace around it throws `IllegalStateException` saying where, and so do a key given twice
 * in one object, an unpaired surrogate, a raw control character in a string, and a whole number past a `Long`.
 */
internal object Json {
    fun parse(text: String, name: String = "JSON"): Any? = Reader(text, name).run {
        val value = value()
        space()
        if (at < text.length) fail("text after the value")
        value
    }

    @Suppress("UNCHECKED_CAST")
    fun obj(value: Any?): Map<String, Any?> = value as? Map<String, Any?> ?: wrong(value, "an object")

    @Suppress("UNCHECKED_CAST")
    fun array(value: Any?): List<Any?> = value as? List<Any?> ?: wrong(value, "an array")

    fun string(value: Any?): String = value as? String ?: wrong(value, "a string")

    fun int(value: Any?): Int = value as? Int ?: wrong(value, "a whole number")

    fun boolean(value: Any?): Boolean = value as? Boolean ?: wrong(value, "true or false")

    private fun wrong(value: Any?, what: String): Nothing =
        error("locale-atlas: ${value?.let { it::class.simpleName } ?: "null"} where the data should have $what")

    private class Reader(private val s: String, private val name: String) {
        var at = 0

        fun fail(why: String): Nothing = error("locale-atlas: $name is malformed at character $at: $why")

        private fun found(what: String): Nothing =
            fail(if (at == s.length) "the text ends where $what should be" else "'${s[at]}' where $what should be")

        fun space() {
            while (at < s.length && (s[at] == ' ' || s[at] == '\n' || s[at] == '\r' || s[at] == '\t')) at++
        }

        private fun take(c: Char): Boolean = (at < s.length && s[at] == c).also { if (it) at++ }

        private fun need(c: Char) {
            if (!take(c)) found("'$c'")
        }

        fun value(): Any? {
            space()
            if (at == s.length) found("a value")
            return when (s[at]) {
                '{' -> obj()
                '[' -> array()
                '"' -> string()
                't' -> word("true", true)
                'f' -> word("false", false)
                'n' -> word("null", null)
                '-', in '0'..'9' -> number()
                else -> found("a value")
            }
        }

        private fun word(word: String, value: Boolean?): Boolean? {
            if (!s.startsWith(word, at)) found(word)
            at += word.length
            return value
        }

        private fun obj(): Map<String, Any?> {
            val map = LinkedHashMap<String, Any?>()
            at++
            space()
            if (take('}')) return map
            while (true) {
                space()
                if (at == s.length || s[at] != '"') found("a key")
                val key = string()
                if (key in map) fail("the key \"$key\" twice in one object")
                space()
                need(':')
                map[key] = value()
                space()
                if (take('}')) return map
                need(',')
            }
        }

        private fun array(): List<Any?> {
            val list = ArrayList<Any?>()
            at++
            space()
            if (take(']')) return list
            while (true) {
                list += value()
                space()
                if (take(']')) return list
                need(',')
            }
        }

        private fun string(): String {
            val out = StringBuilder()
            at++
            while (true) {
                if (at == s.length) fail("a string that is not closed")
                val c = s[at]
                when {
                    c == '"' -> return out.toString().also { at++ }
                    c == '\\' -> escape(out)
                    c < ' ' -> fail("a raw control character in a string")
                    c.isHighSurrogate() && at + 1 < s.length && s[at + 1].isLowSurrogate() -> {
                        out.append(c).append(s[at + 1])
                        at += 2
                    }
                    c.isSurrogate() -> fail("an unpaired surrogate")
                    else -> {
                        out.append(c)
                        at++
                    }
                }
            }
        }

        private fun escape(out: StringBuilder) {
            at++
            if (at == s.length) fail("a string that is not closed")
            val c = s[at++]
            when (c) {
                '"', '\\', '/' -> out.append(c)
                'b' -> out.append('\b')
                'f' -> out.append('\u000C')
                'n' -> out.append('\n')
                'r' -> out.append('\r')
                't' -> out.append('\t')
                'u' -> {
                    val unit = unit()
                    when {
                        unit.isHighSurrogate() -> {
                            if (!s.startsWith("\\u", at)) fail("an unpaired surrogate")
                            at += 2
                            val low = unit()
                            if (!low.isLowSurrogate()) fail("an unpaired surrogate")
                            out.append(unit).append(low)
                        }
                        unit.isLowSurrogate() -> fail("an unpaired surrogate")
                        else -> out.append(unit)
                    }
                }
                else -> {
                    at -= 2
                    fail("the escape \\$c")
                }
            }
        }

        /** The four hex digits after a \u, ASCII only. */
        private fun unit(): Char {
            var unit = 0
            repeat(4) {
                val d = when (val c = if (at < s.length) s[at] else ' ') {
                    in '0'..'9' -> c - '0'
                    in 'a'..'f' -> c - 'a' + 10
                    in 'A'..'F' -> c - 'A' + 10
                    else -> fail("\\u without four hex digits")
                }
                unit = unit * 16 + d
                at++
            }
            return unit.toChar()
        }

        private fun digits(): Int {
            val from = at
            while (at < s.length && s[at] in '0'..'9') at++
            return at - from
        }

        private fun number(): Number {
            val from = at
            take('-')
            if (!take('0') && digits() == 0) found("a digit")
            var whole = true
            if (take('.')) {
                whole = false
                if (digits() == 0) found("a digit")
            }
            if (take('e') || take('E')) {
                whole = false
                if (!take('+')) take('-')
                if (digits() == 0) found("a digit")
            }
            val text = s.substring(from, at)
            return if (whole) {
                text.toIntOrNull() ?: text.toLongOrNull() ?: fail("$text, a whole number past a Long")
            } else {
                text.toDouble()
            }
        }
    }
}
