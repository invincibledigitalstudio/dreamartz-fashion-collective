import backstage from "@/assets/backstage-makeup.jpg";
import photographer from "@/assets/photographer.jpg";
import stylist from "@/assets/stylist-atelier.jpg";

// Illustrative sample creatives for the visual preview — replaced by real profiles later.
// Sample models were removed: models are only ever shown from real, public member profiles.
export const SAMPLE_TALENT = [
  { name: "Meera Sethi", role: "Makeup Artist", city: "Bengaluru", image: backstage },
  { name: "Arjun Dev", role: "Photographer", city: "Mumbai", image: photographer },
  { name: "Tara Kapoor", role: "Stylist", city: "Jaipur", image: stylist },
] as const;

export const SAMPLE_CASTINGS = [
  { brand: "Maison Noor", title: "Festive Couture Campaign", role: "Female models, 5'7\"+", city: "Mumbai", date: "Closes 28 Nov" },
  { brand: "Atelier Vastra", title: "Menswear Lookbook SS27", role: "Male models", city: "New Delhi", date: "Closes 2 Dec" },
  { brand: "Lumière Beauty", title: "Skincare Film", role: "Faces, all ages", city: "Bengaluru", date: "Closes 5 Dec" },
  { brand: "Studio Kaya", title: "Bridal Editorial", role: "Makeup artist + stylist", city: "Jaipur", date: "Closes 9 Dec" },
] as const;

export const ROLES = [
  { title: "Models", body: "Aspiring and established faces building portfolios that get seen." },
  { title: "Brands", body: "Fashion and beauty houses casting their next campaign." },
  { title: "Agencies", body: "Represent rosters and scout new faces across the country." },
  { title: "Photographers", body: "Showcase editorial work and collaborate on shoots." },
  { title: "Makeup Artists", body: "Bring your craft to runways, sets and campaigns." },
  { title: "Stylists", body: "Connect with talent and brands for every look you create." },
] as const;

export const SAMPLE_BRANDS = [
  { name: "Maison Noor", category: "Couture", style: "font-display italic" },
  { name: "ATELIER VASTRA", category: "Menswear", style: "font-sans font-medium tracking-[0.3em]" },
  { name: "Lumière", category: "Beauty", style: "font-display" },
  { name: "STUDIO KAYA", category: "Bridal", style: "font-display tracking-[0.25em]" },
  { name: "Rangrez", category: "Textiles", style: "font-display italic" },
  { name: "ORO & INK", category: "Jewellery", style: "font-sans font-light tracking-[0.35em]" },
] as const;

export const CREATIVES = [
  { role: "Photographers", count: "Editorial · Campaign · Runway", image: photographer, sample: "Arjun Dev, Mumbai" },
  { role: "Makeup Artists", count: "Beauty · Bridal · Backstage", image: backstage, sample: "Meera Sethi, Bengaluru" },
  { role: "Stylists", count: "Wardrobe · Celebrity · Shoots", image: stylist, sample: "Tara Kapoor, Jaipur" },
] as const;
