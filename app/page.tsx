export default function Home() {
  return (
    <main
      id="main-content"
      style={{ maxWidth: 680, margin: "60px auto", padding: "0 20px", fontFamily: "system-ui, Arial" }}
    >
      <h1 style={{ marginBottom: 8, fontSize: 28 }}>Budget</h1>
      <p style={{ marginTop: 0, color: "#374151", fontSize: 16, lineHeight: 1.6, marginBottom: 32 }}>
        A simple household budget tracker. Sign in to view your dashboard, upload bank statements,
        and track recurring expenses.
      </p>

      <nav aria-label="Quick links">
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", gap: 12, flexWrap: "wrap" }}>
          <li>
            <a
              href="/dashboard"
              style={{
                display: "inline-block",
                padding: "10px 20px",
                background: "#1d4ed8",
                color: "#fff",
                borderRadius: 8,
                textDecoration: "none",
                fontWeight: 600,
                fontSize: 15,
              }}
            >
              Dashboard
            </a>
          </li>
          <li>
            <a
              href="/upload"
              style={{
                display: "inline-block",
                padding: "10px 20px",
                background: "#f3f4f6",
                color: "#111827",
                borderRadius: 8,
                textDecoration: "none",
                fontWeight: 600,
                fontSize: 15,
                border: "1px solid #e5e7eb",
              }}
            >
              Upload CSV
            </a>
          </li>
          <li>
            <a
              href="/recurring"
              style={{
                display: "inline-block",
                padding: "10px 20px",
                background: "#f3f4f6",
                color: "#111827",
                borderRadius: 8,
                textDecoration: "none",
                fontWeight: 600,
                fontSize: 15,
                border: "1px solid #e5e7eb",
              }}
            >
              Recurring
            </a>
          </li>
        </ul>
      </nav>
    </main>
  );
}
