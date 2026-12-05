import { BrowserWindow, components, ipcMain } from 'electron'

// Widevine CDM install/update tracking. castLabs Electron downloads the CDM through Chromium's component
// updater; components.whenReady() settles once it's installed and the update check has finished. There is
// no progress event, so we poll components.status() (a status string + installed version) while that runs
// and push every change to the renderer, which shows it as a toast and in Settings.

export interface CdmState {
  phase: 'checking' | 'ready' | 'error'
  status: string | null // raw component-updater status for the Widevine component
  version: string | null // installed CDM version, null until installed
  error: string | null
  startedAt: number
  finishedAt: number | null
}

let state: CdmState = {
  phase: 'checking',
  status: null,
  version: null,
  error: null,
  startedAt: Date.now(),
  finishedAt: null
}
let lastSent = ''

function broadcast() {
  const json = JSON.stringify(state)
  if (json === lastSent) return
  lastSent = json
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) w.webContents.send('cdm:state', state)
  }
}

function snapshot() {
  try {
    const s = components.status()[components.WIDEVINE_CDM_ID]
    if (s) state = { ...state, status: s.status, version: s.version }
  } catch {
    /* status() unavailable before ready — keep the last value */
  }
  broadcast()
}

function describeError(err: unknown): string {
  const e = err as { message?: string; errors?: { message?: string }[] }
  const parts = (e?.errors ?? []).map((x) => x?.message).filter(Boolean)
  return (parts.length ? parts.join('; ') : String(e?.message ?? err)).slice(0, 200)
}

/** Start tracking the CDM. Must run after app ready. Resolves (never rejects) once the check settles. */
export function startCdmTracking(): Promise<void> {
  state = { ...state, startedAt: Date.now() }
  ipcMain.handle('cdm:getState', () => state)
  snapshot()
  const poll = setInterval(snapshot, 500)
  const done = components
    .whenReady()
    .then(() => {
      state = { ...state, phase: 'ready' }
      console.log('[cdm] components ready:', components.status())
    })
    .catch((err) => {
      state = { ...state, phase: 'error', error: describeError(err) }
      console.error('[cdm] init error:', err)
    })
    .finally(() => {
      clearInterval(poll)
      state = { ...state, finishedAt: Date.now() }
      snapshot()
    })
  ipcMain.handle('cdm:ready', () => done.then(() => true))
  return done
}
