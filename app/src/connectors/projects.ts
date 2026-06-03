/**
 * Projects connector — syncs GitHub repos + PRs into projects + project_pairings.
 *
 * TODO: Set these env vars:
 *   GITHUB_ORG    — your GitHub organization slug
 *   GITHUB_TOKEN  — a PAT with read:org + repo scope
 *
 * API endpoints used:
 *   GET https://api.github.com/orgs/{org}/repos?per_page=100
 *   GET https://api.github.com/repos/{owner}/{repo}/pulls?state=all&per_page=100
 *
 * Strategy:
 *   1. List all repos in the org.
 *   2. For each repo, fetch merged PRs from the last 90 days.
 *   3. Match PR authors to employees by email (GitHub primary email → employees.email).
 *   4. Upsert each repo as a project (name = repo name, tool inferred from PR body keywords).
 *   5. Upsert each unique author × repo as a project_pairing (messages = PR count).
 *
 * Docs:
 *   https://docs.github.com/en/rest/repos/repos
 *   https://docs.github.com/en/rest/pulls/pulls
 */

import { sql } from "../lib/db";

interface GithubRepo {
  name: string;
  description: string | null;
  pushed_at: string;
  created_at: string;
  default_branch: string;
}

interface GithubPR {
  number: number;
  title: string;
  body: string | null;
  state: string;
  merged_at: string | null;
  created_at: string;
  user: { login: string; email?: string };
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

/** Infer AI tool from PR body / title keywords */
function inferTool(pr: GithubPR): string | null {
  const text = `${pr.title} ${pr.body ?? ""}`.toLowerCase();
  if (text.includes("claude code") || text.includes("claude-code")) return "Claude Code";
  if (text.includes("claude")) return "Claude (chat)";
  if (text.includes("chatgpt") || text.includes("gpt-4") || text.includes("gpt-4o")) return "ChatGPT";
  if (text.includes("copilot")) return "GitHub Copilot";
  return null;
}

export async function sync(): Promise<{ upserted: number; errors: string[] }> {
  const org = process.env.GITHUB_ORG ?? "";
  if (!org) throw new Error("GITHUB_ORG env var is not set");

  // Fetch all repos
  const repos: GithubRepo[] = [];
  let page = 1;
  while (true) {
    const data: GithubRepo[] | null = await ghFetch(`/orgs/${org}/repos?per_page=100&page=${page}&sort=pushed`);
    if (!data || data.length === 0) break;
    repos.push(...data);
    if (data.length < 100) break;
    page++;
  }

  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  let upserted = 0;
  const errors: string[] = [];

  for (const repo of repos) {
    try {
      // Upsert project record
      await sql`
        INSERT INTO projects (name, description, repo_name, tool, status, started_at, last_touch_at)
        VALUES (${repo.name}, ${repo.description}, ${repo.name},
                null, 'ongoing',
                ${repo.created_at.slice(0, 10)}, ${repo.pushed_at.slice(0, 10)})
        ON CONFLICT (name) DO UPDATE SET
          description   = EXCLUDED.description,
          last_touch_at = EXCLUDED.last_touch_at,
          status        = CASE WHEN EXCLUDED.last_touch_at > (now() - interval '30 days')::date
                               THEN 'ongoing' ELSE 'closed' END
      `;

      // Fetch PRs
      const prs: GithubPR[] = [];
      let prPage = 1;
      while (true) {
        const data: GithubPR[] | null = await ghFetch(
          `/repos/${org}/${repo.name}/pulls?state=all&per_page=100&page=${prPage}&sort=created&direction=desc`
        );
        if (!data || data.length === 0) break;
        const recent = data.filter((pr) => (pr.merged_at ?? pr.created_at) >= since);
        prs.push(...recent);
        if (recent.length < data.length || data.length < 100) break;
        prPage++;
      }

      // Aggregate by author
      const byAuthor = new Map<string, { count: number; tool: string | null }>();
      for (const pr of prs) {
        const login = pr.user.login;
        const existing = byAuthor.get(login) ?? { count: 0, tool: null };
        existing.count++;
        if (!existing.tool) existing.tool = inferTool(pr);
        byAuthor.set(login, existing);
      }

      for (const [login, stats] of byAuthor) {
        try {
          // Look up employee by GitHub login → email pattern
          const email = `${login.replace(/-/g, ".")}@wildlifeprotectionsolutions.org`;
          const empResult = await sql`
            SELECT id FROM employees WHERE email = ${email}
               OR email ILIKE ${"%" + login.split("-").pop() + "%"}
            LIMIT 1
          `;
          if (empResult.rows.length === 0) continue;
          const employeeId = empResult.rows[0].id as string;

          const projResult = await sql`SELECT id FROM projects WHERE name = ${repo.name} LIMIT 1`;
          if (projResult.rows.length === 0) continue;
          const projectId = projResult.rows[0].id as string;

          await sql`
            INSERT INTO project_pairings (project_id, employee_id, messages, role)
            VALUES (${projectId}, ${employeeId}, ${stats.count}, 'contributor')
            ON CONFLICT (project_id, employee_id) DO UPDATE SET
              messages = EXCLUDED.messages
          `;

          // Update project tool if we found one
          if (stats.tool) {
            await sql`UPDATE projects SET tool = ${stats.tool} WHERE id = ${projectId} AND tool IS NULL`;
          }

          upserted++;
        } catch (err) {
          errors.push(`Pairing ${login}/${repo.name}: ${String(err)}`);
        }
      }
    } catch (err) {
      errors.push(`Repo ${repo.name}: ${String(err)}`);
    }
  }

  return { upserted, errors };
}
