# AI Contributor Entry Point

Read these canonical files before making any code, schema, or copy changes:
1. `context/VISION.md`
2. `context/DESIGN_SYSTEM.md`
3. `context/AI_HANDOFF_LOG.md`

Non-negotiable rules:
- Git is the System of Record.
- Never overwrite published auditorium measurements; proofread and challenge with citations.
- Privacy by Absence: never commit booking IDs, exact seats, QR payloads, prices, show times, companions, emails, phone numbers, or raw scans.
- Run `python scripts/validate_public_data.py data/screenings.public.json` before opening any PR.
