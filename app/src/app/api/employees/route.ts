/**
 * GET /api/employees
 *
 * Query params:
 *   range  — "mtd" | "ytd" | "last_month" | "custom"  (default: "mtd")
 *   start  — YYYY-MM-DD  (for custom range)
 *   end    — YYYY-MM-DD  (for custom range)
 *   skepticism — "skeptical" | "realistic" | "optimistic"  (default: "realistic")
 *   hourly_rate — number  (default: 75)
 *   chat_credit_cost — number  (default: 0.02)
 *
 * Returns computed employee rows with leverage scores.
 */

import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { MINS, DEFAULT_OPTS } from "@/lib/types";

function getDateRange(range: string, start?: string, end?: string): { start: string; end: string } {
  const today = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  if (range === "custom" && start && end) return { start, end };

  if (range === "ytd") {
    return { start: `${today.getFullYear()}-01-01`, end: fmt(today) };
  }

  if (range === "last_month") {
    const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const last  = new Date(today.getFullYear(), today.getMonth(), 0);
    return { start: fmt(first), end: fmt(last) };
  }

  // default: mtd
  return { start: `${today.getFullYear()}-${pad(today.getMonth() + 1)}-01`, end: fmt(today) };
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const { start, end } = getDateRange(
    sp.get("range") ?? "mtd",
    sp.get("start") ?? undefined,
    sp.get("end") ?? undefined
  );

  const skepticism = (sp.get("skepticism") ?? DEFAULT_OPTS.skepticism) as keyof typeof MINS.claudeCode;
  const hourlyRate = parseFloat(sp.get("hourly_rate") ?? String(DEFAULT_OPTS.hourlyRate));
  const chatCreditCost = parseFloat(sp.get("chat_credit_cost") ?? String(DEFAULT_OPTS.chatCreditCost));

  const mCode  = MINS.claudeCode[skepticism]  ?? MINS.claudeCode.realistic;
  const mOther = MINS.claudeOther[skepticism] ?? MINS.claudeOther.realistic;
  const mChat  = MINS.chatCredit[skepticism]  ?? MINS.chatCredit.realistic;

  // Aggregate usage_daily for the date range
  const usageResult = await sql`
    SELECT
      e.id,
      e.email,
      e.name,
      e.department,
      e.role,
      e.hris_id,
      COALESCE(SUM(ud.requests), 0)::int               AS requests,
      COALESCE(SUM(ud.code_requests), 0)::int           AS code_requests,
      COALESCE(SUM(ud.net_spend_usd), 0)::float8        AS net_spend_usd,
      COALESCE(SUM(ud.lines_of_code_accepted), 0)::int  AS lines_of_code_accepted,
      COALESCE(SUM(ud.prompt_tokens), 0)::bigint        AS prompt_tokens,
      COALESCE(SUM(ud.cache_tokens), 0)::bigint         AS cache_tokens,
      COALESCE(SUM(ud.completion_tokens), 0)::bigint    AS completion_tokens,
      COALESCE(cu.messages, 0)::int                     AS chatgpt_messages,
      COALESCE(cs.prs_assisted, 0)::int                 AS prs_assisted
    FROM employees e
    LEFT JOIN usage_daily ud
      ON ud.employee_id = e.id
      AND ud.vendor = 'anthropic'
      AND ud.date BETWEEN ${start} AND ${end}
    LEFT JOIN chatgpt_usage cu ON cu.employee_id = e.id
    LEFT JOIN copilot_seats cs ON cs.employee_id = e.id
    GROUP BY e.id, e.email, e.name, e.department, e.role, e.hris_id,
             cu.messages, cs.prs_assisted
    ORDER BY net_spend_usd DESC
  `;

  const rows = usageResult.rows as Array<{
    id: string; email: string; name: string; department: string; role: string; hris_id: string | null;
    requests: number; code_requests: number; net_spend_usd: number; lines_of_code_accepted: number;
    prompt_tokens: number; cache_tokens: number; completion_tokens: number;
    chatgpt_messages: number; prs_assisted: number;
  }>;

  // Compute derived fields
  type Computed = typeof rows[0] & {
    claude_other: number; hrs_saved: number; value_usd: number; roi_ratio: number | null;
    chat_spend: number;
    leverage: number; leverage_adoption: number; leverage_throughput: number;
    leverage_quality: number; leverage_efficiency: number;
  };

  const computed: Computed[] = rows.map((r) => {
    const claudeOther = Math.max(0, r.requests - r.code_requests);
    const minutes =
      r.code_requests * mCode +
      claudeOther * mOther +
      r.chatgpt_messages * mChat +
      r.prs_assisted * MINS.githubPR[skepticism];
    const hrsSaved = minutes / 60;
    const valueUsd = hrsSaved * hourlyRate;
    const roiRatio = r.net_spend_usd > 0 ? valueUsd / r.net_spend_usd : null;
    const chatSpend = r.chatgpt_messages * chatCreditCost;
    return { ...r, claude_other: claudeOther, hrs_saved: hrsSaved, value_usd: valueUsd,
      roi_ratio: roiRatio, chat_spend: chatSpend,
      leverage: 0, leverage_adoption: 0, leverage_throughput: 0,
      leverage_quality: 0, leverage_efficiency: 0 };
  });

  // Normalize leverage sub-scores against the cohort
  const maxReqs  = Math.max(1, ...computed.map((e) => e.requests + e.chatgpt_messages));
  const maxThru  = Math.max(1, ...computed.map((e) => e.code_requests + e.prs_assisted * 30 + e.chatgpt_messages));
  const maxEff   = Math.max(0.001, ...computed.map((e) => e.net_spend_usd > 0 ? e.hrs_saved / e.net_spend_usd : 0));

  for (const e of computed) {
    const adoption   = Math.round(Math.min(1, Math.log10(1 + (e.requests + e.chatgpt_messages)) / Math.log10(1 + maxReqs)) * 100);
    const throughput = Math.round(Math.min(1, (e.code_requests + e.prs_assisted * 30 + e.chatgpt_messages) / maxThru) * 100);
    const quality    = e.requests > 0 ? Math.round((e.code_requests / e.requests) * 100) : (e.chatgpt_messages > 0 ? 55 : 0);
    const efficiency = e.net_spend_usd > 0 ? Math.round(Math.min(1, (e.hrs_saved / e.net_spend_usd) / maxEff) * 100) : 0;
    e.leverage_adoption   = adoption;
    e.leverage_throughput = throughput;
    e.leverage_quality    = quality;
    e.leverage_efficiency = efficiency;
    e.leverage = Math.round(adoption * 0.30 + throughput * 0.30 + quality * 0.20 + efficiency * 0.20);
  }

  return NextResponse.json({ employees: computed, meta: { start, end, skepticism, hourlyRate } });
}
