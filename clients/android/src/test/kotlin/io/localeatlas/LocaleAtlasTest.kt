package io.localeatlas

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

// Plain JVM tests: the lookups never touch Android. They run in clients/android, so the repository's data/ is ../../.
class LocaleAtlasTest {
    private val root = File("../..")

    @Test
    fun regionsAreTheFlagsOfData() {
        val svgs = File(root, "data/flags").list()!!.filter { it.endsWith(".svg") }.map { it.removeSuffix(".svg") }.sorted()
        assertTrue(LocaleAtlas.regions.all { LocaleAtlas.country(it) != null })
        assertEquals(svgs, LocaleAtlas.regions)
        assertEquals(LocaleAtlas.regions.sorted(), LocaleAtlas.regions)
        assertTrue(LocaleAtlas.regions.all { it.matches(Regex("[A-Z]{2}")) })
        assertTrue("UY" in LocaleAtlas.regions && "EU" in LocaleAtlas.regions)
    }

    @Test
    fun everyRegionHasItsDrawableAndEveryDrawableIsARegions() {
        val drawables = File("src/main/res/drawable").list()!!.filter { it.startsWith("locale_atlas_flag_") }.sorted()
        assertEquals(LocaleAtlas.regions.map { "locale_atlas_flag_${it.lowercase()}.xml" }, drawables)
        // Each region's id is its own drawable's.
        val ids = LocaleAtlas.regions.map { present(it, LocaleAtlas.flag(it)) }
        assertEquals(ids.size, ids.toSet().size)
        assertEquals(R.drawable.locale_atlas_flag_uy, LocaleAtlas.flag("UY"))
        assertEquals(R.drawable.locale_atlas_flag_eu, LocaleAtlas.flag("EU"))
    }

    @Test
    fun flagsByRegionInAnyCase() {
        assertEquals(R.drawable.locale_atlas_flag_uy, LocaleAtlas.flag("uy"))
        assertEquals(R.drawable.locale_atlas_flag_br, LocaleAtlas.flag("Br"))
        assertNull(LocaleAtlas.flag("ZZ"))
        assertNull(LocaleAtlas.flag(""))
        assertNull(LocaleAtlas.flag("URY"))
    }

    @Test
    fun currenciesToTheirRegions() {
        assertEquals("UY", LocaleAtlas.currencyRegion("UYU"))
        assertEquals("US", LocaleAtlas.currencyRegion("USD"))
        assertEquals("UY", LocaleAtlas.currencyRegion("uyu"))
        // The market's codes and the territories' own issues, as data/currencies.json has them.
        val settled = mapOf(
            "CNH" to "CN", "FOK" to "FO", "GGP" to "GG", "IMP" to "IM", "JEP" to "JE", "KID" to "KI", "TVD" to "TV",
            "EUR" to "EU",
        )
        for ((code, region) in settled) assertEquals(code, region, LocaleAtlas.currencyRegion(code))
        // Several places' or none's, and codes it doesn't know.
        for (code in listOf("XAF", "XOF", "XCD", "XPF", "XCG", "ANG", "XDR", "XAU", "UI", "UP", "UR", "ZZZ", "")) {
            assertNull(code, LocaleAtlas.currencyRegion(code))
            assertNull(code, LocaleAtlas.currencyFlag(code))
        }
    }

    @Test
    fun currencyFlagsAreTheirRegions() {
        assertEquals(R.drawable.locale_atlas_flag_uy, LocaleAtlas.currencyFlag("UYU"))
        assertEquals(R.drawable.locale_atlas_flag_eu, LocaleAtlas.currencyFlag("eur"))
        assertEquals(R.drawable.locale_atlas_flag_cn, LocaleAtlas.currencyFlag("CNH"))
        for (currency in LocaleAtlas.currencies) {
            assertEquals(currency.code, LocaleAtlas.currencyRegion(currency.code)?.let(LocaleAtlas::flag), LocaleAtlas.currencyFlag(currency.code))
        }
    }

    @Test
    fun currencyFlagsAreTheirCurrenciesFlags() {
        // Each currency's flag is its record's, when the region has a drawable.
        for (currency in LocaleAtlas.currencies) {
            assertEquals(currency.code, currency.flagRegion?.takeIf { it in LocaleAtlas.regions }, LocaleAtlas.currencyRegion(currency.code))
        }
    }

    @Test
    fun versionIsThePackages() {
        val packageJson = Regex(""""version":\s*"([^"]+)"""").find(File(root, "package.json").readText())!!.groupValues[1]
        val properties = Regex("""(?m)^version=(\S+)$""").find(File("gradle.properties").readText())!!.groupValues[1]
        assertEquals(packageJson, LocaleAtlas.VERSION)
        assertEquals(properties, LocaleAtlas.VERSION)
    }

    private fun <T : Any> present(message: String, value: T?): T {
        assertNotNull(message, value)
        return value!!
    }
}
