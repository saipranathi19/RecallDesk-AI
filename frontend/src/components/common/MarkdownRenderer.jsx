import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

/**
 * Safe Markdown renderer using react-markdown + remark-gfm.
 * Raw HTML rendering is intentionally disabled.
 */
export function MarkdownRenderer({ content, inverse = false, className = '' }) {
  const textBase = inverse
    ? 'text-white'
    : 'text-slate-800 dark:text-slate-100'
  const mutedText = inverse
    ? 'text-indigo-100'
    : 'text-slate-600 dark:text-slate-300'
  const codeInline = inverse
    ? 'bg-indigo-700/80 text-white'
    : 'bg-slate-100 text-indigo-700 dark:bg-slate-800 dark:text-indigo-300'
  const codeBlock = inverse
    ? 'bg-indigo-950/80 text-indigo-50 border-indigo-400/30'
    : 'bg-slate-900 text-slate-100 border-slate-800 dark:bg-slate-950'

  return (
    <div className={`text-sm leading-relaxed space-y-2.5 ${textBase} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          h1: ({ children }) => (
            <h1 className="text-base font-bold tracking-tight mt-3 first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-sm font-bold tracking-tight mt-3 first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-sm font-semibold mt-2.5 first:mt-0">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="text-xs font-semibold uppercase tracking-wide mt-2 first:mt-0">
              {children}
            </h4>
          ),
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          strong: ({ children }) => (
            <strong className="font-semibold">{children}</strong>
          ),
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote
              className={`border-l-2 pl-3 italic ${
                inverse
                  ? 'border-indigo-300 text-indigo-100'
                  : 'border-indigo-400 text-slate-600 dark:text-slate-300'
              }`}
            >
              {children}
            </blockquote>
          ),
          hr: () => (
            <hr
              className={
                inverse
                  ? 'border-indigo-400/30 my-2'
                  : 'border-slate-200 dark:border-slate-800 my-2'
              }
            />
          ),
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
              <table className="w-full border-collapse text-left text-xs">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-100/90 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {children}
            </thead>
          ),
          tr: ({ children }) => (
            <tr className="border-b border-slate-200/80 last:border-b-0 dark:border-slate-700/80">
              {children}
            </tr>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 font-semibold">{children}</th>
          ),
          td: ({ children }) => (
            <td className={`px-3 py-2 align-top ${mutedText}`}>{children}</td>
          ),
          pre: ({ children }) => (
            <pre
              className={`my-2 overflow-x-auto rounded-xl border p-3 font-mono text-xs leading-relaxed ${codeBlock}`}
            >
              {children}
            </pre>
          ),
          code: ({ className: codeClassName, children }) => {
            const isBlock = Boolean(codeClassName)
            if (isBlock) {
              return <code className="font-mono text-xs">{children}</code>
            }
            return (
              <code
                className={`rounded-md px-1.5 py-0.5 font-mono text-[12px] ${codeInline}`}
              >
                {children}
              </code>
            )
          },
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-indigo-400 underline-offset-2 hover:text-indigo-500"
            >
              {children}
            </a>
          ),
        }}
      >
        {content || ''}
      </ReactMarkdown>
    </div>
  )
}
