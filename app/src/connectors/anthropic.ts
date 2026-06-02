/**
 * Anthropic connector — syncs org-level usage into usage_daily.
 *
 * TODO: Set these env vars in Vercel / .env.local before enabling:
 *   ANTHROPIC_API_KEY   — your Anthropic API key (sk-ant-...)
 *   ANTHROPIC_ORG_ID    — your Anthropic org ID (org-...)
 *
 * API endpoints used:
 *   GET https://api.anthropic.com/v1/organizations/usage_report
 *   GET https://api.anthropic.com/v1/organizations/cost_report
 *
 * Both require the Anthropic-Beta: usage-reports-2025-01-31 header and a
 * key with admin scope. See https://docs.anthropic.com/en/api/usage-report
 */

import { sql } from "../lib/db";

interface AnthropicUsageRow {
  workspace_id: string;
  user_id: string;
  user_email: string;
  request_count: number;
  code_request_count: number;
  input_tokens: number;
  cache_read_input_tokens: number;
  output_tokens: number;
  date: string; // YYYY-MM-DD
}

interface AnthropicCostRow {
  user_email: string;
  net_spend_usd: number;
  gross_spend_usd: number;
  date: string;
}

async function fetchUsageReport(startDate: string, endDate: string): Promise<AnthropicUsageRow[]> {
  // TODO: replace with real API call once keys are configured
  const res = await fetch(
    `https://api.anthropic.com/v1/organizations/usage_report?start_date=${startDate}&end_date=${endDate}`,
    {
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY ?? "",
        "anthropic-version": "2023-06-01",
        "anthropic-beta": "usage-reports-2025-01-31",
        "anthropic-organization-id": process.env.ANTHROPIC_ORG_ID ?? "",
      },
    }
  );
  if (!res.ok) throw new Error(`Anthropic usage_report failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.rows ?? [];
}

async function fetchCostReport(startDate: string, endDate: string): Promise<AnthropicCostRow[]> {
  const res = await fetch(
    `https://api.anthropic.com/v1/organizations/cost_report?start_date=${startDate}&end_date=${endDate}`,
    {
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY ?? "",
        "anthropic-version": "2023-06-01",
        "anthropic-beta": "usage-reports-2025-01-31",
        "anthropic-organization-id": process.env.ANTHROPIC_ORG_ID ?? "",
      },
    }
  );
  if (!res.ok) throw new Error(`Anthropic cost_report failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.rows ?? [];
}

export async function sync(startDate?: string, endDate?: string): Promise<{ upserted: number; errors: string[] }> {
  const start = startDate ?? new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
  const end   = endDate   ?? new Date().toISOString().slice(0, 10);

  const [usageRows, costRows] = await Promise.all([
    fetchUsageReport(start, end),
    fetchCostReport(start, end),
  ]);

  // Build a cost lookup keyed by email+date
  const costMap = new Map<string, { net: number; gross: number }>();
  for (const row of costRows) {
    costMap.set(`${row.user_email}|${row.date}`, {
      net: row.net_spend_usd,
      gross: row.gross_spend_usd,
    });
  }

  let upserted = 0;
  const errors: string[] = [];

  for (const row of usageRows) {
    try {
      // Find matching employee by email
      const empResult = await sql`
        SELECT id FROM employees WHERE email = ${row.user_email} LIMIT 1
      `;
      if (empResult.rows.length === 0) {
        errors.push(`No employee found for email: ${row.user_email}`);
        continue;
      }
      const employeeId = empResult.rows[0].id as string;
      const cost = costMap.get(`${row.user_email}|${row.date}`) ?? { net: 0, gross: 0 };

      await sql`
        INSERT INTO usage_daily
          (employee_id, vendor, date, requests, code_requests,
           prompt_tokens, cache_tokens, completion_tokens,
           net_spend_usd, gross_spend_usd, lines_of_code_accepted)
        VALUES
          (${employeeId}, 'anthropic', ${row.date},
           ${row.request_count}, ${row.code_request_count},
           ${row.input_tokens}, ${row.cache_read_input_tokens}, ${row.output_tokens},
           ${cost.net}, ${cost.gross},
           ${row.code_request_count * 22})
        ON CONFLICT (employee_id, vendor, date) DO UPDATE SET
          requests               = EXCLUDED.requests,
          code_requests          = EXCLUDED.code_requests,
          prompt_tokens          = EXCLUDED.prompt_tokens,
          cache_tokens           = EXCLUDED.cache_tokens,
          completion_tokens      = EXCLUDED.completion_tokens,
          net_spend_usd          = EXCLUDED.net_spend_usd,
          gross_spend_usd        = EXCLUDED.gross_spend_usd,
          lines_of_code_accepted = EXCLUDED.lines_of_code_accepted
      `;
      upserted++;
    } catch (err) {
      errors.push(`Row ${row.user_email}/${row.date}: ${String(err)}`);
    }
  }

  return { upserted, errors };
}
