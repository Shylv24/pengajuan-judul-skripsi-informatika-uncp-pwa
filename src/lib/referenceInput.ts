export const MAX_CITATION_LENGTH = 2_000
export const MAX_DOCUMENT_URL_LENGTH = 2_048

const standaloneUrl = /^(?:[a-z][a-z\d+.-]*:\/\/\S+|(?:[a-z\d-]+\.)+[a-z]{2,}(?:[/?#]\S*)?)$/i

export function citationError(input: string): string {
  const citation = input.trim()
  if (!citation) return 'Tulis sitasi lengkap untuk referensi ini.'
  if (citation.length > MAX_CITATION_LENGTH) return 'Sitasi maksimal 2.000 karakter.'
  if (standaloneUrl.test(citation)) return 'Pilih Tautan PDF publik untuk menambahkan tautan.'
  return ''
}

export function publicPdfHref(input: string | null | undefined): string | null {
  const value = input?.trim()
  if (!value || value.length > MAX_DOCUMENT_URL_LENGTH || !/^https:\/\//i.test(value)) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.port && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}
