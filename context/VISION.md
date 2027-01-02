# VISION.md — Talkies & Personal Cinema Archive

**Status:** Canonical Alignment v2.0 (All Owner Decisions Locked)  
**Date:** 2027-01-02 (IST)  
**Owner:** Abhishek Simgekar (@ASMGKR / ASMGKR Labs)  
**System of Record:** Git (all downstream frontends and Salesforce orgs are rebuildable projections)

---

## 1. Two Distinct Projects, One Clean Data Spine
> **Every film deserves the right screen.**

Do **not** collapse the consumer app and the Salesforce portfolio demo into one monolithic org. They share the same canonical Git data and measurement standards, but serve completely different jobs:

| Project | Home / Runtime | Purpose |
|---|---|---|
| **1. Talkies (`talkies.asmgkr.com`)** | Standalone modern web app (evolving from `bada-screen` + `bookmyshow-ticket-gallery`) | **The real public product.** A community-powered cinema experience app for moviegoers—combining auditorium-level screen truth with user reviews, theatrical experience logs, favorite-scene discussions, and non-copyrighted community sharing, anchored by Abhishek's personal perspective and cinema archive. |
| **2. Salesforce Showcase (`Experience Cloud LWR + Agentforce`)** | Separate Developer Edition / Demo Org | **The "Art of the Possible" architecture playground.** Proves Salesforce relevance, enterprise integration patterns (GitOps -> Salesforce Core -> Agentforce Custom Lightning Types -> Data 360), and governed AI trust boundaries using the exact same sanitized cinema dataset. |
| **3. Personal Identity (`asmgkr.com/cinema`)** | Static editorial hub | One person, four worlds (Technologist · Artist · Cinephile · Community). Hosts flagship essays like the *Dune: Part Three* 9-watch case study and links out to Talkies and the Salesforce showcase. |

---

## 2. Audience Prioritization
1. **P0 — Personal Utility (Abhishek):** Complete, trustworthy, <15-second watch log and personal cinema keepsake that survives any platform/org lifecycle.
2. **P0 — Moviegoers & Community (`talkies.asmgkr.com`):** A welcoming space to discover the right screen/row zone, log theatrical experiences, write reviews, discuss favorite scenes, and share non-copyrighted cinema moments.
3. **P1 — Salesforce Architects, Trailblazers & Enterprise Presales (Salesforce Showcase):** A live, decoupled reference architecture demonstrating Git-to-Salesforce sync, Agentforce Custom Lightning Types, uncertainty-aware RAG, and privacy by absence.

---

## 3. Non-Negotiable Principles (Locked 2027-01-02)
1. **Git is the System of Record.** Every frontend (`talkies.asmgkr.com`) and Salesforce org rebuilds cleanly from canonical Git JSON and attributed spec files.
2. **Proofread & Challenge — Never Alter Published Specs.** Existing published measurements in `bada-screen` and external directories are never silently overwritten. We proofread, verify, challenge discrepancies with evidence, and display competing claims side-by-side (e.g., Prasads PCX `98.6 ft` vs. `101.6 ft`) with citations and `checkedAt` dates. Never call PCX "IMAX."
3. **Separate Picture, Sound, and Row Zone.** A single star rating destroys theatrical nuance. Keep physical hall specs separate from picture verdict, sound verdict, whether the credits lights stayed off, and row zone.
4. **Privacy by Absence (Not Prompt Promises).** Personal Gmail is never connected via broad OAuth to Salesforce or GitHub. Never add a booking reference, exact seats, ticket price, show time, companions, QR codes, personal email or phone, or home coordinates to public schemas, Git files, or Salesforce objects. City is public.
5. **Copyright-Safe Community Sharing (`talkies.asmgkr.com`).** Community uploads are limited to original lobby or marquee photos with location data stripped, redrawn stubs, scale graphics, and fan art with a mandatory copyright attestation. Never pirated clips or copyrighted stills.
6. **Stacked posters.** The default film gallery shows one poster per title (100 titles). Repeat watches stack behind a count and the `#ECEOApproved` badge.
7. **What counts.** One row is one film at one show. Confirmed and Claimed visits both count in headline totals, with the evidence badge visible. Planned visits never count.
8. **Hall ids.** `bada-screen` owns hall ids and measurements. This project links to those ids and does not invent a second id for a hall that already has one.
9. **Data 360.** Never connect Salesforce Data 360 to a repository that receives private ticket intake. Add Hybrid Search only after a dedicated public knowledge repo has at least 20 attributed hall or verdict documents.
10. **Validation gate.** Run `python scripts/validate_public_data.py data/screenings.public.json` before committing or opening any PR.

Locked totals, recomputed from the rows: 122 screenings, 109 confirmed, 13 claimed, 100 titles, 82 screenings and 61 titles in 2026, 26 visits at Prasads Screen 6 (25 after the PCX upgrade and 1 before it), 39 visits across all six Prasads screens, 9 Dune: Part Three watches on 8 screens, and 2 confirmed 4DX visits. The 10th Dune watch is planned and is not counted.

---

## 4. Brand Signatures & Hashtag System (Locked 2027-01-02)
- **`#WatchWithASMGKR`** — Active cinema-going & community discovery tag (new releases, theater runs, X Spaces, community threads).
- **ECEO — *Executive Cinema Experience Officer*** — a deliberate personal pun, not a typo for "reco". It marks repeat-validated cinema quality.
- **Dynamic ECEO Seal (`#ECEOApproved`):** Awarded automatically by data rules (never hardcoded by hand) when:
  - **Film Seal:** `totalWatchesOfTitle >= 2` (currently 8 films, led by *Dune: Part Three* at 9x). Tooltip: "Executive Cinema Experience Officer — Earned by going back a second time."
  - **Hall Seal:** `totalVisitsToAuditorium >= 2` on a verified auditorium (currently 16 halls, led by Prasads PCX at 26 visits). Tooltip: "Executive Cinema Experience Officer — Earned by returning to this hall."
  - Community equivalents on Talkies: "Went Back" for a repeat film, "Regular" for a repeat hall.
  - Paired on social/editorial posts with `#WatchWithASMGKR` and `#ECEOApproved` (or `#ASMGKRApproved` for casual drops).

---

## 5. Flagship Case Study: *Arrakis, To Scale* (*Dune: Part Three*)
- **9 verified watches across 8 Hyderabad auditoriums** (7-day streak Dec 16–22 + Dec 25 & Dec 30; ~22.5 hours in 2.20:1):
  1. Dec 16 — Prasads Screen 6 (`prasads-pcx`, PCX Premiere)
  2. Dec 17 — Prasads Screen 4 (`prasads-hdr`, HDR by Barco)
  3. Dec 18 — Mythri Shiva Ganga (`shiva-ganga`, 4K Laser / 64ch Atmos)
  4. Dec 19 — ART Cinemas Screen 6 (`art-epiq`, EPIQ)
  5. Dec 20 — AAA Cinemas Screen 2 (`aaa-epiq`, 30 ft EPIQ Luxon LED — *favourite overall visual experience*)
  6. Dec 21 — INOX Sattva Necklace Mall Screen 4 (`inox-neck-s4`, 4K Laser / Atmos)
  7. Dec 22 — ALLU Cinemas Screen 1 (`allu-dolby`, Dolby Cinema)
  8. Dec 25 & Dec 30 — PVR INOX Odeon Screen 8 (`hyd-inox-odeon-s8`, 2K Laser / ScreenX / DTS:X — *audio-driven repeat; lights stayed off for end credits*)
- **10th Watch Aspiration (Planned, not counted):** IMAX Laser at AMB Victory, RTC X Roads.

---

## 6. Phased Build Order
- **Track 1 — Data Hygiene & Foundation (Shared Spine):**
  1. Move `bookmyshow-ticket-gallery/react-app/public/tickets.json` out of public static paths via PR.
  2. Commit sanitized `/data/screenings.public.json` (122 rows, zero-PII allow-list) and `/context/` alignment files.
  3. Add `hyd-inox-odeon-s8` and proofread/challenge Mythri Ranga, AMB Screen 1, and AMB Victory entries in `bada-screen` (without silently overwriting prior published measurements).
- **Track 2 — `talkies.asmgkr.com` (Consumer App):**
  1. Ship the flagship *Arrakis, To Scale* Dune case study, true-scale hall directory, and stacked-poster archive.
  2. Add user accounts/profiles for reviews, theatrical experience notes, favorite-scene threads, and copyright-safe community sharing.
- **Track 3 — Salesforce Experience Cloud (LWR) + Agentforce Showcase (Parallel/Modular Playground):**
  1. Path-aware GitHub Action upserting `screenings.public.json` into Salesforce Core (`Movie__c`, `Theater__c`, `Auditorium__c`, `Screening__c`).
  2. Build **1 flagship Custom Lightning Type first (`hallCompare`)**, then `watchRun` and `screeningCard`.
  3. Connect a **dedicated public knowledge repo** to Data 360 Hybrid Search once >=20 attributed auditorium/verdict docs are ready.
