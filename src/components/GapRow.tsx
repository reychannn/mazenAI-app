import { useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/AuthProvider'
import { useJourney } from '../journey/useJourney'
import type { Gap } from '../lib/types'
import { Button } from './Button'
import { Pill } from './Pill'

// A gap with a concrete next step. Resolve by real Storage upload or check-off.
export function GapRow({ gap }: { gap: Gap }) {
  const { session } = useAuth()
  const { data, resolveGap } = useJourney()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const onUpload = async (file: File) => {
    if (!session || !data.journey) return
    setBusy(true)
    try {
      const path = `${session.user.id}/${data.journey.id}/${gap.template_key ?? 'doc'}-${file.name}`
      const { error } = await supabase.storage.from('documents').upload(path, file, { upsert: true })
      if (error) throw error
      const { data: doc } = await supabase.from('documents').insert({
        user_id: session.user.id, journey_id: data.journey.id,
        kind: gap.category, storage_path: path, filename: file.name,
      }).select('id').single()
      await resolveGap(gap.id, 'upload', doc?.id)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`card p-4 ${gap.resolved ? 'opacity-70' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="mt-0.5">
          {gap.resolved
            ? <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal text-xs text-white">✓</span>
            : <span className="flex h-6 w-6 items-center justify-center rounded-full border border-line text-xs">•</span>}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h4 className="font-semibold text-ink">{gap.title}</h4>
            {gap.resolved
              ? <Pill variant="good">Resolved</Pill>
              : gap.severity === 'blocking'
                ? <Pill variant="blocking">Blocking</Pill>
                : <Pill variant="attention">Attention</Pill>}
          </div>
          {gap.detail && <p className="mt-1 text-sm text-ink-soft">{gap.detail}</p>}
          {!gap.resolved && gap.next_step && (
            <p className="mt-1 text-sm text-ink"><span className="font-medium">Next:</span> {gap.next_step}</p>
          )}
        </div>
        {!gap.resolved && (
          <div className="flex flex-col gap-2">
            <input
              ref={fileRef} type="file" className="hidden"
              onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])}
            />
            <Button variant="ghost" disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? 'Uploading' : 'Upload'}
            </Button>
            <Button variant="ghost" onClick={() => resolveGap(gap.id, 'check')}>Mark done</Button>
          </div>
        )}
      </div>
    </div>
  )
}
