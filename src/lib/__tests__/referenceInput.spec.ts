import { describe, expect, it } from 'vitest'
import { citationError, publicPdfHref } from '../referenceInput'

describe('reference entry inputs', () => {
  it('accepts a written citation with an inline DOI', () => {
    expect(citationError('Penulis. (2024). Artikel. Jurnal Contoh. https://doi.org/10.1000/xyz')).toBe('')
  })

  it.each(['https://jurnal.example.edu/paper.pdf', 'doi.org/10.1000/xyz'])('directs a standalone URL to PDF verification', (url) => {
    expect(citationError(url)).toContain('Tautan PDF publik')
  })

  it('requires citation text', () => {
    expect(citationError(' \n\t ')).toContain('Tulis sitasi')
  })

  it('renders only a safe HTTPS document href', () => {
    expect(publicPdfHref(' https://jurnal.example.edu/paper.pdf ')).toBe('https://jurnal.example.edu/paper.pdf')
    expect(publicPdfHref('http://jurnal.example.edu/paper.pdf')).toBeNull()
    expect(publicPdfHref('javascript:void(0)')).toBeNull()
    expect(publicPdfHref(null)).toBeNull()
  })
})
