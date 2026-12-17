import { useCallback, useEffect, useState } from 'react'
import {
  Mail,
  Building2,
  Globe,
  History,
  CheckCircle2,
  Bookmark,
  MessageSquare,
  Plus,
  Pencil,
  Trash2,
  Search,
  Laptop,
  Ticket,
  Sparkles,
  X,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import { StatusBadge } from '../components/common/StatusBadge'
import { ConfirmModal } from '../components/common/ConfirmModal'
import {
  createCustomer,
  deleteCustomer,
  fetchCustomerDetail,
  updateCustomer,
} from '../services/api'

const EMPTY_FORM = {
  id: '',
  name: '',
  email: '',
  company: '',
  plan: '',
  region: '',
  device_info: '',
  preferencesText: '',
  notes: '',
}

function getInitials(name) {
  return (name || 'C')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
}

function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString()
}

export function CustomerProfilesPage({
  customers,
  selectedCustomerId,
  onSelectCustomer,
  onReloadCustomers,
  onOpenChat,
  onReopenConversation,
  onOpenTickets,
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [detail, setDetail] = useState(null)
  const [isLoadingDetail, setIsLoadingDetail] = useState(false)
  const [detailError, setDetailError] = useState(null)

  const [modalMode, setModalMode] = useState(null) // 'create' | 'edit' | null
  const [formState, setFormState] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const filteredCustomers = customers.filter((c) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      c.id.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.company || '').toLowerCase().includes(q)
    )
  })

  const activeCustomer =
    customers.find((c) => c.id === selectedCustomerId) || customers[0] || null

  const loadDetail = useCallback(async (cid) => {
    if (!cid) {
      setDetail(null)
      return
    }
    setIsLoadingDetail(true)
    setDetailError(null)
    try {
      const data = await fetchCustomerDetail(cid)
      setDetail(data)
    } catch (err) {
      setDetail(null)
      setDetailError(err?.message || 'Unable to load customer details.')
    } finally {
      setIsLoadingDetail(false)
    }
  }, [])

  useEffect(() => {
    if (!activeCustomer?.id) return
    let active = true
    const run = async () => {
      try {
        const data = await fetchCustomerDetail(activeCustomer.id)
        if (active) {
          setDetail(data)
          setDetailError(null)
        }
      } catch (err) {
        if (active) {
          setDetail(null)
          setDetailError(err?.message || 'Unable to load customer details.')
        }
      }
    }
    run()
    return () => {
      active = false
    }
  }, [activeCustomer?.id])

  const openCreateModal = () => {
    setFormState({
      ...EMPTY_FORM,
      id: `CUST-${Math.floor(1000 + Math.random() * 9000)}`,
    })
    setFormError(null)
    setModalMode('create')
  }

  const openRegisterTestCustomer = () => {
    setFormState({
      id: 'CUST-WIFI-DEMO-20261217',
      name: 'Alex Rivera (Wi-Fi Test)',
      email: 'alex.rivera@example.com',
      company: 'Test Household',
      plan: 'Pro',
      region: 'UTC',
      device_info: 'Dell XPS 15 laptop, 5GHz Wi-Fi router',
      preferencesText: 'Prefers fixed 5GHz channel guidance over router reboot',
      notes:
        'Fictional test customer whose Hindsight memory bank already contains Wi-Fi troubleshooting history.',
    })
    setFormError(null)
    setModalMode('create')
  }

  const openEditModal = (customer) => {
    setFormState({
      id: customer.id,
      name: customer.name || '',
      email: customer.email || '',
      company: customer.company || '',
      plan: customer.plan || '',
      region: customer.region || '',
      device_info: customer.device_info || '',
      preferencesText: (customer.preferences || []).join('\n'),
      notes: customer.notes || '',
    })
    setFormError(null)
    setModalMode('edit')
  }

  const handleSaveCustomer = async (e) => {
    e.preventDefault()
    setFormError(null)
    setIsSaving(true)

    const preferences = formState.preferencesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    try {
      if (modalMode === 'create') {
        const created = await createCustomer({
          id: formState.id.trim(),
          name: formState.name.trim(),
          email: formState.email.trim() || null,
          company: formState.company.trim() || null,
          plan: formState.plan.trim() || null,
          region: formState.region.trim() || null,
          device_info: formState.device_info.trim() || null,
          preferences,
          notes: formState.notes.trim() || null,
        })
        await onReloadCustomers()
        onSelectCustomer(created.id)
        setModalMode(null)
      } else if (modalMode === 'edit') {
        const updated = await updateCustomer(formState.id, {
          name: formState.name.trim(),
          email: formState.email.trim() || null,
          company: formState.company.trim() || null,
          plan: formState.plan.trim() || null,
          region: formState.region.trim() || null,
          device_info: formState.device_info.trim() || null,
          preferences,
          notes: formState.notes.trim() || null,
        })
        await onReloadCustomers()
        await loadDetail(updated.id)
        setModalMode(null)
      }
    } catch (err) {
      setFormError(err?.message || 'Failed to save customer.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    try {
      await deleteCustomer(deleteTarget.id)
      setDeleteTarget(null)
      const nextList = await onReloadCustomers()
      if (nextList?.length > 0) {
        onSelectCustomer(nextList[0].id)
      } else {
        setDetail(null)
      }
    } catch (err) {
      setDetailError(err?.message || 'Failed to delete customer.')
      setDeleteTarget(null)
    } finally {
      setIsDeleting(false)
    }
  }

  const activeData = detail?.customer || activeCustomer
  const conversations = detail?.conversations || []
  const tickets = detail?.tickets || []
  const feedbackHistory = detail?.feedback_history || []

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customers by ID, name, email, or company..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!customers.some((c) => c.id === 'CUST-WIFI-DEMO-20261217') && (
              <button
                type="button"
                onClick={openRegisterTestCustomer}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2.5 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Register Test Customer (CUST-WIFI-DEMO-20261217)
              </button>
            )}
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Add Customer
            </button>
          </div>
        </div>
      </section>

      {customers.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No customers in database yet
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Create a customer profile or register the fictional Wi-Fi test customer to explore its Hindsight memories.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Add New Customer
            </button>
            <button
              type="button"
              onClick={openRegisterTestCustomer}
              className="inline-flex items-center gap-2 rounded-xl border border-violet-300 bg-violet-50 px-4 py-2.5 text-xs font-medium text-violet-700 hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300"
            >
              <Sparkles className="h-4 w-4" />
              Register CUST-WIFI-DEMO-20261217
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Customer directory sidebar */}
          <aside className="lg:col-span-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 h-fit">
            <div className="flex items-center justify-between px-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Customers ({filteredCustomers.length})
              </h2>
            </div>

            <div className="mt-3 space-y-2 max-h-[520px] overflow-y-auto">
              {filteredCustomers.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No customers match &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                filteredCustomers.map((customer) => {
                  const isActive = customer.id === activeCustomer?.id
                  return (
                    <button
                      key={customer.id}
                      type="button"
                      onClick={() => onSelectCustomer(customer.id)}
                      className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                        isActive
                          ? 'border-indigo-500 bg-indigo-50/50 dark:border-indigo-500 dark:bg-indigo-500/10'
                          : 'border-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-800 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                        {getInitials(customer.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {customer.name}
                          </p>
                        </div>
                        <p className="truncate text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                          {customer.id}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {customer.company || customer.email || 'No company'} ·{' '}
                          {customer.conversations_count} chats · {customer.tickets_count} tickets
                        </p>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </aside>

          {/* Customer profile detail */}
          {activeData && (
            <section className="lg:col-span-8 space-y-6">
              {detailError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{detailError}</span>
                </div>
              )}

              {/* Profile Header Card */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-bold text-white shadow-xs">
                      {getInitials(activeData.name)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                          {activeData.name}
                        </h2>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {activeData.id}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        {activeData.company && (
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="h-3.5 w-3.5" />
                            {activeData.company}
                            {activeData.plan ? ` (${activeData.plan})` : ''}
                          </span>
                        )}
                        {activeData.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3.5 w-3.5" />
                            {activeData.email}
                          </span>
                        )}
                        {activeData.region && (
                          <span className="inline-flex items-center gap-1">
                            <Globe className="h-3.5 w-3.5" />
                            {activeData.region}
                          </span>
                        )}
                      </div>
                      {activeData.device_info && (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                          <Laptop className="h-3.5 w-3.5 text-indigo-500" />
                          {activeData.device_info}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(activeData)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(activeData)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:bg-slate-800 dark:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenChat(activeData.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs hover:bg-indigo-700"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Support Chat
                    </button>
                  </div>
                </div>

                {activeData.notes && (
                  <p className="mt-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
                    {activeData.notes}
                  </p>
                )}
              </div>

              {/* Customer Preferences */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <Bookmark className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Customer Preferences
                  </h3>
                </div>
                {(activeData.preferences || []).length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    No preferences recorded yet. Click Edit to add preferences.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {activeData.preferences.map((pref, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                        {pref}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Previous Conversations & Tickets */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <History className="h-4 w-4 text-violet-500" />
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        Previous Conversations ({conversations.length})
                      </h3>
                    </div>
                    {isLoadingDetail && (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin text-slate-400" />
                    )}
                  </div>
                  {conversations.length === 0 ? (
                    <p className="mt-4 text-xs text-slate-500">
                      No conversations saved yet for this customer.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-2.5">
                      {conversations.map((conv) => (
                        <button
                          key={conv.id}
                          type="button"
                          onClick={() => onReopenConversation(conv.customer_id, conv.id)}
                          className="w-full rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-left transition-colors hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-800/40"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                              {conv.message_count} message(s)
                            </span>
                            <StatusBadge label={conv.use_memory ? 'Active' : 'Stateless'} />
                          </div>
                          <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white line-clamp-1">
                            {conv.title}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500">
                            {formatDate(conv.updated_at)}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tickets */}
                <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Ticket className="h-4 w-4 text-indigo-500" />
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        Ticket History ({tickets.length})
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenTickets}
                      className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Manage
                    </button>
                  </div>
                  {tickets.length === 0 ? (
                    <p className="mt-4 text-xs text-slate-500">
                      No tickets created for this customer yet.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-2.5">
                      {tickets.map((t) => (
                        <div
                          key={t.id}
                          className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                              {t.id}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <StatusBadge label={t.status} dot />
                              <StatusBadge label={t.priority} />
                            </div>
                          </div>
                          <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-white">
                            {t.subject}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500">
                            {formatDate(t.updated_at)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Solution Feedback History */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Confirmed Solution Feedback ({feedbackHistory.length})
                  </h3>
                </div>
                {feedbackHistory.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    No Worked/Failed solution confirmations stored in SQLite for this customer yet.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {feedbackHistory.map((fb) => (
                      <div
                        key={fb.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-slate-900 dark:text-white">
                            {fb.problem}
                          </p>
                          <StatusBadge label={fb.outcome} />
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          {fb.solution}
                        </p>
                        <p className="mt-1.5 text-[11px] text-slate-500">
                          {formatDate(fb.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {modalMode === 'create' ? 'Add New Customer' : 'Edit Customer'}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveCustomer} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Customer ID *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={modalMode === 'edit'}
                    value={formState.id}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, id: e.target.value }))
                    }
                    placeholder="e.g. CUST-1001"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, name: e.target.value }))
                    }
                    placeholder="Customer name"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formState.email}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, email: e.target.value }))
                    }
                    placeholder="name@company.com"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Company
                  </label>
                  <input
                    type="text"
                    value={formState.company}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, company: e.target.value }))
                    }
                    placeholder="Company name"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Plan
                  </label>
                  <input
                    type="text"
                    value={formState.plan}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, plan: e.target.value }))
                    }
                    placeholder="Starter / Pro / Enterprise"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Region / Timezone
                  </label>
                  <input
                    type="text"
                    value={formState.region}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, region: e.target.value }))
                    }
                    placeholder="e.g. UTC+1"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Device / Environment Info
                </label>
                <input
                  type="text"
                  value={formState.device_info}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, device_info: e.target.value }))
                  }
                  placeholder="e.g. Dell XPS 15, Windows 11, 5GHz Wi-Fi"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Preferences (one per line)
                </label>
                <textarea
                  rows={2}
                  value={formState.preferencesText}
                  onChange={(e) =>
                    setFormState((s) => ({
                      ...s,
                      preferencesText: e.target.value,
                    }))
                  }
                  placeholder="Prefers concise step-by-step CLI commands"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={formState.notes}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, notes: e.target.value }))
                  }
                  placeholder="Additional context"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : modalMode === 'create' ? 'Create Customer' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Customer Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Customer Profile"
        message={`Are you sure you want to delete ${deleteTarget?.name} (${deleteTarget?.id})? This removes their local SQLite conversations and tickets (Hindsight Cloud memories remain untouched).`}
        confirmLabel="Delete Customer"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
