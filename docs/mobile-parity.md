# Project Apex parity audit — 2026-12-21
Baseline: web 3e362516; Android f1a72af. Keep every existing tab, screen and media behavior. This update adds:
- Native creator profile (same profiles row, avatar/banner upload, moniker, region, biography, social links, published drops).
- Native waitlist (same battle_waitlist, join, exit, active queue, genre filter).
- Native Help Desk assistant and ticket submission (same support_tickets).
- Password recovery via the existing web reset page; guest access to Help Desk and Battle Arena through browser.
- More menu: direct website access for Leaderboard, Awards, AI Studio, charts, account/parental settings, and public creator catalog. These are browser-backed, not native implementations; a web sign-in may be needed.
- Existing native Explore, Battles, Live Radio and Dashboard remain unchanged except additive navigation links.
- Existing production web features remain unchanged except additive navigation and creator image/social editing.
- Series, outbound content routing and paid features retain the existing website implementation. Native/store-specific billing and complete native parity require separate review.
- Profile refresh on reopening/foreground, shared backend; only changed fields are saved to avoid unnecessary overwrite. No offline editing or instant realtime guarantee.
- Image storage is public, owner-scoped insert, JPG/PNG/WebP up to 5MB; no automatic deletion of prior assets.
- Staging database migration and rollback-only profile/queue/support verification completed; production migration must be applied before deploying these clients. Existing production RLS needs a separate security review.
- Physical-device and signed-in cross-platform test required before promotion. No store upload.
