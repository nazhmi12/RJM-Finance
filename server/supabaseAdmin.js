import { createClient } from '@supabase/supabase-js';

export function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY harus diatur di server.');
  }
  const fetchWithDiagnostics = async (input, init) => {
    const response = await fetch(input, init);
    const requestUrl = input instanceof Request ? input.url : String(input);
    if (!response.ok && new URL(requestUrl).pathname === '/rest/v1/profiles') {
      console.error('Supabase profiles API error response:', {
        status: response.status,
        body: (await response.clone().text()).slice(0, 1000),
      });
    }
    return response;
  };
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: fetchWithDiagnostics },
  });
}

export function sendJson(res, status, body) {
  res.status(status).json(body);
}
