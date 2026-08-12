// Edge Function: delete-ghost-user.
// Deletes a Google OAuth "ghost" account: a student auth user that was
// auto-created by OAuth but never completed onboarding (nim IS NULL).
//
// Invoked from the "Akun belum terdaftar" prompt when the student chooses
// Batal. Safe by construction: a ghost has no NIM, hence no proposals,
// references, verification requests, or approval logs.
//
// Auth: authenticated JWT required; the caller may only delete their OWN
// user_id (no cross-user deletion from the client).
//
// Request body: { user_id: string }
// Response: 200 { ok: true } | 4xx/5xx { error: string }

import { createClient } from 'npm:@supabase/supabase-js@2'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

Deno.serve(async (req) => {
  const corsHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: corsHeaders,
      })
    }

    const { data: userData, error: userErr } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', ''),
    )
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: corsHeaders,
      })
    }

    const body = await req.json().catch(() => ({}))
    const targetId = String(body?.user_id ?? '')
    if (!targetId) {
      return new Response(JSON.stringify({ error: 'user_id wajib diisi' }), {
        status: 400,
        headers: corsHeaders,
      })
    }

    // Only allow deleting your own account from the client.
    if (targetId !== userData.user.id) {
      return new Response(JSON.stringify({ error: 'Tidak diizinkan menghapus akun lain' }), {
        status: 403,
        headers: corsHeaders,
      })
    }

    // Ghost guard: must be a student WITHOUT a NIM (and no proposals).
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('id, role, nim')
      .eq('id', targetId)
      .single()

    if (profileErr || !profile) {
      return new Response(JSON.stringify({ error: 'Profil tidak ditemukan' }), {
        status: 404,
        headers: corsHeaders,
      })
    }
    if (profile.role !== 'student' || profile.nim !== null) {
      return new Response(JSON.stringify({ error: 'Akun ini bukan ghost (sudah punya NIM) — hapus lewat admin' }), {
        status: 409,
        headers: corsHeaders,
      })
    }

    const { count: proposalCount, error: countErr } = await supabase
      .from('proposals')
      .select('id', { count: 'exact', head: true })
      .eq('student_id', targetId)
    if (countErr) {
      return new Response(JSON.stringify({ error: countErr.message }), {
        status: 500,
        headers: corsHeaders,
      })
    }
    if ((proposalCount ?? 0) > 0) {
      return new Response(JSON.stringify({ error: 'Akun memiliki proposal — hapus lewat admin' }), {
        status: 409,
        headers: corsHeaders,
      })
    }

    const { error: deleteErr } = await supabase.auth.admin.deleteUser(targetId)
    if (deleteErr) {
      return new Response(JSON.stringify({ error: deleteErr.message }), {
        status: 500,
        headers: corsHeaders,
      })
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: corsHeaders,
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Internal error' }), {
      status: 500,
      headers: corsHeaders,
    })
  }
})
