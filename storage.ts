import AsyncStorage from '@react-native-async-storage/async-storage';
import { DailyState, EMPTY_DAILY, WorkoutSession } from './model';
import { localDateKey } from './date';

const DAILY_KEY = '@ritmo30/daily';
const WORKOUTS_KEY = '@ritmo30/workouts';
const START_KEY = '@ritmo30/start-date';

export async function loadDaily(): Promise<DailyState> {
  const today = localDateKey();
  const raw = await AsyncStorage.getItem(DAILY_KEY);
  if (!raw) return EMPTY_DAILY(today);
  try {
    const parsed = JSON.parse(raw) as DailyState;
    return parsed.date === today ? parsed : EMPTY_DAILY(today);
  } catch {
    return EMPTY_DAILY(today);
  }
}

export async function saveDaily(state: DailyState): Promise<void> {
  await AsyncStorage.setItem(DAILY_KEY, JSON.stringify(state));
}

export async function loadWorkouts(): Promise<WorkoutSession[]> {
  const raw = await AsyncStorage.getItem(WORKOUTS_KEY);
  if (!raw) return [];
  try { return JSON.parse(raw) as WorkoutSession[]; } catch { return []; }
}

export async function saveWorkouts(items: WorkoutSession[]): Promise<void> {
  await AsyncStorage.setItem(WORKOUTS_KEY, JSON.stringify(items));
}

export async function loadStartDate(): Promise<string | null> {
  return AsyncStorage.getItem(START_KEY);
}

export async function saveStartDate(date: string): Promise<void> {
  await AsyncStorage.setItem(START_KEY, date);
}
