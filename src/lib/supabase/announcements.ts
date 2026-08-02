import { supabase } from './client'
import type { Announcement } from './types'

export async function listAnnouncements(limit = 50): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as Announcement[]
}

/** Sent announcements visible to the current student (RLS-filtered). */
export async function listMyAnnouncements(limit = 40): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .not('sent_at', 'is', null)
    .order('sent_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as Announcement[]
}

export async function listMyAnnouncementReadIds(): Promise<Set<string>> {
  const { data, error } = await supabase.from('announcement_reads').select('announcement_id')
  if (error) throw error
  return new Set((data ?? []).map((r) => r.announcement_id as string))
}

export async function markAnnouncementRead(announcementId: string, userId: string): Promise<void> {
  const { error } = await supabase.from('announcement_reads').upsert(
    { user_id: userId, announcement_id: announcementId, read_at: new Date().toISOString() },
    { onConflict: 'user_id,announcement_id' },
  )
  if (error) throw error
}

export async function markAnnouncementsRead(announcementIds: string[], userId: string): Promise<void> {
  if (announcementIds.length === 0) return
  const rows = announcementIds.map((announcement_id) => ({
    user_id: userId,
    announcement_id,
    read_at: new Date().toISOString(),
  }))
  const { error } = await supabase
    .from('announcement_reads')
    .upsert(rows, { onConflict: 'user_id,announcement_id' })
  if (error) throw error
}

export async function createAnnouncement(input: {
  title: string
  body: string
  createdBy: string
  scheduledAt?: string | null
  source?: Announcement['source']
  ruleId?: string | null
  targetUserId?: string | null
}): Promise<Announcement> {
  const { data, error } = await supabase
    .from('announcements')
    .insert({
      title: input.title.trim(),
      body: input.body.trim(),
      audience: 'student',
      source: input.source ?? 'manual',
      rule_id: input.ruleId ?? null,
      target_user_id: input.targetUserId ?? null,
      scheduled_at: input.scheduledAt ?? null,
      sent_at: null,
      created_by: input.createdBy,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as Announcement
}

export async function deleteAnnouncement(announcementId: string): Promise<void> {
  const { error } = await supabase.from('announcements').delete().eq('id', announcementId)
  if (error) throw error
}
