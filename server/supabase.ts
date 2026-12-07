import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const DELIVERABLES_BUCKET = 'oryveka-deliverables';

let cachedClient: SupabaseClient | undefined;
export function supabaseAdmin() {
  if (cachedClient) return cachedClient;
  const url = process.env.SUPABASE_URL?.trim();
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim();
  if (!url || !key) throw new Error('Supabase server configuration is incomplete. Add SUPABASE_SECRET_KEY in Vercel.');
  cachedClient = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return cachedClient;
}

export async function ensureDeliverablesBucket() {
  const client = supabaseAdmin();
  const { data, error } = await client.storage.listBuckets();
  if (error) throw error;
  if (data.some((bucket) => bucket.name === DELIVERABLES_BUCKET)) return;
  const { error: createError } = await client.storage.createBucket(DELIVERABLES_BUCKET, {
    public: false,
    fileSizeLimit: 104857600,
  });
  if (createError && !/already exists/i.test(createError.message)) throw createError;
}
