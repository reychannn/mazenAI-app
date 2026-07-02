import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { Button } from '../components/Button'

// Sign up / log in. First sign-up fires the DB trigger that creates the journey
// and its six milestone rows (browsing mode, all locked).
export function Auth() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setMsg(null)
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        setMsg('Account created. If email confirmation is on, check your inbox. Otherwise you are in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      }
    } catch (err) {
      setMsg((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink font-bold text-white">P</div>
          <span className="font-display text-xl font-bold text-ink">PropClose AI</span>
        </div>
        <div className="card p-8">
          <h1 className="font-display text-xl font-bold text-ink">
            {mode === 'signup' ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Your Florida real estate readiness journey, from first step to recorded deed.
          </p>
          <form onSubmit={submit} className="mt-6 space-y-3">
            <input
              type="email" required placeholder="you@email.com" value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm outline-none focus:border-teal"
            />
            <input
              type="password" required placeholder="Password (6+ chars)" value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm outline-none focus:border-teal"
            />
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? 'Please wait' : mode === 'signup' ? 'Create account' : 'Sign in'}
            </Button>
          </form>
          {msg && <p className="mt-3 text-sm text-ink-soft">{msg}</p>}
          <button
            onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setMsg(null) }}
            className="mt-4 text-sm font-medium text-teal-600 hover:underline"
          >
            {mode === 'signup' ? 'Already have an account? Sign in' : 'New here? Create an account'}
          </button>
        </div>
      </div>
    </div>
  )
}
