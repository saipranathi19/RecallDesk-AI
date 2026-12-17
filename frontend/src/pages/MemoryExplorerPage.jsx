import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Search,
  BrainCircuit,
  Clock,
  SlidersHorizontal,
  Cloud,
  CloudOff,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Database,
} from 'lucide-react'
import { StatusBadge } from '../components/common/StatusBadge'
import { fetchCustomerMemories } from '../services/api'

const FILTER_OPTIONS = [
  { id: 'All', label: 'All Stored Records' },
  { id: 'Worked', label: 'Confirmed Worked' },
  { id: 'Failed', label: 'Confirmed Failed' },
  { id: 'world', label: 'World Facts' },
  { id: 'experience', label: 'Experiences' },
  { id: 'observation', label: 'Observations' },
]

function detectOutcome(item) {
  const outcome = item?.metadata?.outcome
  if (outcome === 'Worked' || outcome === 'Failed') return outcome
  const tags = item?.tags || []
  if (tags.includes('outcome:worked')) return 'Worked'
  if (tags.includes('outcome:failed')) return 'Failed'
  const lower = (item?.text || '').toLowerCase()
  if (lower.includes('confirmed successful solution') || lower.includes('(worked)')) {
    return 'Worked'
  }
  if (lower.includes('confirmed failed solution') || lower.includes('(failed)')) {
    return 'Failed'
  }
  return null
}

function formatTimestamp(ts) {
  if (!ts) return 'Timestamp unavailable'
  const parsed = new Date(ts)
  if (Number.isNaN(parsed.getTime())) return String(ts)
  return parsed.toLocaleString()
}

export function MemoryExplorerPage({
  customers,
  selectedCustomerId,
  onSelectCustomer,
  hindsightStatus,
  onNavigate,
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFilter, setSelectedFilter] = useState('All')
  const [viewMode, setViewMode] = useState('timeline')

  const [memoryData, setMemoryData] = useState({
    customer_id: selectedCustomerId || '',
    bank_id: '',
    total: 0,
    items: [],
  })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const seqRef = useRef(0)

  const activeCustomer =
    customers.find((c) => c.id === selectedCustomerId) || customers[0] || null
  const activeCustomerId = activeCustomer?.id || null

  const loadMemories = useCallback(async () => {
    if (!activeCustomerId) return
    const seq = ++seqRef.current
    setIsLoading(true)
    setError(null)
    try {
      const data = await fetchCustomerMemories(activeCustomerId)
      if (seq === seqRef.current) {
        setMemoryData(data)
      }
    } catch (err) {
      if (seq === seqRef.current) {
        setMemoryData({
          customer_id: activeCustomerId,
          bank_id: '',
          total: 0,
          items: [],
        })
        setError(err?.message || 'Failed to retrieve memories from Hindsight.')
      }
    } finally {
      if (seq === seqRef.current) {
        setIsLoading(false)
      }
    }
  }, [activeCustomerId])

  useEffect(() => {
    if (!activeCustomerId) return
    const seq = ++seqRef.current
    let active = true
    const run = async () => {
      try {
        const data = await fetchCustomerMemories(activeCustomerId)
        if (active && seq === seqRef.current) {
          setMemoryData(data)
          setError(null)
        }
      } catch (err) {
        if (active && seq === seqRef.current) {
          setMemoryData({
            customer_id: activeCustomerId,
            bank_id: '',
            total: 0,
            items: [],
          })
          setError(err?.message || 'Failed to retrieve memories from Hindsight.')
        }
      }
    }
    run()
    return () => {
      active = false
    }
  }, [activeCustomerId])

  const counts = useMemo(() => {
    const items = memoryData.items || []
    return {
      total: typeof memoryData.total === 'number' ? memoryData.total : items.length,
      worked: items.filter((m) => detectOutcome(m) === 'Worked').length,
      failed: items.filter((m) => detectOutcome(m) === 'Failed').length,
      observations: items.filter((m) => m.fact_type === 'observation').length,
    }
  }, [memoryData.items, memoryData.total])

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return (memoryData.items || []).filter((item) => {
      const outcome = detectOutcome(item)
      if (selectedFilter === 'Worked' && outcome !== 'Worked') return false
      if (selectedFilter === 'Failed' && outcome !== 'Failed') return false
      if (
        ['world', 'experience', 'observation'].includes(selectedFilter) &&
        item.fact_type !== selectedFilter
      ) {
        return false
      }
      if (!q) return true
      return (
        (item.text || '').toLowerCase().includes(q) ||
        (item.context || '').toLowerCase().includes(q) ||
        (item.id || '').toLowerCase().includes(q) ||
        (item.tags || []).some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [memoryData.items, searchQuery, selectedFilter])

  const isConnected = hindsightStatus?.connected

  return (
    <div className="space-y-6">
      {/* Live Hindsight Connection Status Banner */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isConnected
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {isConnected ? (
                <Cloud className="h-5 w-5" />
              ) : (
                <CloudOff className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Hindsight Cloud Status
                </h2>
                <StatusBadge
                  label={isConnected ? 'Connected' : 'Disconnected'}
                  dot
                />
                {memoryData.bank_id && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-mono text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Bank: {memoryData.bank_id}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {hindsightStatus?.message ||
                  'Displaying actual stored Hindsight records for the selected customer.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadMemories}
              disabled={isLoading || !activeCustomer}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              />
              Refresh Memories
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Settings
            </button>
          </div>
        </div>
      </section>

      {!activeCustomer ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No customers registered yet
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Register a customer (or register <code className="font-mono">CUST-WIFI-DEMO-20261217</code>) in Customer Profiles to explore Hindsight memories.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="mt-5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-700"
          >
            Go to Customer Profiles
          </button>
        </section>
      ) : (
        <>
          {/* Summary Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                filter: 'All',
                label: 'Total Stored Memories',
                count: counts.total,
                icon: Database,
                color:
                  'text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:text-indigo-400',
              },
              {
                filter: 'Worked',
                label: 'Confirmed Worked',
                count: counts.worked,
                icon: CheckCircle2,
                color:
                  'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400',
              },
              {
                filter: 'Failed',
                label: 'Confirmed Failed',
                count: counts.failed,
                icon: XCircle,
                color:
                  'text-rose-600 bg-rose-50 dark:bg-rose-500/10 dark:text-rose-400',
              },
              {
                filter: 'observation',
                label: 'Synthesized Observations',
                count: counts.observations,
                icon: BrainCircuit,
                color:
                  'text-violet-600 bg-violet-50 dark:bg-violet-500/10 dark:text-violet-400',
              },
            ].map((card) => {
              const Icon = card.icon
              const active = selectedFilter === card.filter
              return (
                <button
                  key={card.filter}
                  type="button"
                  onClick={() =>
                    setSelectedFilter(
                      active && card.filter !== 'All' ? 'All' : card.filter,
                    )
                  }
                  className={`rounded-2xl border p-4 text-left transition-all ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500/30 dark:border-indigo-500 dark:bg-indigo-500/10'
                      : 'border-slate-200/90 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.color}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {card.count}
                    </span>
                  </div>
                  <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {card.label}
                  </p>
                </button>
              )
            })}
          </section>

          {/* Search, Customer Selector & Timeline */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search retrieved Hindsight records by text, context, or tag..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Customer:</span>
                </div>

                <select
                  value={activeCustomer.id}
                  onChange={(e) => onSelectCustomer(e.target.value)}
                  aria-label="Select customer memory bank"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.id})
                    </option>
                  ))}
                </select>

                <select
                  value={selectedFilter}
                  onChange={(e) => setSelectedFilter(e.target.value)}
                  aria-label="Filter memories"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {FILTER_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setViewMode('timeline')}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      viewMode === 'timeline'
                        ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Timeline
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Cards
                  </button>
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Failed to load Hindsight memories</p>
                  <p className="mt-0.5">{error}</p>
                </div>
              </div>
            )}

            {isLoading ? (
              <div className="mt-8 rounded-xl border border-dashed border-slate-200 py-12 text-center dark:border-slate-800">
                <RefreshCw className="mx-auto h-7 w-7 animate-spin text-indigo-500" />
                <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Retrieving stored memories from Hindsight Cloud...
                </p>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="mt-8 rounded-xl border border-dashed border-slate-200 py-12 text-center dark:border-slate-800">
                <BrainCircuit className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                  No Hindsight memories found for {activeCustomer.name}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Start a conversation in AI Support Chat with Memory ON or record Worked/Failed feedback to store real memories here.
                </p>
              </div>
            ) : viewMode === 'timeline' ? (
              <div className="mt-6 relative pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-slate-200 dark:before:bg-slate-800 space-y-5">
                {filteredItems.map((item) => {
                  const outcome = detectOutcome(item)
                  return (
                    <div key={item.id} className="relative">
                      <span className="absolute -left-[22px] top-4 h-3 w-3 rounded-full border-2 border-white bg-indigo-600 dark:border-slate-900" />
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 transition-colors hover:border-indigo-200 dark:border-slate-800 dark:bg-slate-800/40">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-mono font-medium text-indigo-600 dark:text-indigo-400">
                              {item.id}
                            </span>
                            {item.fact_type && <StatusBadge label={item.fact_type} />}
                            {outcome && <StatusBadge label={outcome} />}
                            {item.context && (
                              <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[11px] font-mono text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                                {item.context}
                              </span>
                            )}
                          </div>
                          <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                            <Clock className="h-3.5 w-3.5" />
                            {formatTimestamp(item.timestamp)}
                          </span>
                        </div>

                        <p className="mt-2.5 text-sm leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-line">
                          {item.text}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {item.document_id && <span>Doc: {item.document_id}</span>}
                          {(item.tags || []).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredItems.map((item) => {
                  const outcome = detectOutcome(item)
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 transition-all hover:border-indigo-200 hover:shadow-xs dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {item.fact_type && <StatusBadge label={item.fact_type} />}
                          {outcome && <StatusBadge label={outcome} />}
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatTimestamp(item.timestamp)}
                        </span>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-line">
                        {item.text}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-500 dark:border-slate-700/60 dark:text-slate-400">
                        <span className="font-mono">{item.id}</span>
                        {item.context && <span>{item.context}</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
