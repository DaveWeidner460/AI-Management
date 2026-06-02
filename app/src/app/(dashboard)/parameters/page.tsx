import { sql } from "@/lib/db";

const CONNECTORS = [
  {
    name: "Claude (org usage)",
    vendor: "Anthropic",
    blurb: "Per-user roll-up of the Anthropic Console spend export. Calls /v1/organizations/usage_report and /cost_report.",
    envVars: ["ANTHROPIC_API_KEY", "ANTHROPIC_ORG_ID"],
    syncRoute: "anthropic",
  },
  {
    name: "ChatGPT Enterprise",
    vendor: "OpenAI",
    blurb: "Upload a CSV exported from chatgpt.com/admin/usage. Matches users to the WPS roster by email.",
    envVars: ["CHATGPT_ORG_ID"],
    syncRoute: "chatgpt",
    csvUpload: true,
  },
  {
    name: "GitHub Copilot (admin)",
    vendor: "GitHub",
    blurb: "Syncs per-seat metrics from /orgs/{org}/copilot/billing/seats and the Copilot Metrics API.",
    envVars: ["GITHUB_ORG", "GITHUB_TOKEN"],
    syncRoute: "copilot",
  },
  {
    name: "GitHub Projects",
    vendor: "GitHub",
    blurb: "Reads repos and PRs from the GitHub REST API, infers AI tool usage from PR titles/bodies.",
    envVars: ["GITHUB_ORG", "GITHUB_TOKEN"],
    syncRoute: "projects",
  },
];

export default async function ParametersPage() {
  const empResult = await sql`
    SELECT
      e.name, e.email, e.department, e.role, e.hris_id,
      e.created_at::date::text AS joined
    FROM employees e
    ORDER BY e.department, e.name
  `;

  type EmpRow = { name: string; email: string; department: string; role: string; hris_id: string | null; joined: string };
  const employees = empResult.rows as EmpRow[];

  const deptGroups = employees.reduce((acc, e) => {
    acc[e.department] = acc[e.department] ?? [];
    acc[e.department].push(e);
    return acc;
  }, {} as Record<string, EmpRow[]>);

  return (
    <div>
      <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 500, fontSize: 20, margin: "0 0 20px" }}>Parameters &amp; Data Sources</h2>

      {/* Connector cards */}
      <div style={{ marginBottom: 32 }}>
        <h3 style={{ fontFamily: "monospace", fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted)", margin: "0 0 12px" }}>Connectors</h3>
        {CONNECTORS.map((c) => (
          <div key={c.name} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: "16px 20px 18px", marginBottom: 9 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14, marginBottom: 4 }}>
              <div>
                <h4 style={{ fontFamily: "Georgia, serif", fontWeight: 500, fontSize: 17, margin: "0 0 4px", letterSpacing: "-0.005em", display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 9, color: "#2f8a4a" }}>●</span>
                  {c.name}
                </h4>
                <p style={{ fontSize: 12, color: "var(--muted)", margin: 0, lineHeight: 1.5, maxWidth: 600 }}>{c.blurb}</p>
              </div>
              <span style={{ fontFamily: "monospace", fontSize: 11, color: "var(--muted)", flexShrink: 0 }}>{c.vendor}</span>
            </div>
            <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {c.envVars.map((v) => (
                <code key={v} style={{ fontFamily: "monospace", fontSize: 11, background: "#f9f7f0", border: "1px solid var(--line)", padding: "2px 7px", borderRadius: 3, color: "var(--muted)" }}>
                  {v}
                </code>
              ))}
              <span style={{ fontSize: 11, color: "var(--muted-2)", marginLeft: 4 }}>required</span>
            </div>
            <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "center" }}>
              <form action={`/api/sync/${c.syncRoute}`} method="POST">
                <button
                  type="submit"
                  style={{
                    background: "var(--ink)", color: "#f5f3ec", border: 0, borderRadius: 6,
                    fontSize: 12.5, fontWeight: 500, padding: "8px 14px", cursor: "pointer",
                  }}
                >
                  Sync {c.vendor}
                </button>
              </form>
              <span style={{ fontFamily: "monospace", fontSize: 11, color: "var(--muted)" }}>
                POST /api/sync/{c.syncRoute}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* HRIS roster */}
      <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: "18px 20px", marginBottom: 9 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14, marginBottom: 4 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h3 style={{ fontFamily: "Georgia, serif", fontWeight: 500, fontSize: 18, margin: 0 }}>HRIS Roster</h3>
            <span style={{
              display: "inline-flex", alignItems: "center", gap: 4,
              fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase",
              padding: "3px 7px", borderRadius: 3, background: "#e3eee4", color: "#143820",
            }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#2f8a4a", display: "inline-block" }} />
              Active
            </span>
          </div>
          <span style={{ fontFamily: "monospace", fontSize: 11, color: "var(--muted)" }}>{employees.length} employees</span>
        </div>
        <p style={{ fontSize: 12, color: "var(--muted)", margin: "4px 0 16px" }}>
          Canonical employee list. Edit via <code style={{ fontFamily: "monospace", fontSize: 11 }}>supabase/seed.sql</code> or the Supabase dashboard.
        </p>

        {Object.entries(deptGroups).sort().map(([dept, emps]) => (
          <div key={dept} style={{ marginBottom: 20 }}>
            <div style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 8, paddingBottom: 6, borderBottom: "1px solid var(--line-2)" }}>
              {dept} — {emps.length}
            </div>
            <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead>
                  <tr>
                    {["Name", "Email", "Role", "HRIS ID"].map((h) => (
                      <th key={h} style={{
                        fontFamily: "monospace", fontSize: 10, letterSpacing: "0.07em", textTransform: "uppercase",
                        color: "var(--muted)", fontWeight: 500, background: "#f9f7f0",
                        borderBottom: "1px solid var(--line)", padding: "7px 10px", textAlign: "left",
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {emps.map((e, i) => (
                    <tr key={e.email} style={{ background: i % 2 === 0 ? "transparent" : "#f9f7f0" }}>
                      <td style={{ padding: "7px 10px", fontWeight: 500 }}>{e.name}</td>
                      <td style={{ padding: "7px 10px", fontFamily: "monospace", fontSize: 11, color: "var(--muted)" }}>{e.email}</td>
                      <td style={{ padding: "7px 10px", color: "var(--muted)" }}>{e.role}</td>
                      <td style={{ padding: "7px 10px", fontFamily: "monospace", fontSize: 11, color: "var(--muted-2)" }}>{e.hris_id ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {/* Scoring explainer */}
      <div style={{ background: "#f9f7f0", border: "1px solid var(--line)", borderRadius: 12, padding: "16px 20px" }}>
        <h3 style={{ fontFamily: "monospace", fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted)", margin: "0 0 12px" }}>Leverage Score Formula</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 10 }}>
          {[
            { w: 30, label: "Adoption", blurb: "How much AI you're using, log-scaled so heavy users don't dominate" },
            { w: 30, label: "Throughput", blurb: "Output produced with AI help (PRs, code requests, chat) vs. top peer" },
            { w: 20, label: "Quality", blurb: "Claude Code share of total Claude requests — proxy for fewer retries" },
            { w: 20, label: "Efficiency", blurb: "Hours saved per dollar spent vs. top peer" },
          ].map((p) => (
            <div key={p.label} style={{ padding: 10, background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 6 }}>
              <div style={{ fontFamily: "monospace", fontSize: 11, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--muted)" }}>{p.label} · {p.w}%</div>
              <div style={{ fontSize: 12, color: "var(--ink)", lineHeight: 1.45, marginTop: 4 }}>{p.blurb}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 12, fontSize: 12, color: "var(--muted)", lineHeight: 1.55 }}>
          Default scenario: <strong>Realistic</strong> · 22 min/Claude Code req · 6 min/other Claude req · 4 min/ChatGPT credit · 35 min/GitHub PR · $75/hr
        </div>
      </div>
    </div>
  );
}
