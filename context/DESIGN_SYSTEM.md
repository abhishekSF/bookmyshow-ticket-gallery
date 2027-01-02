# DESIGN_SYSTEM.md — Talkies & Salesforce Showcase Visual North Star

**Date:** 2027-01-02 (v2.0)  
**Philosophy:** *Cinematic on the surface. Scientific underneath.*  
Take **interaction discipline** from Apple TV (focal hero, horizontal shelves, crisp focus states, minimal chrome), without decorative neon AI gradients or heavy glassmorphism. Let posters, redrawn stubs, and true-scale screen geometry carry the visual weight.

---

## 1. Shared Color & Typography Tokens
Unifies `bada-screen` and `bookmyshow-ticket-gallery` across both `talkies.asmgkr.com` and the Salesforce LWR showcase:

| Token | Hex | Usage |
|---|---|---|
| `--bg-canvas` | `#08090B` | Primary obsidian background |
| `--bg-surface` | `#111317` | Cards, hall panels, review blocks |
| `--bg-elevated` | `#191C21` | Modals, Agentforce chat cards |
| `--border-subtle` | `#26292E` | 1px structural hairlines |
| `--text-primary` | `#F2F2F0` | Headlines & editorial body |
| `--text-secondary` | `#A0A5AD` | Metadata, citations, timestamps |
| `--accent-amber` | `#C9A66B` | **ECEO Approved Seal**, Prasads PCX, flagship highlights |
| `--status-verified` | `#78B89A` | Confirmed ticket evidence / proofread specs |
| `--status-disputed` | `#D6AD68` | Challenged/conflicting measurements (`98.6 ft` vs `101.6 ft`) / Claimed visits |

Type:
- **Display:** editorial serif for flagship stories, such as "22.5 hours on Arrakis".
- **UI:** clean grotesque sans (Inter / SF Pro).
- **Metrics:** tabular monospace for widths, aspect ratios, dates and row zones.

---

## 2. The ECEO Seal (Executive Cinema Experience Officer)
A clean typographic stamp rendered in `--accent-amber` (`#C9A66B`) with subtle 1px border — never loud stickers:
- **Film Seal (`ECEO APPROVED · 2×+`):** Appears automatically on any film watched 2 or more times in theaters.
- **Hall Seal (`ECEO APPROVED HALL · Nx`):** Appears automatically on any verified auditorium visited 2 or more times.
- **Film tooltip:** *"Executive Cinema Experience Officer — Earned by going back a second time."*
- **Hall tooltip:** *"Executive Cinema Experience Officer — Earned by returning to this hall."*
- **On Talkies, the same idea for other people:** "Went Back" and "Regular".

---

## 3. Two Front-Door Layouts
### A. `talkies.asmgkr.com` (Consumer Product & Community App)
1. **Hero:** *Arrakis, To Scale* — 9 watches of *Dune: Part Three* across 8 screens drawn to shared physical scale with a 6-ft human figure and a 2.20:1 active-image overlay.
2. **Pick a Screen:** Filter Hyderabad halls by Picture, Sound, Scale, or Metro Walking Distance (from the nearest station exit; never anchored to a personal home address). Surface proofread/challenged specs transparently.
3. **Stacked Poster Archive & Redrawn Stubs:** 1 poster per unique `titleId` (100 titles). Repeats stack with a count and the ECEO seal, and fan out on click. Zero raw QR scans; typographic stubs show Date, Hall, Format as Shown, Row Zone, Evidence Badge, and separate Picture/Sound verdicts.
4. **Community Experience Feed:** User reviews, theatrical experience logs (picture/sound/lights-at-credits), spoiler-gated favorite-scene discussions, and copyright-safe lobby/marquee sharing.

### B. Salesforce Experience Cloud LWR + Agentforce Showcase (Architecture Playground)
- Consumes the exact same color tokens and `screenings.public.json` projection.
- **Under the Hood:** Visualizes the privacy-isolated ingestion boundary, path-aware GitOps sync, Privacy by Absence, and an "Ask the Log" co-pilot.
- **Agentforce Custom Lightning Types (Enhanced Chat v2):**
  1. `hallCompare` *(Ship First)* — 2–3 screens to scale, proofread/challenged spec chips, ECEO Hall seal, picture/sound verdicts, row zone, citations.
  2. `watchRun` *(Ship Second)* — Longitudinal repeat-watch timeline (e.g., *Dune: Part Three* 9x).
  3. `screeningCard` *(Ship Third)* — Redrawn non-PII ticket stub with zero PII fields in the Apex DTO.
