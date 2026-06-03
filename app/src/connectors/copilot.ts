/**
 * GitHub Copilot connector — syncs per-seat metrics into copilot_seats.
 *
 * TODO: Set these env vars:
 *   GITHUB_ORG    — your GitHub organization slug (e.g. "wildlife-protection-solutions")
 *   GITHUB_TOKEN  — a GitHub PAT or GitHub App token with:
 *                   manage_billing:copilot (for seat data) + read:org
 *
 * API endpoints used:
 *   GET https://api.github.com/orgs/{org}/copilot/billing/seats
 *     — paginated list of Copilot seats with last_activity_at, editor, etc.
 *   GET https://api.github.com/orgs/{org}/copilot/metrics
 *     — 28-day aggregate: suggestions, acceptances, lines, chat_turns
 *     — Requires GitHub Copilot Enterprise; falls back to zero if 404.
 *
 * Docs: https://docs.github.com/en/rest/copilot
 */

import { sql } from "../lib/db";

interface GithubSeat {
  assignee: { email?: string; login: string };
  plan_type?: string;
  last_activity_at?: string;
  last_activity_editor?: string;
}

interface GithubMetricsRow {
  login: string;
  suggestions_count?: number;
  acceptances_count?: number;
  lines_accepted?: number;
  chat_turns?: number;
  active_this_month?: boolean;
}

async function ghFetch(path: string) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN ?? ""}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub API ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

async function fetchAllSeats(org: string): Promise<GithubSeat[]> {
  const seats: GithubSeat[] = [];
  let page = 1;
  while (true) {
    const data = await ghFetch(`/orgs/${org}/copilot/billing/seats?per_page=100&page=${page}`);
    if (!data || !data.seats?.length) break;
    seats.push(...data.seats);
    if (data.seats.length < 100) break;
    page++;
  }
  return seats;
}

async function fetchMetrics(org: string): Promise<GithubMetricsRow[]> {
  const data = await ghFetch(`/orgs/${org}/copilot/metrics`);
  if (!data) return []; // 404 = Copilot Business (no per-user metrics)
  return data.breakdown ?? [];
}

export async function sync(): Promise<{ upserted: number; errors: string[] }> {
  const org = process.env.GITHUB_ORG ?? "";
  if (!org) throw new Error("GITHUB_ORG env var is not set");

  const [seats, metricsRows] = await Promise.all([
    fetchAllSeats(org),
    fetchMetrics(org),
  ]);

  // Build metrics lookup by login
  const metricsMap = new Map<string, GithubMetricsRow>();
  for (const m of metricsRows) metricsMap.set(m.login, m);

  let upserted = 0;
  const errors: string[] = [];

  for (const seat of seats) {
    try {
      const email = seat.assignee.email ?? `${seat.assignee.login}@wildlifeprotectionsolutions.org`;
      const empResult = await sql`
        SELECT id FROM employees WHERE email = ${email} LIMIT 1
      `;
      if (empResult.rows.length === 0) {
        errors.push(`No employee for GitHub login: ${seat.assignee.login}`);
        continue;
      }
      const employeeId = empResult.rows[0].id as string;
      const m: Partial<GithubMetricsRow> = metricsMap.get(seat.assignee.login) ?? {};

      await sql`
        INSERT INTO copilot_seats
          (employee_id, plan, last_activity_at, last_activity_editor,
           suggestions_made, suggestions_accepted, lines_accepted, chat_turns)
        VALUES
          (${employeeId}, ${seat.plan_type ?? "Business"},
           ${seat.last_activity_at ?? null}, ${seat.last_activity_editor ?? null},
           ${m.suggestions_count ?? 0}, ${m.acceptances_count ?? 0},
           ${m.lines_accepted ?? 0}, ${m.chat_turns ?? 0})
        ON CONFLICT (employee_id) DO UPDATE SET
          plan                 = EXCLUDED.plan,
          last_activity_at     = EXCLUDED.last_activity_at,
          last_activity_editor = EXCLUDED.last_activity_editor,
          suggestions_made     = EXCLUDED.suggestions_made,
          suggestions_accepted = EXCLUDED.suggestions_accepted,
          lines_accepted       = EXCLUDED.lines_accepted,
          chat_turns           = EXCLUDED.chat_turns
      `;
      upserted++;
    } catch (err) {
      errors.push(`Seat ${seat.assignee.login}: ${String(err)}`);
    }
  }

  return { upserted, errors };
}
