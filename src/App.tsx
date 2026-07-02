import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { JourneyProvider } from './journey/useJourney'
import { hasSupabaseConfig } from './lib/supabaseClient'
import { Shell } from './components/Shell'
import { Auth } from './screens/Auth'
import { BrowseHome } from './screens/BrowseHome'
import { PropertyDetail } from './screens/PropertyDetail'
import { Profile } from './screens/Profile'
import { Messages } from './screens/Messages'
import { Vault } from './screens/Vault'
import { GetReady } from './screens/GetReady'
import { ChecklistStage } from './screens/ChecklistStage'
import { Deed } from './screens/Deed'

function ConfigBanner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="card max-w-lg p-8">
        <h1 className="font-display text-xl font-bold text-ink">Connect Supabase to continue</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Copy <code className="rounded bg-paper px-1">.env.example</code> to{' '}
          <code className="rounded bg-paper px-1">.env</code>, set{' '}
          <code className="rounded bg-paper px-1">VITE_SUPABASE_URL</code> and{' '}
          <code className="rounded bg-paper px-1">VITE_SUPABASE_ANON_KEY</code>, then restart the dev server.
        </p>
      </div>
    </div>
  )
}

function Gate() {
  const { session, loading } = useAuth()
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-paper text-ink-faint">Loading</div>
  }
  if (!session) return <Auth />

  return (
    <JourneyProvider>
      <Shell>
        <Routes>
          <Route path="/" element={<BrowseHome />} />
          <Route path="/search" element={<BrowseHome search />} />
          <Route path="/property/:id" element={<PropertyDetail />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/vault" element={<Vault />} />
          <Route path="/ready" element={<GetReady />} />
          <Route path="/offer" element={<ChecklistStage stage="offer" />} />
          <Route path="/contract" element={<ChecklistStage stage="contract" />} />
          <Route path="/close" element={<ChecklistStage stage="closing" />} />
          <Route path="/deed" element={<Deed />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </JourneyProvider>
  )
}

export default function App() {
  if (!hasSupabaseConfig) return <ConfigBanner />
  return (
    <BrowserRouter>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </BrowserRouter>
  )
}
