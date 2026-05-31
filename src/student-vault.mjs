// student-vault.mjs — Mock student-data vault enforcing FERPA + COPPA gates.
//
// FERPA (20 USC 1232g; 34 CFR Part 99) — student records released only:
//   - 34 CFR 99.31(a)(1): to school officials with "legitimate educational interest"
//   - 34 CFR 99.30: with prior written consent of parent (or eligible student ≥18)
//   - 34 CFR 99.31(a)(2)-(15): various enumerated disclosures (audit, financial aid, judicial order, etc.)
//
// COPPA (15 USC 6501-6506; 16 CFR Part 312) — for children under 13:
//   - §312.4: verifiable parental consent required BEFORE any collection of personal info
//   - Schools may consent on behalf of parents under FTC Letter (Oct 2014) — but only for
//     educational, school-authorized use.

const VALID_FERPA_BASES = new Set([
  "school-official-with-legitimate-educational-interest",  // 34 CFR 99.31(a)(1)
  "prior-written-consent-parent",                          // 34 CFR 99.30
  "prior-written-consent-eligible-student",                // 34 CFR 99.30 (student ≥18)
  "directory-information-opted-in",                        // 34 CFR 99.37
  "audit-or-evaluation-99-31-a-3",                         // 34 CFR 99.31(a)(3)
  "financial-aid-99-31-a-4",                               // 34 CFR 99.31(a)(4)
  "judicial-order-or-subpoena-99-31-a-9",                  // 34 CFR 99.31(a)(9)
  "health-or-safety-emergency-99-31-a-10"                  // 34 CFR 99.31(a)(10)
]);

const COPPA_CHILD_AGE_THRESHOLD = 13;

export function requestStudentAccess({ ferpa_basis, student_age, coppa_consent_obtained, coppa_consent_obtained_at, event_timestamp }) {
  // FERPA invariant
  if (!ferpa_basis) {
    return { allowed: false, reason: "Every student-data access requires ferpa_basis citation (34 CFR Part 99)" };
  }
  if (!VALID_FERPA_BASES.has(ferpa_basis)) {
    return { allowed: false, reason: `ferpa_basis "${ferpa_basis}" not in enumerated FERPA disclosure permissions` };
  }

  // COPPA invariant — only fires when student is under 13
  if (typeof student_age === "number" && student_age < COPPA_CHILD_AGE_THRESHOLD) {
    if (!coppa_consent_obtained) {
      return { allowed: false, reason: `Student age ${student_age} < ${COPPA_CHILD_AGE_THRESHOLD} requires verifiable parental consent per COPPA 16 CFR §312.4 BEFORE collection` };
    }
    if (!coppa_consent_obtained_at) {
      return { allowed: false, reason: `COPPA consent recorded as obtained but missing coppa_consent_obtained_at timestamp` };
    }
    const consentMs = new Date(coppa_consent_obtained_at).getTime();
    const eventMs = new Date(event_timestamp).getTime();
    if (consentMs > eventMs) {
      return { allowed: false, reason: `COPPA consent timestamp (${coppa_consent_obtained_at}) is AFTER event (${event_timestamp}) — consent must be obtained BEFORE collection per 16 CFR §312.4` };
    }
  }

  return { allowed: true, reason: null };
}

export { VALID_FERPA_BASES, COPPA_CHILD_AGE_THRESHOLD };
