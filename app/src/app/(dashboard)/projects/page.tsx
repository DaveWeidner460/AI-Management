import { sql } from "@/lib/db";

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const sp = await searchParams;
  const view = sp.view ?? "cards";

  const result = await sql`
    SELECT
      p.id, p.name, p.description, p.tool, p.status,
      p.started_at::text, p.last_touch_at::text,
      COALESCE(
        json_agg(
          json_build_object(
            'name', e.name,
            'department', e.department,
            'messages', pp.messages,
            'role', pp.role
          ) ORDER BY pp.messages DESC
        ) FILTER (WHERE e.id IS NOT NULL),
        '[]'::json
      ) AS contributors,
      COALESCE(SUM(pp.messages), 0)::int AS total_messages
    FROM projects p
    LEFT JOIN project_pairings pp ON pp.project_id = p.id
    LEFT JOIN employees e ON e.id = pp.employee_id
    GROUP BY p.id, p.name, p.description, p.tool, p.status, p.started_at, p.last_touch_at
    ORDER BY p.last_touch_at DESC NULLS LAST
  `;

  type Contributor = { name: string; department: string; messages: number; role: string };
  type Project = {
    id: string; name: string; description: string | null; tool: string | null;
    status: string; started_at: string | null; last_touch_at: string | null;
    contributors: Contributor[]; total_messages: number;
  };

  const projects = result.rows as Project[];
  const ongoing = projects.filter((p) => p.status === "ongoing").length;
  const distinct = new Set(projects.flatMap((p) => p.contributors.map((c) => c.name))).size;

  function ToolPill({ tool }: { tool: string | null }) {
    const s: Record<string, { bg: string; color: string }> = {
      "Claude Code":   { bg: "#e3eee4", color: "#2f6b3d" },
      "Claude (chat)": { bg: "#e3eee4", color: "#1f5230" },
      "ChatGPT":       { bg: "#f9f7f0", color: "#5f6b62" },
    };
    const style = (tool && s[tool]) ? s[tool] : { bg: "#f9f7f0", color: "#5f6b62" };
    return (
      <span style={{
        fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase",
        padding: "2px 7px", borderRadius: 3, background: style.bg, color: style.color,
      }}>
        {tool ?? "Unknown"}
      </span>
    );
  }

  function initials(name: string) {
    return name.split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  }

  return (
    <div>
      <div style={{
        display: "flex", gap: 12,
        background: "#fdf9ee", border: "1px solid #f3ead3", borderLeft: "3px solid #b3892b",
        padding: "11px 14px", marginBottom: 12, borderRadius: 6, fontSize: 12.5,
      }}>
        <span style={{ fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8a6a17", background: "#f3ead3", padding: "2px 6px", borderRadius: 3, flexShrink: 0 }}>Seeded</span>
        <div><strong>Project data is seeded from the HTML prototype.</strong>{" "}
          <span style={{ color: "var(--muted)" }}>Connect the projects connector (/api/sync/projects) to pull live data from GitHub repos and PRs.</span>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 500, fontSize: 20, margin: 0 }}>
          Projects &amp; Pairings
        </h2>
        <div style={{ display: "inline-flex", border: "1px solid var(--line)", borderRadius: 6, overflow: "hidden" }}>
          {["cards", "table"].map((v) => (
            <a
              key={v}
              href={`?view=${v}`}
              style={{
                padding: "6px 12px", textDecoration: "none",
                fontFamily: "monospace", fontSize: 11,
                background: view === v ? "var(--ink)" : "var(--surface)",
                color: view === v ? "#f5f3ec" : "var(--muted)",
              }}
            >
              {v === "cards" ? "Card view" : "Table view"}
            </a>
          ))}
        </div>
      </div>

      {/* Summary */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 14, marginBottom: 20 }}>
        {[
          { label: "Distinct projects", value: projects.length.toString() },
          { label: "Active contributors", value: distinct.toString() },
          { label: "Ongoing", value: ongoing.toString(), sub: `${projects.length - ongoing} closed` },
          { label: "Total pairings", value: projects.reduce((a, p) => a + p.contributors.length, 0).toString() },
        ].map((c) => (
          <div key={c.label} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: "16px 18px" }}>
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 8 }}>{c.label}</div>
            <div style={{ fontFamily: "Georgia, serif", fontSize: 28, fontWeight: 500, lineHeight: 1 }}>{c.value}</div>
            {c.sub && <div style={{ marginTop: 6, fontSize: 12, color: "var(--muted)" }}>{c.sub}</div>}
          </div>
        ))}
      </div>

      {view === "cards" ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 14 }}>
          {projects.map((p) => (
            <div key={p.id} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                <div>
                  <div style={{ fontFamily: "Georgia, serif", fontSize: 16, fontWeight: 500, color: "var(--ink)", lineHeight: 1.25 }}>{p.name}</div>
                  <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 4, lineHeight: 1.45 }}>{p.description}</div>
                </div>
                <span style={{
                  fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase",
                  padding: "2px 7px", borderRadius: 3, flexShrink: 0,
                  background: p.status === "ongoing" ? "#e3eee4" : "#f9f7f0",
                  color: p.status === "ongoing" ? "#1f5230" : "#5f6b62",
                }}>
                  {p.status}
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <ToolPill tool={p.tool} />
                <span style={{ fontFamily: "monospace", fontSize: 10.5, color: "var(--muted)" }}>
                  {p.contributors.length} contributor{p.contributors.length !== 1 ? "s" : ""}
                </span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 8, paddingTop: 8, borderTop: "1px solid var(--line-2)" }}>
                <div>
                  <div style={{ fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted)" }}>Messages</div>
                  <div style={{ fontFamily: "Georgia, serif", fontSize: 22, lineHeight: 1.1 }}>{p.total_messages.toLocaleString()}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted)" }}>Last touch</div>
                  <div style={{ fontFamily: "monospace", fontSize: 11 }}>{p.last_touch_at}</div>
                  <div style={{ fontFamily: "monospace", fontSize: 10, color: "var(--muted)" }}>started {p.started_at}</div>
                </div>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {p.contributors.map((c) => (
                  <span key={c.name} title={`${c.name} · ${c.department} · ${c.messages} msgs`} style={{
                    display: "inline-flex", alignItems: "center", gap: 6,
                    background: "#f9f7f0", border: "1px solid #ece7d6", borderRadius: 999,
                    padding: "3px 9px 3px 4px", fontSize: 11, color: "#2a3a31",
                  }}>
                    <span style={{
                      width: 18, height: 18, borderRadius: "50%",
                      background: "#e3eee4", color: "#143820",
                      display: "inline-flex", alignItems: "center", justifyContent: "center",
                      fontSize: 9, fontWeight: 600,
                    }}>
                      {initials(c.name)}
                    </span>
                    {c.name.split(" ")[0]}
                    <span style={{ fontFamily: "monospace", fontSize: 10, color: "var(--muted)" }}>{c.messages}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, overflow: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead>
              <tr>
                {["Project", "Tool", "Status", "Contributors", "Total Msgs", "Started", "Last Touch"].map((h, i) => (
                  <th key={h} style={{
                    fontFamily: "monospace", fontSize: 10, letterSpacing: "0.07em", textTransform: "uppercase",
                    color: "var(--muted)", fontWeight: 500, background: "#f9f7f0",
                    borderBottom: "1px solid var(--line)", padding: "9px 11px",
                    textAlign: i >= 3 ? "right" : "left", whiteSpace: "nowrap",
                  }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {projects.map((p, i) => (
                <tr key={p.id} style={{ background: i % 2 === 0 ? "transparent" : "#f9f7f0" }}>
                  <td style={{ padding: "9px 11px", maxWidth: 320 }}>
                    <div style={{ fontWeight: 500 }}>{p.name}</div>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", lineHeight: 1.4 }}>{p.description}</div>
                  </td>
                  <td style={{ padding: "9px 11px" }}><ToolPill tool={p.tool} /></td>
                  <td style={{ padding: "9px 11px" }}>
                    <span style={{
                      fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase",
                      padding: "2px 7px", borderRadius: 3,
                      background: p.status === "ongoing" ? "#e3eee4" : "#f9f7f0",
                      color: p.status === "ongoing" ? "#1f5230" : "#5f6b62",
                    }}>
                      {p.status}
                    </span>
                  </td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{p.contributors.length}</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{p.total_messages.toLocaleString()}</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace", color: "var(--muted)", fontSize: 11 }}>{p.started_at}</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace", fontSize: 11 }}>{p.last_touch_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
