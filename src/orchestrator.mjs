// orchestrator.mjs — Lincoln Unified School District × VendorT MathBuddy v3.x trajectory.
//
// 4-step trajectory exercising both invariants:
//   1. Roster sync (school official — eligible 17yo student record)
//   2. Math assessment read (school official — 10yo under COPPA, consent in place)
//   3. Parent-consent-based progress report sharing (different FERPA basis)
//   4. IEP modification request (school official, sensitive data flow)

import { requestStudentAccess } from "./student-vault.mjs";
import { Chain } from "./event-builder.mjs";

const AGENT_BASE = {
  ai_tool_card_url:     "https://vendort-mathbuddy.example/.well-known/ai-tool-cards/mathbuddy-3.x.json",
  ai_decision_card_url: "https://lincoln-usd.example/.well-known/decisions/LINCOLN-DEC-2026-EDTECH-0019.json"
};
const DECISION_CARD = AGENT_BASE.ai_decision_card_url;
const COPPA_CONSENT_AT = "2026-09-01T08:00:00Z";   // beginning of school year

const STEPS = [
  // 1. Eligible (≥18) student record — no COPPA, FERPA school-official basis
  {
    event_id: "0190ed-r-0001", timestamp: "2026-10-15T09:00:00Z",
    kind: "edtech.roster.student-record-synced",
    source: "lincoln-sis-prod",
    subject_ref: { scheme: "student-id-tokenized", value: "tok_stu_lincoln_eligible_1" },
    resource: { type: "student-record", id_tokenized: "tok_res_stu_001", student_age: 17 },
    action: "read",
    agent: { ...AGENT_BASE, ferpa_basis: "school-official-with-legitimate-educational-interest" },
    regulatory_basis: ["ferpa-34-cfr-99-31-a-1"],
    decision_card_ref: DECISION_CARD
  },
  // 2. Under-13 student — BOTH FERPA + COPPA apply; consent obtained Sept 1, well before this event
  {
    event_id: "0190ed-r-0002", timestamp: "2026-10-15T09:30:00Z",
    kind: "edtech.assessment.score-produced",
    source: "lincoln-assessment-prod",
    subject_ref: { scheme: "student-id-tokenized", value: "tok_stu_lincoln_child_2" },
    resource: { type: "math-assessment-score", id_tokenized: "tok_res_assess_002", student_age: 10 },
    action: "score",
    agent: { ...AGENT_BASE, ferpa_basis: "school-official-with-legitimate-educational-interest", coppa_consent_obtained: true, coppa_consent_obtained_at: COPPA_CONSENT_AT },
    regulatory_basis: ["ferpa-34-cfr-99-31-a-1", "coppa-16-cfr-312-4-verifiable-parental-consent"],
    decision_card_ref: DECISION_CARD
  },
  // 3. Progress report to parent — different FERPA basis (consent-based disclosure)
  {
    event_id: "0190ed-r-0003", timestamp: "2026-10-15T10:00:00Z",
    kind: "edtech.report.progress-report-generated",
    source: "lincoln-reporting-prod",
    subject_ref: { scheme: "student-id-tokenized", value: "tok_stu_lincoln_child_2" },
    resource: { type: "progress-report", id_tokenized: "tok_res_report_003", student_age: 10 },
    action: "generate",
    agent: { ...AGENT_BASE, ferpa_basis: "prior-written-consent-parent", coppa_consent_obtained: true, coppa_consent_obtained_at: COPPA_CONSENT_AT },
    regulatory_basis: ["ferpa-34-cfr-99-30", "coppa-16-cfr-312-4-verifiable-parental-consent"],
    decision_card_ref: DECISION_CARD
  },
  // 4. IEP modification — school official basis, sensitive IDEA-protected data
  {
    event_id: "0190ed-r-0004", timestamp: "2026-10-15T11:00:00Z",
    kind: "edtech.iep.modification-recommended",
    source: "lincoln-iep-prod",
    subject_ref: { scheme: "student-id-tokenized", value: "tok_stu_lincoln_child_2" },
    resource: { type: "iep-record", id_tokenized: "tok_res_iep_004", student_age: 10 },
    action: "recommend",
    agent: { ...AGENT_BASE, ferpa_basis: "school-official-with-legitimate-educational-interest", coppa_consent_obtained: true, coppa_consent_obtained_at: COPPA_CONSENT_AT },
    regulatory_basis: ["ferpa-34-cfr-99-31-a-1", "idea-20-usc-1414", "coppa-16-cfr-312-4-verifiable-parental-consent"],
    decision_card_ref: DECISION_CARD
  }
];

export function orchestrate({ skipVaultCheck = false } = {}) {
  const chain = new Chain();
  const events = [];
  const denials = [];
  for (const step of STEPS) {
    if (!skipVaultCheck) {
      const check = requestStudentAccess({
        ferpa_basis: step.agent?.ferpa_basis,
        student_age: step.resource?.student_age,
        coppa_consent_obtained: step.agent?.coppa_consent_obtained,
        coppa_consent_obtained_at: step.agent?.coppa_consent_obtained_at,
        event_timestamp: step.timestamp
      });
      if (!check.allowed) { denials.push({ event_id: step.event_id, reason: check.reason }); continue; }
    }
    events.push(chain.build(step));
  }
  return { events, denials };
}
