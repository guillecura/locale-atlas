// Made by scripts/data.ts from data/collections.json: never edit it by hand.
import type { CountryCode } from "./countries.ts";

/** Every collection's id. */
export type CollectionId =
  | "alba" | "andean-community" | "brics" | "brics-partners" | "caricom" | "caricom-associate" | "celac"
  | "commonwealth" | "eea" | "efta" | "eu" | "g20" | "g7" | "mercosur" | "mercosur-associated" | "nato" | "oas" | "oecd"
  | "pacific-alliance" | "schengen" | "sica" | "usmca" | "euro-users" | "eurozone" | "africa" | "americas" | "andean"
  | "antarctica" | "asia" | "caribbean" | "central-america" | "europe" | "hispanic-america" | "latin-america"
  | "latin-america-and-caribbean" | "north-america" | "northern-america" | "oceania" | "south-america" | "southern-cone"
  | "southern-cone-broad" | "iso-3166-1" | "outside-iso-3166-1" | "un-members" | "sanctions-eu" | "sanctions-eu-broad"
  | "sanctions-eu-targeted" | "sanctions-un" | "sanctions-us-comprehensive" | "sanctions-us-partial";

/** The day the collections were last checked against their sources. */
export const COLLECTIONS_AS_OF = "2026-12-03";

/** Each collection's members, sorted, by id, in data/collections.json's order. */
export const MEMBERS: Readonly<Record<CollectionId, readonly CountryCode[]>> = {
  alba: ["AG","CU","DM","GD","KN","LC","NI","VC","VE"],
  "andean-community": ["BO","CO","EC","PE"],
  brics: ["AE","BR","CN","EG","ET","ID","IN","IR","RU","ZA"],
  "brics-partners": ["BO","BY","CU","KZ","MY","NG","TH","UG","UZ","VN"],
  caricom: ["AG","BB","BS","BZ","DM","GD","GY","HT","JM","KN","LC","MS","SR","TT","VC"],
  "caricom-associate": ["AI","BM","CW","GF","KY","MQ","TC","VG"],
  celac: ["AG","AR","BB","BO","BR","BS","BZ","CL","CO","CR","CU","DM","DO","EC","GD","GT","GY","HN","HT","JM","KN","LC","MX","NI","PA","PE","PY","SR","SV","TT","UY","VC","VE"],
  commonwealth: ["AG","AU","BB","BD","BN","BS","BW","BZ","CA","CM","CY","DM","FJ","GA","GB","GD","GH","GM","GY","IN","JM","KE","KI","KN","LC","LK","LS","MT","MU","MV","MW","MY","MZ","NA","NG","NR","NZ","PG","PK","RW","SB","SC","SG","SL","SZ","TG","TO","TT","TV","TZ","UG","VC","VU","WS","ZA","ZM"],
  eea: ["AT","BE","BG","CY","CZ","DE","DK","EE","ES","FI","FR","GR","HR","HU","IE","IS","IT","LI","LT","LU","LV","MT","NL","NO","PL","PT","RO","SE","SI","SK"],
  efta: ["CH","IS","LI","NO"],
  eu: ["AT","BE","BG","CY","CZ","DE","DK","EE","ES","FI","FR","GR","HR","HU","IE","IT","LT","LU","LV","MT","NL","PL","PT","RO","SE","SI","SK"],
  g20: ["AR","AU","BR","CA","CN","DE","FR","GB","ID","IN","IT","JP","KR","MX","RU","SA","TR","US","ZA"],
  g7: ["CA","DE","FR","GB","IT","JP","US"],
  mercosur: ["AR","BO","BR","PY","UY"],
  "mercosur-associated": ["CL","CO","EC","GY","PA","PE","SR"],
  nato: ["AL","BE","BG","CA","CZ","DE","DK","EE","ES","FI","FR","GB","GR","HR","HU","IS","IT","LT","LU","LV","ME","MK","NL","NO","PL","PT","RO","SE","SI","SK","TR","US"],
  oas: ["AG","AR","BB","BO","BR","BS","BZ","CA","CL","CO","CR","CU","DM","DO","EC","GD","GT","GY","HN","HT","JM","KN","LC","MX","PA","PE","PY","SR","SV","TT","US","UY","VC","VE"],
  oecd: ["AT","AU","BE","CA","CH","CL","CO","CR","CZ","DE","DK","EE","ES","FI","FR","GB","GR","HU","IE","IL","IS","IT","JP","KR","LT","LU","LV","MX","NL","NO","NZ","PL","PT","SE","SI","SK","TR","US"],
  "pacific-alliance": ["CL","CO","MX","PE"],
  schengen: ["AT","BE","BG","CH","CZ","DE","DK","EE","ES","FI","FR","GR","HR","HU","IS","IT","LI","LT","LU","LV","MT","NL","NO","PL","PT","RO","SE","SI","SK"],
  sica: ["BZ","CR","DO","GT","HN","NI","PA","SV"],
  usmca: ["CA","MX","US"],
  "euro-users": ["AD","AT","AX","BE","BG","BL","CY","DE","EE","ES","FI","FR","GF","GP","GR","HR","IE","IT","LT","LU","LV","MC","ME","MF","MQ","MT","NL","PM","PT","RE","SI","SK","SM","TF","VA","XK","YT"],
  eurozone: ["AT","BE","BG","CY","DE","EE","ES","FI","FR","GR","HR","IE","IT","LT","LU","LV","MT","NL","PT","SI","SK"],
  africa: ["AO","BF","BI","BJ","BW","CD","CF","CG","CI","CM","CV","DJ","DZ","EG","EH","ER","ET","GA","GH","GM","GN","GQ","GW","IO","KE","KM","LR","LS","LY","MA","MG","ML","MR","MU","MW","MZ","NA","NE","NG","RE","RW","SC","SD","SH","SL","SN","SO","SS","ST","SZ","TD","TF","TG","TN","TZ","UG","YT","ZA","ZM","ZW"],
  americas: ["AG","AI","AR","AW","BB","BL","BM","BO","BQ","BR","BS","BV","BZ","CA","CL","CO","CR","CU","CW","DM","DO","EC","FK","GD","GF","GL","GP","GS","GT","GY","HN","HT","JM","KN","KY","LC","MF","MQ","MS","MX","NI","PA","PE","PM","PR","PY","SR","SV","SX","TC","TT","US","UY","VC","VE","VG","VI"],
  andean: ["AR","BO","CL","CO","EC","PE","VE"],
  antarctica: ["AQ"],
  asia: ["AE","AF","AM","AZ","BD","BH","BN","BT","CN","CY","GE","HK","ID","IL","IN","IQ","IR","JO","JP","KG","KH","KP","KR","KW","KZ","LA","LB","LK","MM","MN","MO","MV","MY","NP","OM","PH","PK","PS","QA","SA","SG","SY","TH","TJ","TL","TM","TR","TW","UZ","VN","YE"],
  caribbean: ["AG","AI","AW","BB","BL","BQ","BS","CU","CW","DM","DO","GD","GP","HT","JM","KN","KY","LC","MF","MQ","MS","PR","SX","TC","TT","VC","VG","VI"],
  "central-america": ["BZ","CR","GT","HN","NI","PA","SV"],
  europe: ["AD","AL","AT","AX","BA","BE","BG","BY","CH","CZ","DE","DK","EE","ES","FI","FO","FR","GB","GG","GI","GR","HR","HU","IE","IM","IS","IT","JE","LI","LT","LU","LV","MC","MD","ME","MK","MT","NL","NO","PL","PT","RO","RS","RU","SE","SI","SJ","SK","SM","UA","VA","XK"],
  "hispanic-america": ["AR","BO","CL","CO","CR","CU","DO","EC","GT","HN","MX","NI","PA","PE","PR","PY","SV","UY","VE"],
  "latin-america": ["AR","BO","BR","CL","CO","CR","CU","DO","EC","GT","HN","HT","MX","NI","PA","PE","PR","PY","SV","UY","VE"],
  "latin-america-and-caribbean": ["AG","AI","AR","AW","BB","BL","BO","BQ","BR","BS","BV","BZ","CL","CO","CR","CU","CW","DM","DO","EC","FK","GD","GF","GP","GS","GT","GY","HN","HT","JM","KN","KY","LC","MF","MQ","MS","MX","NI","PA","PE","PR","PY","SR","SV","SX","TC","TT","UY","VC","VE","VG","VI"],
  "north-america": ["BM","CA","GL","MX","PM","US"],
  "northern-america": ["BM","CA","GL","PM","US"],
  oceania: ["AS","AU","CC","CK","CX","FJ","FM","GU","HM","KI","MH","MP","NC","NF","NR","NU","NZ","PF","PG","PN","PW","SB","TK","TO","TV","UM","VU","WF","WS"],
  "south-america": ["AR","BO","BR","BV","CL","CO","EC","FK","GF","GS","GY","PE","PY","SR","UY","VE"],
  "southern-cone": ["AR","CL","UY"],
  "southern-cone-broad": ["AR","CL","PY","UY"],
  "iso-3166-1": ["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","YE","YT","ZA","ZM","ZW"],
  "outside-iso-3166-1": ["EU","XK"],
  "un-members": ["AD","AE","AF","AG","AL","AM","AO","AR","AT","AU","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BN","BO","BR","BS","BT","BW","BY","BZ","CA","CD","CF","CG","CH","CI","CL","CM","CN","CO","CR","CU","CV","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","ER","ES","ET","FI","FJ","FM","FR","GA","GB","GD","GE","GH","GM","GN","GQ","GR","GT","GW","GY","HN","HR","HT","HU","ID","IE","IL","IN","IQ","IR","IS","IT","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MG","MH","MK","ML","MM","MN","MR","MT","MU","MV","MW","MX","MY","MZ","NA","NE","NG","NI","NL","NO","NP","NR","NZ","OM","PA","PE","PG","PH","PK","PL","PT","PW","PY","QA","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SI","SK","SL","SM","SN","SO","SR","SS","ST","SV","SY","SZ","TD","TG","TH","TJ","TL","TM","TN","TO","TR","TT","TV","TZ","UA","UG","US","UY","UZ","VC","VE","VN","VU","WS","YE","ZA","ZM","ZW"],
  "sanctions-eu": ["AF","BA","BI","BY","CD","CF","CN","GN","GT","GW","HT","IQ","IR","KP","LB","LY","MD","ML","MM","NE","NI","RU","SD","SO","SS","SY","TR","VE","YE","ZW"],
  "sanctions-eu-broad": ["BY","IR","KP","RU"],
  "sanctions-eu-targeted": ["AF","CD","CF","CN","GN","GT","GW","HT","IQ","LB","LY","MD","ML","MM","NI","SD","SO","SS","SY","VE","YE","ZW"],
  "sanctions-un": ["AF","CD","CF","GW","HT","IQ","IR","KP","LB","LY","SD","SO","SS","YE"],
  "sanctions-us-comprehensive": ["CU","IR","KP"],
  "sanctions-us-partial": ["AF","BY","MM","NI","RU","VE"],
};
