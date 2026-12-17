import { useRef, useState } from 'react'
import {
  GitCompare,
  Sparkles,
  BrainCircuit,
  BotOff,
  Send,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Clock,
  ChevronDown,
  ChevronUp,
  Eye,
  X,
  User,
} from 'lucide-react'
import { StatusBadge } from '../components/common/StatusBadge'
import { MarkdownRenderer } from '../components/common/MarkdownRenderer'
import { compareMemoryResponses } from '../services/api'

const SAMPLE_QUESTIONS = [
  'My laptop is facing the same Wi-Fi disconnection problem again. What solution worked for me last time?',
  'My home Wi-Fi keeps dropping on my laptop. What should I try?',
  'My company VPN tunnel drops when roaming to Wi-Fi. What fixed this before?',
]

function formatDurationMs(ms) {
  if (typeof ms !== 'number') return '—'
  if (ms < 1000) return `${ms} ms`
  return `${(ms / 1000).toFixed(2)} s`
}

export function MemoryComparisonPage({
  customers,
  selectedCustomerId,
  onSelectCustomer,
  onNavigateCustomers,
}) {
  const [questionInput, setQuestionInput] = useState(SAMPLE_QUESTIONS[0])
  const [isComparing, setIsComparing] = useState(false)
  const [compareError, setCompareError] = useState(null)
  const [result, setResult] = useState(null)

  const [expandLeft, setExpandLeft] = useState(false)
  const [expandRight, setExpandRight] = useState(false)
  const [showMemoriesModal, setShowMemoriesModal] = useState(false)
  const compareSeqRef = useRef(0)

  const activeCustomer =
    customers.find((c) => c.id === selectedCustomerId) || customers[0] || null

  const runComparison = async (questionText) => {
    const trimmed = questionText.trim()
    if (!trimmed || isComparing || !activeCustomer) return

    const seq = ++compareSeqRef.current
    setCompareError(null)
    setIsComparing(true)
    setExpandLeft(false)
    setExpandRight(false)

    try {
      const data = await compareMemoryResponses({
        customerId: activeCustomer.id,
        question: trimmed,
      })
      if (seq === compareSeqRef.current) {
        setResult(data)
      }
    } catch (err) {
      if (seq === compareSeqRef.current) {
        setCompareError(
          err?.message || 'Failed to generate live comparison responses.',
        )
      }
    } finally {
      if (seq === compareSeqRef.current) {
        setIsComparing(false)
      }
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    runComparison(questionInput)
  }

  if (!activeCustomer) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          No Customers Registered Yet
        </h2>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          Add a customer (or register{' '}
          <code className="font-mono">CUST-WIFI-DEMO-20261217</code>) in
          Customer Profiles to run a live memory comparison.
        </p>
        <button
          type="button"
          onClick={onNavigateCustomers}
          className="mt-5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-700"
        >
          Go to Customer Profiles
        </button>
      </section>
    )
  }

  const recalledMemories = result?.memories_recalled || []
  const summary = result?.memory_summary || {
    past_issues: [],
    successful_solutions: [],
    failed_solutions: [],
  }

  const leftLong = (result?.without_memory_reply || '').length > 520
  const rightLong = (result?.with_memory_reply || '').length > 520

  return (
    <div className="space-y-5">
      {/* Prompt & Visible Customer Control Card */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 border border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/30">
                <GitCompare className="h-3.5 w-3.5" />
                Live Groq + Hindsight Comparison
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Read-only · Identical model &amp; settings
              </span>
            </div>
            <h2 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">
              Without Memory vs. With Hindsight Memory
            </h2>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/50 px-3 py-2 text-xs dark:border-indigo-500/30 dark:bg-indigo-500/10">
            <User className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span className="text-slate-600 dark:text-slate-300">Active:</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {activeCustomer.name}
            </span>
            <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
              ({activeCustomer.id})
            </span>
          </div>
        </div>

        {/* Sample Question Chips */}
        <div className="mt-4 flex flex-wrap gap-2">
          {SAMPLE_QUESTIONS.map((q, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setQuestionInput(q)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors text-left ${
                questionInput === q
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {q}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label
              htmlFor="compare-customer"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Selected Customer
            </label>
            <select
              id="compare-customer"
              value={activeCustomer.id}
              onChange={(e) => {
                compareSeqRef.current += 1
                setIsComparing(false)
                onSelectCustomer(e.target.value)
                setResult(null)
                setCompareError(null)
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-8">
            <label
              htmlFor="compare-question"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Customer Support Question
            </label>
            <div className="flex gap-2">
              <input
                id="compare-question"
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder="Ask the same support question to compare both responses..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                disabled={!questionInput.trim() || isComparing}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isComparing ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>{isComparing ? 'Comparing...' : 'Compare'}</span>
              </button>
            </div>
          </div>
        </form>

        {compareError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Comparison failed</p>
              <p className="mt-0.5">{compareError}</p>
            </div>
          </div>
        )}
      </section>

      {result && (
        <>
          {/* Compact Retrieved Memory Context Summary Above Responses */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2.5">
                <BrainCircuit className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Retrieved Hindsight Context
                </h3>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-mono text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {activeCustomer.name} ({result.customer_id})
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Model: {result.model}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowMemoriesModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                <Eye className="h-3.5 w-3.5" />
                View Retrieved Memories ({recalledMemories.length})
              </button>
            </div>

            {result.memory_error && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{result.memory_error}</span>
              </div>
            )}

            {!result.memory_error && recalledMemories.length === 0 ? (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  No relevant memories were found in Hindsight Cloud for{' '}
                  <strong className="font-semibold">{result.customer_id}</strong>.
                  Both sides answered without prior customer context.
                </span>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                {/* Past Issues */}
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Relevant Past Issues
                  </p>
                  {summary.past_issues.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-400">None retrieved</p>
                  ) : (
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                      {summary.past_issues.slice(0, 2).map((txt, i) => (
                        <li key={i} className="line-clamp-2">
                          {txt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Successful Solutions */}
                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/5">
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Previously Successful Solutions
                  </p>
                  {summary.successful_solutions.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-400">None confirmed</p>
                  ) : (
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-800 dark:text-slate-200 list-disc pl-4">
                      {summary.successful_solutions.slice(0, 2).map((txt, i) => (
                        <li key={i} className="line-clamp-2">
                          {txt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Failed Solutions */}
                <div className="rounded-xl border border-rose-200/70 bg-rose-50/50 p-3 dark:border-rose-500/20 dark:bg-rose-500/5">
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                    <XCircle className="h-3.5 w-3.5" />
                    Previously Failed Solutions
                  </p>
                  {summary.failed_solutions.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-400">None recorded</p>
                  ) : (
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-800 dark:text-slate-200 list-disc pl-4">
                      {summary.failed_solutions.slice(0, 2).map((txt, i) => (
                        <li key={i} className="line-clamp-2">
                          {txt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Two Side-by-Side Comparison Cards */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
            {/* LEFT CARD: WITHOUT MEMORY (Neutral Grey) */}
            <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <BotOff className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      Without Memory
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No previous context
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-mono text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <Clock className="h-3 w-3" />
                    {formatDurationMs(result.without_memory_time_ms)}
                  </span>
                  <StatusBadge label="Stateless" />
                </div>
              </div>

              <div
                className={`mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60 transition-all ${
                  !expandLeft && leftLong ? 'max-h-72 overflow-hidden relative' : ''
                }`}
              >
                <MarkdownRenderer content={result.without_memory_reply} />
                {!expandLeft && leftLong && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-50 to-transparent dark:from-slate-950" />
                )}
              </div>

              {leftLong && (
                <button
                  type="button"
                  onClick={() => setExpandLeft((v) => !v)}
                  className="mt-3 inline-flex items-center gap-1 self-start text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  {expandLeft ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" /> Show Less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" /> Show More
                    </>
                  )}
                </button>
              )}
            </div>

            {/* RIGHT CARD: WITH HINDSIGHT MEMORY (Green & Indigo Accents) */}
            <div className="flex flex-col rounded-2xl border-2 border-emerald-500/70 bg-white p-5 shadow-sm ring-1 ring-indigo-500/15 dark:border-emerald-500/50 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <BrainCircuit className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      With Hindsight Memory
                      <Sparkles className="h-4 w-4 text-emerald-500" />
                    </h3>
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {recalledMemories.length} retrieved memory record(s)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-mono text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                    <Clock className="h-3 w-3" />
                    {formatDurationMs(result.with_memory_time_ms)}
                  </span>
                  <StatusBadge label="Connected" />
                </div>
              </div>

              <div
                className={`mt-4 rounded-xl border border-emerald-200/80 bg-indigo-50/25 p-4 dark:border-emerald-500/25 dark:bg-indigo-950/25 transition-all ${
                  !expandRight && rightLong ? 'max-h-72 overflow-hidden relative' : ''
                }`}
              >
                <MarkdownRenderer content={result.with_memory_reply} />
                {!expandRight && rightLong && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white to-transparent dark:from-slate-900" />
                )}
              </div>

              {rightLong && (
                <button
                  type="button"
                  onClick={() => setExpandRight((v) => !v)}
                  className="mt-3 inline-flex items-center gap-1 self-start text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  {expandRight ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" /> Show Less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" /> Show More
                    </>
                  )}
                </button>
              )}
            </div>
          </section>
        </>
      )}

      {/* View Retrieved Memories Modal */}
      {showMemoriesModal && result && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="retrieved-memories-modal-title"
        >
          <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <h3
                  id="retrieved-memories-modal-title"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  Retrieved Hindsight Memories ({recalledMemories.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Customer: {activeCustomer.name} ({result.customer_id})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMemoriesModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close retrieved memories"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {recalledMemories.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  No memories were retrieved from Hindsight Cloud for this customer.
                </p>
              ) : (
                recalledMemories.map((mem) => (
                  <div
                    key={mem.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-medium text-indigo-600 dark:text-indigo-400">
                          {mem.id}
                        </span>
                        {mem.type && <StatusBadge label={mem.type} />}
                        {mem.context && (
                          <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[11px] font-mono text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                            {mem.context}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {mem.occurred_start || mem.mentioned_at || ''}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
                      {mem.text}
                    </p>
                    {(mem.tags || []).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {mem.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
