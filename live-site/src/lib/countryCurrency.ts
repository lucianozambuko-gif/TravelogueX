// ISO-3166 alpha-2 country -> ISO-4217 currency code.
// Covers ~all countries; falls back to USD when unknown.
// Kept in this single file so the whole app reads from one source.

const MAP: Record<string, string> = {
  AD:"EUR",AE:"AED",AF:"AFN",AG:"XCD",AI:"XCD",AL:"ALL",AM:"AMD",AO:"AOA",AR:"ARS",AS:"USD",
  AT:"EUR",AU:"AUD",AW:"AWG",AX:"EUR",AZ:"AZN",BA:"BAM",BB:"BBD",BD:"BDT",BE:"EUR",BF:"XOF",
  BG:"BGN",BH:"BHD",BI:"BIF",BJ:"XOF",BL:"EUR",BM:"BMD",BN:"BND",BO:"BOB",BQ:"USD",BR:"BRL",
  BS:"BSD",BT:"BTN",BV:"NOK",BW:"BWP",BY:"BYN",BZ:"BZD",CA:"CAD",CC:"AUD",CD:"CDF",CF:"XAF",
  CG:"XAF",CH:"CHF",CI:"XOF",CK:"NZD",CL:"CLP",CM:"XAF",CN:"CNY",CO:"COP",CR:"CRC",CU:"CUP",
  CV:"CVE",CW:"ANG",CX:"AUD",CY:"EUR",CZ:"CZK",DE:"EUR",DJ:"DJF",DK:"DKK",DM:"XCD",DO:"DOP",
  DZ:"DZD",EC:"USD",EE:"EUR",EG:"EGP",EH:"MAD",ER:"ERN",ES:"EUR",ET:"ETB",FI:"EUR",FJ:"FJD",
  FK:"FKP",FM:"USD",FO:"DKK",FR:"EUR",GA:"XAF",GB:"GBP",GD:"XCD",GE:"GEL",GF:"EUR",GG:"GBP",
  GH:"GHS",GI:"GIP",GL:"DKK",GM:"GMD",GN:"GNF",GP:"EUR",GQ:"XAF",GR:"EUR",GT:"GTQ",GU:"USD",
  GW:"XOF",GY:"GYD",HK:"HKD",HN:"HNL",HR:"EUR",HT:"HTG",HU:"HUF",ID:"IDR",IE:"EUR",IL:"ILS",
  IM:"GBP",IN:"INR",IO:"USD",IQ:"IQD",IR:"IRR",IS:"ISK",IT:"EUR",JE:"GBP",JM:"JMD",JO:"JOD",
  JP:"JPY",KE:"KES",KG:"KGS",KH:"KHR",KI:"AUD",KM:"KMF",KN:"XCD",KP:"KPW",KR:"KRW",KW:"KWD",
  KY:"KYD",KZ:"KZT",LA:"LAK",LB:"LBP",LC:"XCD",LI:"CHF",LK:"LKR",LR:"LRD",LS:"LSL",LT:"EUR",
  LU:"EUR",LV:"EUR",LY:"LYD",MA:"MAD",MC:"EUR",MD:"MDL",ME:"EUR",MF:"EUR",MG:"MGA",MH:"USD",
  MK:"MKD",ML:"XOF",MM:"MMK",MN:"MNT",MO:"MOP",MP:"USD",MQ:"EUR",MR:"MRU",MS:"XCD",MT:"EUR",
  MU:"MUR",MV:"MVR",MW:"MWK",MX:"MXN",MY:"MYR",MZ:"MZN",NA:"NAD",NC:"XPF",NE:"XOF",NF:"AUD",
  NG:"NGN",NI:"NIO",NL:"EUR",NO:"NOK",NP:"NPR",NR:"AUD",NU:"NZD",NZ:"NZD",OM:"OMR",PA:"PAB",
  PE:"PEN",PF:"XPF",PG:"PGK",PH:"PHP",PK:"PKR",PL:"PLN",PM:"EUR",PN:"NZD",PR:"USD",PS:"ILS",
  PT:"EUR",PW:"USD",PY:"PYG",QA:"QAR",RE:"EUR",RO:"RON",RS:"RSD",RU:"RUB",RW:"RWF",SA:"SAR",
  SB:"SBD",SC:"SCR",SD:"SDG",SE:"SEK",SG:"SGD",SH:"SHP",SI:"EUR",SJ:"NOK",SK:"EUR",SL:"SLE",
  SM:"EUR",SN:"XOF",SO:"SOS",SR:"SRD",SS:"SSP",ST:"STN",SV:"USD",SX:"ANG",SY:"SYP",SZ:"SZL",
  TC:"USD",TD:"XAF",TF:"EUR",TG:"XOF",TH:"THB",TJ:"TJS",TK:"NZD",TL:"USD",TM:"TMT",TN:"TND",
  TO:"TOP",TR:"TRY",TT:"TTD",TV:"AUD",TW:"TWD",TZ:"TZS",UA:"UAH",UG:"UGX",UM:"USD",US:"USD",
  UY:"UYU",UZ:"UZS",VA:"EUR",VC:"XCD",VE:"VES",VG:"USD",VI:"USD",VN:"VND",VU:"VUV",WF:"XPF",
  WS:"WST",YE:"YER",YT:"EUR",ZA:"ZAR",ZM:"ZMW",ZW:"ZWL",XK:"EUR",
};

// Convenient inverse map: currency -> a representative country code (best-effort,
// used by the switcher to render a flag).
const CCY_TO_ISO2: Record<string, string> = {};
Object.entries(MAP).forEach(([iso2, ccy]) => {
  if (!CCY_TO_ISO2[ccy]) CCY_TO_ISO2[ccy] = iso2;
});

export const currencyForCountry = (iso2: string | null | undefined): string =>
  (iso2 && MAP[iso2.toUpperCase()]) || "USD";

/** Currency of a country given by its English name ("Japan" -> "JPY"), or null. */
let NAME_TO_ISO2: Record<string, string> | null = null;
export const currencyForCountryName = (name: string | null | undefined): string | null => {
  if (!name) return null;
  const key = name.trim().toLowerCase();
  if (!key) return null;
  if (key.length === 2 && MAP[key.toUpperCase()]) return MAP[key.toUpperCase()];
  if (!NAME_TO_ISO2) {
    NAME_TO_ISO2 = {};
    try {
      const dn = new Intl.DisplayNames(["en"], { type: "region" });
      for (const iso2 of Object.keys(MAP)) {
        const label = dn.of(iso2);
        if (label) NAME_TO_ISO2[label.toLowerCase()] = iso2;
      }
    } catch { /* Intl.DisplayNames unsupported */ }
    Object.assign(NAME_TO_ISO2, {
      usa: "US", "united states of america": "US", america: "US", uk: "GB", england: "GB",
      scotland: "GB", wales: "GB", "great britain": "GB", "czech republic": "CZ", czechia: "CZ",
      "south korea": "KR", korea: "KR", "north korea": "KP", vietnam: "VN", "viet nam": "VN",
      russia: "RU", "ivory coast": "CI", "cote d'ivoire": "CI", uae: "AE", "the netherlands": "NL",
      holland: "NL", turkey: "TR", "türkiye": "TR", "hong kong": "HK", macau: "MO", taiwan: "TW",
      "democratic republic of the congo": "CD", "republic of the congo": "CG", "cape verde": "CV",
      eswatini: "SZ", swaziland: "SZ", burma: "MM", myanmar: "MM", laos: "LA", "east timor": "TL",
      bolivia: "BO", venezuela: "VE", iran: "IR", syria: "SY", moldova: "MD", tanzania: "TZ",
    });
  }
  const iso2 = NAME_TO_ISO2[key];
  return iso2 ? MAP[iso2] : null;
};

export const countryForCurrency = (ccy: string): string | null =>
  CCY_TO_ISO2[ccy] ?? null;

// Curated list of currencies offered in the manual switcher.
// Ordered so the most common visitor currencies appear first.
export const COMMON_CURRENCIES: { code: string; label: string }[] = [
  { code: "EUR", label: "Euro" },
  { code: "USD", label: "US Dollar" },
  { code: "GBP", label: "British Pound" },
  { code: "ZAR", label: "South African Rand" },
  { code: "AUD", label: "Australian Dollar" },
  { code: "CAD", label: "Canadian Dollar" },
  { code: "CHF", label: "Swiss Franc" },
  { code: "JPY", label: "Japanese Yen" },
  { code: "CNY", label: "Chinese Yuan" },
  { code: "INR", label: "Indian Rupee" },
  { code: "BRL", label: "Brazilian Real" },
  { code: "MXN", label: "Mexican Peso" },
  { code: "AED", label: "UAE Dirham" },
  { code: "SAR", label: "Saudi Riyal" },
  { code: "SGD", label: "Singapore Dollar" },
  { code: "HKD", label: "Hong Kong Dollar" },
  { code: "NZD", label: "New Zealand Dollar" },
  { code: "SEK", label: "Swedish Krona" },
  { code: "NOK", label: "Norwegian Krone" },
  { code: "DKK", label: "Danish Krone" },
  { code: "PLN", label: "Polish Złoty" },
  { code: "CZK", label: "Czech Koruna" },
  { code: "HUF", label: "Hungarian Forint" },
  { code: "RON", label: "Romanian Leu" },
  { code: "TRY", label: "Turkish Lira" },
  { code: "ILS", label: "Israeli Shekel" },
  { code: "EGP", label: "Egyptian Pound" },
  { code: "NGN", label: "Nigerian Naira" },
  { code: "KES", label: "Kenyan Shilling" },
  { code: "MAD", label: "Moroccan Dirham" },
  { code: "THB", label: "Thai Baht" },
  { code: "MYR", label: "Malaysian Ringgit" },
  { code: "IDR", label: "Indonesian Rupiah" },
  { code: "PHP", label: "Philippine Peso" },
  { code: "VND", label: "Vietnamese Dong" },
  { code: "KRW", label: "South Korean Won" },
  { code: "TWD", label: "Taiwan Dollar" },
];
