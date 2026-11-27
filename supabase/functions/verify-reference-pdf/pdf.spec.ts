// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { checkPublicPdf } from './pdf'
import { readPdfProbe, type PdfProbe } from './pinnedGet'

const url = 'https://journal.example.edu/document'
const pdfResponse = { status: 206, contentType: 'application/pdf', contentRange: 'bytes 0-1023/4096', prefix: '%PDF-1.7' }

function transport() {
  return {
    resolve: vi.fn(async (_hostname: string): Promise<string[]> => ['93.184.216.34']),
    get: vi.fn(async (_url: URL, _address: string): Promise<PdfProbe> => pdfResponse),
  }
}

describe('public PDF checks', () => {
  it('accepts a PDF response without relying on the file extension', async () => {
    const client = transport()
    await expect(checkPublicPdf(url, client)).resolves.toBe(url)
    expect(client.get).toHaveBeenCalledWith(new URL(url), '93.184.216.34', expect.any(AbortSignal))
  })

  it('resolves and validates the destination of each redirect', async () => {
    const client = transport()
    client.get.mockResolvedValueOnce({ status: 302, location: 'https://cdn.example.edu/paper.pdf' })
    client.resolve.mockResolvedValueOnce(['93.184.216.34']).mockResolvedValueOnce(['2606:2800:220:1:248:1893:25c8:1946'])
    await expect(checkPublicPdf(url, client)).resolves.toBe(url)
    expect(client.resolve.mock.calls.map(([host]) => host)).toEqual(['journal.example.edu', 'cdn.example.edu'])
    expect(client.get.mock.calls[1]?.[1]).toBe('2606:2800:220:1:248:1893:25c8:1946')
  })

  it('blocks a nonpublic address before connecting to the redirect destination', async () => {
    const client = transport()
    client.get.mockResolvedValueOnce({ status: 302, location: 'https://cdn.example.edu/paper.pdf' })
    client.resolve.mockResolvedValueOnce(['93.184.216.34']).mockResolvedValueOnce(['93.184.216.34', '192.168.1.1'])
    await expect(checkPublicPdf(url, client)).rejects.toMatchObject({ code: 'invalid_url' })
    expect(client.get).toHaveBeenCalledTimes(1)
  })

  it.each([
    [{ status: 200, contentType: 'text/html', prefix: '<!doctype' }, 'not_pdf'],
    [{ status: 200, contentType: 'application/pdf', prefix: 'not a pdf' }, 'not_pdf'],
    [{ ...pdfResponse, contentRange: 'bytes 8-1023/4096' }, 'not_pdf'],
    [{ status: 403 }, 'inaccessible'],
    [{ status: 404 }, 'inaccessible'],
    [{ status: 503 }, 'unavailable'],
  ] as const)('reports an actionable outcome for response %j', async (response, code) => {
    const client = transport()
    client.get.mockResolvedValueOnce(response)
    await expect(checkPublicPdf(url, client)).rejects.toMatchObject({ code })
  })

  it('bounds redirect chains', async () => {
    const client = transport()
    client.get.mockResolvedValue({ status: 301, location: '/document' })
    await expect(checkPublicPdf(url, client)).rejects.toMatchObject({ code: 'inaccessible' })
    expect(client.get).toHaveBeenCalledTimes(4)
  })
})

function socket(...fragments: string[]) {
  const read = vi.fn(async (target: Uint8Array): Promise<number | null> => {
    const chunk = fragments.shift()
    if (!chunk) return null
    const bytes = new TextEncoder().encode(chunk)
    target.set(bytes)
    return bytes.length
  })
  return { read }
}

describe('bounded HTTP PDF probe', () => {
  it('reads a split, chunked PDF prefix after an informational response', async () => {
    const source = socket('HTTP/1.1 103 Early Hints\r\n\r\nHTTP/1.1 200 OK\r\nContent-Type: application/pdf\r\n',
      'Transfer-Encoding: chunked\r\n\r\n3\r\n%PD\r\n', '5\r\nF-1.7\r\n')
    await expect(readPdfProbe(source)).resolves.toMatchObject({ status: 200, prefix: '%PDF-1.7' })
    expect(source.read).toHaveBeenCalledTimes(3)
  })

  it('stops before reading the body of an HTML response', async () => {
    const source = socket('HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n\r\n', '<html>login</html>')
    await expect(readPdfProbe(source)).resolves.toMatchObject({ status: 200, contentType: 'text/html' })
    expect(source.read).toHaveBeenCalledTimes(1)
  })

  it('rejects oversized response headers', async () => {
    const source = socket(...Array.from({ length: 20 }, () => 'a'.repeat(1024)))
    await expect(readPdfProbe(source)).rejects.toThrow('oversized')
    expect(source.read).toHaveBeenCalledTimes(16)
  })
})
