// Core domain types shared across API routes and pages

export interface Employee {
  id: string;
  email: string;
  name: string;
  department: string;
  role: string;
  hris_id: string | null;
  // Joined from usage_daily
  requests: number;
  code_requests: number;
  net_spend_usd: number;
  lines_of_code_accepted: number;
  prompt_tokens: number;
  cache_tokens: number;
  completion_tokens: number;
  // Joined from chatgpt_usage
  chatgpt_messages: number;
  // Derived / computed
  hrs_saved: number;
  value_usd: number;
  roi_ratio: number | null;
  leverage: number;
  leverage_adoption: number;
  leverage_throughput: number;
  leverage_quality: number;
  leverage_efficiency: number;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  tool: string | null;
  status: string;
  started_at: string | null;
  last_touch_at: string | null;
  // Contributors rolled up from project_pairings
  contributors: Array<{ name: string; department: string; messages: number; role: string }>;
  total_messages: number;
}

export interface CoachingEvent {
  id: string;
  employee_name: string;
  department: string;
  kind: "issue" | "suggestion" | "positive";
  signal: string | null;
  action: string | null;
  before_pct: number | null;
  after_pct: number | null;
  status: string;
  created_at: string;
}

export type DateRange = "mtd" | "ytd" | "last_month" | "custom";

export interface ScenarioOpts {
  skepticism: "skeptical" | "realistic" | "optimistic";
  hourlyRate: number;
  chatCreditCost: number;
}

export const DEFAULT_OPTS: ScenarioOpts = {
  skepticism: "realistic",
  hourlyRate: 75,
  chatCreditCost: 0.02,
};

// Minutes saved per unit by skepticism scenario
export const MINS = {
  claudeCode:  { skeptical: 12, realistic: 22, optimistic: 38 },
  claudeOther: { skeptical:  3, realistic:  6, optimistic: 11 },
  chatCredit:  { skeptical:  2, realistic:  4, optimistic:  7 },
  githubPR:    { skeptical: 18, realistic: 35, optimistic: 60 },
} as const;
