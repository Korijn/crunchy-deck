<script lang="ts">
  import { onDestroy } from 'svelte'
  import { cdmState, describeCdmStatus } from '$lib/cdm/cdmStore'

  // Small non-interactive pill (bottom-left, never focusable) showing the Widevine CDM install/update while
  // it runs in the background after launch. Only appears if the check takes longer than SHOW_AFTER_MS so a
  // quick check doesn't flash; once shown, it confirms "ready" briefly. Errors stay up longer.
  const SHOW_AFTER_MS = 1000
  const READY_LINGER_MS = 2500
  const ERROR_LINGER_MS = 10000

  let visible = $state(false)
  let now = $state(Date.now())
  let showTimer: ReturnType<typeof setTimeout> | undefined
  let hideTimer: ReturnType<typeof setTimeout> | undefined
  let tick: ReturnType<typeof setInterval> | undefined
  let settledSeen = false

  const s = $derived($cdmState)
  const elapsed = $derived(s ? Math.max(0, Math.round(((s.finishedAt ?? now) - s.startedAt) / 1000)) : 0)

  $effect(() => {
    const st = s
    if (!st) return
    if (st.phase === 'checking') {
      if (!visible && !showTimer) {
        const wait = Math.max(0, SHOW_AFTER_MS - (Date.now() - st.startedAt))
        showTimer = setTimeout(() => (visible = true), wait)
      }
      if (!tick) tick = setInterval(() => (now = Date.now()), 1000)
      return
    }
    if (settledSeen) return
    settledSeen = true
    clearTimeout(showTimer)
    clearInterval(tick)
    if (st.phase === 'error') visible = true // always surface a failure, even a fast one
    if (visible) hideTimer = setTimeout(() => (visible = false), st.phase === 'error' ? ERROR_LINGER_MS : READY_LINGER_MS)
  })

  onDestroy(() => {
    clearTimeout(showTimer)
    clearTimeout(hideTimer)
    clearInterval(tick)
  })
</script>

{#if visible && s}
  <div
    role="status"
    aria-live="polite"
    class="pointer-events-none fixed bottom-5 left-5 z-[60] flex max-w-sm items-start gap-3 rounded-card bg-surface-1/95 px-4 py-3 text-sm shadow-2xl ring-1 ring-white/10"
  >
    {#if s.phase === 'checking'}
      <div class="mt-0.5 h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white/20 border-t-brand"></div>
    {:else if s.phase === 'ready'}
      <div class="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-brand text-[10px] font-black text-black">✓</div>
    {:else}
      <div class="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-red-500 text-[10px] font-black text-white">!</div>
    {/if}
    <div class="min-w-0">
      <p class="font-bold text-white">
        Widevine: {describeCdmStatus(s)}
        {#if s.phase === 'checking'}<span class="font-mono font-normal text-white/50">{elapsed}s</span>{/if}
      </p>
      {#if s.phase === 'error'}
        <p class="mt-0.5 text-xs text-white/60">
          {s.version ? `Using installed ${s.version}; playback may still work.` : 'Not installed — videos won’t play until it succeeds.'}
        </p>
        {#if s.error}<p class="mt-0.5 truncate font-mono text-[11px] text-white/40">{s.error}</p>{/if}
      {:else if s.phase === 'checking'}
        <p class="mt-0.5 text-xs text-white/50">Needed for video playback — browsing works meanwhile.</p>
      {:else if s.version}
        <p class="mt-0.5 font-mono text-xs text-white/50">{s.version}</p>
      {/if}
    </div>
  </div>
{/if}
