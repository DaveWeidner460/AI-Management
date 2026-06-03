-- WPS AI Productivity Dashboard — Supabase schema
-- Run this in Supabase → SQL Editor

-- ── employees ────────────────────────────────────────────────────────────────
create table if not exists employees (
  id            uuid primary key default gen_random_uuid(),
  email         text unique not null,
  name          text not null,
  department    text not null,
  role          text not null,
  hris_id       text unique,               -- internal HRIS identifier
  created_at    timestamptz default now()
);

create index if not exists employees_email_idx on employees(email);
create index if not exists employees_dept_idx  on employees(department);

-- ── usage_daily ──────────────────────────────────────────────────────────────
-- One row per employee × vendor × calendar date
create table if not exists usage_daily (
  id                    uuid primary key default gen_random_uuid(),
  employee_id           uuid references employees(id) on delete cascade,
  vendor                text not null,     -- 'anthropic' | 'github_copilot' | 'chatgpt'
  date                  date not null,
  requests              integer default 0,
  code_requests         integer default 0,
  prompt_tokens         bigint  default 0,
  cache_tokens          bigint  default 0,
  completion_tokens     bigint  default 0,
  net_spend_usd         numeric(12,4) default 0,
  gross_spend_usd       numeric(12,4) default 0,
  lines_of_code_accepted integer default 0,
  created_at            timestamptz default now(),

  unique(employee_id, vendor, date)
);

create index if not exists usage_daily_emp_date_idx on usage_daily(employee_id, date);
create index if not exists usage_daily_vendor_idx   on usage_daily(vendor);
create index if not exists usage_daily_date_idx     on usage_daily(date);

-- ── copilot_seats ─────────────────────────────────────────────────────────────
-- Snapshot per employee (overwrite on sync)
create table if not exists copilot_seats (
  id                    uuid primary key default gen_random_uuid(),
  employee_id           uuid unique references employees(id) on delete cascade,
  plan                  text,              -- 'Business' | 'Enterprise' | null
  last_activity_at      timestamptz,
  last_activity_editor  text,             -- 'VS Code' | 'JetBrains' | etc.
  suggestions_made      integer default 0,
  suggestions_accepted  integer default 0,
  lines_accepted        integer default 0,
  chat_turns            integer default 0,
  prs_assisted          integer default 0,
  created_at            timestamptz default now()
);

-- ── chatgpt_usage ─────────────────────────────────────────────────────────────
-- Aggregated per employee for the imported period
create table if not exists chatgpt_usage (
  id              uuid primary key default gen_random_uuid(),
  employee_id     uuid unique references employees(id) on delete cascade,
  messages        integer default 0,
  gpt_messages    integer default 0,      -- messages using GPT (custom GPTs)
  model_breakdown jsonb,                  -- { "gpt-4o": 123, "gpt-4-turbo": 45 }
  last_active     date,
  created_at      timestamptz default now()
);

-- ── projects ──────────────────────────────────────────────────────────────────
create table if not exists projects (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  description   text,
  repo_name     text,                     -- GitHub repo slug
  tool          text,                     -- 'Claude Code' | 'Claude (chat)' | 'ChatGPT'
  status        text default 'ongoing',   -- 'ongoing' | 'closed'
  started_at    date,
  last_touch_at date,
  created_at    timestamptz default now(),

  unique(name)
);

-- ── project_pairings ──────────────────────────────────────────────────────────
-- Many-to-many: which employees contributed to which project
create table if not exists project_pairings (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid references projects(id) on delete cascade,
  employee_id uuid references employees(id) on delete cascade,
  messages    integer default 0,
  role        text default 'contributor', -- 'owner' | 'contributor'
  created_at  timestamptz default now(),

  unique(project_id, employee_id)
);

create index if not exists pairings_project_idx  on project_pairings(project_id);
create index if not exists pairings_employee_idx on project_pairings(employee_id);

-- ── coaching_events ───────────────────────────────────────────────────────────
create table if not exists coaching_events (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid references employees(id) on delete cascade,
  kind        text not null,              -- 'issue' | 'suggestion' | 'positive'
  signal      text,
  action      text,
  before_pct  integer,                    -- leverage score before coaching
  after_pct   integer,                    -- leverage score after coaching
  status      text default 'in progress', -- 'Resolved' | 'In progress'
  created_at  timestamptz default now()
);

create index if not exists coaching_employee_idx on coaching_events(employee_id);
create index if not exists coaching_kind_idx     on coaching_events(kind);
