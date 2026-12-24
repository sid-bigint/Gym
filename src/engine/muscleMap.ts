/**
 * The body map: how much every muscle was trained in the last days, how rested it is, and what to do next.
 * Counts sets against a weekly goal, so body-weight work counts and a leg press does not drown out the rest.
 */
import { canDo } from './equipment';
import { PlanParams, TRACKED, weeklyTarget } from './planner';
import { EngineExercise, isTrainable, Muscle, MUSCLE_LABEL, Need, profileOf } from './profile';
import { FLOOR_PULL, isSmallMuscle, muscleSets, SessionItem } from './session';
import { findSwaps } from './similar';

export const DAYS = 7;
export const WEEKS = 4;
/** A muscle marked sore shows as sore that day and the next, unless it is unmarked. */
export const SORE_DAYS = 2;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Below this share an exercise does not really train the muscle. */
const COUNTS = 0.3;

/** Every muscle in reading order: upper body, core, legs. */
export const MAP_ORDER: Muscle[] = [
    'chest', 'front_delts', 'side_delts', 'rear_delts', 'triceps', 'biceps', 'forearms', 'lats', 'upper_back', 'traps', 'lower_back',
    'abs', 'obliques', 'quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors',
];
/** The ones a plan aims for. The rest mostly get their work from other exercises. */
export const MAIN_MUSCLES: readonly Muscle[] = TRACKED;
const isMain = (m: Muscle) => MAIN_MUSCLES.includes(m);

export type MapGoal = Pick<PlanParams, 'level' | 'goal' | 'volume' | 'focus'>;

export interface MapSet { sessionId: number; date: string; exerciseId: number; reps: number; type?: string | null; rpe?: number | null }

/** none, a little, some, enough, plenty */
export type Amount = 0 | 1 | 2 | 3 | 4;
export const AMOUNT_LABEL = ['None', 'A little', 'Some', 'Enough', 'Plenty'] as const;
export type Rest = 'sore' | 'resting' | 'nearly' | 'ready';
export const REST_LABEL: Record<Rest, string> = { ready: 'Ready', nearly: 'Nearly', resting: 'Resting', sore: 'Sore' };

export interface MuscleState<T extends EngineExercise = EngineExercise> {
    muscle: Muscle;
    /** Sets in the last 7 days. Helpers count in part. */
    sets: number;
    target: number;
    amount: Amount;
    /** Sets per day, today last. */
    byDay: number[];
    /** Sets per 7 days, the current week last. */
    weeks: number[];
    /** Days since it was last trained, null when not in the last 4 weeks. */
    daysAgo: number | null;
    /** 0-1 */
    recovered: number;
    rest: Rest;
    /** When it is ready again, null when it already is. */
    readyAt: number | null;
    /** What trained it in the last 7 days, most sets first. */
    from: { exercise: T; sets: number; share: number }[];
}
export type MuscleMap<T extends EngineExercise = EngineExercise> = Record<Muscle, MuscleState<T>>;

export const goalFor = (m: Muscle, goal: MapGoal) => {
    const params = { ...goal, days: 3, minutes: 60, have: new Set<Need>(), split: 'full_body' } as PlanParams;
    return isMain(m) ? weeklyTarget(m, params) : Math.max(3, Math.round(weeklyTarget('quads', params) * 0.45));
};

export function amountOf(sets: number, target: number): Amount {
    const share = sets / target;
    if (sets < 0.25) return 0;
    return share < 0.5 ? 1 : share < 0.95 ? 2 : share < 1.25 ? 3 : 4;
}

/** Shares like 0.7 add up to numbers like 7.499999. */
const exact = (sets: number) => Math.round(sets * 100) / 100;

const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);
/** Calendar days between two moments. */
const daysBetween = (from: number, to: number) => Math.round((midnight(to) - midnight(from)) / DAY);

/** Harder sets need longer. Sets without a rating count as good ones. */
const effortFactor = (rpes: number[]) => {
    if (rpes.length === 0) return 1;
    const mean = rpes.reduce((a, b) => a + b, 0) / rpes.length;
    return Math.min(1.3, Math.max(0.8, 1 + (mean - 7.5) * 0.12));
};

/** Hours until a muscle is fresh again. An estimate: about a day, plus more for every set. */
export const restHours = (m: Muscle, sets: number, effort = 1) =>
    Math.min(96, (24 * Math.min(1, sets / 3) + 5 * sets * effort) * (isSmallMuscle(m) ? 0.85 : 1));

export function muscleMap<T extends EngineExercise>(
    logged: readonly MapSet[], library: ReadonlyMap<number, T>, goal: MapGoal, sore: Partial<Record<Muscle, string>> = {}, now = Date.now(),
): MuscleMap<T> {
    const map = {} as MuscleMap<T>;
    for (const muscle of MAP_ORDER) {
        map[muscle] = {
            muscle, sets: 0, target: goalFor(muscle, goal), amount: 0, byDay: Array(DAYS).fill(0), weeks: Array(WEEKS).fill(0),
            daysAgo: null, recovered: 1, rest: 'ready', readyAt: null, from: [],
        };
    }
    // One entry per workout and muscle, to work out the rest it needs.
    const loads = new Map<string, { muscle: Muscle; time: number; sets: number; rpes: number[] }>();
    for (const set of logged) {
        const exercise = library.get(set.exerciseId);
        const time = new Date(set.date).getTime();
        const ago = daysBetween(time, now);
        if (!exercise || set.type === 'Warmup' || !(set.reps > 0) || !(ago >= 0) || ago >= DAYS * WEEKS) continue;
        const { muscles, unit } = profileOf(exercise);
        if (unit === 'min') continue;
        for (const muscle of Object.keys(muscles) as Muscle[]) {
            const share = muscles[muscle] ?? 0;
            if (share < COUNTS) continue;
            const state = map[muscle];
            state.weeks[WEEKS - 1 - Math.floor(ago / DAYS)] += share;
            state.daysAgo = Math.min(ago, state.daysAgo ?? ago);
            const key = `${set.sessionId}:${muscle}`;
            const load = loads.get(key) ?? { muscle, time, sets: 0, rpes: [] };
            load.sets += share;
            if (set.rpe) load.rpes.push(set.rpe);
            loads.set(key, load);
            if (ago >= DAYS) continue;
            state.sets += share;
            state.byDay[DAYS - 1 - ago] += share;
            const known = state.from.find(f => f.exercise.id === exercise.id);
            if (known) known.sets++;
            else state.from.push({ exercise, sets: 1, share });
        }
    }
    for (const { muscle, time, sets, rpes } of loads.values()) {
        const hours = restHours(muscle, sets, effortFactor(rpes));
        const state = map[muscle];
        state.recovered = Math.min(state.recovered, Math.max(0, now - time) / (hours * HOUR));
        const at = time + hours * HOUR;
        if (at > now) state.readyAt = Math.max(at, state.readyAt ?? 0);
    }
    for (const state of Object.values(map)) {
        state.sets = exact(state.sets);
        state.byDay = state.byDay.map(exact);
        state.weeks = state.weeks.map(exact);
        state.amount = amountOf(state.sets, state.target);
        state.from.sort((a, b) => b.share * b.sets - a.share * a.sets);
        state.rest = state.recovered >= 0.9 ? 'ready' : state.recovered >= 0.6 ? 'nearly' : 'resting';
        if (state.rest === 'ready') state.readyAt = null;
        const marked = sore[state.muscle];
        if (marked && isSore(marked, now)) {
            state.rest = 'sore';
            state.readyAt = Math.max(state.readyAt ?? 0, dayStart(marked) + SORE_DAYS * DAY + 8 * HOUR);
        }
    }
    return map;
}

/** Midnight at the start of a 'yyyy-MM-dd' day, in local time. */
const dayStart = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(y, m - 1, d).getTime();
};
export const isSore = (markedDay: string, now = Date.now()) => {
    const ago = daysBetween(dayStart(markedDay), now);
    return ago >= 0 && ago < SORE_DAYS;
};

/** Whole sets, the way they are shown everywhere, so "6 of 8" and "2 more" always add up. */
export const shown = (sets: number) => Math.round(sets);
export const missing = (s: Pick<MuscleState, 'sets' | 'target'>) => Math.max(0, s.target - shown(s.sets));

/** Main muscles that did not reach their goal, the furthest behind first. */
export const behind = <T extends EngineExercise>(map: MuscleMap<T>) =>
    MAIN_MUSCLES.map(m => map[m]).filter(s => s.amount < 3 && missing(s) > 0).sort((a, b) => a.sets / a.target - b.sets / b.target);

/** Main muscles that missed their goal in every one of the last weeks, the furthest behind first. */
export const alwaysBehind = <T extends EngineExercise>(map: MuscleMap<T>) =>
    MAIN_MUSCLES.filter(m => map[m].weeks.every(sets => amountOf(sets, map[m].target) < 3))
        .sort((a, b) => total(map[a].weeks) / map[a].target - total(map[b].weeks) / map[b].target);

const total = (sets: number[]) => sets.reduce((a, b) => a + b, 0);
const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
/** "calves, abs and glutes", or "calves, abs, glutes and 4 more" when the rest should be counted. */
export const muscleNames = (muscles: readonly Muscle[], most = 3, countRest = false) => list([
    ...muscles.slice(0, most).map(m => MUSCLE_LABEL[m].toLowerCase()),
    ...(countRest && muscles.length > most ? [`${muscles.length - most} more`] : []),
]);

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Now", "Tonight", "Tomorrow morning", "Sat afternoon" */
export function readyText(readyAt: number | null, now = Date.now()): string {
    if (readyAt === null || readyAt - now < HOUR) return 'Now';
    const days = daysBetween(now, readyAt);
    const date = new Date(readyAt);
    const part = date.getHours() < 12 ? 'morning' : date.getHours() < 17 ? 'afternoon' : 'evening';
    if (days === 0) return part === 'evening' ? 'Tonight' : `This ${part}`;
    return `${days === 1 ? 'Tomorrow' : WEEKDAY[date.getDay()]} ${part}`;
}

export function lastText(daysAgo: number | null, now = Date.now()): string {
    if (daysAgo === null) return 'Not in 4 weeks';
    if (daysAgo === 0) return 'Today';
    if (daysAgo === 1) return 'Yesterday';
    return daysAgo < 7 ? WEEKDAY_LONG[new Date(midnight(now) - daysAgo * DAY + 12 * HOUR).getDay()] : `${daysAgo} days ago`;
}

export type MapRegion = 'legs' | 'push' | 'pull';
const REGIONS: Record<MapRegion, { muscles: Muscle[]; title: string }> = {
    legs: { muscles: ['quads', 'hamstrings', 'glutes', 'calves'], title: 'Train legs today' },
    push: { muscles: ['chest', 'front_delts', 'side_delts', 'triceps'], title: 'Train chest and shoulders today' },
    pull: { muscles: ['lats', 'upper_back', 'rear_delts', 'biceps'], title: 'Train your back today' },
};

export interface TodayTip { title: string; detail: string; region: MapRegion | null }

/** What makes sense to train now: rested, not sore, and short on sets. */
export function todayTip<T extends EngineExercise>(map: MuscleMap<T>, now = Date.now()): TodayTip {
    const options = (Object.keys(REGIONS) as MapRegion[]).map(region => {
        const states = REGIONS[region].muscles.map(m => map[m]);
        const need = states.reduce((sum, s) => sum + Math.max(0, 1 - s.sets / s.target), 0) / states.length;
        const off = states.reduce<number | null>((min, s) => (s.daysAgo === null ? min : Math.min(s.daysAgo, min ?? s.daysAgo)), null);
        const ready = states.slice(0, 2).every(s => s.rest === 'ready') && states.filter(s => s.rest === 'ready').length >= 3 && states.every(s => s.rest !== 'sore');
        return { region, need, off, ready };
    });
    if (options.every(o => o.off === null)) {
        return { title: 'Start with any workout', detail: 'The map lights up after your first one.', region: null };
    }
    const best = options.filter(o => o.ready && o.need > 0.1).sort((a, b) => b.need + Math.min(b.off ?? 14, 14) * 0.03 - a.need - Math.min(a.off ?? 14, 14) * 0.03)[0];
    if (best) {
        const { off } = best;
        const detail = off === null ? 'Not trained in the last 4 weeks.' : off < 2 ? 'Rested, and short on sets.' : `${off} days off, and short on sets.`;
        return { title: REGIONS[best.region].title, detail, region: best.region };
    }
    if (options.some(o => o.ready)) return { title: 'You are on track', detail: 'The muscles that are rested had enough this week.', region: null };
    const soonest = Math.min(...options.map(o => Math.max(...REGIONS[o.region].muscles.slice(0, 2).map(m => map[m].readyAt ?? now))));
    return { title: 'Take it easy today', detail: `Your big muscles are still resting. Next up: ${readyText(soonest, now).toLowerCase().replace(/^(sun|mon|tue|wed|thu|fri|sat)/, d => d[0].toUpperCase() + d.slice(1))}.`, region: null };
}

/** The workout that trains a region the most, for the "Start" button. */
export function bestFor<W extends { items: SessionItem[] }>(region: MapRegion, workouts: readonly W[]): W | null {
    const share = (w: W) => {
        const sets = muscleSets(w.items);
        const total = [...sets.values()].reduce((a, b) => a + b, 0);
        return total === 0 ? 0 : REGIONS[region].muscles.reduce((sum, m) => sum + (sets.get(m) ?? 0), 0) / total;
    };
    const best = workouts.map(w => ({ w, share: share(w) })).sort((a, b) => b.share - a.share)[0];
    return best && best.share >= 0.4 ? best.w : null;
}

export interface Kit { have: ReadonlySet<Need>; maxLevel?: 1 | 2 | 3 }

/** Known exercises that are mainly for this muscle, the most sensible first. */
function goTo<T extends EngineExercise>(muscle: Muscle, library: readonly T[], { have, maxLevel = 2 }: Kit, skip: ReadonlySet<number>): T[] {
    return library.filter(e => {
        const p = profileOf(e);
        return !skip.has(e.id) && isTrainable(p) && p.unit !== 'min' && p.level <= maxLevel && (p.muscles[muscle] ?? 0) >= 0.9 && canDo(p, have);
    }).sort((a, b) => profileOf(b).score - profileOf(a).score || a.name.localeCompare(b.name));
}

/** One exercise to do next for a muscle: a variation of what it already gets, or the best known one. */
export function nextExercise<T extends EngineExercise>(state: MuscleState<T>, library: readonly T[], kit: Kit): { exercise: T; reason: string } | null {
    const done = new Set(state.from.map(f => f.exercise.id));
    const label = MUSCLE_LABEL[state.muscle].toLowerCase();
    const top = state.from.find(f => f.share >= 0.9);
    if (top) {
        const swap = findSwaps(top.exercise, library, { have: kit.have, excludeIds: done, limit: 12, maxLevel: kit.maxLevel ?? 2 })
            .find(s => (profileOf(s.exercise).muscles[state.muscle] ?? 0) >= 0.9 && profileOf(s.exercise).score >= 40);
        if (swap) return { exercise: swap.exercise, reason: swap.reason };
    }
    const exercise = goTo(state.muscle, library, kit, done)[0];
    if (!exercise) return null;
    return { exercise, reason: state.from.length > 0 ? `Trains your ${label} directly, not only as a helper` : `Nothing trained your ${label} this week` };
}

/** Which muscles a workout is for, and which only help. */
export function workoutMuscles(items: readonly SessionItem[]): Map<Muscle, 'main' | 'helps'> {
    const result = new Map<Muscle, 'main' | 'helps'>();
    for (const { exercise, sets } of items) {
        const { muscles, unit } = profileOf(exercise);
        if (unit === 'min' || sets <= 0) continue;
        for (const m of Object.keys(muscles) as Muscle[]) {
            const share = muscles[m] ?? 0;
            if (share >= 0.8) result.set(m, 'main');
            else if (share >= COUNTS && !result.has(m)) result.set(m, 'helps');
        }
    }
    return result;
}

/** One line about a workout before it starts. */
export function workoutNote<T extends EngineExercise>(items: readonly SessionItem[], map: MuscleMap<T>, now = Date.now()): { kind: 'good' | 'careful'; text: string } | null {
    const main = [...workoutMuscles(items)].filter(([, role]) => role === 'main').map(([m]) => m);
    const tired = main.filter(m => map[m].rest === 'resting');
    if (tired.length > 0 && tired.length * 2 >= main.length) {
        const latest = Math.max(...tired.map(m => map[m].readyAt ?? now));
        return { kind: 'careful', text: `Your ${muscleNames(tired)} ${tired.length === 1 && !/s$/.test(MUSCLE_LABEL[tired[0]]) ? 'is' : 'are'} still resting. Best from ${readyText(latest, now).replace(/^T/, 't')}.` };
    }
    const short = behind(map).map(s => s.muscle).filter(m => main.includes(m));
    return short.length > 0 ? { kind: 'good', text: `Good pick: your ${muscleNames(short)} still need sets this week.` } : null;
}

export interface SoreSwap<T extends EngineExercise = EngineExercise> { from: T; to: T; muscle: Muscle; reason: string }

/** For a workout that hits something sore: what to do instead, for muscles that are rested. */
export function soreSwaps<T extends EngineExercise>(items: readonly { exercise: T; sets: number }[], map: MuscleMap<T>, library: readonly T[], kit: Kit): SoreSwap<T>[] {
    const sore = MAP_ORDER.filter(m => map[m].rest === 'sore');
    if (sore.length === 0) return [];
    const used = new Set(items.map(i => i.exercise.id));
    const taken = new Set<Muscle>();
    // Big muscles before the small helpers, and the ones that are furthest behind first.
    const reached = (m: Muscle) => map[m].sets / map[m].target;
    const wanted = MAP_ORDER.filter(m => map[m].rest === 'ready')
        .sort((a, b) => Number(isMain(b)) - Number(isMain(a)) || reached(a) - reached(b));
    const swaps: SoreSwap<T>[] = [];
    const hits = (exercise: T) => sore.filter(m => (profileOf(exercise).muscles[m] ?? 0) >= 0.5);
    // What the rest of the workout already trains comes last.
    const covered = workoutMuscles(items.filter(i => hits(i.exercise).length === 0));
    wanted.sort((a, b) => Number(covered.get(a) === 'main') - Number(covered.get(b) === 'main'));
    for (const { exercise } of items) {
        const { muscles, compound } = profileOf(exercise);
        const muscle = hits(exercise).sort((a, b) => (muscles[b] ?? 0) - (muscles[a] ?? 0))[0];
        if (!muscle) continue;
        for (const other of wanted) {
            if (taken.has(other)) continue;
            // A light exercise is not replaced by a heavy one, and nobody wants surprise deadlifts.
            const to = goTo(other, library, kit, used).find(e =>
                sore.every(m => (profileOf(e).muscles[m] ?? 0) < COUNTS) && (compound || !profileOf(e).compound) && !FLOOR_PULL.test(e.name));
            if (!to) continue;
            used.add(to.id);
            taken.add(other);
            const label = MUSCLE_LABEL[other];
            const left = missing(map[other]);
            swaps.push({ from: exercise, to, muscle, reason: map[other].amount === 0 ? `${label}: no sets this week yet` : left > 0 ? `${label}: ${left} more ${left === 1 ? 'set' : 'sets'} to go` : `${label}: rested and ready` });
            break;
        }
    }
    return swaps;
}
