// Edge Function: delete-ghost-user.
// Deletes a Google OAuth "ghost" account: a student auth user that was
// auto-created by OAuth but never completed onboarding (nim IS NULL).
//
// Auth: authenticated JWT required; the caller may only delete their OWN
// user_id (no cross-user deletion from the client).

import { createClient } from 'npm:@supabase/supabase-js@2'
import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(req) })
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed' }, 405)
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return jsonResponse(req, { error: 'Unauthorized' }, 401)
    }

    const { data: userData, error: userErr } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', ''),
    )
    if (userErr || !userData.user) {
      return jsonResponse(req, { error: 'Unauthorized' }, 401)
    }

    const body = await req.json().catch(() => ({}))
    const targetId = String(body?.user_id ?? '')
    if (!targetId) {
      return jsonResponse(req, { error: 'user_id wajib diisi' }, 400)
    }

    if (targetId !== userData.user.id) {
      return jsonResponse(req, { error: 'Tidak diizinkan menghapus akun lain' }, 403)
    }

    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('id, role, nim')
      .eq('id', targetId)
      .single()

    if (profileErr || !profile) {
      return jsonResponse(req, { error: 'Profil tidak ditemukan' }, 404)
    }
    if (profile.role !== 'student' || profile.nim !== null) {
      return jsonResponse(
        req,
        { error: 'Akun ini bukan ghost (sudah punya NIM) — hapus lewat admin' },
        409,
      )
    }

    const [
      { count: proposalCount, error: countErr },
      { count: verifCount, error: verifErr },
    ] = await Promise.all([
      supabase
        .from('proposals')
        .select('id', { count: 'exact', head: true })
        .eq('student_id', targetId),
      supabase
        .from('eligibility_verification_requests')
        .select('id', { count: 'exact', head: true })
        .eq('student_id', targetId),
    ])
    if (countErr || verifErr) {
      console.error('delete-ghost-user count error:', countErr ?? verifErr)
      return jsonResponse(req, { error: 'Gagal memeriksa riwayat akun' }, 500)
    }
    if ((proposalCount ?? 0) > 0 || (verifCount ?? 0) > 0) {
      return jsonResponse(
        req,
        { error: 'Akun memiliki riwayat pengajuan/verifikasi — hapus lewat admin' },
        409,
      )
    }

    const { error: deleteErr } = await supabase.auth.admin.deleteUser(targetId)
    if (deleteErr) {
      console.error('delete-ghost-user delete error:', deleteErr)
      return jsonResponse(req, { error: 'Gagal menghapus akun sementara' }, 500)
    }

    return jsonResponse(req, { ok: true })
  } catch (e) {
    console.error('delete-ghost-user error:', e)
    return jsonResponse(req, { error: 'Internal error' }, 500)
  }
})
