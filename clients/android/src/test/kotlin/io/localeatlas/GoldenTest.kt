package io.localeatlas

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

// The Kotlin API answers what test/golden.json says the JavaScript one answers (scripts/golden.ts writes it, and npm
// test checks it is current): the same countries, currencies, names, languages, collections and flags. Read with the
// library's own reader, which gives plain Kotlin: maps, lists, strings, numbers, booleans and nulls.
class GoldenTest {
    private val golden = Json.obj(Json.parse(File("../../test/golden.json").readText(), "test/golden.json"))

    private fun Map<String, Any?>.obj(key: String) = Json.obj(getValue(key))
    private fun Map<String, Any?>.array(key: String) = Json.array(getValue(key))
    private fun Map<String, Any?>.string(key: String) = Json.string(getValue(key))
    private fun Map<String, Any?>.strings(key: String) = array(key).map(Json::string)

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
        for ((q, expected) in golden.obj("countries")) assertEquals(q, expected, json(LocaleAtlas.country(q)))
        assertEquals(Json.int(golden.obj("counts").getValue("countries")), LocaleAtlas.countries.size)
        assertEquals(LocaleAtlas.countries.map { it.code }.sorted(), LocaleAtlas.countries.map { it.code })
        assertEquals(golden.string("tzdb"), LocaleAtlas.tzdbVersion)
    }

    @Test
    fun countriesByNameAsTheWebAnswers() {
        val rows = golden.array("named").map(Json::obj)
        assertTrue(rows.size > 2000)
        for (row in rows) {
            val name = row.string("name")
            assertEquals("key of $name", row.string("key"), LocaleAtlas.nameKey(name))
            assertEquals(name, row.getValue("code"), LocaleAtlas.countryNamed(name)?.code)
        }
        assertEquals(LocaleAtlas.country("UY"), LocaleAtlas.countryNamed("Uruguay"))
        assertEquals(null, LocaleAtlas.countryNamed("UY"))
    }

    @Test
    fun currenciesAsTheWebAnswers() {
        for ((q, expected) in golden.obj("currencies")) assertEquals(q, expected, json(LocaleAtlas.currency(q)))
        assertEquals(Json.int(golden.obj("counts").getValue("currencies")), LocaleAtlas.currencies.size)
    }

    @Test
    fun namesAsTheWebAnswers() {
        assertEquals(golden.strings("languages"), LocaleAtlas.languages)
        val all = golden.obj("names")
        assertEquals(LocaleAtlas.languages.toSet(), all.keys)
        for (language in all.keys) {
            val names = LocaleAtlas.names(language)
            assertEquals(language, names.language)
            val expected = all.obj(language)
            for ((q, name) in expected.obj("countries")) assertEquals("$language $q", name, names.country(q))
            for ((q, name) in expected.obj("currencies")) assertEquals("$language $q", name, names.currency(q))
            for ((q, name) in expected.obj("collections")) assertEquals("$language $q", name, names.collection(q))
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
        val rows = golden.array("language").map(Json::obj)
        assertTrue(rows.isNotEmpty())
        for (row in rows) {
            val preferred = row.strings("preferred")
            assertEquals(preferred.toString(), row.string("language"), LocaleAtlas.language(preferred))
        }
        assertEquals("zh-Hant", LocaleAtlas.names(listOf("ja", "zh-TW")).language)
    }

    @Test
    fun collectionsAsTheWebHasThem() {
        val expected = golden.array("collections")
        val mine = LocaleAtlas.collections.map {
            mapOf(
                "id" to it.id, "kind" to it.kind.id, "definition" to it.definition, "members" to it.members,
                "countries" to it.countries.map { c -> c.code }, "notes" to it.notes, "asOf" to it.asOf, "sources" to it.sources,
                "volatility" to it.volatility,
            )
        }
        assertEquals(expected, mine)
        for ((q, id) in golden.obj("collection")) assertEquals(q, id, LocaleAtlas.collection(q)?.id)
        assertEquals(golden.string("collectionsAsOf"), LocaleAtlas.collectionsAsOf)
    }

    @Test
    fun supportedAsTheWebAnswers() {
        val rows = golden.array("supported").map(Json::obj)
        assertTrue(rows.isNotEmpty())
        for (row in rows) {
            // `include: null` is include left out.
            val include = row.getValue("include")?.let { Json.array(it).map(Json::string) }
            val exclude = row.strings("exclude")
            if (row.getValue("codes") == null) {
                assertThrows(IllegalArgumentException::class.java) { LocaleAtlas.supported(include, exclude) }
            } else {
                assertEquals("$include $exclude", row.strings("codes"), LocaleAtlas.supported(include, exclude).map { it.code })
            }
        }
    }

    @Test
    fun flagsAsTheWebAnswers() {
        val regions = golden.obj("currencyRegion")
        assertEquals(LocaleAtlas.currencies.size, regions.size)
        for ((code, region) in regions) assertEquals(code, region, LocaleAtlas.currencyRegion(code))
        assertEquals(golden.strings("hasFlag"), LocaleAtlas.countries.filter { it.flag != null }.map { it.code })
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
