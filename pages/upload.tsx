import { useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";

type ImportResult = {
  ok: boolean;
  status: number;
  data?: any;
  error?: string;
};

function getSupabaseBrowserClient() {
  if (typeof window === "undefined") return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  return createClient(url, anon);
}

export default function UploadPage() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  async function onUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setBusy(true);
    setResult(null);

    try {
      if (!supabase) {
        setResult({ ok: false, status: 0, error: "Supabase client not available. Check environment variables." });
        return;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;

      if (!token) {
        setResult({ ok: false, status: 401, error: "Not signed in. Please sign in before uploading." });
        return;
      }

      const text = await file.text();

      const res = await fetch("/api/import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ filename: file.name, content: text }),
      });

      const contentType = res.headers.get("content-type") || "";
      const payload = contentType.includes("application/json")
        ? await res.json()
        : await res.text();

      if (!res.ok) {
        setResult({
          ok: false,
          status: res.status,
          error: typeof payload === "string" ? payload : JSON.stringify(payload, null, 2),
          data: typeof payload === "object" ? payload : undefined,
        });
        return;
      }

      setResult({ ok: true, status: res.status, data: payload });
    } catch (e: any) {
      setResult({ ok: false, status: 0, error: e?.message || String(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      id="main-content"
      style={{ maxWidth: 720, margin: "40px auto", padding: "0 20px", fontFamily: "system-ui, Arial" }}
    >
      <h1 style={{ marginBottom: 6 }}>Upload bank statement</h1>
      <p style={{ marginTop: 0, color: "#444", marginBottom: 24 }}>
        Import a CSV from your bank. Transactions are linked to your account automatically.
      </p>

      <form
        onSubmit={onUpload}
        aria-label="CSV upload form"
        style={{ border: "1px solid #ddd", borderRadius: 10, padding: 20 }}
      >
        <div style={{ marginBottom: 16 }}>
          <label
            htmlFor="csv-file"
            style={{ display: "block", fontWeight: 600, marginBottom: 8, fontSize: 14 }}
          >
            CSV file
          </label>
          <input
            id="csv-file"
            type="file"
            accept=".csv,text/csv,.tsv,text/tab-separated-values"
            onChange={(e) => { setFile(e.target.files?.[0] || null); setResult(null); }}
            aria-describedby="file-hint"
            required
          />
          <p id="file-hint" style={{ fontSize: 12, color: "#6b7280", marginTop: 6 }}>
            Supported: BMO-format CSV or TSV with columns Transaction Type, Date Posted,
            Transaction Amount, Description.
          </p>
          {file && (
            <div
              aria-live="polite"
              style={{ marginTop: 8, fontSize: 13, color: "#374151" }}
            >
              Selected: <strong>{file.name}</strong> ({Math.round(file.size / 1024)} KB)
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={!file || busy}
          aria-busy={busy}
          style={{
            padding: "10px 20px",
            borderRadius: 8,
            border: "none",
            background: !file || busy ? "#9ca3af" : "#1d4ed8",
            color: "#fff",
            fontSize: 14,
            fontWeight: 600,
            cursor: !file || busy ? "not-allowed" : "pointer",
          }}
        >
          {busy ? "Uploading…" : "Upload and import"}
        </button>
      </form>

      {result && (
        <section aria-live="polite" style={{ marginTop: 24 }}>
          <h2 style={{ marginBottom: 10, fontSize: 18 }}>
            {result.ok ? "Import successful" : "Import failed"}
          </h2>

          <div
            role="status"
            style={{
              fontSize: 13,
              marginBottom: 10,
              padding: "8px 12px",
              borderRadius: 8,
              background: result.ok ? "#f0fdf4" : "#fef2f2",
              border: `1px solid ${result.ok ? "#86efac" : "#fca5a5"}`,
              color: result.ok ? "#166534" : "#991b1b",
            }}
          >
            HTTP {result.status} — {result.ok ? "OK" : "Error"}
          </div>

          {result.error && (
            <pre
              style={{
                whiteSpace: "pre-wrap",
                background: "#f9fafb",
                padding: 14,
                borderRadius: 8,
                fontSize: 13,
                border: "1px solid #e5e7eb",
              }}
            >
              {result.error}
            </pre>
          )}

          {result.data && !result.error && (
            <pre
              style={{
                whiteSpace: "pre-wrap",
                background: "#f9fafb",
                padding: 14,
                borderRadius: 8,
                fontSize: 13,
                border: "1px solid #e5e7eb",
              }}
            >
              {JSON.stringify(result.data, null, 2)}
            </pre>
          )}
        </section>
      )}
    </main>
  );
}
