export type Country = { code: string; name: string; cities: string[] };

export const COUNTRY_CODES: Country[] = [
  { code: "AL", name: "Albania", cities: ["Tirana", "Berat", "Gjirokastër", "Shkodër", "Vlorë", "Theth"] },
  { code: "AR", name: "Argentina", cities: ["Buenos Aires", "Mendoza", "Salta", "Bariloche", "Ushuaia"] },
  { code: "BO", name: "Bolivia", cities: ["La Paz", "Sucre", "Uyuni", "Copacabana", "Rurrenabaque"] },
  { code: "BR", name: "Brazil", cities: ["Rio de Janeiro", "São Paulo", "Salvador", "Manaus", "Paraty"] },
  { code: "CO", name: "Colombia", cities: ["Bogotá", "Medellín", "Cartagena", "Salento", "Palomino"] },
  { code: "CR", name: "Costa Rica", cities: ["San José", "La Fortuna", "Monteverde", "Tamarindo", "Puerto Viejo"] },
  { code: "EC", name: "Ecuador", cities: ["Quito", "Cuenca", "Baños", "Otavalo", "Galápagos"] },
  { code: "ET", name: "Ethiopia", cities: ["Addis Ababa", "Lalibela", "Gondar", "Aksum", "Omo Valley"] },
  { code: "FR", name: "France", cities: ["Paris", "Lyon", "Marseille", "Nice", "Bordeaux"] },
  { code: "GE", name: "Georgia", cities: ["Tbilisi", "Kazbegi", "Mestia", "Kutaisi", "Batumi"] },
  { code: "GT", name: "Guatemala", cities: ["Antigua", "Lake Atitlán", "Flores", "Quetzaltenango"] },
  { code: "ID", name: "Indonesia", cities: ["Bali", "Yogyakarta", "Jakarta", "Flores", "Sumba"] },
  { code: "IN", name: "India", cities: ["Delhi", "Jaipur", "Varanasi", "Kochi", "Leh", "Rishikesh"] },
  { code: "IT", name: "Italy", cities: ["Rome", "Florence", "Venice", "Naples", "Matera"] },
  { code: "JP", name: "Japan", cities: ["Tokyo", "Kyoto", "Osaka", "Hokkaido", "Okinawa"] },
  { code: "KE", name: "Kenya", cities: ["Nairobi", "Mombasa", "Maasai Mara", "Naivasha", "Lamu"] },
  { code: "MA", name: "Morocco", cities: ["Marrakech", "Fes", "Chefchaouen", "Essaouira", "Merzouga"] },
  { code: "MX", name: "Mexico", cities: ["Mexico City", "Oaxaca", "San Cristóbal", "Mérida", "Tulum"] },
  { code: "NP", name: "Nepal", cities: ["Kathmandu", "Pokhara", "Chitwan", "Lumbini", "Bandipur"] },
  { code: "PE", name: "Peru", cities: ["Cusco", "Lima", "Arequipa", "Puno", "Iquitos"] },
  { code: "PT", name: "Portugal", cities: ["Lisbon", "Porto", "Sintra", "Lagos", "Madeira"] },
  { code: "RW", name: "Rwanda", cities: ["Kigali", "Musanze", "Gisenyi", "Nyungwe"] },
  { code: "TH", name: "Thailand", cities: ["Bangkok", "Chiang Mai", "Chiang Rai", "Krabi", "Pai"] },
  { code: "TZ", name: "Tanzania", cities: ["Arusha", "Zanzibar", "Stone Town", "Moshi", "Mto wa Mbu"] },
  { code: "VN", name: "Vietnam", cities: ["Hanoi", "Ho Chi Minh City", "Hoi An", "Sapa", "Ha Giang"] },
  { code: "ZA", name: "South Africa", cities: ["Cape Town", "Johannesburg", "Durban", "Stellenbosch"] },
];

export function citiesFor(countryCode: string): string[] {
  return COUNTRY_CODES.find((c) => c.code === countryCode)?.cities ?? [];
}
