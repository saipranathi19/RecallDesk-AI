import { Database } from 'lucide-react'

export function DemoBadge({ label = 'Demo Data', className = '' }) {
  return (
    <span
      title="Sample demonstration data — will be replaced by live FastAPI, SQLite, Groq, and Hindsight Cloud calls."
      className={`inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 ${className}`}
    >
      <Database className="h-3 w-3 shrink-0" />
      {label}
    </span>
  )
}
