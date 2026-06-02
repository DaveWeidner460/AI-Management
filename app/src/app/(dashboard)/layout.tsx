import Link from "next/link";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { redirect } from "next/navigation";

const TABS = [
  { href: "/employees",       label: "Productivity by Employee" },
  { href: "/claude-breakdown", label: "Claude Breakdown" },
  { href: "/projects",        label: "Projects" },
  { href: "/coaching",        label: "Coaching" },
  { href: "/ask",             label: "Ask" },
  { href: "/parameters",      label: "Parameters" },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  const headersList = await headers();
  const pathname = headersList.get("x-pathname") ?? "";

  return (
    <div style={{ background: "var(--bg)", minHeight: "100vh" }}>
      {/* Masthead */}
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "12px 14px 0" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0,1fr) auto",
            alignItems: "end",
            gap: 24,
            paddingBottom: 16,
            borderBottom: "1px solid var(--line)",
            marginBottom: 0,
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 10 }}>
              <div
                style={{
                  width: 36, height: 36, borderRadius: "50%",
                  background: "var(--accent)", color: "#f5f3ec",
                  display: "inline-flex", alignItems: "center", justifyContent: "center",
                  fontFamily: "Georgia, serif", fontWeight: 600, fontSize: 15,
                }}
              >
                W
              </div>
              <span
                style={{
                  fontFamily: "monospace", fontSize: 10.5, letterSpacing: "0.14em",
                  textTransform: "uppercase", color: "var(--muted)",
                }}
              >
                Wildlife Protection Solutions
              </span>
            </div>
            <h1
              style={{
                fontFamily: "Georgia, serif", fontWeight: 500, fontSize: 34,
                letterSpacing: "-0.01em", lineHeight: 1.04, margin: "0 0 8px",
                color: "var(--ink)",
              }}
            >
              AI Productivity Report
            </h1>
            <p style={{ fontSize: 14, color: "var(--muted)", margin: 0 }}>
              Real-time AI tool usage across the WPS team — Claude, ChatGPT, GitHub Copilot.
            </p>
          </div>
          <div
            style={{
              display: "grid", gap: 4, textAlign: "right",
              fontSize: 11.5, color: "var(--muted)", fontFamily: "monospace",
            }}
          >
            <span>
              Signed in as{" "}
              <strong style={{ color: "var(--ink)", fontWeight: 500 }}>
                {session.user?.email}
              </strong>
            </span>
            <span>
              Data through{" "}
              <strong style={{ color: "var(--ink)", fontWeight: 500 }}>
                {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </strong>
            </span>
          </div>
        </div>

        {/* Tab navigation */}
        <nav
          style={{
            display: "flex", flexWrap: "wrap", gap: 4,
            margin: "0 0 0", borderBottom: "1px solid var(--line)",
          }}
        >
          {TABS.map((tab) => {
            const isActive = pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                style={{
                  display: "inline-block",
                  padding: "11px 18px 13px",
                  marginBottom: -1,
                  fontSize: 15,
                  fontWeight: 500,
                  textDecoration: "none",
                  color: isActive ? "var(--ink)" : "var(--muted)",
                  borderBottom: isActive ? "2px solid var(--accent)" : "2px solid transparent",
                }}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Page content */}
      <main style={{ maxWidth: 1280, margin: "0 auto", padding: "22px 14px 48px" }}>
        {children}
      </main>
    </div>
  );
}
