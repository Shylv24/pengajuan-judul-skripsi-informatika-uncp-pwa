import { describe, expect, it } from 'vitest'
import type { ResearchTheme } from '@/lib/supabase/types'

function filterThemes(
  themes: ResearchTheme[],
  concentration: string,
  yearId: string,
): ResearchTheme[] {
  return themes.filter(
    (t) =>
      t.is_active &&
      t.concentration === concentration &&
      t.academic_year_id === yearId,
  )
}

describe('research theme filtering', () => {
  const themes: ResearchTheme[] = [
    {
      id: '1',
      academic_year_id: 'y1',
      concentration: 'desain_web',
      title: 'Mobile App/Web App berbasis PWA',
      description: '',
      sort_order: 10,
      is_active: true,
      created_at: '',
      updated_at: '',
    },
    {
      id: '2',
      academic_year_id: 'y1',
      concentration: 'rpl',
      title: 'Penerapan Machine Learning',
      description: '',
      sort_order: 10,
      is_active: true,
      created_at: '',
      updated_at: '',
    },
    {
      id: '3',
      academic_year_id: 'y1',
      concentration: 'desain_web',
      title: 'Desain UI/UX',
      description: '',
      sort_order: 20,
      is_active: false,
      created_at: '',
      updated_at: '',
    },
  ]

  it('returns only active themes for concentration and year', () => {
    const result = filterThemes(themes, 'desain_web', 'y1')
    expect(result.map((t) => t.title)).toEqual(['Mobile App/Web App berbasis PWA'])
  })
})
