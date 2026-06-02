-- WPS AI Productivity Dashboard — Seed data
-- Run AFTER schema.sql in Supabase → SQL Editor
-- Baseline: Apr 1–24, 2026 (24 days of data)

-- ── helpers ──────────────────────────────────────────────────────────────────
-- Generate a deterministic but UUID-looking value from a name
-- (Supabase has gen_random_uuid(); we use md5 for determinism)
create extension if not exists pgcrypto;

-- ── employees ────────────────────────────────────────────────────────────────
insert into employees (id, email, name, department, role, hris_id) values
  (gen_random_uuid(), 'larry.watkins@wildlifeprotectionsolutions.org',   'Larry Watkins',    'Dev',            'Developer',      'EMP-001'),
  (gen_random_uuid(), 'todd.lehman@wildlifeprotectionsolutions.org',     'Todd Lehman',      'Content',        'Content Lead',   'EMP-002'),
  (gen_random_uuid(), 'alex.saunders@wildlifeprotectionsolutions.org',   'Alex Saunders',    'Dev',            'Developer',      'EMP-003'),
  (gen_random_uuid(), 'matt.morrissette@wildlifeprotectionsolutions.org','Matt Morrissette', 'Dev',            'Developer',      'EMP-004'),
  (gen_random_uuid(), 'james.beissel@wildlifeprotectionsolutions.org',   'James Beissel',    'Dev',            'Developer',      'EMP-005'),
  (gen_random_uuid(), 'james.goodheart@wildlifeprotectionsolutions.org', 'James Goodheart',  'Dev',            'Developer',      'EMP-006'),
  (gen_random_uuid(), 'mike.hicks@wildlifeprotectionsolutions.org',      'Mike Hicks',       'Field',          'Field Staff',    'EMP-007'),
  (gen_random_uuid(), 'matt.hron@wildlifeprotectionsolutions.org',       'Matt Hron',        'Dev',            'Developer',      'EMP-008'),
  (gen_random_uuid(), 'rashel.gandhi@wildlifeprotectionsolutions.org',   'Rashel Gandhi',    'Dev',            'Developer',      'EMP-009'),
  (gen_random_uuid(), 'matt.audette@wildlifeprotectionsolutions.org',    'Matt Audette',     'Dev',            'Developer',      'EMP-010'),
  (gen_random_uuid(), 'eric.schmidt@wildlifeprotectionsolutions.org',    'Eric Schmidt',     'Executive',      'Executive',      'EMP-011'),
  (gen_random_uuid(), 'margaux.armfield@wildlifeprotectionsolutions.org','Margaux Armfield',  'Dev',            'Developer',      'EMP-012'),
  (gen_random_uuid(), 'max.lovell@wildlifeprotectionsolutions.org',      'Max Lovell',       'Dev',            'Developer',      'EMP-013'),
  (gen_random_uuid(), 'corey.lockman@wildlifeprotectionsolutions.org',   'Corey Lockman',    'Field',          'Field Staff',    'EMP-014'),
  (gen_random_uuid(), 'dave@wildlifeprotectionsolutions.org',            'Dave Weidner',     'Administration', 'Operations',     'EMP-015'),
  (gen_random_uuid(), 'jennifer.zhuge@wildlifeprotectionsolutions.org',  'Jennifer Zhuge',   'Dev',            'Developer',      'EMP-016'),
  (gen_random_uuid(), 'hanna.hunter@wildlifeprotectionsolutions.org',    'Hanna Hunter',     'Administration', 'Administration', 'EMP-017'),
  (gen_random_uuid(), 'jacob.oneill@wildlifeprotectionsolutions.org',    'Jacob O''Neill',   'Dev',            'Developer',      'EMP-018'),
  (gen_random_uuid(), 'joel.perkins@wildlifeprotectionsolutions.org',    'Joel Perkins',     'Content',        'Content',        'EMP-019'),
  (gen_random_uuid(), 'ethan.ordorica@wildlifeprotectionsolutions.org',  'Ethan Ordorica',   'Production',     'Production',     'EMP-020'),
  (gen_random_uuid(), 'tommi.wolfe@wildlifeprotectionsolutions.org',     'Tommi Wolfe',      'Fundraising',    'Fundraising',    'EMP-021'),
  (gen_random_uuid(), 'tom.coetzee@wildlifeprotectionsolutions.org',     'Tom Coetzee',      'Field',          'Field Staff',    'EMP-022')
on conflict (email) do nothing;

-- ── usage_daily (anthropic) — one aggregate row per employee covering Apr 1–24 ──
-- We store the full period as a single date=2026-04-24 aggregate for simplicity.
-- A real sync would insert one row per day.
insert into usage_daily (employee_id, vendor, date, requests, code_requests, prompt_tokens, cache_tokens, completion_tokens, net_spend_usd, gross_spend_usd, lines_of_code_accepted)
select
  e.id,
  'anthropic',
  '2026-04-24'::date,
  d.requests,
  d.code_requests,
  d.prompt_tokens,
  d.cache_tokens,
  d.completion_tokens,
  d.net_spend_usd,
  d.net_spend_usd * 1.04,
  d.code_requests * 22
from employees e
join (values
  ('Larry Watkins',    23692, 23541, 2842880, 1194009, 16584400, 2570.32),
  ('Todd Lehman',      19671,     0, 2360520,  991418, 13769700, 1950.31),
  ('Alex Saunders',    12960, 11502, 1555200,  653184,  9072000, 1454.28),
  ('Matt Morrissette',  7698,  5288,  923760,  388279,  5388600,  817.70),
  ('James Beissel',    10530, 10394, 1263600,  530712,  7371000,  802.75),
  ('James Goodheart',   6784,  6694,  814080,  341914,  4748800,  689.84),
  ('Mike Hicks',          620,     0,   74400,   31248,   434000,   48.20),
  ('Matt Hron',          4220,  3960,  506400,  212688,  2954000,  384.10),
  ('Rashel Gandhi',      3480,  3120,  417600,  175392,  2436000,  298.40),
  ('Matt Audette',       4880,  4420,  585600,  245952,  3416000,  412.50),
  ('Eric Schmidt',        860,     0,  103200,   43344,   602000,   92.40),
  ('Margaux Armfield',   3920,  3540,  470400,  197568,  2744000,  340.20),
  ('Max Lovell',         3140,  2820,  376800,  158256,  2198000,  268.60),
  ('Corey Lockman',       420,     0,   50400,   21168,   294000,   32.40),
  ('Dave Weidner',       1240,     0,  148800,   62496,   868000,  114.80),
  ('Jennifer Zhuge',     2380,  2110,  285600,  119952,  1666000,  198.40),
  ('Hanna Hunter',        840,     0,  100800,   42336,   588000,   62.40),
  ('Jacob O''Neill',     1820,  1610,  218400,   91728,  1274000,  142.60),
  ('Joel Perkins',        720,     0,   86400,   36288,   504000,   54.20),
  ('Ethan Ordorica',      240,     0,   28800,   12096,   168000,   18.40),
  ('Tommi Wolfe',         180,     0,   21600,    9072,   126000,   14.20),
  ('Tom Coetzee',         148,     0,   17760,    7459,   103600,   11.40)
) as d(name, requests, code_requests, prompt_tokens, cache_tokens, completion_tokens, net_spend_usd)
on (e.name = d.name)
on conflict (employee_id, vendor, date) do update set
  requests              = excluded.requests,
  code_requests         = excluded.code_requests,
  prompt_tokens         = excluded.prompt_tokens,
  cache_tokens          = excluded.cache_tokens,
  completion_tokens     = excluded.completion_tokens,
  net_spend_usd         = excluded.net_spend_usd,
  gross_spend_usd       = excluded.gross_spend_usd,
  lines_of_code_accepted = excluded.lines_of_code_accepted;

-- ── chatgpt_usage ─────────────────────────────────────────────────────────────
insert into chatgpt_usage (employee_id, messages, gpt_messages, model_breakdown, last_active)
select
  e.id,
  d.messages,
  d.gpt_messages,
  d.model_breakdown::jsonb,
  '2026-04-23'::date
from employees e
join (values
  ('Todd Lehman',      132,  7, '{"gpt-4o": 92, "gpt-4-turbo": 40}'),
  ('Alex Saunders',     64,  3, '{"gpt-4o": 50, "gpt-4-turbo": 14}'),
  ('Matt Morrissette',  68,  3, '{"gpt-4o": 55, "gpt-4-turbo": 13}'),
  ('James Goodheart',  340, 17, '{"gpt-4o": 250, "gpt-4-turbo": 90}'),
  ('Mike Hicks',       188,  9, '{"gpt-4o": 140, "gpt-4-turbo": 48}'),
  ('Matt Hron',         24,  1, '{"gpt-4o": 20, "gpt-4-turbo": 4}'),
  ('Rashel Gandhi',     18,  1, '{"gpt-4o": 15, "gpt-4-turbo": 3}'),
  ('Matt Audette',      12,  1, '{"gpt-4o": 10, "gpt-4-turbo": 2}'),
  ('Eric Schmidt',     224, 11, '{"gpt-4o": 170, "gpt-4-turbo": 54}'),
  ('Margaux Armfield',  32,  2, '{"gpt-4o": 26, "gpt-4-turbo": 6}'),
  ('Max Lovell',        18,  1, '{"gpt-4o": 15, "gpt-4-turbo": 3}'),
  ('Corey Lockman',    144,  7, '{"gpt-4o": 110, "gpt-4-turbo": 34}'),
  ('Dave Weidner',     168,  8, '{"gpt-4o": 130, "gpt-4-turbo": 38}'),
  ('Jennifer Zhuge',    24,  1, '{"gpt-4o": 20, "gpt-4-turbo": 4}'),
  ('Hanna Hunter',     162,  8, '{"gpt-4o": 125, "gpt-4-turbo": 37}'),
  ('Jacob O''Neill',    18,  1, '{"gpt-4o": 15, "gpt-4-turbo": 3}'),
  ('Joel Perkins',     142,  7, '{"gpt-4o": 110, "gpt-4-turbo": 32}'),
  ('Ethan Ordorica',    68,  3, '{"gpt-4o": 55, "gpt-4-turbo": 13}'),
  ('Tommi Wolfe',       84,  4, '{"gpt-4o": 65, "gpt-4-turbo": 19}'),
  ('Tom Coetzee',       62,  3, '{"gpt-4o": 48, "gpt-4-turbo": 14}')
) as d(name, messages, gpt_messages, model_breakdown)
on (e.name = d.name)
on conflict (employee_id) do update set
  messages        = excluded.messages,
  gpt_messages    = excluded.gpt_messages,
  model_breakdown = excluded.model_breakdown,
  last_active     = excluded.last_active;

-- ── copilot_seats ─────────────────────────────────────────────────────────────
insert into copilot_seats (employee_id, plan, last_activity_at, last_activity_editor, suggestions_made, suggestions_accepted, lines_accepted, chat_turns, prs_assisted)
select
  e.id,
  'Business',
  now() - (d.last_days || ' days')::interval,
  d.editor,
  d.suggestions_made,
  d.suggestions_accepted,
  d.lines_accepted,
  d.chat_turns,
  d.prs_assisted
from employees e
join (values
  ('Larry Watkins',    0, 'VS Code',     1840, 773, 2912, 142, 0),
  ('Alex Saunders',    1, 'VS Code',     1620, 681, 2592,  98, 0),
  ('Matt Morrissette', 2, 'JetBrains',    980, 412, 1568,  74, 42),
  ('James Beissel',    0, 'VS Code',     1480, 622, 2368, 112, 65),
  ('James Goodheart',  1, 'Neovim',       920, 387, 1472,  68, 24),
  ('Matt Hron',        2, 'VS Code',      760, 319, 1216,  48,  0),
  ('Rashel Gandhi',    1, 'VS Code',      680, 286, 1088,  42,  0),
  ('Matt Audette',     2, 'JetBrains',    840, 353, 1344,  56,  0),
  ('Margaux Armfield', 1, 'VS Code',      620, 261,  992,  38, 24),
  ('Max Lovell',       0, 'VS Code',      540, 227,  864,  34,  0),
  ('Jennifer Zhuge',   2, 'VS Code',      420, 177,  672,  28,  4),
  ('Jacob O''Neill',   1, 'VS Code',      340, 143,  544,  22,  0)
) as d(name, last_days, editor, suggestions_made, suggestions_accepted, lines_accepted, chat_turns, prs_assisted)
on (e.name = d.name)
on conflict (employee_id) do update set
  plan                 = excluded.plan,
  last_activity_at     = excluded.last_activity_at,
  last_activity_editor = excluded.last_activity_editor,
  suggestions_made     = excluded.suggestions_made,
  suggestions_accepted = excluded.suggestions_accepted,
  lines_accepted       = excluded.lines_accepted,
  chat_turns           = excluded.chat_turns,
  prs_assisted         = excluded.prs_assisted;

-- ── projects ──────────────────────────────────────────────────────────────────
insert into projects (name, description, tool, status, started_at, last_touch_at) values
  ('wpsWatch alert classifier v3',   'Re-train poacher-vs-ranger image classifier on new South Africa training set.',    'Claude Code',   'ongoing', '2026-03-04', '2026-04-22'),
  ('Partner attribution pilot',      'Pilot program for partners to tag AI-assisted work.',                               'Claude (chat)', 'closed',  '2026-02-18', '2026-04-01'),
  ('Copilot attribution stitching',  'Join Copilot PR events to WPS identities and emit AI-assist share per repo.',       'Claude Code',   'closed',  '2026-02-28', '2026-04-01'),
  ('Monthly donor brief program',    'Owns the 9-brief / month cadence with editorial review.',                           'Claude (chat)', 'closed',  '2026-02-16', '2026-04-14'),
  ('Donor-impact brief program',     'Program owner for the 9-brief / month cadence.',                                    'Claude (chat)', 'closed',  '2026-02-22', '2026-04-03'),
  ('Sumatran tiger short script',    'Script + storyboard for new field short; rough-cut narration.',                     'ChatGPT',       'closed',  '2026-03-04', '2026-04-12'),
  ('Edge inference compression',     'Quantize detection model to fit on solar-powered camera-trap nodes.',               'Claude Code',   'ongoing', '2026-03-12', '2026-04-24'),
  ('Release flow dashboard',         'Ticket → PR → release visualization.',                                              'Claude Code',   'closed',  '2026-03-12', '2026-04-08'),
  ('PR review bot',                  'Lightweight reviewer that flags risky diffs on open PRs.',                          'Claude Code',   'closed',  '2026-03-14', '2026-04-04'),
  ('Mesh-network alert dedup',       'Dedup logic for cameras sharing intrusions across overlapping fields of view.',     'Claude Code',   'closed',  '2026-02-20', '2026-04-02'),
  ('Leverage Score pipeline',        'Rollup engine producing the per-employee leverage score.',                          'Claude Code',   'closed',  '2026-03-14', '2026-04-10'),
  ('wpsWatch mobile push pipeline',  'Reliable push delivery to ranger phones over LTE / mesh, with offline replay.',    'Claude Code',   'ongoing', '2026-03-18', '2026-04-23'),
  ('Camera-trap firmware OTA',       'Over-the-air update channel for v2 camera-trap firmware.',                         'Claude Code',   'ongoing', '2026-03-22', '2026-04-22'),
  ('Field-radio bridge cleanup',     'Refactor of legacy radio-bridge daemon for new gateway hardware.',                  'Claude Code',   'closed',  '2026-03-30', '2026-04-18'),
  ('Pangolin detection prototype',   'Prototype model for pangolin detection in Vietnamese reserve footage.',             'Claude (chat)', 'ongoing', '2026-04-01', '2026-04-22'),
  ('Operator dashboard refresh',     'Refresh of the wpsWatch operator console — alert triage UI + audit log.',          'Claude Code',   'ongoing', '2026-03-08', '2026-04-21'),
  ('Telemetry ingestion v2',         'Replace the 2024-era telemetry ingest with a queue-backed pipeline.',              'Claude Code',   'closed',  '2026-03-02', '2026-04-15'),
  ('Reserve geofence editor',        'In-app editor for ranger reserves and exclusion zones.',                            'Claude Code',   'ongoing', '2026-03-10', '2026-04-20'),
  ('Audit-log search rewrite',       'New full-text audit-log search for compliance team.',                               'Claude Code',   'closed',  '2026-03-16', '2026-04-19'),
  ('Onboarding flow polish',         'Smaller pass on partner-onboarding wizard.',                                        'Claude Code',   'ongoing', '2026-03-26', '2026-04-17'),
  ('Test-fixture generator',         'Generate realistic camera-trap event fixtures for QA.',                             'Claude Code',   'ongoing', '2026-04-02', '2026-04-21'),
  ('South Africa April site report', 'Synthesize 12 daily ranger reports into single weekly site brief.',                 'ChatGPT',       'closed',  '2026-04-01', '2026-04-22'),
  ('Vietnam intake forms',           'Ranger intake-form translation + structuring for HQ review.',                       'ChatGPT',       'closed',  '2026-03-26', '2026-04-19'),
  ('Kruger handover notes',          'Daily ranger handover notes structured into shared log.',                           'ChatGPT',       'ongoing', '2026-04-04', '2026-04-22'),
  ('Social copy refresh',            'Refresh of evergreen social posts across IG / X / LinkedIn.',                       'ChatGPT',       'closed',  '2026-03-30', '2026-04-20'),
  ('Ranger short rough-cut',         'Rough-cut transcript + caption pass for ranger short.',                             'ChatGPT',       'ongoing', '2026-04-08', '2026-04-21'),
  ('Major-donor outreach drafts',    'Tier-1 donor outreach drafting with editorial review.',                             'ChatGPT',       'ongoing', '2026-04-04', '2026-04-19'),
  ('Vendor renewal summaries',       'Summarize vendor renewal terms into one-pagers for finance.',                       'ChatGPT',       'closed',  '2026-03-28', '2026-04-18'),
  ('Board-meeting recaps',           'Action-item recaps from monthly board recordings.',                                 'ChatGPT',       'closed',  '2026-03-20', '2026-04-17'),
  ('Board narrative drafting',       'Drafting + tightening of quarterly board narrative.',                               'ChatGPT',       'closed',  '2026-03-14', '2026-04-22')
on conflict (name) do nothing;

-- ── project_pairings ──────────────────────────────────────────────────────────
insert into project_pairings (project_id, employee_id, messages, role)
select p.id, e.id, d.messages, d.role
from projects p
join employees e on e.name = d.emp_name
join (values
  ('wpsWatch alert classifier v3',   'Larry Watkins',    412, 'owner'),
  ('Partner attribution pilot',      'Larry Watkins',    401, 'owner'),
  ('Copilot attribution stitching',  'Larry Watkins',    210, 'owner'),
  ('Copilot attribution stitching',  'Alex Saunders',    344, 'contributor'),
  ('Monthly donor brief program',    'Todd Lehman',      330, 'owner'),
  ('Donor-impact brief program',     'Todd Lehman',      185, 'owner'),
  ('Sumatran tiger short script',    'Todd Lehman',      162, 'owner'),
  ('Edge inference compression',     'Alex Saunders',    296, 'owner'),
  ('Release flow dashboard',         'Matt Morrissette', 148, 'owner'),
  ('PR review bot',                  'Matt Morrissette',  79, 'owner'),
  ('Mesh-network alert dedup',       'Matt Morrissette',  71, 'owner'),
  ('Leverage Score pipeline',        'James Beissel',    207, 'owner'),
  ('wpsWatch mobile push pipeline',  'James Beissel',    156, 'owner'),
  ('Camera-trap firmware OTA',       'James Goodheart',  218, 'owner'),
  ('Field-radio bridge cleanup',     'James Goodheart',  142, 'owner'),
  ('Pangolin detection prototype',   'Matt Hron',        168, 'owner'),
  ('Operator dashboard refresh',     'Rashel Gandhi',    184, 'owner'),
  ('Telemetry ingestion v2',         'Matt Audette',     162, 'owner'),
  ('Reserve geofence editor',        'Margaux Armfield', 124, 'owner'),
  ('Audit-log search rewrite',       'Max Lovell',       102, 'owner'),
  ('Onboarding flow polish',         'Jennifer Zhuge',    84, 'owner'),
  ('Test-fixture generator',         'Jacob O''Neill',    62, 'owner'),
  ('South Africa April site report', 'Mike Hicks',        96, 'owner'),
  ('Vietnam intake forms',           'Corey Lockman',     72, 'owner'),
  ('Kruger handover notes',          'Tom Coetzee',       48, 'owner'),
  ('Social copy refresh',            'Joel Perkins',      88, 'owner'),
  ('Ranger short rough-cut',         'Ethan Ordorica',    41, 'owner'),
  ('Major-donor outreach drafts',    'Tommi Wolfe',       54, 'owner'),
  ('Vendor renewal summaries',       'Dave Weidner',      84, 'owner'),
  ('Board-meeting recaps',           'Hanna Hunter',      96, 'owner'),
  ('Board narrative drafting',       'Eric Schmidt',     134, 'owner')
) as d(proj_name, emp_name, messages, role)
on (p.name = d.proj_name)
on conflict (project_id, employee_id) do update set
  messages = excluded.messages,
  role     = excluded.role;

-- ── coaching_events ───────────────────────────────────────────────────────────
insert into coaching_events (employee_id, kind, signal, action, before_pct, after_pct, status, created_at)
select e.id, d.kind, d.signal, d.action, d.before_pct, d.after_pct, d.status, d.created_at::timestamptz
from employees e
join (values
  ('Matt Hron',        'issue',    'Very low Claude Code success rate; many retries',          '1:1 prompt clinic',            31, 58, 'Resolved',    '2026-03-24'),
  ('Todd Lehman',      'issue',    'High API / direct spend ($1,462) — scope review needed',   'Scope review',                 22, 41, 'Resolved',    '2026-03-30'),
  ('Max Lovell',       'issue',    'Mostly chat / API, low Claude Code adoption',               'Pair with J. Beissel',         18, 24, 'In progress', '2026-04-02'),
  ('Hanna Hunter',     'issue',    '245 reqs but no Claude Code — chat-heavy pattern',          'Output tagging habit',          9, 36, 'In progress', '2026-04-05'),
  ('Corey Lockman',    'issue',    'Field staff: only 51 reqs, all Chat',                       'Mobile workflow onboarding',   12, 33, 'Resolved',    '2026-04-08'),
  ('Jacob O''Neill',   'issue',    'Light Claude Code use — 292 reqs total',                    'Nudge + template pack',        27, 29, 'In progress', '2026-04-10'),
  ('Larry Watkins',    'positive', 'Top Claude Code user org-wide: 23.5k reqs, $2.5k spend',  'Recognize + capture playbook', 78, 91, 'Resolved',    '2026-04-22'),
  ('James Beissel',    'positive', '10.4k Claude Code reqs, 65 AI-assisted PRs, exemplar',    'Recognize + capture playbook', 81, 89, 'Resolved',    '2026-04-12'),
  ('Alex Saunders',    'positive', '11.5k Claude Code reqs with disciplined product split',    'Invite to AI champion guild',  72, 79, 'Resolved',    '2026-04-15'),
  ('James Goodheart',  'positive', '98% Claude Code share — clean usage discipline',            'Shout-out in monthly ops',     74, 82, 'Resolved',    '2026-04-09'),
  ('Matt Morrissette', 'positive', '5.3k Code + healthy non-Code mix — strong PR throughput',  'Share templates in #eng-ai',   78, 86, 'Resolved',    '2026-04-11'),
  ('Matt Audette',     'suggestion','Steady use (4.9k reqs) — room to grow Claude Code share', 'Share advanced prompt patterns',52, 58, 'Resolved',   '2026-04-07'),
  ('Rashel Gandhi',    'suggestion','Steady use (3.5k reqs) — room to grow Claude Code share', 'Share advanced prompt patterns',48, 54, 'In progress', '2026-04-14'),
  ('Margaux Armfield', 'suggestion','Steady use (3.9k reqs) — room to grow Claude Code share', 'Share advanced prompt patterns',49, 55, 'In progress', '2026-04-06'),
  ('Jennifer Zhuge',   'suggestion','Steady use (2.4k reqs) — room to grow Claude Code share', 'Share advanced prompt patterns',44, 50, 'In progress', '2026-04-16'),
  ('Mike Hicks',       'suggestion','620 reqs, chat-only — no Claude Code yet',                 'Intro to Claude Code basics',  22, 30, 'In progress', '2026-04-03'),
  ('Eric Schmidt',     'suggestion','860 reqs, chat-only — Executive pattern',                   'Quarterly usage review',       35, 41, 'In progress', '2026-04-18'),
  ('Dave Weidner',     'suggestion','1.2k reqs — pattern check',                                 'Quarterly usage review',       38, 44, 'In progress', '2026-04-20'),
  ('Joel Perkins',     'suggestion','720 reqs, chat-only — no Claude Code yet',                  'Intro to Claude Code basics',  24, 32, 'Resolved',    '2026-04-13'),
  ('Ethan Ordorica',   'issue',    'Low overall AI usage — 240 reqs, $18 spend',                 'Onboarding refresh',           11, 17, 'In progress', '2026-04-17'),
  ('Tommi Wolfe',      'issue',    'Low overall AI usage — 180 reqs, $14 spend',                 'Onboarding refresh',            9, 15, 'In progress', '2026-04-19'),
  ('Tom Coetzee',      'issue',    'Low overall AI usage — 148 reqs, $11 spend',                 'Onboarding refresh',            8, 14, 'In progress', '2026-04-21')
) as d(name, kind, signal, action, before_pct, after_pct, status, created_at)
on (e.name = d.name)
on conflict do nothing;
