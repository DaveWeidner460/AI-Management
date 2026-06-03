/**
 * POST /api/ask
 * Streams a response from claude-opus-4-8 given a user question about AI productivity.
 * Injects a context snapshot of all employees + aggregate stats.
 *
 * Body: { question: string }
 */

import { NextRequest } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { sql } from "@/lib/db";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function buildContextSnapshot(): Promise<string> {
  const empResult = await sql`
    SELECT
      e.name, e.department, e.role,
      COALESCE(SUM(ud.requests), 0)::int          AS requests,
      COALESCE(SUM(ud.code_requests), 0)::int      AS code_requests,
      COALESCE(SUM(ud.net_spend_usd), 0)::float8   AS spend,
      COALESCE(cu.messages, 0)::int                AS chatgpt_messages
    FROM employees e
    LEFT JOIN usage_daily ud ON ud.employee_id = e.id AND ud.vendor = 'anthropic'
    LEFT JOIN chatgpt_usage cu ON cu.employee_id = e.id
    GROUP BY e.id, e.name, e.department, e.role, cu.messages
    ORDER BY spend DESC
  `;

  const lines = empResult.rows.map((r) =>
    `- ${r.name} (${r.department}, ${r.role}): Claude $${Number(r.spend).toFixed(2)}, ` +
    `${r.requests} reqs (${r.code_requests} code), ChatGPT ${r.chatgpt_messages} msgs`
  );

  const totalSpend = empResult.rows.reduce((a, r) => a + Number(r.spend), 0);
  const totalReqs  = empResult.rows.reduce((a, r) => a + Number(r.requests), 0);

  return [
    "WPS AI Productivity Context (Wildlife Protection Solutions):",
    `Total employees: ${empResult.rows.length}`,
    `Total Claude spend: $${totalSpend.toFixed(2)}`,
    `Total Claude requests: ${totalReqs.toLocaleString()}`,
    "",
    "Per-employee breakdown:",
    ...lines,
  ].join("\n");
}

export async function POST(req: NextRequest) {
  const { question } = await req.json();
  if (!question || typeof question !== "string") {
    return new Response(JSON.stringify({ error: "question is required" }), { status: 400 });
  }

  const context = await buildContextSnapshot();

  const systemPrompt = `You are an AI productivity analyst for Wildlife Protection Solutions (WPS).
You have access to the following data snapshot about the team's AI tool usage:

${context}

Answer questions about AI adoption, productivity impact, and usage patterns.
Be specific — cite names and numbers. Keep answers concise (under 300 words unless asked for more).
If you don't know something from the data, say so rather than guessing.`;

  // Streaming response using Anthropic SDK
  const stream = await client.messages.create({
    model: "claude-opus-4-8",
    max_tokens: 1024,
    system: systemPrompt,
    messages: [{ role: "user", content: question }],
    stream: true,
  });

  const encoder = new TextEncoder();

  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
      } catch (err) {
        controller.enqueue(encoder.encode(`\n[Error: ${String(err)}]`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" },
  });
}
