# Changelog

## [0.1] — 2026-05-31

### Added

- Initial AGPL-3.0 reference implementation.
- **`student-vault.mjs`** — In-memory mock student-data vault enforcing FERPA + COPPA gates.
- **`event-builder.mjs`** — Canonical-JSON SHA-256 hash-chained `Chain` class.
- **`orchestrator.mjs`** — 4-step Lincoln Unified SD × VendorT MathBuddy v3.x trajectory mixing eligible-student (17) + under-13 (10) cases across roster sync, assessment scoring, parent-consent-based progress reports, and IEP modifications.
- **`verifier.mjs`** — Independent post-hoc verifier with 2 invariants:
  - **#1 FERPA basis** — always required, must be from 8-entry enumerated set (34 CFR 99.30/31)
  - **#2 COPPA consent** — conditional on age < 13, requires consent timestamp BEFORE event (16 CFR §312.4)
- **`cli.mjs`** — `npm start` orchestrates + writes stream + runs verifier.
- 11 unit tests covering: orchestrator output, verifier on canonical stream, vault denials (missing/invalid FERPA basis, under-13 missing COPPA, COPPA-after-event), over-13 without COPPA permitted, tampered-hash detection, 3 verifier-trip cases (FERPA missing, COPPA missing, COPPA late).

### Notable

- **First Suite reference impl with age-conditional invariant.** Only ONE of the two invariants fires per event depending on student age — unlike the prior 7 where invariants apply universally or based on event-type. This shape (resource-attribute-conditional invariant) is broadly reusable for other age/tier-conditional regulations.
- **COPPA's before-event time check** adds a third wall-clock pattern to the Suite catalog: forward-looking (DefenseTech 72h, EnergyTech 1h, FinTech timing-of-pull) + backward-looking (HR Tech LL 144 14-day before) + **must-precede precondition** (COPPA consent before collection — no minimum window, just before).

### Not yet

- IDEA-specific invariants on IEP modifications (currently treated as standard FERPA flow).
- Section 504 / ADA accommodation pathway considerations.
- Multi-state COPPA-equivalent extensions (CA SOPIPA, NY ED Law 2-d, IL SOPPA).
- ed25519 event signing.
