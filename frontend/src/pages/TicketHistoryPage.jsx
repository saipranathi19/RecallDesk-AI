import { useCallback, useEffect, useState } from 'react'
import {
  Search,
  Ticket,
  X,
  Clock,
  MessageSquare,
  Plus,
  Trash2,
  Save,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import { StatusBadge } from '../components/common/StatusBadge'
import { ConfirmModal } from '../components/common/ConfirmModal'
import {
  createTicket,
  deleteTicket,
  fetchTickets,
  updateTicket,
} from '../services/api'

const STATUS_FILTERS = ['All', 'Open', 'Pending', 'Resolved']
const PRIORITY_FILTERS = ['All', 'Urgent', 'High', 'Medium', 'Low']

function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString()
}

export function TicketHistoryPage({
  customers,
  onOpenCustomerChat,
  onNavigateCustomers,
}) {
  const [tickets, setTickets] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [selectedTicketId, setSelectedTicketId] = useState(null)

  // Detail edit state
  const [editStatus, setEditStatus] = useState('Open')
  const [editPriority, setEditPriority] = useState('Medium')
  const [editResolution, setEditResolution] = useState('')
  const [isUpdating, setIsUpdating] = useState(false)
  const [updateMsg, setUpdateMsg] = useState(null)

  // Create modal
  const [createOpen, setCreateOpen] = useState(false)
  const [newTicket, setNewTicket] = useState({
    customer_id: customers[0]?.id || '',
    subject: '',
    description: '',
    status: 'Open',
    priority: 'Medium',
    channel: 'Support Chat',
  })
  const [createError, setCreateError] = useState(null)
  const [isCreating, setIsCreating] = useState(false)

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const loadTickets = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await fetchTickets({
        search: searchQuery,
        status: statusFilter,
        priority: priorityFilter,
      })
      setTickets(data.items || [])
    } catch (err) {
      setError(err?.message || 'Unable to load tickets.')
    } finally {
      setIsLoading(false)
    }
  }, [searchQuery, statusFilter, priorityFilter])

  useEffect(() => {
    let active = true
    const run = async () => {
      try {
        const data = await fetchTickets({
          search: searchQuery,
          status: statusFilter,
          priority: priorityFilter,
        })
        if (active) {
          setTickets(data.items || [])
          setError(null)
        }
      } catch (err) {
        if (active) {
          setError(err?.message || 'Unable to load tickets.')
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
  }, [searchQuery, statusFilter, priorityFilter])

  const selectedTicket =
    tickets.find((t) => t.id === selectedTicketId) || null

  const selectTicket = (ticket) => {
    setSelectedTicketId(ticket.id)
    setEditStatus(ticket.status)
    setEditPriority(ticket.priority)
    setEditResolution(ticket.resolution_details || '')
    setUpdateMsg(null)
  }

  const handleOpenCreateModal = () => {
    setNewTicket({
      customer_id: customers[0]?.id || '',
      subject: '',
      description: '',
      status: 'Open',
      priority: 'Medium',
      channel: 'Support Chat',
    })
    setCreateError(null)
    setCreateOpen(true)
  }

  const handleCreateTicket = async (e) => {
    e.preventDefault()
    setCreateError(null)
    setIsCreating(true)
    try {
      const created = await createTicket(newTicket)
      setCreateOpen(false)
      await loadTickets()
      selectTicket(created)
    } catch (err) {
      setCreateError(err?.message || 'Failed to create ticket.')
    } finally {
      setIsCreating(false)
    }
  }

  const handleUpdateTicket = async (e) => {
    e.preventDefault()
    if (!selectedTicket) return
    setIsUpdating(true)
    setUpdateMsg(null)
    try {
      await updateTicket(selectedTicket.id, {
        status: editStatus,
        priority: editPriority,
        resolution_details: editResolution,
      })
      await loadTickets()
      setUpdateMsg('Ticket updated in SQLite.')
    } catch (err) {
      setError(err?.message || 'Failed to update ticket.')
    } finally {
      setIsUpdating(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    try {
      await deleteTicket(deleteTarget.id)
      if (selectedTicketId === deleteTarget.id) {
        setSelectedTicketId(null)
      }
      setDeleteTarget(null)
      await loadTickets()
    } catch (err) {
      setError(err?.message || 'Failed to delete ticket.')
      setDeleteTarget(null)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Filters & Create Bar */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tickets by ID, subject, customer, or company..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === st
                      ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter by priority"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {PRIORITY_FILTERS.map((pr) => (
                <option key={pr} value={pr}>
                  {pr === 'All' ? 'All Priorities' : `Priority: ${pr}`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Create Ticket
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
          <span>{error}</span>
        </div>
      )}

      {/* Table + Details Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section
          className={`${
            selectedTicket ? 'xl:col-span-7' : 'xl:col-span-12'
          } rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900 overflow-hidden`}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-5 py-3.5">Ticket</th>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Priority</th>
                  <th className="px-5 py-3.5">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-12 text-center text-sm text-slate-500"
                    >
                      <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-indigo-500" />
                      Loading tickets...
                    </td>
                  </tr>
                ) : tickets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                      <p className="font-medium text-slate-700 dark:text-slate-300">
                        No support tickets found
                      </p>
                      <p className="mt-1 text-xs">
                        {customers.length === 0
                          ? 'Add a customer first, then create your first support ticket.'
                          : 'Click "Create Ticket" to log a support issue.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  tickets.map((ticket) => {
                    const isSelected = ticket.id === selectedTicket?.id
                    return (
                      <tr
                        key={ticket.id}
                        onClick={() => selectTicket(ticket)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-indigo-50/60 dark:bg-indigo-500/10'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="px-5 py-4">
                          <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                            {ticket.id}
                          </span>
                          <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-white line-clamp-1">
                            {ticket.subject}
                          </p>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                            {ticket.customer_name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {ticket.customer_company || ticket.customer_id}
                          </p>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <StatusBadge label={ticket.status} dot />
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <StatusBadge label={ticket.priority} />
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                          {formatDate(ticket.updated_at)}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Ticket Details & Update Panel */}
        {selectedTicket && (
          <aside className="xl:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 h-fit">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ticket className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {selectedTicket.id}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(selectedTicket)}
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  aria-label="Delete ticket"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTicketId(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  aria-label="Close ticket details"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-white">
              {selectedTicket.subject}
            </h3>

            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {selectedTicket.description}
            </p>

            <div className="mt-4 space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {selectedTicket.customer_name} ({selectedTicket.customer_id})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Channel</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {selectedTicket.channel}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Updated
                </span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {formatDate(selectedTicket.updated_at)}
                </span>
              </div>
            </div>

            {/* Update Status / Priority / Resolution */}
            <form onSubmit={handleUpdateTicket} className="mt-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="Open">Open</option>
                    <option value="Pending">Pending</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Priority
                  </label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Resolution Details
                </label>
                <textarea
                  rows={3}
                  value={editResolution}
                  onChange={(e) => setEditResolution(e.target.value)}
                  placeholder="Document how this ticket was resolved..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              {updateMsg && (
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {updateMsg}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {isUpdating ? 'Saving...' : 'Save Ticket Update'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCustomerChat(selectedTicket.customer_id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Chat
                </button>
              </div>
            </form>
          </aside>
        )}
      </div>

      {/* Create Ticket Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Create Support Ticket
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {customers.length === 0 ? (
              <div className="mt-4 space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  You need at least one registered customer before creating a ticket.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCreateOpen(false)
                    onNavigateCustomers()
                  }}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Go to Customer Profiles
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreateTicket} className="mt-4 space-y-4">
                {createError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                    {createError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Customer *
                  </label>
                  <select
                    required
                    value={newTicket.customer_id}
                    onChange={(e) =>
                      setNewTicket((s) => ({ ...s, customer_id: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Subject *
                  </label>
                  <input
                    type="text"
                    required
                    value={newTicket.subject}
                    onChange={(e) =>
                      setNewTicket((s) => ({ ...s, subject: e.target.value }))
                    }
                    placeholder="Brief summary of the issue"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Description *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={newTicket.description}
                    onChange={(e) =>
                      setNewTicket((s) => ({ ...s, description: e.target.value }))
                    }
                    placeholder="Full details of the customer complaint..."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Priority
                    </label>
                    <select
                      value={newTicket.priority}
                      onChange={(e) =>
                        setNewTicket((s) => ({ ...s, priority: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Status
                    </label>
                    <select
                      value={newTicket.status}
                      onChange={(e) =>
                        setNewTicket((s) => ({ ...s, status: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="Open">Open</option>
                      <option value="Pending">Pending</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {isCreating ? 'Creating...' : 'Create Ticket'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Delete Ticket Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Support Ticket"
        message={`Are you sure you want to permanently delete ticket ${deleteTarget?.id} ("${deleteTarget?.subject}")?`}
        confirmLabel="Delete Ticket"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
