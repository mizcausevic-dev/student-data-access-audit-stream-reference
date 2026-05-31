# student-data-access-audit-stream-reference

> **AGPL-3.0 reference implementation of [`student-data-access-audit-stream`](https://github.com/mizcausevic-dev/student-data-access-audit-stream).** Runs the Lincoln Unified School District × VendorT MathBuddy v3.x trajectory end-to-end. 2 invariants: FERPA school-official-or-consent-basis (34 CFR Part 99) + COPPA verifiable parental consent for under-13 (16 CFR §312.4) — with **age-conditional and BEFORE-event time check**.

Part of the [Kinetic Gain Protocol Suite](https://suite.kineticgain.com).

Sibling to [`fhir-resource-access-audit-reference`](https://github.com/mizcausevic-dev/fhir-resource-access-audit-reference), [`matter-decision-record-audit-stream-reference`](https://github.com/mizcausevic-dev/matter-decision-record-audit-stream-reference), [`grid-decision-record-audit-stream-reference`](https://github.com/mizcausevic-dev/grid-decision-record-audit-stream-reference), [`defense-decision-record-audit-stream-reference`](https://github.com/mizcausevic-dev/defense-decision-record-audit-stream-reference), [`government-decision-record-audit-stream-reference`](https://github.com/mizcausevic-dev/government-decision-record-audit-stream-reference), [`financial-decision-record-audit-stream-reference`](https://github.com/mizcausevic-dev/financial-decision-record-audit-stream-reference), and [`employment-decision-record-audit-stream-reference`](https://github.com/mizcausevic-dev/employment-decision-record-audit-stream-reference).

## What this proves

The EdTech invariant design has an unusual property: **one invariant fires conditionally on student age**.

1. **FERPA school-official-or-consent-basis** — every event MUST carry `agent.ferpa_basis` from the 8-entry enumerated set of FERPA-permitted disclosure types (34 CFR 99.30 + 99.31). Always required, all ages.
2. **COPPA verifiable parental consent** — fires ONLY when `resource.student_age < 13`. Requires `agent.coppa_consent_obtained: true` + `agent.coppa_consent_obtained_at` timestamp BEFORE the event (16 CFR §312.4 mandates consent BEFORE collection). The before-event time check is a **forward-looking precondition** distinct from DefenseTech (filed within 72h of) and HR Tech (notice ≥10 days before AI use).

## Architecture

```
orchestrator.mjs (4 steps, mixed ages)
   │
   ├─ requests access via student-vault.mjs (enforces both invariants conditionally)
   │
   ├─ builds hash-chained event via event-builder.mjs (canonical-JSON SHA-256)
   │
   └─ emits to examples/lincoln-mathbuddy-reference-stream.ndjson

verifier.mjs (independent, post-hoc)
   │
   ├─ chain integrity (each prev_hash = prior hash)
   ├─ invariant #1: FERPA basis (always)
   └─ invariant #2: COPPA consent (conditional on age < 13, with before-event time check)
```

## Run it

```bash
npm install && npm start
# → Built 4 events → examples/lincoln-mathbuddy-reference-stream.ndjson
# → OK · 4 events · chain ✓ · 2 invariants ✓
npm test    # 11 unit tests
```

## Canonical trajectory — Lincoln Unified SD × VendorT MathBuddy v3.x

| Step | Event | Student age | Invariants exercised |
| --- | --- | --- | --- |
| 1 | Roster sync (eligible student) | 17 | #1 only (no COPPA — over 13) |
| 2 | Math assessment score (child) | 10 | **#1 + #2 (COPPA fires)** |
| 3 | Progress report to parent | 10 | #1 (different basis — `prior-written-consent-parent`) + #2 |
| 4 | IEP modification | 10 | #1 + #2 + IDEA-protected data |

COPPA consent provided 2026-09-01 (beginning of school year), well before any AI event in mid-October.

## FERPA permitted disclosures encoded

| Basis | CFR ref | Common use |
| --- | --- | --- |
| `school-official-with-legitimate-educational-interest` | 34 CFR 99.31(a)(1) | Day-to-day operational access |
| `prior-written-consent-parent` | 34 CFR 99.30 | Parent-authorized release |
| `prior-written-consent-eligible-student` | 34 CFR 99.30 | Student ≥18 authorized |
| `directory-information-opted-in` | 34 CFR 99.37 | Public directory data |
| `audit-or-evaluation-99-31-a-3` | 34 CFR 99.31(a)(3) | Compliance audits |
| `financial-aid-99-31-a-4` | 34 CFR 99.31(a)(4) | Financial aid administration |
| `judicial-order-or-subpoena-99-31-a-9` | 34 CFR 99.31(a)(9) | Court orders |
| `health-or-safety-emergency-99-31-a-10` | 34 CFR 99.31(a)(10) | Emergency disclosures |

## Vault denial scenarios (covered by tests)

| Failure mode | Reason |
| --- | --- |
| Missing FERPA basis | "Every student-data access requires ferpa_basis citation" |
| Unrecognized FERPA basis string | `"i-just-want-the-record"` → not in enumerated FERPA disclosure permissions |
| Under-13 student without COPPA consent | "Student age 10 < 13 requires verifiable parental consent per COPPA 16 CFR §312.4 BEFORE collection" |
| COPPA consent obtained AFTER event | "COPPA consent timestamp is AFTER event — consent must be obtained BEFORE collection" |
| Over-13 student without COPPA | Permitted — COPPA doesn't apply to children ≥13 |

## Composes with

- [`student-data-access-audit-stream`](https://github.com/mizcausevic-dev/student-data-access-audit-stream) — the spec this implements
- [`ferpa-readiness-evidence-bundle`](https://github.com/mizcausevic-dev/ferpa-readiness-evidence-bundle) — evidence bundle that ingests events
- [`ai-student-record-incident-card-profile`](https://github.com/mizcausevic-dev/ai-student-record-incident-card-profile) — invariant failures become Incident Cards
- [`state-ai-disclosure-state-tracker`](https://github.com/mizcausevic-dev/state-ai-disclosure-state-tracker) — 50-state student data privacy lifecycle
- [`pii-student-vault-contract-profile`](https://github.com/mizcausevic-dev/pii-student-vault-contract-profile) — Decision Card vault contract
- [Kinetic Gain Protocol Suite](https://suite.kineticgain.com) — umbrella

## Compliance posture

Reference implementation **readiness scaffolding** for FERPA + COPPA + IDEA + Section 504 + ESSA + 50 state student-data-privacy regimes. Does NOT constitute FTC COPPA Safe-Harbor certification, ED OCR audit clearance, or substitute for a school's own annual FERPA notification + opt-out workflow. The mock student vault is in-memory — production deployments must integrate with the SIS (Infinite Campus / PowerSchool / Skyward) + identity provider + parent-consent ledger. Per the standing Suite public-language guardrail: *readiness · evidence · posture · controls · scaffolding* — never "compliant" / "certified" without external attestation.

## License

AGPL-3.0-only. Spec repos this depends on remain MIT.
