import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site/LegalPage";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — DREAMARTZ" },
      { name: "description", content: "How DREAMARTZ collects, uses and protects your personal information." },
      { property: "og:title", content: "Privacy Policy — DREAMARTZ" },
      { property: "og:description", content: "How DREAMARTZ collects, uses and protects your personal information." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <LegalPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro="Your trust matters. Here's how we handle your information on DREAMARTZ."
      sections={[
        { heading: "Information we collect", body: "Account details you provide, such as your name, email, profile information, photos and videos, and how you use the platform." },
        { heading: "How we use it", body: "To run your profile, show your portfolio to brands and agencies you choose, process applications, enable messaging and keep the community safe." },
        { heading: "Your control", body: "You decide what appears on your public profile. You can edit or delete your information and request a copy of your data at any time." },
        { heading: "Safety & security", body: "We use verification and moderation to protect members, and we never sell your personal information." },
      ]}
    />
  ),
});
