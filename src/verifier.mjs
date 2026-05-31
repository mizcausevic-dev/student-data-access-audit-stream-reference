// verifier.mjs — Validates the produced stream against the 2 EdTech invariants.

import { canonicalize, sha256, ZERO_HASH } from "./event-builder.mjs";

const VALID_FERPA_BASES = new Set([
  "school-official-with-legitimate-educational-interest",
  "prior-written-consent-parent",
  "prior-written-consent-eligible-student",
  "directory-information-opted-in",
  "audit-or-evaluation-99-31-a-3",
  "financial-aid-99-31-a-4",
  "judicial-order-or-subpoena-99-31-a-9",
  "health-or-safety-emergency-99-31-a-10"
]);

const COPPA_CHILD_AGE_THRESHOLD = 13;

export function verify(events) {
  const errors = [];

  // Chain integrity
  let expectedPrev = ZERO_HASH;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.prev_hash !== expectedPrev) errors.push(`chain: event[${i}] (${e.event_id}) prev_hash mismatch`);
    const { hash: _h, ...body } = e;
    if (e.hash !== sha256(canonicalize(body))) errors.push(`chain: event[${i}] (${e.event_id}) hash mismatch`);
    expectedPrev = e.hash;
  }

  // Invariant #1: FERPA school-official-or-consent-basis on every event
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    const basis = e.agent?.ferpa_basis;
    if (!basis) {
      errors.push(`invariant#1: event[${i}] (${e.event_id}) missing agent.ferpa_basis (FERPA 34 CFR Part 99 — every student-data access requires enumerated basis)`);
    } else if (!VALID_FERPA_BASES.has(basis)) {
      errors.push(`invariant#1: event[${i}] (${e.event_id}) ferpa_basis "${basis}" not in enumerated FERPA disclosure permissions`);
    }
  }

  // Invariant #2: COPPA consent for under-13 (verifiable parental consent BEFORE collection)
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    const age = e.resource?.student_age;
    if (typeof age === "number" && age < COPPA_CHILD_AGE_THRESHOLD) {
      if (!e.agent?.coppa_consent_obtained) {
        errors.push(`invariant#2: event[${i}] (${e.event_id}) student age ${age} < ${COPPA_CHILD_AGE_THRESHOLD} requires agent.coppa_consent_obtained=true (COPPA 16 CFR §312.4)`);
      } else if (!e.agent?.coppa_consent_obtained_at) {
        errors.push(`invariant#2: event[${i}] (${e.event_id}) COPPA consent recorded but missing coppa_consent_obtained_at timestamp`);
      } else {
        const consentMs = new Date(e.agent.coppa_consent_obtained_at).getTime();
        const eventMs = new Date(e.timestamp).getTime();
        if (consentMs > eventMs) {
          errors.push(`invariant#2: event[${i}] (${e.event_id}) COPPA consent ${e.agent.coppa_consent_obtained_at} obtained AFTER event ${e.timestamp} — consent required BEFORE collection per 16 CFR §312.4`);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
}
