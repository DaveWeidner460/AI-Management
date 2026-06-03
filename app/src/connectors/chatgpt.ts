/**
 * ChatGPT Enterprise connector — parses a CSV export and upserts into chatgpt_usage.
 *
 * TODO: Set this env var:
 *   CHATGPT_ORG_ID  — your OpenAI organization ID
 *
 * Export source:
 *   https://chatgpt.com/admin/usage  →  Export → CSV
 *
 * CSV columns expected (OpenAI Enterprise user export format):
 *   email, name, user_role, org_role, department, groups, status,
 *   active, created_invited, first_active, last_active_period,
 *   last_active, messages, messages_rank, model_messages, gpt_messages
 */

import { sql } from "../lib/db";

interface ChatGPTCsvRow {
  email: string;
  name: string;
  messages: number;
  gpt_messages: number;
  model_messages: string; // e.g. "gpt-4o · 92"
  last_active: string;    // e.g. "4/23/26"
}

/**
 * Parse CSV text exported from ChatGPT Enterprise admin panel.
 * Call this from a server action or the /api/sync/chatgpt route.
 */
export function parseCsv(csvText: string): ChatGPTCsvRow[] {
  const lines = csvText.trim().split("\n");
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/\s+/g, "_").replace(/[()]/g, ""));

  return lines.slice(1).flatMap((line) => {
    // Basic CSV split — does not handle quoted commas; sufficient for this export format
    const cols = line.split(",");
    const get = (key: string) => {
      const idx = headers.indexOf(key);
      return idx >= 0 ? (cols[idx] ?? "").trim() : "";
    };

    const email = get("email");
    if (!email) return [];

    return [{
      email,
      name: get("name"),
      messages: parseInt(get("messages") || "0", 10),
      gpt_messages: parseInt(get("gpt_messages") || "0", 10),
      model_messages: get("model_messages"),
      last_active: get("last_active"),
    }];
  });
}

/** Build a model_breakdown JSON object from the "gpt-4o · 92" string */
function parseModelBreakdown(raw: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of raw.split(/[,;]/)) {
    const m = part.trim().match(/^(.+?)\s*[·\-:]\s*(\d+)$/);
    if (m) out[m[1].trim()] = parseInt(m[2], 10);
  }
  return out;
}

/** Normalise a date string like "4/23/26" → "2026-04-23" */
function normDate(raw: string): string | null {
  const m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return null;
  const year = m[3].length === 2 ? "20" + m[3] : m[3];
  return `${year}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

export async function sync(csvText: string): Promise<{ upserted: number; errors: string[] }> {
  const rows = parseCsv(csvText);
  let upserted = 0;
  const errors: string[] = [];

  for (const row of rows) {
    try {
      const empResult = await sql`
        SELECT id FROM employees WHERE email = ${row.email} LIMIT 1
      `;
      if (empResult.rows.length === 0) {
        errors.push(`No employee for email: ${row.email}`);
        continue;
      }
      const employeeId = empResult.rows[0].id as string;
      const modelBreakdown = parseModelBreakdown(row.model_messages);
      const lastActive = normDate(row.last_active);

      await sql`
        INSERT INTO chatgpt_usage (employee_id, messages, gpt_messages, model_breakdown, last_active)
        VALUES (${employeeId}, ${row.messages}, ${row.gpt_messages},
                ${JSON.stringify(modelBreakdown)}, ${lastActive})
        ON CONFLICT (employee_id) DO UPDATE SET
          messages        = EXCLUDED.messages,
          gpt_messages    = EXCLUDED.gpt_messages,
          model_breakdown = EXCLUDED.model_breakdown,
          last_active     = EXCLUDED.last_active
      `;
      upserted++;
    } catch (err) {
      errors.push(`Row ${row.email}: ${String(err)}`);
    }
  }

  return { upserted, errors };
}
