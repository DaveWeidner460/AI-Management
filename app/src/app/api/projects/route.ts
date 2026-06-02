/**
 * GET /api/projects
 * Returns all projects with contributor pairings and spend allocation.
 *
 * Query params:
 *   start  — YYYY-MM-DD  filter by last_touch_at >= start
 *   end    — YYYY-MM-DD  filter by last_touch_at <= end
 */

import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const start = sp.get("start");
  const end   = sp.get("end");

  const projectsResult = await sql`
    SELECT
      p.id, p.name, p.description, p.tool, p.status,
      p.started_at::text, p.last_touch_at::text,
      COALESCE(json_agg(
        json_build_object(
          'employee_id', e.id,
          'name', e.name,
          'department', e.department,
          'messages', pp.messages,
          'role', pp.role
        ) ORDER BY pp.messages DESC
      ) FILTER (WHERE e.id IS NOT NULL), '[]') AS contributors,
      COALESCE(SUM(pp.messages), 0)::int AS total_messages
    FROM projects p
    LEFT JOIN project_pairings pp ON pp.project_id = p.id
    LEFT JOIN employees e ON e.id = pp.employee_id
    WHERE (${start}::date IS NULL OR p.last_touch_at >= ${start}::date)
      AND (${end}::date IS NULL OR p.last_touch_at <= ${end}::date)
    GROUP BY p.id, p.name, p.description, p.tool, p.status, p.started_at, p.last_touch_at
    ORDER BY p.last_touch_at DESC NULLS LAST
  `;

  return NextResponse.json({ projects: projectsResult.rows });
}
