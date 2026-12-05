// All 47 counties of Kenya, used for the /printing-in/:county landing pages,
// the sitemap and the checkout county picker.
export type KenyaCounty = { name: string; slug: string; towns: string };

export const KENYA_COUNTIES: KenyaCounty[] = [
  { name: "Baringo", slug: "baringo", towns: "Kabarnet, Eldama Ravine" },
  { name: "Bomet", slug: "bomet", towns: "Bomet, Sotik" },
  { name: "Bungoma", slug: "bungoma", towns: "Bungoma, Webuye, Kimilili" },
  { name: "Busia", slug: "busia", towns: "Busia, Malaba" },
  { name: "Elgeyo Marakwet", slug: "elgeyo-marakwet", towns: "Iten, Kapsowar" },
  { name: "Embu", slug: "embu", towns: "Embu, Runyenjes" },
  { name: "Garissa", slug: "garissa", towns: "Garissa" },
  { name: "Homa Bay", slug: "homa-bay", towns: "Homa Bay, Mbita, Oyugis" },
  { name: "Isiolo", slug: "isiolo", towns: "Isiolo" },
  { name: "Kajiado", slug: "kajiado", towns: "Kitengela, Ongata Rongai, Ngong, Kajiado" },
  { name: "Kakamega", slug: "kakamega", towns: "Kakamega, Mumias" },
  { name: "Kericho", slug: "kericho", towns: "Kericho, Litein" },
  { name: "Kiambu", slug: "kiambu", towns: "Thika, Ruiru, Juja, Kikuyu, Kiambu" },
  { name: "Kilifi", slug: "kilifi", towns: "Kilifi, Malindi, Mtwapa" },
  { name: "Kirinyaga", slug: "kirinyaga", towns: "Kerugoya, Kutus, Sagana" },
  { name: "Kisii", slug: "kisii", towns: "Kisii, Ogembo" },
  { name: "Kisumu", slug: "kisumu", towns: "Kisumu, Ahero, Maseno" },
  { name: "Kitui", slug: "kitui", towns: "Kitui, Mwingi" },
  { name: "Kwale", slug: "kwale", towns: "Ukunda, Diani, Kwale" },
  { name: "Laikipia", slug: "laikipia", towns: "Nanyuki, Nyahururu" },
  { name: "Lamu", slug: "lamu", towns: "Lamu, Mpeketoni" },
  { name: "Machakos", slug: "machakos", towns: "Machakos, Athi River, Syokimau, Mlolongo" },
  { name: "Makueni", slug: "makueni", towns: "Wote, Emali, Makindu" },
  { name: "Mandera", slug: "mandera", towns: "Mandera, El Wak" },
  { name: "Marsabit", slug: "marsabit", towns: "Marsabit, Moyale" },
  { name: "Meru", slug: "meru", towns: "Meru, Maua, Nkubu" },
  { name: "Migori", slug: "migori", towns: "Migori, Awendo, Rongo" },
  { name: "Mombasa", slug: "mombasa", towns: "Mombasa, Nyali, Likoni" },
  { name: "Murang'a", slug: "muranga", towns: "Murang'a, Kenol, Kangema" },
  { name: "Nairobi", slug: "nairobi", towns: "Nairobi CBD, Westlands, Kilimani, Karen, Embakasi, Kasarani" },
  { name: "Nakuru", slug: "nakuru", towns: "Nakuru, Naivasha, Molo, Gilgil" },
  { name: "Nandi", slug: "nandi", towns: "Kapsabet, Nandi Hills" },
  { name: "Narok", slug: "narok", towns: "Narok, Kilgoris" },
  { name: "Nyamira", slug: "nyamira", towns: "Nyamira, Keroka" },
  { name: "Nyandarua", slug: "nyandarua", towns: "Ol Kalou, Engineer" },
  { name: "Nyeri", slug: "nyeri", towns: "Nyeri, Karatina, Othaya" },
  { name: "Samburu", slug: "samburu", towns: "Maralal" },
  { name: "Siaya", slug: "siaya", towns: "Siaya, Bondo, Ugunja" },
  { name: "Taita Taveta", slug: "taita-taveta", towns: "Voi, Wundanyi, Taveta" },
  { name: "Tana River", slug: "tana-river", towns: "Hola, Garsen" },
  { name: "Tharaka Nithi", slug: "tharaka-nithi", towns: "Chuka, Chogoria" },
  { name: "Trans Nzoia", slug: "trans-nzoia", towns: "Kitale" },
  { name: "Turkana", slug: "turkana", towns: "Lodwar, Kakuma" },
  { name: "Uasin Gishu", slug: "uasin-gishu", towns: "Eldoret, Burnt Forest" },
  { name: "Vihiga", slug: "vihiga", towns: "Mbale, Luanda" },
  { name: "Wajir", slug: "wajir", towns: "Wajir" },
  { name: "West Pokot", slug: "west-pokot", towns: "Kapenguria, Makutano" },
];

export function findCounty(slugOrName?: string | null) {
  if (!slugOrName) return null;
  const value = slugOrName.toLowerCase().replace(/'/g, "").replace(/\s+/g, "-");
  return KENYA_COUNTIES.find((county) => county.slug === value) ?? null;
}
