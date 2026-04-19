// app/recurring/page.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type RecRow = {
  payee?: string | null;
  typical_amount_cad?: number | null;
  occurrences?: number | null;
  inferred_frequency?: string | null;
  last_observed_date?: string | null;
  next_expected_date?: string | null;
  estimated_monthly_cost?: number | null;
};

function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;

  return createClient(url, anon);
}

export default function RecurringPage() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<RecRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function run() {
      try {
        setLoading(true);
        setError(null);

        if (!supabase) {
          setError("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.");
          setLoading(false);
          return;
        }

        const { data, error } = await supabase
          .from("recurring_summary")
          .select(
            "payee,typical_amount_cad,occurrences,inferred_frequency,last_observed_date,next_expected_date,estimated_monthly_cost"
          )
          .order("estimated_monthly_cost", { ascending: false })
          .limit(200);

        if (error) throw error;
        setRows((data as any) || []);
      } catch (e: any) {
        setError(String(e?.message || e));
      } finally {
        setLoading(false);
      }
    }

    run();
  }, [supabase]);

  return (
    <main
      id="main-content"
      style={{ maxWidth: 980, margin: "0 auto", padding: 24, fontFamily: "system-ui, Arial" }}
    >
      <h1 style={{ marginTop: 0, marginBottom: 20 }}>Recurring expenses</h1>

      {loading && (
        <p role="status" aria-live="polite">
          Loading…
        </p>
      )}

      {!loading && error && (
        <div
          role="alert"
          style={{ padding: 14, border: "1px solid #fca5a5", background: "#fef2f2", borderRadius: 8 }}
        >
          <strong>Error loading recurring data</strong>
          <div style={{ whiteSpace: "pre-wrap", marginTop: 8, fontSize: 14, color: "#991b1b" }}>{error}</div>
        </div>
      )}

      {!loading && !error && (
        <div style={{ overflowX: "auto" }}>
          {rows.length === 0 ? (
            <p style={{ color: "#6b7280" }}>
              No recurring transactions detected yet. Upload more data to see patterns.
            </p>
          ) : (
            <table
              style={{ width: "100%", borderCollapse: "collapse" }}
              aria-label="Recurring expenses"
            >
              <caption style={{ textAlign: "left", fontSize: 13, color: "#6b7280", marginBottom: 8, captionSide: "top" }}>
                {rows.length} recurring expense{rows.length !== 1 ? "s" : ""} detected, sorted by monthly cost
              </caption>
              <thead>
                <tr>
                  <th scope="col" style={th}>Payee</th>
                  <th scope="col" style={{ ...th, textAlign: "right" }}>Typical (CAD)</th>
                  <th scope="col" style={{ ...th, textAlign: "right" }}>Occurrences</th>
                  <th scope="col" style={th}>Frequency</th>
                  <th scope="col" style={th}>Last</th>
                  <th scope="col" style={th}>Next</th>
                  <th scope="col" style={{ ...th, textAlign: "right" }}>Monthly Est.</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={`${r.payee || "unknown"}-${i}`}>
                    <td style={td}>{r.payee || "Unknown"}</td>
                    <td style={{ ...td, textAlign: "right" }}>{fmt(r.typical_amount_cad)}</td>
                    <td style={{ ...td, textAlign: "right" }}>{r.occurrences ?? "—"}</td>
                    <td style={td}>{r.inferred_frequency || "—"}</td>
                    <td style={td}>{r.last_observed_date || "—"}</td>
                    <td style={td}>{r.next_expected_date || "—"}</td>
                    <td style={{ ...td, textAlign: "right", fontWeight: 600 }}>{fmt(r.estimated_monthly_cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </main>
  );
}

function fmt(v: any) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const th: React.CSSProperties = {
  textAlign: "left",
  fontSize: 12,
  fontWeight: 600,
  color: "#374151",
  borderBottom: "2px solid #e5e7eb",
  padding: "10px 10px",
  whiteSpace: "nowrap",
};

const td: React.CSSProperties = {
  borderBottom: "1px solid #f3f4f6",
  padding: "10px 10px",
  fontSize: 14,
  color: "#111827",
};
