"use client";

import { useState } from "react";
import QueryRunner from "@/components/QueryRunner";

const EXAMPLES: { label: string; sql: string }[] = [
  { label: "Locked / disabled users", sql: "SELECT username, role, is_active, is_locked, failed_login_attempts\nFROM app_users\nWHERE is_locked OR NOT is_active;" },
  { label: "Duplicate claims", sql: "SELECT claim_number, COUNT(*) AS copies\nFROM insurance_claims\nWHERE status <> 'VOID'\nGROUP BY claim_number\nHAVING COUNT(*) > 1;" },
  { label: "Orphan claims", sql: "SELECT c.claim_id, c.claim_number, c.appointment_id\nFROM insurance_claims c\nLEFT JOIN appointments a ON a.appointment_id = c.appointment_id\nWHERE a.appointment_id IS NULL;" },
  { label: "Claims per status", sql: "SELECT status, COUNT(*) AS claims, SUM(amount_billed) AS total_billed\nFROM insurance_claims\nGROUP BY status\nORDER BY claims DESC;" },
  { label: "Slow search plan", sql: "EXPLAIN ANALYZE\nSELECT * FROM patients\nWHERE last_name = 'Okafor' AND date_of_birth = DATE '1984-03-12';" },
  { label: "HTTP errors by code", sql: "SELECT status_code, error_code, COUNT(*) AS hits\nFROM api_logs\nWHERE status_code >= 400\nGROUP BY status_code, error_code\nORDER BY hits DESC;" },
  { label: "Appointments by provider", sql: "SELECT provider_name, status, COUNT(*) AS appointments\nFROM appointments\nGROUP BY provider_name, status\nORDER BY provider_name, status;" },
  { label: "Patient → appointments → claims", sql: "SELECT p.mrn, p.last_name, a.scheduled_at, a.status AS appt_status, c.claim_number, c.status AS claim_status\nFROM patients p\nJOIN appointments a ON a.patient_id = p.patient_id\nLEFT JOIN insurance_claims c ON c.appointment_id = a.appointment_id\nWHERE p.patient_id <= 12\nORDER BY p.patient_id, a.scheduled_at;" },
];

export default function SqlLab() {
  const [current, setCurrent] = useState({ key: 0, sql: EXAMPLES[0].sql });

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {EXAMPLES.map((e) => (
          <button
            key={e.label}
            onClick={() => setCurrent((c) => ({ key: c.key + 1, sql: e.sql }))}
            className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-teal-500 hover:text-teal-700"
          >
            {e.label}
          </button>
        ))}
      </div>
      <QueryRunner key={current.key} initialSql={current.sql} rows={10} />
    </div>
  );
}
