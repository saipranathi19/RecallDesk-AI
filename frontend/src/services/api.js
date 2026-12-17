const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/+$/, '') || 'http://localhost:8000'

function extractErrorMessage(data, fallback) {
  if (Array.isArray(data?.detail) && data.detail.length > 0) {
    return data.detail.map((d) => d.msg || d.message || String(d)).join('; ')
  }
  return (
    data?.detail?.message ||
    (typeof data?.detail === 'string' ? data.detail : null) ||
    fallback
  )
}

async function requestJson(path, { method = 'GET', body = null, timeoutMs = 20000 } = {}) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== null ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== null ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    })

    const data = await response.json().catch(() => null)
    if (!response.ok) {
      throw new Error(
        extractErrorMessage(data, `Request failed with HTTP ${response.status}.`),
      )
    }
    return data
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.')
    }
    if (err instanceof TypeError) {
      throw new Error(
        'Cannot reach the FastAPI backend. Ensure the backend server is running on port 8000.',
      )
    }
    throw err
  } finally {
    clearTimeout(timeoutId)
  }
}

export async function checkBackendHealth() {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 3500)

  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })

    if (!response.ok) {
      return {
        connected: false,
        status: 'error',
        httpStatus: response.status,
        url: `${API_BASE_URL}/health`,
        data: null,
        error: `Backend responded with HTTP ${response.status}`,
        checkedAt: new Date().toISOString(),
      }
    }

    const data = await response.json()
    return {
      connected: data?.status === 'ok',
      status: data?.status === 'ok' ? 'connected' : 'degraded',
      httpStatus: response.status,
      url: `${API_BASE_URL}/health`,
      data,
      error: null,
      checkedAt: new Date().toISOString(),
    }
  } catch (err) {
    const isAbort = err?.name === 'AbortError'
    return {
      connected: false,
      status: 'disconnected',
      httpStatus: null,
      url: `${API_BASE_URL}/health`,
      data: null,
      error: isAbort
        ? 'Request timed out after 3.5s'
        : 'Unable to reach FastAPI backend',
      checkedAt: new Date().toISOString(),
    }
  } finally {
    clearTimeout(timeoutId)
  }
}

export async function fetchGroqStatus() {
  try {
    return await requestJson('/api/groq/status', { timeoutMs: 9000 })
  } catch (err) {
    return {
      connected: false,
      status: 'unreachable',
      configured: false,
      model: null,
      model_supported: false,
      message: err?.message || 'Unable to verify Groq status.',
      checked_at: new Date().toISOString(),
    }
  }
}

export async function fetchHindsightStatus() {
  try {
    return await requestJson('/api/hindsight/status', { timeoutMs: 11000 })
  } catch (err) {
    return {
      connected: false,
      status: 'unreachable',
      configured: false,
      base_url: null,
      api_version: null,
      message: err?.message || 'Unable to verify Hindsight status.',
      checked_at: new Date().toISOString(),
    }
  }
}

// Dashboard
export function fetchDashboard() {
  return requestJson('/api/dashboard', { timeoutMs: 25000 })
}

// Customers
export function fetchCustomers(search = '') {
  const params = new URLSearchParams()
  if (search.trim()) params.set('search', search.trim())
  const qs = params.toString()
  return requestJson(`/api/customers${qs ? `?${qs}` : ''}`)
}

export function createCustomer(payload) {
  return requestJson('/api/customers', { method: 'POST', body: payload })
}

export function fetchCustomerDetail(customerId) {
  return requestJson(`/api/customers/${encodeURIComponent(customerId)}`)
}

export function updateCustomer(customerId, payload) {
  return requestJson(`/api/customers/${encodeURIComponent(customerId)}`, {
    method: 'PUT',
    body: payload,
  })
}

export function deleteCustomer(customerId) {
  return requestJson(`/api/customers/${encodeURIComponent(customerId)}`, {
    method: 'DELETE',
  })
}

// Conversations & Chat
export function fetchConversations(customerId = '') {
  const params = new URLSearchParams()
  if (customerId.trim()) params.set('customer_id', customerId.trim())
  const qs = params.toString()
  return requestJson(`/api/conversations${qs ? `?${qs}` : ''}`)
}

export function createConversation({ customerId, title = 'New Conversation', useMemory = true }) {
  return requestJson('/api/conversations', {
    method: 'POST',
    body: {
      customer_id: customerId,
      title,
      use_memory: useMemory,
    },
  })
}

export function fetchConversationDetail(conversationId) {
  return requestJson(`/api/conversations/${encodeURIComponent(conversationId)}`)
}

export function deleteConversation(conversationId) {
  return requestJson(`/api/conversations/${encodeURIComponent(conversationId)}`, {
    method: 'DELETE',
  })
}

export function sendChatMessage({
  customerId,
  message,
  conversationId,
  useMemory = true,
}) {
  return requestJson('/api/chat', {
    method: 'POST',
    timeoutMs: 45000,
    body: {
      customer_id: customerId,
      message,
      conversation_id: conversationId,
      use_memory: useMemory,
    },
  })
}

// Hindsight Memories & Feedback & Comparison
export function fetchCustomerMemories(
  customerId,
  { searchQuery = '', factType = '' } = {},
) {
  const params = new URLSearchParams()
  if (searchQuery.trim()) params.set('search_query', searchQuery.trim())
  if (factType.trim()) params.set('fact_type', factType.trim())
  const qs = params.toString()
  return requestJson(
    `/api/memories/${encodeURIComponent(customerId)}${qs ? `?${qs}` : ''}`,
    { timeoutMs: 25000 },
  )
}

export function submitSolutionFeedback({
  customerId,
  problem,
  solution,
  outcome,
  conversationId = null,
  messageId = null,
  notes = null,
}) {
  return requestJson('/api/feedback', {
    method: 'POST',
    timeoutMs: 30000,
    body: {
      customer_id: customerId,
      problem,
      solution,
      outcome,
      conversation_id: conversationId,
      message_id: messageId,
      notes,
    },
  })
}

export function compareMemoryResponses({ customerId, question }) {
  return requestJson('/api/compare', {
    method: 'POST',
    timeoutMs: 45000,
    body: {
      customer_id: customerId,
      question,
    },
  })
}

// Support Tickets
export function fetchTickets({ search = '', status = 'All', priority = 'All', customerId = '' } = {}) {
  const params = new URLSearchParams()
  if (search.trim()) params.set('search', search.trim())
  if (status && status !== 'All') params.set('status', status)
  if (priority && priority !== 'All') params.set('priority', priority)
  if (customerId.trim()) params.set('customer_id', customerId.trim())
  const qs = params.toString()
  return requestJson(`/api/tickets${qs ? `?${qs}` : ''}`)
}

export function createTicket(payload) {
  return requestJson('/api/tickets', { method: 'POST', body: payload })
}

export function updateTicket(ticketId, payload) {
  return requestJson(`/api/tickets/${encodeURIComponent(ticketId)}`, {
    method: 'PUT',
    body: payload,
  })
}

export function deleteTicket(ticketId) {
  return requestJson(`/api/tickets/${encodeURIComponent(ticketId)}`, {
    method: 'DELETE',
  })
}

export { API_BASE_URL }
