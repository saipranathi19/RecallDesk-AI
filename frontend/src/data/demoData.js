/**
 * Demo Data for RecallDesk AI frontend development and hackathon preview.
 * Kept isolated in a single module so every section can be swapped with real
 * FastAPI + SQLite + Groq + Hindsight Cloud endpoints in the next phase.
 */

export const DEMO_OVERVIEW_STATS = {
  totalConversations: 1284,
  resolvedTickets: 1142,
  memoriesStored: 3890,
  resolutionRate: '88.9%',
}

export const DEMO_ANALYTICS_SERIES = [
  { day: 'Mon', conversations: 148, resolved: 129, recalledMemories: 94 },
  { day: 'Tue', conversations: 176, resolved: 158, recalledMemories: 122 },
  { day: 'Wed', conversations: 192, resolved: 171, recalledMemories: 140 },
  { day: 'Thu', conversations: 164, resolved: 149, recalledMemories: 128 },
  { day: 'Fri', conversations: 215, resolved: 194, recalledMemories: 169 },
  { day: 'Sat', conversations: 132, resolved: 118, recalledMemories: 98 },
  { day: 'Sun', conversations: 118, resolved: 105, recalledMemories: 86 },
]

export const DEMO_CUSTOMERS = [
  {
    id: 'CUST-1042',
    name: 'Elena Rostova',
    initials: 'ER',
    email: 'elena.rostova@cloudsync.io',
    company: 'CloudSync Systems',
    plan: 'Enterprise Pro',
    region: 'Berlin (UTC+1)',
    avatarTone: 'bg-indigo-600 text-white',
    preferences: [
      'Prefers concise CLI and cURL examples over UI walkthroughs',
      'Uses Node.js Express behind Cloudflare proxy',
      'Prefers async email summaries after resolution',
    ],
    previousComplaints: [
      {
        id: 'CMP-401',
        title: 'Webhook HMAC-SHA256 signature verification failing',
        date: '2026-12-10',
        severity: 'High',
        summary:
          'Incoming webhook signatures returned 401 invalid signature in production behind Cloudflare.',
      },
      {
        id: 'CMP-378',
        title: 'Duplicate invoice charge after seat upgrade',
        date: '2026-11-28',
        severity: 'Medium',
        summary:
          'Upgrading 15 seats triggered two consecutive Stripe settlement attempts.',
      },
    ],
    interactionHistory: [
      {
        id: 'INT-901',
        date: '2026-12-14 14:22',
        channel: 'Support Chat',
        topic: 'Webhook raw body verification fix confirmed',
        outcome: 'Resolved',
      },
      {
        id: 'INT-874',
        date: '2026-12-10 09:15',
        channel: 'Support Chat',
        topic: 'Cloudflare proxy SSL handshake failure after disabling proxy buffering',
        outcome: 'Escalated',
      },
      {
        id: 'INT-812',
        date: '2026-11-28 16:40',
        channel: 'Email Ticket',
        topic: 'Prorated credit memo #CM-8821 for duplicate seat charge',
        outcome: 'Resolved',
      },
    ],
    resolutionHistory: [
      {
        id: 'RES-501',
        title: 'Preserve raw request buffer before Express JSON parser',
        status: 'Worked',
        date: '2026-12-11',
        notes: 'HMAC verification passed immediately in staging and production.',
      },
      {
        id: 'RES-498',
        title: 'Disable Cloudflare proxy buffering on webhook endpoint',
        status: 'Failed',
        date: '2026-12-10',
        notes: 'Triggered origin SSL handshake errors; rolled back within 10 minutes.',
      },
      {
        id: 'RES-462',
        title: 'Issue prorated credit memo #CM-8821 with idempotency key',
        status: 'Worked',
        date: '2026-11-28',
        notes: 'Prevented duplicate billing retries on seat upgrades.',
      },
    ],
  },
  {
    id: 'CUST-1089',
    name: 'Marcus Vance',
    initials: 'MV',
    email: 'm.vance@finledger.com',
    company: 'FinLedger Corp',
    plan: 'Enterprise Security',
    region: 'New York (UTC-5)',
    avatarTone: 'bg-violet-600 text-white',
    preferences: [
      'Uses Okta SAML 2.0 for workforce authentication',
      'Strict compliance: requires step-by-step verification checklists',
      'Never store unmasked financial payloads in logs',
    ],
    previousComplaints: [
      {
        id: 'CMP-419',
        title: 'Intermittent 401 errors during Okta SAML login',
        date: '2026-12-12',
        severity: 'Urgent',
        summary:
          'Finance analysts hit sporadic session rejections during Monday morning login spikes.',
      },
      {
        id: 'CMP-390',
        title: 'Quarterly audit CSV export timing out at 30s',
        date: '2026-12-01',
        severity: 'High',
        summary:
          'Exporting 240,000 ledger rows synchronously hit the gateway timeout.',
      },
    ],
    interactionHistory: [
      {
        id: 'INT-918',
        date: '2026-12-13 11:05',
        channel: 'Support Chat',
        topic: 'Verified SAML 120s clock skew policy in Okta',
        outcome: 'Resolved',
      },
      {
        id: 'INT-889',
        date: '2026-12-02 15:30',
        channel: 'Support Chat',
        topic: 'Switched quarterly export to async S3 signed link job',
        outcome: 'Resolved',
      },
    ],
    resolutionHistory: [
      {
        id: 'RES-514',
        title: 'Increase SAML assertion clock skew tolerance to 120 seconds',
        status: 'Worked',
        date: '2026-12-13',
        notes: 'Zero 401 login failures reported over the following 72 hours.',
      },
      {
        id: 'RES-511',
        title: 'Ask users to clear browser cookies and re-authenticate',
        status: 'Failed',
        date: '2026-12-12',
        notes: 'Temporary workaround only; root cause was IdP clock drift.',
      },
      {
        id: 'RES-485',
        title: 'Enable async background export job with signed S3 link',
        status: 'Worked',
        date: '2026-12-02',
        notes: 'Full 240k-row CSV generated in 18 seconds without timeout.',
      },
      {
        id: 'RES-481',
        title: 'Manually split CSV export into weekly date ranges',
        status: 'Failed',
        date: '2026-12-01',
        notes: 'Rejected by customer audit team due to reconciliation overhead.',
      },
    ],
  },
  {
    id: 'CUST-1124',
    name: 'Priya Nair',
    initials: 'PN',
    email: 'priya@devpulse.dev',
    company: 'DevPulse Labs',
    plan: 'Growth Team',
    region: 'Bengaluru (UTC+5:30)',
    avatarTone: 'bg-sky-600 text-white',
    preferences: [
      'Uses Python 3.12 SDK for telemetry pipelines',
      'Prefers code snippets with exponential backoff',
      'Critical alerts must route to Slack channel #ops-alerts (C04OPS992)',
    ],
    previousComplaints: [
      {
        id: 'CMP-430',
        title: '429 Too Many Requests during nightly batch ingestion',
        date: '2026-12-15',
        severity: 'High',
        summary:
          'Cron job at 02:00 UTC bursts 1,200 events per second and exceeds per-tenant quota.',
      },
      {
        id: 'CMP-405',
        title: 'Critical alert notifications routed to #general',
        date: '2026-12-06',
        severity: 'Medium',
        summary:
          'Alert rule fallback sent P1 incidents to the wrong Slack channel.',
      },
    ],
    interactionHistory: [
      {
        id: 'INT-930',
        date: '2026-12-15 10:12',
        channel: 'Support Chat',
        topic: 'Python SDK batch chunking and jittered backoff setup',
        outcome: 'Resolved',
      },
      {
        id: 'INT-860',
        date: '2026-12-06 18:04',
        channel: 'Support Chat',
        topic: 'Updated Slack alert rule #AL-19 target channel',
        outcome: 'Resolved',
      },
    ],
    resolutionHistory: [
      {
        id: 'RES-528',
        title: 'Set SDK batch size to 50 with jittered exponential backoff',
        status: 'Worked',
        date: '2026-12-15',
        notes: 'Nightly ingestion completed with 0 dropped batches.',
      },
      {
        id: 'RES-524',
        title: 'Throttle cron polling interval to 15 minutes',
        status: 'Failed',
        date: '2026-12-15',
        notes: 'Caused alert latency SLA breach; reverted immediately.',
      },
      {
        id: 'RES-492',
        title: 'Rebind alert rule #AL-19 to Slack channel C04OPS992',
        status: 'Worked',
        date: '2026-12-06',
        notes: 'Verified test P1 payload arrived in #ops-alerts.',
      },
    ],
  },
  {
    id: 'CUST-1178',
    name: 'Daniel Okafor',
    initials: 'DO',
    email: 'daniel@novametrics.co',
    company: 'NovaMetrics',
    plan: 'Growth',
    region: 'London (UTC+0)',
    avatarTone: 'bg-emerald-600 text-white',
    preferences: [
      'Connects via read-only AWS RDS Postgres replica',
      'Prefers plain-English guidance without dense jargon',
    ],
    previousComplaints: [
      {
        id: 'CMP-438',
        title: 'RDS Postgres connector SSL certificate validation error',
        date: '2026-12-16',
        severity: 'High',
        summary:
          'Sync failed after AWS rotated intermediate RDS root certificates.',
      },
    ],
    interactionHistory: [
      {
        id: 'INT-941',
        date: '2026-12-16 13:45',
        channel: 'Support Chat',
        topic: 'Installed AWS RDS global CA bundle for verify-full SSL',
        outcome: 'Resolved',
      },
    ],
    resolutionHistory: [
      {
        id: 'RES-535',
        title: 'Upload AWS RDS global CA bundle and use sslmode=verify-full',
        status: 'Worked',
        date: '2026-12-16',
        notes: 'Replica sync restored with full TLS verification.',
      },
      {
        id: 'RES-533',
        title: 'Temporarily set sslmode=disable to test connectivity',
        status: 'Failed',
        date: '2026-12-16',
        notes: 'Blocked by customer RDS rds.force_ssl=1 parameter group.',
      },
    ],
  },
]

export const DEMO_MEMORIES = [
  {
    id: 'MEM-901',
    customerId: 'CUST-1042',
    customerName: 'Elena Rostova',
    type: 'Successful Resolution',
    title: 'Raw body buffer required before Express JSON middleware',
    content:
      'For CloudSync Systems, webhook HMAC-SHA256 verification fails unless Express preserves req.rawBody before json() runs.',
    timestamp: '2026-12-11 16:10',
    sourceTicket: 'TKT-2041',
    outcome: 'Worked',
  },
  {
    id: 'MEM-902',
    customerId: 'CUST-1042',
    customerName: 'Elena Rostova',
    type: 'Failed Resolution',
    title: 'Do not disable Cloudflare proxy buffering on webhook route',
    content:
      'Disabling proxy buffering caused SSL origin handshake errors on CloudSync production edge.',
    timestamp: '2026-12-10 10:05',
    sourceTicket: 'TKT-2041',
    outcome: 'Failed',
  },
  {
    id: 'MEM-903',
    customerId: 'CUST-1042',
    customerName: 'Elena Rostova',
    type: 'Preference',
    title: 'Prefers CLI / cURL snippets and async email follow-up',
    content:
      'Elena prefers concise cURL or Node.js code snippets instead of UI screenshot walkthroughs.',
    timestamp: '2026-11-28 17:00',
    sourceTicket: 'TKT-1998',
    outcome: 'Active',
  },
  {
    id: 'MEM-904',
    customerId: 'CUST-1089',
    customerName: 'Marcus Vance',
    type: 'Successful Resolution',
    title: 'Okta SAML clock skew tolerance set to 120s',
    content:
      'Intermittent Monday 401 errors at FinLedger were caused by 45s IdP drift; increasing SAML skew tolerance to 120s resolved it.',
    timestamp: '2026-12-13 11:20',
    sourceTicket: 'TKT-2055',
    outcome: 'Worked',
  },
  {
    id: 'MEM-905',
    customerId: 'CUST-1089',
    customerName: 'Marcus Vance',
    type: 'Failed Resolution',
    title: 'Clearing cookies did not fix Okta SAML 401 errors',
    content:
      'Cookie reset was ineffective because the underlying failure was SAML NotBefore assertion timestamp drift.',
    timestamp: '2026-12-12 09:40',
    sourceTicket: 'TKT-2055',
    outcome: 'Failed',
  },
  {
    id: 'MEM-906',
    customerId: 'CUST-1089',
    customerName: 'Marcus Vance',
    type: 'Issue',
    title: 'Synchronous 240k-row CSV export exceeds 30s timeout',
    content:
      'Quarterly audit exports at FinLedger must run via async background S3 export job.',
    timestamp: '2026-12-01 14:15',
    sourceTicket: 'TKT-2012',
    outcome: 'Worked',
  },
  {
    id: 'MEM-907',
    customerId: 'CUST-1124',
    customerName: 'Priya Nair',
    type: 'Successful Resolution',
    title: 'Python SDK batch size 50 + jittered exponential backoff',
    content:
      'Nightly 02:00 UTC ingestion bursts triggered 429s until batch size was capped at 50 with backoff.',
    timestamp: '2026-12-15 10:30',
    sourceTicket: 'TKT-2068',
    outcome: 'Worked',
  },
  {
    id: 'MEM-908',
    customerId: 'CUST-1124',
    customerName: 'Priya Nair',
    type: 'Failed Resolution',
    title: '15-minute polling throttle breached alert SLA',
    content:
      'Reducing polling frequency triggered delayed incident alerts at DevPulse; avoid suggesting longer poll intervals.',
    timestamp: '2026-12-15 09:50',
    sourceTicket: 'TKT-2068',
    outcome: 'Failed',
  },
  {
    id: 'MEM-909',
    customerId: 'CUST-1124',
    customerName: 'Priya Nair',
    type: 'Preference',
    title: 'Route P1 Slack alerts strictly to #ops-alerts (C04OPS992)',
    content:
      'DevPulse routes production incidents exclusively to Slack channel ID C04OPS992.',
    timestamp: '2026-12-06 18:10',
    sourceTicket: 'TKT-2029',
    outcome: 'Active',
  },
  {
    id: 'MEM-910',
    customerId: 'CUST-1178',
    customerName: 'Daniel Okafor',
    type: 'Successful Resolution',
    title: 'AWS RDS global CA bundle with sslmode=verify-full',
    content:
      'NovaMetrics RDS Postgres enforces rds.force_ssl=1; uploading global-bundle.pem fixed TLS validation.',
    timestamp: '2026-12-16 13:55',
    sourceTicket: 'TKT-2074',
    outcome: 'Worked',
  },
  {
    id: 'MEM-911',
    customerId: 'CUST-1178',
    customerName: 'Daniel Okafor',
    type: 'Failed Resolution',
    title: 'sslmode=disable rejected by RDS force_ssl policy',
    content:
      'Disabling SSL is blocked at the database parameter group level for NovaMetrics.',
    timestamp: '2026-12-16 13:25',
    sourceTicket: 'TKT-2074',
    outcome: 'Failed',
  },
]

export const DEMO_INITIAL_CONVERSATIONS = {
  'CUST-1042': [
    {
      id: 'msg-1',
      role: 'user',
      timestamp: '10:14 AM',
      content:
        'We just deployed a new staging webhook endpoint for CloudSync and we are seeing 401 signature errors again. What should we check first?',
    },
    {
      id: 'msg-2',
      role: 'assistant',
      timestamp: '10:14 AM',
      usedMemory: true,
      solutionId: 'RES-501',
      content:
        'Based on your previous CloudSync setup behind Cloudflare, do not modify Cloudflare proxy buffering (that previously caused SSL handshake errors). Instead, verify your new staging Express route preserves `req.rawBody` before `express.json()` parses the payload.\n\nQuick cURL check to verify headers:\n`curl -i -X POST https://staging.cloudsync.io/webhooks -H "X-Recall-Signature: test"`',
    },
  ],
  'CUST-1089': [
    {
      id: 'msg-101',
      role: 'user',
      timestamp: '09:30 AM',
      content:
        'Two analysts in our London office got 401 errors signing into FinLedger via Okta this morning. Should we ask them to clear cookies?',
    },
    {
      id: 'msg-102',
      role: 'assistant',
      timestamp: '09:30 AM',
      usedMemory: true,
      solutionId: 'RES-514',
      content:
        'Skip clearing browser cookies — in our December 12 incident, that did not resolve your Okta 401s. Because FinLedger uses Okta SAML 2.0, check your staging/regional SAML assertion clock skew policy first and confirm the 120-second tolerance is applied across all regional IdP endpoints.',
    },
  ],
  'CUST-1124': [
    {
      id: 'msg-201',
      role: 'user',
      timestamp: '11:02 AM',
      content:
        'We are adding a second nightly Python ingestion script and want to avoid 429 rate-limit errors without delaying alerts.',
    },
    {
      id: 'msg-202',
      role: 'assistant',
      timestamp: '11:02 AM',
      usedMemory: true,
      solutionId: 'RES-528',
      content:
        'Keep your polling frequency unchanged (15-minute throttling previously caused an SLA breach). Reuse the Python 3.12 SDK configuration that succeeded on Dec 15: cap `batch_size=50` and enable jittered exponential backoff.',
    },
  ],
  'CUST-1178': [
    {
      id: 'msg-301',
      role: 'user',
      timestamp: '01:15 PM',
      content:
        'We spun up a second read-only RDS Postgres replica for reporting and the connector is failing TLS checks.',
    },
    {
      id: 'msg-302',
      role: 'assistant',
      timestamp: '01:15 PM',
      usedMemory: true,
      solutionId: 'RES-535',
      content:
        'Since your NovaMetrics RDS instances enforce SSL (`rds.force_ssl=1`), keep SSL enabled. Upload the AWS RDS global CA bundle (`global-bundle.pem`) to the new connector and set `sslmode=verify-full`.',
    },
  ],
}

export const DEMO_TICKETS = [
  {
    id: 'TKT-2074',
    subject: 'RDS Postgres connector SSL certificate validation error',
    customerId: 'CUST-1178',
    customerName: 'Daniel Okafor',
    company: 'NovaMetrics',
    status: 'Resolved',
    priority: 'High',
    updatedAt: '2026-12-16 13:55',
    channel: 'Support Chat',
    description:
      'Connector failed TLS validation after AWS rotated intermediate RDS root certificates. Resolved by attaching AWS global CA bundle with sslmode=verify-full.',
    memoriesUsed: ['MEM-910', 'MEM-911'],
  },
  {
    id: 'TKT-2068',
    subject: '429 Too Many Requests during nightly Python batch ingestion',
    customerId: 'CUST-1124',
    customerName: 'Priya Nair',
    company: 'DevPulse Labs',
    status: 'Resolved',
    priority: 'High',
    updatedAt: '2026-12-15 10:30',
    channel: 'Support Chat',
    description:
      'Nightly 02:00 UTC burst exceeded tenant quota. Resolved via batch_size=50 and jittered exponential backoff in Python 3.12 SDK.',
    memoriesUsed: ['MEM-907', 'MEM-908'],
  },
  {
    id: 'TKT-2061',
    subject: 'Staging webhook endpoint returning 401 signature mismatch',
    customerId: 'CUST-1042',
    customerName: 'Elena Rostova',
    company: 'CloudSync Systems',
    status: 'Open',
    priority: 'Urgent',
    updatedAt: '2026-12-17 10:14',
    channel: 'Support Chat',
    description:
      'New staging webhook endpoint deployed behind Cloudflare proxy fails HMAC-SHA256 verification. Verifying raw body middleware preservation.',
    memoriesUsed: ['MEM-901', 'MEM-902', 'MEM-903'],
  },
  {
    id: 'TKT-2055',
    subject: 'Intermittent 401 errors during Okta SAML workforce login',
    customerId: 'CUST-1089',
    customerName: 'Marcus Vance',
    company: 'FinLedger Corp',
    status: 'Pending',
    priority: 'Urgent',
    updatedAt: '2026-12-17 09:30',
    channel: 'Support Chat',
    description:
      'Regional London analysts experiencing intermittent SAML 401s. Confirming 120s clock skew policy propagation across EU Okta edge.',
    memoriesUsed: ['MEM-904', 'MEM-905'],
  },
  {
    id: 'TKT-2041',
    subject: 'Production webhook HMAC signature error behind Cloudflare',
    customerId: 'CUST-1042',
    customerName: 'Elena Rostova',
    company: 'CloudSync Systems',
    status: 'Resolved',
    priority: 'High',
    updatedAt: '2026-12-11 16:10',
    channel: 'Support Chat',
    description:
      'Preserved raw request buffer before Express JSON parser; documented not to disable Cloudflare proxy buffering.',
    memoriesUsed: ['MEM-901', 'MEM-902'],
  },
  {
    id: 'TKT-2029',
    subject: 'Slack P1 alerts routing to #general instead of #ops-alerts',
    customerId: 'CUST-1124',
    customerName: 'Priya Nair',
    company: 'DevPulse Labs',
    status: 'Resolved',
    priority: 'Medium',
    updatedAt: '2026-12-06 18:10',
    channel: 'Email Ticket',
    description:
      'Rebound alert rule #AL-19 to Slack channel C04OPS992 and confirmed test incident delivery.',
    memoriesUsed: ['MEM-909'],
  },
  {
    id: 'TKT-2012',
    subject: 'Quarterly audit CSV export timing out at 30 seconds',
    customerId: 'CUST-1089',
    customerName: 'Marcus Vance',
    company: 'FinLedger Corp',
    status: 'Resolved',
    priority: 'High',
    updatedAt: '2026-12-02 15:30',
    channel: 'Support Chat',
    description:
      'Moved 240k-row ledger export to asynchronous background job delivering a signed S3 download URL.',
    memoriesUsed: ['MEM-906'],
  },
  {
    id: 'TKT-1998',
    subject: 'Duplicate invoice charge following 15-seat upgrade',
    customerId: 'CUST-1042',
    customerName: 'Elena Rostova',
    company: 'CloudSync Systems',
    status: 'Pending',
    priority: 'Low',
    updatedAt: '2026-11-28 16:40',
    channel: 'Email Ticket',
    description:
      'Awaiting final monthly billing cycle close to confirm idempotency key prevented repeat settlement.',
    memoriesUsed: ['MEM-903'],
  },
]

export const DEMO_COMPARISON_PRESETS = [
  {
    id: 'preset-webhook',
    customerId: 'CUST-1042',
    question:
      'Our webhook endpoint behind Cloudflare is failing signature checks with 401. Should we change Cloudflare proxy settings?',
    withoutMemory:
      'You can start by checking your webhook secret key in the dashboard and ensuring your server accepts HTTPS POST requests. Sometimes CDN or proxy services like Cloudflare buffer or modify headers, so you may want to try disabling Cloudflare proxy buffering or pausing Cloudflare on that route to test if signatures pass.',
    withMemory:
      'Do not disable Cloudflare proxy buffering — in your Dec 10 ticket (TKT-2041), disabling proxy buffering caused SSL handshake errors on your CloudSync origin.\n\nInstead, check the Express route handler directly using the fix that worked on Dec 11: verify `req.rawBody` is captured before `express.json()` parses the payload, then re-test with cURL:\n`curl -i -X POST https://api.cloudsync.io/webhooks -H "X-Recall-Signature: ..."`',
    influencingMemoryIds: ['MEM-901', 'MEM-902', 'MEM-903'],
  },
  {
    id: 'preset-saml',
    customerId: 'CUST-1089',
    question:
      'Some analysts are getting intermittent 401 errors when signing in with SSO. What should we do?',
    withoutMemory:
      'Intermittent 401 errors during SSO login are commonly caused by stale browser sessions or expired tokens. Please ask the affected users to clear their browser cookies, open an incognito window, and sign in again. If that fails, verify your SSO callback URL.',
    withMemory:
      'Skip asking analysts to clear cookies — that failed during your Dec 12 FinLedger incident because the root cause was Okta SAML 2.0 assertion clock drift.\n\nChecklist for your security team:\n1. Confirm the 120-second SAML clock skew tolerance is applied to the regional Okta IdP app.\n2. Verify NTP sync on the affected regional identity edge.\n3. Audit login events without logging raw user tokens.',
    influencingMemoryIds: ['MEM-904', 'MEM-905'],
  },
  {
    id: 'preset-ratelimit',
    customerId: 'CUST-1124',
    question:
      'Our nightly ingestion script is hitting 429 rate limits again. Should we slow our alert polling down to 15 minutes?',
    withoutMemory:
      'Yes, reducing your polling frequency to 15 minutes is a straightforward way to cut down on API requests and avoid 429 rate-limit errors. You can also spread out requests over a wider time window.',
    withMemory:
      'Do not throttle polling to 15 minutes — on Dec 15 (TKT-2068), that caused an incident alert SLA breach for DevPulse.\n\nInstead, apply your proven Python 3.12 SDK pattern: keep your alert polling interval intact and update the nightly ingestion job to `batch_size=50` with jittered exponential backoff.',
    influencingMemoryIds: ['MEM-907', 'MEM-908'],
  },
  {
    id: 'preset-rds',
    customerId: 'CUST-1178',
    question:
      'Our new Postgres reporting replica is failing to connect with an SSL certificate error. Can we turn SSL off temporarily?',
    withoutMemory:
      'To isolate whether it is a network or certificate issue, you can temporarily set `sslmode=disable` in your Postgres connection string and test the connection. Once connected, you can re-enable SSL.',
    withMemory:
      'No — turning SSL off (`sslmode=disable`) will be blocked immediately because your NovaMetrics AWS RDS instances enforce `rds.force_ssl=1`.\n\nHere is the simple fix that worked on Dec 16: download and attach the AWS RDS global CA certificate bundle (`global-bundle.pem`) to the connector and keep `sslmode=verify-full`.',
    influencingMemoryIds: ['MEM-910', 'MEM-911'],
  },
]
