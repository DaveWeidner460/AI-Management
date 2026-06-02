"use client";

import { useState, useRef } from "react";

const SUGGESTIONS = [
  { tag: "Adoption", text: "Who are the top Claude Code users this month and what are they building?" },
  { tag: "ROI", text: "What's the estimated value created vs. Claude spend across all employees?" },
  { tag: "Coaching", text: "Which employees have low AI adoption and what actions have been taken?" },
  { tag: "Breakdown", text: "How does Claude Code usage compare to API / direct usage across the dev team?" },
];

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [thread, setThread] = useState<Array<{ q: string; a: string; loading?: boolean }>>([]);
  const [loading, setLoading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  async function ask(q: string) {
    if (!q.trim() || loading) return;
    const trimmed = q.trim();
    setQuestion("");
    setLoading(true);
    setThread((prev) => [...prev, { q: trimmed, a: "", loading: true }]);

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });

      if (!res.ok || !res.body) {
        setThread((prev) => {
          const next = [...prev];
          next[next.length - 1] = { q: trimmed, a: `Error: ${res.status} ${res.statusText}`, loading: false };
          return next;
        });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        const current = answer;
        setThread((prev) => {
          const next = [...prev];
          next[next.length - 1] = { q: trimmed, a: current, loading: true };
          return next;
        });
      }

      setThread((prev) => {
        const next = [...prev];
        next[next.length - 1] = { q: trimmed, a: answer, loading: false };
        return next;
      });
    } catch (err) {
      setThread((prev) => {
        const next = [...prev];
        next[next.length - 1] = { q: trimmed, a: `Error: ${String(err)}`, loading: false };
        return next;
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 760 }}>
      {/* Hero */}
      <div style={{ padding: "28px 0 22px" }}>
        <h2 style={{ fontFamily: "Georgia, serif", fontWeight: 500, fontSize: 32, lineHeight: 1.1, letterSpacing: "-0.01em", margin: "0 0 8px", color: "var(--ink)" }}>
          Ask about AI productivity
        </h2>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: 14 }}>
          Ask any question about the team&apos;s AI usage. The assistant has access to all employee, usage, and spend data.
        </p>
      </div>

      {/* Composer */}
      <div style={{
        background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: "14px 14px 12px",
      }}>
        <textarea
          ref={textareaRef}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); ask(question); }
          }}
          placeholder="Ask anything about the team's AI usage…"
          style={{
            width: "100%", resize: "vertical", minHeight: 84, border: 0, outline: 0,
            background: "transparent", fontFamily: "inherit", fontSize: 15, lineHeight: 1.5,
            color: "var(--ink)", boxSizing: "border-box",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, paddingTop: 8, borderTop: "1px solid var(--line-2)" }}>
          <span style={{ fontFamily: "monospace", fontSize: 10.5, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--muted-2)", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <kbd style={{ fontFamily: "monospace", fontSize: 10, border: "1px solid var(--line)", background: "#f9f7f0", padding: "1px 5px", borderRadius: 3 }}>⌘</kbd>
            <kbd style={{ fontFamily: "monospace", fontSize: 10, border: "1px solid var(--line)", background: "#f9f7f0", padding: "1px 5px", borderRadius: 3 }}>↵</kbd>
            to submit
          </span>
          <button
            onClick={() => ask(question)}
            disabled={loading || !question.trim()}
            style={{
              background: "#1f5230", color: "#f5f3ec", border: 0, borderRadius: 6,
              fontFamily: "inherit", fontSize: 13, fontWeight: 500, padding: "8px 16px",
              cursor: loading || !question.trim() ? "not-allowed" : "pointer",
              opacity: loading || !question.trim() ? 0.55 : 1,
              display: "inline-flex", alignItems: "center", gap: 8,
            }}
          >
            {loading ? "Thinking…" : <>Ask <span style={{ fontSize: 14, lineHeight: 1 }}>→</span></>}
          </button>
        </div>
      </div>

      {/* Suggestions */}
      {thread.length === 0 && (
        <>
          <p style={{ fontFamily: "monospace", fontSize: 10.5, letterSpacing: "0.14em", textTransform: "uppercase", color: "var(--muted)", margin: "22px 0 10px" }}>
            Suggested questions
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {SUGGESTIONS.map((s) => (
              <button
                key={s.text}
                onClick={() => ask(s.text)}
                style={{
                  appearance: "none", textAlign: "left", cursor: "pointer",
                  background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 6,
                  padding: "12px 14px", display: "grid", gap: 4, fontFamily: "inherit",
                }}
              >
                <span style={{ fontFamily: "monospace", fontSize: 9.5, letterSpacing: "0.12em", textTransform: "uppercase", color: "#1f5230" }}>
                  {s.tag}
                </span>
                <span style={{ fontSize: 13, lineHeight: 1.45, color: "var(--ink)" }}>{s.text}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Thread */}
      {thread.length > 0 && (
        <div style={{ display: "grid", gap: 16, marginTop: 22 }}>
          {thread.map((turn, i) => (
            <div key={i} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: "16px 18px", display: "grid", gap: 10 }}>
              <p style={{ fontFamily: "Georgia, serif", fontWeight: 500, fontSize: 17, lineHeight: 1.35, color: "var(--ink)", margin: 0, letterSpacing: "-0.005em" }}>
                {turn.q}
              </p>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "monospace", fontSize: 10.5, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted)" }}>
                <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#1f5230", display: "inline-block" }} />
                Claude · claude-opus-4-8
              </div>
              {turn.loading && !turn.a ? (
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "monospace", fontSize: 11.5, color: "var(--muted)" }}>
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#1f5230", animation: "pulse 1.1s ease-in-out infinite" }} />
                  Thinking…
                </div>
              ) : (
                <div style={{ fontSize: 14, lineHeight: 1.6, color: "#2a3a31", whiteSpace: "pre-wrap" }}>{turn.a}</div>
              )}
            </div>
          ))}
        </div>
      )}

      <p style={{ fontFamily: "monospace", fontSize: 10.5, letterSpacing: "0.06em", color: "var(--muted-2)", textTransform: "uppercase", marginTop: 18, textAlign: "center" }}>
        Responses are AI-generated and may contain errors. Verify numbers in the data tabs.
      </p>

      <style>{`
        @keyframes pulse { 0%,100%{opacity:.25;transform:scale(.85)} 50%{opacity:1;transform:scale(1.15)} }
      `}</style>
    </div>
  );
}
