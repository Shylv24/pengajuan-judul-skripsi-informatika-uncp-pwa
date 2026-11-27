// Domain types shared across the app. Mirrors the Supabase schema
// (supabase/migrations). Keep in sync when the schema changes.

export type UserRole = 'student' | 'kaprodi' | 'admin'
export type StudentStatus = 'reguler' | 'konversi'
export type AcademicTerm = 'ganjil' | 'genap'
export type Concentration = 'rpl' | 'jaringan' | 'sig' | 'multimedia' | 'desain_web'
export type ProposalStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'revision_required'
  | 'approved'
  | 'rejected'
  | 'completed'

export type VerificationRequestStatus = 'pending' | 'approved' | 'rejected'

export interface Profile {
  id: string
  role: UserRole
  nim: string | null
  full_name: string
  phone: string | null
  email: string | null
  student_status: StudentStatus | null
  concentration: Concentration | null
  total_sks: number
  current_semester: number
  pdk_completed: boolean
  is_registered_current_semester: boolean
  cohort_year: number | null
  eligibility_verified_at: string | null
  google_email: string | null
  created_at: string
  updated_at: string
}

export interface EligibilityVerificationRequest {
  id: string
  student_id: string
  status: VerificationRequestStatus
  student_note: string | null
  admin_note: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export interface AcademicYear {
  id: string
  label: string
  is_current: boolean
  created_at: string
}

export interface AcademicPeriod {
  id: string
  academic_year_id: string
  term: AcademicTerm
  is_current: boolean
  created_at: string
  /** Joined from academic_years when listed. */
  academic_year?: AcademicYear | null
  /** Display label e.g. "2025/2026 Ganjil". */
  label?: string
}

export interface EligibilityRule {
  rule_key: string
  rule_value: string
  is_active: boolean
  updated_at: string
}

export interface PaymentImport {
  id: string
  imported_by: string | null
  academic_period_id: string
  file_name: string
  row_count: number
  matched_count: number
  unmatched_count: number
  auto_approved_count: number
  created_at: string
  /** Joined from academic_periods when listed. */
  academic_period?: AcademicPeriod | null
  /** Joined from profiles when listed. */
  importer?: Pick<Profile, 'id' | 'full_name' | 'email'> | null
}

export interface PaymentRecord {
  id: string
  nim: string
  academic_period_id: string
  import_id: string | null
  paid_at: string
  created_at: string
}

export type WritingGuideCategory = 'proposal' | 'skripsi' | 'lainnya'

export interface WritingGuide {
  id: string
  title: string
  description: string
  category: WritingGuideCategory
  file_path: string
  file_size_kb: number
  visible_after_approval: boolean
  is_active: boolean
  sort_order: number
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface PaymentImportResult {
  importId: string
  rowCount: number
  inserted: number
  updated: number
  matched: number
  unmatchedCount: number
  unmatchedNims: (string | null)[]
  autoApproved: number
}

export interface SubmissionSchedule {
  id: string
  academic_period_id: string
  day_of_week: number
  is_active: boolean
}

export interface Supervisor {
  id: string
  full_name: string
  nidn: string | null
  nuptk: string | null
  bidang: string
  is_active: boolean
  created_at: string
}

export interface Proposal {
  id: string
  client_id: string
  student_id: string
  academic_year_id: string
  academic_period_id: string
  concentration: Concentration
  research_theme: string
  research_location: string
  proposed_title: string
  problem_statement: string
  proposed_solution: string
  extra_answers: Record<string, string>
  status: ProposalStatus
  submission_stage: string | null
  revision_notes: string | null
  supervisor_1_id: string | null
  supervisor_2_id: string | null
  approved_by: string | null
  approved_at: string | null
  submitted_at: string | null
  created_at: string
  updated_at: string
}

export type FormFieldType = 'short_text' | 'long_text' | 'select' | 'references' | 'theme_select'
export type FormStorageKind = 'proposal_column' | 'extra'

export type ProposalColumnKey =
  | 'problem_statement'
  | 'proposed_solution'
  | 'proposed_title'
  | 'research_theme'
  | 'research_location'

export interface FormField {
  id: string
  field_key: string
  label: string
  help_text: string
  field_type: FormFieldType
  storage_kind: FormStorageKind
  proposal_column: ProposalColumnKey | null
  min_words: number | null
  min_count: number | null
  required: boolean
  sort_order: number
  is_active: boolean
  is_system: boolean
  print_on_cover: boolean
  print_on_attachment: boolean
  options: Array<{ value: string; label: string }>
  created_at: string
  updated_at: string
}

export interface ResearchTheme {
  id: string
  academic_year_id: string
  concentration: Concentration
  title: string
  description: string
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ProposalReference {
  id: string
  proposal_id: string
  citation_text: string
  sort_order: number
  file_path: string | null
  document_url: string | null
  document_verified_at: string | null
  created_at: string
}

export interface ProposalTitleMatch {
  proposal_id: string
  title: string
  period_label: string | null
  score: number
  reason: 'exact' | 'shared_terms' | 'spelling'
  matched_terms: string[]
  location: string | null
  location_relation: 'same' | 'different' | 'unknown'
}

export interface ProposalTitleSimilarity {
  archive_count: number
  checked_at: string
  title_missing: boolean
  matches: ProposalTitleMatch[]
}

export interface ApprovalLog {
  id: string
  proposal_id: string
  actor_id: string | null
  action: string
  notes: string | null
  created_at: string
}

export interface EligibilityResult {
  ok: boolean
  reason: string
}

export type AnnouncementSource = 'manual' | 'automation'
export type NotificationRuleKey =
  | 'submission_open'
  | 'submission_closed'
  | 'verified_not_submitted'
  | 'custom'

export interface Announcement {
  id: string
  title: string
  body: string
  audience: 'student'
  source: AnnouncementSource
  rule_id: string | null
  target_user_id: string | null
  scheduled_at: string | null
  sent_at: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface NotificationRule {
  id: string
  rule_key: NotificationRuleKey
  label: string
  description: string
  is_enabled: boolean
  title_template: string
  body_template: string
  /** HH:MM:SS from Postgres time */
  send_time: string
  timezone: string
  interval_days: number | null
  last_run_at: string | null
  created_at: string
  updated_at: string
}

export const CONCENTRATION_LABELS: Record<Concentration, string> = {
  rpl: 'Rekayasa Perangkat Lunak',
  jaringan: 'Jaringan Komputer',
  sig: 'Sistem Informasi Geografis',
  multimedia: 'Multimedia',
  desain_web: 'Desain Web',
}

export const STATUS_LABELS: Record<ProposalStatus, string> = {
  draft: 'Draf',
  submitted: 'Terkirim',
  under_review: 'Sedang Ditinjau',
  revision_required: 'Perlu Revisi',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  completed: 'Selesai',
}
