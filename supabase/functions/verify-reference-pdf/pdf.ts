import { lookup } from 'node:dns/promises'
import { BlockList, isIP } from 'node:net'
import { getPinnedPdf, isPdfResponse, type PdfProbe } from './pinnedGet.ts'

export type PdfCheckCode = 'invalid_url' | 'inaccessible' | 'not_pdf' | 'unavailable'

export class PdfCheckError extends Error {
  constructor(readonly code: PdfCheckCode) {
    super(code)
  }
}

interface PdfTransport {
  resolve(hostname: string, signal: AbortSignal): Promise<string[]>
  get(url: URL, address: string, signal: AbortSignal): Promise<PdfProbe>
}

const blockedIps = new BlockList()
const specialIpv4: [string, number][] = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]
for (const [address, prefix] of specialIpv4) blockedIps.addSubnet(address, prefix, 'ipv4')
blockedIps.addSubnet('2001::', 23, 'ipv6')
blockedIps.addSubnet('2001:db8::', 32, 'ipv6')
blockedIps.addSubnet('2002::', 16, 'ipv6')
blockedIps.addSubnet('3fff::', 20, 'ipv6')

const globalIpv6 = new BlockList()
globalIpv6.addSubnet('2000::', 3, 'ipv6')

function isPublicAddress(address: string): boolean {
  const family = isIP(address)
  if (family === 4) return !blockedIps.check(address, 'ipv4')
  return family === 6 && !address.includes('%') && globalIpv6.check(address, 'ipv6')
    && !blockedIps.check(address, 'ipv6')
}

const dnsName = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i
const redirects = new Set([301, 302, 303, 307, 308])

export function parsePublicPdfUrl(input: string): URL {
  const value = input.trim()
  if (value.length > 2048 || !/^https:\/\//i.test(value) || /[\\\s]/u.test(value)) {
    throw new PdfCheckError('invalid_url')
  }
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new PdfCheckError('invalid_url')
  }
  const host = url.hostname
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !dnsName.test(host)
      || isIP(host) || /(?:^|\.)(?:localhost|local|internal|test|invalid|example|onion|arpa)$/i.test(host)) {
    throw new PdfCheckError('invalid_url')
  }
  url.hash = ''
  if (url.href.length > 2048) throw new PdfCheckError('invalid_url')
  return url
}

const directTransport: PdfTransport = {
  resolve(hostname, signal) {
    return new Promise((resolve, reject) => {
      signal.throwIfAborted()
      const abort = () => reject(signal.reason)
      signal.addEventListener('abort', abort, { once: true })
      void lookup(hostname, { all: true }).then(
        (results) => resolve(results.map((result) => result.address)),
        reject,
      ).finally(() => signal.removeEventListener('abort', abort))
    })
  },

  get: getPinnedPdf,
}

export async function checkPublicPdf(input: string, transport = directTransport): Promise<string> {
  const initial = parsePublicPdfUrl(input).href
  const signal = AbortSignal.timeout(8_000)
  let url = new URL(initial)
  try {
    for (let hop = 0; hop <= 3; hop++) {
      const addresses = await transport.resolve(url.hostname, signal)
      signal.throwIfAborted()
      if (!addresses.length) throw new PdfCheckError('inaccessible')
      if (addresses.some((address) => !isPublicAddress(address))) throw new PdfCheckError('invalid_url')

      const address = addresses.find((ip) => isIP(ip) === 4) ?? addresses[0]
      const result = await transport.get(url, address, signal)
      if (redirects.has(result.status)) {
        if (!result.location || hop === 3) throw new PdfCheckError('inaccessible')
        const nextUrl = URL.parse(result.location, url)
        if (!nextUrl) throw new PdfCheckError('invalid_url')
        url = parsePublicPdfUrl(nextUrl.href)
        continue
      }
      if (result.status >= 500 || result.status === 429 || result.status === 408) {
        throw new PdfCheckError('unavailable')
      }
      if (result.status < 200 || result.status >= 300) throw new PdfCheckError('inaccessible')
      if (!isPdfResponse(result) || !/^%PDF-\d\.\d$/.test(result.prefix ?? '')) {
        throw new PdfCheckError('not_pdf')
      }
      return initial
    }
  } catch (error) {
    if (error instanceof PdfCheckError) throw error
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOTFOUND') {
      throw new PdfCheckError('inaccessible')
    }
    throw new PdfCheckError('unavailable')
  }
  throw new PdfCheckError('inaccessible')
}
