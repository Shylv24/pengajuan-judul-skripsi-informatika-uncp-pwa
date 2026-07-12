export interface PushEnvironment {
  isBrave: boolean
  isEdge: boolean
  hints: string[]
}

/** Detect browser quirks that commonly break FCM push subscription. */
export async function detectPushEnvironment(): Promise<PushEnvironment> {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const braveNav = navigator as Navigator & { brave?: { isBrave?: () => Promise<boolean> } }
  let isBrave = false
  try {
    isBrave = Boolean(await braveNav.brave?.isBrave?.())
  } catch {
    isBrave = /Brave/i.test(ua)
  }

  const isEdge = /Edg\//.test(ua)
  const hints: string[] = []

  if (isBrave) {
    hints.push(
      'Brave: buka brave://settings/privacy → aktifkan "Use Google services for push messaging", lalu muat ulang.',
    )
  }
  if (isEdge) {
    hints.push('Edge: pastikan pelindung pelacakan tidak memblokir Google/FCM untuk situs ini.')
  }
  hints.push('Matikan VPN atau DNS filter (AdGuard, Pi-hole) yang memblokir Google.')
  hints.push('Coba Google Chrome biasa jika browser saat ini masih gagal.')

  return { isBrave, isEdge, hints }
}
