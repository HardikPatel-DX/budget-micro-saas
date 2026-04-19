"use client";

import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import Link from "next/link";
import { useState } from "react";

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
  fontSize: 15,
  boxSizing: "border-box",
  outline: "none",
};

export default function SignUpPage() {
  const supabase = createClientComponentClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${location.origin}/auth/callback` },
    });

    if (error) {
      setError(error.message);
    } else {
      setSuccess(true);
    }
    setLoading(false);
  }

  if (success) {
    return (
      <main id="main-content" style={{ maxWidth: 420, margin: "80px auto", padding: "0 20px" }}>
        <h1 style={{ fontSize: 26, marginBottom: 12 }}>Check your email</h1>
        <p style={{ color: "#374151", lineHeight: 1.6 }}>
          We sent a confirmation link to <strong>{email}</strong>. Click the link to activate your
          account, then sign in.
        </p>
        <p style={{ marginTop: 20 }}>
          <Link href="/sign-in" style={{ color: "#1d4ed8", fontWeight: 600 }}>
            Go to sign in
          </Link>
        </p>
      </main>
    );
  }

  return (
    <main id="main-content" style={{ maxWidth: 420, margin: "80px auto", padding: "0 20px" }}>
      <h1 style={{ fontSize: 26, marginBottom: 6 }}>Create account</h1>
      <p style={{ color: "#555", marginTop: 0, marginBottom: 28, fontSize: 15 }}>
        Start tracking your budget.
      </p>

      <form onSubmit={handleSignUp} noValidate aria-label="Sign up form">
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
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={inputStyle}
            aria-describedby="pw-hint"
            aria-required="true"
          />
          <p id="pw-hint" style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>
            At least 8 characters.
          </p>
        </div>

        <div style={{ marginBottom: 18 }}>
          <label
            htmlFor="confirm"
            style={{ display: "block", fontWeight: 600, marginBottom: 6, fontSize: 14 }}
          >
            Confirm password
          </label>
          <input
            id="confirm"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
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
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p style={{ marginTop: 24, fontSize: 14, textAlign: "center", color: "#555" }}>
        Already have an account?{" "}
        <Link href="/sign-in" style={{ color: "#1d4ed8", fontWeight: 600 }}>
          Sign in
        </Link>
      </p>
    </main>
  );
}
