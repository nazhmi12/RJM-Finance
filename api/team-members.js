import { getSupabaseAdmin, sendJson } from '../server/supabaseAdmin.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function recordTeamActivity(supabase, actor, target, action, description) {
  const { error } = await supabase.from('activity_logs').insert({
    company_id: actor.company_id,
    actor_user_id: actor.user_id,
    actor_name: actor.full_name || 'Admin',
    action,
    entity_type: 'akses',
    entity_id: target.user_id,
    description,
  });
  return error;
}

export default async function handler(req, res) {
  if (!['POST', 'PATCH', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'POST, PATCH, DELETE');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return sendJson(res, 401, { error: 'Sesi Admin diperlukan.' });

  let supabase;
  try {
    supabase = getSupabaseAdmin();
  } catch (error) {
    return sendJson(res, 503, { error: error.message });
  }

  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) return sendJson(res, 401, { error: 'Sesi login tidak valid.' });

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('user_id, company_id, full_name, role, is_superadmin')
    .eq('user_id', authData.user.id)
    .single();
  if (profileError || profile?.role !== 'admin') {
    return sendJson(res, 403, { error: 'Hanya Admin yang dapat mengelola akun.' });
  }

  if (req.method === 'POST') {
    const fullName = String(req.body?.full_name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (
      !fullName ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.endsWith('@rjm.local') ||
      password.length < 8
    ) {
      return sendJson(res, 400, { error: 'Nama, email, atau password Karyawan tidak valid.' });
    }

    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
      app_metadata: { rjm_account_type: 'staff' },
    });
    if (error) return sendJson(res, 400, { error: error.message });
    return sendJson(res, 201, { user_id: data.user.id, full_name: fullName, email });
  }

  const userId = String(req.body?.user_id || '').trim();
  if (!UUID_PATTERN.test(userId)) {
    return sendJson(res, 400, { error: 'ID pengguna tidak valid.' });
  }
  if (userId === authData.user.id) {
    return sendJson(res, 400, { error: 'Akun Admin yang sedang digunakan tidak dapat diubah atau dihapus.' });
  }

  const { data: target, error: targetError } = await supabase
    .from('profiles')
    .select('user_id, company_id, full_name, role, is_superadmin')
    .eq('user_id', userId)
    .eq('company_id', profile.company_id)
    .maybeSingle();
  if (targetError) return sendJson(res, 500, { error: targetError.message });
  if (!target) return sendJson(res, 404, { error: 'Akun pengguna tidak ditemukan.' });
  if (target.is_superadmin && !profile.is_superadmin) {
    return sendJson(res, 403, { error: 'Akun Superadmin dilindungi dan hanya dapat dikelola oleh Superadmin.' });
  }

  if (req.method === 'PATCH') {
    const action = String(req.body?.action || '');
    if (action === 'reset-password') {
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (password.length < 8) {
        return sendJson(res, 400, { error: 'Password baru minimal 8 karakter.' });
      }

      const { error } = await supabase.auth.admin.updateUserById(userId, { password });
      if (error) return sendJson(res, 400, { error: error.message });

      const logError = await recordTeamActivity(
        supabase,
        profile,
        target,
        'update',
        `Password akun ${target.full_name || 'Karyawan'} diperbarui`
      );
      if (logError) {
        console.error('Password updated but team activity logging failed:', logError.message);
        return sendJson(res, 500, {
          error: 'Password sudah diperbarui, tetapi gagal mencatat log aktivitas. Muat ulang sebelum mencoba lagi.',
        });
      }
      return sendJson(res, 200, { user_id: userId });
    }

    if (action === 'set-role') {
      const role = String(req.body?.role || '');
      if (!['admin', 'staff'].includes(role)) {
        return sendJson(res, 400, { error: 'Role yang diminta tidak valid.' });
      }
      if (target.role === role) {
        return sendJson(res, 200, { user_id: userId, role });
      }

      const { error } = await supabase.rpc('set_team_member_role', {
        p_actor_user_id: authData.user.id,
        p_target_user_id: userId,
        p_role: role,
      });
      if (error) return sendJson(res, 409, { error: error.message });
      return sendJson(res, 200, { user_id: userId, role });
    }

    return sendJson(res, 400, { error: 'Tindakan akun tidak dikenal.' });
  }

  const { error: deleteError } = await supabase.auth.admin.deleteUser(userId);
  if (deleteError) return sendJson(res, 400, { error: deleteError.message });

  const logError = await recordTeamActivity(
    supabase,
    profile,
    target,
    'delete',
    `Menghapus akun ${target.full_name || 'Karyawan'}`
  );
  if (logError) {
    console.error('User deleted but team activity logging failed:', logError.message);
    return sendJson(res, 500, {
      error: 'Akun sudah dihapus, tetapi gagal mencatat log aktivitas.',
    });
  }
  return sendJson(res, 200, { user_id: userId });
}
