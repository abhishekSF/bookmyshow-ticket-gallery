# AI Contributor Entry Point

Read these canonical files before making any code, schema, or copy changes:
1. `context/VISION.md`
2. `context/DESIGN_SYSTEM.md`
3. `context/AI_HANDOFF_LOG.md`

Non-negotiable rules:
- Git is the System of Record. Frontends and Salesforce orgs are rebuildable copies.
- Never silently alter or average published auditorium measurements. Show competing claims side by side, with citations and the date checked. Never call PCX IMAX. `bada-screen` owns hall ids and measurements.
- Keep picture verdict, sound verdict and row zone separate. Never collapse a visit into one star rating.
- Privacy by Absence: never commit booking IDs, exact seats, QR payloads, prices, show times, companions, emails, phone numbers, home coordinates, or raw scans. City is public.
- Confirmed and Claimed visits both count. Planned visits never count.
- ECEO means Executive Cinema Experience Officer. It is not a typo.
- Talkies (`talkies.asmgkr.com`) and the Salesforce playground are separate products on one Git dataset.
- Never connect Data 360 to a repository that receives private ticket intake.
- Run `python scripts/validate_public_data.py data/screenings.public.json` and `python scripts/check_public_files.py` before opening any PR.
