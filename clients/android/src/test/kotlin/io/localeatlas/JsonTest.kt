package io.localeatlas

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

// The library reads its resources with its own reader (Json.kt): these plain JVM tests have no JSON parser on their
// classpath, as an app's local unit tests have none, and the library answers all the same (GoldenTest asks it all).
class JsonTest {
    @Test
    fun theLibraryNeedsNoParserOnTheClasspath() {
        // The platform's JSON classes are there only as android.jar's stubs, which throw when used: a real one on the
        // test classpath would make every other test here prove nothing.
        val stub = runCatching {
            val type = Class.forName("org.json.JSONObject")
            type.getMethod("length").invoke(type.getConstructor(String::class.java).newInstance("{\"a\":1}"))
        }
        assertTrue("a JSON parser on the test classpath answered ${stub.getOrNull()}", stub.isFailure)
        assertEquals("UY", LocaleAtlas.country("URY")?.code)
        assertEquals("DE", LocaleAtlas.countryNamed("Alemania")?.code)
        assertEquals(2, LocaleAtlas.currency("UYU")?.minorUnits)
        assertEquals("Brasil", LocaleAtlas.names("es").country("BR"))
        assertEquals("Mercosur", LocaleAtlas.collection("mercosur")?.name("es"))
        assertEquals("EU", LocaleAtlas.currencyRegion("EUR"))
    }

    @Test
    fun valuesArePlainKotlin() {
        assertEquals(
            mapOf("b" to listOf(0, -2, 2147483648L, -9223372036854775807L, 1.5, -0.25, 2e3, 1E-2, true, false, null), "a" to "x"),
            Json.parse(" {\"b\" : [0,-2,2147483648,-9223372036854775807,1.5,-0.25,2e3,1E-2,true,false,null],\n\t\"a\":\"x\"}\r\n"),
        )
        assertEquals(listOf("b", "a"), Json.obj(Json.parse("{\"b\":1,\"a\":2}")).keys.toList())
        assertEquals(emptyMap<String, Any?>(), Json.parse("{ }"))
        assertEquals(emptyList<Any?>(), Json.parse("[]"))
        assertEquals(listOf(listOf(emptyMap<String, Any?>())), Json.parse("[[{}]]"))
        assertEquals(null, Json.parse("null"))
        assertEquals("", Json.parse("\"\""))
    }

    @Test
    fun everyEscape() {
        val escaped = """\" \\ \/ \b \f \n \r \t \u00e9 \u0000 \uffff \uD83D\uDE00 \ud83c\uddfa\ud83c\uddfe"""
        assertEquals("\" \\ / \b \u000C \n \r \t é \u0000 \uFFFF 😀 🇺🇾", Json.parse("\"$escaped\""))
        assertEquals("Åland 😀", Json.parse("\"Åland 😀\""))
        assertEquals(mapOf("a\"b" to "\u0041"), Json.parse("{\"a\\\"b\":\"\\u0041\"}"))
    }

    @Test
    fun anythingMalformedThrows() {
        val bad = listOf(
            "", " ", "{", "}", "[", "[1,]", "[,1]", "[1 2]", "{\"a\":1,}", "{\"a\" 1}", "{a:1}", "{\"a\":}", "{1:2}", "{\"a\":1 \"b\":2}",
            "01", "-", "-a", "1.", ".5", "1e", "1e+", "+1", "0x1", "99999999999999999999", "NaN", "Infinity",
            "tru", "nul", "True", "'a'", "[] []", "1 2", "\uFEFF{}",
            "\"abc", "\"a\\x\"", "\"\\u12\"", "\"\\u12g4\"", "\"\\u０１２３\"", "\"a\nb\"", "\"\t\"", "\"\u0001\"",
            "\"\\uD83D\"", "\"\\uD83Dx\"", "\"\\uD83D\\u0041\"", "\"\\uDE00\"", "\"\uD83D\"", "\"\uDE00\uD83D\"",
            "{\"a\":1,\"a\":1}",
        )
        for (text in bad) assertThrows(text, IllegalStateException::class.java) { Json.parse(text) }
        val message = assertThrows(IllegalStateException::class.java) { Json.parse("[1,\n2,]", "names/xx.json") }.message
        assertEquals("locale-atlas: names/xx.json is malformed at character 6: ']' where a value should be", message)
    }

    @Test
    fun typesAreChecked() {
        assertThrows(IllegalStateException::class.java) { Json.string(1) }
        assertThrows(IllegalStateException::class.java) { Json.int(1L) }
        assertThrows(IllegalStateException::class.java) { Json.int("1") }
        assertThrows(IllegalStateException::class.java) { Json.boolean(null) }
        assertThrows(IllegalStateException::class.java) { Json.obj(listOf<Any?>()) }
        assertThrows(IllegalStateException::class.java) { Json.array(mapOf<String, Any?>()) }
    }
}
