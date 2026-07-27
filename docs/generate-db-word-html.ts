import { writeFileSync } from 'fs'
import { join } from 'path'

type Field = { name: string; type: string; ket?: string; pk?: boolean }

const TH =
  'style="border-top:1pt solid #000000;border-bottom:1pt solid #000000;border-left:none;border-right:none;padding:4px 6px;font-family:\'Times New Roman\',serif;font-size:11pt;font-weight:normal;text-align:center;"'
const TD =
  'style="border:none;padding:4px 6px;font-family:\'Times New Roman\',serif;font-size:11pt;font-weight:normal;text-align:center;"'
const TD_LAST =
  'style="border-bottom:1pt solid #000000;border-left:none;border-right:none;padding:4px 6px;font-family:\'Times New Roman\',serif;font-size:11pt;font-weight:normal;text-align:center;"'

function len(type: string): string {
  const t = type.toLowerCase()
  if (t === 'uuid') return '36'
  if (t === 'integer') return '11'
  if (t === 'smallint') return '2'
  if (t === 'boolean') return '1'
  return ''
}

function ketCell(k?: string): string {
  if (!k) return `<td ${TD}></td>`
  return `<td ${TD}><span style="font-style:italic;">${k}</span></td>`
}

function fieldRow(f: Field, last: boolean, odd: boolean): string {
  const bg = odd ? ' bgcolor="#D9D9D9"' : ''
  const td = last ? TD_LAST : TD
  const nameClass = f.pk ? 'text-decoration:underline;font-style:italic;' : 'font-style:italic;'
  return `<tr${bg}><td ${td}><span style="${nameClass}">${f.name}</span></td><td ${td}>${f.type}</td><td ${td}>${len(f.type)}</td>${ketCell(f.ket).replace(TD, td)}</tr>`
}

function table(num: number, name: string, fields: Field[]): string {
  const rows = fields
    .map((f, i) => fieldRow(f, i === fields.length - 1, i % 2 === 0))
    .join('\n')
  return `
<h2>${num}. ${name}</h2>
<p style="margin:0 0 8pt 0;font-family:'Times New Roman',serif;font-size:12pt;">Nama Tabel: ${name}</p>
<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;width:100%;margin-bottom:12pt;">
<thead>
<tr>
<th ${TH}><span style="font-style:italic;">Field Name</span></th>
<th ${TH}>Tipe Data</th>
<th ${TH}><span style="font-style:italic;">Length</span></th>
<th ${TH}><span style="font-style:italic;">Keterangan</span></th>
</tr>
</thead>
<tbody>
${rows}
</tbody>
</table>`
}

const tables: { name: string; fields: Field[] }[] = [
  {
    name: 'academic_years',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'label', type: 'text' },
      { name: 'is_current', type: 'boolean' },
      { name: 'created_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'profiles',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key, Foreign Key', pk: true },
      { name: 'role', type: 'user_role' },
      { name: 'nim', type: 'text' },
      { name: 'full_name', type: 'text' },
      { name: 'phone', type: 'text' },
      { name: 'email', type: 'text' },
      { name: 'google_email', type: 'text' },
      { name: 'student_status', type: 'student_status' },
      { name: 'concentration', type: 'concentration' },
      { name: 'total_sks', type: 'integer' },
      { name: 'current_semester', type: 'integer' },
      { name: 'pdk_completed', type: 'boolean' },
      { name: 'is_registered_current_semester', type: 'boolean' },
      { name: 'cohort_year', type: 'integer' },
      { name: 'eligibility_verified_at', type: 'timestamptz' },
      { name: 'created_at', type: 'timestamptz' },
      { name: 'updated_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'eligibility_rules',
    fields: [
      { name: 'rule_key', type: 'text', ket: 'Primary Key', pk: true },
      { name: 'rule_value', type: 'text' },
      { name: 'is_active', type: 'boolean' },
      { name: 'updated_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'academic_periods',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'academic_year_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'term', type: 'academic_term' },
      { name: 'is_current', type: 'boolean' },
      { name: 'created_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'submission_schedules',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'academic_period_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'day_of_week', type: 'smallint' },
      { name: 'is_active', type: 'boolean' },
    ],
  },
  {
    name: 'supervisors',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'full_name', type: 'text' },
      { name: 'nidn', type: 'text' },
      { name: 'nuptk', type: 'text' },
      { name: 'bidang', type: 'text' },
      { name: 'is_active', type: 'boolean' },
      { name: 'created_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'proposals',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'client_id', type: 'uuid' },
      { name: 'student_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'academic_year_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'academic_period_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'concentration', type: 'concentration' },
      { name: 'research_theme', type: 'text' },
      { name: 'research_location', type: 'text' },
      { name: 'proposed_title', type: 'text' },
      { name: 'problem_statement', type: 'text' },
      { name: 'proposed_solution', type: 'text' },
      { name: 'extra_answers', type: 'jsonb' },
      { name: 'status', type: 'proposal_status' },
      { name: 'submission_stage', type: 'text' },
      { name: 'revision_notes', type: 'text' },
      { name: 'supervisor_1_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'supervisor_2_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'approved_by', type: 'uuid', ket: 'Foreign Key' },
      { name: 'approved_at', type: 'timestamptz' },
      { name: 'submitted_at', type: 'timestamptz' },
      { name: 'created_at', type: 'timestamptz' },
      { name: 'updated_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'proposal_references',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'proposal_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'citation_text', type: 'text' },
      { name: 'sort_order', type: 'integer' },
      { name: 'file_path', type: 'text' },
      { name: 'created_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'approval_logs',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'proposal_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'actor_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'action', type: 'text' },
      { name: 'notes', type: 'text' },
      { name: 'created_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'push_subscriptions',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'user_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'endpoint', type: 'text' },
      { name: 'p256dh', type: 'text' },
      { name: 'auth_key', type: 'text' },
      { name: 'created_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'eligibility_verification_requests',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'student_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'status', type: 'verification_request_status' },
      { name: 'student_note', type: 'text' },
      { name: 'admin_note', type: 'text' },
      { name: 'reviewed_by', type: 'uuid', ket: 'Foreign Key' },
      { name: 'reviewed_at', type: 'timestamptz' },
      { name: 'created_at', type: 'timestamptz' },
      { name: 'updated_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'form_fields',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'field_key', type: 'text' },
      { name: 'label', type: 'text' },
      { name: 'help_text', type: 'text' },
      { name: 'field_type', type: 'text' },
      { name: 'storage_kind', type: 'text' },
      { name: 'proposal_column', type: 'text' },
      { name: 'min_words', type: 'integer' },
      { name: 'min_count', type: 'integer' },
      { name: 'required', type: 'boolean' },
      { name: 'sort_order', type: 'integer' },
      { name: 'is_active', type: 'boolean' },
      { name: 'is_system', type: 'boolean' },
      { name: 'print_on_cover', type: 'boolean' },
      { name: 'print_on_attachment', type: 'boolean' },
      { name: 'options', type: 'jsonb' },
      { name: 'created_at', type: 'timestamptz' },
      { name: 'updated_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'research_themes',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'academic_year_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'concentration', type: 'concentration' },
      { name: 'title', type: 'text' },
      { name: 'description', type: 'text' },
      { name: 'sort_order', type: 'integer' },
      { name: 'is_active', type: 'boolean' },
      { name: 'created_at', type: 'timestamptz' },
      { name: 'updated_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'announcements',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'title', type: 'text' },
      { name: 'body', type: 'text' },
      { name: 'audience', type: 'text' },
      { name: 'source', type: 'text' },
      { name: 'rule_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'target_user_id', type: 'uuid', ket: 'Foreign Key' },
      { name: 'scheduled_at', type: 'timestamptz' },
      { name: 'sent_at', type: 'timestamptz' },
      { name: 'created_by', type: 'uuid', ket: 'Foreign Key' },
      { name: 'created_at', type: 'timestamptz' },
      { name: 'updated_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'announcement_reads',
    fields: [
      { name: 'user_id', type: 'uuid', ket: 'Primary Key, Foreign Key', pk: true },
      { name: 'announcement_id', type: 'uuid', ket: 'Primary Key, Foreign Key', pk: true },
      { name: 'read_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'notification_rules',
    fields: [
      { name: 'id', type: 'uuid', ket: 'Primary Key', pk: true },
      { name: 'rule_key', type: 'text' },
      { name: 'label', type: 'text' },
      { name: 'description', type: 'text' },
      { name: 'is_enabled', type: 'boolean' },
      { name: 'title_template', type: 'text' },
      { name: 'body_template', type: 'text' },
      { name: 'send_time', type: 'time' },
      { name: 'timezone', type: 'text' },
      { name: 'interval_days', type: 'integer' },
      { name: 'last_run_at', type: 'timestamptz' },
      { name: 'created_at', type: 'timestamptz' },
      { name: 'updated_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'notification_rule_runs',
    fields: [
      { name: 'rule_id', type: 'uuid', ket: 'Primary Key, Foreign Key', pk: true },
      { name: 'run_date', type: 'date', ket: 'Primary Key', pk: true },
      { name: 'created_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'notification_rule_deliveries',
    fields: [
      { name: 'rule_id', type: 'uuid', ket: 'Primary Key, Foreign Key', pk: true },
      { name: 'user_id', type: 'uuid', ket: 'Primary Key, Foreign Key', pk: true },
      { name: 'delivery_date', type: 'date', ket: 'Primary Key', pk: true },
      { name: 'created_at', type: 'timestamptz' },
    ],
  },
]

const body = tables.map((t, i) => table(i + 1, t.name, t.fields)).join('\n')

const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="id">
<head>
<meta charset="UTF-8" />
<title>Rancangan Database</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->
</head>
<body style="font-family:'Times New Roman',serif;font-size:12pt;margin:2cm;">
<h1 style="text-align:center;font-size:14pt;font-weight:normal;margin-bottom:18pt;">Rancangan Struktur Database</h1>
${body}
</body>
</html>
`

const out = join(import.meta.dir, 'rancangan-database-word.html')
writeFileSync(out, html, 'utf8')
console.log('Written:', out)
