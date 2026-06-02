import { sql } from "@/lib/db";
import { MINS, DEFAULT_OPTS } from "@/lib/types";

interface SearchParams {
  range?: string;
  start?: string;
  end?: string;
  skepticism?: string;
  hourly_rate?: string;
}

function getDateRange(range: string, start?: string, end?: string) {
  const today = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (range === "custom" && start && end) return { start, end };
  if (range === "ytd") return { start: `${today.getFullYear()}-01-01`, end: fmt(today) };
  if (range === "last_month") {
    const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const last  = new Date(today.getFullYear(), today.getMonth(), 0);
    return { start: fmt(first), end: fmt(last) };
  }
  return { start: `${today.getFullYear()}-${pad(today.getMonth() + 1)}-01`, end: fmt(today) };
}

function fmtUsd(n: number) {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtN(n: number) { return Math.round(n).toLocaleString("en-US"); }

const RANGE_LABELS: Record<string, string> = {
  mtd: "Month to date",
  ytd: "Year to date",
  last_month: "Last month",
};

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const range = sp.range ?? "mtd";
  const { start, end } = getDateRange(range, sp.start, sp.end);
  const skepticism = (sp.skepticism ?? DEFAULT_OPTS.skepticism) as keyof typeof MINS.claudeCode;
  const hourlyRate = parseFloat(sp.hourly_rate ?? String(DEFAULT_OPTS.hourlyRate));

  const mCode  = MINS.claudeCode[skepticism]  ?? MINS.claudeCode.realistic;
  const mOther = MINS.claudeOther[skepticism] ?? MINS.claudeOther.realistic;
  const mChat  = MINS.chatCredit[skepticism]  ?? MINS.chatCredit.realistic;
  const mPR    = MINS.githubPR[skepticism]    ?? MINS.githubPR.realistic;

  const result = await sql`
    SELECT
      e.name, e.department, e.role,
      COALESCE(SUM(ud.requests), 0)::int          AS requests,
      COALESCE(SUM(ud.code_requests), 0)::int      AS code_requests,
      COALESCE(SUM(ud.net_spend_usd), 0)::float8   AS spend,
      COALESCE(SUM(ud.lines_of_code_accepted), 0)::int AS loc,
      COALESCE(cu.messages, 0)::int                AS chat_messages,
      COALESCE(cs.prs_assisted, 0)::int            AS prs
    FROM employees e
    LEFT JOIN usage_daily ud
      ON ud.employee_id = e.id AND ud.vendor = 'anthropic'
      AND ud.date BETWEEN ${start} AND ${end}
    LEFT JOIN chatgpt_usage cu ON cu.employee_id = e.id
    LEFT JOIN copilot_seats cs ON cs.employee_id = e.id
    GROUP BY e.id, e.name, e.department, e.role, cu.messages, cs.prs_assisted
    ORDER BY spend DESC
  `;

  type Row = {
    name: string; department: string; role: string;
    requests: number; code_requests: number; spend: number; loc: number;
    chat_messages: number; prs: number;
  };

  const rows = result.rows as Row[];

  // Compute derived fields
  type Computed = Row & {
    hrs_saved: number; value_usd: number; roi: number | null;
    leverage: number; adoption: number; throughput: number; quality: number; efficiency: number;
  };

  const computed: Computed[] = rows.map((r) => {
    const other = Math.max(0, r.requests - r.code_requests);
    const mins = r.code_requests * mCode + other * mOther + r.chat_messages * mChat + r.prs * mPR;
    const hrs = mins / 60;
    const val = hrs * hourlyRate;
    return {
      ...r,
      hrs_saved: hrs,
      value_usd: val,
      roi: r.spend > 0 ? val / r.spend : null,
      leverage: 0, adoption: 0, throughput: 0, quality: 0, efficiency: 0,
    };
  });

  const maxReqs = Math.max(1, ...computed.map((e) => e.requests + e.chat_messages));
  const maxThru = Math.max(1, ...computed.map((e) => e.code_requests + e.prs * 30 + e.chat_messages));
  const maxEff  = Math.max(0.001, ...computed.map((e) => e.spend > 0 ? e.hrs_saved / e.spend : 0));

  for (const e of computed) {
    const ad = Math.round(Math.min(1, Math.log10(1 + e.requests + e.chat_messages) / Math.log10(1 + maxReqs)) * 100);
    const th = Math.round(Math.min(1, (e.code_requests + e.prs * 30 + e.chat_messages) / maxThru) * 100);
    const qu = e.requests > 0 ? Math.round((e.code_requests / e.requests) * 100) : (e.chat_messages > 0 ? 55 : 0);
    const ef = e.spend > 0 ? Math.round(Math.min(1, (e.hrs_saved / e.spend) / maxEff) * 100) : 0;
    e.adoption = ad; e.throughput = th; e.quality = qu; e.efficiency = ef;
    e.leverage = Math.round(ad * 0.30 + th * 0.30 + qu * 0.20 + ef * 0.20);
  }

  const sorted = [...computed].sort((a, b) => b.leverage - a.leverage);
  const totalSpend = computed.reduce((a, r) => a + r.spend, 0);
  const totalHrs   = computed.reduce((a, r) => a + r.hrs_saved, 0);
  const totalVal   = computed.reduce((a, r) => a + r.value_usd, 0);
  const avgLev     = computed.length ? computed.reduce((a, r) => a + r.leverage, 0) / computed.length : 0;
  const active     = computed.filter((r) => r.requests > 0 || r.chat_messages > 0).length;

  const RANGES = ["mtd", "ytd", "last_month"] as const;

  function leverageBar(score: number) {
    const color = score >= 65 ? "#1f5230" : score >= 35 ? "#b3892b" : "#a03e2a";
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end" }}>
        <div style={{ width: 50, height: 6, background: "#ece7d6", borderRadius: 999, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${score}%`, background: color, borderRadius: 999 }} />
        </div>
        <strong style={{ fontFamily: "Georgia, serif", fontSize: 14, minWidth: 24, textAlign: "right" }}>{score}</strong>
      </div>
    );
  }

  return (
    <div>
      {/* Provenance notice */}
      <div style={{
        display: "flex", gap: 12, alignItems: "flex-start",
        background: "#fdf9ee", border: "1px solid #f3ead3", borderLeft: "3px solid #b3892b",
        padding: "11px 14px", marginBottom: 12, borderRadius: 6, fontSize: 12.5, lineHeight: 1.5,
      }}>
        <span style={{
          fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.08em", textTransform: "uppercase",
          color: "#8a6a17", background: "#f3ead3", padding: "2px 6px", borderRadius: 3, flexShrink: 0,
        }}>Modeled</span>
        <div>
          <strong>Per-person value and leverage are modeled.</strong>{" "}
          <span style={{ color: "var(--muted)" }}>
            Claude spend and request counts are live from the Console export. Hours saved, value, and
            leverage sub-scores are derived through the multipliers on the Parameters tab.
          </span>
        </div>
      </div>

      {/* Range bar */}
      <div style={{
        display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8,
        padding: "10px 14px", marginBottom: 14,
        background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 6,
      }}>
        <span style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted)", marginRight: 4 }}>Range</span>
        {RANGES.map((r) => (
          <a
            key={r}
            href={`?range=${r}&skepticism=${skepticism}&hourly_rate=${hourlyRate}`}
            style={{
              padding: "5px 11px", border: "1px solid var(--line)",
              background: range === r ? "var(--ink)" : "var(--surface)",
              color: range === r ? "#f5f3ec" : "var(--muted)",
              fontSize: 12, borderRadius: 3, textDecoration: "none",
            }}
          >
            {RANGE_LABELS[r]}
          </a>
        ))}
        <span style={{ marginLeft: "auto", fontFamily: "monospace", fontSize: 11, color: "var(--muted)" }}>
          <strong style={{ color: "var(--ink)" }}>{start}</strong> → <strong style={{ color: "var(--ink)" }}>{end}</strong>
        </span>
      </div>

      {/* Summary KPI cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 14, marginBottom: 14 }}>
        {[
          { label: "Active AI users", value: `${active} / ${computed.length}`, sub: "With ≥1 attributable AI activity" },
          { label: "Avg leverage", value: Math.round(avgLev).toString(), sub: "0–100 scale, all employees" },
          { label: "Hours saved", value: `${fmtN(totalHrs)} hrs`, sub: `≈ ${(totalHrs / 160).toFixed(1)} FTE-months` },
          { label: "Value created", value: totalVal >= 1000 ? `$${(totalVal / 1000).toFixed(1)}k` : fmtUsd(totalVal), sub: `vs. ${totalSpend >= 1000 ? "$" + (totalSpend / 1000).toFixed(1) + "k" : fmtUsd(totalSpend)} Claude spend` },
        ].map((c) => (
          <div key={c.label} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: "16px 18px" }}>
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 8 }}>{c.label}</div>
            <div style={{ fontFamily: "Georgia, serif", fontSize: 30, fontWeight: 500, lineHeight: 1, letterSpacing: "-0.01em" }}>{c.value}</div>
            <div style={{ marginTop: 6, fontSize: 12, color: "var(--muted)", lineHeight: 1.5 }}>{c.sub}</div>
          </div>
        ))}
      </div>

      {/* Main table */}
      <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr>
              {[
                ["Name", "left"], ["Dept", "left"], ["Role", "left"],
                ["Leverage", "right"], ["Claude Spend", "right"], ["Requests", "right"],
                ["Code Reqs", "right"], ["ChatGPT Msgs", "right"], ["Hrs Saved", "right"],
                ["Value $", "right"], ["Return", "right"],
                ["Adoption", "right"], ["Throughput", "right"], ["Quality", "right"], ["Efficiency", "right"],
              ].map(([label, align]) => (
                <th key={label} style={{
                  fontFamily: "monospace", fontSize: 10, letterSpacing: "0.07em", textTransform: "uppercase",
                  color: "var(--muted)", fontWeight: 500, background: "var(--surface-2)",
                  borderBottom: "1px solid var(--line)", padding: "9px 11px",
                  textAlign: align as "left" | "right", whiteSpace: "nowrap",
                }}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((e, i) => (
              <tr key={e.name} style={{ background: i % 2 === 0 ? "transparent" : "var(--surface-2)" }}>
                <td style={{ padding: "9px 11px", fontWeight: 500, whiteSpace: "nowrap" }}>{e.name}</td>
                <td style={{ padding: "9px 11px", color: "var(--muted)" }}>{e.department}</td>
                <td style={{ padding: "9px 11px", color: "var(--muted)" }}>{e.role}</td>
                <td style={{ padding: "9px 11px" }}>{leverageBar(e.leverage)}</td>
                <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace", fontVariantNumeric: "tabular-nums" }}>
                  {e.spend > 0 ? fmtUsd(e.spend) : <span style={{ color: "var(--muted)" }}>—</span>}
                </td>
                <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{e.requests > 0 ? fmtN(e.requests) : <span style={{ color: "var(--muted)" }}>—</span>}</td>
                <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{e.code_requests > 0 ? fmtN(e.code_requests) : <span style={{ color: "var(--muted)" }}>—</span>}</td>
                <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{e.chat_messages > 0 ? fmtN(e.chat_messages) : <span style={{ color: "var(--muted)" }}>—</span>}</td>
                <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{fmtN(e.hrs_saved)}</td>
                <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{e.value_usd > 0 ? `$${fmtN(e.value_usd)}` : <span style={{ color: "var(--muted)" }}>—</span>}</td>
                <td style={{ padding: "9px 11px", textAlign: "right", fontWeight: 600 }}>
                  {e.roi != null ? `${e.roi.toFixed(1)}×` : <span style={{ color: "var(--muted)" }}>—</span>}
                </td>
                <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{e.adoption}</td>
                <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{e.throughput}</td>
                <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{e.quality}</td>
                <td style={{ padding: "9px 11px", textAlign: "right", fontFamily: "monospace" }}>{e.efficiency}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{
        marginTop: 14, fontSize: 12, color: "var(--muted)", lineHeight: 1.55,
        background: "var(--surface-2)", border: "1px dashed var(--line)", borderRadius: 6, padding: "10px 12px",
      }}>
        <strong>Leverage</strong> = 30% adoption depth + 30% throughput + 20% quality (Claude Code share) + 20% efficiency (hrs / $). All sub-scores normalized to peer cohort. Skepticism: <strong>{skepticism}</strong> · Hourly rate: <strong>${hourlyRate}/hr</strong>.
      </div>
    </div>
  );
}
