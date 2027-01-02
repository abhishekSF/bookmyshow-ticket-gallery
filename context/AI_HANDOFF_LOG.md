# AI_HANDOFF_LOG.md — Multi-AI Operating Contract & Reconciliation Log

## Multi-AI Operating Rules
All AI contributors (Gemini, Claude, ChatGPT, Grok, Codex/CLI agents) MUST follow these rules:
1. Read `context/VISION.md`, `context/DESIGN_SYSTEM.md`, and the latest entry below before proposing code or schema changes.
2. Tag factual claims with provenance (`[V]` verified in code/ticket/doc, `[P]` press/secondary, `[I]` inferred/calculated, `[O]` opinion). Never fabricate screen dimensions or unverified visits.
3. Never commit raw emails, booking IDs, QR codes, exact seats, ticket prices, show times, companions, phone numbers, home coordinates, or org secrets to a public repository. City is public.
4. Keep `AGENTS.md` / `GEMINI.md` as thin pointers to `/context/`—never maintain forked copies of the vision.
5. Append one structured YAML entry per major milestone or architectural decision.

---

## Handoff Entries

```yaml
date: 2027-01-02
agent: gemini (synthesizing grok, claude, chatgpt, and live 122-row dataset audit)
scope: cross-ai-alignment-and-fact-reconciliation
decisions_locked_by_owner:
  - System of record is Git; Salesforce is a rebuildable downstream projection.
  - Screening unit is 1 row per film per show; Confirmed and Claimed visits count in headline totals with visible badges; Planned visits do not count.
  - Rewatch seal is #ECEOApproved, computed dynamically when totalWatchesOfTitle >= 2. ECEO means Executive Cinema Experience Officer.
  - Public allow-list fields locked (screeningId, titleId, auditoriumId, date, formatAsShown, rowZone, pictureVerdict, soundVerdict, evidenceStatus, sourceType, rewatchTag). Show time, price, and companions stay private; booking IDs, exact seats, QR, phone, email, and raw scans are never stored in Git.
  - Approved moving bookmyshow-ticket-gallery/react-app/public/tickets.json out of public folder via PR.

discrepancies_reconciled_from_live_data:
  - 2026_count: >
      RESOLVED [V]. Dataset holds 66 dated 2026 screenings on/before Dec 23,
      plus 9 confirmed screenings Dec 25–31, plus 7 undated/claimed 2026 items (4 Dec 28 Telugu chat logs, Jun Obsession, 2 unparsed Odyssey BMS links) = 82 screenings across 61 unique titles in 2026.
  - dune_part_three_9x_8_screens: >
      RESOLVED [V]. All 9 watches across 8 screens independently verified via BMS/District emails + uploaded Dec 16 PCX physical tickets,
      Dec 21 INOX Sattva kiosk photo, Dec 25 Odeon PVR SMS (settling Dec 25 vs Dec 26 conflict), and Dec 30 Odeon physical+kiosk ticket.
      10th watch (Jan 1 X post) is a planned aspiration, not a logged watch.
  - prasads_pcx_26_screen_vs_building: >
      RESOLVED [V]. 26 visits are strictly Screen 6 (25 branded PCX + 1 pre-PCX Large Screen: Dream Girl, Sep 2019).
      Prasads across all 6 screens totals 39 visits. Note: check public X post mentioning a possible Digger rewatch on Prasads Screen 1.
  - 4dx_confirmation: >
      RESOLVED [V]. Two confirmed 4DX screenings at PVR Irrum Manzil Audi 01:
      Resident Evil (2026-11-03, BMS email) and Violent Night 2 (2026-12-09, District email).
  - devi_70mm_king_seats: >
      RESOLVED [V]. Physical ticket photo confirms Lower Balcony (2026-12-29).
      Published strictly as rowZone="lower-balcony".
  - evidence_split: >
      VERIFIED [V]. 122 total = 109 Confirmed (email/physical/kiosk/SMS/M-ticket) + 13 Claimed (11 chat logs + 2 unparsed Odyssey BMS links).
  - odeon_screen8_normalization: >
      FIXED [V]. Merged 3 venue name variants (PVR INOX Odeon Chikkadpally / INOX Odeon 4K Laser RTC X Roads / INOX Odeon Mall)
      under single auditoriumId="hyd-inox-odeon-s8" and corrected formatAsShown to 2K Laser / DTS:X.
  - privacy_terminology: >
      CORRECTED [O]. Replaced "air-gapped Gmail" with "privacy-isolated, least-privilege ingestion boundary"
      (dedicated forwarding inbox + allow-list field extractor prior to PR, never post-PR redaction; separate private intake repo from public knowledge repo).

artifacts_generated:
  - VISION.md (ready for /context/VISION.md)
  - DESIGN_SYSTEM.md (ready for /context/DESIGN_SYSTEM.md)
  - AI_HANDOFF_LOG.md (ready for /context/AI_HANDOFF_LOG.md)
  - screenings.public.json (ready for /data/screenings.public.json — passed automated zero-PII allow-list gate)

open_decisions_for_owner:
  - Later settled the same day: Talkies and the Salesforce playground are separate products; bada-screen owns hall ids and measurements; ECEO is Executive Cinema Experience Officer.
  - Still open: whether to add the Prasads Screen 1 Digger rewatch mentioned on X, and the 2 pending Odyssey BMS links.

next_action:
  - Owner confirms the 3 open decisions above.
  - Open PR in bookmyshow-ticket-gallery to remove public/tickets.json and commit /context/ + /data/screenings.public.json.
  - Add hyd-inox-odeon-s8, Mythri Ranga (opened Dec 27), and AMB Victory (IMAX Laser) updates to bada-screen.
```

```yaml
date: 2027-01-02
agent: gemini (owner lock-in session)
scope: final-owner-decisions-locked
decisions_locked_by_owner:
  - project_split: >
      CONFIRMED. Two separate projects sharing one canonical Git data spine:
      (1) talkies.asmgkr.com = standalone consumer web app for everyone (reviews, theatrical experiences,
          favorite-scene discussions, copyright-safe sharing, screen specs + Abhishek's personal perspective).
      (2) Salesforce Experience Cloud (LWR) + Agentforce = separate architecture & integration showcase ("Art of the Possible" playground).
  - hall_spec_governance: >
      CONFIRMED. Already-published measurements (bada-screen / external reports) are never silently altered.
      Proofread, challenge with evidence, and display competing claims transparently alongside separate personal verdicts.
  - eceo_branding: >
      CONFIRMED & CLARIFIED. "ECEO" is NOT a typo for "reco" — it is a deliberate pun standing for
      "Executive Cinema Experience Officer".
      - #WatchWithASMGKR = general cinema-going / discovery tag.
      - #ECEOApproved (and #ECEOApprovedHall) = dynamic seal awarded when Abhishek watches a movie >= 2x OR visits a hall >= 2x.

artifacts_updated:
  - VISION.md (v2.0 — reflects clean 2-project split, proofread-and-challenge spec rule, and ECEO seal)
  - DESIGN_SYSTEM.md (v2.0 — adds ECEO seal spec and community experience blocks for talkies.asmgkr.com)
  - screenings.public.json (v3.1-public — adds dynamic eceoApprovedFilm, eceoApprovedHall, totalVisitsToAuditorium, and eceoBadges; passed zero-PII checks)
  - AI_HANDOFF_LOG.md (this entry)

next_action:
  - Confirm preferred primary hashtag variant (#ECEOApproved vs #ASMGKRApproved) and whether to include the X-referenced Prasads Screen 1 Digger rewatch.
  - Execute Phase 0 PR: move bookmyshow-ticket-gallery/react-app/public/tickets.json out of public folder and commit /context/ + /data/screenings.public.json.
```

```yaml
date: 2027-01-02
agent: grok (Talkies data foundation)
scope: public-dataset-gate
decisions_applied:
  - Git is the record. Confirmed and Claimed rows count. Planned rows never count.
  - ECEO means Executive Cinema Experience Officer.
  - City is public. Talkies and the Salesforce playground are separate products.
  - bada-screen owns hall ids. Where that repo already had an id for the same hall, the dataset now uses it.
privacy_edits:
  - Removed a companion phrase and a row phrase from two verdicts.
  - Removed exact seats, a booking-link token and a show-slot marker from the handoff log and one screening id.
  - Left a private slogan out of VISION.md.
counts_recomputed_from_rows:
  - 122 screenings, 109 confirmed, 13 claimed, 100 titles.
  - 82 screenings and 61 titles in 2026. 26 visits at Prasads Screen 6, 25 of them PCX, 39 across all six Prasads screens.
  - 9 Dune: Part Three watches on 8 screens. 2 confirmed 4DX visits. 8 ECEO films and 16 ECEO halls.
  - These match the locked totals. No row was changed to make a total fit.
gate:
  - scripts/validate_public_data.py recomputes every count, watch number and ECEO flag from the rows.
  - scripts/check_public_files.py checks the other public files.
  - Salesforce jobs stay skipped until the org secret exists.
```

