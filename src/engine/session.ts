/** Looks at one workout as a whole: how long it takes, what it trains, and what to add next. */
import { canDo } from './equipment';
import { EngineExercise, isTrainable, Muscle, MUSCLE_LABEL, Need, Pattern, Profile, profileOf } from './profile';
import { explainChange, findSwaps, flavour, gripContrast } from './similar';

export interface SessionItem {
    exercise: EngineExercise;
    sets: number;
    reps?: number;
    restSeconds?: number;
    /** Two items in a row with the same number are done back to back, with one rest after both. */
    superset?: number;
}

/** What the user has done lately. Everything is optional, so a new user works too. */
export interface TrainingHistory {
    /** exercise id -> how long ago and in how many recent workouts */
    exercises: Map<number, { daysAgo: number; sessions: number }>;
    /** muscle -> days since it was last trained */
    muscles: Partial<Record<Muscle, number>>;
}

export const EMPTY_HISTORY: TrainingHistory = { exercises: new Map(), muscles: {} };

const SMALL = new Set<Muscle>(['biceps', 'triceps', 'forearms', 'side_delts', 'rear_delts', 'front_delts', 'traps', 'calves', 'adductors', 'abductors', 'abs', 'obliques', 'lower_back']);
export const isSmallMuscle = (m: Muscle) => SMALL.has(m);

export function defaultRest(p: Profile): number {
    if (p.unit === 'min') return 0;
    if (!p.compound) return p.pattern === 'calf' || p.pattern === 'core_brace' ? 45 : 60;
    return p.level > 1 || p.needs.includes('barbell') ? 120 : 90;
}

/** Seconds one exercise takes, including walking over and warm-up sets for heavy ones. */
export function itemSeconds(item: SessionItem, firstForMuscle: boolean): number {
    const p = profileOf(item.exercise);
    const rest = item.restSeconds || defaultRest(p);
    const reps = item.reps || 10;
    if (p.unit === 'min') return 60 + item.sets * reps * 60;
    const work = (p.timed ? reps : reps * 3.5) * (p.unilateral && !p.timed ? 1.6 : 1);
    const warmup = p.compound && firstForMuscle ? 100 : 0;
    return 60 + warmup + item.sets * work + Math.max(0, item.sets - 1) * rest;
}

export function sessionMinutes(items: SessionItem[]): number {
    if (items.length === 0) return 0;
    const seen = new Set<string>();
    let total = 180; // a short general warm-up
    items.forEach((item, i) => {
        const primary = profileOf(item.exercise).primary ?? '';
        const goesOn = !!item.superset && items[i + 1]?.superset === item.superset;
        total += itemSeconds(goesOn ? { ...item, restSeconds: 10 } : item, !seen.has(primary));
        seen.add(primary);
    });
    return Math.round(total / 60);
}

/** Sets per muscle. Helpers count in part: a bench press set is about half a set for the triceps. */
export function muscleSets(items: SessionItem[]): Map<Muscle, number> {
    const load = new Map<Muscle, number>();
    for (const { exercise, sets } of items) {
        const { muscles } = profileOf(exercise);
        for (const m of Object.keys(muscles) as Muscle[]) {
            const share = muscles[m] ?? 0;
            if (share >= 0.3) load.set(m, (load.get(m) ?? 0) + share * sets);
        }
    }
    return load;
}

type Region = 'push' | 'pull' | 'legs' | 'core';
const REGION: Record<Muscle, Region> = {
    chest: 'push', front_delts: 'push', side_delts: 'push', triceps: 'push',
    lats: 'pull', upper_back: 'pull', traps: 'pull', rear_delts: 'pull', biceps: 'pull', forearms: 'pull', lower_back: 'legs',
    quads: 'legs', hamstrings: 'legs', glutes: 'legs', calves: 'legs', adductors: 'legs', abductors: 'legs',
    abs: 'core', obliques: 'core',
};

function regionsOf(items: SessionItem[]): Map<Region, number> {
    const regions = new Map<Region, number>();
    let total = 0;
    for (const { exercise, sets } of items) {
        const { primary } = profileOf(exercise);
        if (!primary) continue;
        regions.set(REGION[primary], (regions.get(REGION[primary]) ?? 0) + sets);
        total += sets;
    }
    for (const [region, sets] of regions) if (sets / total < 0.18) regions.delete(region);
    return regions;
}

export function sessionName(items: SessionItem[]): string {
    const regions = regionsOf(items);
    const has = (r: Region) => regions.has(r);
    if (has('legs') && (has('push') || has('pull'))) return 'Full body';
    if (has('push') && has('pull')) return 'Upper body';
    if (has('legs')) return 'Legs';
    if (has('push')) return 'Push';
    if (has('pull')) return 'Pull';
    return has('core') ? 'Core' : 'Workout';
}

export type SuggestionKind = 'variation' | 'pair' | 'rested';

export interface Suggestion<T extends EngineExercise = EngineExercise> {
    exercise: T;
    kind: SuggestionKind;
    title: string;
    reason: string;
}

/** What naturally follows a movement, and why. */
const PAIRS: Partial<Record<Pattern, [Pattern, string][]>> = {
    horizontal_press: [['incline_press', 'Adds upper chest after your flat press'], ['fly', 'Finishes your chest without tiring your triceps'], ['shoulder_press', 'Rounds out your pushing muscles'], ['pushdown', 'Your triceps are already warm from pressing'], ['lateral_raise', 'Side shoulders get little from pressing']],
    incline_press: [['horizontal_press', 'Adds the rest of your chest'], ['fly', 'Finishes your chest without tiring your triceps'], ['lateral_raise', 'Side shoulders get little from pressing']],
    decline_press: [['incline_press', 'Balances lower chest with upper chest']],
    dip: [['incline_press', 'Balances lower chest with upper chest'], ['lateral_raise', 'Side shoulders get little from dips']],
    fly: [['horizontal_press', 'A heavier chest movement to go with it']],
    vertical_pull: [['row', 'Pull-downs train your lats, rows add the middle of your back'], ['rear_delt', 'Rear shoulders are easy to miss'], ['curl', 'Your biceps are already warm from pulling']],
    row: [['vertical_pull', 'Rows train your middle back, pulling down adds the lats'], ['rear_delt', 'Rear shoulders are easy to miss'], ['curl', 'Your biceps are already warm from pulling']],
    pullover: [['row', 'Adds the middle of your back']],
    shoulder_press: [['lateral_raise', 'Side shoulders give width, and presses mostly train the front'], ['rear_delt', 'Balances the front of your shoulders']],
    lateral_raise: [['rear_delt', 'Front and side are covered, this adds the rear']],
    rear_delt: [['lateral_raise', 'Adds the side of your shoulders'], ['curl', 'Finish your pulling day with arms']],
    curl: [['pushdown', 'Trains the other side of your upper arm']],
    pushdown: [['overhead_extension', 'Overhead work reaches the long part of the triceps'], ['curl', 'Trains the other side of your upper arm']],
    overhead_extension: [['pushdown', 'An easier triceps finisher'], ['curl', 'Trains the other side of your upper arm']],
    lying_extension: [['pushdown', 'An easier triceps finisher']],
    close_press: [['overhead_extension', 'Overhead work reaches the long part of the triceps']],
    squat: [['hinge', 'Squats lead with quads, this adds hamstrings and glutes'], ['leg_curl', 'Squats barely train the hamstrings'], ['calf', 'Calves get little from squats']],
    leg_press: [['hinge', 'Adds hamstrings and glutes'], ['leg_curl', 'Leg press barely trains the hamstrings']],
    lunge: [['leg_curl', 'Adds direct hamstring work'], ['hinge', 'Adds hamstrings and glutes']],
    leg_extension: [['leg_curl', 'Balances the front of your thigh with the back']],
    hinge: [['squat', 'Adds quads to your hamstrings and glutes'], ['leg_press', 'Adds quads without tiring your back again'], ['leg_curl', 'Finishes the hamstrings']],
    hip_extension: [['squat', 'Adds quads to your glute work'], ['abduction', 'Trains the side of your hips']],
    leg_curl: [['leg_extension', 'Balances the back of your thigh with the front'], ['calf', 'Finishes your legs']],
    calf: [['core_brace', 'A good way to finish leg day']],
    crunch: [['core_brace', 'Adds holding still to your ab work'], ['rotation', 'Adds the sides of your waist']],
    core_brace: [['leg_raise', 'Adds movement to your core work'], ['rotation', 'Adds the sides of your waist']],
    leg_raise: [['core_brace', 'Adds holding still to your ab work']],
};

export interface SuggestOptions<T extends EngineExercise> {
    picked: SessionItem[];
    library: readonly T[];
    have: ReadonlySet<Need>;
    history?: TrainingHistory;
    limit?: number;
    maxLevel?: 1 | 2 | 3;
}

/** Deadlifts from the floor belong at the start of a workout, not after other heavy leg work. */
export const FLOOR_PULL = /^(barbell|trap bar|smith|barbell sumo) deadlift/i;
const MINOR = new Set<Muscle>(['forearms', 'traps', 'lower_back', 'adductors', 'abductors', 'obliques']);
/** Movements where changing your grip really changes the exercise. */
const GRIP_MATTERS: Pattern[] = ['vertical_pull', 'row', 'curl', 'pushdown', 'shoulder_press', 'leg_press'];

const daysText = (days: number) => (days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`);

/**
 * What to add to a workout.
 *
 * With nothing picked it starts from the muscles that have rested longest. After that it mixes another
 * version of the last exercise (wide grip -> close grip) with the movements that fill what is missing.
 */
export function suggestNext<T extends EngineExercise>({ picked, library, have, history = EMPTY_HISTORY, limit = 6, maxLevel = 2 }: SuggestOptions<T>): Suggestion<T>[] {
    const usable = library.filter(e => {
        const p = profileOf(e);
        return isTrainable(p) && p.score >= 40 && p.level <= maxLevel && canDo(p, have);
    });
    const pickedIds = new Set(picked.map(i => i.exercise.id));
    if (picked.length === 0) return startIdeas(usable, history, limit);

    const load = muscleSets(picked);
    const regions = regionsOf(picked);
    const profiles = picked.map(i => profileOf(i.exercise));
    const patternSets = new Map<Pattern, number>();
    picked.forEach((item, i) => patternSets.set(profiles[i].pattern, (patternSets.get(profiles[i].pattern) ?? 0) + item.sets));
    const taken = new Set(profiles.map(flavour));
    const result: Suggestion<T>[] = [];
    const used = new Set<number>(pickedIds);
    const add = (s: Suggestion<T>) => {
        result.push(s);
        used.add(s.exercise.id);
        taken.add(flavour(profileOf(s.exercise)));
    };

    // 1. Another version of what was picked last, unless that movement already has plenty of sets.
    for (let i = picked.length - 1; i >= 0 && result.length === 0; i--) {
        if ((patternSets.get(profiles[i].pattern) ?? 0) >= 6) continue;
        const from = profiles[i];
        const options = findSwaps(picked[i].exercise, usable, { have, excludeIds: used, limit: 10, maxLevel })
            .filter(s => profileOf(s.exercise).pattern === from.pattern && !taken.has(flavour(profileOf(s.exercise))));
        const best = !GRIP_MATTERS.includes(from.pattern) ? undefined : options
            .filter(s => profileOf(s.exercise).score >= 60 && gripContrast(from.grip, profileOf(s.exercise).grip) > 0)
            .map(s => ({ ...s, value: gripContrast(from.grip, profileOf(s.exercise).grip) * 12 + (s.kind === 'variation' ? 25 : 0) + profileOf(s.exercise).score * 0.5 }))
            .sort((a, b) => b.value - a.value)[0];
        if (best) add({ exercise: best.exercise, kind: 'variation', title: `Another way to do ${picked[i].exercise.name}`, reason: best.reason });
    }

    // 2. The gaps: how much would each exercise add to the muscles this kind of day should cover?
    const target = (m: Muscle) => (isSmallMuscle(m) ? 5 : 8);
    // Every pull and squat already trains these; they should not crowd out the main muscles.
    const minor = (m: Muscle) => (MINOR.has(m) ? 0.4 : 1);
    const need = (m: Muscle) => (regions.has(REGION[m]) || regions.size === 0 ? Math.max(0, 1 - (load.get(m) ?? 0) / target(m)) * minor(m) : 0);
    const last = profiles[profiles.length - 1];
    const patternsAdded = new Set<Pattern>(result.map(s => profileOf(s.exercise).pattern));

    while (result.length < limit) {
        let best: { exercise: T; score: number; reason: string } | null = null;
        for (const exercise of usable) {
            if (used.has(exercise.id)) continue;
            const p = profileOf(exercise);
            if (patternsAdded.has(p.pattern) || taken.has(flavour(p))) continue;
            // Two versions of a movement are enough for one workout.
            if ((patternSets.get(p.pattern) ?? 0) >= 6) continue;
            // A second flat press or squat is a repeat, not an addition.
            if (p.compound && profiles.some(q => q.pattern === p.pattern && q.grip === p.grip)) continue;
            let gain = 0;
            for (const m of Object.keys(p.muscles) as Muscle[]) gain += (p.muscles[m] ?? 0) * need(m);
            if (gain < 0.35 || need(p.primary!) < 0.25) continue;

            let pairReason = '';
            let pairBonus = 0;
            for (let i = profiles.length - 1; i >= 0 && !pairReason; i--) {
                const pair = PAIRS[profiles[i].pattern]?.find(([pattern]) => pattern === p.pattern);
                if (pair) {
                    pairReason = pair[1];
                    pairBonus = 16 + (profiles[i] === last ? 8 : 0);
                }
            }
            const repeated = patternSets.has(p.pattern) ? 26 : 0;
            const known = history.exercises.has(exercise.id) ? 6 : 0;
            const score = gain * 42 + pairBonus + known + p.score * 0.35 - repeated - (FLOOR_PULL.test(exercise.name) ? 20 : 0);
            if (!best || score > best.score) {
                best = { exercise, score, reason: pairReason || `${MUSCLE_LABEL[p.primary!]} ${load.get(p.primary!) ? 'could use a bit more' : 'not trained yet in this workout'}` };
            }
        }
        if (!best) break;
        const p = profileOf(best.exercise);
        patternsAdded.add(p.pattern);
        add({ exercise: best.exercise, kind: 'pair', title: MUSCLE_LABEL[p.primary!], reason: best.reason });
    }
    return result;
}

const START_PATTERNS: [Pattern[], Muscle[]][] = [
    [['horizontal_press', 'incline_press'], ['chest']],
    [['vertical_pull'], ['lats']],
    [['squat', 'leg_press'], ['quads']],
    [['row'], ['upper_back']],
    [['hinge'], ['hamstrings', 'glutes']],
    [['shoulder_press'], ['front_delts', 'side_delts']],
];

function startIdeas<T extends EngineExercise>(usable: T[], history: TrainingHistory, limit: number): Suggestion<T>[] {
    const hasHistory = Object.keys(history.muscles).length > 0;
    return START_PATTERNS
        .map(([patterns, muscles], order) => {
            const days = Math.min(...muscles.map(m => history.muscles[m] ?? 99));
            const best = usable
                .filter(e => patterns.includes(profileOf(e).pattern))
                .sort((a, b) => startScore(b, history) - startScore(a, history))[0];
            return { best, muscle: muscles[0], days, order };
        })
        // Trained yesterday or today: let it rest.
        .filter(x => x.best && x.days >= 2)
        .sort((a, b) => b.days - a.days || a.order - b.order)
        .slice(0, limit)
        .map(({ best, muscle, days }) => ({
            exercise: best,
            kind: 'rested' as const,
            title: MUSCLE_LABEL[muscle],
            reason: !hasHistory ? 'A good first exercise for a workout'
                : days >= 99 ? `${MUSCLE_LABEL[muscle]}: not trained in the last month`
                : `${MUSCLE_LABEL[muscle]}: last trained ${daysText(days)}`,
        }));
}

const startScore = (e: EngineExercise, history: TrainingHistory) =>
    profileOf(e).score + (history.exercises.get(e.id)?.sessions ?? 0) * 6;

export interface SessionTip {
    kind: 'warning' | 'idea';
    text: string;
}

/** Honest feedback on a workout: too long, too much of one thing, or in an awkward order. */
export function reviewSession(items: SessionItem[]): SessionTip[] {
    const tips: SessionTip[] = [];
    if (items.length < 2) return tips;
    const profiles = items.map(i => profileOf(i.exercise));

    const groups = new Map<string, string[]>();
    profiles.forEach((p, i) => {
        if (!isTrainable(p)) return;
        const key = `${p.pattern}|${p.grip}`;
        groups.set(key, [...(groups.get(key) ?? []), items[i].exercise.name]);
    });
    for (const names of groups.values()) {
        if (names.length >= 2 && names.length >= (items.length > 5 ? 3 : 2)) {
            tips.push({ kind: 'warning', text: `${names.slice(0, 3).join(' and ')} do almost the same job. Swap one for a different grip or angle.` });
        }
    }

    for (const [m, sets] of muscleSets(items)) {
        if (sets > (isSmallMuscle(m) ? 12 : 14)) {
            tips.push({ kind: 'warning', text: `About ${Math.round(sets)} sets for ${MUSCLE_LABEL[m].toLowerCase()} is a lot for one day. Splitting it over two days usually works better.` });
        }
    }

    const heavyLate = profiles.findIndex((p, i) => p.compound && i > 0 && profiles.slice(0, i).some(q => isTrainable(q) && !q.compound && q.primary !== null && (p.muscles[q.primary] ?? 0) >= 0.5));
    if (heavyLate > 0) tips.push({ kind: 'idea', text: `Do ${items[heavyLate].exercise.name} earlier, while you are fresh.` });

    const minutes = sessionMinutes(items);
    if (minutes > 95) tips.push({ kind: 'warning', text: `This takes about ${minutes} minutes. Consider splitting it into two workouts.` });
    return tips.slice(0, 3);
}

export { explainChange };
