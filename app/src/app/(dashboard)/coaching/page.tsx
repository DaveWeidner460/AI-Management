import { sql } from "@/lib/db";

export default async function CoachingPage() {
  const result = await sql`
    SELECT
      ce.id,
      e.name AS employee_name,
      e.department,
      ce.kind,
      ce.signal,
      ce.action,
      ce.before_pct,
      ce.after_pct,
      ce.status,
      ce.created_at::date::text AS date
    FROM coaching_events ce
    JOIN employees e ON e.id = ce.employee_id
    ORDER BY ce.created_at DESC
  `;

  type Event = {
    id: string; employee_name: string; department: string;
    kind: string; signal: string | null; action: string | null;
    before_pct: number | null; after_pct: number | null;
    status: string; date: string;
  };

  const events = result.rows as Event[];
  const counts = events.reduce((a, e) => { a[e.kind] = (a[e.kind] || 0) + 1; return a; }, {} as Record<string, number>);
  const resolved = events.filter((e) => e.status === "Resolved").length;

  function KindPill({ kind }: { kind: string }) {
    const s: Record<string, { bg: string; color: string; label: string }> = {
      issue:      { bg: "#f4e2dc", color: "#a03e2a", label: "Issue" },
      suggestion: { bg: "#f3ead3", color: "#8a6a17", label: "Suggestion" },
      positive:   { bg: "#e3eee4", color: "#2f6b3d", label: "Positive" },
    };
    const style = s[kind] ?? s.suggestion;
    return (
      <span style={{
        fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase",
        padding: "2px 7px", borderRadius: 3, background: style.bg, color: style.color,
      }}>
        {style.label}
      </span>
    );
  }

  function DeltaBar({ before, after }: { before: number | null; after: number | null }) {
    if (before == null || after == null) return null;
    const delta = after - before;
    const color = delta >= 0 ? "#2f6b3d" : "#a03e2a";
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: "monospace", fontSize: 11 }}>
        <span style={{ color: "var(--muted)" }}>{before}</span>
        <span style={{ fontSize: 10, color: "var(--muted)" }}>→</span>
        <span style={{ color: "#14201a", fontWeight: 600 }}>{after}</span>
        <span style={{ color, fontSize: 10 }}>{delta >= 0 ? `+${delta}` : delta}</span>
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 500, fontSize: 20, margin: "0 0 16px" }}>Coaching Events</h2>

      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 14, marginBottom: 20 }}>
        {[
          { label: "Total events", value: events.length.toString() },
          { label: "Issues", value: (counts.issue ?? 0).toString() },
          { label: "Positive recognitions", value: (counts.positive ?? 0).toString() },
          { label: "Resolved", value: `${resolved} / ${events.length}` },
        ].map((c) => (
          <div key={c.label} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: "16px 18px" }}>
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 8 }}>{c.label}</div>
            <div style={{ fontFamily: "Georgia, serif", fontSize: 28, fontWeight: 500, lineHeight: 1 }}>{c.value}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr>
              {["Employee", "Dept", "Kind", "Signal", "Action", "Leverage Δ", "Status", "Date"].map((h, i) => (
                <th key={h} style={{
                  fontFamily: "monospace", fontSize: 10, letterSpacing: "0.07em", textTransform: "uppercase",
                  color: "var(--muted)", fontWeight: 500, background: "#f9f7f0",
                  borderBottom: "1px solid var(--line)", padding: "9px 11px",
                  textAlign: "left", whiteSpace: "nowrap",
                }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {events.map((e, i) => (
              <tr key={e.id} style={{ background: i % 2 === 0 ? "transparent" : "#f9f7f0" }}>
                <td style={{ padding: "9px 11px", fontWeight: 500, whiteSpace: "nowrap" }}>{e.employee_name}</td>
                <td style={{ padding: "9px 11px", color: "var(--muted)" }}>{e.department}</td>
                <td style={{ padding: "9px 11px" }}><KindPill kind={e.kind} /></td>
                <td style={{ padding: "9px 11px", maxWidth: 300, fontSize: 12, lineHeight: 1.4 }}>{e.signal}</td>
                <td style={{ padding: "9px 11px", maxWidth: 200, fontSize: 12 }}>{e.action}</td>
                <td style={{ padding: "9px 11px" }}><DeltaBar before={e.before_pct} after={e.after_pct} /></td>
                <td style={{ padding: "9px 11px" }}>
                  <span style={{
                    fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase",
                    padding: "2px 7px", borderRadius: 3,
                    background: e.status === "Resolved" ? "#e3eee4" : "#f3ead3",
                    color: e.status === "Resolved" ? "#2f6b3d" : "#8a6a17",
                  }}>
                    {e.status}
                  </span>
                </td>
                <td style={{ padding: "9px 11px", fontFamily: "monospace", fontSize: 11, color: "var(--muted)" }}>{e.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
