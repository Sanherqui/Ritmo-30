import { supabase } from './supabase';

export function subscribeToChallenge(challengeId: string, onChange: () => void) {
  return supabase.channel(`ritmo30:${challengeId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'habit_logs', filter: `challenge_id=eq.${challengeId}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'workout_logs', filter: `challenge_id=eq.${challengeId}` }, onChange)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity_events', filter: `challenge_id=eq.${challengeId}` }, onChange)
    .subscribe();
}
