import talentFemale from "@/assets/talent-female.jpg";
import talentMale from "@/assets/talent-male.jpg";
import backstage from "@/assets/backstage-makeup.jpg";
import photographer from "@/assets/photographer.jpg";
import stylist from "@/assets/stylist-atelier.jpg";
import hero from "@/assets/hero-model.jpg";

// Illustrative sample content for the visual preview — replaced by real profiles later.
export const SAMPLE_TALENT = [
  { name: "Aanya Rao", role: "Model", city: "Mumbai", image: talentFemale, verified: true },
  { name: "Kabir Malhotra", role: "Model", city: "New Delhi", image: talentMale, verified: true },
  { name: "Meera Sethi", role: "Makeup Artist", city: "Bengaluru", image: backstage, verified: false },
  { name: "Arjun Dev", role: "Photographer", city: "Mumbai", image: photographer, verified: true },
  { name: "Tara Kapoor", role: "Stylist", city: "Jaipur", image: stylist, verified: false },
  { name: "Ishani Verma", role: "Model", city: "Kolkata", image: hero, verified: true },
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

import modelSilk from "@/assets/model-silk.jpg";
import modelCoat from "@/assets/model-coat.jpg";

export const SAMPLE_MODELS = [
  { name: "Aanya Rao", look: "Editorial · Runway", city: "Mumbai", height: "5'9\"", image: talentFemale, verified: true },
  { name: "Kabir Malhotra", look: "Menswear · Campaign", city: "New Delhi", height: "6'1\"", image: talentMale, verified: true },
  { name: "Riya Menon", look: "Bridal · Beauty", city: "Kochi", height: "5'7\"", image: modelSilk, verified: true },
  { name: "Kofi Mensah", look: "Runway · Luxury", city: "Mumbai", height: "6'2\"", image: modelCoat, verified: false },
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
