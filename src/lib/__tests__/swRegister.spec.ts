import { describe, expect, it } from 'vitest'
import { formatServiceWorkerError } from '../swRegister'

describe('formatServiceWorkerError', () => {
  it('maps Chrome service-worker denial to Indonesian guidance', () => {
    const err = formatServiceWorkerError(
      new Error(
        'Failed to get a ServiceWorkerRegistration: The user denied permission to use Service Worker.',
      ),
    )
    expect(err.message).toContain('Service Worker')
    expect(err.message).toContain('bukan izin notifikasi')
  })
})
