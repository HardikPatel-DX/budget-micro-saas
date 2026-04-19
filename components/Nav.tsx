"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";

type User = { email?: string } | null;

export default function Nav() {
  const supabase = createClientComponentClient();
  const router = useRouter();
  const [user, setUser] = useState<User>(undefined as any);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/sign-in");
    router.refresh();
  }

  return (
    <nav aria-label="Main navigation" style={navStyle}>
      <Link href="/" style={brandStyle} aria-label="Budget — home">
        Budget
      </Link>

      <div style={{ display: "flex", gap: 4, marginLeft: 16, alignItems: "center", flexWrap: "wrap" }}>
        {user ? (
          <>
            <Link href="/dashboard" style={linkStyle}>
              Dashboard
            </Link>
            <Link href="/upload" style={linkStyle}>
              Upload
            </Link>
            <Link href="/recurring" style={linkStyle}>
              Recurring
            </Link>

            <span
              aria-label={`Signed in as ${user.email}`}
              style={{ color: "#cbd5e1", fontSize: 13, padding: "6px 8px", borderLeft: "1px solid rgba(255,255,255,0.1)", marginLeft: 4 }}
            >
              {user.email}
            </span>

            <button
              onClick={handleSignOut}
              style={signOutStyle}
              aria-label="Sign out of your account"
            >
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link href="/sign-in" style={linkStyle}>
              Sign in
            </Link>
            <Link href="/sign-up" style={ctaStyle}>
              Sign up
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}

const navStyle: React.CSSProperties = {
  display: "flex",
  gap: 8,
  alignItems: "center",
  padding: "10px 20px",
  background: "#071029",
  borderBottom: "1px solid rgba(255,255,255,0.06)",
};

const brandStyle: React.CSSProperties = {
  fontWeight: 700,
  fontSize: 16,
  color: "#fff",
  textDecoration: "none",
  letterSpacing: "-0.01em",
};

const linkStyle: React.CSSProperties = {
  color: "#cbd5e1",
  textDecoration: "none",
  padding: "6px 10px",
  borderRadius: 6,
  fontSize: 13,
  fontWeight: 500,
};

const ctaStyle: React.CSSProperties = {
  ...linkStyle,
  background: "#1d4ed8",
  color: "#fff",
  fontWeight: 600,
};

const signOutStyle: React.CSSProperties = {
  background: "transparent",
  border: "1px solid rgba(255,255,255,0.15)",
  color: "#cbd5e1",
  padding: "5px 10px",
  borderRadius: 6,
  fontSize: 13,
  cursor: "pointer",
  fontWeight: 500,
};
