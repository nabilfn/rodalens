"use client";

import { useState } from "react";
import { useApi, inputClass, FormError } from "@/components/shared/forms";
import { Card, btnLime, StatusChip } from "@/components/shared/ui";

const STARTERS = [
  "What maintenance is due next?",
  "When did I last service this car?",
  "How much have I spent so far?",
  "Summarise my service history.",
];

interface AskResult {
  answer: string;
  sources: Array<{ ref: string; kind: string; label: string; detail: string; href?: string }>;
  warnings: string[];
}

export function AskClient({ vehicleId, vehicleLabel }: { vehicleId: string; vehicleLabel: string }) {
  const { pending, error, call } = useApi();
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<Array<{ q: string; a: AskResult | null }>>([]);

  async function ask(q: string) {
    const data = await call("/api/v1/ask", {
      method: "POST",
      body: JSON.stringify({ vehicleId, question: q }),
    });
    const r = (data ?? null) as AskResult | null;
    setHistory((h) => [...h, { q, a: r }]);
    setQuestion("");
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-ink-soft">
            Answering from the records of <span className="font-medium text-ink">{vehicleLabel}</span>
          </p>
          <StatusChip tone="info" icon="✓" label="Grounded in your data only" />
        </div>
        <p className="mt-2 text-xs text-ink-soft">
          Your question and a summary of this vehicle's records are sent to the ILMU AI service. Nothing is written
          from chat — approvals and repairs always happen in their own flows.
        </p>
      </Card>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) void ask(question.trim());
        }}
        className="flex flex-col gap-3"
      >
        <label className="text-sm font-medium text-ink" htmlFor="ask-question">
          Your question
          <textarea
            id="ask-question"
            className={`${inputClass} mt-1 min-h-20`}
            maxLength={500}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. When is my next oil service due?"
          />
        </label>
        <FormError message={error} />
        <button type="submit" disabled={pending || !question.trim()} className={btnLime + " self-start"}>
          {pending ? "Thinking…" : "Ask"}
        </button>
      </form>

      {history.length === 0 && (
        <div className="flex flex-col gap-2">
          <p className="kicker">Try asking</p>
          <div className="flex flex-wrap gap-2">
            {STARTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void ask(s)}
                disabled={pending}
                className="rounded-chip border border-line bg-white px-3 py-2 text-sm text-ink hover:border-obsidian"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="flex flex-col gap-4">
          {history.map((h, i) => (
            <div key={i} className="flex flex-col gap-2">
              <p className="text-sm font-medium text-ink">{h.q}</p>
              {h.a ? (
                <Card>
                  <p className="whitespace-pre-line text-sm text-ink">{h.a.answer}</p>
                  {h.a.sources.length > 0 && (
                    <div className="mt-3 border-t border-line pt-3">
                      <p className="kicker">Sources (from your records)</p>
                      <ul className="mt-1.5 flex flex-col gap-1">
                        {h.a.sources.map((s) => (
                          <li key={s.ref} className="text-xs text-ink-soft">
                            {s.href ? <a href={s.href} className="underline">{s.label}</a> : s.label} — {s.detail}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>
              ) : (
                <Card><p className="text-sm text-danger">The assistant could not answer that just now. Try again or check the data in Garage.</p></Card>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-ink-soft">
        Chat history stays on this page only and is not stored. For safety-critical issues (brakes, steering,
        overheating) see a qualified mechanic promptly — RodaLens does not diagnose faults.
      </p>
    </div>
  );
}
