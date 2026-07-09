import type { FunctionalComponent } from 'vue'
import { Home, FileText, Bell, User } from 'lucide-vue-next'

export interface StudentNavItem {
  label: string
  routeName: string
  icon: FunctionalComponent
  match: string[]
  badge?: boolean
}

export const STUDENT_NAV_ITEMS: StudentNavItem[] = [
  { label: 'Beranda', routeName: 'student-dashboard', icon: Home, match: ['student-dashboard'] },
  {
    label: 'Pengajuan',
    routeName: 'student-proposals',
    icon: FileText,
    match: ['student-proposals', 'proposal-form'],
  },
  {
    label: 'Notifikasi',
    routeName: 'notifications',
    icon: Bell,
    match: ['notifications'],
    badge: true,
  },
  { label: 'Profil', routeName: 'profile', icon: User, match: ['profile'] },
]

export function resolveStudentNavKey(routeName: string | null | undefined): string {
  if (!routeName) return ''
  const item = STUDENT_NAV_ITEMS.find((i) => i.match.includes(routeName))
  return item?.routeName ?? ''
}
