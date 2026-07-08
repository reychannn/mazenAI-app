import { supabase } from './supabaseClient'
import type { FinanceEstimate, LegalContext, LookupResult, TransactionPlan } from './types'

// Client for the Python/FastAPI agent service (Persona / Finance / Legal via LangGraph).
// The app authenticates to it with the SAME Supabase session it already holds:
// we attach the current access token as a Bearer, which the backend verifies with
// the Supabase JWT secret. The Anthropic key lives ONLY on the backend.
const BASE = process.env.EXPO_PUBLIC_AGENT_API_URL

if (!BASE) {
  console.warn(
    '[EVOLVV AI] Missing EXPO_PUBLIC_AGENT_API_URL. Set it to the agent service URL ' +
      '(e.g. http://localhost:8000 in dev) in .env, then restart Expo.',
  )
}

export const hasAgentApi = Boolean(BASE)

export type AgentFlag = {
  agent: string
  code: string
  title: string
  detail: string
  severity: 'low' | 'medium' | 'high'
  routing?: string | null
  citation?: string | null
}

export type ChatResponse = {
  answer: string
  flags: AgentFlag[]
  session_id: string
  intent?: string
  fi_context?: FinanceEstimate | null
  legal_context?: LegalContext | null
}

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  return token ? { Authorization: `Bearer ${token}` } : {}
}

// Fail fast if the backend is unreachable/slow. Callers that fall back to a local
// mock (property lookup, the autonomous run) must never hang the UI on the network.
const REQUEST_TIMEOUT_MS = 8000

async function post<T>(path: string, body: unknown, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  if (!BASE) throw new Error('Agent API URL not configured (EXPO_PUBLIC_AGENT_API_URL)')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`Agent API ${path} failed (${res.status}): ${text}`)
    }
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

// Send one conversational turn to the orchestrator.
export async function sendChat(
  message: string,
  opts: { sessionId?: string; transactionType?: 'BUY' | 'SELL' | 'LEASE' | 'REFINANCE'; propertyId?: string } = {},
): Promise<ChatResponse> {
  return post<ChatResponse>('/chat', {
    message,
    session_id: opts.sessionId,
    transaction_type: opts.transactionType ?? 'BUY',
    property_id: opts.propertyId,
  })
}

// Property intelligence lookup (migrated from the Supabase edge function to the backend).
export async function lookupProperty(address: string, unit?: string): Promise<LookupResult> {
  return post<LookupResult>('/property-lookup', { address, unit })
}

// Deterministic finance numbers (cash-to-close, monthly range, fit, live rates) for a
// property + the user's profile. No LLM - fast, so the property screen can show real figures.
export async function estimateFinance(
  property: Record<string, unknown>,
  profile?: Record<string, unknown> | null,
): Promise<FinanceEstimate> {
  return post<FinanceEstimate>('/finance-estimate', { property, profile: profile ?? null })
}

// The autonomous "Uber for real estate" run: given a chosen property, the platform
// picks the financing route, assigns professionals, drafts their packets and returns
// the full TransactionPlan the app animates through. The user makes no decisions.
export async function runTransaction(
  propertyId: string,
  transactionType: 'BUY' | 'SELL' | 'LEASE' | 'REFINANCE' = 'BUY',
): Promise<TransactionPlan> {
  return post<TransactionPlan>('/transaction/run', {
    property_id: propertyId,
    transaction_type: transactionType,
  })
}
