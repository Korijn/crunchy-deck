import { readable } from 'svelte/store'

// Live Widevine CDM install/update state from the main process (see electron/cdm.ts).
export const cdmState = readable<CdmState | null>(null, (set) => {
  if (typeof window === 'undefined' || !window.cr?.cdm) return
  let live = false
  const off = window.cr.cdm.onState((s) => {
    live = true
    set(s)
  })
  window.cr.cdm.getState().then((s) => {
    if (!live) set(s) // don't clobber a newer pushed state with the initial fetch
  })
  return off
})

/**
 * Human label for Chromium's component-updater status string. The exact strings aren't part of castLabs'
 * documented API, so match loosely and fall back to the raw value rather than hiding it.
 */
export function describeCdmStatus(s: Pick<CdmState, 'phase' | 'status' | 'version'>): string {
  if (s.phase === 'ready') return s.version ? 'Ready' : 'Ready (not installed)'
  if (s.phase === 'error') return 'Update failed'
  const raw = (s.status ?? '').toLowerCase().replace(/[-_]/g, ' ').trim()
  if (!raw || raw === 'new' || raw.includes('check')) return s.version ? 'Checking for updates…' : 'Checking…'
  if (raw.includes('download')) return 'Downloading…'
  if (raw.includes('updating') || raw.includes('install')) return 'Installing…'
  if (raw.includes('up to date') || raw.includes('updated')) return 'Finishing up…'
  return raw.charAt(0).toUpperCase() + raw.slice(1) + '…'
}
