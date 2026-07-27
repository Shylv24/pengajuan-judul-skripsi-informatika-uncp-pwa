import Dexie, { type Table } from 'dexie'
import type { Concentration, ProposalStatus } from './supabase/types'
import { isUuid } from './uuid'

// Locally-persisted proposal draft. `dirty` marks records that still need
// to be pushed to Supabase; `client_id` is the idempotency key reused on
// the server upsert so replays never create duplicates.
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

export async function listDirtyDrafts(): Promise<LocalDraft[]> {
  return db.drafts.filter((d) => d.dirty === true).toArray()
}

export async function markSynced(clientId: string): Promise<void> {
  const existing = await db.drafts.get(clientId)
  if (existing) await db.drafts.put({ ...existing, dirty: false })
}

export async function deleteLocalDraft(clientId: string): Promise<void> {
  await db.drafts.delete(clientId)
}

/** Drop offline rows that can never sync (non-UUID client_id). */
export async function removeInvalidDrafts(): Promise<number> {
  const all = await db.drafts.toArray()
  const invalid = all.filter((d) => !isUuid(d.client_id))
  if (invalid.length) {
    await db.drafts.bulkDelete(invalid.map((d) => d.client_id))
  }
  return invalid.length
}
