import type { FunctionalComponent } from 'vue'
import {
  LayoutGrid,
  ClipboardCheck,
  CalendarDays,
  SlidersHorizontal,
  Users,
  GraduationCap,
  FormInput,
  BookOpen,
  Bell,
  Wallet,
} from 'lucide-vue-next'

export type AdminTab =
  | 'overview'
  | 'verification'
  | 'payments'
  | 'schedules'
  | 'rules'
  | 'form'
  | 'guides'
  | 'notifications'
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
  { id: 'payments', label: 'Pembayaran', icon: Wallet },
  { id: 'schedules', label: 'Jadwal', icon: CalendarDays },
  { id: 'rules', label: 'Kriteria', icon: SlidersHorizontal },
  { id: 'form', label: 'Formulir', icon: FormInput },
  { id: 'guides', label: 'Panduan', icon: BookOpen },
  { id: 'notifications', label: 'Notifikasi', icon: Bell },
  { id: 'students', label: 'Mahasiswa', icon: Users },
  { id: 'supervisors', label: 'Dosen', icon: GraduationCap },
]

export const ADMIN_NAV_GROUPS = [
  { label: 'Operasional', ids: ['overview', 'verification', 'payments', 'students', 'supervisors'] },
  { label: 'Pengaturan', ids: ['schedules', 'rules', 'form', 'guides', 'notifications'] },
] as const satisfies ReadonlyArray<{ label: string; ids: readonly AdminTab[] }>

const VALID_TABS = new Set<AdminTab>(ADMIN_NAV_ITEMS.map((i) => i.id))

export function parseAdminTab(value: unknown): AdminTab | null {
  if (typeof value !== 'string') return null
  return VALID_TABS.has(value as AdminTab) ? (value as AdminTab) : null
}

export function adminTabIndex(tab: AdminTab): number {
  return ADMIN_NAV_ITEMS.findIndex((item) => item.id === tab)
}

export function getAdminTabItem(tab: AdminTab): AdminNavItem {
  return ADMIN_NAV_ITEMS[adminTabIndex(tab)] ?? ADMIN_NAV_ITEMS[0]
}

export function adjacentAdminTab(tab: AdminTab, direction: -1 | 1): AdminTab | null {
  const next = adminTabIndex(tab) + direction
  if (next < 0 || next >= ADMIN_NAV_ITEMS.length) return null
  return ADMIN_NAV_ITEMS[next].id
}
