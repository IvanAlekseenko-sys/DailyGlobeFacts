import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
async function main() {
  const { data, error } = await sb.from('posts').select('topic, country, headline, status, created_at').eq('is_deleted', false).order('created_at', { ascending: false }).limit(15);
  if (error) { console.error(error); return; }
  data?.forEach((p: any) => console.log(p.created_at?.substring(0,19), p.status, (p.country||'?').padEnd(12), '|', (p.topic||'?').padEnd(25), '|', p.headline));
}
main();
