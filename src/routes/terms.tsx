import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site/LegalPage";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Use — DREAMARTZ" },
      { name: "description", content: "The terms for using DREAMARTZ as a model, brand, agency or creative professional." },
      { property: "og:title", content: "Terms of Use — DREAMARTZ" },
      { property: "og:description", content: "The terms for using the DREAMARTZ fashion talent platform." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <LegalPage
      eyebrow="Legal"
      title="Terms of Use"
      intro="The simple rules that keep DREAMARTZ professional, fair and safe for everyone."
      sections={[
        { heading: "Your account", body: "Provide accurate information, keep your login secure and only create accounts for yourself or an organisation you represent." },
        { heading: "Your content", body: "You own the photos, videos and work you upload. You give DREAMARTZ permission to display it on the platform as part of your profile." },
        { heading: "Professional conduct", body: "Harassment, misleading castings, fake profiles and requests for payment from talent are not allowed and may lead to removal." },
        { heading: "Reporting", body: "If something feels wrong, report it. Our moderation team reviews every report." },
      ]}
    />
  ),
});
