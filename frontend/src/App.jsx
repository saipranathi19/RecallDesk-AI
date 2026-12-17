import { useCallback, useEffect, useState } from 'react'
import { Sidebar } from './components/layout/Sidebar'
import { Topbar } from './components/layout/Topbar'
import { DashboardPage } from './pages/DashboardPage'
import { SupportChatPage } from './pages/SupportChatPage'
import { MemoryExplorerPage } from './pages/MemoryExplorerPage'
import { MemoryComparisonPage } from './pages/MemoryComparisonPage'
import { CustomerProfilesPage } from './pages/CustomerProfilesPage'
import { TicketHistoryPage } from './pages/TicketHistoryPage'
import { SettingsPage } from './pages/SettingsPage'
import {
  checkBackendHealth,
  fetchCustomers,
  fetchGroqStatus,
  fetchHindsightStatus,
} from './services/api'

function getSystemTheme() {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

export function App() {
  const [activePage, setActivePage] = useState('dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)

  const [themePreference, setThemePreference] = useState(() => {
    try {
      return localStorage.getItem('recalldesk_theme') || 'light'
    } catch {
      return 'light'
    }
  })

  const [systemTheme, setSystemTheme] = useState(getSystemTheme)
  const resolvedTheme =
    themePreference === 'system' ? systemTheme : themePreference

  // Real SQLite customers
  const [customers, setCustomers] = useState([])
  const [selectedCustomerId, setSelectedCustomerId] = useState(null)
  const [activeConversationId, setActiveConversationId] = useState(null)

  // Real service health states
  const [backendHealth, setBackendHealth] = useState({
    connected: false,
    status: 'checking',
    url: 'http://localhost:8000/health',
    data: null,
    error: null,
    checkedAt: null,
  })
  const [isCheckingHealth, setIsCheckingHealth] = useState(false)

  const [groqStatus, setGroqStatus] = useState({
    connected: false,
    status: 'checking',
    configured: false,
    model: null,
    model_supported: false,
    message: 'Checking Groq API status...',
    checked_at: null,
  })
  const [isCheckingGroq, setIsCheckingGroq] = useState(false)

  const [hindsightStatus, setHindsightStatus] = useState({
    connected: false,
    status: 'checking',
    configured: false,
    base_url: null,
    api_version: null,
    message: 'Checking Hindsight Cloud status...',
    checked_at: null,
  })
  const [isCheckingHindsight, setIsCheckingHindsight] = useState(false)

  const reloadCustomers = useCallback(async () => {
    try {
      const res = await fetchCustomers()
      const list = res.items || []
      setCustomers(list)
      setSelectedCustomerId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev
        return list[0]?.id || null
      })
      return list
    } catch {
      return []
    }
  }, [])

  const refreshHealth = useCallback(async () => {
    setIsCheckingHealth(true)
    const result = await checkBackendHealth()
    setBackendHealth(result)
    setIsCheckingHealth(false)
  }, [])

  const refreshGroq = useCallback(async () => {
    setIsCheckingGroq(true)
    const result = await fetchGroqStatus()
    setGroqStatus(result)
    setIsCheckingGroq(false)
  }, [])

  const refreshHindsight = useCallback(async () => {
    setIsCheckingHindsight(true)
    const result = await fetchHindsightStatus()
    setHindsightStatus(result)
    setIsCheckingHindsight(false)
  }, [])

  useEffect(() => {
    let active = true
    const runInit = async () => {
      const [healthRes, groqRes, hindsightRes, custRes] = await Promise.all([
        checkBackendHealth(),
        fetchGroqStatus(),
        fetchHindsightStatus(),
        fetchCustomers().catch(() => ({ items: [] })),
      ])
      if (!active) return
      setBackendHealth(healthRes)
      setGroqStatus(groqRes)
      setHindsightStatus(hindsightRes)
      const list = custRes.items || []
      setCustomers(list)
      setSelectedCustomerId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev
        return list[0]?.id || null
      })
    }
    runInit()

    const interval = setInterval(async () => {
      const [healthRes, groqRes, hindsightRes] = await Promise.all([
        checkBackendHealth(),
        fetchGroqStatus(),
        fetchHindsightStatus(),
      ])
      if (active) {
        setBackendHealth(healthRes)
        setGroqStatus(groqRes)
        setHindsightStatus(hindsightRes)
      }
    }, 30000)

    return () => {
      active = false
      clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = (e) => setSystemTheme(e.matches ? 'dark' : 'light')
    mediaQuery.addEventListener('change', listener)
    return () => mediaQuery.removeEventListener('change', listener)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (resolvedTheme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
    try {
      localStorage.setItem('recalldesk_theme', themePreference)
    } catch {
      // Ignore storage errors
    }
  }, [resolvedTheme, themePreference])

  const handleToggleTheme = () => {
    setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark')
  }

  const handleOpenCustomerChat = (customerId) => {
    setSelectedCustomerId(customerId)
    setActiveConversationId(null)
    setActivePage('chat')
  }

  const handleReopenConversation = (customerId, conversationId) => {
    setSelectedCustomerId(customerId)
    setActiveConversationId(conversationId)
    setActivePage('chat')
  }

  const handleOpenCustomerProfile = (customerId) => {
    setSelectedCustomerId(customerId)
    setActivePage('customers')
  }

  const handleNavigate = (pageId) => {
    if (pageId === 'dashboard' || pageId === 'chat' || pageId === 'tickets') {
      reloadCustomers()
    }
    setActivePage(pageId)
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activePage={activePage}
        onNavigate={handleNavigate}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        backendHealth={backendHealth}
        hindsightStatus={hindsightStatus}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Topbar
          activePage={activePage}
          onOpenMobile={() => setMobileOpen(true)}
          resolvedTheme={resolvedTheme}
          onToggleTheme={handleToggleTheme}
          backendHealth={backendHealth}
          isCheckingHealth={isCheckingHealth}
          onRefreshHealth={refreshHealth}
          onNavigate={handleNavigate}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardPage
              customers={customers}
              onNavigate={handleNavigate}
              onOpenCustomerChat={handleOpenCustomerChat}
              onOpenCustomerProfile={handleOpenCustomerProfile}
              onReopenConversation={handleReopenConversation}
            />
          )}

          {activePage === 'chat' && (
            <SupportChatPage
              customers={customers}
              selectedCustomerId={selectedCustomerId}
              onSelectCustomer={setSelectedCustomerId}
              activeConversationId={activeConversationId}
              onSelectConversationId={setActiveConversationId}
              onNavigateCustomers={() => handleNavigate('customers')}
              groqStatus={groqStatus}
              hindsightStatus={hindsightStatus}
            />
          )}

          {activePage === 'memories' && (
            <MemoryExplorerPage
              customers={customers}
              selectedCustomerId={selectedCustomerId}
              onSelectCustomer={setSelectedCustomerId}
              hindsightStatus={hindsightStatus}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'comparison' && (
            <MemoryComparisonPage
              customers={customers}
              selectedCustomerId={selectedCustomerId}
              onSelectCustomer={setSelectedCustomerId}
              onNavigateCustomers={() => handleNavigate('customers')}
            />
          )}

          {activePage === 'customers' && (
            <CustomerProfilesPage
              customers={customers}
              selectedCustomerId={selectedCustomerId}
              onSelectCustomer={setSelectedCustomerId}
              onReloadCustomers={reloadCustomers}
              onOpenChat={handleOpenCustomerChat}
              onReopenConversation={handleReopenConversation}
              onOpenTickets={() => handleNavigate('tickets')}
            />
          )}

          {activePage === 'tickets' && (
            <TicketHistoryPage
              customers={customers}
              onOpenCustomerChat={handleOpenCustomerChat}
              onNavigateCustomers={() => handleNavigate('customers')}
            />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              themePreference={themePreference}
              onChangeTheme={setThemePreference}
              backendHealth={backendHealth}
              isCheckingHealth={isCheckingHealth}
              onRefreshHealth={refreshHealth}
              groqStatus={groqStatus}
              isCheckingGroq={isCheckingGroq}
              onRefreshGroq={refreshGroq}
              hindsightStatus={hindsightStatus}
              isCheckingHindsight={isCheckingHindsight}
              onRefreshHindsight={refreshHindsight}
            />
          )}
        </main>
      </div>
    </div>
  )
}

export default App
