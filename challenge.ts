import { supabase } from './supabase';

export async function createChallenge(displayName: string, startsOn: string) {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new Error('Inicia sesión antes de crear el reto.');
  const { error: profileError } = await supabase.from('profiles').upsert({ id: user.id, display_name: displayName });
  if (profileError) throw profileError;
  const { data: challenge, error } = await supabase.from('challenges')
    .insert({ name: 'Ritmo 30', starts_on: startsOn, created_by: user.id })
    .select('id, invite_code').single();
  if (error) throw error;
  return challenge as { id: string; invite_code: string };
}

export async function joinChallenge(inviteCode: string, displayName: string) {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new Error('Inicia sesión antes de unirte al reto.');
  const { error: profileError } = await supabase.from('profiles').upsert({ id: user.id, display_name: displayName });
  if (profileError) throw profileError;
  const { data, error } = await supabase.rpc('join_challenge_by_code', { code: inviteCode });
  if (error) throw error;
  return data as string;
}

export async function notifyPartner(challengeId: string, eventType: string, message: string, payload: Record<string, unknown> = {}) {
  const { data, error } = await supabase.functions.invoke('notify-partner', {
    body: { challenge_id: challengeId, event_type: eventType, message, payload },
  });
  if (error) throw error;
  return data;
}
