import { Menu, Moon, RefreshCw, Sun } from 'lucide-react'

const PAGE_TITLES = {
  dashboard: {
    title: 'Overview Dashboard',
    subtitle: 'Support that remembers. Intelligence that improves.',
  },
  chat: {
    title: 'AI Support Chat',
    subtitle: 'Live Groq support workspace with SQLite history and Hindsight memory',
  },
  memories: {
    title: 'Memory Explorer',
    subtitle: 'Actual stored customer memories retrieved from Hindsight Cloud',
  },
  comparison: {
    title: 'Memory Comparison',
    subtitle: 'Live side-by-side comparison: stateless Groq vs. Hindsight-backed Groq',
  },
  customers: {
    title: 'Customer Profiles',
    subtitle: 'Customer records, conversation history, tickets, and feedback',
  },
  tickets: {
    title: 'Ticket History',
    subtitle: 'Create, search, filter, and resolve customer support tickets',
  },
  settings: {
    title: 'System Settings',
    subtitle: 'Appearance, live FastAPI health check, Groq, and Hindsight Cloud status',
  },
}

export function Topbar({
  activePage,
  onOpenMobile,
  resolvedTheme,
  onToggleTheme,
  backendHealth,
  isCheckingHealth,
  onRefreshHealth,
  onNavigate,
}) {
  const meta = PAGE_TITLES[activePage] || PAGE_TITLES.dashboard
  const isBackendUp = backendHealth?.connected

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-lg dark:text-white">
            {meta.title}
          </h1>
          <p className="hidden truncate text-xs text-slate-500 sm:block dark:text-slate-400">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Live backend availability pill */}
        <div className="flex items-center rounded-full border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white"
            title="View backend health details in Settings"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isBackendUp ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
            />
            <span className="hidden md:inline">Backend:</span>
            <span>{isBackendUp ? 'Healthy' : 'Offline'}</span>
          </button>
          <button
            type="button"
            onClick={onRefreshHealth}
            disabled={isCheckingHealth}
            className="rounded-full p-1 text-slate-500 transition-colors hover:bg-white hover:text-indigo-600 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-indigo-300"
            title="Re-check /health endpoint"
            aria-label="Refresh backend health"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isCheckingHealth ? 'animate-spin' : ''}`}
            />
          </button>
        </div>

        {/* Theme toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
          aria-label="Toggle color theme"
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </div>
    </header>
  )
}
