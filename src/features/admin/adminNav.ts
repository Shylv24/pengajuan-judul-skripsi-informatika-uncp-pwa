import type { FunctionalComponent } from 'vue'
import {
  LayoutGrid,
  ClipboardCheck,
  CalendarDays,
  SlidersHorizontal,
  Users,
  GraduationCap,
} from 'lucide-vue-next'

export type AdminTab =
  | 'overview'
  | 'verification'
  | 'schedules'
  | 'rules'
  | 'students'
  | 'supervisors'

export interface AdminNavItem {
  id: AdminTab
  label: string
  icon: FunctionalComponent
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutGrid },
  { id: 'verification', label: 'Verifikasi', icon: ClipboardCheck },
  { id: 'schedules', label: 'Jadwal', icon: CalendarDays },
  { id: 'rules', label: 'Kriteria', icon: SlidersHorizontal },
  { id: 'students', label: 'Mahasiswa', icon: Users },
  { id: 'supervisors', label: 'Dosen', icon: GraduationCap },
]

const VALID_TABS = new Set<AdminTab>(ADMIN_NAV_ITEMS.map((i) => i.id))

export function parseAdminTab(value: unknown): AdminTab | null {
  if (typeof value !== 'string') return null
  return VALID_TABS.has(value as AdminTab) ? (value as AdminTab) : null
}
