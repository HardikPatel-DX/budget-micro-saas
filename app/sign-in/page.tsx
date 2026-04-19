"use client";

import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
  fontSize: 15,
  boxSizing: "border-box",
  outline: "none",
};

export default function SignInPage() {
  const supabase = createClientComponentClient();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      router.push("/dashboard");
      router.refresh();
    }
  }

  return (
    <main id="main-content" style={{ maxWidth: 420, margin: "80px auto", padding: "0 20px" }}>
      <h1 style={{ fontSize: 26, marginBottom: 6 }}>Sign in</h1>
      <p style={{ color: "#555", marginTop: 0, marginBottom: 28, fontSize: 15 }}>
        Welcome back to Budget.
      </p>

      <form onSubmit={handleSignIn} noValidate aria-label="Sign in form">
        <div style={{ marginBottom: 18 }}>
          <label
            htmlFor="email"
            style={{ display: "block", fontWeight: 600, marginBottom: 6, fontSize: 14 }}
          >
            Email address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={inputStyle}
            placeholder="you@example.com"
            aria-required="true"
          />
        </div>

        <div style={{ marginBottom: 18 }}>
          <label
            htmlFor="password"
            style={{ display: "block", fontWeight: 600, marginBottom: 6, fontSize: 14 }}
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={inputStyle}
            aria-required="true"
          />
        </div>

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            style={{
              color: "#b91c1c",
              fontSize: 14,
              marginBottom: 18,
              padding: "10px 12px",
              background: "#fef2f2",
              border: "1px solid #fca5a5",
              borderRadius: 8,
            }}
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            padding: "12px",
            borderRadius: 8,
            border: "none",
            background: loading ? "#6b7280" : "#1d4ed8",
            color: "#fff",
            fontSize: 15,
            fontWeight: 600,
            cursor: loading ? "not-allowed" : "pointer",
          }}
          aria-busy={loading}
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p style={{ marginTop: 24, fontSize: 14, textAlign: "center", color: "#555" }}>
        No account?{" "}
        <Link href="/sign-up" style={{ color: "#1d4ed8", fontWeight: 600 }}>
          Sign up
        </Link>
      </p>
    </main>
  );
}
