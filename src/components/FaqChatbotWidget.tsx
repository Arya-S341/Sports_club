"use client";

import React, { useState } from "react";
import { Bot, Send, X, Sparkles, MessageCircleQuestion } from "lucide-react";

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
  sources?: string[];
}

const SUGGESTED_QUESTIONS = [
  "What upcoming matches or tournaments are scheduled?",
  "When is U-19 Football training?",
  "What equipment and dress code rules apply?",
  "What is the RSVP cancellation policy?",
];

export function FaqChatbotWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      role: "assistant",
      text: "Hi! I'm the Apex Club FAQ Assistant. Ask me about upcoming matches, training times, teams, or club rules.",
      sources: ["Club Knowledge Base"],
    },
  ]);

  async function askQuestion(questionText: string) {
    const q = questionText.trim();
    if (!q || loading) return;

    setTurns((prev) => [...prev, { role: "user", text: q }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/faq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      setTurns((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.answer || data.error || "Sorry, I couldn't find that.",
          sources: data.sources,
        },
      ]);
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "Unable to reach the Club FAQ service right now.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2.5 px-4 py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white shadow-xl border border-slate-700 transition"
        >
          <MessageCircleQuestion className="w-5 h-5 text-emerald-400" />
          <span className="text-sm font-semibold">Club FAQ Assistant</span>
        </button>
      ) : (
        <div className="w-[360px] sm:w-[400px] h-[520px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
                <Bot className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <div className="text-sm font-semibold flex items-center gap-1.5">
                  Club FAQ Bot
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-[11px] text-slate-400">
                  Live schedule, events & rules RAG
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              aria-label="Close FAQ chatbot"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50">
            {turns.map((turn, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  turn.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    turn.role === "user"
                      ? "bg-emerald-600 text-white rounded-br-sm"
                      : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-sm"
                  }`}
                >
                  {turn.text}
                </div>
                {turn.sources && turn.sources.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {turn.sources.map((src) => (
                      <span
                        key={src}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-600"
                      >
                        {src}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="text-xs text-slate-500 italic">
                Searching club schedule & policies...
              </div>
            )}
          </div>

          <div className="px-3 py-2 bg-white border-t border-slate-100 flex gap-1.5 overflow-x-auto">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askQuestion(q)}
                className="shrink-0 text-[11px] px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-medium transition"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(input);
            }}
            className="p-3 bg-white border-t border-slate-200 flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about matches, schedules, rules..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
              aria-label="Send FAQ question"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
