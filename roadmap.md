# Roadmap

- [ ] Independent member badges, repaired admin Premium controls, paginated entitlement directory and secure Founding Member management; activation blocked by missing connected admin/membership schema.

- [ ] Registration feedback, honest email-request receipts, pending private editing and approval restrictions; live signup/approval verification depends on missing registration-token and approval schema.

- [ ] Child Artists: guardian fields/photos, casting-only discovery, admin media review and guardian chat (live activation blocked: connected database lacks child_artist_profiles, messages, admin permissions and agency-completion columns; do not apply unrelated initial-schema migrations)
- [ ] Child Artists: verify live ownership, approval, storage and 10/11-message boundary without child test data (blocked by missing prerequisite schema)

- [x] Premium Models safe empty state, protected Chat shell, pending profile interactions, home-screen icons/guidance, and guarded public-only offline configuration
- [ ] Male editorial photograph (blocked: image generation unavailable; no suitable existing male-model asset)
- [ ] Published PWA installation/offline verification (blocked: app is unpublished; generated dist/client/sw.js unavailable in this sandbox)
- [ ] Real Premium listings and messaging/reactions (blocked: approval, verified membership, conversation/message/interaction tables, authorization, rate limits and moderation are absent)

- [x] Member accounts: sign-up (name, account type, city, country), sign-in (email + Google), password reset, account page
- [x] AI casting brief tool: brands enter rough casting details, AI turns them into a polished, structured brief
- [x] Step 1: model photo storage, model profile editor, public model profile page
- [ ] Automatic photo optimisation (WebP, thumbnails, metadata removal) for portfolio and profile photographs
- [ ] Remove sample models (Anya Rao, Kabir Malhotra, Riya Menon, Kofi Mensha) from Discover and the rest of the site; show empty state with Model sign-up button
- [ ] Model gender + optional measurements at registration (blocked: needs register-member/registration_tokens/country work from the security-registration-approval branch)
