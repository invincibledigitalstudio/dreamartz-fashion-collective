import backstage from "@/assets/backstage-makeup.jpg";
import photographer from "@/assets/photographer.jpg";
import stylist from "@/assets/stylist-atelier.jpg";

// These are platform account categories, not member profiles.
// Real people and businesses appear only after they join DREAMARTZ.
export const ROLES = [
  { title: "Models", body: "Women, men and non-binary talent across runway, editorial, commercial, fitness, grooming and fashion campaigns." },
  { title: "Brands", body: "Fashion and beauty houses casting their next campaign." },
  { title: "Agencies", body: "Represent rosters and scout new faces across the country." },
  { title: "Photographers", body: "Showcase editorial work and collaborate on shoots." },
  { title: "Makeup Artists", body: "Create beauty, grooming and camera-ready looks for models of every gender." },
  { title: "Stylists", body: "Style womenswear, menswear and inclusive fashion stories for talent and brands." },
] as const;

// Illustrative category imagery only. These are not member profiles.
export const CREATIVES = [
  { role: "Photographers", count: "Editorial · Campaign · Runway", image: photographer },
  { role: "Makeup Artists", count: "Beauty · Bridal · Backstage", image: backstage },
  { role: "Stylists", count: "Wardrobe · Celebrity · Shoots", image: stylist },
] as const;
