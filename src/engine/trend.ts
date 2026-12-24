/** Turns logged sets into a line that shows whether an exercise is going up. */
import { EngineExercise, profileOf } from './profile';
import { estimatedMax } from './progression';

export interface LoggedSet { sessionId: number; date: string; weight: number; reps: number; type?: string | null }

/** 'max' is the weight you could probably lift once. Without weights, the best set counts. */
export type Measure = 'max' | 'reps' | 'seconds' | 'minutes';

export interface TrendPoint {
    sessionId: number;
    date: string;
    value: number;
    /** The set the value comes from. */
    best: { weight: number; reps: number };
    sets: { weight: number; reps: number }[];
    /** Higher than everything before it. */
    record: boolean;
}

export interface Trend { measure: Measure; points: TrendPoint[]; best: TrendPoint | null }

const round = (n: number) => Math.round(n * 10) / 10;

/** Points in order of date, one per workout. Warm-ups never count. */
export function strengthTrend(exercise: EngineExercise, logged: readonly LoggedSet[]): Trend {
    const { unit } = profileOf(exercise);
    const sessions = new Map<number, LoggedSet[]>();
    for (const set of logged) {
        if (set.type === 'Warmup' || !(set.reps > 0)) continue;
        sessions.set(set.sessionId, [...(sessions.get(set.sessionId) ?? []), set]);
    }
    const all = [...sessions.values()];
    const loaded = all.filter(sets => sets.some(s => s.weight > 0));
    // Pull-ups with a belt once in a while are still about reps.
    const measure: Measure = unit === 'min' ? 'minutes' : unit === 'sec' ? 'seconds' : all.length > 0 && loaded.length * 2 >= all.length ? 'max' : 'reps';
    const score = (s: LoggedSet) => (measure === 'max' ? estimatedMax(s.weight, s.reps) : s.reps);

    let record = 0;
    const points = (measure === 'max' ? loaded : all)
        .sort((a, b) => new Date(a[0].date).getTime() - new Date(b[0].date).getTime() || a[0].sessionId - b[0].sessionId)
        .map(sets => {
            const top = sets.reduce((a, b) => (score(b) > score(a) ? b : a));
            const value = round(measure === 'minutes' ? sets.reduce((sum, s) => sum + s.reps, 0) : score(top));
            const isRecord = value > record;
            record = Math.max(record, value);
            return {
                sessionId: sets[0].sessionId, date: sets[0].date, value, best: { weight: top.weight, reps: top.reps },
                sets: sets.map(({ weight, reps }) => ({ weight, reps })), record: isRecord,
            };
        });
    const best = points.reduce<TrendPoint | null>((a, b) => (!a || b.value > a.value ? b : a), null);
    return { measure, points, best };
}

export const MEASURE_TEXT: Record<Measure, { unit: string; caption: string }> = {
    max: { unit: 'kg', caption: 'Estimated best single rep' },
    reps: { unit: 'reps', caption: 'Best set' },
    seconds: { unit: 'sec', caption: 'Longest hold' },
    minutes: { unit: 'min', caption: 'Minutes per workout' },
};

const DAY = 24 * 60 * 60 * 1000;
/** Only the last days of a trend; null keeps everything. */
export const within = (points: readonly TrendPoint[], days: number | null, now = Date.now()) =>
    days === null ? [...points] : points.filter(p => now - new Date(p.date).getTime() <= days * DAY);

export type Direction = 'up' | 'steady' | 'down';

/** Compares the best of the last three workouts with the ones before, so one bad day does not look like a decline. */
export function direction(points: readonly TrendPoint[]): Direction | null {
    if (points.length < 3) return null;
    const recent = Math.max(...points.slice(-3).map(p => p.value));
    const before = points.slice(0, -3);
    const reference = before.length > 0 ? Math.max(...before.slice(-3).map(p => p.value)) : points[0].value;
    if (recent > reference * 1.01) return 'up';
    return recent < reference * 0.97 ? 'down' : 'steady';
}

/** Round numbers for the axis that enclose all values, 3 to 5 lines. */
export function axisTicks(values: readonly number[]): number[] {
    const low = Math.min(...values);
    const high = Math.max(...values);
    const span = Math.max(high - low, high * 0.05, 1);
    const rough = span / 3;
    const power = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map(f => f * power).find(s => s >= rough)!;
    const start = Math.max(0, Math.floor(low / step) * step);
    const ticks: number[] = [];
    for (let t = start; t < high + step * 0.999; t += step) ticks.push(round(t));
    return ticks.length > 1 ? ticks : [start, start + step];
}
