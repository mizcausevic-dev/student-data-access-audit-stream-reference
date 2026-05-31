import { test } from "node:test";
import assert from "node:assert/strict";
import { orchestrate } from "../src/orchestrator.mjs";
import { verify } from "../src/verifier.mjs";
import { requestStudentAccess } from "../src/student-vault.mjs";

test("orchestrator produces 4 events with no vault denials", () => {
  const { events, denials } = orchestrate();
  assert.equal(events.length, 4);
  assert.equal(denials.length, 0);
});

test("produced stream passes verifier (chain + 2 invariants)", () => {
  const { events } = orchestrate();
  const r = verify(events);
  assert.ok(r.ok, JSON.stringify(r.errors, null, 2));
});

test("vault denies access without FERPA basis", () => {
  const r = requestStudentAccess({
    ferpa_basis: null,
    student_age: 17,
    event_timestamp: "2026-10-15T09:00:00Z"
  });
  assert.equal(r.allowed, false);
  assert.match(r.reason, /ferpa_basis citation/);
});

test("vault denies invalid FERPA basis string", () => {
  const r = requestStudentAccess({
    ferpa_basis: "i-just-want-the-record",
    student_age: 17,
    event_timestamp: "2026-10-15T09:00:00Z"
  });
  assert.equal(r.allowed, false);
  assert.match(r.reason, /not in enumerated FERPA/);
});

test("vault denies under-13 access without COPPA consent", () => {
  const r = requestStudentAccess({
    ferpa_basis: "school-official-with-legitimate-educational-interest",
    student_age: 10,
    coppa_consent_obtained: false,
    event_timestamp: "2026-10-15T09:00:00Z"
  });
  assert.equal(r.allowed, false);
  assert.match(r.reason, /COPPA/);
});

test("vault denies COPPA consent obtained AFTER event", () => {
  const r = requestStudentAccess({
    ferpa_basis: "school-official-with-legitimate-educational-interest",
    student_age: 10,
    coppa_consent_obtained: true,
    coppa_consent_obtained_at: "2026-11-01T00:00:00Z",  // after the event
    event_timestamp: "2026-10-15T09:00:00Z"
  });
  assert.equal(r.allowed, false);
  assert.match(r.reason, /AFTER event/);
});

test("vault permits eligible-student (≥13) without COPPA consent", () => {
  // Eligible student over 13 — COPPA doesn't apply
  const r = requestStudentAccess({
    ferpa_basis: "school-official-with-legitimate-educational-interest",
    student_age: 14,
    coppa_consent_obtained: false,
    event_timestamp: "2026-10-15T09:00:00Z"
  });
  assert.equal(r.allowed, true);
});

test("verifier catches tampered hash", () => {
  const { events } = orchestrate();
  const tampered = JSON.parse(JSON.stringify(events));
  tampered[1].hash = "0".repeat(64);
  const r = verify(tampered);
  assert.ok(!r.ok);
  assert.ok(r.errors.some((e) => e.includes("hash")));
});

test("verifier catches missing FERPA basis (invariant #1)", () => {
  const { events } = orchestrate();
  const tampered = JSON.parse(JSON.stringify(events));
  delete tampered[0].agent.ferpa_basis;
  const r = verify(tampered);
  assert.ok(!r.ok);
  assert.ok(r.errors.some((e) => e.includes("invariant#1")));
});

test("verifier catches missing COPPA consent on under-13 (invariant #2)", () => {
  const { events } = orchestrate();
  const tampered = JSON.parse(JSON.stringify(events));
  delete tampered[1].agent.coppa_consent_obtained;
  const r = verify(tampered);
  assert.ok(!r.ok);
  assert.ok(r.errors.some((e) => e.includes("invariant#2")));
});

test("verifier catches late COPPA consent (after event)", () => {
  const { events } = orchestrate();
  const tampered = JSON.parse(JSON.stringify(events));
  tampered[1].agent.coppa_consent_obtained_at = "2026-12-01T00:00:00Z";  // after event
  const r = verify(tampered);
  assert.ok(!r.ok);
  assert.ok(r.errors.some((e) => e.includes("AFTER event")));
});
