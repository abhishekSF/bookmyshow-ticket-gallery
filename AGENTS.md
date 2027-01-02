# AI Contributor Entry Point

Read these canonical files before making any code, schema, or copy changes:
1. `context/VISION.md`
2. `context/DESIGN_SYSTEM.md`
3. `context/AI_HANDOFF_LOG.md`

Non-negotiable rules:
- Git is the System of Record. All frontends (`talkies.asmgkr.com`) and Salesforce orgs are rebuildable downstream projections.
- Never silently alter or average already-published hall measurements. Preserve competing claims side by side (for example Prasads PCX 98.6 ft vs 101.6 ft) with source citations and the date checked. Never label PCX as IMAX. `bada-screen` owns hall ids and measurements.
- Never collapse theatrical quality into one star rating. Keep physical hall specs separate from picture verdict, sound verdict, whether the credits lights stayed off, and row zone.
- Privacy by Absence: never add a booking reference, exact seats, ticket price, show time, companions, QR codes, personal email or phone, or home coordinates to public schemas, Git files, or Salesforce objects. City is public.
- Confirmed and Claimed visits both count, with the evidence badge visible. Planned visits never count.
- ECEO means Executive Cinema Experience Officer. It is a deliberate pun, not a typo for "reco".
- Talkies (`talkies.asmgkr.com`) and the Salesforce playground are separate products on one Git dataset.
- Community uploads on Talkies are limited to original lobby or marquee photos with location data stripped, redrawn stubs, scale graphics, and fan art with a copyright attestation.
- The default film gallery shows one poster per title, with repeat watches stacked behind a count and the `#ECEOApproved` badge.
- Never connect Salesforce Data 360 to a repository that receives private ticket intake. Add Hybrid Search only after a dedicated public knowledge repo has at least 20 attributed hall or verdict documents.
- Run `python scripts/validate_public_data.py data/screenings.public.json` and `python scripts/check_public_files.py` before committing or opening any PR.
