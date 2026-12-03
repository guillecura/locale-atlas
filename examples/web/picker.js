import { flagPath, names, supported } from "locale-atlas";

// The countries this app serves: every one but those the US sanctions comprehensively.
const served = supported({ exclude: ["sanctions-us-comprehensive"] });

// Their names in the first of the user's languages the package has (English if none), sorted as that language sorts.
const n = await names(navigator.languages);
document.documentElement.lang = n.language;
const collator = new Intl.Collator(n.language);
const options = served.map((c) => ({ code: c.code, name: n.country(c.code) })).sort((a, b) => collator.compare(a.name, b.name));

const select = document.querySelector("#country");
const img = document.querySelector("#flag");
select.replaceChildren(...options.map(({ code, name }) => new Option(name, code)));

// The user's own region first, when the app serves it.
const region = new Intl.Locale(navigator.language).maximize().region;
if (region && served.some((c) => c.code === region)) select.value = region;

// The package's own flag file, wherever the import map puts the package; flagUrl(code) is the same file on jsDelivr.
const show = () => {
  const path = flagPath(select.value);
  img.style.visibility = path ? "visible" : "hidden";
  if (path) img.src = import.meta.resolve(`locale-atlas/${path}`);
};
select.addEventListener("change", show);
show();
