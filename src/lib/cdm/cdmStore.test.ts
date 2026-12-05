import { describe, expect, it } from 'vitest'
import { describeCdmStatus } from './cdmStore'

const s = (phase: CdmState['phase'], status: string | null, version: string | null = null) => ({ phase, status, version })

describe('describeCdmStatus', () => {
  it('labels the settled phases', () => {
    expect(describeCdmStatus(s('ready', 'up_to_date', '4.10.2891.0'))).toBe('Ready')
    expect(describeCdmStatus(s('ready', null))).toBe('Ready (not installed)')
    expect(describeCdmStatus(s('error', 'update_error', '4.10.2891.0'))).toBe('Update failed')
  })

  it('maps in-progress updater statuses loosely', () => {
    expect(describeCdmStatus(s('checking', null))).toBe('Checking…')
    expect(describeCdmStatus(s('checking', 'checking', '4.10'))).toBe('Checking for updates…')
    expect(describeCdmStatus(s('checking', 'downloading_diff'))).toBe('Downloading…')
    expect(describeCdmStatus(s('checking', 'downloading'))).toBe('Downloading…')
    expect(describeCdmStatus(s('checking', 'updating'))).toBe('Installing…')
    expect(describeCdmStatus(s('checking', 'up-to-date'))).toBe('Finishing up…')
  })

  it('shows unknown statuses verbatim instead of hiding them', () => {
    expect(describeCdmStatus(s('checking', 'can_update'))).toBe('Can update…')
  })
})
