import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Send,
  Plus,
  BrainCircuit,
  ThumbsUp,
  ThumbsDown,
  CheckCircle2,
  XCircle,
  Sparkles,
  User,
  Bot,
  AlertCircle,
  Cpu,
  RefreshCw,
  AlertTriangle,
  History,
  Trash2,
} from 'lucide-react'
import { StatusBadge } from '../components/common/StatusBadge'
import { ConfirmModal } from '../components/common/ConfirmModal'
import { MarkdownRenderer } from '../components/common/MarkdownRenderer'
import {
  deleteConversation,
  fetchConversationDetail,
  fetchConversations,
  fetchCustomerMemories,
  sendChatMessage,
  submitSolutionFeedback,
} from '../services/api'

const QUICK_PROMPTS = [
  'My home Wi-Fi keeps dropping every few minutes on my laptop. What should I try?',
  'Our webhook endpoint behind Cloudflare is returning 401 signature errors. How should we debug this?',
  'Our analysts are seeing intermittent 401 SSO login errors. What steps should we take?',
]

function classifyMemoryOutcome(item) {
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

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function SupportChatPage({
  customers,
  selectedCustomerId,
  onSelectCustomer,
  activeConversationId,
  onSelectConversationId,
  onNavigateCustomers,
  groqStatus,
  hindsightStatus,
}) {
  const [memoryEnabled, setMemoryEnabled] = useState(true)
  const [inputValue, setInputValue] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [chatError, setChatError] = useState(null)
  const [memoryWarning, setMemoryWarning] = useState(null)
  const [feedbackError, setFeedbackError] = useState(null)
  const [savingFeedbackId, setSavingFeedbackId] = useState(null)

  const [conversationList, setConversationList] = useState([])
  const [messages, setMessages] = useState([])
  const [isLoadingChat, setIsLoadingChat] = useState(false)

  const [customerMemories, setCustomerMemories] = useState([])
  const [isLoadingMemories, setIsLoadingMemories] = useState(false)
  const [memoriesFetchError, setMemoriesFetchError] = useState(null)

  const [deleteTargetConv, setDeleteTargetConv] = useState(null)
  const [isDeletingConv, setIsDeletingConv] = useState(false)

  const messagesEndRef = useRef(null)
  const requestSeqRef = useRef(0)
  const pendingConvIdRef = useRef(null)

  const activeCustomer =
    customers.find((c) => c.id === selectedCustomerId) || customers[0] || null
  const activeCustomerId = activeCustomer?.id || null

  const loadMemories = useCallback(async (cid, expectedSeq = requestSeqRef.current) => {
    if (!cid) return
    setIsLoadingMemories(true)
    setMemoriesFetchError(null)
    try {
      const data = await fetchCustomerMemories(cid)
      if (expectedSeq === requestSeqRef.current) {
        setCustomerMemories(data.items || [])
      }
    } catch (err) {
      if (expectedSeq === requestSeqRef.current) {
        setCustomerMemories([])
        setMemoriesFetchError(
          err?.message || 'Unable to load customer memories from Hindsight.',
        )
      }
    } finally {
      if (expectedSeq === requestSeqRef.current) {
        setIsLoadingMemories(false)
      }
    }
  }, [])

  // Load conversations & Hindsight memories when active customer changes
  useEffect(() => {
    if (!activeCustomerId) return
    const seq = ++requestSeqRef.current
    pendingConvIdRef.current = null
    let active = true

    const run = async () => {
      const [convRes, memRes] = await Promise.allSettled([
        fetchConversations(activeCustomerId),
        fetchCustomerMemories(activeCustomerId),
      ])

      if (!active || seq !== requestSeqRef.current) return

      if (convRes.status === 'fulfilled') {
        const items = convRes.value.items || []
        setConversationList(items)
        if (items.length > 0) {
          const targetId =
            activeConversationId && items.some((c) => c.id === activeConversationId)
              ? activeConversationId
              : items[0].id
          if (targetId !== activeConversationId) {
            onSelectConversationId(targetId)
          }
          try {
            const detail = await fetchConversationDetail(targetId)
            if (active && seq === requestSeqRef.current) {
              setMessages(detail.messages || [])
            }
          } catch (err) {
            if (active && seq === requestSeqRef.current) {
              setChatError(err?.message || 'Failed to load chat history.')
            }
          }
        } else {
          setMessages([])
        }
      } else {
        setConversationList([])
        setMessages([])
      }

      if (memRes.status === 'fulfilled') {
        setCustomerMemories(memRes.value.items || [])
        setMemoriesFetchError(null)
      } else {
        setCustomerMemories([])
        setMemoriesFetchError(
          memRes.reason?.message ||
            'Unable to load customer memories from Hindsight.',
        )
      }
    }

    run()
    return () => {
      active = false
    }
    // Intentionally keyed on activeCustomerId only so creating/switching conversations does not refetch or wipe optimistic messages
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCustomerId])

  // Sync messages when reopening an existing conversation from outside (e.g. Dashboard/Profiles)
  useEffect(() => {
    if (!activeCustomerId || !activeConversationId) return
    if (pendingConvIdRef.current === activeConversationId) return
    if (!conversationList.some((c) => c.id === activeConversationId)) return

    const seq = requestSeqRef.current
    let active = true
    const run = async () => {
      try {
        const detail = await fetchConversationDetail(activeConversationId)
        if (active && seq === requestSeqRef.current) {
          setMessages(detail.messages || [])
        }
      } catch (err) {
        if (active && seq === requestSeqRef.current) {
          setChatError(err?.message || 'Unable to load selected conversation.')
        }
      }
    }
    run()
    return () => {
      active = false
    }
  }, [activeConversationId, activeCustomerId, conversationList])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, isSending])

  const handleOpenConversation = async (convId) => {
    const seq = requestSeqRef.current
    pendingConvIdRef.current = null
    setChatError(null)
    setMemoryWarning(null)
    setFeedbackError(null)
    setIsLoadingChat(true)
    onSelectConversationId(convId)
    try {
      const detail = await fetchConversationDetail(convId)
      if (seq === requestSeqRef.current) {
        setMessages(detail.messages || [])
      }
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setChatError(err?.message || 'Unable to load selected conversation.')
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoadingChat(false)
      }
    }
  }

  const handleNewConversation = () => {
    if (!activeCustomer || isSending) return
    const newConvId = `conv-${activeCustomer.id.toLowerCase()}-${Math.random().toString(16).slice(2, 10)}`
    pendingConvIdRef.current = newConvId
    setChatError(null)
    setMemoryWarning(null)
    setFeedbackError(null)
    setInputValue('')
    setMessages([])
    onSelectConversationId(newConvId)
  }

  const handleConfirmDeleteConversation = async () => {
    if (!deleteTargetConv || !activeCustomer) return
    const seq = requestSeqRef.current
    setIsDeletingConv(true)
    try {
      await deleteConversation(deleteTargetConv.id)
      const convRes = await fetchConversations(activeCustomer.id)
      if (seq !== requestSeqRef.current) return
      const remaining = convRes.items || []
      setConversationList(remaining)
      if (activeConversationId === deleteTargetConv.id) {
        if (remaining.length > 0) {
          await handleOpenConversation(remaining[0].id)
        } else {
          pendingConvIdRef.current = null
          onSelectConversationId(null)
          setMessages([])
        }
      }
      setDeleteTargetConv(null)
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setChatError(err?.message || 'Failed to delete conversation.')
      }
      setDeleteTargetConv(null)
    } finally {
      setIsDeletingConv(false)
    }
  }

  const submitMessage = async (rawText, retryTempId = null) => {
    const trimmed = rawText.trim()
    if (!trimmed || isSending || !activeCustomer) return

    const seq = requestSeqRef.current
    const customerIdSnapshot = activeCustomer.id
    const memorySnapshot = memoryEnabled

    setChatError(null)
    setMemoryWarning(null)
    setFeedbackError(null)

    let targetConvId = activeConversationId
    const isUnsavedConv =
      !targetConvId || !conversationList.some((c) => c.id === targetConvId)
    if (!targetConvId) {
      targetConvId = `conv-${customerIdSnapshot.toLowerCase()}-${Math.random().toString(16).slice(2, 10)}`
    }
    if (isUnsavedConv) {
      pendingConvIdRef.current = targetConvId
      onSelectConversationId(targetConvId)
    }

    const tempId = retryTempId || `temp-${Date.now()}`
    const tempUserMsg = {
      id: tempId,
      role: 'user',
      created_at: new Date().toISOString(),
      content: trimmed,
      status: 'sending',
      errorMessage: null,
    }

    if (retryTempId) {
      setMessages((prev) =>
        prev.map((m) => (m.id === retryTempId ? tempUserMsg : m)),
      )
    } else {
      setMessages((prev) => [...prev, tempUserMsg])
      setInputValue('')
    }
    setIsSending(true)

    try {
      const response = await sendChatMessage({
        customerId: customerIdSnapshot,
        message: trimmed,
        conversationId: targetConvId,
        useMemory: memorySnapshot,
      })

      if (seq !== requestSeqRef.current) return

      pendingConvIdRef.current = null
      if (response.memory_error) {
        setMemoryWarning(response.memory_error)
      }

      const [detail, convRes] = await Promise.all([
        fetchConversationDetail(targetConvId),
        fetchConversations(customerIdSnapshot),
      ])

      if (seq !== requestSeqRef.current) return

      setMessages(detail.messages || [])
      setConversationList(convRes.items || [])

      if (memorySnapshot && response.memory_stored) {
        loadMemories(customerIdSnapshot, seq)
      }
    } catch (err) {
      if (seq !== requestSeqRef.current) return
      const errMsg = err?.message || 'Failed to get a response from the backend.'
      setChatError(errMsg)
      if (isUnsavedConv) {
        pendingConvIdRef.current = null
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId
            ? { ...m, status: 'failed', errorMessage: errMsg }
            : m,
        ),
      )
    } finally {
      if (seq === requestSeqRef.current) {
        setIsSending(false)
      }
    }
  }

  const handleDismissFailedMessage = (tempId) => {
    setMessages((prev) => prev.filter((m) => m.id !== tempId))
    setChatError(null)
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    submitMessage(inputValue)
  }

  const handleMessageFeedback = async (msg, index, outcome) => {
    if (savingFeedbackId || msg.feedback || !activeCustomer) return
    const seq = requestSeqRef.current
    setFeedbackError(null)
    setSavingFeedbackId(msg.id)

    const prevUserMessage =
      messages
        .slice(0, index)
        .reverse()
        .find((m) => m.role === 'user')?.content || 'Customer support issue'

    try {
      await submitSolutionFeedback({
        customerId: activeCustomer.id,
        problem: prevUserMessage,
        solution: msg.content,
        outcome,
        conversationId: activeConversationId,
        messageId: typeof msg.id === 'number' ? msg.id : null,
      })

      if (seq !== requestSeqRef.current) return
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, feedback: outcome } : m)),
      )
      loadMemories(activeCustomer.id, seq)
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setFeedbackError(
          err?.message || 'Failed to record feedback in Hindsight Cloud.',
        )
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setSavingFeedbackId(null)
      }
    }
  }

  if (!activeCustomer) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          No Customers Registered Yet
        </h2>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          Add a customer profile first so support conversations, tickets, and Hindsight memories stay organized per customer.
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

  const workedMemories = customerMemories.filter(
    (m) => classifyMemoryOutcome(m) === 'Worked',
  )
  const failedMemories = customerMemories.filter(
    (m) => classifyMemoryOutcome(m) === 'Failed',
  )
  const otherMemories = customerMemories.filter(
    (m) => classifyMemoryOutcome(m) === null,
  )

  const latestRecalled =
    [...messages]
      .reverse()
      .find((m) => m.role === 'assistant')?.recalled_memories || []

  const isGroqConnected = groqStatus?.connected
  const isHindsightConnected = hindsightStatus?.connected

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left/Center Chat Interface */}
      <section className="xl:col-span-8 flex h-[calc(100vh-9.5rem)] min-h-[580px] flex-col rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
        {/* Chat toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-3.5 sm:px-6 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              id="chat-customer-select"
              aria-label="Select Customer"
              value={activeCustomer.id}
              onChange={(e) => {
                requestSeqRef.current += 1
                pendingConvIdRef.current = null
                setIsSending(false)
                setChatError(null)
                setMemoryWarning(null)
                setFeedbackError(null)
                setConversationList([])
                setMessages([])
                setCustomerMemories([])
                setMemoriesFetchError(null)
                onSelectConversationId(null)
                onSelectCustomer(e.target.value)
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleNewConversation}
              disabled={isSending}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              New Conversation
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                isGroqConnected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              {isGroqConnected ? 'Groq Live' : 'Groq Offline'}
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={memoryEnabled}
              onClick={() => setMemoryEnabled((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                memoryEnabled
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              <BrainCircuit className="h-3.5 w-3.5" />
              <span>Memory {memoryEnabled ? 'ON' : 'OFF'}</span>
              <span
                className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                  memoryEnabled
                    ? 'bg-indigo-600'
                    : 'bg-slate-400 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full bg-white transition-transform ${
                    memoryEnabled ? 'translate-x-3' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Saved Conversations Strip (reopen previous threads from SQLite) */}
        {conversationList.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200/70 bg-slate-50/70 px-4 py-2 dark:border-slate-800 dark:bg-slate-950/60">
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <History className="h-3.5 w-3.5" />
              Saved Chats:
            </span>
            {conversationList.map((conv) => {
              const isSelected = conv.id === activeConversationId
              return (
                <div
                  key={conv.id}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-lg border pl-2.5 pr-1 py-1 text-xs transition-colors ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenConversation(conv.id)}
                    className="max-w-[160px] truncate font-medium"
                    title={conv.title}
                  >
                    {conv.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetConv(conv)}
                    className="rounded p-0.5 text-slate-400 hover:text-rose-600"
                    aria-label={`Delete conversation ${conv.title}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-5 sm:px-6 bg-slate-50/50 dark:bg-slate-950/40">
          {isLoadingChat ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              <RefreshCw className="mr-2 h-4 w-4 animate-spin text-indigo-500" />
              Loading conversation from SQLite...
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto max-w-xl rounded-2xl border border-slate-200/90 bg-white p-6 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900 my-6">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                Support Session for {activeCustomer.name}
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {memoryEnabled
                  ? `Hindsight Memory is ON (${activeCustomer.id}). Messages are saved in SQLite while Hindsight provides long-term customer memory.`
                  : 'Memory is OFF. Hindsight is bypassed and previous separate conversations are never used.'}
              </p>

              <div className="mt-5 space-y-2 text-left">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Try a support question
                </p>
                {QUICK_PROMPTS.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSending}
                    onClick={() => submitMessage(prompt)}
                    className="block w-full rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-left text-xs text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300 dark:hover:border-indigo-500/40"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === 'user'
              const isSavingThis = savingFeedbackId === msg.id
              const recalledList = msg.recalled_memories || []
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${
                    isUser ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-semibold ${
                      isUser
                        ? 'bg-slate-900 text-white dark:bg-slate-700'
                        : 'bg-indigo-600 text-white'
                    }`}
                  >
                    {isUser ? (
                      <User className="h-4 w-4" />
                    ) : (
                      <Bot className="h-4 w-4" />
                    )}
                  </div>

                  <div
                    className={`max-w-[82%] space-y-2 ${
                      isUser ? 'items-end text-right' : 'items-start text-left'
                    }`}
                  >
                    <div
                      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                        isUser
                          ? 'bg-indigo-600 text-white rounded-tr-sm text-left'
                          : 'border border-slate-200 bg-white text-slate-800 rounded-tl-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {!isUser && (
                        <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-medium">
                          <span className="text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                            <Sparkles className="h-3 w-3" />
                            RecallDesk AI · Groq
                          </span>
                          {msg.model && (
                            <>
                              <span className="text-slate-300 dark:text-slate-700">
                                •
                              </span>
                              <span className="font-mono text-slate-500 dark:text-slate-400">
                                {msg.model}
                              </span>
                            </>
                          )}
                          <span className="text-slate-300 dark:text-slate-700">
                            •
                          </span>
                          <span
                            className={
                              msg.used_memory
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-400'
                            }
                          >
                            {msg.used_memory
                              ? `Hindsight (${recalledList.length} recalled)`
                              : 'No Memory Used'}
                          </span>
                        </div>
                      )}
                      <MarkdownRenderer content={msg.content} inverse={isUser} />
                    </div>

                    {!isUser && (
                      <div className="flex flex-wrap items-center gap-2 px-1">
                        <span className="text-[11px] text-slate-400">
                          {formatTime(msg.created_at)}
                        </span>
                        <span className="text-[11px] text-slate-400">·</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Confirm solution:
                        </span>
                        <button
                          type="button"
                          disabled={Boolean(savingFeedbackId) || Boolean(msg.feedback)}
                          onClick={() => handleMessageFeedback(msg, idx, 'Worked')}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                            msg.feedback === 'Worked'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" />
                          {isSavingThis ? 'Saving...' : 'Worked'}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(savingFeedbackId) || Boolean(msg.feedback)}
                          onClick={() => handleMessageFeedback(msg, idx, 'Failed')}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                            msg.feedback === 'Failed'
                              ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          <ThumbsDown className="h-3 w-3" />
                          {isSavingThis ? 'Saving...' : 'Failed'}
                        </button>
                        {msg.feedback && (
                          <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                            Saved: {msg.feedback}
                          </span>
                        )}
                      </div>
                    )}
                    {isUser && (
                      <div className="flex items-center justify-end gap-2 px-1">
                        {msg.status === 'failed' ? (
                          <>
                            <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                              Failed to send
                            </span>
                            <button
                              type="button"
                              disabled={isSending}
                              onClick={() => submitMessage(msg.content, msg.id)}
                              className="rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300"
                            >
                              Retry
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDismissFailedMessage(msg.id)}
                              className="text-[11px] text-slate-400 hover:text-slate-600"
                            >
                              Dismiss
                            </button>
                          </>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {formatTime(msg.created_at)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })
          )}

          {/* Typing indicator */}
          {isSending && (
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500" />
                  <span className="ml-2 text-xs text-slate-400">
                    {memoryEnabled
                      ? 'Recalling Hindsight memories & generating Groq reply...'
                      : 'Waiting for Groq response...'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {memoryWarning && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Hindsight Memory Notice</p>
                <p className="mt-0.5">{memoryWarning}</p>
              </div>
            </div>
          )}

          {feedbackError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Could not save feedback</p>
                <p className="mt-0.5">{feedbackError}</p>
              </div>
            </div>
          )}

          {chatError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Unable to generate AI response</p>
                <p className="mt-0.5">{chatError}</p>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Message composer */}
        <form
          onSubmit={handleFormSubmit}
          className="border-t border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-end gap-3">
            <textarea
              rows={2}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  submitMessage(inputValue)
                }
              }}
              placeholder={`Ask a support question for ${activeCustomer.name}... (Press Enter to send)`}
              className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isSending}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </form>
      </section>

      {/* Right-side Real Hindsight Memory Context Panel */}
      <aside className="xl:col-span-4 space-y-4">
        <div
          className={`rounded-2xl border p-5 shadow-xs transition-opacity ${
            memoryEnabled
              ? 'border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900'
              : 'border-dashed border-slate-300 bg-slate-50/80 opacity-75 dark:border-slate-700 dark:bg-slate-900/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Hindsight Memory Bank
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <StatusBadge
                label={isHindsightConnected ? 'Connected' : 'Disconnected'}
                dot
              />
              <button
                type="button"
                onClick={() => loadMemories(activeCustomer.id)}
                disabled={isLoadingMemories}
                title="Refresh customer memories from Hindsight"
                aria-label="Refresh customer memories"
                className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:text-indigo-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoadingMemories ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>

          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {memoryEnabled
              ? `Live Hindsight memory bank for ${activeCustomer.name} (${activeCustomer.id}).`
              : 'Memory toggle is OFF. Hindsight recall and retain are bypassed for this chat.'}
          </p>

          {memoriesFetchError && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {memoriesFetchError}
            </div>
          )}

          {latestRecalled.length > 0 && (
            <div className="mt-5">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                <Sparkles className="h-3.5 w-3.5" />
                Recalled For Latest Reply ({latestRecalled.length})
              </h4>
              <div className="mt-2 space-y-2">
                {latestRecalled.slice(0, 4).map((mem) => (
                  <div
                    key={mem.id}
                    className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3 text-xs dark:border-indigo-500/30 dark:bg-indigo-950/30"
                  >
                    <p className="text-slate-800 dark:text-slate-200">
                      {mem.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              Confirmed Successful Solutions ({workedMemories.length})
            </h4>
            <div className="mt-2.5 space-y-2">
              {workedMemories.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No confirmed working solutions stored yet.
                </p>
              ) : (
                workedMemories.slice(0, 4).map((mem) => (
                  <div
                    key={mem.id}
                    className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/5"
                  >
                    <p className="text-xs text-slate-800 dark:text-slate-200">
                      {mem.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-5">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <XCircle className="h-3.5 w-3.5 text-rose-500" />
              Confirmed Failed Solutions ({failedMemories.length})
            </h4>
            <div className="mt-2.5 space-y-2">
              {failedMemories.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No failed solutions recorded yet.
                </p>
              ) : (
                failedMemories.slice(0, 4).map((mem) => (
                  <div
                    key={mem.id}
                    className="rounded-xl border border-rose-200/70 bg-rose-50/50 p-3 dark:border-rose-500/20 dark:bg-rose-500/5"
                  >
                    <p className="text-xs text-slate-800 dark:text-slate-200">
                      {mem.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-5">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <BrainCircuit className="h-3.5 w-3.5 text-violet-500" />
              Stored Facts &amp; Complaints ({otherMemories.length})
            </h4>
            <div className="mt-2.5 space-y-2">
              {isLoadingMemories ? (
                <p className="text-xs text-slate-400">Loading Hindsight memories...</p>
              ) : otherMemories.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No other stored facts for this customer yet.
                </p>
              ) : (
                otherMemories.slice(0, 5).map((mem) => (
                  <div
                    key={mem.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60"
                  >
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      {mem.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </aside>

      <ConfirmModal
        open={Boolean(deleteTargetConv)}
        title="Delete Saved Conversation"
        message={`Delete conversation "${deleteTargetConv?.title}" from SQLite history? Persistent Hindsight memories for this customer will remain intact.`}
        confirmLabel="Delete Conversation"
        isBusy={isDeletingConv}
        onConfirm={handleConfirmDeleteConversation}
        onCancel={() => setDeleteTargetConv(null)}
      />
    </div>
  )
}
