package io.localeatlas

import java.io.File
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

// The Kotlin API answers what test/golden.json says the JavaScript one answers (scripts/golden.ts writes it, and npm
// test checks it is current): the same countries, currencies, names, languages, collections and flags.
class GoldenTest {
    private val golden = JSONObject(File("../../test/golden.json").readText())

    /** A JSON value as plain Kotlin: maps, lists, strings, numbers, booleans and nulls. */
    private fun plain(v: Any?): Any? = when (v) {
        null, JSONObject.NULL -> null
        is JSONObject -> v.keys().asSequence().associateWith { plain(v.get(it)) }
        is JSONArray -> List(v.length()) { plain(v.get(it)) }
        else -> v
    }

    private fun natives(list: List<LocaleAtlas.NativeName>) = list.map { mapOf("lang" to it.lang, "name" to it.name) }

    private fun json(c: LocaleAtlas.Country?): Any? = c?.let {
        mapOf(
            "code" to it.code, "alpha3" to it.alpha3, "numeric" to it.numeric, "status" to it.status.id, "emoji" to it.emoji,
            "continent" to it.continent?.id, "languages" to it.languages, "currencies" to it.currencies,
            "callingCodes" to it.callingCodes, "tld" to it.tld, "timezones" to it.timezones, "nativeNames" to natives(it.nativeNames),
        )
    }

    private fun json(c: LocaleAtlas.Currency?): Any? = c?.let {
        mapOf(
            "code" to it.code, "numeric" to it.numeric, "minorUnits" to it.minorUnits, "iso" to it.isIso, "kind" to it.kind.id,
            "isoEquivalent" to it.isoEquivalent,
            "symbols" to mapOf("code" to it.symbols.code, "international" to it.symbols.international, "local" to it.symbols.local),
            "nativeNames" to natives(it.nativeNames), "countries" to it.countries, "flagRegion" to it.flagRegion,
        )
    }

    @Test
    fun countriesAsTheWebAnswers() {
        val queries = golden.getJSONObject("countries")
        for (q in queries.keys()) assertEquals(q, plain(queries.get(q)), json(LocaleAtlas.country(q)))
        assertEquals(golden.getJSONObject("counts").getInt("countries"), LocaleAtlas.countries.size)
        assertEquals(LocaleAtlas.countries.map { it.code }.sorted(), LocaleAtlas.countries.map { it.code })
        assertEquals(golden.getString("tzdb"), LocaleAtlas.tzdbVersion)
    }

    @Test
    fun currenciesAsTheWebAnswers() {
        val queries = golden.getJSONObject("currencies")
        for (q in queries.keys()) assertEquals(q, plain(queries.get(q)), json(LocaleAtlas.currency(q)))
        assertEquals(golden.getJSONObject("counts").getInt("currencies"), LocaleAtlas.currencies.size)
    }

    @Test
    fun namesAsTheWebAnswers() {
        assertEquals(plain(golden.getJSONArray("languages")), LocaleAtlas.languages)
        val all = golden.getJSONObject("names")
        assertEquals(LocaleAtlas.languages.toSet(), all.keys().asSequence().toSet())
        for (language in all.keys()) {
            val names = LocaleAtlas.names(language)
            assertEquals(language, names.language)
            val countries = all.getJSONObject(language).getJSONObject("countries")
            for (q in countries.keys()) assertEquals("$language $q", plain(countries.get(q)), names.country(q))
            val currencies = all.getJSONObject(language).getJSONObject("currencies")
            for (q in currencies.keys()) assertEquals("$language $q", plain(currencies.get(q)), names.currency(q))
            val collections = all.getJSONObject(language).getJSONObject("collections")
            for (q in collections.keys()) assertEquals("$language $q", plain(collections.get(q)), names.collection(q))
            // Every language names every code.
            for (c in LocaleAtlas.countries) assertNotNull("$language ${c.code}", names.country(c.code))
            for (c in LocaleAtlas.currencies) assertNotNull("$language ${c.code}", names.currency(c.code))
            for (c in LocaleAtlas.collections) assertNotNull("$language ${c.id}", names.collection(c.id))
        }
        assertEquals(LocaleAtlas.names("es").country("UY"), LocaleAtlas.country("UY")!!.name("es-UY"))
        assertEquals(LocaleAtlas.names("en").currency("UYU"), LocaleAtlas.currency("UYU")!!.name("en"))
    }

    @Test
    fun languagesAsTheWebNegotiates() {
        val rows = golden.getJSONArray("language")
        assertTrue(rows.length() > 0)
        for (i in 0 until rows.length()) {
            val row = rows.getJSONObject(i)
            @Suppress("UNCHECKED_CAST")
            val preferred = plain(row.getJSONArray("preferred")) as List<String>
            assertEquals(preferred.toString(), row.getString("language"), LocaleAtlas.language(preferred))
        }
        assertEquals("zh-Hant", LocaleAtlas.names(listOf("ja", "zh-TW")).language)
    }

    @Test
    fun collectionsAsTheWebHasThem() {
        val expected = plain(golden.getJSONArray("collections"))
        val mine = LocaleAtlas.collections.map {
            mapOf(
                "id" to it.id, "kind" to it.kind.id, "definition" to it.definition, "members" to it.members,
                "countries" to it.countries.map { c -> c.code }, "notes" to it.notes, "asOf" to it.asOf, "sources" to it.sources,
                "volatility" to it.volatility,
            )
        }
        assertEquals(expected, mine)
        val lookups = golden.getJSONObject("collection")
        for (q in lookups.keys()) assertEquals(q, plain(lookups.get(q)), LocaleAtlas.collection(q)?.id)
        assertEquals(golden.getString("collectionsAsOf"), LocaleAtlas.collectionsAsOf)
    }

    @Test
    fun supportedAsTheWebAnswers() {
        val rows = golden.getJSONArray("supported")
        for (i in 0 until rows.length()) {
            val row = rows.getJSONObject(i)
            // `include: null` is include left out.
            @Suppress("UNCHECKED_CAST")
            val include = plain(row.get("include")) as List<String>?
            @Suppress("UNCHECKED_CAST")
            val exclude = plain(row.getJSONArray("exclude")) as List<String>
            if (row.isNull("codes")) {
                assertThrows(IllegalArgumentException::class.java) { LocaleAtlas.supported(include, exclude) }
            } else {
                assertEquals("$include $exclude", plain(row.getJSONArray("codes")), LocaleAtlas.supported(include, exclude).map { it.code })
            }
        }
    }

    @Test
    fun flagsAsTheWebAnswers() {
        val regions = golden.getJSONObject("currencyRegion")
        assertEquals(LocaleAtlas.currencies.size, regions.length())
        for (code in regions.keys()) assertEquals(code, plain(regions.get(code)), LocaleAtlas.currencyRegion(code))
        assertEquals(plain(golden.getJSONArray("hasFlag")), LocaleAtlas.countries.filter { it.flag != null }.map { it.code })
    }

    @Test
    fun kotlinOnly() {
        val uy = LocaleAtlas.country("858")!!
        assertEquals(uy, LocaleAtlas.country("uy"))
        assertEquals(R.drawable.locale_atlas_flag_uy, uy.flag)
        assertEquals(LocaleAtlas.Country.Status.EXCEPTIONALLY_RESERVED, LocaleAtlas.country("EU")!!.status)
        assertEquals(LocaleAtlas.Country.Status.USER_ASSIGNED, LocaleAtlas.country("XK")!!.status)
        assertEquals(null, LocaleAtlas.country("ÜY"))
        assertEquals(null, LocaleAtlas.currency("ÜYU"))
        assertEquals(LocaleAtlas.countries.count { it.status != LocaleAtlas.Country.Status.EXCEPTIONALLY_RESERVED }, LocaleAtlas.supported().size)
        assertEquals(emptyList<LocaleAtlas.Country>(), LocaleAtlas.supported(include = emptyList()))
        // Names take a country's alpha-2 code; the country takes any.
        assertEquals(null, LocaleAtlas.names("es").country("URY"))
        assertEquals("Uruguay", LocaleAtlas.country("URY")?.code?.let { LocaleAtlas.names("es").country(it) })
        assertEquals(null, LocaleAtlas.currency("858"))
        assertEquals("UYU", LocaleAtlas.currencies.firstOrNull { it.numeric == "858" }?.code)
        // Kinds: every currency's is one of the eight.
        assertEquals(LocaleAtlas.Currency.Kind.UNIT_OF_ACCOUNT, LocaleAtlas.currency("UI")!!.kind)
        assertEquals(LocaleAtlas.Currency.Kind.entries.toSet(), LocaleAtlas.currencies.map { it.kind }.toSet())
        // A currency's flag and its region: the same wherever the flag is drawn.
        for (c in LocaleAtlas.currencies) {
            assertEquals(c.code, LocaleAtlas.currencyFlag(c.code), c.flag)
            assertEquals(c.code, LocaleAtlas.currencyRegion(c.code), c.flagRegion?.takeIf { LocaleAtlas.flag(it) != null })
        }
        // A collection's names and countries.
        val collection = LocaleAtlas.collections.first()
        assertEquals(LocaleAtlas.names("es").collection(collection.id), collection.name("es"))
        assertEquals(LocaleAtlas.names().collection(collection.id), collection.name())
        assertEquals(collection.members, collection.countries.map { it.code })
    }

    @Test
    fun theUsersLanguagesInOrder() {
        // The device's languages, all of them in order, as Swift's Locale.preferredLanguages and the web's
        // navigator.languages: [ja-JP, es-UY] reads Spanish, not English.
        val languages = LocaleAtlas.languagesOf({ "ja-JP,es-UY" }, java.util.Locale.ENGLISH)
        assertEquals(listOf("ja-JP", "es-UY"), languages)
        assertEquals("es", LocaleAtlas.names(languages).language)
        // Where there is no LocaleList (a plain JVM: android.jar's stubs throw), the JVM's locale.
        assertEquals(listOf("fr-CA"), LocaleAtlas.languagesOf({ throw RuntimeException("Stub!") }, java.util.Locale.CANADA_FRENCH))
        assertEquals(listOf("fr-CA"), LocaleAtlas.languagesOf({ null }, java.util.Locale.CANADA_FRENCH))
        assertEquals(listOf(java.util.Locale.getDefault().toLanguageTag()), LocaleAtlas.userLanguages())
        assertEquals(LocaleAtlas.language(LocaleAtlas.userLanguages()), LocaleAtlas.names().language)
        assertTrue(LocaleAtlas.names() === LocaleAtlas.names())
    }
}
