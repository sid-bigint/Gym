/**
 * Builds a training week.
 *
 * 1. The split gives each day a list of movements in order of importance.
 * 2. Every movement is filled with the best exercise for this person: kit, level, sore spots, what they
 *    know, and what the rest of the week already uses (so day B gets another grip or angle than day A).
 * 3. Sets are added or removed until each day fits the time and each muscle is near its weekly target.
 */
import { CardioBlock, cardioFits, pickCardio } from './cardio';
import { canDo } from './equipment';
import { DayStyle, dayTemplate, DayTemplate, Focus, Level, PRIMARY, rankSplits, Slot, Split, SPLITS, splitFits } from './splits';
import { Dose, Goal, GOALS, PUMP_DOSE, Role } from './goals';
import { EngineExercise, gripLabel, isTrainable, Muscle, MUSCLE_LABEL, Need, Pattern, Profile, profileOf } from './profile';
import { flavour, muscleOverlap, nearPatterns } from './similar';
import { EMPTY_HISTORY, FLOOR_PULL, isSmallMuscle, muscleSets, sessionMinutes, TrainingHistory } from './session';

export type { Focus, Goal, Level, Role, Split };
export { SPLIT_LABEL, splitFits } from './splits';
export type SoreSpot = 'shoulders' | 'elbows' | 'knees' | 'lower_back';
/** How much work per week compared to what the app would choose. */
export type Volume = 'less' | 'normal' | 'more';
export type Preference = 'any' | 'free' | 'machines';

export interface PlanParams {
    split: Split | 'auto';
    days: number;
    have: ReadonlySet<Need>;
    /** For the whole workout, cardio included. */
    minutes: number;
    level: Level;
    goal: Goal;
    /** Minutes of cardio at the end of each workout, 0 or empty for none. */
    cardio?: number;
    focus?: Focus[];
    /** End each workout with light, high-rep pump work. */
    pump?: boolean;
    /** Pair small exercises back to back. */
    supersets?: boolean;
    volume?: Volume;
    prefer?: Preference;
    /** Exercises that must be in the week. */
    includeIds?: readonly number[];
    avoid?: SoreSpot[];
    history?: TrainingHistory;
    excludeIds?: ReadonlySet<number>;
    /** Another number gives another, equally valid plan. */
    seed?: number;
}

export interface PlanItem<T extends EngineExercise = EngineExercise> {
    exercise: T;
    role: Role;
    sets: number;
    repsMin: number;
    repsMax: number;
    restSeconds: number;
    why: string;
    technique?: 'pump';
    /** Two items next to each other with the same number are done back to back. */
    superset?: number;
}

export interface PlanDay<T extends EngineExercise = EngineExercise> {
    key: string;
    name: string;
    focus: string;
    /** The idea behind this day, in one sentence. */
    purpose: string;
    items: PlanItem<T>[];
    cardio?: CardioBlock<T>;
    minutes: number;
}

export interface MuscleWeek { muscle: Muscle; sets: number; target: number; days: number; status: 'low' | 'good' | 'high' }

export interface Plan<T extends EngineExercise = EngineExercise> {
    name: string;
    description: string;
    split: Split;
    goal: Goal;
    days: PlanDay<T>[];
    week: MuscleWeek[];
    /** Muscles this equipment can train directly. */
    possible: ReadonlySet<Muscle>;
    notes: string[];
}

export const FOCUS_MUSCLES: Record<Focus, Muscle[]> = {
    chest: ['chest'], back: ['lats', 'upper_back'], shoulders: ['side_delts', 'rear_delts', 'front_delts'], arms: ['biceps', 'triceps'],
    quads: ['quads'], glutes: ['glutes'], hamstrings: ['hamstrings'], calves: ['calves'], core: ['abs', 'obliques'],
};

// ─── Sets, reps and rest ───

const SETS: Record<Level, Record<Role, [number, number]>> = {
    // [start, most]
    beginner: { main: [3, 4], second: [2, 3], small: [2, 3] },
    intermediate: { main: [3, 5], second: [3, 4], small: [2, 4] },
    advanced: { main: [4, 5], second: [3, 5], small: [3, 4] },
};
/** One more when there is close to an hour. */
const MAX_EXERCISES: Record<Level, number> = { beginner: 6, intermediate: 6, advanced: 7 };
const WEEKLY_TARGET: Record<Level, number> = { beginner: 8, intermediate: 11, advanced: 14 };
const VOLUME: Record<Volume, number> = { less: 0.75, normal: 1, more: 1.25 };
export const TRACKED: Muscle[] = ['chest', 'lats', 'upper_back', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'abs'];

const LATE: Pattern[] = ['calf', 'wrist', 'shrug', 'adduction', 'abduction', 'core_brace', 'crunch', 'leg_raise', 'rotation'];
const CORE: Pattern[] = ['core_brace', 'crunch', 'leg_raise', 'rotation'];

/** The goal a day follows: heavy days are for strength and light days easy, whatever the plan is for. */
const dayGoal = (goal: Goal, style?: DayStyle): Goal => (style === 'heavy' ? 'strength' : style === 'light' ? 'general_fitness' : goal);

export function doseFor(exercise: EngineExercise, role: Role, goal: Goal, level: Level, minutes = 60, technique?: 'pump'): Pick<PlanItem, 'repsMin' | 'repsMax' | 'restSeconds'> {
    const p = profileOf(exercise);
    const dose: Dose = technique === 'pump' ? PUMP_DOSE : GOALS[goal].dose[role];
    let [repsMin, repsMax] = dose.reps;
    if (p.timed) [repsMin, repsMax] = level === 'beginner' ? [20, 40] : [30, 60];
    else if (CORE.includes(p.pattern) || p.pattern === 'calf') [repsMin, repsMax] = goal === 'strength' ? [8, 12] : [12, 20];
    // Triples with a push-up make no sense: without weight to add, reps are the only dial.
    else if (p.needs.every(n => n === 'pullup_bar' || n === 'dip_bars' || n === 'band')) {
        if (p.pattern === 'vertical_pull' || p.pattern === 'dip') [repsMin, repsMax] = [5, 10];
        else [repsMin, repsMax] = [Math.max(10, repsMin), Math.max(20, repsMax)];
    }
    // Learning a lift needs practice, not all-out triples.
    else if (level === 'beginner' && repsMin < 5) [repsMin, repsMax] = [5, 8];
    const tight = minutes <= 30 ? 0.7 : minutes <= 45 ? 0.85 : 1;
    const light = p.needs.every(n => n === 'band' || n === 'bench') && !p.timed;
    const longest = light ? 60 : p.compound ? 300 : 75;
    const isolation = Math.min(dose.rest, longest);
    return { repsMin, repsMax, restSeconds: Math.max(30, Math.round((isolation * tight) / 15) * 15) };
}

// ─── Picking exercises ───

function blocked(p: Profile, avoid: SoreSpot[]): boolean {
    if (avoid.includes('shoulders') && (['dip', 'upright_row', 'decline_press'].includes(p.pattern) || (p.needs.includes('barbell') && ['shoulder_press', 'horizontal_press', 'incline_press'].includes(p.pattern)))) return true;
    if (avoid.includes('elbows') && (['lying_extension', 'close_press', 'dip', 'overhead_extension'].includes(p.pattern) || (p.pattern === 'curl' && p.needs.includes('barbell')))) return true;
    if (avoid.includes('knees') && (['lunge', 'leg_extension'].includes(p.pattern) || (p.pattern === 'squat' && p.needs.includes('barbell')))) return true;
    if (avoid.includes('lower_back') && ((p.muscles.lower_back ?? 0) >= 0.4 || (p.pattern === 'squat' && p.needs.includes('barbell')))) return true;
    return false;
}

/** Stable pseudo-random 0-1 from a seed and a text, so the same choices always give the same plan. */
function roll(seed: number, text: string): number {
    let h = 2166136261 ^ Math.imul(seed + 1, 0x9e3779b1);
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
    return (h >>> 0) / 4294967296;
}

interface Context<T extends EngineExercise> {
    byPattern: Map<Pattern, T[]>;
    params: PlanParams;
    history: TrainingHistory;
    /** What the other days already use. */
    week: { exercise: EngineExercise; day: string }[];
    favourites: ReadonlySet<number>;
}

const ROLE_WHY: Partial<Record<Pattern, string>> = {
    horizontal_press: 'Your main chest press', incline_press: 'Upper chest', decline_press: 'Lower chest', dip: 'Chest and triceps together', fly: 'Chest without tiring your triceps',
    vertical_pull: 'Lats, for a wider back', row: 'Middle back, for thickness', pullover: 'Lats without your arms giving out', shrug: 'Traps', back_extension: 'Lower back strength',
    shoulder_press: 'Your main shoulder press', lateral_raise: 'Side shoulders, for width', rear_delt: 'Rear shoulders, good for posture',
    curl: 'Direct biceps work', pushdown: 'Direct triceps work', overhead_extension: 'Long part of the triceps', lying_extension: 'Heavier triceps work', close_press: 'Heavy triceps', wrist: 'Forearms and grip',
    squat: 'Quads and glutes', leg_press: 'Heavy legs with your back supported', lunge: 'One leg at a time, evens out both sides', leg_extension: 'Quads on their own', hinge: 'Hamstrings and glutes', hip_extension: 'Glutes', leg_curl: 'Hamstrings on their own',
    calf: 'Calves', abduction: 'Side of the hips', adduction: 'Inner thighs', core_brace: 'Core stability', crunch: 'Abs', leg_raise: 'Lower abs', rotation: 'Sides of the waist', kickback: 'Direct triceps work', carry: 'Grip and core',
};

/** Cables and machines keep tension on the muscle and are quick and safe to push to the limit. */
function pumpScore(p: Profile): number {
    return (p.needs.includes('cable') ? 16 : p.needs.includes('machine') ? 13 : p.needs.includes('dumbbell') ? 4 : 0)
        - (p.needs.includes('barbell') ? 20 : 0) - (p.unilateral ? 14 : 0) - (p.compound ? 15 : 0);
}

const isLoaded = (p: Profile, kinds: Need[]) => kinds.some(k => p.needs.includes(k));

const pumpWhy = (e: EngineExercise) => `Pump finisher for your ${MUSCLE_LABEL[profileOf(e).primary!].toLowerCase()}: light, slow, short rests`;

interface ChooseOptions { style?: DayStyle; technique?: 'pump' }

function choose<T extends EngineExercise>(ctx: Context<T>, wanted: Pattern[], role: Role, day: PlanItem<T>[], { style, technique }: ChooseOptions = {}): { exercise: T; why: string } | null {
    const { params, history, week } = ctx;
    const avoid = params.avoid ?? [];
    const seed = params.seed ?? 0;
    const dayProfiles = day.map(i => profileOf(i.exercise));
    const heavy = style === 'heavy' || params.goal === 'strength' || params.goal === 'powerbuilding';
    const dayBack = dayProfiles.reduce((sum, p) => sum + (p.muscles.lower_back ?? 0), 0);

    let best: { exercise: T; score: number; p: Profile } | null = null;
    const consider = (patterns: Pattern[], penalty: number) => {
        for (const pattern of patterns) {
            for (const exercise of ctx.byPattern.get(pattern) ?? []) {
                if (day.some(i => i.exercise.id === exercise.id) || params.excludeIds?.has(exercise.id)) continue;
                const p = profileOf(exercise);
                if (blocked(p, avoid)) continue;
                if (params.level === 'beginner' && p.level === 3) continue;

                let score = p.score - penalty + (penalty ? (p.muscles[PRIMARY[wanted[0]] as Muscle] ?? 0) * 25 : 0);
                if (p.level === 3) score -= params.level === 'advanced' ? 5 : 30;
                if (params.level === 'beginner' && p.level === 2) score -= 14;
                if (role === 'main' && heavy && p.needs.includes('barbell')) score += 14;
                if (style === 'light' && p.needs.includes('barbell')) score -= 12;
                if (technique === 'pump') score += pumpScore(p);
                if (params.prefer === 'free') score += isLoaded(p, ['machine', 'cable']) ? -26 : isLoaded(p, ['barbell', 'dumbbell', 'kettlebell']) ? 8 : 0;
                if (params.prefer === 'machines') score += isLoaded(p, ['machine', 'cable']) ? 22 : isLoaded(p, ['barbell']) ? -14 : 0;
                // A favourite wins as soon as the week asks for that movement, but only once.
                if (ctx.favourites.has(exercise.id) && !week.some(w => w.exercise.id === exercise.id)) score += 200;
                if (role !== 'small' && p.unilateral && pattern !== 'lunge') score -= role === 'main' ? 25 : 12;
                if (role === 'small' && p.needs.includes('barbell') && !heavy) score -= 4;
                if (p.needs.includes('extras')) score -= 8;
                // Bands and body weight are the fallback once real weights are around.
                if (params.have.has('dumbbell') && (p.needs.includes('band') || (p.needs.length === 0 && !CORE.includes(p.pattern)))) score -= 18;
                if (avoid.includes('shoulders') && (p.grip === 'neutral' || p.needs.includes('machine') || p.needs.includes('cable'))) score += 10;
                if (avoid.includes('knees') && p.pattern === 'squat') score -= 20;

                // Heavy pulls from the floor deserve fresh legs and back.
                if (FLOOR_PULL.test(exercise.name)) score += role === 'main' ? (heavy ? 8 : 0) : -20;

                const known = history.exercises.get(exercise.id);
                if (known) score += Math.min(10, 4 + known.sessions * 2);

                // The same week: repeat little, and prefer another grip, angle or kit.
                for (const other of week) {
                    const q = profileOf(other.exercise);
                    if (other.exercise.id === exercise.id) score -= params.level === 'beginner' && role === 'main' ? 14 : 34;
                    else if (flavour(q) === flavour(p)) score -= 12;
                    else if (q.pattern === p.pattern && q.grip === p.grip && q.grip !== 'standard') score -= 8;
                }
                // The same day: no near copies.
                for (const q of dayProfiles) {
                    if (flavour(q) === flavour(p)) score -= 45;
                    else if (q.pattern === p.pattern) score -= q.grip === p.grip && q.unilateral === p.unilateral ? 24 : 4;
                    else if (muscleOverlap(p, q) > 0.93) score -= 6;
                }
                score -= dayBack * (p.muscles.lower_back ?? 0) * 40;
                score += roll(seed, exercise.name) * (seed === 0 ? 4 : 22);

                if (!best || score > best.score) best = { exercise, score, p };
            }
        }
    };

    consider(wanted, 0);
    // Nothing suitable with this kit: take the nearest movement for the same muscles.
    if (!best) consider([...new Set(wanted.flatMap(w => nearPatterns(w)))].filter(p => !wanted.includes(p)), 25);
    const found = best as { exercise: T; score: number; p: Profile } | null;
    if (!found) return null;

    let why = ROLE_WHY[found.p.pattern] ?? MUSCLE_LABEL[found.p.primary!];
    if (ctx.favourites.has(found.exercise.id)) return { exercise: found.exercise, why: `One of your favourites. ${why}` };
    if (technique === 'pump') return { exercise: found.exercise, why: pumpWhy(found.exercise) };
    const sameDay = dayProfiles.find(q => q.pattern === found.p.pattern && q.grip !== found.p.grip);
    const otherDay = week.find(w => profileOf(w.exercise).pattern === found.p.pattern && profileOf(w.exercise).grip !== found.p.grip);
    if (sameDay || (otherDay && found.p.grip !== 'standard')) why += `, ${gripLabel(found.exercise)} this time`;
    else if (history.exercises.has(found.exercise.id)) why += ', and you know it already';
    return { exercise: found.exercise, why };
}

// ─── Building days ───

function slotsFor(template: DayTemplate, params: PlanParams): Slot[] {
    const slots = [...template.slots];
    for (const focus of params.focus ?? []) {
        const muscles = FOCUS_MUSCLES[focus];
        // Move this day's work for a focus muscle up, so it is never the part that gets cut for time.
        const index = slots.findIndex(([patterns, role], i) => i > 1 && role === 'small' && [patterns].flat().some(p => muscles.includes(PRIMARY[p] as Muscle)));
        if (index > 2) slots.splice(2, 0, ...slots.splice(index, 1));
        else if (index < 0 && fitsDay(focus, template)) slots.splice(3, 0, [EXTRA_SLOT[focus], 'small']);
    }
    return slots;
}

const EXTRA_SLOT: Record<Focus, Pattern[]> = {
    chest: ['fly', 'incline_press'], back: ['pullover', 'row'], shoulders: ['lateral_raise'], arms: ['curl'], quads: ['leg_extension', 'lunge'],
    glutes: ['hip_extension'], hamstrings: ['leg_curl'], calves: ['calf'], core: ['leg_raise', 'crunch', 'core_brace'],
};
const LOWER: Muscle[] = ['quads', 'hamstrings', 'glutes', 'calves', 'abductors', 'adductors'];
/** Extra work goes to days that already train that half of the body. */
const fitsDay = (focus: Focus, template: DayTemplate) => {
    if (focus === 'core') return true;
    const lower = LOWER.includes(FOCUS_MUSCLES[focus][0]);
    const trained = template.slots.map(([p]) => PRIMARY[[p].flat()[0]] as Muscle);
    if (lower) return trained.filter(m => LOWER.includes(m)).length >= 2;
    const muscles: Muscle[] = focus === 'arms' ? ['chest', 'lats', 'upper_back', 'front_delts'] : focus === 'back' ? ['lats', 'upper_back'] : ['chest', 'front_delts'];
    return trained.some(m => muscles.includes(m));
};

const asSession = (items: PlanItem[]) => items.map(i => ({ exercise: i.exercise, sets: i.sets, reps: (i.repsMin + i.repsMax) / 2, restSeconds: i.restSeconds, superset: i.superset }));export const planMinutes = (items: PlanItem[]) => sessionMinutes(asSession(items));

/** Heavy first, small muscles later, core and calves last, and the pump finisher at the very end. */
const order = (item: PlanItem) => {
    if (item.technique === 'pump') return 5;
    const p = profileOf(item.exercise);
    return LATE.includes(p.pattern) ? (CORE.includes(p.pattern) ? 4 : 3) : item.role === 'main' ? 0 : p.compound ? 1 : 2;
};

const PUMP_MINUTES = 6;
const maxExercises = (params: PlanParams) => MAX_EXERCISES[params.level] + (params.minutes >= 50 ? 1 : 0) + (params.volume === 'more' ? 1 : 0);
const mostSets = (params: PlanParams, role: Role) => Math.max(2, SETS[params.level][role][1] + (params.volume === 'more' ? 1 : params.volume === 'less' ? -1 : 0));

function makeItem<T extends EngineExercise>(params: PlanParams, pick: { exercise: T; why: string }, role: Role, style?: DayStyle, technique?: 'pump'): PlanItem<T> {
    // Short on time: train more muscles first, add sets after.
    const start = params.minutes <= 45 || params.volume === 'less' ? 2 : SETS[params.level][role][0];
    return {
        ...pick, role, technique,
        sets: technique === 'pump' ? (params.level === 'beginner' ? 2 : 3) : Math.min(start, mostSets(params, role)),
        ...doseFor(pick.exercise, role, dayGoal(params.goal, style), params.level, params.minutes, technique),
    };
}

function buildDay<T extends EngineExercise>(ctx: Context<T>, key: string, name: string): PlanDay<T> {
    const { params } = ctx;
    const template = dayTemplate(key);
    const { style } = template;
    // A finisher needs its own time, so it is set aside before the rest is filled in.
    const pump = !!params.pump && style !== 'heavy' && params.minutes >= 30;
    const time = params.minutes - (pump ? PUMP_MINUTES : 0);
    const items: PlanItem<T>[] = [];
    for (const [patterns, role] of slotsFor(template, params)) {
        if (items.length >= maxExercises(params)) break;
        const pick = choose(ctx, [patterns].flat(), role, items, { style });
        if (!pick) continue;
        const item = makeItem(params, pick, role, style);
        if (planMinutes([...items, item]) > time) {
            if (items.length >= 3) continue;
            item.sets = 2; // a very short day still gets three movements
        }
        items.push(item);
    }
    if (pump) {
        const pick = choose(ctx, template.pump, 'small', items, { technique: 'pump' });
        // Bands are a poor finisher when there are machines: do the good exercise of this day as the pump set instead.
        const poor = !pick || (isLoaded(profileOf(pick.exercise), ['band']) && (params.have.has('machine') || params.have.has('cable')));
        const same = items.find(i => i.role === 'small' && template.pump.includes(profileOf(i.exercise).pattern));
        if (poor && same) Object.assign(same, makeItem(params, { exercise: same.exercise, why: pumpWhy(same.exercise) }, 'small', undefined, 'pump'));
        else if (pick) items.push(makeItem(params, pick, 'small', undefined, 'pump'));
    }
    items.sort((a, b) => order(a) - order(b));
    return { key, name, focus: template.focus, purpose: template.purpose, items, minutes: planMinutes(items) };
}

const isFocus = (m: Muscle, params: PlanParams) => (params.focus ?? []).some(f => FOCUS_MUSCLES[f].includes(m));

export function weeklyTarget(m: Muscle, params: PlanParams): number {
    const focused = isFocus(m, params);
    // Helpers already get part of every press and pull.
    const base = WEEKLY_TARGET[params.level] * (m === 'front_delts' ? 0.6 : isSmallMuscle(m) ? 0.75 : 1);
    return Math.max(3, Math.round(base * GOALS[params.goal].volume * VOLUME[params.volume ?? 'normal'] * (focused ? 1.4 : 1)));
}

const weekSets = (days: PlanDay[]) => muscleSets(days.flatMap(d => asSession(d.items)));

/** Uses spare minutes for the muscles that are behind, and trims what is well over. */
function balance<T extends EngineExercise>(days: PlanDay<T>[], params: PlanParams, editable = days) {
    fill(days, params, editable, 1);
    // Days that are still far from full may go a bit over the target, unless less work is the point.
    if (!wantsLess(params)) fill(days, params, editable.filter(d => planMinutes(d.items) < params.minutes * 0.8), 1.35);
    trim(days, params, editable);
    for (const day of editable) day.minutes = planMinutes(day.items);
}

/** On a cut, or when the user asks for less, spare time is not a reason for more sets. */
const wantsLess = (params: PlanParams) => GOALS[params.goal].volume * VOLUME[params.volume ?? 'normal'] < 0.95;

function fill<T extends EngineExercise>(days: PlanDay<T>[], params: PlanParams, editable: PlanDay<T>[], reach: number) {
    const goal = (m: Muscle) => weeklyTarget(m, params) * reach;
    for (let step = 0; step < 80; step++) {
        const load = weekSets(days);
        let best: { item: PlanItem<T>; day: PlanDay<T>; gain: number } | null = null;
        for (const day of editable) {
            for (const item of day.items) {
                const { muscles, primary } = profileOf(item.exercise);
                if (item.technique) continue;
                const extra = item.role === 'small' && isFocus(primary!, params) ? 1 : 0;
                if (item.sets >= mostSets(params, item.role) + extra) continue;
                const behind = 1 - (load.get(primary!) ?? 0) / goal(primary!);
                if (behind <= 0) continue;
                let gain = 0;
                for (const m of Object.keys(muscles) as Muscle[]) {
                    if (TRACKED.includes(m)) gain += (muscles[m] ?? 0) * Math.max(0, 1 - (load.get(m) ?? 0) / goal(m));
                }
                if (item.role === 'main') gain *= 1.4;
                if (best && gain <= best.gain) continue;
                item.sets++;
                const fits = planMinutes(day.items) <= params.minutes;
                item.sets--;
                if (fits) best = { item, day, gain };
            }
        }
        if (!best) break;
        best.item.sets++;
    }
}

function trim<T extends EngineExercise>(days: PlanDay<T>[], params: PlanParams, editable: PlanDay<T>[]) {
    for (let step = 0; step < 40; step++) {
        const load = weekSets(days);
        const over = editable.flatMap(d => d.items)
            .filter(i => i.sets > 2 && i.role !== 'main' && !i.technique && (load.get(profileOf(i.exercise).primary!) ?? 0) - 1 > weeklyTarget(profileOf(i.exercise).primary!, params) * (wantsLess(params) ? 1.15 : 1.45))
            .sort((a, b) => b.sets - a.sets)[0];
        if (!over) break;
        over.sets--;
    }
}

const PATCH: [Muscle, Pattern[]][] = [
    ['calves', ['calf']], ['abs', ['leg_raise', 'crunch', 'core_brace']], ['rear_delts', ['rear_delt']], ['side_delts', ['lateral_raise']],
    ['biceps', ['curl']], ['triceps', ['pushdown', 'overhead_extension']], ['hamstrings', ['leg_curl']],
];

/** Adds one exercise for every muscle the week still misses, to the day with the most time left. */
function patch<T extends EngineExercise>(ctx: Context<T>, days: PlanDay<T>[]) {
    const { params } = ctx;
    for (const [muscle, patterns] of PATCH) {
        if ((weekSets(days).get(muscle) ?? 0) >= weeklyTarget(muscle, params) * 0.6) continue;
        const room = days
            .filter(d => d.items.length <= maxExercises(params) && dayTemplate(d.key).style !== 'heavy' && !d.items.some(i => profileOf(i.exercise).primary === muscle))
            .sort((a, b) => planMinutes(a.items) - planMinutes(b.items))[0];
        if (!room) continue;
        const pick = choose(ctx, patterns, 'small', room.items);
        if (!pick || profileOf(pick.exercise).primary !== muscle) continue;
        const item = makeItem(params, pick, 'small');
        item.sets = 2;
        if (planMinutes([...room.items, item]) > params.minutes) continue;
        room.items = [...room.items, item].sort((a, b) => order(a) - order(b));
        ctx.week.push({ exercise: item.exercise, day: room.name });
    }
}

/** Favourites the days did not ask for take the place of the most similar smaller exercise. */
function placeFavourites<T extends EngineExercise>(ctx: Context<T>, library: readonly T[], days: PlanDay<T>[]) {
    for (const id of ctx.favourites) {
        const exercise = library.find(e => e.id === id);
        if (!exercise || days.some(d => d.items.some(i => i.exercise.id === id))) continue;
        const p = profileOf(exercise);
        if (!isTrainable(p) || !canDo(p, ctx.params.have) || blocked(p, ctx.params.avoid ?? [])) continue;
        let best: { day: PlanDay<T>; index: number; score: number } | null = null;
        for (const day of days) {
            day.items.forEach((item, index) => {
                if (ctx.favourites.has(item.exercise.id)) return;
                const q = profileOf(item.exercise);
                const score = muscleOverlap(p, q) + (p.pattern === q.pattern ? 0.4 : 0) - (item.role === 'main' && !p.compound ? 0.6 : 0) - (item.technique ? 0.1 : 0);
                if (score >= 0.6 && (!best || score > best.score)) best = { day, index, score };
            });
        }
        const spot = best as { day: PlanDay<T>; index: number } | null;
        const pick = { exercise, why: `One of your favourites. ${ROLE_WHY[p.pattern] ?? MUSCLE_LABEL[p.primary!]}` };
        if (spot) {
            const old = spot.day.items[spot.index];
            spot.day.items[spot.index] = { ...makeItem(ctx.params, pick, old.role, dayTemplate(spot.day.key).style, old.technique), sets: old.sets };
        } else {
            const day = [...days].sort((a, b) => planMinutes(a.items) - planMinutes(b.items))[0];
            day.items = [...day.items, { ...makeItem(ctx.params, pick, 'small'), sets: 2 }].sort((a, b) => order(a) - order(b));
        }
    }
}

/** Takes out a second small exercise for a muscle that already gets far more than it needs this week. */
function prune<T extends EngineExercise>(ctx: Context<T>, days: PlanDay<T>[]) {
    for (let step = 0; step < 6; step++) {
        const load = weekSets(days);
        const spare = days.flatMap(day => day.items.map(item => ({ day, item, primary: profileOf(item.exercise).primary! })))
            .filter(({ day, item, primary }) => item.role === 'small' && !item.technique && !ctx.favourites.has(item.exercise.id) && !isFocus(primary, ctx.params)
                && day.items.length > 4 && day.items.some(i => i !== item && profileOf(i.exercise).primary === primary)
                && (load.get(primary) ?? 0) - item.sets >= weeklyTarget(primary, ctx.params) * 1.7)
            // From the day that is least about this muscle: the arm day keeps its arm work.
            .map(s => ({ ...s, there: s.day.items.filter(i => profileOf(i.exercise).primary === s.primary).length }))
            .sort((a, b) => a.there - b.there || planMinutes(b.day.items) - planMinutes(a.day.items))[0];
        if (!spare) return;
        spare.day.items = spare.day.items.filter(i => i !== spare.item);
    }
}

const OPPOSITES: [Muscle, Muscle][] = [['biceps', 'triceps'], ['side_delts', 'rear_delts'], ['quads', 'hamstrings'], ['chest', 'upper_back'], ['chest', 'rear_delts'], ['calves', 'abs']];

/** Pairs small exercises that do not tire each other and do not need two busy machines at once. */
function pairUp<T extends EngineExercise>(day: PlanDay<T>, most: number) {
    let id = 0;
    const free = (item: PlanItem<T>) => item.role === 'small' && !item.technique && !item.superset;
    while (id < most) {
        let best: { a: PlanItem<T>; b: PlanItem<T>; score: number } | null = null;
        day.items.forEach((a, i) => {
            if (!free(a)) return;
            for (const b of day.items.slice(i + 1)) {
                if (!free(b)) continue;
                const p = profileOf(a.exercise), q = profileOf(b.exercise);
                if (muscleOverlap(p, q) > 0.35) continue;
                const station = (r: Profile) => r.needs.find(n => n === 'machine' || n === 'cable');
                const opposite = OPPOSITES.some(([m, n]) => (p.primary === m && q.primary === n) || (p.primary === n && q.primary === m));
                const score = (opposite ? 6 : 0) + (!station(p) || !station(q) ? 4 : station(p) === 'cable' && station(q) === 'cable' ? 3 : -6);
                if (score > 0 && (!best || score > best.score)) best = { a, b, score };
            }
        });
        const pair = best as { a: PlanItem<T>; b: PlanItem<T> } | null;
        if (!pair) return;
        id++;
        const sets = Math.max(2, Math.round((pair.a.sets + pair.b.sets) / 2));
        Object.assign(pair.a, { superset: id, sets });
        Object.assign(pair.b, { superset: id, sets });
        const rest = day.items.filter(i => i !== pair.b);
        rest.splice(rest.indexOf(pair.a) + 1, 0, pair.b);
        day.items = rest;
    }
}

/** After a change by hand, a pair only stays a pair when both halves are still next to each other. */
export function keepPairs<T extends { superset?: number }>(items: T[]): T[] {
    return items.map((item, i) => {
        if (!item.superset) return item;
        const paired = items.filter(x => x.superset === item.superset).length === 2 && (items[i - 1]?.superset === item.superset || items[i + 1]?.superset === item.superset);
        return paired ? item : { ...item, superset: undefined };
    });
}

export function weekSummary(days: PlanDay[], params: PlanParams): MuscleWeek[] {
    const load = weekSets(days);
    return TRACKED.map(muscle => {
        const sets = Math.round(load.get(muscle) ?? 0);
        const target = weeklyTarget(muscle, params);
        const hits = days.filter(d => d.items.some(i => (profileOf(i.exercise).muscles[muscle] ?? 0) >= 0.5)).length;
        return { muscle, sets, target, days: hits, status: sets < target * 0.6 ? 'low' as const : sets > target * 2 ? 'high' as const : 'good' as const };
    });
}

function planNotes(possible: ReadonlySet<Muscle>, params: PlanParams, week: MuscleWeek[], split: Split): string[] {
    const notes: string[] = [];
    const about = SPLITS[split].note?.(params.days);
    if (about) notes.push(about);
    const names = (list: MuscleWeek[]) => list.map(w => MUSCLE_LABEL[w.muscle].toLowerCase()).join(', ');
    const missing = week.filter(w => w.sets === 0);
    const noKit = missing.filter(w => !possible.has(w.muscle));
    const noRoom = missing.filter(w => possible.has(w.muscle));
    const low = week.filter(w => w.sets > 0 && w.status === 'low').map(w => MUSCLE_LABEL[w.muscle].toLowerCase());
    if (!params.have.has('pullup_bar') && !params.have.has('cable') && !params.have.has('machine') && !params.have.has('band')) {
        notes.push('Without a pull-up bar, cables or bands your lats only get rowing work. A cheap doorway bar or band fixes that.');
    }
    if (noKit.length > 0) notes.push(`Your equipment has nothing good for: ${names(noKit)}.`);
    if (noRoom.length > 0) notes.push(`No room for: ${names(noRoom)}. Pick it as a focus, or give each workout more time.`);
    if (low.length > 0) notes.push(`Lighter than ideal: ${low.join(', ')}. More time or one more day would help.`);
    if ((params.avoid ?? []).length > 0) notes.push('Exercises that often bother your sore spots are left out. If something hurts, stop and see a professional.');
    return notes;
}

function makeContext<T extends EngineExercise>(library: readonly T[], params: PlanParams): Context<T> {
    const byPattern = new Map<Pattern, T[]>();
    for (const exercise of library) {
        const p = profileOf(exercise);
        // The user's own exercises are theirs to add: we cannot tell well enough what they are.
        const wanted = params.includeIds?.includes(exercise.id);
        if (!isTrainable(p) || !canDo(p, params.have) || (!wanted && (exercise.isCustom || p.score < 40))) continue;
        byPattern.set(p.pattern, [...(byPattern.get(p.pattern) ?? []), exercise]);
    }
    return { byPattern, params, history: params.history ?? EMPTY_HISTORY, week: [], favourites: new Set(params.includeIds) };
}

const trainable = <T extends EngineExercise>(ctx: Context<T>) =>
    new Set([...ctx.byPattern.values()].flat().map(e => profileOf(e).primary!));

/** Cardio minutes that really fit, and what is left for lifting. */
function splitTime(params: PlanParams): { cardio: number; lifting: PlanParams } {
    const wanted = params.cardio ?? 0;
    const cardio = cardioFits(wanted, params.minutes) ? wanted : Math.floor(params.minutes / 15) * 5;
    return { cardio, lifting: { ...params, minutes: params.minutes - cardio } };
}

export function buildPlan<T extends EngineExercise>(library: readonly T[], input: PlanParams): Plan<T> {
    const days = Math.max(2, Math.min(6, Math.round(input.days)));
    const { cardio, lifting: params } = splitTime({ ...input, days });
    const split = resolveSplit(params);
    const params2 = withSplitFocus(params, split);
    return assemble(library, params2, split, cardio);
}

const FILL_IN = ['mixed', 'fullC', 'fullB'];

const resolveSplit = (params: PlanParams): Split =>
    params.split !== 'auto' && splitFits(params.split, params.days) ? params.split : rankSplits(params)[0].split;

/** Splits that are about certain muscles give those extra sets. */
const withSplitFocus = (params: PlanParams, split: Split): PlanParams => ({ ...params, focus: [...new Set([...(params.focus ?? []), ...(SPLITS[split].focus ?? [])])] });

function assemble<T extends EngineExercise>(library: readonly T[], params: PlanParams, split: Split, cardio: number): Plan<T> {
    const ctx = makeContext(library, params);
    const keys: string[] = SPLITS[split].weeks[params.days]!;
    const built: PlanDay<T>[] = [];
    const replaced: string[] = [];
    keys.forEach((key, i) => {
        let day = buildDay(ctx, key, dayTemplate(key).name);
        // An arm day with only kettlebells, for example. A full body day is worth more than an empty one.
        if (day.items.length < 3) {
            const other = FILL_IN.map(k => buildDay(ctx, k, dayTemplate(k).name)).sort((a, b) => b.items.length - a.items.length)[0];
            if (other.items.length > day.items.length) {
                replaced.push(day.name.toLowerCase());
                day = { ...other, name: keys.includes(other.key) || built.some(d => d.name === other.name) ? `${other.name} ${i + 1}` : other.name };
            }
        }
        built.push(day);
        for (const item of day.items) ctx.week.push({ exercise: item.exercise, day: day.name });
    });
    const planDays = built.filter(d => d.items.length > 0);
    placeFavourites(ctx, library, planDays);
    balance(planDays, params);
    prune(ctx, planDays);
    // Twice, because one exercise a week is not always enough for calves or abs.
    for (let round = 0; round < 2; round++) {
        patch(ctx, planDays);
        balance(planDays, params);
    }
    if (params.supersets) for (const day of planDays) pairUp(day, params.minutes >= 45 ? 2 : 1);
    const used: number[] = [];
    for (const day of planDays) {
        const block = pickCardio(library, { have: params.have, minutes: cardio, goal: params.goal, avoid: params.avoid, lifted: day.items.map(i => i.exercise), used });
        if (!block) continue;
        day.cardio = block;
        used.push(block.exercise.id);
    }
    const plan = finish(planDays, params, split, trainable(ctx));
    if (replaced.length > 0) plan.notes.unshift(`Your choices leave too little for: ${replaced.join(', ')}. That became a full body day.`);
    return plan;
}

function finish<T extends EngineExercise>(days: PlanDay<T>[], params: PlanParams, split: Split, possible: ReadonlySet<Muscle>): Plan<T> {
    const week = weekSummary(days, params);
    const cardio = days.find(d => d.cardio)?.cardio?.minutes ?? 0;
    for (const day of days) day.minutes = planMinutes(day.items) + (day.cardio?.minutes ?? 0);
    return {
        name: `${days.length}-day ${SPLITS[split].label} ${GOALS[params.goal].short}`,
        description: `${SPLITS[split].label}, ${days.length} days a week, up to ${params.minutes + cardio} minutes each${cardio ? `, with ${cardio} minutes of cardio at the end` : ''}.`,
        split, goal: params.goal, days, week, possible,
        notes: planNotes(possible, params, week, split),
    };
}

/** New exercises for one day; the other days stay as they are. */
export function rebuildDay<T extends EngineExercise>(plan: Plan<T>, index: number, library: readonly T[], input: PlanParams): Plan<T> {
    const params = withSplitFocus(splitTime(input).lifting, plan.split);
    const old = plan.days[index];
    const ctx = makeContext(library, params);
    plan.days.forEach((day, i) => {
        if (i !== index) for (const item of day.items) ctx.week.push({ exercise: item.exercise, day: day.name });
    });
    const day = buildDay(ctx, old.key, old.name);
    if (day.items.length === 0) return plan;
    day.cardio = old.cardio;
    const days = plan.days.map((d, i) => (i === index ? day : d));
    balance(days, params, [day]);
    if (params.supersets) pairUp(day, params.minutes >= 45 ? 2 : 1);
    return finish(days, params, plan.split, plan.possible);
}

/** Applies a change to one day (swap, remove) and works out the numbers again. */
export function withDay<T extends EngineExercise>(plan: Plan<T>, index: number, items: PlanItem<T>[], input: PlanParams, cardio = plan.days[index].cardio): Plan<T> {
    const params = withSplitFocus(splitTime(input).lifting, plan.split);
    const days = plan.days
        .map((d, i) => (i === index ? { ...d, items: keepPairs(items), cardio } : { ...d }))
        .filter(d => d.items.length > 0);
    return finish(days, params, plan.split, plan.possible);
}

export function swapItem<T extends EngineExercise>(item: PlanItem<T>, exercise: T, why: string, params: PlanParams): PlanItem<T> {
    return { ...item, exercise, why, ...doseFor(exercise, item.role, params.goal, params.level, params.minutes, item.technique) };
}

/** An exercise the user adds to a day by hand. */
export const extraItem = <T extends EngineExercise>(exercise: T, params: PlanParams): PlanItem<T> =>
    ({ ...makeItem(params, { exercise, why: 'Added by you' }, profileOf(exercise).compound ? 'second' : 'small'), sets: 3 });
