export interface PdfProbe {
  status: number
  location?: string
  contentType?: string
  contentRange?: string
  prefix?: string
}

const headerLimit = 16_384
const prefixLength = 8

export function isPdfResponse(response: PdfProbe): boolean {
  return (response.status === 200 || (response.status === 206 && /^bytes 0-\d+\/(?:\d+|\*)$/i.test(response.contentRange ?? '')))
    && response.contentType?.split(';', 1)[0].trim().toLowerCase() === 'application/pdf'
}

function chunkedPrefix(body: string): string | undefined {
  let offset = 0
  let prefix = ''
  while (prefix.length < prefixLength) {
    const end = body.indexOf('\r\n', offset)
    if (end < 0) return undefined
    const length = body.slice(offset, end).split(';', 1)[0]
    if (!/^[a-f\d]{1,15}$/i.test(length)) throw new Error('Invalid HTTP chunk length')
    const size = Number.parseInt(length, 16)
    if (size === 0) return prefix
    const need = Math.min(size, prefixLength - prefix.length)
    const start = end + 2
    if (body.length < start + need) return undefined
    prefix += body.slice(start, start + need)
    if (prefix.length === prefixLength) return prefix
    offset = start + size + 2
    if (body.length < offset) return undefined
    if (body.slice(offset - 2, offset) !== '\r\n') throw new Error('Invalid HTTP chunk delimiter')
  }
  return prefix
}

export async function readPdfProbe(socket: Pick<Deno.Conn, 'read'>): Promise<PdfProbe> {
  const bytes = new Uint8Array(1024)
  const decoder = new TextDecoder('latin1')
  let received = ''
  let remainingHeaders = headerLimit

  async function read(): Promise<boolean> {
    const count = await socket.read(bytes)
    if (count === null) return false
    received += decoder.decode(bytes.subarray(0, count))
    return true
  }

  for (;;) {
    let end = received.indexOf('\r\n\r\n')
    while (end < 0 && received.length < remainingHeaders && await read()) {
      end = received.indexOf('\r\n\r\n')
    }
    if (end < 0 || end + 4 > remainingHeaders) throw new Error('Invalid or oversized HTTP response headers')
    remainingHeaders -= end + 4

    const [statusLine, ...lines] = received.slice(0, end).split('\r\n')
    const status = Number(/^HTTP\/1\.[01] ([1-5]\d{2})(?: |$)/.exec(statusLine)?.[1])
    if (!status) throw new Error('Invalid HTTP status')
    received = received.slice(end + 4)
    if (status < 200 && status !== 101) continue

    const headers = new Headers()
    for (const line of lines) {
      const colon = line.indexOf(':')
      if (colon <= 0) throw new Error('Invalid HTTP header')
      headers.append(line.slice(0, colon), line.slice(colon + 1).trim())
    }
    const result: PdfProbe = {
      status,
      location: headers.get('location') ?? undefined,
      contentType: headers.get('content-type') ?? undefined,
      contentRange: headers.get('content-range') ?? undefined,
    }
    if (!isPdfResponse(result)) return result

    const encoding = headers.get('content-encoding')?.toLowerCase()
    const transfer = headers.get('transfer-encoding')?.toLowerCase()
    if ((encoding && encoding !== 'identity') || (transfer && transfer !== 'chunked')) return result

    for (;;) {
      const prefix = transfer === 'chunked'
        ? chunkedPrefix(received)
        : received.length >= prefixLength ? received.slice(0, prefixLength) : undefined
      if (prefix !== undefined) return { ...result, prefix }
      if (received.length >= 1024 || !await read()) return result
    }
  }
}

export function getPinnedPdf(url: URL, address: string, signal: AbortSignal): Promise<PdfProbe> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    let connection: Deno.TcpConn | Deno.TlsConn | undefined
    const close = () => {
      try { connection?.close() } catch { /* A TLS upgrade consumes the TCP connection. */ }
    }
    const abort = () => {
      close()
      reject(signal.reason)
    }
    signal.addEventListener('abort', abort, { once: true })

    async function get() {
      // Keep TLS certificate verification on the original host while dialing only the vetted IP.
      const tcp = await Deno.connect({ hostname: address, port: 443 })
      connection = tcp
      signal.throwIfAborted()
      const tls = await Deno.startTls(tcp, { hostname: url.hostname, alpnProtocols: ['http/1.1'] })
      connection = tls
      signal.throwIfAborted()

      const request = new TextEncoder().encode([
        `GET ${url.pathname}${url.search} HTTP/1.1`,
        `Host: ${url.hostname}`,
        'Accept: application/pdf',
        'Accept-Encoding: identity',
        'Range: bytes=0-1023',
        'Connection: close',
        '\r\n',
      ].join('\r\n'))
      let sent = 0
      while (sent < request.length) sent += await tls.write(request.subarray(sent))
      return readPdfProbe(tls)
    }

    void get().then(resolve, reject).finally(() => {
      signal.removeEventListener('abort', abort)
      close()
    })
  })
}
