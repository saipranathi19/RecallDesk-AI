import { useCallback, useEffect, useState } from 'react'
import {
  MessageSquare,
  CheckCircle2,
  BrainCircuit,
  TrendingUp,
  ArrowRight,
  GitCompare,
  Sparkles,
  Clock,
  Users,
  RefreshCw,
  AlertCircle,
  Database,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { StatCard } from '../components/common/StatCard'
import { StatusBadge } from '../components/common/StatusBadge'
import { fetchDashboard } from '../services/api'

function formatShortDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toLocaleString()
}

export function DashboardPage({
  customers,
  onNavigate,
  onOpenCustomerChat,
  onOpenCustomerProfile,
  onReopenConversation,
}) {
  const [dashboard, setDashboard] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadDashboard = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await fetchDashboard()
      setDashboard(data)
    } catch (err) {
      setError(err?.message || 'Unable to load dashboard statistics.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    const run = async () => {
      try {
        const data = await fetchDashboard()
        if (active) {
          setDashboard(data)
          setError(null)
        }
      } catch (err) {
        if (active) {
          setError(err?.message || 'Unable to load dashboard statistics.')
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }
    run()
    return () => {
      active = false
    }
  }, [])

  const stats = dashboard?.stats || {}
  const analyticsSeries = dashboard?.daily_analytics || []
  const recentInteractions = dashboard?.recent_interactions || []
  const recentSolutions = dashboard?.recent_solutions || []

  const memoriesValue =
    stats.memories_available === false
      ? 'Unavailable'
      : typeof stats.memories_stored === 'number'
        ? stats.memories_stored.toLocaleString()
        : isLoading
          ? '...'
          : '0'

  const resolutionRateValue =
    typeof stats.resolution_rate === 'number'
      ? `${stats.resolution_rate}%`
      : stats.total_tickets === 0
        ? '—'
        : isLoading
          ? '...'
          : '0%'

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 border border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/30">
                <Sparkles className="h-3.5 w-3.5" />
                RecallDesk AI Workspace
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Database className="h-3 w-3" />
                Live SQLite + Hindsight Metrics
              </span>
            </div>
            <h2 className="mt-3 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Welcome back. Support that remembers. Intelligence that improves.
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              All metrics below are computed directly from your SQLite database and live Hindsight Cloud memory banks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadDashboard}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => onNavigate('comparison')}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <GitCompare className="h-4 w-4" />
              Compare Memory
            </button>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <MessageSquare className="h-4 w-4 text-indigo-500" />
              Open Support Chat
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Failed to load dashboard metrics</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* KPI Metrics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Conversations"
          value={
            typeof stats.total_conversations === 'number'
              ? stats.total_conversations.toLocaleString()
              : isLoading
                ? '...'
                : '0'
          }
          subtitle={`${stats.total_customers ?? customers.length} registered customer(s)`}
          icon={MessageSquare}
          accentClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400"
        />
        <StatCard
          title="Resolved Tickets"
          value={
            typeof stats.resolved_tickets === 'number'
              ? stats.resolved_tickets.toLocaleString()
              : isLoading
                ? '...'
                : '0'
          }
          subtitle={`${stats.open_tickets ?? 0} open · ${stats.pending_tickets ?? 0} pending`}
          icon={CheckCircle2}
          accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
        />
        <StatCard
          title="Memories Stored"
          value={memoriesValue}
          subtitle={
            stats.memories_available === false
              ? stats.memories_error || 'Hindsight Cloud unavailable'
              : 'Across registered Hindsight banks'
          }
          icon={BrainCircuit}
          accentClass="bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400"
          badge={
            stats.memories_available === false ? (
              <StatusBadge label="Disconnected" />
            ) : null
          }
        />
        <StatCard
          title="Resolution Rate"
          value={resolutionRateValue}
          subtitle={
            stats.total_tickets > 0
              ? `${stats.resolved_tickets} of ${stats.total_tickets} tickets resolved`
              : 'No tickets created yet'
          }
          icon={TrendingUp}
          accentClass="bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400"
        />
      </section>

      {/* Conversation Analytics Chart + Customers Snapshot */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Daily Conversation &amp; Resolution Analytics
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Actual SQLite counts over the last 7 days
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                Conversations
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Resolved Tickets
              </span>
            </div>
          </div>

          <div className="mt-6 h-72 w-full">
            {analyticsSeries.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                {isLoading ? 'Loading analytics...' : 'No activity recorded yet.'}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analyticsSeries}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#94a3b8"
                    strokeOpacity={0.2}
                  />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '0.75rem',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="conversations"
                    name="Conversations"
                    stroke="#6366f1"
                    strokeWidth={2}
                    fill="#6366f1"
                    fillOpacity={0.14}
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved Tickets"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="#10b981"
                    fillOpacity={0.1}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Registered Customers */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Customer Accounts ({stats.total_customers ?? customers.length})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Registered in SQLite
              </p>
            </div>
            <Users className="h-4 w-4 text-indigo-500" />
          </div>

          <div className="mt-4 flex-1 space-y-3">
            {customers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  No customers registered yet
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('customers')}
                  className="mt-3 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Add First Customer
                </button>
              </div>
            ) : (
              customers.slice(0, 4).map((customer) => {
                const initials = customer.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() || '')
                  .join('')
                return (
                  <div
                    key={customer.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-indigo-500/40"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenCustomerProfile(customer.id)}
                      className="flex items-center gap-3 min-w-0 text-left"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                        {initials || 'C'}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {customer.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {customer.company || customer.email || customer.id}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCustomerChat(customer.id)}
                      className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-indigo-300"
                    >
                      Chat
                    </button>
                  </div>
                )
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="mt-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            Manage all customers
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Recent Interactions & Confirmed Solutions */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent conversations */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Interactions
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Open chat
            </button>
          </div>

          {recentInteractions.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800">
              No support conversations saved yet. Start a chat to record interactions.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {recentInteractions.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onReopenConversation(conv.customer_id, conv.id)}
                  className="flex w-full items-start justify-between gap-4 py-3.5 text-left first:pt-1 last:pb-0 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 rounded-lg px-2 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                        {conv.customer_name}
                      </span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-500">
                        {conv.message_count} message(s)
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-slate-900 dark:text-white">
                      {conv.title}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="h-3 w-3" />
                      {formatShortDate(conv.updated_at)}
                    </p>
                  </div>
                  <StatusBadge label={conv.use_memory ? 'Active' : 'Stateless'} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Confirmed Successful & Failed Solutions */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Confirmed Solutions Feedback
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {stats.worked_solutions ?? 0} worked · {stats.failed_solutions ?? 0} failed
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('memories')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Memory explorer
            </button>
          </div>

          {recentSolutions.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800">
              No solution feedback confirmed yet. Mark an AI reply as Worked or Failed in Support Chat.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {recentSolutions.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white line-clamp-1">
                        {item.problem}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {item.solution}
                      </p>
                    </div>
                    <StatusBadge label={item.outcome} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {item.customer_name} ({item.customer_id})
                    </span>
                    <span>{formatShortDate(item.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
