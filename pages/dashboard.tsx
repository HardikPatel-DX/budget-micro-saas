// pages/dashboard.tsx
import React, { useEffect, useMemo, useState } from "react";
import type { NextPage } from "next";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type ApiResponse = any;

const small = (n: number) => Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 });

function getSupabaseBrowserClient(): SupabaseClient | null {
  // Guard against build-time / server-side execution
  if (typeof window === "undefined") return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // If env vars are missing, do NOT throw. Show a friendly message instead.
  if (!url || !anon) return null;

  return createClient(url, anon);
}

const Dashboard: NextPage = () => {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function fetchSummary() {
    setLoading(true);
    setError(null);

    try {
      if (!supabase) {
        setError(
          "Missing Supabase env vars. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment (and in Vercel)."
        );
        setLoading(false);
        return;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token || null;

      if (!token) {
        setError("Not authenticated. Please sign in.");
        setLoading(false);
        return;
      }

      const r = await fetch("/api/dashboard-summary", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!r.ok) {
        const text = await r.text();
        setError(`API error: ${r.status} ${text}`);
        setLoading(false);
        return;
      }

      const json = await r.json();
      setData(json);
    } catch (e: any) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // If supabase is missing, we already show a clean error instead of crashing build.
    fetchSummary();
    const id = setInterval(fetchSummary, 5 * 60 * 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading)
    return (
      <div style={styles.page} role="status" aria-live="polite" aria-label="Loading dashboard">
        <p style={{ color: "#E5E7EB" }}>Loading dashboard…</p>
      </div>
    );

  if (error)
    return (
      <div style={styles.page}>
        <div style={styles.card} role="alert">
          <h2 style={{ marginTop: 0, color: "#fca5a5" }}>Error loading dashboard</h2>
          <pre style={{ whiteSpace: "pre-wrap", color: "#E5E7EB" }}>{error}</pre>
        </div>
      </div>
    );

  if (!data)
    return (
      <div style={styles.page}>
        <div style={styles.card} role="status">
          <p style={{ color: "#E5E7EB" }}>No transaction data found. Upload a CSV to get started.</p>
        </div>
      </div>
    );

  const s = data;

  return (
    <div id="main-content" style={styles.page}>
      <header style={styles.header}>
        <h1 style={{ margin: 0, fontSize: 22 }}>Budget Dashboard</h1>
        <div style={{ fontSize: 12, color: "#cbd5e1" }} aria-label="Data freshness">
          {s.generated_at} {s.cached ? "(cached)" : ""}
        </div>
      </header>

      <section aria-label="Financial summary" style={styles.grid}>
        <div style={styles.tile} role="region" aria-label="Current balance">
          <p style={{ ...styles.tileTitle, margin: 0 }}>Current Balance</p>
          <p style={{ ...styles.tileValue, margin: "8px 0 0" }} aria-label={`Current balance: $${small(s.tiles.currentBalance)}`}>
            ${small(s.tiles.currentBalance)}
          </p>
        </div>

        <div style={styles.tile} role="region" aria-label="Weekly average spend">
          <p style={{ ...styles.tileTitle, margin: 0 }}>Weekly Avg Spend (26w)</p>
          <p style={{ ...styles.tileValue, margin: "8px 0 0" }} aria-label={`Weekly average spend: $${small(s.tiles.weeklyAvgSpend26)}`}>
            ${small(s.tiles.weeklyAvgSpend26)}
          </p>
        </div>

        <div style={styles.tile} role="region" aria-label="Monthly net flow">
          <p style={{ ...styles.tileTitle, margin: 0 }}>Monthly Net Flow</p>
          <p style={{ ...styles.tileValue, margin: "8px 0 0" }} aria-label={`Monthly net flow: $${small(s.tiles.monthlyNetFlow)}`}>
            ${small(s.tiles.monthlyNetFlow)}
          </p>
        </div>

        <div style={styles.cardFull}>
          <h2 style={styles.sectionTitle}>Weekly Spend — last 26 weeks</h2>
          <div
            role="img"
            aria-label={`Bar chart: weekly spending over 26 weeks. Peak week: $${small(Math.max(...s.charts.weeklySeries26.map((w: any) => w.amount)))}`}
            style={styles.chartRow}
          >
            {s.charts.weeklySeries26.map((w: any) => (
              <div
                key={w.weekStart}
                title={`Week of ${w.weekStart}: $${small(w.amount)}`}
                style={{ flex: 1, margin: "0 2px", textAlign: "center" }}
              >
                <div
                  style={{
                    height: 60,
                    background: "#111827",
                    borderRadius: 4,
                    display: "flex",
                    alignItems: "flex-end",
                    justifyContent: "center",
                    paddingBottom: 4,
                  }}
                >
                  <div
                    style={{
                      width: "80%",
                      height: `${Math.min(100, (w.amount / (s.tiles.weeklyAvgSpend26 * 3 || 1)) * 100)}%`,
                      background: "#ef4444",
                      borderRadius: 2,
                    }}
                  />
                </div>
                <div style={{ fontSize: 10, color: "#cbd5e1", marginTop: 6 }}>{w.weekStart.slice(5)}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Top Categories</h2>
          <ul aria-label="Top spending categories">
            {s.topCategories.map((c: any) => (
              <li key={c.category}>
                {c.category}: ${small(c.amount)}
              </li>
            ))}
          </ul>
        </div>

        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Top Payees</h2>
          <ol aria-label="Top payees by spend">
            {s.topPayees.map((p: any) => (
              <li key={p.payee}>
                {p.payee}: ${small(p.amount)}
              </li>
            ))}
          </ol>
        </div>

        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Recurring Subscriptions</h2>
          <ul aria-label="Detected recurring subscriptions">
            {s.recurring.length === 0 && <li>No recurring items found</li>}
            {s.recurring.map((r: any) => (
              <li key={r.payee}>
                {r.payee} — ${small(r.avg_amount)}, next: {r.next_date || "unknown"}
              </li>
            ))}
          </ul>
        </div>

        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Upcoming Bills</h2>
          <ul aria-label="Upcoming recurring bills">
            {s.upcomingBills.length === 0 && <li>No upcoming bills</li>}
            {s.upcomingBills.map((b: any) => (
              <li key={b.payee}>
                {b.payee}: ${small(b.amount)} — {b.next_date || "N/A"}
              </li>
            ))}
          </ul>
        </div>

        <div style={styles.cardFull}>
          <h2 style={styles.sectionTitle}>Savings Scenarios</h2>
          <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <p style={{ fontSize: 12, color: "#cbd5e1", marginTop: 0 }}>
                Based on {s.savingsScenarios.methodUsed} of ${small(s.savingsScenarios.weeklyNetFlowValue)}/week
              </p>

              <table style={{ width: "100%", marginTop: 8, borderCollapse: "collapse" }} aria-label="Savings projections by scenario">
                <thead>
                  <tr>
                    <th scope="col" style={thStyle}>Scenario</th>
                    <th scope="col" style={thStyle}>Weekly save</th>
                    <th scope="col" style={thStyle}>12-week</th>
                    <th scope="col" style={thStyle}>26-week</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" style={tdStyle}>Conservative (5%)</th>
                    <td style={tdStyle}>${small(s.savingsScenarios.conservative.weekly)}</td>
                    <td style={tdStyle}>${small(s.savingsScenarios.conservative.projection12)}</td>
                    <td style={tdStyle}>${small(s.savingsScenarios.conservative.projection26)}</td>
                  </tr>
                  <tr>
                    <th scope="row" style={tdStyle}>Moderate (10%)</th>
                    <td style={tdStyle}>${small(s.savingsScenarios.moderate.weekly)}</td>
                    <td style={tdStyle}>${small(s.savingsScenarios.moderate.projection12)}</td>
                    <td style={tdStyle}>${small(s.savingsScenarios.moderate.projection26)}</td>
                  </tr>
                  <tr>
                    <th scope="row" style={tdStyle}>Aggressive (15%)</th>
                    <td style={tdStyle}>${small(s.savingsScenarios.aggressive.weekly)}</td>
                    <td style={tdStyle}>${small(s.savingsScenarios.aggressive.projection12)}</td>
                    <td style={tdStyle}>${small(s.savingsScenarios.aggressive.projection26)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style={{ width: 280 }}>
              <h3 style={{ fontSize: 13, color: "#cbd5e1", margin: "0 0 8px" }}>Unmapped payees</h3>
              <ol aria-label="Payees not yet mapped to a category">
                {(s.unmappedPayees || []).map((p: any) => (
                  <li key={p} style={{ fontSize: 12, color: "#E5E7EB" }}>
                    {p}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      <footer style={{ color: "#cbd5e1", fontSize: 12, textAlign: "center", marginTop: 24 }}>
        Data cached for 5 minutes per user. Refreshes automatically.
      </footer>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    background: "#0b1220",
    minHeight: "100vh",
    color: "#E5E7EB",
    padding: 20,
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto',
  },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 },
  tile: { background: "#071029", padding: 16, borderRadius: 8, boxShadow: "0 4px 14px rgba(2,6,23,0.6)" },
  tileTitle: { fontSize: 12, color: "#cbd5e1", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" },
  tileValue: { fontSize: 24, marginTop: 8, fontWeight: 700 },
  card: { background: "#071029", padding: 16, borderRadius: 8, boxShadow: "0 6px 24px rgba(2,6,23,0.6)" },
  cardFull: { gridColumn: "1 / -1", background: "#071029", padding: 16, borderRadius: 8 },
  sectionTitle: { margin: 0, marginBottom: 10, fontSize: 14, fontWeight: 600, color: "#f1f5f9" },
  chartRow: { display: "flex", gap: 4, paddingTop: 8, overflowX: "auto" },
};

const thStyle: React.CSSProperties = {
  textAlign: "left",
  fontSize: 12,
  fontWeight: 600,
  color: "#cbd5e1",
  borderBottom: "1px solid rgba(255,255,255,0.1)",
  padding: "8px 6px",
};

const tdStyle: React.CSSProperties = {
  fontSize: 13,
  color: "#E5E7EB",
  borderBottom: "1px solid rgba(255,255,255,0.06)",
  padding: "8px 6px",
};

export default Dashboard;
