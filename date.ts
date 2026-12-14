export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function challengeDay(startDate: string | null, today = new Date()): number | null {
  if (!startDate) return null;
  const [year, month, day] = startDate.split('-').map(Number);
  const start = new Date(year, month - 1, day);
  const current = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.floor((current.getTime() - start.getTime()) / 86400000) + 1;
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function getSleepPlan(day: number) {
  const week = Math.min(4, Math.max(1, Math.ceil(day / 7)));
  const minutesEarlier = (week - 1) * 15;
  const toTime = (minutesAfterMidnight: number) => {
    const normalized = ((minutesAfterMidnight % 1440) + 1440) % 1440;
    const hours = Math.floor(normalized / 60);
    const minutes = normalized % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  };
  return {
    week,
    screensOff: toTime(21 * 60 + 30 - minutesEarlier),
    bedtime: toTime(22 * 60 + 30 - minutesEarlier),
    wake: toTime(7 * 60 + 15 - minutesEarlier),
  };
}
