import {
  Sun,
  Moon,
  Monitor,
  Server,
  Cpu,
  BrainCircuit,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { StatusBadge } from '../components/common/StatusBadge'

function getGroqBadgeLabel(groqStatus) {
  if (!groqStatus) return 'Not Configured'
  if (groqStatus.connected && groqStatus.model_supported) return 'Connected'
  if (groqStatus.status === 'not_configured') return 'Not Configured'
  if (groqStatus.status === 'rate_limited') return 'Pending'
  return 'Disconnected'
}

function getHindsightBadgeLabel(hindsightStatus) {
  if (!hindsightStatus) return 'Not Configured'
  if (hindsightStatus.connected) return 'Connected'
  if (hindsightStatus.status === 'not_configured') return 'Not Configured'
  if (hindsightStatus.status === 'rate_limited') return 'Pending'
  return 'Disconnected'
}

export function SettingsPage({
  themePreference,
  onChangeTheme,
  backendHealth,
  isCheckingHealth,
  onRefreshHealth,
  groqStatus,
  isCheckingGroq,
  onRefreshGroq,
  hindsightStatus,
  isCheckingHindsight,
  onRefreshHindsight,
}) {
  const isBackendConnected = backendHealth?.connected
  const groqBadge = getGroqBadgeLabel(groqStatus)
  const hindsightBadge = getHindsightBadgeLabel(hindsightStatus)

  return (
    <div className="max-w-4xl space-y-6">
      {/* Appearance / Theme Selection */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Theme Selection
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Choose how RecallDesk AI appears across the dashboard.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              id: 'light',
              label: 'Light Mode',
              desc: 'Clean white & soft grey canvas',
              icon: Sun,
            },
            {
              id: 'dark',
              label: 'Dark Mode',
              desc: 'Low-glare navy & slate palette',
              icon: Moon,
            },
            {
              id: 'system',
              label: 'System Default',
              desc: 'Follows your OS preference',
              icon: Monitor,
            },
          ].map((option) => {
            const Icon = option.icon
            const selected = themePreference === option.id
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onChangeTheme(option.id)}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
                  selected
                    ? 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-600/30 dark:border-indigo-500 dark:bg-indigo-500/10'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    selected
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {option.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {option.desc}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Live Backend Connection Status (/health) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Backend Connection Status
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live health probe against FastAPI <code className="font-mono">/health</code>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <StatusBadge
              label={isBackendConnected ? 'Connected' : 'Disconnected'}
              dot
            />
            <button
              type="button"
              onClick={onRefreshHealth}
              disabled={isCheckingHealth}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isCheckingHealth ? 'animate-spin' : ''}`}
              />
              Test Connection
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Endpoint URL</span>
            <span className="font-mono text-slate-800 dark:text-slate-200">
              {backendHealth?.url || 'http://localhost:8000/health'}
            </span>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Last Checked</span>
            <span className="font-mono text-slate-800 dark:text-slate-200">
              {backendHealth?.checkedAt
                ? new Date(backendHealth.checkedAt).toLocaleTimeString()
                : 'Checking...'}
            </span>
          </div>
          {backendHealth?.data ? (
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400 block mb-1">
                Response Payload
              </span>
              <pre className="rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-emerald-400 overflow-x-auto">
                {JSON.stringify(backendHealth.data, null, 2)}
              </pre>
            </div>
          ) : (
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 text-rose-600 dark:text-rose-400">
              {backendHealth?.error || 'Backend server is not reachable.'}
            </div>
          )}
        </div>
      </section>

      {/* AI & Memory Integrations */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          External Service Integrations
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Groq API and Hindsight Cloud connectivity are verified live by the backend. Secret API keys remain server-side in <code className="font-mono">.env</code> and are never exposed here.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Live Groq status */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Cpu className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Groq API
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <StatusBadge label={groqBadge} dot />
                  <button
                    type="button"
                    onClick={onRefreshGroq}
                    disabled={isCheckingGroq}
                    title="Re-check Groq API status"
                    aria-label="Refresh Groq API status"
                    className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:text-indigo-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isCheckingGroq ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                {groqStatus?.message || 'Checking Groq API status...'}
              </p>

              {groqStatus?.model && (
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Configured Model</span>
                  <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                    {groqStatus.model}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200/70 bg-white px-3 py-2 text-[11px] dark:border-slate-700 dark:bg-slate-900">
              <span className="font-mono text-slate-600 dark:text-slate-300">
                GROQ_API_KEY
              </span>
              <span className="text-slate-400">
                {groqStatus?.configured ? 'Configured (hidden)' : 'Missing in .env'}
              </span>
            </div>
          </div>

          {/* Live Hindsight Cloud status */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <BrainCircuit className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Hindsight Cloud
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <StatusBadge label={hindsightBadge} dot />
                  <button
                    type="button"
                    onClick={onRefreshHindsight}
                    disabled={isCheckingHindsight}
                    title="Re-check Hindsight Cloud status"
                    aria-label="Refresh Hindsight Cloud status"
                    className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:text-indigo-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isCheckingHindsight ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                {hindsightStatus?.message || 'Checking Hindsight Cloud status...'}
              </p>

              {hindsightStatus?.base_url && (
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Base URL</span>
                  <span className="font-mono font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
                    {hindsightStatus.base_url}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200/70 bg-white px-3 py-2 text-[11px] dark:border-slate-700 dark:bg-slate-900">
              <span className="font-mono text-slate-600 dark:text-slate-300">
                HINDSIGHT_API_KEY
              </span>
              <span className="text-slate-400">
                {hindsightStatus?.configured ? 'Configured (hidden)' : 'Missing in .env'}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            Security policy: API credentials remain strictly inside backend <code className="font-mono">.env</code> and are never transmitted to or rendered in the browser.
          </span>
        </div>
      </section>
    </div>
  )
}
