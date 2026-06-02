# WPS AI Productivity Dashboard

A Next.js 15 + TypeScript dashboard for Wildlife Protection Solutions that tracks AI tool usage (Claude, ChatGPT, GitHub Copilot) across the team.

## Stack

- **Next.js 15** (App Router) + TypeScript
- **Tailwind CSS** (WPS conservation-tech color palette)
- **@vercel/postgres** — compatible with Supabase connection strings
- **next-auth v5** — Google SSO restricted to `@wildlifeprotectionsolutions.org`
- **@anthropic-ai/sdk** — used by the Ask tab (streaming claude-opus-4-8)

---

## Setup

### 1. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) → New project.
2. Choose a region close to your Vercel deployment (e.g. `us-east-1`).
3. Save the **database password** — you'll need it for the connection string.

### 2. Run the schema

In Supabase → **SQL Editor**, paste and run the contents of `supabase/schema.sql`.

This creates: `employees`, `usage_daily`, `copilot_seats`, `chatgpt_usage`, `projects`, `project_pairings`, `coaching_events`.

### 3. Seed the database

In the same SQL Editor, paste and run `supabase/seed.sql`.

This inserts all 22 WPS employees and realistic usage data matching the HTML prototype.

### 4. Set environment variables

In Vercel → your project → **Settings → Environment Variables**, add:

| Variable | Where to find it |
|---|---|
| `POSTGRES_URL` | Supabase → Project Settings → Database → **Connection string (pooler, port 6543)** |
| `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com) → API Keys |
| `ANTHROPIC_ORG_ID` | Anthropic Console → Settings → Organization |
| `CHATGPT_ORG_ID` | OpenAI admin panel |
| `GITHUB_ORG` | Your GitHub organization slug (e.g. `wildlife-protection-solutions`) |
| `GITHUB_TOKEN` | GitHub → Settings → Developer Settings → Personal Access Tokens → Fine-grained; needs `read:org` + `manage_billing:copilot` |
| `NEXTAUTH_SECRET` | Run `openssl rand -base64 32` in your terminal |
| `NEXTAUTH_URL` | Your Vercel deployment URL (e.g. `https://wps-ai.vercel.app`) |
| `GOOGLE_CLIENT_ID` | [console.cloud.google.com](https://console.cloud.google.com) → APIs & Services → Credentials → OAuth 2.0 Client |
| `GOOGLE_CLIENT_SECRET` | Same as above |

Copy `.env.example` to `.env.local` for local development.

### 5. Configure Google OAuth

1. Go to [console.cloud.google.com](https://console.cloud.google.com).
2. Create a project (or use an existing one).
3. Enable the **Google+ API** (or Google Identity).
4. APIs & Services → Credentials → **Create Credentials → OAuth 2.0 Client ID**.
5. Application type: **Web application**.
6. Add Authorized redirect URIs:
   - `http://localhost:3000/api/auth/callback/google` (dev)
   - `https://your-app.vercel.app/api/auth/callback/google` (prod)
7. Copy the Client ID and Secret into your env vars.

### 6. Deploy to Vercel

```bash
# From /app
npx vercel --prod
```

Or connect the GitHub repo in the Vercel dashboard and it will auto-deploy.

---

## Local development

```bash
cd app
cp .env.example .env.local
# fill in .env.local values
npm install
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

---

## Syncing data

Once deployed, trigger syncs from the **Parameters** tab or via API:

```bash
# Sync Claude usage (Anthropic API)
curl -X POST https://your-app.vercel.app/api/sync/anthropic \
  -H "Cookie: next-auth.session-token=..." \
  -H "Content-Type: application/json" \
  -d '{"start":"2026-04-01","end":"2026-04-30"}'

# Sync GitHub Copilot seats
curl -X POST https://your-app.vercel.app/api/sync/copilot \
  -H "Cookie: next-auth.session-token=..."

# Sync ChatGPT (upload CSV export from chatgpt.com/admin/usage)
curl -X POST https://your-app.vercel.app/api/sync/chatgpt \
  -H "Cookie: next-auth.session-token=..." \
  -F "file=@chatgpt-export.csv"
```

---

## File structure

```
app/
├── supabase/
│   ├── schema.sql          — database tables + indexes
│   └── seed.sql            — 22 WPS employees + April 2026 usage data
├── src/
│   ├── auth.ts             — next-auth v5 config (Google SSO)
│   ├── middleware.ts       — auth guard for all routes
│   ├── lib/
│   │   ├── db.ts           — @vercel/postgres wrapper
│   │   └── types.ts        — shared TypeScript types + scoring constants
│   ├── connectors/
│   │   ├── anthropic.ts    — Anthropic Admin API → usage_daily
│   │   ├── chatgpt.ts      — ChatGPT CSV export → chatgpt_usage
│   │   ├── copilot.ts      — GitHub Copilot API → copilot_seats
│   │   └── projects.ts     — GitHub REST API → projects + project_pairings
│   └── app/
│       ├── api/
│       │   ├── sync/[vendor]/route.ts  — trigger connector syncs
│       │   ├── employees/route.ts      — computed employee data
│       │   ├── projects/route.ts       — project pairings
│       │   ├── coaching/route.ts       — coaching events
│       │   └── ask/route.ts            — streaming Claude Q&A
│       └── (dashboard)/
│           ├── layout.tsx              — tab nav + masthead
│           ├── employees/page.tsx      — main productivity table
│           ├── claude-breakdown/page.tsx
│           ├── projects/page.tsx       — cards + table toggle
│           ├── coaching/page.tsx       — coaching events
│           ├── ask/page.tsx            — streaming chat interface
│           └── parameters/page.tsx    — HRIS roster + connector status
├── .env.example
├── vercel.json
└── README.md
```

---

## Notes

- All dashboard pages are **server components** — they query Postgres directly, no client-side fetching except the Ask tab (which streams).
- The leverage score formula: `30% adoption + 30% throughput + 20% quality + 20% efficiency`, all normalized against the peer cohort.
- Date range is passed as `?range=mtd|ytd|last_month` searchParams.
- The seed data baseline is April 1–24, 2026 (24 days). The HTML prototype uses the same numbers.
