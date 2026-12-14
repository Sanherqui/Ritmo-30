// Deploy with Supabase CLI. Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY as secrets.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return new Response('Unauthorized', { status: 401 });

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return new Response('Unauthorized', { status: 401 });

  const { challenge_id, message, event_type, payload = {} } = await req.json();
  if (!challenge_id || !message || !event_type) return new Response('Missing fields', { status: 400 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: membership } = await admin.from('challenge_members').select('user_id')
    .eq('challenge_id', challenge_id).eq('user_id', user.id).maybeSingle();
  if (!membership) return new Response('Not a challenge member', { status: 403 });

  const { data: partners } = await admin.from('challenge_members').select('user_id')
    .eq('challenge_id', challenge_id).neq('user_id', user.id);
  const partnerIds = (partners || []).map((p) => p.user_id);
  const { data: tokens } = partnerIds.length
    ? await admin.from('push_tokens').select('expo_push_token').in('user_id', partnerIds)
    : { data: [] };

  const messages = (tokens || []).map((t) => ({ to: t.expo_push_token, sound: 'default', title: 'Ritmo 30', body: message, data: { event_type, payload } }));
  const pushResponse = messages.length ? await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(messages),
  }) : null;
  const pushResult = pushResponse ? await pushResponse.json() : null;

  await admin.from('activity_events').insert({ challenge_id, actor_id: user.id, event_type, message, payload });
  return Response.json({ sent: messages.length, pushResult });
});
