import { supabase } from './client'
import type { NotificationRule } from './types'

export async function listNotificationRules(): Promise<NotificationRule[]> {
  const { data, error } = await supabase
    .from('notification_rules')
    .select('*')
    .order('rule_key', { ascending: true })
  if (error) throw error
  return (data ?? []) as NotificationRule[]
}

export async function updateNotificationRule(
  id: string,
  patch: Partial<
    Pick<
      NotificationRule,
      | 'label'
      | 'description'
      | 'is_enabled'
      | 'title_template'
      | 'body_template'
      | 'send_time'
      | 'timezone'
      | 'interval_days'
    >
  >,
): Promise<NotificationRule> {
  const { data, error } = await supabase
    .from('notification_rules')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as NotificationRule
}

export interface NotificationDispatchResult {
  ok: boolean
  via?: 'cron' | 'admin'
  scheduled?: unknown[]
  rules?: Record<string, unknown>
  result?: Record<string, unknown>
  error?: string
}

/** Invoke Edge Function to run automation / send pending announcements. */
export async function runNotificationDispatch(input?: {
  mode?: 'cron' | 'send_manual' | 'force_rules'
  announcementId?: string
  force?: boolean
}): Promise<NotificationDispatchResult> {
  const { data, error } = await supabase.functions.invoke('notification-dispatch', {
    body: {
      mode: input?.mode ?? 'force_rules',
      announcement_id: input?.announcementId,
      force: input?.force ?? true,
    },
  })
  if (error) throw error
  return (data ?? { ok: true }) as NotificationDispatchResult
}
