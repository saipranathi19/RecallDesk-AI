/**
 * Original geometric brand mark for RecallDesk AI.
 * Combines a structured support desk frame with an inner memory recall loop.
 */
export function RecallDeskLogo({ showWordmark = true, compact = false, lightText = true }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 shadow-sm ring-1 ring-indigo-400/30">
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-5 w-5"
          aria-hidden="true"
        >
          {/* Outer support conversation frame */}
          <path
            d="M6 8.5C6 6.84315 7.34315 5.5 9 5.5H23C24.6569 5.5 26 6.84315 26 8.5V19.5C26 21.1569 24.6569 22.5 23 22.5H13.5L8.5 26.5V22.5H9C7.34315 22.5 6 21.1569 6 19.5V8.5Z"
            stroke="white"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Inner recall node & memory return arc */}
          <path
            d="M12.5 11.5C13.8 10.2 15.8 9.8 17.6 10.4C19.6 11.1 20.8 13.1 20.4 15.2C20 17.1 18.3 18.5 16.3 18.5C14.7 18.5 13.3 17.6 12.6 16.3"
            stroke="#C4B5FD"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="12.5" cy="11.5" r="1.5" fill="white" />
        </svg>
      </div>

      {showWordmark && (
        <div className="min-w-0">
          <div
            className={`text-sm font-semibold tracking-tight leading-none ${
              lightText ? 'text-white' : 'text-slate-900 dark:text-white'
            }`}
          >
            RecallDesk <span className="text-indigo-400">AI</span>
          </div>
          {!compact && (
            <p
              className={`mt-1 truncate text-[11px] leading-none ${
                lightText ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Support that remembers
            </p>
          )}
        </div>
      )}
    </div>
  )
}
