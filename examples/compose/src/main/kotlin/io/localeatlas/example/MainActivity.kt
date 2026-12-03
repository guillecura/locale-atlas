package io.localeatlas.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import io.localeatlas.LocaleAtlas
import java.text.Collator
import java.util.Locale

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MaterialTheme {
                // The user's own region first.
                var country by rememberSaveable { mutableStateOf(Locale.getDefault().country.ifEmpty { null }) }
                Scaffold { padding ->
                    CountryPicker(selected = country, onSelect = { country = it }, contentPadding = padding)
                }
            }
        }
    }
}

/** The countries an app serves, by name in the user's language, each with its flag. */
@Composable
fun CountryPicker(selected: String?, onSelect: (String) -> Unit, contentPadding: PaddingValues = PaddingValues()) {
    // Every country but those the US sanctions comprehensively, sorted by name as the names' language sorts. An id the
    // library doesn't have throws: a typo to fix, never a reason to serve every country.
    val countries = remember {
        val names = LocaleAtlas.names()
        val collator = Collator.getInstance(Locale.forLanguageTag(names.language))
        LocaleAtlas.supported(exclude = listOf("sanctions-us-comprehensive"))
            .map { it.code to (names.country(it.code) ?: it.code) }
            .sortedWith(compareBy(collator) { it.second })
    }
    LazyColumn(contentPadding = contentPadding) {
        items(countries, key = { it.first }) { (code, name) ->
            ListItem(
                headlineContent = { Text(name) },
                leadingContent = {
                    LocaleAtlas.flag(code)?.let { flag ->
                        Image(painterResource(flag), contentDescription = null, Modifier.size(24.dp).clip(CircleShape))
                    }
                },
                trailingContent = { RadioButton(selected = code == selected, onClick = null) },
                modifier = Modifier.selectable(selected = code == selected, role = Role.RadioButton) { onSelect(code) },
            )
        }
    }
}
