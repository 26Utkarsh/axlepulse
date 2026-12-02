import React, { useEffect, useRef, useState } from 'react';
import { Bot, RotateCcw, Send, Sparkles } from 'lucide-react';
import { queryFleetAssistant, SUGGESTED_PROMPTS } from '../services/aiAssistant';

const INITIAL_MESSAGE = {
  role: 'assistant',
  text: 'AxlePulse Fleet AI is connected to your live telemetry stream. Ask about active CAN-bus faults, low-fuel/EV battery alerts, TPMS tire pressures, corridor performance, or Diesel vs EV operating costs.',
  matchedPlates: [],
};

export default function AiAssistantView({ vehicles, alerts, isMockMode = false, onInspectVehicle }) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async (promptText) => {
    const text = (promptText ?? input).trim();
    if (!text || loading) return;

    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setLoading(true);

    const response = await queryFleetAssistant(text, vehicles, alerts, { useMock: isMockMode });
    setMessages((prev) => [
      ...prev,
      {
        role: 'assistant',
        text: response.text,
        mode: response.mode,
        toolsUsed: response.toolsUsed || [],
        matchedPlates: response.matchedPlates || [],
      },
    ]);
    setLoading(false);
  };

  return (
    <div className="flex h-[calc(100dvh-10rem)] lg:h-[calc(100dvh-6.25rem)] flex-col rounded-xl border border-slate-200/90 dark:border-slate-800/80 bg-surface-light dark:bg-surface-dark shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-5 py-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 shrink-0">
            <Bot className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              Fleet AI Assistant
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Natural-language diagnostics over live vehicle state
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <Sparkles className="h-3 w-3" />
            {isMockMode ? 'Local Telemetry Engine' : 'Server Tool-Calling'}
          </span>
          {messages.length > 1 && (
            <button
              onClick={() => setMessages([INITIAL_MESSAGE])}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
              title="Reset conversation"
            >
              <RotateCcw className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[92%] sm:max-w-2xl rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                msg.role === 'user'
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'border border-slate-200 dark:border-slate-800 bg-elevated-light dark:bg-elevated-dark text-slate-800 dark:text-slate-200'
              }`}
            >
              {msg.text}

              {((msg.toolsUsed && msg.toolsUsed.length > 0) || msg.mode) && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {msg.mode && (
                    <span className="rounded bg-surface-light/80 dark:bg-surface-dark/80 border border-slate-200/80 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {msg.mode}
                    </span>
                  )}
                  {msg.toolsUsed &&
                    Array.from(new Set(msg.toolsUsed)).map((tool) => (
                      <span
                        key={tool}
                        className="rounded bg-surface-light/80 dark:bg-surface-dark/80 border border-slate-200/80 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400"
                      >
                        tool:{tool}
                      </span>
                    ))}
                </div>
              )}

              {msg.matchedPlates && msg.matchedPlates.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70">
                  {msg.matchedPlates.map((plate) => {
                    const target = vehicles.find((v) => v.plate === plate);
                    if (!target) return null;
                    return (
                      <button
                        key={plate}
                        onClick={() => onInspectVehicle(target.id)}
                        className="rounded-md bg-surface-light dark:bg-surface-dark border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-mono text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:border-blue-500"
                      >
                        Inspect {plate} →
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-400 font-mono">Analyzing live CAN-bus telemetry...</div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Suggested Prompts + Input */}
      <div className="border-t border-slate-200 dark:border-slate-800/80 p-3 sm:p-4 space-y-2.5">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              onClick={() => handleSend(prompt)}
              className="shrink-0 rounded-full border border-slate-200 dark:border-slate-800 bg-elevated-light dark:bg-elevated-dark px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            maxLength={500}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about faults, fuel, EV costs, or corridors..."
            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-elevated-light dark:bg-elevated-dark px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {input.length >= 400 && (
            <span className="hidden sm:inline font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
              {input.length}/500
            </span>
          )}
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 text-sm font-medium text-white disabled:opacity-40 hover:opacity-90"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
}
