import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { theme } from './src/theme';
import {
  DailyState,
  EMPTY_DAILY,
  TIMER_LABELS,
  TIMER_TARGETS,
  TimerKey,
  WorkoutSession,
  WorkoutType,
} from './src/model';
import { challengeDay, formatDuration, getSleepPlan, localDateKey } from './src/date';
import { loadDaily, loadStartDate, loadWorkouts, saveDaily, saveStartDate, saveWorkouts } from './src/storage';

type Tab = 'today' | 'progress' | 'together';
const TIMER_KEYS: TimerKey[] = ['devotional', 'reading', 'typing', 'stretching'];
const WORKOUT_META: Record<WorkoutType, { label: string; short: string }> = {
  'cardio-light': { label: 'Cardio ligero', short: 'Ligero' },
  'cardio-aerobic': { label: 'Cardio aeróbico', short: 'Aeróbico' },
  hiit: { label: 'HIIT', short: 'HIIT' },
  strength: { label: 'Fuerza', short: 'Fuerza' },
};

function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

function SmallLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.smallLabel}>{children}</Text>;
}

function Action({ label, onPress, quiet = false }: { label: string; onPress: () => void; quiet?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.action, quiet && styles.actionQuiet, pressed && styles.pressed]}>
      <Text style={[styles.actionText, quiet && styles.actionTextQuiet]}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>('today');
  const [daily, setDaily] = useState<DailyState>(EMPTY_DAILY(localDateKey()));
  const [workouts, setWorkouts] = useState<WorkoutSession[]>([]);
  const [startDate, setStartDate] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [showWorkoutPicker, setShowWorkoutPicker] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([loadDaily(), loadWorkouts(), loadStartDate()]).then(([d, w, s]) => {
      if (!mounted) return;
      setDaily(d);
      setWorkouts(w);
      setStartDate(s);
      setLoaded(true);
    }).catch(() => setLoaded(true));
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { mounted = false; clearInterval(tick); };
  }, []);

  useEffect(() => {
    if (loaded) void saveDaily(daily);
  }, [daily, loaded]);

  useEffect(() => {
    if (loaded && daily.date !== localDateKey(new Date(now))) {
      setDaily(EMPTY_DAILY(localDateKey(new Date(now))));
    }
  }, [now, daily.date, loaded]);

  const day = useMemo(() => challengeDay(startDate), [startDate, now]);
  const plan = getSleepPlan(day ?? 1);

  const timerSeconds = useCallback((key: TimerKey) => {
    const timer = daily.timers[key];
    const liveMs = timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt);
    return Math.floor((timer.accumulatedMs + liveMs) / 1000);
  }, [daily.timers, now]);

  const toggleTimer = (key: TimerKey) => {
    setDaily(current => {
      const timer = current.timers[key];
      if (timer.startedAt === null) {
        return { ...current, timers: { ...current.timers, [key]: { ...timer, startedAt: Date.now() } } };
      }
      return { ...current, timers: { ...current.timers, [key]: {
        accumulatedMs: timer.accumulatedMs + Math.max(0, Date.now() - timer.startedAt),
        startedAt: null,
      } } };
    });
  };

  const toggleDevotionTask = (key: keyof DailyState['devotionTasks']) => {
    setDaily(current => ({ ...current, devotionTasks: { ...current.devotionTasks, [key]: !current.devotionTasks[key] } }));
  };

  const addWorkout = async (type: WorkoutType) => {
    const item: WorkoutSession = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date: localDateKey(),
      type,
      minutes: 0,
    };
    const updated = [item, ...workouts];
    setWorkouts(updated);
    await saveWorkouts(updated);
    setShowWorkoutPicker(false);
  };

  const allTimerDone = (key: TimerKey) => timerSeconds(key) >= TIMER_TARGETS[key];
  const completedDaily = TIMER_KEYS.filter(allTimerDone).length + (daily.skincareDone ? 1 : 0);
  const totalDaily = 5;
  const percent = Math.round((completedDaily / totalDaily) * 100);
  const todaySessions = workouts.filter(w => w.date === localDateKey());
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekSessions = workouts.filter(w => new Date(`${w.date}T00:00:00`).getTime() >= weekStart.getTime());
  const countType = (type: WorkoutType) => weekSessions.filter(w => w.type === type).length;

  const startChallenge = async () => {
    const date = localDateKey();
    setStartDate(date);
    await saveStartDate(date);
  };

  if (!loaded) {
    return <SafeAreaView style={styles.loading}><ActivityIndicator color={theme.sage} /><Text style={styles.muted}>Preparando vuestro espacio…</Text></SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={theme.background} />
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>RITMO <Text style={styles.brandAccent}>30</Text></Text>
          <Text style={styles.headerSub}>CONSTANCIA, UN DÍA A LA VEZ</Text>
        </View>
        <View style={styles.dayPill}><Text style={styles.dayPillText}>{day ? `DÍA ${Math.min(30, day)} / 30` : 'RETO LISTO'}</Text></View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {tab === 'today' && (
          <>
            <View style={styles.greetingBlock}>
              <Text style={styles.greeting}>{greeting()}</Text>
              <Text style={styles.subtitle}>Pequeñas decisiones. Una vida con intención.</Text>
            </View>

            {!startDate && (
              <Card>
                <SmallLabel>VUESTRO RETO</SmallLabel>
                <Text style={styles.cardTitle}>Cuando estéis preparados.</Text>
                <Text style={styles.bodyText}>El contador de 30 días empezará cuando pulséis el botón. Mientras tanto podéis probar los hábitos y temporizadores.</Text>
                <Action label="Empezar los 30 días" onPress={startChallenge} />
              </Card>
            )}

            <Card>
              <View style={styles.rowBetween}>
                <SmallLabel>PROGRESO DE HOY</SmallLabel>
                <Text style={styles.progressValue}>{percent}%</Text>
              </View>
              <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${percent}%` }]} /></View>
              <Text style={styles.muted}>{completedDaily} de {totalDaily} objetivos diarios completados</Text>
            </Card>

            <SectionTitle title="Mente y espiritualidad" subtitle="Tiempo de calidad contigo y con Dios." />
            {TIMER_KEYS.filter(k => k === 'devotional' || k === 'reading' || k === 'typing').map(key => (
              <TimerCard key={key} timerKey={key} seconds={timerSeconds(key)} running={daily.timers[key].startedAt !== null} onToggle={() => toggleTimer(key)} />
            ))}
            {daily.devotionTasks && (
              <Card>
                <View style={styles.rowBetween}><Text style={styles.cardTitle}>Dentro del devocional</Text><Text style={styles.muted}>Opcional por partes</Text></View>
                {([
                  ['meditation', 'Meditación'], ['bible', 'Lectura bíblica'], ['gratitude', 'Agradecimientos'], ['journal', 'Diario'],
                ] as const).map(([key, label]) => (
                  <CheckRow key={key} label={label} checked={daily.devotionTasks[key]} onPress={() => toggleDevotionTask(key)} />
                ))}
              </Card>
            )}

            <SectionTitle title="Cuerpo" subtitle="Cuidar el cuerpo también es parte del proceso." />
            <TimerCard timerKey="stretching" seconds={timerSeconds('stretching')} running={daily.timers.stretching.startedAt !== null} onToggle={() => toggleTimer('stretching')} />
            <Card>
              <View style={styles.rowBetween}>
                <View><Text style={styles.cardTitle}>Skincare</Text><Text style={styles.muted}>Rutina diaria</Text></View>
                <Action label={daily.skincareDone ? 'Hecho ✓' : 'Marcar'} quiet={daily.skincareDone} onPress={() => setDaily(c => ({ ...c, skincareDone: !c.skincareDone }))} />
              </View>
            </Card>

            <SectionTitle title="Entrenamiento semanal" subtitle="Tres sesiones de cardio y tres de fuerza." />
            <Card>
              <View style={styles.rowBetween}><Text style={styles.cardTitle}>Esta semana</Text><Text style={styles.muted}>{weekSessions.length} / 6 sesiones</Text></View>
              {(['cardio-light', 'cardio-aerobic', 'hiit', 'strength'] as WorkoutType[]).map(type => {
                const target = type === 'strength' ? 3 : 1;
                const count = countType(type);
                return <View key={type} style={styles.workoutLine}>
                  <Text style={styles.bodyText}>{WORKOUT_META[type].label}</Text>
                  <Text style={styles.workoutCount}>{Math.min(count, target)} / {target}</Text>
                </View>;
              })}
              <Action label="Registrar entrenamiento" onPress={() => setShowWorkoutPicker(v => !v)} />
              {showWorkoutPicker && <View style={styles.pickerWrap}>
                {(['cardio-light', 'cardio-aerobic', 'hiit', 'strength'] as WorkoutType[]).map(type => <Pressable key={type} onPress={() => void addWorkout(type)} style={styles.pickerItem}><Text style={styles.bodyText}>{WORKOUT_META[type].label}</Text><Text style={styles.muted}>＋</Text></Pressable>)}
              </View>}
              {todaySessions.length > 0 && <Text style={styles.muted}>Registrados hoy: {todaySessions.map(s => WORKOUT_META[s.type].short).join(' · ')}</Text>}
            </Card>

            <SectionTitle title="Descanso" subtitle="El horario se adelanta 15 minutos cada semana." />
            <Card>
              <SmallLabel>{`SEMANA ${plan.week}`}</SmallLabel>
              <View style={styles.sleepRow}><SleepTime label="Fuera pantallas" value={plan.screensOff} /></View>
              <View style={styles.sleepRow}><SleepTime label="Acostarse" value={plan.bedtime} /></View>
              <View style={styles.sleepRow}><SleepTime label="Levantarse" value={plan.wake} /></View>
              <Text style={styles.sleepNote}>La pauta mantiene 8 h 45 min entre acostaros y levantaros. El recordatorio previo se programará 15 minutos antes de apagar pantallas.</Text>
            </Card>
          </>
        )}

        {tab === 'progress' && (
          <>
            <View style={styles.greetingBlock}><Text style={styles.greeting}>Tu progreso.</Text><Text style={styles.subtitle}>La constancia se construye con el tiempo.</Text></View>
            <Card>
              <SmallLabel>RETO DE 30 DÍAS</SmallLabel>
              <Text style={styles.bigNumber}>{day ? `${Math.max(1, Math.min(30, day))}` : '—'}<Text style={styles.bigNumberSmall}> / 30</Text></Text>
              <Text style={styles.muted}>{startDate ? 'Días desde el inicio del reto' : 'El reto todavía no ha comenzado'}</Text>
              {!startDate && <Action label="Empezar el reto" onPress={startChallenge} />}
            </Card>
            <Card>
              <SmallLabel>TIEMPO ACUMULADO HOY</SmallLabel>
              {TIMER_KEYS.map(key => <View key={key} style={styles.workoutLine}><Text style={styles.bodyText}>{TIMER_LABELS[key]}</Text><Text style={styles.workoutCount}>{formatDuration(timerSeconds(key))}</Text></View>)}
            </Card>
            <Card>
              <SmallLabel>ENTRENAMIENTOS ESTA SEMANA</SmallLabel>
              <Text style={styles.bigNumber}>{weekSessions.length}<Text style={styles.bigNumberSmall}> / 6</Text></Text>
              <Text style={styles.muted}>Sesiones registradas desde el lunes.</Text>
            </Card>
          </>
        )}

        {tab === 'together' && (
          <>
            <View style={styles.greetingBlock}><Text style={styles.greeting}>En equipo.</Text><Text style={styles.subtitle}>Acompañaros sin perder vuestro propio ritmo.</Text></View>
            <Card>
              <SmallLabel>ESPACIO COMPARTIDO</SmallLabel>
              <Text style={styles.cardTitle}>Vincular los dos móviles</Text>
              <Text style={styles.bodyText}>La versión inicial guarda los datos en este móvil. En la siguiente fase conectaremos las dos cuentas para compartir hábitos, actividad y notificaciones privadas.</Text>
              <View style={styles.divider} />
              <Text style={styles.muted}>Pendiente de configurar: cuentas, invitación privada y sincronización en tiempo real.</Text>
            </Card>
            <Card>
              <SmallLabel>LA IDEA</SmallLabel>
              <Text style={styles.cardTitle}>Progreso individual. Reto compartido.</Text>
              <Text style={styles.bodyText}>Cada uno tendrá sus propios registros. Podréis comparar el cumplimiento, celebrar los avances del otro y mantener un objetivo común.</Text>
            </Card>
          </>
        )}
      </ScrollView>

      <View style={styles.tabBar}>
        <TabButton label="Hoy" icon="◌" active={tab === 'today'} onPress={() => setTab('today')} />
        <TabButton label="Progreso" icon="↗" active={tab === 'progress'} onPress={() => setTab('progress')} />
        <TabButton label="Juntos" icon="∞" active={tab === 'together'} onPress={() => setTab('together')} />
      </View>
    </SafeAreaView>
  );
}

function TimerCard({ timerKey, seconds, running, onToggle }: { timerKey: TimerKey; seconds: number; running: boolean; onToggle: () => void }) {
  const target = TIMER_TARGETS[timerKey];
  const remaining = Math.max(0, target - seconds);
  const progress = Math.min(100, (seconds / target) * 100);
  return (
    <Card>
      <View style={styles.rowBetween}>
        <View><Text style={styles.cardTitle}>{TIMER_LABELS[timerKey]}</Text><Text style={styles.muted}>{Math.floor(target / 60)} min diarios</Text></View>
        {seconds >= target && <Text style={styles.doneTag}>OBJETIVO</Text>}
      </View>
      <View style={styles.timerCenter}>
        <Text style={styles.timerText}>{formatDuration(seconds)}</Text>
        <Text style={styles.muted}>{seconds >= target ? 'Objetivo alcanzado' : `Quedan ${formatDuration(remaining)}`}</Text>
      </View>
      <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` }]} /></View>
      <Action label={running ? 'Pausar sesión' : 'Iniciar sesión'} onPress={onToggle} quiet={running} />
      <Text style={styles.timerFoot}>El tiempo se acumula entre sesiones y se conserva al cerrar la app.</Text>
    </Card>
  );
}

function CheckRow({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={styles.checkRow}><Text style={[styles.checkMark, checked && styles.checkMarkOn]}>{checked ? '✓' : '○'}</Text><Text style={[styles.bodyText, checked && styles.checkedText]}>{label}</Text></Pressable>;
}

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return <View style={styles.sectionTitle}><Text style={styles.sectionHeading}>{title}</Text><Text style={styles.muted}>{subtitle}</Text></View>;
}

function SleepTime({ label, value }: { label: string; value: string }) {
  return <><Text style={styles.bodyText}>{label}</Text><Text style={styles.sleepValue}>{value}</Text></>;
}

function TabButton({ label, icon, active, onPress }: { label: string; icon: string; active: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={styles.tabButton}><Text style={[styles.tabIcon, active && styles.tabActive]}>{icon}</Text><Text style={[styles.tabLabel, active && styles.tabActive]}>{label}</Text></Pressable>;
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Buenos días.';
  if (hour < 19) return 'Buenas tardes.';
  return 'Buenas noches.';
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.background },
  loading: { flex: 1, backgroundColor: theme.background, alignItems: 'center', justifyContent: 'center', gap: 12 },
  header: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: theme.text, fontSize: 18, fontWeight: '700', letterSpacing: 3 },
  brandAccent: { color: theme.sage, fontWeight: '400' },
  headerSub: { color: theme.subtle, fontSize: 9, letterSpacing: 1.6, marginTop: 4 },
  dayPill: { borderWidth: 1, borderColor: theme.line, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  dayPillText: { color: theme.sage, fontSize: 10, letterSpacing: 1, fontWeight: '600' },
  content: { paddingHorizontal: 18, paddingBottom: 30 },
  greetingBlock: { paddingTop: 12, paddingBottom: 20 },
  greeting: { color: theme.text, fontSize: 30, fontWeight: '300', letterSpacing: -0.6 },
  subtitle: { color: theme.muted, fontSize: 13, marginTop: 7 },
  card: { backgroundColor: theme.surface, borderRadius: 18, borderWidth: 1, borderColor: '#2D3831', padding: 17, marginBottom: 12 },
  smallLabel: { color: theme.sage, fontSize: 10, fontWeight: '600', letterSpacing: 1.5, marginBottom: 10 },
  cardTitle: { color: theme.text, fontSize: 17, fontWeight: '500' },
  bodyText: { color: '#D1D8CF', fontSize: 13, lineHeight: 20 },
  muted: { color: theme.muted, fontSize: 11, lineHeight: 17 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressValue: { color: theme.text, fontSize: 21, fontWeight: '300' },
  progressTrack: { height: 5, borderRadius: 10, backgroundColor: theme.surfaceSoft, overflow: 'hidden', marginTop: 9, marginBottom: 8 },
  progressFill: { height: '100%', backgroundColor: theme.sage, borderRadius: 10 },
  action: { backgroundColor: theme.sage, borderRadius: 12, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  actionQuiet: { backgroundColor: theme.surfaceRaised, borderWidth: 1, borderColor: theme.line },
  actionText: { color: '#1C251F', fontSize: 13, fontWeight: '600' },
  actionTextQuiet: { color: theme.text },
  pressed: { opacity: 0.75 },
  sectionTitle: { marginTop: 20, marginBottom: 11, paddingHorizontal: 2 },
  sectionHeading: { color: theme.text, fontSize: 20, fontWeight: '400', marginBottom: 4 },
  timerCenter: { alignItems: 'center', paddingVertical: 16 },
  timerText: { color: theme.text, fontSize: 38, fontWeight: '200', fontVariant: ['tabular-nums'], letterSpacing: 1 },
  timerFoot: { color: theme.subtle, fontSize: 10, marginTop: 10, textAlign: 'center' },
  doneTag: { color: theme.sage, fontSize: 9, letterSpacing: 1, fontWeight: '700' },
  checkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, gap: 12, borderTopWidth: 1, borderTopColor: '#334037' },
  checkMark: { color: theme.muted, fontSize: 17, width: 20 },
  checkMarkOn: { color: theme.sage, fontWeight: '700' },
  checkedText: { color: theme.muted, textDecorationLine: 'line-through' },
  workoutLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#334037' },
  workoutCount: { color: theme.sage, fontSize: 13, fontWeight: '600' },
  pickerWrap: { backgroundColor: theme.surfaceRaised, borderRadius: 12, paddingHorizontal: 12, marginTop: 12 },
  pickerItem: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.line },
  sleepRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#334037' },
  sleepValue: { color: theme.text, fontSize: 17, fontWeight: '400', fontVariant: ['tabular-nums'] },
  sleepNote: { color: theme.muted, fontSize: 10, lineHeight: 16, marginTop: 12 },
  bigNumber: { color: theme.text, fontSize: 42, fontWeight: '200', marginVertical: 4 },
  bigNumberSmall: { color: theme.muted, fontSize: 19 },
  divider: { height: 1, backgroundColor: theme.line, marginVertical: 14 },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#2D3831', backgroundColor: theme.background, paddingTop: 9, paddingBottom: 7 },
  tabButton: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 3 },
  tabIcon: { color: theme.subtle, fontSize: 20 },
  tabLabel: { color: theme.subtle, fontSize: 10 },
  tabActive: { color: theme.sage },
});
