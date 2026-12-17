import {
  LayoutDashboard,
  MessageSquare,
  BrainCircuit,
  GitCompare,
  Users,
  Ticket,
  Settings,
  X,
  Activity,
} from 'lucide-react'
import { RecallDeskLogo } from '../common/RecallDeskLogo'

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'chat', label: 'AI Support Chat', icon: MessageSquare },
  { id: 'memories', label: 'Memory Explorer', icon: BrainCircuit },
  { id: 'comparison', label: 'Memory Comparison', icon: GitCompare },
  { id: 'customers', label: 'Customer Profiles', icon: Users },
  { id: 'tickets', label: 'Ticket History', icon: Ticket },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function Sidebar({
  activePage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  backendHealth,
  hindsightStatus,
}) {
  const isBackendUp = backendHealth?.connected
  const isHindsightUp = hindsightStatus?.connected

  const navContent = (
    <div className="flex h-full flex-col bg-[#0B1120] text-slate-200 border-r border-slate-800/90">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800/80">
        <RecallDeskLogo />
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation items */}
      <nav className="flex-1 space-y-1 px-3 py-5 overflow-y-auto" aria-label="Main Navigation">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Workspace
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = activePage === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id)
                onCloseMobile()
              }}
              className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 group-hover:text-indigo-300'
                }`}
              />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Live system status footer */}
      <div className="border-t border-slate-800/80 p-4 space-y-2.5">
        <button
          type="button"
          onClick={() => {
            onNavigate('settings')
            onCloseMobile()
          }}
          className="w-full rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-left transition-colors hover:border-slate-700 hover:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Activity className="h-3.5 w-3.5 text-indigo-400" />
              FastAPI /health
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                isBackendUp ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isBackendUp ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              {isBackendUp ? 'Online' : 'Offline'}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>Hindsight Cloud</span>
            <span
              className={`inline-flex items-center gap-1.5 font-medium ${
                isHindsightUp ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isHindsightUp ? 'bg-emerald-400' : 'bg-slate-500'
                }`}
              />
              {isHindsightUp ? 'Connected' : 'Offline'}
            </span>
          </div>
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-68 max-w-[82vw]">
            {navContent}
          </aside>
        </div>
      )}
    </>
  )
}
