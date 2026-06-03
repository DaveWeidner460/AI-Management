import { sql } from "@/lib/db";

export default async function ClaudeBreakdownPage() {
  const result = await sql`
    SELECT
      e.name, e.department,
      COALESCE(SUM(ud.requests), 0)::int         AS total_reqs,
      COALESCE(SUM(ud.code_requests), 0)::int     AS code_reqs,
      COALESCE(SUM(ud.net_spend_usd), 0)::float8  AS spend,
      COALESCE(SUM(ud.prompt_tokens), 0)::bigint  AS prompt_tokens,
      COALESCE(SUM(ud.cache_tokens), 0)::bigint   AS cache_tokens,
      COALESCE(SUM(ud.completion_tokens), 0)::bigint AS completion_tokens,
      COALESCE(SUM(ud.lines_of_code_accepted), 0)::int AS loc
    FROM employees e
    LEFT JOIN usage_daily ud ON ud.employee_id = e.id AND ud.vendor = 'anthropic'
    GROUP BY e.id, e.name, e.department
    HAVING COALESCE(SUM(ud.requests), 0) > 0
    ORDER BY spend DESC
  `;

  type Row = {
    name: string; department: string;
    total_reqs: number; code_reqs: number; spend: number;
    prompt_tokens: number; cache_tokens: number; completion_tokens: number; loc: number;
  };

  const rows = result.rows as Row[];
  const totalSpend = rows.reduce((a, r) => a + r.spend, 0);
  const totalCode  = rows.reduce((a, r) => a + r.code_reqs, 0);
  const totalReqs  = rows.reduce((a, r) => a + r.total_reqs, 0);
  const totalLoc   = rows.reduce((a, r) => a + r.loc, 0);
  const totalPTok  = rows.reduce((a, r) => a + r.prompt_tokens, 0);
  const totalCTok  = rows.reduce((a, r) => a + r.completion_tokens, 0);
  const totalKTok  = rows.reduce((a, r) => a + r.cache_tokens, 0);

  const fmtUsd = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtN = (n: number) => Math.round(n).toLocaleString("en-US");

  return (
    <div>
      <div style={{
        display: "flex", gap: 12,
        background: "#fdf9ee", border: "1px solid #f3ead3", borderLeft: "3px solid #b3892b",
        padding: "11px 14px", marginBottom: 12, borderRadius: 6, fontSize: 12.5,
      }}>
        <span style={{ fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8a6a17", background: "#f3ead3", padding: "2px 6px", borderRadius: 3, flexShrink: 0 }}>Live</span>
        <div><strong>Claude org usage — live from Console export.</strong>{" "}
          <span style={{ color: "var(--muted)" }}>Requests, tokens, and spend are from the Anthropic Console spend report. Claude Code requests are identified by product type.</span>
        </div>
      </div>

      <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 500, fontSize: 20, letterSpacing: "-0.005em", margin: "0 0 16px" }}>Claude Code vs API / Direct Breakdown</h2>

      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 14, marginBottom: 14 }}>
        {[
          { label: "Total Claude spend", value: totalSpend >= 1000 ? `$${(totalSpend / 1000).toFixed(1)}k` : fmtUsd(totalSpend) },
          { label: "Total requests", value: fmtN(totalReqs) },
          { label: "Claude Code reqs", value: fmtN(totalCode), sub: `${totalReqs > 0 ? Math.round(totalCode / totalReqs * 100) : 0}% of total` },
          { label: "Lines of code accepted", value: fmtN(totalLoc) },
        ].map((c) => (
          <div key={c.label} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: "16px 18px" }}>
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 8 }}>{c.label}</div>
            <div style={{ fontFamily: "Georgia, serif", fontSize: 28, fontWeight: 500, lineHeight: 1 }}>{c.value}</div>
            {c.sub && <div style={{ marginTop: 6, fontSize: 12, color: "var(--muted)" }}>{c.sub}</div>}
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 14, marginBottom: 20 }}>
        {[
          { label: "Prompt tokens", value: fmtN(totalPTok) },
          { label: "Cache tokens", value: fmtN(totalKTok) },
          { label: "Completion tokens", value: fmtN(totalCTok) },
        ].map((c) => (
          <div key={c.label} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: "16px 18px" }}>
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 8 }}>{c.label}</div>
            <div style={{ fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 500, lineHeight: 1 }}>{c.value}</div>
          </div>
        ))}
      </div>

      {/* Per-user table */}
      <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr>
              {["Name", "Dept", "Total Reqs", "Code Reqs", "Code %", "API / Other", "Spend", "Prompt Tok", "Cache Tok", "Completion Tok", "Lines Accepted"].map((h, i) => (
                <th key={h} style={{
                  fontFamily: "monospace", fontSize: 10, letterSpacing: "0.07em", textTransform: "uppercase",
                  color: "var(--muted)", fontWeight: 500, background: "var(--surface-2)",
                  borderBottom: "1px solid var(--line)", padding: "9px 11px",
                  textAlign: i < 2 ? "left" : "right", whiteSpace: "nowrap",
                }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const codePct = r.total_reqs > 0 ? Math.round(r.code_reqs / r.total_reqs * 100) : 0;
              const other = r.total_reqs - r.code_reqs;
              return (
                <tr key={r.name} style={{ background: i % 2 === 0 ? "transparent" : "var(--surface-2)" }}>
                  <td style={{ padding: "9px 11px", fontWeight: 500 }}>{r.name}</td>
                  <td style={{ padding: "9px 11px", color: "var(--muted)" }}>{r.department}</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{fmtN(r.total_reqs)}</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace", color: "#1f5230" }}>{fmtN(r.code_reqs)}</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{codePct}%</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{fmtN(other)}</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{fmtUsd(r.spend)}</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace", color: "var(--muted)" }}>{fmtN(r.prompt_tokens)}</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace", color: "var(--muted)" }}>{fmtN(r.cache_tokens)}</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace", color: "var(--muted)" }}>{fmtN(r.completion_tokens)}</td>
                  <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{fmtN(r.loc)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
