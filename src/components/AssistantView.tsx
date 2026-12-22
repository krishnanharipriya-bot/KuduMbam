import { FormEvent, useEffect, useRef, useState } from 'react';
import { RotateCcw, Send } from 'lucide-react';
import {
  localPrototypeAssistant,
  SUGGESTED_PROMPTS,
} from '../services/assistantService';
import {
  CategoryBreakdown,
  ChatMessage,
  FinanceSummary,
  Transaction,
} from '../types/finance';
import { formatTimeLabel } from '../utils/format';

interface AssistantViewProps {
  summary: FinanceSummary;
  categories: CategoryBreakdown[];
  transactions: Transaction[];
}

function createWelcomeMessage(): ChatMessage {
  return {
    id: 'msg-welcome',
    role: 'assistant',
    content: [
      'Welcome to the KuduMbam Financial Assistant prototype (Local rule-based insights).',
      'Please note: live Gemini AI integration is not connected yet. Responses below are calculated locally from your December 2026 sample transactions and monthly budgets.',
      'Ask about your savings rate, over-budget categories, largest expense, family spending, or a specific category like Rent, Groceries, Shopping, or Other.',
    ].join('\n\n'),
    timestamp: formatTimeLabel(),
  };
}

export function AssistantView({
  summary,
  categories,
  transactions,
}: AssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([createWelcomeMessage()]);
  const [input, setInput] = useState('');
  const [isResponding, setIsResponding] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isResponding]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isResponding) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: formatTimeLabel(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsResponding(true);

    const replyText = await localPrototypeAssistant.ask(trimmed, {
      summary,
      categories,
      transactions,
    });

    const assistantMsg: ChatMessage = {
      id: `asst-${Date.now()}`,
      role: 'assistant',
      content: replyText,
      timestamp: formatTimeLabel(),
    };

    setMessages((prev) => [...prev, assistantMsg]);
    setIsResponding(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendQuestion(input);
  };

  const handleReset = () => {
    setMessages([createWelcomeMessage()]);
    setInput('');
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Main Chat Container */}
      <section className="flex h-[620px] flex-col rounded-xl border border-slate-200 bg-white lg:col-span-8 overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F2942]">
              Family Finance Assistant
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Prototype mode · Local rule-based insights (live AI not connected)
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0F2942] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear chat
          </button>
        </div>

        {/* Message List */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 bg-[#F8FAFC]">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line sm:max-w-[80%] ${
                    isUser
                      ? 'bg-[#0F2942] text-white'
                      : 'border border-slate-200 bg-white text-[#0F2942]'
                  }`}
                >
                  {msg.content}
                </div>
                <span className="mt-1 px-1 text-[11px] text-slate-400">
                  {isUser ? 'You' : 'Local rule-based insight'} · {msg.timestamp}
                </span>
              </div>
            );
          })}
          {isResponding && (
            <div className="flex items-start">
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-500">
                Calculating from your household data...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2.5 border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your family spending, budgets, or savings..."
            aria-label="Ask the financial assistant a question"
            className="min-h-[42px] flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0F2942] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
          />
          <button
            type="submit"
            disabled={!input.trim() || isResponding}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0F766E] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>

      {/* Suggested Prompts & Transparency Panel */}
      <aside className="space-y-6 lg:col-span-4">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-[#0F2942]">
            Suggested Questions
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Select a prompt to inspect your current numbers
          </p>

          <div className="mt-4 space-y-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendQuestion(prompt)}
                className="flex min-h-[40px] w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-left text-xs font-medium text-[#0F2942] transition-colors hover:border-[#0D9488] hover:bg-[#F0FDFA] hover:text-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
              >
                {prompt}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-[#0F2942]">
            Prototype Notice
          </h3>
          <p className="text-xs leading-relaxed text-slate-600">
            No data leaves your browser and no paid API keys are required right now. All replies are computed deterministically from your local transactions and budget targets.
          </p>
          <p className="text-xs leading-relaxed text-slate-600">
            The assistant service boundary is ready to connect to a server-side Gemini endpoint in a future phase.
          </p>
        </section>
      </aside>
    </div>
  );
}
