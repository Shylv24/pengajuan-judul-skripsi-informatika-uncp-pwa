import Dexie, { type Table } from 'dexie'
import type { Concentration, FormField, ProposalStatus } from './supabase/types'
import { isUuid } from './uuid'

// Locally-persisted proposal draft. `dirty` marks records that still need
// to be pushed to Supabase. The server version identifies the row we edited.
export interface LocalDraft {
  client_id: string
  student_id: string
  academic_year_id: string | null
  academic_period_id: string | null
  concentration: Concentration | null
  research_theme: string
  research_location: string
  proposed_title: string
  problem_statement: string
  proposed_solution: string
  extra_answers: Record<string, string>
  status: ProposalStatus
  dirty: boolean
  updated_at: string
  server_version?: string
  server_id?: string
  conflict?: boolean
  form_fields?: FormField[]
}

class AppDatabase extends Dexie {
  drafts!: Table<LocalDraft, string>

  constructor() {
    super('skripsi-proposal-pwa')
    this.version(1).stores({
      drafts: 'client_id, student_id, dirty, updated_at',
    })
    // v2: optional extra_answers on draft objects (no index changes).
    this.version(2).stores({
      drafts: 'client_id, student_id, dirty, updated_at',
    })
    this.version(3).stores({
      drafts: 'client_id, student_id, dirty, updated_at',
    })
  }
}

export const db = new AppDatabase()

export async function saveLocalDraft(draft: LocalDraft): Promise<void> {
  await db.drafts.put(draft)
}

export async function getLocalDraft(clientId: string): Promise<LocalDraft | undefined> {
  return db.drafts.get(clientId)
}

export async function listLocalDrafts(studentId: string): Promise<LocalDraft[]> {
  return db.drafts.where('student_id').equals(studentId).filter((draft) => isUuid(draft.client_id)).sortBy('updated_at')
}

export async function listDirtyDrafts(studentId: string): Promise<LocalDraft[]> {
  return db.drafts.where('student_id').equals(studentId).filter((draft) => draft.dirty && !draft.conflict && isUuid(draft.client_id)).toArray()
}

export async function recordDraftSync(
  draft: LocalDraft,
  result: { id: string; updated_at: string } | null,
): Promise<void> {
  await db.drafts.where('client_id').equals(draft.client_id).modify((current) => {
    if (current.student_id !== draft.student_id || current.server_version !== draft.server_version) return
    if (!result) {
      current.conflict = true
      return
    }
    if (current.updated_at === draft.updated_at) current.dirty = false
    current.server_version = result.updated_at
    current.server_id = result.id
  })
}

export async function deleteLocalDraft(clientId: string): Promise<void> {
  await db.drafts.delete(clientId)
}
