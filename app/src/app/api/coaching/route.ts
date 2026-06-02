/**
 * GET /api/coaching
 * Returns all coaching events joined with employee info.
 *
 * Query params:
 *   kind   — "issue" | "suggestion" | "positive"  (optional filter)
 *   status — "Resolved" | "In progress"  (optional filter)
 */

import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const kind   = sp.get("kind");
  const status = sp.get("status");

  const result = await sql`
    SELECT
      ce.id,
      e.name  AS employee_name,
      e.email AS employee_email,
      e.department,
      ce.kind,
      ce.signal,
      ce.action,
      ce.before_pct,
      ce.after_pct,
      ce.status,
      ce.created_at::text
    FROM coaching_events ce
    JOIN employees e ON e.id = ce.employee_id
    WHERE (${kind}::text IS NULL   OR ce.kind = ${kind})
      AND (${status}::text IS NULL OR ce.status = ${status})
    ORDER BY ce.created_at DESC
  `;

  return NextResponse.json({ events: result.rows });
}
