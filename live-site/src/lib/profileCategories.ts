export type ProfileCategory = "traveler" | "travel_agent" | "travel_blogger" | "tourism_company";

export const PROFILE_CATEGORIES: { value: ProfileCategory; label: string; hint: string }[] = [
  { value: "traveler", label: "Traveler", hint: "You travel the world, or know your own town" },
  { value: "travel_agent", label: "Travel Agent", hint: "You arrange travel for others" },
  { value: "travel_blogger", label: "Travel Blogger", hint: "You publish travel content and earn from your links" },
  { value: "tourism_company", label: "Tourism Company", hint: "You run tours, stays or local experiences" },
];

export const getProfileCategoryLabel = (value?: string | null) =>
  PROFILE_CATEGORIES.find((c) => c.value === value)?.label ?? "Traveler";

export const CATEGORY_CONSENT_TITLE = "Category Declaration & Third-Party Disclaimer";

export const CATEGORY_CONSENT_TEXT =
  "By checking this box, you certify under your sole responsibility that your selected profile type (Traveler, Travel Blogger, Travel Agent, Tourism Company) is accurate. TravelogueX accepts no liability for profile misrepresentations or the services, content, and safety standards of any third-party providers interacted with on this platform, including independent caterers, tour operators, or hospitality vendors. All platform interactions and selections are made at your own risk.";

/** Languages members can declare they speak. */
export const LANGUAGES_LIST = [
  "Afrikaans", "Albanian", "Amharic", "Arabic", "Armenian", "Azerbaijani", "Bengali", "Bosnian",
  "Bulgarian", "Burmese", "Cantonese", "Catalan", "Croatian", "Czech", "Danish", "Dutch",
  "English", "Estonian", "Filipino", "Finnish", "French", "Georgian", "German", "Greek",
  "Gujarati", "Hausa", "Hebrew", "Hindi", "Hungarian", "Icelandic", "Igbo", "Indonesian",
  "Italian", "Japanese", "Kazakh", "Khmer", "Kinyarwanda", "Korean", "Kurdish", "Lao",
  "Latvian", "Lithuanian", "Luxembourgish", "Macedonian", "Malay", "Malayalam", "Maltese",
  "Mandarin Chinese", "Marathi", "Mongolian", "Nepali", "Northern Sotho", "Norwegian", "Pashto",
  "Persian (Farsi)", "Polish", "Portuguese", "Punjabi", "Romanian", "Russian", "Serbian",
  "Sesotho", "Setswana", "Shona", "Sinhala", "Slovak", "Slovenian", "Somali", "Spanish",
  "Swahili", "Swedish", "Tamil", "Telugu", "Thai", "Tigrinya", "Turkish", "Ukrainian", "Urdu",
  "Uzbek", "Vietnamese", "Welsh", "Xhosa", "Yoruba", "Zulu",
];
