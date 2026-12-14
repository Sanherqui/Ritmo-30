export type TimerKey = 'devotional' | 'reading' | 'typing' | 'stretching';

export type TimerState = {
  accumulatedMs: number;
  startedAt: number | null;
};

export type DailyState = {
  date: string;
  skincareDone: boolean;
  devotionTasks: {
    meditation: boolean;
    bible: boolean;
    gratitude: boolean;
    journal: boolean;
  };
  timers: Record<TimerKey, TimerState>;
};

export type WorkoutType = 'cardio-light' | 'cardio-aerobic' | 'hiit' | 'strength';
export type WorkoutSession = {
  id: string;
  date: string;
  type: WorkoutType;
  minutes: number;
  note?: string;
};

export const TIMER_TARGETS: Record<TimerKey, number> = {
  devotional: 20 * 60,
  reading: 30 * 60,
  typing: 10 * 60,
  stretching: 5 * 60,
};

export const TIMER_LABELS: Record<TimerKey, string> = {
  devotional: 'Devocional',
  reading: 'Lectura',
  typing: 'Mecanografía',
  stretching: 'Estiramientos',
};

export const EMPTY_DAILY = (date: string): DailyState => ({
  date,
  skincareDone: false,
  devotionTasks: {
    meditation: false,
    bible: false,
    gratitude: false,
    journal: false,
  },
  timers: {
    devotional: { accumulatedMs: 0, startedAt: null },
    reading: { accumulatedMs: 0, startedAt: null },
    typing: { accumulatedMs: 0, startedAt: null },
    stretching: { accumulatedMs: 0, startedAt: null },
  },
});
